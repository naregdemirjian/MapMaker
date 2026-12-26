// Look 6 of the galaxies (D3009): slow random fields over a galaxy's map, made from waves of every direction (a Fourier
// transform), as the study's kit makes its own (kit3/glx3.grf, powerfield): no grid shows in them, and each has exactly the
// sizes asked for. The lots belong to the waves themselves (galaxy6-lots.ts), so the same field on a coarser map is the
// same field with its finest waves left out.
import { hsh } from './galaxy6-lots.ts';
import { EXT } from './galaxy6-settings.ts';

/** How strong waves are by how many of them fit the map's width (`at`; the field's spread is what these make it); how many at the most are of any account; what they were asked for by (`name`: the same name, the same waves). */
export interface Waves { at: (k: number) => number; most: number; name: string }
/** Brings waves to a spread of 1 (each number of waves k is met 2πk times over). */
const toOne = (w: Waves): Waves => {
  let s = 0;
  for (let k = 1; k <= w.most; k++) s += 2 * Math.PI * k * w.at(k) ** 2;
  const f = 1 / Math.sqrt(s || 1);
  return { most: w.most, at: (k) => f * w.at(k), name: w.name };
};
/** Structure near one size (units), spread 1. */
export const near = (size: number, width = 0.45): Waves => { const k0 = (2 * EXT) / size; return toOne({ at: (k) => Math.exp(-0.5 * (Math.log(k / k0) / width) ** 2), most: k0 * Math.exp(width * 2.6), name: `near ${size} ${width}` }); };
/** Structure of every size between two (units), the larger the stronger (the power of a wave falls by this power of its number), spread 1. */
export const every = (power: number, least: number, most: number): Waves =>
  toOne({ at: (k) => k ** (-power / 2) * (1 - Math.exp(-(((k * most) / (2 * EXT)) ** 2))) * Math.exp(-(((k * least) / (2 * EXT)) ** 2)), most: (2 * EXT * 1.8) / least, name: `every ${power} ${least} ${most}` });
/** Several added up, each with its share (a size, how much of it): one field of that spread, instead of so many. */
export function several(...parts: ReadonlyArray<readonly [number, number]>): Waves {
  const w = parts.map(([, size]) => near(size));
  return { most: Math.max(...w.map((v) => v.most)), name: parts.join(' '), at: (k) => Math.sqrt(parts.reduce((s, [share], i) => s + (k <= w[i].most ? (share * w[i].at(k)) ** 2 : 0), 0)) };
}

/** The transform of a line of n numbers (n a power of two), many times over. */
class Line {
  readonly n: number;
  private cos: Float64Array; private sin: Float64Array; private from: Uint32Array;
  constructor(n: number) {
    this.n = n;
    this.cos = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n)); this.sin = Float64Array.from({ length: n / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / n));
    const bits = Math.log2(n);
    this.from = Uint32Array.from({ length: n }, (_, i) => { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); return r; });
  }
  /** From waves to places, in place, from `o` on. */
  run(re: Float32Array, im: Float32Array, o: number): void {
    const { n, cos, sin, from } = this;
    for (let i = 0; i < n; i++) {
      const j = from[i];
      if (j > i) { const a = o + i, b = o + j, r = re[a], m = im[a]; re[a] = re[b]; im[a] = im[b]; re[b] = r; im[b] = m; }
    }
    for (let half = 1; half < n; half <<= 1) {
      const step = n / (2 * half);
      for (let s = 0; s < n; s += 2 * half) for (let i = 0, t = 0; i < half; i++, t += step) {
        const a = o + s + i, b = a + half, c = cos[t], d = sin[t], r = re[b] * c - im[b] * d, m = re[b] * d + im[b] * c;
        re[b] = re[a] - r; im[b] = im[a] - m; re[a] += r; im[a] += m;
      }
    }
  }
}
const lines = new Map<number, Line>();

/** A square's rows and columns changed over, a block at a time. */
function turnOver(a: Float32Array, n: number): void {
  const B = 32;
  for (let j = 0; j < n; j += B) for (let i = j; i < n; i += B)
    for (let y = j; y < j + B; y++) for (let x = i === j ? y + 1 : i; x < i + B; x++) { const p = y * n + x, q = x * n + y, t = a[p]; a[p] = a[q]; a[q] = t; }
}
/** A field on a finer map: curves through its cells, each way (it goes on round the edge). */
function finer(a: Float32Array, m: number, n: number): Float32Array {
  const k = n / m, t = new Float32Array(m * n), out = new Float32Array(n * n), w: number[][] = Array.from({ length: k }, (_, i) => { const f = i / k; return [((2 - f) * f - 1) * f * 0.5, (f * f * (3 * f - 5) + 2) * 0.5, ((4 - 3 * f) * f + 1) * f * 0.5, (f - 1) * f * f * 0.5]; });
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const o = j * m, p = a[o + ((i + m - 1) % m)], q = a[o + i], r = a[o + ((i + 1) % m)], s = a[o + ((i + 2) % m)];
    for (let e = 0; e < k; e++) { const v = w[e]; t[j * n + i * k + e] = v[0] * p + v[1] * q + v[2] * r + v[3] * s; }
  }
  for (let j = 0; j < m; j++) {
    const p = ((j + m - 1) % m) * n, q = j * n, r = ((j + 1) % m) * n, s = ((j + 2) % m) * n;
    for (let e = 0; e < k; e++) { const v = w[e], o = (j * k + e) * n; for (let i = 0; i < n; i++) out[o + i] = v[0] * t[p + i] + v[1] * t[q + i] + v[2] * t[r + i] + v[3] * t[s + i]; }
  }
  return out;
}

/** Two random fields of a lot at once, n cells a side (a power of two), each with its own waves; mean 0. */
export function twoFields(size: number, lot: number, one: Waves, two: Waves): [Float32Array, Float32Array] {
  // (no finer a transform than its waves need)
  let n = 64;
  while (n < size && n / 2 < 0.95 * Math.max(one.most, two.most)) n *= 2;
  const line = lines.get(n) ?? new Line(n); lines.set(n, line);
  const K = Math.min(Math.ceil(Math.max(one.most, two.most)), n / 2 - 1), side = 2 * K + 1, wr = new Float32Array(side * side), wi = new Float32Array(side * side), re = new Float32Array(n * n), im = new Float32Array(n * n), T = 2 * Math.PI;
  for (let v = -K; v <= K; v++) for (let u = -K; u <= K; u++) {
    if (u * u + v * v > K * K) continue;
    const r = Math.sqrt(-Math.log((hsh(u, v, 0, lot) + 0.5) / 4294967296)), t = (T * hsh(u, v, 1, lot)) / 4294967296, c = (v + K) * side + u + K;
    wr[c] = r * Math.cos(t); wi[c] = r * Math.sin(t);
  }
  // (how strong a wave is hangs on its number alone: worked out for a quarter of them, D3030)
  const top = side * side - 1, h = Math.SQRT1_2, A = new Float64Array((K + 1) ** 2).fill(-1), B = new Float64Array((K + 1) ** 2);
  for (let v = 0; v <= K; v++) for (let u = 0; u <= K; u++) {
    const k = Math.hypot(u, v); if (!k || k > K) continue;
    const q = v * (K + 1) + u; A[q] = k <= one.most ? h * one.at(k) : 0; B[q] = k <= two.most ? h * two.at(k) : 0;
  }
  for (let v = -K; v <= K; v++) for (let u = -K; u <= K; u++) {
    const q = (v < 0 ? -v : v) * (K + 1) + (u < 0 ? -u : u), a = A[q]; if (a < 0) continue;
    // (each wave and its opposite: what they share makes the first field, what they do not the second)
    const c = (v + K) * side + u + K, o = top - c, b = B[q], at = ((v + n) % n) * n + ((u + n) % n);
    re[at] = a * (wr[c] + wr[o]) + b * (wr[c] - wr[o]); im[at] = a * (wi[c] - wi[o]) + b * (wi[c] + wi[o]);
  }
  for (let v = -K; v <= K; v++) line.run(re, im, ((v + n) % n) * n);
  turnOver(re, n); turnOver(im, n);
  for (let j = 0; j < n; j++) line.run(re, im, j * n);
  turnOver(re, n); turnOver(im, n);
  return n < size ? [finer(re, n, size), finer(im, n, size)] : [re, im];
}

/**
 * What was worked out before and hangs on nothing that has changed since: a dial of the studio moved a step leaves most of
 * a galaxy's foundation as it was (its fields of chance hang on the lot alone). Kept by a name that holds all it hangs
 * on, the last used longest, so much of it in all (bytes); nothing of the finest maps, which are made once.
 */
/** The most cells a side of what is kept. */
export const KEPT_SIDE = 512;
const KEPT_MOST = 96e6;
const kept = new Map<string, readonly Float32Array[]>(); let keptBytes = 0;
export function keep<T extends readonly Float32Array[]>(side: number, name: string, make: () => T): T {
  if (side > KEPT_SIDE) return make();
  const had = kept.get(name) as T | undefined, all = (a: readonly Float32Array[]): number => a.reduce((t, v) => t + v.byteLength, 0), one = had ?? make();
  if (had) kept.delete(name); else keptBytes += all(one);
  kept.set(name, one);
  for (const [k, v] of kept) { if (keptBytes <= KEPT_MOST || k === name) break; kept.delete(k); keptBytes -= all(v); }
  return one;
}
/** Two random fields of a lot, kept: not to be written into. */
export const keptFields = (size: number, lot: number, one: Waves, two: Waves): readonly [Float32Array, Float32Array] => keep(size, `fields ${size} ${lot} ${one.name}|${two.name}`, () => twoFields(size, lot, one, two));

/** A map blurred by a bell `w` cells wide (three running means each way; a narrow one as it is). */
export function soften(a: Float32Array, n: number, w: number): Float32Array {
  if (w < 2) {
    const r = Math.max(Math.ceil(4 * w), 1), k = Float64Array.from({ length: r + 1 }, (_, i) => Math.exp((-0.5 * i * i) / (w * w || 1e-9))), sum = k.reduce((t, v, i) => t + v * (i ? 2 : 1), 0), t = new Float32Array(n * n), out = new Float32Array(n * n), at = (i: number): number => (i < 0 ? 0 : i >= n ? n - 1 : i);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = k[0] * a[j * n + i]; for (let q = 1; q <= r; q++) v += k[q] * (a[j * n + at(i - q)] + a[j * n + at(i + q)]); t[j * n + i] = v / sum; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = k[0] * t[j * n + i]; for (let q = 1; q <= r; q++) v += k[q] * (t[at(j - q) * n + i] + t[at(j + q) * n + i]); out[j * n + i] = v / sum; }
    return out;
  }
  // (three box means whose spreads add up to w²: widths by the usual rule)
  const ideal = Math.sqrt((12 * w * w) / 3 + 1), lo = Math.max(1, Math.floor(ideal) - (Math.floor(ideal) % 2 ? 0 : 1)), few = Math.round((12 * w * w - 3 * lo * lo - 12 * lo - 9) / (-4 * lo - 4));
  let src = Float32Array.from(a), dst = new Float32Array(n * n);
  for (let k = 0; k < 3; k++) {
    const r = ((k < few ? lo : lo + 2) - 1) / 2, m = 1 / (2 * r + 1);
    for (const across of [true, false]) {
      const s = across ? 1 : n, l = across ? n : 1;
      for (let j = 0; j < n; j++) {
        const o = j * l;
        let t = src[o] * (r + 1);
        for (let i = 0; i < r; i++) t += src[o + Math.min(i, n - 1) * s];
        for (let i = 0; i < n; i++) { t += src[o + Math.min(i + r, n - 1) * s] - (i > r ? src[o + (i - r - 1) * s] : i ? src[o] : src[o]); dst[o + i * s] = t * m; }
      }
      [src, dst] = [dst, src];
    }
  }
  return src;
}
/** The value under which a share `q` of the numbers lies. */
export function quantile(v: Float32Array | number[], q: number): number {
  const s = Float64Array.from(v).sort(), t = q * (s.length - 1), i = Math.floor(t);
  return s.length ? s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (t - i) : 0;
}

/** Reads a map between its cells (x, y: units of the plan). */
export function between(a: Float32Array, n: number, x: number, y: number): number {
  const u = Math.min(Math.max(((x + EXT) / (2 * EXT)) * n - 0.5, 0), n - 1.001), v = Math.min(Math.max(((y + EXT) / (2 * EXT)) * n - 0.5, 0), n - 1.001), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * n + i;
  return (a[k] * (1 - fu) + a[k + 1] * fu) * (1 - fv) + (a[k + n] * (1 - fu) + a[k + n + 1] * fu) * fv;
}
