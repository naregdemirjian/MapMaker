// The relief's water (the Planet Studio's overhaul, Stage 2 step 13, fourth part, D281): lakes, closed salty lakes and
// salt flats in the relief's own hollows, by the engine's own water physics (water/hydrology.ts, D159) on the relief's
// cells at about 20 km (the cube's level 1), each cell with its own climate.
//
// - Each cell's year: the foundation's climate read smoothly between its cells (as the ground reads it, D278), cooler
//   with height above the foundation's ground at the planet's lapse rate; its water balance as the water stage works
//   it out (the evaporation that could happen by Hargreaves and Samani, what does by Budyko's curve in Fu's form, the
//   rest running off).
// - The hollows then fill from their catchments, as at the foundation's scale: each until it spills (an open lake) or
//   until its surface evaporates all that comes in (a closed lake, salty); one that gets almost no water is a salt flat.
//   The relief's rivers have cut their own ways out of its hollows, so their outlets are not notched (D166 notches
//   those of the foundation's 223 km cells).
// - The ground then lays the water at 5 km (High's 2.5 km, D284): a cell lies under a lake where its own height is under
//   the lake's surface.
import { T, faceCells, faceDir, cellA, cellB } from './cube.ts';
import { cubeGraph, RELIEF } from './relief.ts';
import { readerOf, readAt, read, type GroundSource } from './ground.ts';
import { meshAt, type MeshGraph } from '../mesh/icosphere.ts';
import { hydrology, budyko, WATER } from '../water/hydrology.ts';

/** The cube level the relief's water is worked out at (about 20 km on an Earth-sized planet). */
export const WATER_LEVEL = 1;
/** Cells between the places the foundation is read at (linear between), as the ground's SUB. */
const SUB = 4;
const LATENT = 2.45e6;

/** The relief's water: per cell of the cube at `level` (face by face, row by row). */
export interface ReliefWater {
  level: number;
  /** The kind of water (WATER: land, sea, lake, saltLake, saltFlat, river, …). */
  kind: Uint8Array;
  /** The water's surface where a lake (fresh or salt), a marsh or a salt flat lies (m); NaN elsewhere. */
  surface: Float32Array;
  /** (D293) The water running through each cell (m³/s). */
  flow: Float32Array;
}

/**
 * The relief's heights at the water's level (`fine`: 6 faces at `fineLevel`, face by face, row by row): each cell the
 * lowest of the finer level's cells within it, so a valley narrower than a cell still runs through (a mean would dam
 * it, and fill every valley behind with a lake), or (`how` 'mean') their mean. Heights finer than the relief's level
 * (High's at 2.5 km, D284) are first read as the relief at 5 km has them, each 2 × 2 by its mean: the water is the same
 * planet's at either quality (the lowest of 2.5 km cells drains through basins' rims cut by valleys too narrow for the
 * relief at 5 km, and loses half the lakes). (`meanTo`: the level read by means first; another than the relief's for
 * the tests.)
 */
export function waterHeights(fine: ArrayLike<number>, fineLevel: number, level = WATER_LEVEL, how: 'lowest' | 'mean' = 'lowest', meanTo = RELIEF): Float32Array {
  if (fineLevel > meanTo) {
    const M = faceCells(fineLevel), Mr = faceCells(meanTo), r = M / Mr, coarse = new Float32Array(6 * Mr * Mr), inv = 1 / (r * r);
    for (let f = 0; f < 6; f++) for (let j = 0; j < Mr; j++) for (let i = 0; i < Mr; i++) {
      let s = 0;
      for (let b = 0; b < r; b++) { const row = (f * M + j * r + b) * M + i * r; for (let a = 0; a < r; a++) s += fine[row + a]; }
      coarse[(f * Mr + j) * Mr + i] = s * inv;
    }
    return waterHeights(coarse, meanTo, level, how, meanTo);
  }
  const N = faceCells(level), M = faceCells(fineLevel), k = M / N, out = new Float32Array(6 * N * N);
  if (!Number.isInteger(k) || k < 1) throw new Error('The water is worked out on a coarser level than the relief\'s.');
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let s = 0, low = Infinity;
    for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) { const h = fine[(f * M + j * k + b) * M + i * k + a]; s += h; low = Math.min(low, h); }
    out[(f * N + j) * N + i] = how === 'mean' ? s / (k * k) : low;
  }
  return out;
}

/**
 * The relief's water from its heights at the water's level (`height`: 6 · N² cells, m against the sea) and what the
 * ground reads of the planet (its foundation's climate).
 */
export function reliefWater(src: GroundSource, height: ArrayLike<number>, level = WATER_LEVEL, opts: { notch?: boolean } = {}): ReliefWater {
  const N = faceCells(level), { graph, area } = cubeGraph(level, src.radiusKm), n = graph.n, R = src.radiusKm * 1000;
  if (height.length !== n) throw new Error('The water\'s heights are not of its level.');
  // Each cell's climate: read at every SUB-th cell of each face and between them linearly (as the ground does).
  const reader = readerOf(src.meshLevel), nf = meshAt(src.meshLevel).n, S = N / SUB + 1, VALUES = 38;
  const at = new Float64Array(S * S * VALUES), p: [number, number, number] = [0, 0, 0];
  const P = new Float64Array(n), pet = new Float64Array(n), aet = new Float64Array(n), runoff = new Float64Array(n);
  const meanTemp = new Float32Array(n), ice = new Float32Array(n), v = new Float64Array(VALUES);
  const lapse = src.lapse / 1000, root12 = Math.sqrt(12);
  for (let f = 0; f < 6; f++) {
    for (let sj = 0; sj < S; sj++) for (let si = 0; si < S; si++) {
      faceDir(f, cellA(Math.min(N - 1, si * SUB), N), cellB(Math.min(N - 1, sj * SUB), N), p);
      readAt(reader, p);
      const o = (sj * S + si) * VALUES;
      for (let m = 0; m < 12; m++) {
        at[o + m] = read(reader, src.temp, m, nf);
        at[o + 12 + m] = read(reader, src.precip, m, nf);
        at[o + 24 + m] = read(reader, src.sun, m, nf);
      }
      at[o + 36] = read(reader, src.height);
      at[o + 37] = read(reader, src.iceM);
    }
    for (let j = 0; j < N; j++) {
      const fy = j / SUB, j0 = Math.min(S - 2, Math.floor(fy)), ty = fy - j0;
      for (let i = 0; i < N; i++) {
        const fx = i / SUB, i0 = Math.min(S - 2, Math.floor(fx)), tx = fx - i0;
        const a = (j0 * S + i0) * VALUES, b = a + VALUES, c = a + S * VALUES, e = c + VALUES;
        const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
        for (let q = 0; q < VALUES; q++) v[q] = at[a + q] * w00 + at[b + q] * w10 + at[c + q] * w01 + at[e + q] * w11;
        const cell = (f * N + j) * N + i, h = height[cell];
        // (Cooler with height above the foundation's ground, as the ground: D278.)
        const drop = !src.noSea && h < 0 ? 0 : lapse * (h - v[36]);
        let rain = 0, could = 0, mean = 0;
        for (let m = 0; m < 12; m++) {
          const t = v[m] - drop;
          mean += t / 12;
          rain += Math.max(0, v[12 + m]);
          // (Hargreaves and Samani 1985, as the water stage: water/hydrology.ts waterBalance.)
          could += 0.0023 * ((Math.max(0, v[24 + m]) * 86_400) / LATENT) * Math.max(0, t + 17.8) * root12 * src.monthDays;
        }
        P[cell] = rain; pet[cell] = could; aet[cell] = budyko(rain, could);
        runoff[cell] = Math.max(0, rain - aet[cell]);
        meanTemp[cell] = mean; ice[cell] = Math.max(0, v[37]);
      }
    }
  }
  // The cube's cells as the water's routines read a mesh: areas in steradians, distances in radians.
  const mesh: MeshGraph = {
    n, nbrStart: graph.nbrStart, nbr: graph.nbr,
    area: Float64Array.from(area, (x) => x / (R * R)), edgeDist: graph.dist.map((d) => d / R),
  };
  const w = hydrology({
    mesh, radiusKm: src.radiusKm, height, yearDays: src.monthDays * 12, notch: opts.notch ?? false,
    balance: { precip: P, pet, aet, runoff }, meanTemp, ice, iceRunoff: null, ...(src.noSea ? { dry: true } : {}),
  });
  // The water's surface: a lake's (fresh or salt) or a marsh's level; a salt flat's, its would-be lake's or, in a dry
  // basin's lowest cell, two metres over the cell's mean height (so the flat lies on the lower ground within it: the
  // ground lays water more than a metre under a surface).
  const surface = new Float32Array(n).fill(NaN);
  for (let c = 0; c < n; c++) {
    const k = w.kind[c];
    if (k === WATER.saltFlat) surface[c] = height[c] + Math.max(2, w.lakeDepth[c]);
    else if ((k === WATER.lake || k === WATER.saltLake || k === WATER.wetland) && w.lakeDepth[c] > 0) surface[c] = height[c] + w.lakeDepth[c];
  }
  return { level, kind: w.kind, surface, flow: w.discharge };
}

/** The relief's water over one tile of the relief's (`level`, at `x`, `y` on `face`): its cells, `shift` levels coarser. */
export interface WaterPatch { shift: number; size: number; kind: Uint8Array; surface: Float32Array }
export function waterPatch(w: ReliefWater, face: number, level: number, x: number, y: number): WaterPatch {
  const shift = level - w.level, N = faceCells(w.level), size = T >> shift, x0 = (x * T) >> shift, y0 = (y * T) >> shift;
  if (shift < 0) throw new Error('The water is coarser than the relief\'s tiles.');
  const kind = new Uint8Array(size * size), surface = new Float32Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const c = (face * N + y0 + j) * N + x0 + i;
    kind[j * size + i] = w.kind[c]; surface[j * size + i] = w.surface[c];
  }
  return { shift, size, kind, surface };
}
