// The Galaxy Studio's round and lens-shaped galaxies (step 8a, D914; the plan D488, sections 2 and 3, "Starting points",
// L2, L10, L11): the middle as a smooth body of old stars in three dimensions whose light falls off as real galaxies'
// does (Sérsic's law, seen from outside), drawn out as the Roundness dial says; and the kinds before the spirals on the
// Kind dial, the smooth and round (E, stage −5) and the lens-shaped (S0, about −2), whose disc fades and loses its arms,
// its new stars and its dust. Pure arithmetic: the 3D, the quick picture, the painter and the single stars read it.
//
// A galaxy whose design keeps none of it (every spiral made before, and every spiral of the kinds Sa to Sd whose middle
// was not reshaped by hand) is drawn exactly as before, by the programs before (their fingerprints, D906).

/** The middle as drawn before step 8a (D116): light exp(−(m / 0.8 b)^0.9), its axes 1/0.8, 1/1.15 and 0.58 of that. */
export const OLD_MIDDLE = { nu: 1 / 0.9, ax: 1 / 0.8, ay: 1 / 1.15, az: 0.58, scale: 0.8 } as const;

/**
 * Sérsic's index seen from outside (fitted to the light summed along each line of sight, 0.05 to 4 half-light radii)
 * against ν, the profile's own in three dimensions, exp(−β (r / r½)^(1/ν)): measured once for this step (D914).
 */
const NU_N: ReadonlyArray<readonly [number, number]> = [
  [0.3, 0.33], [0.5, 0.5], [0.7, 0.661], [0.9, 0.807], [1.111, 0.952], [1.3, 1.078], [1.6, 1.275], [2, 1.536], [2.5, 1.862],
  [3, 2.188], [3.5, 2.516], [4, 2.845], [5, 3.506], [6, 4.168], [7, 4.831], [8, 5.496], [9, 6.161], [10, 6.826], [20, 13.48],
];
const lerpTable = (x: number, from: 0 | 1): number => {
  const to = 1 - from, t = NU_N;
  if (x <= t[0][from]) return t[0][to];
  for (let i = 1; i < t.length; i++) if (x <= t[i][from]) { const f = (x - t[i - 1][from]) / (t[i][from] - t[i - 1][from]); return t[i - 1][to] + f * (t[i][to] - t[i - 1][to]); }
  return t[t.length - 1][to];
};
/** ν (the profile in three dimensions) for a Sérsic index seen from outside. */
export const nuOfSersic = (n: number): number => (Math.abs(n - 0.952) < 1e-9 ? OLD_MIDDLE.nu : lerpTable(n, 1));
/** The Sérsic index seen from outside for ν. */
export const sersicOfNu = (nu: number): number => lerpTable(nu, 0);

/** The median of a gamma distribution of shape k (Choi 1994): the profile's β, so that r½ holds half the light. */
export const gammaMedian = (k: number): number => k - 1 / 3 + 8 / (405 * k) + 184 / (25515 * k * k);
/** ln Γ(x), x > 0 (Lanczos). */
export function lnGamma(x: number): number {
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** E's Roundness of the middle as drawn before (its axes 1/0.8 and 1/1.15: E3). */
export const OLD_ROUND = 3.0435;
/** Sérsic's index of the middle as drawn before (ν = 1/0.9). */
export const OLD_SERSIC = 0.952;

const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * What the kind does below the spirals (stage < 1): the arms fade out by S0 (they are gone at stage −1), the disc by E
 * (gone at −4.5: a smooth galaxy is all middle), the dust with them (L11: a little in lens-shaped galaxies, none in the
 * smooth ones' disc). All 1 from Sa on: the spirals as before.
 */
export function kindFades(t: number): { arms: number; disc: number; dust: number } {
  if (t >= 1) return { arms: 1, disc: 1, dust: 1 };
  const disc = smooth(-4.5, -1.5, t);
  // (D919: S0's dust lane as dark as NGC 5866's, 1.3 times a spiral's (its few clouds place little dust); 0.55 before,
  // a faint lane.)
  return { arms: smooth(-1, 1, t), disc, dust: disc * (1.3 - 0.3 * smooth(-2, 1, t)) };
}

/** A studio galaxy's smooth middle and kind, as its model keeps them (none: drawn as before). */
export interface SmoothPart {
  /** Sérsic's index (seen from outside), E's Roundness face on, the kind's stage. */
  sersic: number; round: number; t: number;
  /** The kind's fades (kindFades). */
  disc: number; dust: number;
}

/** The numbers of the smooth middle for the programs (galaxy-content.ts: VolumeParams.smooth). */
export interface SmoothParams {
  /** 1 over its axes face on (along the bar's line, across it), 1/ν, its half-light radius (light-years). */
  mid: [number, number, number, number];
  /** β, its core (light-years), how far it reaches (light-years), the 3D's shortest step near the middle (light-years). */
  mid2: [number, number, number, number];
  /** Its height's axis (as the bulge's flattening), its brightness (per light-year) at the heart. */
  az: number; intensity: number;
  /** The disc's and the dust's share (the kind's fades), the Sérsic index and ν. */
  disc: number; dust: number; sersic: number; nu: number;
  /** Its axes (light-years per unit of m) and half-light radius, for the single stars and the painter. */
  axes: [number, number, number]; rh: number;
}

/**
 * The smooth middle's numbers from the model's middle (`bulge`, light-years), the galaxy's size (`R`, half its width),
 * the old middle's brightness (`bulgeI`, per light-year at its heart) and the design's choices. Its light in all is the
 * old middle's at the same size (so The middle keeps its meaning), and so is its half-light radius in three dimensions;
 * Roundness draws it out face on (its axes' product kept), and the kind flattens it from round (E: as thick as it is
 * wide across, nearly) to the spirals' middle (from S0 on: 0.58). It reaches out to where its light has fallen 3,000-fold
 * below that at its half-light radius, never past the galaxy's edge, fading out over its last four tenths; a core of a
 * two-hundredth of its half-light radius keeps its heart from a spike finer than any pixel (big smooth galaxies have
 * such cores: Kormendy 2009).
 */
export function smoothParams(sp: SmoothPart, bulge: number, R: number, bulgeI: number): SmoothParams {
  const o = OLD_MIDDLE, nu = nuOfSersic(sp.sersic), k = 3 * nu, beta = gammaMedian(k);
  const a0 = o.scale * bulge, beta0 = gammaMedian(3 * o.nu), rh = a0 * Math.pow(beta0, o.nu);
  const rho = Math.max(0.1, 1 - sp.round / 10), g = o.ax * o.ay;
  const ax = Math.sqrt(g / rho), ay = Math.sqrt(g * rho);
  const roundness = smooth(-4, -1, sp.t);
  const az = sp.t >= 1 ? o.az : 0.9 * ay * (1 - roundness) + o.az * roundness;
  // (Its light in all, ∝ I · axes · r½³ · ν Γ(3ν) / β^(3ν), as the old middle's.)
  const lnTotal = (I: number, axes: number, r: number, n: number, b: number) => Math.log(I) + Math.log(axes) + 3 * Math.log(r) + Math.log(n) + lnGamma(3 * n) - 3 * n * Math.log(b);
  const want = lnTotal(bulgeI, o.ax * o.ay * o.az, rh, o.nu, beta0);
  const intensity = Math.exp(want - lnTotal(1, ax * ay * az, rh, nu, beta));
  const reach = Math.min(R * 1.15, rh * Math.pow(1 + 8 / beta, nu));
  const core = rh * 0.005;
  return {
    mid: [1 / ax, 1 / ay, 1 / nu, rh], mid2: [beta, core, reach, Math.max(3, Math.min(40, core * 0.5))],
    az, intensity, disc: sp.disc, dust: sp.dust, sersic: sp.sersic, nu, axes: [ax, ay, az], rh,
  };
}

/** The smooth middle's light at a point (m: the point's place in its axes' units), as the programs have it. */
export function smoothLight(q: SmoothParams, bx: number, by: number, z: number): number {
  const mb = Math.hypot(bx * q.mid[0], by * q.mid[1], z / q.az), m = Math.hypot(mb, q.mid2[1]);
  const fade = 1 - smooth(0.6 * q.mid2[2], q.mid2[2], mb / q.mid[0]);
  return Math.exp(-q.mid2[0] * Math.pow(m / q.mid[3], q.mid[2])) * q.intensity * fade;
}

/** A gamma deviate of shape k (Marsaglia and Tsang). */
function gammaDeviate(k: number, rnd: () => number): number {
  if (k < 1) return gammaDeviate(k + 1, rnd) * Math.pow(rnd() || 1e-12, 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number, v: number;
    do {
      const u1 = rnd() || 1e-12, u2 = rnd();
      x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rnd();
    if (u < 1 - 0.0331 * x * x * x * x || Math.log(u || 1e-12) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

/**
 * A point of the smooth middle drawn at random as its light lies (for the 3D's single stars): its distance as a gamma
 * deviate (the profile's light within r is a gamma distribution's in (r / r½)^(1/ν) β), its way at random, drawn out by
 * its axes and turned with the bar's line (`c`, `s`); within its reach. Light-years.
 */
export function smoothPoint(q: SmoothParams, c: number, s: number, rnd: () => number): [number, number, number] {
  for (let tries = 0; tries < 8; tries++) {
    const r = q.rh * Math.pow(gammaDeviate(3 * q.nu, rnd) / q.mid2[0], q.nu);
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, h = Math.sqrt(1 - z * z);
    const bx = r * h * Math.cos(a) * q.axes[0], by = r * h * Math.sin(a) * q.axes[1];
    if (Math.hypot(bx, by) > q.mid2[2]) continue;
    return [bx * c - by * s, bx * s + by * c, r * z * q.axes[2]];
  }
  return [0, 0, 0];
}
