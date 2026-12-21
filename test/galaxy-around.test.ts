// The Galaxy Studio's parts round the galaxy (step 14a, D920; the plan D488: Faint glow round it, Its size, Star clusters
// round it, How faint, the Little galaxies card; L18, L19, L37, L40): kept only where set, a galaxy as before drawn as
// before; the wide halo's light; How faint after the meter; the clusters and little galaxies placed by their own numbers;
// the faint starts and their twins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galaxyLookOf, type GalaxySettings } from '../src/space/galaxy.ts';
import { newDesign, designOf, designProblems, designSet, shapeKeyOf, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { twinOf } from '../src/space/galaxy-links.ts';
import { applyStart, FAINT_STARTS, startById, START_GROUPS } from '../src/space/galaxy-starts.ts';
import { studioShape } from '../src/space/galaxy-shape.ts';
import { volumeParams } from '../src/space/galaxy-content.ts';
import { DEFAULT_APPEARANCE } from '../src/space/galaxy-look.ts';
import { meterBase } from '../src/space/galaxy-volume.ts';
import {
  addLittle, aroundOf, AROUND_DEFAULTS, clusterData, faintFactor, faintGains, haloIntegral, haloNumbers, littleCountFor, littleOfDesign,
  littlePart, littleUniforms, oldHaloLight, removeLittle, setLittle, MOST_LITTLE, CLUSTER_LIGHT,
} from '../src/space/galaxy-around.ts';
import { QUICK5W_FS, VOLUME5W_FS, VOLUME5WS_FS } from '../src/space/galaxy-glsl.ts';

const SIX = { kind: 'invented' as const, seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const of = (d: GalaxyDesign): GalaxySettings => ({ ...SIX, v: 2, design: d });
const fresh = () => newDesign(SIX, 1);

test('a galaxy as before keeps nothing round it: its key, model and numbers unchanged; set back to their defaults, the same (D920)', () => {
  const d0 = fresh();
  assert.equal(studioShape(d0).around, undefined);
  assert.equal(studioShape(d0).little, undefined);
  assert.equal(aroundOf({}), undefined);
  let d = d0;
  for (const k of ['halo', 'haloSize', 'clusters', 'faint'] as const) d = designSet(d, k, AROUND_DEFAULTS[k]);
  assert.equal(shapeKeyOf(of(d)), shapeKeyOf(of(d0)));
  const q = volumeParams(studioShape(d0), DEFAULT_APPEARANCE, 5);
  assert.equal(q.around, undefined);
  assert.equal(q.faint, undefined);
  assert.equal(q.thick[2], 0.03, 'the old halo as before');
  assert.equal(meterBase(of(d0)), null, 'metered as it is, as before');
  for (const [k, v] of [['halo', 3], ['haloSize', 4], ['clusters', 150], ['faint', 24]] as const) {
    const x = designSet(d0, k, v);
    assert.notEqual(shapeKeyOf(of(x)), shapeKeyOf(of(d0)), k);
    assert.equal(studioShape(x).around![k], v, k);
  }
  // (Kept and read back, held on their tracks.)
  const w = designSet(designSet(d0, 'clusters', 300), 'faint', 25);
  assert.deepEqual(designProblems(w, SIX), []);
  const read = designOf(JSON.parse(JSON.stringify({ ...w, dials: { ...w.dials, faint: 99, clusters: -5 } })), SIX);
  assert.equal(read.dials.faint, 28);
  assert.equal(read.dials.clusters, 0);
});

test('the wide halo: as much light as the old one at 1 and its old size; as bright per area where it was when wider; the old one off (D920)', () => {
  const R = 50000;
  const [h, core, reach] = haloNumbers({ ...AROUND_DEFAULTS }, R);
  assert.ok(Math.abs((h * haloIntegral(core, reach)) / oldHaloLight(R) - 1) < 1e-9);
  const wide = haloNumbers({ ...AROUND_DEFAULTS, haloSize: 4.8 }, R);
  assert.ok(Math.abs((wide[0] * wide[2]) / (h * reach) - 1) < 0.02, 'self-similar: as bright per area at its heart, reaching further');
  assert.equal(wide[2], 4.8 * R);
  const q = volumeParams(studioShape(designSet(fresh(), 'halo', 3)), DEFAULT_APPEARANCE, 5);
  assert.equal(q.thick[2], 0, 'the old halo gives way to the wide one');
  assert.ok(q.around && q.around.halo[0] > 0 && q.around.n === 0);
  // (A galaxy with something round it is drawn by look 5's side programs, which draw it; they hold its code.)
  assert.equal(galaxyLookOf(of(designSet(designSet(fresh(), 'kind', -5), 'halo', 3))), 5);
  for (const src of [VOLUME5W_FS, VOLUME5WS_FS, QUICK5W_FS]) assert.ok(src.includes('aroundAlong(ro, rd, T, pix'));
});

test('How faint: its factor, after the meter; a smooth galaxy dimmed whole, a spiral\'s middle kept (D920)', () => {
  assert.equal(faintFactor(21.7), 1);
  assert.ok(Math.abs(faintFactor(24.2) - 0.1) < 1e-12);
  assert.deepEqual(faintGains(24.2, 1).middle, 1);
  assert.ok(Math.abs(faintGains(24.2, 0).middle - 0.1) < 1e-12);
  const d = designSet(fresh(), 'faint', 25);
  const q = volumeParams(studioShape(d), DEFAULT_APPEARANCE, 5);
  assert.ok(q.faint && Math.abs(q.faint[0] - faintFactor(25)) < 1e-12 && q.faint[1] === 1);
  const base = meterBase(of(d));
  assert.ok(base && base.kind === 'invented' && base.v === 2 && base.design!.dials.faint === undefined, 'metered as an ordinary galaxy');
});

test('star clusters: as many as set, within half the glow\'s size, each about the brightest stars\' light (D920)', () => {
  const R = 50000, c = clusterData(150, R, 1.2, 7);
  assert.equal(c.length, 150 * 6);
  let far = 0, light = 0;
  for (let i = 0; i < 150; i++) { far = Math.max(far, Math.hypot(c[i * 6], c[i * 6 + 1], c[i * 6 + 2])); light += c[i * 6 + 4]; }
  assert.ok(far <= 0.6 * R * 1.0001);
  assert.ok(light / 150 > CLUSTER_LIGHT * 0.4 && light / 150 < CLUSTER_LIGHT * 2);
  assert.deepEqual(clusterData(150, R, 1.2, 7), c, 'the same every time');
});

test('little galaxies: one card, worked out by size, each from its own numbers, between 1.2 radii and the distance set (D920)', () => {
  const d0 = fresh(), d = addLittle(d0);
  assert.equal(addLittle(d), d, 'one card a galaxy');
  assert.equal(littlePart(d)!.values!.count, littleCountFor(50000));
  assert.equal(littleCountFor(50000), 6);
  const R = d.dials.size, list = littleOfDesign(d, R);
  assert.equal(list.length, 6);
  for (const g of list) { const r = Math.hypot(g.x, g.y, g.z); assert.ok(r >= 1.2 * R * 0.999 && r <= 3 * R * 1.001, String(r / R)); }
  // (More keep the others where they were.)
  const more = littleOfDesign(setLittle(d, 'littleCount', 9), R);
  assert.deepEqual(more.slice(0, 6), list);
  assert.equal(littleOfDesign(setLittle(d, 'littleCount', 500), R).length, MOST_LITTLE);
  assert.equal(littleUniforms(list).length, MOST_LITTLE * 8);
  assert.equal(studioShape(d).little!.length, 6);
  assert.deepEqual(designProblems(d, SIX), []);
  assert.deepEqual(removeLittle(d).parts, d0.parts);
  assert.notEqual(shapeKeyOf(of(d)), shapeKeyOf(of(d0)));
  // (Not counted in the meter.)
  const base = meterBase(of(d));
  assert.ok(base && base.kind === 'invented' && base.v === 2 && !base.design!.parts.some((p) => p.type === 'little'));
});

test('the faint starts: in their own group, faint, with their twins (Malin 1 without a photograph) (D920)', () => {
  assert.deepEqual(START_GROUPS.find((g) => g.name === 'Faint')!.starts.map((s) => s.id), ['fornax', 'df2', 'malin1']);
  const twins = FAINT_STARTS.map((s) => { const d = applyStart(fresh(), s); assert.ok((d.dials.faint ?? 21.7) >= 24, s.id); return twinOf(d).key; });
  assert.deepEqual(twins, ['fornax', 'df2', 'malin1']);
  const m1 = applyStart(fresh(), startById('malin1')!);
  assert.equal(studioShape(m1).around!.faint, 25.5);
  // (Another start takes the faintness away again.)
  assert.equal(studioShape(applyStart(m1, startById('m51')!)).around, undefined);
});
