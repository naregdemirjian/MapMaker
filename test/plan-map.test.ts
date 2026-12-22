// The plan's own map (D662, D668): countries cut, drawn, joined and taken for a note, the project untouched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import { lonLatToVec, slerp, dot, type Vec3 } from '../src/geo-kernel/vec.ts';
import { colourBeside, landIn, packRing, PlanGround, unpackRing, type OnLand } from '../src/domain/plan-map.ts';
import { readBook, type PlanLand, type PlanMap } from '../src/domain/plan.ts';
import { ring, rng, square } from './helpers.ts';

const DAY = gregorian.fromCivil({ year: 1300, month: 6, day: 1 });
function line(points: Array<[number, number]>): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = lonLatToVec(...points[i]), b = lonLatToVec(...points[i + 1]), k = Math.max(1, Math.ceil((Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180) / Math.PI));
    for (let j = 0; j < k; j++) out.push(slerp(a, b, j / k));
  }
  out.push(lonLatToVec(...points[points.length - 1]));
  return out;
}
function setup(lands: Record<string, Array<[number, number, number]>> = { Aldmark: [[0, 0, 10]], Bergholt: [[20, 0, 10]], Corvia: [[0, 30, 8]] }) {
  const world = new World(), space = cmd.seedProject(world, 'Plans').result.spaceId, layer = world.all('layer').find((l) => l.kind === 'partition')!.id, engine = new Engine(world);
  const id: Record<string, string> = {};
  for (const [name, squares] of Object.entries(lands)) {
    id[name] = cmd.createEntity(world, { type_id: 'polity', name }).result;
    for (const s of squares) cmd.paintTerritory(world, engine, { spaceId: space, layerId: layer, ring: ring(square(...s)), value: id[name], snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } });
  }
  const fresh = (): PlanMap => ({ space, branch: '', layer, day: DAY.day, ms: DAY.ms, lands: [], words: [], arrows: [] });
  const ground = new PlanGround(world, space), at = (m: PlanMap, lon: number, lat: number, g = ground) => g.view(m, engine).ownerAt(lonLatToVec(lon, lat));
  /** The same map, read again from what is kept of it, on a copy made anew. */
  const again = (m: PlanMap): { m: PlanMap; g: PlanGround } => ({ m: readBook(JSON.parse(JSON.stringify({ v: 1, notes: [{ id: 'n1', made: 1, text: '', map: m }], gone: {} }))).notes[0]?.map ?? { ...m, lands: [] }, g: new PlanGround(world, space) });
  return { world, space, layer, engine, id, fresh, ground, at, again };
}
const CUT = { snap: 1e-6, least: 1e-6, onLand: null };
const map = (m: PlanMap, lands: PlanLand[] | undefined | null): PlanMap => { assert.ok(lands); return { ...m, lands }; };

test('an outline kept as a short text is the same outline again', () => {
  const r = rng(3), one = Array.from({ length: 400 }, (_, i) => (i % 2 ? r.int(-900_000_000, 900_000_000) : r.int(-1_800_000_000, 1_800_000_000)));
  assert.deepEqual(unpackRing(packRing(one)), one);
  assert.deepEqual(unpackRing(packRing([])), []);
  assert.deepEqual(unpackRing('no ring!'), []);
  assert.match(packRing(one), /^[\w-]+$/);
});

test('a line from edge to edge: the smaller part is a new country; the project is as it was; kept and read again it is the same', () => {
  const s = setup(), m = s.fresh(), faces = s.world.arrangement(s.space).faces.size, rev = s.world.revision;
  const got = s.ground.view(m, s.engine).cut(line([[-13, 1], [13, 1]]), [s.id.Aldmark], CUT)!, made = got.made[0], next = map(m, got.lands);
  assert.equal(got.made.length, 1);
  assert.deepEqual(got.lands.map((l) => [l.id, l.made, l.name, l.takes]), [[made, true, undefined, undefined]], 'nothing is said of the country that only lost land');
  for (const [m1, g] of [[next, s.ground], Object.values(s.again(next)) as [PlanMap, PlanGround]] as Array<[PlanMap, PlanGround]>) {
    assert.equal(s.at(m1, 0, 6, g), made, 'the smaller part');
    assert.equal(s.at(m1, -9.9, 1.1, g), made, 'to its corner');
    assert.equal(s.at(m1, 0, -5, g), s.id.Aldmark);
    assert.equal(s.at(m1, 20, 5, g), s.id.Bergholt, 'the line ended inside its neighbour: that one is whole');
    assert.equal(s.at(m1, 0, 15, g), null);
    const b = g.view(m1, s.engine).borders();
    assert.equal(b.length, 1);
    assert.ok(Math.abs(Math.abs(b[0][0][0]) - 10) < 1e-3 && Math.abs(Math.abs(b[0][b[0].length - 1][0]) - 10) < 1e-3, 'the planned border runs from edge to edge, no further');
  }
  assert.equal(s.at(m, 0, 6), s.id.Aldmark, 'the map without it is as it was');
  assert.equal(s.world.revision, rev);
  assert.equal(s.world.arrangement(s.space).faces.size, faces);
  assert.equal(s.engine.valueAtPoint(s.space, s.layer, lonLatToVec(0, 6), DAY), s.id.Aldmark);
  assert.equal(s.world.get('entity', made), undefined);
});

test('through two countries at once: each is in two; a line that ends inside a country parts nothing', () => {
  const s = setup(), m = s.fresh(), v = s.ground.view(m, s.engine);
  const got = v.cut(line([[-13, 1], [33, 1]]), [s.id.Aldmark, s.id.Bergholt], CUT)!, next = map(m, got.lands);
  assert.equal(got.made.length, 2);
  assert.equal(s.at(next, 0, 6), got.made[0]);
  assert.equal(s.at(next, 20, 6), got.made[1]);
  assert.equal(s.at(next, 20, -6), s.id.Bergholt);
  const c = got.lands.map((l) => l.colour!);
  assert.notEqual(c[0], c[1], 'two new countries side by side in two colours');
  assert.equal(v.cut(line([[-13, 1], [3, 1]]), [s.id.Aldmark], CUT), null);
  assert.equal(v.cut(line([[-13, 9.99999], [13, 9.99999]]), [s.id.Aldmark], CUT), null, 'a sliver is no country');
});

test('a closed line: all within it is one country, whoever held it, and no one', () => {
  const s = setup(), m = s.fresh(), got = s.ground.view(m, s.engine).ring([ring(square(10, 10, 5))], 1e-6)!, next = map(m, got.lands), n = got.made[0];
  for (const [lon, lat] of [[7, 7], [13, 7], [7, 13], [13, 13]]) assert.equal(s.at(next, lon, lat), n);
  assert.equal(s.at(next, 3, 3), s.id.Aldmark);
  assert.equal(s.at(next, 27, 3), s.id.Bergholt);
  const { m: m2, g } = s.again(next);
  assert.equal(s.at(m2, 13, 13, g), n);
  assert.equal(s.at(m2, 3, 3, g), s.id.Aldmark);
});

test('a border taken away: the bigger takes the smaller, and with nothing else planned the map is the project\'s again', () => {
  const s = setup(), m = s.fresh(), cut = s.ground.view(m, s.engine).cut(line([[-13, 1], [13, 1]]), [s.id.Aldmark], CUT)!, next = map(m, cut.lands), v = s.ground.view(next, s.engine);
  const b = v.borderAt(lonLatToVec(2, 1.01), 0.01)!;
  assert.deepEqual(new Set([b.a, b.b]), new Set([s.id.Aldmark, cut.made[0]]));
  assert.deepEqual(v.join(b.a, b.b, null), []);
  // The project's own border, between two countries of it.
  const p = s.ground.view(m, s.engine), q = p.borderAt(lonLatToVec(10.05, 2), 0.01)!;
  assert.deepEqual(new Set([q.a, q.b]), new Set([s.id.Aldmark, s.id.Bergholt]));
  assert.equal(p.borderAt(lonLatToVec(-10, 2), 0.01), null, 'where a country ends at land of no one there is none to take away');
  assert.equal(p.borderAt(lonLatToVec(0, 2), 0.01), null);
  // A country drawn on land of no one: its border taken away, it is gone.
  const free = s.ground.view(m, s.engine).ring([ring(square(60, 10, 5))], 1e-6)!, f = s.ground.view(map(m, free.lands), s.engine), e = f.borderAt(lonLatToVec(55, 10), 0.01)!;
  assert.deepEqual(e, { a: free.made[0], b: null });
  assert.deepEqual(f.join(e.a, e.b, null), []);
});

test('one country takes another whole: said by its name, so that what the project mends later shows', () => {
  const s = setup(), m = s.fresh(), took = map(m, s.ground.view(m, s.engine).take(s.id.Aldmark, s.id.Bergholt));
  assert.deepEqual(took.lands, [{ id: s.id.Aldmark, takes: [s.id.Bergholt] }]);
  assert.equal(s.at(took, 20, 5), s.id.Aldmark);
  assert.deepEqual([...s.ground.view(took, s.engine).holders()].sort(), [s.id.Aldmark, s.id.Corvia].sort());
  // Then a part of it cut off, and the rest taken by a third.
  const cut = s.ground.view(took, s.engine).cut(line([[20, -13], [20, 13]]), [s.id.Aldmark], CUT)!, two = map(took, cut.lands);
  assert.equal(s.at(two, 25, 0), cut.made[0]);
  assert.equal(s.at(two, 15, 0), s.id.Aldmark);
  const three = map(two, s.ground.view(two, s.engine).take(s.id.Corvia, s.id.Aldmark));
  assert.deepEqual(new Set(three.lands.find((l) => l.id === s.id.Corvia)!.takes), new Set([s.id.Aldmark, s.id.Bergholt]));
  assert.equal(three.lands.find((l) => l.id === s.id.Corvia)!.land, undefined);
  for (const [lon, lat, o] of [[15, 0, s.id.Corvia], [-5, -5, s.id.Corvia], [0, 30, s.id.Corvia], [25, 0, cut.made[0]]] as Array<[number, number, string]>) assert.equal(s.at(three, lon, lat), o);
  // The project's Bergholt grows: so does the one that took it.
  cmd.paintTerritory(s.world, s.engine, { spaceId: s.space, layerId: s.layer, ring: ring(square(40, 0, 5)), value: s.id.Bergholt, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } });
  assert.ok(!s.ground.holds(s.world, s.space));
  assert.equal(s.at(took, 40, 0, new PlanGround(s.world, s.space)), s.id.Aldmark);
});

test('an island the line does not touch stays; one country over the date line is cut like any other', () => {
  const s = setup({ Aldmark: [[0, 0, 10], [40, 5, 3]], Dover: [[180, 0, 10]] }), m = s.fresh();
  const got = s.ground.view(m, s.engine).cut(line([[-13, 1], [13, 1]]), [s.id.Aldmark], CUT)!, next = map(m, got.lands);
  assert.equal(s.at(next, 40, 6), s.id.Aldmark);
  const far = s.ground.view(next, s.engine).cut(line([[167, 2], [180, 2], [-167, 2]]), [s.id.Dover], CUT)!, both = map(next, far.lands);
  for (const lon of [172, 179.9, -179.9, -172]) { assert.equal(s.at(both, lon, 5), far.made[0]); assert.equal(s.at(both, lon, -5), s.id.Dover); }
  assert.equal(both.lands.find((l) => l.id === got.made[0])!.land, next.lands[0].land, 'what did not change is kept as it was');
  const { m: m2, g } = s.again(both);
  assert.equal(s.at(m2, -172, 5, g), far.made[0]);
  assert.equal(s.at(m2, 0, 5, g), got.made[0]);
});

test('parcels that reach out over the sea: the line is carried on over it, and only land counts for which part is smaller', () => {
  // Land from 5 west to 5 east and 8 south to 8 north, in a parcel of 20 by 20 degrees; an island in its north.
  const s = setup({ Aldmark: [[0, 0, 20]] }), m = s.fresh(), land: OnLand = (lon, lat) => (Math.abs(lon) < 5 && Math.abs(lat) < 8) || (Math.abs(lon - 12) < 2 && Math.abs(lat - 2) < 3);
  const got = s.ground.view(m, s.engine).cut(line([[-5.4, -4], [5.4, -4]]), [s.id.Aldmark], { ...CUT, onLand: land })!, next = map(m, got.lands);
  assert.equal(got.made.length, 1);
  assert.equal(s.at(next, 0, -6), got.made[0], 'less land lies south');
  assert.equal(s.at(next, 0, 0), s.id.Aldmark);
  // Straight on, an island lies in the way of the second line: it goes round it, and the island stays whole.
  const two = s.ground.view(m, s.engine).cut(line([[-5.4, 2], [5.4, 2]]), [s.id.Aldmark], { ...CUT, onLand: land })!, m2 = map(m, two.lands);
  assert.equal(s.at(m2, 0, 5), two.made[0]);
  assert.equal(s.at(m2, 12, 4.5), s.at(m2, 12, -0.5));
  const a = s.ground.arr, held = s.ground.view(m, s.engine).facesOf(s.id.Aldmark);
  assert.ok(Math.abs(landIn(a, held, land) - (10 * 16 + 4 * 6) * (Math.PI / 180) ** 2) < 0.03 * (184 * (Math.PI / 180) ** 2));
});

test('two notes on one copy of the map keep apart, also after the second cut what the first had made', () => {
  const s = setup(), m = s.fresh(), one = s.ground.view(m, s.engine).cut(line([[-13, 1], [13, 1]]), [s.id.Aldmark], CUT)!, first = map(m, one.lands);
  const two = s.ground.view(m, s.engine).cut(line([[1, -13], [1, 13]]), [s.id.Aldmark], CUT)!, second = map(m, two.lands);
  for (const [lon, lat] of [[-5, 5], [5, 5]]) assert.equal(s.at(first, lon, lat), one.made[0]);
  for (const [lon, lat] of [[-5, -5], [5, -5]]) assert.equal(s.at(first, lon, lat), s.id.Aldmark);
  for (const [lon, lat] of [[5, 5], [5, -5]]) assert.equal(s.at(second, lon, lat), two.made[0]);
  assert.equal(s.ground.view(first, s.engine).borders().length, 1);
  assert.equal(s.ground.view(second, s.engine).borders().length, 1);
});

test('coasts only: no country is there; one drawn is all there is', () => {
  const s = setup(), m: PlanMap = { ...s.fresh(), coasts: true, lands: [] };
  assert.equal(s.at(m, 0, 0), null);
  const got = s.ground.view(m, s.engine).ring([ring(square(5, 0, 8))], 1e-6)!, next = map(m, got.lands);
  assert.deepEqual([...s.ground.view(next, s.engine).holders()], got.made);
  assert.equal(s.at(next, 0, 0), got.made[0]);
  const cut = s.ground.view(next, s.engine).cut(line([[-6, 0.5], [16, 0.5]]), got.made, CUT)!;
  assert.equal(s.at(map(next, cut.lands), 5, 5), cut.made[0]);
});

test('drawn through the project\'s engine: its names, its colours, who holds what; and what changed since the state before', () => {
  const s = setup(), m = s.fresh(), v0 = s.ground.view(m, s.engine), got = v0.cut(line([[-13, 1], [13, 1]]), [s.id.Aldmark], CUT)!;
  const named = map(m, got.lands.map((l) => (l.id === got.made[0] ? { ...l, name: 'Nordmark' } : l)).concat({ id: s.id.Bergholt, name: 'Burgholt', colour: '#101010' })), v = s.ground.view(named, s.engine);
  assert.equal(v.name(got.made[0]), 'Nordmark');
  assert.equal(v.name(s.id.Bergholt), 'Burgholt');
  assert.equal(v.name(s.id.Corvia), 'Corvia');
  assert.equal(v.world.get('entity', s.id.Bergholt)!.color, '#101010');
  assert.notEqual(s.world.get('entity', s.id.Bergholt)!.color, '#101010');
  assert.equal(v.engine.valueAtPoint(s.space, s.layer, lonLatToVec(0, 5), DAY), got.made[0]);
  const before = v0.engine.partitionState(s.space, s.layer, DAY), now = v.engine.partitionState(s.space, s.layer, DAY);
  assert.equal(v0.engine.stateDelta(before), null, 'drawn first: from nothing');
  const d = v.engine.stateDelta(now)!;
  assert.equal(d.from, before);
  const made = new Map(before);
  for (const f of d.removed) made.delete(f);
  for (const f of d.changed) made.set(f, now.get(f)!);
  assert.deepEqual([...made].sort((a, b) => a[0] - b[0]), [...now].sort((a, b) => a[0] - b[0]));
  assert.notEqual(v.engine.revision, v0.engine.revision);
  assert.notEqual(v.engine.revision, s.engine.revision);
  assert.equal(s.ground.view(named, s.engine), v, 'worked out once');
  assert.equal(s.ground.view({ ...named, words: [{ id: 'w', at: [0, 0], text: 'here' }] }, s.engine), v, 'words change no country');
});

test('a line cut along a border leaves its countries as they were, but not their outlines: they count as changed for drawing', () => {
  const s = setup(), m = s.fresh(), { arr } = s.ground, v = s.ground.view(m, s.engine), states = v.engine.partitionState(s.space, s.layer, DAY);
  v.engine.stateDelta(states);
  const [a, b] = [s.id.Aldmark, s.id.Bergholt].map((id) => v.facesOf(id)[0]), stamps = [a, b].map((f) => arr.faceStamp(f));
  assert.ok(s.ground.insert([line([[10, -4], [10, 4]])], false, 1e-6));
  assert.deepEqual([a, b].map((f) => [arr.faces.get(f)?.is_leaf, arr.faceStamp(f) !== stamps[0] && arr.faceStamp(f) !== stamps[1]]), [[1, true], [1, true]], 'no parcel is split, both outlines have new points');
  const now = v.engine.partitionState(s.space, s.layer, DAY), d = v.engine.stateDelta(now)!;
  assert.notEqual(now, states);
  assert.ok(d.changed.includes(a) && d.changed.includes(b));
});

test('what is kept for an outline is never another\'s: the project and its copy give their outlines numbers of their own', () => {
  const s = setup(), theirs = s.world.arrangement(s.space), { arr } = s.ground, [f] = s.ground.view(s.fresh(), s.engine).facesOf(s.id.Aldmark);
  assert.equal(arr.faceStamp(f), theirs.faceStamp(f), 'not touched yet: the same outline');
  s.ground.insert([line([[10, -4], [10, 4]])], false, 1e-6);
  cmd.paintTerritory(s.world, s.engine, { spaceId: s.space, layerId: s.layer, ring: ring(square(12, 0, 2)), value: s.id.Aldmark, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } });
  assert.notEqual(arr.faceStamp(f), theirs.faceStamp(f));
  const mine = new Set(arr.topology().facesCycles.get(f)), both = [...(theirs.topology().facesCycles.get(f) ?? [])].filter((c) => mine.has(c));
  assert.deepEqual(both, []);
});

test('land of no one within outlines: a country of it, but for its lakes and what another holds; an outline that runs back along itself takes nothing beyond', () => {
  const s = setup(), m = s.fresh(), sq = (x: number, y: number, h: number) => ring(square(x, y, h)), hole = (x: number, y: number, h: number) => [...sq(x, y, h)].reverse();
  const got = s.ground.view(m, s.engine).carve(null, [[sq(0, -30, 12), hole(0, -30, 3)], [sq(20, -30, 9)]], 1e-6)!, one = map(m, got.lands), id = got.made[0];
  assert.deepEqual([[0, -22], [0, -30], [20, -30], [40, -30], [0, 0]].map(([x, y]) => s.at(one, x, y)), [id, null, id, null, s.id.Aldmark]);
  // (Up to its neighbour, whose land it is not.)
  const two = map(one, s.ground.view(one, s.engine).carve(null, [[ring([[-12, 5], [12, 5], [12, 20], [-12, 20]])]], 1e-6)!.lands), upper = two.lands.find((l) => l.id !== id)!.id;
  assert.deepEqual([[0, 7], [0, 15], [0, 25]].map(([x, y]) => s.at(two, x, y)), [s.id.Aldmark, upper, s.id.Corvia]);
  const spur = map(two, s.ground.view(two, s.engine).carve(null, [[line([[60, 0], [70, 0], [70, 5], [90, 5], [70, 5], [70, 10], [60, 10], [60, 0]]).slice(0, -1)]], 1e-6)!.lands), third = spur.lands[2].id;
  assert.deepEqual([[65, 5], [80, 5.5], [80, 4.5], [120, 0], [0, -60]].map(([x, y]) => s.at(spur, x, y)), [third, null, null, null, null]);
  assert.equal(new Set(spur.lands.map((l) => l.colour)).size, 3, 'none has the colour of another, though none lies beside it');
  for (const [x, y] of [[0, -22], [0, -30], [20, -30], [0, 15], [65, 5], [80, 5.5], [120, 0]]) { const r = s.again(spur); assert.equal(s.at(r.m, x, y, r.g), s.at(spur, x, y), 'read again: the same'); }
});

test('where a note changed the map: round the land that changed hands, or the country named anew', () => {
  const s = setup(), box = (v: ReturnType<typeof s.ground.view>) => { const p = v.changedAt(); return p.length ? [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))].map(Math.round) : null; };
  const plain = s.fresh(), v = s.ground.view(plain, s.engine);
  assert.equal(box(v), null);
  assert.deepEqual(box(s.ground.view(map(plain, v.cut(line([[-13, 5], [13, 5]]), [s.id.Aldmark], CUT)!.lands), s.engine)), [-10, 5, 10, 10]);
  assert.deepEqual(box(s.ground.view(map(plain, [{ id: s.id.Corvia, name: 'Raven' }]), s.engine)), [-8, 22, 8, 38]);
  assert.deepEqual(box(s.ground.view(map(plain, v.take(s.id.Aldmark, s.id.Bergholt)!), s.engine)), [10, -10, 30, 10]);
  assert.equal(box(s.ground.view({ ...plain, coasts: true, lands: [] }, s.engine)), null, 'coasts only: nothing is there');
});

test('the outline of what a country holds, and of what no one does; places close to each other are told one from the next', () => {
  const s = setup(), v = s.ground.view(s.fresh(), s.engine), round = (id: string | null) => { const r = v.rimOf(id); let n = 0; for (let i = 0; i < r.length; i += 4) n += Math.hypot(r[i + 2] - r[i], r[i + 3] - r[i + 1]); return n; };
  assert.ok(Math.abs(round(s.id.Aldmark) - 80) < 0.1, 'all round it');
  assert.ok(Math.abs(round(null) - (80 + 80 - 40 + 64)) < 0.2, 'not where two countries meet');
  assert.ok(Math.abs(v.between(s.id.Aldmark, s.id.Bergholt).reduce((n, b) => { for (let i = 1; i < b.length; i++) n += Math.hypot(b[i][0] - b[i - 1][0], b[i][1] - b[i - 1][1]); return n; }, 0) - 20) < 0.1);
  const near = v.ownersNearby(), r = rng(5);
  for (let i = 0, x = 0, y = 0; i < 4000; i++) { x += r.float(-1.5, 1.5); y += r.float(-1.5, 1.5); if (Math.abs(x) > 60 || Math.abs(y) > 50) x = y = 0; const p = lonLatToVec(x, y); assert.equal(near(p), v.ownerAt(p), `${x} ${y}`); }
});

test('a new country gets a colour well apart from those beside it, and of those the one the others of the map have least', () => {
  assert.notEqual(colourBeside(['#c8553d', '#d9a441']), '#c8553d');
  for (const c of cmd.PALETTE) assert.notEqual(colourBeside([c]), c);
  const had: string[] = [];
  for (let i = 0; i < cmd.PALETTE.length; i++) had.push(colourBeside([], had));
  assert.ok(new Set(had.slice(0, 7)).size === 7 && new Set(had).size >= 9, had.join());
  assert.notEqual(colourBeside(['#3d5a80'], ['#c8553d', '#5e60ce']), '#2f7f8f', 'never close to a neighbour\'s, however seldom it is had');
});

test('many cuts, joins and takings by lot: kept and read again, the same map each time', () => {
  const r = rng(11);
  for (let round = 0; round < 6; round++) {
    const s = setup();
    let m = s.fresh();
    for (let k = 0; k < 7; k++) {
      const v = s.ground.view(m, s.engine), holders = [...v.holders()], what = r.int(0, 5);
      let lands: PlanLand[] | null | undefined;
      if (what < 3) { const y = r.float(-9, 9), x = r.float(-9, 29), up = r.bool(); lands = v.cut(line(up ? [[x, -13], [x + r.float(-3, 3), 13]] : [[-13, y], [33, y + r.float(-3, 3)]]), holders, CUT)?.lands; }
      else if (what < 4) lands = v.ring([ring(square(r.float(-8, 28), r.float(-8, 8), r.float(2, 7)))], 1e-6)?.lands;
      else { const [a, b] = [r.pick(holders), r.pick(holders)]; lands = v.take(a, b); }
      if (!lands) continue;
      m = { ...m, lands };
      const { m: m2, g } = s.again(m), now = s.ground.view(m, s.engine), then = g.view(m2, s.engine);
      for (let i = 0; i < 60; i++) { const p = lonLatToVec(r.float(-12, 32), r.float(-12, 12)); assert.equal(then.ownerAt(p), now.ownerAt(p)); }
    }
    assert.equal(s.engine.valueAtPoint(s.space, s.layer, lonLatToVec(0, 0), DAY), s.id.Aldmark);
  }
});
