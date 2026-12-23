// Look 6 of the galaxies (D3009): slow random fields over a galaxy's map, made from waves of every direction (a Fourier
// transform), as the study's kit makes its own (kit3/glx3.grf, powerfield): no grid shows in them, and each has exactly the
// sizes asked for. The lots belong to the waves themselves (galaxy6-lots.ts), so the same field on a coarser map is the
// same field with its finest waves left out.
import { hsh } from './galaxy6-lots.ts';
import { EXT } from './galaxy6-settings.ts';

/** How strong waves are by how many of them fit the map's width; and how many at the most are of any account. */
export interface Waves { at: (k: number) => number; most: number }
/** Structure near one size (units). */
export function near(size: number, width = 0.45): Waves {
  const k0 = (2 * EXT) / size;
  return { at: (k) => Math.exp(-0.5 * (Math.log(k / k0) / width) ** 2), most: k0 * Math.exp(width * 3.7) };
}
/** Structure of every size between two (units), the larger the stronger (the power of a wave falls by this power of its number). */
export function every(power: number, least: number, most: number): Waves {
  return { at: (k) => k ** (-power / 2) * (1 - Math.exp(-(((k * most) / (2 * EXT)) ** 2))) * Math.exp(-(((k * least) / (2 * EXT)) ** 2)), most: (2 * EXT * 2.7) / least };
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
/** Brings a field's spread to 1 (its mean is nought already). */
function even(a: Float32Array): Float32Array {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * a[i];
  const f = 1 / Math.sqrt(s / a.length || 1);
  for (let i = 0; i < a.length; i++) a[i] *= f;
  return a;
}

/** Two random fields of a lot at once, n cells a side (a power of two), each with its own waves; mean 0, spread 1. */
export function twoFields(n: number, lot: number, one: Waves, two: Waves): [Float32Array, Float32Array] {
  const line = lines.get(n) ?? new Line(n); lines.set(n, line);
  const K = Math.min(Math.ceil(Math.max(one.most, two.most)), n / 2 - 1), side = 2 * K + 1, wr = new Float32Array(side * side), wi = new Float32Array(side * side), re = new Float32Array(n * n), im = new Float32Array(n * n);
  for (let v = -K; v <= K; v++) for (let u = -K; u <= K; u++) {
    if (u * u + v * v > K * K) continue;
    const r = Math.sqrt(-2 * Math.log((hsh(u, v, 0, lot) + 0.5) / 4294967296)), t = (2 * Math.PI * hsh(u, v, 1, lot)) / 4294967296, c = (v + K) * side + u + K;
    wr[c] = r * Math.cos(t); wi[c] = r * Math.sin(t);
  }
  const top = side * side - 1;
  for (let v = -K; v <= K; v++) for (let u = -K; u <= K; u++) {
    const k = Math.hypot(u, v); if (!k || k > K) continue;
    // (each wave and its opposite: what they share makes the first field, what they do not the second)
    const c = (v + K) * side + u + K, o = top - c, a = k <= one.most ? one.at(k) : 0, b = k <= two.most ? two.at(k) : 0, at = ((v + n) % n) * n + ((u + n) % n);
    re[at] = 0.5 * (a * (wr[c] + wr[o]) + b * (wr[c] - wr[o])); im[at] = 0.5 * (a * (wi[c] - wi[o]) + b * (wi[c] + wi[o]));
  }
  for (let v = -K; v <= K; v++) line.run(re, im, ((v + n) % n) * n);
  turnOver(re, n); turnOver(im, n);
  for (let j = 0; j < n; j++) line.run(re, im, j * n);
  turnOver(re, n); turnOver(im, n);
  return [even(re), even(im)];
}
