// A frame for the globe's renderer (D401), from where the camera is, a moment, and a look: the Earth turned by its
// sidereal time, the Sun and the Moon where they really are (astro.ts), the air, and every position relative to the
// camera, worked out here in double precision (P10). Ported from the concept's scenes.js.
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import type { Atmosphere, Frame, Look, Mat3, Slot } from './renderer.ts';
import { EARTH, type World } from './worlds.ts';

const RAD = Math.PI / 180;
const { add, sub, scale, dot, cross, len, normalize } = A;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- the air
export const EARTH_AIR: Atmosphere = {
  on: true, Rg: A.R_EARTH, Rt: A.R_EARTH + 100,
  rayleigh: [5.802e-3, 13.558e-3, 33.1e-3], rayleighH: 8,
  mieScat: [3.996e-3, 3.996e-3, 3.996e-3], mieAbs: [0.444e-3, 0.444e-3, 0.444e-3], mieH: 1.2, mieG: 0.8,
  ozone: [0.65e-3, 1.881e-3, 0.085e-3], ozoneC: 25, ozoneW: 15, groundAlbedo: 0.3, sunAng: 0.00465,
};

export interface AirSettings {
  k?: number; dust?: number; H?: number; top?: number; haze?: Vec3; hazeAbs?: Vec3; g?: number; ozone?: number;
  /** (D404) The colour its clear air scatters, linear, the strongest 1 (the Earth's own when not given). */
  sky?: Vec3;
}
/** An atmosphere like the Earth's on a world of radius R: `k` times the air, `dust` times the haze, tinted haze. */
export function air(R: number, { k = 1, dust = 1, H = 8, top = 100, haze = [1, 1, 1], hazeAbs = [1, 1, 1], g = 0.8, ozone = 1, sky }: AirSettings = {}): Atmosphere {
  const m = (v: Vec3, f: (x: number, i: number) => number): Vec3 => [f(v[0], 0), f(v[1], 1), f(v[2], 2)];
  return {
    on: true, Rg: R, Rt: R + top,
    rayleigh: sky ? m(sky, (v) => Math.max(1e-3, v) * EARTH_AIR.rayleigh[2] * k) : m(EARTH_AIR.rayleigh, (v) => v * k), rayleighH: H,
    mieScat: m(haze, (v) => v * 3.996e-3 * dust), mieAbs: m(hazeAbs, (v) => v * 0.444e-3 * dust), mieH: (1.2 * H) / 8, mieG: g,
    ozone: m(EARTH_AIR.ozone, (v) => v * ozone), ozoneC: (25 * H) / 8, ozoneW: (15 * H) / 8, groundAlbedo: 0.3, sunAng: 0.00465,
  };
}

/** The upper air's green glow, about 95 km up: seen edge-on at the Earth's rim at night. */
export const AIRGLOW: Vec3 = [1.6e-6, 6.5e-6, 2.0e-6];

/** The photographic look of the concept's pictures (D400): faint city lights, cloud shadows, a little contrast. */
export const DEFAULT_LOOK: Look = {
  relief: 2.5, glintRough: 0.25, glint: 1, lights: 0.14, cloudGain: 1, cloudH: 8, cloudShadow: 0.5, albedoGain: 1, saturation: 1.05,
  ovMode: 0, ovOpacity: 0.5, starGain: 0.12, coronaGain: 0, fill: 0, cloudCover: 0, seed: 1, sea: 0, ice: 0.25, moist: 0, bands: 14,
  glow: 0, lightTint: [1.0, 0.72, 0.42], oceanTint: [1, 1, 1, 0], landTint: [1, 1, 1, 0], airglow: [0, 0, 0], palette: [], ring: null,
  power: 1.12, sat: 1.12, starPoints: 1,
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
  /** A light of the Sun's strength from this direction (world axes) in place of the Sun of the date: a lamp (D402). */
  sunAt?: Vec3;
  /** (D402) The box of the map's sharper picture of what is in view (degrees), when `textures.u_ovDetail` is given. */
  ovDetail?: { box: [number, number, number, number] } | null;
  /** (D404) The world drawn: its size, axes, Sun and kind (the Earth when left out). */
  world?: World;
  /** (D405) Far out: the Sun gives no light (the world and its Sun are the Space maps' to draw, smaller than a pixel). */
  sunHidden?: boolean;
}

/** The Earth's frame for the renderer at a moment, seen by a camera (world coordinates, km). */
export function makeFrame(o: FrameOptions): Frame {
  const { W, H, cam } = o;
  const m = A.moment(o.date);
  // (D404) Any world: the Earth as since G1 (its Sun and Moon by Meeus, its turning by sidereal time); another, as
  // its own model says.
  const w = o.world ?? EARTH, earth = w.id === 'earth';
  const P: Vec3 = [0, 0, 0], Rg = w.R;
  const sunReal = earth ? m.sun : w.sun(m.jdTT);
  const Sun: Vec3 = o.sunAt ? scale(normalize(o.sunAt), len(sunReal)) : sunReal;
  const M = o.moon === false || !w.moon ? null : m.moon;
  const axes = earth ? { frame: earthAxes(m.gmst), pole: [0, 0, 1] as Vec3 } : w.axes(m.jdTT);
  // (The planet's radius reaches the shader with its air: a world without air keeps its own.)
  const atmosphere: Atmosphere = o.air === null || (o.air === undefined && !earth) ? { ...EARTH_AIR, on: false, Rg, Rt: Rg + 100 } : (o.air ?? EARTH_AIR);
  const t = o.textures;
  const textures: Frame['textures'] = {};
  for (const k of ['u_day', 'u_night', 'u_clouds', 'u_nrm', 'u_overlay', 'u_stars', 'u_sunTex', 'u_ringTex', 'u_detail', 'u_ovDetail'] as Slot[]) if (t[k]) textures[k] = t[k];
  if (M && t.u_moonCol) { textures.u_moonCol = t.u_moonCol; if (t.u_moonNrm) textures.u_moonNrm = t.u_moonNrm; }
  // The Sun's light at the planet: 1 (the exposure sets the brightness); its surface's light from its size in the sky.
  const sunDist = len(sub(Sun, P)), sunAng = A.R_SUN / sunDist, omega = Math.PI * sunAng * sunAng;
  // (D404) Seen from far planets the Sun's disc is less than a pixel (at Neptune a quarter of one) and falls between
  // them: drawn at least 1.2 pixels round, as bright in all (not the Earth's: 13 pixels round at its widest view, and
  // its eclipses reckon with its true size). And no brighter than the picture's numbers hold (half floats, to 65,504):
  // from Jupiter on, it would be brighter still and drawn black. The Earth's Sun (1.5e4) is as it was.
  const camDist = len(sub(Sun, cam.eye)), Rs = earth ? A.R_SUN : Math.max(A.R_SUN, 1.2 * ((cam.fov * RAD) / W) * camDist);
  const Ls = Math.min((1 / omega) * (A.R_SUN / Rs) ** 2, 3e4);
  const E: Vec3 = o.sunHidden ? [0, 0, 0] : [1, 1, 1], L: Vec3 = o.sunHidden ? [0, 0, 0] : [Ls, Ls, Ls];
  // The Sun on the screen, and how much of it shows (for the lens's spikes).
  let sunScreen: Vec3 = [0, 0, 0], corona = 0, filter = 1;
  const sp = project(cam, W, H, Sun);
  if (!o.sunHidden && sp && sp[0] > -W * 0.2 && sp[0] < W * 1.2 && sp[1] > -H * 0.2 && sp[1] < H * 1.2) {
    const toS = sub(Sun, cam.eye), rs = A.R_SUN / len(toS);
    const toP = sub(P, cam.eye);
    let vis = 1 - cover(rs, Math.asin(Math.min(1, (Rg + (atmosphere.on ? 15 : 0)) / len(toP))), angle(toS, toP));
    let byMoon = 1;
    if (M) { const toM = sub(M, cam.eye); byMoon = 1 - cover(rs, Math.asin(Math.min(1, A.R_MOON / len(toM))), angle(toS, toM)); vis *= byMoon; }
    sunScreen = [sp[0], H - sp[1], vis];          // (the film pass counts rows from the bottom)
    if (!o.sunAt) {
      // (D403) The Sun hidden by the Moon (a total eclipse): its corona shows round it. (Not when the Earth hides it,
      // nor round a lamp.)
      corona = byMoon < 0.03 ? 1 - byMoon / 0.03 : 0;
      // (D403) Looked at close (its disc over 1.5 % of the picture across) while it shows: as through a Sun filter, the
      // exposure set for its disc, so the Moon's bite or ring is seen and not lost in glare. Off as totality comes.
      const across = (2 * rs) / (cam.fov * RAD);
      const on = smooth(0.015, 0.03, across) * smooth(0.03, 0.1, vis) * (sp[0] > 0 && sp[0] < W && sp[1] > 0 && sp[1] < H ? 1 : 0);
      if (on > 0) filter = Math.pow(Math.min(1, (2.4 * omega) / (o.exposure ?? 5.5)), on);
    }
  }
  const ecl = M ? eclipsesPossible(Sun, M) : { solar: false, lunar: false };
  return {
    width: W, height: H,
    atmosphere: { ...atmosphere, sunAng },
    camera: { right: cam.right, up: cam.up, fwd: cam.fwd, fov: cam.fov },
    planet: { c: sub(P, cam.eye), frame: axes.frame, pole: axes.pole, kind: w.kind },
    sun: { c: sub(Sun, cam.eye), p: sub(Sun, P), m: M ? sub(Sun, M) : [0, 0, 0], R: Rs, E, L },
    moon: M ? {
      c: sub(M, cam.eye), p: sub(M, P), pm: sub(P, M), R: A.R_MOON, frame: moonAxes(M, P, m.jdTT), albedo: 0.45, relief: 1.5,
      solarEclipse: ecl.solar, lunarEclipse: ecl.lunar,
    } : null,
    look: { ...DEFAULT_LOOK, ...o.look, coronaGain: Math.max(o.look?.coronaGain ?? 0, corona) },
    celestial: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    textures,
    exposure: (o.exposure ?? 5.5) * filter, bloom: o.bloom ?? 0.03, bloomClamp: o.bloomClamp ?? 3000, vignette: o.vignette ?? 0.22, grain: o.grain ?? 0.004,
    curve: 'agx', sunScreen, spikes: o.spikes ?? 0, detail: null, ovDetail: textures.u_ovDetail ? o.ovDetail ?? null : null,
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
