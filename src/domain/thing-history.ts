// What a thing's page tells of it (D656, D678), read from the project and never kept in it: where a country's land came from
// and where it went, the few moments that tell its story, who has held a place, the events a thing is in by chapter, who
// else is in them, and what some events did to the land.
import { compare, fromStore, NEG_INF, type Instant } from '../core-time/index.ts';
import type { World } from '../world-model/world.ts';
import { isBaseEvent, type EventRow } from '../world-model/schema.ts';
import { chapterTree, homeChapter } from './chapters.ts';
import { eventFacts } from './event-table.ts';
import type { LandChange, LandLedger, LandLine } from './land-ledger.ts';
import { takesPartOf } from './takes-part.ts';
import { angle, lonLatToVec, type Vec3 } from '../geo-kernel/vec.ts';
import { parseJSON, type Engine } from '../temporal-engine/engine.ts';

/** Land that came from one other holder, or went to one, over all of a country's history (null: nobody's, or left to nobody). */
export interface LandFlow { id: string | null; area: number; /** The first and the last time. */ from: Instant; to: Instant; times: number }

const flows = new WeakMap<LandLine, { came: LandFlow[]; went: LandFlow[] }>();
/** From whom a country's land came, and to whom it went, the most first (what the starting map gave it aside). */
export function flowsOf(l: LandLine): { came: LandFlow[]; went: LandFlow[] } {
  let out = flows.get(l);
  if (out) return out;
  const came = new Map<string, LandFlow>(), went = new Map<string, LandFlow>();
  const add = (all: Map<string, LandFlow>, id: string | null, area: number, c: LandChange) => {
    const f = all.get(id ?? '');
    if (!f) { all.set(id ?? '', { id, area, from: c.t, to: c.end, times: 1 }); return; }
    f.area += area; f.times++;
    if (compare(c.end, f.to) > 0) f.to = c.end;
  };
  for (const m of l.marks) {
    if (compare(m.t, NEG_INF) === 0) continue;
    for (const x of m.change.moves) { if (x.to === l.id) add(came, x.from, x.area, m.change); if (x.from === l.id) add(went, x.to, x.area, m.change); }
  }
  const most = (all: Map<string, LandFlow>) => [...all.values()].sort((a, b) => b.area - a.area);
  flows.set(l, (out = { came: most(came), went: most(went) }));
  return out;
}

/** A moment of a country's history, its land as it was from then on (`t` the beginning of time: from the first). */
export interface KeyMoment { t: Instant; area: number }
/**
 * The few moments that tell how a country's land went, at most `most`: the first and the last it holds land in, and between
 * them those that share what changed into even parts (a land that grows in one stroke has two; one that never changes, one).
 */
export function keyMoments(l: LandLine, most = 4): KeyMoment[] {
  const states: Array<KeyMoment & { sum: number; held: boolean }> = [];
  let sum = 0;
  for (const m of l.marks) {
    const first = compare(m.t, NEG_INF) === 0, last = states[states.length - 1], t = first ? NEG_INF : m.end;
    if (states.length) sum += m.gained + m.lost;
    const s = { t, area: m.area, sum, held: m.parcels > 0 };
    // (Several at one moment: as it was after the last of them.)
    if (last && compare(last.t, t) === 0) states[states.length - 1] = s; else states.push(s);
  }
  const held = states.filter((s) => s.held);
  if (held.length <= most) return held.map(({ t, area }) => ({ t, area }));
  const a = held[0].sum, b = held[held.length - 1].sum, out = [held[0]];
  for (let k = 1; k < most - 1; k++) {
    const want = a + ((b - a) * k) / (most - 1);
    const s = held.reduce((x, y) => (Math.abs(y.sum - want) < Math.abs(x.sum - want) ? y : x));
    if (!out.includes(s)) out.push(s);
  }
  if (!out.includes(held[held.length - 1])) out.push(held[held.length - 1]);
  return out.sort((x, y) => compare(x.t, y.t)).map(({ t, area }) => ({ t, area }));
}

/** Who held a parcel, from when to when (`from` null: from the beginning; `to` null: to the end), and the event it came with. */
export interface Holding { id: string | null; from: Instant | null; to: Instant | null; eventId: string | null }
const holdings = new WeakMap<LandLedger, Map<number, Holding[]>>();
/** Everyone who has held a parcel, in order; nobody first where it was nobody's at first. Empty: nobody ever held it. */
export function holdersAt(land: LandLedger, face: number): Holding[] {
  let all = holdings.get(land);
  if (!all) holdings.set(land, (all = new Map()));
  const had = all.get(face);
  if (had) return had;
  const out: Holding[] = [];
  for (const c of land.changes) {
    const m = c.moves.find((x) => x.faces.includes(face));
    if (!m) continue;
    const first = compare(c.t, NEG_INF) === 0;
    if (!out.length && !first) out.push({ id: null, from: null, to: c.t, eventId: null });
    else if (out.length) out[out.length - 1].to = c.t;
    out.push({ id: m.to, from: first ? null : c.t, to: null, eventId: first || isBaseEvent(c.eventId) ? null : c.eventId });
  }
  all.set(face, out);
  return out;
}

const casts = new WeakMap<World, { key: string; of: Map<string, Set<string>> }>();
/** Who is in each event: those its changes name, and those said to take part. */
export function castByEvent(world: World): Map<string, Set<string>> {
  const key = ['event', 'effect', 'feature', 'relation', 'entity'].map((t) => world.tableRevision(t as never)).join('|'), had = casts.get(world);
  if (had?.key === key) return had.of;
  const of = new Map<string, Set<string>>(), facts = eventFacts(world);
  for (const e of world.rows('event')) {
    if (isBaseEvent(e.id)) continue;
    const who = new Set((facts.get(e.id)?.involves ?? []).filter((id) => world.get('entity', id)));
    if (e.presentation.includes('takesPart')) for (const o of takesPartOf(e.presentation, world)) if ('entity' in o) who.add(o.entity);
    if (who.size) of.set(e.id, who);
  }
  casts.set(world, { key, of });
  return of;
}

const everyone = new WeakMap<Map<string, Set<string>>, { land: LandLedger | null; of: Map<string, Set<string>> }>();
/** Everyone in each event (D681): those its changes name, those said to take part, and those whose land it changed. */
export function everyoneIn(world: World, land: LandLedger | null): ReadonlyMap<string, ReadonlySet<string>> {
  const cast = castByEvent(world), had = everyone.get(cast);
  if (had && had.land === land) return had.of;
  const of = new Map([...cast].map(([id, who]) => [id, new Set(who)]));
  for (const c of land?.changes ?? []) {
    if (isBaseEvent(c.eventId)) continue;
    let who = of.get(c.eventId);
    if (!who) of.set(c.eventId, (who = new Set()));
    for (const m of c.moves) { if (m.from) who.add(m.from); if (m.to) who.add(m.to); }
  }
  everyone.set(cast, { land, of });
  return of;
}

const landed = new WeakMap<LandLedger, Map<string, LandChange[]>>();
/** What an event changed of the land, moment by moment. */
export function landOfEvent(land: LandLedger | null, eventId: string): LandChange[] {
  if (!land) return [];
  let all = landed.get(land);
  if (!all) {
    landed.set(land, (all = new Map()));
    for (const c of land.changes) { const l = all.get(c.eventId); if (l) l.push(c); else all.set(c.eventId, [c]); }
  }
  return all.get(eventId) ?? [];
}

/** The events a thing is in, as given (in order of time): those that name it, those it takes part in, those that changed its land. */
export function eventsWith(world: World, land: LandLedger | null, events: readonly EventRow[], id: string): EventRow[] {
  const cast = castByEvent(world), its = new Set((land?.lines.get(id)?.marks ?? []).map((m) => m.change.eventId));
  return events.filter((e) => its.has(e.id) || cast.get(e.id)?.has(id));
}

/** Who is in some events, and in how many of them, the most first (`but`: left out). Those who lost land in one are in it. */
export function whoIsIn(world: World, land: LandLedger | null, events: readonly EventRow[], but?: string): Array<{ id: string; n: number }> {
  const cast = castByEvent(world), n = new Map<string, number>();
  for (const e of events) {
    const who = new Set(cast.get(e.id));
    for (const c of landOfEvent(land, e.id)) for (const m of c.moves) { if (m.from) who.add(m.from); if (m.to) who.add(m.to); }
    for (const id of who) if (id !== but && world.get('entity', id)) n.set(id, (n.get(id) ?? 0) + 1);
  }
  const name = (id: string) => world.get('entity', id)!.name;
  return [...n].map(([id, k]) => ({ id, n: k })).sort((a, b) => b.n - a.n || name(a.id).localeCompare(name(b.id)));
}

/** Events by the chapter that is their home, in the story's order; those in none last (null). */
export function byChapter(world: World, events: readonly EventRow[]): Array<{ chapter: string | null; events: EventRow[] }> {
  const all = new Map<string | null, EventRow[]>();
  for (const e of events) { const h = homeChapter(world, e.id), l = all.get(h); if (l) l.push(e); else all.set(h, [e]); }
  return [...chapterTree(world).map((n) => n.id as string | null), null].flatMap((c) => (all.has(c) ? [{ chapter: c, events: all.get(c)! }] : []));
}

/** What some events did to the land: how much each country gained and lost in them all, the most first. */
export function landChangedIn(land: LandLedger, events: readonly EventRow[]): Array<{ id: string; gained: number; lost: number }> {
  const all = new Map<string, { id: string; gained: number; lost: number }>();
  const of = (id: string) => { let x = all.get(id); if (!x) all.set(id, (x = { id, gained: 0, lost: 0 })); return x; };
  for (const e of events) for (const c of landOfEvent(land, e.id)) for (const m of c.moves) { if (m.to) of(m.to).gained += m.area; if (m.from) of(m.from).lost += m.area; }
  return [...all.values()].sort((a, b) => b.gained + b.lost - (a.gained + a.lost));
}

/** When an event begins and ends (one without an end: null). */
export const eventDates = (e: Pick<EventRow, 'start_day' | 'start_ms' | 'end_day' | 'end_ms'>): { start: Instant; end: Instant | null } => ({ start: fromStore(e.start_day, e.start_ms), end: e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : null });

/** What an event put on a map: where people and cities were placed, and the areas, lines and points drawn (some of their points). */
export interface EventSpots { event: string; at: Vec3[] }
const spotted = new WeakMap<World, { key: string; list: EventSpots[] }>();
export function eventSpots(world: World, engine: Engine, spaceId: string): EventSpots[] {
  const key = `${engine.branch}|${engine.revision}|${spaceId}`, had = spotted.get(world);
  if (had?.key === key) return had.list;
  const of = new Map<string, Vec3[]>(), add = (event: string, lon: number, lat: number) => { const l = of.get(event); if (l) l.push(lonLatToVec(lon, lat)); else of.set(event, [lonLatToVec(lon, lat)]); };
  for (const f of world.rows('effect')) {
    if ((f.kind !== 'place' && f.kind !== 'shape') || !f.event_id || isBaseEvent(f.event_id) || (f.space_id && f.space_id !== spaceId)) continue;
    const i = parseJSON<{ lon?: number; lat?: number; feature?: string }>(f.intent, {});
    if (f.kind === 'place') { if (typeof i.lon === 'number' && typeof i.lat === 'number') add(f.event_id, i.lon, i.lat); continue; }
    if (!i.feature) continue;
    // (Some forty points of each shape: near it is near one of them.)
    for (const st of engine.featureHistory(i.feature)) if (st.effectId === f.id) for (const p of st.parts ?? []) for (let k = 0, step = Math.max(2, 2 * Math.ceil(p.length / 80)); k + 1 < p.length; k += step) add(f.event_id, p[k], p[k + 1]);
  }
  const list = [...of].map(([event, at]) => ({ event, at }));
  spotted.set(world, { key, list });
  return list;
}
/** The events that put something within so far of a place (an angle), the nearest first. */
export function eventsNear(spots: readonly EventSpots[], place: Vec3, within: number): string[] {
  const out: Array<{ event: string; far: number }> = [];
  for (const s of spots) { let far = Infinity; for (const p of s.at) far = Math.min(far, angle(place, p)); if (far <= within) out.push({ event: s.event, far }); }
  return out.sort((a, b) => a.far - b.far).map((x) => x.event);
}
