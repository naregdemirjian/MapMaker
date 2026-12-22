// A solar system of the user's own (D451): it starts with nothing in it, and holds only the stars, planets and moons
// the user adds. Each goes round the middle of the system, a star or a planet on an orbit the user gives (Kepler's
// laws give where it is on a date and how long it takes), and is drawn as the real solar system is (catalogue, orbits,
// rings). Nothing here is made up for the user: a new body's settings are the Earth's orbit, the Moon's, or the Sun,
// until changed.
import type { Instant } from '../core-time/index.ts';
import type { Star, StarCatalogue } from './catalogue.ts';
import { centuriesSinceJ2000, orbitTurns, AU_KM, type SolarScale } from './solar.ts';

export type OwnKind = 'star' | 'planet' | 'moon';

export interface OwnOrbit {
  /** The mean distance from what it goes round, in astronomical units (a moon's too: the Moon's is 0.00257). 0: it stands there. */
  au: number;
  /** How stretched the orbit is (0: a circle; under 1). */
  e: number;
  /** The orbit's tilt against the plane of the system, degrees. */
  tilt: number;
  /** Where the tilted orbit crosses the plane going up, and where it comes closest (longitudes, degrees). */
  node: number;
  peri: number;
  /** Where along its orbit it is at the start of the year 2000 (its mean longitude, degrees). */
  start: number;
  /** How long once round takes, set by hand, days (else from the orbit's size and what it goes round). */
  days?: number;
}

/** The kinds of star offered, with what follows from each: mass (Suns), radius (km), brightness, colour, spectral type. */
export interface StarClass { id: string; name: string; massSun: number; radiusKm: number; absmag: number; spect: string; color: string; size: number; /** Where its light is not what a star of its mass in mid-life gives: its brightness (Suns) and temperature (K). */ light?: [number, number] }
export const STAR_CLASSES: StarClass[] = [
  { id: 'M', name: 'Red dwarf', massSun: 0.3, radiusKm: 220_000, absmag: 11, spect: 'M4V', color: '#ffad6a', size: 6 },
  { id: 'K', name: 'Orange dwarf', massSun: 0.75, radiusKm: 520_000, absmag: 6.5, spect: 'K2V', color: '#ffd2a1', size: 8 },
  { id: 'G', name: 'Sun-like star', massSun: 1, radiusKm: 695_700, absmag: 4.83, spect: 'G2V', color: '#ffd76a', size: 9 },
  { id: 'F', name: 'Yellow-white star', massSun: 1.4, radiusKm: 970_000, absmag: 3, spect: 'F2V', color: '#f8f7ff', size: 10 },
  { id: 'A', name: 'White star', massSun: 2.1, radiusKm: 1_250_000, absmag: 1.4, spect: 'A1V', color: '#cad7ff', size: 11 },
  { id: 'B', name: 'Blue star', massSun: 6, radiusKm: 2_600_000, absmag: -1.5, spect: 'B3V', color: '#aabfff', size: 12 },
  { id: 'giant', name: 'Red giant', massSun: 1.2, radiusKm: 30_000_000, absmag: -0.5, spect: 'K5III', color: '#ff9d5c', size: 13, light: [300, 4000] },
  { id: 'WD', name: 'White dwarf', massSun: 0.6, radiusKm: 7_000, absmag: 12, spect: 'DA2', color: '#dfe8ff', size: 5, light: [0.001, 12000] },
];
export const starClassOf = (id: string | undefined): StarClass => STAR_CLASSES.find((c) => c.id === id) ?? STAR_CLASSES[2];

export interface OwnBody {
  /** Its number on the map (as a star has one on a star map): never given to another, so that who holds it, the lanes to it and the maps linked to it stay its own. */
  id: number;
  kind: OwnKind;
  name: string;
  /** What it goes round: 0, the middle of the system; else the number of a star (a planet's) or of a planet (a moon's). */
  around: number;
  orbit: OwnOrbit;
  /** Its radius, km (a star's follows from its kind). */
  radiusKm: number;
  /** The colour it is drawn in (a star's follows from its kind). */
  color: string;
  /** A star's kind (`STAR_CLASSES`). */
  star?: string;
}

export interface OwnSystem { bodies: OwnBody[]; /** The number the next body gets. */ next: number }

/** The first number given (clear of the real solar system's, which pictures and the Sun's glow are drawn by). */
export const FIRST_OWN_ID = 1001;
export const MOST_BODIES = 400;
export const EMPTY_SYSTEM: OwnSystem = { bodies: [], next: FIRST_OWN_ID };

/** The orbits a new body is offered: the Earth's, the Moon's (JPL's elements; the Moon's mean orbit), and a star in the middle. */
export const EARTH_ORBIT: OwnOrbit = { au: 1.00000261, e: 0.01671123, tilt: 0, node: 0, peri: 102.93768193, start: 100.46457166 };
export const MOON_ORBIT: OwnOrbit = { au: 384_400 / AU_KM, e: 0.0549, tilt: 5.145, node: 0, peri: 0, start: 218.3165 };
export const MIDDLE: OwnOrbit = { au: 0, e: 0, tilt: 0, node: 0, peri: 0, start: 0 };
export const EARTH_RADIUS = 6371, MOON_RADIUS = 1737.4;
export const PLANET_COLOUR = '#6fa8ff', MOON_COLOUR = '#d8d4cc';

/** The limits of what can be given. */
export const OWN_LIMITS = { au: [0, 5000], moonKm: [100, 50_000_000], e: [0, 0.95], tilt: [0, 180], radiusKm: [1, 200_000], days: [0.01, 1e9] } as const;

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const deg = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? ((v % 360) + 360) % 360 : 0);

/** An orbit as stored, checked. */
export function orbitOf(v: unknown): OwnOrbit {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<OwnOrbit>;
  const days = typeof o.days === 'number' && Number.isFinite(o.days) && o.days > 0 ? Math.min(OWN_LIMITS.days[1], Math.max(OWN_LIMITS.days[0], o.days)) : undefined;
  return { au: num(o.au, 0, OWN_LIMITS.au[1], 1), e: num(o.e, 0, OWN_LIMITS.e[1], 0), tilt: num(o.tilt, 0, 180, 0), node: deg(o.node), peri: deg(o.peri), start: deg(o.start), ...(days ? { days } : {}) };
}

/** A system as stored, checked: every body whole, numbered once, going round something that is there and of the right kind. */
export function ownSystemOf(v: unknown): OwnSystem {
  const o = (v && typeof v === 'object' ? v : {}) as { bodies?: unknown; next?: unknown };
  const seen = new Set<number>(), bodies: OwnBody[] = [];
  for (const raw of Array.isArray(o.bodies) ? o.bodies.slice(0, MOST_BODIES) : []) {
    const b = (raw && typeof raw === 'object' ? raw : {}) as Partial<OwnBody>;
    if (typeof b.id !== 'number' || !Number.isInteger(b.id) || b.id < FIRST_OWN_ID || seen.has(b.id)) continue;
    const kind: OwnKind = b.kind === 'star' || b.kind === 'moon' ? b.kind : 'planet';
    seen.add(b.id);
    const cls = kind === 'star' ? starClassOf(b.star) : null;
    bodies.push({
      id: b.id, kind, name: typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 120) : kind === 'star' ? 'Star' : kind === 'moon' ? 'Moon' : 'Planet',
      around: typeof b.around === 'number' ? b.around : 0, orbit: orbitOf(b.orbit),
      radiusKm: cls ? cls.radiusKm : num(b.radiusKm, OWN_LIMITS.radiusKm[0], OWN_LIMITS.radiusKm[1], kind === 'moon' ? MOON_RADIUS : EARTH_RADIUS),
      color: cls ? cls.color : typeof b.color === 'string' && /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : kind === 'moon' ? MOON_COLOUR : PLANET_COLOUR,
      ...(cls ? { star: cls.id } : {}),
    });
  }
  const by = new Map(bodies.map((b) => [b.id, b]));
  // (What a body goes round must be there: a star or the middle for stars and planets, a planet for a moon. A moon
  // whose planet is gone is not kept; a planet whose star is gone goes round the middle.)
  const kept = bodies.filter((b) => b.kind !== 'moon' || by.get(b.around)?.kind === 'planet');
  for (const b of kept) if (b.kind !== 'moon' && (b.around === b.id || by.get(b.around)?.kind !== 'star' || (b.kind === 'star' && b.around !== 0))) b.around = 0;
  const most = kept.reduce((m, b) => Math.max(m, b.id), FIRST_OWN_ID - 1);
  return { bodies: kept, next: Math.max(most + 1, typeof o.next === 'number' && Number.isInteger(o.next) ? o.next : FIRST_OWN_ID) };
}

/**
 * A planet's mass from its size, in Earths (Chen and Kipping 2017, their mean relations): rocky worlds up to 1.23
 * Earth radii, then worlds with deep air, then giants, whose size hardly changes with mass (taken as Jupiter's).
 */
export function massEarthsOf(radiusKm: number): number {
  const r = radiusKm / EARTH_RADIUS;
  if (r <= 1.23) return Math.pow(r, 1 / 0.279);
  if (r <= 11) return 2.04 * Math.pow(r / 1.23, 1 / 0.589);
  return 318;
}
const EARTHS_IN_SUN = 332_946;

/** The mass a body is held by, in Suns: what it goes round (the middle: the stars within its orbit, or all, or one Sun where there is none). */
export function holdingMass(sys: OwnSystem, b: OwnBody): number {
  const c = sys.bodies.find((x) => x.id === b.around);
  if (b.kind === 'moon') return c ? massEarthsOf(c.radiusKm) / EARTHS_IN_SUN : 1 / EARTHS_IN_SUN;
  if (c?.kind === 'star') return starClassOf(c.star).massSun;
  const stars = sys.bodies.filter((x) => x.kind === 'star' && x.id !== b.id);
  if (b.kind === 'star') {
    // (Two stars round their middle: each as far from it as the other's mass sets against the whole.)
    const others = stars.reduce((m, x) => m + starClassOf(x.star).massSun, 0), mine = starClassOf(b.star).massSun;
    return others > 0 ? Math.pow(others, 3) / Math.pow(others + mine, 2) : 0;
  }
  const inside = stars.filter((x) => x.around === 0 && x.orbit.au <= b.orbit.au);
  const of = (inside.length ? inside : stars).reduce((m, x) => m + starClassOf(x.star).massSun, 0);
  return of > 0 ? of : 1;
}

/** How long a body takes once round, days (Infinity: it stands still). */
export function periodDays(sys: OwnSystem, b: OwnBody): number {
  if (!(b.orbit.au > 0)) return Infinity;
  if (b.orbit.days) return b.orbit.days;
  const m = holdingMass(sys, b);
  return m > 0 ? Math.sqrt(Math.pow(b.orbit.au, 3) / m) * 365.25 : Infinity;
}

const RAD = Math.PI / 180;
type P3 = [number, number, number];

/** An orbit: where a point of it is against what it goes round (au), by its eccentric anomaly (radians). */
function pathOf(o: OwnOrbit): (E: number) => P3 {
  const w = (o.peri - o.node) * RAD, cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(o.node * RAD), sO = Math.sin(o.node * RAD), cI = Math.cos(o.tilt * RAD), sI = Math.sin(o.tilt * RAD);
  return (E) => {
    const xp = o.au * (Math.cos(E) - o.e), yp = o.au * Math.sqrt(1 - o.e * o.e) * Math.sin(E);
    return [(cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp, (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp, sw * sI * xp + cw * sI * yp];
  };
}

/** Where a body is against what it goes round (au), `days` after the start of 2000 (Kepler's equation by Newton's method). */
export function offsetAt(sys: OwnSystem, b: OwnBody, days: number): P3 {
  if (!(b.orbit.au > 0)) return [0, 0, 0];
  return pathOf(b.orbit)(anomalyOn(sys, b, days));
}

/** A body's eccentric anomaly (radians), `days` after the start of 2000. */
function anomalyOn(sys: OwnSystem, b: OwnBody, days: number): number {
  const P = periodDays(sys, b), o = b.orbit;
  const M = ((o.start - o.peri + (Number.isFinite(P) ? (360 * days) / P : 0)) % 360) * RAD;
  let E = M + o.e * Math.sin(M);
  for (let i = 0; i < 40; i++) { const d = (M - (E - o.e * Math.sin(E))) / (1 - o.e * Math.cos(E)); E += d; if (Math.abs(d) < 1e-11) break; }
  return E;
}

/** Where every body is (au from the middle of the system) at an instant, by its number. */
export function placesAt(sys: OwnSystem, t: Instant): Map<number, P3> {
  const days = centuriesSinceJ2000(t) * 36525, by = new Map(sys.bodies.map((b) => [b.id, b])), out = new Map<number, P3>();
  const place = (b: OwnBody, depth: number): P3 => {
    const had = out.get(b.id);
    if (had) return had;
    const c = b.around && depth < 4 ? by.get(b.around) : undefined, at = c ? place(c, depth + 1) : [0, 0, 0] as P3, off = offsetAt(sys, b, days);
    const p: P3 = [at[0] + off[0], at[1] + off[1], at[2] + off[2]];
    out.set(b.id, p);
    return p;
  };
  for (const b of sys.bodies) place(b, 0);
  return out;
}

/** How far the map of a system reaches (au): past its outermost orbit; an empty one, as far as the Earth's orbit and a little. */
export function ownRadius(sys: OwnSystem): number {
  const by = new Map(sys.bodies.map((b) => [b.id, b]));
  let far = 0;
  for (const b of sys.bodies) {
    if (b.kind === 'moon') continue;
    const c = by.get(b.around);
    far = Math.max(far, b.orbit.au * (1 + b.orbit.e) + (c ? c.orbit.au * (1 + c.orbit.e) : 0));
  }
  return far > 0 ? Math.max(0.2, far * 1.25) : 1.6;
}

/** Distances as drawn: true, or compressed by the square root (the outermost orbits stay where they are), as on the real solar system's map. */
export function ownScalePoint(p: P3, scale: SolarScale, R: number): P3 {
  if (scale === 'true') return p;
  const r = Math.hypot(p[0], p[1], p[2]);
  if (!r) return p;
  const k = Math.sqrt(r * R) / r;
  return [p[0] * k, p[1] * k, p[2] * k];
}

/** A planet's size as drawn (design pixels), by its radius: Mercury 3, the Earth 4, Jupiter 6. */
const drawnSize = (b: OwnBody) => (b.kind === 'star' ? starClassOf(b.star).size : b.kind === 'moon' ? 2.3 : Math.max(2.4, Math.min(8, 2.6 + 2 * Math.log10(b.radiusKm / 1000))));

/** How far from its planet a moon is drawn: its true distance, or (compressed, where it would sit on its planet's dot) a step for each moon outward. */
function moonDrawn(sys: OwnSystem, m: OwnBody, scale: SolarScale, R: number): number {
  if (scale === 'true') return m.orbit.au;
  const rank = sys.bodies.filter((x) => x.kind === 'moon' && x.id !== m.id && x.around === m.around && (x.orbit.au < m.orbit.au || (x.orbit.au === m.orbit.au && x.id < m.id))).length;
  return 0.38 * (1 + 0.55 * rank) * (R / 50);
}

/** Where a moon so far from its planet is drawn: there; compressed, in its true direction from it, on the plane, at the distance drawn (`r`). */
function besidePlanet(planet: P3, off: P3, r: number, scale: SolarScale): P3 {
  if (scale === 'true') return [planet[0] + off[0], planet[1] + off[1], planet[2] + off[2]];
  const d = Math.hypot(off[0], off[1], off[2]) || 1;
  return [planet[0] + (off[0] / d) * r, planet[1] + (off[1] / d) * r, planet[2]];
}

/** Where every body is drawn (the map's units) at an instant. */
function drawnPlaces(sys: OwnSystem, t: Instant, scale: SolarScale, R: number): { true: Map<number, P3>; drawn: Map<number, P3> } {
  const at = placesAt(sys, t), drawn = new Map<number, P3>();
  for (const b of sys.bodies) if (b.kind !== 'moon') drawn.set(b.id, ownScalePoint(at.get(b.id)!, scale, R));
  for (const b of sys.bodies) {
    if (b.kind !== 'moon') continue;
    const planet = drawn.get(b.around) ?? [0, 0, 0], pt = at.get(b.around) ?? [0, 0, 0], mt = at.get(b.id)!;
    drawn.set(b.id, besidePlanet(planet, [mt[0] - pt[0], mt[1] - pt[1], mt[2] - pt[2]], moonDrawn(sys, b, scale, R), scale));
  }
  return { true: at, drawn };
}

/** The bodies of a system as a catalogue the space renderer draws (positions as drawn), at an instant. */
export function ownCatalogue(sys: OwnSystem, t: Instant, scale: SolarScale, reach?: number): StarCatalogue {
  const R = reach ?? ownRadius(sys), { true: at, drawn } = drawnPlaces(sys, t, scale, R), by = new Map(sys.bodies.map((b) => [b.id, b]));
  const stars: Star[] = sys.bodies.map((b) => {
    const q = drawn.get(b.id)!, p = at.get(b.id)!, cls = b.kind === 'star' ? starClassOf(b.star) : null, planet = b.kind === 'moon' ? by.get(b.around) : undefined;
    return {
      id: b.id, name: b.name, alt: planet ? `a moon of ${planet.name}` : '', x: q[0], y: q[1], z: q[2], dist: Math.hypot(p[0], p[1], p[2]),
      absmag: cls ? cls.absmag : 0, spect: cls ? cls.spect : '', system: 0, color: b.color, size: drawnSize(b), kind: b.kind,
      ...(b.kind === 'moon' ? { minor: true, around: b.around } : {}), ...(scale === 'true' ? { radius: b.radiusKm / AU_KM } : {}),
    };
  });
  return { radiusLy: R, stars, byId: new Map(stars.map((s) => [s.id, s])) };
}

/** The orbits as drawn at an instant: each body's round what it goes round, where that is then; each line from where the body is, so that it runs through it (`orbitTurns`, D5001). */
export function ownOrbits(sys: OwnSystem, t: Instant, scale: SolarScale, reach?: number): Array<{ id: number; color: string; points: P3[]; small?: boolean }> {
  const R = reach ?? ownRadius(sys), { true: at, drawn } = drawnPlaces(sys, t, scale, R), days = centuriesSinceJ2000(t) * 36525, out: Array<{ id: number; color: string; points: P3[]; small?: boolean }> = [];
  for (const b of sys.bodies) {
    if (!(b.orbit.au > 0)) continue;
    const point = pathOf(b.orbit), from = anomalyOn(sys, b, days), moon = b.kind === 'moon';
    const round = orbitTurns(!moon && b.orbit.au > 4 ? 240 : 160).map((turn) => point(from + turn));
    if (moon) {
      const planet = drawn.get(b.around) ?? [0, 0, 0], r = moonDrawn(sys, b, scale, R);
      out.push({ id: b.id, color: 'rgba(200,210,230,0.35)', points: round.map((o) => besidePlanet(planet, o, r, scale)), small: true });
      continue;
    }
    const c = at.get(b.around) ?? [0, 0, 0];
    out.push({ id: b.id, color: b.kind === 'star' ? 'rgba(255,230,170,0.5)' : b.color, points: round.map((o) => ownScalePoint([c[0] + o[0], c[1] + o[1], c[2] + o[2]], scale, R)) });
  }
  return out;
}

/** The rings of distance drawn on the map: round numbers of au, a handful of them. */
export function ownRings(sys: OwnSystem, scale: SolarScale, reach?: number): Array<{ r: number; label: string }> {
  const R = reach ?? ownRadius(sys), step = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((x) => R / x <= 6) ?? 1000;
  return Array.from({ length: Math.floor(R / step + 1e-9) }, (_, i) => { const au = step * (i + 1); return { r: Math.hypot(...ownScalePoint([au, 0, 0], scale, R)), label: `${Number(au.toPrecision(6))} au` }; });
}

// ------------------------------------------------------------------------------------- a body dragged (space-38, D572)

const wrap360 = (v: number) => ((v % 360) + 360) % 360;

/** The orbit that has a body at eccentric anomaly E (radians) at instant t: its start moved, the rest kept. */
export function orbitWithPlace(sys: OwnSystem, b: OwnBody, t: Instant, E: number): OwnOrbit {
  const P = periodDays(sys, b), o = b.orbit, days = centuriesSinceJ2000(t) * 36525;
  const M = (E - o.e * Math.sin(E)) / RAD;
  return { ...o, start: wrap360(M + o.peri - (Number.isFinite(P) ? (360 * days) / P : 0)) };
}

/**
 * The orbit with another mean distance that keeps the body where it is on its orbit at instant t. (A new distance
 * gives it another year, which alone would carry it far round its orbit by the date viewed.)
 */
export function orbitWithDistance(sys: OwnSystem, b: OwnBody, t: Instant, au: number): OwnOrbit {
  const E = b.orbit.au > 0 ? anomalyOn(sys, b, centuriesSinceJ2000(t) * 36525) : 0;
  return orbitWithPlace(sys, { ...b, orbit: { ...b.orbit, au } }, t, E);
}

/**
 * Where a body would be drawn at instant t with another orbit (everything else as it is, the map's reach R kept), and
 * where what it goes round is drawn. Null when it is not in the system.
 */
export function bodyDrawer(sys: OwnSystem, id: number, t: Instant, scale: SolarScale, R: number): { centre: P3; at: (orbit: OwnOrbit) => P3 } | null {
  const b = sys.bodies.find((x) => x.id === id);
  if (!b) return null;
  const { true: at, drawn } = drawnPlaces(sys, t, scale, R), days = centuriesSinceJ2000(t) * 36525;
  const ct = at.get(b.around) ?? [0, 0, 0] as P3, cd = b.kind === 'moon' ? drawn.get(b.around) ?? [0, 0, 0] as P3 : ownScalePoint(ct, scale, R);
  return {
    centre: cd,
    at: (orbit) => {
      const nb = { ...b, orbit }, off = offsetAt(sys, nb, days);
      if (b.kind !== 'moon') return ownScalePoint([ct[0] + off[0], ct[1] + off[1], ct[2] + off[2]], scale, R);
      if (scale === 'true') return [cd[0] + off[0], cd[1] + off[1], cd[2] + off[2]];
      const d = Math.hypot(off[0], off[1], off[2]) || 1, r = moonDrawn(sys, nb, scale, R);
      return [cd[0] + (off[0] / d) * r, cd[1] + (off[1] / d) * r, cd[2]];
    },
  };
}

/** A length of time in words: hours, days or years. */
export function timeWords(days: number): string {
  if (!Number.isFinite(days)) return 'it stands still';
  if (days < 2) return `${(days * 24).toFixed(1)} hours`;
  if (days < 1000) return `${days < 20 ? days.toFixed(1) : Math.round(days).toLocaleString('en-GB')} days`;
  const y = days / 365.25;
  return `${y < 100 ? y.toFixed(1) : Math.round(y).toLocaleString('en-GB')} years`;
}

/** The body going round nothing but the middle that others would go round by themselves: the system's only star, if it has just one. */
export const onlyStar = (sys: OwnSystem): OwnBody | null => { const s = sys.bodies.filter((b) => b.kind === 'star'); return s.length === 1 ? s[0] : null; };
