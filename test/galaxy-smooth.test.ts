// The Galaxy Studio's round and lens-shaped galaxies (step 8a, D914): the smooth middle (Sérsic's law in three
// dimensions, drawn out by Roundness), the kinds before the spirals (E, S0) and their four starts. Every spiral stays as
// it was: none keeps a smooth middle unless its middle is reshaped by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newDesign, designSet, designOf, shapeKeyOf, summaryOf, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { followKind, kindOf, kindStop, workedOut, handOf, kindBand, twinOf, starsAndBirth } from '../src/space/galaxy-links.ts';
import { studioShape } from '../src/space/galaxy-shape.ts';
import { volumeParams, starData } from '../src/space/galaxy-content.ts';
import { kindFades, nuOfSersic, sersicOfNu, smoothParams, smoothLight, OLD_MIDDLE, OLD_ROUND, OLD_SERSIC, lnGamma, gammaMedian } from '../src/space/galaxy-smooth.ts';
import { SMOOTH_STARTS, SOMBRERO_START, SPIRAL_STARTS, START_GROUPS, applyStart, allWorkedOut, startById, variations, surprise } from '../src/space/galaxy-starts.ts';
import { galaxyOption } from '../src/space/galaxy-options.ts';
import * as GLSL from '../src/space/galaxy-glsl.ts';
import type { GalaxySettings } from '../src/space/galaxy.ts';

const SIX = { kind: 'invented' as const, seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const fresh = (): GalaxyDesign => newDesign(SIX, 1);
const worked = (d: GalaxyDesign, k: string, v: number) => designSet(d, k, v, false);
const asG = (d: GalaxyDesign): GalaxySettings => ({ kind: 'invented', ...summaryOf(d), v: 2, design: d });

test('every spiral as before: no smooth middle kept or drawn, its key unchanged, over the kinds Sa to Sd and the spiral starts (D914)', () => {
  const d = fresh();
  assert.equal(studioShape(d).smooth, undefined);
  assert.equal(volumeParams(studioShape(d), undefined, 4).smooth, undefined);
  for (const t of [1, 2.5, 3.25, 5, 7]) {
    const n = followKind(d, t, worked);
    assert.equal(n.dials.sersic, undefined, `kind ${t}: the middle's light keeps no value`);
    assert.equal(studioShape(n).smooth, undefined);
    assert.equal(volumeParams(studioShape(n), undefined, 4).thick[0], 0.14);
  }
  assert.equal(shapeKeyOf(asG(followKind(d, 3.25, worked))), shapeKeyOf(asG(d)), 'the default kind: the same key');
  for (const s of SPIRAL_STARTS) {
    const n = applyStart(d, s);
    assert.equal(n.dials.round, undefined, s.id);
    assert.equal(n.dials.sersic, undefined, s.id);
    assert.equal(studioShape(n).smooth, undefined, s.id);
  }
  // Older designs read as before (their dials hold no Roundness or middle's light).
  const kept = designOf(JSON.parse(JSON.stringify(d)), summaryOf(d));
  assert.deepEqual(kept.dials, d.dials);
});

test('the smooth middle at the old one\'s values is the old middle; its light in all and its half-light radius kept for any index (D914)', () => {
  assert.equal(nuOfSersic(OLD_SERSIC), OLD_MIDDLE.nu);
  assert.ok(Math.abs(sersicOfNu(OLD_MIDDLE.nu) - OLD_SERSIC) < 0.002);
  const bulge = 2250, R = 50000, I0 = 1.7;
  const q = smoothParams({ sersic: OLD_SERSIC, round: OLD_ROUND, t: 3, disc: 1, dust: 1 }, bulge, R, I0);
  assert.ok(Math.abs(q.mid[0] - 0.8) < 1e-3 && Math.abs(q.mid[1] - 1.15) < 1e-3 && Math.abs(q.mid[2] - 0.9) < 1e-9 && q.az === 0.58);
  assert.ok(Math.abs(q.intensity - I0) < 1e-9 * I0);
  // Away from its core and its fading edge, its light is the old formula's.
  for (const [x, y, z] of [[3000, 0, 0], [0, 2000, 500], [1500, -1500, 800]]) {
    const old = Math.exp(-Math.pow(Math.hypot(x * 0.8, y * 1.15, z / 0.58) / (bulge * 0.8), 0.9)) * I0;
    assert.ok(Math.abs(smoothLight(q, x, y, z) / old - 1) < 0.002, `${x},${y},${z}`);
  }
  // The light in all (summed shell by shell in its own axes) as the old middle's, at Sérsic 0.5 to 8 and any Roundness.
  const total = (sersic: number, round: number, t: number) => {
    const p = smoothParams({ sersic, round, t, disc: 1, dust: 1 }, bulge, 1e9, I0);
    let sum = 0;
    for (let i = 0; i < 20000; i++) { const lm = Math.log(p.mid2[1] * 1e-3) + (i + 0.5) * (Math.log(p.rh * 60) - Math.log(p.mid2[1] * 1e-3)) / 20000, m = Math.exp(lm); sum += p.intensity * Math.exp(-p.mid2[0] * Math.pow(m / p.rh, p.mid[2])) * 4 * Math.PI * m * m * m * (Math.log(p.rh * 60) - Math.log(p.mid2[1] * 1e-3)) / 20000; }
    return sum * p.axes[0] * p.axes[1] * p.axes[2];
  };
  const t0 = total(OLD_SERSIC, OLD_ROUND, 3);
  for (const [n, e, t] of [[0.5, 0, 3], [2.5, 1, -2], [4, 1, -5], [8, 5, -5]]) assert.ok(Math.abs(total(n, e, t) / t0 - 1) < 0.03, `Sérsic ${n}, E${e}: ${total(n, e, t) / t0}`);
  // Roundness: E0 round face on, E7 three times as long as wide; a smooth galaxy (E) nearly as thick as wide.
  const e7 = smoothParams({ sersic: 4, round: 7, t: -5, disc: 0, dust: 0 }, bulge, R, I0);
  assert.ok(Math.abs(e7.axes[1] / e7.axes[0] - 0.3) < 1e-9);
  const e0 = smoothParams({ sersic: 4, round: 0, t: -5, disc: 0, dust: 0 }, bulge, R, I0);
  assert.ok(e0.axes[0] === e0.axes[1] && e0.az / e0.axes[0] > 0.85);
  assert.ok(e0.mid2[2] <= R * 1.15, 'never past the galaxy\'s edge');
  assert.ok(Math.abs(lnGamma(5) - Math.log(24)) < 1e-9 && Math.abs(gammaMedian(3) - 2.674) < 0.002);
});

test('the kinds before the spirals: E and S0 on the Kind dial; the arms, the disc and the dust fade; the middle\'s light follows the kind there (D914)', () => {
  assert.equal(galaxyOption('kind')!.min, -5);
  assert.equal(kindStop(-5).code, 'E');
  assert.equal(kindStop(-2.2).code, 'S0');
  assert.equal(kindStop(1).code, 'Sa');
  assert.deepEqual(kindFades(1), { arms: 1, disc: 1, dust: 1 });
  assert.equal(kindFades(-1).arms, 0);
  assert.equal(kindFades(-5).disc, 0);
  // (D919: S0's dust lane as dark as NGC 5866's: more dust than a spiral's, its few clouds placing little.)
  assert.ok(kindFades(-2).disc > 0.8 && kindFades(-2).dust > 1.2);
  assert.equal(workedOut('sersic', 3), galaxyOption('sersic')!.default);
  assert.equal(workedOut('sersic', -5), 4);
  assert.equal(workedOut('sersic', -2), 2.5);
  assert.ok(workedOut('middle', -5) > workedOut('middle', -2) && workedOut('middle', -2) > workedOut('middle', 1));
  assert.equal(workedOut('birth', -2), galaxyOption('birth')!.min);
  const e = followKind(fresh(), -5, worked);
  assert.equal(e.dials.sersic, 4);
  assert.ok(!handOf(e).has('sersic'));
  const m = studioShape(e);
  assert.equal(m.arms.length, 0, 'no arms drawn');
  assert.equal(m.ride.arms.length, 4, 'the star systems\' carriers kept whole');
  assert.ok(m.smooth && m.smooth.disc === 0 && m.smooth.dust === 0);
  const s0 = studioShape(followKind(fresh(), -2, worked));
  assert.equal(s0.arms.length, 0);
  const s0a = studioShape(followKind(fresh(), 0, worked));
  assert.ok(s0a.arms.length === 4 && s0a.arms.every((a) => a.weight < 0.6), 'S0/a: faint arms');
  // Back to the spirals: as before.
  const back = followKind(e, 3.25, worked);
  assert.equal(back.dials.sersic, galaxyOption('sersic')!.default);
  assert.equal(studioShape(back).smooth, undefined);
  assert.deepEqual(kindBand('arms', -5), null);
  assert.ok(starsAndBirth(e).suns < starsAndBirth(fresh()).suns / 5, 'few new stars');
});

test('the four new starts: smooth and round, lens-shaped, giant and the Sombrero, beside their twins (D914)', () => {
  // (D915: Fleecy among the spirals, and a group beyond real galaxies.)
  // (D918: the lively starts between the smooth ones and those beyond real galaxies.)
  // (D919: the two seen from the side before those beyond real galaxies.)
  // (D920: the faint ones before those beyond real galaxies.)
  assert.deepEqual(START_GROUPS.map((g) => g.starts.length), [8, 3, 3, 2, 3, 1]);
  assert.equal(startById('sombrero'), SOMBRERO_START);
  const twins: Record<string, string> = { smooth: 'ic2006', lens: 'ngc5866', giant: 'ngc1132', sombrero: 'm104' };
  for (const s of [...SMOOTH_STARTS, SOMBRERO_START]) {
    const d = applyStart(fresh(), s);
    assert.equal(kindOf(d), s.values.kind, s.id);
    assert.ok(allWorkedOut(d), `${s.id}: the kind's dials worked out or set by hand`);
    assert.ok(studioShape(d).smooth, `${s.id}: a smooth middle`);
    assert.equal(twinOf(d).key, twins[s.id], s.id);
    assert.deepEqual(designOf(JSON.parse(JSON.stringify(d)), summaryOf(d)).dials, d.dials, `${s.id}: kept as made`);
  }
  const sombrero = applyStart(fresh(), SOMBRERO_START);
  assert.ok(handOf(sombrero).has('middle') && handOf(sombrero).has('sersic'), 'the Sombrero\'s huge, peaked middle set by hand');
  // A spiral start after a smooth one: the spiral as its start gives it (its middle as before).
  const back = applyStart(applyStart(fresh(), SMOOTH_STARTS[0]), SPIRAL_STARTS[0]);
  assert.equal(studioShape(back).smooth, undefined);
  // A smooth galaxy's variations vary its own (no arms to vary); a spiral's are as before.
  const words = variations(applyStart(fresh(), SMOOTH_STARTS[0]), 0, 'some').map((v) => v.word).join('; ');
  assert.ok(!/arms/.test(words), words);
  assert.ok(!/looser|tighter/.test(words), words);
  assert.ok(/middle|rounder|flatter|larger|smaller|smoother|spiral/.test(words), words);
  // Surprise me from a smooth galaxy: a spiral, its middle as before.
  assert.equal(studioShape(surprise(applyStart(fresh(), SMOOTH_STARTS[0]), 5)).smooth, undefined);
});

test('a smooth galaxy\'s single stars lie in its round body, not in a disc (D914)', () => {
  const m = studioShape(applyStart(fresh(), SMOOTH_STARTS[0])), data = starData(m, 3, 4000);
  let high = 0;
  for (let i = 0; i < 4000; i++) if (Math.abs(data[i * 6 + 2]) > m.thickness * 4) high++;
  assert.ok(high > 1500, `${high} of 4,000 well out of the plane`);
  const spiral = studioShape(fresh()), sd = starData(spiral, 3, 4000);
  let low = 0;
  for (let i = 0; i < 4000; i++) if (Math.abs(sd[i * 6 + 2]) > spiral.thickness * 4) low++;
  assert.ok(low < 600, `a spiral's: ${low}`);
});

test('the smooth programs made from look 4\'s, each change found once; look 4\'s untouched (D914)', () => {
  for (const [s, four] of [[GLSL.VOLUME4S_FS, GLSL.VOLUME4_FS], [GLSL.QUICK4S_FS, GLSL.QUICK4_FS]] as const) {
    assert.ok(s.includes('float smoothMiddle(vec2 b, float z)') && s.includes('uniform vec4 u_mid2;'));
    assert.ok(!s.includes('exp(-pow(mb / (u_bulge.x * 0.8), 0.9))'), 'the old middle gone');
    assert.ok(four.includes('exp(-pow(mb / (u_bulge.x * 0.8), 0.9))') && !four.includes('smoothMiddle'));
  }
  assert.ok(GLSL.QUICK4S_FS.includes('vec3 bulgeAt(vec3 p)') && GLSL.QUICK4S_FS.includes('U = asinh('), 'the quick picture sums the smooth middle where the ray passes nearest it');
});

test('a smooth galaxy\'s huge middle and few new stars are nature\'s own: common, not past nature (D914)', async () => {
  const { howCommon } = await import('../src/space/galaxy-links.ts');
  const opts = ['middle', 'size', 'arms', 'winding', 'birth'].map((k) => galaxyOption(k)!);
  for (const s of [...SMOOTH_STARTS, SOMBRERO_START]) assert.notEqual(howCommon(applyStart(fresh(), s), opts).word, 'not seen in nature', s.id);
  assert.equal(howCommon(designSet(fresh(), 'middle', 4.5), opts).word, 'not seen in nature', 'a spiral\'s middle as huge: past nature, as before');
});

test('a start after the Sombrero offers no "own changes" of the Sombrero\'s own middle (D914)', async () => {
  const { ownChanges } = await import('../src/space/galaxy-starts.ts');
  const s = applyStart(fresh(), SOMBRERO_START);
  assert.deepEqual(ownChanges(s, applyStart(s, SMOOTH_STARTS[1])).keys, []);
  const mine = designSet(s, 'middle', 2);
  assert.deepEqual(ownChanges(mine, applyStart(mine, SMOOTH_STARTS[1])).keys, ['middle'], 'one set by you: offered back');
});
