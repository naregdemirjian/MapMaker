// What lies inside what among a chapter's events (S6, D247, D689), and each level's order.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holders, levels, type OutlineEvent } from '../src/domain/event-outline.ts';

const E = (id: string, start: number, end: number | null = null, more: Partial<OutlineEvent> = {}): OutlineEvent => ({ id, name: id, start, end, ...more });
/** One with no date yet. */
const W = (id: string, more: Partial<OutlineEvent> = {}): OutlineEvent => E(id, NaN, null, { waits: true, ...more });
type Shape = string | [string, Shape[]];
/** The events as a tree, in order. */
const shape = (events: OutlineEvent[]): Shape[] => {
  const given = [...events.filter((e) => !e.waits).sort((a, b) => a.start - b.start || a.name.localeCompare(b.name)), ...events.filter((e) => e.waits)], inside = holders(given), at = levels(given, inside);
  const of = (up: string | null): Shape[] => (at.get(up) ?? []).map((id) => { const kids = of(id); return kids.length ? [id, kids] : id; });
  return of(null);
};
/** The plain way: each under the shortest longer one that holds it. */
const plainly = (events: OutlineEvent[], e: OutlineEvent): string | null => {
  const hi = (x: OutlineEvent) => x.end ?? x.start, len = (x: OutlineEvent) => hi(x) - x.start;
  return events.filter((o) => !e.apart && len(o) > len(e) && o.start <= e.start && hi(o) >= hi(e)).sort((a, b) => len(a) - len(b) || a.start - b.start || a.name.localeCompare(b.name))[0]?.id ?? null;
};

test('events lie inside the shortest longer event that holds them, in order of their start', () => {
  assert.deepEqual(shape([E('war', 0, 100), E('campaign', 10, 40), E('battle', 20, 21), E('siege', 50, 60), E('treaty', 120)]), [['war', [['campaign', ['battle']], 'siege']], 'treaty']);
  assert.deepEqual(shape([E('a', 10, 20), E('b', 10, 20)]), ['a', 'b'], 'the same length: side by side');
  assert.deepEqual(shape([E('war', 10, 20), E('peace', 20)]), [['war', ['peace']]], 'a moment on its last day is in it');
  assert.deepEqual(shape([E('a', 10, 20), E('b', 15, 25)]), ['a', 'b']);
  assert.deepEqual(shape([]), []);
});

test('an event of its own is in none by its dates alone', () => {
  assert.deepEqual(shape([E('war', 0, 100), E('mission', 10, 20, { apart: true }), E('battle', 12)]), ['war', ['mission', ['battle']]]);
});

test('worked out along the time as the plain way, for a thousand arrangements', () => {
  let seed = 7;
  const r = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (let round = 0; round < 1000; round++) {
    const events = Array.from({ length: 1 + r(14) }, (_, i) => { const a = r(30); return E(`e${i}`, a, r(3) ? a + r(12) : null, r(8) ? {} : { apart: true }); }), held = holders(events);
    for (const e of events) assert.equal(held.get(e.id) ?? null, plainly(events, e), `${round}: ${e.id}`);
  }
});

test('part of another by choice, whatever the dates', () => {
  assert.deepEqual(shape([E('war', 0, 10), E('exile', 40, 50, { partOf: 'war' }), E('return', 45)]), [['war', [['exile', ['return']]]]], 'far outside it');
  assert.deepEqual(shape([E('war', 0, 100), E('campaign', 10, 40), E('plot', 20, 21, { partOf: 'war' })]), [['war', ['campaign', 'plot']]], 'not in the shorter one that holds it');
  assert.deepEqual(shape([E('war', 0, 100), E('mission', 10, 20, { apart: true, partOf: 'war' })]), [['war', ['mission']]], 'the choice before "on its own"');
  assert.deepEqual(shape([E('a', 0, 10, { partOf: 'gone' })]), ['a'], 'one that is not there counts for nothing');
});

test('no ring, whatever is said', () => {
  assert.deepEqual(shape([E('a', 0, 1, { partOf: 'b' }), E('b', 5, 6, { partOf: 'a' })]), [['b', ['a']]]);
  assert.deepEqual(shape([E('a', 0, 1, { partOf: 'a' })]), ['a']);
  // (By their dates the long war holds the campaign; by choice it is part of it.)
  assert.deepEqual(shape([E('war', 0, 100, { partOf: 'campaign' }), E('campaign', 10, 40)]), [['campaign', ['war']]]);
  let seed = 3;
  const r = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (let round = 0; round < 1000; round++) {
    const n = 2 + r(10), events = Array.from({ length: n }, (_, i) => { const a = r(30), more = { ...(r(2) ? { partOf: `e${r(n)}` } : {}), ...(r(3) ? {} : { after: r(4) ? `e${r(n)}` : null }) }; return r(3) ? E(`e${i}`, a, r(3) ? a + r(12) : null, more) : W(`e${i}`, more); });
    const held = holders(events), all: string[] = [], walk = (list: Shape[]) => { for (const x of list) if (typeof x === 'string') all.push(x); else { all.push(x[0]); walk(x[1]); } };
    for (const e of events) { let up: string | undefined = e.id, k = 0; while (up && k++ <= n) up = held.get(up); assert.ok(!up, `${round}: ${e.id} is in a ring`); }
    walk(shape(events));
    assert.deepEqual([...all].sort(), events.map((e) => e.id).sort(), `${round}: each once`);
  }
});

test('those with no date yet stand where they were put', () => {
  assert.deepEqual(shape([E('a', 0), E('b', 10), W('x', { after: 'a' }), W('y', { after: 'x' }), W('first', { after: null }), W('end')]), ['first', 'a', 'x', 'y', 'b', 'end']);
  assert.deepEqual(shape([E('war', 0, 100), W('truce', { partOf: 'war', after: 'siege' }), E('siege', 50, 60), E('fall', 70)]), [['war', ['siege', 'truce', 'fall']]]);
  assert.deepEqual(shape([W('plan'), W('one', { partOf: 'plan' }), W('two', { partOf: 'plan', after: 'one' }), E('three', 5, null, { partOf: 'plan' })]), [['plan', ['three', 'one', 'two']]], 'they can hold others, dated ones too');
  assert.deepEqual(shape([E('a', 0), W('x', { after: 'gone' }), W('y', { after: 'a' })]), ['a', 'y', 'x'], 'what it followed is gone: last');
  assert.deepEqual(shape([E('a', 0), W('x', { after: 'a' }), W('y', { after: 'a' })]), ['a', 'x', 'y'], 'two after the same: as they were made');
  assert.deepEqual(shape([E('a', 0), W('x', { after: 'y' }), W('y', { after: 'x' })]), ['a', 'x', 'y'], 'after one another');
});
