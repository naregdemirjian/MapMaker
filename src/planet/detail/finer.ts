// (D369) The land's finer pattern seen from space: what the Earth's photograph has between its 10 km pixels and 2.44 km,
// given to a planet's pictures closer than its whole picture (its region pictures and close-ups).
//
// Two parts, both from the Earth (data/terrain/earth-finer.bin; scripts/build-earth-finer.py):
// - The tie (D368): how the photograph's finer band follows the land's own fine shape (its height within about 12 km,
//   its slope, its curvature), as strongly as the land's 10 km colour, height and latitude say: a rule learned on the
//   Earth's wild land, laid on the planet's own relief. Snowy ridges and dry valley floors come where the planet has
//   them.
// - The rest, by example: the band less the rule, in pieces of 156 km of the Earth's wild land (its rivers, lakes,
//   coasts, fields and towns left out, so no river of the Earth's is laid where the planet has none). Each place of a
//   fixed lattice over the planet (a piece's width square on the ground, every three quarters of it) takes by lot one
//   of the twelve pieces most like it at 10 km (its colour with the fine pattern, the root of its height and how rough
//   that is, its latitude), turned or mirrored by lot, at the strength the Earth's pieces have where the land is like
//   that; the places blend over their overlaps (the squares of their weights summing to one, so the joins are as
//   strong as the pieces).
// The same place of a planet gets the same pattern in every picture, at any size. Nothing on the sea, lakes or near
// the poles. The photograph is the Blue Marble Next Generation (NASA Earth Observatory, about 500 m, here at 2.44 km).
//
// The data ("MMF1", little-endian, zlib-packed): "MMF1", version, pieces n, side P, features (6), strength terms
// (13), rule terms (18), gain, cap (float), nearest K, step S, overlap; the features' scales (6 floats), the
// strength's terms (13), the rule at 2.44 km and at 4.89 km (18 x 3 floats each); each piece's features (n x 6
// floats); then the pieces as three planes: their brightness (n x P x P), and two colour differences at half the
// fineness (n x P/2 x P/2: red less blue, green less the mean of red and blue), each byte the value less the
// Paeth guess from the bytes before it (as PNG's), modulo 256.
import { dirOf, type V3 } from './cube.ts';

/** The Earth's finer pattern: its pieces and rules. */
export interface EarthFiner {
  n: number; P: number; K: number; S: number; OV: number;
  /** How much stronger the rest is laid than the pieces read smoothly give (the Earth test's), and the most strength a place may ask. */
  gain: number; cap: number;
  /** How far apart each feature counts, and the strength's terms (what the land is like to its pieces' log strength). */
  scale: Float32Array; strength: Float32Array;
  /** The rule's terms (the fields x the context, 18, by red green blue) at 2.44 km and at 4.89 km. */
  rule2: Float32Array; rule4: Float32Array;
  /** Each piece's features (6 a piece). */
  feat: Float32Array;
  /** The pieces (red green blue, as the Earth's band: of 255), and at half the fineness (each 2 x 2 pixels' mean). */
  pieces: Int8Array; half: Int8Array;
  /** One over each piece's strength (root mean square). */
  unit: Float32Array;
}

const MAGIC = 'MMF1', NF = 6, NS = 13, NR = 18;

/** Reads the Earth's finer pattern (after inflating). */
export function decodeEarthFiner(bytes: Uint8Array): EarthFiner {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 48 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== MAGIC || v.getUint32(4, true) !== 1) throw new Error('This is not the Earth\'s finer pattern');
  const n = v.getUint32(8, true), P = v.getUint32(12, true);
  if (v.getUint32(16, true) !== NF || v.getUint32(20, true) !== NS || v.getUint32(24, true) !== NR || P % 2 || !n) throw new Error('The Earth\'s finer pattern is of another kind');
  const gain = v.getFloat32(28, true), cap = v.getFloat32(32, true), K = v.getUint32(36, true), S = v.getUint32(40, true), OV = v.getUint32(44, true);
  let o = 48;
  const floats = (k: number) => { const a = new Float32Array(k); for (let i = 0; i < k; i++) a[i] = v.getFloat32(o + 4 * i, true); o += 4 * k; return a; };
  const scale = floats(NF), strength = floats(NS), rule2 = floats(3 * NR), rule4 = floats(3 * NR), feat = floats(n * NF);
  const Q = P / 2, A = P * P, B = Q * Q;
  if (bytes.length !== o + n * (A + 2 * B)) throw new Error('The Earth\'s finer pattern is damaged');
  const plane = (side: number, at: number) => {
    const out = new Int8Array(n * side * side);
    for (let p = 0; p < n; p++) {
      const base = p * side * side;
      for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
        const k = base + y * side + x, a = x ? out[k - 1] : 0, b = y ? out[k - side] : 0, c = x && y ? out[k - side - 1] : 0;
        const g = a + b - c, pa = Math.abs(g - a), pb = Math.abs(g - b), pc = Math.abs(g - c), guess = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        out[k] = ((bytes[at + k] + guess) << 24) >> 24;
      }
    }
    return out;
  };
  const Y = plane(P, o), Co = plane(Q, o + n * A), Cg = plane(Q, o + n * A + n * B);
  const pieces = new Int8Array(3 * n * A), half = new Int8Array(3 * n * B), unit = new Float32Array(n);
  const clamp = (x: number) => Math.max(-127, Math.min(127, Math.round(x)));
  for (let p = 0; p < n; p++) {
    let s2 = 0;
    for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
      const yy = Y[p * A + y * P + x], ch = p * B + (y >> 1) * Q + (x >> 1), co = Co[ch], cg = Cg[ch], s = 2 * yy - (2 / 3) * cg;
      const r = (s + co) / 2, g = yy + (2 / 3) * cg, b = (s - co) / 2, k = 3 * (p * A + y * P + x);
      pieces[k] = clamp(r); pieces[k + 1] = clamp(g); pieces[k + 2] = clamp(b);
      s2 += pieces[k] * pieces[k] + pieces[k + 1] * pieces[k + 1] + pieces[k + 2] * pieces[k + 2];
    }
    unit[p] = 1 / Math.max(0.5, Math.sqrt(s2 / (3 * A)));
    for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) for (let c = 0; c < 3; c++) {
      const a = 3 * (p * A + 2 * y * P + 2 * x) + c;
      half[3 * (p * B + y * Q + x) + c] = clamp((pieces[a] + pieces[a + 3] + pieces[a + 3 * P] + pieces[a + 3 * P + 3]) / 4);
    }
  }
  return { n, P, K, S, OV, gain, cap, scale, strength, rule2, rule4, feat, pieces, half, unit };
}

/** The lattice's fineness: the Earth's band's pixels, 16,384 round the planet (2.44 km on an Earth). */
export const FINER_WIDTH = 16384;
const D2 = 360 / FINER_WIDTH;
/**
 * How a picture of cells `dLat` degrees high takes the rest: from the full pieces (cells up to one and a half of the
 * lattice's), from the pieces at half their fineness (up to three), or not at all (coarser: the whole picture's
 * 10 km pixels hold all it could show).
 */
export const finerKind = (dLat: number): 'full' | 'half' | 'none' => (dLat <= 1.5 * D2 ? 'full' : dLat <= 3 * D2 ? 'half' : 'none');

/**
 * A planet's finer pattern: the Earth's, and what the planet's whole pictures say of each place at 10 km (its
 * colours with the fine pattern, RGBA; its heights; where its ground lays lakes), `width` x `height` (4,096 x 2,048).
 * Its places' pieces are chosen once each and kept.
 */
export interface PlanetFiner {
  earth: EarthFiner; seed: number;
  width: number; height: number;
  colour: Uint8Array; heights: ArrayLike<number>; lakes: Uint8Array | null;
  /** Each place's piece (its number, or -1 where it has no land), turn and strength (with the piece's own unit). */
  places: Map<number, { piece: number; turn: number; strength: number }>;
}

export function planetFiner(earth: EarthFiner, seed: number, colour: { width: number; height: number; pixels: Uint8Array }, heights: ArrayLike<number>, lakes: Uint8Array | null): PlanetFiner {
  if (heights.length !== colour.width * colour.height || (lakes && lakes.length !== heights.length)) throw new Error('The planet\'s pictures are not of one size');
  return { earth, seed, width: colour.width, height: colour.height, colour: colour.pixels, heights, lakes, places: new Map() };
}

/** A whole number from a few (FNV-1a over 32-bit words): the lot drawn for a place. */
function lot(a: number, b: number, c: number): number {
  let h = 2166136261;
  for (const v of [a, b, c]) h = Math.imul(h ^ (v >>> 0), 16777619) >>> 0;
  return h >>> 0;
}

/** The slots of a row of places: how many round the planet, and their step and width in longitude. */
function rowOf(e: EarthFiner, v: number): { n: number; step: number; wide: number; phi: number } {
  const phi = 90 - (v * e.S + e.P / 2) * D2, n = Math.max(1, Math.round((FINER_WIDTH / e.S) * Math.cos((phi * Math.PI) / 180))), step = 360 / n;
  return { n, step, wide: (step * e.P) / e.S, phi };
}

const near = new Int32Array(64), nearD = new Float64Array(64), ctx = new Float64Array(NF), sx = new Float64Array(NS);
/** A place's piece, turn and strength (chosen once: by what the planet is like there at 10 km, and by lot). */
function placeOf(f: PlanetFiner, u: number, v: number): { piece: number; turn: number; strength: number } {
  const key = v * 1048576 + u, had = f.places.get(key);
  if (had) return had;
  const e = f.earth, { step, wide, phi } = rowOf(e, v), W = f.width, H = f.height;
  const west = u * step - 180, north = phi + (e.P * D2) / 2, south = phi - (e.P * D2) / 2;
  const r0 = Math.max(0, Math.floor(((90 - north) / 180) * H)), r1 = Math.min(H - 1, Math.floor(((90 - south) / 180) * H));
  const c0 = Math.floor(((west + 180) / 360) * W), c1 = Math.floor(((west + wide + 180) / 360) * W);
  let n = 0, r = 0, g = 0, b = 0, hs = 0, hs2 = 0;
  for (let y = r0; y <= r1; y++) for (let xx = c0; xx <= c1; xx++) {
    const x = ((xx % W) + W) % W, k = y * W + x, h = f.heights[k];
    if (!(h > 0)) continue;
    const s = Math.sqrt(h);
    n++; r += f.colour[4 * k]; g += f.colour[4 * k + 1]; b += f.colour[4 * k + 2]; hs += s; hs2 += s * s;
  }
  let out = { piece: -1, turn: 0, strength: 0 };
  if (n) {
    const m = hs / n, cosl = Math.cos((phi * Math.PI) / 180);
    ctx[0] = r / n; ctx[1] = g / n; ctx[2] = b / n; ctx[3] = m; ctx[4] = Math.sqrt(Math.max(0, hs2 / n - m * m)); ctx[5] = cosl;
    // The K nearest of the Earth's pieces.
    const K = Math.min(e.K, e.n, 64);
    let have = 0;
    for (let p = 0; p < e.n; p++) {
      let d = 0;
      for (let k = 0; k < NF; k++) { const t = (e.feat[p * NF + k] - ctx[k]) * e.scale[k]; d += t * t; }
      if (have < K) { let i = have++; while (i > 0 && nearD[i - 1] > d) { nearD[i] = nearD[i - 1]; near[i] = near[i - 1]; i--; } nearD[i] = d; near[i] = p; }
      else if (d < nearD[K - 1]) { let i = K - 1; while (i > 0 && nearD[i - 1] > d) { nearD[i] = nearD[i - 1]; near[i] = near[i - 1]; i--; } nearD[i] = d; near[i] = p; }
    }
    const h = lot(f.seed, u, v), piece = near[h % have];
    // The strength the Earth's pieces have where the land is like this.
    const R = ctx[0] / 64, G = ctx[1] / 64, B = ctx[2] / 64, HS = ctx[3] / 30, ro = ctx[4];
    sx[0] = 1; sx[1] = R; sx[2] = G; sx[3] = B; sx[4] = HS; sx[5] = ro; sx[6] = cosl; sx[7] = R * R; sx[8] = G * G; sx[9] = B * B; sx[10] = ro * ro; sx[11] = ro * HS; sx[12] = (ctx[0] - ctx[2]) / 64;
    let l = 0;
    for (let k = 0; k < NS; k++) l += e.strength[k] * sx[k];
    out = { piece, turn: (h >>> 8) & 7, strength: Math.min(e.cap, Math.exp(l)) * e.unit[piece] * e.gain };
  }
  f.places.set(key, out);
  return out;
}

/** The ramp of a place's weight across it (`t` from 0 to P): rising over the overlap at each side. */
const ramp = (t: number, P: number, OV: number) => Math.max(0, Math.min(1, t / OV, (P - t) / OV));

/**
 * The rest (the pattern by example) at a place, added into `out` (red green blue): from the full pieces, or (`half`)
 * from the pieces at half the fineness, for pictures of about 4.9 km. Nothing poleward of 80 degrees (less from 72).
 */
export function finerRest(f: PlanetFiner, lon: number, lat: number, half: boolean, out: number[]): void {
  const one = new Float32Array(3);
  finerRestRow(f, lat, lon - 0.5, 1, 1, half, null, 0, one, 0);
  out[0] += one[0]; out[1] += one[1]; out[2] += one[2];
}

/**
 * The rest along a row of cells (latitude `lat`; longitudes `west + (i + 0.5) * dLon`, i < `count`), added into `out`
 * (3 a cell, from cell `o`) where `want` is set (from cell `w0`; null: everywhere). A place's pattern is the same in
 * every row and picture that has it.
 */
export function finerRestRow(f: PlanetFiner, lat: number, west: number, dLon: number, count: number, half: boolean, want: Uint8Array | null, w0: number, out: Float32Array, o: number): void {
  const e = f.earth, P = e.P, S = e.S, OV = e.OV, fade = Math.max(0, Math.min(1, (80 - Math.abs(lat)) / 8));
  if (!(fade > 0)) return;
  const y = (90 - lat) / D2, Q = half ? P / 2 : P, src = half ? e.half : e.pieces, by = half ? 0.5 : 1, QQ = Q * Q;
  // The rows of places over this latitude (two at most), and the two places of each last used.
  const vs: { v: number; n: number; step: number; wide: number; wy: number; cy: number; u: number[]; pl: ({ piece: number; turn: number; strength: number } | null)[] }[] = [];
  for (let v = Math.max(0, Math.floor((y - P) / S) + 1); v <= Math.floor(y / S); v++) {
    const py = y - v * S;
    if (py < 0 || py >= P) continue;
    const row = rowOf(e, v), wy = ramp(py, P, OV);
    if (wy > 0) vs.push({ v, n: row.n, step: row.step, wide: row.wide, wy, cy: py * by - 0.5, u: [NaN, NaN], pl: [null, null] });
  }
  if (!vs.length) return;
  for (let i = 0; i < count; i++) {
    if (want && !want[w0 + i]) continue;
    let x = west + (i + 0.5) * dLon + 180;
    x -= 360 * Math.floor(x / 360);
    let r = 0, g = 0, b = 0, wq = 0;
    for (const V of vs) {
      for (let u = Math.floor((x - V.wide) / V.step) + 1; u <= Math.floor(x / V.step); u++) {
        const px = ((x - u * V.step) / V.wide) * P;
        if (px < 0 || px >= P) continue;
        const w = V.wy * ramp(px, P, OV);
        if (!(w > 0)) continue;
        const um = ((u % V.n) + V.n) % V.n;
        let pl = V.u[0] === um ? V.pl[0] : V.u[1] === um ? V.pl[1] : null;
        if (!pl) { pl = placeOf(f, um, V.v); V.u[1] = V.u[0]; V.pl[1] = V.pl[0]; V.u[0] = um; V.pl[0] = pl; }
        // (A place with no land at 10 km lays nothing and counts for nothing.)
        if (pl.piece < 0) continue;
        wq += w * w;
        // Where in the piece (its pixels' middles), as it is turned and mirrored.
        let cx = px * by - 0.5, cy = V.cy;
        if (pl.turn & 2) cy = Q - 1 - cy;
        if (pl.turn & 1) cx = Q - 1 - cx;
        if (pl.turn & 4) { const t = cx; cx = cy; cy = t; }
        cx = Math.max(0, Math.min(Q - 1, cx)); cy = Math.max(0, Math.min(Q - 1, cy));
        const x0 = Math.min(Q - 2, Math.floor(cx)), y0 = Math.min(Q - 2, Math.floor(cy)), tx = cx - x0, ty = cy - y0;
        const k = 3 * (pl.piece * QQ + y0 * Q + x0), s = w * pl.strength, a = (1 - tx) * (1 - ty) * s, bb = tx * (1 - ty) * s, c = (1 - tx) * ty * s, d = tx * ty * s;
        r += a * src[k] + bb * src[k + 3] + c * src[k + 3 * Q] + d * src[k + 3 * Q + 3];
        g += a * src[k + 1] + bb * src[k + 4] + c * src[k + 3 * Q + 1] + d * src[k + 3 * Q + 4];
        b += a * src[k + 2] + bb * src[k + 5] + c * src[k + 3 * Q + 2] + d * src[k + 3 * Q + 5];
      }
    }
    if (!(wq > 0)) continue;
    const kk = fade / Math.sqrt(wq), at = 3 * (o + i);
    out[at] += r * kk; out[at + 1] += g * kk; out[at + 2] += b * kk;
  }
}

/** Whether the planet's ground lays a lake at a place (its whole picture's pixel there). */
export function finerLake(f: PlanetFiner, lon: number, lat: number): boolean {
  if (!f.lakes) return false;
  const W = f.width, H = f.height, x = ((Math.floor(((lon + 180) / 360) * W) % W) + W) % W, y = Math.max(0, Math.min(H - 1, Math.floor(((90 - lat) / 180) * H)));
  return f.lakes[y * W + x] === 1;
}

/** A box mean `n` cells wide (odd) each way, the edge's own value beyond the edges (running sums). */
function boxMean(a: Float32Array, W: number, H: number, n: number): Float32Array {
  const r = n >> 1, t = new Float32Array(W * H), o = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const row = y * W;
    let s = 0;
    for (let d = -r; d <= r; d++) s += a[row + Math.max(0, Math.min(W - 1, d))];
    for (let x = 0; x < W; x++) { t[row + x] = s / n; s += a[row + Math.min(W - 1, x + r + 1)] - a[row + Math.max(0, x - r)]; }
  }
  // (The columns' sums kept side by side, a row at a time.)
  const s = new Float64Array(W);
  for (let d = -r; d <= r; d++) { const row = Math.max(0, Math.min(H - 1, d)) * W; for (let x = 0; x < W; x++) s[x] += t[row + x]; }
  for (let y = 0; y < H; y++) {
    const row = y * W, add = Math.min(H - 1, y + r + 1) * W, cut = Math.max(0, y - r) * W;
    for (let x = 0; x < W; x++) { o[row + x] = s[x] / n; s[x] += t[add + x] - t[cut + x]; }
  }
  return o;
}

/** A grid in longitude and latitude from its north-west corner (cells `dLon` x `dLat` degrees). */
export interface FinerGrid { west: number; north: number; dLon: number; dLat: number; width: number; height: number }

/**
 * The tie: the rule laid on a grid of the planet's heights (whole metres, the grid's cells about the relief's): red,
 * green and blue to add at each cell (3 a cell). The rule at 2.44 km for cells under 3.5 km, else at 4.89 km.
 */
export function finerRule(f: PlanetFiner, g: FinerGrid, heights: ArrayLike<number>, radiusKm: number): Float32Array {
  const { width: W, height: H } = g, R = radiusKm * 1000, rad = Math.PI / 180, cellKm = g.dLat * rad * radiusKm;
  const fine = cellKm < 3.5, rule = fine ? f.earth.rule2 : f.earth.rule4, n = fine ? 5 : 3, N = W * H;
  const hz = new Float32Array(N), hs = new Float32Array(N), sl = new Float32Array(N), lap = new Float32Array(N);
  for (let k = 0; k < N; k++) { hz[k] = Math.max(0, heights[k]); hs[k] = Math.sqrt(hz[k]); }
  const dy = g.dLat * rad * R;
  for (let y = 0; y < H; y++) {
    const lat = g.north - (y + 0.5) * g.dLat, dx = g.dLon * rad * R * Math.max(0.05, Math.cos(lat * rad));
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      // (As numpy's gradient: the middle difference inside, one-sided at the edges.)
      const gx = W < 2 ? 0 : x === 0 ? (hz[k + 1] - hz[k]) / dx : x === W - 1 ? (hz[k] - hz[k - 1]) / dx : (hz[k + 1] - hz[k - 1]) / (2 * dx);
      const gy = H < 2 ? 0 : y === 0 ? (hz[k + W] - hz[k]) / dy : y === H - 1 ? (hz[k] - hz[k - W]) / dy : (hz[k + W] - hz[k - W]) / (2 * dy);
      sl[k] = Math.sqrt(Math.sqrt(gx * gx + gy * gy));
      lap[k] = x > 0 && y > 0 && x < W - 1 && y < H - 1 ? (hz[k - W] + hz[k + W] + hz[k - 1] + hz[k + 1] - 4 * hz[k]) / 1000 : 0;
    }
  }
  const mhs = boxMean(hs, W, H, n), msl = boxMean(sl, W, H, n), mlap = boxMean(lap, W, H, n), out = new Float32Array(3 * N);
  // The planet's 10 km colour read smoothly (as colourAt): its columns once for the grid, its rows once a row.
  const W4 = f.width, H4 = f.height, px = f.colour, c0 = new Int32Array(W), c1 = new Int32Array(W), ct = new Float64Array(W);
  for (let x = 0; x < W; x++) {
    let xx = (((g.west + (x + 0.5) * g.dLon + 180) / 360) * W4 - 0.5) % W4;
    xx = (xx + W4) % W4;
    const x0 = Math.floor(xx);
    c0[x] = 4 * x0; c1[x] = 4 * ((x0 + 1) % W4); ct[x] = xx - x0;
  }
  const fld = [0, 0, 0], cx = [1, 0, 0, 0, 0, 0];
  for (let y = 0; y < H; y++) {
    const lat = g.north - (y + 0.5) * g.dLat, cosl = Math.cos(lat * rad), yy = Math.max(0, Math.min(H4 - 1, ((90 - lat) / 180) * H4 - 0.5));
    const y0 = Math.min(H4 - 2, Math.floor(yy)), ty = yy - y0, r0 = 4 * y0 * W4, r1 = r0 + 4 * W4;
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (!(heights[k] > 0)) continue;
      const lf = lap[k] - mlap[k];
      fld[0] = hs[k] - mhs[k]; fld[1] = (sl[k] - msl[k]) * 10; fld[2] = Math.sign(lf) * Math.sqrt(Math.abs(lf));
      const a0 = r0 + c0[x], a1 = r0 + c1[x], b0 = r1 + c0[x], b1 = r1 + c1[x], tx = ct[x];
      for (let ch = 0; ch < 3; ch++) cx[1 + ch] = ((px[a0 + ch] * (1 - tx) + px[a1 + ch] * tx) * (1 - ty) + (px[b0 + ch] * (1 - tx) + px[b1 + ch] * tx) * ty) / 64;
      cx[4] = hs[k] / 30; cx[5] = cosl;
      let r = 0, gg = 0, b = 0;
      for (let a = 0; a < 3; a++) for (let j = 0; j < 6; j++) {
        const t = fld[a] * cx[j], i = 3 * (a * 6 + j);
        r += t * rule[i]; gg += t * rule[i + 1]; b += t * rule[i + 2];
      }
      out[3 * k] = r; out[3 * k + 1] = gg; out[3 * k + 2] = b;
    }
  }
  return out;
}

/**
 * The tie for a region at the relief's own fineness (for pictures finer than it, the close-ups): the rule on a grid of
 * cells as the relief's (`cellM`, metres; `heightAt` the relief's height at a direction) over the region and a little
 * round it, read smoothly at any place of it (`gridAdd`).
 */
export function finerRuleOver(f: PlanetFiner, heightAt: (p: V3) => number, radiusKm: number, r: { west: number; south: number; east: number; north: number }, cellM: number): { grid: FinerGrid; rgb: Float32Array } {
  const R = radiusKm * 1000, midLat = (r.south + r.north) / 2, cos = Math.max(0.05, Math.cos((midLat * Math.PI) / 180));
  const dLat = (cellM / R) * (180 / Math.PI), dLon = dLat / cos, pad = 4;
  const west = r.west - pad * dLon, north = Math.min(90, r.north + pad * dLat);
  const width = Math.max(1, Math.ceil((r.east + pad * dLon - west) / dLon)), height = Math.max(1, Math.ceil((north - Math.max(-90, r.south - pad * dLat)) / dLat));
  const h = new Float32Array(width * height), p: V3 = [0, 0, 0];
  for (let j = 0; j < height; j++) {
    const lat = Math.max(-90, Math.min(90, north - (j + 0.5) * dLat));
    for (let i = 0; i < width; i++) { dirOf(west + (i + 0.5) * dLon, lat, p); h[j * width + i] = heightAt(p); }
  }
  const grid = { west, north, dLon, dLat, width, height };
  return { grid, rgb: finerRule(f, grid, h, radiusKm) };
}

/** A grid of red green blue (3 a cell) read smoothly at a place, into `out` (added). */
export function gridAdd(g: FinerGrid, rgb: Float32Array, lon: number, lat: number, out: number[]): void {
  let dx = lon - g.west;
  dx -= 360 * Math.floor(dx / 360);
  const x = dx / g.dLon - 0.5, y = (g.north - lat) / g.dLat - 0.5, W = g.width, H = g.height;
  const x0 = Math.max(0, Math.min(W - 1, Math.floor(x))), y0 = Math.max(0, Math.min(H - 1, Math.floor(y))), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
  const tx = Math.max(0, Math.min(1, x - x0)), ty = Math.max(0, Math.min(1, y - y0));
  for (let c = 0; c < 3; c++) {
    const a = rgb[3 * (y0 * W + x0) + c], b = rgb[3 * (y0 * W + x1) + c], cc = rgb[3 * (y1 * W + x0) + c], d = rgb[3 * (y1 * W + x1) + c];
    out[c] += (a * (1 - tx) + b * tx) * (1 - ty) + (cc * (1 - tx) + d * tx) * ty;
  }
}
