// A planet's relief as its map has it (the Planet Studio's overhaul, Stage 2 step 12, second part, D277): the
// relief's level (about 5 km a cell on an Earth; High's 2.5 km, D283) over the six faces of the cube in one array of whole metres, read at
// any place; the map's picture of the whole planet made from it (as the Earth's bundled heights are, 4096 × 2048
// cells) and its close-ups (a grid of the region in view, read in place of the picture there, as the Earth's are);
// and the file it is kept in with the project.
//
// File "MMR1" (little-endian): "MMR1", a uint32 length and that many bytes of JSON ({ radiusKm, N, noSea, version,
// base: [width, height], faces: its part's bytes; and for High's relief, D284, baseBytes and water: the parts' bytes}),
// then the relief's faces as a terrain file ("MMT1", terrain/grid.ts: the six faces one under another, N wide and 6 N
// high), then the whole planet's picture as another, then (High's) the heights its water is worked out from as a third.
// (Map Studio, D4040: where its land is built from pieces of the real Earth, baseBytes and land, and those pieces last.)
import { T, faceCells, faceOf, faceAB, colOf, rowOf, dirOf, faceDir, cellA, cellB, type V3 } from './cube.ts';
import { RELIEF } from './relief.ts';
import { terrainHeader, terrainPlanes, gridFromPlanes, readTerrainHeader, type ElevationGrid } from '../../terrain/grid.ts';
import type { DetailGrid } from '../../terrain/detail.ts';
import type { TileData } from './levels.ts';
import type { ReliefWater } from './water.ts';
import type { FrozenSea } from './ground.ts';
import type { PlanetLakes } from './lakes.ts';
import { finerRule, finerRestRow, finerLake, finerKind, type PlanetFiner } from './finer.ts';
import { packRecipe, unpackRecipe } from '../real-land/kept.ts';
import type { Recipe } from '../real-land/lay.ts';

/** The relief as its map has it. */
export interface ReliefMap {
  radiusKm: number;
  /**
   * Cells along a face's side (the relief's level), and the heights (whole metres), face by face, row by row. (D432)
   * In the app the heights, `ground` and `waterBase` may lie in memory shared with the workers (`reliefArray`):
   * Blob, TextDecoder, crypto.subtle and storage refuse such arrays, so hand those a copy (`.slice()`).
   */
  N: number;
  data: Int16Array;
  /** A world with no sea (its heights against its lowest ground). */
  noSea?: boolean;
  /** The whole planet's picture for its map (made once). */
  base?: ElevationGrid;
  /**
   * (D279) Its ground at 5 km (detail/ground.ts): each cell's land colour (RGB, the cells as `data`; none on the sea),
   * and the whole planet's picture of it for the map (RGBA, `BASE_WIDTH` × `BASE_HEIGHT`; the alpha whether water
   * standing there lies frozen).
   */
  ground?: Uint8Array;
  groundBase?: { width: number; height: number; pixels: Uint8Array };
  /** (D282) Whether its ground has laid the water's flat surface over its lakes' beds in `data` and `base`. */
  lakes?: boolean;
  /**
   * (D284) The heights its water is worked out from, at the water's level (whole metres, the cube's six faces): for
   * High's relief, the relief at 5 km's, so its lakes are those of the relief at 5 km, their shores at 2.5 km.
   */
  waterBase?: Int16Array;
  /** (D288) Its water (D281: kinds and surfaces at about 20 km) once its ground is made: the close-ups' lakes. Not kept in its file. */
  water?: ReliefWater;
  /** (D338) Its lakes as shapes for its map (detail/lakes.ts: the cells its ground lays as lakes, outlined), once worked out with its water. Not kept in its file. */
  lakeShapes?: PlanetLakes;
  /** (D291) Where its sea lies frozen (detail/ground.ts frozenSea), once its ground is made: its pictures' alpha. Not kept in its file. */
  frozenSea?: FrozenSea;
  /** (D293) The land its rivers water (terrain/rivers.ts riverCorridor, laid as its whole picture), once its ground is made: the close-ups' too. Not kept in its file. */
  corridor?: { width: number; height: number; data: Uint8Array };
  /**
   * (D352) Its land's fine pattern seen from space (detail/pattern.ts: learned from the Earth's photograph), once its
   * ground is made: red, green and blue to add to its ground's colours at each pixel of its whole picture (0 on the
   * sea and on lakes), and the whole picture with it laid on. Not kept in its file.
   */
  pattern?: Int8Array;
  groundBaseFine?: { width: number; height: number; pixels: Uint8Array };
  /**
   * (D369) Its land's finer pattern (detail/finer.ts: the Earth's photograph between its 10 km pixels and 2.44 km),
   * for its pictures closer than the whole picture, laid with the fine pattern. Not kept in its file.
   */
  finer?: PlanetFiner;
  /** (Map Studio, D4040) The pieces of the real Earth its land is built from, where it is (real-land/): its close-ups are laid from them too. */
  land?: Recipe;
}

/**
 * A picture of a planet's land colours, laid in longitude and latitude (RGBA): the foundation's cover (D271). (D291)
 * The ground's pictures take nothing of it where the relief knows where its sea lies frozen (`frozenSea`): only, for a
 * relief without that, its alpha.
 */
export interface CoverPicture { width: number; height: number; pixels: Uint8Array }

/** A picture of one value in longitude and latitude (0 to 255) read at a place (bilinear, round the planet). */
export function rasterAt(c: { width: number; height: number; data: Uint8Array }, lon: number, lat: number): number {
  const W = c.width, H = c.height, x = ((((lon + 180) / 360) * W - 0.5) % W + W) % W, y = Math.max(0, Math.min(H - 1, ((90 - lat) / 180) * H - 0.5));
  const x0 = Math.floor(x), x1 = (x0 + 1) % W, y0 = Math.min(H - 2, Math.floor(y)), tx = x - x0, ty = y - y0, d = c.data;
  return (d[y0 * W + x0] * (1 - tx) + d[y0 * W + x1] * tx) * (1 - ty) + (d[(y0 + 1) * W + x0] * (1 - tx) + d[(y0 + 1) * W + x1] * tx) * ty;
}

/**
 * (D291) Gives each pixel of a picture (RGBA, `width` × `height`) that has no colour (`has` 0) the colour of the
 * nearest pixel that has one (its alpha left as it is): the land's own colours carried out over the sea, so that the
 * map, which smooths the picture and mixes land and water along a coast, finds the land's colour there and no other.
 * (`wrap`: the picture goes round the planet in longitude.) Nothing is done where no pixel has a colour.
 */
export function spreadColours(px: Uint8Array, has: Uint8Array, width: number, height: number, wrap: boolean): void {
  const n = width * height, d = new Float32Array(n), from = new Int32Array(n);
  let any = false;
  for (let k = 0; k < n; k++) { if (has[k]) { from[k] = k; any = true; } else { d[k] = Infinity; from[k] = -1; } }
  if (!any) return;
  const D = Math.SQRT2;
  // (Distances swept down and back up, a pixel at a time from its neighbours already passed; twice round where the
  // picture goes round the planet, so that colours cross its seam.)
  for (let sweep = 0; sweep < (wrap ? 2 : 1); sweep++) {
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
      const k = j * width + i;
      if (!d[k]) continue;
      const l = i > 0 ? i - 1 : wrap ? width - 1 : -1, r = i < width - 1 ? i + 1 : wrap ? 0 : -1;
      let best = d[k], f = from[k];
      if (l >= 0 && d[j * width + l] + 1 < best) { best = d[j * width + l] + 1; f = from[j * width + l]; }
      if (j > 0) {
        const up = (j - 1) * width;
        if (d[up + i] + 1 < best) { best = d[up + i] + 1; f = from[up + i]; }
        if (l >= 0 && d[up + l] + D < best) { best = d[up + l] + D; f = from[up + l]; }
        if (r >= 0 && d[up + r] + D < best) { best = d[up + r] + D; f = from[up + r]; }
      }
      d[k] = best; from[k] = f;
    }
    for (let j = height - 1; j >= 0; j--) for (let i = width - 1; i >= 0; i--) {
      const k = j * width + i;
      if (!d[k]) continue;
      const l = i > 0 ? i - 1 : wrap ? width - 1 : -1, r = i < width - 1 ? i + 1 : wrap ? 0 : -1;
      let best = d[k], f = from[k];
      if (r >= 0 && d[j * width + r] + 1 < best) { best = d[j * width + r] + 1; f = from[j * width + r]; }
      if (j < height - 1) {
        const dn = (j + 1) * width;
        if (d[dn + i] + 1 < best) { best = d[dn + i] + 1; f = from[dn + i]; }
        if (l >= 0 && d[dn + l] + D < best) { best = d[dn + l] + D; f = from[dn + l]; }
        if (r >= 0 && d[dn + r] + D < best) { best = d[dn + r] + D; f = from[dn + r]; }
      }
      d[k] = best; from[k] = f;
    }
  }
  for (let k = 0; k < n; k++) { const f = from[k]; if (f >= 0 && f !== k) { px[4 * k] = px[4 * f]; px[4 * k + 1] = px[4 * f + 1]; px[4 * k + 2] = px[4 * f + 2]; } }
}

/** A cover picture's colour at a longitude and latitude (bilinear; RGBA into `out`). */
export function coverAt(c: CoverPicture, lon: number, lat: number, out: number[]): number[] {
  const W = c.width, H = c.height, x = ((((lon + 180) / 360) * W - 0.5) % W + W) % W, y = Math.max(0, Math.min(H - 1, ((90 - lat) / 180) * H - 0.5));
  const x0 = Math.floor(x), x1 = (x0 + 1) % W, y0 = Math.min(H - 2, Math.floor(y)), tx = x - x0, ty = y - y0, px = c.pixels;
  for (let k = 0; k < 4; k++) {
    const a = px[4 * (y0 * W + x0) + k], b = px[4 * (y0 * W + x1) + k], cc = px[4 * ((y0 + 1) * W + x0) + k], d = px[4 * ((y0 + 1) * W + x1) + k];
    out[k] = (a * (1 - tx) + b * tx) * (1 - ty) + (cc * (1 - tx) + d * tx) * ty;
  }
  return out;
}

/** How far from its shores (km) the nearest land's colour still holds alone on the sea, and from where the climate's does. */
export const SHORE_KM: readonly [number, number] = [20, 160];
/**
 * (Map Studio, D4036) The colours of a picture's sea (`land(k)` false) as land there would have them: near a shore the
 * nearest land's, as spreadColours left them; farther out those of the planet's cover (`cover`: at sea the colours its
 * climate would give low land). Land the user sculpts far out was a patchwork of the colours of whichever coasts lay
 * nearest, with hard edges. Nothing of the land is changed, nor any alpha. `at`: the picture's place, its rows from the north.
 */
export function climateAtSea(px: Uint8Array, land: (k: number) => boolean, at: { width: number; height: number; west: number; north: number; dLon: number; dLat: number }, radiusKm: number, cover: CoverPicture, wrap: boolean): void {
  const { width: W, height: H } = at, d = new Float32Array(W * H), deg = (Math.PI / 180) * radiusKm, ns = at.dLat * deg, far = SHORE_KM[1];
  let sea = 0;
  for (let k = 0; k < d.length; k++) if (!land(k)) { d[k] = far; sea++; }
  if (!sea) return;
  const ewOf = (j: number) => at.dLon * deg * Math.max(1e-3, Math.cos(((at.north - (j + 0.5) * at.dLat) * Math.PI) / 180));
  // (How far each is from land, km, no farther than counts: down and back up, twice along each row where it goes round.)
  for (const down of [true, false]) for (let r = 0; r < H; r++) {
    const j = down ? r : H - 1 - r, o = j * W, from = down ? o - W : o + W, ew = ewOf(j), diag = Math.hypot(ew, ns);
    if (r > 0) for (let i = 0; i < W; i++) {
      const k = o + i;
      if (!d[k]) continue;
      const l = i > 0 ? i - 1 : wrap ? W - 1 : i, e = i < W - 1 ? i + 1 : wrap ? 0 : i;
      const s = d[from + i] + ns, a = d[from + l] + diag, b = d[from + e] + diag, v = s < a ? (s < b ? s : b) : a < b ? a : b;
      if (v < d[k]) d[k] = v;
    }
    const n = wrap ? 2 * W : W;
    for (let t = 1, was = d[o]; t < n; t++) { const k = o + (t < W ? t : t - W), v = was + ew; if (v < d[k]) d[k] = v; was = d[k]; }
    for (let t = 1, was = d[o + W - 1]; t < n; t++) { const k = o + W - 1 - (t < W ? t : t - W), v = was + ew; if (v < d[k]) d[k] = v; was = d[k]; }
  }
  const c = [0, 0, 0, 0];
  for (let j = 0; j < H; j++) {
    const lat = at.north - (j + 0.5) * at.dLat;
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (d[k] <= SHORE_KM[0]) continue;
      const u = Math.min(1, (d[k] - SHORE_KM[0]) / (far - SHORE_KM[0])), t = u * u * (3 - 2 * u);
      coverAt(cover, at.west + (i + 0.5) * at.dLon, lat, c);
      for (let q = 0; q < 3; q++) px[4 * k + q] = Math.round(px[4 * k + q] + (c[q] - px[4 * k + q]) * t);
    }
  }
}

const gab: [number, number] = [0, 0];
/**
 * The ground's land colour at a direction (RGB into `out`): bilinear between the four cells round it, of those that
 * are land only (so the sea's empty cells darken no coast); false where none is.
 */
export function groundAt(m: ReliefMap, p: ArrayLike<number>, out: number[]): boolean {
  const g = m.ground;
  if (!g) return false;
  const f = faceOf(p);
  faceAB(f, p, gab);
  const N = m.N, x = colOf(gab[0], N), y = rowOf(gab[1], N), x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
  let w = 0, r = 0, gg = 0, b = 0;
  for (let k = 0; k < 4; k++) {
    const i = Math.max(0, Math.min(N - 1, x0 + (k & 1))), j = Math.max(0, Math.min(N - 1, y0 + (k >> 1))), c = (f * N + j) * N + i;
    if (!m.noSea && m.data[c] < 0) continue;
    const wk = ((k & 1) ? tx : 1 - tx) * ((k >> 1) ? ty : 1 - ty) + 1e-9;
    w += wk; r += wk * g[3 * c]; gg += wk * g[3 * c + 1]; b += wk * g[3 * c + 2];
  }
  if (!(w > 0)) return false;
  out[0] = r / w; out[1] = gg / w; out[2] = b / w;
  return true;
}

/**
 * The whole planet's picture of its ground for the map (D279): longitude-latitude cells, each the mean of the ground
 * at places within it (its land's: two by two for the ground at 5 km, four by four at 2.5 km, D284). (D291) Where none
 * is land, the nearest land's colour (the map draws its water there; along a coast it mixes in the land's colour, the
 * land's own and not the foundation's cells'); the alpha, where the relief's sea lies frozen (`m.frozenSea`; for a
 * relief without it, the foundation's cover's alpha).
 */
export function groundBase(m: ReliefMap, cover: CoverPicture | null, width = BASE_WIDTH, height = BASE_HEIGHT): { width: number; height: number; pixels: Uint8Array } {
  const { pixels, has } = groundBaseRows(m, cover, [0, height], width, height);
  spreadColours(pixels, has, width, height, true);
  return { width, height, pixels };
}

/**
 * (D345) The places a whole picture reads within its cells, as `dirOf` gives them: the cosine and sine of each
 * sub-column's longitude worked out once for the picture, and of each sub-row's latitude once for its row (they were
 * worked out again for every place: four of them, sixteen times a cell at 2.5 km). The same numbers.
 */
function subColumns(width: number, S: number): { cos: Float64Array; sin: Float64Array } {
  const cos = new Float64Array(width * S), sin = new Float64Array(width * S);
  for (let i = 0; i < width; i++) for (let a = 0; a < S; a++) {
    const lon = -180 + ((i + (a + 0.5) / S) * 360) / width, lo = (lon * Math.PI) / 180;
    cos[i * S + a] = Math.cos(lo); sin[i * S + a] = Math.sin(lo);
  }
  return { cos, sin };
}
function subRows(j: number, height: number, S: number, cos: Float64Array, sin: Float64Array): void {
  for (let b = 0; b < S; b++) {
    const lat = 90 - ((j + (b + 0.5) / S) * 180) / height, la = (lat * Math.PI) / 180;
    cos[b] = Math.cos(la); sin[b] = Math.sin(la);
  }
}

/**
 * Rows `rows[0]` to `rows[1]` (not included) of the ground's whole picture, before the land's colours are carried
 * out over the sea (`spreadColours`, over the whole picture): their pixels, and which of them have a colour. (D345:
 * so that the picture can be made in bands, by several workers at once.)
 */
export function groundBaseRows(m: ReliefMap, cover: CoverPicture | null, rows: [number, number], width = BASE_WIDTH, height = BASE_HEIGHT): { pixels: Uint8Array; has: Uint8Array } {
  const [y0, y1] = rows, pixels = new Uint8Array(4 * width * (y1 - y0)), p: V3 = [0, 0, 0], c = [0, 0, 0], cv = [0, 0, 0, 0], S = Math.max(2, 2 ** (reliefLevel(m) - 2));
  const has = new Uint8Array(width * (y1 - y0)), ice = m.frozenSea;
  const cols = subColumns(width, S), cosLa = new Float64Array(S), sinLa = new Float64Array(S);
  for (let j = y0; j < y1; j++) {
    const lat = 90 - ((j + 0.5) * 180) / height;
    subRows(j, height, S, cosLa, sinLa);
    for (let i = 0; i < width; i++) {
      const lon = -180 + ((i + 0.5) * 360) / width, k = (j - y0) * width + i, o = 4 * k;
      let n = 0, r = 0, g = 0, b = 0;
      for (let q = 0; q < S * S; q++) {
        const sa = i * S + (q % S), sb = Math.floor(q / S);
        p[0] = cosLa[sb] * cols.cos[sa]; p[1] = cosLa[sb] * cols.sin[sa]; p[2] = sinLa[sb];
        if (groundAt(m, p, c)) { n++; r += c[0]; g += c[1]; b += c[2]; }
      }
      if (n) { pixels[o] = Math.round(r / n); pixels[o + 1] = Math.round(g / n); pixels[o + 2] = Math.round(b / n); has[k] = 1; }
      pixels[o + 3] = Math.round(ice ? rasterAt(ice, lon, lat) : cover ? coverAt(cover, lon, lat, cv)[3] : 0);
    }
  }
  return { pixels, has };
}

/** The map's picture of a planet's relief: as the Earth's bundled heights (about 10 km a cell on an Earth). */
export const BASE_WIDTH = 4096, BASE_HEIGHT = 2048;
/** A relief's level (the relief's, 3; High's, 4, D283), from its cells along a face's side. */
export const reliefLevel = (m: { N: number }): number => Math.round(Math.log2(m.N / T));
/** How the relief's file is laid out (a change to it is read as no relief kept). */
export const RELIEF_FILE_VERSION = 1;

/** (D432) Whether memory can be shared with the background workers here: the app's window (served so that it may, D345) and Node. */
export const canShare = (): boolean => typeof SharedArrayBuffer !== 'undefined' && (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated !== false;
/**
 * (D432) A new array of `n` values for a relief (its heights, its ground's colours): in memory shared with the
 * background workers if `shared` and memory can be shared here, else a plain one. The workers then read the relief
 * itself, where its whole pictures and its lakes were made from a copy of it each (High's: 200 to 500 MB a time).
 */
export function reliefArray<A extends Int16Array | Uint8Array>(Of: { new (n: number): A; new (b: SharedArrayBuffer): A; readonly BYTES_PER_ELEMENT: number }, n: number, shared = true): A {
  if (shared && canShare()) try { return new Of(new SharedArrayBuffer(n * Of.BYTES_PER_ELEMENT)); } catch { /* (more than can be shared here: a plain one) */ }
  return new Of(n);
}

/**
 * The relief as its map has it, from the relief's tiles (each T × T heights of its face's columns and rows). (D432:
 * `shared`, its heights in memory shared with the workers where it can be.)
 */
export function reliefMapOf(tile: (face: number, x: number, y: number) => TileData, radiusKm: number, noSea = false, shared = false): ReliefMap {
  const N = faceCells(RELIEF), k = 2 ** RELIEF, data = reliefArray(Int16Array, 6 * N * N, shared);
  for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
    const h = tile(f, x, y).h;
    for (let j = 0; j < T; j++) {
      const row = (f * N + y * T + j) * N + x * T;
      for (let i = 0; i < T; i++) data[row + i] = Math.max(-32768, Math.min(32767, Math.round(h[j * T + i])));
    }
  }
  return { radiusKm, N, data, ...(noSea ? { noSea: true } : {}) };
}

/** A face's cell's height, its column and row past the face's edge held to the edge. */
function cellOf(m: ReliefMap, f: number, gi: number, gj: number): number {
  const N = m.N;
  gi = gi < 0 ? 0 : gi > N - 1 ? N - 1 : gi;
  gj = gj < 0 ? 0 : gj > N - 1 ? N - 1 : gj;
  return m.data[(f * N + gj) * N + gi];
}

const ab: [number, number] = [0, 0];
/** The relief's height at a direction (m: bilinear between the four cells round it). */
export function reliefAt(m: ReliefMap, p: ArrayLike<number>): number {
  const f = faceOf(p);
  faceAB(f, p, ab);
  const N = m.N, x = colOf(ab[0], N), y = rowOf(ab[1], N), x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
  if (x0 >= 0 && y0 >= 0 && x0 < N - 1 && y0 < N - 1) {
    const k = (f * N + y0) * N + x0, d = m.data;
    return (d[k] * (1 - tx) + d[k + 1] * tx) * (1 - ty) + (d[k + N] * (1 - tx) + d[k + N + 1] * tx) * ty;
  }
  return (cellOf(m, f, x0, y0) * (1 - tx) + cellOf(m, f, x0 + 1, y0) * tx) * (1 - ty) + (cellOf(m, f, x0, y0 + 1) * (1 - tx) + cellOf(m, f, x0 + 1, y0 + 1) * tx) * ty;
}

/**
 * The whole planet's picture for its map: longitude-latitude cells (`width` × `height`), each the mean of the relief
 * at places within it, two by two for the relief at 5 km and four by four at 2.5 km (D283), about one to a relief's
 * cell at the equator (so the relief's valleys, finer than the picture, are not drawn as a moiré). (D432) `only`: the
 * pixels to make, one to each of the whole picture's (the rest left 0), where it is made again after some cells changed.
 */
export function reliefBase(m: ReliefMap, width = BASE_WIDTH, height = BASE_HEIGHT, rows: [number, number] = [0, height], only: ArrayLike<number> | null = null): ElevationGrid {
  const [y0, y1] = rows, data = new Int16Array(width * (y1 - y0)), p: V3 = [0, 0, 0], S = Math.max(2, 2 ** (reliefLevel(m) - 2)), inv = 1 / (S * S);
  const cols = subColumns(width, S), cosLa = new Float64Array(S), sinLa = new Float64Array(S);
  for (let j = y0; j < y1; j++) {
    subRows(j, height, S, cosLa, sinLa);
    for (let i = 0; i < width; i++) {
      if (only && !only[j * width + i]) continue;
      let s = 0;
      for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) {
        p[0] = cosLa[b] * cols.cos[i * S + a]; p[1] = cosLa[b] * cols.sin[i * S + a]; p[2] = sinLa[b];
        s += reliefAt(m, p);
      }
      data[(j - y0) * width + i] = Math.round(s * inv);
    }
  }
  return { width, height: y1 - y0, step: 1, data, ...(m.noSea ? { noSea: true } : {}) };
}

const centre: V3 = [0, 0, 0];
/**
 * (D432) The pixels of a whole picture of a relief's heights (`width` × `height`, reliefBase) whose places can read
 * one of its cells (column `gi`, row `gj` of face `face`, `N` cells a side): rows `out[0]` to `out[1]` and columns
 * `out[2]` to `out[3]` (past either side round the planet; every column near a pole). A place reads the four cells
 * round it on its own face (reliefAt), so it lies within a column and a row of the centre of each; a step along a
 * face's columns or rows turns it by at most a quarter of π for each unit of the face's coordinates (the faces are
 * equal-angle; their coordinates run from −1 to 1, 2 / N to a cell), so it lies within π / N of the cell's centre:
 * its latitude so far at most from the centre's, its longitude asin(sin(π / N) / cos(latitude)). A pixel more each way.
 */
export function pictureReach(N: number, face: number, gi: number, gj: number, width: number, height: number, out: Int32Array): Int32Array {
  const p = faceDir(face, cellA(gi, N), cellB(gj, N), centre), r = Math.PI / N, deg = 180 / Math.PI;
  const lat = Math.asin(Math.max(-1, Math.min(1, p[2]))), lon = Math.atan2(p[1], p[0]), s = Math.sin(r) / Math.cos(lat);
  out[0] = Math.max(0, Math.floor(((90 - (lat + r) * deg) * height) / 180) - 1);
  out[1] = Math.min(height - 1, Math.floor(((90 - (lat - r) * deg) * height) / 180) + 1);
  if (Math.abs(lat) + 2 * r < Math.PI / 2 && s < 1) {
    const d = Math.asin(s);
    out[2] = Math.floor((((lon - d) * deg + 180) * width) / 360) - 1;
    out[3] = Math.floor((((lon + d) * deg + 180) * width) / 360) + 1;
  } else { out[2] = 0; out[3] = width - 1; }
  return out;
}
const reach = new Int32Array(4);
/** (D432) Marks in `mask` (one to each pixel of a whole picture, `width` × `height`) the pixels that can read a relief's cell (`pictureReach`). */
export function markPicture(N: number, face: number, gi: number, gj: number, mask: Uint8Array, width: number, height: number): void {
  pictureReach(N, face, gi, gj, width, height, reach);
  const i0 = reach[2], n = Math.min(width, reach[3] - i0 + 1);
  for (let j = reach[0]; j <= reach[1]; j++) for (let k = 0; k < n; k++) mask[j * width + ((((i0 + k) % width) + width) % width)] = 1;
}

/**
 * (D352) The land's fine pattern at a longitude and latitude added to a colour (`rgb`, kept within 0 to 255): read
 * smoothly between the pixels of the whole picture it is laid on.
 */
export function patternAdd(pattern: Int8Array, lon: number, lat: number, rgb: number[], width = BASE_WIDTH, height = BASE_HEIGHT): void {
  const x = ((((lon + 180) / 360) * width - 0.5) % width + width) % width, y = Math.max(0, Math.min(height - 1, ((90 - lat) / 180) * height - 0.5));
  const x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0, x1 = (x0 + 1) % width, y1 = Math.min(height - 1, y0 + 1);
  const a = 3 * (y0 * width + x0), b = 3 * (y0 * width + x1), c = 3 * (y1 * width + x0), d = 3 * (y1 * width + x1);
  for (let k = 0; k < 3; k++) {
    const v = (pattern[a + k] * (1 - tx) + pattern[b + k] * tx) * (1 - ty) + (pattern[c + k] * (1 - tx) + pattern[d + k] * tx) * ty;
    rgb[k] = Math.max(0, Math.min(255, rgb[k] + v));
  }
}

/**
 * (D369) A picture's land (`has`) given the finer pattern (RGBA `colour`, cells `g`): the tie at each cell (`tie`, 3 a
 * cell, the picture's own; or read smoothly from `over`, a grid of it at the relief's fineness) and the rest by
 * example (from the pieces at half their fineness for pictures of about 4.9 km, `half`); none on lakes.
 */
export function finerOn(f: PlanetFiner, colour: Uint8Array, has: Uint8Array, g: { west: number; north: number; dLon: number; dLat: number; width: number; height: number }, tie: Float32Array | null, over: { add: (lon: number, lat: number, out: number[]) => void } | null, half: boolean): void {
  const W = g.width, add = [0, 0, 0], want = new Uint8Array(W), rest = new Float32Array(3 * W);
  for (let j = 0; j < g.height; j++) {
    const lat = Math.max(-90, Math.min(90, g.north - (j + 0.5) * g.dLat));
    // (Not on the sea, nor on the planet's lakes.)
    let any = 0;
    for (let i = 0; i < W; i++) { want[i] = has[j * W + i] && !finerLake(f, g.west + (i + 0.5) * g.dLon, lat) ? 1 : 0; any |= want[i]; }
    if (!any) continue;
    rest.fill(0);
    finerRestRow(f, lat, g.west, g.dLon, W, half, want, 0, rest, 0);
    for (let i = 0; i < W; i++) {
      if (!want[i]) continue;
      const k = j * W + i;
      if (tie) { add[0] = tie[3 * k]; add[1] = tie[3 * k + 1]; add[2] = tie[3 * k + 2]; } else { add[0] = add[1] = add[2] = 0; over?.add(g.west + (i + 0.5) * g.dLon, lat, add); }
      for (let c = 0; c < 3; c++) colour[4 * k + c] = Math.max(0, Math.min(255, Math.round(colour[4 * k + c] + add[c] + rest[3 * i + c])));
    }
  }
}

/** Metres across a relief cell at the middle of a face. */
export const reliefCellMetres = (m: ReliefMap) => ((Math.PI / 2) * m.radiusKm * 1000) / m.N;

/**
 * The relief over a region as a close-up grid for the map (D101's layout: longitude and latitude from the region's
 * north-west corner): cells as fine as the relief's, square on the ground at the region's middle, at most `maxCells`
 * a side (coarser for a large region). `west` may be less than −180 or the region run past 180: it goes on round.
 */
export function reliefDetail(m: ReliefMap, r: { west: number; south: number; east: number; north: number }, key: string, maxCells = 2048, cover: CoverPicture | null = null, fine = true): DetailGrid {
  const R = m.radiusKm * 1000, midLat = (r.south + r.north) / 2, cos = Math.max(0.05, Math.cos((midLat * Math.PI) / 180));
  let dLat = (reliefCellMetres(m) / R) * (180 / Math.PI);
  dLat = Math.max(dLat, (r.north - r.south) / maxCells, ((r.east - r.west) * cos) / maxCells);
  const dLon = dLat / cos;
  const width = Math.max(1, Math.ceil((r.east - r.west) / dLon)), height = Math.max(1, Math.ceil((r.north - r.south) / dLat));
  const data = new Int16Array(width * height), p: V3 = [0, 0, 0];
  // (D279) And the ground's colours for the same cells, where it has been made: the land's; (D291) on the sea the nearest
  // land's, and in the alpha where the sea lies frozen (as the whole picture, groundBase).
  const colour = m.ground && cover ? new Uint8Array(4 * width * height) : null, c = [0, 0, 0], cv = [0, 0, 0, 0];
  const has = colour ? new Uint8Array(width * height) : null, ice = m.frozenSea;
  // (D352) With the land's fine pattern, where it has one and it is wanted.
  const grain = colour && fine && m.pattern ? m.pattern : null;
  for (let j = 0; j < height; j++) {
    const lat = Math.max(-90, Math.min(90, r.north - (j + 0.5) * dLat));
    for (let i = 0; i < width; i++) {
      const lon = r.west + (i + 0.5) * dLon;
      dirOf(lon, lat, p);
      data[j * width + i] = Math.round(reliefAt(m, p));
      if (colour) {
        const o = 4 * (j * width + i);
        if (groundAt(m, p, c)) { if (grain) patternAdd(grain, lon, lat, c); for (let k = 0; k < 3; k++) colour[o + k] = Math.round(c[k]); has![j * width + i] = 1; }
        colour[o + 3] = Math.round(ice ? rasterAt(ice, lon, lat) : coverAt(cover!, lon, lat, cv)[3]);
      }
    }
  }
  // (D369) And its finer pattern, with the fine pattern: the tie on the picture's own heights, the rest by example.
  if (grain && m.finer && finerKind(dLat) !== 'none') finerOn(m.finer, colour!, has!, { west: r.west, north: r.north, dLon, dLat, width, height }, finerRule(m.finer, { west: r.west, north: r.north, dLon, dLat, width, height }, data, m.radiusKm), null, finerKind(dLat) === 'half');
  if (colour) { spreadColours(colour, has!, width, height, false); climateAtSea(colour, (k) => !!has![k], { width, height, west: r.west, north: r.north, dLon, dLat }, m.radiusKm, cover!, false); }
  return { width, height, step: 1, data, west: r.west, north: r.north, dLon, dLat, z: reliefLevel(m), key: `relief:${key}:${colour ? 'ground:' : ''}${grain ? 'grain:' : ''}${r.west.toFixed(4)},${r.north.toFixed(4)},${width}x${height}`, whole: true, ...(m.noSea ? { noSea: true } : {}), ...(colour ? { colour } : {}) };
}

type Zip = (bytes: Uint8Array) => Uint8Array | Promise<Uint8Array>;

/** The relief's file (see the head of this file); its picture made first if it is not. */
export async function encodeRelief(m: ReliefMap, deflate: Zip): Promise<Uint8Array> {
  const base = m.base ?? (m.base = reliefBase(m));
  const faces: ElevationGrid = { width: m.N, height: 6 * m.N, step: 1, data: m.data };
  const part = async (g: ElevationGrid) => { const head = terrainHeader(g), z = await deflate(terrainPlanes(g)), out = new Uint8Array(head.length + z.length); out.set(head); out.set(z, head.length); return out; };
  const a = await part(faces), b = await part(base);
  // (D284) The heights its water is worked out from, where kept apart (High's).
  const W = m.waterBase ? Math.round(Math.sqrt(m.waterBase.length / 6)) : 0;
  const w = m.waterBase ? await part({ width: W, height: 6 * W, step: 1, data: m.waterBase }) : new Uint8Array(0);
  const l = m.land ? await deflate(packRecipe(m.land)) : new Uint8Array(0);
  const meta = new TextEncoder().encode(JSON.stringify({ radiusKm: m.radiusKm, N: m.N, noSea: !!m.noSea, version: RELIEF_FILE_VERSION, base: [base.width, base.height], faces: a.length, ...(w.length ? { baseBytes: b.length, water: w.length } : {}), ...(l.length ? { baseBytes: b.length, land: l.length } : {}) }));
  const out = new Uint8Array(8 + meta.length + a.length + b.length + w.length + l.length), view = new DataView(out.buffer);
  out.set([77, 77, 82, 49]);
  view.setUint32(4, meta.length, true);
  out.set(meta, 8); out.set(a, 8 + meta.length); out.set(b, 8 + meta.length + a.length); out.set(w, 8 + meta.length + a.length + b.length); out.set(l, 8 + meta.length + a.length + b.length + w.length);
  return out;
}

/**
 * Reads a relief's file (null for one of another layout). (D432: `shared`, its heights and those its water is worked
 * out from in memory shared with the workers where it can be; its picture not.)
 */
export async function decodeRelief(bytes: Uint8Array, inflate: Zip, shared = false): Promise<ReliefMap | null> {
  if (bytes.length < 8 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== 'MMR1') throw new Error('Not a planet\'s relief');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), len = view.getUint32(4, true);
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + len))) as { radiusKm: number; N: number; noSea: boolean; version: number; faces: number; baseBytes?: number; water?: number; land?: number };
  if (meta.version !== RELIEF_FILE_VERSION) return null;
  const read = async (part: Uint8Array, cells?: (n: number) => Int16Array) => { const { width, height, step } = readTerrainHeader(part); return gridFromPlanes(width, height, step, await inflate(part.subarray(16)), cells); };
  const cells = shared ? (n: number) => reliefArray(Int16Array, n) : undefined;
  const o = 8 + len + meta.faces, a = bytes.subarray(8 + len, o), b = meta.baseBytes ? bytes.subarray(o, o + meta.baseBytes) : bytes.subarray(o);
  const faces = await read(a, cells), base = await read(b);
  if (faces.width !== meta.N || faces.height !== 6 * meta.N) throw new Error('Damaged relief file');
  // (D284) The heights its water is worked out from, where kept apart.
  const water = meta.water ? await read(bytes.subarray(o + meta.baseBytes!, o + meta.baseBytes! + meta.water), cells) : null;
  if (water && water.height !== 6 * water.width) throw new Error('Damaged relief file');
  const l0 = meta.land ? o + meta.baseBytes! + (meta.water ?? 0) : 0, land = meta.land ? unpackRecipe(await inflate(bytes.subarray(l0, l0 + meta.land))) : null;
  return { radiusKm: meta.radiusKm, N: meta.N, data: faces.data, ...(meta.noSea ? { noSea: true, base: { ...base, noSea: true } } : { base }), ...(water ? { waterBase: water.data } : {}), ...(land ? { land } : {}) };
}
