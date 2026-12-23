// The Timeline page's rows (D685): what each event shows by the room there is, and that none is out of sight unsaid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beginsAt, CARDS, cardY, countWidth, laneY, layCards, layNames, layRows, seen, tallOf, xOf, yearsToFit, type Look, type RowChapter, type RowEvent, type Scale } from '../src/ui/timeline/rows.ts';

const ev = (id: string, ys: number, more: Partial<RowEvent> = {}): RowEvent => ({ id, ys, ye: ys, w: 90, small: 80, weight: 0, ...more });
/** `n` events from `a` to `b`, scattered the same way each time. */
const many = (n: number, a: number, b: number, tag = 'e'): RowEvent[] => Array.from({ length: n }, (_, i) => ev(`${tag}${i}`, a + ((i * 0.6180339887) % 1) * (b - a), { w: 60 + (i * 37) % 160, small: 55 + (i * 34) % 145, weight: i % 7 })).sort((p, q) => p.ys - q.ys);
const scale = (from: number, to: number, w: number): Scale => ({ origin: from, k: w / (to - from), right: w });
const rowsOf = (chapters: RowChapter[], from: number, to: number, w: number, room: number, more = {}) => layRows(chapters, { scale: scale(from, to, w), from, to, room, ...more });

test('names never lie over one another, and every event is named or counted once', () => {
  for (const [n, lanes] of [[8, 3], [60, 5], [300, 4], [500, 1]] as const) {
    const events = many(n, 1000, 1200), s = scale(995, 1205, 1400), laid = layNames(events, s, lanes);
    const all = [...laid.names.map((x) => x.id), ...laid.counts.flatMap((c) => c.ids)].sort();
    assert.deepEqual(all, events.map((e) => e.id).sort(), `${n} events in ${lanes} lanes`);
    for (let lane = 0; lane < lanes; lane++) {
      const at = [...laid.names, ...laid.counts].filter((x) => x.lane === lane).sort((p, q) => p.a - q.a);
      for (let i = 1; i < at.length; i++) assert.ok(at[i].a >= at[i - 1].b + 1.9, `lane ${lane}: ${at[i - 1].b} then ${at[i].a}`);
    }
    for (const x of [...laid.names, ...laid.counts]) assert.ok(x.b <= s.right + 8.5, `out at the right: ${x.b}`);
    for (const c of laid.counts) assert.ok(c.b - c.a >= countWidth(c.ids.length, c.plus) - 0.01, 'a count has the room of its number');
  }
});

test('where not all can be named, the ones asked for come first, then the key ones, then those that change the most', () => {
  const crowd = Array.from({ length: 30 }, (_, i) => ev(`e${i}`, 1500 + i * 0.01)), s = scale(1490, 1510, 600);
  const named = (events: RowEvent[]) => new Set(layNames(events, s, 3).names.map((n) => n.id));
  assert.ok(named(crowd.map((e) => (e.id === 'e17' ? { ...e, weight: 9 } : e))).has('e17'));
  const key = named(crowd.map((e, i) => (e.id === 'e17' ? { ...e, key: true } : { ...e, weight: i })));
  assert.ok(key.has('e17'));
  const asked = named(crowd.map((e, i) => (e.id === 'e17' ? { ...e, asked: true } : { ...e, key: i < 6 })));
  assert.ok(asked.has('e17'));
});

test('a name stands left of its mark where it would run out at the end of the story', () => {
  const s = scale(1000, 1100, 1000), laid = layNames([ev('early', 1010), ev('late', 1098)], s, 3), of = new Map(laid.names.map((n) => [n.id, n]));
  assert.equal(of.get('early')!.left, false);
  assert.equal(of.get('late')!.left, true);
  assert.ok(of.get('late')!.b <= xOf(s, 1098) + 4.01);
});

test('(D692) a long crowd is counted by stretches, each at its own place', () => {
  for (const lanes of [2, 3, 5]) {
    const events = many(600, 1000, 1500), s = scale(1000, 1500, 1200), laid = layNames(events, s, lanes), x = new Map(events.map((e) => [e.id, xOf(s, e.ys)]));
    assert.ok(laid.counts.length >= 4, `${laid.counts.length} counts in ${lanes} lanes`);
    for (const c of laid.counts) { const at = c.ids.map((id) => x.get(id)!), long = Math.max(...at) - Math.min(...at); assert.ok(long <= 280, `one count over ${Math.round(long)} pixels in ${lanes} lanes`); }
    assert.ok(laid.names.length >= lanes * 4, `${laid.names.length} names in ${lanes} lanes`);
  }
});

test("(D692) all events in one row, as on History's timeline: its names never lower than the lanes given", () => {
  const all: RowChapter = { id: 'all', events: many(80, 1000, 1400) };
  for (const lanes of [0, 1, 3, 7]) for (const [from, to] of [[990, 1410], [1200, 1210], [1500, 1600]]) {
    const row = layRows([all], { scale: scale(from, to, 1050), from, to, room: tallOf(lanes), low: true, lanes }).rows[0];
    assert.ok(row.h <= tallOf(lanes), `${lanes} lanes, ${from}`);
    for (const n of row.names?.names ?? []) if (row.look === 'tight' && !row.gone?.has(n.id)) assert.ok(n.lane < lanes && laneY(row, n.lane) + 8 <= tallOf(lanes));
    assert.equal(row.look, from === 1500 ? 'away' : lanes ? 'tight' : 'one');
    if (from === 1500) assert.ok(row.last && !row.next, 'what came last is known');
  }
});

test('few events are cards; an event too short to show what is inside it keeps it as its parts', () => {
  const war = ev('war', 2030, { ye: 2031 }), battle = ev('battle', 2030.4), after = ev('after', 2036);
  const ch: RowChapter = { id: 'c', events: [war, battle, after], inside: new Map([['battle', 'war']]) };
  const far = layCards(ch, scale(2028, 2040, 1500), 'big');
  assert.deepEqual(far.cards.map((c) => c.id), ['war', 'after']);
  assert.deepEqual(far.cards[0].parts, ['battle']);
  const near = layCards(ch, scale(2029.9, 2031.1, 1500), 'big');
  assert.ok(near.cards.some((c) => c.id === 'battle'), 'drawn closer, it has a card of its own');
  const laid = rowsOf([ch], 2028, 2040, 1500, 600);
  assert.equal(laid.rows[0].look, 'big');
  assert.equal(laid.counted, 0);
  assert.ok(cardY(laid.rows[0], laid.rows[0].deep - 1) + CARDS.big.h <= laid.rows[0].h, 'the row is as high as its cards');
});

test('the rows show as much as the height allows, down to lines, and fit it where they can', () => {
  const chapters = Array.from({ length: 8 }, (_, i): RowChapter => ({ id: `c${i}`, events: many(40, 1000, 1400, `c${i}-`) })), order: Look[] = ['tight', 'names', 'small', 'big'];
  let was = -1, named = 0;
  for (const room of [500, 700, 900, 1300, 2000]) {
    const laid = rowsOf(chapters, 990, 1410, 1600, room), look = Math.min(...laid.rows.map((r) => order.indexOf(r.look))), n = laid.rows.reduce((k, r) => k + (r.names?.names.length ?? 0), 0);
    assert.ok(look >= was, `${room}: no less than with less height`);
    assert.ok(n >= named || look > was, `${room}: ${n} names, ${named} before`);
    if (room >= 900) assert.ok(laid.height <= room, `${room}: ${laid.height}`);
    for (const r of laid.rows) for (const x of r.names?.names ?? []) assert.ok(laneY(r, x.lane) + 8 <= r.h, 'its lanes are inside a row');
    was = look; named = n;
  }
  assert.ok(rowsOf(chapters, 990, 1410, 1600, 180, { low: true }).rows.every((r) => r.look === 'one' && r.h === 26), 'a low timeline: one line each');
});

test('a chapter with nothing in the years in view says what comes next, or came last', () => {
  const laid = rowsOf([{ id: 'a', events: [ev('one', 1240), ev('two', 1245)] }, { id: 'b', events: [ev('before', 1100, { ye: 1120 }), ev('later', 1255)] }, { id: 'c', events: [] }], 1236, 1250, 1400, 700);
  assert.deepEqual(laid.rows.map((r) => r.look), ['big', 'away', 'empty']);
  assert.equal(laid.rows[1].next?.id, 'later');
  assert.equal(laid.rows[1].last?.id, 'before');
  assert.equal(laid.rows[0].inView, 2);
});

test('an event that began before the years in view stays named at their edge', () => {
  const events = [ev('reign', 1200, { ye: 1300 }), ...many(20, 1240, 1250)], laid = rowsOf([{ id: 'a', events }], 1238, 1252, 1200, 400), row = laid.rows[0];
  assert.ok(row.pins.some((p) => p.id === 'reign') || row.slid?.has('reign'));
  assert.ok(seen(events[0], 1238, 1252));
});

test('a card or a name slides along the left edge until its event ends, or the next one comes', () => {
  // (A hundred pixels a year: a reign of ten years, the next one in its row sixteen years after it began.)
  const s: Scale = { origin: 1200, k: 100, right: 4000 }, at = (from: number, events: RowEvent[]) => { const f = { scale: s, from, to: from + 16, room: 900 }, row = layRows([{ id: 'a', events }], f).rows[0], c = row.cards!.cards.find((q) => q.id === 'reign')!; return { c, row, left: row.pins.some((p) => p.id === 'reign') ? 12 : beginsAt(row, c) - xOf(s, from) }; };
  const long = [ev('reign', 1200, { ye: 1210 }), ev('war', 1216)];
  assert.equal(at(1199, long).left, 99, 'in its own place while its beginning is in view');
  assert.equal(at(1202, long).left, 12);
  assert.equal(at(1206, long).left, 12);
  assert.ok(Math.abs(at(1209.9, long).left - (10 - 24)) < 1e-6, 'it goes with the end of its event');
  const met = at(1207, [ev('reign', 1200, { ye: 1230 }), ...[0, 1, 2].map((i) => ev(`w${i}`, 1209.5, { ye: 1209.6 + i / 10 }))]);
  assert.ok(met.left < 12 && Math.abs(met.left + CARDS.big.w + 10 - (met.c.next - xOf(s, 1207))) < 1e-6, 'and makes room for the next in its row');
});

test('while the years are moved the rows keep their looks and heights', () => {
  const chapters: RowChapter[] = [{ id: 'a', events: many(80, 1000, 1400, 'a') }, { id: 'b', events: many(6, 1000, 1050, 'b') }], s = scale(990, 1410, 1600), rest = layRows(chapters, { scale: s, from: 990, to: 1410, room: 500 });
  const moved = layRows(chapters, { scale: s, from: 1090, to: 1510, room: 500, was: rest.kept });
  assert.deepEqual(moved.rows.map((r) => [r.look, r.h, r.y]), rest.rows.map((r) => [r.look, r.h, r.y]));
  assert.equal(moved.rows[1].inView, 0);
  assert.equal(layRows(chapters, { scale: s, from: 1090, to: 1510, room: 500 }).rows[1].look, 'away', 'at rest it is a line that says where its events are');
});

test('a story fits with a small margin, and one moment has time round it', () => {
  const f = yearsToFit(2029, 2041);
  assert.ok(f.start > 2028 && f.end < 2042 && (2041 - 2029) / (f.end - f.start) > 0.88);
  const one = yearsToFit(2030, 2030);
  assert.ok(one.end - one.start >= 2 && one.start < 2030);
  const day = yearsToFit(2030, 2030.0001, true);
  assert.ok(day.end - day.start < 0.01);
});
