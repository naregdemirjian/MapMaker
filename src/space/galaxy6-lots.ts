// Look 6 of the galaxies (D3009; the plan: docs/research/galaxy-look/PLAN.md, section 2): the numbers of chance.
// Everything by lot in a made galaxy comes from a key (the galaxy's lot, a cell, a kind of thing, a number), never from a
// sequence: any part can be asked for alone and gives the same, and a dial changed a little changes little. `hsh` is
// whole-number arithmetic, the same to the bit here, in Node and in the graphics card's programs (galaxy6-glsl.ts);
// `pnd` is the study's noise with its slope (docs/research/galaxy-look/kit5/flow7.py), alike in both but for rounding.

/** A 32-bit number of chance from four whole numbers (the study's `hsh`; the card has the same). */
export function hsh(i: number, j: number, k: number, s: number): number {
  let h = Math.imul(i, 374761393);
  h = (h + Math.imul(j, 668265263)) | 0;
  h = (h + Math.imul(k, 83492791)) | 0;
  h = (h + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 1103515245);
  return (h ^ (h >>> 15)) >>> 0;
}

/** A number in (0, 1) from a key. */
export const uni = (i: number, j: number, k: number, s: number): number => (hsh(i, j, k, s) + 0.5) / 4294967296;
/** A bell-spread number (mean 0, spread 1) from a key: its third number and the next one are used. */
export const gauss = (i: number, j: number, k: number, s: number): number => Math.sqrt(-2 * Math.log(uni(i, j, k, s))) * Math.cos(2 * Math.PI * uni(i, j, k + 1, s));

/**
 * How many come where `m` are expected, by one number `u` in (0, 1): the count grows with `m` for the same `u`, so an
 * expectation changed a little changes few counts, and those by one.
 */
export function poisson(m: number, u: number): number {
  if (!(m > 0)) return 0;
  if (m > 60) {
    // (Many: the bell curve, with the same u: its inverse by Acklam's formula's middle and tails.)
    return Math.max(0, Math.round(m + Math.sqrt(m) * bellAt(u)));
  }
  let p = Math.exp(-m), s = p, n = 0;
  while (u > s && n < 400) { n++; p *= m / n; s += p; }
  return n;
}

/** The place on the bell curve under which a share `u` lies. */
export function bellAt(u: number): number {
  const q = u - 0.5;
  if (Math.abs(q) <= 0.47575) {
    const r = q * q;
    return ((((((-39.69683028665376 * r + 220.9460984245205) * r - 275.9285104469687) * r + 138.357751867269) * r - 30.66479806614716) * r + 2.506628277459239) * q)
      / (((((-54.47609879822406 * r + 161.5858368580409) * r - 155.6989798598866) * r + 66.80131188771972) * r - 13.28068155288572) * r + 1);
  }
  const t = Math.sqrt(-2 * Math.log(q < 0 ? u : 1 - u));
  const v = (((((-0.007784894002430293 * t - 0.3223964580411365) * t - 2.400758277161838) * t - 2.549732539343734) * t + 4.374664141464968) * t + 2.938163982698783)
    / ((((0.007784695709041462 * t + 0.3224671290700398) * t + 2.445134137142996) * t + 3.754408661907416) * t + 1);
  return q < 0 ? v : -v;
}

/** The study's noise: brings its spread to 1. */
export const NOISE_NORM = 1 / (511.5 * 0.191);

/** The study's gradient noise (spread 1, features about one unit across), without its slope. */
export function pn(x: number, y: number, z: number, s: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10), uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  let v = 0;
  for (let c = 0; c < 8; c++) {
    const a = c >> 2, b = (c >> 1) & 1, e = c & 1, h = hsh(i + a, j + b, k + e, s);
    const d = ((h & 1023) - 511.5) * (fx - a) + (((h >>> 10) & 1023) - 511.5) * (fy - b) + (((h >>> 20) & 1023) - 511.5) * (fz - e);
    v += (a ? ux : 1 - ux) * (b ? uy : 1 - uy) * (e ? uz : 1 - uz) * d;
  }
  return v * NOISE_NORM;
}

/** The same with its slope (the card's `pnd`): the noise, then how it rises along x, y and z, into `o`. */
export function pnd(x: number, y: number, z: number, s: number, o: Float64Array): void {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = [x - i, y - j, z - k], u = f.map((v) => v * v * v * (v * (v * 6 - 15) + 10)), du = f.map((v) => 30 * v * v * (v - 1) * (v - 1)); o.fill(0);
  for (let c = 0; c < 8; c++) {
    const a = c >> 2, b = (c >> 1) & 1, e = c & 1, h = hsh(i + a, j + b, k + e, s), g0 = (h & 1023) - 511.5, g1 = ((h >>> 10) & 1023) - 511.5, g2 = ((h >>> 20) & 1023) - 511.5, d = g0 * (f[0] - a) + g1 * (f[1] - b) + g2 * (f[2] - e);
    const wx = a ? u[0] : 1 - u[0], wy = b ? u[1] : 1 - u[1], wz = e ? u[2] : 1 - u[2], w = wx * wy * wz; o[0] += w * d; o[1] += w * g0 + (a ? du[0] : -du[0]) * wy * wz * d; o[2] += w * g1 + wx * (b ? du[1] : -du[1]) * wz * d; o[3] += w * g2 + wx * wy * (e ? du[2] : -du[2]) * d;
  }
  for (let c = 0; c < 4; c++) o[c] *= NOISE_NORM;
}

/** A turning in space (three rows of three, at right angles) from a key: how a size of flow lies to the disc. */
export function turningOf(a: number, b: number, s: number): Float64Array {
  const v = Array.from({ length: 9 }, (_, n) => gauss(a, b, 2 * n, s));
  const out = new Float64Array(9);
  for (let r = 0; r < 3; r++) {
    let x = v[3 * r], y = v[3 * r + 1], z = v[3 * r + 2];
    for (let q = 0; q < r; q++) {
      const d = x * out[3 * q] + y * out[3 * q + 1] + z * out[3 * q + 2];
      x -= d * out[3 * q]; y -= d * out[3 * q + 1]; z -= d * out[3 * q + 2];
    }
    const n = Math.hypot(x, y, z) || 1;
    out[3 * r] = x / n; out[3 * r + 1] = y / n; out[3 * r + 2] = z / n;
  }
  return out;
}
