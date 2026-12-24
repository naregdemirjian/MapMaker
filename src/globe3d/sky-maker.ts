// The sky behind the globe, made by the app itself (D1040): a galaxy seen from a place inside it. Nothing here is
// taken from a photograph or a star map: the sky is worked out from causes (the galaxy's disc of old stars, its bulge
// and bar, its arms, the dust in front of the light, young stars and their pink clouds along the arms) and its fine
// shapes are drawn by lot from a seed (which cloud stands where, which star is the bright one).
//
// What it gives is the sky in the form the globe draws (D444): the smooth light as a picture (`glowRows`: the light
// of all the stars too faint to stand alone, the pink clouds, the neighbouring galaxies), and the stars that stand
// alone as points (`stars`). The galaxy and the place are its inputs: the same galaxy seen from another place has the
// same clouds and arms, seen from there. Lengths are kiloparsecs about the galaxy's middle; its disc lies in z = 0 and
// turns clockwise seen from +z; light is counted in stars of magnitude 0 (a steradian of sky for the glow).
import { wavesOf, wallsOf, lotOf, bellOf, type Waves } from './sky-noise.ts';

export type V3 = [number, number, number];
const RAD = Math.PI / 180, TAU = 2 * Math.PI;
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sech2 = (u: number): number => { const e = Math.exp(-2 * Math.abs(u)); return (4 * e) / ((1 + e) * (1 + e)); };

// ---------------------------------------------------------------- the galaxy and the place
/** A neighbouring galaxy in the sky: drawn by rule, its patches by lot. */
export interface SkyCompanion {
  /** Where it stands and which way its long side lies (directions in the galaxy's axes). */
  to: V3; along: V3;
  /** Its long side's scale on the sky (radians) and its short side against the long. */
  size: number; flat: number;
  /** All its light as one star's magnitude, and its stars' temperature (K). */
  mag: number; teff: number;
  /** A ragged dwarf with a bar and knots of young stars, or a spiral's tilted disc with a bright middle. */
  kind: 'cloud' | 'disc';
  seed: number;
}

export interface SkyGalaxy {
  seed: number;
  /** The old stars' disc: how fast it thins outward and upward; a thicker, fainter one within it; where it ends. */
  disc: { length: number; height: number; thickLength: number; thickHeight: number; thickShare: number; end: number };
  /** The bulge and its bar: half-lengths along the bar, across it and upward; where the bar points (radians from +x); its middle's light against the disc's at 8.2 kpc. */
  bulge: { axes: V3; angle: number; light: number };
  /**
   * The arms: how many, how steeply they wind outward, where they leave the bar and where they end, where the first
   * one starts (radians), how wide the young stars' and the gas's lanes are, each arm's strength in turn; and short
   * arms between them (`spurs`: through this radius at this angle, half as long as this many radians).
   */
  arms: { count: number; pitch: number; from: number; to: number; phase: number; width: number; weights: number[]; spurs: Array<{ R: number; phi: number; half: number; weight: number }> };
  /** The young stars: how fast they thin outward and upward, and how uneven their crowds are. */
  young: { length: number; height: number; rough: number };
  /**
   * The dust: how fast it thins outward and upward; how much light it takes in a kiloparsec between the arms at 8.2
   * kpc (optical depth, yellow-green); how much more in an arm's lane; the hole about the bar; how high the gas's
   * waves must run for a cloud to stand (the higher, the fewer and denser the clouds); its largest clouds (kpc) and
   * how far the disc's turning draws them out; the bubbles that young stars have blown in it (kpc across), in whose
   * walls the gas is gathered (`walls`: how much a wall favours a cloud); and how far the layer's middle wanders up
   * and down from place to place (`waves`, kpc).
   */
  dust: { length: number; height: number; perKpc: number; inArms: number; hole: number; rough: number; largest: number; wound: number; bubbles: number; walls: number; waves: number };
  /** Pink clouds of glowing gas about young clusters: how many in the whole disc. */
  pink: { count: number; light: number };
  companions: SkyCompanion[];
}

export interface SkyPlace {
  /** Where the eye is, in the galaxy. */
  at: V3;
  /** The picture's axes: the galaxy's x, y and z written in them, as rows of nine numbers (picture = axes · galaxy). */
  axes: number[];
  /** The hollow about the eye, swept clear of dust (kpc). */
  bubble: number;
  /**
   * A tilted ring of nearby clouds and young stars about the eye (as the Sun's Gould Belt): its middle (in the
   * galaxy), the way it faces, its radius, width and depth (kpc), its dust (as the galaxy's `perKpc`), how high the
   * gas's waves must run there for a cloud, and how many times the disc's young stars it holds.
   */
  belt: { middle: V3; faces: V3; radius: number; width: number; depth: number; dust: number; rough: number; stars: number } | null;
  /**
   * How the dust's layer leans about the eye (as the clouds near the Sun do: north of the plane toward the galaxy's
   * middle, south of it on the far side): the way it rises (in the galaxy's plane), how steeply, and how far out the
   * lean holds (kpc).
   */
  lean: { toward: V3; slope: number; reach: number } | null;
  /**
   * The clouds near the eye, each a thing of its own (as Taurus, Ophiuchus or the Coalsack near the Sun): how many
   * stand over a square kiloparsec of the disc, how far out they are told apart one by one (kpc), how high above and
   * below the dust's layer they stand (kpc), a usual cloud's half length (kpc), how many of them stand in the ring
   * (a share), and its densest gas (optical depth a kiloparsec).
   */
  clouds: { count: number; reach: number; height: number; size: number; inRing: number; dust: number } | null;
  /** The faintest star that stands alone as a point (magnitude). */
  limit: number;
}

/** The galaxy's axes in the sky's own (the Earth's equator and equinox of 2000): its middle and its north pole where the real ones stand. */
export function milkyWayAxes(): number[] {
  const dir = (raDeg: number, decDeg: number): V3 => [Math.cos(decDeg * RAD) * Math.cos(raDeg * RAD), Math.cos(decDeg * RAD) * Math.sin(raDeg * RAD), Math.sin(decDeg * RAD)];
  const x = dir(266.40499, -28.93617), z0 = dir(192.85948, 27.12825);
  // (Made square to each other exactly.)
  const d = x[0] * z0[0] + x[1] * z0[1] + x[2] * z0[2];
  let z: V3 = [z0[0] - d * x[0], z0[1] - d * x[1], z0[2] - d * x[2]];
  const l = Math.hypot(z[0], z[1], z[2]);
  z = [z[0] / l, z[1] / l, z[2] / l];
  const y: V3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

/** A direction in the galaxy's axes from its longitude and latitude as seen from the place (degrees; longitude 0 toward +x). */
export const galactic = (lonDeg: number, latDeg: number): V3 =>
  [Math.cos(latDeg * RAD) * Math.cos(lonDeg * RAD), Math.cos(latDeg * RAD) * Math.sin(lonDeg * RAD), Math.sin(latDeg * RAD)];

/**
 * A galaxy like ours, by what is known of ours in round numbers (facts, from no picture): a disc thinning by 3.1 kpc,
 * a bar 27° from the line to the Sun, four arms winding at 12.5°, the Sun's own short arm, dust thinning by 3.5 kpc
 * with a hole about the bar; and three neighbours where the real ones stand, of their real sizes: the two Magellanic
 * Clouds and the Andromeda galaxy.
 */
export function ourGalaxy(): SkyGalaxy {
  return {
    seed: 20261224,
    disc: { length: 3.5, height: 0.4, thickLength: 3.6, thickHeight: 1.6, thickShare: 0.08, end: 15 },
    bulge: { axes: [1.6, 0.62, 0.52], angle: (180 - 27) * RAD, light: 15 },
    arms: {
      count: 4, pitch: 12.5 * RAD, from: 3.3, to: 15, phase: -0.218, width: 0.36, weights: [1, 0.75, 1, 0.75],
      spurs: [{ R: 8.33, phi: Math.PI, half: 0.33, weight: 0.7 }],
    },
    young: { length: 4.4, height: 0.1, rough: 1.25 },
    dust: { length: 3.5, height: 0.09, perKpc: 0.45, inArms: 1.5, hole: 2.9, rough: 1.9, largest: 0.5, wound: 1.0, bubbles: 0.3, walls: 0.8, waves: 0.035 },
    pink: { count: 1700, light: 0.32 },
    companions: [
      // The Large and the Small Magellanic Cloud, the Andromeda galaxy, the Triangulum galaxy.
      { to: galactic(280.47, -32.89), along: galactic(280.47 + 6, -32.89 + 2.5), size: 2.1 * RAD, flat: 0.82, mag: 0.1, teff: 6600, kind: 'cloud', seed: 11 },
      { to: galactic(302.81, -44.33), along: galactic(302.81 - 3, -44.33 + 3.2), size: 0.95 * RAD, flat: 0.6, mag: 2.0, teff: 7200, kind: 'cloud', seed: 12 },
      { to: galactic(121.17, -21.57), along: galactic(121.17 + 2.4, -21.57 + 1.9), size: 0.62 * RAD, flat: 0.3, mag: 3.4, teff: 5200, kind: 'disc', seed: 13 },
      { to: galactic(133.61, -31.33), along: galactic(133.61 + 1, -31.33 + 2), size: 0.2 * RAD, flat: 0.62, mag: 5.7, teff: 6800, kind: 'disc', seed: 14 },
    ],
  };
}

/** The Sun's place in it: 8.2 kpc out, a little above the plane, in a hollow, within a tilted ring of nearby clouds. */
export function sunsPlace(): SkyPlace {
  const at: V3 = [-8.2, 0, 0.02], tilt = 18 * RAD, top = 20 * RAD, off = galactic(150, 0);
  return {
    at, axes: milkyWayAxes(), bubble: 0.11,
    belt: {
      middle: [at[0] + 0.1 * off[0], at[1] + 0.1 * off[1], at[2] - 0.01],
      faces: [-Math.sin(tilt) * Math.cos(top), -Math.sin(tilt) * Math.sin(top), Math.cos(tilt)],
      radius: 0.3, width: 0.13, depth: 0.06, dust: 1.2, rough: 1.9, stars: 8,
    },
    lean: { toward: galactic(20, 0), slope: Math.tan(3.5 * RAD), reach: 0.7 },
    clouds: { count: 46, reach: 1.3, height: 0.045, size: 0.014, inRing: 0.3, dust: 34 },
    limit: 10.0,
  };
}

// ---------------------------------------------------------------- the stars' own light
/**
 * How many stars a cubic parsec holds near the Sun for each magnitude of their own light, M = -7 to 13 (round numbers
 * after the textbooks' tables); and the share of them that is young (hot stars still near where they were born, and
 * the supergiants they become). The rest are the disc's old stars: giants where bright, dwarfs where faint.
 */
const LF_FROM = -7;
const LF_ALL = [4.5e-9, 3.2e-8, 1.4e-7, 6.5e-7, 2.6e-6, 1e-5, 4.2e-5, 1.5e-4, 2e-4, 3.3e-4, 6.8e-4, 1.2e-3, 2.1e-3, 2.8e-3, 3e-3, 3.8e-3, 5e-3, 7e-3, 9e-3, 1.1e-2, 1.1e-2];
const LF_YOUNG = [1, 1, 1, 1, 0.95, 0.9, 0.72, 0.5, 0.45, 0.3, 0.08, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
/** A hot star's temperature (K) by its own light, on the main sequence (M = -7 to 13). */
const MS_TEFF = [38000, 35000, 31000, 26500, 22000, 17500, 13500, 10300, 8900, 7700, 6750, 6150, 5700, 5200, 4650, 4250, 3950, 3750, 3550, 3350, 3200];
const tableAt = (t: readonly number[], M: number): number => {
  const u = clamp(M - LF_FROM, 0, t.length - 1.0001), i = Math.floor(u), f = u - i;
  return t[i] + (t[i + 1] - t[i]) * f;
};
/** Stars a cubic parsec and magnitude: all, and the young ones' share. */
export const starsPerPc3 = (M: number): number => Math.exp(tableAt(LF_ALL.map(Math.log), M));
const LOG_ALL = LF_ALL.map(Math.log);
const lfAll = (M: number): number => Math.exp(tableAt(LOG_ALL, M));
const lfYoungShare = (M: number): number => tableAt(LF_YOUNG, M);

/**
 * A star's colour by its temperature, as bright as white: a glowing body's light (Planck's law) weighed as the eye
 * weighs it (the colour-matching curves of 1931, in C. Wyman's and others' short form of 2013) and written in the
 * screen's red, green and blue, with the Sun's light as white. Worked out once for 96 temperatures.
 */
const COLOUR_N = 96, COLOUR_FROM = Math.log(1500), COLOUR_STEP = (Math.log(60000) - COLOUR_FROM) / (COLOUR_N - 1);
const COLOURS = ((): Float64Array => {
  const lobe = (l: number, mu: number, s1: number, s2: number): number => { const t = (l - mu) / (l < mu ? s1 : s2); return Math.exp(-0.5 * t * t); };
  const seen = (T: number): V3 => {
    let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 780; l += 5) {
      const B = Math.pow(l / 550, -5) / (Math.exp(1.438777e7 / (l * T)) - 1);
      X += B * (1.056 * lobe(l, 599.8, 37.9, 31.0) + 0.362 * lobe(l, 442.0, 16.0, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2));
      Y += B * (0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1));
      Z += B * (1.217 * lobe(l, 437.0, 11.8, 36.0) + 0.681 * lobe(l, 459.0, 26.0, 13.8));
    }
    return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
  };
  const sun = seen(5772), t = new Float64Array(COLOUR_N * 3);
  for (let i = 0; i < COLOUR_N; i++) {
    const c = seen(Math.exp(COLOUR_FROM + i * COLOUR_STEP)), r = Math.max(c[0] / sun[0], 0), g = Math.max(c[1] / sun[1], 0), b = Math.max(c[2] / sun[2], 0), l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    t[3 * i] = r / l; t[3 * i + 1] = g / l; t[3 * i + 2] = b / l;
  }
  return t;
})();
export function skyColour(teffK: number): V3 {
  const u = clamp((Math.log(clamp(teffK, 1500, 60000)) - COLOUR_FROM) / COLOUR_STEP, 0, COLOUR_N - 1.0001), i = Math.floor(u), f = u - i, t = COLOURS;
  return [t[3 * i] + (t[3 * i + 3] - t[3 * i]) * f, t[3 * i + 1] + (t[3 * i + 4] - t[3 * i + 1]) * f, t[3 * i + 2] + (t[3 * i + 5] - t[3 * i + 2]) * f];
}

/** How much more of red, yellow-green and blue light the dust takes, against yellow-green: it reddens what shines through it. */
export const DUST_COLOUR: V3 = [0.74, 1.0, 1.24];
/** The glow of hot gas (hydrogen's red with a little of its blue-green): pink. */
const PINK: V3 = [1.0, 0.31, 0.42];
/** The light's weights of the eye. */
const lumOf = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// (The waves' turn from one size to the next: so that no two sizes line up.)
const M00 = 0.0, M01 = 0.8, M02 = 0.6, M10 = -0.8, M11 = 0.36, M12 = -0.48, M20 = -0.6, M21 = -0.48, M22 = 0.64;
const LAC = 2.03;

export interface SkyStars {
  n: number;
  /** Each star's direction in the picture's axes, its magnitude, its colour (as bright as white). */
  dir: Float32Array; mag: Float32Array; rgb: Float32Array;
}

/** A cloud near the eye: its middle, its own three directions, its half sizes along them (kpc), its densest gas, how long its streamers are drawn, how they bend. */
interface Cloud { x: number; y: number; z: number; l: V3; m: V3; n: V3; long: number; across: number; thick: number; dens: number; stretch: number; seed: number; bend: number }
interface Pink { x: number; y: number; z: number; r: number; light: number; kind: number; seed: number }

// ---------------------------------------------------------------- the sky
export class Sky {
  readonly g: SkyGalaxy;
  readonly p: SkyPlace;
  private wDust: Waves; private wWarp: Waves; private wThread: Waves; private wYoung: Waves; private wPink: Waves; private wWall: Waves;
  private tanP: number; private sinP: number;
  private barC: number; private barS: number;
  /** (arms: written by `arms`) */
  private armGas = 0; private armStar = 0;
  /** How much of each kind's light comes from stars fainter than a magnitude of their own (M = -9 … 15, quarters). */
  private faintYoung: Float64Array; private faintOld: Float64Array;
  /** The light of a cubic parsec near the Sun (stars of magnitude 0 at 10 pc): the young stars', the old ones'. */
  readonly lightYoung: number; readonly lightOld: number;
  private colYoung: V3; private colOld: V3; private colInner: V3; private colBulge: V3; private colThick: V3;
  private pinks: Pink[] = [];
  /** The near clouds, and which of them reach into each cell of space about the eye. */
  private clouds: Cloud[] = []; private cloudFrom = new Int32Array(1); private cloudList = new Int32Array(0);
  private cloudLow: V3 = [0, 0, 0]; private cloudN: [number, number, number] = [0, 0, 0];
  private dustVar: Float64Array; private dustMean = new Float64Array(WALL_BLURS); private beltMean = new Float64Array(WALL_BLURS);
  private youngAtSun: number; private beltVar = 1;

  constructor(g: SkyGalaxy, p: SkyPlace) {
    this.g = g; this.p = p;
    this.wDust = wavesOf(g.seed + 1); this.wWarp = wavesOf(g.seed + 2); this.wThread = wavesOf(g.seed + 3); this.wYoung = wavesOf(g.seed + 4); this.wPink = wavesOf(g.seed + 5); this.wWall = wallsOf(g.seed + 6);
    this.tanP = Math.tan(g.arms.pitch); this.sinP = Math.sin(g.arms.pitch);
    this.barC = Math.cos(g.bulge.angle); this.barS = Math.sin(g.bulge.angle);
    // The light a kind gives, and the share of it from its faint stars.
    const n = (15 + 9) * 4 + 1;
    this.faintYoung = new Float64Array(n); this.faintOld = new Float64Array(n);
    let ly = 0, lo = 0;
    for (let i = n - 1; i >= 0; i--) {
      const M = -9 + i / 4 + 0.125;
      if (M >= LF_FROM - 0.5 && M <= 13.5) { const f = lfAll(M) * Math.pow(10, -0.4 * M) * 0.25, y = lfYoungShare(M); ly += f * y; lo += f * (1 - y); }
      this.faintYoung[i] = ly; this.faintOld[i] = lo;
    }
    for (let i = 0; i < n; i++) { this.faintYoung[i] /= ly; this.faintOld[i] /= lo; }
    this.lightYoung = ly; this.lightOld = lo;
    this.colYoung = skyColour(15000); this.colOld = skyColour(5700); this.colInner = skyColour(4500); this.colBulge = skyColour(3900); this.colThick = skyColour(5300);
    // (The waves' share of the spread, size by size: so that the dust's mean stays the same however many sizes are told apart.)
    this.dustVar = new Float64Array(16);
    let v = 0;
    for (let k = 0; k < 16; k++) { v += Math.pow(DUST_GAIN, 2 * k); this.dustVar[k] = v; }
    // (The clouds' mean, by how far a bubble's wall is blurred from where the eye is: so that the dust's mean stays
    // the same from any distance. Tried at places by lot.)
    this.beltVar = 0;
    for (let k = 0; k < BELT_SIZES; k++) this.beltVar += Math.pow(BELT_GAIN, 2 * k);
    const spread = Math.sqrt(1 + DUST_GREAT_ROUGH * DUST_GREAT_ROUGH), lot = lotOf(g.seed + 9), N = 6000;
    for (let i = 0; i < N; i++) {
      const dw = this.wWall(lot() * 200, lot() * 200, lot() * 200) * g.dust.bubbles;
      for (let k = 0; k < WALL_BLURS; k++) {
        const ws = DUST_WALL * Math.pow(WALL_BLUR, k), bonus = g.dust.walls * (DUST_WALL / ws) * Math.exp((-0.5 * dw * dw) / (ws * ws));
        this.dustMean[k] += above(bonus, g.dust.rough, spread) / N; this.beltMean[k] += above(bonus, p.belt?.rough ?? 0, spread) / N;
      }
    }
    this.youngAtSun = 1;
    this.youngAtSun = this.youngBase(-8.2, 0, 0, 8.2) || 1;
    this.makePinks();
    this.makeClouds();
  }

  // -------------------------------------------------------------- the galaxy's parts
  /** The arms at a place: how much of an arm's young stars and of its lane of gas is here (0 to about 1). */
  private arms(x: number, y: number, R: number): void {
    const a = this.g.arms;
    if (R < a.from * 0.7 || R > a.to + 3) { this.armGas = 0; this.armStar = 0; return; }
    const phi = Math.atan2(y, x), n = a.count;
    const t = ((phi - a.phase - Math.log(R / a.from) / this.tanP) * n) / TAU, k = Math.round(t);
    // (How far from the arm's middle line, kpc; ahead of it in angle is its inner side, where the gas piles up.)
    const d = ((t - k) * TAU * R * this.sinP) / n;
    const w = a.weights[((k % n) + n) % n] * smooth(a.from * 0.85, a.from * 1.2, R) * (1 - smooth(a.to, a.to + 3, R));
    const ws = a.width, wg = a.width * 0.75, dg = d - 0.1;
    let star = w * Math.exp((-0.5 * d * d) / (ws * ws)), gas = w * Math.exp((-0.5 * dg * dg) / (wg * wg));
    for (const s of a.spurs) {
      let dphi = phi - s.phi;
      dphi -= TAU * Math.round(dphi / TAU);
      if (Math.abs(dphi) > 3 * s.half) continue;
      const Rs = s.R * Math.exp(dphi * this.tanP), ds = (Rs - R) * 0.976, along = s.weight * Math.exp((-0.5 * dphi * dphi) / (s.half * s.half)), dq = ds - 0.08;
      star += along * Math.exp((-0.5 * ds * ds) / (ws * ws * 0.7)); gas += 0.5 * along * Math.exp((-0.5 * dq * dq) / (wg * wg * 0.7));   // (a short arm has gathered less gas)
    }
    this.armStar = star; this.armGas = gas;
  }

  /** The disc's old stars at a place, against their number near the Sun. */
  private oldAt(R: number, z: number): number { return this.oldPart(R, z, this.g.disc.height, 1, 1); }
  /** ...its thin part alone standing `height` high, or its thick part alone, or both. */
  private oldPart(R: number, z: number, height: number, thin: number, thick: number): number {
    const d = this.g.disc;
    if (R > d.end + 4) return 0;
    const edge = R > d.end ? Math.exp(-(R - d.end) / 0.9) : 1;
    // (Within the bar's reach the disc stops thickening: the bar has taken its stars.)
    const inner = 1 - 0.75 * Math.exp(-Math.pow(R / 2.3, 4));
    // (Outward the disc's pull weakens and its stars stand higher.)
    const flare = R > 8.2 ? 1 + DISC_FLARE * (R - 8.2) : 1;
    return edge * inner * (thin * Math.exp(-(R - 8.2) / d.length) * sech2(z / (height * flare)) + thick * d.thickShare * Math.exp(-(R - 8.2) / d.thickLength) * sech2(z / d.thickHeight));
  }

  /** The bulge and its bar: a box-like body of old stars, against the disc's old stars near the Sun. */
  private bulgeAt(x: number, y: number, z: number): number {
    const b = this.g.bulge, xb = (x * this.barC + y * this.barS) / b.axes[0], yb = (-x * this.barS + y * this.barC) / b.axes[1], zb = z / b.axes[2];
    const q = xb * xb + yb * yb, rs2 = Math.sqrt(q * q + zb * zb * zb * zb);
    if (rs2 > 16) return 0;
    const r2 = x * x + y * y + 4 * z * z;
    // (Its box, a long thin bar beyond it, and the crowded middle.)
    const xl = (x * this.barC + y * this.barS) / (2.4 * b.axes[0]), yl = (-x * this.barS + y * this.barC) / (0.55 * b.axes[1]), zl = z / (0.42 * b.axes[2]), long = xl * xl * xl * xl + yl * yl + zl * zl;
    return b.light * (Math.exp(-0.5 * rs2) + 0.11 * Math.exp(-0.5 * long) + 3.2 * Math.exp(-Math.sqrt(r2) / 0.11));
  }

  /** The young stars before their crowds: thin, along the arms, and in the place's own ring of clouds. */
  private youngBase(x: number, y: number, z: number, R: number): number {
    const yg = this.g.young;
    let v = 0;
    if (Math.abs(z) < 8 * yg.height && R < this.g.disc.end + 3) {
      this.arms(x, y, R);
      const a = this.armStar, edge = R > this.g.disc.end ? Math.exp(-(R - this.g.disc.end) / 0.8) : 1, inner = smooth(2.2, 3.6, R);
      v = edge * inner * Math.exp(-(R - 8.2) / yg.length) * sech2(z / yg.height) * (0.25 + 2.2 * a * Math.sqrt(a));
    }
    const b = this.p.belt;
    if (b && b.stars > 0) v += b.stars * 0.5 * this.beltAt(x, y, z, 1.5);
    return v / this.youngAtSun;
  }

  /** The place's ring of nearby clouds: 1 in its middle line, thinning across and upward (`wide`: how many times wider). */
  private beltAt(x: number, y: number, z: number, wide: number): number {
    const b = this.p.belt!;
    const qx = x - b.middle[0], qy = y - b.middle[1], qz = z - b.middle[2];
    const h = qx * b.faces[0] + qy * b.faces[1] + qz * b.faces[2];
    if (Math.abs(h) > 4 * b.depth * wide) return 0;
    const r = Math.sqrt(Math.max(qx * qx + qy * qy + qz * qz - h * h, 0)), dr = (r - b.radius) / (b.width * wide);
    if (Math.abs(dr) > 3.5) return 0;
    return Math.exp(-0.5 * dr * dr) * Math.exp((-0.5 * h * h) / (b.depth * b.depth * wide * wide));
  }

  /**
   * The young stars at a place, against their number near the Sun before their crowds: gathered into crowds of 30 to
   * 600 pc by lot (`sizes`: how many sizes of crowd can be told apart from where the eye is).
   */
  youngAt(x: number, y: number, z: number, R: number, sizes: number): number {
    const base = this.youngBase(x, y, z, R);
    if (base < 1e-5) return 0;
    const w = this.wYoung, f = 1 / 0.6, s = this.g.young.rough;
    let px = x * f + 11.3, py = y * f + 5.7, pz = z * f * 2.2 + 3.1, a = 1, sum = 0, v = 0;
    const n = Math.min(sizes, 5);
    for (let k = 0; k < n; k++) {
      const wk = Math.min(1, n - k);
      sum += a * wk * w(px, py, pz); v += a * a * wk * wk;
      const qx = LAC * (M00 * px + M01 * py + M02 * pz) + 1.7, qy = LAC * (M10 * px + M11 * py + M12 * pz) + 9.2, qz = LAC * (M20 * px + M21 * py + M22 * pz) + 4.4;
      px = qx; py = qy; pz = qz; a *= 0.72;
    }
    if (v <= 0) return base;
    const e = (s * sum) / Math.sqrt(YOUNG_VAR);
    return base * Math.min(Math.exp(e - (0.5 * s * s * v) / YOUNG_VAR), YOUNG_MOST);
  }

  /**
   * The dust at a place: how much yellow-green light it takes in a kiloparsec (optical depth). A thin layer, thicker
   * along the arms' inner lanes, with a hole about the bar and a knot in the very middle; in it, clouds of every size
   * from the largest down, drawn out by the disc's turning and by eddies, with threads where the gas is pressed.
   * `sizes`: how many sizes of cloud, each half the one before, can be told apart from where the eye is.
   */
  dustAt(x: number, y: number, z: number, R: number, sizes: number): number {
    return this.layerDust(x, y, z, R, sizes) + this.cloudDust(x, y, z, sizes);
  }

  /** How high the dust's layer's middle stands at a place of the disc (kpc). */
  private layerAt(x: number, y: number): number {
    const d = this.g.dust, ww = this.wWarp, ln = this.p.lean;
    let up = 0;
    if (d.waves > 0) up -= d.waves * (ww(x * 0.42 + 3.1, y * 0.42 + 9.7, 0.37) + 0.5 * ww(x * 1.07 + 7.9, y * 1.07 + 1.3, 2.71));
    if (ln) { const qx = x - this.p.at[0], qy = y - this.p.at[1]; up += ln.slope * (qx * ln.toward[0] + qy * ln.toward[1]) * Math.exp((-0.5 * (qx * qx + qy * qy)) / (ln.reach * ln.reach)); }
    return up;
  }

  // -------------------------------------------------------------- the near clouds
  /** The clouds near the eye, placed by lot in the dust's layer and in the place's ring. */
  private makeClouds(): void {
    const c = this.p.clouds;
    if (!c || c.count <= 0) return;
    const lot = lotOf(this.g.seed + 131), bell = bellOf(lot), at = this.p.at, want = Math.round(c.count * Math.PI * c.reach * c.reach);
    const b = this.p.belt;
    let u: V3 = [1, 0, 0], v: V3 = [0, 1, 0];
    if (b) {
      const f = b.faces, ux: V3 = Math.abs(f[2]) < 0.9 ? [f[1], -f[0], 0] : [1, 0, 0], ul = Math.hypot(ux[0], ux[1], ux[2]);
      u = [ux[0] / ul, ux[1] / ul, ux[2] / ul]; v = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    }
    for (let i = 0; i < want; i++) {
      let x: number, y: number, z: number;
      if (b && lot() < c.inRing) {
        const a = TAU * lot(), r = b.radius + b.width * bell(), hgt = b.depth * 0.8 * bell(), f = b.faces;
        x = b.middle[0] + r * (Math.cos(a) * u[0] + Math.sin(a) * v[0]) + hgt * f[0]; y = b.middle[1] + r * (Math.cos(a) * u[1] + Math.sin(a) * v[1]) + hgt * f[1]; z = b.middle[2] + r * (Math.cos(a) * u[2] + Math.sin(a) * v[2]) + hgt * f[2];
      } else {
        const r = c.reach * Math.sqrt(lot()), phi = TAU * lot();
        x = at[0] + r * Math.cos(phi); y = at[1] + r * Math.sin(phi); z = this.layerAt(x, y) + c.height * bell();
      }
      // Its size (few large, many small), its shape (long: drawn out), its own direction (mostly along the disc), how
      // dense, how far its gas is drawn into streamers.
      const long = c.size * Math.exp(0.55 * bell()), across = long * (0.25 + 0.3 * lot()), thick = across * (0.55 + 0.45 * lot());
      const az = TAU * lot(), tilt = 0.45 * bell(), roll = TAU * lot(), ct = Math.cos(tilt), st = Math.sin(tilt);
      const l: V3 = [Math.cos(az) * ct, Math.sin(az) * ct, st], m0: V3 = [-Math.sin(az), Math.cos(az), 0], n0: V3 = [l[1] * m0[2] - l[2] * m0[1], l[2] * m0[0] - l[0] * m0[2], l[0] * m0[1] - l[1] * m0[0]];
      const cr = Math.cos(roll), sr = Math.sin(roll);
      const m: V3 = [cr * m0[0] + sr * n0[0], cr * m0[1] + sr * n0[1], cr * m0[2] + sr * n0[2]], n: V3 = [cr * n0[0] - sr * m0[0], cr * n0[1] - sr * m0[1], cr * n0[2] - sr * m0[2]];
      const dens = c.dust * Math.exp(0.5 * bell()), stretch = 5 + 6 * lot(), seed = lot() * 400, bend = 0.5 + 0.7 * lot();
      const ex = x - at[0], ey = y - at[1], ez = z - at[2];
      if (Math.sqrt(ex * ex + ey * ey + ez * ez) < this.p.bubble + 2.5 * long) continue;                    // (none about the eye itself)
      this.clouds.push({ x, y, z, l, m, n, long, across, thick, dens, stretch, seed, bend });
    }
    // Which clouds reach into which cell of space.
    const G = CLOUD_CELL, pad = 0.3, lo: V3 = [at[0] - c.reach - pad, at[1] - c.reach - pad, at[2] - 0.6];
    const nx = Math.ceil((2 * (c.reach + pad)) / G), ny = nx, nz = Math.ceil(1.2 / G), cells: number[][] = [];
    for (let i = 0; i < nx * ny * nz; i++) cells.push([]);
    this.clouds.forEach((k, id) => {
      // (Its box: three half sizes along each of its own axes, laid along the galaxy's.)
      const hx = 3 * (Math.abs(k.l[0]) * k.long + Math.abs(k.m[0]) * k.across + Math.abs(k.n[0]) * k.thick), hy = 3 * (Math.abs(k.l[1]) * k.long + Math.abs(k.m[1]) * k.across + Math.abs(k.n[1]) * k.thick), hz = 3 * (Math.abs(k.l[2]) * k.long + Math.abs(k.m[2]) * k.across + Math.abs(k.n[2]) * k.thick);
      const x0 = Math.max(0, Math.floor((k.x - hx - lo[0]) / G)), x1 = Math.min(nx - 1, Math.floor((k.x + hx - lo[0]) / G)), y0 = Math.max(0, Math.floor((k.y - hy - lo[1]) / G)), y1 = Math.min(ny - 1, Math.floor((k.y + hy - lo[1]) / G)), z0 = Math.max(0, Math.floor((k.z - hz - lo[2]) / G)), z1 = Math.min(nz - 1, Math.floor((k.z + hz - lo[2]) / G));
      for (let iz = z0; iz <= z1; iz++) for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) cells[ix + nx * (iy + ny * iz)].push(id);
    });
    this.cloudFrom = new Int32Array(cells.length + 1);
    let total = 0;
    cells.forEach((list, i) => { this.cloudFrom[i] = total; total += list.length; });
    this.cloudFrom[cells.length] = total;
    this.cloudList = new Int32Array(total);
    cells.forEach((list, i) => this.cloudList.set(list, this.cloudFrom[i]));
    this.cloudLow = lo; this.cloudN = [nx, ny, nz];
  }

  /**
   * The near clouds' dust at a place. A cloud is densest in its middle and thins outward; its gas is gathered where
   * the waves run high, and the waves are long along the cloud's own direction: streamers, a dense head, frayed ends.
   */
  private cloudDust(x: number, y: number, z: number, sizes: number): number {
    const N = this.cloudN;
    if (N[0] === 0) return 0;
    const G = CLOUD_CELL, lo = this.cloudLow, ix = Math.floor((x - lo[0]) / G), iy = Math.floor((y - lo[1]) / G), iz = Math.floor((z - lo[2]) / G);
    if (ix < 0 || iy < 0 || iz < 0 || ix >= N[0] || iy >= N[1] || iz >= N[2]) return 0;
    const cell = ix + N[0] * (iy + N[1] * iz), from = this.cloudFrom[cell], to = this.cloudFrom[cell + 1];
    if (from === to) return 0;
    const w = this.wDust, ww = this.wWarp, dot = (this.g.dust.largest * Math.pow(2, 1 - Math.max(sizes, 0))) / 2.2;
    let rho = 0;
    for (let i = from; i < to; i++) {
      const k = this.clouds[this.cloudList[i]], dx = x - k.x, dy = y - k.y, dz = z - k.z;
      const ul = dx * k.l[0] + dy * k.l[1] + dz * k.l[2], um = dx * k.m[0] + dy * k.m[1] + dz * k.m[2], un = dx * k.n[0] + dy * k.n[1] + dz * k.n[2];
      const a = ul / k.long, b = um / k.across, c = un / k.thick, r2 = a * a + b * b + c * c;
      if (r2 >= 9) continue;
      const E = Math.exp(-0.5 * r2), fade = (1 - r2 / 9) * (1 - r2 / 9);
      // (The waves' largest size: a third of the cloud's width; along the cloud, `stretch` times as long. The
      // streamers bend together, gently.)
      const g = CLOUD_GRAIN * k.across, f = 1 / g;
      let qx = (ul * f) / k.stretch + k.seed, qy = um * f + 1.7 * k.seed, qz = un * f + 0.3 * k.seed;
      qy += k.bend * ww(qx * 0.8 + 3.3, k.seed, 7.1); qz += k.bend * ww(qx * 0.8 + 9.1, 4.4, k.seed);
      const nb = clamp(Math.log2(g / (2.2 * dot)) + 1, 0, CLOUD_SIZES);
      let amp = 1, sum = 0, got = 0, low = 0, lowGot = 0;
      for (let j = 0; j < nb; j++) {
        const wj = Math.min(1, nb - j), wv = w(qx, qy, qz);
        sum += amp * wj * wv; got += amp * amp * wj * wj;
        if (j < CLOUD_SHEETS) { low += amp * wj * wv; lowGot += amp * amp * wj * wj; }
        const rx = LAC * (M00 * qx + M01 * qy + M02 * qz) + 2.9, ry = LAC * (M10 * qx + M11 * qy + M12 * qz) + 6.1, rz = LAC * (M20 * qx + M21 * qy + M22 * qz) + 4.7;
        qx = rx; qy = ry; qz = rz; amp *= CLOUD_GAIN;
      }
      // A thin veil lies through the whole cloud, uneven. In it the gas is pressed into sheets, where its larger
      // waves pass through nothing: seen from the side a sheet is a dark vein, long along the cloud, branching where
      // sheets meet, frayed by the smaller waves; seen flat it is a veil. (A sheet thinner than a dot is counted as
      // wide as the dot, and as much fainter; so is one whose waves cannot be told apart from here.)
      const s1 = sum / Math.sqrt(CLOUD_VAR), share = got / CLOUD_VAR;
      const veil = CLOUD_VEIL * E * Math.exp(CLOUD_VEIL_ROUGH * s1 - 0.5 * CLOUD_VEIL_ROUGH * CLOUD_VEIL_ROUGH * share);
      const wide = Math.sqrt(CLOUD_RIDGE * CLOUD_RIDGE + Math.max(1 - lowGot / CLOUD_LOW_VAR, 0) + (6 * dot * dot) / (g * g)), lowN = low / Math.sqrt(CLOUD_LOW_VAR);
      const sheet = CLOUD_SHEET * Math.pow(E, 0.7) * (CLOUD_RIDGE / wide) * Math.exp((-0.5 * lowN * lowN) / (wide * wide)) * Math.exp(CLOUD_FRAY * s1 - 0.5 * CLOUD_FRAY * CLOUD_FRAY * share);
      rho += k.dens * fade * (veil + sheet);
    }
    if (rho <= 0) return 0;
    // (The hollow about the eye.)
    const ex = x - this.p.at[0], ey = y - this.p.at[1], ez = z - this.p.at[2], bub = this.p.bubble;
    return bub > 0 ? rho * (1 - Math.exp(-(ex * ex + ey * ey + ez * ez) / (bub * bub))) : rho;
  }

  /** The dust of the disc's layer and of the place's ring (see `dustAt`). */
  private layerDust(x: number, y: number, z: number, R: number, sizes: number): number {
    const d = this.g.dust;
    // (The layer is thinner toward the middle, where the disc's pull is stronger, and flares outward.)
    const h = d.height * (R < 8.2 ? 0.55 + 0.45 * (R / 8.2) : 1 + 0.06 * (R - 8.2));
    // (The layer's middle wanders up and down from place to place; and about the eye it leans.)
    const ww = this.wWarp, zl = z - this.layerAt(x, y);
    let base = 0, thin = 0;
    if (Math.abs(zl) < 7 * h && R < this.g.disc.end + 4) {
      this.arms(x, y, R);
      const hole = 1 - 0.9 * Math.exp(-Math.pow(R / d.hole, 4)), edge = R > this.g.disc.end ? Math.exp(-(R - this.g.disc.end) / 1.2) : 1;
      // (Outward of the place's own radius the gas that gathers into dusty clouds thins faster.)
      const all = d.perKpc * edge * hole * Math.exp(-(R - 8.2) / (R > 8.2 ? DUST_OUT * d.length : d.length)) * (1 + d.inArms * this.armGas);
      // (The clouds lie lower than the thin dust between them, which reaches twice as high: as much of each a column.)
      base = (all * sech2(zl / (DUST_LOW * h))) / DUST_LOW; thin = (all * DUST_THIN * sech2(zl / (DUST_HIGH * h))) / DUST_HIGH;
      // (The knot of gas in the very middle, which hides the galaxy's heart.)
      if (R < 0.9) base += d.perKpc * 60 * Math.exp(-(R * R) / 0.07) * Math.exp((-z * z) / 0.0032);
    }
    const b = this.p.belt;
    let near = b && b.dust > 0 ? d.perKpc * b.dust * this.beltAt(x, y, z, 1) : 0;
    if (base + thin + near < 1e-4) return 0;
    // (The hollow about the eye.)
    const ex = x - this.p.at[0], ey = y - this.p.at[1], ez = z - this.p.at[2], e2 = ex * ex + ey * ey + ez * ez, bub = this.p.bubble;
    if (bub > 0) { const k = 1 - Math.exp(-e2 / (bub * bub)); base *= k; thin *= k; near *= k; if (base + thin + near < 1e-4) return 0; }
    if (sizes <= 0) return base + thin + near;
    // The clouds. First the disc's turning: places are read wound back about the middle, so that a round cloud is
    // drawn out along the arms' winding; and a little flattened, as the layer is.
    const wind = -d.wound * Math.log(Math.max(R, 1.2) / 8.2), cw = Math.cos(wind), sw = Math.sin(wind), f = 1 / d.largest;
    let px = (x * cw - y * sw) * f, py = (x * sw + y * cw) * f, pz = z * f * DUST_FLAT;
    // (Great clouds and the gaps between them, a kiloparsec and more across.)
    const gx = px * DUST_GREAT + 3.7, gy = py * DUST_GREAT + 8.1, gz = pz * DUST_GREAT + 1.9;
    const great = ww(gx, gy, gz);
    // Eddies of two sizes carry them about (the smaller only where it can be told apart).
    const e1 = DUST_EDDY;
    const ax = px * 0.9 + 13.7, ay = py * 0.9 + 28.1, az = pz * 0.9 + 11.9;
    px += e1 * ww(ax, ay, az); py += e1 * ww(ax + 31.4, ay + 17.7, az + 5.3); pz += 0.7 * e1 * ww(ax + 71.2, ay + 43.9, az + 27.1);
    // (The bubbles' walls are bent: no bubble is a box.)
    const cx = px * WALL_BEND_SIZE + 61.3, cy = py * WALL_BEND_SIZE + 12.7, cz = pz * WALL_BEND_SIZE + 33.1;
    const wx = px + WALL_BEND * ww(cx, cy, cz), wy = py + WALL_BEND * ww(cx + 27.1, cy + 91.3, cz + 14.9), wz = pz + WALL_BEND * ww(cx + 55.7, cy + 38.3, cz + 77.7);
    if (sizes > 3) {
      const e2w = 0.3 * e1 * Math.min(1, sizes - 3), bx = px * 4.3 + 13.1, by = py * 4.3 + 2.9, bz = pz * 4.3 + 7.3;
      px += e2w * ww(bx, by, bz); py += e2w * ww(bx + 19.9, by + 57.3, bz + 11.7); pz += 0.7 * e2w * ww(bx + 83.3, by + 29.1, bz + 61.9);
    }
    const w = this.wDust, wt = this.wThread, n = Math.min(sizes, DUST_SIZES);
    let a = 1, sum = 0, thread = 0;
    for (let k = 0; k < n; k++) {
      const wk = Math.min(1, n - k);
      const v = w(px, py, pz);
      sum += a * wk * v;
      // (Threads: where two waves both pass through nothing the gas is pressed into a line; sizes 2 to 7.)
      if (DUST_THREADS > 0 && k >= 2 && k <= 7) { const t = wt(px + 7.7, py + 3.3, pz + 9.1), q = 1 - Math.min(1, Math.abs(v) * 1.6), r = 1 - Math.min(1, Math.abs(t) * 1.6); thread += a * wk * q * q * r * r; }
      const qx = LAC * (M00 * px + M01 * py + M02 * pz) + 5.3, qy = LAC * (M10 * px + M11 * py + M12 * pz) + 1.7, qz = LAC * (M20 * px + M21 * py + M22 * pz) + 8.9;
      px = qx; py = qy; pz = qz; a *= DUST_GAIN;
    }
    // Clouds stand where the waves' sum runs high: most of space is nearly empty, the clouds have edges, and are
    // denser the deeper inside. Of the sizes too small to tell apart from here only what they do on average is
    // counted (so a far cloud's edge is soft, and the dust's mean is the same from any distance).
    // And they stand most in the walls of the bubbles that young stars have blown: long sheets, seen as lanes that
    // branch where walls meet. (A wall thinner than a dot is counted as wide as the dot, and as much fainter.)
    const dot = (d.largest * Math.pow(2, 1 - sizes)) / 2.2, ws = Math.sqrt(DUST_WALL * DUST_WALL + 0.25 * dot * dot), cell = d.largest / d.bubbles;
    const dw = this.wWall(wx * cell + 17.3, wy * cell + 5.9, wz * cell + 41.7) * d.bubbles, wall = d.walls * (DUST_WALL / ws) * Math.exp((-0.5 * dw * dw) / (ws * ws));
    const bi = clamp(Math.log(ws / DUST_WALL) / Math.log(WALL_BLUR), 0, WALL_BLURS - 1.001), b0 = Math.floor(bi), bf = bi - b0;
    const all = this.dustVar[DUST_SIZES - 1], T = sum / Math.sqrt(all) + DUST_GREAT_ROUGH * great + wall;
    let got = 0;
    for (let k = 0, m = Math.ceil(n); k < m; k++) { const wk = Math.min(1, n - k), ak = Math.pow(DUST_GAIN, k); got += ak * ak * wk * wk; }
    const missing = Math.sqrt(Math.max(1 - got / all, 0) + DUST_EDGE * DUST_EDGE);
    // (The thin dust between the clouds is uneven too, gently: thicker where the waves run high.)
    let rho = thin * Math.exp(DUST_THIN_ROUGH * (sum / Math.sqrt(all) + DUST_GREAT_ROUGH * great) - 0.5 * DUST_THIN_ROUGH * DUST_THIN_ROUGH * (got / all + DUST_GREAT_ROUGH * DUST_GREAT_ROUGH)) + base * (1 - DUST_THIN) * Math.min(above(T, d.rough, missing) / (this.dustMean[b0] + (this.dustMean[b0 + 1] - this.dustMean[b0]) * bf), DUST_MOST);
    // (The place's own ring of clouds: the same clouds' shapes, standing closer together: broad complexes with dense cores.)
    if (near > 0) {
      // Near clouds are seen large: their own smaller shapes are told apart, down to half a parsec, each size nearly
      // as strong as the one before (a cloud's inside is as ragged as its outline).
      const fb = 1 / BELT_LARGEST, nb = clamp(Math.log2(BELT_LARGEST / (2.2 * dot)) + 1, 0, BELT_SIZES);
      let qx = x * fb + 31.7, qy = y * fb + 77.1, qz = z * fb + 13.3, ab = 1, sb = 0, gb = 0;
      for (let k = 0; k < nb; k++) {
        const wk = Math.min(1, nb - k);
        sb += ab * wk * w(qx, qy, qz); gb += ab * ab * wk * wk;
        const rx = LAC * (M00 * qx + M01 * qy + M02 * qz) + 2.9, ry = LAC * (M10 * qx + M11 * qy + M12 * qz) + 6.1, rz = LAC * (M20 * qx + M21 * qy + M22 * qz) + 4.7;
        qx = rx; qy = ry; qz = rz; ab *= BELT_GAIN;
      }
      const Tb = sb / Math.sqrt(this.beltVar) + DUST_GREAT_ROUGH * great + wall, miss = Math.sqrt(Math.max(1 - gb / this.beltVar, 0) + DUST_EDGE * DUST_EDGE);
      rho += near * Math.min(above(Tb, b!.rough, miss) / (this.beltMean[b0] + (this.beltMean[b0 + 1] - this.beltMean[b0]) * bf), DUST_MOST);
    }
    return rho;
  }

  // -------------------------------------------------------------- the pink clouds
  /** Pink clouds of glowing gas, each about a young cluster: placed by lot where the young stars crowd. */
  private makePinks(): void {
    const g = this.g, lot = lotOf(g.seed + 77), want = g.pink.count;
    if (want <= 0) return;
    const yl = g.young.length, hz = g.young.height * 0.8, top = 1.5 * YOUNG_MOST * Math.exp((8.2 - 3) / yl);
    let tries = 0;
    while (this.pinks.length < want && tries < want * 4000) {
      tries++;
      // (Out to the disc's end, more toward the middle.)
      const R = 3 + (g.disc.end - 3) * lot(), phi = TAU * lot(), u = clamp(2 * lot() - 1, -0.999, 0.999), z = hz * 0.5 * Math.log((1 + u) / (1 - u));
      const x = R * Math.cos(phi), y = R * Math.sin(phi);
      const v = this.youngAt(x, y, z, R, 5) / sech2(z / g.young.height) * (R / g.disc.end);
      if (lot() * top > v) continue;
      this.addPink(x, y, z, lot);
    }
    // (And the place's own ring holds a few.)
    const b = this.p.belt;
    if (b) {
      const bell = bellOf(lot), n = Math.round(2 + 3 * lot());
      // (Two ways within the ring's plane.)
      const f = b.faces, ux: V3 = Math.abs(f[2]) < 0.9 ? [f[1], -f[0], 0] : [1, 0, 0], ul = Math.hypot(ux[0], ux[1], ux[2]);
      const u: V3 = [ux[0] / ul, ux[1] / ul, ux[2] / ul], v: V3 = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
      for (let i = 0; i < n; i++) {
        const a = TAU * lot(), r = b.radius + b.width * 0.8 * bell(), hgt = b.depth * 0.7 * bell();
        this.addPink(b.middle[0] + r * (Math.cos(a) * u[0] + Math.sin(a) * v[0]) + hgt * f[0], b.middle[1] + r * (Math.cos(a) * u[1] + Math.sin(a) * v[1]) + hgt * f[1], b.middle[2] + r * (Math.cos(a) * u[2] + Math.sin(a) * v[2]) + hgt * f[2], lot, true);
      }
    }
  }

  private addPink(x: number, y: number, z: number, lot: () => number, small = false): void {
    // Its cluster's light that can make gas glow: few strong ones, many weak (1 to 1,000). The gas glows within the
    // reach of that light (a sphere by the cube root), then is blown outward: older ones are wider and fainter.
    const q = Math.pow(10, (small ? 1.5 : 3) * Math.pow(lot(), 1.6)), grown = 1 + 2.5 * lot() * lot();
    const r = 0.001 * Math.cbrt(q) * grown;
    const ex = x - this.p.at[0], ey = y - this.p.at[1], ez = z - this.p.at[2];
    if (ex * ex + ey * ey + ez * ez < 4 * r * r + 0.0025) return;                    // (none about the eye itself)
    this.pinks.push({ x, y, z, r, light: (q / (r * r)) * 0.5e-6 * this.g.pink.light, kind: clamp((grown - 1) / 3, 0, 1), seed: lot() * 1000 });
  }

  /** How much a pink cloud glows along a line of sight that passes its middle at `b` of its radius (its light summed through it). */
  private pinkThrough(pk: Pink, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t0: number, half: number): number {
    const w = this.wPink, n = 7, r = pk.r, k = pk.kind;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const t = t0 + half * (((i + 0.5) / n) * 2 - 1);
      if (t <= 0) continue;
      const qx = (ox + dx * t - pk.x) / r, qy = (oy + dy * t - pk.y) / r, qz = (oz + dz * t - pk.z) / r, r0 = Math.sqrt(qx * qx + qy * qy + qz * qz);
      if (r0 >= 1) continue;
      // (Its outline is no ball's: the gas reaches farther where less stood in its way.)
      const q = 1.15 / Math.max(r0, 0.05), reachOf = 0.62 + 0.38 * clamp(0.5 + 0.55 * w(qx * q + pk.seed, qy * q + 5.5, qz * q + 2.1), 0, 1), rr = r0 / reachOf;
      if (rr >= 1) continue;
      // A bright heart (young ones), a rim where the gas was swept up (grown ones), a faint veil through all; ragged,
      // with dark gaps.
      const heart = (1 - k) * 3.4 * Math.exp(-(rr * rr) / 0.05), dr = (rr - 0.74) / 0.12, rim = (0.3 + 0.8 * k) * Math.exp(-0.5 * dr * dr), veil = 0.12;
      const a = w(qx * 2.3 + pk.seed, qy * 2.3 + 3.1, qz * 2.3 + 7.7), bb = w(qx * 5.6 + 9.9, qy * 5.6 + pk.seed, qz * 5.6 + 1.3);
      const rag = clamp(0.55 + 0.6 * a + 0.4 * bb, 0.05, 2.4), fade = 1 - rr * rr;
      sum += (heart + rim + veil) * rag * fade * fade;
    }
    return (pk.light * sum * 2 * half) / n;
  }

  // -------------------------------------------------------------- the glow
  /** Which pink clouds a line of sight may pass through: by the direction's cell on the sky (2 degrees a side, the galaxy's axes). */
  private pinkCells: Int32Array[] | null = null;
  private pinksToward(dx: number, dy: number, dz: number): Int32Array {
    if (!this.pinkCells) {
      const o = this.p.at, lists: number[][] = Array.from({ length: PINK_LON * PINK_LAT }, () => []);
      this.pinks.forEach((pk, idx) => {
        const ex = pk.x - o[0], ey = pk.y - o[1], ez = pk.z - o[2], dist = Math.hypot(ex, ey, ez);
        if (dist <= pk.r) return;
        const ang = Math.asin(pk.r / dist) + 0.02, lat = Math.asin(clamp(ez / dist, -1, 1)), lon = Math.atan2(ey, ex);
        const j0 = Math.max(0, Math.floor(((lat - ang) / Math.PI + 0.5) * PINK_LAT)), j1 = Math.min(PINK_LAT - 1, Math.floor(((lat + ang) / Math.PI + 0.5) * PINK_LAT));
        for (let j = j0; j <= j1; j++) {
          // (How far in longitude it reaches on this row of cells: all the way round near a pole.)
          const edge = Math.max(Math.abs(((j + 0.5) / PINK_LAT - 0.5) * Math.PI) + Math.PI / PINK_LAT, Math.abs(lat)), c = Math.cos(Math.min(edge, Math.PI / 2));
          const reach = c < 1e-6 || ang / c > 3 ? Math.PI : Math.asin(Math.min(1, Math.sin(ang) / c)) + 0.02, span = Math.min(PINK_LON / 2, Math.ceil((reach / TAU) * PINK_LON) + 1);
          const i0 = Math.floor((lon / TAU + 0.5) * PINK_LON);
          for (let di = -span; di <= span; di++) { const list = lists[j * PINK_LON + ((((i0 + di) % PINK_LON) + PINK_LON) % PINK_LON)]; if (list[list.length - 1] !== idx) list.push(idx); }
        }
      });
      this.pinkCells = lists.map((l) => Int32Array.from(l));
    }
    const j = clamp(Math.floor((Math.asin(clamp(dz, -1, 1)) / Math.PI + 0.5) * PINK_LAT), 0, PINK_LAT - 1), i = ((Math.floor((Math.atan2(dy, dx) / TAU + 0.5) * PINK_LON) % PINK_LON) + PINK_LON) % PINK_LON;
    return this.pinkCells[j * PINK_LON + i];
  }

  /** The steps outward along a line of sight, for dots of one size on the sky: each step a little longer than the one before. */
  private steps: { texel: number; sMid: Float64Array; dS: Float64Array; sizesDust: Float64Array; sizesYoung: Float64Array; dm: Float64Array } | null = null;
  private stepsFor(texel: number) {
    if (this.steps && this.steps.texel === texel) return this.steps;
    const sMid = new Float64Array(GLOW_STEPS), dS = new Float64Array(GLOW_STEPS), sizesDust = new Float64Array(GLOW_STEPS), sizesYoung = new Float64Array(GLOW_STEPS), dm = new Float64Array(GLOW_STEPS);
    for (let i = 0; i < GLOW_STEPS; i++) {
      const a = 0.004 * Math.pow(GLOW_RATIO, i), b = a * GLOW_RATIO;
      sMid[i] = 0.5 * (a + b); dS[i] = b - a;
      // (A size of cloud can be told apart while its waves' halves cover a dot or more.)
      const dot = sMid[i] * texel;
      sizesDust[i] = clamp(Math.log2(this.g.dust.largest / (2.2 * dot)) + 1, 0, DUST_SIZES);
      sizesYoung[i] = clamp(Math.log2(0.6 / (2.2 * dot)) + 1, 0, 5);
      dm[i] = 5 * Math.log10(sMid[i] * 100);                                          // (the distance's magnitudes: 10 pc is 0)
    }
    return (this.steps = { texel, sMid, dS, sizesDust, sizesYoung, dm });
  }

  private evS = new Float64Array(64); private evL = new Float64Array(64);
  /**
   * The sky's smooth light toward a direction (the galaxy's axes) for a dot `texel` across (radians): red, green and
   * blue written to `out` at `at`, in stars of magnitude 0 a steradian. The light along the line of sight is added
   * up, step by step outward, dimmed and reddened by the dust before it; only the stars too faint to stand alone as
   * points are counted.
   */
  glowToward(dx: number, dy: number, dz: number, texel: number, out: Float32Array, at: number): void {
    const o = this.p.at, g = this.g, st = this.stepsFor(texel), { sMid, dS, sizesDust, sizesYoung, dm } = st;
    const evS = this.evS, evL = this.evL;
    const kd = DUST_COLOUR, cy = this.colYoung, cs = this.colOld, ci = this.colInner, cb = this.colBulge, ct = this.colThick;
    const limit = this.p.limit, UNIT = 1e5;                                            // (a cubic parsec's light along a kpc, a steradian)
    const zTop = 3.6, rEnd = g.disc.end + 4;
    // The pink clouds on this line, nearest first.
    let nev = 0;
    const near = this.pinksToward(dx, dy, dz);
    for (let e = 0; e < near.length && nev < 64; e++) {
      const pk = this.pinks[near[e]], qx = pk.x - o[0], qy = pk.y - o[1], qz = pk.z - o[2];
      const t0 = qx * dx + qy * dy + qz * dz, b2 = qx * qx + qy * qy + qz * qz - t0 * t0;
      if (t0 <= 0 || b2 >= pk.r * pk.r) continue;
      const l = this.pinkThrough(pk, o[0], o[1], o[2], dx, dy, dz, t0, Math.sqrt(pk.r * pk.r - b2));
      let j = nev++;
      while (j > 0 && evS[j - 1] > t0) { evS[j] = evS[j - 1]; evL[j] = evL[j - 1]; j--; }
      evS[j] = t0; evL[j] = l;
    }
    let ev = 0, tau = 0, r = 0, gg = 0, b = 0;
    for (let i = 0; i < GLOW_STEPS; i++) {
      const s = sMid[i], px = o[0] + dx * s, py = o[1] + dy * s, pz = o[2] + dz * s;
      if (pz > zTop || pz < -zTop) break;
      const R = Math.sqrt(px * px + py * py);
      if (R > rEnd && px * dx + py * dy > 0) break;
      const rho = this.dustAt(px, py, pz, R, sizesDust[i]), dtau = rho * dS[i], tm = tau + 0.5 * dtau;
      // (Pink clouds passed on this step shine through the dust so far.)
      while (ev < nev && evS[ev] < s + 0.5 * dS[i]) {
        const l = evL[ev++] * UNIT;
        r += l * PINK[0] * Math.exp(-kd[0] * tm); gg += l * PINK[1] * Math.exp(-kd[1] * tm); b += l * PINK[2] * Math.exp(-kd[2] * tm);
      }
      const old = this.oldAt(R, pz), bulge = R < 7 ? this.bulgeAt(px, py, pz) : 0, young = this.youngAt(px, py, pz, R, sizesYoung[i]);
      if (old + bulge + young > 1e-6) {
        // Of each kind's light, the share from stars too faint to stand alone from here.
        const cut = limit - dm[i] - 1.086 * tm, ti = clamp((cut + 9) * 4, 0, 95.999), t0 = Math.floor(ti), tf = ti - t0;
        const fo = this.faintOld[t0] + (this.faintOld[t0 + 1] - this.faintOld[t0]) * tf, fy = this.faintYoung[t0] + (this.faintYoung[t0 + 1] - this.faintYoung[t0]) * tf;
        const thick = old > 0 ? clamp((Math.abs(pz) - 0.5) / 1.2, 0, 1) : 0;
        // (The disc's old stars are yellower toward the middle, where more of them are old and rich in metals.)
        const inner = clamp((8.2 - R) / 5.5, 0, 1), co0 = cs[0] + (ci[0] - cs[0]) * inner, co1 = cs[1] + (ci[1] - cs[1]) * inner, co2 = cs[2] + (ci[2] - cs[2]) * inner;
        const lo = old * fo * this.lightOld * dS[i] * UNIT, lb = bulge * fo * this.lightOld * dS[i] * UNIT, ly = young * fy * this.lightYoung * dS[i] * UNIT;
        const t0r = Math.exp(-kd[0] * tm), t0g = Math.exp(-kd[1] * tm), t0b = Math.exp(-kd[2] * tm);
        r += (lo * (co0 + (ct[0] - co0) * thick) + lb * cb[0] + ly * cy[0]) * t0r;
        gg += (lo * (co1 + (ct[1] - co1) * thick) + lb * cb[1] + ly * cy[1]) * t0g;
        b += (lo * (co2 + (ct[2] - co2) * thick) + lb * cb[2] + ly * cy[2]) * t0b;
      }
      tau += dtau;
      if (tau > 60) break;
    }
    // The neighbouring galaxies, far beyond all the dust.
    for (const c of g.companions) {
      const l = this.companionAt(c, dx, dy, dz);
      if (l[0] + l[1] + l[2] <= 0) continue;
      r += l[0] * Math.exp(-kd[0] * tau); gg += l[1] * Math.exp(-kd[1] * tau); b += l[2] * Math.exp(-kd[2] * tau);
    }
    out[at] = r; out[at + 1] = gg; out[at + 2] = b;
  }

  /**
   * Rows `y0` to `y1` of the glow as a picture `W` by `H`, unrolled as the globe's star map is: right ascension
   * leftward from the middle, the north pole at the top.
   */
  glowRows(W: number, H: number, y0: number, y1: number): Float32Array {
    const out = new Float32Array((y1 - y0) * W * 3), ax = this.p.axes, texel = Math.PI / H;
    for (let y = y0; y < y1; y++) {
      const dec = (0.5 - (y + 0.5) / H) * Math.PI, cd = Math.cos(dec), sd = Math.sin(dec);
      for (let x = 0; x < W; x++) {
        const ra = (0.5 - (x + 0.5) / W) * TAU, ex = cd * Math.cos(ra), ey = cd * Math.sin(ra);
        // (The picture's direction in the galaxy's axes.)
        this.glowToward(ax[0] * ex + ax[3] * ey + ax[6] * sd, ax[1] * ex + ax[4] * ey + ax[7] * sd, ax[2] * ex + ax[5] * ey + ax[8] * sd, texel, out, ((y - y0) * W + x) * 3);
      }
    }
    return out;
  }

  /** A neighbouring galaxy's light toward a direction (the galaxy's axes): stars of magnitude 0 a steradian. */
  private none: V3 = [0, 0, 0];
  private companionAt(c: SkyCompanion, dx: number, dy: number, dz: number): V3 {
    const cosd = dx * c.to[0] + dy * c.to[1] + dz * c.to[2];
    if (cosd < Math.cos(Math.min(9 * c.size, 1.2))) return this.none;
    // (Its own two ways on the sky: along its long side, and across.)
    const ad = c.along[0] * c.to[0] + c.along[1] * c.to[1] + c.along[2] * c.to[2];
    let ux = c.along[0] - ad * c.to[0], uy = c.along[1] - ad * c.to[1], uz = c.along[2] - ad * c.to[2];
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = c.to[1] * uz - c.to[2] * uy, vy = c.to[2] * ux - c.to[0] * uz, vz = c.to[0] * uy - c.to[1] * ux;
    const u = (dx * ux + dy * uy + dz * uz) / c.size, v = (dx * vx + dy * vy + dz * vz) / (c.size * c.flat);
    const w = this.companionWaves(c);
    const col = skyColour(c.teff), blue = skyColour(11000);
    let light = 0, young = 0, pink = 0;
    if (c.kind === 'cloud') {
      // A ragged dwarf: a soft body with broad uneven patches, a bright bar a little off its middle, one ragged arm
      // of young stars' clouds trailing from the bar's end, and glowing gas: one great cloud at the bar's end (as such
      // dwarfs have) and a few small ones.
      const rr = Math.sqrt(u * u + v * v), th = Math.atan2(v, u);
      const n1 = w(u * 0.7 + 3.1, v * 0.7 + 1.7, 0.5), n2 = w(u * 1.6 + 7.7, v * 1.6 + 4.1, 2.5), n3 = w(u * 3.7 + 1.3, v * 3.7 + 8.8, 4.5), n4 = w(u * 8.5 + 5.1, v * 8.5 + 2.2, 6.5);
      const body = Math.exp(-rr / 0.85) * Math.exp(0.3 * n1 + 0.22 * n2 + 0.1 * n3);
      const bu = u + 0.1, bv = v * c.flat + 0.08 + 0.1 * bu * bu, bar = 3.2 * Math.exp(-0.5 * (bu * bu) / 0.36 - 0.5 * (bv * bv) / 0.028) * (1 + 0.16 * n3 + 0.08 * n4);
      light = body + bar;
      const arm = Math.exp(-0.5 * ((rr - 0.75 * Math.exp(0.42 * (((th + 7) % TAU) - 0.3))) / (0.2 + 0.12 * rr)) ** 2) * smooth(0.5, 0.9, rr) * (1 - smooth(2.4, 3.4, rr));
      const up = Math.max(0, 0.75 * n2 + 0.55 * n3 + 0.25 * n4 + 0.25), patches = (up * up) / (1 + up * up);
      young = 0.45 * arm * (0.4 + patches) + 0.5 * patches * Math.exp(-rr / 1.3);
      const pu = u - 0.92, pv = v * c.flat + 0.2, pr = pu * pu + pv * pv;
      pink = 6 * Math.exp(-pr / 0.008) * (0.75 + 0.25 * n4) + 0.9 * Math.max(0, 0.7 * n3 + 0.9 * n4 - 1.2) ** 2 * Math.exp(-rr / 1.2);
    } else {
      // A spiral seen aslant: a bright middle, a disc that thins outward, a ring of young stars, dust across it.
      const rr = Math.sqrt(u * u + v * v), th = Math.atan2(v, u);
      const n1 = w(u * 2.1 + 3.1, v * 2.1 + 1.7, 0.5), n2 = w(u * 6.3 + 7.7, v * 6.3 + 4.1, 2.5);
      const wind = Math.cos(2 * (th - 2.2 * Math.log(Math.max(rr, 0.15)))), ringR = (rr - 1.9) / 0.45;
      light = 7 * Math.exp(-rr / 0.16) + Math.exp(-rr / 0.95) * (1 + 0.28 * wind) * Math.exp(0.22 * n1 + 0.18 * n2);
      young = 0.16 * Math.exp(-0.5 * ringR * ringR) * (1 + 0.5 * n2) + 0.1 * Math.max(0, wind) * Math.exp(-rr / 1.4);
      const lane = Math.exp(-0.5 * ((rr - 1.25) / 0.2) ** 2) * (v < 0 ? 1 : 0.35);
      light *= 1 - 0.45 * lane;
    }
    if (light + young + pink <= 1e-4) return this.none;
    // (All its light is its magnitude's: the shape's own sum, worked out once, shares it out.)
    const k = this.companionScale(c);
    return [k * (light * col[0] + young * blue[0] + pink * PINK[0] * 0.5), k * (light * col[1] + young * blue[1] + pink * PINK[1] * 0.5), k * (light * col[2] + young * blue[2] + pink * PINK[2] * 0.5)];
  }

  private cWaves = new Map<number, Waves>();
  private companionWaves(c: SkyCompanion): Waves {
    let w = this.cWaves.get(c.seed);
    if (!w) { w = wavesOf(c.seed * 7919 + this.g.seed); this.cWaves.set(c.seed, w); }
    return w;
  }
  private scales = new Map<number, number>();
  private companionScale(c: SkyCompanion): number {
    const have = this.scales.get(c.seed);
    if (have !== undefined) return have;
    this.scales.set(c.seed, 1);
    // (Its shape summed over the sky about it, in its own two ways.)
    const ad = c.along[0] * c.to[0] + c.along[1] * c.to[1] + c.along[2] * c.to[2];
    let ux = c.along[0] - ad * c.to[0], uy = c.along[1] - ad * c.to[1], uz = c.along[2] - ad * c.to[2];
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = c.to[1] * uz - c.to[2] * uy, vy = c.to[2] * ux - c.to[0] * uz, vz = c.to[0] * uy - c.to[1] * ux;
    const N = 160, reach = 7 * c.size, step = (2 * reach) / N;
    let sum = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = -reach + (i + 0.5) * step, b = -reach + (j + 0.5) * step, cz = Math.sqrt(Math.max(1 - a * a - b * b, 0));
      const l = this.companionAt(c, c.to[0] * cz + ux * a + vx * b, c.to[1] * cz + uy * a + vy * b, c.to[2] * cz + uz * a + vz * b);
      sum += lumOf(l[0], l[1], l[2]) * step * step;
    }
    const k = Math.pow(10, -0.4 * c.mag) / Math.max(sum, 1e-30);
    this.scales.set(c.seed, k);
    return k;
  }

  // -------------------------------------------------------------- the stars
  /** The dust between the eye and a place `dist` along a direction (the galaxy's axes): the optical depth in yellow-green. */
  dustTo(dx: number, dy: number, dz: number, dist: number, texel: number): number {
    const o = this.p.at, largest = this.g.dust.largest;
    let tau = 0, a = 0.004;
    if (dist <= a) return 0;
    for (;;) {
      const b = Math.min(a * 1.09, dist), s = 0.5 * (a + b), px = o[0] + dx * s, py = o[1] + dy * s, pz = o[2] + dz * s;
      const sizes = clamp(Math.log2(largest / (2.2 * s * texel)) + 1, 0, DUST_SIZES);
      tau += this.dustAt(px, py, pz, Math.sqrt(px * px + py * py), sizes) * (b - a);
      if (b >= dist) break;
      a = b;
    }
    return tau;
  }

  /**
   * The stars that stand alone as points: every star of the model's that reaches the place's limit of brightness.
   * For each magnitude of own light and each kind (young, old) stars are strewn by lot through the space in which
   * such a star could still be seen, as densely as the model has that kind there; each one's light is then dimmed and
   * reddened by the dust between. `part` of `parts`: for sharing the work out (the lots do not depend on it).
   */
  stars(part = 0, parts = 1, texel = Math.PI / 2048): SkyStars {
    const g = this.g, o = this.p.at, ax = this.p.axes, limit = this.p.limit;
    const dir: number[] = [], mag: number[] = [], rgb: number[] = [];
    const STEP = 0.25;
    let bin = 0;
    for (let M = LF_FROM; M < 12.9; M += STEP, bin++) {
      // (Three kinds: the young, the old disc's thin part, and its thick part: the oldest stars, none of them white.)
      for (let kind = 0; kind < 3; kind++) {
        const job = bin * 3 + kind;
        if (job % parts !== part) continue;
        const Mm = M + 0.5 * STEP, share = lfYoungShare(Mm), thickToo = Mm < 0.4 || Mm > 3.4;
        if (kind === 2 && !thickToo) continue;
        const phi = lfAll(Mm) * STEP * STAR_COUNT * (kind === 0 ? share : 1 - share) * (kind === 2 ? g.disc.thickShare : 1);
        if (phi <= 0) continue;
        const lot = lotOf(g.seed * 31 + job * 977 + 5), bell = bellOf(lot);
        // How far such a star can be seen with no dust between (kpc).
        const reach = Math.min(0.01 * Math.pow(10, (limit - M) / 5), 22);
        // The young: thin, in the arms (less so the fainter ones, which have had time to stray), crowded.
        const young = kind === 0, strays = young ? smooth(-2.5, 1.5, Mm) : 1;
        // (The old disc's stars stand the higher above the plane the older their kind: the white and yellow-white
        // dwarfs, a few hundred million years old, lower than the giants and the faint dwarfs.)
        const hz = young ? g.young.height * (1 + 1.3 * strays) : kind === 2 ? g.disc.thickHeight : g.disc.height * (Mm < 0.4 ? 0.85 : Mm < 3.6 ? 0.5 + 0.5 * smooth(1.6, 3.6, Mm) : 1);
        const emit = (px: number, py: number, pz: number, Mstar: number, d: number): void => {
          const dx = (px - o[0]) / d, dy = (py - o[1]) / d, dz = (pz - o[2]) / d;
          const m0 = Mstar + 5 * Math.log10(d * 100);
          if (m0 > limit) return;
          const tau = this.dustTo(dx, dy, dz, d, texel), m = m0 + 1.086 * tau;
          if (m > limit) return;
          // Its temperature by its kind and own light, and its colour, reddened by the dust.
          let T: number;
          if (young) {
            T = tableAt(MS_TEFF, Mstar) * (1 + 0.07 * bell());
            // (Some of the brightest have swollen into supergiants: red ones, and yellow and white ones.)
            if (Mstar < -2.5 && lot() < 0.2) T = lot() < 0.45 ? 3400 + 700 * lot() : 5000 + 6000 * lot();
          } else if (Mstar < 1.6) T = (4050 + 400 * clamp(Mstar + 1, 0, 2)) * (1 + 0.075 * bell());       // giants
          else if (Mstar < 3.6 && lot() < (Mstar < 2.6 ? 0.36 : 0.1)) T = 5150 * (1 + 0.04 * bell());   // subgiants
          else T = tableAt(MS_TEFF, Mstar) * (1 + 0.05 * bell());
          const c = skyColour(T);
          let r = c[0] * Math.exp(-DUST_COLOUR[0] * tau), gr = c[1] * Math.exp(-DUST_COLOUR[1] * tau), b = c[2] * Math.exp(-DUST_COLOUR[2] * tau);
          const l = lumOf(r, gr, b);
          r /= l; gr /= l; b /= l;
          dir.push(ax[0] * dx + ax[1] * dy + ax[2] * dz, ax[3] * dx + ax[4] * dy + ax[5] * dz, ax[6] * dx + ax[7] * dy + ax[8] * dz);
          mag.push(m); rgb.push(r, gr, b);
        };
        const place = (px: number, py: number, pz: number, Mstar: number): void => {
          const d = Math.hypot(px - o[0], py - o[1], pz - o[2]);
          if (d > reach || d < 1e-4) return;
          emit(px, py, pz, Mstar, d);
          // (Young stars are born in clusters: now and then a tight group of fainter ones about a bright one.)
          if (young && Mstar < 0.5 && lot() < 0.1) {
            const many = 2 + Math.floor(-7 * Math.log(Math.max(lot(), 1e-9))), size = 0.0012 + 0.004 * lot();
            for (let j = 0; j < many; j++) {
              const Mj = Mstar + 0.6 - 2.6 * Math.log(Math.max(lot(), 1e-9));
              const qx = px + size * bell(), qy = py + size * bell(), qz = pz + size * bell(), dj = Math.hypot(qx - o[0], qy - o[1], qz - o[2]);
              if (dj > 1e-4) emit(qx, qy, qz, Mj, dj);
            }
          }
        };
        const density = (px: number, py: number, pz: number): number => {
          const R = Math.sqrt(px * px + py * py);
          if (!young) return kind === 2 ? this.oldPart(R, pz, 1, 0, 1) / g.disc.thickShare : this.oldPart(R, pz, hz, 1, 0);
          // (Stray young stars follow the arms and the crowds less.)
          const crowded = this.youngAt(px, py, pz, R, 5), plain = (R > g.disc.end + 3 ? 0 : smooth(2.2, 3.6, R) * Math.exp(-(R - 8.2) / g.young.length) * sech2(pz / hz)) * 0.62;
          return crowded * (1 - strays) * (sech2(pz / hz) / Math.max(sech2(pz / g.young.height), 1e-9)) + plain * strays;
        };
        if (reach < 0.5) {
          // Near stars: strewn evenly through the ball about the eye, kept as the model's density there says.
          const top = (young ? YOUNG_MOST * 2.2 * (1 + (this.p.belt?.stars ?? 0)) : 1.1) * Math.exp(reach / (young ? g.young.length : g.disc.length));
          const want = phi * ((4 / 3) * Math.PI * Math.pow(reach * 1000, 3)) * top, n = Math.floor(want) + (lot() < want - Math.floor(want) ? 1 : 0);
          for (let i = 0; i < n; i++) {
            const r = reach * Math.cbrt(lot()), ct = 2 * lot() - 1, st = Math.sqrt(1 - ct * ct), a = TAU * lot();
            const px = o[0] + r * st * Math.cos(a), py = o[1] + r * st * Math.sin(a), pz = o[2] + r * ct;
            if (lot() * top > density(px, py, pz)) continue;
            place(px, py, pz, M + STEP * lot());
          }
        } else {
          // Far ones: strewn over the disc about the eye, as high above it as the kind stands.
          const hh = young ? hz : hz, radial = Math.exp(Math.min(reach, 8.2 - 2) / (young ? g.young.length : g.disc.length));
          const top = (young ? YOUNG_MOST * 2.2 * (1 + (this.p.belt?.stars ?? 0)) : 1.1) * radial;
          const want = phi * Math.PI * Math.pow(reach * 1000, 2) * (2 * hh * 1000) * top, n = Math.floor(want) + (lot() < want - Math.floor(want) ? 1 : 0);
          for (let i = 0; i < n; i++) {
            const r = reach * Math.sqrt(lot()), a = TAU * lot(), u = clamp(2 * lot() - 1, -0.999999, 0.999999);
            const px = o[0] + r * Math.cos(a), py = o[1] + r * Math.sin(a), pz = hh * 0.5 * Math.log((1 + u) / (1 - u));
            // (The height is drawn as the kind's own: only the rest of the density is left to the lot.)
            const dens = density(px, py, pz) / Math.max(sech2(pz / hh), 1e-9);
            if (lot() * top > dens) continue;
            place(px, py, pz, M + STEP * lot());
          }
        }
      }
    }
    return { n: mag.length, dir: Float32Array.from(dir), mag: Float32Array.from(mag), rgb: Float32Array.from(rgb) };
  }
}

/**
 * How much of a wave's sum stands above a level, squared, on average (and a step at the level itself: a cloud has an
 * edge): for a sum spread as a bell of width `w` about
 * `mean` (what a place's unseen small waves add to what is seen of it).
 */
function above(mean: number, level: number, w: number, step = DUST_STEP): number {
  const d = mean - level;
  if (w < 1e-6) return d > 0 ? d * d + step : 0;
  const z = d / w;
  if (z < -6) return 0;
  if (z > 6) return d * d + w * w + step;
  // (The bell's area below z, by Abramowitz and Stegun's 7.1.26, and its height.)
  const t = 1 / (1 + 0.3275911 * Math.abs(z) * Math.SQRT1_2), erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-0.5 * z * z);
  const area = 0.5 * (1 + (z >= 0 ? erf : -erf)), height = Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  return (d * d + w * w + step) * area + d * w * height;
}

/** The glow's steps outward, and the cells of sky the pink clouds are sorted into. */
const GLOW_STEPS = 168, GLOW_RATIO = 1.055, PINK_LON = 180, PINK_LAT = 90;
/** The dust's clouds: how many sizes, each size's strength against the one before, the most a place holds against the mean, the threads' strength. */
const DUST_SIZES = 11, DUST_GAIN = 0.72, DUST_MOST = 60, DUST_THREADS = 0;
/** ...how flat they lie, the great clouds' size against the largest and their strength, the eddies' reach, the thin dust between the clouds. */
const DUST_FLAT = 1.3, DUST_GREAT = 0.4, DUST_GREAT_ROUGH = 0.6, DUST_EDDY = 0.11, DUST_THIN = 0.6, DUST_EDGE = 0.04, DUST_STEP = 0.35, DUST_LOW = 0.65, DUST_HIGH = 2.0, DUST_THIN_ROUGH = 2.0, DISC_FLARE = 0.16, DUST_OUT = 0.62;
/**
 * The near clouds: the cells they are sorted into (kpc), their waves' largest size against a cloud's width and how
 * many sizes, each size's strength against the one before; the veil's share of a cloud's dust and its roughness;
 * how many of the largest sizes shape the sheets (the veins), a sheet's width, its share and how much it frays.
 */
const CLOUD_CELL = 0.1, CLOUD_GRAIN = 0.7, CLOUD_SIZES = 8, CLOUD_GAIN = 0.62, CLOUD_VEIL = 0.85, CLOUD_VEIL_ROUGH = 1.3, CLOUD_SHEETS = 2, CLOUD_RIDGE = 0.32, CLOUD_SHEET = 2.6, CLOUD_FRAY = 1.4;
const CLOUD_LOW_VAR = (1 - Math.pow(CLOUD_GAIN, 2 * CLOUD_SHEETS)) / (1 - CLOUD_GAIN * CLOUD_GAIN);
const CLOUD_VAR = (1 - Math.pow(CLOUD_GAIN, 2 * CLOUD_SIZES)) / (1 - CLOUD_GAIN * CLOUD_GAIN);
/** The near ring's own clouds: the largest (kpc), how many sizes, each size's strength against the one before. */
const BELT_LARGEST = 0.11, BELT_SIZES = 9, BELT_GAIN = 0.9;
const DUST_WALL = 0.022, WALL_BLUR = 1.6, WALL_BLURS = 12, WALL_BEND = 0.2, WALL_BEND_SIZE = 1.2;
/** The young stars' crowds: their spread's sum over five sizes, and the most a place holds. */
const YOUNG_VAR = 1 + 0.72 ** 2 + 0.72 ** 4 + 0.72 ** 6 + 0.72 ** 8, YOUNG_MOST = 9;
/** All stars' numbers against the table's, set so that about 9,000 reach the eye's limit (magnitude 6.5). */
const STAR_COUNT = 0.8;

// ---------------------------------------------------------------- the files' form
/** The glow's light as a byte (the globe's star map, D444): log2 from 2^-16 to 1. */
export const glowByte = (v: number): number => clamp(Math.round(((Math.log2(Math.max(v, 2 ** -16)) + 16) * 255) / 16), 0, 255);

/**
 * The stars as the globe reads them ('STP2', D444), before deflating: each a point on a star map `W` by `H` (which
 * texel, and where in it by sixteenths) with its light as three bytes (log2 from 2^-16 to 2^10, in the map's units:
 * `light` over a texel's share of the sky there). Returns the head and the body to deflate.
 */
export function packStars(dir: Float32Array, light: Float32Array, W = 4096, H = 2048): { head: Uint8Array; body: Uint8Array; n: number } {
  const n = light.length / 3, texel = (TAU / W) * (Math.PI / H);
  const cell = new Float64Array(n), sub = new Uint8Array(n), bytes = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = dir[3 * i], y = dir[3 * i + 1], z = dir[3 * i + 2], ra = Math.atan2(y, x), dec = Math.asin(clamp(z, -1, 1));
    const fx = ((((0.5 - ra / TAU) % 1) + 1) % 1) * W, fy = clamp((0.5 - dec / Math.PI) * H, 0, H - 1e-6);
    const tx = Math.min(Math.floor(fx), W - 1), ty = Math.floor(fy);
    cell[i] = ty * W + tx;
    sub[i] = (Math.min(Math.floor((fx - tx) * 16), 15) << 4) | Math.min(Math.floor((fy - ty) * 16), 15);
    // (The globe multiplies a star's light by its texel's share of the sky, narrower toward the poles: taken out here.)
    const k = 1 / (texel * Math.max(Math.cos(dec), 1e-3));
    for (let c = 0; c < 3; c++) bytes[3 * i + c] = clamp(Math.round(((Math.log2(Math.max(light[3 * i + c] * k, 2 ** -16)) + 16) * 255) / 26), 0, 255);
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => cell[a] - cell[b]);
  const body = new Uint8Array(n * 8), dv = new DataView(body.buffer);
  let last = 0;
  order.forEach((i, k) => {
    dv.setUint32(k * 4, cell[i] - last, true); last = cell[i];
    body[n * 4 + k] = sub[i];
    body[n * 5 + 3 * k] = bytes[3 * i]; body[n * 5 + 3 * k + 1] = bytes[3 * i + 1]; body[n * 5 + 3 * k + 2] = bytes[3 * i + 2];
  });
  const head = new Uint8Array(16), hv = new DataView(head.buffer);
  head.set([0x53, 0x54, 0x50, 0x32]);                                                   // 'STP2'
  hv.setInt32(4, n, true); hv.setInt32(8, W, true); hv.setInt32(12, H, true);
  return { head, body, n };
}

// ---------------------------------------------------------------- the globe's units
/**
 * The glow in the globe's star map's units (D444, light.ts TRUE_GLOW: its brightest Milky Way about 0.2 to 0.5) for
 * the model's light of one star of magnitude 0 a steradian: set so that the band is as bright as the star map's was
 * that the globe had before (measured there by latitude; `docs/research/globe/overhaul/step4/`).
 */
export const GLOW_UNIT = 3.6e-4;
/** Stars brighter than this (magnitude) differ between the real sky and an invented world's: the eye's limit. */
export const BRIGHT_FROM = 6.5;
/**
 * A star's light on the globe's star map (the map's units times the sky it covers) by its magnitude, as the star map
 * the globe had before held them (measured there on 10,006 real stars found in it): the bright ones by the globe's own
 * rule for true light turned round (light.ts TRUE_STAR: on the map a star five magnitudes fainter is not a hundredth
 * as bright but an eighteenth; the rule undoes it, so the stars the eye knows come out truly); the faint ones as that
 * map had them, falling away faster.
 */
export function starMapLight(mag: number): number {
  const at = (m: number): number => 4.33e-5 * Math.pow(10, -0.2513 * (m + 0.135));
  if (mag <= 5.5) return at(mag);
  const faint = 4.6e-7;
  if (mag <= 6.5) return at(5.5) * Math.pow(faint / at(5.5), mag - 5.5);
  return faint * Math.pow(10, -0.456 * (mag - 6.5));
}
