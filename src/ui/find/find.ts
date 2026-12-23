// What is being looked for (D656, D681): what the Find window asks, what it found, and going through that one by one from the
// bar at the top. Kept while the project is open; the lists the user keeps are the project's own (domain/find.ts).
import { useSyncExternalStore } from 'react';
import { compare, fromApproxYear, fromStore, NEG_INF, type Instant } from '../../core-time/index.ts';
import { chapterFacts, inChapter } from '../../domain/chapters.ts';
import { asks as isAsked, find, foundOf, narrows, plainAsk, type Ask, type Found, type FoundKind } from '../../domain/find.ts';
import { looseEnds, openEnds, type LooseEnd } from '../../domain/loose.ts';
import type { LandLedger } from '../../domain/land-ledger.ts';
import { eventSpots, eventsNear } from '../../domain/thing-history.ts';
import { period, periods, periodThere } from '../../domain/periods.ts';
import { savedView } from '../../domain/views.ts';
import { lonLatToVec, angle } from '../../geo-kernel/vec.ts';
import type { World } from '../../world-model/world.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterToShow } from '../chapter.ts';
import { goToResult, showOnMap } from '../go-there.ts';
import { timesOf, workLog } from '../diary.ts';
import { boxInView, eventsBox, landBox } from '../event-places.ts';
import { allHere, eventsHere } from '../events-here.ts';
import type { InView } from '../in-view.ts';
import { landNow } from '../land.ts';
import { chapterEvents, eventsFrame, goToMoment, nearAngle } from '../page-facts.ts';
import { planning } from '../plan/turn.ts';
import { openView } from '../saved-views.ts';
import { openChart } from '../charts/charts.ts';
import { openShot } from '../shot-actions.ts';
import { store, type Selection } from '../store.ts';
import { openThing } from '../things.ts';
import { spanRead } from '../time/span.ts';

export type At = { kind: FoundKind; id: string };
/** What was found and is gone through: the list as it stood when one of it was chosen. */
export interface Run { list: readonly At[]; at: number; ask: Ask; says: string }

/** The window open: what it asks as it opens (`n`: a new number each time it is asked something from outside). */
export interface Finding { ask: Ask; n: number }

/** (One for each side of the window: what is left open in Work waits there, out of sight in Plan.) */
let finding: { work: Finding | null; plan: Finding | null } = { work: null, plan: null }, run: Run | null = null, asks: Ask[] = [], of: string | null = null, count = 0;
const listeners = new Set<() => void>(), tell = () => { for (const f of listeners) f(); };
const hear = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
/** (Another project: nothing is asked of it yet.) */
function mine(): void { if (of !== store.projectId) { of = store.projectId; finding = { work: null, plan: null }; run = null; asks = []; } }
const side = (): 'work' | 'plan' => (planning() ? 'plan' : 'work');

/** The Find window, asking this; else what is being gone through, if anything is. */
export function openFind(a?: Ask): void {
  mine();
  if (!store.world || store.onStarMap) return;
  finding = { ...finding, [side()]: { ask: a ?? run?.ask ?? {}, n: ++count } };
  tell();
}
export function closeFind(a?: Ask): void { mine(); if (a) rememberAsk(a); finding = { ...finding, [side()]: null }; tell(); }
export function useFinding(): typeof finding { return useSyncExternalStore(hear, () => { mine(); return finding; }); }
export function useRun(): Run | null { return useSyncExternalStore(hear, () => { mine(); return run; }); }
export function endRun(): void { run = null; tell(); }

// ---- finding

/** Whether a thing is still there. */
export function isThere(w: World, x: At): boolean {
  if (x.kind === 'view') return !!savedView(w, x.id);
  if (x.kind === 'period') return periodThere(w, x.id);
  return !!w.get(x.kind === 'chapter' ? 'event_group' : x.kind === 'shot' ? 'sequence' : x.kind === 'chart' ? 'story' : x.kind === 'map' ? 'map_space' : x.kind, x.id);
}
/** What is asked under "When", as two moments (null: not understood). (D687) A period's name is one too: a list kept so follows it. */
export function whenRead(text: string | undefined): { from: Instant; to: Instant } | null {
  const said = text?.trim().toLowerCase(), named = said && store.world ? periods(store.world).find((p) => p.name.toLowerCase() === said) : undefined;
  if (named) return { from: named.start, to: named.end };
  const y = said ? spanRead(text!, calendarNow()) : null;
  return y && { from: fromApproxYear(y.start), to: fromApproxYear(y.end) };
}
/** Where a city or a person stands on the map viewed: at the date viewed, else at first. */
export function placeOf(id: string): { lon: number; lat: number; t: Instant | null } | null {
  const e = store.engine;
  if (!e || !store.spaceId) return null;
  const now = e.charactersAt(store.spaceId, store.time).find((c) => c.entity === id);
  if (now) return { lon: now.lon, lat: now.lat, t: null };
  const first = e.characterTrack(store.spaceId, id).find((x) => !x.off);
  return first ? { lon: first.lon, lat: first.lat, t: first.t } : null;
}
/** The cities and people, the areas and the events near a city. */
function nearTo(id: string): (kind: FoundKind, id: string) => boolean {
  const p = placeOf(id), w = store.world!, e = store.engine;
  if (!p || !e) return () => false;
  const at = lonLatToVec(p.lon, p.lat), within = nearAngle(), events = new Set(eventsNear(eventSpots(w, e, store.spaceId), at, within));
  const near = (lon: number, lat: number) => angle(at, lonLatToVec(lon, lat)) <= within;
  return (kind, x) => {
    if (kind === 'event') return events.has(x);
    if (kind === 'entity') { const q = placeOf(x); return !!q && near(q.lon, q.lat); }
    if (kind === 'feature') { const f = w.get('feature', x); return !!f && w.get('layer', f.layer_id)?.space_id === store.spaceId && e.featureHistory(x).some((s) => s.parts?.some((l) => { for (let i = 0; i + 1 < l.length; i += 2) if (near(l[i], l[i + 1])) return true; return false; })); }
    return false;
  };
}
/** Everything loose in the project, worked out again only when it changes. */
let ends: { key: string; of: ReturnType<typeof looseEnds> } | null = null;
export function looseNow(): ReturnType<typeof looseEnds> {
  const w = store.world!, land = landNow(), key = `${w.serial}|${w.revision}|${store.branch}|${store.spaceId}|${land?.changes.length ?? -1}`;
  if (ends?.key !== key) ends = { key, of: looseEnds(w, allHere(), land, w.arrangements.has(store.spaceId) ? w.arrangement(store.spaceId) : null) };
  return ends.of;
}
/** (Those left as they are too: the window shows them on their own.) */
export const looseOpen = (kind: keyof ReturnType<typeof looseEnds>): LooseEnd[] => openEnds(store.world!, looseNow()[kind]);

/** All that answers (`view`: what is in view on the map, where that is asked for). */
export function findNow(a: Ask, land: LandLedger | null, view: InView | null): Found[] {
  const w = store.world;
  if (!w) return [];
  const where = !a.where ? undefined : a.where === 'view'
    ? (kind: FoundKind, id: string) => !!view && (kind === 'event' ? view.event(id) : kind === 'entity' ? view.countries.has(id) || view.entities.has(id) : kind === 'feature' ? view.features.has(id) : kind === 'chapter' && chapterEvents(id).some((e) => view.event(e.id)))
    : nearTo(a.where.near);
  const open = a.loose ? new Set(looseOpen(a.loose).map((l) => `${l.on}:${l.id}`)) : null;
  return find({
    world: w, engine: store.engine, events: allHere(), land, when: whenRead(a.when), where, now: Date.now(),
    changed: (kind, id) => (kind === 'view' ? savedView(w, id)?.made ?? null : kind === 'relation' || kind === 'layer' || kind === 'chart' ? null : timesOf(kind, id)?.changed.at ?? null),
    loose: open ? (kind, id) => open.has(`${kind}:${id}`) : undefined,
  }, a);
}
/** With nothing asked: what was opened last, then what was changed last. */
export function lastSeen(most: number): { opened: Found[]; changed: Found[] } {
  const w = store.world!, had = new Set<string>(), events = allHere(), listed = new Set(events.map((e) => e.id)), out = { opened: [] as Found[], changed: [] as Found[] };
  const add = (to: Found[], x: At) => { const k = `${x.kind}:${x.id}`; if (to.length >= most || had.has(k) || !isThere(w, x) || (x.kind === 'event' && !listed.has(x.id))) return; had.add(k); const f = foundOf(w, events, x.kind, x.id); if (f) to.push(f); };
  for (const s of store.trail.recent()) if (s.selection && 'id' in s.selection && (s.selection.kind === 'event' || s.selection.kind === 'entity' || s.selection.kind === 'chapter' || s.selection.kind === 'period' || s.selection.kind === 'feature')) add(out.opened, { kind: s.selection.kind, id: s.selection.id });
  const steps = workLog().steps;
  for (let i = steps.length - 1; i >= 0 && out.changed.length < most; i--) if (!steps[i].undone) for (const t of steps[i].touches) if (t.how !== '.' && t.how !== '-') add(out.changed, t);
  return out;
}
/** What the answers hang on beside what is asked. */
export const answersKey = (land: LandLedger | null, view: InView | null): string => { const w = store.world; return w ? `${w.serial}|${w.revision}|${store.branch}|${store.spaceId}|${land?.changes.length ?? -1}|${workLog().version}|${view?.key ?? ''}` : ''; };

// ---- going there

/** To a thing found: chosen, and the map and the date brought to it where it is not in view already. */
export function goThere(x: At): void {
  const s = store, w = s.world!, e = s.engine;
  if (x.kind === 'shot') { openShot(x.id); return; }
  if (x.kind === 'chart') { openChart(x.id); return; }
  if (x.kind === 'view') { openView(x.id); return; }
  // (In Presentation what is found stays there: the shot's frame goes to it, or it is chosen.)
  if (s.mode === 'present' && x.kind !== 'map') { if (x.kind === 'chapter' || x.kind === 'period') s.set({ selection: { kind: x.kind, id: x.id }, multi: null }); else goToResult({ kind: x.kind, id: x.id }); return; }
  if (x.kind === 'period') {
    const p = period(w, x.id)!, inIt = compare(s.time, p.start) >= 0 && compare(s.time, p.end) <= 0;
    s.set({ selection: { kind: 'period', id: x.id }, multi: null });
    if (!inIt) s.setTime(p.start);
    s.fitTimelineTo(p.start, p.end);
    s.openPanel('properties');
    return;
  }
  if (x.kind === 'chapter') {
    const f = chapterFacts(w, eventsHere()).get(x.id), at = eventsFrame(`chapter:${x.id}`, eventsHere().filter((v) => inChapter(w, v.id, x.id)).map((v) => v.id)), inIt = f?.from && f.to && compare(s.time, f.from) >= 0 && compare(s.time, f.to) <= 0;
    s.set({ selection: { kind: 'chapter', id: x.id }, multi: null });
    if (f?.from) goToMoment(inIt ? null : f.from, at.box, at.space);
    s.openPanel('properties');
    return;
  }
  if (x.kind === 'event') {
    const ev = w.get('event', x.id)!, at = e ? eventsFrame(`event:${x.id}`, [x.id]) : { space: s.spaceId, box: null };
    if (at.space !== s.spaceId && w.get('map_space', at.space)) s.openMap(at.space);
    s.set({ selection: { kind: 'event', id: x.id }, multi: null });
    chapterToShow(x.id);
    goToMoment(fromStore(ev.start_day, ev.start_ms), at.box ?? (e ? eventsBox(w, e, [x.id], s.spaceId) : null), at.space);
    return;
  }
  const ent = x.kind === 'entity' ? w.get('entity', x.id) : undefined;
  if (ent && (ent.type_id === 'polity' || ent.type_id === 'faction')) {
    const box = e && s.layerId && w.arrangements.has(s.spaceId) ? landBox(w, e, s.spaceId, s.layerId, s.time, new Set([x.id])) : null;
    if (box && boxInView(s.camera, box, s.mapSize[0], s.mapSize[1])) s.set({ selection: { kind: 'entity', id: x.id }, multi: null }); else showOnMap('entity', x.id);
    return;
  }
  goToResult({ kind: x.kind, id: x.id });
}
/** What of it has a page of its own in Properties. */
export function pageOf(x: At): Selection | null {
  if (x.kind === 'event' || x.kind === 'entity' || x.kind === 'chapter' || x.kind === 'period' || x.kind === 'feature') return { kind: x.kind, id: x.id };
  const r = x.kind === 'relation' ? store.world!.get('relation', x.id) : undefined;
  return r ? { kind: 'entity', id: r.a } : null;
}
export const onlyItsPage = (x: At): void => { const p = pageOf(x); if (p) openThing(p); };

/** What one was looking at, offered back in a note when going to something has moved it. */
export function andBack(go: () => void): void {
  const s = store, was = { time: s.time, camera: s.camera, spaceId: s.spaceId, layerId: s.layerId, selection: s.selection, page: s.pageNow() };
  go();
  setTimeout(() => {
    const at = store.camera, moved = store.time.day !== was.time.day || store.time.ms !== was.time.ms || store.spaceId !== was.spaceId || at.lon !== was.camera.lon || at.lat !== was.camera.lat || at.zoom !== was.camera.zoom;
    if (!moved || store.pageNow() !== was.page) return;
    store.toast('Brought to what was found.', 'info', { label: 'Back', run: () => {
      if (store.world?.get('map_space', was.spaceId)) store.set({ spaceId: was.spaceId, layerId: was.layerId });
      store.set({ selection: was.selection });
      store.setTime(was.time);
      store.setCamera(was.camera);
    } });
  }, 0);
}

/** One of what was found chosen: gone to, the others kept to go on to from the bar. */
export function choose(list: readonly At[], at: number, ask: Ask, says: string): void {
  run = list.length > 1 ? { list, at, ask, says } : null;
  tell();
  andBack(() => goThere(list[at]));
}
/** To the next (1) or the one before (-1) of what was found, over those gone since; round at the ends. */
export function stepRun(by: 1 | -1): boolean {
  mine();
  const r = run, w = store.world;
  if (!r || !w) return false;
  for (let n = 1, i = r.at; n <= r.list.length; n++) {
    i = (i + by + r.list.length) % r.list.length;
    if (!isThere(w, r.list[i])) continue;
    run = { ...r, at: i };
    tell();
    goThere(r.list[i]);
    return true;
  }
  return false;
}

// ---- the last searches: the words kept on this computer (shell-94), those narrowed too while the project is open

const RECENT_KEY = 'mapmaker.recentSearches', FEW = 5;
const wordsKept = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, FEW) : []; } catch { return []; } };
export function recentAsks(): Ask[] { mine(); return [...asks, ...wordsKept().map((words): Ask => ({ words })).filter((a) => !asks.some((b) => sameAsk(a, b)))].slice(0, FEW); }
function rememberAsk(a: Ask): void {
  const said = plainAsk(a);
  if (!isAsked(said)) return;
  asks = [said, ...asks.filter((x) => !sameAsk(x, said))].slice(0, FEW);
  if (said.words && !narrows(said)) try { localStorage.setItem(RECENT_KEY, JSON.stringify([said.words, ...wordsKept().filter((x) => x !== said.words)].slice(0, FEW))); } catch { /* (storage may be unavailable) */ }
}

/** Whether two asks are the same. */
export const sameAsk = (a: Ask, b: Ask): boolean => { const k = (x: Ask) => JSON.stringify(Object.entries(plainAsk(x)).sort(([p], [q]) => (p < q ? -1 : 1))); return k(a) === k(b); };
/** When a thing began to be there, for a picture of it: never before all time. */
export const dated = (t: Instant | null | undefined): Instant | null => (t && compare(t, NEG_INF) > 0 ? t : null);
