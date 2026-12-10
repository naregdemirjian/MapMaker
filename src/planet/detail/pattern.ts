// (D352) The fine pattern of the land seen from space, learned from the Earth's photograph by example (the planet
// realism blueprint's third layer of colour, 4.5; proved in D351).
//
// What the rules for a planet's colours give is smooth within a kind of land: the grain of a photograph has causes the
// engine lacks (D348, D349). So the Earth's own grain is kept (`EarthPattern`: what the photograph has under about
// 90 km that our rules' colours for the Earth lack, on wild land only, with what each patch of 240 km is like), and
// for each patch of a planet the Earth's patches most like it are looked up (by our own colours there, the land's
// height, its roughness, its shape within the patch at 60 km, the share of land, the latitude). One is chosen among
// the nearest by how well it fits what is already laid, with a little lot, and its pattern is laid. What is laid is
// made fine once more: no mean over about 90 km is changed, so the kinds of land, the climate's belts, coasts, ice
// and sea are as the planet's history made them. The same planet gets the same pattern every time.
//
// The photograph is Sentinel-2 cloudless 2016 by EOX (CC BY 4.0), as the app's Earth (terrain/photo.ts).
//
// All of it works on the whole planet's picture (longitude and latitude, 4,096 x 2,048: about 10 km a pixel on an
// Earth), which is how fine the Earth's photograph in the app is.
import { random } from '../../terrain/planet.ts';

/**
 * The settings: a patch's side and overlap (pixels); how many of the Earth's nearest patches are weighed; the box
 * (pixels each way) and how many times its mean is taken, under which the pattern is "fine" (three times a box of
 * 2: nearly a bell's mean over about 90 km; one box of 4 left ripples of its own width in the pattern); the least
 * share of land for a patch; how far the laid pattern's strength may be brought back up to the Earth's; what a patch
 * already used nearby costs; how many times its usual strength a speck of the photograph may have; how far a patch
 * is laid off the strict rows and columns; and whether the joins are as strong as the patches (1) or their mean (0).
 */
export const PATTERN = { patch: 24, overlap: 6, nearest: 12, fine: 2, passes: 3, minLand: 0.15, gainMost: 1.6, again: 100, clamp: 3, jitter: 2, even: 1 };
/** What a patch is like, in numbers: its mean colour (3), height, roughness, share of land, latitude, and its shape in 4 x 4 parts. */
export const FEATURES = 23;

/** The Earth's fine pattern and what its patches of wild land are like (data/terrain/earth-pattern.bin; scripts/build-earth-pattern.ts). */
export interface EarthPattern {
  width: number; height: number;
  /** The pattern's usual strength on wild land (root mean square, of 255). */
  rms: number;
  /** The pattern, red green blue for each pixel (of 255; 0 off wild land). */
  res: Int8Array;
  /** The patches: each one's top row and left column, and its features. */
  n: number; pos: Uint16Array; feat: Float32Array;
}

/**
 * The mean over a box of `r` pixels each way: round the world from east to west, the edge's own value beyond the poles.
 * `t` holds the rows' means on the way (not `a` or `o`); `o` is written last and may be `a` itself (D370).
 */
export function box(a: Float32Array, W: number, H: number, r: number, t: Float32Array = new Float32Array(W * H), o: Float32Array = new Float32Array(W * H)): Float32Array {
  const n = 2 * r + 1;
  for (let y = 0; y < H; y++) {
    const row = y * W; let s = 0;
    for (let d = -r; d <= r; d++) s += a[row + ((d + W) % W)];
    for (let x = 0; x < W; x++) { t[row + x] = s / n; s += a[row + ((x + r + 1) % W)] - a[row + ((x - r + W) % W)]; }
  }
  // (D370) Down the columns 64 at a time, each with its own sum, added in the same order as one column at a time: the
  // same means to the last bit, read along the rows as they lie in memory (in less than half the time one column took).
  const B = 64, sums = new Float64Array(B);
  for (let x0 = 0; x0 < W; x0 += B) {
    const nb = Math.min(B, W - x0);
    sums.fill(0);
    for (let d = -r; d <= r; d++) { const at = Math.max(0, Math.min(H - 1, d)) * W + x0; for (let b = 0; b < nb; b++) sums[b] += t[at + b]; }
    for (let y = 0; y < H; y++) {
      const at = y * W + x0, add = Math.min(H - 1, y + r + 1) * W + x0, sub = Math.max(0, y - r) * W + x0;
      for (let b = 0; b < nb; b++) { o[at + b] = sums[b] / n; sums[b] += t[add + b] - t[sub + b]; }
    }
  }
  return o;
}

/** The box mean taken `PATTERN.passes` times (three: nearly a bell's, without a box's ripples). */
export function soft(a: Float32Array, W: number, H: number, r: number): Float32Array {
  // (D370) All its passes in the same two pictures (six before, two a pass): the same means in a third of the memory.
  const t = new Float32Array(W * H), o = box(a, W, H, r, t);
  for (let k = 1; k < PATTERN.passes; k++) box(o, W, H, r, t, o);
  return o;
}

/** What of `a` is fine on land: less its mean over the land within the box (`lw`: the land's share in the box). 0 off land. */
export function fineOf(a: Float32Array, land: Uint8Array, lw: Float32Array, W: number, H: number, r: number): Float32Array {
  const m = new Float32Array(W * H);
  for (let k = 0; k < m.length; k++) m[k] = land[k] ? a[k] : 0;
  const b = soft(m, W, H, r);
  for (let k = 0; k < m.length; k++) m[k] = land[k] ? a[k] - b[k] / Math.max(lw[k], 1e-3) : 0;
  return m;
}

/** A world's picture as the pattern reads it: its colours' planes, its land, the land's share in the fine box, and the fine part of its heights' square root. */
export interface PatternWorld { W: number; H: number; col: [Float32Array, Float32Array, Float32Array]; land: Uint8Array; lw: Float32Array; high: Float32Array; hf: Float32Array }

/** Reads a world for the pattern: `colour` with `stride` bytes a pixel (red, green, blue first), heights in metres (land above 0). */
export function patternWorld(colour: Uint8Array, stride: number, heights: ArrayLike<number>, W: number, H: number): PatternWorld {
  const n = W * H, land = new Uint8Array(n), high = new Float32Array(n), root = new Float32Array(n), lf = new Float32Array(n);
  const col: [Float32Array, Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let k = 0; k < n; k++) {
    const h = heights[k];
    if (h > 0) { land[k] = 1; lf[k] = 1; high[k] = h; root[k] = Math.sqrt(h); }
    col[0][k] = colour[stride * k]; col[1][k] = colour[stride * k + 1]; col[2][k] = colour[stride * k + 2];
  }
  const lw = soft(lf, W, H, PATTERN.fine);
  return { W, H, col, land, lw, high, hf: fineOf(root, land, lw, W, H, PATTERN.fine) };
}

/**
 * What the patch with its top row `j` and left column `i` is like, written to `out` from `at`; false (nothing
 * written) where it has too little land. Columns run on round the world.
 */
export function patchFeatures(w: PatternWorld, j: number, i: number, out: Float32Array, at: number): boolean {
  const P = PATTERN.patch, { W, H } = w, q = P / 4;
  let n = 0, r = 0, g = 0, b = 0, hs = 0, s1 = 0, s2 = 0;
  for (let k = 0; k < 16; k++) out[at + 7 + k] = 0;
  for (let y = 0; y < P; y++) {
    const row = (j + y) * W, part = 4 * Math.floor(y / q);
    for (let x = 0; x < P; x++) {
      const k = row + ((i + x) % W);
      if (!w.land[k]) continue;
      n++; r += w.col[0][k]; g += w.col[1][k]; b += w.col[2][k]; hs += w.high[k];
      const v = w.hf[k]; s1 += v; s2 += v * v; out[at + 7 + part + Math.floor(x / q)] += v;
    }
  }
  if (n < PATTERN.minLand * P * P) return false;
  out[at] = r / n / 12; out[at + 1] = g / n / 12; out[at + 2] = b / n / 12;
  out[at + 3] = Math.sqrt(hs / n) / 6;
  out[at + 4] = Math.sqrt(Math.max(0, s2 / n - (s1 / n) ** 2)) / 1.5;
  out[at + 5] = (n / (P * P)) * 6;
  out[at + 6] = Math.cos(((90 - ((j + P / 2) / H) * 180) * Math.PI) / 180) * 10;
  for (let k = 0; k < 16; k++) out[at + 7 + k] /= q * q * 2.5;
  return true;
}

/** The rows and columns at which a planet's patches are laid: every `patch - overlap` pixels, the last row at the bottom edge. */
function steps(W: number, H: number): { rows: number[]; cols: number[] } {
  const P = PATTERN.patch, st = P - PATTERN.overlap, rows: number[] = [], cols: number[] = [];
  for (let j = 0; j + P <= H; j += st) rows.push(j);
  if (rows[rows.length - 1] + P < H) rows.push(H - P);
  for (let i = 0; i < W; i += st) cols.push(i);
  return { rows, cols };
}

/**
 * The fine pattern for a planet's picture: red, green and blue to add to each pixel of its land (of 255; 0 off land).
 * `colour`: its ground's whole picture (`stride` bytes a pixel), `heights`: its heights' (metres, the same size as
 * the Earth's pattern), `seed`: the planet's own number for the lot, `none`: pixels left without (its lakes).
 */
export function finePattern(colour: Uint8Array, stride: number, heights: ArrayLike<number>, earth: EarthPattern, seed: number, none?: Uint8Array | null): Int8Array {
  const W = earth.width, H = earth.height, P = PATTERN.patch, OV = PATTERN.overlap, K = PATTERN.nearest, F = FEATURES, R = PATTERN.fine;
  const w = patternWorld(colour, stride, heights, W, H), rng = random(seed);
  const acc = [new Float32Array(W * H), new Float32Array(W * H), new Float32Array(W * H)], wsum = new Float32Array(W * H), wsq = new Float32Array(W * H);
  const ramp = new Float32Array(P);
  for (let k = 0; k < P; k++) ramp[k] = Math.min(1, (k + 0.5) / OV, (P - k - 0.5) / OV);
  // The Earth's patches by where they lie (every `stepE` pixels), to count those used near one another.
  let stepE = 0;
  for (let k = 1; k < earth.n && !stepE; k++) if (earth.pos[2 * k] === earth.pos[0]) stepE = earth.pos[2 * k + 1] - earth.pos[1];
  stepE = Math.max(1, stepE);
  const rowsE = Math.floor(H / stepE) + 1, colsE = Math.floor(W / stepE) + 1, used = new Uint16Array(rowsE * colsE), reach = Math.max(0, Math.ceil(P / 2 / stepE) - 1);
  const f = new Float32Array(F), best = new Int32Array(K), bestD = new Float64Array(K), { rows, cols } = steps(W, H);
  // (Each patch a little off its place in the rows and columns, by lot: laid in a strict grid, the joins show as one.)
  const J = Math.min(PATTERN.jitter, Math.floor(OV / 2) - 1), off = () => (J > 0 ? Math.round((2 * rng() - 1) * J) : 0);
  for (const j0 of rows) for (const i0 of cols) {
    const j = Math.max(0, Math.min(H - P, j0 + off())), i = (i0 + off() + W) % W;
    if (!patchFeatures(w, j, i, f, 0)) continue;
    // The K nearest of the Earth's patches (each left as soon as it is further than the furthest kept).
    let kept = 0;
    for (let e = 0; e < earth.n; e++) {
      const far = kept < K ? Infinity : bestD[K - 1], o = e * F;
      let d = 0;
      for (let k = 0; k < F && d < far; k++) { const v = earth.feat[o + k] - f[k]; d += v * v; }
      if (d >= far) continue;
      let at = kept < K ? kept++ : K - 1;
      while (at > 0 && bestD[at - 1] > d) { bestD[at] = bestD[at - 1]; best[at] = best[at - 1]; at--; }
      bestD[at] = d; best[at] = e;
    }
    if (!kept) continue;
    // Of those, the one whose pattern agrees best with what is already laid here, with a little lot; less so one
    // used already, itself or its neighbours on the Earth (the same marks twice show).
    let pick = best[0], cost0 = Infinity;
    for (let q = 0; q < kept; q++) {
      const e = best[q], ej = earth.pos[2 * e], ei = earth.pos[2 * e + 1];
      let sum = 0, n = 0;
      for (let y = 0; y < P; y++) {
        const row = (j + y) * W, rowE = (ej + y) * W + ei;
        for (let x = 0; x < P; x++) {
          const k = row + ((i + x) % W), ws = wsum[k];
          if (!(ws > 0)) continue;
          const kE = 3 * (rowE + x);
          for (let c = 0; c < 3; c++) { const v = earth.res[kE + c] - acc[c][k] / ws; sum += v * v; }
          n++;
        }
      }
      const cost = (n ? sum / n : 0) * (0.8 + 0.4 * rng()) + PATTERN.again * used[Math.round(ej / stepE) * colsE + Math.round(ei / stepE)];
      if (cost < cost0) { cost0 = cost; pick = e; }
    }
    const ej = earth.pos[2 * pick], ei = earth.pos[2 * pick + 1], er = Math.round(ej / stepE), ec = Math.round(ei / stepE);
    for (let a = Math.max(0, er - reach); a <= Math.min(rowsE - 1, er + reach); a++) for (let b = Math.max(0, ec - reach); b <= Math.min(colsE - 1, ec + reach); b++) used[a * colsE + b]++;
    for (let y = 0; y < P; y++) {
      const row = (j + y) * W, rowE = (ej + y) * W + ei;
      for (let x = 0; x < P; x++) {
        const k = row + ((i + x) % W), kE = 3 * (rowE + x), wt = ramp[y] * ramp[x];
        acc[0][k] += wt * earth.res[kE]; acc[1][k] += wt * earth.res[kE + 1]; acc[2][k] += wt * earth.res[kE + 2];
        wsum[k] += wt; wsq[k] += wt * wt;
      }
    }
  }
  // What is laid, on land, made fine once more (no mean over the box changed), and its strength brought back to the
  // Earth's (laying patches over one another weakens it).
  const out = new Int8Array(3 * W * H), planes: Float32Array[] = [];
  let s2 = 0, n = 0;
  for (let c = 0; c < 3; c++) {
    const a = acc[c];
    // (Where two patches are laid over one another their mean is weaker than either: divided by the root of the
    // weights' squares, the pattern is as strong in the joins as within a patch, and no grid of smoother bands shows.)
    for (let k = 0; k < a.length; k++) a[k] = w.land[k] && wsum[k] > 0 ? a[k] / (PATTERN.even ? Math.sqrt(wsq[k]) : wsum[k]) : 0;
    const fine = fineOf(a, w.land, w.lw, W, H, R);
    for (let k = 0; k < fine.length; k++) if (w.land[k] && wsum[k] > 0) { s2 += fine[k] * fine[k]; n++; }
    planes.push(fine);
  }
  const laid = Math.sqrt(s2 / Math.max(1, n)), gain = laid > 0 ? Math.min(PATTERN.gainMost, earth.rms / laid) : 0;
  for (let c = 0; c < 3; c++) { const a = planes[c]; for (let k = 0; k < a.length; k++) out[3 * k + c] = none && none[k] ? 0 : Math.max(-127, Math.min(127, Math.round(gain * a[k]))); }
  return out;
}

/**
 * The Earth's pattern from its pictures (for scripts/build-earth-pattern.ts): `photo` and `ours` (our rules' colours
 * for the Earth) with 3 bytes a pixel, the Earth's heights, and where its land is wild (no farmland, no towns).
 * Patches every `step` pixels, wild for nine tenths of their land, north of Antarctica.
 */
export function earthPattern(photo: Uint8Array, ours: Uint8Array, heights: ArrayLike<number>, wild: Uint8Array, W: number, H: number, step = 6): EarthPattern {
  const P = PATTERN.patch, R = PATTERN.fine, wp = patternWorld(photo, 3, heights, W, H), wo = patternWorld(ours, 3, heights, W, H), n = W * H;
  const res = new Float32Array(3 * n);
  let s2 = 0, cnt = 0;
  for (let c = 0; c < 3; c++) {
    const a = fineOf(wp.col[c], wp.land, wp.lw, W, H, R), b = fineOf(wo.col[c], wo.land, wo.lw, W, H, R);
    for (let k = 0; k < n; k++) if (wild[k] && wp.land[k]) { const v = a[k] - b[k]; res[3 * k + c] = v; s2 += v * v; cnt++; }
  }
  // (Specks far from their surroundings are snow, salt, water or cloud in the photograph, not the land's own pattern:
  // held to `clamp` times the pattern's usual strength.)
  const rms = Math.sqrt(s2 / Math.max(1, cnt)), most = PATTERN.clamp * rms, out = new Int8Array(3 * n);
  s2 = 0;
  for (let k = 0; k < n; k++) {
    const lum = Math.abs(res[3 * k] + res[3 * k + 1] + res[3 * k + 2]) / 3, by = lum > most ? most / lum : 1;
    for (let c = 0; c < 3; c++) { const v = Math.max(-127, Math.min(127, Math.round(res[3 * k + c] * by))); out[3 * k + c] = v; s2 += v * v; }
  }
  const pos: number[] = [], feat: number[] = [], f = new Float32Array(FEATURES);
  for (let j = 0; j + P <= H; j += step) {
    if (j + P / 2 > (H * 150) / 180) break;
    for (let i = 0; i + P <= W; i += step) {
      if (!patchFeatures(wo, j, i, f, 0)) continue;
      let land = 0, wl = 0;
      for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const k = (j + y) * W + i + x; if (wo.land[k]) { land++; if (wild[k]) wl++; } }
      if (wl < 0.9 * land) continue;
      pos.push(j, i); for (let k = 0; k < FEATURES; k++) feat.push(Math.max(-32768, Math.min(32767, Math.round(f[k] * KEPT))) / KEPT);
    }
  }
  return { width: W, height: H, rms: Math.sqrt(s2 / Math.max(1, cnt)), res: out, n: pos.length / 2, pos: Uint16Array.from(pos), feat: Float32Array.from(feat) };
}

const MAGIC = 0x3150_4d4d; // "MMP1"
/** The patches' features are kept as whole parts of this many (two bytes each). */
const KEPT = 1000;
/** The Earth's pattern as bytes (before deflating): a header, the patches' places and features, the pattern. */
export function encodeEarthPattern(e: EarthPattern): Uint8Array {
  const head = 24, nf = e.feat.length, bytes = new Uint8Array(head + 4 * e.n + 2 * nf + e.res.length), v = new DataView(bytes.buffer);
  v.setUint32(0, MAGIC, true); v.setUint32(4, e.width, true); v.setUint32(8, e.height, true); v.setUint32(12, e.n, true); v.setUint32(16, FEATURES, true); v.setFloat32(20, e.rms, true);
  for (let k = 0; k < 2 * e.n; k++) v.setUint16(head + 2 * k, e.pos[k], true);
  for (let k = 0; k < nf; k++) v.setInt16(head + 4 * e.n + 2 * k, Math.max(-32768, Math.min(32767, Math.round(e.feat[k] * KEPT))), true);
  bytes.set(new Uint8Array(e.res.buffer, e.res.byteOffset, e.res.length), head + 4 * e.n + 2 * nf);
  return bytes;
}
/** Reads the Earth's pattern back (after inflating). */
export function decodeEarthPattern(bytes: Uint8Array): EarthPattern {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), head = 24;
  if (bytes.length < head || v.getUint32(0, true) !== MAGIC || v.getUint32(16, true) !== FEATURES) throw new Error('This is not the Earth\'s fine pattern');
  const width = v.getUint32(4, true), height = v.getUint32(8, true), n = v.getUint32(12, true), nf = n * FEATURES;
  if (bytes.length !== head + 4 * n + 2 * nf + 3 * width * height) throw new Error('The Earth\'s fine pattern is damaged');
  const pos = new Uint16Array(2 * n), feat = new Float32Array(nf);
  for (let k = 0; k < 2 * n; k++) pos[k] = v.getUint16(head + 2 * k, true);
  for (let k = 0; k < nf; k++) feat[k] = v.getInt16(head + 4 * n + 2 * k, true) / KEPT;
  const at = head + 4 * n + 2 * nf;
  return { width, height, rms: v.getFloat32(20, true), n, pos, feat, res: new Int8Array(bytes.buffer.slice(bytes.byteOffset + at, bytes.byteOffset + at + 3 * width * height)) };
}
