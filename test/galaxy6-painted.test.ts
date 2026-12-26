// What the user puts in by hand with look 6 (D3023): rings, brushes' strokes and tints. Each lies where it was put, as much
// of it as was asked for; its dials do what they say; nothing else of the galaxy changes with it, and a galaxy without any
// is made from the same numbers as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { birthGround, brushOf, expectedRinged, gathered, groupBorn, ridgeOf, type Clusters6, type Group6 } from '../src/space/galaxy6-births.ts';
import { foundation6 } from '../src/space/galaxy6-foundation.ts';
import { packed, unpacked, WEIGH, WHOLE, type Fine6 } from '../src/space/galaxy6-make.ts';
import { givenBy, SOFT, Soft6, softLot, softTop } from '../src/space/galaxy6-soft.ts';
import { STARRIEST } from '../src/space/galaxy6-touches-glsl.ts';
import { groundKey, landKey, studioPlan, type Plan6 } from '../src/space/galaxy6-plan.ts';
import { EXT, HIDES, RADIUS, type Make6 } from '../src/space/galaxy6-settings.ts';
import { areaOf, bornIn, coverAt, coveredIn, COVERED, farthest, laidBy, LEVEL6, paintedClusters, strokesOf, tilesOf, withPainted, type Stroke6 } from '../src/space/galaxy6-touches.ts';
import { keptMap, paintsOf } from '../src/space/galaxy6-touches-make.ts';
import { measured } from '../src/space/galaxy6-view-eye.ts';
import { DRAFT, small6, TINY } from '../src/space/galaxy6-view-on.ts';
import { atUsual, type Held6 } from '../src/space/galaxy6-photo.ts';
import type { Pic } from '../src/space/galaxy6-card.ts';
import { designSet, newDesign, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { ringAt } from '../src/space/galaxy-ring-light.ts';
import { addRing, setRing } from '../src/space/galaxy-rings.ts';
import { studioShape } from '../src/space/galaxy-shape.ts';
import { applyStart, startById } from '../src/space/galaxy-starts.ts';
import { addTouch, designTouches, dropLastTouch, type Touch } from '../src/space/galaxy-touches.ts';
import { unpush } from '../src/space/galaxy-ride.ts';

const SIX = { radiusLy: 50000, bar: true, arms: 4, pitch: 14, seed: 7, systems: 0 } as Parameters<typeof newDesign>[0], BASE = newDesign(SIX, 1), LENS = applyStart(BASE, startById('lens')!);
const mean = (a: readonly number[]): number => a.reduce((s, v) => s + v, 0) / Math.max(a.length, 1), spread = (a: readonly number[]): number => { const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) ** 2))) / m; };

// ---------- The rings ----------

/** A galaxy with one ring (its dials), as its foundation has it: `N` cells a side. */
function ringedGalaxy(where: 0 | 1 | 2, dials: Record<string, number> = {}, d0 = BASE, N = 512): { p: Plan6; f: ReturnType<typeof foundation6>; at: Array<[number, number]>; wide: number; N: number } {
  let d = addRing(d0, where); const id = d.nextId - 1; for (const [k, v] of Object.entries(dials)) d = setRing(d, id, k, v);
  const p = studioPlan(d), m = studioShape(d), g = m.rings![0], k = RADIUS / m.radiusLy;
  // (its course as the shape says: galaxy-rings.ts places it, not look 6)
  return { p, f: foundation6(p.s, p.courses, N), N, wide: g.width * k, at: Array.from({ length: 180 }, (_, i): [number, number] => { const [x, y] = unpush(m, [...ringAt(g, (i / 180) * 2 * Math.PI), 0]); return [x * k, y * k]; }) };
}
/** A map's value at a place. */
const here = (a: ArrayLike<number>, N: number, x: number, y: number, step = 1, off = 0): number => a[(Math.floor(((y + EXT) * N) / (2 * EXT)) * N + Math.floor(((x + EXT) * N) / (2 * EXT))) * step + off];
/** Its values round a ring, `out` times as far out as its course. */
const round = (g: ReturnType<typeof ringedGalaxy>, a: ArrayLike<number>, step = 1, off = 0, out = 1): number[] => g.at.map(([x, y]) => here(a, g.N, x * out, y * out, step, off));

for (const [where, name] of [[0, 'round the heart'], [1, 'round the bar'], [2, 'far out']] as const) for (const [kind, d0] of [['a spiral', BASE], ['a lens-shaped galaxy', LENS]] as const) {
  test(`a ring ${name} of ${kind} lies on its course: its gas, its births, its old stars`, () => {
    const g = ringedGalaxy(where, {}, d0), bare = foundation6(studioPlan(d0).s, studioPlan(d0).courses, g.N), born = g.f.born!, plan0 = bare.plan;
    const off = 1 + (3.2 * g.wide) / mean(g.at.map(([x, y]) => Math.hypot(x, y)));
    // (the ring brings its gas; well outside it nothing has changed)
    const more = mean(round(g, g.f.plan, 4)) - mean(round(g, plan0, 4)), beyond = Math.abs(mean(round(g, g.f.plan, 4, 0, off)) - mean(round(g, plan0, 4, 0, off)));
    assert.ok(more > 3, `${more.toFixed(1)} Suns a square parsec more on it`); assert.ok(beyond < 0.15 * more, `${beyond.toFixed(2)} beyond it`);
    assert.ok(mean(round(g, born)) > 8 * mean(round(g, born, 1, 0, off)) && mean(round(g, born)) > 0.05, 'its stars are born on it'); assert.ok(mean(round(g, g.f.lights, 4, 3)) > mean(round(g, bare.lights, 4, 3)) + 0.01, 'its old stars');
    // (what the workers make of it: the births they expect lie on it too, whatever gas there is)
    const a = birthGround(g.p.s, g.f), e = expectedRinged(g.p.s, a, { n: g.N, a: Float32Array.from({ length: g.N * g.N }, (_, c) => g.f.plan[4 * c]) }, 0)!; assert.ok(e, 'births of its own'); const n = Math.round(Math.sqrt(e.length)), k = n / g.N;
    const on = mean(g.at.map(([x, y]) => here(e, n, x, y))), by = mean(g.at.map(([x, y]) => here(e, n, x * off, y * off))); assert.ok(on > 5 * by, `${on} on it, ${by} beside it (${k})`);
  });
}

test('each of a ring\'s dials does what it says', () => {
  const N = 512, far = (g: ReturnType<typeof ringedGalaxy>): number => mean(g.at.map(([x, y]) => Math.hypot(x, y)));
  const of = (dials: Record<string, number>, where: 0 | 1 | 2 = 1): ReturnType<typeof ringedGalaxy> => ringedGalaxy(where, dials, LENS, N), a = of({});
  // Where, and Its size: how far out
  assert.ok(far(of({}, 2)) > 1.7 * far(a) && far(of({}, 0)) < 0.35 * far(a)); assert.ok(Math.abs(far(of({ ringSize: 1.4 })) / far(a) - 1.4) < 0.02);
  // Its light: births, gas and old stars alike; Its star birth: more births, less old light
  const born = (g: ReturnType<typeof ringedGalaxy>): number => mean(round(g, g.f.born!)), old = (g: ReturnType<typeof ringedGalaxy>): number => mean(round(g, g.f.lights, 4, 3)), dim = of({ ringLight: 0.4 }), bright = of({ ringLight: 2.5 }), few = of({ ringBirth: 0.15 }), many = of({ ringBirth: 3 });
  assert.ok(born(bright) > 4 * born(dim) && old(bright) > 2 * old(dim)); assert.ok(born(many) > 8 * born(few) && old(few) > 1.5 * old(many));
  // Width: how broad its births lie
  const across = (g: ReturnType<typeof ringedGalaxy>): number => { const r = far(g), v = Array.from({ length: 121 }, (_, i) => 1 + ((i - 60) / 60) * 0.5), w = v.map((q) => mean(round(g, g.f.born!, 1, 0, q))), all = w.reduce((s, x) => s + x, 0), m = w.reduce((s, x, i) => s + x * v[i], 0) / all; return r * Math.sqrt(w.reduce((s, x, i) => s + x * (v[i] - m) ** 2, 0) / all); };
  const thin = across(of({ ringWidth: 0.6 })), broad = across(of({ ringWidth: 2 })); assert.ok(broad > 2 * thin, `${thin.toFixed(2)} and ${broad.toFixed(2)} units across`);
  // Clumps: from even to unequal knots with gaps
  const even = spread(round(of({ ringClumps: 0 }), of({ ringClumps: 0 }).f.born!)), g1 = of({ ringClumps: 1 }), knots = spread(round(g1, g1.f.born!)); assert.ok(even < 0.3 && knots > 3 * even, `${even.toFixed(2)} even, ${knots.toFixed(2)} in knots`);
  // Oval: drawn out
  const flat = (g: ReturnType<typeof ringedGalaxy>): number => { const r = g.at.map(([x, y]) => Math.hypot(x, y)); return Math.min(...r) / Math.max(...r); }; const [a0, a1] = [0, 0.45].map((v) => flat(of({ ringOval: v }))); assert.ok(a0 > 0.84 && a1 < 0.65, `${a0.toFixed(2)} round, ${a1.toFixed(2)} drawn out`);          // (every ring sways by some hundredths of its own)
  // Its dust: the gas of its lane, on the inner side
  const lane = (g: ReturnType<typeof ringedGalaxy>): number => mean(round(g, g.f.plan, 4, 0, 1 - (0.75 * g.wide) / far(g))); assert.ok(lane(of({ ringDust: 2.5 })) > 2.2 * lane(of({ ringDust: 0 })), 'its lane'); const d1 = of({ ringDust: 2.5 }); assert.ok(lane(d1) > 1.3 * mean(round(d1, d1.f.plan, 4, 0, 1 + (0.75 * d1.wide) / far(d1))), 'on the inner side');
  // (as the studio adds it a lane is as dark as it can be: with more dust it covers more of the ring)
  for (const where of [0, 1, 2] as const) { const covered = (v: number): number => { const g = of({ ringDust: v }, where), r = far(g); return mean(Array.from({ length: 33 }, (_, i) => mean(round(g, g.f.plan, 4, 0, 1 + ((i / 8 - 2) * g.wide) / r).map((x) => (x > 25 ? 1 : 0))))); }, few = covered(1), many = covered(3); assert.ok(many > few + 0.22, `place ${where}: ${(100 * few).toFixed(0)} and ${(100 * many).toFixed(0)} % of it covered`); }
});

// ---------- The strokes ----------

const stroke = (o: Partial<Touch> & Pick<Touch, 'what'>): Omit<Touch, 'id'> => ({ size: 3000, strength: 0.8, soft: 0.3, pts: [-20000, 12000, -4000, 22000, 14000, 20000], ...o });
const plain = (o: Partial<Stroke6>): Stroke6 => ({ what: 'dust', x: [-3, 3], y: [0, 0], wide: 0.8, strong: 1, soft: 0.3, lot: 9, broad: 0.9, ...o });
const flat = (n = 1): (() => number) => () => 0 * n;

test('a stroke lies where it was painted, whatever else is turned; no dial changes its lot', () => {
  const list = (d: GalaxyDesign): string => JSON.stringify(strokesOf(studioShape(d), 0.6, () => true)), d = addTouch(BASE, stroke({ what: 'dust' })), was = list(d);
  for (const [k, v] of [['winding', 30], ['arms', 2], ['bar', 0], ['seed', 31], ['fleece', 0.9], ['birth', 3], ['lop', 0.4], ['kind', -2]] as const) assert.equal(list(designSet(d, k, v)), was, k);
  const s = strokesOf(studioShape(d), 0.6, () => true)!.list[0], ly = studioShape(d).radiusLy / RADIUS; assert.deepEqual([s.x[0] * ly, s.y[0] * ly, s.wide * ly].map(Math.round), [-20000, 12000, 3000]);
  // (a galaxy of another size: as many light-years, and the picture of it is as many units smaller)
  const big = strokesOf(studioShape(designSet(d, 'size', 100000)), 0.6, () => true)!.list[0], ly2 = studioShape(designSet(d, 'size', 100000)).radiusLy / RADIUS; assert.deepEqual([big.x[0] * ly2, big.wide * ly2].map(Math.round), [-20000, 3000]); assert.equal(big.lot, s.lot);
});

test('hard and soft, faint and strong are told apart; nothing lies further off than the tiles reach', () => {
  // (a hard one is even to its edge, a soft one fades from its middle on)
  assert.ok(coverAt(0.38, 1, 0) === 1 && coverAt(0.6, 1, 0) === 0); assert.ok(coverAt(0.38, 1, 1) < 0.5 && coverAt(0.6, 1, 1) > 0.05);
  assert.equal(laidBy(0, 5, 10, 1, 0.3), coverAt(0, 1, 0.3)); assert.ok(laidBy(0, 0, 10, 1, 0.3) < 0.4, 'its ends run out'); assert.equal(laidBy(0, 0, 0, 1, 0.3), 1, 'a dab has none'); assert.equal(laidBy(0, 0, 0.5, 1, 0.3), 1);
  for (const k of [plain({ soft: 0 }), plain({ soft: 1, wide: 0.05 }), plain({ soft: 1, wide: 4 })]) assert.ok(farthest(k) < 1.8 && farthest(k) > 0.7, String(farthest(k)));
  // (every place of a stroke lies in one of its tiles, and a tile knows each piece of the course near it)
  const k = plain({ x: Array.from({ length: 60 }, (_, i) => 6 * Math.cos(i / 9)), y: Array.from({ length: 60 }, (_, i) => 6 * Math.sin(i / 9)), wide: 0.5 }), side = 0.4, t = tilesOf([{ stroke: k, much: [1, 0] }], side, 0.02), has = new Set<number>();
  for (let n = 0; n < t.n; n++) has.add(t.tiles[12 * n + 1] * 1000 + t.tiles[12 * n]);
  k.x.forEach((x, i) => { for (const [u, v] of [[0, 0], [0.4, 0], [0, 0.4], [-0.4, 0], [0, -0.4]]) assert.ok(has.has(Math.floor((k.y[i] + v + EXT) / side) * 1000 + Math.floor((x + u + EXT) / side)), `${x + u}, ${k.y[i] + v}`); });
  // (narrower than two and a half cells it is laid so wide, and so much thinner)
  const fine = tilesOf([{ stroke: plain({ wide: 0.01 }), much: [40, 0] }], side, 0.02); assert.ok(Math.abs(fine.tiles[4] - 0.05) < 1e-6 && Math.abs(fine.tiles[6] - 8) < 1e-5);
});

/** What is born of a stroke in this galaxy. */
function bornOf(o: Partial<Touch> & Pick<Touch, 'what'>, d0 = BASE): { c: ReturnType<typeof paintedClusters>; s: Make6; ly: number; k: Stroke6 } {
  const p = studioPlan(addTouch(d0, stroke(o))); return { c: paintedClusters(p.s, flat()), s: p.s, ly: p.ly, k: p.s.strokes!.list[0] };
}
/** How far from a stroke's course each cluster lies (brushes). */
const offOf = (c: Clusters6, k: Stroke6): number[] => Array.from({ length: c.n }, (_, i) => { let best = 1e9; for (let p = 1; p < k.x.length; p++) { const u = k.x[p] - k.x[p - 1], v = k.y[p] - k.y[p - 1], a = c.x[i] - k.x[p - 1], b = c.y[i] - k.y[p - 1], t = Math.min(Math.max((a * u + b * v) / (u * u + v * v || 1), 0), 1); best = Math.min(best, Math.hypot(a - t * u, b - t * v)); } return best / k.wide; });
const mass = (c: Clusters6): number => c.mass.subarray(0, c.n).reduce((a, v) => a + v, 0);

test('the stars painted lie along the stroke, as many as its strength says, of the ages its brush is for', () => {
  for (const what of ['birth', 'stars'] as const) {
    const a = bornOf({ what }), faint = bornOf({ what, strength: 0.2 }), off = offOf(a.c, a.k).sort((x, y) => x - y);
    assert.ok(a.c.n > 3000, `${a.c.n} clusters`); assert.ok(off[Math.floor(0.5 * a.c.n)] < 0.4 && off[Math.floor(0.98 * a.c.n)] < 0.95, `half within ${off[Math.floor(0.5 * a.c.n)].toFixed(2)} brushes, nearly all within ${off[Math.floor(0.98 * a.c.n)].toFixed(2)}`);
    assert.ok(Math.abs(mass(a.c) / mass(faint.c) / 4 - 1) < 0.25, `${(mass(a.c) / mass(faint.c)).toFixed(2)} times as much for four times the strength`);
    // (as much as the soft picture, which strews them evenly, takes it for)
    const soft = Array.from({ length: 10 }, (_, g) => bornIn(a.s, what, g, 1)).reduce((x, y) => x + y, 0) * 0.8 * (areaOf(a.k) / (2 * EXT) ** 2) * LEVEL6[what]; assert.ok(a.c.n / soft > 0.6 && a.c.n / soft < 1.6, `${a.c.n} clusters, ${Math.round(soft)} expected`);
    const young = a.c.age.subarray(0, a.c.n).filter((v) => v < 8).length / a.c.n; assert.ok(what === 'birth' ? young > 0.02 : young === 0, `${young.toFixed(4)} of them newborn`);
  }
});

test('a stroke past the disc\'s edge is there as one within it, though the galaxy\'s own young light ends there', () => {
  const R = studioShape(BASE).radiusLy, a = bornOf({ what: 'stars', size: 5000, soft: 0.5, pts: [0.45 * R, 0, 1.3 * R, 0] }).c, between = (from: number, to: number): number => { let m = 0; for (let i = 0; i < a.n; i++) if (a.x[i] > from * RADIUS && a.x[i] < to * RADIUS) m += a.mass[i]; return m / (to - from); }, far = between(0.95, 1.2) / between(0.55, 0.8);
  assert.ok(far > 0.6 && far < 1.7, `${far.toFixed(2)} of what lies further in`);
  // (what is born of it counts in full to the end of the map; as much of the galaxy's own there hardly does)
  const s = studioPlan(BASE).s, arc = (r: number): number[] => Array.from({ length: 80 }, (_, i) => r * R * (i % 2 ? Math.sin(0.7 + 0.004 * i) : Math.cos(0.7 + 0.004 * i))), born = (r: number, held: boolean): number => { const { c } = bornOf({ what: 'birth', size: 4000, pts: arc(r) }), k = c.mass.reduce((m, v, i) => m + (c.age[i] < 10 ? v : 0), 0); return packed(s, held ? c : { ...c, held: undefined }).born / k; };
  assert.ok(Math.abs(born(0.97, true) / born(0.5, true) - 1) < 1e-6); assert.ok(born(0.97, false) < 0.6 * born(0.5, false));
});

test('the same stroke is the same stars, whatever lies about it; undone, nothing is left of it', () => {
  const a = bornOf({ what: 'stars' }).c, more = addTouch(addTouch(designSet(BASE, 'winding', 28), stroke({ what: 'stars' })), stroke({ what: 'birth', pts: [9000, -20000, 20000, -9000] })), both = paintedClusters(studioPlan(more).s, flat()), n = a.n;
  // (Stars' has none of the newborn, so it stands among the older ones: the first of these)
  assert.deepEqual(both.x.subarray(both.young, both.young + 0), new Float32Array(0)); const has = new Set(Array.from(both.key)); let lost = 0; for (let i = 0; i < n; i++) if (!has.has(a.key[i])) lost++; assert.equal(lost, 0);
  const back = dropLastTouch(addTouch(BASE, stroke({ what: 'birth' }))); assert.equal(groundKey(studioPlan(back)), groundKey(studioPlan(BASE))); assert.deepEqual(studioPlan(back), studioPlan(BASE)); assert.equal(designTouches(back).length, 0);
});

test('strokes leave the galaxy\'s foundation and its own stars alone; a tint and Old light leave all its gas and births', () => {
  const a = studioPlan(BASE); for (const k of ['strokes', 'older', 'tints', 'rings'] as const) assert.equal(k in a.s, false, k);
  for (const what of ['birth', 'stars', 'dust', 'clear'] as const) { const b = studioPlan(addTouch(BASE, stroke({ what }))); assert.equal(landKey(b), groundKey(a), what); assert.notEqual(groundKey(b), groundKey(a), what); }
  for (const what of ['old', 'tint'] as const) assert.equal(groundKey(studioPlan(addTouch(BASE, stroke({ what, ...(what === 'tint' ? { tint: '#46c8c0' } : {}) })))), groundKey(a), what);
  assert.equal(studioPlan(addTouch(BASE, stroke({ what: 'tint', tint: '#46c8c0' }))).s.tints!.list[0].tint, 0x46 + 256 * 0xc8 + 65536 * 0xc0);
  // (its own clusters out of a list with painted ones beside them: the same to the last bit)
  const s = a.s, r = (n: number, k: number): Float32Array => Float32Array.from({ length: n }, (_, i) => ((i * 7919 + k * 104729) % 1000) / 77), n = 300, own: Clusters6 = { n, young: 90, x: r(n, 1), y: r(n, 2), z: r(n, 3), mass: r(n, 4), age: r(n, 5), key: Uint32Array.from({ length: n }, (_, i) => i * 2654435761) }, more = bornOf({ what: 'birth' }).c, was = packed(s, own), now = packed(s, withPainted(own, more));
  assert.equal(now.n, n + more.n); assert.deepEqual(unpacked(now), own); assert.deepEqual(unpacked(was), own); assert.equal(now.norm, was.norm); assert.deepEqual(now.mine!.recent, was.recent);
});

test('the strokes are laid in the order they were painted: Clear takes what was there before it', () => {
  const d = [stroke({ what: 'dust' }), stroke({ what: 'birth' }), stroke({ what: 'clear' }), stroke({ what: 'stars' }), stroke({ what: 'dust', strength: 0.4 })].reduce(addTouch, BASE), p = paintsOf(studioPlan(d).s);
  assert.deepEqual(p.map((x) => [x.clear, x.list.length]), [[false, 2], [true, 1], [false, 1]]); assert.ok(p[0].list[0].much[0] > 1.9 * p[2].list[0].much[0]);
});

test('the camera sets itself by the galaxy as it is without what is put in by hand', () => {
  // (its rings: by the rest of the plane)
  assert.equal(coveredIn(studioPlan(BASE).s), null); const g = ringedGalaxy(1), c = coveredIn(g.p.s)!, off = 1 + (5 * g.wide) / mean(g.at.map(([x, y]) => Math.hypot(x, y))), lit = (out: number): number[] => g.at.map(([x, y]) => here(c, COVERED, x * out, y * out));
  assert.ok(mean(lit(1)) > 0.4, 'on it'); assert.equal(Math.max(...lit(off)), 0, 'elsewhere');
  // (what is painted: by the maps from before it, whatever a stroke has changed; a galaxy with nothing painted is seen as it is)
  const pic = (w: number): Pic => ({ w }) as Pic, plain = { gas: pic(1), haze: pic(2), light: pic(3), facts: { glow: 5, own: null } } as unknown as Held6, bare = { gas: pic(4), haze: pic(5), glow: 6 }, seen = atUsual({ ...plain, tint: pic(7), bare });
  assert.equal(atUsual(plain), plain); assert.deepEqual([seen.gas.w, seen.haze.w, seen.light.w, seen.tint, seen.facts.glow], [4, 5, 3, null, 6]); assert.equal(atUsual({ ...plain, bare: { light: pic(8) } }).light.w, 8);
  // (and what is bright in what is painted is held back all the same)
  const w = 120, h = 70, light = (much: number): Float32Array => Float32Array.from({ length: w * h * 4 }, (_, i) => { const x = (i >> 2) % w - 60, y = Math.floor(i / 4 / w) - 35; return Math.exp(-(x * x + y * y) / 300) + (Math.hypot(x - 24, y) < 7 ? much : 0); });
  const was = measured(light(0), w, h, undefined, 4), is = measured(light(60), w, h, undefined, 4, undefined, null, was.level); assert.equal(is.level, was.level); assert.ok(is.share < 0.8 * was.share, `${is.share} for ${was.share}`);
});

test('four hundred strokes are worked out in a moment', () => {
  let d = LENS; for (let i = 0; i < 400; i++) { const a = i * 2.4, r = 2000 + 60 * i; d = addTouch(d, stroke({ what: (['birth', 'dust', 'stars', 'clear'] as const)[i % 4], size: 400 + 7 * i, pts: Array.from({ length: 24 }, (_, j) => (j % 2 ? Math.sin(a + (j >> 1) * 0.05) : Math.cos(a + (j >> 1) * 0.05)) * r) })); }
  assert.equal(designTouches(d).length, 400); const t0 = performance.now(), s = studioPlan(d).s, c = paintedClusters(s, flat()), ms = performance.now() - t0;
  assert.ok(c.n > 20000 && c.n < 700000, `${c.n} clusters`); assert.ok(ms < 20000, `${Math.round(ms)} ms`);
});

test('the finest brush paints a stroke of stars, not a dot here and there, on the largest galaxy too, with the light of its breadth; many strokes together stay within bounds', () => {
  const painted = (size: number, brush: number, pts: number[], what: Touch['what'] = 'birth'): { c: ReturnType<typeof paintedClusters>; k: Stroke6 } => { const { s } = studioPlan(addTouch(newDesign({ ...SIX, radiusLy: size }, 1), stroke({ what, size: brush, strength: 0.8, soft: 0.5, pts }))); return { c: paintedClusters(s, () => 0), k: s.strokes!.list[0] }; };
  // (a long slanting stroke: its box is thousands of millions of the brush's cells)
  for (const [size, long] of [[50000, 12000], [500000, 90000]] as const) {
    const { c, k } = painted(size, 10, [Math.round(0.8 * size), Math.round(-0.3 * size), Math.round(0.8 * size - 0.8 * long), Math.round(-0.3 * size + 0.6 * long)]), u = k.x[1] - k.x[0], v = k.y[1] - k.y[0], l = Math.hypot(u, v), tenth = new Array<number>(10).fill(0);
    assert.ok(c.n > (2 * l) / k.wide && c.n <= 150000, `${size}: ${c.n} star groups on ${Math.round(l / k.wide)} widths`);
    for (let i = 0; i < c.n; i++) { const x = c.x[i] - k.x[0], y = c.y[i] - k.y[0], at = (x * u + y * v) / (l * l); assert.ok(Math.abs(x * v - y * u) / l < 4 * k.wide, 'beside the stroke'); tenth[Math.min(Math.max(Math.floor(10 * at), 0), 9)]++; }
    assert.ok(Math.min(...tenth) > 0.08 * mean(tenth), `none of it is bare: ${tenth}`);
  }
  const mass = (brush: number): number => painted(50000, brush, [-20000, 9000, 18000, 21000]).c.mass.reduce((a, v) => a + v, 0);
  assert.ok(Math.abs(mass(60) / mass(300) / 0.2 - 1) < 0.35, `${mass(60) / mass(300)}`);
  let d = BASE; for (let i = 0; i < 8; i++) d = addTouch(d, stroke({ what: 'stars', size: 12000, strength: 1, pts: [-40000, -35000 + 10000 * i, 40000, -35000 + 10000 * i] }));
  const all = paintedClusters(studioPlan(d).s, () => 0).n; assert.ok(all > 200000 && all < 560000, `${all}`);
});

// ---------- In every kind and size of galaxy ----------

const startOf = (id: string): GalaxyDesign => applyStart(BASE, startById(id)!);
/** A plan's gas (its foundation's, without the flows), and the clusters born in it as one list; `only`: of these groups of ages. */
function clustersOf(p: Plan6, only: (g: number) => boolean = () => true, N = 128): { gas: Float32Array; groups: Group6[]; c: Clusters6 } {
  const f = foundation6(p.s, p.courses, N), gas = Float32Array.from({ length: N * N }, (_, c) => f.plan[4 * c]), a = birthGround(p.s, f), none = { n: 0, x: new Float32Array(0), y: new Float32Array(0), z: new Float32Array(0), mass: new Float32Array(0), age: new Float32Array(0), key: new Uint32Array(0) };
  const groups = Array.from({ length: 10 }, (_, g) => (only(g) ? groupBorn(p.s, a, { n: N, a: gas }, g) : none)); return { gas, groups, c: gathered(p.s, groups) };
}

test('the same stroke is as bright on a smooth galaxy, on a faint small one and on the largest as on a disc', () => {
  // (the light of its stars for a square light-year, were every galaxy as wide as the others)
  const lit = (id: string, what: 'birth' | 'stars'): number => { const d = startOf(id), R = studioShape(d).radiusLy, { c, s, k } = bornOf({ what, size: 0.07 * R, soft: 0.5, pts: [-0.4, 0.24, 0.28, 0.4].map((v) => Math.round(v * R)) }, d); return (mass(c) * s.births.light) / (areaOf(k) * s.unit ** 2); };
  for (const what of ['birth', 'stars'] as const) { const disc = lit('lens', what); for (const id of ['smooth', 'giant', 'fornax', 'df2', 'malin1', 'm101']) { const v = lit(id, what) / disc; assert.ok(v > 0.75 && v < 1.75, `${what} on ${id}: ${v.toFixed(2)} times as bright`); } }          // (some of its stretches shine, others are quiet, by its lot and its breadth)
});

test('a smooth galaxy with something put in by hand: weighed as a disc, and what it has of its own is as faint as before, star group for star group', () => {
  const d = startOf('smooth'), bare = studioPlan(d), a = studioPlan(addTouch(d, stroke({ what: 'birth' }))), was = clustersOf(bare), is = clustersOf(a), disc = studioPlan(startOf('lens')).s;
  assert.equal('faded' in bare.s, false); assert.ok(a.s.faded! < 0.5); assert.ok(a.s.births.light > 0.9 * disc.births.light && a.s.glow.gain > 0.5 * disc.glow.gain);
  let off = 0, most = 0; was.gas.forEach((v, c) => { off = Math.max(off, Math.abs(v * bare.s.dust.kappa - is.gas[c] * a.s.dust.kappa)); most = Math.max(most, v * bare.s.dust.kappa); }); assert.ok(most > 0 && off < 1e-5 * most, `${off} of ${most}: what its own dust hides`);
  const own = new Map(Array.from(was.c.key.subarray(0, was.c.n), (k, i) => [k, i])); let same = 0; for (let i = 0; i < is.c.n; i++) { const j = own.get(is.c.key[i]); if (j !== undefined && Math.abs((is.c.mass[i] * a.s.births.light) / (was.c.mass[j] * bare.s.births.light) - 1) < 1e-4 && is.c.x[i] === was.c.x[j]) same++; }
  assert.ok(was.c.n > 100 && same > 0.97 * was.c.n && Math.abs(is.c.n - was.c.n) < 0.03 * was.c.n, `${same} of ${was.c.n} the same`);
  // (Old light and a tint change light alone: nothing is weighed anew for them)
  const old = studioPlan(addTouch(d, stroke({ what: 'old' }))); assert.equal('faded' in old.s, false); assert.equal(groundKey(old), groundKey(bare)); assert.ok(old.s.older!.faded! < 0.5); assert.equal('faded' in studioPlan(addTouch(LENS, stroke({ what: 'old' }))).s.older!, false); assert.equal('faded' in studioPlan(addTouch(LENS, stroke({ what: 'birth' }))).s, false);
});

test('the quick picture: the most that can be painted stays within a picture\'s numbers in every kind of galaxy, and each of its small maps is of the whole of it', () => {
  for (const id of ['lens', 'm51', 'smooth', 'giant', 'fornax', 'df2', 'bcd', 'malin1']) {
    const d = startOf(id), R = studioShape(d).radiusLy, pts = [-0.4, 0.24, 0.28, 0.4].map((v) => Math.round(v * R)), one = stroke({ what: 'birth', size: 0.07 * R, strength: 1, pts });
    for (const times of [1, 40]) {
      // (so many of both one on another, and that stretch shines the most it can)
      const s = studioPlan(addTouch(d, one)).s, all = [0, times * STARRIEST * LEVEL6.birth, times * STARRIEST * LEVEL6.stars] as const, g = givenBy(s, (2 * EXT) / SOFT.lights, [0, 0.01 * times, 0.01 * times], all);
      let own = 0, most = 0; for (let n = 0; n < g.n; n++) { own += g.give[3 * n + 1]; most += g.give[3 * n + 1] * (g.more[3 * n + 1] * all[1] + g.more[3 * n + 2] * all[2]); } assert.ok(most <= 3.01e4 && own > 0, `${id}, ${times} strokes: ${most.toExponential(1)} beside ${own.toExponential(1)}`);
      // (that changes only how much the glow's map says, not what is born)
      const plain = givenBy(s, (2 * EXT) / SOFT.lights, [0, 0.01 * times, 0.01 * times]), k = own / plain.give.reduce((t, v, i) => t + (i % 3 === 1 ? v : 0), 0); assert.equal(g.born, plain.born); assert.ok(g.give.every((v, i) => Math.abs(v - plain.give[i] * (i % 3 === 1 ? k : 1)) <= 1e-5 * v)); if (id === 'm51' && times === 1) assert.equal(k, 1);
    }
  }
  const laid: Array<{ into: Pic; fs: string; values: () => Record<string, unknown> }> = [], pic = (w: number, h: number): Pic => ({ w, h }) as Pic, card = new Proxy({}, { get: (_, k) => (k === 'gl' ? new Proxy({}, { get: () => 0 }) : k === 'pic' ? pic : k === 'layers' ? (n: number) => pic(n, n) : k === 'pass' ? (_kind: string, into: Pic, _vs: string, fs: string, values: () => Record<string, unknown>) => { laid.push({ into, fs, values }); return {}; } : () => ({})) }) as ConstructorParameters<typeof Soft6>[0];
  const p = studioPlan(addTouch(LENS, stroke({ what: 'birth' }))), f = foundation6(p.s, p.courses, SOFT.ground), soft = new Soft6(card, p.s, { ...f, born: undefined, top: softTop(p.s, f), uneven: softLot(p.s.lot) }, { ly: p.ly, pc: 60 }) as unknown as { stages: Array<[string, number, () => unknown]> };
  for (const [, , work] of soft.stages.slice(0, 2)) work(); const gas = laid.filter((l) => l.fs.includes('u_threaded')); assert.equal(gas.length, 2); assert.ok(gas[0].into.w < gas[1].into.w); for (const g of gas) assert.deepEqual(g.values().u_size, [g.into.w, g.into.h]);
});

test('a ring of the largest galaxy is as bright as any other\'s: as many star groups as a card can draw, and so much heavier', () => {
  const big = studioPlan(addRing(startOf('malin1'), 2)), few = studioPlan(addRing(LENS, 2)); assert.ok(brushOf(big.s) > 10 * ridgeOf(big.s)); assert.equal(brushOf(few.s), ridgeOf(few.s));
  for (const p of [big, few]) {
    const { groups, c } = clustersOf(p, (g) => g === 6), g = groups[6]; let own = 0, ring = 0; for (const m of g.mass) if (m < 0) ring -= m; else own += m;
    assert.ok(ring > 0 && own > 0); assert.ok(c.mass.every((m) => m > 0)); const all = c.mass.reduce((x, m) => x + m, 0), want = own + (ring * brushOf(p.s)) / ridgeOf(p.s); assert.ok(Math.abs(all / want - 1) < 1e-3, `${all} for ${want}`);
  }
});

test('round the heart a ring\'s star groups are great, and their stars stay together; no other ring\'s, whatever lies beside it or is painted (D3025)', () => {
  const of = (d: GalaxyDesign): { p: Plan6; c: Clusters6; far: number } => { const p = studioPlan(d); return { p, c: clustersOf(p, (g) => g === 1, 512).c, far: p.s.flow.calm?.[0] ?? 0 }; };
  const plain = of(addRing(BASE, 1)), heart = of(addRing(BASE, 0)), both = of(addRing(addRing(BASE, 1), 0)); assert.equal(of(BASE).c.stray, undefined); assert.equal(plain.c.stray, undefined);
  for (const g of [heart, both]) {
    const st = g.c.stray!, r = (i: number): number => Math.hypot(g.c.x[i], g.c.y[i]); let n = 0, m = 0, others = 0, mo = 0; assert.equal(st.length, g.c.n);
    for (let i = 0; i < g.c.n; i++) if (st[i]) { n++; m += g.c.mass[i]; assert.ok(r(i) < g.far, 'only round the heart'); } else { others++; mo += g.c.mass[i]; }
    assert.ok(n > 100, `${n} of them in one group of ages`); assert.ok(m / n > 5 * (mo / others), `${(m / n).toFixed(0)} against ${(mo / others).toFixed(1)}`);
    // (kept and taken out again, and with strokes beside: the same ages, the same marks)
    const kept = packed(g.p.s, g.c), back = unpacked(kept); assert.deepEqual(back.stray, st); g.c.age.forEach((a, i) => assert.ok(Math.abs(back.age[i] - a) < 0.005, 'its age')); assert.equal(kept.born, packed(g.p.s, { ...g.c, stray: undefined }).born);
    const more = withPainted(g.c, paintedClusters(studioPlan(addTouch(BASE, stroke({ what: 'birth' }))).s, () => 0)), again = unpacked(packed(g.p.s, more)); assert.deepEqual(again.stray, st); assert.ok(more.held.some((h) => h > 0));
  }
  // (less born: as many of them, each lighter)
  const some = (light: number): { n: number; m: number } => { const g = of(setRing(addRing(BASE, 0), BASE.nextId, 'ringBirth', light)), st = g.c.stray!; let n = 0, m = 0; st.forEach((v, i) => { if (v) { n++; m += g.c.mass[i]; } }); return { n, m: m / Math.max(n, 1) }; }, full = some(1), less = some(0.4);
  assert.ok(less.n > 0.7 * full.n && less.m < 0.6 * full.m, JSON.stringify([full, less]));
});

test('dust painted in a galaxy with few metals is so much more gas, and its glow is held back; in others nothing is', () => {
  const card = new Proxy({}, { get: (_, k) => (k === 'gl' ? new Proxy({}, { get: () => 0 }) : () => ({ w: 512, h: 512 })) }) as Parameters<typeof keptMap>[0], dusty = (id: string, what: Touch['what'] = 'dust'): { s: Make6; kept: boolean; much: number } => {
    const d = startOf(id), R = studioShape(d).radiusLy, s = studioPlan(addTouch(d, stroke({ what, size: 0.05 * R, pts: [-0.4, 0.24, 0.28, 0.4].map((v) => Math.round(v * R)) }))).s, p = paintsOf(s); return { s, kept: !!keptMap(card, s, p, 512, () => ({}) as never, () => ({})), much: p[0].list[0].much[0] };
  };
  const disc = dusty('m51'), small = dusty('ragged'), least = dusty('bcd'); assert.equal(disc.s.dust.kappa, HIDES); assert.equal(disc.kept, false); assert.ok(small.kept && least.kept);
  assert.ok(small.much > 1.8 * disc.much && least.much > 1.5 * small.much, [disc, small, least].map((v) => v.much.toFixed(1)).join(', ')); assert.equal(dusty('bcd', 'birth').kept, false); assert.equal(dusty('smooth').kept, false);
});

test('a galaxy is weighed in blocks its sizes part evenly into: the finished one, its draft, and small pictures of every galaxy', () => {
  // (else only its lower left part is weighed, and its glow lies out of place: a red fog beside a stroke, `Fine6`)
  const fits = (f: Fine6): boolean => f.lights % WEIGH === 0 && f.gas % f.warm === 0 && f.gas % 768 === 0 && f.warm % 2 === 0 && f.past % 2 === 0; for (const f of [WHOLE, DRAFT, TINY.draft, TINY.whole]) assert.ok(fits(f), JSON.stringify(f));
  const small = small6(); assert.ok(fits(small), JSON.stringify(small)); assert.ok(small.gas <= DRAFT.gas && small.lights <= DRAFT.lights);
});
