// What the pages in Properties tell that has to be worked out from the map (D678), kept until it changes: where a country lies
// at its largest, where some events change the map, the camera of a small picture, what is near a place.
import { addMs, compare, fromStore, instant, NEG_INF, type Instant } from '../core-time/index.ts';
import { chapterSettings, inChapter } from '../domain/chapters.ts';
import type { LandLine } from '../domain/land-ledger.ts';
import { eventDates, eventSpots, eventsNear, landOfEvent } from '../domain/thing-history.ts';
import { flatOf, radiusOf } from '../domain/flat.ts';
import { angle, lonLatToVec, type Vec3 } from '../geo-kernel/vec.ts';
import { lonLatToScreen, makeView, type Camera } from '../render-engine/camera.ts';
import { hasDate, isBaseEvent, type EventRow } from '../world-model/schema.ts';
import { boxInView, cameraOn, eventsBox, facesBox, type PlaceBox } from './event-places.ts';
import { eventsHere } from './events-here.ts';
import { landNow } from './land.ts';
import type { PictureOf } from './map-pictures.tsx';
import { store } from './store.ts';

const frames = new WeakMap<LandLine, { box: PlaceBox | null }>();
/** Where a country lies when it holds the most. */
export function landFrame(l: LandLine): PlaceBox | null {
  let had = frames.get(l);
  if (had) return had.box;
  const top = l.marks.findIndex((m) => m.area >= l.most), held = new Set<number>();
  for (const m of l.marks.slice(0, top + 1)) {
    for (const x of m.change.moves) if (x.from === l.id) for (const f of x.faces) held.delete(f);
    for (const x of m.change.moves) if (x.to === l.id) for (const f of x.faces) held.add(f);
  }
  frames.set(l, (had = { box: facesBox(store.world!, store.spaceId, [...held]) }));
  return had.box;
}

const places = new Map<string, { space: string; box: PlaceBox | null }>();
let placesOf = '';
/** The map some events change the most of, and where on it (`of`: what they are the events of). */
export function eventsFrame(of: string, ids: string[]): { space: string; box: PlaceBox | null } {
  const w = store.world!, e = store.engine!, key = `${w.serial}|${e.branch}|${e.revision}`, k = `${of}|${ids.length}`;
  if (placesOf !== key) { places.clear(); placesOf = key; }
  let out = places.get(k);
  if (!out) {
    const want = new Set(ids), n = new Map<string, number>();
    for (const f of w.rows('effect')) if (f.space_id && want.has(f.event_id)) n.set(f.space_id, (n.get(f.space_id) ?? 0) + 1);
    const space = [...n].sort((a, b) => b[1] - a[1] || Number(b[0] === store.spaceId) - Number(a[0] === store.spaceId))[0]?.[0] ?? store.spaceId;
    places.set(k, (out = { space, box: w.get('map_space', space)?.kind === 'space' ? null : eventsBox(w, e, ids, space) }));
  }
  return out;
}

/** The events of a chapter on the timeline viewed that have a date, in order of time. */
export const chapterEvents = (id: string): EventRow[] => { const w = store.world; return w ? eventsHere().filter((e) => inChapter(w, e.id, id)) : []; };
/** What a chapter's cover shows: the map kept for it, else its events' at their end; null: nothing. */
export function coverOf(id: string, events: readonly EventRow[], w: number, h: number): { pic: Exclude<PictureOf, { shot: string }>; own: boolean; box: PlaceBox | null } | null {
  const world = store.world!, row = world.get('event_group', id), own = row ? chapterSettings(row).cover : undefined, { space, box } = eventsFrame(`chapter:${id}`, events.map((e) => e.id));
  if (own && world.get('map_space', own.space)) return { pic: { space: own.space, t: instant(own.day, own.ms), branch: store.branch, camera: own.camera as unknown as Camera }, own: true, box };
  const dated = events.filter(hasDate), last = dated.length ? roundEvent(dated.reduce((a, b) => (compare(eventDates(b).end ?? eventDates(b).start, eventDates(a).end ?? eventDates(a).start) > 0 ? b : a)).id) : null;
  return last && world.get('map_space', space) ? { pic: { space, t: last.after, branch: store.branch, ...cameraFor(space, box, w, h) }, own: false, box } : null;
}

/** What a small picture `w` by `h` of a map shows: a box with some room round it, or, on a map that cannot be aimed so, the map as it was last seen. */
export function cameraFor(space: string, box: PlaceBox | null, w: number, h: number): { camera: Camera; fit?: boolean } {
  const { meridian: _held, ...seen } = store.seenCamera(space), at = box ? cameraOn(seen, box, w, h, 0.82) : null;
  return at ? { camera: at, fit: true } : { camera: seen };
}

/** Whether any of some points is in a picture `w` by `h` taken with a camera. */
export function facesSeen(camera: Camera, at: ReadonlyArray<readonly [number, number] | undefined>, w: number, h: number): boolean {
  const view = makeView(camera, w, h);
  return at.some((p) => { const q = p && lonLatToScreen(view, p[0], p[1]); return !!q && q[0] >= 0 && q[1] >= 0 && q[0] <= w && q[1] <= h; });
}

/** To a moment of the map, its place in view (another map is opened first). */
export function goToMoment(t: Instant | null, box: PlaceBox | null, space = store.spaceId): void {
  if (space !== store.spaceId) store.openMap(space);
  if (t) store.setTime(t);
  if (!box || boxInView(store.camera, box, store.mapSize[0], store.mapSize[1])) return;
  const cam = cameraOn(store.camera, box, store.mapSize[0], store.mapSize[1], 0.75);
  if (cam) store.setCamera(cam);
}

/** The first dated moment of a history: where "from the beginning" is gone to. */
export function firstMoment(): Instant {
  const first = landNow()?.changes.find((c) => compare(c.t, NEG_INF) > 0);
  return first ? addMs(first.t, -1) : store.time;
}
/** The moments just before an event and just after it is over (all its changes done). */
export function roundEvent(id: string): { before: Instant; after: Instant } | null {
  const e = store.world?.get('event', id);
  if (!e || isBaseEvent(id) || !hasDate(e)) return null;
  const start = fromStore(e.start_day, e.start_ms);
  let after = e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : start;
  for (const c of landOfEvent(landNow(), id)) if (compare(c.end, after) > 0) after = c.end;
  return { before: addMs(start, -1), after };
}

/** How far from a place is still near it: some 280 km on the Earth, a small part of a town's map. */
export function nearAngle(): number {
  const sp = store.world?.get('map_space', store.spaceId), f = sp?.kind === 'plane' ? flatOf(sp) : null;
  return f ? (0.06 * Math.max(f.width, f.height)) / radiusOf(sp) : (2.5 * Math.PI) / 180;
}
/** The cities near a place at the date viewed, the nearest first, and how far (metres). */
export function citiesNear(p: Vec3): Array<{ id: string; far: number }> {
  const w = store.world, sp = w?.get('map_space', store.spaceId);
  if (!w || !store.engine || !sp || sp.kind === 'space') return [];
  const within = nearAngle();
  return store.engine.charactersAt(store.spaceId, store.time).filter((c) => w.get('entity', c.entity)?.type_id === 'settlement').map((c) => ({ id: c.entity, far: angle(p, lonLatToVec(c.lon, c.lat)) })).filter((c) => c.far <= within).sort((a, b) => a.far - b.far).map((c) => ({ id: c.id, far: c.far * (sp.radius_m ?? 6371000) }));
}
/** The events that put something near a place, the nearest first. */
export const eventsNearHere = (p: Vec3): string[] => (store.world && store.engine ? eventsNear(eventSpots(store.world, store.engine, store.spaceId), p, nearAngle()) : []);
