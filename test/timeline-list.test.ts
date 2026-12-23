// The List of the Timeline page (D688): a line for each event under its chapter, parts under what holds them; folded,
// sorted, looked through; the bars beside their names; the heading that stays at the top.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNSORTED } from '../src/domain/chapters.ts';
import type { EventRow } from '../src/world-model/schema.ts';
import type { Item } from '../src/ui/timeline/story.ts';
import { foldOf, HEADING, headingOver, LINE, lineAt, lineId, listOf, listRows, type ListAsks, type ListChapter } from '../src/ui/timeline/list.ts';

const item = (id: string, ys: number, ye = ys): Item => ({ id, e: { id, name: id } as EventRow, name: id, off: false, ys, ye, w: 40, small: 36, weight: 0, land: 0, of: [] });
/** A war of three battles (one of them a siege with an assault in it), a peace; a second front inside the war's chapter; a fair in none. */
const WAR = item('war', 1200, 1210), SIEGE = item('siege', 1202, 1204), ASSAULT = item('assault', 1203), RAID = item('raid', 1206), PEACE = item('peace', 1211), EAST = item('east', 1205, 1207), FAIR = item('fair', 1208);
const ALL = [WAR, SIEGE, ASSAULT, EAST, RAID, FAIR, PEACE], HOME: Record<string, string> = { war: 'A', siege: 'A', assault: 'A', raid: 'A', peace: 'A', east: 'B', fair: UNSORTED };
const chapter = (id: string, more: Partial<ListChapter> = {}): ListChapter => ({ id, name: `Chapter ${id}`, colour: `#${id}${id}${id}`, theme: false, parent: null, ...more });
const ask = (more: Partial<ListAsks> = {}): ListAsks => ({ chapters: [chapter('A'), chapter('B', { parent: 'A' }), chapter('T', { theme: true })], items: ALL, homeOf: (x) => HOME[x.id], apart: () => false, folded: new Set(), entered: null, keep: null, sort: { by: 'date', down: false }, ...more });
const said = (a: ListAsks): string[] => listOf(a).lines.map((l) => (l.event ? `${'  '.repeat(l.depth)}${l.event.name}${l.held ? (l.open ? ` -${l.held}` : ` +${l.held}`) : ''}${l.only ? ' (holds)' : ''}` : `${'  '.repeat(l.depth)}[${l.chapter} ${l.held}${l.open ? '' : ' shut'}]`));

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
  assert.deepEqual(said(ask({ apart: (_c, x) => x.id === 'raid' })).slice(1, 6), ['war -2', '  siege -1', '    assault', 'raid', 'peace']);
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
  assert.deepEqual([of('siege').names!.names[0].x, of('siege').names!.names[0].left, of('siege').names!.names[0].b], [400, false, 467]);
  // (The peace is a year before the view's end, 100 pixels: its name of 60 fits; one of 110 stands before its mark.)
  assert.equal(of('peace').names!.names[0].left, false);
  const wide = listRows(l, s, 1200, 1212, () => 110).rows[l.at.get(lineId('peace'))!].names!.names[0];
  assert.deepEqual([wide.left, wide.x, wide.a], [true, 1100, 1100 - 7 - 110]);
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
