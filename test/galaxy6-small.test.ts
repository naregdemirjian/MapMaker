// The small galaxies of look 6 (D3024; docs/research/galaxy-look/CAUSES_6S.md): what holds for them alone, that it comes in
// without a jump, and that no galaxy of a usual size has any of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brushOf, ringOf } from '../src/space/galaxy6-births.ts';
import { faintestYoung, lineSeen, slight, small6, strewn, takenIn, thickIn } from '../src/space/galaxy6-light.ts';
import { longLens } from '../src/space/galaxy6-photo.ts';
import { SKY, SKY_NUMBERS, skyDirections, skyInView } from '../src/space/galaxy6-photo-sky.ts';
import { armsLight } from '../src/space/galaxy6-photo-tone.ts';
import { studioPlan } from '../src/space/galaxy6-plan.ts';
import { bornBy, knotsOf, type Region6, scatteredOf } from '../src/space/galaxy6-regions.ts';
import { EXT, type Make6 } from '../src/space/galaxy6-settings.ts';
import { designSet, newDesign, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { followKind } from '../src/space/galaxy-links.ts';

const of = (o: Record<string, number>): Make6 => {
  const base = newDesign({ radiusLy: o.size ?? 10000, bar: true, arms: 4, pitch: 14, seed: o.seed ?? 7, systems: 0 } as Parameters<typeof newDesign>[0], 1);
  return studioPlan(Object.entries(o).filter(([k]) => k !== 'size' && k !== 'seed').reduce((d: GalaxyDesign, [k, v]) => (k === 'kind' ? followKind(d, v, (a, key, x) => designSet(a, key, x, false)) : designSet(d, k, v)), base)).s;
};

test('what is so of small galaxies alone is nothing from 21,000 light-years up, and comes in little by little below', () => {
  for (const u of [0.35, 0.5, 0.83334, 1.4]) { assert.equal(slight(u), 0); assert.equal(lineSeen(u), lineSeen(1)); } assert.deepEqual(thickIn(0), [1, 1]);
  let was = 0; for (let u = 0.35; u > 0.04; u *= 0.98) { const v = slight(u); assert.ok(v >= was && v - was < 0.07); was = v; } assert.equal(was, 1);
  for (const size of [21000, 36000, 100000]) for (const kind of [3, 8, 10]) {
    const s = of({ size, kind }); assert.deepEqual([s.births.regions, s.births.high, s.births.deeper, s.light.midDeep, s.light.youngDeep], [undefined, undefined, undefined, undefined, undefined], `${size} light-years, kind ${kind}`);
  }
});

test('neither the size of a small galaxy nor its kind from 8 to 10 makes it jump', () => {
  const told = (s: Make6): number[] => [s.births.hold, s.births.cross, s.births.pattern, s.births.own, s.births.heavy, s.births.deeper ?? 1, s.light.sun, s.light.length, s.light.depth, s.light.mid, s.light.midDeep ?? 0.09, s.light.youngDeep ?? 0.035, s.dust.hole, s.dust.kappa, s.glow.gain, s.glow.steep, s.thrown.share, s.sheet.cold, s.sheet.warm];
  const runs: Array<[string, Make6[]]> = [
    ...([{}, { where: 0.08, birth: 3.2 }] as Record<string, number>[]).map((o, i): [string, Make6[]] => [`size, ${i ? 'a burst' : 'no burst'}`, Array.from({ length: 41 }, (_, k) => of({ size: 22000 * 0.97 ** k, kind: 9, ...o }))]),
    ...[10000, 2500].map((size): [string, Make6[]] => [`kind at ${size} light-years`, Array.from({ length: 21 }, (_, k) => of({ size, kind: 8 + 0.1 * k }))]),
  ];
  for (const [what, all] of runs) {
    const a = all.map(told); for (let q = 0; q < a[0].length; q++) {
      const most = Math.max(...a.map((v) => Math.abs(v[q]))); for (let k = 1; k < a.length; k++) assert.ok(Math.abs(a[k][q] - a[k - 1][q]) <= 0.18 * most + 1e-12, `${what}: number ${q}, step ${k}: ${a[k - 1][q]} to ${a[k][q]}, at most ${most}`);
    }
  }
});

test('the tiniest galaxies whose stars are born all over are crowds of single stars; those with a burst are not', () => {
  for (const u of [0.1667, 0.35, 1]) assert.equal(strewn(u), 0); for (const u of [0.0417, 0.08, 1]) assert.equal(strewn(u, 1), 0);
  let was = 0; for (let u = 0.1667; u > 0.0417; u *= 0.98) { const v = strewn(u); assert.ok(v >= was && v - was < 0.06); was = v; } assert.ok(was > 0.99);
  // (fainter ones are drawn where they lie strewn, and the older groups are still there)
  assert.equal(faintestYoung(3, 1), faintestYoung(3)); assert.equal(faintestYoung(3, 0.0417, 0), faintestYoung(3)); assert.ok(Math.abs(faintestYoung(3) - faintestYoung(3, 0.0417, 1) - 1.6 * small6(0.0417)) < 1e-9);
  const all = of({ size: 2500, kind: 10, where: 0.5 }), burst = of({ size: 2500, kind: 10, where: 0.06, birth: 3.6 }); assert.ok(all.births.quiet < 0.35 && burst.births.quiet > 0.9, `${all.births.quiet}, ${burst.births.quiet}`);
});

test('how old the light about a burst is goes by how many stars are born in it', () => {
  for (const [size, kind] of [[2500, 10], [18500, 8]]) {
    // (the old disc's light, and how much of it there is for one of its stars of middle age)
    const at = (birth: number): number[] => { const l = of({ size, kind, where: 0.06, birth }).light; return [l.sun, l.sun / l.mid]; }, told = `${size} light-years`;
    assert.ok(at(0.4)[0] > 1.9 * at(3.4)[0], told); assert.ok(at(0.4)[1] > 4 * at(3.4)[1], told); assert.deepEqual(at(2.5), at(4), told);
    let was = at(0.1); for (let b = 0.1; b < 4; b *= 1.03) { const v = at(b); v.forEach((x, i) => assert.ok(Math.abs(Math.log(x / was[i])) < 0.17, `${told}, star birth ${b.toFixed(2)}, number ${i}: ${was[i]} to ${x}`)); was = v; }
  }
});

test('a burst in the heart of a large galaxy leaves its disc as it was, and takes hold of a smaller one little by little', () => {
  const at = (size: number): Make6 => of({ size, kind: 5, where: 0.05, birth: 3.2 });
  for (const size of [38000, 50000, 100000]) { const s = at(size), quiet = of({ size, kind: 5, where: 0.5, birth: 3.2 }); assert.ok(s.gas.blaze! > 0.9); assert.deepEqual([s.gas.taken, s.births.ringLit, s.births.high || 0, s.light.midDeep, s.light.sun, s.light.depth, s.light.mottleSoft], [undefined, undefined, 0, 0.09, quiet.light.sun, quiet.light.depth, quiet.light.mottleSoft], `${size}`); }
  assert.equal(takenIn(18500 / 60000), 1); let was = 1; for (let x = 18500; x < 40000; x *= 1.02) { const v = takenIn(x / 60000); assert.ok(v <= was && was - v < 0.05); was = v; } assert.equal(was, 0);
});

test("a ring in a burst's galaxy is as much brighter as its disc; in any other as ever", () => {
  const by = (o: Record<string, number>): number => { const s = of(o); return ringOf(s) / brushOf(s); };
  const others: Array<Record<string, number>> = [{ size: 100000, kind: 4 }, { size: 21000, kind: 8 }, { size: 10000, kind: 10 }, { size: 2500, kind: 10, where: 0.06, birth: 3.6 }];
  for (const o of others) assert.equal(by(o), 1, JSON.stringify(o));
  assert.ok(by({ size: 18500, kind: 8, where: 0.08, birth: 3.2 }) > 2.9); assert.ok(by({ size: 18500, kind: 8, where: 0.08, birth: 0.4 }) < 1.3);
});

test('the stars of a small galaxy are born in few and very unequal regions, no two galaxies alike', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 24; seed++) for (const [where, list] of [[1, scatteredOf], [0.06, knotsOf]] as const) {
    const s = of({ size: where === 1 ? 10000 : 2500, kind: 10, seed, where, birth: 3 }), r: Region6[] = list(s), all = r.reduce((a, v) => a + v.much, 0), told = `seed ${seed}, where ${where}`;
    assert.equal(r[0].much, 1, told); assert.ok(r.slice(1).every((v) => v.much < 0.9), told);
    const two = [...r].sort((a, b) => b.much - a.much).slice(0, 2).reduce((a, v) => a + v.much, 0) / all; assert.ok(two > 0.45, `${told}: two hold ${two.toFixed(2)} of all`);
    for (const v of r) assert.ok(Math.hypot(v.x, v.y) + v.long < EXT && v.long >= v.wide && v.wide > 0.05, told);
    // most is born where the greatest is, and next to nothing far from all of them
    const at = bornBy(r); assert.ok(at(r[0].x, r[0].y, 0) > 0.95, told); assert.ok(at(r[0].x + 200, r[0].y, 0) === 0, told);
    const key = r.map((v) => `${v.x.toFixed(2)} ${v.y.toFixed(2)}`).join(); assert.ok(!seen.has(key), told); seen.add(key);
  }
});

test('the camera is set by all of a small galaxy, its burst too, and exposes it longer; any other as ever', () => {
  // (a wide faint disc and a burst thirty times as bright in its middle)
  const n = 400, blocks = new Float32Array(4 * n), burst = (k: number): boolean => k < 40; for (let k = 0; k < n; k++) { const v = burst(k) ? 30 : 1; blocks.set([v, v, v, 0.5 * v], 4 * k); }
  const usual = armsLight(blocks, burst); assert.equal(armsLight(blocks, burst, undefined, { few: 0, blaze: 0 }), usual); assert.equal(armsLight(blocks, burst, new Float32Array(n), { few: 0, blaze: 0 }), armsLight(blocks, burst, new Float32Array(n)));
  assert.ok(usual > 1 && usual < 6, `set to ${usual}`); assert.ok(armsLight(blocks, burst, undefined, { few: 0, blaze: 1 }) < 0.8 * usual, 'the disc about a great burst is exposed longer');
  // (without a burst nothing of that)
  assert.equal(armsLight(blocks, undefined, undefined, { few: 1, blaze: 0 }), armsLight(blocks)); let was = usual; for (let few = 0.05; few <= 1.001; few += 0.05) { const v = armsLight(blocks, burst, undefined, { few, blaze: 1 }); if (few > 0.06) assert.ok(Math.abs(Math.log(v / was)) < 0.3, `at ${few}: ${was} to ${v}`); was = v; }
});

test('few and faint stars stand before a small galaxy, and the same far galaxies behind it', () => {
  const D = skyDirections(7), e = longLens(28, -60, 0, 1916, 1118), counted = (unit?: number): [number, number, number] => { const a = skyInView(D, 7, e, undefined, undefined, undefined, unit); let stars = 0, light = 0, far = 0; for (let i = 0; i < a.length; i += SKY_NUMBERS) if (a[i + 3] === SKY.star) { stars++; light += a[i + 9]; } else far++; return [stars, light, far]; };
  const usual = counted(), same = counted(0.5), small = counted(0.0417); assert.deepEqual(same, usual); assert.equal(small[2], usual[2]); assert.ok(small[0] < 0.4 * usual[0] && small[1] < 0.15 * usual[1] && small[0] > 2, `${small[0]} stars for ${usual[0]}, their light ${small[1]} for ${usual[1]}`);
});
