// Land from the real Earth (Map Studio, D4040): a planet's land built whole, and its close-ups laid from the same pieces.
//
// The whole: the planet's own land described, the real pieces chosen and cut (choose.ts), then its relief (about 5 km a cell,
// the cube's six faces) and its whole picture (4096 × 2048) laid from them by the shipped Earth; what is far from any land
// stays the planet's own. A close-up: the same pieces, laid for the region in view at its fineness from the Earth map's own
// tiles (tiles.ts), asked for piece by piece.
import { always, heightLevels, loadTile, type MaybeSea, type Wish } from '../../terrain/detail-maker.ts';
import { tileLonLat, type DetailGrid } from '../../terrain/detail.ts';
import { CLOSE_CELL, shoal } from '../../terrain/edge-tiles.ts';
import type { ElevationGrid } from '../../terrain/grid.ts';
import { cellA, cellB, cellMetres, faceAB, faceCells, faceDir, faceOf, colOf, rowOf } from '../detail/cube.ts';
import { reliefAt, BASE_HEIGHT, BASE_WIDTH, type ReliefMap } from '../detail/relief-map.ts';
import { RELIEF } from '../detail/relief.ts';
import { choosePieces, libraryOf, type Chosen, type ChooseOptions, type Library } from './choose.ts';
import { shapeOfGrid, type Shape } from './describe.ts';
import { faceCellsOf, finder, gridRaster, layHeights, lonLatCells, type Cells, type EarthRaster, type Finder, type Recipe } from './lay.ts';
import { EARTH_KM } from './pieces.ts';
import { latOf, tileRaster, zoomFor } from './tiles.ts';

/** The planet as the building reads it: its own relief, and its whole picture. */
export type OwnLand = Pick<ReliefMap, 'radiusKm' | 'N' | 'data'> & { base: ElevationGrid };
/** A planet that has only a whole picture of its heights (a map made by hand) as the building reads it: laid on the relief's cells. */
export function ownFrom(base: ElevationGrid, radiusKm: number): OwnLand {
  const N = faceCells(RELIEF), data = new Int16Array(6 * N * N), { width: W, height: H, step } = base, p: [number, number, number] = [0, 0, 0];
  for (let f = 0, k = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    faceDir(f, cellA(i, N), cellB(j, N), p);
    const x = (Math.atan2(p[1], p[0]) / (2 * Math.PI) + 0.5) * W - 0.5, y = Math.max(0, Math.min(H - 1.001, (0.5 - Math.asin(Math.max(-1, Math.min(1, p[2]))) / Math.PI) * H - 0.5));
    const c = Math.floor(x), r = Math.floor(y), tx = x - c, ty = y - r, a = ((c % W) + W) % W, b = (a + 1) % W, o = r * W;
    data[k] = Math.max(-32767, Math.min(32767, Math.round(((base.data[o + a] * (1 - tx) + base.data[o + b] * tx) * (1 - ty) + (base.data[o + W + a] * (1 - tx) + base.data[o + W + b] * tx) * ty) * step)));
  }
  return { radiusKm, N, data, base };
}
/** What is built: the pieces, the relief's cells (`N` along a face's side) and the whole picture; and what was chosen, for a look at it. */
export interface BuiltLand { recipe: Recipe; radiusKm: number; N: number; data: Int16Array; base: ElevationGrid; chosen: Chosen[]; seconds: { described: number; chosen: number; laid: number } }

/** The Earth described, and its places: some ten seconds, once a session. */
export interface EarthKnown { grid: ElevationGrid; shape: Shape; raster: EarthRaster; library: Library }
export function knowEarth(grid: ElevationGrid): EarthKnown {
  const shape = shapeOfGrid(grid, EARTH_KM), raster = gridRaster(grid);
  return { grid, shape, raster, library: libraryOf(shape, raster) };
}

/** A height in whole metres that stays on its side of the sea's level: 1 m up on land, 1 m down in the sea. */
const whole = (v: number) => (v > 0 ? Math.max(1, Math.min(32767, Math.round(v))) : Math.min(-1, Math.max(-32767, Math.round(v))));
/** Lays cells' heights in whole metres into `out` (from `at` on), so many rows at a time. */
export async function layWhole(find: Finder, cells: Cells, raster: EarthRaster, own: (p: ArrayLike<number>) => number, out: Int16Array, at: number, onRows?: (done: number) => Promise<void> | void): Promise<void> {
  const STEP = 64, buf = new Float32Array(cells.width * STEP);
  for (let j = 0; j < cells.height; j += STEP) {
    const to = Math.min(cells.height, j + STEP), n = (to - j) * cells.width;
    layHeights(find, cells, raster, buf, { own, rows: [j, to] });
    for (let k = 0; k < n; k++) out[at + j * cells.width + k] = whole(buf[k]);
    await onRows?.(to);
  }
}

/** Builds a planet's land from the real Earth. `onProgress`: how far along (0 to 1). */
export async function buildLand(planet: OwnLand, earth: EarthKnown, opts: Pick<ChooseOptions, 'seed' | 'outline' | 'rest' | 'without' | 'famous' | 'causes'> & { onProgress?: (share: number) => void }): Promise<BuiltLand> {
  const t0 = performance.now(), tell = opts.onProgress ?? (() => undefined);
  const shape = shapeOfGrid(planet.base, planet.radiusKm), own = (p: ArrayLike<number>) => reliefAt(planet as ReliefMap, p), t1 = performance.now();
  // (How far along: by what each part takes, the describing some 12 seconds, each place a third of one, the laying 10.)
  let from = 0.05, to = 0.93;
  tell(0.04);
  const { onProgress: _p, ...choose } = opts;
  const { recipe, chosen } = await choosePieces(shape, own, earth.shape, earth.raster, earth.library, { ...choose, onProgress: (d, n) => { const all = 22 + 0.33 * n; from = 12 / all; to = 1 - 10 / all; tell(from + ((to - from) * d) / Math.max(1, n)); } });
  const t2 = performance.now(), find = finder(recipe), N = Math.min(planet.N, faceCells(RELIEF)), data = new Int16Array(6 * N * N);
  for (let f = 0; f < 6; f++) await layWhole(find, faceCellsOf(f, N, planet.radiusKm), earth.raster, own, data, f * N * N, async (j) => { tell(to + (0.75 * (1 - to) * (f + j / N)) / 6); await opts.rest?.(); });
  const base: ElevationGrid = { width: BASE_WIDTH, height: BASE_HEIGHT, step: 1, data: new Int16Array(BASE_WIDTH * BASE_HEIGHT) };
  await layWhole(find, lonLatCells(-180, 90, 360 / BASE_WIDTH, 180 / BASE_HEIGHT, BASE_WIDTH, BASE_HEIGHT, planet.radiusKm), earth.raster, own, base.data, 0, async (j) => { tell(1 - (0.25 * (1 - to) * (1 - j / BASE_HEIGHT))); await opts.rest?.(); });
  const t3 = performance.now();
  return { recipe, radiusKm: planet.radiusKm, N, data, base, chosen, seconds: { described: (t1 - t0) / 1000, chosen: (t2 - t1) / 1000, laid: (t3 - t2) / 1000 } };
}

const ab: [number, number] = [0, 0], wx = new Float64Array(4), wy = new Float64Array(4);
/** Four weights of a smooth curve through the cells' own heights (Catmull-Rom). */
const curve = (t: number, w: Float64Array) => { w[0] = ((-t + 2) * t - 1) * t * 0.5; w[1] = ((3 * t - 5) * t * t + 2) * 0.5; w[2] = ((-3 * t + 4) * t + 1) * t * 0.5; w[3] = (t - 1) * t * t * 0.5; };
/** The planet's own ground between its relief's cells, smooth (close in a straight line from cell to cell would show as facets). */
export function smoothOwn(m: Pick<ReliefMap, 'N' | 'data'>): (p: ArrayLike<number>) => number {
  const { N, data } = m;
  return (p) => {
    const f = faceOf(p);
    faceAB(f, p, ab);
    const x = colOf(ab[0], N), y = rowOf(ab[1], N), i = Math.floor(x), j = Math.floor(y);
    curve(x - i, wx); curve(y - j, wy);
    let s = 0;
    for (let q = 0; q < 4; q++) { const o = (f * N + Math.max(0, Math.min(N - 1, j - 1 + q))) * N; let r = 0; for (let a = 0; a < 4; a++) r += wx[a] * data[o + Math.max(0, Math.min(N - 1, i - 1 + a))]; s += wy[q] * r; }
    return s;
  };
}

/** What a close-up is laid from. */
export interface CloseLand { key: string; find: Finder; radiusKm: number; own: (p: ArrayLike<number>) => number; shipped: ElevationGrid }
export interface CloseAsk {
  region: { west: number; south: number; east: number; north: number };
  /** The level its cells are of (detail/cube.ts cellMetres; between two levels too), and the most cells along a side. */
  level: number; maxCells: number;
  prio: number;
  /** At most so many milliseconds at a time. */
  slice: number;
}
/**
 * A close-up of the land laid from the real Earth's finer heights: first every piece asked which of the Earth's tiles it
 * reads here, then (once they are in) laid. Undefined when no longer wanted (`wish`). `holes`: a tile could not be had (the
 * shipped Earth's heights there).
 */
export async function layClose(land: CloseLand, ask: CloseAsk, wish: Wish = always()): Promise<{ grid: DetailGrid; holes: boolean } | undefined> {
  const { region: r, level } = ask, midLat = (r.south + r.north) / 2, cos = Math.max(0.05, Math.cos((midLat * Math.PI) / 180));
  let dLat = (cellMetres(level, land.radiusKm) / (land.radiusKm * 1000)) * (180 / Math.PI);
  dLat = Math.max(dLat, (r.north - r.south) / ask.maxCells, ((r.east - r.west) * cos) / ask.maxCells);
  const dLon = dLat / cos, width = Math.max(1, Math.ceil((r.east - r.west) / dLon)), height = Math.max(1, Math.ceil((r.north - r.south) / dLat));
  const cells = lonLatCells(r.west, r.north, dLon, dLat, width, height, land.radiusKm), metres = cells.km * 1000;
  const wanted = new Map<string, [number, number, number]>(), rasters = new Map<number, EarthRaster>(), had = new Map<string, Int16Array | null>();
  const asking = (z: number) => tileRaster(z, () => null, null, (x, y) => { const k = `${z}/${x}/${y}`; if (!wanted.has(k)) wanted.set(k, [z, x, y]); });
  const zoomOf = land.find.laid.map((l) => zoomFor(metres, latOf(l))), askers = new Map<number, EarthRaster>();
  const none = new Float32Array(0);
  layHeights(land.find, cells, (p) => { const z = zoomOf[p]; let a = askers.get(z); if (!a) askers.set(z, (a = asking(z))); return a; }, none, { ask: true });
  const g = land.shipped, maybeSea: MaybeSea = (z, x, y) => seaIn(g, z, x, y);
  wish.total += wanted.size;
  let n = 0;
  const got = await Promise.all([...wanted].map(async ([k, [z, x, y]]) => { const t = await loadTile(z, x, y, ask.prio + n++ * 0.01, wish, false, maybeSea); wish.done++; had.set(k, t ?? null); return t; }));
  if (!wish.alive || got.some((t) => t === undefined)) return undefined;
  const holes = got.some((t) => !t), data = new Int16Array(width * height), STEP = Math.max(1, Math.min(64, Math.ceil(2e5 / width))), buf = new Float32Array(width * STEP);
  const rasterOf = (p: number) => { const z = zoomOf[p]; let a = rasters.get(z); if (!a) rasters.set(z, (a = tileRaster(z, (q, x, y) => had.get(`${q}/${x}/${y}`) ?? null, g))); return a; };
  let until = performance.now() + ask.slice;
  const breathe = async () => { if (ask.slice && performance.now() > until) { await new Promise<void>((ok) => setTimeout(ok, 0)); until = performance.now() + ask.slice; } return wish.alive; };
  for (let j = 0; j < height; j += STEP) {
    const to = Math.min(height, j + STEP);
    layHeights(land.find, cells, rasterOf, buf, { own: land.own, rows: [j, to] });
    // (Every cell below the sea is water here, an odd number: so the shallows by the shore are laid as on the Earth map.)
    for (let k = 0, c = (to - j) * width, o = j * width; k < c; k++) { const v = whole(buf[k]); data[o + k] = v < 0 ? v | 1 : v; }
    if (!(await breathe())) return undefined;
  }
  if (metres <= CLOSE_CELL) shoal(data, width, height);
  if (!(await breathe())) return undefined;
  const grid: DetailGrid = { width, height, step: 1, data, west: r.west, north: r.north, dLon, dLat, z: level, key: `closeup:${land.key}:${level}:${r.west.toFixed(4)},${r.north.toFixed(4)},${width}x${height}` };
  grid.levels = heightLevels(grid);
  return { grid, holes };
}

/** Whether a tile may have sea in it, by the shipped Earth. */
function seaIn(g: ElevationGrid, z: number, x: number, y: number): boolean {
  const n = 2 ** z, row = (v: number) => ((90 - tileLonLat(x, v, z)[1]) / 180) * g.height;
  for (let j = Math.max(0, Math.floor(row(y)) - 1), end = Math.min(g.height - 1, Math.floor(row(y + 1)) + 1); j <= end; j++) for (let i = Math.floor((x / n) * g.width) - 1, to = Math.floor(((x + 1) / n) * g.width) + 1; i <= to; i++) if (g.data[j * g.width + (((i % g.width) + g.width) % g.width)] * g.step < 30) return true;
  return false;
}
