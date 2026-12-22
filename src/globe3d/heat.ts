// Heat (step 2 of the overhaul, D1008): the light hot ground gives by its temperature, and the temperature of an
// invented planet's ground at each place and moment. Numbers only, no drawing: the view makes two small pictures of
// them for the scene's program (by place; by latitude and hour of the planet's day), scene.ts the frame's numbers.
//
// The light: a black body's, on the picture's one scale of true brightness (light.ts: 1 is the Earth's sunlight; the
// Sun's face, as hot as 5,772 K, is 14,718 of it). Its colour a black body's as the picture's colours hold it
// (GLOW_HUE); its brightness as the eye weighs it.
//
// The temperature (K) of the ground at a place, now:
//   T = (1 - thin) * evened + thin * own,     own^4 = noon^4 * taken + stored^4,     T <= the star's face
// `evened` is the Planet Studio's own figure for the place and season, for ground whose air evens its day out (by
// place, from the app: globe-heat.ts). `own` is the ground on its own, with little or no air: in balance with the
// light it takes in now (`taken`: the share of the star overhead that the scene's program lights it with, so a large
// star's half-light and a ring's shadow count), plus the heat its top layers stored by day and give back (`stored`,
// by latitude and hour: the Planet Studio's own model of the ground's day, src/planet/climate/diurnal.ts, of which
// dayCurve below is a copy that also tells the hours; a test holds the two together). `thin` is the Studio's share
// of the ground's own day that shows (all of it under a hundredth of a bar, none from a tenth). So the ground is
// never hotter than its star's light can make it, whatever the Studio's figures say (D1000: days of 15,243 degrees
// under a star of 11,700), and agrees with them wherever they are physical.
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import { SUN_TEFF } from './light.ts';

/** Stefan and Boltzmann's constant (W m^-2 K^-4). */
export const SIGMA = 5.670374419e-8;
/** The Sun's face on the picture's scale: the Earth's sunlight (1) over the sky its disc covers. */
export const SUN_FACE = 1 / (Math.PI * (A.R_SUN / A.AU_KM) ** 2);

/**
 * A black body's brightness as the eye weighs it, against the Sun's face: two Planck terms (at 542 and 630 nm, four
 * fifths and one fifth), fitted to Planck's law under the eye's sensitivity (CIE 1931): within 2 % from 800 K to
 * 20,000 K (test/globe3d-heat.test.ts integrates it). One term at 555 nm, the first trial's, is 3 times too dark at
 * 1,000 K: the eye's red side counts for most there.
 */
export const GLOW_TERMS: ReadonlyArray<readonly [number, number]> = [[26546, 0.8], [22838, 0.2]];
/**
 * Nothing glows to the eye below about 550 degrees (Draper's point, 798 K): the light is there by Planck's law (a
 * fifty-millionth of the Earth's daylight on white paper at 800 K) and comes in over these kelvins.
 */
export const GLOW_FROM: readonly [number, number] = [760, 830];
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The light of a black body at `T` kelvin (the picture's units before the camera: the Sun's face 14,718). */
export function glowLight(T: number): number {
  if (!(T > GLOW_FROM[0])) return 0;
  let l = 0;
  for (const [k, w] of GLOW_TERMS) l += (w * (Math.exp(k / SUN_TEFF) - 1)) / (Math.exp(k / T) - 1);
  return SUN_FACE * l * smooth(GLOW_FROM[0], GLOW_FROM[1], T);
}
/**
 * A black body's colour in the picture's colours, the Sun's light white: its green and its blue against its red, each
 * as [offset, k] in (1 + offset) * exp(k * (1 / 5772 - 1 / T)) - offset, never under 0. Fitted to Planck's law under
 * the CIE observer in the picture's own primaries (sRGB), from 800 K to 12,000 K: within 0.015 (the test
 * integrates it). The stars' rule of step 1, Planck's law at three wavelengths, gives rock at 1,900 degrees a third
 * more green and four times the blue: it drew orange as tan, and a glowing ball as a painted one (the first trial).
 */
export const GLOW_HUE: readonly [readonly [number, number], readonly [number, number]] = [[0.033, 3456], [0.063, 8963.5]];
/** Its colour, as bright as white (its luminance 1): dull red, orange, yellow, white at the Sun's 5,772 K, blue-white. */
export function glowColour(T: number): Vec3 {
  const u = 1 / SUN_TEFF - 1 / Math.max(T, 300);
  const c: Vec3 = [1, Math.max(0, (1 + GLOW_HUE[0][0]) * Math.exp(GLOW_HUE[0][1] * u) - GLOW_HUE[0][0]), Math.max(0, (1 + GLOW_HUE[1][0]) * Math.exp(GLOW_HUE[1][1] * u) - GLOW_HUE[1][0])];
  const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return [c[0] / l, c[1] / l, c[2] / l];
}

// ---------------------------------------------------------------- the ground's own day
/** The column's layers in skin depths, from the surface down, and rock's thermal inertia (as the Planet Studio's). */
const LAYERS = [0.06, 0.09, 0.14, 0.2, 0.3, 0.45, 0.7, 1.05, 1.6, 2.4];
const INERTIA_ROCK = 2000;
/** The steps of a day the ground's own day is worked out in. */
export const DAY_STEPS = 64;

export interface DayCurve {
  /** The surface's temperature (K) at the end of each of the day's steps (step k: the star's hour angle (k + 0.5) / steps of a turn from midnight). */
  T: Float64Array;
  /** The light taken in at each step (W/m², after the ground's albedo). */
  q: Float64Array;
  /** Its mean, highest and lowest over the day, and the temperature were the day's light spread evenly (K). */
  mean: number; max: number; min: number; even: number;
}

/**
 * The day of ground with little or no air (the Planet Studio's dayCycle, with the hours): `overhead` the light it
 * takes in with the star overhead (W/m², after its albedo), at a latitude and for a declination of the star
 * (radians), over a day of `daySeconds`, with the ground's thermal inertia; `hold` what the air's greenhouse sends
 * back. Null where the star does not rise all day. Its mean, highest and lowest are the Studio's to a third of a
 * degree wherever the Studio's own are settled (every planet but those under some 10,000 times the Earth's light);
 * there, this one's: never above the balance.
 */
export function dayCurve(overhead: number, lat: number, dec: number, daySeconds: number, inertia: number, hold = 1): DayCurve | null {
  const N = DAY_STEPS, L = LAYERS.length, dt = daySeconds / N, emit = SIGMA / hold;
  const q = new Float64Array(N);
  let qbar = 0;
  for (let k = 0; k < N; k++) {
    const h = (2 * Math.PI * (k + 0.5)) / N - Math.PI;
    q[k] = overhead * Math.max(0, Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h));
    qbar += q[k] / N;
  }
  if (!(qbar > 1e-4 * overhead)) return null;
  const even = (qbar / emit) ** 0.25;
  const fused = Math.max(0, Math.min(1, (even - 700) / 400)), gamma = inertia + fused * Math.max(0, INERTIA_ROCK - inertia);
  const unit = gamma * Math.sqrt(daySeconds / Math.PI), pass = gamma * Math.sqrt(Math.PI / daySeconds);
  const C = LAYERS.map((t) => unit * t), G = LAYERS.slice(0, -1).map((t, i) => pass / ((t + LAYERS[i + 1]) / 2));
  const T = new Float64Array(L).fill(even), old = new Float64Array(L), a = new Float64Array(L), b = new Float64Array(L), c = new Float64Array(L), r = new Float64Array(L);
  const depth = LAYERS.map((_, i) => Math.min(1, LAYERS.slice(0, i + 1).reduce((s2, t) => s2 + t, 0) / 3));
  const surface = new Float64Array(N);
  /** One step of the day: the column a step on, its surface in balance with the light, the sky and the ground below. */
  const step = (k: number): number => {
    for (let i = 0; i < L; i++) old[i] = T[i];
    let about = old[0];
    // (Newton's method to its end. The Studio's stops after six rounds: enough but for the first lit step of a day
    // under a giant star's light, where it leaves the surface at 27,000 K: its "days of 15,243 degrees", D1000.)
    for (let it = 0; it < 60; it++) {
      for (let i = 0; i < L; i++) {
        const up = i > 0 ? G[i - 1] : 0, down = i < L - 1 ? G[i] : 0;
        a[i] = -up; c[i] = -down; b[i] = C[i] / dt + up + down; r[i] = (C[i] / dt) * old[i];
      }
      const slope = 4 * emit * about ** 3;
      b[0] += slope; r[0] += q[k] - emit * about ** 4 + slope * about;
      for (let i = 1; i < L; i++) { const m = a[i] / b[i - 1]; b[i] -= m * c[i - 1]; r[i] -= m * r[i - 1]; }
      T[L - 1] = r[L - 1] / b[L - 1];
      for (let i = L - 2; i >= 0; i--) T[i] = (r[i] - c[i] * T[i + 1]) / b[i];
      if (!(T[0] > 1)) T[0] = 1;
      const moved = Math.abs(T[0] - about);
      about = T[0];
      if (moved < 0.05) break;
    }
    return T[0];
  };
  let mean = even, max = even, min = even;
  for (let day = 0; day < 8; day++) {
    let sum = 0, hi = -Infinity, lo = Infinity;
    for (let k = 0; k < N; k++) { const t = step(k); sum += t; hi = Math.max(hi, t); lo = Math.min(lo, t); }
    const now = sum / N, settled = Math.abs(now - mean) < 0.05 && day > 1;
    mean = now; max = hi; min = lo;
    if (settled) break;
    for (let i = 0; i < L; i++) T[i] += depth[i] * (mean - T[i]);
  }
  // The hours: two days more, left alone (the Studio brings the deep layers toward the day's mean between its days,
  // to be settled sooner: the surface is some degrees warmer after midnight than before it; at 900 K that is a
  // line across the night's glow), the second written down.
  for (let k = 0; k < N; k++) step(k);
  for (let k = 0; k < N; k++) surface[k] = step(k);
  return { T: surface, q, mean, max, min, even };
}

/** The rows of latitude of the stored heat's table (south to north, the poles its first and last), as the Planet Studio's own. */
export const DAY_ROWS = 19;

/** What the ground's own day goes by: all the app tells of a planet's ground for it (HeatSpec's numbers). */
export interface GroundDay {
  /** The light the ground takes in with the star overhead (W/m², after its albedo). */
  overheadW: number;
  /** The day from noon to noon (seconds); the ground's thermal inertia; what the air's greenhouse sends back (1: none). */
  daySeconds: number; inertia: number; hold: number;
}

/**
 * The heat the ground stored by day and gives back, by latitude and hour, for a declination of the star (radians):
 * as a temperature (K), the one the ground would have from that heat alone. DAY_STEPS across (from midnight, by the
 * star's hour angle), DAY_ROWS down from the north pole. In the afternoon, the evening and the night; in the morning
 * the ground takes heat in instead, and is a little cooler than its balance (left out: under 5 % of its
 * temperature in the first hours after sunrise, nothing by noon).
 */
export function storedHeat(g: GroundDay, dec: number): Float32Array {
  const out = new Float32Array(DAY_STEPS * DAY_ROWS), emit = SIGMA / g.hold;
  for (let row = 0; row < DAY_ROWS; row++) {
    const lat = Math.PI / 2 - (row * Math.PI) / (DAY_ROWS - 1);
    const d = dayCurve(g.overheadW, lat, dec, g.daySeconds, g.inertia, g.hold);
    if (!d) continue;
    for (let k = 0; k < DAY_STEPS; k++) out[row * DAY_STEPS + k] = Math.max(0, d.T[k] ** 4 - d.q[k] / emit) ** 0.25;
  }
  return out;
}

/** The ground's temperature in balance with the star overhead (K): what its light alone makes of it at most. */
export const noonK = (g: Pick<GroundDay, 'overheadW' | 'hold'>): number => ((g.hold * Math.max(0, g.overheadW)) / SIGMA) ** 0.25;

/**
 * The share of the light of the star overhead that level ground takes in where the star's middle stands `e`
 * (radians) above its horizon, a star of radius `rho` (radians) in its sky: as the scene's program lights the ground
 * (shaders.ts aboveHorizon and sunMu, D1001: a star large in the sky lights from the part of it that is up).
 */
export function takenAt(e: number, rho: number): number {
  const s = rho > 0 ? Math.max(0, Math.min(1, (e + rho) / (2 * rho))) : e > 0 ? 1 : 0, above = s * s * (3 - 2 * s);
  const lo = Math.max(e - rho, 0), hi = e + rho;
  return above * Math.max(0, rho < 0.05 || !(hi > lo) ? Math.sin(e) : Math.sin(0.5 * (lo + hi)));
}

/**
 * The ground's temperature (K) at a moment, as the scene's program reckons it (the comment at the top): `evened` the
 * Studio's for the place, `taken` the share of the star overhead it takes in now, `stored` its table's value there.
 */
export function groundK(evened: number, thin: number, noon: number, taken: number, stored: number, starK: number): number {
  const own = (noon ** 4 * Math.max(0, taken) + stored ** 4) ** 0.25;
  return Math.min((1 - thin) * evened + thin * own, starK);
}

/**
 * With everything visible the glow's light is drawn by this power of it, so that all that glows is seen, in its own
 * colour and in its order: the planet's hottest ground as white ground is drawn, ground just red hot (RED_HOT, kelvin)
 * at JUST_SEEN of that, a dark red. (In its true proportions what glows red beside a white-hot day is a millionth of
 * it: black. The other two cameras draw it so.) 1, its true proportions, where all of the planet's ground, from its
 * coolest (`leastK`), lies within that range already.
 */
export const RED_HOT = 900, JUST_SEEN = 1 / 90;
export function glowPower(mostK: number, leastK: number): number {
  const share = glowLight(Math.min(mostK, Math.max(RED_HOT, leastK))) / Math.max(glowLight(mostK), 1e-30);
  return share >= JUST_SEEN || !(share > 0) ? 1 : Math.log(JUST_SEEN) / Math.log(share);
}

// ---------------------------------------------------------------- what the app tells of a planet's heat
/**
 * An invented planet's heat, from the Planet Studio's own figures (the app works it out: src/ui/globe-heat.ts). By
 * place on pictures `W` by `H` (longitude -180 to 180 across, rows from the north).
 */
export interface HeatSpec extends GroundDay {
  W: number; H: number;
  /**
   * For each of the year's months, the ground's temperature by place were its day evened out (K): the Studio's own
   * for the month; and where on its orbit the planet is in each (the star's longitude, radians from the northern
   * spring: the globe draws the same).
   */
  months: Float32Array[]; lambda: number[];
  /** The share of the ground's own day that shows (0 under air of a tenth of a bar or more; 1 under next to none). */
  thin: number;
  /** One face always toward its star: its ground has no day, and no heat stored from one. */
  locked: boolean;
  /** The planet's tilt (radians) and its star's face (K): no ground is hotter. */
  tilt: number; starK: number;
  /**
   * How far the planet's picture is painted with the rock's own glow, by place (0 none, 1 molten: the Studio's
   * colours for rock from 650 degrees); the dark rock such ground reflects as instead (linear light), and its
   * shade by place (1: as `rock`; the crust's own shade, which the Studio's colours lose as the rock melts).
   */
  paint: Float32Array; shade: Float32Array; rock: Vec3;
  /**
   * How far all its ground is bare rock without air (1; 0 from the air of Mars on): its picture is then taken to
   * that rock's own grey, as bright as it is painted.
   */
  bare: number;
  /**
   * The hottest the ground gets anywhere, at any hour (K): under GLOW_FROM nothing of all this is drawn; and what it
   * never falls under (K: the part of its coldest month's coldest place that its air evens out; 0 without air).
   */
  mostK: number; leastK: number;
}

/** Whether a planet's ground glows at all, anywhere, at any hour. */
export const glows = (h: HeatSpec | null | undefined): h is HeatSpec => !!h && h.mostK > GLOW_FROM[0];

/** The two months a place on the orbit (the star's longitude, radians) lies between, and how far from the first. */
export function monthsAt(lambda: number[], at: number): { a: number; b: number; t: number } {
  const n = lambda.length, turn = 2 * Math.PI, wrap = (x: number) => ((x % turn) + turn) % turn;
  if (n < 2) return { a: 0, b: 0, t: 0 };
  for (let a = 0; a < n; a++) {
    const b = (a + 1) % n, span = wrap(lambda[b] - lambda[a]), d = wrap(at - lambda[a]);
    if (span > 0 && d <= span) return { a, b, t: d / span };
  }
  return { a: 0, b: 0, t: 0 };
}

/**
 * The picture by place for the scene's program at a place on the orbit: four numbers a place (red: the evened
 * part of its temperature, (1 - thin) * evened, K, no more than the star's face; green: how far its picture is
 * painted with glow; blue: the dark rock's shade there; alpha 1).
 */
export function placePicture(h: HeatSpec, at: number, out: Float32Array = new Float32Array(h.W * h.H * 4)): Float32Array {
  const { a, b, t } = monthsAt(h.lambda, at), A0 = h.months[a], B0 = h.months[b], k = 1 - h.thin;
  for (let i = 0, n = h.W * h.H; i < n; i++) {
    out[4 * i] = k * Math.min(h.starK, A0[i] + (B0[i] - A0[i]) * t);
    out[4 * i + 1] = h.paint[i]; out[4 * i + 2] = h.shade[i]; out[4 * i + 3] = 1;
  }
  return out;
}

/** The star's declination over the planet (radians) at a place on its orbit. */
export const declinationAt = (h: Pick<HeatSpec, 'tilt'>, at: number): number => Math.asin(Math.sin(h.tilt) * Math.sin(at));
