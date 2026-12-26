// Look 6 of the galaxies (D3010): the camera's laws: where it stands, which stars it draws, its sky, its developing.
// (What the graphics card draws by them is set against the study's kit in docs/research/galaxy-look/b2.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redGiant, starOf } from '../src/space/galaxy6-light.ts';
import type { Made6 } from '../src/space/galaxy6-making.ts';
import { deepIn, type Eye6, type Held6, heldOf, leftOf, longLens, oldLight, parts, perPixel, photoPrograms, PLAIN_LOOK, showsLifted, spaceValues, type V3 } from '../src/space/galaxy6-photo.ts';
import { FIELD_VS } from '../src/space/galaxy6-photo-glsl.ts';
import { FAR_GALAXIES, FRONT_STARS, SKY, SKY_NUMBERS, skyDirections, skyInView } from '../src/space/galaxy6-photo-sky.ts';
import { drawnShare, faintestOld, LAWS_WIDE, lawTables, LN_AGE_SPAN, OLD_STARS, youngShare, LAWS_HIGH, strayedShare } from '../src/space/galaxy6-photo-stars.ts';
import { armsLight, curveOf, DEVELOP, heldShare } from '../src/space/galaxy6-photo-tone.ts';
import { MOST_FRONT, PLAIN_PRINT, printOf } from '../src/space/galaxy6-print.ts';
import { dials6, milkyWayPlan, studioPlan } from '../src/space/galaxy6-plan.ts';
import { newDesign, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { applyStart, startById } from '../src/space/galaxy-starts.ts';
import { MILKY_WAY_6, RADIUS, settings6 } from '../src/space/galaxy6-settings.ts';

const near = (a: number, b: number, off: number, what: string): void => assert.ok(Math.abs(a - b) <= off * Math.max(Math.abs(b), 1e-9), `${what}: ${a} against ${b}`);
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Where a place of the plan falls in the picture (pixels from its middle, right and up). */
const seen = (e: Eye6, p: V3): [number, number] => { const q: V3 = [p[0] - e.target[0], p[1] - e.target[1], p[2] - e.target[2]], d = e.distance + dot(q, e.forward); return [(e.focal * dot(q, e.right)) / d, (e.focal * dot(q, e.up)) / d]; };
const start = (name: string): GalaxyDesign => { const s = startById(name)!, v = s.values; return applyStart(newDesign({ radiusLy: v.size!, bar: !!v.bar, arms: v.arms!, pitch: 14, seed: v.seed!, systems: 0 } as Parameters<typeof newDesign>[0], 1), s); };

test('the long lens stands fifteen radii off and frames the galaxy as the map does', () => {
  const e = longLens(28, -60, 0, 1916, 1118);
  for (const a of [e.right, e.up, e.forward]) near(dot(a, a), 1, 1e-12, 'a direction\'s length');
  assert.ok(Math.abs(dot(e.right, e.up)) < 1e-12 && Math.abs(dot(e.right, e.forward)) < 1e-12 && Math.abs(dot(e.up, e.forward)) < 1e-12);
  near(e.focal, 0.46 * 1118 * 15, 1e-9, 'the lens'); near(e.distance, 15 * RADIUS, 1e-12, 'how far off');
  near(seen(e, [e.right[0] * RADIUS, e.right[1] * RADIUS, 0])[0], 0.46 * 1118, 1e-9, 'the radius in the picture');
  // from above, turned as the map: east is right, north is up; twice as near a zoom
  const top = longLens(90, -90, 1, 1000, 1000), [x, y] = seen(top, [1, 0, 0]), [u, v] = seen(top, [0, 1, 0]), px = 1 / perPixel(top);
  near(x, px, 1e-9, 'east'); assert.ok(Math.abs(y) < 1e-6 * px && Math.abs(u) < 1e-6 * px); near(v, px, 1e-9, 'north'); near(px, (2 * 0.46 * 1000) / RADIUS, 1e-9, 'pixels a unit');
  // the lifted gas only from the side
  assert.ok(showsLifted(longLens(2, 0, 0, 100, 100)) && !showsLifted(e) && !showsLifted(top));
});

test('the light of the stars that are drawn is taken from the haze, no more', () => {
  // (as the study's kit left it in the pictures its look was judged by)
  const l = leftOf({ old: -2.55, aged: -2.5, young: -2 });
  [0.76354, 0.87522, 0.93113].forEach((v, i) => near(l.old[i], v, 1e-3, 'the old')); [0.75742, 0.94854, 0.98801].forEach((v, i) => near(l.aged[i], v, 1e-3, 'the middle-aged'));
  let was: V3 = [0, 0, 0];
  for (let m = -4; m < 5; m += 0.5) { const s = drawnShare(OLD_STARS, m); s.forEach((v, i) => assert.ok(v >= was[i] && v < 1.2)); assert.ok(s[0] >= s[1] && s[1] >= s[2], 'bright old stars are red'); was = s; }
  const bare = leftOf({ old: 5, aged: 5, young: 5 }); for (const v of [...bare.old, ...bare.aged]) assert.ok(v >= 0 && v < 0.2);
  // the dial "single stars": what the points lose the haze is given, and the other way round
  const d = { old: -2.55, aged: -2.5, young: -2 }, none = leftOf(d, 0), two = leftOf(d, 2), on = 0.5 * youngShare(-2);
  assert.deepEqual([none.old, none.aged, l.young], [[1, 1, 1], [1, 1, 1], 1]); near(two.old[0], 1 - 2 * (1 - l.old[0]), 1e-9, 'twice the points');
  near(none.young! * (1 - on), 1, 1e-9, 'the young without points'); near(two.young! * (1 - on) + 2 * on, 1, 1e-9, 'the young with twice the points'); assert.ok(youngShare(1) > youngShare(-2) + 0.1 && youngShare(1) < 1);
  // where it is bright they end sooner, never sooner than from afar; the haze's shares follow in equal steps
  const near2 = leftOf({ old: 1.95, aged: 1.95, young: -2, before: 30 }), s = near2.sooner!; near(s.law[2], 9, 1e-9, 'nine bins at most'); near(s.law[0] * Math.log2(10), 5, 1e-9, 'ten times the light: two and a half magnitudes'); assert.equal(s.old.length, s.aged.length);
  assert.deepEqual([s.old[0], s.aged[0]], [near2.old, near2.aged]); near(s.old[s.old.length - 1][0], l.old[0], 1e-3, 'at the brightest place as from afar'); s.old.forEach((v, i) => assert.ok(!i || v[1] >= s.old[i - 1][1])); assert.equal(leftOf({ old: -2.55, aged: -2.55, young: -2, before: 30 }).sooner, undefined);
  // nearer: fainter ones; from afar as far as they make grain
  assert.equal(faintestOld(30), -2.55); near(faintestOld(2), 0.325, 0.01, 'at two parsecs a pixel (1.2 magnitudes fewer than the study\'s: D3017)'); for (let pc = 30; pc > 0.5; pc *= 0.97) assert.ok(faintestOld(0.97 * pc) >= faintestOld(pc), 'no star goes as one comes nearer');
  const h = { facts: { unit: 1, strays: [3.5, 2.5, 1] as V3 }, faintest: -1 } as Held6; near(deepIn(h, longLens(90, 0, 0, 100, 100)).before! / deepIn(h, longLens(30, 0, 0, 100, 100)).before!, 2, 1e-6, 'aslant a place is as much brighter'); assert.ok(deepIn(h, longLens(28, 0, 4, 1916, 1118)).old > deepIn(h, longLens(28, 0, 0, 1916, 1118)).old + 1); assert.equal(deepIn(h, longLens(28, 0, 0, 100, 100)).young, -1);
});

test('the young that strayed bring their light out of the middle-aged stars\' (D3017)', () => {
  const d = { old: -2.55, aged: -2.55, young: -2, before: 30 }, none = leftOf(d), some = leftOf({ ...d, strays: 1 }), all = strayedShare(5); assert.deepEqual(some.old, none.old); assert.deepEqual(leftOf({ ...d, strays: 0 }), none);
  strayedShare(-2.55).forEach((v, i) => { near(none.aged[i] - some.aged[i], v, 1e-9, 'what they bring is taken off'); assert.ok(v > 0 && v <= all[i] && all[i] < 0.7); }); assert.ok(all[2] > all[1], 'most of them are blue'); assert.deepEqual(strayedShare(-9), [0, 0, 0]);
  // few very bright ones, twice as many half a magnitude down; red ones among them
  const t = lawTables(-2), row = (b: number): Float32Array => t.subarray((6 * LAWS_WIDE + b) * 4, (6 * LAWS_WIDE + b) * 4 + 4); for (let b = 4; b < 9; b++) assert.ok(row(b)[0] > 1.3 * row(b - 1)[0]); assert.ok(row(7)[1] > 0.6 && row(7)[1] < 0.9); assert.equal(row(14)[0], 0);
  // (D3018) red giants as bright as those of real young clusters: they stand out among the blue stars, one in ten of a V magnitude's or more
  assert.ok(Math.abs(redGiant(9) + 3.7) < 0.15 && Math.abs(redGiant(15) + 5.2) < 0.15 && redGiant(60) === redGiant(22) && redGiant(22) > -6.6);
});

test('the table of a cluster\'s stars holds the lightest and the heaviest that can be seen', () => {
  for (const f of [-2, 1]) {
    const t = lawTables(f), W = LAWS_WIDE, [a, b] = LN_AGE_SPAN; assert.equal(t.length, LAWS_HIGH * W * 4); assert.ok(t.every(Number.isFinite));
    for (const age of [0.5, 3, 10, 20, 40, 150]) {
      const k = ((Math.log(age) - a) / (b - a)) * (W - 1), i = Math.floor(k), at = (c: number): number => Math.exp(t[(4 * W + i) * 4 + c] * (1 - k + i) + t[(4 * W + i + 1) * 4 + c] * (k - i));
      let lo = 999, hi = 0; for (let m = 2; m < 110; m *= 1.002) for (const u of [0.2, 0.45, 0.8]) for (const g of [-2, 0, 2]) { const s = starOf(m, age, u, g); if (s && s[0] <= f) { lo = Math.min(lo, m); hi = Math.max(hi, m); } }
      if (!hi) continue;
      assert.ok(at(0) <= lo * 1.02 && at(1) >= hi * 0.98, `at ${age} million years: ${at(0).toFixed(2)} to ${at(1).toFixed(2)} for ${lo.toFixed(2)} to ${hi.toFixed(2)}`); assert.ok(at(0) > lo * 0.8, 'not many asked for in vain');
    }
  }
});

test('a made galaxy\'s plain numbers are those of the study\'s camera', () => {
  const made = { ly: 1, unit: 0 } as unknown as Made6, of = (name: string): Held6['facts'] => { const { s, ly } = name === 'milky-way' ? milkyWayPlan() : { ly: 1, s: settings6({ ...dials6(start(name)), shape: undefined }) }; return heldOf({ ...made, ly, unit: s.unit }, s).facts; };
  // (the ragged one is small: a thicker body, and little dust to throw its light about, D3024)
  for (const [name, heart, wide, thin, old = 0.3, thrown = 0.5] of [['milky-way', 60, 0.096, 0.144], ['m51', 47.55, 0.12632, 0.18947], ['lens', 194.5, 0.16, 0.24], ['fleecy', 30.26, 0.17143, 0.25714], ['ragged', 2, 0.072, 0.72, 1.32, 0.060447]] as Array<[string, number, number, number, number?, number?]>) {
    const f = of(name); near(f.heart[0], heart, 0.002, `${name}, its heart`); near(f.heart[1], wide, 0.001, `${name}, how wide it is`); near(f.thinDeep, thin, 0.001, `${name}, its thin glow`); near(f.oldDeep, old, 1e-6, `${name}, its old body`); near(f.thrown, thrown, 1e-4, `${name}, what dust throws about`); assert.deepEqual([f.length, ...f.young], [3.3, 19.5, 8, 2.2], name);
  }
});

test('seen nearly edge on a galaxy\'s patches of glow and dust are torn, the more the lower the eye, the Milky Way\'s of new maps too (D3026); from nine degrees up nothing of it; its programs are those begun ahead (D3025)', () => {
  const held = (p: ReturnType<typeof studioPlan>): Held6 => ({ ...heldOf({ ly: 1, unit: p.s.unit, warp: [0, 0, 1, 0] } as unknown as Made6, p.s), near: { corner: [0, 0], side: 1 }, lifted: { body: null, over: null, met: null } } as unknown as Held6);
  const far = (h: Held6, lat: number): number | undefined => (spaceValues(h, longLens(lat, -60, 0, 1278, 746), PLAIN_LOOK, 'still').u_sway as number[] | undefined)?.[0], ours = held(studioPlan(start('m51')));
  assert.equal(far(ours, 9), 0); assert.equal(far(ours, 24), 0); let was = 0; for (let lat = 9; lat >= 2.9; lat -= 0.25) { const now = far(ours, lat)!; assert.ok(now >= was && now - was < 0.06, `at ${lat}: ${was} to ${now}`); was = now; } near(was, far(ours, 0)!, 1e-3, 'whole from three degrees down');
  assert.equal(far(held(milkyWayPlan()), 3), far(held(studioPlan(start('milky-way'))), 3));
  for (const [id, p] of [['new maps', milkyWayPlan()], ...['m51', 'ngc4013', 'milky-way', 'bcd'].map((i) => [i, studioPlan(start(i))])] as Array<[string, ReturnType<typeof studioPlan>]>) { const h = held(p), ahead = photoPrograms(true, !!p.s.own, !!p.s.sheet.sway).map(([vs]) => vs); for (const veil of ['still', 'moving', null] as const) assert.ok(ahead.includes(FIELD_VS(parts(h, veil))), `${id} ${veil}`); }
  for (const h of [held(studioPlan(start('bcd'))), { ...ours, near: null }]) { assert.equal(far(h, 3), undefined); assert.ok(!parts(h, 'still').includes('SWAYS')); }
});

test('the sky is fixed: a turn slides it, a nearer view spreads it, another lot is another sky', () => {
  const D = skyDirections(7), e = longLens(28, -60, 0, 1916, 1118), things = (d: Float32Array, lot: number, eye: Eye6): Map<string, number[]> => {
    const a = skyInView(d, lot, eye), m = new Map<string, number[]>(); for (let i = 0; i < a.length; i += SKY_NUMBERS) { const t = a.slice(i, i + SKY_NUMBERS); m.set(t.slice(3).join(), t); } return m;
  };
  assert.equal(D.length, 3 * (FAR_GALAXIES + FRONT_STARS)); for (let i = 0; i < 3000; i += 3) near(Math.hypot(D[i], D[i + 1], D[i + 2]), 1, 1e-6, 'a direction');
  const a = things(D, 7, e), stars = [...a.values()].filter((t) => t[3] === SKY.star).length;
  assert.ok(a.size > 1500 && a.size < 3000 && stars > 40 && stars < 120, `${a.size} things, ${stars} stars`);
  assert.deepEqual([...things(skyDirections(7), 7, e).keys()], [...a.keys()]);
  // half a degree about the middle: all slide by as much, but for the turn of the picture
  const b = things(D, 7, longLens(28, -59.5, 0, 1916, 1118)); let same = 0, off = 0;
  for (const [k, t] of b) { const w = a.get(k); if (!w || Math.abs(w[1] - 559) > 300) continue; same++; off += Math.hypot(w[0] - t[0], w[1] - t[1]); }
  assert.ok(same > 500); near(off / same, e.focal * ((0.5 * Math.PI) / 180) * Math.cos((28 * Math.PI) / 180), 0.05, 'how far they slide');
  // twice as near: the same things, twice as far from the middle, no larger
  const c = things(D, 7, longLens(28, -60, 1, 1916, 1118)); let kept = 0; for (const [k, t] of c) { const w = a.get(k); if (!w) continue; kept++; near(t[0] - 958, 2 * (w[0] - 958), 0.02 + 3 / Math.abs(w[0] - 958), 'spread'); assert.equal(t[4], w[4]); }
  assert.ok(kept > 0.75 * c.size);
  assert.equal([...things(skyDirections(8), 8, e).keys()].filter((k) => a.has(k)).length, 0);
});

test('the camera sets itself: the arms at middle grey, light and shade there as they are to be, the bright middle held', () => {
  const { knee, stretch, dark } = curveOf(), show = (x: number): number => Math.asinh(x / knee) / stretch;
  near(show(1), 0.46, 1e-9, 'the arms\' light'); near(show(dark), PLAIN_PRINT.sky, 1e-9, 'the sky');
  near((Math.log(show(1.001)) - Math.log(show(0.999))) / (Math.log(1.001) - Math.log(0.999)), 1.35 / 2.2, 1e-4, 'light and shade');
  // blocks of a galaxy: a bright old middle, young arms; twice the light is twice the level, and the arms make it, not the middle
  const blocks = (k: number, middle: number): Float32Array => Float32Array.from({ length: 4 * 40 * 40 }, (_, i) => { const x = ((i >> 2) % 40) - 19.5, y = Math.floor((i >> 2) / 40) - 19.5, r = Math.hypot(x, y), arm = Math.exp(-(((r - 10) / 2) ** 2)); return k * ((i & 3) === 3 ? 0.6 * arm : middle * Math.exp(-r) + 0.2 * Math.exp(-r / 8) + arm); });
  const one = armsLight(blocks(1, 20)); assert.ok(one > 0.5 && one < 1.3, `${one}`); near(armsLight(blocks(2, 20)), 2 * one, 1e-3, 'twice the light'); near(armsLight(blocks(1, 60)), one, 0.12, 'a brighter middle');
  assert.ok(armsLight(new Float32Array(4 * 100)) > 0, 'an empty picture stops nothing');
  // the broad light: what is brightest comes out at four fifths of white
  const broad = Float32Array.from({ length: 10000 }, (_, i) => Math.log(0.6 + 60 * (i / 10000) ** 6)), s = heldShare(broad); assert.ok(s < 1 && s > DEVELOP.least);
  const most = broad[9900], held = Math.exp(most - (1 - s) * DEVELOP.soft * Math.log(1 + Math.exp((most - Math.log(DEVELOP.from)) / DEVELOP.soft))); near(show(held), DEVELOP.top, 0.02, 'the brightest hundredth');
  assert.equal(heldShare(new Float32Array(100).fill(Math.log(1.2))), 1); assert.equal(heldShare(new Float32Array(100).fill(-9)), 1);
  const four = new Float32Array(40000); broad.forEach((v, i) => { four[4 * i + 2] = v; }); assert.equal(heldShare(four, 2, 4), s);
});

test('each galaxy is taken and printed by a hand of its own, the default Milky Way as the study settled it', () => {
  assert.equal(milkyWayPlan().s.print, PLAIN_PRINT); assert.deepEqual(printOf(7), printOf(7));
  const all = Array.from({ length: 400 }, (_, lot) => printOf(lot)), over = (of: (p: (typeof all)[number]) => number): [number, number] => [Math.min(...all.map(of)), Math.max(...all.map(of))];
  const within = (name: string, [a, b]: [number, number], least: number, most: number): void => assert.ok(a >= least - 1e-9 && b <= most + 1e-9 && b - a > 0.7 * (most - least), `${name}: ${a} to ${b}`);
  within('stars before it', over((p) => p.front), 0.43, MOST_FRONT); within('far galaxies', over((p) => p.far), 0.53, 1); within('pink', over((p) => p.pink), 0.5, 1.42); within('colours', over((p) => p.vivid), 0.7, 1.12); within('red', over((p) => p.balance[0]), 0.89, 1.21);
  within('grey', over((p) => p.grey), 0.42, 0.5); within('contrast', over((p) => p.contrast), 1.22, 1.55); within('sky', over((p) => 255 * p.sky), 4, 14);
  // (any of them gives a curve on which the arms show at its grey and the sky at its own)
  for (const p of all.slice(0, 20)) { const { knee, stretch, dark } = curveOf(p), show = (x: number): number => Math.asinh(x / knee) / stretch; near(show(1), p.grey, 1e-6, 'the arms'); near(show(dark), p.sky, 1e-6, 'the sky'); }
  // more stars before a galaxy, fewer far galaxies behind it: the rest of the sky stays as it was
  const lot = 5, D = skyDirections(lot, 4000, 3 * FRONT_STARS), e = longLens(40, 0, 0, 1000, 700), count = (front: number, far: number): number[] => { const a = skyInView(D, lot, e, 4000, 1, { front, far }), n = [0, 0]; for (let i = 0; i < a.length; i += SKY_NUMBERS) n[a[i + 3] === SKY.star ? 1 : 0]++; return n; };
  const one = count(1, 1), many = count(3, 1), few = count(1, 0.3); assert.ok(many[1] > 2 * one[1] && many[0] === one[0]); assert.ok(few[0] < 0.6 * one[0] && few[1] === one[1]);
});

test('the old stars are golden in round and lens-shaped galaxies, cream in spirals (D3019)', () => {
  const younger = (kind: number): number => settings6({ ...MILKY_WAY_6, kind, bar: false }).light.younger, colour = (kind: number): V3 => oldLight(younger(kind)).bulge;
  assert.equal(younger(-5), 0); assert.equal(younger(-2), 0); assert.equal(younger(3.25), 1); assert.equal(younger(10), 1); assert.ok(younger(1) > 0.4 && younger(1) < 0.7);
  for (const k of [-5, 3.25]) { const [r, g, b] = colour(k); assert.ok(r > g && g > b); }
  // (blue against green: B - V 0.98 and 0.84)
  assert.ok(Math.abs(colour(-5)[2] - 0.673) < 0.002 && Math.abs(colour(3.25)[2] - 0.766) < 0.002, `${colour(-5)[2]} ${colour(3.25)[2]}`);
});
