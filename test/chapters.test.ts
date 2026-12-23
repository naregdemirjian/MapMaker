// Chapters (D673): today's groups read as chapters with nothing in them changed; chapters inside chapters, themes, an
// event's home chapter, years, summary; what is entered shows; every step undoes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { World } from '../src/world-model/world.ts';
import { invertDiffs, SCHEMA_VERSION } from '../src/world-model/schema.ts';
import { gregorian } from '../src/core-time/index.ts';
import { ProjectDb } from '../src/server/db.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import * as cmd from '../src/domain/commands.ts';
import * as ch from '../src/domain/chapters.ts';

const Y = (year: number, month = 1) => gregorian.fromCivil({ year, month });
const year = (t: { day: number; ms: number }) => gregorian.toCivil(t).year;
function project() {
  const world = new World();
  cmd.seedProject(world, 'Chapters');
  const ev = (name: string, a: number, b?: number) => cmd.createEvent(world, { name, start: Y(a), end: b ? Y(b) : null }).result;
  return { world, ev };
}
const names = (w: World) => ch.chapterTree(w).map((n) => `${'  '.repeat(n.depth)}${n.row.name}${n.theme ? ' (theme)' : ''}`);

test('chapters inside chapters: the tree, its order, what is inside, moved and never into itself', () => {
  const { world } = project();
  const mk = (n: string, parent?: string, theme?: boolean) => cmd.createEventGroup(world, n, undefined, { parent, theme }).result;
  const reign = mk('Reign'), east = mk('East', reign), west = mk('West', reign), later = mk('Later'), trade = mk('Trade', undefined, true), siege = mk('Siege', west);
  assert.deepEqual(names(world), ['Reign', '  East', '  West', '    Siege', 'Later', 'Trade (theme)']);
  assert.deepEqual([...ch.chapterWithin(world, reign)].sort(), [reign, east, west, siege].sort());
  assert.deepEqual(ch.chapterPath(world, siege).map((g) => g.name), ['Reign', 'West', 'Siege']);
  // The same name is fine in another chapter, not twice in one.
  const east2 = mk('East', later);
  assert.throws(() => mk('east', reign), /already a chapter called "east" there/);
  assert.throws(() => cmd.moveChapter(world, east2, reign), /already a chapter/);
  assert.throws(() => cmd.moveChapter(world, reign, siege), /cannot go inside itself/);
  assert.throws(() => cmd.moveChapter(world, trade, reign), /theme goes across/);
  const before = names(world), m = cmd.moveChapter(world, siege, '', reign);
  assert.equal(m.label, '"Siege" out of "West"');
  assert.deepEqual(names(world), ['Siege', 'Reign', '  East', '  West', 'Later', '  East', 'Trade (theme)']);
  world.applyDiffs(invertDiffs(m.diffs));
  assert.deepEqual(names(world), before);
  // One dragged above another inside the same chapter.
  cmd.moveChapter(world, west, reign, east);
  assert.deepEqual(names(world).slice(0, 4), ['Reign', '  West', '    Siege', '  East']);
  // A chapter deleted: those inside it, and its events, go up into the one it was in.
  const { result: e } = cmd.createEvent(world, { name: 'Fall', start: Y(1240), groups: [west] });
  const d = cmd.deleteEventGroup(world, west);
  assert.deepEqual(names(world).slice(0, 3), ['Reign', '  Siege', '  East']);
  assert.equal(ch.homeChapter(world, e), reign);
  world.applyDiffs(invertDiffs(d.diffs));
  assert.equal(ch.homeChapter(world, e), west);
});

test('a damaged file: a chapter gone or going round is on top, never lost', () => {
  const { world } = project();
  const a = cmd.createEventGroup(world, 'A').result, b = cmd.createEventGroup(world, 'B', undefined, { parent: a }).result, c = cmd.createEventGroup(world, 'C', undefined, { parent: b }).result;
  world.applyDiffs([{ table: 'event_group', before: world.get('event_group', a)!, after: { ...world.get('event_group', a)!, parent_id: c } }]);
  assert.equal(ch.chapterTree(world).length, 3);
  world.applyDiffs([{ table: 'event_group', before: world.get('event_group', c)!, after: { ...world.get('event_group', c)!, parent_id: 'gone' } }]);
  assert.deepEqual(names(world), ['C', '  A', '    B']);
});

test('an event\'s home: the first it is in, or the one said; moved with it; themes are no home', () => {
  const { world, ev } = project();
  const a = cmd.createEventGroup(world, 'A').result, b = cmd.createEventGroup(world, 'B').result, c = cmd.createEventGroup(world, 'C').result, t = cmd.createEventGroup(world, 'Trade', undefined, { theme: true }).result;
  const e = ev('War', 1200), f = ev('Peace', 1210);
  cmd.setEventGroups(world, e, [b, c, t]);
  assert.equal(ch.homeChapter(world, e), b, 'the first');
  cmd.setEventGroups(world, f, [t]);
  assert.equal(ch.homeChapter(world, f), null, 'a theme is no home');
  assert.ok(ch.inChapter(world, f, ch.UNSORTED) && !ch.inChapter(world, e, ch.UNSORTED));
  // Into C, where it only showed: C is its home now, B it has left; its theme stays.
  const m = cmd.moveToChapter(world, [e, f], c);
  assert.equal(m.label, '2 events to "C"');
  assert.deepEqual(cmd.groupsOfEvent(world, e), [c, t]);
  assert.equal(ch.homeChapter(world, f), c);
  world.applyDiffs(invertDiffs(m.diffs));
  assert.deepEqual(cmd.groupsOfEvent(world, e), [b, c, t]);
  // Shown in A too, its home stays B; dragged from B to C's track, C is its home though A comes before.
  cmd.addEventsToGroup(world, [e], a);
  assert.deepEqual([cmd.groupsOfEvent(world, e), ch.homeChapter(world, e)], [[a, b, c, t], b]);
  cmd.moveEventToGroup(world, e, b, c);
  assert.deepEqual([cmd.groupsOfEvent(world, e), ch.homeChapter(world, e)], [[a, c, t], c]);
  // Out of its chapter: it waits, unsorted, with its theme.
  cmd.moveToChapter(world, [e], null);
  assert.deepEqual([cmd.groupsOfEvent(world, e), ch.homeChapter(world, e)], [[t], null]);
  // An alternative of it has the same home.
  cmd.setEventGroups(world, e, [a, b]); cmd.moveToChapter(world, [e], b); cmd.addEventsToGroup(world, [e], a);
  assert.equal(ch.homeChapter(world, cmd.createVariant(world, e, 'War, otherwise').result), b);
});

test('entered: its events and those of the chapters inside it; counted once; its years', () => {
  const { world, ev } = project();
  const reign = cmd.createEventGroup(world, 'Reign').result, west = cmd.createEventGroup(world, 'West', undefined, { parent: reign }).result, later = cmd.createEventGroup(world, 'Later').result;
  const a = ev('Crowned', 1206), b = ev('West falls', 1220, 1224), c = ev('Loose', 1300);
  cmd.setEventGroups(world, a, [reign]); cmd.setEventGroups(world, b, [reign, west]);
  const all = world.all('event');
  assert.deepEqual(['Crowned', 'West falls', 'Loose'].map((n) => ch.inChapter(world, all.find((e) => e.name === n)!.id, reign)), [true, true, false]);
  assert.ok(ch.inChapter(world, b, west) && !ch.inChapter(world, a, west));
  const n = ch.chapterCounts(world, all);
  assert.deepEqual([n.get(reign), n.get(west), n.get(later), n.get(ch.UNSORTED)], [2, 1, undefined, 1]);
  const s = ch.chapterSpan(world, reign, all)!;
  assert.deepEqual([year(s.from), year(s.to), s.own], [1206, 1224, false]);
  assert.equal(ch.chapterSpan(world, later, all), null);
  // Its years set by hand; and taken back.
  assert.throws(() => cmd.updateEventGroup(world, later, { from: Y(1300), to: Y(1250) }), /cannot end before/);
  cmd.updateEventGroup(world, later, { from: Y(1300), to: Y(1350) });
  assert.deepEqual([year(ch.chapterSpan(world, later, all)!.from), ch.chapterSpan(world, later, all)!.own], [1300, true]);
  const back = cmd.updateEventGroup(world, later, { from: null, to: null });
  assert.equal(world.get('event_group', later)!.settings, '{}');
  assert.equal(back.diffs.length, 1);
  // The filter of the timeline and the lists.
  assert.ok(cmd.eventShown(world, c, new Set([cmd.UNGROUPED])) && !cmd.eventShown(world, a, new Set([cmd.UNGROUPED])));
  assert.ok(cmd.eventShown(world, b, ch.chapterWithin(world, reign)));
});

test('a summary, a theme made of a chapter and a chapter again', () => {
  const { world, ev } = project();
  const reign = cmd.createEventGroup(world, 'Reign').result, east = cmd.createEventGroup(world, 'East', undefined, { parent: reign }).result, deep = cmd.createEventGroup(world, 'Deep', undefined, { parent: east }).result;
  const e = ev('Caravan', 1230);
  cmd.setEventGroups(world, e, [east]);
  cmd.updateEventGroup(world, east, { summary: 'The road opens.' });
  assert.deepEqual(ch.chapterSettings(world.get('event_group', east)!), { summary: 'The road opens.' });
  const m = cmd.updateEventGroup(world, east, { theme: true });
  assert.equal(m.label, '"East" as a theme');
  assert.deepEqual(names(world), ['Reign', '  Deep', 'East (theme)']);
  assert.equal(ch.homeChapter(world, e), null);
  world.applyDiffs(invertDiffs(m.diffs));
  assert.deepEqual(names(world), ['Reign', '  East', '    Deep']);
  cmd.updateEventGroup(world, east, { summary: ' ' });
  assert.equal(world.get('event_group', east)!.settings, '{}');
  assert.equal(world.get('event_group', deep)!.parent_id, east);
});

test('a file of format 16: every group is a chapter as it was, nothing in it changed', () => {
  const root = mkdtempSync(join(tmpdir(), 'mm-ch-'));
  try {
    const reg = new ProjectRegistry(root), info = reg.create('Kept'), db = reg.get(info.id), world = World.fromSnapshot(db.snapshot());
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const a = save(cmd.createEventGroup(world, 'Genghis Khan', '#112233')), b = save(cmd.createEventGroup(world, 'Travellers')), e = save(cmd.createEvent(world, { name: 'Crowned', start: Y(1206), groups: [a, b] }));
    reg.closeAll();
    const file = ProjectDb.databasePath(join(root, `${info.id}.mapmaker`)), raw = new DatabaseSync(file);
    raw.exec("ALTER TABLE event_group DROP COLUMN parent_id; ALTER TABLE event_group DROP COLUMN kind; ALTER TABLE event_group DROP COLUMN settings; ALTER TABLE event_group_member DROP COLUMN home; UPDATE meta SET value = '16' WHERE key = 'schema_version'; PRAGMA wal_checkpoint(TRUNCATE);");
    raw.close();
    const reg2 = new ProjectRegistry(root), db2 = reg2.get(info.id), w = World.fromSnapshot(db2.snapshot());
    assert.equal(w.get('meta', 'schema_version')?.value ?? String(SCHEMA_VERSION), String(SCHEMA_VERSION));
    assert.deepEqual(names(w), ['Genghis Khan', 'Travellers']);
    assert.deepEqual([w.get('event_group', a)!.color, ch.homeChapter(w, e), cmd.groupsOfEvent(w, e)], ['#112233', a, [a, b]]);
    // What was done before the upgrade still undoes, and redoes.
    db2.undo(); db2.redo();
    assert.deepEqual(names(World.fromSnapshot(db2.snapshot())), ['Genghis Khan', 'Travellers']);
    reg2.closeAll();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a thousand events moved into a chapter, and the chapter deleted, at once', () => {
  const { world } = project();
  const a = cmd.createEventGroup(world, 'A').result, b = cmd.createEventGroup(world, 'B', undefined, { parent: a }).result;
  const { result: ids } = cmd.importEvents(world, Array.from({ length: 1000 }, (_, i) => ({ name: `E${i}`, start: Y(1000 + i), end: null, groups: ['A'] })));
  const t0 = performance.now();
  cmd.moveToChapter(world, ids, b);
  cmd.deleteEventGroup(world, b);
  assert.equal(ch.chapterCounts(world, world.all('event')).get(a), 1000);
  assert.ok(performance.now() - t0 < 1500, `${Math.round(performance.now() - t0)} ms`);
});

test('an event made on the way goes where the user is working; one with its chapters said does not', () => {
  const world = new World(); cmd.seedProject(world, 'Chapters');
  const war = cmd.createEventGroup(world, 'War').result, t = { day: 0, ms: 0 };
  world.newEventsIn = [war, 'gone'];
  const a = cmd.createEvent(world, { name: 'Drawn', start: t }).result, b = cmd.createEvent(world, { name: 'Loose', start: t, groups: [] }).result;
  const [c, d] = cmd.importEvents(world, [{ name: 'Listed', start: t, end: null }, { name: 'Named', start: t, end: null, groups: ['Peace'] }]).result;
  assert.deepEqual([a, b, c].map((e) => cmd.groupsOfEvent(world, e)), [[war], [], [war]]);
  assert.deepEqual(cmd.groupsOfEvent(world, d).map((g) => world.get('event_group', g)!.name), ['Peace']);
});

test('a new event with the chapter it begins: one step, taken back as one (D686)', () => {
  const world = new World(); cmd.seedProject(world, 'Chapters');
  const t = { day: 0, ms: 0 }, name = (id: string) => cmd.groupsOfEvent(world, id).map((g) => world.get('event_group', g)!.name);
  const first = cmd.createEvent(world, { name: 'It begins', start: t, newChapter: { name: ' The war ' } });
  assert.deepEqual(name(first.result), ['The war']);
  assert.equal(first.label, 'Create event "It begins" in the chapter "The war"');
  const war = cmd.groupsOfEvent(world, first.result)[0];
  // The same name again: the chapter there is. Inside a chapter entered: one of its own there.
  const [again, inside, both] = cmd.createEvents(world, [
    { name: 'It goes on', start: t, newChapter: { name: 'the war' } },
    { name: 'A front', start: t, newChapter: { name: 'The east', parent: war } },
    { name: 'And another', start: t, newChapter: { name: 'The east', parent: war } }]).result;
  assert.deepEqual([again, inside, both].map(name), [['The war'], ['The east'], ['The east']]);
  assert.equal(world.all('event_group').length, 2);
  assert.equal(world.get('event_group', cmd.groupsOfEvent(world, inside)[0])!.parent_id, war);
  // Taken back: the event and its chapter together.
  const other = new World(); cmd.seedProject(other, 'Chapters');
  const made = cmd.createEvent(other, { name: 'It begins', start: t, newChapter: { name: 'The war' } });
  other.applyDiffs(invertDiffs(made.diffs));
  assert.deepEqual([other.all('event_group').length, other.get('event', made.result)], [0, undefined]);
  assert.throws(() => cmd.createEvents(world, [{ name: 'Good', start: t }, { name: '', start: t }]), 'all of them or none');
  assert.equal(world.all('event').some((e) => e.name === 'Good'), false);
});
