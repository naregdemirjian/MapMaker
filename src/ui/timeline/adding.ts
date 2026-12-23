// Events added by typing (D659, D686): what a line means on the map in view, where the event goes, the event made of it in
// one step, and what is said where it lands out of sight. The line under the chapters, the box of a story not begun
// (`AddLine.tsx`) and the boxes of an event in place (`EventBoxes.tsx`) all come here.
import { fromStore, isNoDate, NO_DATE, type Instant } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterTree, homeChapter, isTheme, UNSORTED } from '../../domain/chapters.ts';
import { readEventLine, readWhen, type Around, type EventLine, type When } from '../../domain/event-line.ts';
import { defaultEnd } from '../../domain/event-types.ts';
import { placeOf } from '../../domain/event-outline.ts';
import { readPasted } from '../../domain/pasted-lines.ts';
import { setStatus, statusesOf, type Status } from '../../domain/status.ts';
import { undated } from '../../world-model/schema.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterNow, chapterToShow, eventFilterSet, newEventChapters } from '../chapter.ts';
import { store, type MenuItem } from '../store.ts';
import { chapterAsked } from './narrow.ts';
import { LOOSE } from './story.ts';

/** The day viewed, as a new event begins on it (the date stopped amid a day: the day itself). */
export const dayViewed = (): Instant => (store.time.ms % 3_600_000 === 0 ? store.time : { day: store.time.day, ms: 0 });

/** "6/1/2030" as the user's computer writes dates: the month first, or the day. */
const monthFirst = ((): boolean => {
  try { const p = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(new Date(2000, 0, 2)).map((x) => x.type); return p.indexOf('month') < p.indexOf('day'); } catch { return false; }
})();
/** What a line is read by: the map's calendar, the date viewed (or another), the chapters there are. */
export const around = (near: Instant = store.time): Around => ({ cal: calendarNow(), near, chapters: store.world ? [...chapterTree(store.world).map((n) => ({ id: n.id, name: n.row.name })), { id: UNSORTED, name: 'Unsorted' }] : [], monthFirst });

/** Where a new event goes: a chapter there is, one made with it, or none (Unsorted). */
export type Into = { id: string } | { make: string } | null;
/** Where it goes when nothing is said: the one chapter the List is narrowed to, the one gone into, else the first of those shown where only some are. */
export const intoNow = (): Into => { const asked = chapterAsked(), id = asked === undefined ? newEventChapters()[0] : asked; return id ? { id } : null; };
export const intoOf = (c: EventLine['chapter']): Into => (!c || c.id === UNSORTED ? null : c.id ? { id: c.id } : { make: c.name });
export function intoSays(into: Into): { name: string; colour: string | null } {
  if (into && 'make' in into) return { name: into.make, colour: null };
  const g = into ? store.world!.get('event_group', into.id) : null;
  return g ? { name: g.name, colour: g.color } : { name: 'Unsorted', colour: LOOSE };
}
/** The chapters to choose from. */
export function intoItems(now: Into, take: (to: Into) => void): MenuItem[] {
  const id = now && 'id' in now ? now.id : null;
  return [
    { label: 'Unsorted', note: 'in no chapter', checked: !now, testId: 'into-none', run: () => take(null) },
    ...chapterTree(store.world!).filter((n) => !n.theme).map((n): MenuItem => ({ label: `${'\u2003'.repeat(n.depth)}${n.row.name}`, checked: n.id === id, testId: `into-${n.row.name}`, run: () => take({ id: n.id }) })),
    'divider',
    { label: 'New chapter…', testId: 'into-new', run: () => void store.askText('New chapter', 'Its name (a war, a reign, a century). It is made with the event', '', 'OK').then((n) => { if (n?.trim()) take({ make: n.trim() }); }) },
  ];
}

/** The kind of event used last (D518); and where one beginning at `start` ends when nothing is said of it: as that kind usually does (D75). */
const typeNow = (): string => (store.world!.get('event_type', store.lastEventType) ? store.lastEventType : 'general');
export const usualEnd = (start: Instant, type = typeNow()): Instant | null => (isNoDate(start) ? null : defaultEnd(store.world!, type, start));

/** (D689) What a line with no date in it means: none yet, or the date viewed. As a list: none, until the user says otherwise; in the story: the date viewed. */
const noneKey = (): string => `mapmaker.adds.${store.timelineAs === 'list' && store.pageNow() === 'timeline' ? 'list' : 'story'}`;
export const noneMeant = (): boolean => { try { const k = noneKey(), kept = localStorage.getItem(k); return kept ? kept === 'none' : k.endsWith('list'); } catch { return false; } };
export const meanNone = (on: boolean): void => { try { localStorage.setItem(noneKey(), on ? 'none' : 'viewed'); } catch { /* not kept */ } store.notify(); };
/** The two, to choose from; `then`: once one is chosen. */
export const noneItems = (then: () => void): MenuItem[] => {
  const none = noneMeant(), take = (on: boolean) => () => { meanNone(on); then(); };
  return [{ heading: 'A line with no date in it' }, { label: `is on the date viewed, ${calendarNow().format(dayViewed(), 'day')}`, checked: !none, testId: 'none-viewed', run: take(false) }, { label: 'has no date yet', checked: none, testId: 'none-none', run: take(true) }];
};
/** When an event is, as its line says it. */
export function whenOf(line: EventLine | null, none: boolean, type?: string): { start: Instant; end: Instant | null; precision?: When['precision'] } {
  if (line?.when) return { start: line.when.start, end: line.when.end ?? usualEnd(line.when.start, type), precision: line.when.precision };
  const start = none || line?.none ? NO_DATE : dayViewed();
  return { start, end: usualEnd(start, type) };
}

export interface Typed { name: string; start: Instant; end: Instant | null; precision?: When['precision']; into: Into; /** (D689) Where it is to stand among those of its chapter. */ place?: cmd.NewEvent['place']; /** (D690) Written where the list is by type, or by status. */ type?: string; status?: Status }
function eventOf(t: Typed): cmd.NewEvent {
  const now = chapterNow(), here = now && now !== UNSORTED ? store.world!.get('event_group', now) : undefined, theme = isTheme(here);
  // (A chapter made with it stands inside the one gone into; written while a theme is gone into, the event is under that too: so it is seen.)
  return { name: t.name, type_id: t.type ?? typeNow(), start: t.start, end: t.end, precision: t.precision, place: t.place, groups: [...(t.into && 'id' in t.into ? [t.into.id] : []), ...(here && theme && !(t.into && 'id' in t.into && t.into.id === here.id) ? [here.id] : [])],
    ...(t.into && 'make' in t.into ? { newChapter: { name: t.into.make, parent: here && !theme ? here.id : undefined } } : {}) };
}
/** (A chapter made with an event is shown, where only some are.) */
function shownToo(ids: readonly string[], list: readonly Typed[]): void {
  const now = store.eventFilter, made = now && list.flatMap((t, i) => { const g = t.into && 'make' in t.into ? homeChapter(store.world!, ids[i]) : null; return g && !now.includes(g) ? [g] : []; });
  if (now && made?.length) store.set({ eventFilter: [...now, ...new Set(made)] });
}

/** Those made, and the status they are to have said of them, in one step. */
function madeWith(list: readonly Typed[], make: () => string[] | undefined): string[] | undefined {
  if (!list.some((t) => t.status)) return make();
  store.beginGesture();
  const ids = make();
  for (const s of statusesOf('event')) { const of = ids?.filter((_, i) => list[i].status === s) ?? []; if (of.length) store.execute((wd) => setStatus(wd, 'event', of, s)); }
  store.endGesture(false, list.length === 1 ? `Create event "${list[0].name}"` : `Create ${list.length} events`);
  return ids;
}
/** The event made, in one step; null: refused (and said why). */
export function addEvent(t: Typed): string | null {
  const id = madeWith([t], () => { const made = store.execute((wd) => cmd.createEvent(wd, eventOf(t))); return made ? [made] : undefined; })?.[0];
  if (id) shownToo([id], [t]);
  return id ?? null;
}

/** Whether an event is among those the timeline shows; if it is not, where it is is said, with the way to it. */
export function saidIfHidden(id: string): boolean {
  const w = store.world!, e = w.get('event', id), g = homeChapter(w, id);
  if (!e || cmd.eventShown(w, id, eventFilterSet())) return false;
  store.result(g ? `“${e.name}” is in “${w.get('event_group', g)?.name}”, which is not shown now.` : `“${e.name}” is in no chapter; such events are not shown now.`, { label: 'Show it', run: () => {
    const f = store.eventFilter, home = g ?? UNSORTED;
    if (f && !f.includes(home)) store.set({ eventFilter: [...f, home] });
    chapterToShow(id);
    store.set({ selection: { kind: 'event', id }, multi: null, time: fromStore(e.start_day, e.start_ms) });
  } });
  return true;
}

/** (More lines than these are a list, and read as one.) */
const MOST = 300;
/**
 * Several lines pasted, each an event, in one step; those from a spreadsheet by its columns: the name, from, to. (D689) Those
 * that stand further in are parts of the one over them; those with no date have none yet, and follow the line before them.
 * `at`: where the first of them stands in its chapter's list (`said`: at that level, whatever their dates).
 */
export function addLines(text: string, into: Into, at?: { under: string | null; after?: string | null; said?: boolean }, as?: Pick<Typed, 'type' | 'status'>): string[] | null {
  const rows = readPasted(text).map((l) => ({ depth: l.depth, cells: l.text.split('\t').map((c) => c.trim()) })).filter((r) => r.cells.some(Boolean));
  if (rows.length > MOST) { store.toast(`Those are ${rows.length.toLocaleString('en')} lines: as a list in a file (CSV) they can be read all at once, in the timeline’s ☰.`, 'refusal'); return null; }
  const list: Typed[] = [], over: Array<{ depth: number; n: number }> = [], last = new Map<number, number>();
  let near = dayViewed(), none = 0;
  for (const [i, { depth, cells: r }] of rows.entries()) {
    const dates = r.slice(1, 3).filter(Boolean).join(' – '), l = dates ? { name: r[0], when: readWhen(dates, around(near)), chapter: null } : readEventLine(r[0], around(near));
    // (The names of its columns.)
    if (!l.name || (!i && r.length > 1 && !l.when && /^(?:name|event)$/i.test(r[0]))) continue;
    const when = l.when && !l.when.backwards ? l.when : null, n = list.length;
    while (over.length && over[over.length - 1].depth >= depth) over.pop();
    const up = over.length ? over[over.length - 1].n : -1, goes = l.chapter ? intoOf(l.chapter) : up >= 0 ? list[up].into : into;
    if (when) near = when.start; else none++;
    // (In another chapter than what is over it, it is no part of that.)
    const same = (x: Into) => JSON.stringify(goes) === JSON.stringify(x), inIt = up >= 0 && same(list[up].into), beside = inIt ? up : -1, before = last.get(beside);
    const place = inIt ? { under: up, after: before ?? null } : !same(into) ? undefined : when ? (at?.said ? { under: at.under, own: at.under === null } : undefined) : before !== undefined ? { under: at?.under ?? null, after: before } : at && { under: at.under, after: at.after };
    list.push({ name: l.name, start: when ? when.start : NO_DATE, end: when ? when.end ?? usualEnd(when.start, as?.type) : null, precision: when?.precision, into: goes, place, ...as });
    if (inIt || same(into)) last.set(beside, n);
    over.push({ depth, n });
  }
  if (!list.length) return null;
  const ids = madeWith(list, () => store.execute((wd) => cmd.createEvents(wd, list.map(eventOf))) ?? undefined);
  if (!ids) return null;
  shownToo(ids, list);
  store.result(`${ids.length === 1 ? 'One event' : `${ids.length} events`} added${!none ? '' : none === ids.length ? (none === 1 ? ', with no date yet' : ', none with a date yet') : `, ${none} with no date yet`}.`, { label: 'Undo', run: () => store.undo() });
  return ids;
}
/** Whether an event stands where the user put it: with no date yet, or part of another by choice. */
export const putByHand = (id: string): boolean => { const e = store.world!.get('event', id); return !!e && (undated(e) || !!placeOf(e.presentation).partOf); };
