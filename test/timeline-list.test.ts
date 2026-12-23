// The List of the Timeline page (D688): a line for each event under its chapter, parts under what holds them; folded,
// sorted, looked through; the bars beside their names; the heading that stays at the top.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromStore, gregorian, NO_DATE, toApproxYear } from '../src/core-time/index.ts';
import * as cmd from '../src/domain/commands.ts';
import { chaptersOfEvent, UNSORTED } from '../src/domain/chapters.ts';
import { changePeriods, keepPeriod, newPeriodLook, type Period } from '../src/domain/periods.ts';
import { setStatus } from '../src/domain/status.ts';
import { undated, type EventRow } from '../src/world-model/schema.ts';
import { World } from '../src/world-model/world.ts';
import type { Item } from '../src/ui/timeline/story.ts';
import { aboveIn, addLineId, beneath, comesAfter, foldOf, groupsFor, HEADING, headingOver, inward, LINE, lineAt, lineId, listOf, listRows, NEW_LINE, outward, TO_NAME, type ListAsks, type ListChapter, type Writing } from '../src/ui/timeline/list.ts';

const item = (id: string, ys: number, ye = ys): Item => ({ id, e: { id, name: id, created_seq: 0 } as EventRow, name: id, off: false, ys, ye, w: 40, small: 36, weight: 0, land: 0, of: [] });
/** A war of three battles (one of them a siege with an assault in it), a peace; a second front inside the war's chapter; a fair in none. */
const WAR = item('war', 1200, 1210), SIEGE = item('siege', 1202, 1204), ASSAULT = item('assault', 1203), RAID = item('raid', 1206), PEACE = item('peace', 1211), EAST = item('east', 1205, 1207), FAIR = item('fair', 1208);
const ALL = [WAR, SIEGE, ASSAULT, EAST, RAID, FAIR, PEACE], HOME: Record<string, string> = { war: 'A', siege: 'A', assault: 'A', raid: 'A', peace: 'A', east: 'B', fair: UNSORTED };
const chapter = (id: string, more: Partial<ListChapter> = {}): ListChapter => ({ id, name: `Chapter ${id}`, colour: `#${id}${id}${id}`, theme: false, parent: null, ...more });
const ask = (more: Partial<ListAsks> = {}): ListAsks => ({ chapters: [chapter('A'), chapter('B', { parent: 'A' }), chapter('T', { theme: true })], items: ALL, homeOf: (x) => HOME[x.id], outline: (_c, x) => ({ id: x.id, name: x.name, start: x.ys, end: x.ye > x.ys ? x.ye : null }), folded: new Set(), entered: null, keep: null, sort: { by: 'date', down: false }, ...more });
const said = (a: ListAsks): string[] => listOf(a).lines.map((l) => (l.event ? `${'  '.repeat(l.depth)}${l.event.name}${l.held ? (l.open ? ` -${l.held}` : ` +${l.held}`) : ''}${l.only ? ' (holds)' : ''}` : l.extra ? `${'  '.repeat(l.depth)}<${l.extra}>` : `${'  '.repeat(l.depth)}[${l.chapter} ${l.held}${l.open ? '' : ' shut'}]`));

test('a line for each event under its chapter, its parts under it; a chapter inside another after its own events', () => {
  assert.deepEqual(said(ask()), ['[A 6]', 'war -3', '  siege -1', '    assault', '  raid', 'peace', '  [B 1]', 'east', `[${UNSORTED} 1]`, 'fair']);
  const l = listOf(ask());
  assert.equal(l.height, 3 * HEADING + 7 * LINE);
  assert.equal(l.lines[3].under, 'siege');
  // (Each part stands further in than what holds it; a chapter inside another further than that.)
  const inset = (name: string) => l.lines.find((x) => x.event?.id === name)!.inset;
  assert.ok(inset('assault') > inset('siege') && inset('siege') > inset('war') && inset('east') > inset('war'));
  // (What each line draws: one event, in its chapter's colour; an open heading only the years.)
  assert.deepEqual([l.rows.get(lineId('raid'))!.events.map((x) => x.id), l.rows.get(lineId('raid'))!.colour, l.rows.get(lineId('raid'))!.inside!.get('raid')], [['raid'], '#AAA', 'war']);
  assert.deepEqual([l.rows.get('A')!.events.length, l.rows.get('A')!.from, l.rows.get('A')!.to], [0, 1200, 1211]);
  // (Those said to be only within its dates stand apart.)
  assert.deepEqual(said(ask({ outline: (_c, x) => ({ id: x.id, name: x.name, start: x.ys, end: x.ye > x.ys ? x.ye : null, apart: x.id === 'raid' }) })).slice(1, 6), ['war -2', '  siege -1', '    assault', 'raid', 'peace']);
});

test('folded: a chapter to its life line with every event in it, an event to its own line', () => {
  assert.deepEqual(said(ask({ folded: new Set([foldOf.chapter('A')]) })), ['[A 6 shut]', `[${UNSORTED} 1]`, 'fair']);
  const l = listOf(ask({ folded: new Set([foldOf.chapter('A')]) })), a = l.rows.get('A')!;
  assert.deepEqual([a.shut, a.events.map((x) => x.id), a.tints!.get('east'), a.tints!.get('war')], [true, ['war', 'siege', 'assault', 'east', 'raid', 'peace'], '#BBB', '#AAA']);
  // (All there is to fold is known, also what is in a folded chapter: so that everything can be folded or opened at once.)
  assert.deepEqual(l.folds, { chapters: ['A', 'B', UNSORTED].map(foldOf.chapter), events: ['war', 'siege'].map(foldOf.event) });
  assert.deepEqual(said(ask({ folded: new Set([foldOf.event('siege')]) })).slice(1, 5), ['war -3', '  siege +1', '  raid', 'peace']);
  // (Gone into, a chapter is always open; a theme with nothing of its own is there only then.)
  assert.equal(said(ask({ folded: new Set([foldOf.chapter('A')]), entered: 'A' }))[1], 'war -3');
  assert.ok(said(ask({ entered: 'T' })).includes('[T 0]'));
  assert.equal(foldOf.chapter(UNSORTED), 'chap:none');
});

test('sorted: by date the other way each level is turned round; by a column the parts stand on their own', () => {
  assert.deepEqual(said(ask({ sort: { by: 'date', down: true } })), ['[A 6]', 'peace', 'war -3', '  raid', '  siege -1', '    assault', '  [B 1]', 'east', `[${UNSORTED} 1]`, 'fair']);
  const by = (sort: ListAsks['sort'], value: NonNullable<ListAsks['value']>) => said(ask({ sort, value })).slice(1, 6);
  assert.deepEqual(by({ by: 'name', down: false }, (x) => x.name), ['assault', 'peace', 'raid', 'siege', 'war']);
  assert.deepEqual(by({ by: 'lasts', down: true }, (x) => x.ye - x.ys), ['war', 'siege', 'assault', 'raid', 'peace']);
  // (Where nothing is said, last whichever way.)
  const status = (x: Item) => (x.id === 'raid' ? 0 : x.id === 'war' ? 2 : '');
  assert.deepEqual([by({ by: 'status', down: false }, status).slice(0, 2), by({ by: 'status', down: true }, status).slice(0, 2)], [['raid', 'war'], ['war', 'raid']]);
  // (Numbers in names as a reader sorts them.)
  assert.deepEqual(said(ask({ chapters: [], homeOf: () => UNSORTED, items: [item('Day 10', 1), item('Day 9', 2)], sort: { by: 'name', down: false }, value: (x) => x.name })), ['Day 9', 'Day 10']);
});

test('looked through: only what answers, with what holds it; chapters open for it, others away', () => {
  assert.deepEqual(said(ask({ keep: (x) => x.id === 'assault', folded: new Set([foldOf.chapter('A'), foldOf.event('siege')]) })), ['[A 6]', 'war -3 (holds)', '  siege -1 (holds)', '    assault']);
  assert.deepEqual(said(ask({ keep: (x) => x.id === 'east' })), ['[A 6]', '  [B 1]', 'east']);
  assert.deepEqual(said(ask({ keep: (x) => x.id === 'war', sort: { by: 'name', down: false }, value: (x) => x.name })), ['[A 6]', 'war']);
  assert.deepEqual(said(ask({ keep: () => false })), []);
});

/** With events that have no date yet: a plan after the siege, its two steps in it, an idea at the end; a truce in the second front. */
const none = (id: string): Item => ({ ...item(id, Infinity, -Infinity), waits: true }), PLAN = none('plan'), STEP1 = none('step1'), STEP2 = none('step2'), IDEA = none('idea'), TRUCE = none('truce');
const PLACE: Record<string, { partOf?: string; after?: string | null }> = { plan: { partOf: 'war', after: 'siege' }, step1: { partOf: 'plan', after: null }, step2: { partOf: 'plan', after: 'step1' }, truce: {} };
const waiting = (more: Partial<ListAsks> = {}): ListAsks => ask({ items: [...ALL, PLAN, STEP2, STEP1, IDEA, TRUCE], homeOf: (x) => HOME[x.id] ?? (x.id === 'truce' ? 'B' : 'A'),
  outline: (_c, x) => ({ id: x.id, name: x.name, start: x.waits ? 0 : x.ys, end: x.ye > x.ys ? x.ye : null, ...(x.waits ? { waits: true, ...PLACE[x.id] } : {}) }), ...more });

test('no date yet (D689): each where it was put; nothing of them on the years', () => {
  assert.deepEqual(said(waiting()), ['[A 11]', 'war -6', '  siege -1', '    assault', '  plan -2', '    step1', '    step2', '  raid', 'peace', 'idea', '  [B 2]', 'east', 'truce', `[${UNSORTED} 1]`, 'fair']);
  const l = listOf(waiting()), rows = listRows(l, { origin: 1200, k: 100, right: 1100 }, 1200, 1212, () => 60).rows, of = (id: string) => rows[l.at.get(lineId(id))!];
  assert.deepEqual([of('plan').look, of('plan').names, of('raid').look, rows[0].look], ['empty', null, 'one', 'shut']);
  assert.deepEqual([l.rows.get(lineId('plan'))!.events, l.rows.get('A')!.from, l.rows.get('A')!.to, l.rows.get('A')!.total, l.rows.get('A')!.waits, l.rows.get('B')!.waits], [[], 1200, 1211, 6, 5, 1]);
  assert.deepEqual(listOf(waiting({ folded: new Set([foldOf.chapter('A')]) })).rows.get('A')!.events.map((x) => x.id), ['war', 'siege', 'assault', 'east', 'raid', 'peace'], 'a folded chapter: the marks of those with a date');
  assert.deepEqual(l.way('step1'), ['A', undefined].slice(0, 1).map(() => foldOf.chapter('A')).concat([foldOf.event('plan'), foldOf.event('war')]));
  // (Latest first: every level the other way round. By a column: last where it hangs on their dates.)
  assert.deepEqual(said(waiting({ sort: { by: 'date', down: true } })).slice(0, 11), ['[A 11]', 'idea', 'peace', 'war -6', '  raid', '  plan -2', '    step2', '    step1', '  siege -1', '    assault', '  [B 2]']);
  const lasts = (down: boolean) => said(waiting({ sort: { by: 'lasts', down }, value: (x) => (x.waits ? '' : x.ye - x.ys) })).slice(1, 10);
  assert.deepEqual([lasts(true)[0], lasts(true).slice(5).sort(), lasts(false).slice(5).sort()], ['war', ['idea', 'plan', 'step1', 'step2'], ['idea', 'plan', 'step1', 'step2']]);
});

test('a line being written stands where the event will; one after each chapter offers it', () => {
  const at = (write: Writing, more: Partial<ListAsks> = {}) => said(waiting({ write, ...more })), A = 'A';
  assert.deepEqual(at({ chapter: A, under: null, below: null }).slice(0, 3), ['[A 11]', '<new>', 'war -6']);
  assert.deepEqual(at({ chapter: A, under: 'war', below: null }).slice(1, 4), ['war -6', '  <new>', '  siege -1']);
  // (Beneath one with parts: after them all.)
  assert.deepEqual(at({ chapter: A, under: 'war', below: 'siege' }).slice(2, 6), ['  siege -1', '    assault', '  <new>', '  plan -2']);
  assert.deepEqual(at({ chapter: A, under: null, below: 'war' }).slice(7, 10), ['  raid', '<new>', 'peace']);
  // (In one that has no parts yet; beneath one that is gone; in one that is gone.)
  assert.deepEqual(at({ chapter: A, under: 'raid', below: null }).slice(7, 10), ['  raid', '    <new>', 'peace']);
  assert.deepEqual(at({ chapter: A, under: 'plan', below: 'gone' }).slice(4, 9), ['  plan -2', '    step1', '    step2', '    <new>', '  raid']);
  assert.deepEqual(at({ chapter: A, under: 'gone', below: null }).slice(8, 11), ['peace', 'idea', '<new>']);
  // (In none: that place is there, though nothing is in it.)
  assert.deepEqual(said(waiting({ items: [WAR], write: { chapter: UNSORTED, under: null, below: null } })), ['[A 1]', 'war', '  [B 0]', `[${UNSORTED} 0]`, '<new>']);
  assert.deepEqual(said(ask({ adds: true })), ['[A 6]', 'war -3', '  siege -1', '    assault', '  raid', 'peace', '<add>', '  [B 1]', 'east', '<add>', `[${UNSORTED} 1]`, 'fair', '<add>']);
  assert.ok(!said(ask({ adds: true, keep: () => true })).includes('<add>') && said(ask({ adds: true, entered: 'T' })).slice(-4).join() === `[T 0],[${UNSORTED} 1],fair,<add>`, 'not while something is looked for, nor in a theme');
  const l = listOf(ask({ adds: true, write: { chapter: 'B', under: null, below: 'east' } })), rows = listRows(l, { origin: 1200, k: 100, right: 1100 }, 1200, 1212, () => 60).rows;
  assert.deepEqual([rows[l.at.get(NEW_LINE)!].look, rows[l.at.get(addLineId('B'))!].look, l.rows.get(NEW_LINE)!.id], ['empty', 'empty', 'B']);
});

test('where one is written: beneath a line, a level in, a level out; and what it comes after', () => {
  const l = listOf(waiting({ adds: true })), line = (id: string) => l.lines[l.at.get(id)!], ev = (id: string) => beneath(l, line(lineId(id)));
  assert.deepEqual(beneath(l, line('A')), { chapter: 'A', under: null, below: null });
  assert.deepEqual(beneath(l, line(addLineId('A'))), { chapter: 'A', under: null, below: 'idea' });
  assert.deepEqual([ev('war'), ev('raid'), ev('peace')], [{ chapter: 'A', under: 'war', below: null }, { chapter: 'A', under: 'war', below: 'raid' }, { chapter: 'A', under: null, below: 'peace' }]);
  // (Its parts folded away: beside it.)
  const shut = listOf(waiting({ folded: new Set([foldOf.event('war')]) }));
  assert.deepEqual(beneath(shut, shut.lines[1]), { chapter: 'A', under: null, below: 'war' });
  assert.deepEqual([inward(l, ev('raid')), inward(l, ev('plan')), inward(l, inward(l, ev('peace'))!)], [{ chapter: 'A', under: 'raid', below: null }, null, null]);
  assert.deepEqual(inward(l, { chapter: 'A', under: 'war', below: 'plan' }), { chapter: 'A', under: 'plan', below: 'step2' });
  assert.deepEqual([outward(l, { chapter: 'A', under: 'plan', below: null }), outward(l, ev('raid')), outward(l, ev('peace'))], [{ chapter: 'A', under: 'war', below: 'plan' }, { chapter: 'A', under: null, below: 'war' }, null]);
  assert.deepEqual([aboveIn(l, 'plan'), aboveIn(l, 'siege'), aboveIn(l, 'truce'), aboveIn(l, 'nobody')], ['siege', null, 'east', null]);
  assert.deepEqual([comesAfter(l, ev('raid')), comesAfter(l, beneath(l, line('A')))], ['raid', null]);
  // (Latest first: beneath one is before it.)
  const down = listOf(waiting({ sort: { by: 'date', down: true } })), below = (b: string | null, under: string | null = null) => comesAfter(down, { chapter: 'A', under, below: b });
  assert.deepEqual([below('idea'), below('war'), below(null), below('raid', 'war')], ['peace', null, 'idea', 'plan']);
  // (By a column nothing is under anything, and nothing says what it comes after.)
  const flat = listOf(waiting({ sort: { by: 'name', down: false }, value: (x) => x.name })), f = beneath(flat, flat.lines[flat.at.get(lineId('raid'))!]);
  assert.deepEqual([f, inward(flat, f), comesAfter(flat, f), aboveIn(flat, 'raid')], [{ chapter: 'A', under: null, below: 'raid' }, null, undefined, null]);
});

test('no chapters: the lines alone, no heading over them; empty: nothing', () => {
  const none = ask({ chapters: [], homeOf: () => UNSORTED });
  assert.deepEqual(said(none).slice(0, 3), ['war -5', '  siege -1', '    assault']);
  assert.deepEqual(listOf(none).folds.chapters, []);
  assert.deepEqual(listOf(ask({ chapters: [], items: [] })).lines, []);
  // (A chapter with nothing in it yet has its heading, to put events into.)
  assert.deepEqual(said(ask({ items: [] })), ['[A 0]', '  [B 0]']);
});

test('on the years: the name after the bar, or before it where it would run out of the view', () => {
  const l = listOf(ask()), s = { origin: 1200, k: 100, right: 1100 }, rows = listRows(l, s, 1200, 1212, () => 60), of = (id: string) => rows.rows[l.at.get(lineId(id))!];
  assert.equal(rows.rows.length, l.lines.length);
  assert.deepEqual([of('siege').look, of('siege').y, of('siege').line, rows.rows[0].look], ['one', HEADING + LINE, LINE / 2, 'shut']);
  assert.deepEqual([of('siege').names!.names[0].x, of('siege').names!.names[0].left, of('siege').names!.names[0].b], [400, false, 400 + TO_NAME + 60]);
  // (The peace is a year before the view's end, 100 pixels: its name of 60 fits; one of 110 stands before its mark.)
  assert.equal(of('peace').names!.names[0].left, false);
  const wide = listRows(l, s, 1200, 1212, () => 110).rows[l.at.get(lineId('peace'))!].names!.names[0];
  assert.deepEqual([wide.left, wide.x, wide.a], [true, 1100, 1100 - TO_NAME - 110]);
  // (Nowhere to stand: after it, as ever.)
  assert.equal(listRows(l, s, 1200, 1201, () => 200).rows[l.at.get(lineId('war'))!].names!.names[0].left, false);
});

test('the heading stays at the top while its lines pass, and the next one pushes it up', () => {
  const l = listOf(ask()), y = (id: string) => l.lines[l.at.get(id)!].y;
  assert.equal(headingOver(l, 0), null);
  assert.deepEqual([headingOver(l, 40)!.line.id, headingOver(l, 40)!.y], ['A', 0]);
  // (Chapter B's heading is 10 pixels from the top: A's shows its last 10.)
  assert.deepEqual([headingOver(l, y('B') - 10)!.line.id, headingOver(l, y('B') - 10)!.y], ['A', 10 - HEADING]);
  assert.equal(headingOver(l, y('B')), null);
  assert.equal(headingOver(l, y('B') + 1)!.line.id, 'B');
  assert.equal(headingOver(l, l.height + 100), null);
  assert.deepEqual([lineAt(l, 0), lineAt(l, HEADING - 1), lineAt(l, HEADING), lineAt(l, 1e6)], [0, 0, 1, l.lines.length]);
  // (No heading of its own: none stays.)
  assert.equal(headingOver(listOf(ask({ chapters: [], homeOf: () => UNSORTED })), 40), null);
});

// ---- (D690) under something else than their chapters

/** A project: a war with a siege and an assault in it, a peace; a second front in a chapter of its own; an idea with no date yet. */
function project() {
  const w = new World();
  cmd.seedProject(w, 'Grouped');
  const [war, east] = ['The war', 'The east'].map((n) => cmd.createEventGroup(w, n, n === 'The war' ? '#aa0000' : '#0000aa').result!), y = (year: number) => gregorian.fromCivil({ year });
  const make = (name: string, type_id: string, group: string | null, from: number | null, to?: number) => cmd.createEvent(w, { name, type_id, start: from === null ? NO_DATE : y(from), end: to ? y(to) : null, groups: group ? [group] : [] }).result!;
  const ids = { war: make('War', 'war', war, 1200, 1210), siege: make('Siege', 'conquest', war, 1202, 1204), assault: make('Assault', 'conquest', war, 1203), peace: make('Peace', 'treaty', war, 1211), front: make('Front', 'war', east, 1205, 1207), idea: make('Idea', 'war', war, null) };
  const items = (): Item[] => w.all('event').filter((e) => e.id in Object.fromEntries(Object.values(ids).map((i) => [i, 1]))).map((e) => ({ ...item(e.id, undated(e) ? Infinity : toApproxYear(fromStore(e.start_day, e.start_ms)), undated(e) ? -Infinity : toApproxYear(fromStore(e.end_day ?? e.start_day, e.end_ms ?? 0))), e, name: e.name, of: chaptersOfEvent(w, e.id), ...(undated(e) ? { waits: true as const } : {}) })).sort((p, q) => p.ys - q.ys);
  const lines = (by: string, more: Partial<ListAsks> = {}) => { const all = items(); return listOf({ ...groupsFor(w, by, all, gregorian), items: all, folded: new Set(), entered: null, keep: null, sort: { by: 'date', down: false }, ...more }); };
  const says = (l: ReturnType<typeof lines>) => l.lines.map((x) => (x.event ? `${'  '.repeat(x.depth)}${x.event.name}` : x.extra ? `<${x.extra}>` : `[${l.rows.get(x.id)!.name} ${x.held}]`));
  return { w, war, east, ids, items, lines, says, y };
}

test('by type (D690): under another only where it is part of it and of the same type; each bar in its chapter’s colour', () => {
  const { w, ids, lines, says } = project(), l = lines('type', { adds: true });
  assert.deepEqual(says(l), ['[Conquest 2]', 'Siege', '  Assault', '<add>', '[War 3]', 'War', 'Front', 'Idea', '<add>', '[Treaty 1]', 'Peace', '<add>']);
  // (The front lies within the war's dates, but in another chapter: beside it.)
  assert.deepEqual([l.holder(ids.front), l.holder(ids.assault), l.home(ids.front), l.by], [null, ids.siege, 'type:war', 'type']);
  assert.deepEqual([l.rows.get(lineId(ids.front))!.colour, l.rows.get(lineId(ids.war))!.colour], ['#0000aa', '#aa0000']);
  // (What it is in is of another type: under the next one up that is of its own.)
  cmd.updateEvent(w, ids.siege, { type_id: 'treaty' }); cmd.updateEvent(w, ids.war, { type_id: 'conquest' });
  assert.deepEqual([lines('type').holder(ids.assault), lines('type').holder(ids.siege)], [ids.war, null]);
});

test('by status (D690): every status in its order, those with none last; empty ones offer nothing', () => {
  const { w, ids, lines, says } = project();
  setStatus(w, 'event', [ids.siege, ids.front], 'done');
  assert.deepEqual(says(lines('status', { adds: true })), ['[Draft 0]', '[To check 0]', '[Done 2]', 'Siege', 'Front', '<add>', '[Nothing to draw 0]', '[No status 4]', 'War', '  Assault', 'Peace', 'Idea', '<add>']);
  assert.deepEqual(says(lines('status', { keep: (x) => x.id === ids.front })), ['[Done 2]', 'Front']);
});

test('by period (D690): the shortest of its row that an event begins in; with no date, or of other chapters: in none', () => {
  const { w, war, ids, lines, says, y } = project(), look = newPeriodLook(w), of = (id: string, name: string, from: number, to: number, more: object = {}) => keepPeriod(w, { ...look, id, name, start: y(from), end: y(to), row: '', on: [], notes: '', made: 0, ...more } as Period);
  of('p1', 'The long age', 1200, 1300); of('p2', 'The crisis', 1202, 1206);
  assert.deepEqual(says(lines('period:')), ['[The long age 2]', 'War', 'Peace', '[The crisis 3]', 'Siege', '  Assault', 'Front', '[In no period 1]', 'Idea']);
  // (One of a chapter is of its events only.)
  changePeriods(w, ['p2'], { on: [war] });
  assert.equal(lines('period:').home(ids.front), 'period:p1');
});

test('the total of a heading (D690): the years, the land, what is still to draw, those with no date; while something is looked for, of those found', () => {
  const { ids, items, lines } = project(), all = items().map((x) => ({ ...x, land: x.id === ids.siege ? 4 : x.id === ids.front ? 3 : 0 })), told = (l: ReturnType<typeof lines>, id: string) => { const r = l.rows.get(id)!; return [Math.round(r.from), Math.round(r.to), r.total, r.waits, r.land, r.undrawn]; };
  const more = { items: all, drawn: (id: string) => id !== ids.war };
  assert.deepEqual([told(lines('type', more), 'type:war'), told(lines('type', more), 'type:conquest')], [[1200, 1210, 2, 1, 3, 1], [1202, 1204, 2, 0, 4, 0]]);
  const l = lines('type', { ...more, keep: (x) => x.id === ids.front });
  assert.deepEqual([told(l, 'type:war'), l.lines[0].held, l.narrowed, l.all('type:war')], [[1205, 1207, 1, 0, 3, 0], 3, true, [ids.front]]);
});
