// The diary (D680): what each step of the work touched, when a thing was made and changed, the work by day.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { World } from '../src/world-model/world.ts';
import type { RowDiff } from '../src/world-model/schema.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { gregorian } from '../src/core-time/index.ts';
import { ProjectDb } from '../src/server/db.ts';
import * as cmd from '../src/domain/commands.ts';
import { setStatus } from '../src/domain/status.ts';
import { chapterTimes, diaryDays, packWork, sayAgo, sayDay, sayLabels, sayTimes, touchedBy, unpackWork, WorkLog, type Step } from '../src/domain/diary.ts';
import { ring } from './helpers.ts';

const at = (y: number, m = 1, d = 1) => gregorian.fromCivil({ year: y, month: m, day: d });
const made = (w: World, diffs: RowDiff[]) => touchedBy(diffs, (t, id) => w.get(t as 'event', id)), said = (w: World, diffs: RowDiff[]) => { const s = made(w, diffs); return `${s.works} ${s.touches.map((t) => t.how + t.kind).sort().join(' ')}`; };

test('what a step touches: things made, changed and removed, and those a change is about', () => {
  const w = new World(), sp = cmd.seedProject(w, 'Test').result.spaceId, e = new Engine(w), layer = w.all('layer').find((l) => l.kind === 'partition')!.id;
  const a = cmd.createEntity(w, { type_id: 'polity', name: 'Aland' });
  assert.equal(said(w, a.diffs), 'p +entity');
  const b = cmd.createEntity(w, { type_id: 'polity', name: 'Bland' }).result, city = cmd.createEntity(w, { type_id: 'settlement', name: 'Ctown' }).result;
  const base = cmd.paintTerritory(w, e, { spaceId: sp, layerId: layer, value: b, ring: ring([[0, 0], [10, 0], [10, 10], [0, 10]]), snap: 1e-6, mode: { kind: 'correct', t: at(1800) } });
  // (The starting map is no event of the story.)
  assert.equal(said(w, base.diffs.filter((d) => d.table === 'effect')), 'd ~entity ~map');
  const ev = cmd.createEvent(w, { name: 'The war', type_id: 'war', start: at(1900) }), war = ev.result;
  assert.equal(said(w, ev.diffs), 'e +event');
  assert.equal(said(w, cmd.annex(w, e, { spaceId: sp, layerId: layer, eventId: war, from: b, to: a.result }).diffs.filter((d) => d.table === 'effect')), 'd ~entity ~entity ~event ~map');
  assert.equal(said(w, cmd.placeCharacter(w, { spaceId: sp, entity: city, lon: 5, lat: 5, mode: { kind: 'new', eventId: war, at: null } }).diffs), 'd ~entity ~event ~map');
  const ch = cmd.createEventGroup(w, 'Part one'), one = ch.result;
  assert.equal(said(w, ch.diffs), 'e +chapter');
  assert.equal(said(w, cmd.addEventsToGroup(w, [war], one).diffs), 'e ~chapter ~event');
  assert.equal(said(w, cmd.updateEntity(w, a.result, { color: '#123456' }).diffs), 'l ~entity', 'only its colour: a look');
  assert.equal(said(w, setStatus(w, 'event', [war], 'check').diffs), ' .event', 'a status said is no change of the event');
  const gone = cmd.deleteEvent(w, war);
  assert.match(said(w, gone.diffs), /-event/);
  // Kept as few letters and read back the same.
  for (const r of [a, ev, ch, gone]) assert.deepEqual(unpackWork(packWork(made(w, r.diffs))), made(w, r.diffs));
});

/** A log written by hand: [minutes from the first step, label, things touched]. */
const DAY = 24 * 60, T0 = new Date(2026, 2, 3, 10, 0).getTime();
function book(steps: Array<[min: number, label: string, touches: string, more?: Partial<Step>]>): WorkLog {
  const log = new WorkLog();
  log.older(steps.map(([m, label, touches, more], i): Step => ({ seq: i + 1, at: T0 + m * 60000, label, undone: false, fixed: false, ...unpackWork(`1${touches}`), ...more })));
  log.complete = true;
  return log;
}

test('when a thing was made and changed: undone steps and statuses count for nothing, a chapter changes with its events', () => {
  const log = book([[0, 'Create event "A"', 'e;+eA'], [5, 'Change the dates of "A"', 'e;~eA'], [DAY, '“A”: done', ';.eA'], [DAY + 1, 'Rename', 'p;~nX']]);
  assert.equal(log.times('event', 'A')!.made!.seq, 1); assert.equal(log.times('event', 'A')!.changed.seq, 2);
  assert.equal(log.times('entity', 'X')!.made, null, 'there before the steps began');
  assert.equal(log.times('event', 'B'), null);
  log.mark(2, true); assert.equal(log.times('event', 'A')!.changed.seq, 1);
  log.mark(2, false); assert.equal(log.times('event', 'A')!.changed.seq, 2);
  log.mark(4, true); log.add({ seq: 5, at: T0 + 2 * DAY * 60000, label: 'Draw', undone: false, fixed: false, ...unpackWork('1d;~eA') });
  assert.deepEqual([log.times('event', 'A')!.changed.seq, log.times('entity', 'X')], [5, null], 'what was undone before a new step is gone');
  // The latest of a chapter, those inside it and their events.
  const w = new World(); cmd.seedProject(w, 'Test');
  const outer = cmd.createEventGroup(w, 'Outer').result, inner = cmd.createEventGroup(w, 'Inner', undefined, { parent: outer }).result, ev = cmd.createEvent(w, { name: 'E', type_id: 'general', start: at(1900) }).result;
  cmd.addEventsToGroup(w, [ev], inner);
  const l = book([[0, 'a', `e;+c${outer}`], [1, 'b', `e;+c${inner}`], [2, 'c', `e;+e${ev}`]]), t = chapterTimes(w, l);
  assert.deepEqual([t.get(outer)!.made!.seq, t.get(outer)!.changed.seq, t.get(inner)!.changed.seq], [1, 3, 3]);
});

test('the work by day: a sitting\'s steps about one thing are one line, things made in a row too, and what the project began with', () => {
  const log = book([
    [0, 'Create project', 'm', { fixed: true }], [0, 'Create event "Old"', 'e;+eO', { fixed: true }],
    [60, 'Create event "A"', 'e;+eA;~cC'], [61, 'Create event "B"', 'e;+eB;~cC'], [62, 'Create event "D"', 'e;+eD'],
    [63, 'Add 3 countries to Aland', 'd;~eA;~nX'], [64, 'Add 3 countries to Aland', 'd;~eA;~nX'], [65, 'Change the colour of "Aland"', 'l;~nX'],
    [300, 'Change the dates of "A"', 'e;~eA'], [DAY, 'Undo me', 'e;~eA', { undone: true }], [DAY + 5, 'Create shot "S"', 's;+sS'],
  ]);
  const lines = (work?: 'd' | 'l') => diaryDays(log, { work }).map((d) => `${d.key}: ${d.lines.map((l) => (l.began ? `began ${l.steps.length}` : l.made ? `made ${l.made.map((m) => m.id).join('')} in ${l.into}` : `${l.about?.id} ${l.steps.length}`)).join(', ')}`);
  assert.deepEqual(lines(), ['2026-03-04: S 1', '2026-03-03: A 1, X 1, A 3, D 1, B 1, began 2'], 'drawn into: a line of its own');
  assert.deepEqual(lines('l'), ['2026-03-03: X 1']);
  assert.deepEqual(diaryDays(log, { of: [{ kind: 'event', id: 'O' }] })[0].lines.map((l) => l.began), [false], 'on a thing\'s own page nothing is hidden in the beginning');
  const more = book([[0, 'Create event "A"', 'e;+eA;~cC'], [1, 'Create event "B"', 'e;+eB;~cC'], [2, 'Create event "D"', 'e;+eD'], [3, 'Create event "E"', 'e;+eE']]);
  assert.deepEqual(diaryDays(more)[0].lines.map((l) => `${l.made?.map((m) => m.id).join('')} ${l.into}`), ['DE null', 'AB C'], 'each chapter\'s its own');
});

test('days and names of steps in words', () => {
  const now = new Date(2026, 11, 22, 15, 0).getTime(), ago = (d: number) => now - d * 864e5;
  assert.deepEqual([0, 1, 5, 21, 100, 400].map((d) => sayAgo(ago(d), now)), ['today 15:00', 'yesterday', '5 days ago', '3 weeks ago', '13 September', '17 November 2025']);
  assert.deepEqual([sayDay(now, now), sayDay(ago(1), now), sayDay(ago(4), now)], ['Today', 'Yesterday', '18 December']);
  const s = (d: number, label = '', more: Partial<Step> = {}): Step => ({ seq: 100 - d, at: ago(d), label, undone: false, fixed: false, works: '', touches: [], ...more });
  assert.equal(sayTimes({ made: s(21), changed: s(1) }, now), 'Made 3 weeks ago, changed yesterday');
  assert.equal(sayTimes({ made: s(1), changed: s(1) }, now), 'Made yesterday');
  assert.equal(sayTimes({ made: null, changed: s(1) }, now, s(100)), 'Changed yesterday, made before 13 September');
  assert.equal(sayLabels([s(1, 'Create event "The war"'), s(1, 'Change the dates of "The war"'), s(1, 'Change the dates of "The war"'), s(1, 'Add to "The war"'), s(1, '“The war”: to check')], 'The war'), 'Create event, Change the dates ×2, Add to it, To check');
  assert.equal(sayLabels([s(1, 'Place Kiev'), s(1, 'Rename to "Kyiv"')], 'Kiev'), 'Place it, Rename to "Kyiv"');
});

test('the project file keeps what each step touched; an older file\'s steps are read when first asked for, a part at a time', () => {
  const dir = mkdtempSync(join(tmpdir(), 'diary-'));
  try {
    const db = ProjectDb.open(dir), first = new World(), seeded = cmd.seedProject(first, 'Test');
    db.commit(seeded.label, seeded.diffs, null, true);
    const w = World.fromSnapshot(db.snapshot()), did = (r: { label: string; diffs: RowDiff[] }) => db.commit(r.label, r.diffs, null);
    const ev = cmd.createEvent(w, { name: 'A', type_id: 'general', start: at(1900) }); did(ev);
    for (let i = 0; i < 5; i++) did(cmd.updateEvent(w, ev.result, { description: `text ${i}` }));
    const whole = db.diary();
    assert.equal(whole.more, false); assert.equal(whole.steps[0][3], 'Change the notes of "A"'); assert.match(whole.steps[0][4], new RegExp(`~e${ev.result}`));
    assert.ok(whole.steps[0][0] > whole.steps[1][0], 'the newest first');
    // Undone: said so; and once something new is done, gone for good.
    db.undo(); assert.equal(db.diary().steps[0][2], 'undone');
    did({ label: 'Something new', diffs: cmd.createEvent(World.fromSnapshot(db.snapshot()), { name: 'B', type_id: 'general', start: at(1901) }).diffs });
    assert.ok(db.diary().steps.every((s) => s[2] !== 'undone'));
    const kept = db.diary().steps;
    db.close();
    // As a file of before: nothing kept beside its steps.
    const file = new DatabaseSync(ProjectDb.databasePath(dir));
    assert.equal((file.prepare('SELECT count(*) n FROM touched').get() as { n: number }).n, kept.length);
    file.exec('DROP TABLE touched'); file.close();
    const again = ProjectDb.open(dir);
    const parts: typeof kept = [];
    for (let before: number | undefined, more = true; more;) { const r = again.diary(before, 3, 0); assert.ok(r.steps.length > 0 && r.steps.length <= 3); parts.push(...r.steps); before = r.steps[r.steps.length - 1][0]; more = r.more; }
    assert.deepEqual(parts, kept);
    again.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
