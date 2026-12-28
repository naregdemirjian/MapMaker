// The Earth's close-in heights put together, tile by tile (D2001): the land as the Terrain Tiles have it but at the
// map's edges, where it is Mapterhorn's (the far north and south, the date line, small islands, filled fjords); the sea floor of zoom 8
// under every finer zoom, mended by the coasts (sea-mends.ts); the poles' own sea floor and ice from the shipped files;
// Antarctica's outline as mapped (D2000). The rules are those of docs/research/earth-edges/kit/compose_tiles.py, to the
// metre. Pure: heights in, a tile of whole metres out; what fetches and keeps is detail-maker.ts.
//
// What a composed cell says. Land is 1 m or more. Below 0 the number says itself what it is: ODD is water for certain;
// EVEN is what the old tile has below the sea, water or low land (the Netherlands): there the coastline decides, as it
// always did (terrain-gl.ts, u_closeCoast). (Where the old tile dips a few metres and the floor lies far deeper it is
// water.) A depth is a depth to the metre, no more. MISSING: could not be had.
import type { ElevationGrid } from './grid.ts';
import { BLOCK, BLOCKS_X, BLOCKS_Y, type SeaMends } from './sea-mends.ts';

const N = 256, RAD = Math.PI / 180;
/** A cell that could not be had: the ground under the ice sheets while Mapterhorn cannot be reached. */
export const MISSING = -32768;
/** Heights in metres, row by row: 256 × 256 of a tile, 512 × 512 of one of Mapterhorn's. */
export type Heights = ArrayLike<number>;
/** What the composer reads besides the tiles: the shipped files, each null until it is there (or if it cannot be had). */
export interface EdgeData {
  mends: SeaMends | null;
  northSea: ElevationGrid | null; southSea: ElevationGrid | null; southLand: ElevationGrid | null; southInner: ElevationGrid | null;
  coast: SouthCoast | null;
}
export type EdgeFile = keyof EdgeData;
/** One tile's parts. `parent`: Mapterhorn's tile that holds it as a quarter; 'sea': it has nothing there, all of it is water; null: it could not be had. */
export interface TileParts {
  old: Heights | null; parent: Heights | 'sea' | null;
  /** The old tiles of a coarser zoom (columns taken round the planet); null when one could not be had. */
  coarse: (z: number, x: number, y: number) => Heights | null;
}

const ss = (x: number, a: number, b: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The latitude of a row (from the north, in tiles) at zoom `z`. */
const latOf = (row: number, z: number): number => Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / 2 ** z))) / RAD;
/** The four weights of a smooth curve through even cells (a cubic B-spline: no crease shows between cells), `f` past the second. */
function spline(f: number, w: Float64Array, o: number): void {
  const g = 1 - f;
  w[o] = (g * g * g) / 6; w[o + 1] = (3 * f * f * f - 6 * f * f + 4) / 6; w[o + 2] = (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6; w[o + 3] = (f * f * f) / 6;
}

// ---- What a tile needs ----

/**
 * Whether a tile's land comes from Mapterhorn: beyond 59.2° N and 39.9° S (where a row of zoom 8 begins), by the date
 * line, on the small islands, and where the old land is broken or fills a fjord, a bay or a lagoon. (Of the old land that of Patagonia and Tierra del Fuego
 * is the worst: rows of false islets, straight walls, channels closed; D2002.)
 */
export function trueLand(z: number, x: number, y: number, mends: SeaMends | null): boolean {
  if (latOf(y, z) > 59.2 || latOf(y, z) < -39.9 || latOf(y + 1, z) < -56) return true;
  if (z < 8) return false;
  const k = z - 8, x8 = x >> k;
  return x8 === 0 || x8 === 255 || !!mends?.islands.has((y >> k) * 256 + x8);
}
/** Whether a tile lies by a dry basin (the Dead Sea, Qattara, the Caspian's steppe, Patagonia's): what is below the sea there is land. */
export const byBasin = (z: number, x: number, y: number, mends: SeaMends | null): boolean => z >= 8 && !!mends?.low.has((y >> (z - 8)) * 256 + (x >> (z - 8)));
/** Whether the old tile is used at all: beyond 60.5° N and 61° S nothing of it is. */
export const usesOld = (z: number, y: number): boolean => { const t = latOf(y + 0.5 / N, z), b = latOf(y + 1 - 0.5 / N, z); return !(t < -61 || b > 60.5); };
/** The shipped files a tile is made with, besides the mends (needed first: they say which islands are Mapterhorn's). */
export function filesOf(z: number, y: number): EdgeFile[] {
  const t = latOf(y, z), b = latOf(y + 1, z), out: EdgeFile[] = [];
  if (t > 59.2) out.push('northSea');
  if (b < -60) { out.push('southSea', 'southLand', 'coast'); if (b < -84.6) out.push('southInner'); }
  return out;
}
/**
 * The coarser old tiles a tile's sea floor is read from: zoom 8's under every finer one, zoom 7's in the columns by the
 * date line, with those beside them where it reaches over (used only where the tile has water).
 */
export function coarseOf(z: number, x: number, y: number): Array<[number, number, number]> {
  const out: Array<[number, number, number]> = [];
  if (z < 8 || !usesOld(z, y)) return out;
  const x8 = x >> (z - 8), seam = x8 === 0 || x8 === 255;
  const under = (k: number) => {
    const n = 2 ** (z - k), from = (v: number) => Math.floor(((v * N + 0.5) / 2 ** k - 1.5) / N), to = (v: number) => Math.floor((Math.floor((v * N + N - 0.5) / 2 ** k - 0.5) + 2) / N);
    for (let ty = Math.max(0, from(y)); ty <= Math.min(n - 1, to(y)); ty++) for (let tx = from(x); tx <= to(x); tx++) out.push([z - k, ((tx % n) + n) % n, ty]);
  };
  if (z >= 9 && !seam) under(z - 8);
  if (seam || x8 === 1 || x8 === 254) under(z - 7);
  return out;
}

// ---- The parts of the sea floor ----

const F64 = (n: number) => new Float64Array(n), F32 = (n: number) => new Float32Array(n);
// (Room to work in, used again for every tile: a composer works on one tile at a time.)
const wx = F64(4 * N), wy = F64(4 * N), colAt = new Int32Array(N), rowAt = new Int32Array(N);
const across = [F32(N * 1030), F32(N * 1030), F32(N * 1030)];
const fine = F32(N * N), wide = F32(N * N), mendDepth = F32(N * N), mendWeight = F32(N * N), noLand = new Uint8Array(N * N);

/**
 * The sea floor (land counted as 0 m) of the old tiles `k` zooms coarser, on this tile's cells, smoothly, into `out`;
 * false when the one under it could not be had. (One missing beside it: its own edge goes on.)
 */
function smooth(z: number, x: number, y: number, k: number, coarse: TileParts['coarse'], out: Float32Array): boolean {
  const e = 2 ** k, n = 2 ** (z - k), tx = Math.floor(x / e), ty = Math.floor(y / e), main = coarse(z - k, tx, ty);
  if (!main) return false;
  for (let i = 0; i < N; i++) {
    const u = (x * N + i + 0.5) / e - 0.5, v = (y * N + i + 0.5) / e - 0.5;
    colAt[i] = Math.floor(u) - 1; spline(u - Math.floor(u), wx, 4 * i);
    rowAt[i] = Math.floor(v) - 1; spline(v - Math.floor(v), wy, 4 * i);
  }
  const c0 = colAt[0], cn = colAt[N - 1] + 4 - c0, r0 = rowAt[0], rn = rowAt[N - 1] + 4 - r0, H = across[0], row = F64(cn);
  for (let r = 0; r < rn; r++) {
    const gr = Math.min(n * N - 1, Math.max(0, r0 + r)), t = Math.floor(gr / N);
    for (let c = 0; c < cn; c++) {
      const gc = c0 + c, s = Math.floor(gc / N), tile = s === tx && t === ty ? main : coarse(z - k, ((s % n) + n) % n, t);
      const v = tile ? tile[(gr - t * N) * N + gc - s * N] : main[Math.min(N - 1, Math.max(0, gr - ty * N)) * N + Math.min(N - 1, Math.max(0, gc - tx * N))];
      row[c] = v < 0 ? v : 0;
    }
    for (let i = 0, o = r * N; i < N; i++) { const c = colAt[i] - c0, w = 4 * i; H[o + i] = row[c] * wx[w] + row[c + 1] * wx[w + 1] + row[c + 2] * wx[w + 2] + row[c + 3] * wx[w + 3]; }
  }
  for (let j = 0, o = 0; j < N; j++) {
    const a = (rowAt[j] - r0) * N, w0 = wy[4 * j], w1 = wy[4 * j + 1], w2 = wy[4 * j + 2], w3 = wy[4 * j + 3];
    for (let i = 0; i < N; i++, o++) out[o] = H[a + i] * w0 + H[a + N + i] * w1 + H[a + 2 * N + i] * w2 + H[a + 3 * N + i] * w3;
  }
  return true;
}

/**
 * The mends over a tile's cells: their depth (-1 where none), their weight (0 to 1), smoothly, and where no land is
 * (`mendDepth`, `mendWeight`, `noLand`); false when no mended block lies there (they are then not filled).
 */
function mendsOver(m: SeaMends, z: number, x: number, y: number): boolean {
  const n = 2 ** z, cells = BLOCKS_X * BLOCK, bcol = new Int32Array(4 * N), ccol = new Int32Array(4 * N), near = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    const u = ((x + (i + 0.5) / N) / n) * cells - 0.5, v = (90 - latOf(y + (i + 0.5) / N, z)) * 60 - 0.5;
    colAt[i] = Math.floor(u) - 1; spline(u - Math.floor(u), wx, 4 * i);
    rowAt[i] = Math.floor(v) - 1; spline(v - Math.floor(v), wy, 4 * i);
    near[i] = Math.floor(v + 0.5) - rowAt[i];
    for (let a = 0; a < 4; a++) { const c = (((colAt[i] + a) % cells) + cells) % cells; bcol[4 * i + a] = Math.floor(c / BLOCK); ccol[4 * i + a] = c % BLOCK; }
  }
  const nearCol = new Uint8Array(N);
  for (let i = 0; i < N; i++) nearCol[i] = Math.floor(((x + (i + 0.5) / N) / n) * cells) - colAt[i];
  const blockRow = (r: number) => Math.min(BLOCKS_Y - 1, Math.max(0, Math.floor(r / BLOCK)));
  let any = false;
  for (let by = blockRow(rowAt[0]), end = blockRow(rowAt[N - 1] + 3); by <= end && !any; by++) for (let bx = Math.floor(colAt[0] / BLOCK), to = Math.floor((colAt[N - 1] + 3) / BLOCK); bx <= to; bx++) if (m.index[by * BLOCKS_X + (((bx % BLOCKS_X) + BLOCKS_X) % BLOCKS_X)] >= 0) { any = true; break; }
  if (!any) return false;
  // (Each row of the mends' cells spread along the tile's columns once, then the rows blended.)
  const [WW, ZZ, KK] = across, at = new Map<number, number>(), land = new Uint8Array(N * 1030);
  let used = 0;
  const line = (r: number): number => {
    let o = at.get(r);
    if (o !== undefined) return o;
    o = N * used++; at.set(r, o);
    const by = blockRow(r) * BLOCKS_X, cy = (((r % BLOCK) + BLOCK) % BLOCK) * BLOCK;
    for (let i = 0; i < N; i++) {
      let W = 0, Z = 0, K = 0;
      for (let a = 0; a < 4; a++) {
        const b = m.index[by + bcol[4 * i + a]];
        if (b < 0) continue;
        const c = b * 100 + cy + ccol[4 * i + a], w = wx[4 * i + a], q = m.weight[c];
        W += (w * (q & 15)) / 15; Z += w * m.depth[c]; K += w;
        if (q >= 16 && a === nearCol[i]) land[o + i] = 1;
      }
      WW[o + i] = W; ZZ[o + i] = Z; KK[o + i] = K;
      if (!(K > 0)) { WW[o + i] = 0; ZZ[o + i] = 0; }
    }
    return o;
  };
  for (let j = 0, o = 0; j < N; j++) {
    const a = line(rowAt[j]), b = line(rowAt[j] + 1), c = line(rowAt[j] + 2), d = line(rowAt[j] + 3), w0 = wy[4 * j], w1 = wy[4 * j + 1], w2 = wy[4 * j + 2], w3 = wy[4 * j + 3], own = line(rowAt[j] + near[j]);
    for (let i = 0; i < N; i++, o++) {
      const K = KK[a + i] * w0 + KK[b + i] * w1 + KK[c + i] * w2 + KK[d + i] * w3;
      mendDepth[o] = K > 0 ? (ZZ[a + i] * w0 + ZZ[b + i] * w1 + ZZ[c + i] * w2 + ZZ[d + i] * w3) / Math.max(K, 1e-9) : -1;
      mendWeight[o] = WW[a + i] * w0 + WW[b + i] * w1 + WW[c + i] * w2 + WW[d + i] * w3;
      noLand[o] = land[own + i];
    }
  }
  return true;
}

/** A pole's file (kit/README.md, "How the shipped files are laid"): down to 59° for the wide ones, 84.4° for the inner one. */
const WIDE = Math.tan((31 / 2) * RAD), INNER = Math.tan((5.6 / 2) * RAD);
/** Its height at a place, smoothly: `q`, how far from the pole (`farFrom`); the sine and cosine of the longitude. */
function polar(g: ElevationGrid, q: number, sin: number, cos: number): number {
  const S = g.width, d = g.data, v = ((1 - q * cos) * S) / 2 - 0.5, u = ((1 + q * sin) * S) / 2 - 0.5, j = Math.floor(v), i = Math.floor(u), f = v - j, t = u - i, e = 1 - f, h = 1 - t;
  const y0 = e * e * e, y1 = 3 * f * f * f - 6 * f * f + 4, y3 = f * f * f, y2 = 6 - y0 - y1 - y3, x0 = h * h * h, x1 = 3 * t * t * t - 6 * t * t + 4, x3 = t * t * t, x2 = 6 - x0 - x1 - x3;
  if (i > 0 && j > 0 && i < S - 2 && j < S - 2) {
    const a = (j - 1) * S + i - 1, b = a + S, c = b + S, k = c + S;
    return ((y0 * (d[a] * x0 + d[a + 1] * x1 + d[a + 2] * x2 + d[a + 3] * x3) + y1 * (d[b] * x0 + d[b + 1] * x1 + d[b + 2] * x2 + d[b + 3] * x3) + y2 * (d[c] * x0 + d[c + 1] * x1 + d[c + 2] * x2 + d[c + 3] * x3) + y3 * (d[k] * x0 + d[k + 1] * x1 + d[k + 2] * x2 + d[k + 3] * x3)) * g.step) / 36;
  }
  let s = 0;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) s += [y0, y1, y2, y3][r] * [x0, x1, x2, x3][c] * d[Math.min(S - 1, Math.max(0, j - 1 + r)) * S + Math.min(S - 1, Math.max(0, i - 1 + c))];
  return (s * g.step) / 36;
}
const farFrom = (lat: number, edge: number): number => Math.tan(((90 - Math.abs(lat)) / 2) * RAD) / edge;

/** The islands Mapterhorn has nothing of (`SeaMends.lands`) on a tile's cells, smoothly: metres, 0 where there is none; null when none lies there. */
export function landsOver(m: SeaMends, z: number, x: number, y: number): Float32Array | null {
  const n = 2 ** z;
  let out: Float32Array | null = null;
  for (const l of m.lands) {
    const col = (i: number) => ((x + (i + 0.5) / N) / n) * 86400 - 0.5 - l.x, row = (i: number) => (90 - latOf(y + (i + 0.5) / N, z)) * 240 - 0.5 - l.y;
    if (col(N - 1) < 1 || col(0) >= l.w - 2 || row(N - 1) < 1 || row(0) >= l.h - 2) continue;
    out ??= F32(N * N);
    for (let i = 0; i < N; i++) {
      const u = col(i), v = row(i);
      colAt[i] = Math.floor(u) - 1; spline(u - Math.floor(u), wx, 4 * i);
      rowAt[i] = Math.floor(v) - 1; spline(v - Math.floor(v), wy, 4 * i);
    }
    for (let j = 0; j < N; j++) for (let i = 0, r = rowAt[j]; i < N && r >= 0 && r + 3 < l.h; i++) {
      const c = colAt[i];
      if (c < 0 || c + 3 >= l.w) continue;
      let s = 0;
      for (let q = 0; q < 4; q++) for (let p = 0, at = (r + q) * l.w + c; p < 4; p++) s += l.heights[at + p] * wx[4 * i + p] * wy[4 * j + q];
      if (s > out[j * N + i]) out[j * N + i] = s;
    }
  }
  return out;
}

// ---- Antarctica's outline ----

/** The coast south of 60° S (the shipped 1:10m land): its edges on the tiles' own plane (0 to 1 each way). */
export interface SouthCoast { edges: Float64Array }
/** It, from the coast file (data/natural-earth/ne-10m.json): the lands that reach beyond 60° S. */
export function southCoast(file: { quantum: number; layers: Record<string, { items?: number[][][] | number[][] }> }): SouthCoast {
  const out: number[] = [], q = file.quantum;
  const row = (lat: number) => { const a = Math.min(85.3, Math.max(-85.3, lat)) * RAD; return (1 - Math.log(Math.tan(a) + 1 / Math.cos(a)) / Math.PI) / 2; };
  for (const rings of (file.layers.land?.items ?? []) as number[][][]) {
    let y = 0, least = 90;
    for (let i = 1; i < rings[0].length; i += 2) { y += rings[0][i]; if (y * q < least) least = y * q; }
    if (!(least < -60)) continue;
    for (const r of rings) {
      const xs: number[] = [], ys: number[] = [];
      let a = 0, b = 0;
      for (let i = 0; i + 1 < r.length; i += 2) { a += r[i]; b += r[i + 1]; xs.push((a * q + 180) / 360); ys.push(row(b * q)); }
      for (let i = 0; i < xs.length; i++) { const k = (i + 1) % xs.length; if (ys[i] !== ys[k]) out.push(xs[i], ys[i], xs[k], ys[k]); }
    }
  }
  return { edges: Float64Array.from(out) };
}
/** Which of a tile's cells are land by it (by their middles): 1 or 0. */
export function landBy(coast: SouthCoast, z: number, x: number, y: number): Uint8Array {
  const S = 2 ** z * N, X = x * N + 0.5, Y = y * N + 0.5, e = coast.edges, out = new Uint8Array(N * N);
  // (Each edge turns land and water about for the cells right of where it crosses their row.)
  for (let k = 0; k < e.length; k += 4) {
    const ya = e[k + 1] * S - Y, yb = e[k + 3] * S - Y, lo = ya < yb ? ya : yb, hi = ya < yb ? yb : ya;
    if (hi <= 0 || lo > N - 1) continue;
    const xa = e[k] * S - X, xb = e[k + 2] * S - X, per = (xb - xa) / (yb - ya);
    for (let j = Math.max(0, Math.ceil(lo)), end = Math.min(N, Math.ceil(hi)); j < end; j++) {
      const c = Math.ceil(xa + (j - ya) * per);
      if (c < N) out[j * N + (c > 0 ? c : 0)] ^= 1;
    }
  }
  for (let j = 0; j < N; j++) for (let i = 1, o = j * N + 1; i < N; i++, o++) out[o] ^= out[o - 1];
  return out;
}

// ---- What Mapterhorn has wrong (D2002) ----

/**
 * Along Alaska's border with Canada two surveys meet in Mapterhorn's land, with a groove, a wall or a step some 60 m wide straight
 * across the glaciers. Near it (140 m to either side, as the piece says, and a cell and a half at the least) the ground goes
 * straight over, from the heights on the seam's one side to those on the other. `P`: a whole tile of Mapterhorn's, 512 across; a
 * copy of it where the seam runs through.
 */
export function bridged(P: Heights, seams: Float64Array, z: number, x: number, y: number): Heights {
  const n = 2 * N, k = 2 ** z * n, metre = (k * Math.cosh(Math.PI * (1 - (2 * (y + 0.5)) / 2 ** z))) / 40075016.7;
  const at = (u: number, v: number) => {
    const a = Math.min(n - 1, Math.max(0, u)), b = Math.min(n - 1, Math.max(0, v)), i = Math.min(n - 2, Math.floor(a)), j = Math.min(n - 2, Math.floor(b)), o = j * n + i, f = a - i, g = b - j;
    return (P[o] * (1 - f) + P[o + 1] * f) * (1 - g) + (P[o + n] * (1 - f) + P[o + n + 1] * f) * g;
  };
  let out: Float32Array | null = null;
  for (let q = 0; q < seams.length; q += 5) {
    const r = Math.max(seams[q + 4] * metre, 1.5), x0 = seams[q] * k - x * n - 0.5, y0 = seams[q + 1] * k - y * n - 0.5, x1 = seams[q + 2] * k - x * n - 0.5, y1 = seams[q + 3] * k - y * n - 0.5;
    const i0 = Math.max(0, Math.ceil(Math.min(x0, x1) - r)), i1 = Math.min(n - 1, Math.floor(Math.max(x0, x1) + r)), j0 = Math.max(0, Math.ceil(Math.min(y0, y1) - r)), j1 = Math.min(n - 1, Math.floor(Math.max(y0, y1) + r));
    if (i0 > i1 || j0 > j1) continue;
    const l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const a = (i - x0) * dx + (j - y0) * dy, s = (j - y0) * dx - (i - x0) * dy;
      if (a < 0 || a > l || Math.abs(s) >= r) continue;
      const px = x0 + a * dx, py = y0 + a * dy, t = (s / r + 1) / 2;
      (out ??= Float32Array.from(P))[j * n + i] = at(px + r * dy, py - r * dx) * (1 - t) + at(px - r * dy, py + r * dx) * t;
    }
  }
  return out ?? P;
}

/**
 * Whether a cell of such a tile is of water standing over the sea: within two cells of the middle of ground that is level, three by
 * three cells, at one of the whole metres in `plates` (a bit for each), and no higher than that (its rim toward the sea is lower, and showed as a thread of land).
 */
export function onPlate(P: Heights, o: number, plates: number): boolean {
  const m = P[o], n = 2 * N, flat = 0.01;
  if (!(m > 0.5) || m >= 15) return false;
  const j = Math.floor(o / n), i = o - j * n;
  for (let b = Math.max(0, j - 2); b <= Math.min(n - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(n - 1, i + 2); a++) {
    const h = Math.round(P[b * n + a]);
    if (!(h + flat >= m) || h >= 15 || !((plates >> h) & 1)) continue;
    let level = true;
    for (let q = Math.max(0, b - 1); level && q <= Math.min(n - 1, b + 1); q++) for (let p = Math.max(0, a - 1); p <= Math.min(n - 1, a + 1); p++) if (!(Math.abs(P[q * n + p] - h) <= flat)) { level = false; break; }
    if (level) return true;
  }
  return false;
}

/**
 * How high the sea stands on a tile's cells where a survey has it over 0 m, waves and all (`SeaMends.seas`): metres, 0 elsewhere; null
 * when no such place lies there. What is no higher is water: by those coasts (steep ones) hardly any land is.
 */
export function seasOver(seas: Float64Array, z: number, x: number, y: number): Float32Array | null {
  const n = 2 ** z;
  let out: Float32Array | null = null;
  for (let q = 0; q < seas.length; q += 5) {
    const cell = (v: number, t: number) => Math.min(N, Math.max(0, Math.ceil((v * n - t) * N - 0.5)));
    const i0 = cell(seas[q], x), i1 = cell(seas[q + 2], x), j0 = cell(seas[q + 1], y), j1 = cell(seas[q + 3], y);
    if (i0 >= i1 || j0 >= j1) continue;
    out ??= F32(N * N);
    for (let j = j0; j < j1; j++) for (let i = i0, o = j * N + i; i < i1; i++, o++) out[o] = Math.max(out[o], seas[q + 4] + 0.01);
  }
  return out;
}

// ---- The composer ----

/** Rounded as the tiles are read: a half goes up. */
const whole = (v: number): number => Math.floor(v + 0.5);

/** A tile of whole metres (see above); null when nothing of it could be had. `z`: 1 and finer; `x` within the zoom's columns. */
export function composeTile(z: number, x: number, y: number, parts: TileParts, data: EdgeData): Int16Array | null {
  const n = 2 ** z, k = Math.max(0, z - 8), x8 = x >> k, t8 = (y >> k) * 256 + x8, mends = data.mends, a = usesOld(z, y) || !parts.parent ? parts.old : null;
  const seam = z >= 8 && (x8 === 0 || x8 === 255), island = z >= 8 && !!mends?.islands.has(t8);
  const wanted = trueLand(z, x, y, mends), asToday = wanted && !parts.parent, theirs = wanted && !asToday;
  if (!a && !theirs) return null;
  const out = new Int16Array(N * N);
  const mended = !!a && !!mends && mendsOver(mends, z, x, y);
  // Most tiles of the land: all of it dry, nothing mended, no edge: as it is.
  if (!wanted && a && !mended) {
    let o = 0;
    for (; o < N * N; o++) { const v = a[o]; if (v < 0.5) break; out[o] = whole(v); }
    if (o === N * N) return out;
    // (And with sea in it, but no finer than the zoom the sea floor is read from: its own depth, as it is.)
    if (z < 9 && !(z === 8 && (x8 === 1 || x8 === 254 || byBasin(z, x, y, mends)))) {
      for (; o < N * N; o++) { const v = a[o]; out[o] = v >= 0.5 ? Math.max(1, whole(v)) : v < -0.5 ? Math.min(-1, whole(v)) & ~1 : -1; }
      return out;
    }
  }
  const lat = F64(N), kn = F64(N), ks = F64(N), sin = F64(N), cos = F64(N);
  for (let i = 0; i < N; i++) {
    lat[i] = latOf(y + (i + 0.5) / N, z); kn[i] = ss(lat[i], 59.2, 60.5); ks[i] = ss(-lat[i], 60, 61);
    const lon = ((x + (i + 0.5) / N) / n) * 2 * Math.PI - Math.PI;
    sin[i] = Math.sin(lon); cos[i] = Math.cos(lon);
  }
  // The land first: its height, whole metres (0: not land); and where the old tile lies below the sea (`low`: water or low land).
  const low = new Uint8Array(N * N);
  // (How far Mapterhorn's land stands for the old: all of it, but over 1.3 degrees at 60° N, and over 24 cells beside a tile that keeps the old land.)
  const e = 2 ** k, ownX = F64(N).fill(1), ownY = F64(N).fill(1);
  if (theirs) {
    if (lat[0] > 59.2) { if (!seam && !island) ownY.set(kn); }
    else if (lat[N - 1] > -60 && z >= 8) {
      const y8 = y >> k, side = (dx: number, dy: number) => !trueLand(8, (x8 + dx + 256) % 256, y8 + dy, mends);
      const W = side(-1, 0), E = side(1, 0), No = side(0, -1), So = side(0, 1), X = (x & (e - 1)) * N, Y = (y & (e - 1)) * N;
      const far = (d: number) => Math.min(1, Math.max(0, d / 24));
      for (let i = 0; i < N; i++) {
        const c = i + 0.5;
        ownX[i] = Math.min(W ? far(X + c) : 1, E ? far(e * N - X - c) : 1); ownY[i] = Math.min(No ? far(Y + c) : 1, So ? far(e * N - Y - c) : 1);
      }
    }
  }
  // (Which of the two says where land is: Mapterhorn from the first cell on, though the heights go over: the old tiles have fjords and
  // river mouths filled and a rim of false land along many shores. As the nearer said it, a wall stood across the Geba, D2002.)
  const found = theirs && parts.parent !== 'sea' ? (parts.parent as Heights) : null, P = found && z >= 8 && mends ? bridged(found, mends.seams, z - 1, x >> 1, y >> 1) : found;
  const plates = (P && z >= 8 && mends?.plates.get(t8)) || 0, p0 = (y & 1) * N * 2 * N + (x & 1) * N, gap = theirs && mends ? landsOver(mends, z, x, y) : null, high = P && z >= 8 && mends ? seasOver(mends.seas, z, x, y) : null;
  const south = theirs && lat[N - 1] < -60 ? { land: data.southLand, inner: data.southInner, in: data.coast ? landBy(data.coast, z, x, y) : null } : null;
  let wet = false;
  for (let j = 0, o = 0; j < N; j++) {
    const antarctic = south && lat[j] < -60 ? south : null;
    const inner = antarctic?.inner ? ss(-lat[j], 84.6, 85) : 0, q = antarctic ? farFrom(lat[j], WIDE) : 0, qi = inner > 0 ? farFrom(Math.min(lat[j], -84.41), INNER) : 0;
    for (let i = 0; i < N; i++, o++) {
      const old = a ? a[o] : 0, gone = mended && noLand[o] === 1;
      let h = gone ? -1 : 0;
      if (!theirs) { if (old >= 0.5 && !gone) h = Math.max(1, whole(old)); else if (old < -0.5 && !gone) low[o] = 1; }
      else {
        let m = P ? P[p0 + j * 2 * N + i] : 0;
        if (gap && m < 0.5 && gap[o] > 0.5) m = gap[o];
        if ((high && m <= high[o] && m > 0.5) || (plates && onPlate(P!, p0 + j * 2 * N + i, plates))) m = 0;
        if (antarctic) {
          // Beyond 60° S land is what the outline says; its height Mapterhorn's, else the pole's file; near the pole the inner one's.
          if (antarctic.in ? antarctic.in[o] : m > 0.5) {
            let v = m > 0.5 ? m : antarctic.land ? polar(antarctic.land, q, sin[i], cos[i]) : 1;
            if (inner > 0) v = v * (1 - inner) + polar(antarctic.inner!, qi, sin[i], cos[i]) * inner;
            h = Math.max(1, whole(v));
          }
        } else {
          const own = Math.min(ownX[i], ownY[j]), first = own > 0;
          if (first ? m > 0.5 : old >= 0.5 && !gone) h = Math.max(1, whole(m > 0.5 && old > 0.5 && own < 1 ? old * (1 - own) + m * own : first ? m : old));
          // (Mapterhorn's sea is 0 m to the bit: what it has below that is land, Patagonia's dry basins, 109 m deep.)
          else if ((first ? !!a && m < -0.5 : old < -0.5) && !gone) low[o] = 1;
        }
      }
      out[o] = h;
      if (h < 1) wet = true;
    }
  }
  if (wet && byBasin(z, x, y, mends)) rims(low, out, mends!.inland.has(t8));
  if (wet) seaFloor(z, x, y, a, parts, data, mended, seam, island, low, lat, kn, ks, sin, cos, out);
  // (Without Mapterhorn: the old land as ever, but not under the ice sheets, where the old tiles have the rock beneath them.)
  if (asToday) for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) if (lat[j] < -60 || (lat[j] >= 59 && lat[j] < 84 && greenland(((x + (i + 0.5) / N) / n) * 360 - 180))) out[o] = MISSING;
  return out;
}
const greenland = (lon: number): boolean => lon >= -74 && lon < -10;

/** The sea floor on a tile's cells that are no land (0 in `out`), whole metres, odd where it is water for certain. */
/**
 * Round a dry basin the ground crosses 0 m, and what lies within half a metre of it was water: a dotted blue line round every
 * basin (D2002). Between land and lower land (within four cells of both) it is ground too: `low` 2, two metres down and the
 * coastline's to say. (At the tile's edge one of the two is enough: the other may lie beyond.) `inland`: no sea comes near,
 * and all that lies at 0 m is ground.
 */
function rims(low: Uint8Array, out: Int16Array, inland: boolean): void {
  const R = 4;
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
    if (out[o] !== 0 || low[o] !== 0) continue;
    if (inland) { low[o] = 2; continue; }
    const j0 = Math.max(0, j - R), j1 = Math.min(N - 1, j + R), i0 = Math.max(0, i - R), i1 = Math.min(N - 1, i + R), cut = j1 - j0 < 2 * R || i1 - i0 < 2 * R;
    let land = false, under = false;
    for (let q = j0; q <= j1 && !(land && under); q++) for (let p = i0, r = q * N + i0; p <= i1; p++, r++) if (out[r] >= 1) land = true; else if (low[r] === 1) under = true;
    if (cut ? land || under : land && under) low[o] = 2;
  }
}

function seaFloor(z: number, x: number, y: number, a: Heights | null, parts: TileParts, data: EdgeData, mended: boolean, seam: boolean, island: boolean, low: Uint8Array, lat: Float64Array, kn: Float64Array, ks: Float64Array, sin: Float64Array, cos: Float64Array, out: Int16Array): void {
  const n = 2 ** z, k = Math.max(0, z - 8), x8 = x >> k, beside = z >= 8 && (x8 === 1 || x8 === 254);
  // Zoom 8 knows as much of the sea floor as the finer zooms (made from the same data), without their squares of 0 m by every coast and
  // their cracks of -5,000 m at 90° W and E: from zoom 9 on its floor is taken, smoothly; zoom 7's in the columns by the date line.
  const u = a && (seam ? smooth(z, x, y, z - 7, parts.coarse, fine) : z >= 9 && smooth(z, x, y, z - 8, parts.coarse, fine)) ? fine : null;
  const v = a && beside && smooth(z, x, y, z - 7, parts.coarse, wide) ? wide : null;
  // (The finer zoom's own depth stays over -20 m, where it differs plainly, and round the dry basins; never by islands, where it stands in squares.)
  const keep = island ? 0 : data.mends?.low.has((y >> k) * 256 + x8) ? 1 : -1;
  const goes = F64(N), crack = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const at = x + (i + 0.5) / N;
    if (v) goes[i] = 1 - ss((x8 === 1 ? at - 2 ** k : 255 * 2 ** k - at) * N, 0, 48);
    crack[i] = Math.abs(Math.abs((at / n) * 360 - 180) - 90) < 900 / n / N ? 1 : 0;
  }
  for (let j = 0, o = 0; j < N; j++) {
    const n1 = kn[j], s1 = ks[j], north = n1 > 0 && data.northSea ? data.northSea : null, south = s1 > 0 && data.southSea ? data.southSea : null, q = north || south ? farFrom(lat[j], WIDE) : 0;
    for (let i = 0; i < N; i++, o++) {
      if (out[o] >= 1) continue;
      let s = -1, sure = low[o] === 0;
      if (a) {
        const old = a[o];
        if (seam) { if (u) s = u[o]; else if (old < -0.5) s = old; }
        else if (u) {
          const f = u[o], d = old - f;
          if (crack[i] === 1 && d < -100) { s = f; if (!(f < -0.5)) sure = true; }
          else if (old > -0.5) s = f;
          else {
            const T = 3 + 0.03 * Math.abs(f), near = keep >= 0 ? keep : 1 - ss(-f, 15, 25) * (1 - ss(Math.abs(d), T / 2, T));
            s = f + d * near;
          }
        } else if (old < -0.5) s = old;
        if (v && goes[i] > 0) s = Math.min(s, -1) * (1 - goes[i]) + Math.min(v[o], -1) * goes[i];
        if (mended) { const w = mendWeight[o]; s = Math.min(s, -1) * (1 - w) + mendDepth[o] * w; }
      }
      if (north) s = Math.min(s, -1) * (1 - n1) + polar(north, q, sin[i], cos[i]) * n1;
      if (south) s = Math.min(s, -1) * (1 - s1) + polar(south, q, sin[i], cos[i]) * s1;
      // (A few metres below the sea where its floor lies far deeper is no low land: the old heights dip so beside steep shores, and over false shoals.)
      if (a && a[o] > -10 && s < -25 && keep < 1) sure = true;
      if (low[o] === 2) { out[o] = -2; continue; }
      const depth = Math.min(-1, whole(s));
      out[o] = sure ? depth | 1 : depth & ~1;
    }
  }
}

// ---- Beyond the tiles' last row (85.05°) ----

/** The heights beyond the tiles' last row, for a row of a grid: `lat` its latitude, `sin` and `cos` of its cells' longitudes; into `out` from `o`. In the south the ice, in the north the sea floor. MISSING without the file. */
export function beyondRow(data: EdgeData, lat: number, sin: ArrayLike<number>, cos: ArrayLike<number>, out: Int16Array, o: number): void {
  const south = lat < 0, g = south ? data.southInner : data.northSea, q = south ? farFrom(Math.min(lat, -84.41), INNER) : farFrom(lat, WIDE);
  for (let i = 0; i < sin.length; i++, o++) {
    if (!g) out[o] = MISSING;
    else { const v = whole(polar(g, q, sin[i], cos[i])); out[o] = south ? Math.max(1, v) : Math.min(-1, v) | 1; }
  }
}

// ---- Between a tile's pixels, and by the shore ----

/**
 * How a grid's cell is read between four of the tiles' pixels (`ax`, `ay`: how far east and south of the first): water
 * counts as 0 m beside land, so that the land is to the cell what it was before the sea had its depth; what is no land
 * has the depth of the water around it. `basin`: by a dry basin, where the ground crosses 0 m between land and lower land
 * it is ground there too (elsewhere water, as it always was).
 */
export function between(a: number, b: number, c: number, d: number, ax: number, ay: number, basin = false): number {
  const wa = (1 - ax) * (1 - ay), wb = ax * (1 - ay), wc = (1 - ax) * ay, wd = ax * ay;
  if (a >= 1 && b >= 1 && c >= 1 && d >= 1) return whole(a * wa + b * wb + c * wc + d * wd);
  const odd = (a & b & c & d) & 1;
  if (a < 0 && b < 0 && c < 0 && d < 0 && odd === ((a | b | c | d) & 1)) { const s = Math.min(-1, whole((a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd))); return odd ? s | 1 : s & ~1; }
  return mixed(a, b, c, d, wa, wb, wc, wd, basin);
}
/** The same where land, water and low land meet (apart from `between`, which is called for every cell and must stay small). */
function mixed(a: number, b: number, c: number, d: number, wa: number, wb: number, wc: number, wd: number, basin: boolean): number {
  let h = 0, W = 0, D = 0, s = 0;
  if (a >= 1) h += a * wa; else { if (a === 0 || (a & 1) === 1) W += wa; else h += a * wa; if (a < 0) { D += wa; s += a * wa; } }
  if (b >= 1) h += b * wb; else { if (b === 0 || (b & 1) === 1) W += wb; else h += b * wb; if (b < 0) { D += wb; s += b * wb; } }
  if (c >= 1) h += c * wc; else { if (c === 0 || (c & 1) === 1) W += wc; else h += c * wc; if (c < 0) { D += wc; s += c * wc; } }
  if (d >= 1) h += d * wd; else { if (d === 0 || (d & 1) === 1) W += wd; else h += d * wd; if (d < 0) { D += wd; s += d * wd; } }
  h = whole(h);
  if (h >= 1) return h;
  const depth = D > 0 ? Math.min(-1, whole(s / D)) : -1;
  return W >= 0.5 || (h === 0 && !basin) ? depth | 1 : depth & ~1;
}

/** Cells of the finished grid this wide (metres) and narrower: close in. The coast is then the heights' own (terrain-gl.ts), and lies at 0 m. */
export const CLOSE_CELL = 155;
/** What the cell beside land and the next keep of their depth. */
const SHOAL = [ss(1, 0.5, 3), ss(2, 0.5, 3)];
/** A finished grid is looked through by blocks of 32 x 32 cells first: most hold no shore, and are left at that. */
const BIT = 5, SIDE = 1 << BIT;
/** What each block of a grid holds: land (1), water known as such (2), both, or neither. */
export function blocksOf(data: Int16Array, width: number, height: number): Uint8Array {
  const bw = Math.ceil(width / SIDE), out = new Uint8Array(bw * Math.ceil(height / SIDE));
  for (let j = 0; j < height; j++) for (let b = 0, at = (j >> BIT) * bw, o = j * width; b < bw; b++, at++) {
    const end = Math.min(o + SIDE, (j + 1) * width);
    let f = out[at];
    if (f !== 3) for (let k = o; k < end; k++) { const h = data[k]; f |= h > 0 ? 1 : (h & 1) << 1; }
    out[at] = f; o = end;
  }
  return out;
}
/** The blocks that hold `what` themselves (0: whatever they hold) and lie at most `far` blocks from one that `from` says yes to. */
function blocksNear(blocks: Uint8Array, bw: number, what: number, far: number, from: (b: number) => boolean): Uint8Array {
  const bh = blocks.length / bw, out = new Uint8Array(blocks.length);
  for (let y = 0, b = 0; y < bh; y++) for (let x = 0; x < bw; x++, b++) {
    if (!from(b)) continue;
    for (let q = Math.max(0, y - far); q <= Math.min(bh - 1, y + far); q++) for (let p = Math.max(0, x - far), c = q * bw + p; p <= Math.min(bw - 1, x + far); p++, c++) if ((blocks[c] & what) === what) out[c] = 1;
  }
  return out;
}
/**
 * Close in, of the water known as such the cell beside land has a tenth of its depth and the next two thirds, in place
 * (the shore lies at 0 m), else every shore by deep water has a dark rim. (Wider gave every island a halo.) The rows
 * `from`..`to` − 1, each once (what is land is left as it is, so a part at a time gives the same, and `blocks`,
 * blocksOf the grid, stay true).
 */
export function shoal(data: Int16Array, width: number, height: number, from = 0, to = height, blocks = blocksOf(data, width, height)): void {
  from = Math.max(0, from); to = Math.min(height, to);
  const bw = Math.ceil(width / SIDE), W = width;
  for (let j = from; j < to; j++) for (let bx = 0, by = j >> BIT; bx < bw; bx++) {
    if (!(blocks[by * bw + bx] & 2)) continue;
    // (Land in the block or in one beside it: without, no cell of it has any within two.)
    let land = false;
    for (let q = Math.max(0, by - 1); q <= by + 1 && !land; q++) for (let p = Math.max(0, bx - 1); p <= Math.min(bw - 1, bx + 1); p++) if (blocks[q * bw + p] & 1) land = true;
    if (!land) continue;
    for (let i = bx * SIDE, o = j * W + i, end = Math.min(W, i + SIDE); i < end; i++, o++) {
      const h = data[o];
      if (h >= 0 || (h & 1) === 0) continue;
      // (How near the nearest land is, across corners too: 1, 2, or farther.)
      let near = 0;
      const x0 = Math.max(0, i - 2) - i, x1 = Math.min(W - 1, i + 2) - i;
      for (let q = Math.max(0, j - 2); q <= Math.min(height - 1, j + 2) && near !== 1; q++) for (let p = x0, r = q * W + i + x0; p <= x1; p++, r++) {
        if (data[r] < 1) continue;
        near = 2;
        if (p >= -1 && p <= 1 && q >= j - 1 && q <= j + 1) { near = 1; break; }
      }
      if (near) data[o] = Math.min(-1, whole(h * SHOAL[near - 1])) | 1;
    }
  }
}

/** Cells from land to where the light no longer knows a shore (markShores): from a speck of land, from a coast; it fades over the last so many. Of cells finer than FINE metres so many more. */
const NEAR = { speck: 7, coast: 12, fade: 5 }, FINE = 38;
/**
 * How near the shore is, for the light on the water (terrain-gl.ts, "near"): the floor's rise in the last cells before
 * it is made (shoal) and is not to be lit as its shape. In the heights of a finished grid's texture (`level`, metres as
 * floats, cell for cell its `data`) the water known as such stands three quarters of a metre higher by a shore, then
 * less and less, and only that is no whole number: the depth is the whole number below it. `cell`: how tall a cell is, in metres.
 */
export function markShores(level: Float32Array, data: Int16Array, width: number, height: number, cell = FINE): void {
  // (Distances in fifths of a cell: five to the next one, seven to the one across a corner.)
  const more = Math.min(20, Math.max(1, FINE / cell)), half = Math.round(6 * more), full = 0.25 * (2 * half + 1) ** 2, fade = 5 * more * NEAR.fade;
  // (Only the blocks of water with land within reach are marked, and only what lies within reach of those is worked out.)
  const blocks = blocksOf(data, width, height), bw = Math.ceil(width / SIDE), bh = blocks.length / bw, far = Math.ceil(Math.ceil(NEAR.coast * more) / SIDE);
  const marked = blocksNear(blocks, bw, 2, far, (b) => (blocks[b] & 1) === 1), worked = blocksNear(blocks, bw, 0, far, (b) => marked[b] === 1);
  // (Their runs along each row of blocks: from and to, in cells.)
  const runs: number[][] = [];
  for (let y = 0; y < bh; y++) { const r: number[] = []; for (let x = 0; x < bw; x++) if (worked[y * bw + x]) { if (r.length && r[r.length - 1] === x * SIDE) r[r.length - 1] += SIDE; else r.push(x * SIDE, (x + 1) * SIDE); } if (r.length) r[r.length - 1] = Math.min(width, r[r.length - 1]); runs.push(r); }
  if (!runs.some((r) => r.length)) return;
  const left = new Uint16Array(width * height), under = new Uint16Array(width);
  // (How far each cell of land reaches: by how much land lies within six cells of it, all the way from a quarter up.)
  const row = (j: number, by: number) => { if (j >= 0 && j < height) for (let i = 0, o = j * width; i < width; i++, o++) if (data[o] >= 1) under[i] += by; };
  for (let j = 0, summed = -1; j < height; j++) {
    const r = runs[j >> BIT];
    if (!r.length) continue;
    if (summed === j - 1 && j > 0) { row(j + half, 1); row(j - half - 1, -1); } else { under.fill(0); for (let q = j - half; q <= j + half; q++) row(q, 1); }
    summed = j;
    for (let k = 0; k < r.length; k += 2) {
      let n = 0;
      for (let i = Math.max(0, r[k] - half); i < Math.min(r[k] + half, width); i++) n += under[i];
      for (let i = r[k], o = j * width + i; i < r[k + 1]; i++, o++) {
        if (i + half < width) n += under[i + half];
        if (i > half && i > r[k]) n -= under[i - half - 1];
        if (data[o] >= 1) left[o] = Math.round(5 * more * (NEAR.speck + (NEAR.coast - NEAR.speck) * Math.min(1, n / full)));
      }
    }
  }
  // (What is left of it at each cell of water: down the grid, then up it.)
  for (let j = 0; j < height; j++) for (let r = runs[j >> BIT], k = 0; k < r.length; k += 2) for (let i = r[k], o = j * width + i; i < r[k + 1]; i++, o++) {
    let v = i > 0 ? left[o - 1] - 5 : 0;
    if (j > 0) { const u = o - width; if (left[u] - 5 > v) v = left[u] - 5; if (i > 0 && left[u - 1] - 7 > v) v = left[u - 1] - 7; if (i < width - 1 && left[u + 1] - 7 > v) v = left[u + 1] - 7; }
    if (v > left[o]) left[o] = v;
  }
  for (let j = height - 1; j >= 0; j--) for (let r = runs[j >> BIT], k = r.length - 2; k >= 0; k -= 2) for (let i = r[k + 1] - 1, o = j * width + i; i >= r[k]; i--, o--) {
    let v = i < width - 1 ? left[o + 1] - 5 : 0;
    if (j < height - 1) { const u = o + width; if (left[u] - 5 > v) v = left[u] - 5; if (i > 0 && left[u - 1] - 7 > v) v = left[u - 1] - 7; if (i < width - 1 && left[u + 1] - 7 > v) v = left[u + 1] - 7; }
    if (v > left[o]) left[o] = v;
    const h = data[o];
    if (left[o] > 0 && h < 0 && (h & 1) === 1) level[o] = h + 0.75 * Math.min(1, left[o] / fade);
  }
}

/** The same as half floats hold it, for a graphics chip that has no more (eleven bits: quarters of a metre down to 512 m, halves to 1,024 m): always downward, or a depth would become the next. */
export function coarseMarks(level: Float32Array): void {
  for (let o = 0; o < level.length; o++) {
    const h = level[o], parts = h > -512 ? 4 : h > -1024 ? 2 : 1;
    if (h < 0) level[o] = Math.floor(h * parts) / parts;
  }
}
