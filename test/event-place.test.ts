// Where events stand in their chapter's list (D689): part of another by choice, those with no date yet, one level in and
// out, up and down, and what stays where it is when events go, move or get dates.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gregorian, NO_DATE, type Instant } from '../src/core-time/index.ts';
import * as cmd from '../src/domain/commands.ts';
import { homeChapter } from '../src/domain/chapters.ts';
import { placeOf } from '../src/domain/event-outline.ts';
import { moveInList, mustLie, putInList, standing, takeOut } from '../src/domain/event-place.ts';
import { eventsCsv, parseEventsCsv, shotsAcross } from '../src/domain/event-table.ts';
import { lastsSays, whenSays } from '../src/domain/event-when.ts';
import { eventsCSV } from '../src/domain/data-export.ts';
import { touchedBy } from '../src/domain/diary.ts';
import { invertDiffs, undated } from '../src/world-model/schema.ts';
import { World } from '../src/world-model/world.ts';

const Y = (y: number, m = 1): Instant => gregorian.fromCivil({ year: y, month: m, day: 1 });
type Shape = string | [string, Shape[]];
function project() {
  const w = new World();
  cmd.seedProject(w, 'Places');
  const war = cmd.createEventGroup(w, 'The war').result, peace = cmd.createEventGroup(w, 'The peace').result;
  const add = (name: string, start: Instant = NO_DATE, end?: Instant, place?: cmd.NewEvent['place'], chapter: string | null = war) => cmd.createEvent(w, { name, start, end, place, groups: chapter ? [chapter] : [] }).result as string;
  const id = (name: string) => w.rows('event').find((e) => e.name === name)!.id;
  /** A chapter's list as names. */
  const shape = (chapter: string | null = war): Shape[] => { const s = standing(w, chapter), of = (up: string | null): Shape[] => (s.levels.get(up) ?? []).map((x) => { const n = w.get('event', x)!.name, kids = of(x); return kids.length ? [n, kids] : n; }); return of(null); };
  return { w, war, peace, add, id, shape };
}

test('events with no date yet are kept where they are written', () => {
  const { w, add, id, shape } = project();
  const a = add('Mobilisation', Y(2030)), b = add('Invasion', Y(2031));
  add('Ultimatum', NO_DATE, undefined, { after: a });
  assert.deepEqual(shape(), ['Mobilisation', 'Ultimatum', 'Invasion']);
  add('Plots', NO_DATE, undefined, { after: null });
  add('Aftermath');
  assert.deepEqual(shape(), ['Plots', 'Mobilisation', 'Ultimatum', 'Invasion', 'Aftermath']);
  // Another right after the same one: between it and what followed it.
  add('Night before', NO_DATE, undefined, { after: a });
  assert.deepEqual(shape(), ['Plots', 'Mobilisation', 'Night before', 'Ultimatum', 'Invasion', 'Aftermath']);
  const e = w.get('event', id('Ultimatum'))!;
  assert.ok(undated(e)); assert.equal(e.end_day, null);
  // One with a date written among them goes by its date.
  add('Skirmish', Y(2030, 6));
  assert.deepEqual(shape(), ['Plots', 'Mobilisation', 'Night before', 'Ultimatum', 'Skirmish', 'Invasion', 'Aftermath']);
  assert.equal(b, id('Invasion'));
});

test('part of another by choice: in, out, and back to where the dates put it', () => {
  const { w, add, shape } = project();
  const war = add('The war', Y(2030), Y(2035)), treaty = add('Treaty', Y(2040)), siege = add('Siege', Y(2031), Y(2031, 3)), plan = add('A plan');
  assert.deepEqual(shape(), [['The war', ['Siege']], 'Treaty', 'A plan']);
  putInList(w, [treaty], { under: war });
  assert.deepEqual(shape(), [['The war', ['Siege', 'Treaty']], 'A plan'], 'far outside its dates');
  putInList(w, [plan], { under: war, after: siege });
  assert.deepEqual(shape(), [['The war', ['Siege', 'A plan', 'Treaty']]]);
  const again = add('A spy', NO_DATE, undefined, { under: plan });
  assert.deepEqual(shape(), [['The war', ['Siege', ['A plan', ['A spy']], 'Treaty']]]);
  takeOut(w, [again]);
  assert.deepEqual(shape(), [['The war', ['Siege', 'A plan', 'A spy', 'Treaty']]], 'right after what held it');
  assert.equal(placeOf(w.get('event', again)!.presentation).partOf, war);
  takeOut(w, [again]);
  assert.deepEqual(shape(), [['The war', ['Siege', 'A plan', 'Treaty']], 'A spy']);
  takeOut(w, [siege]);
  assert.deepEqual(shape(), [['The war', ['A plan', 'Treaty']], 'A spy', 'Siege'], 'its dates alone would put it in: kept out');
  assert.equal(placeOf(w.get('event', siege)!.presentation).apart, true);
  putInList(w, [siege], { under: war });
  assert.deepEqual(placeOf(w.get('event', siege)!.presentation), { partOf: war });
  takeOut(w, [treaty]);
  assert.deepEqual(placeOf(w.get('event', treaty)!.presentation), {}, 'nothing left to say');
  assert.throws(() => takeOut(w, [treaty]), /part of no other/);
  assert.throws(() => putInList(w, [war], { under: war }), /part of itself/);
  assert.throws(() => putInList(w, [war], { under: plan }), /"A plan" is part of "The war" itself/);
});

test('several at once: the outermost of them, in their order', () => {
  const { w, add, shape } = project();
  const war = add('War', Y(2030), Y(2035)), a = add('a'), b = add('b'), c = add('c'), a1 = add('a1', NO_DATE, undefined, { under: a });
  putInList(w, [a, a1, b], { under: war });
  assert.deepEqual(shape(), [['War', [['a', ['a1']], 'b']], 'c']);
  takeOut(w, [a, b]);
  assert.deepEqual(shape(), ['War', ['a', ['a1']], 'b', 'c']);
  moveInList(w, [b, c], -1);
  assert.deepEqual(shape(), ['War', 'b', 'c', ['a', ['a1']]]);
  moveInList(w, [b, c], -1);
  assert.deepEqual(shape(), ['b', 'c', 'War', ['a', ['a1']]]);
  moveInList(w, [b, c], -1);
  assert.deepEqual(shape(), ['b', 'c', 'War', ['a', ['a1']]], 'at the top they stay as they are');
  moveInList(w, [b], 1); moveInList(w, [b], 1); moveInList(w, [b], 1); moveInList(w, [b], 1);
  assert.deepEqual(shape(), ['c', 'War', ['a', ['a1']], 'b']);
  assert.throws(() => moveInList(w, [war], 1), /"War" has a date, and stands by it/);
});

test('what stays when others go, move, or get dates', () => {
  const { w, war, peace, add, shape } = project();
  const a = add('a', Y(2030)), b = add('b', Y(2032)), x = add('x', NO_DATE, undefined, { after: a }), y = add('y', NO_DATE, undefined, { after: x }), z = add('z', NO_DATE, undefined, { after: b });
  assert.deepEqual(shape(), ['a', 'x', 'y', 'b', 'z']);
  // The one it follows is deleted.
  let r = cmd.deleteEvents(w, [x]);
  assert.deepEqual(shape(), ['a', 'y', 'b', 'z']);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.deepEqual(shape(), ['a', 'x', 'y', 'b', 'z'], 'undone');
  r = cmd.deleteEvents(w, [a, x]);
  assert.deepEqual(shape(), ['y', 'b', 'z'], 'first now');
  w.applyDiffs(invertDiffs(r.diffs));
  // Given a date where it stands, and elsewhere.
  r = cmd.updateEvent(w, x, { start: Y(2031) });
  assert.deepEqual(shape(), ['a', 'x', 'y', 'b', 'z']);
  assert.equal(r.label, 'Give "x" its date');
  w.applyDiffs(invertDiffs(r.diffs));
  r = cmd.updateEvent(w, x, { start: Y(2040) });
  assert.deepEqual(shape(), ['a', 'y', 'b', 'z', 'x'], 'the others stay');
  w.applyDiffs(invertDiffs(r.diffs));
  // One with a date moved past them, and one that loses its date.
  r = cmd.shiftEvents(w, [a], 'year', 5);
  assert.deepEqual(shape(), ['x', 'y', 'b', 'z', 'a']);
  w.applyDiffs(invertDiffs(r.diffs));
  r = cmd.updateEvent(w, b, { start: NO_DATE });
  assert.deepEqual(shape(), ['a', 'x', 'y', 'b', 'z']);
  assert.equal(r.label, 'Take the date of "b" away');
  w.applyDiffs(invertDiffs(r.diffs));
  // Into another chapter: its parts by choice with it.
  putInList(w, [y], { under: x });
  add('last there', NO_DATE, undefined, undefined, peace);
  r = cmd.moveToChapter(w, [x], peace);
  assert.deepEqual(shape(), ['a', 'b', 'z']); assert.deepEqual(shape(peace), [['x', ['y']], 'last there']);
  w.applyDiffs(invertDiffs(r.diffs));
  cmd.setEventGroups(w, x, [peace]);
  assert.equal(homeChapter(w, y), peace);
  cmd.moveEventToGroup(w, x, peace, war);
  assert.equal(homeChapter(w, y), war);
  // What held it deleted: up into its place.
  cmd.deleteEvents(w, [x]);
  assert.deepEqual(shape(), ['a', 'y', 'b', 'z']);
  assert.equal(placeOf(w.get('event', y)!.presentation).partOf, undefined);
  assert.ok(w.get('event', z));
});

test('dates: what can be done to one that has none', () => {
  const { w, add } = project();
  const x = add('x'), a = add('a', Y(2030), Y(2031)), t = w.get('event', x)!;
  assert.throws(() => cmd.updateEvent(w, x, { end: Y(2040) }), /has no date yet: give it its start first/);
  assert.throws(() => cmd.shiftEvents(w, [x], 'year', 1), /"x" has no date yet to move it from/);
  cmd.shiftEvents(w, [x, a], 'year', 1);
  assert.equal(w.get('event', x)!.start_day, t.start_day, 'left as it is');
  assert.equal(gregorian.format({ day: w.get('event', a)!.start_day, ms: 0 }, 'year'), '2031');
  cmd.updateEvent(w, x, { start: Y(2033), end: Y(2034) });
  assert.ok(!undated(w.get('event', x)!)); assert.ok(w.get('event', x)!.end_day);
  cmd.updateEvent(w, x, { start: NO_DATE });
  assert.equal(w.get('event', x)!.end_day, null, 'its end goes with it');
  assert.equal(cmd.createEvent(w, { name: 'y', start: NO_DATE, end: Y(2040) }).diffs.length, 1);
  assert.equal(w.rows('event').find((e) => e.name === 'y')!.end_day, null);
});

test('said, written to a list and read back', () => {
  const { w, add } = project();
  const x = w.get('event', add('x'))!, a = w.get('event', add('a', Y(2030)))!;
  assert.equal(whenSays(NO_DATE, null, gregorian), 'no date yet'); assert.equal(gregorian.format(NO_DATE, 'day'), 'no date yet');
  assert.equal(lastsSays(NO_DATE, Y(2040)), ''); assert.deepEqual(shotsAcross(w, x), []);
  const csv = eventsCsv(w, [a, x], gregorian, () => []);
  assert.deepEqual(csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(',').slice(0, 3)), [['a', '1 January 2030', ''], ['x', '', '']]);
  const back = parseEventsCsv(csv, gregorian);
  assert.deepEqual(back.errors, []); assert.deepEqual(back.events.map((e) => [e.name, e.start.day, e.end]), [['a', a.start_day, null], ['x', NO_DATE.day, null]]);
  assert.deepEqual(parseEventsCsv('Name,Starts,Ends\nb,,1400\nc,soon,\n', gregorian).errors, ['Line 2 (b): it has an end but no start.', 'Line 3 (c): its start "soon" is not a date.']);
  assert.match(eventsCSV(w), /x,[^,\n]*,,/);
});

test('the diary: one that only follows another now was not worked on', () => {
  const { w, add } = project();
  const a = add('a', Y(2030)), x = add('x', NO_DATE, undefined, { after: a }), y = add('y', NO_DATE, undefined, { after: x });
  add('b', Y(2040));
  const r = cmd.deleteEvents(w, [x]);
  assert.ok(r.diffs.some((d) => d.table === 'event' && (d.after as { id: string } | null)?.id === y));
  assert.deepEqual(touchedBy(r.diffs, () => null).touches.filter((t) => t.kind === 'event').map((t) => t.id), [x]);
});

test('several written at once, inside one another', () => {
  const { w, war, shape } = project();
  cmd.createEvents(w, [
    { name: 'War', start: NO_DATE, groups: [war] }, { name: 'Plans', start: NO_DATE, groups: [war], place: { under: 0 } },
    { name: 'Spies', start: NO_DATE, groups: [war], place: { under: 1 } }, { name: 'Landing', start: Y(2030), groups: [war], place: { under: 0 } },
    { name: 'Peace', start: NO_DATE, groups: [war], place: { after: 0 } },
  ]);
  assert.deepEqual(shape(), [['War', ['Landing', ['Plans', ['Spies']]]], 'Peace']);
});

test('lines pasted into the middle of a level, and a new one with a date under one chosen', () => {
  const { w, war, add, shape } = project();
  const a = add('a', Y(2030), Y(2035)), x = add('x', NO_DATE, undefined, { after: a });
  assert.ok(x);
  cmd.createEvents(w, [{ name: 'p', start: NO_DATE, groups: [war], place: { under: null, after: a } }, { name: 'p1', start: NO_DATE, groups: [war], place: { under: 0, after: null } }, { name: 'p2', start: Y(1900), groups: [war], place: { under: 0 } }, { name: 'q', start: NO_DATE, groups: [war], place: { under: null, after: 0 } }]);
  assert.deepEqual(shape(), ['a', ['p', ['p1', 'p2']], 'q', 'x']);
  // By its dates inside it already: nothing is said. Elsewhere: part of it by choice.
  const b = add('b', Y(2031), undefined, { under: a }), c = add('c', Y(2050), undefined, { under: a });
  assert.deepEqual(placeOf(w.get('event', b)!.presentation), {}); assert.deepEqual(placeOf(w.get('event', c)!.presentation), { partOf: a });
});

test('where one must lie', () => {
  const { w, add } = project();
  const war = add('War', Y(2030), Y(2035)), a = add('a', Y(2031)), b = add('b', Y(2033)), x = add('x', NO_DATE, undefined, { under: war, after: a }), y = add('y', NO_DATE, undefined, { under: x }), lone = add('lone', NO_DATE, undefined, undefined, null);
  const says = (id: string) => { const m = mustLie(w, id); return m && { from: m.from?.name, to: m.to?.name, within: m.within?.name }; };
  assert.deepEqual(says(x), { from: 'a', to: 'b', within: 'War' });
  assert.deepEqual(says(y), { from: undefined, to: undefined, within: 'War' });
  assert.equal(says(lone), null); assert.ok(b);
});

test('whatever is done: each once, no ring, the others where they were, undone whole', () => {
  let seed = 11;
  const r = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (let round = 0; round < 60; round++) {
    const { w, war, peace, add } = project(), ids: string[] = [], chapters = [war, peace, null];
    for (let i = 0; i < 12; i++) ids.push(add(`e${i}`, r(2) ? NO_DATE : Y(2000 + r(30)), undefined, r(3) ? {} : { after: ids[r(ids.length)] ?? null }, chapters[r(8) ? 0 : 1 + r(2)]));
    const all = () => JSON.stringify(chapters.map((c) => [...standing(w, c).levels].map(([k, l]) => [k, l]).sort((a, b) => String(a[0]).localeCompare(String(b[0])))));
    for (let step = 0; step < 25; step++) {
      const there = ids.filter((id) => w.get('event', id)), one = () => there[r(there.length)], some = [...new Set([one(), ...(r(3) ? [] : [one()])])], was = all(), before = chapters.map((c) => standing(w, c)), rows = JSON.stringify(w.rows('event'));
      let done: cmd.CommandResult<unknown>, touched = new Set(some);
      try {
        const what = r(9);
        done = (what === 0 ? putInList(w, some, { under: one(), after: r(2) ? undefined : null }) : what === 1 ? takeOut(w, some) : what === 2 ? moveInList(w, some, r(2) ? 1 : -1) : what === 3 ? cmd.updateEvent(w, some[0], { start: Y(2000 + r(30)), end: r(2) ? Y(2030 + r(5)) : null })
          : what === 4 ? cmd.updateEvent(w, some[0], { start: NO_DATE }) : what === 5 && there.length > 5 ? cmd.deleteEvents(w, some) : what === 6 ? cmd.moveToChapter(w, some, chapters[r(3)]) : what === 7 ? putInList(w, some, { under: null, chapter: chapters[r(3)] }) : cmd.shiftEvents(w, some, 'year', r(9) - 4 || 1));
        if (what === 2) touched = new Set(there);
      } catch (e) { assert.match((e as Error).message, /part of|no date yet|has a date|have dates/, `${round}.${step}: ${(e as Error).stack}`); assert.equal(JSON.stringify(w.rows('event')), rows, 'a refusal changes nothing'); continue; }
      for (const [i, c] of chapters.entries()) {
        const now = standing(w, c), listed = [...now.levels.values()].flat();
        assert.deepEqual([...listed].sort(), w.rows('event').filter((e) => ids.includes(e.id) && homeChapter(w, e.id) === c).map((e) => e.id).sort(), `${round}.${step}: each once`);
        // Those not touched, with no date, that are still at their level: the same one before them of those not touched either.
        for (const [up, list] of before[i].levels) {
          const same = (l: readonly string[]) => l.filter((id) => !touched.has(id) && now.inside.get(id) === (up ?? undefined) && before[i].inside.get(id) === (up ?? undefined) && homeChapter(w, id) === c), a = same(list), b = same(now.levels.get(up) ?? []);
          assert.deepEqual(b, a, `${round}.${step}: the others stay`);
        }
      }
      if (r(3) === 0) { const after = JSON.stringify(w.rows('event')); w.applyDiffs(invertDiffs(done.diffs)); assert.equal(all(), was, `${round}.${step}: undone`); w.applyDiffs(done.diffs); assert.equal(JSON.stringify(w.rows('event')).length, after.length); }
    }
  }
});
