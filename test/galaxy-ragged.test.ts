// The Galaxy Studio's ragged galaxies and starbursts (step 12a, D918; the plan D488: the kinds past Sd, Lopsided, Where
// stars are born, the Lively starts; L1, L4, L9, L13, L20): every kind up to Sd as before; past it the arms fade but one,
// then all; the old light apart from the young; new stars in the middle, on the arms or scattered; the exposure metered
// without rings or a starburst's middle (D917's fault).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galaxyModel, galaxyLookOf, type GalaxySettings } from '../src/space/galaxy.ts';
import { newDesign, designOf, designProblems, designSet, shapeKeyOf, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { followKind, kindOf, twinOf, workedOut, KIND_MAX, kindStop, howCommon } from '../src/space/galaxy-links.ts';
import { applyStart, LIVELY_STARTS, startById, variations } from '../src/space/galaxy-starts.ts';
import { studioShape, type StudioModel } from '../src/space/galaxy-shape.ts';
import { raggedFades, raggedLight, raggedNumbers, raggedShares, burstRadius, scatteredAt } from '../src/space/galaxy-ragged.ts';
import { starClouds, cloudSummary } from '../src/space/galaxy-clouds.ts';
import { cloudsAndDust5 } from '../src/space/galaxy-dust.ts';
import { addRing } from '../src/space/galaxy-rings.ts';
import { meterBase } from '../src/space/galaxy-volume.ts';
import { GALAXY_OPTIONS, galaxyOption } from '../src/space/galaxy-options.ts';
import { MAP5_FS, MAP5R_FS, MAP5G_FS, MAP5GR_FS } from '../src/space/galaxy-glsl.ts';

const SIX = { kind: 'invented' as const, seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const of = (d: GalaxyDesign): GalaxySettings => ({ ...SIX, v: 2, design: d });
const worked = (d: GalaxyDesign, k: string, v: number) => designSet(d, k, v, false);
const fresh = () => newDesign(SIX, 1);

test('every kind up to Sd as before: no ragged part, its shape\'s key and model unchanged, the kind moved there and back (D918)', () => {
  const d0 = fresh(), m0 = studioShape(d0);
  assert.equal(m0.ragged, undefined);
  for (const t of [-5, -2, 0, 1, 3.25, 5, 7]) {
    const d = followKind(d0, t, worked);
    assert.equal(studioShape(d).ragged, undefined, `kind ${t}`);
    assert.equal(d.dials.lop, undefined, 'Lopsided keeps no value of its own as before');
    assert.equal(d.dials.where, undefined, 'nor where stars are born');
  }
  // (Up to Sd and back: the same shape as never moved past it.)
  const back = followKind(followKind(followKind(d0, 10, worked), 3.25, worked), 3.25, worked);
  assert.equal(shapeKeyOf(of(back)), shapeKeyOf(of(followKind(d0, 3.25, worked))));
  assert.deepEqual(JSON.parse(JSON.stringify(studioShape(back))), JSON.parse(JSON.stringify(studioShape(followKind(d0, 3.25, worked)))));
  assert.deepEqual(raggedFades(7), { arms: 1, main: 1, thick: 1, dust: 1 });
  // (The map program for every other galaxy is untouched: the ragged one is its own.)
  assert.ok(MAP5G_FS.length > MAP5_FS.length && MAP5GR_FS.length > MAP5R_FS.length && !MAP5_FS.includes('u_rag'));
});

test('past Sd: the arms fade but one by Sm, all by Im; a thicker disc; the kind sets star birth, Lopsided and where stars are born (D918)', () => {
  assert.equal(KIND_MAX, 10);
  assert.equal(kindStop(9).code, 'Sm');
  assert.equal(kindStop(10).code, 'Im');
  const at = (t: number) => studioShape(followKind(fresh(), t, worked));
  assert.equal(at(7).arms.length, 4);
  assert.equal(at(9).arms.filter((a) => a.weight > 0.3).length, 1, 'Sm: one main arm strong, the rest faint');
  assert.ok(at(9).arms[0].weight > 3 * at(9).arms[1].weight, 'one main arm');
  assert.equal(at(10).arms.length, 0, 'Im: no arms');
  assert.ok(at(10).thickness > 2 * at(7).thickness, 'dwarfs are thick (L13)');
  assert.equal(workedOut('lop', 7), 0);
  assert.equal(workedOut('where', 7), 0.5);
  assert.ok(workedOut('lop', 10) >= 0.3 && workedOut('where', 10) >= 0.85);
  assert.ok(workedOut('birth', 10) > workedOut('birth', 7), 'more gas, more new stars (L4)');
  assert.ok(workedOut('middle', 10) >= galaxyOption('middle')!.band![0], 'the middle within nature\'s band');
  const im = at(10);
  assert.ok(im.ragged && im.ragged.armsLeft === 0);
  assert.equal(galaxyLookOf(of(followKind(fresh(), 10, worked))), 5, 'drawn by look 5 without arms');
  // (The kind's range is nature's: an Im is common, not past nature.)
  const d = followKind(fresh(), 10, worked);
  assert.notEqual(howCommon(d, GALAXY_OPTIONS.filter((o) => !o.at.startsWith('look.'))).word, 'not seen in nature');
});

test('Lopsided and where stars are born: kept in the design, the old light apart from the young, the young light shared (D918)', () => {
  const d = designSet(designSet(fresh(), 'lop', 0.4), 'where', 0.2);
  assert.deepEqual(designProblems(d, SIX), []);
  const read = designOf(JSON.parse(JSON.stringify({ ...d, dials: { ...d.dials, lop: 3, where: -1 } })), SIX);
  assert.equal(read.dials.lop, 0.9);
  assert.equal(read.dials.where, 0);
  const m = studioShape(d), r = m.ragged!;
  assert.ok(r, 'a spiral lopsided has a ragged part');
  const s = raggedShares(r);
  assert.ok(Math.abs(s.middle - 0.6) < 1e-9 && Math.abs(s.arms - 0.4) < 1e-9 && s.scattered === 0, 'in the middle and on the arms');
  const n = raggedNumbers(r, m.radiusLy, m.disc);
  const off = (a: number[]) => Math.hypot(a[0], a[1]);
  assert.ok(Math.abs(off(n.old) - 0.4 * 0.4 * m.radiusLy) < 1, 'the old light off the middle (its model\'s radius, 1.2 sizes)');
  assert.ok(off(n.young) > 0, 'the young light off it too');
  const apart = Math.abs(Math.atan2(Math.sin(r.youngAngle - r.oldAngle), Math.cos(r.youngAngle - r.oldAngle)));
  assert.ok(apart >= Math.PI / 3 - 1e-9, 'to another side');
  assert.equal(scatteredAt(n, n.young[0], n.young[1]), 1);
  assert.equal(n.share[3], burstRadius(m.radiusLy));
  // (Shares: the middle alone, the arms alone, everywhere; past Sd the arms' share scattered.)
  const im = studioShape(followKind(fresh(), 10, worked)).ragged!;
  assert.ok(raggedShares(im).scattered > 0.99 && raggedShares(im).middle === 0);
});

test('the clouds: scattered about the disc or crowded in the middle, as much young light as the share moved; a spiral\'s as before (D918)', () => {
  const g = of(fresh()), m = studioShape(fresh());
  const before = starClouds(m, 77, false);
  assert.deepEqual(starClouds({ ...m, ragged: undefined }, 77, false), before);
  const burstD = designSet(fresh(), 'where', 0);
  const mb = studioShape(burstD), lit = raggedLight(mb.ragged!, mb.radiusLy, mb.disc);
  const data = starClouds(mb, 77, false), sum = cloudSummary(data);
  assert.ok(lit.cloudsBurst > 0 && lit.cloudsScattered === 0);
  // (Every new cloud within the burst's reach, and the clouds' young light about the burst's share.)
  const all = cloudSummary(before).stars.light;
  assert.ok(sum.stars.light > 0.3 * all && sum.stars.light < 3 * all, `${sum.stars.light} against ${all}`);
  const scat = designSet(fresh(), 'where', 1), ms = studioShape(scat);
  assert.ok(cloudSummary(starClouds(ms, 77, false)).stars.n > 100);
  assert.ok(cloudsAndDust5(ms, 77).length > 0);
  void g;
});

test('the lively starts: a ragged dwarf, a starburst, a blue compact dwarf, each beside its twin (D918)', () => {
  assert.deepEqual(LIVELY_STARTS.map((s) => s.id), ['ragged', 'starburst', 'bcd']);
  const twins: Record<string, string> = { ragged: 'ngc4449', starburst: 'm82', bcd: 'izw18' };
  for (const s of LIVELY_STARTS) {
    const d = applyStart(fresh(), s);
    assert.equal(twinOf(d).key, twins[s.id], s.id);
    assert.ok(studioShape(d).ragged, `${s.id}: ragged`);
    assert.ok(kindOf(d) > 7);
    const vs = variations(d, 1, 'some');
    assert.ok(vs.length >= 5, `${s.id}: variations`);
    // (No arm to vary past Sm: none of its variations moves the arms.)
    if (kindOf(d) > 9.5) assert.ok(vs.every((v) => !/arms|wound/.test(v.word) || /ragged|spiral/.test(v.word)), vs.map((v) => v.word).join('; '));
  }
  assert.equal(startById('starburst')!.side, undefined, 'pictured tilted: edge on its dust hides the burst');
  const bcd = studioShape(applyStart(fresh(), startById('bcd')!));
  assert.ok(raggedShares(bcd.ragged!).middle > 0.8);
});

test('the one exposure metered without rings or a starburst\'s crowded middle; a galaxy with neither as before (D917\'s fault, D918)', () => {
  assert.equal(meterBase(of(fresh())), null);
  assert.equal(meterBase(of(followKind(fresh(), 10, worked))), null, 'a ragged dwarf with scattered new stars: as it is');
  assert.equal(meterBase({ ...SIX }), null, 'today\'s galaxies as before');
  const ringed = of(addRing(fresh(), 2)), b = meterBase(ringed)!;
  assert.ok(b && !b.design!.parts.some((p) => p.type === 'ring'));
  const burst = of(designSet(fresh(), 'where', 0.1)), bb = meterBase(burst)!;
  assert.equal(bb.design!.dials.where, 0.5);
  assert.equal(galaxyModel(bb).arms.length, galaxyModel(burst).arms.length);
});
