// What of the project stands round the world on the globe (step 5a, D1110): its star system read from the project, as
// src/globe3d/bodies.ts takes it. Reads only: the planet's description, its link, the solar system it is linked to,
// and the maps linked to the bodies there. Only what the user made is in it, or a planet's own second star; the real
// planets have their real large moons.
import type { World } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { simOf } from '../world-model/world-settings.ts';
import { linkOf, mapsOfThing } from '../domain/links.ts';
import { ownSystemOn } from '../domain/own-system.ts';
import { starClassOf, placesAt, periodDays, EARTH_RADIUS, PLANET_COLOUR, MOON_COLOUR, type OwnBody, type OwnSystem } from '../space/own-system.ts';
import { starProperties, derive } from '../planet/model/physics.ts';
import { BODIES, MOONS, MOON_ORBIT_KM, RADIUS_KM } from '../space/solar.ts';
import { instant, type Instant } from '../core-time/index.ts';
import { AU_KM, moment, type Vec3 } from '../globe3d/astro.ts';
import { planetFromSun, worldOf, type PlanetId } from '../globe3d/worlds.ts';
import { pairSystem, type BodyOf, type StarOf, type Surface, type SystemOf } from '../globe3d/bodies.ts';

const RAD = Math.PI / 180;

/** A moment (ms since 1970, UTC) as the maps' instant. */
export function instantOf(time: number): Instant {
  const day = Math.floor(time / 864e5);
  return instant(day, Math.min(864e5 - 1, Math.max(0, Math.round(time - day * 864e5))));
}

const linear = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const lum = (c: Vec3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
/** A colour (#rrggbb) in linear light. */
const linearOf = (hex: string): Vec3 => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16))) as Vec3;

/**
 * How a body without a map takes the light, from the only two things known of it, its size and the colour the user
 * gave it. Its kind by its size: a small body or a moon has no air (the Moon's law, a tenth of the light sent back);
 * a rocky world to 1.23 Earth radii has air (three tenths, as the Earth); a larger one is a ball of cloud (a half, as
 * the giants). Then as much brighter or darker as the colour given is against the colour offered for its kind.
 */
export function surfaceOf(kind: 'planet' | 'moon', radiusKm: number, color: string): { surface: Surface; albedo: number; hue: Vec3 } {
  const airless = kind === 'moon' ? radiusKm < 2300 : radiusKm < 2000, deep = radiusKm > 1.23 * EARTH_RADIUS;
  const c = linearOf(color), l = lum(c), usual = lum(linearOf(kind === 'moon' ? MOON_COLOUR : PLANET_COLOUR));
  const albedo = Math.max(0.03, Math.min(0.9, ((airless ? 0.12 : deep ? 0.5 : 0.3) * l) / usual));
  return { surface: airless ? 'rock' : 'soft', albedo, hue: l > 1e-4 ? [c[0] / l, c[1] / l, c[2] / l] : [1, 1, 1] };
}

/** A star of an own system: by its class, as the planet maker takes it (its light by its mass, unless its class says). */
function starOf(b: OwnBody): StarOf {
  const c = starClassOf(b.star), p = starProperties({ massSun: c.massSun, ...(c.light ? { luminositySun: c.light[0], teffK: c.light[1] } : {}) });
  return { id: b.id, name: b.name, lightSun: p.luminositySun, teffK: p.teffK, massSun: p.massSun, seed: b.id };
}

/** The way an orbit's plane faces: its tilt, and where it crosses the system's plane going up. */
const orbitUp = (o: { tilt: number; node: number }): Vec3 =>
  [Math.sin(o.node * RAD) * Math.sin(o.tilt * RAD), -Math.cos(o.node * RAD) * Math.sin(o.tilt * RAD), Math.cos(o.tilt * RAD)];

/**
 * A solar system of the user's own round one of its bodies (null: it is not there, or is a star). `mapOf`: the map
 * linked to a body, if any.
 */
export function systemRound(sys: OwnSystem, home: number, mapOf: (id: number) => string | null = () => null): SystemOf | null {
  const me = sys.bodies.find((b) => b.id === home);
  if (!me || me.kind === 'star') return null;
  // (A moon's day and seasons are its planet's: the light and the plane it goes by.)
  const planet = me.kind === 'moon' ? sys.bodies.find((b) => b.id === me.around) ?? me : me;
  const stars = sys.bodies.filter((b) => b.kind === 'star'), own = stars.find((s) => s.id === planet.around);
  // (The stars its description has: the one it goes round, or the two heaviest within its orbit.)
  const inside = stars.filter((s) => s.orbit.au <= planet.orbit.au), round = own ? [own] : (inside.length ? inside : stars).slice().sort((a, b) => starClassOf(b.star).massSun - starClassOf(a.star).massSun).slice(0, 2);
  const by = new Map(sys.bodies.map((b) => [b.id, b]));
  return {
    stars: stars.map(starOf),
    bodies: sys.bodies.flatMap((b): BodyOf[] => (b.kind === 'star' ? [] : [{ id: b.id, name: b.name, kind: b.kind, R: b.radiusKm, ...surfaceOf(b.kind, b.radiusKm, b.color), map: mapOf(b.id), around: b.around }])),
    // (Read by the same clock as the solar system's own map, UT: worlds stand here where they stand there.)
    places: (time) => new Map([...placesAt(sys, instantOf(time))].map(([id, p]) => [id, [p[0] * AU_KM, p[1] * AU_KM, p[2] * AU_KM] as Vec3])),
    home, up: orbitUp(planet.orbit), mains: round.map((s) => s.id),
    pace: (id) => { const b = by.get(id); return b ? { days: periodDays(sys, b), quick: ((1 + b.orbit.e) ** 2) / (1 - b.orbit.e ** 2) ** 1.5 } : { days: Infinity, quick: 1 }; },
    only: (ids) => {
      const keep = new Set<number>([home, planet.id, ...round.map((s) => s.id)]);
      for (const id of ids) for (let b = by.get(id); b; b = by.get(b.around)) keep.add(b.id);
      // (An orbit goes by the mass it is held by: the other stars stay, so that no one's year changes.)
      const part = { ...sys, bodies: sys.bodies.filter((b) => b.kind === 'star' || keep.has(b.id)) };
      return part.bodies.length === sys.bodies.length ? systemRound(sys, home, mapOf)! : systemRound(part, home, mapOf)!;
    },
  };
}

/** A planet's own second star, from its description (null: it has one star, or is not a simulated planet). */
export function secondStar(space: MapSpaceRow): SystemOf | null {
  const def = simOf(space);
  if (!def || def.star.arrangement === 'single' || def.star.stars.length < 2) return null;
  const d = derive(def), [a, b] = d.stars;
  const star = (s: typeof a, i: number): StarOf => ({ id: i + 1, name: i ? 'Second star' : 'Star', lightSun: s.luminositySun, teffK: s.teffK, massSun: s.massSun, seed: def.seed + i });
  return pairSystem({
    arrangement: def.star.arrangement, stars: [star(a, 0), star(b, 1)], au: def.orbit.semiMajorAu, e: def.orbit.eccentricity, yearDays: d.yearDays,
    R: def.body.radiusKm, companionAu: def.star.companionAu, seed: def.seed,
  });
}

/**
 * What stands round a planet's map: the solar system of the user's own it is linked to as a planet or a moon; else its
 * own second star; else null (its one star alone, as the globe has it).
 */
export function systemOfMap(world: World, space: MapSpaceRow | null | undefined): SystemOf | null {
  if (!space) return null;
  const l = linkOf(world, space), sys = l?.link.kind === 'body' && typeof l.link.body === 'number' ? ownSystemOn(l.on) : null;
  const linked = sys && l ? systemRound(sys, l.link.body!, (id) => mapsOfThing(world, { body: id, name: '' }, l.on.id).find((m) => m.id !== space.id)?.id ?? null) : null;
  return linked ?? secondStar(space);
}

// ---------------------------------------------------------------- the real planets with their real moons
/** The large moons' faces: how much light each sends straight back at full, and its colour (NASA's fact sheets; the colours from Galileo's, Cassini's and Voyager's pictures). */
const REAL_FACES: Record<number, { albedo: number; color: string; surface: Surface }> = {
  51: { albedo: 0.63, color: '#efe2a6', surface: 'rock' }, 52: { albedo: 0.67, color: '#ece5d8', surface: 'rock' }, 53: { albedo: 0.43, color: '#cbc2b6', surface: 'rock' }, 54: { albedo: 0.17, color: '#a89c8e', surface: 'rock' },
  61: { albedo: 0.22, color: '#e3b25f', surface: 'soft' }, 62: { albedo: 1.38, color: '#f6f8fb', surface: 'rock' }, 63: { albedo: 0.95, color: '#dcd8d2', surface: 'rock' },
  71: { albedo: 0.35, color: '#cfc9c3', surface: 'rock' }, 72: { albedo: 0.31, color: '#c2bab2', surface: 'rock' }, 81: { albedo: 0.76, color: '#e6e2df', surface: 'rock' }, 41: { albedo: 0.07, color: '#a89a8c', surface: 'rock' }, 42: { albedo: 0.07, color: '#b8ab9c', surface: 'rock' },
};
/**
 * Jupiter's four by their measured mean longitudes: degrees on 10 August 1976 (Julian day 2443000.5), counted from the
 * equinox of 1950, and degrees a day (J. Lieske's theory E5, as in J. Meeus, Astronomical Algorithms, chapter 44).
 * (src/space/solar.ts has the same numbers but counts them from the year 2000: its map shows Io 88 degrees off, Europa
 * 37, Ganymede 99, Callisto 5. Checked here by the three shadows that crossed Jupiter on 24 January 2015.)
 */
const JUPITERS: Record<number, [number, number]> = { 51: [106.07719, 203.48895579], 52: [175.73161, 101.374724735], 53: [120.55883, 50.317609207], 54: [84.44459, 21.571071177] };
const SUN: StarOf = { id: 0, name: 'Sun', lightSun: 1, teffK: 5772, massSun: 1, seed: 1 };

/**
 * A real planet with its large moons (the Earth's Moon the globe has already: not here). Each goes round over its
 * planet's equator, as the large moons do within a degree or so: Jupiter's four at their true mean places for the date,
 * the others where the solar system's map starts them (their days right, their places not measured).
 */
export function realMoons(id: PlanetId): SystemOf | null {
  const body = BODIES.find((b) => b.name.toLowerCase() === id), moons = MOONS.filter((m) => m.planet === body?.id && MOON_ORBIT_KM[m.id]);
  if (!body || !moons.length) return null;
  const w = worldOf(id);
  return {
    stars: [SUN], home: body.id, up: [0, 0, 1], mains: [0], asItStands: true,
    bodies: moons.map((m) => { const f = REAL_FACES[m.id] ?? { albedo: 0.2, color: m.color, surface: 'rock' as Surface }, c = linearOf(f.color), l = lum(c); return { id: m.id, name: m.name, kind: 'moon' as const, R: RADIUS_KM[m.id], hue: [c[0] / l, c[1] / l, c[2] / l] as Vec3, albedo: f.albedo, surface: f.surface, map: null, around: body.id }; }),
    places: (time) => {
      const jd = moment(new Date(time)).jdTT, T = (jd - 2451545) / 36525, p = planetFromSun(id, jd), pole = w.axes(jd).pole;
      // (The plane it goes round in: its planet's equator, from where that crosses the Earth's going up.)
      const node: Vec3 = [-pole[1], pole[0], 0], n = Math.hypot(node[0], node[1]) || 1, x: Vec3 = [node[0] / n, node[1] / n, 0];
      const y: Vec3 = [pole[1] * x[2] - pole[2] * x[1], pole[2] * x[0] - pole[0] * x[2], pole[0] * x[1] - pole[1] * x[0]];
      const out = new Map<number, Vec3>([[0, [0, 0, 0]], [body.id, p]]);
      for (const m of moons) {
        // (Its longitude on that map is counted along the ecliptic from the equinox; the equator's node lies where it does.)
        const from = Math.atan2(x[1] * Math.cos(23.4392911 * RAD), x[0]), j = JUPITERS[m.id];
        const a = (j ? j[0] + 0.698 + j[1] * (jd - 2443000.5) : m.L0 + ((m.retrograde ? -360 : 360) * T * 36525) / m.days) * RAD - from, r = MOON_ORBIT_KM[m.id];
        out.set(m.id, [p[0] + r * (Math.cos(a) * x[0] + Math.sin(a) * y[0]), p[1] + r * (Math.cos(a) * x[1] + Math.sin(a) * y[1]), p[2] + r * (Math.cos(a) * x[2] + Math.sin(a) * y[2])]);
      }
      return out;
    },
    pace: (b) => { const m = moons.find((x) => x.id === b); return { days: m ? m.days : b === body.id ? 365.25 * body.el[0] ** 1.5 : Infinity, quick: 1.2 }; },
  };
}
