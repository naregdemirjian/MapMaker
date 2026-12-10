// The relief's water (D281): lakes, closed salty lakes and salt flats in the relief's own hollows, by the engine's own
// water physics, laid by the ground at 5 km.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reliefWater, waterHeights, waterPatch } from '../src/planet/detail/water.ts';
import { cubeGraph, topGraph, RELIEF } from '../src/planet/detail/relief.ts';
import { waterBaseOf } from '../src/planet/detail/whole.ts';
import { lakeCells, lakeShapes } from '../src/planet/detail/lakes.ts';
import { TASKS } from '../src/planet/worker/tasks.ts';
import { groundTile, type GroundSource } from '../src/planet/detail/ground.ts';
import { T, faceCells, faceDir, cellA, cellB, type V3 } from '../src/planet/detail/cube.ts';
import { WATER } from '../src/planet/water/hydrology.ts';
import { BIOME_IDS } from '../src/planet/life/biomes.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { INLAND_WATER } from '../src/planet/life/rock-colours.data.ts';

/** A planet of even climate everywhere (level-3 mesh): `temp` °C and `rain` mm in every month. */
function evenSource(temp: number, rain: number): GroundSource {
  const meshLevel = 3, n = meshAt(meshLevel).n, fill = (v: number, k = 1) => new Float32Array(k * n).fill(v);
  return {
    radiusKm: 6371, meshLevel, height: fill(350), frozen: fill(0), iceM: fill(0), temp: fill(temp, 12), precip: fill(rain, 12), sun: fill(400, 12),
    windJan: fill(0, 2), windJul: fill(0, 2), world: { second: true, dry: false, thin: false, life: { vegetation: 'earth' }, bareRock: [118, 106, 96], rules: [] },
    measured: true, lapse: 6.5, monthDays: 30.4, noSea: false,
  };
}

// A plain at 500 m with the sea on one face (−3000 m), and a bowl 300 m deep and about 390 km across in the middle of
// a tile of face 0 (the relief's level-3 tile 4, 4).
const centre: V3 = [0, 0, 0];
faceDir(0, cellA(1152, faceCells(3)), cellB(1152, faceCells(3)), centre);
const BOWL = 390 / 6371;
function heightAt(f: number, p: V3): number {
  if (f === 5) return -3000;
  const a = Math.acos(Math.max(-1, Math.min(1, p[0] * centre[0] + p[1] * centre[1] + p[2] * centre[2])));
  return a < BOWL ? 200 + 300 * (a / BOWL) ** 2 : 500;
}
function heightsAt(level: number): Float32Array {
  const N = faceCells(level), out = new Float32Array(6 * N * N), p: V3 = [0, 0, 0];
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    faceDir(f, cellA(i, N), cellB(j, N), p);
    out[(f * N + j) * N + i] = heightAt(f, p);
  }
  return out;
}
const level0 = heightsAt(0);
/** The bowl's cells at level 0, and its lowest. */
const bowl: number[] = [];
for (let c = 0; c < level0.length; c++) if (level0[c] > 0 && level0[c] < 499) bowl.push(c);
const bottom = bowl.reduce((b, c) => (level0[c] < level0[b] ? c : b), bowl[0]);

test('the cube at any level as a graph: level 0 as the relief has it, level 1 four times the cells with up to eight neighbours each; the water\'s heights from finer heights (D284: read as the relief has them first)', () => {
  const g0 = cubeGraph(0, 6371), top = topGraph(6371);
  assert.deepEqual([g0.graph.n, g0.graph.nbr.length], [top.graph.n, top.graph.nbr.length]);
  const g1 = cubeGraph(1, 6371);
  assert.equal(g1.graph.n, 4 * g0.graph.n);
  let most = 0, least = 9;
  for (let c = 0; c < g1.graph.n; c++) { const k = g1.graph.nbrStart[c + 1] - g1.graph.nbrStart[c]; most = Math.max(most, k); least = Math.min(least, k); }
  assert.ok(most === 8 && least >= 7, `${least} to ${most} neighbours`);
  // (Areas sum to the sphere's.)
  const sum = g1.area.reduce((s, a) => s + a, 0), sphere = 4 * Math.PI * 6371e3 ** 2;
  assert.ok(Math.abs(sum / sphere - 1) < 0.01, `${(sum / sphere).toFixed(4)}`);
  // The water's heights at a level: each the mean of the finer level's within it.
  const fine = heightsAt(1), coarse = waterHeights(fine, 1, 0, 'mean');
  assert.equal(coarse.length, level0.length);
  const N0 = faceCells(0), N1 = faceCells(1), at = (f: number, i: number, j: number) => fine[(f * N1 + j) * N1 + i];
  assert.equal(coarse[(2 * N0 + 7) * N0 + 9], (at(2, 18, 14) + at(2, 19, 14) + at(2, 18, 15) + at(2, 19, 15)) / 4);
  // (D284) Heights finer than the relief's read first as the relief has them, each 2 × 2 by its mean, then each cell
  // the lowest of those (here with level 1 as the relief's level, level 2 as the finer one).
  const N2 = faceCells(2), finer = new Float32Array(6 * N2 * N2);
  for (let c = 0; c < finer.length; c++) finer[c] = Math.round(500 * Math.sin(c * 0.37) + 300 * Math.cos(c * 1.13));
  const lowest = waterHeights(finer, 2, 0, 'lowest', 1), means = new Float32Array(6 * N1 * N1);
  for (let f = 0; f < 6; f++) for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) {
    const a = (f * N2 + 2 * j) * N2 + 2 * i;
    means[(f * N1 + j) * N1 + i] = (finer[a] + finer[a + 1] + finer[a + N2] + finer[a + N2 + 1]) / 4;
  }
  assert.deepEqual([...lowest], [...waterHeights(means, 1, 0, 'lowest', 1)], 'the lowest of the means');
  let below = 0;
  for (let c = 0; c < lowest.length; c++) {
    const f = Math.floor(c / (N0 * N0)), j = Math.floor((c % (N0 * N0)) / N0), i = c % N0;
    let low = Infinity;
    for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) low = Math.min(low, finer[(f * N2 + 4 * j + b) * N2 + 4 * i + a]);
    if (lowest[c] > low) below++;
  }
  assert.ok(below > lowest.length / 2, 'higher than the lowest finer cell itself: a narrow cut does not drain the cell');
});

test('a hollow by its climate: an open lake to its brim where it is wet, a closed salt lake below it where it is drier, a salt flat where it hardly rains', () => {
  const wet = reliefWater(evenSource(15, 150), level0, 0);
  assert.equal(wet.kind[bottom], WATER.lake);
  // (Full to its brim, the plain's height round it.)
  assert.ok(Math.abs(wet.surface[bottom] - 500) < 15, `surface ${wet.surface[bottom].toFixed(0)} m`);
  const lake = bowl.filter((c) => wet.kind[c] === WATER.lake).length;
  assert.ok(lake > 0.8 * bowl.length, `${lake} of the bowl's ${bowl.length} cells`);

  const drier = reliefWater(evenSource(15, 40), level0, 0);
  assert.equal(drier.kind[bottom], WATER.saltLake);
  const s = drier.surface[bottom];
  assert.ok(s > 230 && s < 450, `surface ${s.toFixed(0)} m, between the bottom (${level0[bottom].toFixed(0)}) and the brim`);
  // (Its cells all under its surface; the bowl's higher slopes dry.)
  for (const c of bowl) if (drier.kind[c] === WATER.saltLake) assert.ok(level0[c] < s);
  assert.ok(bowl.some((c) => drier.kind[c] !== WATER.saltLake));

  const dry = reliefWater(evenSource(30, 1), level0, 0);
  assert.equal(dry.kind[bottom], WATER.saltFlat);
  assert.ok(!bowl.some((c) => dry.kind[c] === WATER.lake || dry.kind[c] === WATER.saltLake));
  // The sea is the sea; the plain round the bowl land (with its rivers), no lake or flat.
  const N0 = faceCells(0), plain = wet.kind[(0 * N0 + 20) * N0 + 20];
  assert.equal(wet.kind[(5 * N0 + 100) * N0 + 100], WATER.sea);
  assert.ok(plain === WATER.land || plain === WATER.river, `the plain ${plain}`);
});

test('the ground lays the water at 5 km: under the lake where a cell lies below its surface, the land round it as before; the water\'s surface for the map where it lies', () => {
  const src = evenSource(15, 40), water = reliefWater(src, level0, 0);
  const N = faceCells(3), h = new Float32Array(T * T), p: V3 = [0, 0, 0];
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { faceDir(0, cellA(4 * T + i, N), cellB(4 * T + j, N), p); h[j * T + i] = heightAt(0, p); }
  const job = { face: 0, x: 4, y: 4, level: 3, src, h, rain: null };
  const g = groundTile({ ...job, water: waterPatch(water, 0, 3, 4, 4) }, { kinds: true }), plain = groundTile(job, { kinds: true });
  const lake = BIOME_IDS.indexOf('lake'), s = water.surface[bottom];
  let under = 0, laid = 0, wrong = 0;
  for (let k = 0; k < T * T; k++) {
    if (g.kind![k] === lake) { laid++; if (!(h[k] < s)) wrong++; }
    if (h[k] < s - 20) under++;
    // (Away from the water, the ground as it was.)
    if (h[k] >= 499) assert.equal(g.kind![k], plain.kind![k]);
  }
  assert.ok(laid > 0.9 * under && wrong === 0, `${laid} cells of lake, ${under} well under its surface, ${wrong} above it`);
  assert.ok(!plain.kind!.includes(lake));
  // (D282) The water's surface where it lies, for the map's ground (its flat top, not the lake's bed); none elsewhere.
  for (let k = 0; k < T * T; k++) {
    if (g.kind![k] === lake) assert.equal(g.surface![k], s);
    else assert.ok(Number.isNaN(g.surface![k]));
  }
  assert.equal(plain.surface, undefined);
});

test('a lake as it lies in summer, as the Earth is photographed: open water though frozen half the year, ice only where it never thaws; its colour the Earth\'s inland water', () => {
  const N = faceCells(3), h = new Float32Array(T * T), p: V3 = [0, 0, 0];
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { faceDir(0, cellA(4 * T + i, N), cellB(4 * T + j, N), p); h[j * T + i] = heightAt(0, p); }
  const middle = (T / 2) * T + T / 2, lake = BIOME_IDS.indexOf('lake'), ice = BIOME_IDS.indexOf('ice');
  for (const [temp, frozen] of [[-5, false], [-15, true]] as const) {
    const src = evenSource(temp, 40), water = reliefWater(src, level0, 0);
    assert.ok(water.kind[bottom] === WATER.lake || water.kind[bottom] === WATER.saltLake, `${temp} °C: kind ${water.kind[bottom]}`);
    const g = groundTile({ face: 0, x: 4, y: 4, level: 3, src, h, rain: null, water: waterPatch(water, 0, 3, 4, 4) }, { kinds: true });
    assert.equal(g.kind![middle], frozen ? ice : lake, `${temp} °C`);
    if (!frozen) assert.deepEqual([...g.rgb.subarray(3 * middle, 3 * middle + 3)], [...INLAND_WATER]);
  }
});

test('(D370) High\'s water is that of the relief at 5 km it is refined from: worked out from the same numbers, whole metres, the same water to the last bit; its lakes made with that water given', () => {
  // A relief at 5 km as made (whole metres): the plain, the bowl and the sea above at the relief's level, with hills
  // and hollows of some tens of metres.
  const N = faceCells(RELIEF), N0 = faceCells(0), r = N / N0, data = new Int16Array(6 * N * N);
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    data[(f * N + j) * N + i] = Math.round(level0[(f * N0 + Math.floor(j / r)) * N0 + Math.floor(i / r)]) + ((i * 7919 + j * 104729 + f * 31) % 61) - 30;
  }
  // Its heights at the water's level as its own water is worked out from them (detail/water.ts), and as High's are
  // kept with High's relief (detail/whole.ts): the same numbers.
  const own = waterHeights(data, RELIEF), high = waterBaseOf(data);
  assert.equal(high.length, own.length);
  let differ = 0;
  for (let c = 0; c < own.length; c++) if (own[c] !== high[c]) differ++;
  assert.equal(differ, 0);
  // The water from either: the same to the last bit (here at the coarsest level; the steps are those of any level).
  const src = evenSource(15, 40), coarse = waterHeights(data, RELIEF, 0), a = reliefWater(src, coarse, 0), b = reliefWater(src, Int16Array.from(coarse), 0);
  const bytes = (v: ArrayBufferView) => Buffer.from(v.buffer, v.byteOffset, v.byteLength);
  for (const k of ['kind', 'surface', 'flow'] as const) assert.equal(Buffer.compare(bytes(a[k]), bytes(b[k])), 0, k);
  assert.ok(a.kind.includes(WATER.lake) || a.kind.includes(WATER.saltLake), 'lakes in it');
  // Its lakes with that water given (the workers' task, as for High after the relief at 5 km): the water as given, the
  // lakes made from it (here of a relief at level 1).
  const d1 = Int16Array.from(waterHeights(data, RELIEF, 1));
  const given = TASKS.reliefLakes(structuredClone({ src, data: d1, level: 1, water: a }) as never, () => {}) as { water: typeof a; shapes: ReturnType<typeof lakeShapes> };
  for (const k of ['kind', 'surface', 'flow'] as const) assert.equal(Buffer.compare(bytes(given.water[k]), bytes(a[k])), 0, k);
  assert.equal(given.water.level, a.level);
  assert.deepEqual(given.shapes, lakeShapes(lakeCells(src, d1, 1, a), faceCells(1), src.radiusKm));
  assert.ok(given.shapes.areaKm2.length > 0, 'lakes drawn');
});
