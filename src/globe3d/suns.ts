// The suns of a world with two or more (step 5b, D1120): what the drawing takes of them. Each is drawn by the rules one
// star has (scene.ts makeFrame: D1001 to D1006, D1023, D1024); here is what only several bring: whose light counts how
// much, the colour the eye lives in, one sun before another, a large dim face beside a small blazing one. Numbers only.
//
// A world of one star never comes here: its frame is made as it always was, to the last digit.
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import type { Atmosphere, Frame, SunFace } from './renderer.ts';
import type { Camera, LightOptions } from './scene.ts';
import { apart, covered, keeps, type Ball, type Sun } from './bodies.ts';
import {
  SUN_TEFF, BIG_STAR_SHARE, DARK_LIT, FACE_CONTRAST, FACE_EDGE, FACE_SHOWN, FACE_TRUE, FACE_WHITE, GLARE_UNTIL, HALO, NIGHT_SHOWN, SPILL, SQUINT_FROM, SQUINT_LENS,
  TRUE_GLOW, TRUE_LIGHTS, TRUE_STAR, adaptedColour, eyeGain, starColour, starFace, starThrough, throughAir, type AirColumn, type StarFace,
} from './light.ts';

const { sub, scale, len } = A;
const RAD = Math.PI / 180;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const asin = (x: number) => Math.asin(clamp(x, -1, 1));
const sum = (v: readonly number[]) => v.reduce((m, x) => m + x, 0);
/** a^(1-w) b^w: between two amounts of light, as the eye goes. */
const between = (a: number, b: number, w: number) => Math.pow(a, 1 - w) * Math.pow(b, w);

/**
 * How many suns light the world besides the first, and how many are seen besides it (shaders.ts: the part SUNS). One that
 * gives less than LIGHTS_FROM of the light is seen, as a face or a point, and lights nothing.
 */
export const MORE_LIGHTS = 2, MORE_FACES = 4, LIGHTS_FROM = 1e-3;

/**
 * The suns in the order they are drawn: as the first one with seven tenths of the strongest's light or more, and of such
 * the first of its system (so that two nearly alike do not change places as they turn about each other); then the
 * strongest. Which is the first is not to be seen: the drawing treats all alike.
 */
export function inOrder(suns: readonly Sun[]): Sun[] {
  const top = Math.max(...suns.map((s) => s.S)), strong = suns.filter((s) => s.S >= 0.7 * top);
  const first = (strong.length ? strong : suns).reduce((a, b) => (b.id < a.id ? b : a));
  return [first, ...suns.filter((s) => s !== first).sort((a, b) => b.S - a.S || a.id - b.id)];
}

/**
 * What comes to the camera of a sun's light past its world (light.ts starThrough), and the part of its disc still up
 * where the ground cuts it: how far that part's middle stands over the disc's own (in its radii, away from the ground)
 * and how much of the disc it is. Its glare is about that part: about the disc's middle, a wide sun gone down but for
 * its last edge left a red coin on the ground. (D1090) Strip by strip of what is up, so that nothing jumps as it sets;
 * and with the last of the disc its glare goes too, and first the glare's flat middle (`core`: how large that is, of the
 * disc): about a last sliver, deep red, it was a small coin itself.
 */
export function partUp(air: AirColumn, eye: Vec3, to: Vec3, rs: number): { T: Vec3; up: number; part: number; core: number; way: Vec3 } {
  const d = len(eye), s = A.normalize(to), b = A.dot(eye, s), per = sub(eye, scale(s, b)), pr = len(per), way: Vec3 = pr > 1e-9 ? scale(per, 1 / pr) : [0, 0, 0];
  /** The height on the disc (its radii from its middle) at which the ground's edge cuts it. */
  const from = d > air.Rg ? (Math.acos(clamp(b / d, -1, 1)) - Math.PI + asin(air.Rg / d)) / rs : -1;
  if (from <= -1) return { T: starThrough(air, eye, to, rs), up: 0, part: 1, core: 1, way };
  if (from >= 1) return { T: [0, 0, 0], up: 1, part: 0, core: 0, way };
  const N = 16, T: Vec3 = [0, 0, 0], part = (Math.acos(from) - from * Math.sqrt(1 - from * from)) / Math.PI, last = smooth(0.02, 0.08, part);
  let seen = 0, lit = 0, high = 0;
  for (let i = 0; i < N; i++) {
    const o = from + ((i + 0.5) / N) * (1 - from), w = Math.sqrt(1 - o * o);
    const t = throughAir(air, eye, A.normalize(A.add(scale(s, Math.cos(o * rs)), scale(way, Math.sin(o * rs)))), false), l = w * (0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2]);
    for (let k = 0; k < 3; k++) T[k] += w * t[k];
    seen += w; lit += l; high += l * o;
  }
  return { T: scale(T, (part * last) / seen), up: lit > 0 ? high / lit : 0, part, core: part * last, way };
}

/**
 * A star's colour as it is beside the Sun's (its luminance 1): Planck's law through the eye's three curves (CIE 1931, as
 * Wyman and others fitted them, 2013). light.ts starColour reckons with three single wavelengths and has some seven tenths
 * of the difference between an orange star and a white one: enough for the light on the ground, not for two suns seen
 * side by side.
 */
export function trueColour(teffK: number): Vec3 {
  const T = clamp(teffK, 1000, 100000);
  let c = coloursOf.get(T);
  if (!c) {
    if (coloursOf.size > 24) coloursOf.clear();
    const a = through(T), sun = through(SUN_TEFF);
    coloursOf.set(T, (c = adaptedColour([a[0] / sun[0], a[1] / sun[1], a[2] / sun[2]], 0)));
  }
  return c;
}
const coloursOf = new Map<number, Vec3>();
function through(T: number): Vec3 {
  const bell = (x: number, m: number, a: number, b: number) => Math.exp(-0.5 * ((x - m) * (x < m ? a : b)) ** 2);
  let X = 0, Y = 0, Z = 0;
  for (let nm = 385; nm <= 775; nm += 10) {
    const light = 1 / ((nm / 550) ** 5 * (Math.exp(14387769 / (nm * T)) - 1));
    X += light * (0.362 * bell(nm, 442, 0.0624, 0.0374) + 1.056 * bell(nm, 599.8, 0.0264, 0.0323) - 0.065 * bell(nm, 501.1, 0.049, 0.0382));
    Y += light * (0.821 * bell(nm, 568.8, 0.0213, 0.0247) + 0.286 * bell(nm, 530.9, 0.0613, 0.0322));
    Z += light * (1.217 * bell(nm, 437, 0.0845, 0.0278) + 0.681 * bell(nm, 459, 0.0385, 0.0725));
  }
  return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
}

/**
 * How low a sun may stand (the sine of its height) and still light anything over a place: the place sees air as far off as
 * the air's top dips under the horizon, and that air sees the sun as far again (ang: how wide it stands in the sky).
 */
export function duskOf(Rg: number, Rt: number, ang: number): number {
  const low = 2 * Math.acos(clamp(Rg / Rt, 0, 1)) + ang;
  return low < 1.57 ? -Math.sin(low) : -2;
}

/** The light on the star map of a star that is truly as bright as E (the Earth's sunlight 1; light.ts TRUE_STAR read back): a sun as far off as the stars is drawn as such a star is. */
export const starLightFor = (E: number): number => Math.pow((Math.max(E, 0) * Math.pow(TRUE_STAR.at, TRUE_STAR.power)) / TRUE_STAR.k, 1 / (1 + TRUE_STAR.power));

export interface SunsAsk {
  /** The world's suns now, in their order (`inOrder`); places from its middle (km, the globe's axes). */
  suns: readonly Sun[];
  cam: Camera; W: number; H: number;
  /** The world's radius and its air. */
  Rg: number; atmosphere: Atmosphere;
  /** The camera and the light in true amounts (null: everything visible). */
  light: LightOptions | null;
  /** The glare's strength (with everything visible too), and the look's stars and lights. */
  glare: number; starGain: number; lights: number;
  bloomClamp: number;
  /** Whether the stars' grain and spots are drawn. */
  grain: boolean;
  /** (D1135) The bodies round the world: one before a sun hides it, its glare and its glow. */
  balls?: readonly Ball[];
  /** (D1168) No world is drawn (scene.ts FrameOptions.system): every sun counts, for the balls each lights, however little of it falls where the camera is. */
  open?: boolean;
  /** (D1169) The light of all of them together where the camera is, against the world's own (null or none: by how far they are from each). */
  starlight?: number | null;
  /** (D1174) Past the picture's edge, over which share of its width a star's glare goes out (none given: a tenth). */
  glareWide?: number;
  /** Where a place is in the picture (null: behind), and the share of it a star covers (scene.ts project, starShare). */
  project(p: Vec3): [number, number] | null;
  share(s: Sun): number;
}

export interface SunsDrawn {
  /** The first sun: its light on the world as shown, its face, its glare, its place for the eye's meter. */
  first: { E: Vec3; face: SunFace; glare: Frame['glare']; meter: Frame['meterStar'] };
  /** The others (renderer.ts Frame.suns). */
  more: NonNullable<Frame['suns']>;
  /** The camera's gain, and the rest one star's frame has (scene.ts makeFrame). */
  gain: number; spill: Frame['spill']; here: number; starGain: number; lights: number; starsTrue: Frame['starsTrue'];
  /** What the eye, used to the light of all of them together, does to any light: its red, green and blue times this. */
  sees: Vec3;
  /** (D1135) The suns that light the world, the first first, and the whole light of each there as shown (less nothing that hides it). */
  lit: Array<{ s: Sun; E: Vec3 }>;
}

/**
 * A large sun's face beside a far brighter one's: lowered from `from`, never under `least`; its shade toward the edge
 * less strong by `edge` of what a large star's is over a small one's, its glow by `glow`, its grain `grain` as strong.
 */
const HELD = { from: 7.5, least: 1.1, edge: 0.6, glow: 0.45, grain: 0.286, soft: 0.5 };

/** (The stars' faces: the same stars are drawn frame after frame.) */
const facesOf = new Map<string, StarFace>();
function faceFor(s: Sun): StarFace {
  const key = `${s.teffK}|${s.seed}|${s.R}|${s.massSun}`;
  let f = facesOf.get(key);
  if (!f) {
    if (facesOf.size > 24) facesOf.clear();
    facesOf.set(key, (f = starFace(s.teffK, s.seed, s.R / A.R_SUN, s.massSun)));
  }
  return f;
}

/** All the suns of a frame, by the camera it is made for. */
export function drawSuns(q: SunsAsk): SunsDrawn {
  const { suns, cam, W, H, light, atmosphere } = q, eye = light?.camera === 'eye', O: Vec3 = [0, 0, 0];
  const fov = cam.fov * RAD, dot1 = fov / W, half = Math.tan(fov / 2);
  const halfPicture = Math.atan(half * Math.hypot(1, H / W));
  const all = sum(suns.map((s) => s.S)) || 1, S = light ? Math.max(0, light.S) : 1;
  // ---- whose light counts: the first's and that of two more at most, together the planet's own; less what a sun loses
  // behind another as the world sees them
  const lit = suns.filter((s, i) => i === 0 || q.open || s.S >= LIGHTS_FROM * all).slice(0, 1 + MORE_LIGHTS), litS = sum(lit.map((s) => s.S)) || 1;
  const given = lit.map((s) => (s.S / litS) * suns.reduce((k, o) => (o === s ? k : k * keeps(O, s, o)), 1));
  // The colour of all of it, and what the eye makes of any light in it (half way to white; with everything visible the
  // whole way: the light of all suns together is white, as one star's is).
  const mixed = lit.reduce<Vec3>((m, s, i) => { const c = starColour(s.teffK); return [m[0] + given[i] * c[0], m[1] + given[i] * c[1], m[2] + given[i] * c[2]]; }, [0, 0, 0]);
  const mix = sum(given) > 1e-9 ? adaptedColour(mixed, 0) : ([1, 1, 1] as Vec3), used = adaptedColour(mix, light ? (eye ? 0.5 : 0) : 1);
  const sees: Vec3 = [used[0] / Math.max(mix[0], 1e-6), used[1] / Math.max(mix[1], 1e-6), used[2] / Math.max(mix[2], 1e-6)];
  // The suns themselves are seen beside each other: there the eye has its white from the most brilliant of them that gives
  // a real part of the light, and is used to that half way, as a world of one star is to its star. So a red giant beside
  // a white sun is orange; alone (as a world's one star is, D1090), or for the ground it lights, the eye makes it paler.
  const faced = suns.slice(0, 1 + MORE_FACES), shine = (s: Sun) => s.S / Math.min(0.95, s.R / len(s.at)) ** 2;
  const real = (s: Sun) => (s === faced[0] ? 1 : smooth(0.003, 0.03, s.S / all));
  const white = faced.slice().sort((a, b) => shine(a) - shine(b)).reduce<number[]>((w, s) => { const c = adaptedColour(trueColour(s.teffK)); return w.map((x, k) => between(x, Math.max(c[k], 1e-6), real(s))); }, [1, 1, 1]);
  const besides = (s: Sun): Vec3 => adaptedColour(trueColour(s.teffK).map((c, k) => Math.max(c, 1e-6) / white[k]) as Vec3, 0);
  const seenAs = (c: Vec3): Vec3 => [c[0] * sees[0], c[1] * sees[1], c[2] * sees[2]];

  // ---- each as the camera sees it
  const toWorld = sub(O, cam.eye), airTop = q.Rg + (atmosphere.on ? 15 : 0);
  const at = faced.map((s) => {
    const to = sub(s.at, cam.eye), dc = len(to), ds = len(s.at), sinS = Math.min(0.95, s.R / ds), omega = Math.PI * sinS * sinS;
    // (Never smaller than 1.2 dots round, as bright in all; how wide it is against the picture; how much of its disc shows.)
    const R = Math.max(s.R, 1.2 * dot1 * dc), rs = asin(s.R / dc), wide = (2 * rs) / fov;
    const lets = (q.balls ?? []).reduce((k, o) => k * keeps(cam.eye, s, o), suns.reduce((k, o) => (o === s ? k : k * keeps(cam.eye, s, o)), 1));
    const vis = (1 - covered(rs, asin(airTop / len(toWorld)), apart(to, toWorld))) * lets;
    const sp = q.project(s.at), near = !!sp && sp[0] > -W * 0.2 && sp[0] < W * 1.2 && sp[1] > -H * 0.2 && sp[1] < H * 1.2;
    const across = near ? wide : 0, outside = sp ? Math.max(0, -sp[0], sp[0] - W, -sp[1], sp[1] - H) : Infinity, shows = smooth(0.03, 0.1, vis);
    const close = near ? smooth(SQUINT_FROM[0], SQUINT_FROM[1], across) * shows * (outside <= 0 ? 1 : 0) * Math.max(light?.closes ?? 0, 1 - smooth(SQUINT_LENS[0], SQUINT_LENS[1], cam.fov)) : 0;
    const big = smooth(GLARE_UNTIL[0], GLARE_UNTIL[1], wide);
    const here = big > 0 ? big * (1 - smooth(0.8 * halfPicture, halfPicture, apart(to, cam.fwd) - rs)) : 0;
    const colour = starColour(s.teffK);
    return {
      s, to, dc, ds, R, rs, across, lets, sp, outside, close: light ? close : 0, big, here, omega,
      /** Its surface's own light (the light it gives the world over the sky it covers there). */
      surface: s.S / all / omega,
      colour, shown: !light ? colour : eye ? besides(s) : seenAs(colour),
      share: big > 0 || eye ? q.share(s) : 0,
      // (How far it is there to dazzle: in the picture, not hidden, and more than a point of light. It comes and goes with
      // its disc, not with its last edge: another sun's face changes with it.)
      dazzles: smooth(0, 0.6, vis) * (1 - smooth(0, 0.08 * W, outside)) * smooth(0.003, 0.03, s.S / all),
    };
  });

  // ---- the camera's setting, by all of them
  const g0 = !light ? 1 : eye ? eyeGain(Math.max(0, light.eyeS ?? S)) : Math.pow(2, light.stops), dark = eye ? Math.pow(2, light!.stops) : 1;
  const levelAt = (a: (typeof at)[number], gain: number) => S * a.surface * (a.s.R / a.R) ** 2 * gain;
  const squint = eye ? Math.min(...at.map((a) => (a.close > 0 ? Math.pow(Math.min(1, FACE_SHOWN / Math.max(levelAt(a, g0 * dark), 1e-30)), a.close) : 1))) : 1;
  const filled = eye ? smooth(BIG_STAR_SHARE[0], BIG_STAR_SHARE[1], Math.min(1, sum(at.map((a) => a.share)))) : 0;
  const beside = filled > 0 ? Math.pow(Math.min(1, (Math.PI * FACE_SHOWN) / Math.max(S * g0 * dark * squint, 1e-30)), filled) : 1;
  const gain = g0 * dark * squint * beside;

  // ---- the sky's stars and the night's lights beside them
  let starGain = q.starGain, lights = q.lights, starsTrue: Frame['starsTrue'] = null;
  if (light) {
    const floorStars = q.starGain * squint * (1 - filled), floorLights = q.lights * squint, tg = TRUE_GLOW * NIGHT_SHOWN * gain * light.stars, tl = TRUE_LIGHTS * NIGHT_SHOWN * gain * light.lights;
    starGain = light.trueSky ? tg : Math.max(floorStars, tg);
    lights = light.trueSky ? tl : Math.max(floorLights, tl);
    if (starGain > 0) starsTrue = { k: (TRUE_STAR.k * NIGHT_SHOWN * gain * light.stars) / starGain, invAt: 1 / TRUE_STAR.at, power: TRUE_STAR.power, floor: light.trueSky ? 0 : floorStars / starGain };
  }
  /** What a star of the sky as bright as E gives the picture (its light times the sky it covers): no sun is drawn dimmer. */
  const asStar = (E: number): number => { const e = starLightFor(E); return e * starGain * (starsTrue ? Math.max(starsTrue.floor, starsTrue.k * Math.pow(e * starsTrue.invAt, starsTrue.power)) : 1); };

  // ---- their faces
  const setting = light?.glare ?? q.glare, clean = FACE_WHITE * clamp(setting, 0.5, 2);
  const drawn = at.map((a) => {
    // (D1120) A star large in the picture is burnt out to white where nothing there is brighter (D1006). Beside a sun whose
    // own surface shines far brighter (a small white one before a giant's red face) the eye, and any camera, is held by
    // that: the large face is lowered from clean white by the root of how many times brighter the other's is (`under`:
    // in stops), so that its colour shows: white-hot in its middle, golden toward its edge. Never under HELD.least,
    // where the middle of its face would be a pale wall and not a light.
    const under = light && !eye ? 0 : at.reduce((m, o) => (o.surface > a.surface ? Math.max(m, 0.5 * o.dazzles * Math.log2(o.surface / a.surface)) : m), 0), less = Math.pow(2, -under), held = clamp(under, 0, 1), over = 1 - HELD.edge * held;
    const f = faceFor(a.s), level = Math.min(levelAt(a, gain), 1e30), b = a.big, most0 = Math.max(Math.min(HELD.least, FACE_TRUE), between(FACE_TRUE, HELD.from, held) * less);
    const white0 = !light || eye ? between(clean, FACE_SHOWN, a.close) : 0, white = white0 > 0 ? Math.max(Math.min(white0, HELD.least), white0 * less) : 0;
    // (`full`: what its face would be written at by itself, for its glow; `calm`: its grain is hardly there where it is
    // held, and its spots go: over a face not burnt out they were a worm pattern and flat holes.)
    let written: number, full: number, cap = 0, contrast: number;
    if (!light) {
      // Everything visible: as makeFrame's.
      const most = Math.min(level, 3e4) * Math.max(...a.colour), by = (w: number, top: number) => Math.min(level, 3e4) * (b > 0 ? Math.pow(Math.min(Math.max(most, w), top) / most, b) : 1);
      written = by(white, most0); full = by(white0, FACE_TRUE);
      contrast = 1 + (FACE_EDGE - 1) * b * over;
    } else {
      const by = (w: number) => level * (b > 0 && level > 0 && level < w ? Math.pow(w / level, b) : 1);
      written = by(white); full = by(white0);
      cap = eye ? between(FACE_SHOWN, most0, b) : between(FACE_TRUE, Math.max(FACE_TRUE, q.bloomClamp), b);
      contrast = eye ? FACE_CONTRAST + (FACE_EDGE - FACE_CONTRAST) * b * (1 - a.close) * over : FACE_CONTRAST;
    }
    const calm = between(1, HELD.grain, held);
    // (As far off as the stars, less than a dot of the picture and lighting nothing: no dimmer than such a star is drawn.)
    if (a.R > a.s.R && a.s.S < LIGHTS_FROM * all) written = Math.max(written, Math.min(FACE_TRUE, asStar(a.s.S * (a.ds / a.dc) ** 2) / (Math.PI * (a.R / a.dc) ** 2)));
    // (Its glow along its edge, by its face's own light; with everything visible by its strongest colour's.)
    const open = eye ? 1 - a.close : 1, face = light ? full : full * Math.max(...a.colour);
    const edged = b * setting * open * a.lets * (1 - HELD.glow * held), glowing = b > 0 ? Math.min(face, HALO.most * FACE_SHOWN) * smooth(FACE_SHOWN, HALO.most * FACE_SHOWN, face) * edged : 0;
    return { a, f, written, cap, contrast, calm, held, glow: scale(a.shown, glowing) };
  });
  // One before another: a small bright sun over a large dimmer face, or close at its edge, is shown brighter than that
  // face (the root of how many times brighter its surface is). (A cooler one stays as it is: a darker disc on the
  // large one's light.)
  if (eye) for (const d of drawn) for (const o of drawn) {
    if (o === d || !(d.a.surface > o.a.surface) || !(o.a.rs > d.a.rs)) continue;
    const gap = (apart(d.a.to, o.a.to) - o.a.rs) / Math.max(d.a.rs, 1.2 * dot1), over = 1 - smooth(1, 4, gap);
    const above = Math.min(FACE_TRUE, Math.min(o.written, o.cap) * Math.sqrt(d.a.surface / o.a.surface));
    if (over > 0 && above > d.cap) d.cap = between(d.cap, above, over);
  }

  const faces = drawn.map(({ a, f, written, cap, contrast, calm, held, glow }): SunFace => ({
    c: a.to, R: a.R, L: scale(a.shown, written), cap, contrast, halo: glow, edge: asin(a.R / a.dc), drown: [a.here, SPILL.stars * fov],
    face: { limb: f.limb, tint: f.limbTint, grain: [f.grain[0], q.grain ? f.grain[1] * calm : 0], spots: q.grain && held < 1 ? f.spots.flatMap((s) => [s[0], s[1], s[2], s[3] * (1 - held)]) : [], offset: f.offset },
  }));

  // ---- the glares: each about its sun, by its light where the camera is (less through the world's air, or behind another)
  const rad = (2 * half) / W, opened = eye ? Math.min(Math.pow(2, light!.stops), Math.pow(2, DARK_LIT.share * DARK_LIT.stops)) : 1;
  const falls = (s: Sun, dc: number): number => (s.S / all) * (len(s.at) / dc) ** 2, together = typeof q.starlight === 'number' ? sum(suns.map((s) => falls(s, len(sub(s.at, cam.eye))))) : 0;
  const glares = drawn.map(({ a, held }): NonNullable<Frame['glare']> | null => {
    const broad = q.glareWide ? (2 * a.rs) / fov : a.across;
    if (!light || !(light.glare > 0) || !a.sp || !(broad > 0)) return null;
    const large = smooth(GLARE_UNTIL[0], GLARE_UNTIL[1], broad), inside = 1 - smooth(0, (q.glareWide ?? 0.1) * W, a.outside);
    const k = (S * (together > 0 ? (q.starlight! * falls(a.s, a.dc)) / together : (a.s.S / all) * (a.ds / a.dc) ** 2) * gain * a.lets * (1 - large) * inside * light.glare) / opened;
    if (!(k > 1e-9)) return null;
    // (About the part of its disc still up. Over a face held by a brighter sun it is soft: burnt out there, it ended in a
    // step inside the golden rim.)
    const { T, up, core, way } = partUp(atmosphere, cam.eye, a.to, a.rs);
    if (!(T[0] + T[1] + T[2] > 1e-9)) return null;
    const sp = up ? q.project(A.add(a.s.at, scale(way, a.dc * Math.tan(up * a.rs)))) ?? a.sp : a.sp;
    return { at: [sp[0], H - sp[1]], E: [a.shown[0] * T[0] * k, a.shown[1] * T[1] * k, a.shown[2] * T[2] * k], rad, disc2: (0.8 * a.rs) ** 2 * core, ...(held > 0 ? { soft: held * (HELD.soft * a.rs) ** 2 } : {}) };
  });
  const meters = at.map((a) => (a.sp && a.rs > 0 && a.across < GLARE_UNTIL[1] ? { x: a.sp[0] / W, y: 1 - a.sp[1] / H, r: (3 * a.rs) / (2 * half) } : null));

  // ---- the spill of the one that fills most of the picture
  const most = at.reduce((m, a) => (a.here > m.here ? a : m)), here = most.here, open = eye ? 1 - Math.max(...at.map((a) => a.close)) : 1;
  const E = lit.map((s, i) => scale(seenAs(starColour(s.teffK)), S * given[i] * gain));
  return {
    first: { E: E[0], face: faces[0], glare: glares[0], meter: meters[0] },
    more: {
      share: given[0],
      lights: lit.slice(1).map((s, i) => ({ to: A.normalize(s.at), ang: Math.max(asin(Math.min(0.95, s.R / len(s.at))), 1e-5), E: E[i + 1], share: given[i + 1] })),
      faces: faces.slice(1), glares: glares.slice(1).filter((g) => g !== null), meter: meters.slice(1).filter((m) => m !== null),
    },
    gain, spill: here > 0 ? { below: SPILL.below, fall: 1 - (1 - SPILL.fall) * here, veil: SPILL.veil, wide: SPILL.wide * here * setting * open } : null, here,
    starGain, lights, starsTrue, sees, lit: lit.map((s) => ({ s, E: scale(seenAs(starColour(s.teffK)), (S * s.S * gain) / litS) })),
  };
}
