// The fast Fourier transform (Cooley and Tukey's radix-2), in place on separate real and imaginary parts, along one
// line or over a square grid: for the rain over mountains of the planet's ground (D278), whose model is written in
// the terrain's wavenumbers (Smith and Barstad 2004).

const tables = new Map<number, { cos: Float64Array; sin: Float64Array; rev: Uint32Array }>();
function tableOf(n: number) {
  let t = tables.get(n);
  if (t) return t;
  if (!(n >= 1) || (n & (n - 1)) !== 0) throw new Error(`The transform needs a power of two, not ${n}`);
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n);
  for (let k = 0; k < n / 2; k++) { cos[k] = Math.cos((2 * Math.PI * k) / n); sin[k] = Math.sin((2 * Math.PI * k) / n); }
  const bits = Math.log2(n);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
  t = { cos, sin, rev };
  tables.set(n, t);
  return t;
}

/**
 * The transform of `n` values at `re`/`im` from `start`, `stride` apart (forward: Σ x e^(−2πi jk/n); inverse: the
 * same with +, divided by n).
 */
export function fft1(re: Float64Array, im: Float64Array, n: number, start = 0, stride = 1, inverse = false): void {
  const { cos, sin, rev } = tableOf(n);
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) {
      const a = start + i * stride, b = start + j * stride;
      let t = re[a]; re[a] = re[b]; re[b] = t;
      t = im[a]; im[a] = im[b]; im[b] = t;
    }
  }
  const sign = inverse ? 1 : -1;
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2, step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step], wi = sign * sin[k * step];
        const a = start + (i + k) * stride, b = start + (i + k + half) * stride;
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[start + i * stride] /= n; im[start + i * stride] /= n; }
}

/** The transform of an n × n grid (row by row, `re[j·n + i]`), forward or inverse. */
export function fft2(re: Float64Array, im: Float64Array, n: number, inverse = false): void {
  for (let j = 0; j < n; j++) fft1(re, im, n, j * n, 1, inverse);
  for (let i = 0; i < n; i++) fft1(re, im, n, i, n, inverse);
}

/** The wavenumber (cycles per grid length, signed) of index `i` of an n-point transform. */
export const waveIndex = (i: number, n: number) => (i < n / 2 ? i : i - n);
