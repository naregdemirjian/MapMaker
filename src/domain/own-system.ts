// A solar system of the user's own (D451): the commands that add a star, a planet or a moon to it, change one, and
// remove one; a planet's own map made with it (a planet of the planet maker, with the star, the orbit and the size it
// has in the system); a map of the project linked as a planet added there and then.
import { World, type Tx } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { worldSettings, spaceSettingsOf, simOf } from '../world-model/world-settings.ts';
import { terrainLookOf } from '../terrain/look.ts';
import { run, createWorldIn, setSimDefinition, type CommandResult } from './commands.ts';
import { linkOf, linkProblem, writeLink } from './links.ts';
import {
  orbitOf, starClassOf, onlyStar, EARTH_ORBIT, MOON_ORBIT, MIDDLE, EARTH_RADIUS, MOON_RADIUS, PLANET_COLOUR, MOON_COLOUR, OWN_LIMITS, MOST_BODIES, STAR_CLASSES,
  type OwnBody, type OwnKind, type OwnOrbit, type OwnSystem,
} from '../space/own-system.ts';
import { newDefinition, definitionProblems, definitionOf, canonicalDefinition, climateSnapshot, type PlanetDefinition, type StarSystemSpec, type StarSpec } from '../planet/model/definition.ts';
import { AU_KM } from '../space/solar.ts';
import { starProperties, habitableZoneAu, derive } from '../planet/model/physics.ts';
import { SOLAR_CONSTANT } from '../planet/model/units.ts';

/** A body as the user gives it: what is left out is the usual (the Earth's orbit and size, the Moon's, a Sun in the middle). */
export interface NewBody { kind: OwnKind; name: string; around?: number; orbit?: Partial<OwnOrbit>; radiusKm?: number; color?: string; star?: string }

/** What the window that adds or changes a body is asked: a new one of a kind (a moon: of this planet), or one that is there. */
export interface OwnBodyAsk { spaceId: string; kind: OwnKind; id?: number; around?: number }

/** The system of a map, if it is a solar system of the user's own. */
export function ownSystemOn(space: MapSpaceRow | null | undefined): OwnSystem | null {
  return spaceSettingsOf(space)?.own ?? null;
}

/** The names of the kinds. */
export const OWN_KIND_NAMES: Record<OwnKind, string> = { star: 'star', planet: 'planet', moon: 'moon' };

/** A new body whole, with the usual where nothing was given (its number not yet its own). */
export function bodyFrom(sys: OwnSystem, b: NewBody): OwnBody {
  const cls = b.kind === 'star' ? starClassOf(b.star) : null;
  // (A moon goes round the planet named, or the only one; a planet round the middle unless a star is named.)
  const planets = sys.bodies.filter((x) => x.kind === 'planet');
  const around = b.kind === 'moon' ? b.around ?? (planets.length === 1 ? planets[0].id : 0) : b.kind === 'planet' ? b.around ?? 0 : 0;
  // (D507, space-35) A planet or moon where one goes round the same already: the next orbit further out (half as far
  // again as the furthest), a third of the way round, so it is never on top of the other.
  const first = b.kind === 'moon' ? MOON_ORBIT : EARTH_ORBIT;
  const siblings = b.kind === 'star' ? [] : sys.bodies.filter((x) => x.kind === b.kind && x.around === around);
  const out = siblings.reduce((m, x) => Math.max(m, x.orbit.au * (1 + x.orbit.e)), 0);
  const next = siblings.length ? { ...first, au: Math.min(b.kind === 'moon' ? OWN_LIMITS.moonKm[1] / AU_KM : OWN_LIMITS.au[1], Number((Math.max(first.au, out * 1.5)).toPrecision(3))), start: (first.start + 120 * siblings.length) % 360 } : first;
  const usual = b.kind === 'star' ? (sys.bodies.some((x) => x.kind === 'star') ? { ...MIDDLE, au: 20 } : MIDDLE) : next;
  return {
    id: 0, kind: b.kind, name: b.name.trim().slice(0, 120), around, orbit: { ...usual, ...b.orbit },
    radiusKm: cls ? cls.radiusKm : b.radiusKm ?? (b.kind === 'moon' ? MOON_RADIUS : EARTH_RADIUS), color: cls ? cls.color : b.color ?? (b.kind === 'moon' ? MOON_COLOUR : PLANET_COLOUR), ...(cls ? { star: cls.id } : {}),
  };
}

/** Why a body cannot be as given (null: it can). */
export function bodyProblem(sys: OwnSystem, b: OwnBody): string | null {
  const word = OWN_KIND_NAMES[b.kind], c = sys.bodies.find((x) => x.id === b.around);
  if (!b.name.trim()) return `Give the ${word} a name.`;
  if (b.kind === 'moon' && c?.kind !== 'planet') return sys.bodies.some((x) => x.kind === 'planet') ? 'Choose the planet the moon goes round.' : 'A moon goes round a planet: add a planet first.';
  if (b.kind === 'planet' && b.around !== 0 && c?.kind !== 'star') return 'A planet goes round the middle of the system or one of its stars.';
  if (b.kind === 'star' && b.around !== 0) return 'A star stands in the middle of the system or goes round it.';
  if (b.kind === 'star' && !STAR_CLASSES.some((k) => k.id === b.star)) return 'Choose what kind of star it is.';
  const o = b.orbit;
  if (!Number.isFinite(o.au) || o.au < 0 || o.au > OWN_LIMITS.au[1]) return `Its distance is between 0 and ${OWN_LIMITS.au[1].toLocaleString('en-GB')} au.`;
  if (b.kind === 'moon' && !(o.au * AU_KM >= OWN_LIMITS.moonKm[0] && o.au * AU_KM <= OWN_LIMITS.moonKm[1])) return `A moon is between ${OWN_LIMITS.moonKm[0]} km and ${(OWN_LIMITS.moonKm[1] / 1e6).toFixed(0)} million km from its planet.`;
  if (!(o.e >= 0 && o.e <= OWN_LIMITS.e[1])) return `How stretched its orbit is: between 0 (a circle) and ${OWN_LIMITS.e[1]}.`;
  if (!(o.tilt >= 0 && o.tilt <= 180)) return 'The tilt of its orbit is between 0° and 180°.';
  if (o.days !== undefined && !(o.days >= OWN_LIMITS.days[0] && o.days <= OWN_LIMITS.days[1])) return 'How long it takes once round must be more than a quarter of an hour.';
  if (b.kind !== 'star' && !(b.radiusKm >= OWN_LIMITS.radiusKm[0] && b.radiusKm <= OWN_LIMITS.radiusKm[1])) return `Its radius is between ${OWN_LIMITS.radiusKm[0]} and ${OWN_LIMITS.radiusKm[1].toLocaleString('en-GB')} km.`;
  if (b.kind !== 'star' && !/^#[0-9a-f]{6}$/i.test(b.color)) return 'That is not a colour.';
  return null;
}

function systemFor(world: World, spaceId: string): { space: MapSpaceRow; sys: OwnSystem } {
  const space = world.get('map_space', spaceId), sys = ownSystemOn(space);
  if (!space || !sys) throw new Error('Stars, planets and moons can be added only to a custom solar system.');
  return { space, sys };
}

function writeSystem(tx: Tx, spaceId: string, sys: OwnSystem): void {
  const space = tx.world.get('map_space', spaceId)!, o = worldSettings(space) as { space?: Record<string, unknown> };
  tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, own: sys } }) });
}

/** The body added within a change being made; its number. */
function addIn(tx: Tx, spaceId: string, sys: OwnSystem, given: NewBody): { id: number; sys: OwnSystem; body: OwnBody } {
  if (sys.bodies.length >= MOST_BODIES) throw new Error(`A solar system holds up to ${MOST_BODIES} stars, planets and moons.`);
  const body = { ...bodyFrom(sys, given), id: sys.next };
  const problem = bodyProblem(sys, body);
  if (problem) throw new Error(problem);
  // (Checked as given, then kept as read: angles within a turn.)
  const kept = { ...body, orbit: orbitOf(body.orbit) }, next = { bodies: [...sys.bodies, kept], next: sys.next + 1 };
  writeSystem(tx, spaceId, next);
  return { id: kept.id, sys: next, body: kept };
}

/**
 * The star a planet of the system has in its own description (the planet maker's): the star it goes round, or the
 * stars it goes round together (two: both; more: the two heaviest, which is as far as that description goes); the Sun
 * where the system has no star.
 */
export function starsFor(sys: OwnSystem, planet: OwnBody): StarSystemSpec {
  const spec = (b: OwnBody): StarSpec => { const c = starClassOf(b.star); return { massSun: c.massSun, ...(c.light ? { luminositySun: c.light[0], teffK: c.light[1] } : {}) }; };
  const own = sys.bodies.find((x) => x.id === planet.around && x.kind === 'star');
  if (own) return { arrangement: 'single', stars: [spec(own)] };
  const all = sys.bodies.filter((x) => x.kind === 'star'), inside = all.filter((x) => x.orbit.au <= planet.orbit.au);
  const stars = (inside.length ? inside : all).slice().sort((a, b) => starClassOf(b.star).massSun - starClassOf(a.star).massSun).slice(0, 2);
  if (!stars.length) return { arrangement: 'single', stars: [{ massSun: 1 }] };
  return stars.length === 1 ? { arrangement: 'single', stars: [spec(stars[0])] } : { arrangement: 'circumbinary', stars: stars.map(spec) };
}

/**
 * The description of a planet or moon of the system for the planet maker: an Earth-like world of its size, lit by the
 * system's star from its orbit (a moon: from its planet's orbit), with its year as the system has it.
 */
export function definitionForBody(sys: OwnSystem, body: OwnBody, seed: number): PlanetDefinition {
  const planet = body.kind === 'moon' ? sys.bodies.find((x) => x.id === body.around) ?? body : body;
  const d = newDefinition('earthlike', seed, body.name);
  return {
    ...d, preset: 'custom', star: starsFor(sys, planet),
    orbit: { ...d.orbit, semiMajorAu: Number(planet.orbit.au.toPrecision(8)), eccentricity: Math.min(0.9, planet.orbit.e), ...(planet.orbit.days ? { yearDays: planet.orbit.days } : {}) },
    body: { ...d.body, radiusKm: Math.round(body.radiusKm * 10) / 10 },
  };
}

/**
 * The light a planet or moon gets from the system's star at its mean distance, as a multiple of what the Earth gets
 * from the Sun, and between which distances of that star a world with air could keep seas (the planet maker's own
 * physics: what its map would be made with). Null: it stands in the middle, or is a star.
 */
export function lightOf(sys: OwnSystem, body: OwnBody): { earths: number; zone: [number, number] } | null {
  const planet = body.kind === 'moon' ? sys.bodies.find((x) => x.id === body.around) : body;
  if (!planet || planet.kind === 'star' || !(planet.orbit.au > 0)) return null;
  const stars = starsFor(sys, planet).stars.map((s) => starProperties(s)), lum = stars.reduce((m, s) => m + s.luminositySun, 0);
  const zone = habitableZoneAu(lum, stars.slice().sort((a, b) => b.luminositySun - a.luminositySun)[0].teffK);
  return { earths: lum / (planet.orbit.au * planet.orbit.au), zone: [zone.inner, zone.outer] };
}

/** What a body goes round, in words: the star or planet named; the only star standing in the middle; else the middle of the system. */
export function centreName(sys: OwnSystem, body: OwnBody): string {
  const c = sys.bodies.find((x) => x.id === body.around);
  if (c) return c.name;
  const mid = sys.bodies.filter((x) => x.kind === 'star' && x.id !== body.id && !(x.orbit.au > 0));
  return mid.length === 1 && body.kind !== 'star' ? mid[0].name : 'the middle of the system';
}

/** Why a planet's map cannot be made by the planet maker (null: it can), in words. */
export function mapProblem(sys: OwnSystem, body: OwnBody): string | null {
  if (body.kind === 'star') return 'A star has no ground to map.';
  const problems = definitionProblems(definitionForBody(sys, body, 1));
  if (!problems.length) return null;
  if (body.radiusKm < 500 || body.radiusKm > 20_000) return 'The planet maker makes worlds of 500 to 20,000 km radius: this one can have a blank map, linked to it by hand.';
  return problems[0];
}

/** A planet's own map within a change being made: a simulated planet of its description, linked to it. Its id. */
function mapIn(tx: Tx, spaceId: string, sys: OwnSystem, body: OwnBody, seed: number): string {
  const given = definitionForBody(sys, body, seed), problems = definitionProblems(given);
  if (problems.length) throw new Error(mapProblem(sys, body) ?? problems[0]);
  const def = definitionOf(given);
  if (!def) throw new Error('That is not a planet that can be simulated.');
  const id = createWorldIn(tx, body.name, def.body.radiusKm, 'none');
  const space = tx.world.get('map_space', id)!;
  tx.update('map_space', { ...space, settings: JSON.stringify({ ...worldSettings(space), sim: { definition: canonicalDefinition({ ...def, name: body.name }) }, terrain: terrainLookOf({ palette: 'satellite', relief: true, detail: false }) }) });
  writeLink(tx, id, spaceId, { kind: 'body', body: body.id, name: body.name });
  return id;
}

/**
 * A star, a planet or a moon added to a solar system of the user's own. `map` (a planet or a moon): its own map is
 * made with it, by the planet maker from `seed`, with the star, the orbit and the size it has here, and linked to it.
 */
export function addOwnBody(world: World, spaceId: string, given: NewBody, o: { map?: boolean; seed?: number } = {}): CommandResult<{ id: number; map: string | null }> {
  const { space, sys } = systemFor(world, spaceId);
  return run(world, `Add the ${OWN_KIND_NAMES[given.kind]} "${given.name.trim()}" to "${space.name}"`, (tx) => {
    const added = addIn(tx, spaceId, sys, given);
    return { id: added.id, map: o.map ? mapIn(tx, spaceId, added.sys, added.body, Math.max(1, Math.round(o.seed ?? 1))) : null };
  });
}

/** The map of a planet or moon that is in the system already, made by the planet maker and linked to it. */
export function createBodyMap(world: World, spaceId: string, bodyId: number, seed: number): CommandResult<string> {
  const { space, sys } = systemFor(world, spaceId), body = sys.bodies.find((b) => b.id === bodyId);
  if (!body) throw new Error('That planet is no longer in the system.');
  return run(world, `Create the map of "${body.name}" of "${space.name}"`, (tx) => mapIn(tx, spaceId, sys, body, Math.max(1, Math.round(seed))));
}

/**
 * (D5004) Where a planet's map and the planet of the system it is linked to have come apart. A map takes its star, its
 * orbit and its size from the system once, when it is made: what is changed there later leaves it as it is, until the
 * user takes it over (`takeFromSystem`). `def`: the map's planet with that taken over; `problem`: why it cannot be.
 */
export interface BodyNews {
  /** The system's map. */
  on: MapSpaceRow;
  /** Another star or orbit (a moon: its planet's): whether its light differs (its strength, its star's heat, how it comes and goes in the year), and its year. */
  climate: { light: boolean; year: boolean; was: BodyLight; now: BodyLight; def: PlanetDefinition; problem: string | null } | null;
  /** Another radius, km. */
  size: { was: number; now: number; def: PlanetDefinition; problem: string | null } | null;
}
/** The light a planet gets at its mean distance (times the Earth's), its star's heat (kelvin), its year (days), how stretched its orbit is. */
export interface BodyLight { light: number; starK: number; days: number; e: number }

/** What the system has otherwise than the planet's map linked to it (null: nothing; or it is no simulated planet, or not a planet or moon there). */
export function bodyNews(world: World, space: MapSpaceRow | null | undefined): BodyNews | null {
  const was = simOf(space), l = was ? linkOf(world, space!) : null, sys = l?.link.kind === 'body' ? ownSystemOn(l.on) : null;
  const body = sys?.bodies.find((b) => b.id === l!.link.body);
  if (!was || !l || !sys || !body || body.kind === 'star') return null;
  const given = definitionForBody(sys, body, was.seed);
  const taken = (part: Partial<PlanetDefinition>) => { const def: PlanetDefinition = { ...was, ...part, preset: 'custom' }; return { def, problem: definitionProblems(def)[0] ?? null }; };
  // (Its land stays: the second calculation's does not hang on the light, D258; a planet of the first keeps the climate
  // its history was made under, D161.)
  const lit = taken({
    star: given.star, orbit: { ...given.orbit, perihelionDeg: was.orbit.perihelionDeg },
    ...(was.engine === 2 || was.history.climate ? {} : { history: { ...was.history, climate: climateSnapshot(was) } }),
  });
  const a = derive(was), b = derive(lit.def), far = (x: number, y: number) => Math.abs(x / y - 1) > 0.002;
  const light = far(a.insolation, b.insolation) || far(a.stars[0].teffK, b.stars[0].teffK) || Math.abs(was.orbit.eccentricity - lit.def.orbit.eccentricity) > 0.002, year = far(a.yearDays, b.yearDays);
  const say = (d: typeof a, p: PlanetDefinition): BodyLight => ({ light: (d.fluxSemiMajor + d.companionFlux) / SOLAR_CONSTANT, starK: d.stars[0].teffK, days: d.yearDays, e: p.orbit.eccentricity });
  // (A system without a star says nothing of the light.)
  const climate = (light || year) && sys.bodies.some((x) => x.kind === 'star') ? { light, year, was: say(a, was), now: say(b, lit.def), ...lit } : null;
  const now = given.body.radiusKm, sized = taken({ body: { ...was.body, radiusKm: now } });
  const size = Math.abs(now - was.body.radiusKm) >= 1 ? { was: was.body.radiusKm, now, ...sized, problem: sized.problem && 'The planet maker makes worlds of 500 to 20,000 km radius.' } : null;
  return climate || size ? { on: l.on, climate, size } : null;
}

/** A linked planet's map given what the system has: its star and orbit (its land stays), or its size (its land is made anew). One step. */
export function takeFromSystem(world: World, spaceId: string, what: 'climate' | 'size'): CommandResult<true> {
  const space = world.get('map_space', spaceId), news = bodyNews(world, space), def = news?.[what]?.def;
  if (!space || !news || !def) throw new Error('That map has it as its solar system has it.');
  return { ...setSimDefinition(world, spaceId, def), label: `Give "${space.name}" the ${what === 'size' ? 'size' : 'light and year'} it has in "${news.on.name}"`, result: true };
}

/**
 * A map of the project linked to a solar system of the user's own as a planet (or moon) that is not there yet: the
 * body is added (named after the map unless a name is given) and the map linked to it, in one step.
 */
export function linkMapAsNewBody(world: World, o: { spaceId: string; on: string; body: NewBody }): CommandResult<number> {
  const sp = world.get('map_space', o.spaceId);
  if (!sp) throw new Error('That map no longer exists.');
  const { space: on, sys } = systemFor(world, o.on);
  if (o.body.kind === 'star') throw new Error('A map is linked as a planet or a moon.');
  // (Itself and rings are refused as for every link.)
  const ring = linkProblem(world, sp, on.id, { kind: 'part' });
  if (ring) throw new Error(ring);
  return run(world, `Link "${sp.name}" as "${o.body.name.trim()}", a ${OWN_KIND_NAMES[o.body.kind]} new in "${on.name}"`, (tx) => {
    const added = addIn(tx, on.id, sys, o.body);
    writeLink(tx, sp.id, on.id, { kind: 'body', body: added.id, name: added.body.name });
    return added.id;
  });
}

/** The orbit and size a planet map already has in its own description (a planet of the planet maker), for linking it as a new planet. */
export function bodyOfMap(space: MapSpaceRow): { orbit: Partial<OwnOrbit>; radiusKm: number } {
  const def = simOf(space), radiusKm = Math.round((space.radius_m ?? EARTH_RADIUS * 1000) / 100) / 10;
  if (!def) return { orbit: {}, radiusKm };
  return { orbit: { au: def.orbit.semiMajorAu, e: def.orbit.eccentricity, tilt: 0, node: 0, peri: 0, start: 0, ...(def.orbit.yearDays ? { days: def.orbit.yearDays } : {}) }, radiusKm: def.body.radiusKm };
}

/** A body changed: its name, what it goes round, its orbit, its size, colour or kind of star. Maps linked to it carry its new name. */
export function changeOwnBody(world: World, spaceId: string, bodyId: number, patch: Partial<Omit<NewBody, 'kind'>>): CommandResult<true> {
  const { space, sys } = systemFor(world, spaceId), was = sys.bodies.find((b) => b.id === bodyId);
  if (!was) throw new Error('That is no longer in the system.');
  const cls = was.kind === 'star' ? starClassOf(patch.star ?? was.star) : null;
  const now: OwnBody = {
    ...was, name: (patch.name ?? was.name).trim().slice(0, 120), around: patch.around ?? was.around, orbit: { ...was.orbit, ...patch.orbit },
    radiusKm: cls ? cls.radiusKm : patch.radiusKm ?? was.radiusKm, color: cls ? cls.color : patch.color ?? was.color, ...(cls ? { star: cls.id } : {}),
  };
  // (An orbit given whole says whether its year is set by hand: no `days` in it takes the hand-set year away.)
  if (patch.orbit && 'au' in patch.orbit && patch.orbit.days === undefined) delete now.orbit.days;
  const problem = bodyProblem(sys, now);
  if (problem) throw new Error(problem);
  return run(world, `Change the ${OWN_KIND_NAMES[was.kind]} "${was.name}" of "${space.name}"`, (tx) => {
    writeSystem(tx, spaceId, { ...sys, bodies: sys.bodies.map((b) => (b.id === bodyId ? { ...now, orbit: orbitOf(now.orbit) } : b)) });
    if (now.name !== was.name) for (const m of tx.world.all('map_space')) {
      const l = linkOf(tx.world, m);
      if (l && l.on.id === spaceId && l.link.kind === 'body' && l.link.body === bodyId) writeLink(tx, m.id, spaceId, { ...l.link, name: now.name });
    }
    return true as const;
  });
}

/**
 * A body removed: a planet with its moons; a star's planets go round the middle from then on. A map linked to what
 * went stays in the project and under the system, as a place of its own under the name it had.
 */
export function removeOwnBody(world: World, spaceId: string, bodyId: number): CommandResult<{ removed: number; maps: number }> {
  const { space, sys } = systemFor(world, spaceId), was = sys.bodies.find((b) => b.id === bodyId);
  if (!was) throw new Error('That is no longer in the system.');
  const gone = new Set([bodyId, ...sys.bodies.filter((b) => b.kind === 'moon' && b.around === bodyId).map((b) => b.id)]);
  return run(world, `Remove the ${OWN_KIND_NAMES[was.kind]} "${was.name}" from "${space.name}"`, (tx) => {
    writeSystem(tx, spaceId, { ...sys, bodies: sys.bodies.filter((b) => !gone.has(b.id)).map((b) => (gone.has(b.around) ? { ...b, around: 0 } : b)) });
    let maps = 0;
    for (const m of tx.world.all('map_space')) {
      const l = linkOf(tx.world, m);
      if (l && l.on.id === spaceId && l.link.kind === 'body' && typeof l.link.body === 'number' && gone.has(l.link.body)) { writeLink(tx, m.id, spaceId, { kind: 'part', ...(l.link.name ? { name: l.link.name } : {}) }); maps++; }
    }
    return { removed: gone.size, maps };
  });
}

/** The only star of a system, for a new planet to go round by itself where there is just one (0: the middle). */
export const usualCentre = (sys: OwnSystem): number => (onlyStar(sys) && onlyStar(sys)!.orbit.au > 0 ? onlyStar(sys)!.id : 0);
