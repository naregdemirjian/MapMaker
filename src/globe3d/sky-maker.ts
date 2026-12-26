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
//
// The dust (D1045): a thin layer between the clouds, and the clouds themselves, each a thing of its own before the
// light behind it (sky-clouds.ts): placed by lot through the whole disc where the gas is, and about the eye, where a
// place's clouds are known (sky-known.ts: the real sky's catalogued clouds about the Sun), where they stand.
import { wavesOf, lotOf, bellOf, type Waves } from './sky-noise.ts';
import { Clouds, QUICK_RULES } from './sky-clouds.ts';
import type { SkyKnown } from './sky-known.ts';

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
  /** A ragged dwarf that is wider toward one end of its long side (0: not; 1: twice as wide there as at the other). */
  wedge?: number;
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
   * arms between them (`spurs`: through this radius at this angle, half as long as this many radians). `old`: how
   * many more of the disc's old stars stand in an arm's middle than between the arms (0.8: nearly twice as many).
   */
  arms: { count: number; pitch: number; from: number; to: number; phase: number; width: number; old: number; weights: number[]; spurs: Array<{ R: number; phi: number; half: number; weight: number }> };
  /** The young stars: how fast they thin outward and upward, and how uneven their crowds are. */
  young: { length: number; height: number; rough: number };
  /**
   * The dust: how fast it thins outward and upward; the hole about the bar; how much more of it an arm's lane holds;
   * how far the layer's middle wanders up and down from place to place (`waves`, kpc) and which lot of such waves
   * it is (`wavesLot`: ours is one that passes through the Sun's place, as the real layer does). Between the clouds a thin dust:
   * how much light it takes in a kiloparsec in the layer's middle between the arms at 8.2 kpc (`thin`: optical depth,
   * yellow-green), and how fast it thins outward (`thinLength`, kpc: far more slowly than the clouds do, as the thin
   * gas between a galaxy's clouds does). The clouds: how many stand over a square kiloparsec of the disc there (`clouds`), a usual one's
   * half length (`size`, kpc), and how far the disc's turning draws them out (their length against their width).
   */
  dust: { length: number; height: number; hole: number; inArms: number; waves: number; wavesLot: number; thin: number; thinLength: number; clouds: number; size: number; drawn: number;
    /** (D1186) How far apart the clouds' own crowds stand (kpc: great clouds of clouds, with gaps between); none: each cloud by its own lot alone. */
    crowds?: number };
  /** Pink clouds of glowing gas about young clusters: how many in the whole disc. */
  pink: { count: number; light: number };
  companions: SkyCompanion[];
  /** (D1186) A galaxy with a shape of its own (a galaxy map of the user's): none, the arms and the bulge as they are above. */
  shape?: SkyShape;
}
/** (D1186) Where a galaxy of the user's own has what: its arms, rings and patches as its map draws them (sky-place.ts). */
export interface SkyShape {
  /** How much of an arm's young stars, of its lane of gas and of its crowd of old stars is at a place (0 to about 1), written to `out`. */
  arms(x: number, y: number, R: number, out: Float64Array): void;
  /** A smooth body of old stars about the middle in the bulge's place, against the disc's old stars at 8.2 kpc; null: the bulge. */
  body: ((x: number, y: number, z: number) => number) | null;
  /** How much of a disc it has (1: all of it), and how much dust in it. */
  disc: number; dust: number;
  /** Between which distances from the middle its young stars begin (kpc). */
  inner: [number, number];
  /** How high its disc's middle plane stands at a place (a bent edge; kpc); null: flat. */
  lift: ((x: number, y: number) => number) | null;
}

export interface SkyPlace {
  /** Where the eye is, in the galaxy. */
  at: V3;
  /** The picture's axes: the galaxy's x, y and z written in them, as rows of nine numbers (picture = axes · galaxy). */
  axes: number[];
  /** The hollow about the eye, swept clear of dust (kpc). */
  bubble: number;
  /**
   * A tilted ring of young stars about the eye (as the Sun's Gould Belt): its middle (in the galaxy), the way it
   * faces, its radius, width and depth (kpc), and how many times the disc's young stars it holds.
   */
  belt: { middle: V3; faces: V3; radius: number; width: number; depth: number; stars: number } | null;
  /**
   * How the dust's layer leans about the eye (as the clouds near the Sun do: north of the plane toward the galaxy's
   * middle, south of it on the far side): the way it rises (in the galaxy's plane), how steeply, and how far out the
   * lean holds (kpc).
   */
  lean: { toward: V3; slope: number; reach: number } | null;
  /** What is known of the clouds about the eye (sky-known.ts): they stand where they are known to, and none by lot among them. */
  known: SkyKnown | null;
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
 * A galaxy like ours, by what is known of ours in round numbers (facts, from no picture): a disc thinning by 3.5 kpc,
 * a bar 27° from the line to the Sun, four arms winding at 12.5°, the Sun's own short arm, dust clouds thinning by
 * 2.6 kpc with a hole about the bar; and four neighbours where the real ones stand, of their real sizes: the two
 * Magellanic Clouds, the Andromeda galaxy and the Triangulum galaxy.
 */
export function ourGalaxy(): SkyGalaxy {
  return {
    seed: 20261224,
    disc: { length: 3.5, height: 0.4, thickLength: 3.6, thickHeight: 1.6, thickShare: 0.08, end: 15 },
    bulge: { axes: [1.0, 0.62, 0.46], angle: (180 - 27) * RAD, light: 46 },
    arms: {
      count: 4, pitch: 12.5 * RAD, from: 3.3, to: 15, phase: -0.218, width: 0.36, old: 0.8, weights: [1, 0.75, 1, 0.75],
      spurs: [{ R: 8.33, phi: Math.PI, half: 0.33, weight: 0.7 }],
    },
    young: { length: 4.4, height: 0.1, rough: 1.25 },
    dust: { length: 2.6, height: 0.09, hole: 2.9, inArms: 1.5, waves: 0.05, wavesLot: 173.07, thin: 0.1, thinLength: 20, clouds: 2.4, size: 0.045, drawn: 2.2 },
    pink: { count: 1700, light: 0.32 },
    companions: [
      // The Large and the Small Magellanic Cloud, the Andromeda galaxy, the Triangulum galaxy.
      { to: galactic(280.47, -32.89), along: galactic(280.47 + 6, -32.89 + 2.5), size: 2.1 * RAD, flat: 0.82, mag: 0.1, teff: 6600, kind: 'cloud', seed: 11 },
      { to: galactic(302.81, -44.33), along: galactic(302.81 - 3, -44.33 + 3.2), size: 0.95 * RAD, flat: 0.6, mag: 2.0, teff: 7200, kind: 'cloud', wedge: 0.5, seed: 12 },
      { to: galactic(121.17, -21.57), along: galactic(121.17 + 2.4, -21.57 + 1.9), size: 0.62 * RAD, flat: 0.3, mag: 3.4, teff: 5200, kind: 'disc', seed: 13 },
      { to: galactic(133.61, -31.33), along: galactic(133.61 + 1, -31.33 + 2), size: 0.2 * RAD, flat: 0.62, mag: 5.7, teff: 6800, kind: 'disc', seed: 14 },
    ],
  };
}

/**
 * The Sun's place in it: 8.2 kpc out, a little above the plane, in a hollow, within a tilted ring of young stars.
 * `known`: the real sky's catalogued clouds (sky-known.ts); without them the clouds about the place are by lot, as
 * everywhere.
 */
export function sunsPlace(known: SkyKnown | null = null): SkyPlace {
  const at: V3 = [-8.2, 0, 0.02], tilt = 18 * RAD, top = 20 * RAD, off = galactic(150, 0);
  return {
    at, axes: milkyWayAxes(), bubble: 0.11,
    belt: {
      middle: [at[0] + 0.1 * off[0], at[1] + 0.1 * off[1], at[2] - 0.01],
      faces: [-Math.sin(tilt) * Math.cos(top), -Math.sin(tilt) * Math.sin(top), Math.cos(tilt)],
      radius: 0.3, width: 0.13, depth: 0.06, stars: 8,
    },
    lean: { toward: galactic(20, 0), slope: Math.tan(3.5 * RAD), reach: 0.7 },
    known,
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
/**
 * An old star's temperature (K) by its own light (M = -7 to 13): the red giants where bright, the giants of the clump
 * at M 1, yellow-white stars leaving the main sequence at M 4, then the dwarfs, redder the fainter (round numbers).
 */
const OLD_TEFF = [3600, 3700, 3800, 3900, 3900, 4000, 4100, 4400, 4700, 5000, 5600, 6100, 5800, 5300, 4800, 4300, 3950, 3750, 3550, 3350, 3200];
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

/** The light of two kinds of star together, as bright as white: a `share` of it from the cooler kind (temperatures in K). */
function mixed(cool: number, hot: number, share: number): V3 {
  const a = skyColour(cool), b = skyColour(hot);
  return [share * a[0] + (1 - share) * b[0], share * a[1] + (1 - share) * b[1], share * a[2] + (1 - share) * b[2]];
}

/**
 * How much more of red, yellow-green and blue light the dust takes, against yellow-green: it reddens what shines
 * through it. (The textbooks' law of the galaxy's dust, read through this picture's three colours, gives 0.84, 1,
 * 1.32; the red a little less, by the middle's colour region by region: D1051.)
 */
export const DUST_COLOUR: V3 = [0.8, 1.0, 1.32];
/**
 * The bulge's old stars together: red giants give most of their red light, yellow-white dwarfs most of their blue, so
 * that their light is no single glowing body's: less green, whiter and a little rose (set by the middle's colour
 * region by region: D1051).
 */
const BULGE_COLOUR: V3 = [1.283, 0.927, 0.958];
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

export interface Pink { x: number; y: number; z: number; r: number; light: number; kind: number; seed: number }

// ---------------------------------------------------------------- the sky
export class Sky {
  readonly g: SkyGalaxy;
  readonly p: SkyPlace;
  private wDust: Waves; private wWarp: Waves; protected wYoung: Waves; private wPink: Waves;
  /** The dust's clouds, each a thing of its own. */
  readonly cl: Clouds;
  private tanP: number; private sinP: number;
  private barC: number; private barS: number;
  /** (arms: written by `arms`) */
  protected armGas = 0; protected armStar = 0; protected armMain = 0;
  /** (D1186) What a galaxy with a shape of its own writes (`arms`), and where that was. */
  private own3 = new Float64Array(3); private ownX = NaN; private ownY = NaN;
  /** How much of each kind's light comes from stars fainter than a magnitude of their own (M = -9 … 15, quarters). */
  protected faintYoung: Float64Array; protected faintOld: Float64Array;
  /**
   * The colour of that faint share against the whole kind's (red, green, blue for each magnitude; D1051). The stars
   * that stand alone as points are a kind's brightest: of the young, the hot blue ones; of the old, the red giants.
   * What is left for the glow is whiter than the whole where the eye stands near (only the faint yellow dwarfs of
   * either kind are left), and the whole kind's colour only from far off.
   */
  protected tintYoung: Float64Array; protected tintOld: Float64Array;
  /** The light of a cubic parsec near the Sun (stars of magnitude 0 at 10 pc): the young stars', the old ones'. */
  readonly lightYoung: number; readonly lightOld: number;
  private thinHere = 1; private hazeUsual = 1;
  protected colYoung: V3; protected colOld: V3; protected colInner: V3; protected colBulge: V3; protected colThick: V3;
  protected pinks: Pink[] = [];
  private youngAtSun: number;

  constructor(g: SkyGalaxy, p: SkyPlace) {
    this.g = g; this.p = p;
    this.wDust = wavesOf(g.seed + 1); this.wWarp = wavesOf(g.seed + 2); this.wYoung = wavesOf(g.seed + 4); this.wPink = wavesOf(g.seed + 5);
    this.cl = g.shape ? new Clouds(g.seed + 21, p.at, QUICK_RULES) : new Clouds(g.seed + 21, p.at);
    this.tanP = Math.tan(g.arms.pitch); this.sinP = Math.sin(g.arms.pitch);
    this.barC = Math.cos(g.bulge.angle); this.barS = Math.sin(g.bulge.angle);
    // The light a kind gives, and the share of it from its faint stars.
    const n = (15 + 9) * 4 + 1;
    this.faintYoung = new Float64Array(n); this.faintOld = new Float64Array(n);
    this.tintYoung = new Float64Array(n * 3); this.tintOld = new Float64Array(n * 3);
    let ly = 0, lo = 0;
    const cy = [0, 0, 0], co = [0, 0, 0];
    for (let i = n - 1; i >= 0; i--) {
      const M = -9 + i / 4 + 0.125;
      if (M >= LF_FROM - 0.5 && M <= 13.5) {
        const f = lfAll(M) * Math.pow(10, -0.4 * M) * 0.25, y = lfYoungShare(M), hot = skyColour(tableAt(MS_TEFF, M)), old = skyColour(tableAt(OLD_TEFF, M));
        ly += f * y; lo += f * (1 - y);
        for (let c = 0; c < 3; c++) { cy[c] += f * y * hot[c]; co[c] += f * (1 - y) * old[c]; }
      }
      this.faintYoung[i] = ly; this.faintOld[i] = lo;
      for (let c = 0; c < 3; c++) { this.tintYoung[3 * i + c] = ly > 0 ? cy[c] / ly : 0; this.tintOld[3 * i + c] = lo > 0 ? co[c] / lo : 0; }
    }
    for (let i = n - 1; i >= 0; i--) for (let c = 0; c < 3; c++) {
      // (Against the whole kind's colour; where no star is fainter, as the faintest.)
      const iy = this.faintYoung[i] > 0 ? i : this.faintYoung.findLastIndex((v) => v > 0), io = this.faintOld[i] > 0 ? i : this.faintOld.findLastIndex((v) => v > 0);
      this.tintYoung[3 * i + c] = this.tintYoung[3 * iy + c] / (cy[c] / ly); this.tintOld[3 * i + c] = this.tintOld[3 * io + c] / (co[c] / lo);
    }
    for (let i = 0; i < n; i++) { this.faintYoung[i] /= ly; this.faintOld[i] /= lo; }
    this.lightYoung = ly; this.lightOld = lo;
    // (Old stars are of many kinds: red giants give most of their red light, yellow-white dwarfs most of their blue.
    // Together their light is no single glowing body's: less green than a body as red would give, a little rose.)
    this.colYoung = skyColour(15000); this.colOld = mixed(4300, 6500, 0.3); this.colInner = mixed(3600, 12000, 0.72); this.colBulge = BULGE_COLOUR; this.colThick = mixed(4300, 6200, 0.38);
    this.youngAtSun = 1;
    // (D1186: a galaxy of the user's own is counted against ours, not against what it has there itself.)
    this.youngAtSun = g.shape ? YOUNG_AT_SUN : this.youngBase(-8.2, 0, 0, 8.2) || 1;
    // (The thin gas at the eye's own place, and the optical depth straight up through half its layer there.)
    const Re = Math.hypot(p.at[0], p.at[1]);
    this.thinHere = this.gasAt(p.at[0], p.at[1], Re, g.dust.thinLength, THIN_ARMS * g.dust.inArms, THIN_OUT);
    this.hazeUsual = Math.max(this.thinHere * g.dust.thin * DUST_HIGH * g.dust.height * (Re < 8.2 ? 0.55 + 0.45 * (Re / 8.2) : 1 + 0.06 * (Re - 8.2)), 1e-6);
    this.makeClouds();
    this.makePinks();
  }

  // -------------------------------------------------------------- the galaxy's parts
  /** The arms at a place: how much of an arm's young stars and of its lane of gas is here (0 to about 1). */
  protected arms(x: number, y: number, R: number): void {
    const a = this.g.arms, own = this.g.shape;
    if (own) { if (x !== this.ownX || y !== this.ownY) { own.arms(x, y, R, this.own3); this.ownX = x; this.ownY = y; } this.armStar = this.own3[0]; this.armGas = this.own3[1]; this.armMain = this.own3[2]; return; }
    if (R < a.from * 0.7 || R > a.to + 3) { this.armGas = 0; this.armStar = 0; this.armMain = 0; return; }
    const phi = Math.atan2(y, x), n = a.count;
    const t = ((phi - a.phase - Math.log(R / a.from) / this.tanP) * n) / TAU, k = Math.round(t);
    // (How far from the arm's middle line, kpc; ahead of it in angle is its inner side, where the gas piles up.)
    const d = ((t - k) * TAU * R * this.sinP) / n;
    const w = a.weights[((k % n) + n) % n] * smooth(a.from * 0.85, a.from * 1.2, R) * (1 - smooth(a.to, a.to + 3, R));
    const ws = a.width, wg = a.width * 0.75, dg = d - ARM_LANE;
    let star = w * Math.exp((-0.5 * d * d) / (ws * ws)), gas = w * Math.exp((-0.5 * dg * dg) / (wg * wg));
    this.armMain = star;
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
  /**
   * How the old stars crowd toward the great arms at a place of the disc (a short arm is young stars and gas alone:
   * it has not stood long enough to gather old ones).
   */
  protected oldCrowd(x: number, y: number, R: number): number {
    const k = this.g.arms.old;
    if (k <= 0) return 1;
    this.arms(x, y, R);
    return 1 + k * this.armMain;
  }
  /** ...its thin part alone standing `height` high, or its thick part alone, or both. */
  private oldPart(R: number, z: number, height: number, thin: number, thick: number): number {
    const d = this.g.disc;
    if (R > d.end + 4) return 0;
    const edge = (R > d.end ? Math.exp(-(R - d.end) / 0.9) : 1) * (this.g.shape?.disc ?? 1);
    // (Within the bar's reach the disc stops thickening: the bar has taken its stars.)
    const inner = 1 - 0.75 * Math.exp(-Math.pow(R / 2.3, 4));
    // (Outward the disc's pull weakens and its stars stand higher.)
    const flare = R > 8.2 ? 1 + DISC_FLARE * (R - 8.2) : 1;
    return edge * inner * (thin * Math.exp(-(R - 8.2) / d.length) * sech2(z / (height * flare)) + thick * d.thickShare * Math.exp(-(R - 8.2) / d.thickLength) * sech2(z / d.thickHeight));
  }

  /** The bulge and its bar: a box-like body of old stars, against the disc's old stars near the Sun. */
  protected bulgeAt(x: number, y: number, z: number): number {
    if (this.g.shape?.body) return this.g.shape.body(x, y, z);
    const b = this.g.bulge, xb = (x * this.barC + y * this.barS) / b.axes[0], yb = (-x * this.barS + y * this.barC) / b.axes[1], zb = z / b.axes[2];
    const q = xb * xb + yb * yb, rs2 = Math.sqrt(q * q + zb * zb * zb * zb);
    if (rs2 > 16) return 0;
    const r2 = x * x + y * y + 4 * z * z;
    // (Its box, a long thin bar beyond it, and the crowded middle.)
    const xl = (x * this.barC + y * this.barS) / (2.4 * b.axes[0]), yl = (-x * this.barS + y * this.barC) / (0.55 * b.axes[1]), zl = z / (0.42 * b.axes[2]), long = xl * xl * xl * xl + yl * yl + zl * zl;
    return b.light * (Math.exp(-0.5 * rs2) + 0.11 * Math.exp(-0.5 * long) + 3.2 * Math.exp(-Math.sqrt(r2) / 0.11));
  }

  /** The young stars before their crowds: thin, along the arms, and in the place's own ring of clouds. */
  protected youngBase(x: number, y: number, z: number, R: number): number {
    const yg = this.g.young;
    let v = 0;
    if (Math.abs(z) < 8 * yg.height && R < this.g.disc.end + 3) {
      this.arms(x, y, R);
      const a = this.armStar, edge = R > this.g.disc.end ? Math.exp(-(R - this.g.disc.end) / 0.8) : 1, own = this.g.shape, inner = own ? own.disc * smooth(own.inner[0], own.inner[1], R) : smooth(2.2, 3.6, R);
      // (Young stars stand where the gas they were born of lies: their layer wanders with the dust's.)
      v = edge * inner * Math.exp(-(R - 8.2) / yg.length) * sech2((z - this.layerAt(x, y)) / yg.height) * (0.25 + 3.2 * a * Math.sqrt(a));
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
   * The thin dust between the clouds at a place: how much yellow-green light it takes in a kiloparsec (optical
   * depth). A layer higher than the clouds', thicker along the arms' inner lanes, with a hole about the bar and a
   * knot in the very middle. It is uneven: `uneven` times its usual amount here (`sheetsToward`). About an eye whose
   * sky is known (`here`: 1 near it, 0 far off) the gas is not the galaxy's own run and arms but `times` the gas at
   * the eye's own place (`hazeToward`).
   */
  dustAt(x: number, y: number, z: number, R: number, uneven: number, here = 0, times = 1): number {
    const d = this.g.dust;
    if (R >= this.g.disc.end + 4) return 0;
    // (The layer is thinner toward the middle, where the disc's pull is stronger, and flares outward.)
    const h = DUST_HIGH * d.height * (R < 8.2 ? 0.55 + 0.45 * (R / 8.2) : 1 + 0.06 * (R - 8.2));
    // (The layer's middle wanders up and down from place to place; and about the eye it leans.)
    const zl = z - this.layerAt(x, y);
    if (Math.abs(zl) >= 7 * h) return 0;
    // (The thin gas gathers into the arms' lanes, and thins outward far more slowly than the clouds do.)
    let gas = this.gasAt(x, y, R, d.thinLength, THIN_ARMS * d.inArms, THIN_OUT);
    if (here > 0) gas += here * (times * this.thinHere - gas);
    let rho = gas * d.thin * sech2(zl / h);
    // (The knot of gas in the very middle, which hides the galaxy's heart.)
    if (R < 0.9) rho += (d.crowds ? KNOT_THIN : 1) * DUST_KNOT * Math.exp(-(R * R) / 0.07) * Math.exp((-z * z) / 0.0032);
    if (rho < 1e-4) return 0;
    // (The hollow about the eye.)
    const ex = x - this.p.at[0], ey = y - this.p.at[1], ez = z - this.p.at[2], bub = this.p.bubble;
    if (bub > 0) rho *= 1 - Math.exp(-(ex * ex + ey * ey + ez * ez) / (bub * bub));
    return rho * uneven;
  }

  /**
   * The thin dust's unevenness toward a direction (D1050). Thin gas does not stand as an even haze: it stands in
   * small thin clouds and sheets, a few along any line of sight, so the dust summed along a line differs from one
   * direction to the next at every size. Waves in space cannot give that: along a long line their ups and downs
   * even out. So the way outward is taken stretch by stretch (each `SHEET_RATIO` times as far as the one before), and
   * each stretch holds its own share by lot, uneven over the sky at every size that can be told apart from here (the
   * longest wave `THIN_LARGEST` kpc at the stretch's distance; flatter along the disc than across it): written to
   * `sheet`, how many times the usual each stretch holds.
   */
  protected sheet = new Float64Array(SHEETS);
  protected sheetsToward(dx: number, dy: number, dz: number, texel: number, holds: Float64Array | null = null): void {
    const w = this.wDust, out = this.sheet;
    for (let k = 0; k < SHEETS; k++) {
      // (D1186: a stretch that holds next to no dust need not be asked.)
      if (holds && holds[k] < 0.004) { out[k] = 1; continue; }
      const far = SHEET_FROM * Math.pow(SHEET_RATIO, k + 0.5), f = far / THIN_LARGEST;
      // (A size of wave is drawn while its half covers two dots or more: nothing as fine as a dot.)
      const n = clamp(Math.log2(THIN_LARGEST / (4 * far * texel)) + 1, 0, THIN_SIZES);
      if (n <= 0) { out[k] = 1; continue; }
      let px = dx * f + 13.1 * k + 3.7, py = dy * f + 7.9 * k + 1.1, pz = dz * f * THIN_FLAT + 4.3 * k + 9.2, a = 1, sum = 0, got = 0;
      for (let j = 0; j < n; j++) {
        const wk = Math.min(1, n - j) * a;
        sum += wk * w(px, py, pz); got += wk * wk;
        const qx = LAC * (M00 * px + M01 * py + M02 * pz) + 5.3, qy = LAC * (M10 * px + M11 * py + M12 * pz) + 1.7, qz = LAC * (M20 * px + M21 * py + M22 * pz) + 8.9;
        px = qx; py = qy; pz = qz; a *= THIN_GAIN;
      }
      out[k] = Math.exp(THIN_ROUGH * sum - 0.5 * THIN_ROUGH * THIN_ROUGH * got);
    }
  }
  /** Which stretch a distance lies in (and how far toward the next: the unevenness passes smoothly from one to the next). */
  private unevenAt(s: number): number {
    const f = clamp(Math.log(s / SHEET_FROM) / Math.log(SHEET_RATIO) - 0.5, 0, SHEETS - 1), k = Math.min(Math.floor(f), SHEETS - 2), u = f - k;
    return this.sheet[k] * (1 - u) + this.sheet[k + 1] * u;
  }

  /**
   * The gas at a place of the disc, against its amount between the arms at 8.2 kpc: none in the bar's hole, more
   * along the arms' lanes, thinning outward.
   */
  protected gasAt(x: number, y: number, R: number, length = this.g.dust.length, inArms = this.g.dust.inArms, out = DUST_OUT * length): number {
    const d = this.g.dust;
    if (R >= this.g.disc.end + 4) return 0;
    this.arms(x, y, R);
    const hole = 1 - 0.9 * Math.exp(-Math.pow(R / d.hole, 4)), edge = R > this.g.disc.end ? Math.exp(-(R - this.g.disc.end) / 1.2) : 1;
    // (Outward of 8.2 kpc the gas that gathers into dust thins faster.)
    return edge * hole * Math.exp(-(R - 8.2) / (R > 8.2 ? out : length)) * (1 + inArms * this.armGas) * (this.g.shape?.dust ?? 1);
  }

  /** How high the dust's layer's middle stands at a place of the disc (kpc). */
  /**
   * How many times the gas at the eye's own place the thin dust near the eye is toward a direction (the galaxy's
   * axes): what gives the place's known optical depth through the layer that way. 1 where nothing is known.
   */
  private hazeToward(dx: number, dy: number, dz: number): number {
    const t = this.p.known?.haze;
    if (!t) return 1;
    const lon = 360 / t.cell, lat = 180 / t.cell;
    const fi = (Math.atan2(dy, dx) / RAD + 180) / t.cell - 0.5, fj = clamp((Math.asin(clamp(dz, -1, 1)) / RAD + 90) / t.cell - 0.5, 0, lat - 1);
    const i0 = Math.floor(fi), j0 = Math.min(Math.floor(fj), lat - 2), u = fi - i0, v = fj - j0;
    const a = ((i0 % lon) + lon) % lon, b = (a + 1) % lon, m = t.depth;
    const depth = (m[j0 * lon + a] * (1 - u) + m[j0 * lon + b] * u) * (1 - v) + (m[(j0 + 1) * lon + a] * (1 - u) + m[(j0 + 1) * lon + b] * u) * v;
    // (Through a level layer the way is longer the lower one looks: so much less gas gives the same depth.)
    return clamp(HAZE_LEAST + (depth * Math.abs(dz)) / this.hazeUsual, HAZE_LEAST, HAZE_MOST);
  }

  protected layerAt(x: number, y: number): number {
    const d = this.g.dust, ww = this.wWarp, ln = this.p.lean;
    let up = this.g.shape?.lift?.(x, y) ?? 0;
    if (d.waves > 0) up -= d.waves * (ww(x * 0.42 + 3.1, y * 0.42 + 9.7, 0.37 + d.wavesLot) + 0.5 * ww(x * 1.07 + 7.9, y * 1.07 + 1.3, 2.71 + d.wavesLot));
    if (ln) { const qx = x - this.p.at[0], qy = y - this.p.at[1]; up += ln.slope * (qx * ln.toward[0] + qy * ln.toward[1]) * Math.exp((-0.5 * (qx * qx + qy * qy)) / (ln.reach * ln.reach)); }
    return up;
  }

  // -------------------------------------------------------------- the clouds
  /**
   * (D1186) Where the disc's streams carry a cloud (kpc along x and y), and how high its crowd stands (in heights of
   * the layer): toward where long waves run high, size upon size, so that the clouds gather into greater ones and leave
   * gaps between, as the gas does within each (sky-clouds.ts).
   */
  private crowded(x: number, y: number, long: number): V3 {
    const w = this.wDust, e = 0.02;
    let ax = 0, ay = 0, up = 0, L = long, g = CROWD_PRESS;
    for (let k = 0; k < CROWD_SIZES; k++) {
      const c = Math.cos(1.1 + 2.399963 * k), s = Math.sin(1.1 + 2.399963 * k), px = (c * x + s * y) / L + 31.7 * k, py = (c * y - s * x) / L + 11.3 * k, pz = 0.37 + 5.1 * k;
      const gx = (w(px + e, py, pz) - w(px - e, py, pz)) / (2 * e), gy = (w(px, py + e, pz) - w(px, py - e, pz)) / (2 * e), m = (g * L) / CROWD_CURVING;
      ax += m * (c * gx - s * gy); ay += m * (s * gx + c * gy);
      up += CROWD_UP * w(px + 7.7, py + 3.1, pz + 2.9) * Math.pow(0.8, k);
      L *= 0.5; g *= 0.85;
    }
    return [ax, ay, up];
  }

  /**
   * The dust's clouds: by lot through the whole disc, as many as the gas at a place says (more along the arms'
   * lanes, none in the bar's hole), low in the layer; and those known about the eye, where they stand. A cloud by lot
   * is a group of blots: a wide thin one, a few parts strewn along the way the disc's turning has drawn the cloud out,
   * and denser cores in each part.
   */
  private makeClouds(): void {
    const g = this.g, d = g.dust, o = this.p.at, cl = this.cl, known = this.p.known;
    if (d.clouds > 0) {
      const lot = lotOf(g.seed + 131), bell = bellOf(lot);
      const Rmax = g.disc.end + 3, top = CLOUD_TOP * (1 + 1.4 * d.inArms), tries = Math.round(d.clouds * top * Math.PI * Rmax * Rmax);
      /** A cloud laid at a place: its parts strewn along its own way, denser cores in each. */
      const lay = (x: number, y: number, z: number, phi: number, L: number, turn: number, tilt: number, drawn: number, seed: number): void => {
        const dist = Math.hypot(x - o[0], y - o[1], z - o[2]);
        if (dist < this.p.bubble + 3.5 * L * drawn) return;                          // (none about the eye itself)
        if (known && dist < known.reach * (0.85 + 0.3 * seed)) return;               // (the nearest are the known ones)
        const own = lotOf(Math.floor(seed * 4294967296)), ob = bellOf(own);
        // Its own three ways: along the disc's turning (the arms' winding), give or take; across; and upward.
        const az = phi + Math.PI / 2 - g.arms.pitch + turn, ct = Math.cos(tilt), st = Math.sin(tilt);
        const lx = Math.cos(az) * ct, ly = Math.sin(az) * ct, lz = st, mx = -Math.sin(az), my = Math.cos(az), nx = -st * Math.cos(az), ny = -st * Math.sin(az), nz = ct;
        const id = cl.cloud(0, [x, y, z], [lx, ly, lz], drawn, L);
        cl.blot(id, x, y, z, 1.1 * L, CLOUD_VEIL);
        const parts = 3 + Math.floor(4 * own() * clamp(L / d.size, 0.5, 2));
        for (let a = 0; a < parts; a++) {
          const ul = 0.8 * drawn * L * ob(), um = (0.8 * L * ob()) / Math.sqrt(drawn), un = 0.45 * L * ob();
          const qx = x + ul * lx + um * mx + un * nx, qy = y + ul * ly + um * my + un * ny, qz = z + ul * lz + un * nz;
          const r1 = L * (0.26 + 0.22 * own());
          cl.blot(id, qx, qy, qz, r1, 0.3 + 0.3 * own());
          const cores = Math.floor(1 + 3.5 * own());
          for (let c = 0; c < cores; c++) {
            const vl = 1.3 * r1 * ob(), vm = r1 * ob(), vn = 0.7 * r1 * ob();
            cl.blot(id, qx + vl * lx + vm * mx + vn * nx, qy + vl * ly + vm * my + vn * ny, qz + vl * lz + vn * nz, r1 * (0.3 + 0.3 * own()), 0.4 + 0.5 * own());
          }
        }
      };
      for (let i = 0; i < tries; i++) {
        // (A try draws all its lots at once, and a cloud's own shapes have their own: so a galaxy's clouds are the
        // same whatever the place they are seen from.)
        const R = Rmax * Math.sqrt(lot()), phi = TAU * lot(), level = lot() * top, u = clamp(2 * lot() - 1, -0.999, 0.999);
        const size = d.size * Math.exp(0.6 * bell()), turn = 0.4 * bell(), tilt = 0.22 * bell(), drawn = 1 + (d.drawn - 1) * 2 * lot(), seed = lot();
        let x = R * Math.cos(phi), y = R * Math.sin(phi), up = 0;
        if (level >= this.gasAt(x, y, R)) continue;
        const h = DUST_LOW * d.height * (R < 8.2 ? 0.55 + 0.45 * (R / 8.2) : 1 + 0.06 * (R - 8.2));
        if (d.crowds) { const c = this.crowded(x, y, d.crowds); x += c[0]; y += c[1]; up = c[2] * h; }
        const z = this.layerAt(x, y) + up + h * 0.5 * Math.log((1 + u) / (1 - u)), L = clamp(size, 0.3 * d.size, 5 * d.size);
        lay(x, y, z, phi, L, turn, tilt, drawn, seed);
      }
      // (D1186: and the knot of gas in the very middle, near enough from many a place to be seen for what it is.)
      if (d.crowds) for (let i = 0; i < KNOT_CLOUDS; i++) {
        const R = 0.26 * Math.sqrt(-Math.log(1 - 0.97 * lot())), phi = TAU * lot(), z = 0.034 * bell(), L = clamp(0.8 * d.size * Math.exp(0.6 * bell()), 0.3 * d.size, 3 * d.size);
        lay(R * Math.cos(phi), R * Math.sin(phi), z, phi, L, 0.4 * bell(), 0.22 * bell(), 1 + (d.drawn - 1) * 2 * lot(), lot());
      }
    }
    // The known clouds about the eye: read on a ball about the eye, each great cloud drawn out its own way.
    if (known) {
      const k = known.dark, w = known.ways, ids: number[] = [];
      for (let i = 0; i < w.length; i += 5) {
        const a = galactic(w[i], w[i + 1]), b = galactic(w[i + 2], w[i + 3]);
        ids.push(cl.cloud(KNOWN_REF, null, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w[i + 4], KNOWN_SIZE * RAD * KNOWN_REF));
      }
      for (let i = 0; i < k.length; i += 6) {
        const dir = galactic(k[i], k[i + 1]), dist = k[i + 4];
        cl.blot(ids[k[i + 5]], o[0] + dir[0] * dist, o[1] + dir[1] * dist, o[2] + dir[2] * dist, k[i + 2] * RAD * dist, k[i + 3]);
      }
    }
  }

  // -------------------------------------------------------------- the pink clouds
  /** Pink clouds of glowing gas, each about a young cluster: placed by lot where the young stars crowd. */
  private makePinks(): void {
    const g = this.g, lot = lotOf(g.seed + 77), want = g.pink.count, known = this.p.known;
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
      this.addPink(x, y, z, lot, false, known ? known.pinkReach : 0);
    }
    // The known ones about the eye, where they stand: as bright as their magnitude says (as seen, through the dust
    // before them: at most `PINK_BEHIND` of it is made up for), or faint by lot where none is known (the lists hold
    // every faint cloud found); as far as is known, or as far as a cloud so high on the sky can be if it stands low
    // in the disc.
    if (known) {
      const kl = lotOf(g.seed + 79), k = known.pink, o = this.p.at;
      for (let i = 0; i < k.length; i += 4) {
        const dir = galactic(k[i], k[i + 1]), l1 = kl(), l2 = kl(), l3 = kl(), l4 = kl();
        const dist = k[i + 3] > 0 ? k[i + 3] : clamp(0.045 / Math.max(Math.abs(dir[2]), 1e-3), 0.2, 2.4) * (0.7 + 0.6 * l1);
        const grown = 1 + 2.5 * l2 * l2;
        // (A magnitude is the cloud's whole light: so much of a star of magnitude 0, from so far.)
        const mag = k[i + 2] !== 0 ? k[i + 2] : 6.5 + 3.5 * l3, behind = Math.exp(Math.min(this.dustTo(dir[0], dir[1], dir[2], dist, Math.PI / 2048), PINK_BEHIND));
        const q = Math.pow((Math.pow(10, -0.4 * mag) * behind * dist * dist) / (PINK_WHOLE * grown * g.pink.light), 0.75);
        this.pushPink(o[0] + dir[0] * dist, o[1] + dir[1] * dist, o[2] + dir[2] * dist, clamp(q, 1, 20000), grown, l4);
      }
    }
    // (And the place's own ring holds a few, where none is known.)
    const b = this.p.belt;
    if (b && !known) {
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

  /** A pink cloud by lot at a place (`small`: a weak one; `clear`: none within this far of the eye, kpc). */
  private addPink(x: number, y: number, z: number, lot: () => number, small = false, clear = 0): void {
    // Its cluster's light that can make gas glow: few strong ones, many weak (1 to 1,000). (All its lots are drawn
    // before it is weighed: so the galaxy's other clouds are the same whatever the place they are seen from.)
    const q = Math.pow(10, (small ? 1.5 : 3) * Math.pow(lot(), 1.6)), grown = 1 + 2.5 * lot() * lot(), seed = lot();
    const ex = x - this.p.at[0], ey = y - this.p.at[1], ez = z - this.p.at[2];
    if (ex * ex + ey * ey + ez * ez < clear * clear) return;                           // (the known ones stand there)
    this.pushPink(x, y, z, q, grown, seed);
  }
  /**
   * A pink cloud: its cluster's light that can make gas glow (`q`, 1 to 1,000 and more), how far it has grown (1 to
   * 3.5) and its own lot. The gas glows within the reach of that light (a sphere by the cube root), then is blown
   * outward: older ones are wider and fainter.
   */
  private pushPink(x: number, y: number, z: number, q: number, grown: number, seed: number): void {
    const r = 0.001 * Math.cbrt(q) * grown;
    const ex = x - this.p.at[0], ey = y - this.p.at[1], ez = z - this.p.at[2];
    if (ex * ex + ey * ey + ez * ez < 4 * r * r + 0.0025) return;                    // (none about the eye itself)
    this.pinks.push({ x, y, z, r, light: (q / (r * r)) * 0.5e-6 * this.g.pink.light, kind: clamp((grown - 1) / 3, 0, 1), seed: seed * 1000 });
  }

  /** How much a pink cloud glows along a line of sight that passes its middle at `b` of its radius (its light summed through it). */
  protected pinkThrough(pk: Pink, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t0: number, half: number): number {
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
  protected pinksToward(dx: number, dy: number, dz: number): Int32Array {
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
  private steps: { texel: number; sMid: Float64Array; dS: Float64Array; sizesYoung: Float64Array; dm: Float64Array } | null = null;
  private stepsFor(texel: number) {
    if (this.steps && this.steps.texel === texel) return this.steps;
    const sMid = new Float64Array(GLOW_STEPS), dS = new Float64Array(GLOW_STEPS), sizesYoung = new Float64Array(GLOW_STEPS), dm = new Float64Array(GLOW_STEPS);
    for (let i = 0; i < GLOW_STEPS; i++) {
      const a = 0.004 * Math.pow(GLOW_RATIO, i), b = a * GLOW_RATIO;
      sMid[i] = 0.5 * (a + b); dS[i] = b - a;
      // (A size of cloud can be told apart while its waves' halves cover a dot or more.)
      const dot = sMid[i] * texel;
      sizesYoung[i] = clamp(Math.log2(0.6 / (2.2 * dot)) + 1, 0, 5);
      dm[i] = 5 * Math.log10(sMid[i] * 100);                                          // (the distance's magnitudes: 10 pc is 0)
    }
    return (this.steps = { texel, sMid, dS, sizesYoung, dm });
  }

  protected evS = new Float64Array(64); protected evL = new Float64Array(64);
  /**
   * The sky's smooth light toward a direction (the galaxy's axes) for a dot `texel` across (radians): red, green and
   * blue written to `out` at `at`, in stars of magnitude 0 a steradian. The light along the line of sight is added
   * up, step by step outward, dimmed and reddened by the dust before it; only the stars too faint to stand alone as
   * points are counted.
   */
  glowToward(dx: number, dy: number, dz: number, texel: number, out: Float32Array, at: number): void {
    const o = this.p.at, g = this.g, st = this.stepsFor(texel), { sMid, dS, sizesYoung, dm } = st;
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
    // The dust's clouds on this line, nearest first.
    const cl = this.cl, ncl = cl.toward(dx, dy, dz, texel), cAt = cl.at, cTau = cl.tau;
    // (Near the eye the thin dust is as thick as the place's known clouds stand toward there.)
    const haze = this.hazeToward(dx, dy, dz), hazeTo = this.p.known?.haze.reach ?? 0;
    this.sheetsToward(dx, dy, dz, texel);
    let ev = 0, ce = 0, tau = 0, r = 0, gg = 0, b = 0;
    for (let i = 0; i < GLOW_STEPS; i++) {
      const s = sMid[i], px = o[0] + dx * s, py = o[1] + dy * s, pz = o[2] + dz * s;
      if (pz > zTop || pz < -zTop) break;
      const R = Math.sqrt(px * px + py * py);
      if (R > rEnd && px * dx + py * dy > 0) break;
      const rho = this.dustAt(px, py, pz, R, this.unevenAt(s), s < hazeTo ? 1 : s < 1.5 * hazeTo ? 3 - (2 * s) / hazeTo : 0, haze);
      const dtau = rho * dS[i], end = s + 0.5 * dS[i];
      // (Pink clouds passed on this step shine through the dust so far, and through the clouds before them.)
      while (ev < nev && evS[ev] < end) {
        while (ce < ncl && cAt[ce] < evS[ev]) tau += cTau[ce++];
        const l = evL[ev++] * UNIT, tp = tau + 0.5 * dtau;
        r += l * PINK[0] * Math.exp(-kd[0] * tp); gg += l * PINK[1] * Math.exp(-kd[1] * tp); b += l * PINK[2] * Math.exp(-kd[2] * tp);
      }
      // (The clouds passed before this step's middle stand before its light.)
      while (ce < ncl && cAt[ce] < s) tau += cTau[ce++];
      const tm = tau + 0.5 * dtau;
      let old = this.oldAt(R, pz);
      // (The thin disc's old stars crowd toward the arms; the thick disc's, high above, do not.)
      if (old > 1e-6 && pz < 1 && pz > -1) old *= this.oldCrowd(px, py, R);
      const bulge = R < 7 ? this.bulgeAt(px, py, pz) : 0, young = this.youngAt(px, py, pz, R, sizesYoung[i]);
      if (old + bulge + young > 1e-6) {
        // Of each kind's light, the share from stars too faint to stand alone from here.
        const cut = limit - dm[i] - 1.086 * tm, ti = clamp((cut + 9) * 4, 0, 95.999), t0 = Math.floor(ti), tf = ti - t0;
        const fo = this.faintOld[t0] + (this.faintOld[t0 + 1] - this.faintOld[t0]) * tf, fy = this.faintYoung[t0] + (this.faintYoung[t0 + 1] - this.faintYoung[t0]) * tf;
        const thick = old > 0 ? clamp((Math.abs(pz) - 0.5) / 1.2, 0, 1) : 0;
        // (The disc's old stars are yellower toward the middle, where more of them are old and rich in metals.)
        const inner = clamp((8.2 - R) / 5.5, 0, 1), co0 = cs[0] + (ci[0] - cs[0]) * inner, co1 = cs[1] + (ci[1] - cs[1]) * inner, co2 = cs[2] + (ci[2] - cs[2]) * inner;
        const lo = old * fo * this.lightOld * dS[i] * UNIT, lb = bulge * fo * this.lightOld * dS[i] * UNIT, ly = young * fy * this.lightYoung * dS[i] * UNIT;
        const t0r = Math.exp(-kd[0] * tm), t0g = Math.exp(-kd[1] * tm), t0b = Math.exp(-kd[2] * tm);
        // (The faint share's own colour: whiter than the whole kind's where the bright ones stand alone as points.)
        const ty = this.tintYoung, to = this.tintOld, q = 3 * t0;
        const yr = ty[q] + (ty[q + 3] - ty[q]) * tf, yg = ty[q + 1] + (ty[q + 4] - ty[q + 1]) * tf, yb = ty[q + 2] + (ty[q + 5] - ty[q + 2]) * tf;
        const or = to[q] + (to[q + 3] - to[q]) * tf, og = to[q + 1] + (to[q + 4] - to[q + 1]) * tf, ob = to[q + 2] + (to[q + 5] - to[q + 2]) * tf;
        r += ((lo * (co0 + (ct[0] - co0) * thick) + lb * cb[0]) * or + ly * cy[0] * yr) * t0r;
        gg += ((lo * (co1 + (ct[1] - co1) * thick) + lb * cb[1]) * og + ly * cy[1] * yg) * t0g;
        b += ((lo * (co2 + (ct[2] - co2) * thick) + lb * cb[2]) * ob + ly * cy[2] * yb) * t0b;
      }
      tau += dtau;
      if (tau > 60) break;
    }
    // The neighbouring galaxies, far beyond all the dust.
    while (ce < ncl) tau += cTau[ce++];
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
  protected companionAt(c: SkyCompanion, dx: number, dy: number, dz: number): V3 {
    const cosd = dx * c.to[0] + dy * c.to[1] + dz * c.to[2];
    if (cosd < Math.cos(Math.min(9 * c.size, 1.2))) return this.none;
    // (Its own two ways on the sky: along its long side, and across.)
    const ad = c.along[0] * c.to[0] + c.along[1] * c.to[1] + c.along[2] * c.to[2];
    let ux = c.along[0] - ad * c.to[0], uy = c.along[1] - ad * c.to[1], uz = c.along[2] - ad * c.to[2];
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = c.to[1] * uz - c.to[2] * uy, vy = c.to[2] * ux - c.to[0] * uz, vz = c.to[0] * uy - c.to[1] * ux;
    const u = (dx * ux + dy * uy + dz * uz) / c.size, v = (dx * vx + dy * vy + dz * vz) / (c.size * c.flat);
    const w = this.companionWaves(c);
    const col = skyColour(c.teff), blue = skyColour(c.kind === 'cloud' ? 20000 : 11000);
    let light = 0, young = 0, pink = 0;
    if (c.kind === 'cloud') {
      // A ragged dwarf: a body of star clouds and gaps with a ragged edge, a bar a little off its middle, one ragged
      // arm of young stars' clouds trailing from the bar's end, young stars' patches through the body, and glowing
      // gas: one great cloud at the bar's end (as such dwarfs have) and knots wherever young stars crowd. A wedge is
      // wider toward one end.
      const vv = c.wedge ? v / (1 + c.wedge * clamp(u, -1.5, 1.5) * 0.5) : v;
      const rr = Math.sqrt(u * u + vv * vv), th = Math.atan2(vv, u);
      const n1 = w(u * 0.7 + 3.1, v * 0.7 + 1.7, 0.5), n2 = w(u * 1.6 + 7.7, v * 1.6 + 4.1, 2.5), n3 = w(u * 3.7 + 1.3, v * 3.7 + 8.8, 4.5), n4 = w(u * 8.5 + 5.1, v * 8.5 + 2.2, 6.5);
      const edge = 1 - smooth(1.4, 3.0, rr * (1 + 0.3 * n1 + 0.2 * n2));
      const body = 1.25 * Math.exp(-rr / 0.8) * Math.exp(0.36 * n1 + 0.32 * n2 + 0.22 * n3 + 0.12 * n4 - 0.15) * edge;
      const bu = u + 0.1, bv = vv * c.flat + 0.08 + 0.1 * bu * bu, bar = 2.1 * Math.exp(-0.5 * (bu * bu) / 0.36 - 0.5 * (bv * bv) / 0.034) * Math.exp(0.3 * n3 + 0.22 * n4 - 0.07);
      light = body + bar;
      const arm = Math.exp(-0.5 * ((rr - 0.75 * Math.exp(0.42 * (((th + 7) % TAU) - 0.3))) / (0.2 + 0.12 * rr)) ** 2) * smooth(0.5, 0.9, rr) * (1 - smooth(2.4, 3.4, rr));
      const up = Math.max(0, 0.75 * n2 + 0.55 * n3 + 0.25 * n4 + 0.25), patches = (up * up) / (1 + up * up);
      young = (0.9 * arm * (0.4 + patches) + 1.1 * patches * Math.exp(-rr / 1.3)) * edge;
      const pu = u - 0.92, pv = vv * c.flat + 0.2, pr = pu * pu + pv * pv;
      const knot = Math.max(0, 0.75 * n3 + 0.95 * n4 - 1.0);
      pink = 6 * Math.exp(-pr / 0.008) * (0.75 + 0.25 * n4) + 3 * knot * knot * (0.2 + patches) * Math.exp(-rr / 0.8) * edge;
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
    const o = this.p.at, haze = this.hazeToward(dx, dy, dz), hazeTo = this.p.known?.haze.reach ?? 0;
    let tau = 0, a = 0.004;
    if (dist <= a) return 0;
    this.sheetsToward(dx, dy, dz, texel);
    for (;;) {
      const b = Math.min(a * 1.09, dist), s = 0.5 * (a + b), px = o[0] + dx * s, py = o[1] + dy * s, pz = o[2] + dz * s;
      tau += this.dustAt(px, py, pz, Math.sqrt(px * px + py * py), this.unevenAt(s), s < hazeTo ? 1 : s < 1.5 * hazeTo ? 3 - (2 * s) / hazeTo : 0, haze) * (b - a);
      if (b >= dist) break;
      a = b;
    }
    // (And of each cloud on the way as much as lies before the place.)
    const cl = this.cl, n = cl.toward(dx, dy, dz, texel);
    for (let k = 0; k < n; k++) { const t = cl.at[k], half = cl.deep[k]; if (t - half < dist) tau += cl.tau[k] * smooth(t - half, t + half, dist); }
    return tau;
  }

  /**
   * The stars that stand alone as points: every star of the model's that reaches the place's limit of brightness.
   * For each magnitude of own light and each kind (young, old) stars are strewn by lot through the space in which
   * such a star could still be seen, as densely as the model has that kind there; each one's light is then dimmed and
   * reddened by the dust between. `part` of `parts`: for sharing the work out (the lots do not depend on it).
   * `within`: only the stars toward the directions it holds (the galaxy's axes): the same stars as in the whole sky.
   */
  stars(part = 0, parts = 1, texel = Math.PI / 2048, within?: (dx: number, dy: number, dz: number) => boolean): SkyStars {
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
          // (Its lots are drawn first: so leaving a star out, for the dust before it or the part of the sky asked for,
          // changes no other star.)
          const b1 = bell(), l1 = lot(), l2 = lot(), l3 = lot();
          const dx = (px - o[0]) / d, dy = (py - o[1]) / d, dz = (pz - o[2]) / d;
          const m0 = Mstar + 5 * Math.log10(d * 100);
          if (m0 > limit || (within && !within(dx, dy, dz))) return;
          const tau = this.dustTo(dx, dy, dz, d, texel), m = m0 + 1.086 * tau;
          if (m > limit) return;
          // Its temperature by its kind and own light, and its colour, reddened by the dust.
          let T: number;
          if (young) {
            T = tableAt(MS_TEFF, Mstar) * (1 + 0.07 * b1);
            // (Some of the brightest have swollen into supergiants: red ones, and yellow and white ones.)
            if (Mstar < -2.5 && l1 < 0.2) T = l2 < 0.45 ? 3400 + 700 * l3 : 5000 + 6000 * l3;
          } else if (Mstar < 1.6) T = (4050 + 400 * clamp(Mstar + 1, 0, 2)) * (1 + 0.075 * b1);         // giants
          else if (Mstar < 3.6 && l1 < (Mstar < 2.6 ? 0.36 : 0.1)) T = 5150 * (1 + 0.04 * b1);         // subgiants
          else T = tableAt(MS_TEFF, Mstar) * (1 + 0.05 * b1);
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

/** The glow's steps outward, and the cells of sky the pink clouds are sorted into. */
const GLOW_STEPS = 168, GLOW_RATIO = 1.055, PINK_LON = 180, PINK_LAT = 90;
/**
 * The dust: the clouds lie lower than the thin dust between them, which stands a little higher than the layer; outward
 * of 8.2 kpc the gas that gathers into dust thins faster; the old stars' disc flares outward; the knot of gas in the
 * very middle (optical depth a kiloparsec); how far the disc's turning winds the thin dust's waves.
 */
const DUST_LOW = 0.65, DUST_HIGH = 1.1, DUST_OUT = 0.62, DISC_FLARE = 0.16, DUST_KNOT = 27;
/**
 * The thin dust's unevenness on the sky (`sheetsToward`): its longest wave (kpc), how many sizes, each size's strength
 * against the one before, how uneven each size is (the spread of the logarithm), how much flatter along the disc its
 * shapes are; how many times more than the clouds it gathers into the arms' lanes; how fast it thins outward of
 * 8.2 kpc (kpc).
 */
const THIN_LARGEST = 0.16, THIN_SIZES = 9, THIN_GAIN = 1.0, THIN_ROUGH = 0.45, THIN_FLAT = 1.6, THIN_ARMS = 2, THIN_OUT = 4.3;
/** The stretches of the way outward that each hold their own share of thin dust: how many, the first one's start (kpc), each one's length against the one before. */
const SHEETS = 13, SHEET_FROM = 0.04, SHEET_RATIO = 1.6;
/** Near an eye whose sky is known: the least and the most thin dust toward a direction, against the gas at the eye's own place. */
const HAZE_LEAST = 0.6, HAZE_MOST = 8;
/** How far toward an arm's inner side its lane of gas lies from its stars' middle line (kpc). */
const ARM_LANE = 0.1;
/**
 * The clouds by lot: the most gas a place holds between the arms against 8.2 kpc's (for the lot), a cloud's wide
 * thin blot's weight; and the radius of the ball about the eye on which the known clouds' waves are read (kpc), with
 * the size on the sky by which their waves and streams are measured (degrees).
 */
/** (D1186) The clouds' crowds: how hard the streams press them together at the longest wave (1: just meeting), how many sizes of wave, how high a crowd may stand off the layer's middle; how much unit waves curve. */
const CROWD_PRESS = 1.6, CROWD_SIZES = 4, CROWD_UP = 0.7, CROWD_CURVING = 17.7;
/** (D1186) As how many clouds the knot of gas in a galaxy's middle stands, and the share of it that stays thin. */
const KNOT_CLOUDS = 90;
export const KNOT_THIN = 0.2;
const CLOUD_TOP = 3.6, CLOUD_VEIL = 0.42, KNOWN_REF = 0.25, KNOWN_SIZE = 2;
/**
 * A pink cloud's whole light (stars of magnitude 0, from a kiloparsec) for a cluster's light of 1 and a radius of
 * 1 pc, before the galaxy's `pink.light`: its glow summed through its ball (a third of the ball glows, on average).
 */
const PINK_WHOLE = 1e5 * 0.5e-6 * 0.3 * ((4 * Math.PI) / 3) * 1e-3, PINK_BEHIND = 2.5;
/** The young stars' crowds: their spread's sum over five sizes, and the most a place holds. */
const YOUNG_VAR = 1 + 0.72 ** 2 + 0.72 ** 4 + 0.72 ** 6 + 0.72 ** 8, YOUNG_MOST = 9;
/** (D1186) Our own sky's young stars near the Sun before their crowds (`youngAtSun` of `sunsPlace`), for galaxies with a shape of their own. */
const YOUNG_AT_SUN = 4.08692303534581;
/** All stars' numbers against the table's, set so that about 9,000 reach the eye's limit (magnitude 6.5). */
const STAR_COUNT = 0.8;

// ---------------------------------------------------------------- the files' form
/** The glow's light as a byte (the globe's star map, D444): log2 from 2^-16 to 1. */
export const glowByte = (v: number, up = 0): number => clamp(Math.round(((Math.log2(Math.max(v, 2 ** -16)) + 16) * 255) / 16 + up), 0, 255);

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
