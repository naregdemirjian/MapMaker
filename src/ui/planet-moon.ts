// (D4026) A map that is a moon of a solar system, for the Planet Studio's switch "Always one face to" its planet:
// which planet it goes round, in how long, and which way. The description holds a day and a tilt, no planet; so the
// switch is no setting of its own. It is on where the day is the month, and turning it on writes that day.
import type { World } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { spaceSettingsOf } from '../world-model/world-settings.ts';
import { newDefinition, type PlanetDefinition } from '../planet/model/definition.ts';
import { linkOf } from '../domain/links.ts';
import { ownSystemOn } from '../domain/own-system.ts';
import { periodDays } from '../space/own-system.ts';
import { BODIES, MOONS } from '../space/solar.ts';

/** A moon's planet, its month (days, against the stars) and whether it goes round the other way than its planet goes round the star. */
export interface MoonOf { planet: string; days: number; backwards: boolean }

/** The planet a map's world goes round as a moon: of a solar system of the user's own, or of the Sun's. Null: it is no moon. */
export function moonOf(world: World | null | undefined, space: MapSpaceRow | null | undefined): MoonOf | null {
  const l = world ? linkOf(world, space) : null;
  if (!l || l.link.kind !== 'body') return null;
  const sys = ownSystemOn(l.on);
  if (sys) {
    const me = sys.bodies.find((b) => b.id === l.link.body), planet = me?.kind === 'moon' ? sys.bodies.find((b) => b.id === me.around) : undefined;
    return me && planet ? within({ planet: planet.name, days: periodDays(sys, me), backwards: turnsBack(me.orbit, planet.orbit) }) : null;
  }
  if (spaceSettingsOf(l.on)?.catalogue !== 'solar') return null;
  const m = MOONS.find((x) => x.id === l.link.body), planet = m && BODIES.find((b) => b.id === m.planet);
  return m && planet ? within({ planet: planet.name, days: m.days, backwards: !!m.retrograde }) : null;
}

/** The shortest and the longest day the description takes (hours). A moon whose month is shorter or longer has no switch. */
export const DAY_HOURS = [1, 1e5] as const;
const within = (m: MoonOf): MoonOf | null => (m.days * 24 >= DAY_HOURS[0] && m.days * 24 <= DAY_HOURS[1] ? m : null);

const RAD = Math.PI / 180;
/** Whether an orbit is run the other way round than another: their planes' upper sides face away from each other. */
function turnsBack(a: { tilt: number; node: number }, b: { tilt: number; node: number }): boolean {
  return Math.cos(a.tilt * RAD) * Math.cos(b.tilt * RAD) + Math.sin(a.tilt * RAD) * Math.sin(b.tilt * RAD) * Math.cos((a.node - b.node) * RAD) < 0;
}

/** Whether the world keeps one face to its planet: it turns once a month, the way it goes round, and not with its star. */
export function facesPlanet(d: PlanetDefinition, m: MoonOf, lockedToStar: boolean): boolean {
  return !lockedToStar && Math.abs(d.body.dayHours / (24 * m.days) - 1) < 1e-6 && d.body.tiltDeg > 90 === m.backwards;
}

/** The same lean, turning the other way round. */
const overturned = (tilt: number) => Number((180 - tilt).toFixed(6));

/** It keeps one face to its planet from now on: its day is its month, and it turns the way it goes round. In place. */
export function facePlanet(d: PlanetDefinition, m: MoonOf): void {
  d.body.dayHours = 24 * m.days;
  // (Left to the tides, so slow a turning can be taken for one that ends with a face to the star.)
  d.body.tidallyLocked = false;
  if (d.body.tiltDeg > 90 !== m.backwards) d.body.tiltDeg = overturned(d.body.tiltDeg);
}

/** It turns by itself again: as `before` the switch, or (null: not known) as a new moon's map does. In place. */
export function turnFreely(d: PlanetDefinition, before: PlanetDefinition['body'] | null): void {
  const { dayHours, tidallyLocked } = before ?? newDefinition('earthlike').body;
  Object.assign(d.body, { dayHours, tidallyLocked });
  if (before && before.tiltDeg > 90 !== d.body.tiltDeg > 90) d.body.tiltDeg = d.body.tiltDeg === overturned(before.tiltDeg) ? before.tiltDeg : overturned(d.body.tiltDeg);
}
