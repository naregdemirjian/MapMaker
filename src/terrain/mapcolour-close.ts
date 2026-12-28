// Satellite colours close in (Map Studio, D4004): the land's colour from the fine heights. From afar the Earth's
// finished picture is drawn (D4003). Where the map has finer heights (D101), each of their cells is coloured here by
// the same rule (src/terrain/mapcolour.ts) from its parts on the shipped cells of 4.9 km (the open land's colour, the
// woods' colour and share, the plants' density, the snow line) and from the cell's own height and slope: woods end at
// the tree line and keep to the slopes, then mountain meadow, bare rock, lasting snow above the snow line; and over it
// the glaciers and ice sheets as they are mapped (D2001, ice.ts). Only what the heights and the data say: no grain, no texture.
import type { DetailGrid } from './detail.ts';
import { edgeTone, landColour, moistureOf, snowCover, warmTone, EDGE_DRAWN } from './mapcolour.ts';
import { landTable, smoothLift, CLIMATE_N, TABLE_N } from './mapcolour-climate.ts';
import { EXAGGERATION, RICH_RELIEF } from './look.ts';
import { iceAlone, iceFar, iceOn, iceTone } from './ice.ts';

/** The rule's parts over a region, on cells of `d` degrees from its north-west corner (bytes, row by row). */
export interface LandPatch {
  west: number; north: number; d: number; width: number; height: number;
  /** The open land's colour and the woods' colour (three bytes a cell). */
  open: Uint8Array; woods: Uint8Array;
  /** The woods' share, the lasting ice's share (of the far picture's data; close in `glaciers`), the plants' density (0 to 255), and the snow line (25 m a step). */
  share: Uint8Array; ice: Uint8Array; plants: Uint8Array; snowLine: Uint8Array;
  /** (D4007) The woods' share on finer cells from the same corner, where there is one: used in place of `share`. */
  fine?: { d: number; width: number; height: number; data: Uint8Array };
  /**
   * (D2001) The ice as it is mapped, on finer cells from the same corner, where there is any: its share, two cells
   * across and four down for each of this many cells of `d` degrees; how bare it lies, one across and two down.
   */
  glaciers?: { d: number; width: number; height: number; share: Uint8Array; bare: Uint8Array };
  /** (D2001) The mapped ice alone is wanted (the other parts left empty), for the looks that colour the land by its height: its tone, its share in the alpha. */
  alone?: boolean;
  /** (D4009) An invented planet's patch: its own climate on these cells, in place of the Earth's parts above (left empty). */
  climate?: ClimateCells;
}
/**
 * (D4009) An invented planet's climate on a patch's cells (mapcolour-climate.ts): for each, ten numbers: the bare
 * ground as drawn where it is warm and where it is cold (red, green, blue, 0 to 1, each), the year's mean temperature
 * at sea level (°C), the year's rain (mm), the tree line and the snow line (m). What grows at a cell follows from them
 * at the cell's own height; the tree line and the snow line are the planet's own, not the Earth's tables.
 */
export interface ClimateCells {
  data: Float32Array;
  /** How fast it gets colder with height (K a metre), the metres in a degree on the planet, whether anything grows on it. */
  lapse: number; metresPerDegree: number; plants: boolean;
  /** (D4017) How far its air carries water all over it, 0 to 1 (mapcolour.ts, wetAir). */
  wet: number;
  /** Where its sea lies frozen (0 to 255, a picture of the whole planet), for the colours' alpha (D279); none: no sea freezes. */
  frozen: { width: number; height: number; data: Uint8Array } | null;
}

const ss = (x: number, lo: number, hi: number): number => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
const TREE_LAT = [0, 20, 30, 40, 46, 60, 68, 72, 90], TREE_M = [3600, 3900, 3900, 3000, 2150, 900, 350, 0, 0];
/** The Earth's tree line by latitude (degrees), metres. */
export function treeLine(lat: number): number {
  const a = Math.abs(lat);
  for (let i = 1; i < TREE_LAT.length; i++) if (a <= TREE_LAT[i]) return TREE_M[i - 1] + ((TREE_M[i] - TREE_M[i - 1]) * (a - TREE_LAT[i - 1])) / (TREE_LAT[i] - TREE_LAT[i - 1]);
  return 0;
}

/** (D2001) Antarctica's bare rock (nothing grows there: the ground is the data's own open colour, darker where it is thin). */
const POLAR_ROCK = [0x6f / 255, 0x65 / 255, 0x57 / 255];

/** A patch made `n` times finer, smoothly (cubic B-spline: no creases, no overshoot). */
export function finerPatch(p: LandPatch, n: number): LandPatch {
  if (n <= 1) return p;
  const upOf = <A extends Uint8Array | Float32Array>(src: A, ch: number, pw: number, ph: number, n: number): A => {
    const W = pw * n, H = ph * n, bytes = src instanceof Uint8Array;
    const mid = new Float32Array(W * ph * ch), out = (bytes ? new Uint8Array(W * H * ch) : new Float32Array(W * H * ch)) as A;
    const taps = (size: number, k: number): [Int32Array, Float32Array] => {
      const at = new Int32Array(size * n * 4), w = new Float32Array(size * n * 4);
      for (let x = 0; x < size * n; x++) {
        const u = (x + 0.5) / n - 0.5, i = Math.floor(u), t = u - i;
        const ws = [((1 - t) ** 3) / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
        for (let q = 0; q < 4; q++) { at[4 * x + q] = Math.min(size - 1, Math.max(0, i - 1 + q)) * k; w[4 * x + q] = ws[q]; }
      }
      return [at, w];
    };
    const [ax, wx] = taps(pw, ch), [ay, wy] = taps(ph, W * ch);
    for (let y = 0; y < ph; y++) for (let x = 0; x < W; x++) for (let c = 0; c < ch; c++) {
      const r = y * pw * ch + c;
      mid[(y * W + x) * ch + c] = src[r + ax[4 * x]] * wx[4 * x] + src[r + ax[4 * x + 1]] * wx[4 * x + 1] + src[r + ax[4 * x + 2]] * wx[4 * x + 2] + src[r + ax[4 * x + 3]] * wx[4 * x + 3];
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W * ch; x++) {
      const v = mid[ay[4 * y] + x] * wy[4 * y] + mid[ay[4 * y + 1] + x] * wy[4 * y + 1] + mid[ay[4 * y + 2] + x] * wy[4 * y + 2] + mid[ay[4 * y + 3] + x] * wy[4 * y + 3];
      out[y * W * ch + x] = bytes ? Math.round(v) : v;
    }
    return out;
  };
  const W = p.width * n, H = p.height * n, up = (src: Uint8Array, ch: number) => upOf(src, ch, p.width, p.height, n);
  // (The finer woods are finer already: made finer only where the grid's cells are much finer still.)
  const f = p.fine, m = n >= 3 ? 2 : 1;
  // (D4009) A planet's climate: its cells alone.
  if (p.climate) return { ...p, d: p.d / n, width: W, height: H, climate: { ...p.climate, data: upOf(p.climate.data, CLIMATE_N, p.width, p.height, n) } };
  return { west: p.west, north: p.north, d: p.d / n, width: W, height: H, open: up(p.open, 3), woods: up(p.woods, 3), share: up(p.share, 1), ice: up(p.ice, 1), plants: up(p.plants, 1), snowLine: up(p.snowLine, 1),
    ...(f ? { fine: m === 1 ? f : { d: f.d / m, width: f.width * m, height: f.height * m, data: upOf(f.data, 1, f.width, f.height, m) } } : {}), ...(p.glaciers ? { glaciers: p.glaciers } : {}) };
}

/** How many times finer a patch is worth making for a grid: to the grid's own cells, four times at most, the whole kept small. */
export function finerFor(p: LandPatch, g: { dLon: number }): number {
  let n = Math.min(4, Math.max(1, Math.round(p.d / g.dLon)));
  while (n > 1 && p.width * p.height * n * n > 3e6) n--;
  return n;
}

/** (D2001) A height as the Earth's land sees it: water known as such (an odd number below 0, edge-tiles.ts) lies at 0 m, whatever its depth, else every shore would be a cliff. */
const dry = (h: number): number => (h < 0 && (h & 1) === 1 ? 0 : h);
/** Heights with that done (in place). */
export function dryHeights<A extends { length: number; [i: number]: number }>(data: A): A {
  for (let i = 0; i < data.length; i++) { const h = data[i]; if (h < 0 && (h & 1) === 1) data[i] = 0; }
  return data;
}

/**
 * (D2001) The cells around a place and their weights, into `at` and `w` from `o` (`taps` of them): the smooth curve
 * through the cells' own values (Catmull-Rom); where the place is `s` cells wide, the mean of it over that width.
 */
const partsOf = (s: number) => Math.max(1, Math.ceil(s - 0.1)), tapsFor = (s: number) => { const m = partsOf(s); return m > 1 ? 4 + m : 4; };
function tapsAt(u: number, s: number, size: number, at: Int32Array, w: Float32Array, o: number): void {
  const m = partsOf(s), taps = tapsFor(s), first = Math.floor(u - (s * (m - 1)) / (2 * m)) - 1;
  for (let q = 0; q < taps; q++) { at[o + q] = Math.min(size - 1, Math.max(0, first + q)); w[o + q] = 0; }
  for (let k = 0; k < m; k++) {
    const v = u + (s * (2 * k + 1 - m)) / (2 * m), i = Math.floor(v), t = v - i, b = Math.min(taps - 4, Math.max(0, i - 1 - first));
    w[o + b] += (0.5 * (-t * t * t + 2 * t * t - t)) / m; w[o + b + 1] += (0.5 * (3 * t * t * t - 5 * t * t + 2)) / m;
    w[o + b + 2] += (0.5 * (-3 * t * t * t + 4 * t * t + t)) / m; w[o + b + 3] += (0.5 * (t * t * t - t * t)) / m;
  }
}

/**
 * (D2001) The mapped ice along a grid's rows: `row(lat)` reads one into `share` and `bare` (0 to 1 for each of the
 * grid's cells) and says whether there is any along it. `on(share, slope, lat)`: how far a cell is ice; where a cell of
 * the grid holds several of the ice's, more and more by the share itself, as from afar (small glaciers stay, faintly).
 */
export interface IceRows { share: Float32Array; bare: Float32Array; row: (lat: number) => boolean; on: (share: number, slope: number, lat: number) => number }
export function iceRows(g: { width: number; west: number; dLon: number; dLat: number }, patch: LandPatch): IceRows | null {
  const gl = patch.glaciers;
  if (!gl) return null;
  const W = g.width, share = new Float32Array(W), bare = new Float32Array(W), sw = 2 * gl.width, sh = 4 * gl.height, bh = 2 * gl.height, cw = gl.d / 2, ch = gl.d / 4;
  const wideX = g.dLon / cw, wideY = g.dLat / ch, soft = ss(Math.max(wideX, wideY), 1.25, 3), nx = tapsFor(wideX), ny = tapsFor(wideY);
  const xAt = new Int32Array(nx * W), xW = new Float32Array(nx * W), yAt = new Int32Array(ny), yW = new Float32Array(ny), line = new Float32Array(sw), bline = new Float32Array(gl.width), bAt = new Int32Array(W), bF = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    const from = (((g.west + (x + 0.5) * g.dLon - patch.west) % 360) + 360) % 360, u = Math.min(gl.width - 1, Math.max(0, from / gl.d - 0.5));
    tapsAt(from / cw - 0.5, wideX, sw, xAt, xW, nx * x);
    bAt[x] = Math.min(Math.max(0, gl.width - 2), Math.floor(u)); bF[x] = gl.width > 1 ? u - bAt[x] : 0;
  }
  // (Rows of the ice's cells with next to none in them: most of the land's.)
  const some = new Uint8Array(sh);
  for (let j = 0, k = 0; j < sh; j++) for (let end = k + sw; k < end; k++) if (gl.share[k] > 3) { some[j] = 1; k = end - 1; }
  const row = (lat: number): boolean => {
    const v = patch.north - lat;
    tapsAt(v / ch - 0.5, wideY, sh, yAt, yW, 0);
    if (!yAt.some((j) => some[j])) return false;
    line.fill(0);
    for (let q = 0; q < ny; q++) { const w = yW[q] / 255; if (w !== 0 && some[yAt[q]]) for (let x = 0, k = yAt[q] * sw; x < sw; x++, k++) line[x] += gl.share[k] * w; }
    const b = Math.min(bh - 1, Math.max(0, (2 * v) / gl.d - 0.5)), b0 = Math.min(Math.max(0, bh - 2), Math.floor(b)) * gl.width, b1 = Math.min((bh - 1) * gl.width, b0 + gl.width), f = b - b0 / gl.width;
    for (let x = 0; x < gl.width; x++) bline[x] = (gl.bare[b0 + x] * (1 - f) + gl.bare[b1 + x] * f) / 255;
    for (let x = 0, k = 0; x < W; x++) {
      let t = 0;
      for (let q = 0; q < nx; q++, k++) t += line[xAt[k]] * xW[k];
      share[x] = t < 0 ? 0 : t > 1 ? 1 : t;
      bare[x] = bline[bAt[x]] * (1 - bF[x]) + bline[Math.min(gl.width - 1, bAt[x] + 1)] * bF[x];
    }
    return true;
  };
  const on = (share: number, slope: number, lat: number): number => { const near = iceOn(share, slope); return soft > 0 ? near + (iceFar(share, lat) - near) * soft : near; };
  return { share, bare, row, on };
}

const DEG = 180 / Math.PI, M_PER_DEG = 111320;
/** (D2001) Whether a cell of a row (`r0`; the rows north and south of it) or one beside it is water known as such (dryHeights): no wall that sheds ice, so that an ice cliff is white to its edge. */
const byWater = (d: ArrayLike<number>, W: number, x: number, r0: number, rn: number, rs: number): boolean => d[r0 + x] === 0 || d[r0 + Math.min(W - 1, x + 1)] === 0 || d[r0 + Math.max(0, x - 1)] === 0 || d[rn + x] === 0 || d[rs + x] === 0;
/**
 * (D2001) As gridColourer, but the mapped ice alone: its tone (where there is none too, so that nothing dark is blended
 * in along its edge), and in the alpha how far each cell is ice.
 */
function iceColourer(g: DetailGrid, patch: LandPatch, above = 0, below = 0): { out: Uint8Array; rows: (y0: number, y1: number) => void } {
  const W = g.width, H = g.height - above - below, d = g.data, out = new Uint8Array(4 * W * H), ice = iceRows(g, patch), tone = [0, 0, 0], north0 = g.north - above * g.dLat, dy2 = 2 * g.dLat * M_PER_DEG;
  const rows = (ya: number, yb: number) => {
    for (let y = Math.max(0, ya); y < Math.min(H, yb); y++) {
      const lat = north0 - (y + 0.5) * g.dLat, icy = ice !== null && ice.row(lat), dx2 = 2 * g.dLon * M_PER_DEG * Math.max(0.05, Math.cos(lat / DEG));
      const r0 = (y + above) * W, rn = Math.max(0, y + above - 1) * W, rs = Math.min(g.height - 1, y + above + 1) * W;
      if (!icy) iceTone(0, tone);
      for (let x = 0, o = 4 * y * W; x < W; x++, o += 4) {
        const share = icy ? ice!.share[x] : 0;
        if (icy) iceTone(ice!.bare[x], tone);
        for (let k = 0; k < 3; k++) out[o + k] = Math.round(255 * tone[k]);
        if (share <= 0) continue;
        const sx = (d[r0 + Math.min(W - 1, x + 1)] - d[r0 + Math.max(0, x - 1)]) / dx2, sy = (d[rn + x] - d[rs + x]) / dy2;
        out[o + 3] = Math.round(255 * ice!.on(share, d[r0 + x] < -20 || byWater(d, W, x, r0, rn, rs) ? 0 : Math.atan(Math.sqrt(sx * sx + sy * sy)) * DEG, lat));
      }
    }
  };
  return { out, rows };
}
/**
 * (D4015) A simulated planet's bare ground by its slope, over its mean tone (red, green, blue): on the flattest ground
 * and on the steepest, evenly between on the slope's logarithm. Measured on the Earth's bare ground in this look (its
 * slope over 10 km): from 1 in 2,000 to 1 in 20 it darkens by 8 steps of lightness and loses a quarter of its yellow.
 */
const FLAT_TONE = [1.06, 1.05, 1.04], STEEP_TONE = [0.88, 0.902, 0.928], FLATTEST = Math.log10(5e-4), STEEPEST = Math.log10(0.05);
/** Slopes read on cells `m` times as large are gentler by `m` to this power (so one measure of a slope serves at every zoom). */
const SLOPE_SCALE = 0.35;
/** (D4015) A simulated planet's heights seen broadly: their means over blocks of `b` cells (its snow's hollows are read from them). */
export interface BroadHeights { b: number; w: number; h: number; mean: Float32Array }
function broadOf(g: DetailGrid, b = 4): BroadHeights {
  const w = Math.ceil(g.width / b), h = Math.ceil(g.height / b), mean = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x1 = Math.min(g.width, (i + 1) * b), y1 = Math.min(g.height, (j + 1) * b);
    let t = 0;
    for (let y = j * b; y < y1; y++) for (let x = i * b, k = y * g.width + x; x < x1; x++, k++) t += g.data[k];
    mean[j * w + i] = t / ((x1 - i * b) * (y1 - j * b));
  }
  return { b, w, h, mean };
}
/** How rugged the land is around: the mean slope (degrees) over blocks of `B` cells of a grid, smoothed once; and, for a planet's own rule (`broad`), its heights seen broadly. */
export interface Ruggedness { B: number; bw: number; bh: number; mean: Float32Array; broad?: BroadHeights }
export function ruggednessOf(g: DetailGrid, mPerDeg = M_PER_DEG, broad = false): Ruggedness {
  // (D2001: the Earth's water known as such at 0 m; a planet's heights as they are.)
  const at = broad ? (i: number) => g.data[i] : (i: number) => dry(g.data[i]);
  const B = 24, bw = Math.max(1, Math.ceil(g.width / B)), bh = Math.max(1, Math.ceil(g.height / B)), sum = new Float32Array(bw * bh), num = new Float32Array(bw * bh);
  const dy = g.dLat * mPerDeg;
  for (let y = 1; y < g.height - 1; y += 6) {
    const dx = g.dLon * mPerDeg * Math.max(0.05, Math.cos((g.north - (y + 0.5) * g.dLat) / DEG));
    for (let x = 1; x < g.width - 1; x += 6) {
      const i = y * g.width + x, sx = (at(i + 1) - at(i - 1)) / (2 * dx), sy = (at(i - g.width) - at(i + g.width)) / (2 * dy);
      const b = Math.floor(y / B) * bw + Math.floor(x / B);
      sum[b] += Math.atan(Math.sqrt(sx * sx + sy * sy)) * DEG; num[b]++;
    }
  }
  for (let b = 0; b < sum.length; b++) sum[b] = num[b] ? sum[b] / num[b] : 0;
  const mean = new Float32Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    let t = 0, n = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < bw && yy < bh) { t += sum[yy * bw + xx]; n++; } }
    mean[y * bw + x] = t / n;
  }
  return { B, bw, bh, mean, ...(broad ? { broad: broadOf(g) } : {}) };
}

/**
 * What colours a grid's rows: made once, then called for runs of rows (so that the work can be done in slices). For a
 * band of a larger grid (the work shared among workers): `g` is the band with a row more above and below where the
 * grid goes on (`above`, `below`: 0 or 1), `rug` the whole grid's ruggedness and `row0` the band's first row in it;
 * the rows asked for and written are the band's own, without those extra rows. (D2001) The Earth's heights with the
 * water known as such at 0 m (dryHeights).
 */
export function gridColourer(g: DetailGrid, patch: LandPatch, rug: Ruggedness = ruggednessOf(g, patch.climate?.metresPerDegree, !!patch.climate), row0 = 0, above = 0, below = 0): { out: Uint8Array; rows: (y0: number, y1: number) => void } {
  const W = g.width, H = g.height - above - below, d = g.data, out = new Uint8Array(4 * W * H);
  // (D4009) An invented planet: its own climate's cells, its own size, and what grows by warmth and moisture.
  const cl = patch.climate ?? null, mPerDeg = cl ? cl.metresPerDegree : M_PER_DEG, lapse = cl ? cl.lapse : 0, tab = cl ? landTable() : null, td = tab ? tab.data : null, cd = cl ? cl.data : null;
  const dy = g.dLat * mPerDeg, pw = patch.width, ph = patch.height, north0 = g.north - above * g.dLat;
  // (D4015) A planet's slopes as its cells would have them at 10 km (bare ground's tone) and at 100 m (walls).
  const to10 = cl ? (dy / 10000) ** SLOPE_SCALE : 1, to100 = cl ? Math.max(1, (dy / 100) ** SLOPE_SCALE) : 1;
  // (D4015) A planet's snow in the hollows, two blocks each way: the heights seen broadly along this row, and north and south of it.
  const br = cl && rug.broad ? rug.broad : null, reach = br ? 2 * br.b : 0, bN = new Float32Array(br ? br.w : 0), bO = new Float32Array(br ? br.w : 0), bS = new Float32Array(br ? br.w : 0);
  const far = Math.max(1, reach * dy), farK = (EXAGGERATION * Math.max(1 / 6, Math.sqrt((2 * far) / 20000))) / far;
  const broadRow = (v: number, into: Float32Array): void => {
    const t = Math.min(br!.h - 1, Math.max(0, v / br!.b - 0.5)), a = Math.floor(t), b = Math.min(br!.h - 1, a + 1), f = t - a;
    for (let i = 0; i < br!.w; i++) into[i] = br!.mean[a * br!.w + i] * (1 - f) + br!.mean[b * br!.w + i] * f;
  };
  const broadAt = (l: Float32Array, u: number): number => { const t = Math.min(l.length - 1, Math.max(0, u / br!.b - 0.5)), a = Math.floor(t); return l[a] + (l[Math.min(l.length - 1, a + 1)] - l[a]) * (t - a); };
  // (Where its sea lies frozen, for the colours' alpha: each column's place in that picture.)
  const fz = cl ? cl.frozen : null, fzA = new Int32Array(fz ? W : 0), fzB = new Int32Array(fz ? W : 0), fzF = new Float32Array(fz ? W : 0);
  if (fz) for (let x = 0; x < W; x++) {
    const u = ((g.west + (x + 0.5) * g.dLon + 180) / 360) * fz.width - 0.5, i = Math.floor(u);
    fzA[x] = ((i % fz.width) + fz.width) % fz.width; fzB[x] = (((i + 1) % fz.width) + fz.width) % fz.width; fzF[x] = u - i;
  }
  const open = [0, 0, 0], woods = [0, 0, 0], line = new Float32Array(pw * 10), rugRow = new Float32Array(W);
  // (D4015) How far a planet's land is a mountain range, cut up by valleys (1), not smooth high ground (0): by its mean
  // slope, which in ranges is steeper the finer the cells are and on smooth ground is not.
  const rangeRow = new Float32Array(cl ? W : 0), rangeTo = 7 * Math.min(2, (600 / dy) ** SLOPE_SCALE);
  // (Each cell's place in the patch, the same for every row.)
  const pxAt = new Int32Array(W), pxF = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    const u = Math.min(pw - 1, Math.max(0, ((((g.west + (x + 0.5) * g.dLon - patch.west) % 360) + 360) % 360) / patch.d - 0.5));
    pxAt[x] = Math.min(pw - 2 < 0 ? 0 : pw - 2, Math.floor(u)); pxF[x] = pw > 1 ? u - pxAt[x] : 0;
  }
  // (D4007) The finer woods' cells, where the patch has them.
  const fine = patch.fine, fw = fine?.width ?? 0, fh = fine?.height ?? 0, fAt = new Int32Array(fine ? W : 0), fF = new Float32Array(fine ? W : 0), fline = new Float32Array(fw);
  if (fine) for (let x = 0; x < W; x++) {
    const u = Math.min(fw - 1, Math.max(0, ((((g.west + (x + 0.5) * g.dLon - patch.west) % 360) + 360) % 360) / fine.d - 0.5));
    fAt[x] = Math.min(Math.max(0, fw - 2), Math.floor(u)); fF[x] = fw > 1 ? u - fAt[x] : 0;
  }
  // (D4008) Where the grid's cells are much finer than the woods' data, the woods' edges are made firm: shapes with
  // an edge, not a blur beside sharp mountains.
  const firm = 0.85 * ss((fine ? fine.d : patch.d) / g.dLon, 1, 3);
  // (D2001) The mapped ice; its tone.
  const ice = cl ? null : iceRows(g, patch), tone = [0, 0, 0];
  const layIce = (o: number, a: number, bare: number): void => {
    iceTone(bare, tone);
    for (let k = 0; k < 3; k++) out[o + k] = Math.round(out[o + k] + (255 * tone[k] - out[o + k]) * a);
  };
  const rows = (ya: number, yb: number) => {
    for (let y = Math.max(0, ya); y < Math.min(H, yb); y++) {
      const lat = north0 - (y + 0.5) * g.dLat, dx2 = 2 * g.dLon * mPerDeg * Math.max(0.05, Math.cos(lat / DEG)), tl0 = treeLine(lat), north = lat > 0 ? 1 : -1;
      // The patch's two rows around this one, blended into one line.
      const v = Math.min(ph - 1, Math.max(0, (patch.north - lat) / patch.d - 0.5)), py0 = Math.min(Math.max(0, ph - 2), Math.floor(v)), py1 = Math.min(ph - 1, py0 + 1), fy = ph > 1 ? v - py0 : 0, gy = 1 - fy;
      if (cd) for (let k = 0, a = CLIMATE_N * py0 * pw, b = CLIMATE_N * py1 * pw, n = CLIMATE_N * pw; k < n; k++) line[k] = cd[a + k] * gy + cd[b + k] * fy;
      else for (let x = 0, a = py0 * pw, b = py1 * pw; x < pw; x++, a++, b++) {
        const o = 10 * x;
        line[o] = patch.open[3 * a] * gy + patch.open[3 * b] * fy; line[o + 1] = patch.open[3 * a + 1] * gy + patch.open[3 * b + 1] * fy; line[o + 2] = patch.open[3 * a + 2] * gy + patch.open[3 * b + 2] * fy;
        line[o + 3] = patch.woods[3 * a] * gy + patch.woods[3 * b] * fy; line[o + 4] = patch.woods[3 * a + 1] * gy + patch.woods[3 * b + 1] * fy; line[o + 5] = patch.woods[3 * a + 2] * gy + patch.woods[3 * b + 2] * fy;
        line[o + 6] = patch.share[a] * gy + patch.share[b] * fy; line[o + 7] = patch.plants[a] * gy + patch.plants[b] * fy;
        line[o + 9] = (patch.snowLine[a] * gy + patch.snowLine[b] * fy) * 25;
      }
      if (fine) {
        const fv = Math.min(fh - 1, Math.max(0, (patch.north - lat) / fine.d - 0.5)), f0 = Math.min(Math.max(0, fh - 2), Math.floor(fv)), f1 = Math.min(fh - 1, f0 + 1), ff = fh > 1 ? fv - f0 : 0;
        for (let x = 0, a = f0 * fw, b = f1 * fw; x < fw; x++, a++, b++) fline[x] = fine.data[a] * (1 - ff) + fine.data[b] * ff;
      }
      // How rugged the land is along the row.
      {
        const bv = Math.min(rug.bh - 1, Math.max(0, (row0 + y + 0.5) / rug.B - 0.5)), by0 = Math.floor(bv), by1 = Math.min(rug.bh - 1, by0 + 1), fb = bv - by0;
        for (let x = 0; x < W; x++) {
          const bu = Math.min(rug.bw - 1, Math.max(0, (x + 0.5) / rug.B - 0.5)), bx0 = Math.floor(bu), bx1 = Math.min(rug.bw - 1, bx0 + 1), fx = bu - bx0;
          const mean = (rug.mean[by0 * rug.bw + bx0] * (1 - fx) + rug.mean[by0 * rug.bw + bx1] * fx) * (1 - fb) + (rug.mean[by1 * rug.bw + bx0] * (1 - fx) + rug.mean[by1 * rug.bw + bx1] * fx) * fb;
          rugRow[x] = ss(mean, 1.5, 7);
          if (cl) rangeRow[x] = ss(mean, 1.7, rangeTo);
        }
      }
      const r0 = (y + above) * W, rn = Math.max(0, y + above - 1) * W, rs = Math.min(g.height - 1, y + above + 1) * W;
      // (A planet's frozen sea: this row's place in its picture.)
      let fzRa = 0, fzRb = 0, fzT = 0;
      if (fz) { const fv = Math.min(fz.height - 1, Math.max(0, ((90 - lat) / 180) * fz.height - 0.5)), j = Math.min(Math.max(0, fz.height - 2), Math.floor(fv)); fzRa = j * fz.width; fzRb = Math.min(fz.height - 1, j + 1) * fz.width; fzT = fv - j; }
      let broadRead = false;
      // (D2001) The mapped ice along the row; how far it stands alone there, without the snow line's; and south of 60° S, where nothing grows.
      const icy = ice !== null && ice.row(lat), snowy = cl ? 1 : 1 - iceAlone(lat), polar = !cl && lat < -60;
      for (let x = 0; x < W; x++) {
        const h = d[r0 + x], o = 4 * (y * W + x), p = 10 * pxAt[x], q = p + (pw > 1 ? 10 : 0), f = pxF[x], e = 1 - f;
        let share: number, plants: number, sl = 0, tlc = tl0, rain = 0, moist = 0, atSea = 0;
        if (cl) {
          // (D4009) An invented planet. The cell's own warmth: the climate's at sea level, colder with the cell's height.
          const fall = lapse * (h > 0 ? h : 0), warmth = line[p + 6] * e + line[q + 6] * f - fall, wg = warmTone(warmth);
          open[0] = line[p + 3] * e + line[q + 3] * f; open[1] = line[p + 4] * e + line[q + 4] * f; open[2] = line[p + 5] * e + line[q + 5] * f;
          open[0] += (line[p] * e + line[q] * f - open[0]) * wg; open[1] += (line[p + 1] * e + line[q + 1] * f - open[1]) * wg; open[2] += (line[p + 2] * e + line[q + 2] * f - open[2]) * wg;
          share = 0; plants = 0;
          rain = line[p + 7] * e + line[q + 7] * f; moist = moistureOf(rain, warmth + 0.5 * fall); atSea = warmth + fall;
          // (D4015) Bare ground pale where it is flat, darker the steeper it is, as measured on the Earth's.
          if (h >= -20) {
            const ax = (d[r0 + Math.min(W - 1, x + 1)] - d[r0 + Math.max(0, x - 1)]) / dx2, ay = (d[rn + x] - d[rs + x]) / (2 * dy);
            const st = Math.min(1, Math.max(0, (Math.log10(Math.sqrt(ax * ax + ay * ay) * to10 + 1e-6) - FLATTEST) / (STEEPEST - FLATTEST)));
            for (let k = 0; k < 3; k++) open[k] *= FLAT_TONE[k] + (STEEP_TONE[k] - FLAT_TONE[k]) * st;
          }
          if (cl.plants) {
            // What grows there, by its warmth and by its rain against what the air takes back: read between the table's
            // entries. High up the air takes back less, but only half as much less as the cold alone would say: the
            // sun is the lowland's (with warmth from 20 to 7 °C the share of the sun's heat that evaporates water falls
            // by a quarter, Priestley and Taylor; the far rule's measure, made for warmth by latitude, by a half). So a
            // desert's mountains stay bare, and a dry land's are grass before they are woods.
            const wu = Math.min(tab!.nw - 1.001, Math.max(0, (warmth - tab!.warmth0) * tab!.perDegree)), wi = Math.floor(wu), wf = wu - wi;
            const mu = Math.min(tab!.nm - 1.001, Math.max(0, moist * (tab!.nm - 1))), mi = Math.floor(mu), mf = mu - mi;
            const a = TABLE_N * (mi * tab!.nw + wi), b = a + TABLE_N, c = a + TABLE_N * tab!.nw, dd = c + TABLE_N, w00 = (1 - wf) * (1 - mf), w10 = wf * (1 - mf), w01 = (1 - wf) * mf, w11 = wf * mf;
            share = td![a + 6] * w00 + td![b + 6] * w10 + td![c + 6] * w01 + td![dd + 6] * w11; plants = td![a + 7] * w00 + td![b + 7] * w10 + td![c + 7] * w01 + td![dd + 7] * w11;
            const veg = ss(plants, 0.03, 0.5), rim = edgeTone(plants, wg);
            for (let k = 0; k < 3; k++) {
              open[k] *= 1 + (EDGE_DRAWN[k] - 1) * rim;
              open[k] += (td![a + k] * w00 + td![b + k] * w10 + td![c + k] * w01 + td![dd + k] * w11 - open[k]) * veg;
              woods[k] = td![a + 3 + k] * w00 + td![b + 3 + k] * w10 + td![c + 3 + k] * w01 + td![dd + 3 + k] * w11;
            }
          }
          tlc = line[p + 8] * e + line[q + 8] * f; sl = line[p + 9] * e + line[q + 9] * f;
          out[o + 3] = fz ? (fz.data[fzRa + fzA[x]] * (1 - fzF[x]) + fz.data[fzRa + fzB[x]] * fzF[x]) * (1 - fzT) + (fz.data[fzRb + fzA[x]] * (1 - fzF[x]) + fz.data[fzRb + fzB[x]] * fzF[x]) * fzT + 0.5 : 0;
        } else {
          open[0] = (line[p] * e + line[q] * f) / 255; open[1] = (line[p + 1] * e + line[q + 1] * f) / 255; open[2] = (line[p + 2] * e + line[q + 2] * f) / 255;
          woods[0] = (line[p + 3] * e + line[q + 3] * f) / 255; woods[1] = (line[p + 4] * e + line[q + 4] * f) / 255; woods[2] = (line[p + 5] * e + line[q + 5] * f) / 255;
          const share0 = fine ? (fline[fAt[x]] * (1 - fF[x]) + fline[Math.min(fw - 1, fAt[x] + 1)] * fF[x]) / 255 : (line[p + 6] * e + line[q + 6] * f) / 255;
          share = share0 + firm * (ss(share0, 0.32, 0.68) - share0); plants = (line[p + 7] * e + line[q + 7] * f) / 255;
          out[o + 3] = 255;
        }
        const glacier = icy ? ice!.share[x] : 0;
        if (polar) { share = 0; plants = 0; }
        if (h < -20) { landColour(open, 0, woods, 0, share, plants, 0, 0, 0, 0, out, o, 255); if (glacier > 0) layIce(o, ice!.on(glacier, 0, lat), ice!.bare[x]); continue; }
        if (!cl) sl = line[p + 9] * e + line[q + 9] * f;
        const tl = Math.min(tlc, sl - 600);
        const sx = (d[r0 + Math.min(W - 1, x + 1)] - d[r0 + Math.max(0, x - 1)]) / dx2, sy = (d[rn + x] - d[rs + x]) / (2 * dy);
        const tan = Math.sqrt(sx * sx + sy * sy), r = rugRow[x];
        // (Flat low land far under every line: the open land and the woods by their share, nothing to work out.)
        if (h < tl - 400 && (tan < 0.02 || r === 0) && glacier === 0) { landColour(open, 0, woods, 0, Math.min(0.96, share * (1 - 0.45 * r)), plants, 0, 0, 0, 0, out, o, 255); continue; }
        const slope = Math.atan(tan) * DEG, wall = cl ? Math.atan(tan * to100) * DEG : slope;
        // (A slope that rises to the pole looks at the sun: its lines lie higher; the shady side's lower.)
        const sun = tan > 1e-5 ? Math.min(1, Math.max(-1, (north * sy) / tan)) * Math.min(1, wall / 15) : 0;
        const up = ss(h, tl - 110 + 120 * sun, tl + 110 + 120 * sun);
        // (Woods keep to the slopes, the valley floors open.)
        const woodsA = Math.min(0.96, Math.max(0, share * (1 + r * (0.9 * ss(slope, 3, 14) - 0.45)))) * (1 - up);
        const thin = ss(h, tl + 150, Math.max(tl + 500, sl - 150));
        const rock = Math.max(ss(h, (tl + sl) / 2, sl - 50), ss(slope, 33, 46) * r);
        if (cl) {
          // (D4015) A planet's snow ends at a line on the ground, as sharp as its cells: within the height a cell climbs.
          // In a dry land it lies thin near that line; walls shed it; and where next to nothing falls there is none. Meadow and rock by height only where plants grow
          // below them: a desert's mountains are its own ground, greyer the colder it is, up to the snow.
          const wet = ss(plants, 0.1, 0.4), dry = 1 - ss(moist, 0.15, 0.5), edge = Math.min(160 + 0.06 * dy, Math.max(12, 0.9 * tan * dy)), steep = ss(wall, 33, 46) * r;
          // Snow drifts into the hollows and is blown from the ridges, much in a dry land, little in a wet one (whose crests
          // keep their snow): the line lies lower in the one, higher on the other, by how far the place lies under (over)
          // the mean of what surrounds it.
          const drift = 100 + 400 * dry;
          let hollow = 0, snow = 0;
          if (h > sl - 820 - 0.06 * dy) {
            if (br) {
              if (!broadRead) { const v = row0 + y + 0.5; broadRow(v - reach, bN); broadRow(v, bO); broadRow(v + reach, bS); broadRead = true; }
              hollow = (broadAt(bN, x + 0.5) + broadAt(bS, x + 0.5) + broadAt(bO, x + 0.5 - reach) + broadAt(bO, x + 0.5 + reach)) / 4 - h;
            }
            // (And smooth high ground catches no snow of its own as ranges do: in a dry land its line is that much higher.)
            const at = sl + (1 - rangeRow[x]) * smoothLift(rain, atSea) + 160 * sun - Math.min(drift, Math.max(-drift, (1 + 5 * dry) * hollow));
            snow = ss(h, at - edge, at + edge) * snowCover(rain, cl.wet) * (1 - 0.3 * dry * (1 - ss(h, at, at + 800))) * (1 - 0.9 * ss(wall, 30, 44));
          }
          landColour(open, 0, woods, 0, woodsA, plants, up, thin * wet, Math.max(ss(h, (tl + sl) / 2, sl - 50) * wet, steep), snow, out, o, 255);
          // The Earth's snow has its shapes from the richer relief's soft shadow in the hollows (D359), which a planet's
          // drawing does not have: here the snow alone has it, from the planet's heights, at most as dark as the Earth's
          // and coming on three times as soon (by eye, beside the Himalaya's snow in the app).
          if (hollow > 0 && snow > 0.02) {
            const q = 3 * hollow * farK, dim = 1 - ((1.4 * RICH_RELIEF.hollow * q) / (1 + q)) * snow;
            out[o] = out[o] * dim + 0.5; out[o + 1] = out[o + 1] * dim + 0.5; out[o + 2] = out[o + 2] * dim + 0.5;
          }
          continue;
        }
        const snow = snowy > 0 ? ss(h, sl - 150 + 160 * sun, sl + 170 + 160 * sun) * (1 - 0.9 * ss(slope, 30, 44)) * snowy : 0;
        // (D2001) The mapped ice over all of it, by its tone; the snow line's snow (nearer the equator) joins it.
        const lies = glacier > 0 ? ice!.on(glacier, byWater(d, W, x, r0, rn, rs) ? 0 : slope, lat) : 0;
        if (polar) { const k = 0.35 * thin * (1 - rock); for (let c = 0; c < 3; c++) open[c] += (POLAR_ROCK[c] - open[c]) * k; landColour(open, 0, woods, 0, 0, 0, 0, 0, 0, lies > 0 ? 0 : snow, out, o, 255); }
        else landColour(open, 0, woods, 0, woodsA, plants, up, thin, rock, lies > 0 ? 0 : snow, out, o, 255);
        if (lies > 0) layIce(o, Math.max(lies, snow), ice!.bare[x]);
      }
    }
  };
  return { out, rows };
}

/** A patch's rows `y0` to `y1` alone. */
export function patchRows(p: LandPatch, y0: number, y1: number): LandPatch {
  const a = Math.max(0, y0), b = Math.min(p.height, Math.max(a + 1, y1)), w = p.width;
  if (p.climate) return { ...p, north: p.north - a * p.d, height: b - a, climate: { ...p.climate, data: p.climate.data.slice(CLIMATE_N * a * w, CLIMATE_N * b * w) } };
  return { west: p.west, north: p.north - a * p.d, d: p.d, width: w, height: b - a, open: p.open.slice(3 * a * w, 3 * b * w), woods: p.woods.slice(3 * a * w, 3 * b * w), share: p.share.slice(a * w, b * w), ice: p.ice.slice(a * w, b * w), plants: p.plants.slice(a * w, b * w), snowLine: p.snowLine.slice(a * w, b * w),
    ...(p.fine ? ((f, k) => ({ fine: { d: f.d, width: f.width, height: (b - a) * k, data: f.data.slice(a * k * f.width, b * k * f.width) } }))(p.fine, Math.round(p.fine.height / p.height)) : {}),
    ...(p.alone ? { alone: true } : {}), ...(p.glaciers ? { glaciers: { ...p.glaciers, height: b - a, share: p.glaciers.share.slice(8 * a * w, 8 * b * w), bare: p.glaciers.bare.slice(2 * a * w, 2 * b * w) } } : {}) };
}

/**
 * A band of a grid to colour: its rows `y0` to `y1` (even numbers, but for the grid's last row), with up to `HALO`
 * rows of heights more above and below where the grid goes on (`top`, `bottom` say how many), the patch (not yet made
 * finer: `finer` times), and the whole grid's ruggedness. Plain data, so that it can be handed to a worker.
 */
export interface BandJob {
  width: number; rows: number; top: number; bottom: number; y0: number; data: Float32Array;
  west: number; north: number; dLon: number; dLat: number;
  patch: LandPatch; finer: number; rug: Ruggedness;
  /** The rule worked out for every second cell each way (on the mean heights of four) and spread smoothly: four times quicker. */
  half: boolean;
}
export const HALO = 4;

/** A grid's bands (`n` of them, or fewer), each with what it needs. */
export function bandsOf(g: DetailGrid, patch: LandPatch, n: number, half = g.width * g.height > 1.5e6): BandJob[] {
  // (D2001: the ice alone asks for neither.)
  const rug = patch.alone ? { B: 24, bw: 1, bh: 1, mean: new Float32Array(1) } : ruggednessOf(g, patch.climate?.metresPerDegree, !!patch.climate), finer = patch.alone ? 1 : finerFor(patch, half ? { dLon: g.dLon * 2 } : g), jobs: BandJob[] = [];
  const per = Math.max(64, 2 * Math.ceil(g.height / Math.max(1, n) / 2));
  for (let y0 = 0; y0 < g.height; y0 += per) {
    const y1 = Math.min(g.height, y0 + per), top = Math.min(HALO, y0), bottom = Math.min(HALO, g.height - y1);
    const north = g.north - (y0 - top) * g.dLat, south = g.north - (y1 + bottom) * g.dLat;
    const p0 = Math.floor((patch.north - north) / patch.d) - 3, p1 = Math.ceil((patch.north - south) / patch.d) + 3;
    jobs.push({ width: g.width, rows: y1 - y0, top, bottom, y0, data: new Float32Array(g.data.subarray((y0 - top) * g.width, (y1 + bottom) * g.width)), west: g.west, north, dLon: g.dLon, dLat: g.dLat, patch: patchRows(patch, p0, p1), finer, rug, half });
  }
  return jobs;
}

/** A band's colours (RGBA for its own rows). The same whether a grid is coloured whole or in bands. */
export function bandColours(j: BandJob): Uint8Array {
  const patch = finerPatch(j.patch, j.finer), W = j.width, all = j.top + j.rows + j.bottom;
  if (!j.patch.climate) dryHeights(j.data);
  const whole = { width: W, height: all, data: j.data, west: j.west, north: j.north, dLon: j.dLon, dLat: j.dLat } as unknown as DetailGrid;
  if (!j.half) {
    const a = Math.min(1, j.top), b = Math.min(1, j.bottom);
    const g = a === j.top && b === j.bottom ? whole : { ...whole, height: a + j.rows + b, data: j.data.subarray((j.top - a) * W, (j.top + j.rows + b) * W), north: j.north - (j.top - a) * j.dLat } as unknown as DetailGrid;
    const c = patch.alone ? iceColourer(g, patch, a, b) : gridColourer(g, patch, j.rug, j.y0, a, b);
    c.rows(0, j.rows);
    return c.out;
  }
  // Half the cells each way: the mean heights of four, coloured, then spread back smoothly over the band's own rows.
  const w2 = Math.ceil(W / 2), h2 = Math.ceil(all / 2), d2 = new Float32Array(w2 * h2);
  for (let y = 0; y < h2; y++) {
    const ra = 2 * y * W, rb = Math.min(all - 1, 2 * y + 1) * W;
    for (let x = 0; x < w2; x++) { const xa = 2 * x, xb = Math.min(W - 1, xa + 1); d2[y * w2 + x] = (j.data[ra + xa] + j.data[ra + xb] + j.data[rb + xa] + j.data[rb + xb]) / 4; }
  }
  // (A row of colours more each side of the band's own where there is one, to spread from; a row of heights beyond that for the slopes.)
  const t2 = j.top / 2, own2 = Math.ceil((j.top + j.rows) / 2) - t2, b2 = h2 - t2 - own2, ca = Math.min(1, t2), cb = Math.min(1, b2), sa = Math.min(1, t2 - ca), sb = Math.min(1, b2 - cb);
  const first = t2 - ca - sa, count = sa + ca + own2 + cb + sb;
  const g2 = { width: w2, height: count, data: d2.subarray(first * w2, (first + count) * w2), west: j.west, north: j.north - first * 2 * j.dLat, dLon: 2 * j.dLon, dLat: 2 * j.dLat } as unknown as DetailGrid;
  const rug2: Ruggedness = { ...j.rug, B: j.rug.B / 2, ...(j.rug.broad ? { broad: { ...j.rug.broad, b: j.rug.broad.b / 2 } } : {}) };
  const c = patch.alone ? iceColourer(g2, patch, sa, sb) : gridColourer(g2, patch, rug2, (j.y0 - j.top) / 2 + first + sa, sa, sb);
  const n2 = ca + own2 + cb;
  c.rows(0, n2);
  const out = new Uint8Array(4 * W * j.rows), src = c.out, alpha = !!j.patch.climate || !!patch.alone;
  for (let y = 0; y < j.rows; y++) {
    // (The half grid's row of this row, counted from the first coloured one.)
    const v = Math.min(n2 - 1, Math.max(0, (j.top + y + 0.5) / 2 - 0.5 - (t2 - ca))), v0 = Math.min(Math.max(0, n2 - 2), Math.floor(v)), v1 = Math.min(n2 - 1, v0 + 1), fy = v - v0, gy = 1 - fy;
    for (let x = 0; x < W; x++) {
      const u = Math.min(w2 - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), u0 = Math.min(Math.max(0, w2 - 2), Math.floor(u)), u1 = Math.min(w2 - 1, u0 + 1), fx = u - u0, gx = 1 - fx;
      const a = 4 * (v0 * w2 + u0), b = 4 * (v0 * w2 + u1), e = 4 * (v1 * w2 + u0), f = 4 * (v1 * w2 + u1), o = 4 * (y * W + x);
      out[o] = (src[a] * gx + src[b] * fx) * gy + (src[e] * gx + src[f] * fx) * fy + 0.5;
      out[o + 1] = (src[a + 1] * gx + src[b + 1] * fx) * gy + (src[e + 1] * gx + src[f + 1] * fx) * fy + 0.5;
      out[o + 2] = (src[a + 2] * gx + src[b + 2] * fx) * gy + (src[e + 2] * gx + src[f + 2] * fx) * fy + 0.5;
      out[o + 3] = alpha ? (src[a + 3] * gx + src[b + 3] * fx) * gy + (src[e + 3] * gx + src[f + 3] * fx) * fy + 0.5 : 255;
    }
  }
  return out;
}

/** A whole grid's colours, here and now (exports, tests; the map shares the bands among workers). */
export function gridColours(g: DetailGrid, patch: LandPatch, bands = 1, half?: boolean): Uint8Array {
  const out = new Uint8Array(4 * g.width * g.height);
  for (const j of bandsOf(g, patch, bands, half)) out.set(bandColours(j), 4 * g.width * j.y0);
  return out;
}
