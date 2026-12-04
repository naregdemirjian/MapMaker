// A planet's lakes as shapes for its map (D338): the relief's cells the ground lays as lakes, found without making the
// ground, and outlined as rings of longitude and latitude; and which of them a map draws at a view's size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lakeCells, lakeShapes, type PlanetLakes } from '../src/planet/detail/lakes.ts';
import { reliefWater, waterHeights, waterPatch } from '../src/planet/detail/water.ts';
import { groundTile, type GroundSource } from '../src/planet/detail/ground.ts';
import { T, faceCells, faceDir, cellA, cellB, type V3 } from '../src/planet/detail/cube.ts';
import { BIOME_IDS } from '../src/planet/life/biomes.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { leastLakeKm2, ringAreaKm2, LAKE_LEAST_PIXELS } from '../src/render-engine/basemap.ts';

/** A planet of even climate (level-3 mesh): `temp` °C and `rain` mm in every month; `iceM`: its ice's thickness per cell. */
function evenSource(temp: number, rain: number, iceM?: Float32Array): GroundSource {
  const meshLevel = 3, n = meshAt(meshLevel).n, fill = (v: number, k = 1) => new Float32Array(k * n).fill(v);
  return {
    radiusKm: 6371, meshLevel, height: fill(350), frozen: fill(0), iceM: iceM ?? fill(0), temp: fill(temp, 12), precip: fill(rain, 12), sun: fill(400, 12),
    windJan: fill(0, 2), windJul: fill(0, 2), world: { second: true, dry: false, thin: false, life: { vegetation: 'earth' }, bareRock: [118, 106, 96], rules: [] },
    measured: true, lapse: 6.5, monthDays: 30.4, noSea: false,
  };
}

// A plain at 500 m with the sea on one face, and a bowl 300 m deep and about 780 km across on face 0 (as the relief's
// water's own tests have it), here with the relief at the cube's level 1 (about 20 km) and its water at level 0.
const LEVEL = 1, N = faceCells(LEVEL), centre: V3 = [0, 0, 0];
faceDir(0, cellA(1152, faceCells(3)), cellB(1152, faceCells(3)), centre);
const BOWL = 390 / 6371;
function heightAt(f: number, p: V3): number {
  if (f === 5) return -3000;
  const a = Math.acos(Math.max(-1, Math.min(1, p[0] * centre[0] + p[1] * centre[1] + p[2] * centre[2])));
  return a < BOWL ? 200 + 300 * (a / BOWL) ** 2 : 500;
}
const heights = new Int16Array(6 * N * N);
{
  const p: V3 = [0, 0, 0];
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { faceDir(f, cellA(i, N), cellB(j, N), p); heights[(f * N + j) * N + i] = Math.round(heightAt(f, p)); }
}

/** The cells of face 0 the ground lays as a lake, tile by tile (the ground's own rule, D281). */
function laidByGround(src: GroundSource): Uint8Array {
  const water = reliefWater(src, waterHeights(heights, LEVEL, 0, 'lowest', LEVEL), 0), lake = BIOME_IDS.indexOf('lake'), out = new Uint8Array(6 * N * N);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    const h = new Int16Array(T * T);
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) h[j * T + i] = heights[(y * T + j) * N + x * T + i];
    const g = groundTile({ face: 0, x, y, level: LEVEL, src, h, rain: null, water: waterPatch(water, 0, LEVEL, x, y) }, { kinds: true });
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      // (Where it lays a lake's water: its surface given, and the kind a lake, open or frozen over.)
      if (g.surface && !Number.isNaN(g.surface[j * T + i]) && (g.kind![j * T + i] === lake || g.kind![j * T + i] === BIOME_IDS.indexOf('ice'))) out[(y * T + j) * N + x * T + i] = 1;
    }
  }
  return out;
}

test('(D338) the lakes\' cells are those the ground lays as lakes: the same cells without making the ground, salt lakes marked, none under an ice sheet', () => {
  for (const [rain, salt] of [[150, false], [40, true]] as const) {
    const src = evenSource(15, rain), water = reliefWater(src, waterHeights(heights, LEVEL, 0, 'lowest', LEVEL), 0);
    const cells = lakeCells(src, heights, LEVEL, water), ground = laidByGround(src);
    let lake = 0, differ = 0;
    for (let c = 0; c < cells.length; c++) { if (cells[c]) { lake++; assert.equal(cells[c], salt ? 2 : 1); } if (!!cells[c] !== !!ground[c]) differ++; }
    assert.ok(lake > 200, `${lake} cells of lake`);
    assert.equal(differ, 0, `${differ} cells differ from the ground's`);
  }
  // An ice sheet over the eastern half of the bowl (thick ice east of its middle): the ground lays no lake under it,
  // nor do the lakes' cells; west of it the lake as before, and the two agree cell for cell along the ice's edge.
  const mesh = meshAt(3), ice = new Float32Array(mesh.n), lon0 = Math.atan2(centre[1], centre[0]);
  for (let c = 0; c < mesh.n; c++) ice[c] = mesh.lon[c] > lon0 ? 400 : 0;
  const src = evenSource(15, 150, ice), water = reliefWater(src, waterHeights(heights, LEVEL, 0, 'lowest', LEVEL), 0);
  const cells = lakeCells(src, heights, LEVEL, water), free = lakeCells(evenSource(15, 150), heights, LEVEL, reliefWater(evenSource(15, 150), waterHeights(heights, LEVEL, 0, 'lowest', LEVEL), 0)), ground = laidByGround(src);
  const count = (a: Uint8Array) => a.reduce((s, v) => s + (v ? 1 : 0), 0);
  assert.ok(count(cells) > 50 && count(cells) < 0.8 * count(free), `${count(cells)} cells of lake beside the ice, ${count(free)} without it`);
  let differ = 0;
  for (let c = 0; c < cells.length; c++) if (!!cells[c] !== !!ground[c]) differ++;
  assert.equal(differ, 0, `${differ} cells differ from the ground's beside the ice`);
  // The heights must be the relief's own level's.
  assert.throws(() => lakeCells(src, heights.subarray(0, 100), LEVEL, water));
});

// Shapes: lakes laid by hand on a small cube (64 cells a face: about 156 km each on an Earth, 1.4°).
const M = 64, R = 6371, CELL_DEG = 90 / M;
const mask = (set: Array<[number, number, number, number?]>) => { const m = new Uint8Array(6 * M * M); for (const [f, i, j, v] of set) m[(f * M + j) * M + i] = v ?? 1; return m; };
const block = (f: number, i0: number, j0: number, w: number, h: number, v = 1) => { const out: Array<[number, number, number, number]> = []; for (let j = j0; j < j0 + h; j++) for (let i = i0; i < i0 + w; i++) out.push([f, i, j, v]); return out; };
const ring = (L: PlanetLakes, k: number) => ({ lon: L.lon.subarray(L.start[k], L.start[k + 1]), lat: L.lat.subarray(L.start[k], L.start[k + 1]) });
/** A ring's area with its sign (which way round it runs). */
const signed = (r: { lon: Float64Array; lat: Float64Array }) => { let s = 0; for (let i = 0, n = r.lon.length, j = n - 1; i < n; j = i++) s += (r.lon[j] - r.lon[i]) * (r.lat[j] + r.lat[i]); return s; };
/** The cells' own area on the sphere (km²): each by its corners. */
function cellsKm2(set: Array<[number, number, number, number?]>): number {
  let sum = 0;
  const p: V3 = [0, 0, 0];
  for (const [f, i, j] of set) {
    const lon = new Float64Array(4), lat = new Float64Array(4);
    [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(([a, b], q) => {
      faceDir(f, cellA(i + a, M), cellB(j + b, M), p);
      lat[q] = (Math.asin(p[2]) * 180) / Math.PI;
      const lo = (Math.atan2(p[1], p[0]) * 180) / Math.PI;
      lon[q] = q ? lo + 360 * Math.round((lon[0] - lo) / 360) : lo;
    });
    sum += ringAreaKm2({ lon, lat });
  }
  return sum;
}

test('(D338) a lake\'s shape: one closed ring round its cells, as large as they are, a curve inside their reach; an island in it a second ring the other way round', () => {
  const cells = block(0, 30, 28, 5, 4), L = lakeShapes(mask(cells), M, R);
  assert.deepEqual([L.areaKm2.length, L.lake.length, [...L.start].length, L.salt[0], L.radiusKm], [1, 1, 2, 0, R]);
  const r = ring(L, 0), n = r.lon.length, true0 = cellsKm2(cells);
  assert.ok(Math.abs(L.areaKm2[0] / true0 - 1) < 0.1, `the lake ${L.areaKm2[0].toFixed(0)} km², its cells ${true0.toFixed(0)}`);
  // (The ring itself, smoothed: its corners rounded off, nothing more.)
  assert.ok(ringAreaKm2(r) / true0 > 0.85 && ringAreaKm2(r) / true0 < 1.05, `the ring ${ringAreaKm2(r).toFixed(0)} km² of ${true0.toFixed(0)}`);
  // Within the cells' reach (face 0's middle: longitude 0, latitude 0; half a cell's room), and no corners: every
  // turn gentle (the squares' own were 90°).
  let sharp = 0;
  for (let i = 0; i < n; i++) {
    assert.ok(r.lon[i] > (30 - 32) * CELL_DEG - 0.8 && r.lon[i] < (35 - 32) * CELL_DEG + 0.8 && r.lat[i] > (32 - 32) * CELL_DEG - 0.8 && r.lat[i] < (32 - 28) * CELL_DEG + 0.8, `${r.lon[i]}, ${r.lat[i]}`);
    const a = (i + n - 1) % n, b = (i + 1) % n;
    const t = Math.abs(Math.atan2(r.lat[b] - r.lat[i], r.lon[b] - r.lon[i]) - Math.atan2(r.lat[i] - r.lat[a], r.lon[i] - r.lon[a]));
    if (Math.min(t, 2 * Math.PI - t) > (50 * Math.PI) / 180) sharp++;
    assert.ok(Math.hypot(r.lon[b] - r.lon[i], r.lat[b] - r.lat[i]) > 1e-6, 'no point twice');
  }
  assert.equal(sharp, 0, `${sharp} sharp corners of ${n} points`);
  // A lake round an island: two rings of the one lake, running opposite ways (so the island is cut out of the fill).
  const island = block(0, 28, 26, 7, 7).filter(([, i, j]) => !(i >= 30 && i <= 32 && j >= 28 && j <= 30));
  const I = lakeShapes(mask(island), M, R);
  assert.deepEqual([I.areaKm2.length, [...I.lake]], [1, [0, 0]]);
  const a0 = signed(ring(I, 0)), a1 = signed(ring(I, 1));
  assert.ok(a0 * a1 < 0, 'the shore and the island\'s shore run opposite ways');
  assert.ok(Math.abs(I.areaKm2[0] / cellsKm2(island) - 1) < 0.1);
  // (D342) A hole of one cell in a lake is where cells met corner to corner: under 600 km² it is no island and has no
  // ring; a hole of 3 × 3 cells (above) keeps its own.
  const pit = block(0, 28, 26, 7, 7).filter(([, i, j]) => !(i === 31 && j === 29));
  const oneCell = cellsKm2(block(0, 31, 29, 1, 1));
  assert.equal(lakeShapes(mask(pit), M, R).lake.length, oneCell < 600 ? 1 : 2, `a cell of ${oneCell.toFixed(0)} km²`);
  // Nothing: no lakes.
  const none = lakeShapes(new Uint8Array(6 * M * M), M, R);
  assert.deepEqual([none.lon.length, [...none.start], none.areaKm2.length], [0, [0], 0]);
  assert.throws(() => lakeShapes(new Uint8Array(10), M, R));
});

test('(D338) lakes joined and apart: cells meeting corner to corner are one lake; a lake over a face\'s edge is one; over the 180th meridian one ring with its longitudes carried on; salt lakes marked; the same every time', () => {
  // Corner to corner (water in a valley running slantwise): one lake, one ring.
  const slant = lakeShapes(mask([[0, 20, 20], [0, 21, 21], [0, 22, 22]]), M, R);
  assert.deepEqual([slant.areaKm2.length, slant.lake.length], [1, 1]);
  // Two lakes apart, the second salt.
  const two = lakeShapes(mask([...block(0, 10, 10, 3, 3), ...block(0, 40, 40, 2, 2, 2)]), M, R);
  assert.deepEqual([two.areaKm2.length, two.lake.length, [...two.salt].sort().join()], [2, 2, '0,1']);
  assert.ok(two.areaKm2[[...two.salt].indexOf(0)] > two.areaKm2[[...two.salt].indexOf(1)], 'the larger is the fresh one');
  // Over the edge between face 0 and face 1 (longitude 45°): one lake, one ring, across the edge.
  const edge = lakeShapes(mask([...block(0, M - 3, 30, 3, 4), ...block(1, 0, 30, 3, 4)]), M, R);
  assert.deepEqual([edge.areaKm2.length, edge.lake.length], [1, 1]);
  const e = ring(edge, 0);
  assert.ok(Math.min(...e.lon) < 44 && Math.max(...e.lon) > 46, `${Math.min(...e.lon)} to ${Math.max(...e.lon)}`);
  // Over the 180th meridian (the middle of face 2): one ring, its longitudes running on past 180 (no jump of a turn).
  const far = lakeShapes(mask(block(2, 30, 30, 4, 4)), M, R);
  assert.deepEqual([far.areaKm2.length, far.lake.length], [1, 1]);
  const f = ring(far, 0), w = Math.min(...f.lon), east = Math.max(...f.lon);
  assert.ok(east - w < 12 && w < 180 && east > 180 || east - w < 12 && w < -180 && east > -180, `${w} to ${east}`);
  for (let i = 0; i < f.lon.length; i++) assert.ok(Math.abs(f.lon[(i + 1) % f.lon.length] - f.lon[i]) < 2);
  // The same every time.
  const again = lakeShapes(mask(block(2, 30, 30, 4, 4)), M, R);
  assert.deepEqual([[...again.lon], [...again.lat]], [[...far.lon], [...far.lat]]);
});

test('(D338) a shore is laid as evenly at high latitude as at the equator: as many points for as much shore, a curve at the cells\' own size', () => {
  const km = (r: { lon: Float64Array; lat: Float64Array }) => {
    const steps: number[] = [];
    for (let i = 0, n = r.lon.length; i < n; i++) {
      const j = (i + 1) % n, c = Math.cos((((r.lat[i] + r.lat[j]) / 2) * Math.PI) / 180);
      steps.push(Math.hypot((r.lon[j] - r.lon[i]) * c, r.lat[j] - r.lat[i]) * 111.19);
    }
    return steps;
  };
  // The same block of cells at the equator (face 0) and far north (face 4, towards its edge: about 55° north).
  const low = lakeShapes(mask(block(0, 30, 30, 6, 6)), M, R), high = lakeShapes(mask(block(4, 4, 29, 6, 6)), M, R);
  const sLow = km(ring(low, 0)), sHigh = km(ring(high, 0));
  const lat = ring(high, 0).lat.reduce((s, v) => s + v, 0) / sHigh.length;
  assert.ok(lat > 45 && lat < 70, `the northern lake at ${lat.toFixed(0)}°`);
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  // (Steps of about half a square of the grid the cells are laid on: 78 km here.)
  for (const [name, s] of [['equator', sLow], ['north', sHigh]] as const) {
    assert.ok(mean(s) > 40 && mean(s) < 110, `${name}: steps of ${mean(s).toFixed(0)} km`);
    assert.ok(Math.max(...s) < 2.5 * mean(s) && Math.min(...s) > 0.25 * mean(s), `${name}: ${Math.min(...s).toFixed(0)} to ${Math.max(...s).toFixed(0)} km`);
  }
  assert.ok(Math.abs(mean(sHigh) / mean(sLow) - 1) < 0.35, `${mean(sHigh).toFixed(0)} km a step in the north, ${mean(sLow).toFixed(0)} at the equator`);
  assert.ok(Math.abs(high.areaKm2[0] / cellsKm2(block(4, 4, 29, 6, 6)) - 1) < 0.15, `${high.areaKm2[0].toFixed(0)} km²`);
});

test('(D338) the smallest lake a map draws: three pixels of a 1920-wide frame, in steps of a doubling; the map\'s own least size if that is larger', () => {
  assert.equal(LAKE_LEAST_PIXELS, 3);
  // The whole planet in view (about 42 km a pixel): its great lakes only; close in (500 m a pixel): every lake.
  assert.equal(leastLakeKm2(42_000, 0), 4096);
  assert.equal(leastLakeKm2(500, 0), 0);
  assert.equal(leastLakeKm2(5000, 0), 64);
  assert.equal(leastLakeKm2(5000, 500), 500);
  assert.equal(leastLakeKm2(42_000, 500), 4096);
  assert.equal(leastLakeKm2(Infinity, 0), Infinity);
  // In steps: the same over a range of sizes of view, never smaller for a wider view.
  let last = 0, steps = 0;
  for (let mpp = 300; mpp < 60_000; mpp *= 1.05) { const v = leastLakeKm2(mpp, 0); assert.ok(v >= last); if (v !== last) steps++; last = v; }
  assert.ok(steps >= 10 && steps <= 16, `${steps} steps`);
});
