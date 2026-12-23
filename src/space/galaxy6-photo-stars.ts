// Look 6 of the galaxies (D3010; docs/research/galaxy-look/PLAN.md, section 3): the stars of a made galaxy, for the camera.
// No list of them is kept. A first pass counts how many bright enough stars each cell of the light (and each young cluster)
// holds, by its key; the counts are summed up, two by two cells, to a single number; then so many points are drawn without
// data, and each finds its own cell by walking down these sums, and there, from the cell's key and its own number, its
// place, light and colour. So a star is the same whatever the view: a nearer one only asks for fainter ones.
// The laws are those of real stars (the study's kit, stars8.py), none fitted to a picture.
import type { V3 } from './galaxy6-photo.ts';
import { AGES_LIT, along, clusterLight, starOf } from './galaxy6-light.ts';

/** A light of many stars: how many stars brighter than an I magnitude it has for one Sun of it, from its brightest on; their colours (V−I, B−V) by magnitude, how much these differ; the light's own colours. */
interface Law6 { from: number; bins: number; count(m: number): number; vi: readonly [readonly number[], readonly number[]]; bv: readonly [readonly number[], readonly number[]]; differ: number; vi0: number; bv0: number }
const erf = (x: number): number => { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
const clamp = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);
/** Half a magnitude to a bin. */
export const BIN = 0.5;
/** The old stars: red giants by the pace at which they climb (half as many again a third of a magnitude down, from a sharp upper limit), clump stars, then the Sun's neighbours; so many that the grain is as real discs of this colour have it. */
export const OLD_STARS: Law6 = {
  from: -4.05, bins: 18, differ: 0.22, vi0: 1.05, bv0: 0.86,
  count: (m) => 1.7e-4 * (10 ** (0.333 * clamp(m + 4.05, 0, 6.6)) - 1) + 3e-3 * (1 + erf((m + 0.25) / 0.3)) + along(m, [1.5, 2.2, 3, 4, 5], [0, 0.004, 0.028, 0.075, 0.14]),
  vi: [[-4.05, -3.5, -3, -2, -1, 0, 1, 2.5, 3.2, 5], [2.05, 1.8, 1.62, 1.38, 1.22, 1.05, 1, 0.92, 0.75, 0.75]], bv: [[-4.05, -3, -2, -1, 0, 1, 2.5, 3.2, 5], [1.6, 1.48, 1.32, 1.2, 1.05, 1, 0.9, 0.62, 0.65]],
};
/** Stars of 0.3 to 1 billion years: a few very red bright ones (carbon stars), orange giants, many white ones. */
export const AGED_STARS: Law6 = {
  from: -5, bins: 19, differ: 0.25, vi0: 0.55, bv0: 0.35,
  count: (m) => 9e-5 * clamp((m + 5) / 1.6, 0, 1) + 7.5e-4 * (1 + erf((m + 0.9) / 0.5)) + along(m, [-0.6, 0.2, 1, 2, 3, 5], [0, 0.0015, 0.007, 0.02, 0.05, 0.13]),
  vi: [[-5, -4, -3.4, -2, -1, -0.5, 0.2, 1, 3, 5], [2.5, 2.1, 1.8, 1, 0.85, 0.7, 0.1, 0.15, 0.4, 0.7]], bv: [[-5, -4, -3.4, -2, -1, -0.5, 0.2, 1, 3, 5], [2.3, 1.8, 1.5, 0.95, 0.8, 0.6, 0.02, 0.1, 0.35, 0.65]],
};
/** What share of such a light, in red, green and blue, its stars down to this magnitude bring. */
export function drawnShare(l: Law6, deep: number): V3 {
  const out = [0, 0, 0], step = 0.02;
  for (let m = l.from + step / 2; m < l.from + BIN * l.bins && m < deep + 0.5; m += step) {
    const vi = along(m, ...l.vi), bv = along(m, ...l.bv), light = (Math.max(l.count(m + step / 2) - l.count(m - step / 2), 0) * 10 ** (-0.4 * (m + vi - 4.83))) / (1 + Math.exp((m - deep) / 0.05));
    out[0] += light * 10 ** (0.4 * (vi - l.vi0)); out[1] += light; out[2] += light * 10 ** (-0.4 * (bv - l.bv0));
  }
  return out as unknown as V3;
}

/** The young stars' masses in bins (Suns). */
export const MASSES = [2, 2.4, 3, 3.7, 4.6, 5.8, 7.2, 9, 11.5, 14.5, 18.5, 24, 32, 45, 65, 110] as const;
/** The tables the star programs read: cells in a row; the masses and the ages their rows span (their logarithm). */
export const LAWS_WIDE = 256, LN_MASS_SPAN = [Math.log(2), Math.log(110)] as const, LN_AGE_SPAN = [Math.log(0.05), Math.log(400)] as const;
/** What is left to see of a star's life: a star of so many Suns shines on for its life and a tenth of it longer. */
const lifeOf = (m: number): number => { let a = 0.01, b = 5000; for (let i = 0; i < 50; i++) { const c = Math.sqrt(a * b); if (starOf(m, c, 0.2, 0)) a = c; else b = c; } return a / 1.1; };
/**
 * The tables (rows of LAWS_WIDE cells, four numbers each): 0 and 1 the old stars' and the middle-aged ones' bins (how many
 * a Sun of light, V−I, B−V); 2 the bins of young stars' masses (as the law of masses counts them, their logarithm); 3 by
 * mass: life (its logarithm), brightness; 4 by age: the lightest and the heaviest star of a cluster still to be seen when
 * stars are drawn down to `faintest`, its light that is not drawn a Sun of its mass; 5 by age: its mixed light's red and blue.
 */
export function lawTables(faintest: number): Float32Array {
  const W = LAWS_WIDE, t = new Float32Array(W * 6 * 4), put = (row: number, i: number, ...v: number[]): void => { t.set(v, (row * W + i) * 4); };
  [OLD_STARS, AGED_STARS].forEach((l, row) => { for (let b = 0; b <= l.bins; b++) { const m = l.from + BIN * b; put(row, b, b < l.bins ? Math.max(l.count(m + BIN) - l.count(m), 0) : 0, along(m, ...l.vi), along(m, ...l.bv)); } });
  MASSES.forEach((m, i) => put(2, i, m ** -1.35, Math.log(m)));
  const lnLife: number[] = [], bright: number[] = [], at = (span: readonly [number, number], i: number): number => span[0] + ((span[1] - span[0]) * i) / (W - 1);
  for (let i = 0; i < W; i++) { const m = Math.exp(at(LN_MASS_SPAN, i)); lnLife.push(Math.log(lifeOf(m))); bright.push(starOf(m, 0, 0.2, 0)![0]); put(3, i, lnLife[i], bright[i]); }
  const { total, drawn } = clusterLight(faintest), undrawn = total.map((v, i) => v - drawn[i]), lnM = lnLife.map((_, i) => at(LN_MASS_SPAN, i));
  for (let i = 0; i < W; i++) {
    const lnAge = at(LN_AGE_SPAN, i), age = Math.exp(lnAge);
    // the heaviest not yet gone, the heaviest not yet swollen, the lightest bright enough while it burns steadily (each where a row of numbers along the masses crosses nought; a little to spare)
    const cross = (f: (k: number) => number): number => { for (let k = W - 1; k > 0; k--) { const a = f(k), b = f(k - 1); if (a >= 0) return lnM[W - 1]; if (b >= 0) return lnM[k - 1] + ((lnM[k] - lnM[k - 1]) * b) / (b - a); } return lnM[0]; };
    const gone = cross((k) => lnLife[k] + Math.log(1.1) - lnAge) + 0.002, swells = cross((k) => lnLife[k] - lnAge);
    const seen = (k: number): number => faintest - bright[k] + 0.9 * Math.min(age / Math.exp(lnLife[k]), 1) ** 3;
    let least = swells; for (let k = W - 1; k > 0; k--) if (lnM[k - 1] < swells && seen(k) >= 0) least = seen(k - 1) >= 0 ? lnM[k - 1] : lnM[k - 1] + ((lnM[k] - lnM[k - 1]) * seen(k - 1)) / (seen(k - 1) - seen(k));
    least = Math.min(least, swells) - 0.002;
    // (a swollen star's brightness goes by lot: only where the brightest of them would still be seen)
    const m = Math.exp(swells), most = Math.min(-1 - (3.6 * Math.log(Math.min(m, 22) / 3.3)) / Math.log(6) - 0.9, along(swells, lnM, bright) - 1.2 - (1.1 * Math.min(m, 20)) / 12 - 1);
    if (least >= swells - 0.0021 && most > faintest) least = gone;
    put(4, i, least, gone, along(age, AGES_LIT, undrawn));
    const l = Math.log10(Math.max(age, 1)), bv = along(l, [0, 0.7, 1, 1.5, 2, 2.5], [-0.22, -0.18, 0, -0.02, 0.1, 0.22]), vi = along(l, [0, 0.7, 1, 1.5, 2, 2.5], [-0.2, -0.12, 0.3, 0.2, 0.25, 0.42]);
    put(5, i, 10 ** (0.4 * (vi - 0.9)), 10 ** (-0.4 * (bv - 0.55)));
  }
  return t;
}
/** What share of the young stars' light is in those brighter than this (V magnitude). (Clusters are born as many in every million years; their light by age: AGES_LIT.) */
export function youngShare(faintest: number): number {
  const { total, drawn } = clusterLight(faintest), t = AGES_LIT, over = (v: number[]): number => v.reduce((a, x, i) => a + (i ? ((x + v[i - 1]) / 2) * (t[i] - t[i - 1]) : x * t[0]), 0);
  return over(drawn) / over(total);
}
/** How faint the old and the middle-aged stars are drawn from afar (I magnitude). */
export const FROM_AFAR = -2.55;
/** How faint a star is drawn, for a pixel of so many parsecs: old and middle-aged ones (I magnitude): where it is some seventh of what shines behind it; from afar as far as they make grain. (The study's law with its rounding to half magnitudes, in the mean.) */
export const faintestOld = (pc: number): number => Math.max(FROM_AFAR, 3.03 - 5 * Math.log10(pc));
