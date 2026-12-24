// The worlds the globe shows (D447): the Earth from NASA's pictures, the seven other planets from the pictures the
// Space maps already ship (Solar System Scope, CC BY 4.0: data/solar-textures), and the project's invented planets.
// A world is its size, its pictures, its air and rings, how it turns (the IAU's models: Archinal et al. 2018) and
// where its Sun is (JPL's approximate elements, as the Space maps use: src/space/solar.ts).
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import type { Mat3 } from './renderer.ts';
import type { AirSettings } from './scene.ts';
import type { GlobeWorld } from './settings.ts';
import { BODIES, bodyAt } from '../space/solar.ts';
import { starRadiusKm, massOfLight, SUN_TEFF, type Star } from './light.ts';

const RAD = Math.PI / 180;
const OBLIQUITY_J2000 = 23.4392911 * RAD;

export type WorldId = GlobeWorld;
export type PlanetId = Exclude<GlobeWorld, 'earth' | 'invented'>;

/** How a world turns at a moment: its axes (world to its own: rows are its own x, y and pole on the world's axes). */
export interface Axes { frame: Mat3; pole: Vec3 }

export interface World {
  id: WorldId; name: string;
  /** Mean radius, km. */
  R: number;
  /** (D448) The gravity at its surface (m/s²): how fast a low orbit goes round. */
  gravity: number;
  /** The shader's kind: 0 the Earth's pictures (the sea, city lights, clouds), 5 one picture without water. */
  kind: 0 | 5;
  /** The world's picture (longitude 0 in the middle, east to the right), and its ring's (across, inside out). */
  picture: string | null;
  ring: { inner: number; outer: number; opacity: number; picture: string | null; color: Vec3 } | null;
  /** Its air, as the Earth's scaled (null: none). */
  air: AirSettings | null;
  /** The photographs' exposure: the Earth's 5.5 for every world (D1023: one film shows them all; before it, bright cloud tops needed less). */
  exposure: number;
  saturation: number;
  /** Its own axes at Julian day `jdTT`, and where its Sun is (km from its centre, the world's axes). */
  axes(jdTT: number): Axes;
  sun(jdTT: number): Vec3;
  /** The Earth alone has the Moon, city lights, clouds and the photographs of a chosen day. */
  moon: boolean;
  /** (D1001) Its own star, for an invented planet (the Sun's photograph where there is none). */
  star?: Star;
  /** (D1001) The light it gets from its star at Julian day `jdTT`: the Earth's sunlight 1. */
  light(jdTT: number): number;
}

/** The axes of a world whose pole points to (ra, dec) and whose prime meridian has turned `w` (degrees, IAU). */
export function iauAxes(raDeg: number, decDeg: number, wDeg: number): Axes {
  const a = (raDeg + 90) * RAD, i = (90 - decDeg) * RAD, w = wDeg * RAD;
  // (Its own to the world's: Rz(ra + 90°) · Rx(90° - dec) · Rz(W); the frame is the inverse, rows its axes.)
  const ca = Math.cos(a), sa = Math.sin(a), ci = Math.cos(i), si = Math.sin(i), cw = Math.cos(w), sw = Math.sin(w);
  const x: Vec3 = [ca * cw - sa * ci * sw, sa * cw + ca * ci * sw, si * sw];
  const y: Vec3 = [-ca * sw - sa * ci * cw, -sa * sw + ca * ci * cw, si * cw];
  const z: Vec3 = [sa * si, -ca * si, ci];
  return { frame: [...x, ...y, ...z] as Mat3, pole: z };
}

/** A direction or point on a world's own axes, on the world's (the inverse of `frame`). */
export const toWorld = (f: Mat3, v: Vec3): Vec3 => [
  f[0] * v[0] + f[3] * v[1] + f[6] * v[2], f[1] * v[0] + f[4] * v[1] + f[7] * v[2], f[2] * v[0] + f[5] * v[1] + f[8] * v[2],
];
/** A direction or point on the world's axes, on a world's own. */
export const toOwn = (f: Mat3, v: Vec3): Vec3 => [
  f[0] * v[0] + f[1] * v[1] + f[2] * v[2], f[3] * v[0] + f[4] * v[1] + f[5] * v[2], f[6] * v[0] + f[7] * v[1] + f[8] * v[2],
];

// The IAU's poles and prime meridians (d days and T centuries from J2000, TDB), each [ra, dec, W] in degrees.
const TURNING: Record<PlanetId, (d: number, T: number) => [number, number, number]> = {
  mercury: (d, T) => [281.0103 - 0.0328 * T, 61.4155 - 0.0049 * T, 329.5988 + 6.1385108 * d],
  venus: (d) => [272.76, 67.16, 160.2 - 1.4813688 * d],
  mars: (d, T) => [317.269202 - 0.10927547 * T, 54.432516 - 0.05827105 * T, 176.049863 + 350.891982443297 * d],
  jupiter: (d, T) => [268.056595 - 0.006499 * T, 64.495303 + 0.002413 * T, 284.95 + 870.536 * d],
  saturn: (d, T) => [40.589 - 0.036 * T, 83.537 - 0.004 * T, 38.9 + 810.7939024 * d],
  uranus: (d) => [257.311, -15.175, 203.81 - 501.1600928 * d],
  neptune: (d, T) => {
    const N = (357.85 + 52.316 * T) * RAD;
    return [299.36 + 0.7 * Math.sin(N), 43.46 - 0.51 * Math.cos(N), 249.978 + 541.1397757 * d - 0.48 * Math.sin(N)];
  },
};

/** Where a planet is from the Sun (km, the world's axes: the Earth's equator and equinox of J2000). */
export function planetFromSun(id: PlanetId | 'earth', jdTT: number): Vec3 {
  const b = BODIES.find((x) => x.name.toLowerCase() === id)!;
  const [x, y, z] = bodyAt(b, (jdTT - 2451545) / 36525);
  const c = Math.cos(OBLIQUITY_J2000), s = Math.sin(OBLIQUITY_J2000);
  return [x * A.AU_KM, (y * c - z * s) * A.AU_KM, (y * s + z * c) * A.AU_KM];
}

const SOLAR = 'data/solar-textures/';
const planet = (id: PlanetId, name: string, R: number, gravity: number, air: AirSettings | null, exposure: number, more: Partial<World> = {}): World => ({
  id, name, R, gravity, kind: 5, picture: `${SOLAR}2k_${id === 'venus' ? 'venus_atmosphere' : id}.jpg`, ring: null, air, exposure, saturation: 1,
  moon: false,
  axes: (jdTT) => { const d = jdTT - 2451545; const [ra, dec, w] = TURNING[id](d, d / 36525); return iauAxes(ra, dec, w); },
  sun: (jdTT) => { const p = planetFromSun(id, jdTT); return [-p[0], -p[1], -p[2]]; },
  light: (jdTT) => { const p = planetFromSun(id, jdTT); return (A.AU_KM * A.AU_KM) / (p[0] * p[0] + p[1] * p[1] + p[2] * p[2]); },
  ...more,
});

/** The Earth: its axes by sidereal time, its Sun and Moon by Meeus (astro.ts), as the globe has drawn it since G1. */
export const EARTH: World = {
  id: 'earth', name: 'Earth', R: A.R_EARTH, gravity: 9.81, kind: 0, picture: null, ring: null, air: {}, exposure: 5.5, saturation: 1, moon: true,
  axes: (jdTT) => {
    const g = A.gmst(jdTT - A.deltaT(2000 + (jdTT - 2451545) / 365.25) / 86400);
    const c = Math.cos(g), s = Math.sin(g);
    return { frame: [c, s, 0, -s, c, 0, 0, 0, 1], pole: [0, 0, 1] };
  },
  sun: (jdTT) => A.sunPosition(jdTT),
  // (The measure itself: its sunlight is 1 the year round, as the globe has always drawn it.)
  light: () => 1,
};

/** The planets (radii: the IAU's mean; gravity: NASA's fact sheets; air as the concept drew them, D443). */
export const PLANETS: World[] = [
  planet('mercury', 'Mercury', 2439.7, 3.7, null, 5.5),
  planet('venus', 'Venus', 6051.8, 8.87, { k: 1.5, dust: 6, H: 15, top: 120, haze: [1.0, 0.9, 0.7], hazeAbs: [0.4, 0.8, 2.0], g: 0.75, ozone: 0 }, 5.5),
  planet('mars', 'Mars', 3389.5, 3.71, { k: 0.02, dust: 2.2, H: 11, top: 90, haze: [1.0, 0.62, 0.38], hazeAbs: [0.5, 1.4, 3.0], g: 0.65, ozone: 0 }, 5.5),
  planet('jupiter', 'Jupiter', 69911, 24.79, { k: 0.12, dust: 0.2, H: 27, top: 600, ozone: 0 }, 5.5),
  planet('saturn', 'Saturn', 58232, 10.44, { k: 0.1, dust: 0.2, H: 60, top: 700, ozone: 0 }, 5.5, {
    ring: { inner: 1.24, outer: 2.27, opacity: 0.95, picture: `${SOLAR}2k_saturn_ring_alpha.png`, color: [0.85, 0.78, 0.66] },
  }),
  planet('uranus', 'Uranus', 25362, 8.87, { k: 0.1, dust: 0.3, H: 28, top: 400, ozone: 0 }, 5.5),
  planet('neptune', 'Neptune', 24622, 11.15, { k: 0.1, dust: 0.3, H: 20, top: 400, ozone: 0 }, 5.5),
];

export const WORLDS: World[] = [EARTH, ...PLANETS];
export const worldOf = (id: string): World => WORLDS.find((w) => w.id === id) ?? EARTH;

/** (D447) What the globe needs to know of a project's invented planet, from its settings (the app works it out). */
export interface InventedSpec {
  name: string;
  /** Radius (km), axial tilt (degrees), sidereal day (hours), year (days), distance from its star (au). */
  R: number; tiltDeg: number; dayHours: number; yearDays: number; au: number;
  /** Its day as long as its year: the same face always toward its star. */
  locked: boolean;
  /** Its air: the pressure at the ground (bar), the gravity there (the Earth's 1), the air's scale height (km) and (D1018) the oxygen in it (bar; left out: the Earth's). */
  pressureBar: number; gravityEarth: number; scaleHeightKm: number; o2Bar?: number;
  /**
   * (D1001) Its star: its light (the Sun's 1) and temperature (kelvin), the light the planet gets from it (the
   * Earth's sunlight 1), the lot its face's fine shapes are drawn by, and (D1006) its mass (the Sun's 1; left out:
   * that of a star of the main sequence with its light). Left out: a star as the Sun.
   */
  star?: { lightSun: number; teffK: number; S: number; seed: number; massSun?: number };
}

/**
 * (D447) An invented planet as a world: its orbit in the world's x-y plane (its star going round in its year, its
 * northern spring at J2000), its pole leaning by its tilt toward where its star stands at midsummer, turning in its
 * sidereal day (or locked: its longitude 0 under its star). Drawn from its own pictures (the view's), as the Earth's.
 */
export function inventedWorld(s: InventedSpec): World {
  const sunAt = (jdTT: number): Vec3 => {
    const l = (2 * Math.PI * (jdTT - 2451545)) / Math.max(0.1, s.yearDays), d = s.au * A.AU_KM;
    return [d * Math.cos(l), d * Math.sin(l), 0];
  };
  const tilt = Math.max(0, Math.min(180, s.tiltDeg));
  const star = s.star ?? { lightSun: 1, teffK: SUN_TEFF, S: 1 / Math.max(1e-6, s.au * s.au), seed: 1 };
  const axes = (jdTT: number): Axes => {
    if (!s.locked) return iauAxes(90, 90 - tilt, (360 * 24 * (jdTT - 2451545)) / Math.max(0.01, s.dayHours));
    // (Locked: turned so that its star stands over longitude 0.)
    const a = iauAxes(90, 90 - tilt, 0), own = toOwn(a.frame, sunAt(jdTT));
    return iauAxes(90, 90 - tilt, Math.atan2(own[1], own[0]) / RAD);
  };
  return {
    id: 'invented', name: s.name, R: s.R, gravity: 9.81 * Math.max(0.01, s.gravityEarth || 1), kind: 0, picture: null, ring: null, air: inventedAir(s.pressureBar, s.gravityEarth, s.scaleHeightKm, s.o2Bar),
    exposure: 5.5, saturation: 1, moon: false,
    axes, sun: sunAt,
    // (D1001) Its star's size from its light and temperature (the model's own size for it disagrees with them, D1000).
    star: { R: starRadiusKm(star.lightSun, star.teffK), teffK: star.teffK, lightSun: star.lightSun, seed: star.seed, massSun: star.massSun ?? massOfLight(star.lightSun) },
    light: () => star.S,
  };
}

/** The oxygen above the Earth's ground (bar). */
const EARTH_O2 = 0.2122;
/**
 * (D1018) How much ozone stands over a planet (the Earth's 1), by its oxygen: a global model of the Earth's air with less oxygen
 * (https://arxiv.org/pdf/2102.11675): 279 Dobson units at the Earth's, 169 at a tenth, 136 at a twentieth, 66 at a
 * hundredth, 45 at half that, 18 at a thousandth; none a tenth further down (a guess, as is taking it by the oxygen's
 * pressure, whatever the star).
 */
const OZONE: ReadonlyArray<readonly [number, number]> = [[-4, 0], [-3, 18], [-2.301, 45], [-2, 66], [-1.301, 136], [-1, 169], [0, 279]];
export function ozoneOver(o2Bar: number): number {
  const x = Math.log10(Math.max(1e-9, o2Bar) / EARTH_O2), i = OZONE.findIndex(([at]) => x < at);
  if (i <= 0) return i === 0 ? 0 : 1;
  const [a, p] = OZONE[i - 1], [b, q] = OZONE[i];
  return (p + ((q - p) * (x - a)) / (b - a)) / 279;
}
/**
 * (D447) The air of an invented planet from its pressure (bar), surface gravity (the Earth's 1), scale height (km) and
 * oxygen (bar): the Earth's, as much more or less as the column of air above the ground; its ozone by its oxygen.
 */
export function inventedAir(pressureBar: number, gravityEarth = 1, scaleHeightKm = 8, o2Bar = EARTH_O2): AirSettings | null {
  if (!(pressureBar > 0.0005)) return null;
  const H = Math.max(2, Math.min(60, scaleHeightKm || 8));
  // (Light scattered grows with the air above each place: its pressure over its gravity.)
  const column = pressureBar / 1.013 / Math.max(0.05, gravityEarth || 1);
  // (The ozone layer stands as many times higher and deeper as the air is deep: as much thinner, for the same amount.)
  return { k: Math.min(40, (column * 8) / H), dust: Math.min(3, column), H, top: Math.max(60, 12 * H), ozone: (ozoneOver(o2Bar) * 8) / H };
}

/** Where a world's Sun stands overhead (longitude, latitude in degrees) at Julian day `jdTT`. */
export function subSolarOn(w: World, jdTT: number): [number, number] {
  const s = toOwn(w.axes(jdTT).frame, w.sun(jdTT));
  const r = Math.hypot(s[0], s[1], s[2]);
  return [Math.atan2(s[1], s[0]) / RAD, Math.asin(s[2] / r) / RAD];
}
