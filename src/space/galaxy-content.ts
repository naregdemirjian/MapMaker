// What the graphics card needs to draw a galaxy in three dimensions (D434): its arms as numbers for the shaders, its
// glowing clouds and young clusters (laid onto its face-on maps), its single stars as points in space, how thick and
// how bright each of its parts is, and a block of noise that makes its dust clumpy. Pure arithmetic from a seed: the
// same in Node and the browser.
import { seeded } from '../presentation/looks.ts';
import { samplePointOf, type GalaxyModel } from './galaxy.ts';
import { cloudsOf, pictureExtent } from './galaxy-picture.ts';
import { MAX_ARMS } from './galaxy-glsl.ts';
import { DEFAULT_APPEARANCE, type GalaxyAppearance } from './galaxy-look.ts';
import { CAMERA, mixColour, PART_POPULATIONS } from './galaxy-ages.ts';
import { smoothParams, smoothPoint, type SmoothParams, type SmoothPart } from './galaxy-smooth.ts';
import { raggedFades, raggedShares, type RaggedPart } from './galaxy-ragged.ts';
import { faintGains, haloNumbers, littleUniforms, wideHalo, AROUND_DEFAULTS, MOST_LITTLE, type AroundPart, type LittleModel } from './galaxy-around.ts';
import { bulgeLightOf, peanutLight, SIDE_DEFAULTS, sideNumbers, type SideNumbers, type SidePart } from './galaxy-side.ts';

const RAD = Math.PI / 180;

export { appearanceOf, DEFAULT_APPEARANCE, type GalaxyAppearance } from './galaxy-look.ts';
/** A galaxy's arms (its own, then those only painted) as the shaders read them: ln of the reference radius, its angle, tan and cos of the pitch; where it starts and ends, how wide and how strong. */
export function armUniforms(m: GalaxyModel): { a: Float32Array; b: Float32Array; n: number } {
  const arms = [...m.arms, ...(m.paintArms ?? [])].slice(0, MAX_ARMS);
  const a = new Float32Array(MAX_ARMS * 4), b = new Float32Array(MAX_ARMS * 4);
  arms.forEach((arm, i) => {
    a.set([Math.log(arm.rRef), arm.betaRef, Math.tan(arm.pitch * RAD), Math.cos(arm.pitch * RAD)], i * 4);
    b.set([arm.from, arm.to, arm.width, arm.weight], i * 4);
  });
  return { a, b, n: arms.length };
}

/** How the spiral streaks of a galaxy's clouds and feathers are wound (cotangents of their pitches). */
export function streakWinding(m: GalaxyModel): [number, number] {
  const meanPitch = m.arms.length ? m.arms.reduce((s, a) => s + a.pitch * a.weight, 0) / m.arms.reduce((s, a) => s + a.weight, 0) : 14;
  return [1 / Math.tan(Math.max(6, meanPitch) * RAD), 1 / Math.tan(Math.min(40, meanPitch * 2 + 4) * RAD)];
}

/** Where the arms begin (inside it, the bar or the bulge has the disc to itself), light-years. */
export const innerOf = (m: GalaxyModel): number => (m.bar ? m.bar.half * 0.8 : m.bulge * 2.2);

/** A galaxy's glowing clouds and young clusters: x, y, radius, brightness, kind (0 gas, 1 cluster), turn of its ragged edge. */
export function cloudData(m: GalaxyModel, seed: number): Float32Array {
  const clouds = cloudsOf(m, seed);
  const out = new Float32Array(clouds.length * 6);
  clouds.forEach((c, i) => out.set([c.x, c.y, c.r, c.lum, c.kind, c.turn], i * 6));
  return out;
}

/**
 * A galaxy's single stars as points in space: x, y, z (light-years) and the light of each in red, green and blue
 * (brightness times area, in light-years squared: what spreads over a pixel's patch of the galaxy). Most are faint
 * and a few bright; in the arms mostly blue-white, in the middle yellow and orange, a red giant now and then. The
 * light of `count` stars together is the same whatever the count.
 */
export function starData(m: GalaxyModel, seed: number, count: number): Float32Array {
  const rnd = seeded(seed * 15485863 + 29);
  const S = m.radiusLy / 60000;
  const out = new Float32Array(count * 6);
  // (60,000 stars of about 33 light-years' light each were the painted picture's; more stars share as much light.)
  const share = (60000 / count) * 1.31 * (33 * S) ** 2;
  // (D914: a smooth galaxy's stars lie as its smooth middle's light does, and in its disc as much as the disc is left.)
  const sp = (m as { smooth?: SmoothPart }).smooth;
  const q = sp ? smoothParams(sp, m.bulge, m.radiusLy, 1) : null, inMiddle = sp ? 1 - 0.92 * sp.disc : 0;
  const barAngle = m.bar ? Math.PI - m.bar.angle * RAD : 0, bc = Math.cos(barAngle), bs = Math.sin(barAngle);
  for (let i = 0; i < count; i++) {
    const { p, part } = q && rnd() < inMiddle ? { p: smoothPoint(q, bc, bs, rnd), part: 0 } : samplePointOf(m, rnd, { bulge: 0.08, arms: 0.6 });
    const b = Math.pow(rnd(), 7) * 1.5 + 0.06, t = rnd();
    const warm = part === 0 ? 0.75 : part === 1 ? 0.18 : 0.4;
    const col = t < warm * 0.25 ? [1, 0.55, 0.38] : t < warm ? [1, 0.86, 0.62] : t < warm + 0.25 ? [1, 0.98, 0.95] : [0.72, 0.82, 1];
    // (In the disc and arms twice as high as the map's star systems lie: as thick as the volume's discs, D487.)
    out.set([p[0], p[1], part === 0 ? p[2] : p[2] * 2, b * col[0] * share, b * col[1] * share, b * col[2] * share], i * 6);
  }
  return out;
}

/** The numbers of a galaxy's parts in space: how thick, how large and how bright, and their colours. */
export interface VolumeParams {
  E: number; R: number; S: number; zMax: number; rMax: number;
  /** Scale heights: old thin disc, young stars, glowing gas, dust (light-years). */
  h: [number, number, number, number];
  /** Thick disc's share and height; the faint halo's brightness and size. */
  thick: [number, number, number, number];
  /** Old disc's scale length; the radius the bar has swept; unused; unused. */
  disc: [number, number, number, number];
  /** Bulge: size, flattening, brightness (per light-year), the core's size. */
  bulge: [number, number, number, number];
  /** Bar: half length, half width, cos and sin of its angle (no bar: all 0). */
  bar: [number, number, number, number];
  /** Bar's brightness (per light-year) and height; the core's brightness (per light-year). */
  barI: [number, number, number, number];
  /** Dust: amount, how clumpy, the clumps' size, the share lifted out of the plane. */
  dust: [number, number, number, number];
  /** How much dust dims red, green and blue (green 1). */
  kappa: [number, number, number];
  colours: { old: number[]; oldOut: number[]; young: number[]; hii: number[]; bulge: number[]; bar: number[]; core: number[]; halo: number[] };
  inner: number; bulgeSize: number; discSize: number;
  /** Star birth (step 7b, D913): a factor on the young stars' and glowing gas's light, as the studio's design says (none: 1, as before). */
  birth?: number;
  /** The smooth middle and the kind's fades (step 8a, D914; drawn by the smooth programs): none, drawn as before. */
  smooth?: SmoothParams;
  /** (D919) The side view's numbers (look 5: every galaxy drawn so; galaxy-side.ts), drawn by the side programs. */
  side?: SideNumbers;
  /**
   * (D920, look 5: galaxy-around.ts) The wide halo (its brightness at the heart before the middle's gain, its core, its
   * reach, its flattening; 0 brightness: the old halo, as before) and the little galaxies (two vectors each, how many).
   */
  around?: { halo: [number, number, number, number]; lit: Float32Array; n: number };
  /** (D920) How faint: factors on the disc's light and on the middle's (and the halo's), after the meter; none: as before. */
  faint?: [number, number];
  /**
   * (D921) A galaxy with strokes: the least its young light's and dust's factors may be (its star birth times the kind's
   * fades), so that strokes painted on a smooth galaxy are seen (their pieces lifted by as much: `touchLift`); none: as before.
   */
  touched?: number;
}

/**
 * The numbers of a galaxy's parts in space, from its model and how it looks; `version`, the look that draws it: from look 3
 * (D905), its colours from star ages and the dust dimming each camera band by its own amount (galaxy-ages.ts), each part
 * as bright as before (look 4's as look 3's: D906).
 */
export function volumeParams(m: GalaxyModel, look: GalaxyAppearance = DEFAULT_APPEARANCE, version: 1 | 2 | 3 | 4 | 5 = 1): VolumeParams {
  const R = m.radiusLy, S = R / 60000, E = pictureExtent(m);
  // (Thicknesses as the Milky Way's: an old thin disc whose light falls by e every 900 light-years up from the plane,
  // a thick one three times that, young stars and gas in layers a quarter and a fifth as thick, the dust in one less
  // than half as thick, so that seen edge on a dark lane runs along the middle of the light. Each a sech² layer of
  // twice that, D487: half as thick before, a razor-thin line edge on.)
  const th = m.thickness;
  const rp = (m as { ragged?: RaggedPart }).ragged, ragDust = rp && version >= 5 ? raggedFades(rp.t).dust : 1;
  const ragLift = rp && version >= 5 ? 0.5 * raggedShares(rp).middle * Math.min(1, Math.max(0, ((m as { birth?: number }).birth ?? 1) - 1) / 2) : 0;
  const h: [number, number, number, number] = [th * 1.8, th * 0.48, th * 0.4, th * 0.76];
  const bulge = m.bulge, q = 0.58;
  // (Brightnesses per light-year chosen so that, seen face on, each part is as bright as the painted picture's.)
  const bulgeI = 1 / (2 * 1.05 * q * bulge * 0.8), coreR = bulge * 0.14, coreI = 1 / (2 * coreR);
  const bar = m.bar;
  const barH = bar ? Math.max(th * 1.1, bar.width * 0.38) : 1;
  const barAngle = bar ? Math.PI - bar.angle * RAD : 0;
  const colours = {
    old: [1.0, 0.86, 0.68], oldOut: [0.92, 0.88, 0.84], young: [0.62, 0.76, 1.0], hii: [1.0, 0.34, 0.5],
    bulge: [1.12, 1.0, 0.8], bar: [1.6, 1.42, 1.1], core: [3.3, 3.2, 2.85], halo: [0.86, 0.84, 0.8],
  };
  if (version >= 3) {
    // (Each part's colour from its stars' ages, as bright as before: the picture's weighing of its light kept.)
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    for (const k of Object.keys(PART_POPULATIONS) as Array<keyof typeof PART_POPULATIONS>) colours[k] = mixColour(PART_POPULATIONS[k]).map((x) => x * lum(colours[k]));
  }
  // (D914: a smooth middle, in place of the old one's numbers, drawn by look 4's smooth programs alone; it reaches further,
  // so the space the rays cross grows.)
  const sp = (m as { smooth?: SmoothPart }).smooth, smooth = sp && version >= 4 ? smoothParams(sp, bulge, R, bulgeI * look.core) : undefined;
  // (D914, L5: below the spirals the disc's old stars are as old and warm as the middle's, and its thick disc a larger
  // share, as in lens-shaped galaxies; from Sa on as before.)
  const early = smooth && sp!.t < 1 ? 1 - Math.max(0, Math.min(1, (sp!.t + 2) / 3)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, (sp!.t + 2) / 3))) : 0;
  if (early > 0) {
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    for (const k of ['old', 'oldOut'] as const) { const c = colours[k], b = colours.bulge, f = lum(c) / lum(b); colours[k] = c.map((x, i) => x * (1 - early) + b[i] * f * early); }
  }
  // (D919: from look 5 the side view, its dials as the design keeps them (else their defaults: the threads of dust a new
  // look for every galaxy); the space the rays cross as high as the bent edges and the flared disc reach.)
  const sideP = version >= 5 ? ((m as { side?: SidePart }).side ?? SIDE_DEFAULTS) : undefined, side = sideP ? sideNumbers(sideP, R, (m as { birth?: number }).birth ?? 1) : undefined;
  // (A barred middle made boxy: some of the round middle's light in the peanut's lobes; a smooth middle keeps its own.)
  const pea = sideP && bar && !smooth ? peanutLight(sideP.boxy, bulgeLightOf(bulgeI * look.core, bulge, q), bar.half, bar.width) : { bulge: 1, lobes: 0 };
  const zMax0 = Math.max(th * 12, bulge * 4, smooth ? smooth.mid2[2] : 0);
  // (D920: round the galaxy, from look 5, only where the design keeps it: the wide halo in place of the old one (drawn
  // by the side programs past the space the rays cross), the little galaxies, and how faint the galaxy is.)
  const ar = version >= 5 ? (m as { around?: AroundPart }).around : undefined, lit = version >= 5 ? ((m as { little?: LittleModel[] }).little ?? []) : [];
  const wide = wideHalo(ar), faint = ar && ar.faint !== AROUND_DEFAULTS.faint ? faintGains(ar.faint, smooth ? smooth.disc : 1) : null;
  return {
    E, R, S, zMax: side ? zMax0 * Math.max(1, 0.5 + 0.5 * side.side2[0]) + side.reach : zMax0, rMax: Math.max(R * 1.18, smooth ? smooth.mid2[2] : 0),
    h,
    thick: [sideP ? Math.min(1, sideP.thick + 0.2 * early) : 0.14 + 0.2 * early, th * 5.8, wide ? 0 : 0.03 * look.core, m.disc * 1.2],
    disc: [m.disc * 1.6, innerOf(m), 0, 0],
    bulge: smooth ? [bulge, smooth.az, smooth.intensity, coreR] : [bulge, q, bulgeI * look.core * pea.bulge, coreR],
    bar: bar ? [bar.half, bar.width, Math.cos(barAngle), Math.sin(barAngle)] : [0, 0, 1, 0],
    barI: [bar ? (1 / (Math.sqrt(Math.PI) * barH)) * look.core : 0, barH, coreI * look.core, pea.lobes],
    // (D918: past Sd the dust thins, a ragged dwarf's to half at Im; as before up to Sd.)
    // (And with new stars crowded in the middle, more dust lifted out of the plane, L23: a starburst's threads; as before
    // without.)
    dust: [ragDust !== 1 ? look.dust * ragDust : look.dust, 0.85, 4200 * S, ragLift > 0 ? 0.12 + ragLift : 0.12],
    kappa: version >= 3 ? [...CAMERA.kappa] : [0.75, 1, 1.3],
    colours,
    inner: innerOf(m), bulgeSize: bulge, discSize: m.disc,
    // (Kept out where 1, so that today's galaxies' numbers stay as they were: the fingerprints of D489.)
    ...((m as { birth?: number }).birth !== undefined && (m as { birth?: number }).birth !== 1 ? { birth: (m as { birth?: number }).birth } : {}),
    ...(smooth ? { smooth } : {}),
    ...(side ? { side } : {}),
    ...(wide || lit.length ? { around: { halo: wide ? haloNumbers(ar!, R) : [0, 0, 0, 0], lit: littleUniforms(lit), n: Math.min(MOST_LITTLE, lit.length) } } : {}),
    ...(faint ? { faint: [faint.disc, faint.middle] as [number, number] } : {}),
  };
}

/** Gradient noise that wraps every `period` cells (for a block of noise that tiles in every direction). */
function periodicNoise(seed: number, period: number): (x: number, y: number, z: number) => number {
  const rnd = seeded(seed);
  const n = period;
  const grads = new Float32Array(n * n * n * 3);
  for (let i = 0; i < n * n * n; i++) {
    // (A direction at random, evenly over the sphere.)
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    grads.set([r * Math.cos(a), r * Math.sin(a), z], i * 3);
  }
  const g = (i: number, j: number, k: number, x: number, y: number, z: number) => {
    const q = ((((k % n) + n) % n) * n * n + (((j % n) + n) % n) * n + (((i % n) + n) % n)) * 3;
    return grads[q] * x + grads[q + 1] * y + grads[q + 2] * z;
  };
  const f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k;
    const a = f(u), b = f(v), c = f(w);
    const l = (t0: number, t1: number, s: number) => t0 + (t1 - t0) * s;
    return l(
      l(l(g(i, j, k, u, v, w), g(i + 1, j, k, u - 1, v, w), a), l(g(i, j + 1, k, u, v - 1, w), g(i + 1, j + 1, k, u - 1, v - 1, w), a), b),
      l(l(g(i, j, k + 1, u, v, w - 1), g(i + 1, j, k + 1, u - 1, v, w - 1), a), l(g(i, j + 1, k + 1, u, v - 1, w - 1), g(i + 1, j + 1, k + 1, u - 1, v - 1, w - 1), a), b),
      c,
    );
  };
}

/**
 * A block of noise that tiles in every direction (`size` cubed, two bytes each): in the first, clouds of one size
 * with a second octave; in the second, finer ones. About 0.5 on average.
 */
export function noiseVolume(size = 64, seed = 5): Uint8Array {
  const { out, layer } = noiseLayers(size, seed); for (let k = 0; k < size; k++) layer(k); return out;
}
/** (D3030) The same, a layer at a time: the whole, and what works one of its layers out. */
export function noiseLayers(size = 64, seed = 5): { out: Uint8Array; layer: (k: number) => void } {
  const coarse = periodicNoise(seed, 8), finer = periodicNoise(seed + 1, 16), fine2 = periodicNoise(seed + 2, 32);
  const out = new Uint8Array(size * size * size * 2);
  const layer = (k: number): void => { for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = i / size, y = j / size, z = k / size;
    const a = coarse(x * 8, y * 8, z * 8) * 0.7 + finer(x * 16, y * 16, z * 16) * 0.3;
    const b = finer(x * 16 + 0.5, y * 16 + 0.5, z * 16 + 0.5) * 0.65 + fine2(x * 32, y * 32, z * 32) * 0.35;
    const q = ((k * size + j) * size + i) * 2;
    out[q] = Math.max(0, Math.min(255, Math.round((0.5 + a * 0.75) * 255)));
    out[q + 1] = Math.max(0, Math.min(255, Math.round((0.5 + b * 0.75) * 255)));
  } };
  return { out, layer };
}

/**
 * How a picture's exposure is set from its light, as a photographer would: the light below `floor` is the sky, not
 * the galaxy; the brightness above which half of the galaxy's light lies (its arms seen face on, its disc seen edge on;
 * never its small bright middle) is brought to `key`; and the brightest `share` of the whole picture no higher than
 * `white`.
 */
export const METER = { floor: 0.003, key: 3.2, white: 60, share: 0.002, least: 0.05, most: 400 };
/** Debugging: what the last metering found. */
export const lastMeter = { half: 0, top: 0, exposure: 1, galaxy: 0 };

/** The exposure a picture's light calls for (linear light, RGBA floats, as the card holds it). */
export function meterLight(px: Float32Array): number {
  const n = Math.floor(px.length / 4);
  const lum = new Float32Array(n);
  let m = 0, total = 0;
  for (let i = 0; i < n; i++) {
    const L = 0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2];
    if (L > METER.floor && Number.isFinite(L)) { lum[m++] = L; total += L; }
  }
  lastMeter.galaxy = m / Math.max(1, n);
  if (m < Math.max(16, n * 0.002)) { lastMeter.exposure = 1; return 1; }
  const sorted = lum.subarray(0, m).sort();
  // (From the brightest down, until half the light is counted.)
  let acc = 0, half = sorted[m - 1];
  for (let i = m - 1; i >= 0; i--) { acc += sorted[i]; if (acc >= total / 2) { half = sorted[i]; break; } }
  const top = sorted[Math.max(0, m - 1 - Math.floor(n * METER.share))];
  const exposure = Math.max(METER.least, Math.min(METER.most, METER.key / half, METER.white / Math.max(top, 1e-6)));
  Object.assign(lastMeter, { half, top, exposure });
  return exposure;
}
