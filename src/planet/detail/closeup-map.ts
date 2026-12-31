// A planet's close-ups on its map (the Planet Studio's overhaul, step 15, D288): the close-up's tiles (D286) read as
// the map's close-up heights (D101's layout: longitude and latitude cells from a region's north-west corner), with
// their ground's colours and lakes where made, and the planet's relief (D277) wherever the close-up has no tile.
import { T, faceCells, faceOf, faceAB, colOf, rowOf, dirOf, cellMetres, tileAt } from './cube.ts';
import { reliefAt, groundAt, coverAt, rasterAt, spreadColours, climateAtSea, reliefLevel, patternAdd, finerOn, reliefCellMetres, type ReliefMap, type CoverPicture } from './relief-map.ts';
import { finerRuleOver, gridAdd } from './finer.ts';
import { CLOSEST, type ReliefTileId } from './relief.ts';
import { BUNDLED_M, type DetailGrid } from '../../terrain/detail.ts';

/**
 * A close-up as the map reads it: at `level`, each tile's heights (T × T, blended at its joins) by face/x/y; once
 * made, each tile's ground's colours (RGB, T × T; none on the sea) and the surface of the water it lays (m; NaN
 * elsewhere, D282).
 */
export interface CloseTiles { level: number; heights: Map<string, Float32Array>; rgb?: Map<string, Uint8Array>; surface?: Map<string, Float32Array> }

const ab: [number, number] = [0, 0];
type Bounds = { west: number; south: number; east: number; north: number };

/** A close-up cell's height (its lake's surface where it lays one), or NaN where it has no tile. */
function cellHeight(c: CloseTiles, f: number, gi: number, gj: number, N: number): number {
  const i = Math.max(0, Math.min(N - 1, gi)), j = Math.max(0, Math.min(N - 1, gj)), k = `${f}/${i >> 8}/${j >> 8}`, h = c.heights.get(k);
  if (!h) return NaN;
  const at = (j & 255) * T + (i & 255), s = c.surface?.get(k)?.[at];
  return s !== undefined && s === s && s > h[at] ? s : h[at];
}

/** The close-up's height at a place, read smoothly between its cells; NaN where it has no tile there. */
export function closeHeightAt(c: CloseTiles, p: ArrayLike<number>): number {
  const f = faceOf(p), N = faceCells(c.level);
  faceAB(f, p, ab);
  const x = colOf(ab[0], N), y = rowOf(ab[1], N), x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
  const a = cellHeight(c, f, x0, y0, N), b = cellHeight(c, f, x0 + 1, y0, N), d = cellHeight(c, f, x0, y0 + 1, N), e = cellHeight(c, f, x0 + 1, y0 + 1, N);
  return (a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty;
}

/**
 * The close-up's ground at a place (its nearest cell's): 1 land, its colour in `out`; 0 the sea (or a lake's ice-free
 * water: none drawn); -1 where its ground is not made there.
 */
export function closeGroundAt(c: CloseTiles, p: ArrayLike<number>, out: number[], noSea = false): number {
  if (!c.rgb) return -1;
  const f = faceOf(p), N = faceCells(c.level);
  faceAB(f, p, ab);
  const i = Math.max(0, Math.min(N - 1, Math.round(colOf(ab[0], N)))), j = Math.max(0, Math.min(N - 1, Math.round(rowOf(ab[1], N)))), k = `${f}/${i >> 8}/${j >> 8}`;
  const rgb = c.rgb.get(k), h = c.heights.get(k);
  if (!rgb || !h) return -1;
  const at = (j & 255) * T + (i & 255);
  if (!noSea && h[at] < 0) return 0;
  out[0] = rgb[3 * at]; out[1] = rgb[3 * at + 1]; out[2] = rgb[3 * at + 2];
  return 1;
}

/**
 * A close-up over a region as the map's close-up heights: cells as fine as the close-up's level, square on the ground
 * at the region's middle, at most `maxCells` a side (coarser for a large region); the relief `m` where the close-up has
 * no tile; with the ground's colours (the close-up's where made, else the relief's; on the sea the nearest land's, D291)
 * when the relief has its ground and `cover` is given.
 */
export function closeUpDetail(c: CloseTiles, m: ReliefMap, r: Bounds, key: string, maxCells = 2048, cover: CoverPicture | null = null, fine = true): DetailGrid {
  const steps = closeUpSteps(c, m, r, key, maxCells, cover, fine);
  let s = steps.next();
  while (!s.done) s = steps.next();
  return s.value;
}

/**
 * (D433) closeUpDetail a few milliseconds at a time (`slice`), the page drawing and answering the pointer between: the
 * same picture, given up (AbortError) once `signal` or `stop` is raised.
 */
export async function closeUpDetailGently(c: CloseTiles, m: ReliefMap, r: Bounds, key: string, maxCells = 2048, cover: CoverPicture | null = null, fine = true, slice = 16, signal?: AbortSignal, stop?: AbortSignal): Promise<DetailGrid> {
  const steps = closeUpSteps(c, m, r, key, maxCells, cover, fine);
  let s = steps.next(), t = performance.now();
  while (!s.done) {
    if (performance.now() - t > slice) {
      await new Promise((ok) => setTimeout(ok, 0));
      if (signal?.aborted || stop?.aborted) throw new DOMException('Cancelled', 'AbortError');
      t = performance.now();
    }
    s = steps.next();
  }
  return s.value;
}

/** closeUpDetail's work in steps: a row of the picture each, then its finer pattern, then its colours spread. */
function* closeUpSteps(c: CloseTiles, m: ReliefMap, r: Bounds, key: string, maxCells: number, cover: CoverPicture | null, fine: boolean): Generator<void, DetailGrid> {
  const R = m.radiusKm * 1000, midLat = (r.south + r.north) / 2, cos = Math.max(0.05, Math.cos((midLat * Math.PI) / 180));
  let dLat = (cellMetres(c.level, m.radiusKm) / R) * (180 / Math.PI);
  dLat = Math.max(dLat, (r.north - r.south) / maxCells, ((r.east - r.west) * cos) / maxCells);
  const dLon = dLat / cos;
  const width = Math.max(1, Math.ceil((r.east - r.west) / dLon)), height = Math.max(1, Math.ceil((r.north - r.south) / dLat));
  const data = new Int16Array(width * height), p: [number, number, number] = [0, 0, 0];
  const colour = m.ground && cover ? new Uint8Array(4 * width * height) : null, rgb = [0, 0, 0], cv = [0, 0, 0, 0];
  // (D291) On the sea the nearest land's colour, and in the alpha where the sea lies frozen (as relief-map.ts groundBase).
  const has = colour ? new Uint8Array(width * height) : null, ice = m.frozenSea;
  // (D352) With the land's fine pattern, where the relief has one and it is wanted.
  const grain = colour && fine && m.pattern ? m.pattern : null;
  for (let j = 0; j < height; j++) {
    const lat = Math.max(-90, Math.min(90, r.north - (j + 0.5) * dLat));
    for (let i = 0; i < width; i++) {
      const lon = r.west + (i + 0.5) * dLon;
      dirOf(lon, lat, p);
      const v = closeHeightAt(c, p), own = v === v;
      data[j * width + i] = Math.max(-32768, Math.min(32767, Math.round(own ? v : reliefAt(m, p))));
      if (colour) {
        const g = own ? closeGroundAt(c, p, rgb, !!m.noSea) : -1, o = 4 * (j * width + i), land = g === 1 || (g === -1 && groundAt(m, p, rgb));
        if (land) { if (grain) patternAdd(grain, lon, lat, rgb); for (let k = 0; k < 3; k++) colour[o + k] = Math.round(rgb[k]); has![j * width + i] = 1; }
        colour[o + 3] = Math.round(ice ? rasterAt(ice, lon, lat) : coverAt(cover!, lon, lat, cv)[3]);
      }
    }
    yield;
  }
  // (D369) And its finer pattern, with the fine pattern: the tie at the relief's fineness, the rest by example.
  if (grain && m.finer) {
    const t = finerRuleOver(m.finer, (p) => reliefAt(m, p), m.radiusKm, r, reliefCellMetres(m));
    yield;
    finerOn(m.finer, colour!, has!, { west: r.west, north: r.north, dLon, dLat, width, height }, null, { add: (lon, lat, out) => gridAdd(t.grid, t.rgb, lon, lat, out) }, false);
    yield;
  }
  if (colour) {
    spreadColours(colour, has!, width, height, false);
    yield;
    climateAtSea(colour, (k) => !!has![k], { width, height, west: r.west, north: r.north, dLon, dLat }, m.radiusKm, cover!, false);
  }
  return { width, height, step: 1, data, west: r.west, north: r.north, dLon, dLat, z: Math.max(c.level, reliefLevel(m)), key: `closeup:${key}:${c.level}:${colour ? 'ground:' : ''}${grain ? 'grain:' : ''}${r.west.toFixed(4)},${r.north.toFixed(4)},${width}x${height}`, whole: true, ...(m.noSea ? { noSea: true } : {}), ...(colour ? { colour } : {}) };
}

/**
 * The close-up level for a view of `mpp` metres a pixel over a relief: the coarsest level no more than twice as coarse
 * as a pixel (at most about 150 m, level 8); null where the relief itself is that fine.
 */
export function closeLevelFor(m: ReliefMap, mpp: number, dpr = 1): number | null {
  if (m.land) return realLevelFor(m.radiusKm, mpp / dpr);
  if (cellMetres(reliefLevel(m), m.radiusKm) <= 2 * mpp) return null;
  for (let L = reliefLevel(m) + 1; L <= CLOSEST; L++) if (cellMetres(L, m.radiusKm) <= 2 * mpp) return L;
  return CLOSEST;
}

/** The finest level land built from the real Earth is laid at: cells of some 27 m, as fine as the Earth's finest tiles in the middle latitudes. */
const REAL_FINEST = 10.5;
/**
 * (Map Studio, D4040) The level for land built from the real Earth, laid from the Earth map's own tiles: by half levels, the
 * coarsest whose cells are no wider than about one of the screen's pixels (`mpp`: metres to one of those), so that it is
 * as sharp as the Earth map; null from as far as the Earth map shows its shipped heights.
 */
export function realLevelFor(radiusKm: number, mpp: number): number | null {
  if (!(mpp <= BUNDLED_M)) return null;
  return Math.min(REAL_FINEST, Math.ceil(2 * Math.log2(cellMetres(0, radiusKm) / (1.1 * mpp))) / 2);
}

/** The tiles at `level` over a region (read every half tile across it). */
export function tilesOver(r: Bounds, level: number, radiusKm: number): ReliefTileId[] {
  const step = ((cellMetres(level, radiusKm) * T) / 2 / (radiusKm * 1000)) * (180 / Math.PI), out = new Map<string, ReliefTileId>(), p: [number, number, number] = [0, 0, 0];
  const nLat = Math.ceil((r.north - r.south) / step) + 1;
  for (let a = 0; a <= nLat; a++) {
    const lat = Math.max(-90, Math.min(90, r.south + ((r.north - r.south) * a) / nLat)), cos = Math.max(0.02, Math.cos((lat * Math.PI) / 180));
    const nLon = Math.min(4096, Math.ceil((r.east - r.west) / (step / cos)) + 1);
    for (let b = 0; b <= nLon; b++) {
      const t = tileAt(level, dirOf(r.west + ((r.east - r.west) * b) / nLon, lat, p));
      out.set(`${t.face}/${t.x}/${t.y}`, { face: t.face, x: t.x, y: t.y });
    }
  }
  return [...out.values()];
}
