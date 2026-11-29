// The levels of a planet's detailed map (D272). Level 0 is the whole planet at once on the six faces of the cube
// (256 × 256 cells a face: about 39 km a cell on an Earth-sized planet), made from the planet's foundation; each level
// after it halves the cells, a tile at a time (256 × 256 cells, worked out with a margin round it, of which only the
// tile itself is kept): level 3 is the whole planet at about 5 km, level 8 about 150 m.
//
// A tile is made from the level above alone (its heights, the water flowing through it and where), the foundation's
// run-off and ice, and the place itself: the same tile comes out the same whoever asks, in whatever order, in a
// worker or not, so tiles made apart meet where they join.
import { T, faceCells, faceDir, faceOf, faceAB, cellA, cellB, colOf, rowOf, cellMetres, type V3 } from './cube.ts';
import { erode, type ErodeGraph, type ErodeInput, type ErodeParams } from './erode.ts';
import { reliefTop, reliefTile as reliefTileOf, topWindowOf, bandWeight, keptHeight, BAND, RELIEF, type ReliefSource, type ReliefJob, type ReliefTile, type ReliefTop } from './relief.ts';
import { locate, meshAt } from '../mesh/icosphere.ts';
import type { Executor } from '../worker/pool.ts';

/** Cells of margin round a tile while it is worked out (even, so a tile's groups of four line up with the level above's cells). */
export const MARGIN = 32;
/** The domain a tile is worked out on: the tile and its margin. */
export const DOMAIN = T + 2 * MARGIN;
/** The finest level made (about 150 m a cell on an Earth-sized planet). */
export const FINEST = 8;
/** The level that covers the whole planet in its final picture (about 5 km a cell on an Earth-sized planet). */
export const WHOLE = 3;

export interface Raster { width: number; height: number; data: Float32Array }

/** A planet's foundation as the detailed map reads it. */
export interface DetailSource {
  radiusKm: number;
  /** A world with no sea (its heights against its lowest ground). */
  noSea: boolean;
  /** The foundation's heights against the sea (m) on its mesh of `meshLevel`. */
  meshLevel: number;
  heights: ArrayLike<number>;
  /**
   * Water running off (m a year: all that falls and does not evaporate, as snow too, for on ground that never thaws
   * glaciers and frost wear the land as rivers do elsewhere) and ice sheets' thickness (m), as pictures of the whole
   * planet (equirectangular, row 0 at the north).
   */
  runoff: Raster;
  ice: Raster;
}

/** What a level keeps of a tile (or of the six faces, at level 0): heights (m), water through each cell (m³ a year), and which way it goes. */
export interface TileData {
  h: Float32Array;
  Q: Float32Array;
  /** The neighbour each cell's water goes to: (di + 1) × 3 + (dj + 1), 4 for an outlet, in its face's columns and rows. */
  dir: Int8Array;
}

/** A raster's value at a direction (bilinear, round the planet east and west). */
export function rasterAt(r: Raster, p: ArrayLike<number>): number {
  const lon = Math.atan2(p[1], p[0]), lat = Math.asin(Math.max(-1, Math.min(1, p[2])));
  const fx = ((lon + Math.PI) / (2 * Math.PI)) * r.width - 0.5, fy = Math.max(0, Math.min(r.height - 1, ((Math.PI / 2 - lat) / Math.PI) * r.height - 0.5));
  const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
  const w = r.width, x1 = (x0 + 1 + w) % w, xa = (x0 + w) % w, y1 = Math.min(r.height - 1, y0 + 1);
  const d = r.data;
  return (1 - ay) * ((1 - ax) * d[y0 * w + xa] + ax * d[y0 * w + x1]) + ay * ((1 - ax) * d[y1 * w + xa] + ax * d[y1 * w + x1]);
}

const mix32 = (s: number) => {
  s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0;
  s = Math.imul(s ^ (s >>> 13), 3266489917) >>> 0;
  return (s ^ (s >>> 16)) >>> 0;
};
const latticeHash = (a: number, b: number, c: number, salt: number) =>
  mix32((Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(salt, 2654435761)) >>> 0);

/** A number from 0 to 1, the same for a place whoever asks (the place taken to `scale` radians). */
export function placeHash(p: ArrayLike<number>, scale: number, salt: number): number {
  return latticeHash(Math.floor(p[0] / scale), Math.floor(p[1] / scale), Math.floor(p[2] / scale), salt) / 4294967296;
}

/**
 * How freely ground erodes under ice `thickness` metres thick: freely with none, not at all under an ice sheet (its
 * surface is the ice's, smooth), between them by degrees, so that an ice sheet's edge (known only to the foundation's
 * cells) draws no line of its own.
 */
export const underIce = (thickness: number) => { const t = Math.max(0, Math.min(1, (thickness - 20) / 180)); return 1 - t * t * (3 - 2 * t); };

/** Value noise on the sphere at a scale (radians between its lattice points), from −1 to 1: the same at a place whoever asks. */
export function seedNoise(p: ArrayLike<number>, scale: number, salt: number): number {
  const x = p[0] / scale, y = p[1] / scale, z = p[2] / scale;
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k;
  const h = (a: number, b: number, c: number) => latticeHash(a, b, c, salt) / 2147483648 - 1;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(h(i, j, k), h(i + 1, j, k), sx), l(h(i, j + 1, k), h(i + 1, j + 1, k), sx), sy),
    l(l(h(i, j, k + 1), h(i + 1, j, k + 1), sx), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), sx), sy),
    sz,
  );
}

/**
 * The steepest the ground stands between neighbouring cells `metres` apart (D272): the slope only one place in a
 * hundred exceeds in the Earth's most rugged mountains, the Himalaya, the Alps and the Andes, measured from the Terrain
 * Tiles at cells of 130 m to 8 km. Steep rock close in; at a cell of kilometres the ground is a mean of ridges and
 * valleys, and gentler.
 */
export const steepest = (metres: number) => 1.05 / (1 + (metres / 1490) ** 1.03);

/**
 * How rugged each cell may become (D272): at most RUGGED times as steep as the level above is around it (over
 * RUGGED_REACH of its cells each way), the most the Earth's ground is, measured from its Terrain Tiles: the steepest
 * one in a hundred of its slopes at a detail is about six times the usual slope at twice the size, in the Himalaya,
 * the Alps and the Andes as on the Great Plains. Steep land is rugged and gentle land smooth, each as much as the
 * Earth's; and land where no water runs stays as smooth as the level above made it.
 */
export const RUGGED = 6, RUGGED_REACH = 6;

/** The erosion's settings at a level (D272). */
export function levelParams(level: number, noSea: boolean, radiusKm = 6371): ErodeParams {
  const m = cellMetres(level, radiusKm);
  // (Creep across a cell: at this detail a cell's slopes stand for the smaller ones within it, which wear down too.)
  return { steps: level === 0 ? 30 : 12, Kdt: 2, Qc: 3e4, gatherCells: 4, Sc: steepest(m), Ddt: Math.max(2000, 0.03 * m * m), seaLevel: 0, noSea };
}

/** The neighbours of a square domain's cells (eight each, fewer at its edge), the same for every tile. */
const gridGraphs = new Map<number, { nbrStart: Int32Array; nbr: Int32Array }>();
function gridNeighbours(W: number) {
  let g = gridGraphs.get(W);
  if (g) return g;
  const n = W * W, nbrStart = new Int32Array(n + 1), list: number[] = [];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    nbrStart[j * W + i] = list.length;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < W && b < W) list.push(b * W + a);
    }
  }
  nbrStart[n] = list.length;
  g = { nbrStart, nbr: Int32Array.from(list) };
  gridGraphs.set(W, g);
  return g;
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The unevenness the water starts from (D272): a few metres where the land round it slopes and water runs, next to
 * nothing on its plains and none where no water runs, so that streams can find their own ways rather than the grid's
 * (the first step of erosion brings the groups back to their heights; no real ground is a perfect plane, and every
 * valley and ridge is what the water then cuts); how rugged each cell may become; and which way down each place's
 * water goes where it has a choice, fixed by the place.
 */
function prepare(inp: ErodeInput, pos: Float32Array, level: number, cellRad: number): void {
  const { graph, h } = inp, n = graph.n;
  let cur = new Float32Array(n), next = new Float32Array(n);
  for (let c = 0; c < n; c++) {
    let s = 0;
    for (let e = graph.nbrStart[c]; e < graph.nbrStart[c + 1]; e++) s = Math.max(s, Math.abs(h[graph.nbr[e]] - h[c]) / graph.dist[e]);
    cur[c] = s;
  }
  // (The slope round each cell: its neighbours' mean, taken again and again.)
  for (let pass = 0; pass < RUGGED_REACH; pass++) {
    for (let c = 0; c < n; c++) {
      let s = cur[c], k = 1;
      for (let e = graph.nbrStart[c]; e < graph.nbrStart[c + 1]; e++) { s += cur[graph.nbr[e]]; k++; }
      next[c] = s / k;
    }
    [cur, next] = [next, cur];
  }
  const regional = cur;
  inp.steepest = Float32Array.from(regional, (s) => RUGGED * s + 0.002);
  inp.pick = new Float32Array(n);
  const p = [0, 0, 0];
  for (let c = 0; c < n; c++) {
    p[0] = pos[3 * c]; p[1] = pos[3 * c + 1]; p[2] = pos[3 * c + 2];
    inp.pick[c] = placeHash(p, cellRad * 0.5, 97 + level);
    if (inp.fixed[c]) continue;
    // (Only where water can work it: none on a world where nothing runs off, none under an ice sheet.)
    const works = Math.min(1, inp.runoff[c] / 0.05) * (inp.erodible ? inp.erodible[c] : 1);
    if (!(works > 0)) continue;
    let d = 0;
    for (let e = graph.nbrStart[c]; e < graph.nbrStart[c + 1]; e++) d = Math.max(d, graph.dist[e]);
    h[c] += 0.15 * works * regional[c] * d * seedNoise(p, cellRad, level + 1);
  }
}

/** The whole planet at level 0 (D272): the foundation between its cells, worn by its water; each foundation cell kept at its height. */
export function makeTop(src: DetailSource, steps?: number): TileData {
  const mesh = meshAt(src.meshLevel), { heights, radiusKm, noSea } = src, N = faceCells(0), n = 6 * N * N, R = radiusKm * 1000;
  const pos = new Float32Array(3 * n), p: V3 = [0, 0, 0];
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    faceDir(f, cellA(i, N), cellB(j, N), p);
    const c = (f * N + j) * N + i;
    pos[3 * c] = p[0]; pos[3 * c + 1] = p[1]; pos[3 * c + 2] = p[2];
  }
  // Neighbours: across a face's edge, the cell of the next face where the next cell along would be.
  const cellOf = (f: number, gi: number, gj: number) => {
    if (gi >= 0 && gj >= 0 && gi < N && gj < N) return (f * N + gj) * N + gi;
    faceDir(f, cellA(gi, N), cellB(gj, N), p);
    const g = faceOf(p), [a, b] = faceAB(g, p);
    const ci = Math.max(0, Math.min(N - 1, Math.round(colOf(a, N)))), cj = Math.max(0, Math.min(N - 1, Math.round(rowOf(b, N))));
    return (g * N + cj) * N + ci;
  };
  const nbrStart = new Int32Array(n + 1), nbr: number[] = [], dist: number[] = [];
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = (f * N + j) * N + i;
    nbrStart[c] = nbr.length;
    const seen = new Set<number>([c]);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const o = cellOf(f, i + di, j + dj);
      if (seen.has(o)) continue;
      seen.add(o);
      nbr.push(o);
      dist.push(Math.hypot(pos[3 * c] - pos[3 * o], pos[3 * c + 1] - pos[3 * o + 1], pos[3 * c + 2] - pos[3 * o + 2]) * R);
    }
  }
  nbrStart[n] = nbr.length;
  const graph: ErodeGraph = { n, nbrStart, nbr: Int32Array.from(nbr), dist: Float32Array.from(dist) };
  // The foundation's heights between its cells; each cell's group the foundation's cell nearest it, kept at its height.
  const h = new Float32Array(n), area = new Float32Array(n), runoff = new Float32Array(n), erodible = new Float32Array(n);
  const group = new Int32Array(n), spreadIdx = new Int32Array(3 * n), spreadW = new Float32Array(3 * n);
  for (let c = 0; c < n; c++) {
    p[0] = pos[3 * c]; p[1] = pos[3 * c + 1]; p[2] = pos[3 * c + 2];
    const L = locate(mesh, p);
    h[c] = L.weights[0] * heights[L.cells[0]] + L.weights[1] * heights[L.cells[1]] + L.weights[2] * heights[L.cells[2]];
    group[c] = L.nearest;
    for (let q = 0; q < 3; q++) { spreadIdx[3 * c + q] = L.cells[q]; spreadW[3 * c + q] = L.weights[q]; }
    runoff[c] = Math.max(0, rasterAt(src.runoff, p));
    erodible[c] = underIce(rasterAt(src.ice, p));
  }
  // Areas: the cell's sides along its face's columns and rows.
  const e1: V3 = [0, 0, 0], e2: V3 = [0, 0, 0], n1: V3 = [0, 0, 0], n2: V3 = [0, 0, 0];
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = cellA(i, N), b = cellB(j, N), d = 1 / N;
    faceDir(f, a + d, b, e1); faceDir(f, a - d, b, e2); faceDir(f, a, b + d, n1); faceDir(f, a, b - d, n2);
    const ux = e1[0] - e2[0], uy = e1[1] - e2[1], uz = e1[2] - e2[2], vx = n1[0] - n2[0], vy = n1[1] - n2[1], vz = n1[2] - n2[2];
    area[(f * N + j) * N + i] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * R * R;
  }
  const target = Float64Array.from({ length: mesh.n }, (_, i) => heights[i]);
  const input: ErodeInput = { graph, h, area, runoff, fixed: new Uint8Array(n), erodible, group, target, spreadK: 3, spreadIdx, spreadW };
  prepare(input, pos, 0, (Math.PI / 2) / N);
  const params = levelParams(0, noSea, radiusKm);
  const r = erode(input, steps ? { ...params, steps } : params);
  // Which way each cell's water goes, in its face's columns and rows (across a face's edge, as near as they say).
  const dir = new Int8Array(n), ab: [number, number] = [0, 0];
  for (let c = 0; c < n; c++) {
    const o = r.receiver[c];
    if (o === c) { dir[c] = 4; continue; }
    const f = Math.floor(c / (N * N)), i = c % N, j = Math.floor(c / N) % N;
    faceAB(f, [pos[3 * o], pos[3 * o + 1], pos[3 * o + 2]], ab);
    const di = Math.max(-1, Math.min(1, Math.round(colOf(ab[0], N) - i))), dj = Math.max(-1, Math.min(1, Math.round(rowOf(ab[1], N) - j)));
    dir[c] = (di + 1) * 3 + (dj + 1);
  }
  return { h: r.h, Q: r.Q, dir };
}

/** What a tile is made from of the level above: its cells over the tile, its margin and round it, in the tile's face's columns and rows. */
export interface TileWindow {
  /** Cells across (square), and the level above's column and row of the first. */
  pw: number; pi0: number; pj0: number;
  h: Float32Array; Q: Float32Array; dir: Int8Array;
  /** Where each cell of the window is kept: its face, column and row (another face's past this face's edge). */
  f: Int8Array; gi: Int32Array; gj: Int32Array;
}

/** A tile to make: its level, face and place, and what of the planet it needs besides the level above. */
export interface TileJob {
  level: number; face: number; x: number; y: number;
  radiusKm: number; noSea: boolean;
  runoff: Raster; ice: Raster;
  window: TileWindow;
  steps?: number;
}

/** Makes a tile from the level above (D272). A pure function of the job: the same tile whoever makes it. */
export function makeTile(job: TileJob): TileData {
  const { level, face, x, y, window: win } = job;
  const W = DOMAIN, n = W * W, N = faceCells(level), Np = faceCells(level - 1), R = job.radiusKm * 1000;
  const gi0 = x * T - MARGIN, gj0 = y * T - MARGIN, { pw, pi0, pj0 } = win, ph = win.h;
  // Cells: their places, and the level above's heights at them (Catmull-Rom across its cells).
  const pos = new Float32Array(3 * n), h = new Float32Array(n), p: V3 = [0, 0, 0];
  const cr = (t: number, w: Float64Array) => { const t2 = t * t, t3 = t2 * t; w[0] = -0.5 * t3 + t2 - 0.5 * t; w[1] = 1.5 * t3 - 2.5 * t2 + 1; w[2] = -1.5 * t3 + 2 * t2 + 0.5 * t; w[3] = 0.5 * t3 - 0.5 * t2; };
  const wx = new Float64Array(4), wy = new Float64Array(4);
  for (let j = 0; j < W; j++) {
    const fy = (gj0 + j) / 2 - 0.25 - pj0, y0 = Math.floor(fy);
    cr(fy - y0, wy);
    for (let i = 0; i < W; i++) {
      const c = j * W + i;
      faceDir(face, cellA(gi0 + i, N), cellB(gj0 + j, N), p);
      pos[3 * c] = p[0]; pos[3 * c + 1] = p[1]; pos[3 * c + 2] = p[2];
      const fx = (gi0 + i) / 2 - 0.25 - pi0, x0 = Math.floor(fx);
      cr(fx - x0, wx);
      let s = 0;
      for (let b = 0; b < 4; b++) { const row = (y0 - 1 + b) * pw; let r = 0; for (let a = 0; a < 4; a++) r += wx[a] * ph[row + x0 - 1 + a]; s += wy[b] * r; }
      h[c] = s;
    }
  }
  // The graph: eight neighbours, at their distances.
  const { nbrStart, nbr } = gridNeighbours(W), dist = new Float32Array(nbr.length);
  for (let c = 0; c < n; c++) for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) {
    const o = nbr[e], dx = pos[3 * c] - pos[3 * o], dy = pos[3 * c + 1] - pos[3 * o + 1], dz = pos[3 * c + 2] - pos[3 * o + 2];
    dist[e] = Math.sqrt(dx * dx + dy * dy + dz * dz) * R;
  }
  const graph: ErodeGraph = { n, nbrStart, nbr, dist };
  const area = new Float32Array(n), runoff = new Float32Array(n), erodible = new Float32Array(n), fixed = new Uint8Array(n);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const c = j * W + i, e = c + (i < W - 1 ? 1 : -1), s = c + (j < W - 1 ? W : -W);
    const dx = Math.hypot(pos[3 * c] - pos[3 * e], pos[3 * c + 1] - pos[3 * e + 1], pos[3 * c + 2] - pos[3 * e + 2]) * R;
    const dy = Math.hypot(pos[3 * c] - pos[3 * s], pos[3 * c + 1] - pos[3 * s + 1], pos[3 * c + 2] - pos[3 * s + 2]) * R;
    area[c] = dx * dy;
    p[0] = pos[3 * c]; p[1] = pos[3 * c + 1]; p[2] = pos[3 * c + 2];
    runoff[c] = Math.max(0, rasterAt(job.runoff, p));
    erodible[c] = underIce(rasterAt(job.ice, p));
    if (i === 0 || j === 0 || i === W - 1 || j === W - 1) fixed[c] = 1;
  }
  // Groups: each four cells under one of the level above, kept at its height; changes spread bilinearly.
  const B = W / 2, G = B * B, group = new Int32Array(n), target = new Float64Array(G);
  const spreadIdx = new Int32Array(4 * n), spreadW = new Float32Array(4 * n);
  for (let bj = 0; bj < B; bj++) for (let bi = 0; bi < B; bi++) target[bj * B + bi] = ph[(bj + 3) * pw + bi + 3];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const c = j * W + i;
    group[c] = (j >> 1) * B + (i >> 1);
    const bx = (i + 0.5) / 2 - 0.5, by = (j + 0.5) / 2 - 0.5, x0 = Math.floor(bx), y0 = Math.floor(by), ax = bx - x0, ay = by - y0;
    let q = 0, wsum = 0;
    for (let b = 0; b <= 1; b++) for (let a = 0; a <= 1; a++) {
      const X = x0 + a, Y = y0 + b, w = (a ? ax : 1 - ax) * (b ? ay : 1 - ay);
      if (X < 0 || Y < 0 || X >= B || Y >= B || w === 0) { q++; continue; }
      spreadIdx[4 * c + q] = Y * B + X; spreadW[4 * c + q] = w; wsum += w; q++;
    }
    for (let k = 0; k < 4; k++) spreadW[4 * c + k] /= wsum || 1;
  }
  // Water from beyond: where the level above's water crosses into the domain, all it carries enters there.
  const inject = new Float32Array(n), ab: [number, number] = [0, 0], q3: V3 = [0, 0, 0], centre = faceDir(face, 0, 0);
  const inside = (ci: number, cj: number) => ci > 0 && cj > 0 && ci < W - 1 && cj < W - 1;
  for (let j = 0; j < pw; j++) for (let i = 0; i < pw; i++) {
    const k = j * pw + i, d = win.dir[k];
    if (d === 4) continue;
    // The cell's centre and its receiver's, in this face's columns and rows at this level.
    const own = [(pi0 + i) * 2 + 0.5 - gi0, (pj0 + j) * 2 + 0.5 - gj0];
    let rc: [number, number];
    if (win.f[k] === face) rc = [own[0] + 2 * (Math.floor(d / 3) - 1), own[1] + 2 * ((d % 3) - 1)];
    else {
      // (Its receiver lies on another face: found by its place.)
      const ri = win.gi[k] + Math.floor(d / 3) - 1, rj = win.gj[k] + (d % 3) - 1;
      faceDir(win.f[k], cellA(ri, Np), cellB(rj, Np), q3);
      if (dot(q3, centre) <= 0) continue;
      faceAB(face, q3, ab);
      rc = [colOf(ab[0], N) - gi0, rowOf(ab[1], N) - gj0];
    }
    const oi = Math.round(own[0]), oj = Math.round(own[1]), ri = Math.round(rc[0]), rj = Math.round(rc[1]);
    if (inside(oi, oj) || !inside(ri, rj)) continue;
    // (Into the lowest of the four cells the receiver stands for.)
    let best = -1;
    for (let b = -1; b <= 0; b++) for (let a = -1; a <= 0; a++) {
      const X = Math.floor(rc[0]) + a + 1, Y = Math.floor(rc[1]) + b + 1;
      if (!inside(X, Y)) continue;
      const c = Y * W + X;
      if (best < 0 || h[c] < h[best]) best = c;
    }
    if (best >= 0) inject[best] += win.Q[k];
  }
  const input: ErodeInput = { graph, h, area, runoff, fixed, inject, erodible, group, target, spreadK: 4, spreadIdx, spreadW };
  prepare(input, pos, level, (Math.PI / 2) / N);
  const params = levelParams(level, job.noSea, job.radiusKm);
  const r = erode(input, job.steps ? { ...params, steps: job.steps } : params);
  // Kept: the tile itself.
  const out: TileData = { h: new Float32Array(T * T), Q: new Float32Array(T * T), dir: new Int8Array(T * T) };
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const c = (j + MARGIN) * W + i + MARGIN, o = r.receiver[c], k = j * T + i;
    out.h[k] = r.h[c]; out.Q[k] = r.Q[c];
    out.dir[k] = o === c ? 4 : ((o % W) - (c % W) + 1) * 3 + (Math.floor(o / W) - Math.floor(c / W) + 1);
  }
  return out;
}

export interface TileId { level: number; face: number; x: number; y: number }
export const tileKeyOf = (t: TileId) => `${t.level}/${t.face}/${t.x}/${t.y}`;

/** Settings for making a planet's detail: fewer steps of erosion (for the tests), and how tiles are made. */
export interface DetailOptions { topSteps?: number; steps?: number }

/**
 * The detailed map's levels of one planet (D272): level 0 made at once, tiles below as asked for. Given what the
 * relief reads of the planet (D276: its rock, crust and today's plate boundaries and volcanoes), level 0 and the
 * relief's level (3, about 5 km) are its relief, the levels between and below made from them as before.
 */
export class DetailPlanet {
  readonly src: DetailSource;
  readonly opts: DetailOptions;
  /** What the relief reads of the planet (D276), if it is made by it. */
  readonly relief: ReliefSource | null;
  /** Level 0: the six faces. */
  top: TileData | null = null;
  readonly tiles = new Map<string, TileData>();
  /** The relief's tiles as made, each with its band beyond its edges, before the joins are blended (D276). */
  readonly reliefTiles = new Map<string, ReliefTile>();
  /** Seconds spent making level 0 and each tile, by level (each tile's own time, wherever it was made). */
  readonly timing: Record<number, number[]> = {};

  constructor(src: DetailSource | ReliefSource, opts: DetailOptions = {}) {
    this.src = src; this.opts = opts;
    this.relief = 'lines' in src ? src : null;
  }

  /** Level 0, made once (the whole planet at about 39 km). */
  ensureTop(): TileData {
    if (!this.top) {
      const t0 = performance.now();
      this.top = this.relief ? reliefTop(this.relief, this.opts.topSteps) : makeTop(this.src, this.opts.topSteps);
      (this.timing[0] ??= []).push((performance.now() - t0) / 1000);
    }
    return this.top;
  }

  /** Whether a level's tiles are the relief's (D276). */
  private isRelief(level: number): boolean { return !!this.relief && level === RELIEF; }

  /** The relief tiles that meet a relief tile (those its band reaches into), itself first. */
  reliefNeighbours(face: number, x: number, y: number): TileId[] {
    const out = new Map<string, TileId>(), N = faceCells(RELIEF), p: V3 = [0, 0, 0];
    out.set(`${RELIEF}/${face}/${x}/${y}`, { level: RELIEF, face, x, y });
    for (const v of [-BAND / 2, T / 2, T + BAND / 2]) for (const u of [-BAND / 2, T / 2, T + BAND / 2]) {
      faceDir(face, cellA(x * T + u, N), cellB(y * T + v, N), p);
      const f = faceOf(p), [a, b] = faceAB(f, p), k = 2 ** RELIEF;
      const gi = Math.max(0, Math.min(N - 1, Math.floor(colOf(a, N) + 0.5))), gj = Math.max(0, Math.min(N - 1, Math.floor(rowOf(b, N) + 0.5)));
      const t = { level: RELIEF, face: f, x: Math.min(k - 1, Math.floor(gi / T)), y: Math.min(k - 1, Math.floor(gj / T)) };
      out.set(tileKeyOf(t), t);
    }
    return [...out.values()];
  }

  /** A relief tile's heights with its joins blended with the tiles round it (all made), and its water and ways. */
  private bakeRelief(face: number, x: number, y: number): TileData {
    const own = this.reliefTiles.get(`${RELIEF}/${face}/${x}/${y}`)!, near = this.reliefNeighbours(face, x, y).slice(1);
    const N = faceCells(RELIEF), K = T + 2 * BAND, h = new Float32Array(T * T), p: V3 = [0, 0, 0];
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const v = own.h[(j + BAND) * K + i + BAND];
      if (i >= BAND && j >= BAND && i < T - BAND && j < T - BAND) { h[j * T + i] = v; continue; }
      faceDir(face, cellA(x * T + i, N), cellB(y * T + j, N), p);
      let w = bandWeight(face, x, y, p), s = w * v;
      for (const t of near) {
        const r = this.reliefTiles.get(tileKeyOf(t));
        const tw = r ? bandWeight(t.face, t.x, t.y, p) : 0;
        if (!(tw > 0)) continue;
        const tv = keptHeight(r!, t.face, t.x, t.y, p);
        if (tv === null) continue;
        s += tw * tv; w += tw;
      }
      h[j * T + i] = w > 0 ? s / w : v;
    }
    return { h, Q: own.Q, dir: own.dir };
  }

  /** The job for a relief tile (D276). */
  reliefJobOf(t: TileId): ReliefJob {
    return { face: t.face, x: t.x, y: t.y, src: this.relief!, window: topWindowOf(this.ensureTop() as ReliefTop, t.face, t.x, t.y), ...(this.opts.steps ? { steps: this.opts.steps } : {}) };
  }

  /** A level's cell (column and row across face `f`, past its edges onto the faces around), as kept: null when not made. */
  cell(level: number, f: number, gi: number, gj: number): { t: TileData; k: number; f: number; gi: number; gj: number } | null {
    const N = faceCells(level);
    if (gi < 0 || gj < 0 || gi >= N || gj >= N) {
      const p = faceDir(f, cellA(gi, N), cellB(gj, N));
      const g = faceOf(p), [a, b] = faceAB(g, p);
      f = g; gi = Math.max(0, Math.min(N - 1, Math.round(colOf(a, N)))); gj = Math.max(0, Math.min(N - 1, Math.round(rowOf(b, N))));
    }
    if (level === 0) return this.top ? { t: this.top, k: (f * N + gj) * N + gi, f, gi, gj } : null;
    const t = this.tiles.get(`${level}/${f}/${gi >> 8}/${gj >> 8}`);
    return t ? { t, k: (gj & (T - 1)) * T + (gi & (T - 1)), f, gi, gj } : null;
  }

  /** The tiles of the level above a tile is made from (those under it, its margin and round it). */
  parentsOf(level: number, face: number, x: number, y: number): TileId[] {
    if (level <= 1 || this.isRelief(level)) return [];
    const out = new Map<string, TileId>();
    const N = faceCells(level), Np = faceCells(level - 1), kp = 2 ** (level - 1), p: V3 = [0, 0, 0];
    const lo = x * T - MARGIN - 8, hi = x * T + T + MARGIN + 8, lo2 = y * T - MARGIN - 8, hi2 = y * T + T + MARGIN + 8;
    for (let gj = lo2; gj <= hi2 + 7; gj += 8) for (let gi = lo; gi <= hi + 7; gi += 8) {
      faceDir(face, cellA(Math.min(gi, hi), N), cellB(Math.min(gj, hi2), N), p);
      const f = faceOf(p), [a, b] = faceAB(f, p);
      const pi = Math.max(0, Math.min(Np - 1, Math.round(colOf(a, Np)))), pj = Math.max(0, Math.min(Np - 1, Math.round(rowOf(b, Np))));
      const t = { level: level - 1, face: f, x: Math.min(kp - 1, pi >> 8), y: Math.min(kp - 1, pj >> 8) };
      out.set(tileKeyOf(t), t);
    }
    return [...out.values()];
  }

  /** What a tile is made from of the level above (made already). */
  windowOf(level: number, face: number, x: number, y: number): TileWindow {
    const pw = DOMAIN / 2 + 6, pi0 = (x * T - MARGIN) / 2 - 3, pj0 = (y * T - MARGIN) / 2 - 3;
    const win: TileWindow = { pw, pi0, pj0, h: new Float32Array(pw * pw), Q: new Float32Array(pw * pw), dir: new Int8Array(pw * pw), f: new Int8Array(pw * pw), gi: new Int32Array(pw * pw), gj: new Int32Array(pw * pw) };
    for (let j = 0; j < pw; j++) for (let i = 0; i < pw; i++) {
      const c = this.cell(level - 1, face, pi0 + i, pj0 + j);
      if (!c) throw new Error(`Level ${level - 1} is not made under ${level}/${face}/${x}/${y}`);
      const k = j * pw + i;
      win.h[k] = c.t.h[c.k]; win.Q[k] = c.t.Q[c.k]; win.dir[k] = c.t.dir[c.k]; win.f[k] = c.f; win.gi[k] = c.gi; win.gj[k] = c.gj;
    }
    return win;
  }

  jobOf(t: TileId): TileJob {
    return { ...t, radiusKm: this.src.radiusKm, noSea: this.src.noSea, runoff: this.src.runoff, ice: this.src.ice, window: this.windowOf(t.level, t.face, t.x, t.y), ...(this.opts.steps ? { steps: this.opts.steps } : {}) };
  }

  /** Makes a tile here (and first everything it is made from), unless made. */
  ensure(level: number, face: number, x: number, y: number): TileData {
    if (level === 0) return this.ensureTop();
    const key = `${level}/${face}/${x}/${y}`, have = this.tiles.get(key);
    if (have) return have;
    this.ensureTop();
    if (this.isRelief(level)) {
      for (const t of this.reliefNeighbours(face, x, y)) {
        const k = tileKeyOf(t);
        if (this.reliefTiles.has(k)) continue;
        const t0 = performance.now();
        this.reliefTiles.set(k, reliefTileOf(this.reliefJobOf(t)));
        (this.timing[level] ??= []).push((performance.now() - t0) / 1000);
      }
      const baked = this.bakeRelief(face, x, y);
      this.tiles.set(key, baked);
      return baked;
    }
    for (const q of this.parentsOf(level, face, x, y)) this.ensure(q.level, q.face, q.x, q.y);
    const t0 = performance.now();
    const t = makeTile(this.jobOf({ level, face, x, y }));
    this.tiles.set(key, t);
    (this.timing[level] ??= []).push((performance.now() - t0) / 1000);
    return t;
  }

  /**
   * Makes tiles with an executor (a pool of workers: as many at once as it has), and first everything they are made
   * from, level by level. `onTile` is told of each tile made (and how long it took where it was made).
   */
  async ensureAll(exec: Executor, want: TileId[], opts: { signal?: AbortSignal; onTile?: (t: TileId, seconds: number) => void } = {}): Promise<void> {
    if (!want.length) return;
    this.ensureTop();
    // Everything needed, by level.
    const byLevel = new Map<number, Map<string, TileId>>();
    const add = (t: TileId) => {
      if (t.level === 0 || this.tiles.has(tileKeyOf(t))) return;
      let m = byLevel.get(t.level);
      if (!m) byLevel.set(t.level, (m = new Map()));
      if (m.has(tileKeyOf(t))) return;
      m.set(tileKeyOf(t), t);
      for (const q of this.parentsOf(t.level, t.face, t.x, t.y)) add(q);
    };
    for (const t of want) add(t);
    for (const level of [...byLevel.keys()].sort((a, b) => a - b)) {
      if (this.isRelief(level)) {
        // The relief's tiles and those round them (for their joins), then each asked for blended at its joins.
        const want = [...byLevel.get(level)!.values()], raw = new Map<string, TileId>();
        for (const t of want) for (const q of this.reliefNeighbours(t.face, t.x, t.y)) if (!this.reliefTiles.has(tileKeyOf(q))) raw.set(tileKeyOf(q), q);
        await Promise.all([...raw.values()].map(async (t) => {
          const r = (await exec.run('reliefTile', this.reliefJobOf(t), { signal: opts.signal })) as ReliefTile & { seconds: number };
          this.reliefTiles.set(tileKeyOf(t), { h: r.h, Q: r.Q, dir: r.dir });
          (this.timing[t.level] ??= []).push(r.seconds);
          opts.onTile?.(t, r.seconds);
        }));
        for (const t of want) if (!this.tiles.has(tileKeyOf(t))) this.tiles.set(tileKeyOf(t), this.bakeRelief(t.face, t.x, t.y));
        continue;
      }
      await Promise.all([...byLevel.get(level)!.values()].map(async (t) => {
        if (this.tiles.has(tileKeyOf(t))) return;
        const r = (await exec.run('detailTile', this.jobOf(t), { signal: opts.signal })) as TileData & { seconds: number };
        this.tiles.set(tileKeyOf(t), { h: r.h, Q: r.Q, dir: r.dir });
        (this.timing[t.level] ??= []).push(r.seconds);
        opts.onTile?.(t, r.seconds);
      }));
    }
  }

  /** A level's height at a direction (bilinear over its cells; null where not made). */
  heightAt(level: number, p: ArrayLike<number>): number | null {
    const f = faceOf(p), [a, b] = faceAB(f, p), N = faceCells(level);
    const fx = colOf(a, N), fy = rowOf(b, N), x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
    let s = 0;
    for (let j = 0; j <= 1; j++) for (let i = 0; i <= 1; i++) {
      const c = this.cell(level, f, x0 + i, y0 + j);
      if (!c) return null;
      s += (i ? ax : 1 - ax) * (j ? ay : 1 - ay) * c.t.h[c.k];
    }
    return s;
  }
}
