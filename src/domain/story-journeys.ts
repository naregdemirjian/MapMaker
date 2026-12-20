// (D625, story line step 9, the reading only) Characters' journeys through places: where each character is over time,
// read from where the user placed them on the maps, and where two or more are at one place at one time (they meet).
// Read-only: nothing here changes the project and nothing is kept.
//
// A character placed somewhere stays there while it waits (until it appears somewhere else, leaves the map, or for
// good after its last place) and is there only for the moment it arrives when it travels on at once (it then moves
// steadily to its next place, as on the map). Several places in a row at one place are one stay.
// What counts as one place: the nearest city (a placed city, as it is at that date) within `nearKm`, named as the
// city was called then; else two places that close to each other, named after the country holding the land there.
import type { World } from '../world-model/world.ts';
import { type Engine, type Waypoint, positionOnTrack } from '../temporal-engine/engine.ts';
import { type Instant, compare, NEG_INF } from '../core-time/index.ts';
import { angle, lonLatToVec } from '../geo-kernel/vec.ts';
import { isBaseEvent } from '../world-model/schema.ts';

/** A place as named at a date: a city, the land of a country, or a bare point (its degrees). */
export interface PlaceName {
  kind: 'city' | 'land' | 'point';
  /** The city or the country (null for a bare point). */
  id: string | null;
  name: string;
}

/** A stretch of time a character is at one place. Null from: from the beginning; null to: to the end. */
export interface Stay {
  space: string;
  lon: number;
  lat: number;
  from: Instant | null;
  to: Instant | null;
  place: PlaceName;
  /** The events whose placements put it there (none for placements made without an event). */
  events: string[];
}

export interface Journey {
  entity: string;
  /** Its stays in time order, on every map it is placed on. */
  stays: Stay[];
  /** (D649) Where it is off the map for a while (it left and comes back), in time order: from when it left to its return. */
  away: Array<{ from: Instant; to: Instant }>;
}

export interface Meeting {
  space: string;
  place: PlaceName;
  from: Instant | null;
  to: Instant | null;
  /** The characters there, in the order they were made. */
  who: string[];
}

export interface JourneyOptions {
  /** How near (km) counts as one place: to a city, or to each other (default 50). */
  nearKm?: number;
  /** The kinds of thing followed (default characters alone). */
  types?: string[];
}

const EARTH_KM = 6371;
const finite = (t: Instant): Instant | null => (Number.isFinite(t.day) ? t : null);
const lo = (t: Instant | null) => t ?? NEG_INF;
const hi = (t: Instant | null): Instant => t ?? { day: Infinity, ms: 0 };

const memo = new WeakMap<Engine, { key: string; journeys: Journey[] }>();

/**
 * Every character's journey (the engine's timeline), in the order they were made; characters never placed left out.
 * Read again only when the history, the maps or the things on them change.
 */
export function characterJourneys(world: World, engine: Engine, o: JourneyOptions = {}): Journey[] {
  const nearKm = o.nearKm ?? 50;
  const types = new Set(o.types ?? ['character']);
  const key = `${engine.revision}|${world.tableRevision('entity')}|${world.tableRevision('map_space')}|${world.tableRevision('layer')}|${world.all('map_space').map((m) => world.arrangement(m.id).revision).join(',')}|${nearKm}|${[...types].join(',')}`;
  const hit = memo.get(engine);
  if (hit && hit.key === key) return hit.journeys;
  const out = new Map<string, Stay[]>(), awayOf = new Map<string, Journey['away']>();
  for (const space of world.all('map_space')) {
    const radiusKm = space.radius_m ? space.radius_m / 1000 : EARTH_KM;
    const near = nearKm / radiusKm;
    const tracked = engine.trackedCharacters(space.id);
    const cities = tracked.filter((id) => world.get('entity', id)?.type_id === 'settlement').map((id) => ({ id, track: engine.characterTrack(space.id, id) }));
    const partitions = world.all('layer').filter((l) => l.space_id === space.id && l.kind === 'partition');
    // (The parcel under a place found once: travellers come back to the same places.)
    const parcels = new Map<string, number>();
    const parcelOf = (lon: number, lat: number, p: ReturnType<typeof lonLatToVec>): number => {
      const k = `${lon},${lat}`;
      let f = parcels.get(k);
      if (f === undefined) parcels.set(k, (f = world.arrangement(space.id).locate(p)));
      return f;
    };
    const placeAt = (lon: number, lat: number, t: Instant): PlaceName => {
      const p = lonLatToVec(lon, lat);
      let best: string | null = null, bestAng = Infinity;
      for (const c of cities) {
        const at = positionOnTrack(c.track, t);
        if (!at) continue;
        const a = angle(p, lonLatToVec(at.lon, at.lat));
        if (a <= near && a < bestAng) { best = c.id; bestAng = a; }
      }
      if (best) return { kind: 'city', id: best, name: engine.nameAt(best, t) ?? world.get('entity', best)!.name };
      for (const l of partitions) {
        const v = engine.valueAtPoint(space.id, l.id, p, t, parcelOf(lon, lat, p));
        const e = v ? world.get('entity', v) : undefined;
        if (e) return { kind: 'land', id: e.id, name: engine.nameAt(e.id, t) ?? e.name };
      }
      return { kind: 'point', id: null, name: degrees(lon, lat) };
    };
    for (const entity of tracked) {
      if (!types.has(world.get('entity', entity)?.type_id ?? '')) continue;
      const { stays, away } = staysOf(engine.characterTrack(space.id, entity), near);
      if (!stays.length) continue;
      if (away.length) awayOf.set(entity, [...(awayOf.get(entity) ?? []), ...away]);
      let l = out.get(entity);
      if (!l) out.set(entity, (l = []));
      for (const s of stays) {
        const t = s.from ?? s.to ?? NEG_INF;
        l.push({ space: space.id, lon: s.lon, lat: s.lat, from: s.from, to: s.to, place: placeAt(s.lon, s.lat, t), events: s.events });
      }
    }
  }
  const seq = (id: string) => world.get('entity', id)?.created_seq ?? 0;
  const journeys = [...out].sort((a, b) => seq(a[0]) - seq(b[0])).map(([entity, stays]) => ({
    entity, stays: stays.sort((a, b) => compare(lo(a.from), lo(b.from)) || compare(hi(a.to), hi(b.to))),
    away: (awayOf.get(entity) ?? []).sort((a, b) => compare(a.from, b.from)),
  }));
  memo.set(engine, { key, journeys });
  return journeys;
}

/**
 * A track's stays: where it waits, or the moment it arrives where it travels on at once; (D649) and where it is off the
 * map between two places (it left, and comes back).
 */
function staysOf(tr: Waypoint[], near: number): { stays: Array<{ lon: number; lat: number; from: Instant | null; to: Instant | null; events: string[] }>; away: Journey['away'] } {
  const out: Array<{ lon: number; lat: number; from: Instant | null; to: Instant | null; events: string[]; open: boolean }> = [];
  const away: Journey['away'] = [];
  let left: Instant | null = null;
  for (let i = 0; i < tr.length; i++) {
    const w = tr[i];
    if (w.off) { if (out.length && !left) left = w.t; continue; }
    if (left) { if (compare(left, w.t) < 0) away.push({ from: left, to: w.t }); left = null; }
    const next = tr[i + 1];
    const here = lonLatToVec(w.lon, w.lat);
    const same = next && !next.off && angle(here, lonLatToVec(next.lon, next.lat)) <= near;
    // Waiting here until the next placement, or there only as it arrives (travelling on at once).
    const waits = !next || next.off || next.arrive !== 'travel' || w.t.day === -Infinity || same;
    const to = !next ? null : waits ? finite(next.t) : finite(w.t);
    const ev = w.eventId && !isBaseEvent(w.eventId) ? [w.eventId] : [];
    const prev = out.at(-1);
    // Still at the same place (a placement close by while waiting there): one stay.
    if (prev && prev.open && angle(lonLatToVec(prev.lon, prev.lat), here) <= near && compare(hi(prev.to), lo(finite(w.t))) === 0) {
      prev.to = to;
      for (const e of ev) if (!prev.events.includes(e)) prev.events.push(e);
      prev.open = !!next && !next.off && same;
      continue;
    }
    out.push({ lon: w.lon, lat: w.lat, from: finite(w.t), to, events: ev, open: !!same });
  }
  return { stays: out.map(({ open: _open, ...s }) => s), away };
}

/** Where characters meet: at one place (the same city, or within `nearKm` of each other) at one time, in time order. */
export function journeyMeetings(world: World, journeys: Journey[], o: JourneyOptions = {}): Meeting[] {
  const nearKm = o.nearKm ?? 50;
  const all = journeys.flatMap((j) => j.stays.map((s) => ({ who: j.entity, s })));
  const samePlace = (a: Stay, b: Stay): boolean => {
    if (a.space !== b.space) return false;
    if (a.place.kind === 'city' || b.place.kind === 'city') return a.place.kind === b.place.kind && a.place.id === b.place.id;
    const space = world.get('map_space', a.space);
    const radiusKm = space?.radius_m ? space.radius_m / 1000 : EARTH_KM;
    return angle(lonLatToVec(a.lon, a.lat), lonLatToVec(b.lon, b.lat)) * radiusKm <= nearKm;
  };
  // Each two characters at one place at once; then those at one place at overlapping times gathered.
  type Pair = { from: Instant | null; to: Instant | null; a: { who: string; s: Stay }; b: { who: string; s: Stay } };
  const pairs: Pair[] = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (a.who === b.who || !samePlace(a.s, b.s)) continue;
    const from = compare(lo(a.s.from), lo(b.s.from)) >= 0 ? a.s.from : b.s.from;
    const to = compare(hi(a.s.to), hi(b.s.to)) <= 0 ? a.s.to : b.s.to;
    if (compare(lo(from), hi(to)) <= 0) pairs.push({ from, to, a, b });
  }
  pairs.sort((x, y) => compare(lo(x.from), lo(y.from)) || compare(hi(x.to), hi(y.to)));
  const seq = (id: string) => world.get('entity', id)?.created_seq ?? 0;
  const out: Array<Meeting & { stays: Stay[] }> = [];
  for (const p of pairs) {
    const m = out.find((g) => g.space === p.a.s.space && compare(lo(p.from), hi(g.to)) <= 0 && g.stays.some((s) => samePlace(s, p.a.s)));
    if (m) {
      if (compare(hi(p.to), hi(m.to)) > 0) m.to = p.to;
      for (const x of [p.a, p.b]) {
        if (!m.who.includes(x.who)) m.who.push(x.who);
        if (!m.stays.includes(x.s)) m.stays.push(x.s);
      }
    } else out.push({ space: p.a.s.space, place: p.a.s.place.kind === 'city' ? p.a.s.place : p.b.s.place, from: p.from, to: p.to, who: [p.a.who, p.b.who], stays: [p.a.s, p.b.s] });
  }
  return out.map(({ stays: _s, ...m }) => ({ ...m, who: m.who.sort((a, b) => seq(a) - seq(b)) }));
}

/** A bare point written in degrees: "49.4° E, 54.9° N". */
export function degrees(lon: number, lat: number): string {
  const r = (v: number) => Math.round(Math.abs(v) * 10) / 10;
  return `${r(lon)}° ${lon < 0 ? 'W' : 'E'}, ${r(lat)}° ${lat < 0 ? 'S' : 'N'}`;
}
