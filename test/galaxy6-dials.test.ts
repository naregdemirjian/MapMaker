// The studio's dials with look 6 (D3020): what the picture shows lies where the shape says it does (its star systems ride
// that), at every value of every dial; a dial changes what it is for; every galaxy's numbers are sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { birthGround, leaves, manyIn } from '../src/space/galaxy6-births.ts';
import { foundation6 } from '../src/space/galaxy6-foundation.ts';
import { faintestYoung, farther, looseUnit, poorIn, small6 } from '../src/space/galaxy6-light.ts';
import { LIFTED, liftedMap } from '../src/space/galaxy6-lifted.ts';
import { WEIGH } from '../src/space/galaxy6-make.ts';
import { dials6, groundKey, milkyWayPlan, studioPlan, type Plan6 } from '../src/space/galaxy6-plan.ts';
import { EXT, RADIUS } from '../src/space/galaxy6-settings.ts';
import { volumeParams } from '../src/space/galaxy-content.ts';
import { designSet, newDesign, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { followKind } from '../src/space/galaxy-links.ts';
import { courseAt, strandsOf } from '../src/space/galaxy-arms.ts';
import { unpush } from '../src/space/galaxy-ride.ts';
import { studioShape } from '../src/space/galaxy-shape.ts';
import { applyStart, startById } from '../src/space/galaxy-starts.ts';

const N = 128, BASE = newDesign({ radiusLy: 50000, bar: true, arms: 4, pitch: 14, seed: 7, systems: 0 } as Parameters<typeof newDesign>[0], 1);
const turned = (o: Record<string, number>): GalaxyDesign => Object.entries(o).reduce((d, [k, v]) => (k === 'kind' ? followKind(d, v, (a, key, x) => designSet(a, key, x, false)) : designSet(d, k, v)), BASE);
/** The gas of a galaxy and how freely stars are born in it (N cells a side; before chance has its say), each against its own mean at that distance from the middle. */
function maps(p: Plan6): { gas: Float32Array; births: Float32Array; f: ReturnType<typeof foundation6> } {
  const f = foundation6(p.s, p.courses, N), a = Float32Array.from({ length: N * N }, (_, c) => f.plan[4 * c]), may = birthGround(p.s, f).may, births = a.map((v, c) => Math.max(v, 0) ** p.s.births.power * may[c]);
  return { gas: a, births, f };
}
const [gx, gy, rings] = [(c: number) => ((c % N) + 0.5) * ((2 * EXT) / N) - EXT, (c: number) => (Math.floor(c / N) + 0.5) * ((2 * EXT) / N) - EXT, 26];
function against(a: Float32Array): Float32Array {
  const s = new Float64Array(rings + 4), n = new Float64Array(rings + 4), at = (c: number): number => Math.min(Math.floor(Math.hypot(gx(c), gy(c))), rings);
  a.forEach((v, c) => { s[at(c)] += v; n[at(c)]++; });
  return a.map((v, c) => { const r = at(c), m = (s[r] + (s[r - 1] ?? 0) + s[r + 1]) / (n[r] + (n[r - 1] ?? 0) + n[r + 1]); return m > 0 ? v / m : 1; });
}
/** The most of a map within so many units of a place. */
function by(a: Float32Array, x: number, y: number, far: number): number {
  const k = N / (2 * EXT), i0 = Math.floor((x + EXT - far) * k), i1 = Math.floor((x + EXT + far) * k), j0 = Math.floor((y + EXT - far) * k), j1 = Math.floor((y + EXT + far) * k); let m = 0;
  for (let j = Math.max(j0, 0); j <= Math.min(j1, N - 1); j++) for (let i = Math.max(i0, 0); i <= Math.min(i1, N - 1); i++) m = Math.max(m, a[j * N + i]);
  return m;
}
/** The shape's own lines (units of the plan) that a galaxy of look 6 should show, where they are at their full strength. */
function lines(d: GalaxyDesign, least = 0.5): Array<{ arm: boolean; at: Array<[number, number]> }> {
  const m = studioShape(d), f = RADIUS / m.radiusLy;
  return strandsOf(m).filter((s) => s.weight >= least).map((s) => ({ arm: s.k < m.arms.length, at: Array.from({ length: 60 }, (_, i): [number, number] => { const q = unpush(m, [...courseAt(s, s.to + ((s.from - s.to) * (i + 0.5)) / 60), 0]); return [q[0] * f, q[1] * f]; }).slice(9, 47) }));
}
const mean = (a: readonly number[]): number => a.reduce((s, v) => s + v, 0) / Math.max(a.length, 1);

const VALUES: Array<Record<string, number>> = [
  {}, { bar: 0 }, { size: 4000 }, { size: 200000 }, { arms: 1 }, { arms: 2 }, { arms: 6 }, { winding: 8 }, { winding: 28 }, { start: 0.05, bar: 0 }, { start: 0.45, bar: 0 }, { reach: 0.5 }, { reach: 1.4 }, { seed: 31 },
  { branch: 1 }, { angular: 1, corners: 4 }, { angular: 1, corners: 9 }, { middle: 0.1 }, { middle: 4 }, { birth: 0.2 }, { birth: 3 }, { lop: 0.3 }, { kind: 1 }, { kind: 5 }, { kind: 7 },
];
for (const o of VALUES) test(`the gas and the births lie on the shape's own arms: ${JSON.stringify(o)}`, () => {
  const d = turned(o), p = studioPlan(d), { gas, births } = maps(p), g = against(gas), b = against(births), out = 0.9 * RADIUS, all = lines(d).flatMap((l) => l.at).filter(([x, y]) => { const r = Math.hypot(x, y); return r > Math.max(p.s.arms.from + 1.5, 3) && r < out; });
  assert.ok(all.length > 20, `${all.length} places`);
  // (each line's places against the same line turned a little on: where no arm lies)
  const on = (a: Float32Array, turn: number): number => { const c = Math.cos(turn), s = Math.sin(turn); return mean(all.map(([x, y]) => by(a, c * x - s * y, s * x + c * y, 0.4))); }, off = Math.PI / Math.max(p.s.arms.n, 1);
  const here = [on(g, 0), on(b, 0)], there = [on(g, off), on(b, off)];
  // (six arms and arms wound tight have little room between them)
  const crowd = o.arms === 6 || o.winding === 8 || o.kind === 1 || o.branch ? 1.08 : 1.25;
  assert.ok(here[0] > crowd * there[0], `gas ${here[0].toFixed(2)} on the arms, ${there[0].toFixed(2)} between them`); assert.ok(here[1] > crowd * there[1], `births ${here[1].toFixed(2)}, ${there[1].toFixed(2)}`);
});

test('the bar lies as the shape says, as long as it says; the disc off the middle as far', () => {
  for (const o of [{}, { winding: 8 }, { winding: 28 }, { size: 9000 }, { seed: 4 }, { lop: 0.5 }] as Array<Record<string, number>>) {
    const d = turned(o), m = studioShape(d), p = studioPlan(d), f = RADIUS / m.radiusLy;
    assert.ok(Math.abs(p.s.bar.half - m.bar!.half * f) < 1e-9); assert.ok(Math.abs(Math.cos(p.s.bar.angle + (m.bar!.angle * Math.PI) / 180) + 1) < 1e-9, 'its angle, counted the other way round');
    assert.equal(p.s.light.at[0] !== 0, !!o.lop); assert.equal(p.ly, m.radiusLy / RADIUS);
  }
});

test('a dial of the middle\'s light changes no gas and no births', () => {
  const a = studioPlan(BASE), fa = foundation6(a.s, a.courses, 64);
  for (const o of [{ middle: 0.2 }, { middle: 3 }, { round: 8 }, { round: 0 }, { sersic: 6 }, { faint: 25 }, { halo: 5 }, { haloSize: 6 }, { clusters: 400 }, { boxy: 1 }, { thick: 0.7 }, { flare: 3 }, { warp: 9 }, { lifted: 1 }] as Array<Record<string, number>>) {
    const b = studioPlan(turned(o)), fb = foundation6(b.s, b.courses, 64); assert.notDeepEqual([b.s.light, b.s.own], [a.s.light, a.s.own], 'its light is another');
    assert.equal(groundKey(b), groundKey(a)); const rest = (s: typeof a.s): unknown => ({ ...s, light: 0, own: 0, body: 0 }); assert.deepEqual(rest(b.s), rest(a.s)); for (const k of ['plan', 'sheet', 'more', 'lights'] as const) assert.deepEqual(fb[k], fa[k], k);
  }
});

test('any other dial of the disc does', () => {
  const a = groundKey(studioPlan(BASE)); assert.equal(groundKey(studioPlan(turned({}))), a);
  for (const o of [{ winding: 14.5 }, { arms: 3 }, { bar: 0 }, { size: 60000 }, { seed: 8 }, { fleece: 0.3 }, { birth: 1.2 }, { where: 0.9 }, { lop: 0.1 }, { kind: 4 }, { reach: 0.8 }] as Array<Record<string, number>>) assert.notEqual(groundKey(studioPlan(turned(o))), a, JSON.stringify(o));
  // (with a bar the arms begin at its ends)
  assert.notEqual(groundKey(studioPlan(turned({ bar: 0, start: 0.2 }))), groundKey(studioPlan(turned({ bar: 0, start: 0.3 }))));
});

test('every galaxy\'s numbers are sound, at the ends of every dial', () => {
  const sound = (v: unknown, at: string): void => { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${at}: ${v}`); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!ArrayBuffer.isView(x)) sound(x, `${at}.${k}`); };
  const ends: Array<Record<string, number>> = [{ kind: -5 }, { kind: -2 }, { kind: -0.5 }, { kind: 0 }, { kind: 8 }, { kind: 9 }, { kind: 10 }, { where: 0 }, { where: 0.2 }, { where: 1 }, { lop: 0.9 }, { size: 1000 }, { size: 500000 }, { arms: 8 }, { winding: 4 }, { winding: 40 }, { fleece: 1 }, { fleece: 0.5 }, { sersic: 0.3 }, { sersic: 12 }, { round: 9 }, { middle: 0.05 }, { middle: 5 }, { birth: 0.1 }, { birth: 4 }, { start: 0.6, bar: 0 }, { start: 0.03, bar: 0 }, { reach: 0.4 }, { kind: 10, lop: 0.9, where: 0 }];
  for (const o of ends) {
    const p = studioPlan(turned(o)); sound(p.s, JSON.stringify(o)); const { f, births } = maps(p); let all = 0, bad = 0;
    for (const k of ['plan', 'sheet', 'more', 'lights'] as const) for (const v of f[k]) if (!Number.isFinite(v)) bad++; for (const v of births) all += v;
    assert.equal(bad, 0, JSON.stringify(o)); assert.ok(all > 0 && Number.isFinite(all), `stars are born: ${JSON.stringify(o)}`);
  }
});

test('stars born in the middle, everywhere or on the arms: each has the share its shape gives it', () => {
  const at = (where: number): [number, number] => { const p = studioPlan(turned({ where })), { births } = maps(p); let in_ = 0, all = 0; births.forEach((v, c) => { all += v; if (Math.hypot(gx(c), gy(c)) < 2.2 * p.s.births.core) in_ += v; }); return [in_ / all, p.s.births.born[0]]; };
  for (const w of [0, 0.25, 0.5, 1]) { const [is, should] = at(w); assert.ok(is > should - 0.12 && is < should + 0.16, `${w}: ${is.toFixed(2)} for ${should}`); }
});

test('the Milky Way takes nothing from the studio\'s shapes', () => {
  const s = milkyWayPlan().s; assert.deepEqual([s.bar.half, s.gas.at, s.light.at, s.light.oval, s.light.cut, s.births.born, s.scale], [4.5, [0, 0], [0, 0], 1, 7.9, [0, 0, 1], 3.3]);
});

test('the ragged kind has shells: gas piled up in rims about hollows, and it is no other galaxy\'s way', () => {
  const p = studioPlan(turned({ kind: 10 })), on = foundation6(p.s, p.courses, N), off = foundation6({ ...p.s, gas: { ...p.s.gas, shells: 0 } }, p.courses, N); let more = 0, less = 0, all = 0;
  for (let c = 0; c < N * N; c++) { const a = off.plan[c * 4], b = on.plan[c * 4]; if (a < 0.2) continue; all++; if (b > 1.3 * a) more++; if (b < 0.7 * a) less++; }
  assert.ok(more / all > 0.02 && more / all < 0.4, `rims ${more / all}`); assert.ok(less / all > 0.02 && less / all < 0.4, `hollows ${less / all}`);
  for (const kind of [1, 4, 7]) assert.equal(studioPlan(turned({ kind })).s.gas.shells, 0); assert.equal(milkyWayPlan().s.gas.shells, 0);
});

test('a plain spiral has nothing of its own beside; round and lens-shaped ones have a body, and the disc goes with the dial of the kind (D3021)', () => {
  assert.equal(studioPlan(BASE).s.own, undefined);
  const of = (kind: number) => studioPlan(turned({ kind })).s, round = of(-5), lens = of(-2), light = (s: typeof round): number => s.own?.body?.light ?? 0;
  assert.ok(light(round) > light(lens) && light(lens) > 0, 'the rounder, the more light in the body'); assert.ok(round.light.sun < 0.01 * lens.light.sun, 'no disc'); assert.ok(round.light.box < 1e-9 && round.light.wing < 1e-9);
  // no jump along the dial: a small step of it changes the body's light by little
  let was = light(round); for (let k = -4.9; k <= 1.001; k += 0.1) { const now = light(of(k)); assert.ok(Math.abs(now - was) < 0.09 * light(round), `at ${k.toFixed(1)}: ${was} to ${now}`); was = now; }
  assert.ok(was < 0.02 * light(round), 'none at the first spirals');
});
test('a round galaxy lies as its own stars do, the same way whatever its pattern number, or along its bar: made flatter, it is seen flatter (D3026)', () => {
  for (const kind of [-5, -2, 0]) for (const bar of [0, 1]) for (const look of [1, 41, 1010, 1260]) {
    const d = turned({ bar, kind, round: 4, sersic: 4 }), g = { ...d, seeds: { ...d.seeds, look } }, stars = volumeParams(studioShape(g), undefined, 4).bar, { way } = studioPlan(g).s.body!;
    assert.ok(Math.abs(Math.cos(way) * stars[2] + Math.sin(way) * stars[3]) > 1 - 1e-6, `kind ${kind}, bar ${bar}, pattern ${look}: ${way}`); if (!bar) assert.equal(way, 0);
  }
});
test('the glow, the bent edges and the faintness grow from nothing at their usual values (D3021)', () => {
  const own = (o: Record<string, number>) => studioPlan(turned(o)).s.own;
  assert.ok(own({ halo: 1.05 })!.glow!.light < 0.2 * own({ halo: 2 })!.glow!.light); assert.ok(own({ halo: 2 })!.glow!.light < own({ halo: 5 })!.glow!.light);
  assert.ok(own({ faint: 25 })!.dim[0] < 0.2 && own({ faint: 25 })!.dim[1] === 1, 'a spiral keeps its bright middle'); assert.ok(own({ faint: 25, kind: -5 })!.dim[1] < 0.05, 'a round one is dimmed whole');
  assert.equal(own({ warp: 0.1 })!.side.thick, 0.22); assert.ok(own({ warp: 8 })!.side.bend[0] > 2);
});

test('dust thrown up is one torn layer in every galaxy but the small, the Milky Way of new maps too (D3026); a great burst\'s goes out in one wind; a lens-shaped one\'s lane lies low: each comes in little by little (D3025)', () => {
  const s = (o: Record<string, number>) => studioPlan(turned(o)).s, start = (id: string) => studioPlan(applyStart(BASE, startById(id)!)).s, side = (lifted: number) => s({ lifted }).own!.side;
  // over all the disc something, all of it as high, where tufts stood; the dial lays on more
  for (const it of [milkyWayPlan().s, ...['milky-way', 'm51', 'ngc891', 'lens'].map(start)]) { assert.equal(it.lifted.web, 1); assert.equal(it.sheet.sway, 1); } assert.equal('web' in start('bcd').lifted, false);
  // and as far as it does the layer's own patches are torn, seen nearly edge on: from higher up the camera is told of nothing
  for (const v of [100000, 24000, 12000, 6000, 3000]) { const it = s({ size: v }); assert.equal(it.sheet.sway, it.lifted.web, `size ${v}`); } assert.equal('sway' in start('bcd').sheet, false);
  const m51 = start('m51'), a = new Float32Array(WEIGH * WEIGH).fill(1.3), m = liftedMap(m51, a, a); let [least, most, uneven] = [Infinity, 0, 0];
  for (let c = 0; c < WEIGH * WEIGH; c++) { least = Math.min(least, m[4 * c + 2]); most = Math.max(most, m[4 * c + 2]); uneven = Math.max(uneven, Math.abs(m[4 * c + 3] / (2.6 * m51.lifted.high) - 1)); }
  assert.ok(least > 0.05 && most < 2.5 * least && uneven < 1e-5, `${least} to ${most}, heights ${uneven}`);
  assert.ok(side(0.2).lifted < 1 && side(0.2).thrown === 1); assert.ok(side(0.5).thrown > 1.1 && side(1).thrown > 1.6 && side(1).lifted > side(0.5).lifted); assert.equal(side(1).tall, 1);
  let is = 1; for (let size = 24000; size > 2600; size *= 0.95) { const now = s({ size }).lifted.web ?? 0; assert.ok(now <= is && is - now < 0.08, `at ${size.toFixed(0)}: ${is} to ${now}`); is = now; } assert.ok(is < 0.02, `${is}`);
  assert.ok(start('starburst').lifted.blown! > 0.95); for (const o of [BASE, turned({ birth: 4 }), turned({ kind: 10 })]) assert.equal('blown' in studioPlan(o).s.lifted, false); assert.equal('blown' in start('bcd').lifted, false);
  // (and its ring of dust lies farther out, before most of the disc's own light: a round one's as it was, and no spiral has one)
  const ringAt = (kind: number): number => s({ kind }).gas.ringR; assert.equal(ringAt(-2), 7); assert.equal(ringAt(-5), 5); assert.equal(ringAt(-4), 5); assert.equal(ringAt(3.25), milkyWayPlan().s.gas.ringR);
  const rise = (kind: number): number => s({ kind }).sheet.rise ?? 1; assert.equal(rise(-2), 0.25); for (const kind of [-5, -4, 1, 3.25, 7, 10]) assert.equal('rise' in s({ kind }).sheet, false, `kind ${kind}`);
  let was = 1; for (let k = -4; k <= 1.001; k += 0.1) { const now = rise(k); assert.ok(Math.abs(now - was) < 0.09, `at ${k.toFixed(1)}: ${was} to ${now}`); was = now; }
  assert.equal('rise' in milkyWayPlan().s.sheet, false); assert.equal('blown' in milkyWayPlan().s.lifted, false);
});

test('what was born on the arms of a long bar, and in the largest galaxies, has hardly left its place; in all others as before (D3025)', () => {
  const b = (d: GalaxyDesign) => studioPlan(d).s.births, usual = milkyWayPlan().s.births, size = (v: number) => b(turned({ size: v }));
  for (const d of [BASE, turned({ size: 85000 }), turned({ size: 30000 })]) assert.deepEqual([b(d).pattern, b(d).cross], [usual.pattern, usual.cross]);
  const long = b(applyStart(BASE, startById('ngc1300')!)); assert.ok(long.pattern < 0.15 * usual.pattern && long.cross < 0.15 * usual.cross);
  assert.ok(size(325000).cross < 0.2 * usual.cross); let was = usual.cross; for (let v = 80000; v < 320000; v *= 1.04) { const now = size(v).cross; assert.ok(now <= was && was - now < 0.06 * usual.cross); was = now; }
});

test('what is born at the ends of a long bar goes round with it; a usual bar\'s, and every galaxy without one, as before (D3030)', () => {
  const b = (d: GalaxyDesign) => studioPlan(d).s.births; for (const d of [BASE, turned({ bar: 0 }), turned({ size: 200000 }), turned({ kind: 9 })]) assert.equal(b(d).bound, undefined);
  assert.equal('bound' in milkyWayPlan().s.births, false);
  const long = b(applyStart(BASE, startById('ngc1300')!)).bound!; assert.ok(long[0] > 3 && long[0] < RADIUS && long[1] > 0.5 && long[1] <= 1, `${long}`);
  assert.deepEqual([leaves(undefined, 3), leaves(long, 0), leaves(long, long[0]), leaves(long, 2.4 * long[0]), leaves(long, 40)], [1, 1 - long[1], 1 - long[1], 1, 1]);
  let was = leaves(long, 0); for (let r = 0; r < EXT; r += 0.1) { const now = leaves(long, r); assert.ok(now >= was && now - was < 0.05); was = now; }
});

test('a small galaxy poor in gas has loose clouds in place of a lane; it comes in little by little, and is nothing for others (D3030)', () => {
  const sheet = (o: Record<string, number>) => studioPlan(turned(o)).s.sheet, usual = sheet({}), of = (size: number) => sheet({ size, kind: 10, bar: 0 });
  for (const o of [{ size: 30000 }, { size: 200000 }, { kind: 9 }] as Record<string, number>[]) assert.deepEqual([sheet(o).cold, sheet(o).warm, sheet(o).heave].map((v) => v > 0), [true, true, true]);
  assert.ok(of(2500).cold > 3 * usual.cold && of(2500).heave > 5 * usual.heave, `${of(2500).cold}, ${of(2500).heave}`);
  let was = of(30000); for (let v = 30000; v > 2500; v *= 0.98) { const now = of(v); for (const k of ['cold', 'warm', 'heave'] as const) assert.ok(now[k] >= was[k] - 1e-9 && now[k] < 1.35 * was[k], `${k} at ${v.toFixed(0)}: ${was[k]} to ${now[k]}`); was = now; }
});

test('tidy arms stand clear of what lies between them, however many; fleecy ones less so (D3022)', () => {
  for (const kind of [3, 4.5, 6]) for (const arms of [2, 3, 5, 8]) {
    const clear = (fleece: number): number => {          // (the births on the tidy one's arms, for those half way between two)
      const { births } = maps(studioPlan(turned({ kind, bar: 0, arms, fleece }))), all = lines(turned({ kind, bar: 0, arms })).filter((l) => l.arm).flatMap((l) => l.at).filter(([x, y]) => Math.hypot(x, y) > 0.4 * RADIUS && Math.hypot(x, y) < 0.8 * RADIUS);
      const on = (turn: number): number => { const c = Math.cos(turn), q = Math.sin(turn); return mean(all.map(([x, y]) => by(births, c * x - q * y, q * x + c * y, 0.2))); }; return on(0) / on(Math.PI / arms);
    }, tidy = clear(0), fleecy = clear(1);
    assert.ok(tidy > (arms === 8 ? 1.5 : 2.5) && tidy > 1.3 * fleecy, `kind ${kind}, ${arms} arms: tidy ${tidy.toFixed(2)}, fleecy ${fleecy.toFixed(2)}`);
  }
});

test('one arm is one arm: nearly all is born on it, and beside it less than beside two (D3029); where the others only fade, past Sd, it is as ever', () => {
  // (as much was born as with two arms, and what the second had had shone in the short pieces all round: "fewer arms" looked like more)
  const born = (d: GalaxyDesign, arms: number): { on: number; beside: number } => {
    const p = studioPlan(designSet(d, 'arms', arms)), { births } = maps(p), near = new Uint8Array(N * N), k = N / (2 * EXT);
    for (const c of p.courses.slice(0, arms)) for (let i = 0; i < c.n; i++) for (let j = Math.floor((c.y[i] + EXT - 1.1) * k); j <= (c.y[i] + EXT + 1.1) * k; j++) for (let q = Math.floor((c.x[i] + EXT - 1.1) * k); q <= (c.x[i] + EXT + 1.1) * k; q++) if (Math.hypot(gx(j * N + q) - c.x[i], gy(j * N + q) - c.y[i]) < 1.1) near[j * N + q] = 1;
    let on = 0, all = 0; births.forEach((v, c) => { all += v; if (near[c]) on += v; }); return { on: on / all, beside: p.s.births.clusters * (1 - on / all) };
  };
  for (const d of [BASE, ...['m51', 'ngc1300', 'm81'].map((id) => applyStart(BASE, startById(id)!))]) { const one = born(d, 1), two = born(d, 2); assert.ok(one.on > 0.8 && one.beside < 0.75 * two.beside, `${one.on.toFixed(2)} on it; beside it ${Math.round(one.beside)}, beside two ${Math.round(two.beside)}`); }
  for (const kind of [3, 8, 8.8, 9.6]) assert.equal(dials6(turned({ kind, arms: 3 })).shape!.lone, undefined); assert.equal(dials6(turned({ arms: 1 })).shape!.lone, true);
});

test('what is so of small galaxies comes in little by little, and is nothing for one of the usual sizes (D3022)', () => {
  for (const u of [0.35, 0.5, 0.83334, 1.4]) { assert.equal(small6(u), 0); assert.equal(poorIn(u), 0); assert.equal(farther(u), 1); assert.equal(looseUnit(u), u); assert.equal(faintestYoung(300, small6(u)), faintestYoung(300)); }
  let was = 0; for (let u = 0.35; u > 0.04; u *= 0.97) { const v = small6(u); assert.ok(v >= was && v - was < 0.03); was = v; } assert.ok(was > 0.98);
  // a burst in the middle is of late, its disc quiet; without one births go on as ever
  const calm = studioPlan(turned({})).s, burst = studioPlan(turned({ where: 0 })).s; assert.equal(calm.births.quiet, 0); assert.ok(manyIn(calm, 5) > 0);
  assert.ok(burst.births.quiet >= calm.births.quiet);
});

test('where it is not one torn layer (a small galaxy\'s) gas is thrown up over some places, not all alike (D3022)', () => {
  const usual = milkyWayPlan().s, s = { ...usual, lifted: { ...usual.lifted, web: 0 } }, a = new Float32Array(WEIGH * WEIGH).fill(5), m = liftedMap(s, a, a), high: number[] = [], much: number[] = [];
  for (let c = 0; c < WEIGH * WEIGH; c++) { const x = ((c % WEIGH) + 0.5) * ((2 * EXT) / WEIGH) - EXT, y = (Math.floor(c / WEIGH) + 0.5) * ((2 * EXT) / WEIGH) - EXT; if (Math.hypot(x, y) > 12) continue; much.push(m[c * 4 + 2]); if (m[c * 4 + 2] > 0.05) high.push(m[c * 4 + 3]); assert.ok(Number.isFinite(m[c * 4]) && m[c * 4] >= 0); }
  const none = much.filter((v) => v < 0.05).length / much.length; assert.ok(none > 0.3, `over ${none.toFixed(2)} of the disc next to nothing`);
  high.sort((x, y) => x - y); assert.ok(high[Math.floor(0.95 * high.length)] > 2 * high[Math.floor(0.05 * high.length)], 'each its own height'); assert.ok(Math.max(...high) <= LIFTED.top);
});
