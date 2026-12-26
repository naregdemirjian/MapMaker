// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2, E): the laws of the young stars' light, those
// of real stars, none fitted to a picture (from the study's kit, stars8.py): a star's life, light and colour by its mass
// and age; how much a whole cluster shines as it ages, and what part of that is in stars bright enough to be drawn one by
// one. Light in Suns as the eye sees it, masses in Suns, ages in million years.

/** A cluster of mass 1 in the births' list holds this many Suns. */
export const SUNS = 64;
/** Stars by their mass (its logarithm): how long they live (million years, its logarithm), how bright they are (magnitudes). */
const LN_MASS = [2, 2.5, 3, 4, 5, 7, 10, 15, 20, 30, 40, 60, 110].map(Math.log), LN_LIFE = [1150, 600, 370, 165, 95, 45, 22, 12, 8.5, 5.8, 4.6, 3.6, 3].map(Math.log), BRIGHT = [1.8, 1.1, 0.5, -0.4, -1, -1.9, -2.7, -3.7, -4.3, -4.9, -5.2, -5.6, -6.1];

/** A value along a table, held at its ends. */
export function along(x: number, xs: ArrayLike<number>, ys: ArrayLike<number>): number {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x < xs[i]) { const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[i - 1] * (1 - t) + ys[i] * t; }
  return ys[xs.length - 1];
}

/** How bright a red giant of so many Suns is (V magnitude): -1 for 3.5 Suns, -3.7 for 9, -5.2 for 15, -6.3 for 22 and more, as those of the Perseus double cluster and of other young clusters are (D3018; the study's were up to a magnitude and a half too faint, and none stood out among the blue ones). */
export const redGiant = (m: number): number => -1 - 2.9 * Math.log(Math.min(m, 22) / 3.5);
/** A star of `m` Suns in a cluster of this age: its magnitude and its two colours (V, V-I, B-V), or null once it has died. `u` in (0, 1) and `g` (a bell's number) are its own lot. */
export function starOf(m: number, age: number, u: number, g: number): [number, number, number] | null {
  const lm = Math.log(m), life = Math.exp(along(lm, LN_MASS, LN_LIFE)), v = along(lm, LN_MASS, BRIGHT);
  if (age < life) { const bv = -0.31 + 0.1 * Math.max(0, 2.3 - lm) + 0.12 * Math.max(0, 1.2 - lm); return [v - 0.9 * (age / life) ** 3, bv * 1.05 + 0.02, bv]; }
  if (age > 1.1 * life) return null;
  if (m > 25 && u > 0.35) return [-4.6 + 0.5 * g, -0.1, -0.1];                                                     // the heaviest lose their coats: small, hot, faint to the eye
  if (m > 25 || u < (m > 8 ? 0.55 : 0.35)) return [Math.max(v - 1.2 - (1.1 * Math.min(m, 20)) / 12 + 0.5 * g, -9.3), 0.05 + 0.12 * g, 0.03 + 0.1 * g];     // swollen, still white or blue-white
  return [redGiant(m) + 0.45 * g, 2 + 0.3 * g, 1.7 + 0.12 * g];      // a red giant or supergiant
}

/** Ages at which a cluster's light is worked out. */
export const AGES_LIT = [0.5, 2, 4, 6, 8, 11, 15, 20, 28, 40, 60, 90, 130, 200, 300] as const;
/** A cluster's whole light for each Sun of its mass at each of these ages, and that of its stars brighter than this magnitude (the usual law of masses, Kroupa's). */
export function clusterLight(faintest: number): Readonly<{ total: readonly number[]; drawn: readonly number[] }> {
  // (kept once worked out, D3023: asked for many times a picture)
  let kept = lightKept.get(faintest); if (!kept) { if (lightKept.size > 60) lightKept.clear(); lightKept.set(faintest, (kept = lightWorkedOut(faintest))); } return kept;
}
const lightKept = new Map<number, ReturnType<typeof clusterLight>>();
/** (D3030) Every star of such a cluster at each of these ages, its magnitude and its light, and their light in all: 20 ms, once, whatever magnitude is asked for. */
let clusterStars: { total: number[]; v: Float64Array[]; l: Float64Array[] } | null = null;
/** That table: a worker works it out, and the page is given it (galaxy6-view-work.ts). */
export const clusterTable = (): NonNullable<typeof clusterStars> => (clusterStars ??= starsWorkedOut());
export const clustersGiven = (t: NonNullable<typeof clusterStars>): void => { clusterStars ??= t; };
function lightWorkedOut(faintest: number): { total: number[]; drawn: number[] } {
  const { total, v, l } = clusterTable(); return { total, drawn: v.map((m, i) => { const by = l[i]; let on = 0; for (let k = 0; k < m.length; k++) if (m[k] < faintest) on += by[k]; return on; }) };
}
function starsWorkedOut(): NonNullable<typeof clusterStars> {
  const N = 1500, a = Math.log(0.2), b = Math.log(110), dl = (b - a) / (N - 1), total: number[] = [], v: Float64Array[] = [], by: Float64Array[] = [];
  for (const age of AGES_LIT) {
    let all = 0; const m_: number[] = [], l_: number[] = [];
    for (let i = 0; i < N; i++) {
      const m = Math.exp(a + i * dl), n = ((0.01 * 1.35) / 8) * (m / 8) ** -2.35 * m * dl * (m < 0.5 ? m / 0.5 : 1) * (i && i < N - 1 ? 1 : 0.5);
      if (m < 2) { all += n * 10 ** (-0.4 * (along(m, [0.2, 0.5, 1, 1.5, 2], [11.5, 9, 4.8, 3, 1.8]) - 4.83)); continue; }
      for (const u of [0.2, 0.45, 0.8]) for (const g of [-1, 0, 1]) {
        const s = starOf(m, age, u, g);
        if (s) { const l = (n * 10 ** (-0.4 * (s[0] - 4.83))) / 9; all += l; m_.push(s[0]); l_.push(l); }
      }
    }
    total.push(all); v.push(Float64Array.from(m_)); by.push(Float64Array.from(l_));
  }
  return { total, v, l: by };
}

/**
 * How small a galaxy is (D3022): 0 from some 21,000 light-years up, 1 for one of 2,500. The smaller, the fewer clusters in
 * all, and the more of them in one or two great complexes; the poorer in metals, so the bluer its giants; and its
 * photographs are taken from no nearer by than others' (`farther`: so many times the way): or its stars would be sand.
 */
export const small6 = (unit: number): number => { const t = Math.min(Math.max(Math.log(0.35 / unit) / Math.log(8), 0), 1); return t * t * (3 - 2 * t); };
/**
 * (D3024) How far a galaxy is from a great one in what goes by its few regions, its little dust and its thin gas: 0 from
 * 21,000 light-years up, 1 from some 10,000 down. (Its light and its stars' colours go by `small6`, which is slower.)
 */
export const slight = (unit: number): number => { const t = Math.min(Math.max((0.35 - unit) / 0.18, 0), 1); return t * t * (3 - 2 * t); };
/** (D3024) How much deeper than in a great one all that shines lies in a small galaxy, for its width: old stars, those of middle age and the young (a real one's layers are as many parsecs deep, and so it is no plate, but a lens). */
export const thickIn = (few: number): readonly [number, number] => [1 + 3.4 * few, 1 + 7 * few];
/**
 * (D3024) How far a galaxy is one of the tiniest whose stars are born strewn over it, not in one burst: 0 from some 10,000
 * light-years up, 1 at 2,500. Such a one is a crowd of single stars of every age, with little light between them, and of
 * its gas shines what lies by the young: drawn as about a burst, its few groups were round balls in a net of mist.
 */
export const strewn = (unit: number, blaze = 0): number => { const t = Math.min(Math.max((small6(unit) - 0.3) / 0.7, 0), 1); return t * t * (3 - 2 * t) * (1 - blaze); };
/**
 * (D3024) How far a burst in the middle has taken hold of all its galaxy, 0 to 1: up to 18,500 light-years the disc about it
 * shines by one before it, blue-white, as M82's. In a large one (from 38,000 up) the heart alone bursts, in a disc as ever.
 */
export const takenIn = (unit: number): number => { const t = Math.min(Math.max(Math.log(0.63 / unit) / Math.log(0.63 / 0.309), 0), 1); return t * t * (3 - 2 * t); };
export const farther = (unit: number): number => Math.max(0.35 / unit, 1) ** 0.9;

/** How bright what is put in by hand is in the tiniest galaxies, against the same in any other (D3023): their old stars are so few that their photographs are exposed four times as long, and a stroke as bright as elsewhere was a white band there. */
export const thinIn = (unit: number): number => { const t = Math.max((small6(unit) - 0.6) / 0.4, 0); return 1 - 0.75 * t * t * (3 - 2 * t); };
/** How poor in metals a galaxy is, 0 to 1: the smaller, the poorer. Its giants are pale yellow, not orange, its old light is paler, its gas shines in oxygen's blue-green too (D3022). */
export const poorIn = (unit: number): number => Math.sqrt(small6(unit));
/** A group of stars falls apart more slowly in a small galaxy, or its few stars would lie strewn over all of it: its unit, for that. */
export const looseUnit = (unit: number): number => unit / Math.min((unit / 0.35) ** 0.6, 1);

/** How faint a young star is drawn, for a pixel of so many parsecs: where it is a seventh of what shines behind it; from afar as far as it makes grain (in a small galaxy of this unit only the brightest, but where they are born strewn: the light about a burst is not to be all stars). */
export const faintestYoung = (pc: number, unit = 1, blaze = 0): number => Math.max(-2, 3.64 - 5 * Math.log10(pc)) - 1.6 * small6(unit) * (1 - strewn(unit, blaze));

/** Hydrogen's red glow (with nitrogen's beside it) for one Sun's worth of stars born a year, in the picture's Suns: Kennicutt's law; the share of it that is seen; the share of that in thin gas, as far as the light of the young reaches (kpc, two ways). */
export const LINE = (1.26e41 * 1.4) / 121 / 4.3e29, LINE_SEEN = 0.3, LINE_THIN = 0.6, THIN_FAR = [0.25, 0.75] as const, THIN_FULL = 0.5;
/** (D3024) How much of that light is seen: more of a small galaxy's, which has little dust to hide it (the smallest's escape it, with what would light them). */
export const lineSeen = (unit: number): number => LINE_SEEN * (1 + 0.9 * slight(unit) * (1 - small6(unit)));
/** How far that light reaches (units): through a small galaxy not farther than a part of it. (D3024: which is twice as great as was thought.) */
export const thinFar = (unit: number): number[] => THIN_FAR.map((f, i) => Math.min(f / unit, 1.2 + (1.8 + 3 * slight(unit)) * i));

/** The gamma function (for the bulge's law). */
export function gamma(x: number): number {
  const c = [676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905, -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7];
  let s = 0.9999999999998099; const y = x - 1, t = y + 7.5;
  c.forEach((v, i) => { s += v / (y + i + 1); });
  return Math.sqrt(2 * Math.PI) * t ** (y + 0.5) * Math.exp(-t) * s;
}
