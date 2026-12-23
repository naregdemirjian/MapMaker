// Events added by typing (D659, D686): what a line means on the map in view, where the event goes, the event made of it in
// one step, and what is said where it lands out of sight. The line under the chapters, the box of a story not begun
// (`AddLine.tsx`) and the boxes of an event in place (`EventBoxes.tsx`) all come here.
import { fromStore, type Instant } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterTree, homeChapter, isTheme, UNSORTED } from '../../domain/chapters.ts';
import { readEventLine, readWhen, type Around, type EventLine, type When } from '../../domain/event-line.ts';
import { defaultEnd } from '../../domain/event-types.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterNow, chapterToShow, eventFilterSet, newEventChapters } from '../chapter.ts';
import { store, type MenuItem } from '../store.ts';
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
/** Where it goes when nothing is said: the chapter gone into, else the first of those shown where only some are. */
export const intoNow = (): Into => { const id = newEventChapters()[0]; return id ? { id } : null; };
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
export const usualEnd = (start: Instant): Instant | null => defaultEnd(store.world!, typeNow(), start);

export interface Typed { name: string; start: Instant; end: Instant | null; precision?: When['precision']; into: Into }
function eventOf(t: Typed): cmd.NewEvent {
  const now = chapterNow(), here = now && now !== UNSORTED ? store.world!.get('event_group', now) : undefined, theme = isTheme(here);
  // (A chapter made with it stands inside the one gone into; written while a theme is gone into, the event is under that too: so it is seen.)
  return { name: t.name, type_id: typeNow(), start: t.start, end: t.end, precision: t.precision, groups: [...(t.into && 'id' in t.into ? [t.into.id] : []), ...(here && theme && !(t.into && 'id' in t.into && t.into.id === here.id) ? [here.id] : [])],
    ...(t.into && 'make' in t.into ? { newChapter: { name: t.into.make, parent: here && !theme ? here.id : undefined } } : {}) };
}
/** (A chapter made with an event is shown, where only some are.) */
function shownToo(ids: readonly string[], list: readonly Typed[]): void {
  const now = store.eventFilter, made = now && list.flatMap((t, i) => { const g = t.into && 'make' in t.into ? homeChapter(store.world!, ids[i]) : null; return g && !now.includes(g) ? [g] : []; });
  if (now && made?.length) store.set({ eventFilter: [...now, ...new Set(made)] });
}

/** The event made, in one step; null: refused (and said why). */
export function addEvent(t: Typed): string | null {
  const id = store.execute((wd) => cmd.createEvent(wd, eventOf(t)));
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
/** Several lines pasted, each an event, in one step; those from a spreadsheet by its columns: the name, from, to. */
export function addLines(text: string, into: Into): string[] | null {
  const rows = text.split(/\r?\n/).map((l) => l.split('\t').map((c) => c.trim())).filter((r) => r.some(Boolean));
  if (rows.length > MOST) { store.toast(`Those are ${rows.length.toLocaleString('en')} lines: as a list in a file (CSV) they can be read all at once, in the timeline’s ☰.`, 'refusal'); return null; }
  const list: Typed[] = [];
  let near = dayViewed(), undated = 0;
  for (const [i, r] of rows.entries()) {
    const dates = r.slice(1, 3).filter(Boolean).join(' – '), l = dates ? { name: r[0], when: readWhen(dates, around(near)), chapter: null } : readEventLine(r[0], around(near));
    // (The names of its columns.)
    if (!l.name || (!i && r.length > 1 && !l.when && /^(?:name|event)$/i.test(r[0]))) continue;
    const when = l.when && !l.when.backwards ? l.when : null;
    if (when) near = when.start; else undated++;
    list.push({ name: l.name, start: near, end: when?.end ?? usualEnd(near), precision: when?.precision, into: l.chapter ? intoOf(l.chapter) : into });
  }
  if (!list.length) return null;
  const ids = store.execute((wd) => cmd.createEvents(wd, list.map(eventOf)));
  if (!ids) return null;
  shownToo(ids, list);
  store.result(`${ids.length === 1 ? 'One event' : `${ids.length} events`} added.${!undated ? '' : undated === ids.length ? ' No date could be read in them: they are at the date viewed.' : ` ${undated === 1 ? 'One has no date that could be read: it is' : `${undated} have no date that could be read: they are`} at the date of the line before.`}`, { label: 'Undo', run: () => store.undo() });
  return ids;
}
