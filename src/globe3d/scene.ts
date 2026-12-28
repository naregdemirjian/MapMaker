// A frame for the globe's renderer (D444), from where the camera is, a moment, and a look: the Earth turned by its
// sidereal time, the Sun and the Moon where they really are (astro.ts), the air, and every position relative to the
// camera, worked out here in double precision (P10). Ported from the concept's scenes.js.
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import type { Atmosphere, Frame, Look, Mat3, OwnScene, Slot } from './renderer.ts';
import { BALLS_TWIN, type SceneKind } from './shaders.ts';
import { EARTH, type World } from './worlds.ts';
import { ECLIPSE_SKY, FILM, GLOW_KEPT, HAZE_HIGH, NIGHT_SHOWN, type Film } from './light.ts';
import { starColour, adaptedColour, eyeGain, glowSeen, starFace, starThrough, FACE_SHOWN, FACE_TRUE, FACE_CONTRAST, FACE_WHITE, FACE_EDGE, SPILL, DARK_LIT, BIG_STAR_SHARE, SQUINT_LENS, SQUINT_FROM, GLARE_UNTIL, HALO, TRUE_GLOW, TRUE_LIGHTS, TRUE_STAR, type StarFace } from './light.ts';
import { drawSuns, inOrder, partUp, trueColour, type SunsDrawn } from './suns.ts';
import { hiddenBy, type Around, type Sun } from './bodies.ts';
import { starsByDay, awayFromSuns } from './stand.ts';
import { NO_BODIES, bodiesFrame, type BodiesAsk } from './bodies-frame.ts';
import type { CameraKind } from './settings.ts';
import { glowLight, glowPower } from './heat.ts';

const RAD = Math.PI / 180;
const { add, sub, scale, dot, cross, len, normalize } = A;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- the air
/**
 * (D1020) What a planet's ground sends back of the light that falls on it, on the whole (the Earth's seas and lands
 * without their clouds: about an eighth): for the light the air gets from below, in the air's tables.
 */
export const GROUND_SHARE = 0.12;
export { HAZE_HIGH };
/**
 * The Earth's air. (D1022) What its clear air scatters and what its ozone takes, a kilometre, for the picture's three
 * colours as a screen shows them (about 610, 550 and 465 nm), not for single wavelengths farther apart: the air a tenth
 * thinner in blue than it was drawn, and ozone taking four times the red (it takes most at 600 nm: 300 Dobson units,
 * 2.5 thousandths a kilometre over its 15) and next to no blue. It was the violet rim and the purple edge of the day.
 */
export const EARTH_AIR: Atmosphere = {
  on: true, Rg: A.R_EARTH, Rt: A.R_EARTH + 100,
  rayleigh: [6.36e-3, 12.3e-3, 29.77e-3], rayleighH: 8,
  mieScat: [3.996e-3, 3.996e-3, 3.996e-3], mieAbs: [0.444e-3, 0.444e-3, 0.444e-3], mieH: 1.2, mieG: 0.8, mieHigh: HAZE_HIGH,
  ozone: [2.464e-3, 1.79e-3, 0], ozoneC: 25, ozoneW: 15, groundAlbedo: GROUND_SHARE, sunAng: 0.00465,
};

export interface AirSettings {
  k?: number; dust?: number; H?: number; top?: number; haze?: Vec3; hazeAbs?: Vec3; g?: number; ozone?: number;
  /** (D1065) How deep its haze lies (km: the height over which it thins to 1/e); left out, the Earth's low haze, 0.15 of the air's own. */
  hazeH?: number;
  /** (D447) The colour its clear air scatters, linear, the strongest 1 (the Earth's own when not given). */
  sky?: Vec3;
}
/** An atmosphere like the Earth's on a world of radius R: `k` times the air, `dust` times the haze, tinted haze. */
export function air(R: number, { k = 1, dust = 1, H = 8, top = 100, haze = [1, 1, 1], hazeAbs = [1, 1, 1], g = 0.8, ozone = 1, sky, hazeH }: AirSettings = {}): Atmosphere {
  const m = (v: Vec3, f: (x: number, i: number) => number): Vec3 => [f(v[0], 0), f(v[1], 1), f(v[2], 2)];
  return {
    on: true, Rg: R, Rt: R + top,
    rayleigh: sky ? m(sky, (v) => Math.max(1e-3, v) * EARTH_AIR.rayleigh[2] * k) : m(EARTH_AIR.rayleigh, (v) => v * k), rayleighH: H,
    mieScat: m(haze, (v) => v * 3.996e-3 * dust), mieAbs: m(hazeAbs, (v) => v * 0.444e-3 * dust), mieH: hazeH ?? (1.2 * H) / 8, mieG: g, mieHigh: HAZE_HIGH,
    ozone: m(EARTH_AIR.ozone, (v) => v * ozone), ozoneC: (25 * H) / 8, ozoneW: (15 * H) / 8, groundAlbedo: GROUND_SHARE, sunAng: 0.00465,
  };
}

/** The upper air's green glow, about 95 km up: seen edge-on at the Earth's rim at night. */
export const AIRGLOW: Vec3 = [1.6e-6 * NIGHT_SHOWN, 6.5e-6 * NIGHT_SHOWN, 2.0e-6 * NIGHT_SHOWN];

/** The photographic look of the concept's pictures (D443): faint city lights, cloud shadows, a little contrast. */
export const DEFAULT_LOOK: Look = {
  relief: 2.5, glintRough: 0.25, glint: 1, lights: 0.14, cloudGain: 1, cloudH: 8, cloudShadow: 0.5, albedoGain: 1, saturation: 1.05,
  ovMode: 0, ovOpacity: 0.5, starGain: 0.12, coronaGain: 0, fill: 0, cloudCover: 0, eclSky: ECLIPSE_SKY.look, seed: 1, sea: 0, ice: 0.25, moist: 0, bands: 14,
  glow: 0, lightTint: [1.0, 0.72, 0.42], oceanTint: [1, 1, 1, 0], landTint: [1, 1, 1, 0], airglow: [0, 0, 0], palette: [], ring: null,
  starPoints: 1,
};

// ---------------------------------------------------------------- frames of reference
/** World to the Earth's own axes (x to longitude 0, z north) at sidereal time g. */
export const earthAxes = (g: number): Mat3 => { const c = Math.cos(g), s = Math.sin(g); return [c, s, 0, -s, c, 0, 0, 0, 1]; };
/** The Earth's own axes to the world at sidereal time g (a point or direction fixed on the Earth, now). */
export const fromEarth = (v: Vec3, g: number): Vec3 => { const c = Math.cos(g), s = Math.sin(g); return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]]; };
/** The world to the Earth's own axes at sidereal time g. */
export const toEarth = (v: Vec3, g: number): Vec3 => { const c = Math.cos(g), s = Math.sin(g); return [c * v[0] + s * v[1], -s * v[0] + c * v[1], v[2]]; };

/** World to the Moon's own axes: x toward the Earth (the middle of the near side), z near the ecliptic's pole. */
export function moonAxes(M: Vec3, P: Vec3, jdTT: number): Mat3 {
  const T = (jdTT - 2451545) / 36525, e = A.obliquity(T) * RAD;
  const zE: Vec3 = [0, -Math.sin(e), Math.cos(e)];
  let x = normalize(sub(P, M));
  x = normalize(sub(x, scale(zE, dot(x, zE))));
  const z = normalize(sub(zE, scale(x, dot(zE, x))));
  return [...x, ...cross(z, x), ...z];
}

// ---------------------------------------------------------------- cameras
export interface Camera { eye: Vec3; right: Vec3; up: Vec3; fwd: Vec3; fov: number }

/** A camera at `eye` looking at `target`; `fov` is the horizontal field of view in degrees (as the shader's rays). */
export function lookAt(eye: Vec3, target: Vec3, upHint: Vec3 = [0, 0, 1], fov = 40, roll = 0): Camera {
  const fwd = normalize(sub(target, eye));
  let right = normalize(cross(fwd, upHint));
  let up = cross(right, fwd);
  if (roll) {
    const c = Math.cos(roll * RAD), s = Math.sin(roll * RAD);
    [right, up] = [add(scale(right, c), scale(up, s)), add(scale(up, c), scale(right, -s))];
  }
  return { eye, right, up, fwd, fov };
}

/** Screen position of a world point (x right, y down, pixels) or null when behind the camera. */
export function project(cam: Camera, W: number, H: number, p: Vec3): [number, number] | null {
  const v = sub(p, cam.eye), z = dot(v, cam.fwd);
  if (z <= 0) return null;
  const t = Math.tan((cam.fov * RAD) / 2);
  return [W / 2 + (dot(v, cam.right) / z / t) * (W / 2), H / 2 - (dot(v, cam.up) / z / t) * (W / 2)];
}

/** Share of a disc of angular radius a hidden by one of radius b, d apart (as the shader's). */
export function cover(a: number, b: number, d: number): number {
  if (d >= a + b) return 0;
  if (d <= Math.abs(b - a)) return b >= a ? 1 : (b * b) / (a * a);
  const a2 = a * a, b2 = b * b, d2 = d * d;
  const x = a2 * Math.acos(Math.min(1, Math.max(-1, (d2 + a2 - b2) / (2 * d * a)))) + b2 * Math.acos(Math.min(1, Math.max(-1, (d2 + b2 - a2) / (2 * d * b))))
    - 0.5 * Math.sqrt(Math.max(0, (-d + a + b) * (d + a - b) * (d - a + b) * (d + a + b)));
  return Math.min(1, Math.max(0, x / (Math.PI * a2)));
}
export const angle = (u: Vec3, v: Vec3): number => Math.atan2(len(cross(u, v)), dot(u, v));

/**
 * Whether the Moon's shadow can touch the Earth now (a solar eclipse somewhere), and whether the Earth's can touch the
 * Moon (a lunar eclipse): seen from the Earth's centre, how near the Moon is to the Sun, or to the point opposite.
 * Generous margins: the shader works out the true share of the Sun hidden at every point.
 */
export function eclipsesPossible(sun: Vec3, moon: Vec3): { solar: boolean; lunar: boolean } {
  const sep = angle(sun, moon);
  const dm = len(moon), ds = len(sun);
  // (Solar: the Moon within the Sun's and the Earth's apparent sizes, seen from the Moon's distance, of the Sun's direction.)
  const solar = sep < A.R_SUN / ds + Math.asin(Math.min(1, (A.R_EARTH + 150) / dm)) + A.R_MOON / dm + 0.01;
  const lunar = Math.PI - sep < Math.asin(Math.min(1, (A.R_EARTH + 150) / dm)) + A.R_MOON / dm + A.R_SUN / ds + 0.01;
  return { solar, lunar };
}

// ---------------------------------------------------------------- frames
/** (D1001) The camera a frame is made for and the light it is given (left out: everything visible, the picture as before). */
export interface LightOptions {
  camera: CameraKind;
  /** The light the world gets from its star: the Earth's sunlight 1. */
  S: number;
  /** As the eye: how far it has opened in the dark (stops). True brightness: its fixed setting (stops from the Earth by day). */
  stops: number;
  /** The glare's strength (0: none). */
  glare: number;
  /** The sky's stars and the night's lights at their true brightness (else never dimmer than the look has them). */
  trueSky: boolean;
  /** The Stars and the Lights settings (1: as they are), for their true light. */
  stars: number; lights: number;
  /** (D1168) As the eye: the light it is set for where that is not the world's own (flying from one world of a system to another, or outside them all). */
  eyeS?: number;
  /** (D1168) As the eye, at a star itself: how far it has closed for that star's face (0 to 1), through any lens. */
  closes?: number;
}

export interface FrameOptions {
  W: number; H: number;
  cam: Camera;
  date: Date;
  look?: Partial<Look>;
  /** The air (null: none). */
  air?: Atmosphere | null;
  moon?: boolean;
  textures: Partial<Record<Slot | 'moon' | 'moonNrm', WebGLTexture>>;
  exposure?: number; bloom?: number; bloomClamp?: number; vignette?: number; grain?: number; spikes?: number;
  /** (D1023) The film the light is shown through (light.ts FILM when left out), and how much of the glow is kept (by rule when left out). */
  film?: Film; glowKept?: number;
  /** A light of the Sun's strength from this direction (world axes) in place of the Sun of the date: a lamp (D445). */
  sunAt?: Vec3;
  /** (D445) The box of the map's sharper picture of what is in view (degrees), when `textures.u_ovDetail` is given. */
  ovDetail?: { box: [number, number, number, number] } | null;
  /** (D447) The world drawn: its size, axes, Sun and kind (the Earth when left out). */
  world?: World;
  /** (D448) Far out: the Sun gives no light (the world and its Sun are the Space maps' to draw, smaller than a pixel). */
  sunHidden?: boolean;
  /** (D1001) The camera and the light in true amounts (left out, or its camera 'visible': the picture as before). */
  light?: LightOptions;
  /** (D1001) An invented star's grain and spots (drawn unless false). */
  starGrain?: boolean;
  /**
   * (D1008) An invented planet's heat (heat.ts; with its pictures `u_heat` and `u_heatDay` among `textures`): the
   * ground in balance under its star overhead (K), the share its own day has, its star's face (K), whether it turns
   * under its star, what its glowing ground reflects, its hottest ground (K); and the look's strength for the glow
   * (1: true, 0: none). Ground glows in its own star's light only: not under a lamp, nor far out.
   */
  heat?: { noonK: number; thin: number; starK: number; turns: boolean; rock: Vec3; bare: number; mostK: number; leastK: number; strength: number } | null;
  /** (D1220) The heights of the Earth or an invented planet, for the shadows its land throws. */
  high?: Frame['high'];
  /** (Map Studio, D4033) The lights of an invented planet's towns. */
  towns?: Frame['towns'];
  /** (D1060) The clouds' picture given is an invented planet's weather. */
  cloudsMade?: boolean;
  /** (D1061) Close in, the Earth's own cloud picture gets fine shapes. */
  cloudsFine?: boolean;
  /** (D1081) Clouds with height close in. */
  cloudsDeep?: boolean;
  /**
   * (D1120) The suns of an invented planet now, where it has more than one (bodies.ts aroundAt; places from its middle).
   * Left out, or one alone: its star as its world has it, the frame as it was. Not under a lamp, nor far out.
   */
  suns?: readonly Sun[];
  /**
   * (D1135) The bodies round the world now (bodies.ts aroundAt; places from its middle, km), for a world that has neighbours, or
   * rings that light its night: moons, the planet it goes round, sister worlds; their shadows and light. An invented world's one
   * star is then theirs, so that its shadows fall where it stands. `self`: the world's own colour from afar and how much light
   * it sends back. Not the Earth's (its Moon is its own), not under a lamp, nor far out.
   */
  bodies?: { around: Around; self?: { hue: Vec3; albedo: number } } | null;
  /**
   * (D1168) In a system of the user's own (system-view.ts), whose worlds share one space: how the sky's stars stand on this
   * world's axes; no world is drawn in full (the frame's own is a speck behind the camera); the world drawn by itself, for its ball in
   * another frame; sizes enlarged; what the other worlds wear.
   */
  system?: { celestial: Mat3; open?: boolean; alone?: boolean; even?: boolean; fill?: number; starlight?: number | null; glareWide?: number; faces?: BodiesAsk['faces']; pics?: BodiesAsk['pics']; /** (D1200) ...and the rings round them. */ rings?: BodiesAsk['rings'];
    /** (D1189) So far out that nothing of it is left but the sky: the kind that drew the space round it on the way here (without its bodies), which goes on drawing. */
    left?: SceneKind } | null;
}

/** (The last star's face: the same star is drawn frame after frame.) */
let faceOf: { key: string; face: StarFace } | null = null;

/**
 * (D1001) The share of the picture a star's disc covers (0 to 1; what the world itself hides not counted): on a grid
 * of 16 by 9 of the picture's rays. `toStar` and `toWorld` from the camera (km), their radii.
 */
export function starShare(cam: Camera, W: number, H: number, toStar: Vec3, Rstar: number, toWorld: Vec3, Rworld: number): number {
  const d = len(toStar), rs = Math.asin(Math.min(1, Rstar / d));
  // (A star small in the sky covers next to nothing of any picture a lens of this width takes.)
  if (rs < 0.02 * cam.fov * RAD) return 0;
  const s = scale(toStar, 1 / d), cosR = Math.cos(rs), t = Math.tan((cam.fov * RAD) / 2), b0 = dot(toWorld, toWorld) - Rworld * Rworld;
  let n = 0;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 16; i++) {
    const x = ((i + 0.5) / 16 * 2 - 1) * t, y = ((j + 0.5) / 9 * 2 - 1) * t * (H / W);
    const r = normalize(add(cam.fwd, add(scale(cam.right, x), scale(cam.up, y))));
    if (dot(r, s) < cosR) continue;
    // (Behind the world's own body: not seen.)
    const b = dot(toWorld, r);
    if (b > 0 && b0 > 0 && b * b - b0 > 0) continue;
    n++;
  }
  return n / 144;
}

/** The Earth's frame for the renderer at a moment, seen by a camera (world coordinates, km). */
export function makeFrame(o: FrameOptions): Frame {
  const { W, H, cam } = o;
  const m = A.moment(o.date);
  // (D447) Any world: the Earth as since G1 (its Sun and Moon by Meeus, its turning by sidereal time); another, as
  // its own model says.
  const w = o.world ?? EARTH, earth = w.id === 'earth';
  const P: Vec3 = [0, 0, 0], Rg = w.R;
  // (D1120) Several suns: the first of them stands where one star does in all that follows; suns.ts has the rest.
  const several = o.suns && o.suns.length > 1 && w.id === 'invented' && !o.sunAt && !o.sunHidden ? inOrder(o.suns) : null;
  // (D1135) The bodies round it; and its one star where they have it.
  const around = o.bodies && !earth && !o.sunAt && !o.sunHidden && o.bodies.around.suns.length ? o.bodies.around : null, single = around && !several && w.id === 'invented' ? around.suns[0] : null;
  const sunReal = several ? several[0].at : single ? single.at : earth ? m.sun : w.sun(m.jdTT);
  const Sun: Vec3 = o.sunAt ? scale(normalize(o.sunAt), len(sunReal)) : sunReal;
  const M = o.moon === false || !w.moon ? null : m.moon;
  const axes = earth ? { frame: earthAxes(m.gmst), pole: [0, 0, 1] as Vec3 } : w.axes(m.jdTT);
  // (The planet's radius reaches the shader with its air: a world without air keeps its own.)
  const atmosphere: Atmosphere = o.air === null || (o.air === undefined && !earth) ? { ...EARTH_AIR, on: false, Rg, Rt: Rg + 100 } : (o.air ?? EARTH_AIR);
  const t = o.textures;
  const textures: Frame['textures'] = {};
  for (const k of ['u_day', 'u_night', 'u_clouds', 'u_cloudsHigh', 'u_nrm', 'u_overlay', 'u_stars', 'u_sunTex', 'u_ringTex', 'u_detail', 'u_ovDetail'] as Slot[]) if (t[k]) textures[k] = t[k];
  if (M && t.u_moonCol) { textures.u_moonCol = t.u_moonCol; if (t.u_moonNrm) textures.u_moonNrm = t.u_moonNrm; }
  // (D1001) The world's own star, where it has one (an invented planet's): its size from its light and temperature, its
  // colour by its temperature. The Sun, and a lamp, as they were.
  const star = o.sunAt ? undefined : several?.[0] ?? single ?? w.star, Rstar = star?.R ?? A.R_SUN;
  const tint: Vec3 = star ? starColour(star.teffK) : [1, 1, 1];
  // The Sun's light at the planet: 1 (the exposure sets the brightness); its surface's light from its size in the sky.
  // (A star may fill much of its world's sky: its true angle, and the sky it covers by the angle's sine.)
  const sunDist = len(sub(Sun, P)), sinS = Math.min(0.95, Rstar / sunDist);
  const sunAng = star ? Math.asin(sinS) : A.R_SUN / sunDist, omega = star ? Math.PI * sinS * sinS : Math.PI * sunAng * sunAng;
  // (D447) Seen from far planets the Sun's disc is less than a pixel (at Neptune a quarter of one) and falls between
  // them: drawn at least 1.2 pixels round, as bright in all (not the Earth's: 13 pixels round at its widest view, and
  // its eclipses reckon with its true size). And no brighter than the picture's numbers hold (half floats, to 65,504):
  // from Jupiter on, it would be brighter still and drawn black. The Earth's Sun (1.5e4) is as it was.
  const camDist = len(sub(Sun, cam.eye)), Rs = earth ? Rstar : Math.max(Rstar, 1.2 * ((cam.fov * RAD) / W) * camDist);
  // (D1001) The light in true amounts, under the eye's camera or the one of true brightness; else as before.
  const light = o.light && o.light.camera !== 'visible' && !o.sunAt ? o.light : null;
  // The Sun on the screen, and how much of it shows (for the lens's spikes).
  let sunScreen: Vec3 = [0, 0, 0], corona = 0, filter = 1, vis = 0, close = 0, rs = 0, across = 0, moonLets = 1;
  const sp = project(cam, W, H, Sun);
  // (D1005) How wide the star is against the picture, wherever its middle is: a large star's face and halo go by it
  // (by `across`, which holds only with its middle in or near the picture, the halo went out as the star was turned
  // half out of the picture).
  const wide = o.sunAt || o.sunHidden ? 0 : (2 * (star ? Math.asin(Math.min(1, Rstar / camDist)) : A.R_SUN / camDist)) / (cam.fov * RAD);
  if (!o.sunHidden && sp) {
    const toS = sub(Sun, cam.eye);
    rs = star ? Math.asin(Math.min(1, Rstar / len(toS))) : A.R_SUN / len(toS);
    const toP = sub(P, cam.eye);
    vis = 1 - cover(rs, Math.asin(Math.min(1, (Rg + (atmosphere.on ? 15 : 0)) / len(toP))), angle(toS, toP));
    let byMoon = 1;
    if (M) { const toM = sub(M, cam.eye); byMoon = 1 - cover(rs, Math.asin(Math.min(1, A.R_MOON / len(toM))), angle(toS, toM)); vis *= byMoon; }
    // (D1135) ...and by a body round the world: as a moon does.
    const hid = around && !several ? hiddenBy(around.balls, cam.eye, { ...around.suns[0], at: Sun, R: Rstar }) : null;
    if (hid) { byMoon *= hid.lets; vis *= hid.lets; }
    moonLets = byMoon;
    if (sp[0] > -W * 0.2 && sp[0] < W * 1.2 && sp[1] > -H * 0.2 && sp[1] < H * 1.2) {
      sunScreen = [sp[0], H - sp[1], vis];          // (the film pass counts rows from the bottom)
      if (!o.sunAt) {
        // (D446) The Sun hidden by the Moon (a total eclipse): its corona shows round it. (Not when the Earth hides it,
        // nor round a lamp.)
        corona = hid ? hid.corona : byMoon < 0.03 ? 1 - byMoon / 0.03 : 0;
        // (D446) Looked at close (its disc over 1.5 % of the picture across) while it shows: as through a Sun filter, the
        // exposure set for its disc, so the Moon's bite or ring is seen and not lost in glare. Off as totality comes.
        across = (2 * rs) / (cam.fov * RAD);
        const shows = smooth(0.03, 0.1, vis) * (sp[0] > 0 && sp[0] < W && sp[1] > 0 && sp[1] < H ? 1 : 0);
        const on = smooth(0.015, 0.03, across) * shows;
        // (D1001: not for an invented planet's own star: the filter blacked out the planet of a close star whenever
        // the star was in the picture. With everything visible it stays lit.)
        if (on > 0 && !light && !star) filter = Math.pow(Math.min(1, (2.4 * omega) / (o.exposure ?? 5.5)), on);
        // (D1001) The eye's own: through a long lens only (in an ordinary view a star dazzles, and is not looked into).
        close = smooth(SQUINT_FROM[0], SQUINT_FROM[1], across) * shows * Math.max(light?.closes ?? 0, 1 - smooth(SQUINT_LENS[0], SQUINT_LENS[1], cam.fov));
      }
    }
  }
  if (around && several) corona = hiddenBy(around.balls, cam.eye, several[0]).corona;
  const look: Look = { ...DEFAULT_LOOK, ...o.look, coronaGain: Math.max(o.look?.coronaGain ?? 0, around ? 0 : corona) };
  // (D1204) On the ground by day, under the world's air, the sky's stars are not seen ("everything visible" stays as it was).
  const starsLeft = light && atmosphere.on && !o.sunHidden ? starsByDay(atmosphere, cam.eye, () => (several ?? [{ at: Sun, R: Rstar }]).map((s) => {
    const way = sub(s.at, cam.eye), toM = M && sub(M, cam.eye);
    return { way, shows: (around ? hiddenBy(around.balls, cam.eye, s).lets : 1) * (toM ? 1 - cover(Math.asin(Math.min(1, s.R / len(way))), Math.asin(Math.min(1, A.R_MOON / len(toM))), angle(way, toM)) : 1) };
  })) : 1;
  look.starGain *= starsLeft;
  // (D1254) The same day, for the eye's camera on the ground, with its suns out of the picture.
  const under = starsLeft < 1 ? awayFromSuns(1 - starsLeft, H / W, (several ?? [{ at: Sun, S: 1 }]).map((s, _, all) => {
    const q = project(cam, W, H, s.at);
    return { at: q && [q[0] / W - 0.5, (q[1] - H / 2) / W] as const, up: dot(normalize(sub(s.at, cam.eye)), normalize(cam.eye)), S: s.S / Math.max(...all.map((x) => x.S)) };
  })) : 0;
  const lit = o.sunHidden ? 0 : 1;
  let E: Vec3, L: Vec3, cap = 0, contrast = 1, halo: Vec3 = [0, 0, 0], spill: Frame['spill'] = null, gain = 1, glare: Frame['glare'] = null, starsTrue: Frame['starsTrue'] = null;
  // (D1006) An invented star large in the picture: brilliance first. Its face is not held where its shapes show but
  // burnt out, and its light spills. (The real Sun, never large in an ordinary lens' picture from its worlds, is as it was.)
  const big = star && lit ? smooth(GLARE_UNTIL[0], GLARE_UNTIL[1], wide) : 0;
  // (How much of the picture it covers: for the eye, and for any camera with such a star.)
  const share = lit && !o.sunAt && (big > 0 || light?.camera === 'eye') ? starShare(cam, W, H, sub(Sun, cam.eye), Rstar, sub(P, cam.eye), Rg) : 0;
  // Its spill: the glow's chain weighted for it while any of it is in or near the picture (looking away from it, the
  // glow is as for any world), and its veil by the glare's setting.
  const halfPicture = Math.atan(Math.tan((cam.fov * RAD) / 2) * Math.hypot(1, H / W));
  const here = big > 0 ? big * (1 - smooth(0.8 * halfPicture, halfPicture, angle(sub(Sun, cam.eye), cam.fwd) - Math.asin(Math.min(1, Rstar / camDist)))) : 0;
  const spilt = (glareSet: number, open: number): Frame['spill'] =>
    here > 0 ? { below: SPILL.below, fall: 1 - (1 - SPILL.fall) * here, veil: SPILL.veil, wide: SPILL.wide * here * glareSet * open } : null;
  // ...and beside it the sky's stars are lost in its light: none at its edge, all of them a fifth of the picture off.
  const drown: [number, number] = [here, SPILL.stars * cam.fov * RAD];
  /** The least a large star's burnt-out face is written at, by the glare's setting. */
  const whiteAt = (glareSet: number) => FACE_WHITE * Math.min(2, Math.max(0.5, glareSet));
  /**
   * ...and the glow along its edge, on the sky alone (D1003's, which the ground hides and the air lies before):
   * reckoned from its face as written, none where the camera is set for the face (a face at the picture's white or
   * under it has a black sky at its edge), all of it once the face is burnt out; at most as for a face of HALO.most
   * times the picture's white, as it was.
   */
  const edgeGlow = (written: number) => Math.min(written, HALO.most * FACE_SHOWN) * smooth(FACE_SHOWN, HALO.most * FACE_SHOWN, written);
  let many: SunsDrawn | null = null;
  // (D1135) For the bodies: what the camera makes of any light, its day's setting, the most a small ball is written at.
  let sees: Vec3 = star ? [1 / Math.max(tint[0], 1e-6), 1 / Math.max(tint[1], 1e-6), 1 / Math.max(tint[2], 1e-6)] : [1, 1, 1], day = 1;
  if (several) {
    // (D1120) Two suns or more: each by the rules below, and what only several bring.
    many = drawSuns({
      suns: several, cam, W, H, Rg, atmosphere, light, glare: o.light?.glare ?? 1, starGain: look.starGain, lights: look.lights, bloomClamp: o.bloomClamp ?? 3000,
      grain: o.starGrain !== false, ...(around ? { balls: around.balls } : {}), ...(o.system?.open ? { open: true } : {}), starlight: o.system?.starlight, glareWide: o.system?.glareWide, project: (p) => project(cam, W, H, p), share: (s) => starShare(cam, W, H, sub(s.at, cam.eye), s.R, sub(P, cam.eye), Rg),
    });
    ({ E, glare } = many.first);
    ({ L, cap, contrast, halo } = many.first.face);
    ({ gain, spill, starsTrue } = many);
    look.starGain = many.starGain; look.lights = many.lights;
    sees = many.sees; day = !light ? 1 : light.camera === 'eye' ? eyeGain(Math.max(0, light.eyeS ?? light.S)) : Math.pow(2, light.stops);
    if (light) look.eclSky = light.trueSky ? ECLIPSE_SKY.true : ECLIPSE_SKY.look;
  } else if (!light) {
    const Ls = Math.min((1 / omega) * (Rstar / Rs) ** 2, 3e4);
    E = [lit, lit, lit];
    L = star ? scale(tint, Ls * lit) : [Ls * lit, Ls * lit, Ls * lit];
    // With everything visible: its face at the picture's white at least (one that fills its world's sky is hardly
    // brighter than white ground under it: it was a pale disc) and no more than the glow should carry; its edge's
    // shade drawn strongly, the one shape a burnt-out face has. A small star keeps its glow.
    if (big > 0) {
      const most = Ls * Math.max(tint[0], tint[1], tint[2]), glareSet = o.light?.glare ?? 1;
      const written = most * Math.pow(Math.min(Math.max(most, whiteAt(glareSet)), FACE_TRUE) / most, big);
      L = scale(L, written / most);
      contrast = 1 + (FACE_EDGE - 1) * big;
      spill = spilt(glareSet, 1);
      halo = scale(tint, edgeGlow(written) * big * glareSet * moonLets);
    }
  } else {
    const eye = light.camera === 'eye', S = Math.max(0, light.S);
    // (As the eye, the star's colour half way to white: the eye lives in its light.)
    const shown: Vec3 = star && eye ? adaptedColour(tint) : tint;
    // (D1090) An invented star itself, its glow and its glare, as the eye sees them: in its true colour, as every sun of a
    // world with several has it (`tint` has some seven tenths of an orange star's difference from a white one).
    const itself: Vec3 = star && eye ? adaptedColour(trueColour(star.teffK)) : shown;
    // Its face's true light (the light at the world over the sky its disc covers), and what the camera makes of it:
    // the eye adapted to the world's day and opened in the dark, or one fixed setting.
    const faceTrue = (S / omega) * (Rstar / Rs) ** 2;
    const g0 = eye ? eyeGain(Math.max(0, light.eyeS ?? S)) : Math.pow(2, light.stops), dark = eye ? Math.pow(2, light.stops) : 1;
    // (In place of D446's Sun filter: the eye looking at a star through a long lens closes until its face's shapes show.)
    const squint = eye && close > 0 ? Math.pow(Math.min(1, FACE_SHOWN / Math.max(faceTrue * g0 * dark, 1e-30)), close) : 1;
    // (And with a large star in the picture, a little: until white ground under it is bright, not burnt out. For an
    // invented star not further than the eye has closed for its face already, through a long lens (D1006); the real
    // Sun's rule is as it was, number for number.)
    const filled = eye ? smooth(BIG_STAR_SHARE[0], BIG_STAR_SHARE[1], share) : 0;
    const beside = filled > 0 ? Math.pow(Math.min(1, (Math.PI * FACE_SHOWN) / Math.max(S * g0 * dark * (star ? squint : 1), 1e-30)), filled) : 1;
    gain = g0 * dark * squint * beside;
    E = scale(shown, S * gain * lit);
    day = g0; sees = [shown[0] / Math.max(tint[0], 1e-6), shown[1] / Math.max(tint[1], 1e-6), shown[2] / Math.max(tint[2], 1e-6)];
    // Its face in true light through the camera's setting. A star small in the picture is held, once the air has
    // dimmed it, where its shapes show: its light is in its glare about a point and in what it lights. (D1006) A
    // large one is not: as bright as the setting leaves it, to the eye (unless it has closed for the face) clean white
    // at least; its shapes show where the camera is set for a face.
    const level = Math.min(faceTrue * gain, 1e30), white = eye ? Math.pow(whiteAt(light.glare), 1 - close) * Math.pow(FACE_SHOWN, close) : 0;
    const written = level * (big > 0 && level > 0 && level < white ? Math.pow(white / level, big) : 1);
    L = scale(itself, written * lit);
    // (With the camera of true brightness a large star is bounded only by what the glow's copies take in: held at
    // FACE_TRUE, with no glare about a point to carry its light, it glowed less than its world's burnt-out air.)
    cap = eye ? (big > 0 ? Math.pow(FACE_SHOWN, 1 - big) * Math.pow(FACE_TRUE, big) : FACE_SHOWN)
      : big > 0 ? Math.pow(FACE_TRUE, 1 - big) * Math.pow(Math.max(FACE_TRUE, o.bloomClamp ?? 3000), big) : FACE_TRUE;
    contrast = eye ? FACE_CONTRAST + (FACE_EDGE - FACE_CONTRAST) * big * (1 - close) : FACE_CONTRAST;
    // ...and its light spills over the picture (no veil through the long lens the eye closes for: there the star's
    // face alone is looked at, as through a filter).
    spill = spilt(light.glare, eye ? 1 - close : 1);
    // A star large in the picture has a glow along its edge besides, on the sky alone, by the glare's setting (less
    // as a moon hides it; none through the long lens the eye closes for). The real Sun's as it was, from its face
    // as held; an invented star's from its face as written.
    const edged = (star ? big : smooth(GLARE_UNTIL[0], GLARE_UNTIL[1], wide)) * light.glare * (eye ? 1 - close : 1);
    if (edged > 0 && lit) halo = scale(itself, (star ? edgeGlow(written) : Math.min(faceTrue * gain, HALO.most * cap)) * edged * moonLets);
    // The sky's stars and the night's lights: in true light, and never dimmer than the look has them unless asked
    // (the look's own dim with the eye closed for a star's face, as D446's filter dimmed them; and (D1006) its stars
    // go out as an invented star fills the picture: no eye sees stars beside a face of light).
    const floorStars = look.starGain * squint * (star ? 1 - filled : 1), floorLights = look.lights * squint;
    const tg = TRUE_GLOW * NIGHT_SHOWN * gain * light.stars, starGain = light.trueSky ? tg : Math.max(floorStars, tg);
    if (starGain > 0) starsTrue = { k: (TRUE_STAR.k * NIGHT_SHOWN * gain * light.stars) / starGain, invAt: 1 / TRUE_STAR.at, power: TRUE_STAR.power, floor: light.trueSky ? 0 : floorStars / starGain };
    const tl = TRUE_LIGHTS * NIGHT_SHOWN * gain * light.lights;
    look.starGain = starGain;
    look.eclSky = light.trueSky ? ECLIPSE_SKY.true : ECLIPSE_SKY.look;
    look.lights = light.trueSky ? tl : Math.max(floorLights, tl);
    // The star's glare, in proportion to its light as shown where the camera is (less through the world's air, and as
    // much of its disc is hidden); a star large in the picture has none: its own light spreads as the picture's glow.
    // Nor one outside the picture (it fades over a tenth of the picture's width past the edge; (D1174) on a flight over
    // more, for there the star goes past in a few pictures).
    // (`across` is told only up to a fifth of the picture past its edges.)
    const broad = o.system?.glareWide ? wide : across;
    if (light.glare > 0 && lit && sp && broad > 0) {
      const rad = (2 * Math.tan((cam.fov * RAD) / 2)) / W, large = smooth(GLARE_UNTIL[0], GLARE_UNTIL[1], broad);
      const outside = Math.max(0, -sp[0], sp[0] - W, -sp[1], sp[1] - H), inside = 1 - smooth(0, (o.system?.glareWide ?? 0.1) * W, outside);
      // (D1024) Not larger for an eye that has opened a little to what is lit beside the star (the day's edge).
      const opened = light.camera === 'eye' ? Math.min(Math.pow(2, light.stops), Math.pow(2, DARK_LIT.share * DARK_LIT.stops)) : 1;
      const k = (S * (o.system?.starlight ?? (sunDist / camDist) ** 2) * gain * moonLets * (1 - large) * inside * light.glare) / opened;
      if (k > 1e-9) {
        // (D1090) An invented star's stands about the part of its disc still up, as each of several suns' does: about the
        // disc's middle, a wide star gone down but for its last edge left a red coin on the ground.
        const eyeAt = sub(cam.eye, P), toStar = sub(Sun, cam.eye), up = star ? partUp(atmosphere, eyeAt, toStar, rs) : null;
        const T = up ? up.T : starThrough(atmosphere, eyeAt, toStar, rs);
        const g = up?.up ? project(cam, W, H, add(Sun, scale(up.way, camDist * Math.tan(up.up * rs)))) ?? sp : sp;
        if (T[0] + T[1] + T[2] > 1e-9) glare = { at: [g[0], H - g[1]], E: [itself[0] * T[0] * k, itself[1] * T[1] * k, itself[2] * T[2] * k], rad, disc2: (0.8 * rs) ** 2 * (up?.core ?? 1) };
      }
    }
  }
  // (D1001) An invented star's face, by rule and by lot (the Sun keeps its photograph).
  let face: Frame['sun']['face'] = null;
  if (star) {
    const key = `${star.teffK}|${star.seed}|${star.R}|${star.massSun}`;
    if (faceOf?.key !== key) faceOf = { key, face: starFace(star.teffK, star.seed, star.R / A.R_SUN, star.massSun) };
    const f = faceOf.face, plain = o.starGrain === false;
    face = { limb: f.limb, tint: f.limbTint, grain: plain ? [f.grain[0], 0] : f.grain, spots: plain ? [] : f.spots.flat(), offset: f.offset };
  }
  if (many) ({ face } = many.first.face);
  const ecl = M ? eclipsesPossible(Sun, M) : { solar: false, lunar: false };
  // (D1008) Hot ground's own light, on the one scale of true brightness: through the camera's gain as the star's
  // light is, and under the eye in the colours the eye sees its star's light in (half way to white). With everything
  // visible, where every world's day is drawn alike whatever its light: the planet's hottest ground as white ground
  // is drawn, and all that glows so that it is seen (heat.ts glowPower; against its day as it truly is, a lava
  // world's glow under a thousand Suns was a fiftieth of white: not seen).
  let heat: Frame['heat'];
  if (o.heat && o.heat.strength > 0 && !o.sunAt && lit && t.u_heat) {
    const S = Math.max(o.light?.S ?? w.light(m.jdTT), 1e-9);
    const power = light ? 1 : glowPower(o.heat.mostK, o.heat.leastK);
    const k = (light ? gain : 1 / (Math.PI * Math.max(glowLight(o.heat.mostK), 1e-30) ** power)) * o.heat.strength;
    const seen = star && light?.camera === 'eye' ? adaptedColour(tint) : tint;
    heat = {
      noonK: o.heat.noonK, thin: o.heat.thin, starK: o.heat.starK, turns: o.heat.turns && !!t.u_heatDay, rock: o.heat.rock, bare: o.heat.bare,
      // (D1120: by the colour of all its suns together, to which the eye is used.)
      gain: many && light ? [k * many.sees[0], k * many.sees[1], k * many.sees[2]] : [(k * seen[0]) / Math.max(tint[0], 1e-6), (k * seen[1]) / Math.max(tint[1], 1e-6), (k * seen[2]) / Math.max(tint[2], 1e-6)],
      // (The eye before glowing ground: light.ts glowSeen.)
      seen: glowSeen(S), power,
    };
    textures.u_heat = t.u_heat;
    if (t.u_heatDay) textures.u_heatDay = t.u_heatDay;
  }
  // (D1135) The bodies round it as the drawing takes them. (In the shadow of a body much wider than the world, the planet a
  // moon goes round, no sky is left lit from beside the shadow, D1071: all of it is in the dark.)
  const bodies = around ? bodiesFrame({
    around, suns: many ? many.lit : [{ s: { ...around.suns[0], at: Sun, R: Rstar }, E }], w, airy: atmosphere.on, cam, W, H, gain, day, S: light ? Math.max(0, light.S) : 1, sees,
    look: !light || !light.trueSky, white: light ? 3 : 0.55, pole: axes.pole, ring: look.ring && w.ring ? look.ring : null,
    self: o.bodies!.self, sky: { gain: look.starGain, law: starsTrue },
    ...(light?.camera === 'eye' && light.eyeS !== undefined ? { eyeS: Math.max(1e-12, light.eyeS) } : {}), ...(o.system ? { open: o.system.open, alone: o.system.alone, even: o.system.even, fill: o.system.fill, faces: o.system.faces, pics: o.system.pics, rings: o.system.rings } : {}),
  }) : null;
  if (bodies?.shades.slice(0, bodies.onWorld).some((s) => s.Rb > 1.5 * w.R)) look.eclSky = 0;
  return {
    width: W, height: H,
    atmosphere: { ...atmosphere, sunAng },
    camera: { right: cam.right, up: cam.up, fwd: cam.fwd, fov: cam.fov },
    planet: { c: sub(P, cam.eye), frame: axes.frame, pole: axes.pole, kind: w.kind },
    sun: { c: sub(Sun, cam.eye), p: sub(Sun, P), m: M ? sub(Sun, M) : [0, 0, 0], R: Rs, E, L, cap, contrast, halo, edge: Math.asin(Math.min(1, Rs / camDist)), drown, face },
    moon: M ? {
      c: sub(M, cam.eye), p: sub(M, P), pm: sub(P, M), R: A.R_MOON, frame: moonAxes(M, P, m.jdTT), albedo: 0.45, relief: 1.5,
      solarEclipse: ecl.solar, lunarEclipse: ecl.lunar,
    } : null,
    look,
    celestial: o.system?.celestial ?? [1, 0, 0, 0, 1, 0, 0, 0, 1],
    textures,
    exposure: (o.exposure ?? 5.5) * filter, bloom: o.bloom ?? 0.03, bloomClamp: o.bloomClamp ?? 3000, spill, vignette: o.vignette ?? 0.22, grain: o.grain ?? 0.004,
    // (D1023: the corona, faint light as the night's is, keeps all its glow too, and is written stronger in the shader.)
    // (D1023) The last step: the film; and of the glow a third, all of it for a world of light (hot ground's glow, a large star's spill).
    film: o.film ?? FILM, glowKept: o.glowKept ?? GLOW_KEPT + (1 - GLOW_KEPT) * Math.max(many ? many.here : here, heat ? 1 : 0, corona),
    sunScreen, spikes: o.spikes ?? 0, detail: null, ovDetail: textures.u_ovDetail ? o.ovDetail ?? null : null,
    glare, starsTrue, meter: !!light && light.camera === 'eye' && !o.sunHidden, under,
    // (D1024) A small star's face in the picture, for the meter: three times its width about its middle.
    meterStar: sp && rs > 0 && !o.sunHidden && across < GLARE_UNTIL[1] ? { x: sp[0] / W, y: 1 - sp[1] / H, r: (3 * rs) / (2 * Math.tan((cam.fov * RAD) / 2)) } : null,
    light: { camera: light?.camera ?? 'visible', gain, stops: light?.stops ?? 0 },
    // (D1007) A project's invented planet has the scene's program of its own kind (the Earth's and the real planets'
    // frames say nothing of it, and are as they were).
    // (D1008) ...and one whose ground glows now, the kind with its heat.
    // (D1120) ...and one of two suns or more, those with the further suns.
    // (D1187) ...and one that wears the real Earth, the kind with its cities' lights.
    ...(w.wears ? { scene: many ? 'citiesSuns' as const : 'cities' as const, ...(many ? { suns: many.more } : {}) } : w.id === 'invented' ? (many ? { scene: heat ? 'hotSuns' as const : 'inventedSuns' as const, ...(heat ? { heat } : {}), suns: many.more } : heat ? { scene: 'hot' as const, heat } : { scene: 'invented' as const }) : {}),
    // (D1135) ...and one with bodies round it, or rings that light its night, the same with them.
    ...(bodies ? { bodies, scene: BALLS_TWIN[w.wears ? (many ? 'citiesSuns' : 'cities') : w.id !== 'invented' ? 'planet' : many ? (heat ? 'hotSuns' : 'inventedSuns') : heat ? 'hot' : 'invented'] as OwnScene } : {}),
    // (D1189) ...and where a system is left so far behind that only the sky is there, the kind that drew it until then: the card takes a moment for each kind it draws for the first time.
    ...(!bodies && o.system?.left ? { bodies: NO_BODIES, scene: BALLS_TWIN[o.system.left] as OwnScene } : {}),
    // (D1220) ...and its heights, where they are on the card: its land throws shadows.
    ...((w.id === 'invented' || w.id === 'earth') && o.high ? { high: o.high } : {}),
    // (Map Studio, D4033) ...and the lights of its towns, where it has any.
    ...(w.id === 'invented' && !w.wears && o.towns ? { towns: o.towns } : {}),
    // (D1060) ...and its own weather for clouds, where it has one.
    ...((w.id === 'invented' || w.id === 'earth') && o.cloudsMade && textures.u_clouds ? { cloudsMade: true as const } : {}),
    ...((w.id === 'earth' || w.wears) && o.cloudsFine && textures.u_clouds ? { cloudsFine: true as const } : {}),
    ...((w.id === 'invented' || w.id === 'earth') && o.cloudsDeep && textures.u_clouds ? { cloudsDeep: true as const } : {}),
  };
}

/** Where on the Earth the Sun stands overhead now (longitude, latitude in degrees). */
export function subSolar(date: Date): [number, number] {
  const m = A.moment(date);
  return A.lonLatOf(normalize(m.sun), m.gmst);
}

/** The Moon's age in days since it was new (0 new, about 14.8 full), from the angle between it and the Sun. */
export function moonAge(date: Date): number {
  const m = A.moment(date);
  // (The elongation's sign from the Moon's position east or west of the Sun along the ecliptic, near enough.)
  const s = normalize(m.sun), mo = normalize(m.moon);
  const e = angle(s, mo);
  const east = dot(cross(s, mo), [0, -Math.sin(23.44 * RAD), Math.cos(23.44 * RAD)]) > 0;
  const phase = east ? e : 2 * Math.PI - e;
  return (phase / (2 * Math.PI)) * 29.530589;
}
