// How the borders of a galaxy's 2D map are shaped, and what stands beside "held" (D3053 on, docs/research/galaxy-map-2d/PLAN.md
// part 6): the settings of the map and of each power; that a map with nothing set has the borders it always had.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';
import { generateBorders } from '../src/star-borders/generate.ts';
import { DEFAULT_GALAXY, type GalaxySettings } from '../src/space/galaxy.ts';
import { newMilkyWay } from '../src/space/galaxy6-view-on.ts';
import { workGalaxies6With } from '../src/space/galaxy6-view-work.ts';
import { borderInput, groundsKey, mapGrounds, type HeldSystem, type MapGrounds } from '../src/space/galaxy-map-borders.ts';
import { mapBordersOf, type MapBorders, pairOf, SHAPE, shapeOf, withBorder, withoutPowers } from '../src/space/galaxy-map-settings.ts';
import { bordersInHand, groundsNow } from '../src/space/galaxy-map-states.ts';
import { DEFAULT_SKY, presetLook } from '../src/space/sky-look.ts';
import { spaceScene } from '../src/space/scene.ts';
import type { Holding } from '../src/space/space-renderer.ts';
import { depthAt } from '../src/star-look/name-path.ts';

const MILKY_WAY: GalaxySettings = { ...DEFAULT_GALAXY, ...newMilkyWay() }, DAY = { day: 0, ms: 0 };
const scene = spaceScene({ catalogue: 'galaxy', galaxy: MILKY_WAY } as never, DAY, () => {}), cat = scene.cat!, R = scene.radius, reach = scene.realmReach!;
/** Five powers: a middle one and four round it, some systems left free. */
const powerAt = (x: number, y: number): string => { const r = Math.hypot(x, y); return r > 0.8 * R ? '' : r < 0.17 * R ? 'middle' : ['east', 'north', 'west', 'south'][Math.floor((((Math.atan2(y, x) / Math.PI) * 2 + 4) % 4))]; };
const systems = cat.stars.filter((s) => s.minor), held: HeldSystem[] = systems.flatMap((s, i) => { const power = i % 9 ? powerAt(s.x, s.y) : ''; return power ? [{ id: String(s.id), x: s.x, y: s.y, power }] : []; });
const free = systems.filter((s) => !held.some((h) => h.id === String(s.id))).map(({ x, y }) => ({ x, y }));
const made = (set?: MapBorders, coarse?: boolean): MapGrounds => mapGrounds(held, reach, free, { ...(set ? { set } : {}), ...(coarse ? { coarse } : {}) }), plain = made();
const of = (g: MapGrounds, id: string): MapGrounds['grounds'][number] => g.grounds.find((q) => q.id === id)!, size = (g: MapGrounds, id: string): number => of(g, id).area * g.unit ** 2;
const deep = (g: MapGrounds, id: string, x: number, y: number): number => { const t = of(g, id); return t ? depthAt(t, g.h, x / g.unit, y / g.unit) * g.unit : -Infinity; };
/** The narrowest place between two powers (light-years). */
const between = (g: MapGrounds, a: string, b: string): number => { let least = Infinity; for (const r of of(g, a).rings) for (let i = 0; i < r.length; i += 2) least = Math.min(least, -deep(g, b, r[i] * g.unit, r[i + 1] * g.unit)); return least; };
/** How a border bends on the whole: the sum of its turns for its length (the smoother, the less). */
const bends = (g: MapGrounds): number => { let turn = 0, long = 0; for (const t of g.grounds) for (const r of t.rings) { const n = r.length / 2; for (let i = 0; i < n; i++) { const [a, b, c] = [i, i + 2, i + 4].map((k) => k % n), ux = r[2 * b] - r[2 * a], uy = r[2 * b + 1] - r[2 * a + 1], vx = r[2 * c] - r[2 * b], vy = r[2 * c + 1] - r[2 * b + 1]; turn += Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)); long += Math.hypot(ux, uy); } } return turn / long; };

test('with nothing set the borders are those of before the settings, to the point', () => {
  // (what the engine was asked in G2, word for word)
  const unit = 4, shape = { roundness: 1.2, bridging: 0.8, strength: 1, tidy: 1200 }, by = unit / reach;
  const before = { powers: [...new Set(held.map((s) => s.power))].map((id) => ({ id, reach: unit, ...shape })), stars: held.map((s) => ({ id: s.id, x: s.x * by, y: s.y * by, power: s.power, reach: unit, strength: 1, occupier: null, rival: null, sector: null })), handles: free.map((s) => ({ x: s.x * by, y: s.y * by, power: '', kind: 'push' as const, radius: 0 })), lines: [], areas: [], gap: 0.6, pairs: new Map() };
  assert.deepEqual(borderInput(held, reach, free), before);
  const r = generateBorders(before); assert.equal(plain.h, r.h); assert.equal(plain.grounds.length, 5); for (const t of plain.grounds) { const o = r.territories.get(t.id)!; assert.deepEqual(t.rings, o.rings); assert.deepEqual(t.field, o.field); }
  assert.equal(groundsKey('g', held, reach), groundsKey('g', held, reach, {})); assert.notEqual(groundsKey('g', held, reach, { set: { all: { gap: 1 } } }), groundsKey('g', held, reach));
});

test('one power\'s reach, its strength, its roundness: its own ground changes, and nobody\'s far from it', () => {
  const far = made({ powers: { north: { reach: 2 } } }); assert.ok(size(far, 'north') > 1.25 * size(plain, 'north'), 'twice the reach, more ground'); assert.ok(Math.abs(size(far, 'south') / size(plain, 'south') - 1) < 0.01, 'the power across the galaxy keeps its own');
  for (const s of held) assert.ok(deep(far, s.power, s.x, s.y) > 0, 'however far one reaches, every system stays in its own power\'s ground');
  assert.ok(size(made({ powers: { north: { strength: 3 } } }), 'north') > size(plain, 'north')); assert.ok(size(made({ powers: { north: { reach: 0.5 } } }), 'north') < 0.9 * size(plain, 'north'));
  const rough = made({ all: { roundness: 0 } }), round = made({ all: { roundness: 1 } }); assert.ok(bends(rough) > 1.15 * bends(round), `low: it hugs each system; high: one calm line (${bends(rough).toFixed(3)}, ${bends(round).toFixed(3)})`);
  assert.ok(size(made({ all: { bridging: 0 } }), 'west') < size(plain, 'west'));
});

test('the gap: for all, and between two alone', () => {
  const wide = made({ all: { gap: 1 } }), pair = made({ pairs: { 'east|north': { gap: 1 } } });
  assert.ok(between(plain, 'east', 'north') < 0.4 * reach); assert.ok(between(wide, 'east', 'north') > 0.8 * reach && between(wide, 'south', 'west') > 0.8 * reach);
  assert.ok(between(pair, 'east', 'north') > 0.8 * reach); assert.ok(between(pair, 'south', 'west') < 0.4 * reach, 'the others as they were');
});

test('the smallest island and hole: what is smaller goes, a power\'s main ground never, and a hole larger than that stays', () => {
  const near = held.filter((s) => s.power === 'west'), main = near.map((s) => ({ ...s })), alone = { id: 'alone', x: -0.95 * R, y: 0.6 * R, power: 'west' }, one = [...main, alone];
  const kept = mapGrounds(one, reach, free), gone = mapGrounds(one, reach, free, { set: { all: { island: 2.2 } } }); assert.ok(deep(kept, 'west', alone.x, alone.y) > 0, 'an island with a system in it is drawn'); assert.ok(deep(gone, 'west', alone.x, alone.y) < 0, 'smaller than the smallest: not drawn');
  assert.ok(Math.abs(size(gone, 'west') / (size(kept, 'west') - Math.PI * reach ** 2) - 1) < 0.02, 'and nothing else went'); assert.deepEqual(mapGrounds([alone], reach, [], { set: { all: { island: 12 } } }).grounds.length, 1, 'the only ground a power has is no island');
  const ring = (n: number): HeldSystem[] => Array.from({ length: 24 }, (_, i) => ({ id: String(i), x: n * reach * Math.cos((i * Math.PI) / 12), y: n * reach * Math.sin((i * Math.PI) / 12), power: 'a' })), inIt = [{ x: 0, y: 0 }];
  const holes = (n: number, set?: MapBorders): number => mapGrounds(ring(n), reach, inIt, set ? { set } : {}).grounds[0].rings.length - 1; assert.equal(holes(3.4), 1); assert.equal(holes(3.4, { all: { hole: 6 } }), 0, 'filled'); assert.equal(holes(3.4, { all: { hole: 0.5 } }), 1, 'wider than the smallest: kept'); assert.equal(holes(6), 1); assert.equal(holes(6, { powers: { a: { hole: 12 } } }), 0); assert.equal(holes(6, { powers: { b: { hole: 12 } } }), 1, 'another power\'s setting is not its');
});

test('the settings as kept: only what was set, within bounds; a power that is no more takes its own along', () => {
  for (const nothing of [null, 3, {}, { all: {} }, { all: { reach: 'far' } }, { powers: { a: {} } }, { powers: { a: { gap: 1 } } }, { pairs: { 'a|b': { reach: 2 } } }]) assert.equal(mapBordersOf(nothing), undefined);
  assert.deepEqual(mapBordersOf({ all: { reach: 99, gap: -1, other: 4 }, powers: { a: { roundness: 0.2 } } }), { all: { reach: 6, gap: 0 }, powers: { a: { roundness: 0.2 } } });
  let b = withBorder(undefined, 'reach', 2, 'a'); assert.deepEqual(b, { powers: { a: { reach: 2 } } }); assert.equal(shapeOf(b, 'a').reach, 2); assert.equal(shapeOf(b, 'b').reach, SHAPE.reach);
  b = withBorder(b, 'roundness', 0.1); assert.equal(shapeOf(b, 'a').roundness, 0.1, 'what a power does not set is the map\'s'); b = withBorder(b, 'gap', 0.5, 'a|c'); assert.equal(pairOf(b, 'c', 'a').gap, 0.5, 'whichever is named first'); assert.equal(pairOf(b, 'a', 'b').gap, 0.15);
  assert.deepEqual(withoutPowers(b, new Set(['a'])), { all: { roundness: 0.1 } }); assert.equal(withoutPowers(b, new Set(['z'])), null);
  b = withBorder(withBorder(withBorder(b, 'reach', undefined, 'a'), 'roundness', undefined), 'gap', undefined, 'a|c'); assert.deepEqual(b, {});
});

test('kept with the map: the design and the borders each alone, a preset keeps both, a deleted power leaves neither', () => {
  const w = new World(), id = cmd.createSpaceMap(w, 'G', 'galaxy', undefined, MILKY_WAY).result as string, look = () => spaceSettingsOf(w.get('map_space', id))?.look, a = cmd.createEntity(w, { type_id: 'polity', name: 'A' }).result as string, b = cmd.createEntity(w, { type_id: 'polity', name: 'B' }).result as string;
  cmd.setSkyLook(w, id, { ...DEFAULT_SKY, galaxyMap: { borders: { powers: { [a]: { reach: 2 } } } } }); assert.deepEqual(look()!.galaxyMap, { borders: { powers: { [a]: { reach: 2 } } } }, 'without a design chosen none is written');
  cmd.setSkyLook(w, id, { ...look()!, galaxyMap: { ...look()!.galaxyMap, design: 'atlas' } }); assert.deepEqual(look()!.galaxyMap, { design: 'atlas', borders: { powers: { [a]: { reach: 2 } } } });
  assert.ok(!('galaxyMap' in presetLook('neon')));
  cmd.deleteEntity(w, b); assert.deepEqual(look()!.galaxyMap!.borders, { powers: { [a]: { reach: 2 } } }); cmd.deleteEntity(w, a); assert.deepEqual(look()!.galaxyMap, { design: 'atlas' });
});

test('a control in the hand: quick borders follow it, one asking at a time; let go, the fine ones come and are kept', async () => {
  const asked: Array<{ more: { set?: MapBorders; coarse?: boolean }; done: (g: MapGrounds) => void }> = []; workGalaxies6With((_task, args) => new Promise((done) => { asked.push({ more: (args as { more: MapBorders }).more as never, done: done as never }); }));
  const holdings = new Map(systems.slice(0, 50).map((s) => [s.id, { owner: 'a', name: 'A', color: '#ff0000' } as Holding])), as = (n: number): { set: MapBorders } => ({ set: { all: { gap: n } } }), settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0)), g = (n: number): MapGrounds => ({ unit: n, h: 1, grounds: [] });
  try {
    bordersInHand(true); assert.equal(groundsNow(cat, reach, holdings, as(0.1)), null); assert.deepEqual(asked.map((q) => q.more), [{ set: { all: { gap: 0.1 } }, coarse: true }]); groundsNow(cat, reach, holdings, as(0.2)); groundsNow(cat, reach, holdings, as(0.3)); assert.equal(asked.length, 1);
    asked[0].done(g(1)); await settle(); assert.equal(asked.length, 2); assert.equal(asked[1].more.set!.all!.gap, 0.3, 'the newest'); asked[1].done(g(3)); await settle(); assert.equal(groundsNow(cat, reach, holdings, as(0.3))!.unit, 3); assert.equal(asked.length, 2, 'the same again asks for nothing');
    bordersInHand(false); assert.equal(groundsNow(cat, reach, holdings, as(0.3))!.unit, 3, 'the quick ones until the fine are there'); assert.deepEqual(asked[2].more, { set: { all: { gap: 0.3 } } }); asked[2].done(g(30)); await settle(); assert.equal(groundsNow(cat, reach, holdings, as(0.3))!.unit, 30); assert.equal(asked.length, 3);
  } finally { bordersInHand(false); workGalaxies6With(null as never); }
});
