// (D675) Every country's land over time, read from the map's history in one pass: gains and losses, land that comes
// back, land held from the beginning, a change that takes years, two events at one moment, a planned change; what is
// pinned to the top of the Cast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, NEG_INF, addMs, type Instant } from '../src/core-time/index.ts';
import { hasLand, holdersOf, landAt, landAtFirst, landLedger, readLand, spellsOf, standAt, turnsOf, type LandLedger } from '../src/domain/land-ledger.ts';
import { changedIn, holdersIn, landRows, type RowsWanted } from '../src/domain/land-rows.ts';
import { pins, setPinned, isPinned } from '../src/domain/pins.ts';
import { landPath, landShort, landWords } from '../src/ui/land.ts';
import { ring } from './helpers.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y });
const box = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const near = (a: number, b: number, what?: string) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${what ?? ''} ${a} is ${b}`);

function start() {
  const world = new World(), space = cmd.seedProject(world, 'Land').result.spaceId, layer = world.all('layer').find((l) => l.kind === 'partition')!.id, engine = new Engine(world);
  const country = (name: string) => cmd.createEntity(world, { type_id: 'polity', name }).result;
  const paint = (owner: string | null, pts: Array<[number, number]>, t: Instant, eventId?: string) =>
    cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(pts), value: owner, snap: 1e-9, mode: eventId ? { kind: 'new', eventId } : t.day === -Infinity ? { kind: 'correct', t } : { kind: 'change', t } } as never);
  /** What the parcels themselves say at a date, in square metres. */
  const parcels = (id: string, t: Instant) => { const arr = world.arrangement(space), m2 = world.get('map_space', space)!.radius_m! ** 2; let n = 0; for (const [f, st] of engine.partitionState(space, layer, t)) if (st.value === id) n += arr.faceArea(f) * m2; return n; };
  const read = () => landLedger(world, engine, space, layer);
  return { world, space, layer, engine, country, paint, parcels, read };
}

test('who held how much and when: gained, lost, gone, back, from the beginning', () => {
  const h = start(), [a, b, c, none] = ['A', 'B', 'C', 'Nowhere'].map(h.country);
  // (A as two boxes: the top of a wide one, a great circle, bulges past those of its halves, and a sliver would stay.)
  h.paint(a, box(0, 0, 10, 10), NEG_INF); h.paint(a, box(10, 0, 20, 10), NEG_INF); h.paint(b, box(20, 0, 30, 10), NEG_INF);
  h.paint(b, box(10, 0, 20, 10), Y(1900)); // half of A to B
  h.paint(b, box(0, 0, 10, 10), Y(1910)); // the rest: A is gone
  h.paint(a, box(0, 0, 10, 10), Y(1920)); // and back
  h.paint(c, box(20, 0, 30, 10), Y(1930)); // B's old land to C, for the first time
  h.paint(null, box(20, 0, 30, 10), Y(1940)); // to nobody: C is gone
  const L = h.read(), at = (id: string, y: number) => landAt(L.lines.get(id), Y(y));
  for (const y of [1850, 1900, 1905, 1910, 1915, 1920, 1925, 1930, 1935, 1940, 1990]) for (const id of [a, b, c, none]) {
    near(at(id, y), h.parcels(id, Y(y)), `${h.world.get('entity', id)!.name} in ${y}:`);
    assert.equal(hasLand(L.lines.get(id), Y(y)), h.parcels(id, Y(y)) > 0, `${h.world.get('entity', id)!.name} in ${y}`);
  }
  // The changes in order, each with who gave to whom.
  const names = (id: string | null) => (id ? h.world.get('entity', id)!.name : '-');
  assert.deepEqual(L.changes.map((x) => x.moves.map((m) => `${names(m.from)}>${names(m.to)}`).sort().join(' ')), ['->A ->B', 'A>B', 'A>B', 'B>A', 'B>C', 'C>-']);
  // Its marks: what was gained and lost, and what it held after.
  const last = L.lines.get(a)!.marks.slice(-3); near(last[0].lost, last[1].lost); near(last[2].gained, last[1].lost); assert.deepEqual(last.map((m) => m.parcels > 0), [true, false, true]);
  near(L.lines.get(a)!.most, h.parcels(a, Y(1800)));
  // The stretches of time with land, and where each stands at a date.
  assert.deepEqual(spellsOf(L.lines.get(a)!).map((s) => [s.from, s.to]), [[null, Y(1910)], [Y(1920), null]]);
  assert.deepEqual([standAt(L.lines.get(a), Y(1905)), standAt(L.lines.get(a), Y(1915)), standAt(L.lines.get(a), Y(1950))], [{ is: 'now' }, { is: 'gone', t: Y(1910) }, { is: 'now' }]);
  assert.deepEqual([standAt(L.lines.get(c), Y(1905)), standAt(L.lines.get(c), Y(1950)), standAt(L.lines.get(none), Y(1950))], [{ is: 'later', t: Y(1930) }, { is: 'gone', t: Y(1940) }, { is: 'never' }]);
  // Read in pieces, it is the same.
  const r = readLand(h.world, h.engine, h.space, h.layer); let n = 0, out: LandLedger | null = null; while (!out) { const s = r.next(); if (s.done) out = s.value; else n++; }
  assert.ok(n > 5, `${n} pieces`); assert.deepEqual(out.changes, L.changes);
});

test('a change that takes years: the land goes over evenly, and is held until the last of it is gone', () => {
  const h = start(), [a, b] = ['A', 'B'].map(h.country);
  h.paint(a, box(0, 0, 20, 10), NEG_INF);
  const war = cmd.createEvent(h.world, { name: 'War', type_id: 'general', start: Y(1900), end: Y(1910) } as never).result;
  cmd.annex(h.world, h.engine, { spaceId: h.space, layerId: h.layer, eventId: war, from: a, to: b, transition: { style: 'fade', start: 0, end: 1 } } as never);
  const f = h.world.all('effect').find((x) => x.event_id === war)!, end = h.engine.assignmentsOf(f.id)[0]?.end ?? h.engine.assignmentsOf(h.world.all('effect').filter((x) => x.event_id === war).at(-1)!.id)[0].end;
  const L = h.read(), whole = landAt(L.lines.get(a), Y(1890)), mid = addMs(Y(1900), ((end.day - Y(1900).day) * 864e5) / 2);
  if (end.day > Y(1900).day) {
    near(landAt(L.lines.get(a), mid) / whole, 0.5, 'half of it, half way:'); near(landAt(L.lines.get(a), mid) + landAt(L.lines.get(b), mid), whole, 'none is lost on the way:');
    assert.ok(hasLand(L.lines.get(a), mid)); assert.ok(hasLand(L.lines.get(b), mid));
    assert.deepEqual(spellsOf(L.lines.get(a)!).map((s) => s.to), [end], 'gone when it is over');
  }
  near(landAt(L.lines.get(b), Y(1950)), whole); assert.equal(landAt(L.lines.get(a), Y(1950)), 0); assert.equal(hasLand(L.lines.get(a), Y(1950)), false);
  assert.equal(L.changes.at(-1)!.eventId, war);
});

test('(D677) who held each parcel, where a line turns, and which countries a timeline has rows for', () => {
  const h = start(), [a, b, c, d] = ['A', 'B', 'C', 'D'].map(h.country);
  h.paint(a, box(0, 0, 10, 10), NEG_INF); h.paint(b, box(20, 0, 30, 10), NEG_INF); h.paint(d, box(60, 0, 70, 10), NEG_INF);
  h.paint(b, box(0, 0, 10, 10), Y(1900)); h.paint(c, box(20, 0, 30, 10), Y(1950));
  const L = h.read(), arr = h.world.arrangement(h.space), at = (lon: number, lat: number) => arr.locate([Math.cos((lat * Math.PI) / 180) * Math.cos((lon * Math.PI) / 180), Math.cos((lat * Math.PI) / 180) * Math.sin((lon * Math.PI) / 180), Math.sin((lat * Math.PI) / 180)]);
  const held = (f: number) => (holdersOf(L).get(f) ?? []).map((x) => [x.id, x.t.day]), west = at(5, 5), middle = at(25, 5);
  assert.deepEqual(held(west), [[a, -Infinity], [b, Y(1900).day]]); assert.deepEqual(held(middle), [[b, -Infinity], [c, Y(1950).day]]); assert.deepEqual(held(at(-90, 0)), [], 'never anybody’s');
  for (const m of L.changes.flatMap((x) => x.moves)) near(m.faces.reduce((n, f) => n + arr.faceArea(f), 0) * h.world.get('map_space', h.space)!.radius_m! ** 2, m.area, 'its parcels are its land:');
  const turns = turnsOf(L.lines.get(a)!);
  assert.equal(turns.length, 1); near(turns[0].was, landAt(L.lines.get(a), Y(1890))); assert.equal(turns[0].now, 0); near(turns[0].y, 1900.0, 'in years:');
  near(landAtFirst(L.lines.get(a)!), turns[0].was); assert.equal(landAtFirst(L.lines.get(c)!), 0); near(landAtFirst(L.lines.get(d)!), landAt(L.lines.get(d), Y(2000)), 'never changed:');
  // On some parcels, at any time of some years.
  const on = (f: number) => (face: number) => face === f;
  assert.deepEqual(holdersIn(L, on(west), Y(1800), Y(1850)), new Set([a])); assert.deepEqual(holdersIn(L, on(west), Y(1800), Y(1950)), new Set([a, b])); assert.deepEqual(holdersIn(L, on(west), Y(1910), Y(1950)), new Set([b]));
  assert.deepEqual(new Set(changedIn(L, Y(1890), Y(1910)).keys()), new Set([a, b])); assert.equal(changedIn(L, Y(1960), Y(1970)).size, 0);
  const rows = (w: Partial<RowsWanted>) => { const r = landRows(L, { of: 'view', inView: () => true, from: Y(1800), to: Y(2000), since: Y(1800), until: Y(2000), pinned: [], chosen: [], ...w }), n = (x: string[]) => x.map((id) => h.world.get('entity', id)!.name).join(''); return `${n(r.rows)}|${n(r.more)}`; };
  assert.equal(rows({}), 'BAC|D', 'the most changed first; the one that stays as it is waits');
  assert.equal(rows({ pinned: [d] }), 'DBAC|'); assert.equal(rows({ chosen: [d] }), 'BACD|', 'the chosen has its row'); assert.equal(rows({ since: Y(1940), until: Y(1960) }), 'BCA|D', 'the order is by the chapter’s years');
  assert.equal(rows({ from: Y(1940), to: Y(1960) }), 'BC|D', 'those that change in the years shown'); assert.equal(rows({ from: Y(1960), to: Y(1970) }), '|BCD', 'nothing changes then');
  assert.equal(rows({ inView: on(west) }), 'BA|'); assert.equal(rows({ inView: on(west), pinned: [d], chosen: [c] }), 'DBAC|'); assert.equal(rows({ inView: null }), 'BAC|D');
  assert.equal(rows({ of: 'all' }), 'BACD|'); assert.equal(rows({ of: 'changing', inView: on(west) }), 'BAC|'); assert.equal(rows({ of: 'chosen', pinned: [d], chosen: [a] }), 'DA|'); assert.equal(rows({ of: 'none', pinned: [d] }), '|');
  assert.equal(rows({ of: 'all', byName: (id) => h.world.get('entity', id)!.name }), 'ABCD|');
});

test('two events at one moment: each has what it had the last word on', () => {
  const h = start(), [a, b, c] = ['A', 'B', 'C'].map(h.country);
  h.paint(a, box(0, 0, 30, 10), NEG_INF);
  h.paint(b, box(0, 0, 20, 10), Y(1900)); h.paint(c, box(10, 0, 20, 10), Y(1900));
  const L = h.read(), there = L.changes.filter((x) => x.t.day === Y(1900).day);
  for (const id of [a, b, c]) near(landAt(L.lines.get(id), Y(1901)), h.parcels(id, Y(1901)));
  // (Nothing passes through B to C at once: A gave it.)
  assert.ok(there.every((x) => x.moves.every((m) => m.from === a)), 'all of it from A');
  assert.deepEqual(new Set(there.flatMap((x) => x.moves.map((m) => m.to))), new Set([b, c]));
});

test('its words and its small graph', () => {
  const km = 1e6, sq = { m2: 1e6 };
  assert.deepEqual([8.34e6, 16.2e6, 412_300, 9_430, 996, 38.4, 4.2, 0.42, 0.01, 0].map((k) => landShort(k * km, sq)), ['8.3M', '16M', '412k', '9,400', '1,000', '38', '4.2', '0.4', '<0.1', '0']);
  assert.equal(landShort(9_430, { m2: 1 }), '9,400', 'a town counts in square metres');
  assert.deepEqual([8.34e6, 412_300, 38.4, 4.26, 0.42, 0.0094].map((k) => landWords(k * km)), ['8.3 million km²', '412,000 km²', '38 km²', '4.3 km²', '0.4 km²', '9,400 m²']);
  const h = start(), a = h.country('A'); h.paint(a, box(0, 0, 20, 10), Y(1900)); h.paint(null, box(0, 0, 20, 10), Y(1950));
  const l = h.read().lines.get(a)!, d = (y: number) => Y(y).day;
  assert.equal(landPath(l, d(1800), d(2000), 100, 10), 'M0 9L50 9L50 1L75 1L75 9H100', 'none, all of it, none');
  assert.equal(landPath(l, d(1910), d(1920), 100, 10), 'M0 1H100'); assert.equal(landPath(l, d(1960), d(1990), 100, 10), '', 'nothing held then: no line'); assert.equal(landPath(undefined, 0, 1, 10, 10), '');
});

test('pinned to the top of the Cast: in the order pinned, taken off, undone; a thing deleted is not there', () => {
  const h = start(), w = h.world, [a, b] = ['A', 'B'].map(h.country);
  setPinned(w, 'entity', [b], true); setPinned(w, 'entity', [a, b], true);
  assert.deepEqual(pins(w), [{ kind: 'entity', id: b }, { kind: 'entity', id: a }]); assert.ok(isPinned(w, 'entity', a));
  cmd.deleteEntities(w, [b]); assert.deepEqual(pins(w).map((p) => p.id), [a]);
  setPinned(w, 'entity', [a], false); assert.deepEqual(pins(w), []); assert.equal(w.get('meta', 'pins'), undefined, 'nothing kept for nothing');
  assert.throws(() => setPinned(w, 'entity', ['no such'], true), /Choose what to pin/);
});

test('(D677) changes with dates of their own moved in time, apart from their event', () => {
  const h = start(), [a, b] = ['A', 'B'].map(h.country), war = cmd.createEvent(h.world, { name: 'War', start: Y(1900), end: Y(1910) }).result;
  h.paint(a, box(0, 0, 10, 10), NEG_INF);
  // (One without an event has a date of its own; one in an event, the event's.)
  h.paint(b, box(0, 0, 10, 10), Y(1950));
  cmd.paintTerritory(h.world, h.engine, { spaceId: h.space, layerId: h.layer, ring: ring(box(40, 0, 50, 10)), value: b, snap: 1e-9, mode: { kind: 'new', eventId: war } });
  const free = h.world.all('effect').find((f) => f.at_day === Y(1950).day)!, bound = h.world.all('effect').find((f) => f.event_id === war)!;
  assert.equal(cmd.datedApart(h.world, [free.id]), true); assert.equal(cmd.datedApart(h.world, [bound.id]), false, 'at its event’s date'); assert.equal(cmd.datedApart(h.world, []), false);
  const { diffs } = cmd.redateChanges(h.world, [free.id], cmd.shiftBy(Y(1950), Y(1960)), 'Move a change');
  assert.deepEqual(h.read().lines.get(a)!.marks.map((m) => m.t.day), [-Infinity, Y(1960).day]); assert.equal(diffs.length, 1, 'one row, one step');
  assert.throws(() => cmd.redateChanges(h.world, [bound.id], (t) => t, 'x'), /move their event/);
});
