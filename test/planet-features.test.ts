// What each place is, as lines and points, from a planet's plate history (D274): today's plate boundaries as smooth
// lines named by how the plates move across them; the arcs' volcanoes on the plate above each trench, at the arc's
// distance from it; the hotspots' volcanoes carried with their plates, ageing away from their plumes; none on a world
// whose plates do not move, one volcano for each plume there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDefinition, type PlanetDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { STAGES } from '../src/planet/pipeline/stages.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { CRUST, walkNearest } from '../src/planet/tectonics/plates.ts';
import { featuresOf, plumesOf, lesserPlumesOf, smoothLine, LINE, POINT, ARC_SPACING_KM, LESSER, LESSER_FOR_EACH_PLUME, type FeatureHistory, type Features } from '../src/planet/tectonics/features.ts';
import { definitionFromPreset } from '../src/planet/model/definition.ts';
import { tectonicParams } from '../src/planet/pipeline/stages.ts';
import { runHistory } from '../src/planet/tectonics/history.ts';
import { paramsBesidesEvents } from '../src/planet/tectonics/resume.ts';
import type { TectonicParams } from '../src/planet/tectonics/state.ts';

const P = { level: 4, durationMyr: 200, frameEveryMyr: 25, sea: true } as const;
const mesh = meshAt(4), n = mesh.n;
async function history(d: PlanetDefinition) {
  const T = (await new Pipeline(new LocalExecutor()).product('tectonics', d, P)).data as unknown as FeatureHistory & { kinds: Uint8Array; age: Float32Array };
  return { T, f: featuresOf(T, mesh) };
}
const at = (v: ArrayLike<number>, k: number) => [v[3 * k], v[3 * k + 1], v[3 * k + 2]];
const cellOf = (v: ArrayLike<number>, k: number) => walkNearest(mesh, v[3 * k], v[3 * k + 1], v[3 * k + 2], 0);
const arc = (a: number[], b: number[]) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
const quantile = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(q * (s.length - 1))]; };
function pointsOf(f: Features, kind: number) { const out: number[] = []; f.pointKind.forEach((k, i) => { if (k === kind) out.push(i); }); return out; }

test('today\'s plate boundaries of an Earth-like planet: smooth lines, each stretch named by how its plates move; young crust by the ridges, the plate that floats better above the trenches; the Earth\'s lengths', async () => {
  const d = newDefinition('earthlike', 4), { T, f } = await history(d), R = d.body.radiusKm;
  assert.ok(f.lineKind.length > 20, `${f.lineKind.length} lines`);
  assert.equal(f.lineStart[f.lineKind.length], f.lineXyz.length / 3);
  const turns: number[] = [], ridgeAges: number[] = [];
  let right = 0, wrong = 0;
  for (let i = 0; i < f.lineKind.length; i++) {
    const s = f.lineStart[i], e = f.lineStart[i + 1];
    assert.ok(e - s >= 2 && f.lineKind[i] >= LINE.ridge && f.lineKind[i] <= LINE.transform && f.lineRate[i] >= 0 && Number.isFinite(f.lineRate[i]));
    for (let k = s; k < e; k++) {
      assert.ok(Math.abs(Math.hypot(...at(f.lineXyz, k)) - 1) < 1e-5, 'on the sphere');
      if (k + 1 < e) assert.ok(arc(at(f.lineXyz, k), at(f.lineXyz, k + 1)) * R < 320, 'its points near each other');
      if (k > s && k + 1 < e) {
        const a = at(f.lineXyz, k).map((v, j) => v - at(f.lineXyz, k - 1)[j]), b = at(f.lineXyz, k + 1).map((v, j) => v - at(f.lineXyz, k)[j]);
        turns.push((Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b))))) * 180) / Math.PI);
      }
      if (f.lineKind[i] === LINE.ridge) ridgeAges.push(T.age[cellOf(f.lineXyz, k)]);
    }
    // Above a trench (150 km to either side): the plate going down is oceanic, the one above floats better.
    if (f.lineKind[i] !== LINE.trench) continue;
    assert.ok(f.lineSide[i] === 1 || f.lineSide[i] === -1, 'a trench knows the plate above it');
    for (let k = s; k + 1 < e; k += 3) {
      const p = at(f.lineXyz, k), q = at(f.lineXyz, k + 1), t = q.map((v, j) => v - p[j]);
      const left = [p[1] * t[2] - p[2] * t[1], p[2] * t[0] - p[0] * t[2], p[0] * t[1] - p[1] * t[0]], l = Math.hypot(...left);
      const off = (sign: number) => { const a = (sign * 150) / R, v = p.map((x, j) => x * Math.cos(a) + (left[j] / l) * Math.sin(a)); return walkNearest(mesh, v[0], v[1], v[2], 0); };
      const up = off(f.lineSide[i]), down = off(-f.lineSide[i]), K = (c: number) => T.kinds[(T.times.length - 1) * n + c];
      if (K(down) === CRUST.oceanic && (K(up) !== CRUST.oceanic || T.age[up] <= T.age[down])) right++; else wrong++;
    }
  }
  assert.ok(quantile(turns, 0.95) < 15, `smooth: 95 % of turns under ${quantile(turns, 0.95).toFixed(1)}°`);
  assert.ok(quantile(ridgeAges, 0.5) < 30, `young crust by the ridges (median ${quantile(ridgeAges, 0.5).toFixed(0)} Myr)`);
  assert.ok(right >= 0.7 * (right + wrong), `the plate above floats better (${right} of ${right + wrong})`);
  // The Earth: spreading ridges about 65,000 km, subduction zones about 61,900 km (Bird 2003); the plates here are
  // somewhat more and smaller.
  assert.ok(f.lengthKm[LINE.ridge] > 0.5 * 65_000 && f.lengthKm[LINE.ridge] < 2.5 * 65_000, `${Math.round(f.lengthKm[LINE.ridge])} km of ridges`);
  assert.ok(f.lengthKm[LINE.trench] > 0.5 * 61_900 && f.lengthKm[LINE.trench] < 2.5 * 61_900, `${Math.round(f.lengthKm[LINE.trench])} km of trenches`);
  // Rates as the Earth's plates move (a few to some tens of mm a year).
  const rates = Array.from(f.lineRate).filter((_, i) => f.lineKind[i] !== LINE.transform);
  assert.ok(quantile(rates, 0.5) > 10 && quantile(rates, 0.5) < 150, `median rate ${quantile(rates, 0.5).toFixed(0)} mm a year`);
  // The same, worked out again.
  const again = featuresOf(T, mesh);
  assert.deepEqual(again.lineXyz, f.lineXyz);
  assert.deepEqual(again.pointXyz, f.pointXyz);
});

test('the arcs\' volcanoes: on the plate above their trench, 64 to 190 km from it, about 50 km apart along it', async () => {
  const d = newDefinition('earthlike', 7), { f } = await history(d), R = d.body.radiusKm;
  const trench: number[][] = [];
  for (let i = 0; i < f.lineKind.length; i++) if (f.lineKind[i] === LINE.trench) for (let k = f.lineStart[i]; k < f.lineStart[i + 1]; k++) trench.push(at(f.lineXyz, k));
  const arcs = pointsOf(f, POINT.arc);
  assert.ok(arcs.length > 100, `${arcs.length} arc volcanoes`);
  const away = arcs.map((i) => Math.min(...trench.map((t) => arc(t, at(f.pointXyz, i)))) * R);
  assert.ok(quantile(away, 0.1) > 40 && quantile(away, 0.9) < 230, `from their trench: ${quantile(away, 0.1).toFixed(0)} to ${quantile(away, 0.9).toFixed(0)} km`);
  assert.ok(arcs.every((i) => f.pointAge[i] === 0 && f.pointPlume[i] === -1));
  // As many as the trenches' length allows at their spacing (fewer where the arc would fall off a narrow plate).
  const each = f.lengthKm[LINE.trench] / arcs.length;
  assert.ok(each > 0.8 * ARC_SPACING_KM && each < 2 * ARC_SPACING_KM, `${each.toFixed(0)} km of trench for each`);
});

test('the hotspots\' volcanoes: one over each active plume now; along each chain older away from the plume, carried with the plate; none on crust younger than itself', async () => {
  const d = newDefinition('ocean', 4), { T, f } = await history(d), R = d.body.radiusKm;
  const plumes = plumesOf(T.params);
  assert.equal(f.plumes, plumes.length);
  assert.ok(plumes.length >= 5);
  const cell = Math.sqrt((4 * Math.PI) / n) * R, correlations: number[] = [];
  plumes.forEach((pl, j) => {
    const mine = pointsOf(f, POINT.hotspot).filter((i) => f.pointPlume[i] === j).map((i) => ({ age: f.pointAge[i], km: arc([pl.x, pl.y, pl.z], at(f.pointXyz, i)) * R }));
    const youngest = mine.reduce((a, b) => (b.age < a.age ? b : a));
    assert.ok(youngest.age <= HOT_NOW && youngest.km < 1.2 * cell, `plume ${j}: a volcano over it now (${youngest.age} Myr, ${youngest.km.toFixed(0)} km away)`);
    // (The first 40 million years of a chain: further from the plume the older.)
    const first = mine.filter((v) => v.age <= 40);
    if (first.length < 10) return;
    const ma = first.reduce((s, v) => s + v.age, 0) / first.length, mk = first.reduce((s, v) => s + v.km, 0) / first.length;
    let ab = 0, aa = 0, bb = 0;
    for (const v of first) { ab += (v.age - ma) * (v.km - mk); aa += (v.age - ma) ** 2; bb += (v.km - mk) ** 2; }
    correlations.push(ab / Math.sqrt(aa * bb));
  });
  assert.ok(correlations.length >= 5 && quantile(correlations, 0.5) > 0.9, `older away from the plume: ${correlations.map((c) => c.toFixed(2)).join(' ')}`);
  for (const i of pointsOf(f, POINT.hotspot)) assert.ok(T.age[cellOf(f.pointXyz, i)] >= f.pointAge[i] - 12.5, 'on crust as old as the volcano');
});
const HOT_NOW = 1;

test('(D335) lesser plumes: some five for each plume on a world with seas, none on a dry world, under the first calculation or in a history made before them; a quarter of them builders; their volcanoes on the sea floor only, of the last 60 Myr; the history and every other feature the same with them and without', async () => {
  const d = newDefinition('earthlike', 4), { T, f } = await history(d);
  const params = (T as unknown as { params: TectonicParams }).params;
  assert.equal(params.lesser, Math.round(LESSER_FOR_EACH_PLUME * d.tectonics.hotspots));
  assert.equal(params.lesser, 56);
  assert.equal(tectonicParams(newDefinition('inactive', 4), 4, 200).lesser, undefined, 'a world with no water');
  assert.equal(tectonicParams(definitionFromPreset('earthlike', 4), 4, 200).lesser, undefined, 'the first calculation');
  // The plumes themselves: drawn from the seed, the same each time; builders (as strong as a plume) and the others.
  const plumes = lesserPlumesOf(params);
  assert.deepEqual(plumes, lesserPlumesOf(params));
  assert.equal(plumes.length, 56);
  assert.equal(f.lesserPlumes, 56);
  const builders = plumes.filter((q) => q.strength >= LESSER.builder[0]).length;
  for (const q of plumes) {
    assert.ok(Math.abs(Math.hypot(q.x, q.y, q.z) - 1) < 1e-9);
    assert.ok((q.strength >= LESSER.builder[0] && q.strength <= LESSER.builder[1]) || (q.strength >= LESSER.others[0] && q.strength <= LESSER.others[1]), `strength ${q.strength}`);
  }
  assert.ok(builders >= 7 && builders <= 22, `${builders} of the 56 build islands (a quarter)`);
  assert.notDeepEqual(plumes, lesserPlumesOf({ ...params, seed: params.seed + 1 }), 'another seed, other plumes');
  // Their volcanoes: on the sea floor, of the last 60 Myr, each with its plume's strength; a young one over most plumes
  // that are under the sea now.
  const less = pointsOf(f, POINT.lesser), F = T.times.length;
  assert.ok(less.length > 150, `${less.length} volcanoes of lesser plumes`);
  const withYoung = new Set<number>();
  for (const i of less) {
    const c = cellOf(f.pointXyz, i), q = f.pointPlume[i] - f.plumes;
    assert.ok(q >= 0 && q < 56);
    assert.notEqual(T.kinds[(F - 1) * n + c], CRUST.continental, 'on the sea floor');
    assert.ok(f.pointAge[i] >= 0 && f.pointAge[i] <= LESSER.forMyr);
    assert.equal(f.pointSize[i], Math.fround(plumes[q].strength));
    if (f.pointAge[i] === 0) { withYoung.add(q); assert.ok(arc(at(f.pointXyz, i), [plumes[q].x, plumes[q].y, plumes[q].z]) < 1e-3, 'the youngest over its plume'); }
  }
  let atSea = 0;
  plumes.forEach((q) => { if (T.kinds[(F - 1) * n + walkNearest(mesh, q.x, q.y, q.z, 0)] !== CRUST.continental) atSea++; });
  assert.ok(withYoung.size >= 0.8 * atSea && withYoung.size <= atSea, `${withYoung.size} of the ${atSea} lesser plumes under the sea floor have a volcano of today`);
  for (const i of pointsOf(f, POINT.hotspot).concat(pointsOf(f, POINT.arc))) assert.equal(f.pointSize[i], 1);
  // A history made before them (no such setting): none, and everything else as it is with them.
  const bare = featuresOf({ ...T, params: { ...params, lesser: undefined } } as unknown as FeatureHistory, mesh);
  assert.equal(pointsOf(bare, POINT.lesser).length, 0);
  assert.equal(bare.lesserPlumes, 0);
  const others = (g: Features) => { const k = pointsOf(g, POINT.arc).concat(pointsOf(g, POINT.hotspot)); return { xyz: k.flatMap((i) => at(g.pointXyz, i)), age: k.map((i) => g.pointAge[i]), plume: k.map((i) => g.pointPlume[i]) }; };
  assert.deepEqual(others(f), others(bare));
  assert.deepEqual(f.lineXyz, bare.lineXyz);
  assert.deepEqual(f.lineKind, bare.lineKind);
  assert.equal(f.plumes, bare.plumes);
  // The plate history does not read them: the same land with and without.
  const p4 = tectonicParams(newDefinition('earthlike', 4), 4, 100);
  const a = runHistory(p4, { durationMyr: 100, frameEveryMyr: 50 }), b = runHistory({ ...p4, lesser: undefined }, { durationMyr: 100, frameEveryMyr: 50 });
  assert.deepEqual(a.heights, b.heights);
  assert.deepEqual(a.kinds, b.kinds);
  assert.deepEqual(a.thickness, b.thickness);
  // And a history made before them is taken up again where an event is changed, as before (not run from its start).
  assert.equal(paramsBesidesEvents(p4), paramsBesidesEvents({ ...p4, lesser: undefined }));
  const event = { kind: 'impact' as const, start: 80, end: 80, strength: 1, at: [10, 20] as [number, number] };
  const again = runHistory({ ...p4, events: [event] }, { durationMyr: 100, frameEveryMyr: 50, base: b });
  assert.ok((again.resumedFrom ?? 0) > 0, `taken up again from ${again.resumedFrom} Myr`);
  assert.equal(again.params.lesser, p4.lesser);
});

test('plates that do not move (a stagnant lid): no plate boundaries, one volcano over each plume; and none at all for heights given with no history', async () => {
  const d = newDefinition('inactive', 4), { T, f } = await history(d);
  assert.equal(T.params.regime, 'stagnant-lid');
  assert.equal(f.lineKind.length, 0);
  assert.equal(pointsOf(f, POINT.arc).length, 0);
  assert.equal(pointsOf(f, POINT.hotspot).length, f.plumes);
  assert.deepEqual(STAGES.features.deps({ level: 4, heights: new Int16Array(1) }), []);
  const p = new Pipeline(new LocalExecutor()), none = (await p.product('features', d, { level: 4, heights: new Int16Array(n) })).data;
  assert.equal((none.lineKind as Uint8Array).length, 0);
  assert.equal((none.pointKind as Uint8Array).length, 0);
  // Through the pipeline, the history's own.
  const piped = (await p.product('features', d, P)).data;
  assert.deepEqual(piped.pointXyz, f.pointXyz);
});

test('a line made smooth: the mesh\'s steps taken out, its ends kept, a closed line closed', () => {
  const zig = Array.from({ length: 21 }, (_, i) => { const lo = i * 0.02, la = i % 2 ? 0.01 : -0.01; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; });
  const s = smoothLine(zig, false);
  assert.deepEqual(s[0], zig[0]);
  assert.deepEqual(s[s.length - 1], zig[zig.length - 1]);
  const off = (v: number[]) => Math.abs(Math.asin(v[2]));
  // (Away from its ends, which stay where they were: the steps are gone.)
  assert.ok(Math.max(...s.slice(16, -16).map(off)) < 0.1 * 0.01, 'the zigzag smoothed out');
  const ring = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * Math.PI; return [Math.cos(0.1) , Math.sin(0.1) * Math.cos(a), Math.sin(0.1) * Math.sin(a)]; });
  const r = smoothLine(ring, true);
  assert.ok(r.length > ring.length && arc(r[0], r[r.length - 1]) < 0.1, 'closed');
});
