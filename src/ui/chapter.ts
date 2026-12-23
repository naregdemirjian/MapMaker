// The chapter the user is in (D656, D673): one for the whole window, in every room. The lists, the timeline and the
// span of years narrow to it, and a new event goes into it; the crumb beside the project's name says it. Entering
// brings the date and the map into the chapter when they lie outside it (where the user last was in it, else its
// start), and leaves them alone when they do not.
import { store } from './store.ts';
import { yearsToFit } from './timeline/rows.ts';
import { eventsHere } from './events-here.ts';
import { boxInView, cameraOn, eventsBox } from './event-places.ts';
import { chapterNode, chapterSpan, chapterWithin, homeChapter, inChapter, UNSORTED } from '../domain/chapters.ts';
import * as cmd from '../domain/commands.ts';
import { compare, fromJSONValue, toApproxYear, toJSONValue, type Instant } from '../core-time/index.ts';
import type { Camera } from '../render-engine/camera.ts';

/** Where the user was in a chapter: its map, date, camera there, and the years its timeline showed (null: all of its own). */
export interface ChapterPlace { space: string; time: unknown; camera: Camera; years: { start: number; end: number } | null }

/** The chapter or theme entered (`UNSORTED`: the events in none), or null: the whole story. */
export function chapterNow(): string | null {
  const id = store.chapter, w = store.world;
  return id && w && (id === UNSORTED || chapterNode(w, id)) ? id : null;
}

/** The chapters whose events are shown (null: every event): those chosen by hand, narrowed to the one entered. */
export function eventFilterSet(): Set<string> | null {
  const now = chapterNow(), own = store.eventFilter ? new Set(store.eventFilter) : null;
  if (!now) return own;
  const in_ = now === UNSORTED ? [UNSORTED] : [...chapterWithin(store.world!, now)];
  // (One that was hidden and is entered shows all the same: it is what was asked for last.)
  const both = own ? in_.filter((g) => own.has(g)) : in_;
  return new Set(both.length ? both : in_);
}
/** What the events shown depend on, for whatever is kept until it changes. */
export const filterKey = (): string => `${store.eventFilter?.join(',') ?? '*'}/${chapterNow() ?? ''}`;

/** Whether an event is in the chapter entered (always, in the whole story), whatever is hidden by hand. */
export const inChapterNow = (eventId: string): boolean => { const id = chapterNow(); return !id || inChapter(store.world!, eventId, id); };

/** The chapters a new event goes into: the one entered, else those shown where only some are (so that it is seen). */
export function newEventChapters(): string[] {
  const w = store.world, now = chapterNow();
  if (!w) return [];
  if (now) return now === UNSORTED ? [] : [now];
  return (store.eventFilter ?? []).filter((g) => g !== UNSORTED && !!w.get('event_group', g));
}

export const chapterName = (id: string | null): string => !id ? 'Whole story' : id === UNSORTED ? 'Unsorted' : store.world?.get('event_group', id)?.name ?? '';

/** The years of a chapter among the events of the timeline viewed. */
export const spanNow = (id: string) => (store.world ? chapterSpan(store.world, id, eventsHere()) : null);

/** Its years on the timeline, with a little room at both ends. */
const yearsOf = (span: { from: Instant; to: Instant }): { start: number; end: number } => yearsToFit(toApproxYear(span.from), toApproxYear(span.to), span.from.ms !== 0 || span.to.ms !== 0);
/** Whether the years in view are those last fitted: all of the chapter's, or of the story's (D685). */
export const fitted = (): boolean => store.isFitted();

/** Go into a chapter, a theme or Unsorted; null: back to the whole story, the date and the map as they are. */
export function enterChapter(id: string | null): void {
  const s = store, w = s.world;
  if (!w || (id && id !== UNSORTED && !chapterNode(w, id))) return;
  const was = chapterNow();
  if (was === id) { if (s.chapter !== id) s.set({ chapter: id }); return; }
  const places = { ...s.chapterPlaces, [was ?? '']: { space: s.spaceId, time: toJSONValue(s.time), camera: s.camera, years: fitted() ? null : s.timeline } satisfies ChapterPlace };
  if (!id) {
    // (Back to the years they were; all of the story, if that is what was seen.)
    s.set({ chapter: null, chapterPlaces: places, ...(places['']?.years ? { timeline: places[''].years } : {}) });
    if (!places['']?.years) { s.fitTimeline(); s.notify(); }
    return;
  }
  const span = spanNow(id), kept = places[id], mine = eventsHere().filter((e) => inChapter(w, e.id, id));
  s.set({ chapter: id, chapterPlaces: places, ...(kept?.years ? { timeline: kept.years } : {}) });
  if (!kept?.years && span) s.showFitted(yearsOf(span));
  // (In its years already: what is looked at stays.)
  if (!span || (compare(s.time, span.from) >= 0 && compare(s.time, span.to) <= 0)) return;
  if (kept && w.get('map_space', kept.space)) {
    const t = fromJSONValue(kept.time as Parameters<typeof fromJSONValue>[0]);
    if (compare(t, span.from) >= 0 && compare(t, span.to) <= 0) { s.openMap(kept.space); s.setCamera(kept.camera); s.setTime(t); return; }
  }
  s.setTime(span.from);
  const box = s.engine ? eventsBox(w, s.engine, mine.map((e) => e.id), s.spaceId) : null;
  if (!box || boxInView(s.camera, box, s.mapSize[0], s.mapSize[1])) return;
  const cam = cameraOn(s.camera, box, s.mapSize[0], s.mapSize[1], 0.85);
  if (cam) s.setCamera(cam);
}

/** The timeline's years brought to the chapter's own. */
export function fitChapter(id: string): void { const span = spanNow(id); if (span) { if (id === chapterNow()) store.showFitted(yearsOf(span)); else store.set({ timeline: yearsOf(span) }); } }

/** The years "Fit" brings: the chapter's entered, and from there (or in the whole story) the whole history's. */
export function fitYears(): void {
  const id = chapterNow(), span = id ? spanNow(id) : null, to = span ? yearsOf(span) : null, now = store.timeline;
  if (to && !(Math.abs(now.start - to.start) < 0.01 && Math.abs(now.end - to.end) < 0.01)) { store.showFitted(to); return; }
  store.fitTimeline(); store.notify();
}
/** What it brings, in words. */
export const fitWords = (): string => (chapterNow() ? 'The chapter’s years; once there, the whole history' : 'The whole history');

/** An event chosen from outside the chapter entered (the search, a link): on to the chapter it is in, so that it is seen. */
export function chapterToShow(eventId: string): void {
  const w = store.world, now = chapterNow();
  if (!w || !now || inChapter(w, eventId, now)) return;
  store.set({ chapter: homeChapter(w, eventId) ?? null });
}

store.newEventsIn = newEventChapters;
// (D685) Years that show all of the chapter go on doing so as events are added to it.
store.chapterYears = () => { const id = chapterNow(), span = id ? spanNow(id) : null; return span ? yearsOf(span) : null; };

/** A chapter deleted: out of it, into the one it was in; its events go there too. (Chosen, it is let go of.) */
export function leaveDeleted(id: string): void {
  const s = store, w = s.world, up = w ? chapterNode(w, id)?.parent ?? null : null;
  s.execute((wd) => cmd.deleteEventGroup(wd, id));
  if (w?.get('event_group', id)) return;
  // (D683: deleted from the project's home, one stays there.)
  s.set({ home: s.home, ...(s.selection?.kind === 'chapter' && s.selection.id === id ? { selection: null } : {}), ...(s.eventFilter ? { eventFilter: s.eventFilter.filter((g) => g !== id) } : {}), ...(s.chapter === id ? { chapter: up } : {}) });
}
