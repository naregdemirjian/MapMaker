// The List's columns (D688, D690): which are shown and in what order (kept on this computer), and what the lines are sorted
// by. What stands in their cells is ListLines'.
import { homeChapter } from '../../domain/chapters.ts';
import { insideOf } from '../../domain/event-place.ts';
import { eventFacts, shotsOver } from '../../domain/event-table.ts';
import { periodChapters, periodRows, periods, periodsAt, type Period } from '../../domain/periods.ts';
import { statusOf, type Status } from '../../domain/status.ts';
import { takesPartOf, type TakesPart } from '../../domain/takes-part.ts';
import { fromStore } from '../../core-time/index.ts';
import type { EventRow } from '../../world-model/schema.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { timesOf } from '../diary.ts';
import { store, type MenuItem } from '../store.ts';
import type { Sort } from './list.ts';
import type { Item } from './story.ts';

export type ColumnId = 'when' | 'start' | 'end' | 'lasts' | 'drawn' | 'changes' | 'type' | 'chapters' | 'period' | 'partof' | 'who' | 'text' | 'status' | 'shots' | 'made' | 'changed';
export interface Column {
  id: ColumnId; name: string;
  /** (Pixels.) */
  w: number;
  /** What a click on its heading sorts by; `late`: the last first. */
  sort: string; late?: boolean;
  /** Said of it, on its heading and where columns are chosen. */
  says: string;
}
export const COLUMNS: readonly Column[] = [
  { id: 'when', name: 'When', w: 178, sort: 'date', says: 'from when to when' },
  { id: 'start', name: 'Starts', w: 128, sort: 'date', says: 'the date it begins' },
  { id: 'end', name: 'Ends', w: 128, sort: 'end', says: 'the date it ends' },
  { id: 'lasts', name: 'Lasts', w: 84, sort: 'lasts', says: 'how long it lasts' },
  { id: 'drawn', name: 'Drawn', w: 112, sort: 'drawn', says: 'its land, or still to draw' },
  { id: 'changes', name: 'Changes', w: 88, sort: 'changes', says: 'how many are drawn' },
  { id: 'type', name: 'Type', w: 136, sort: 'type', says: 'a war, a treaty, a founding' },
  { id: 'chapters', name: 'Chapters', w: 176, sort: 'chapters', says: 'the others it is in' },
  { id: 'period', name: 'Period', w: 160, sort: 'period', says: 'the one it begins in' },
  { id: 'partof', name: 'Part of', w: 176, sort: 'partof', says: 'the longer event it is in' },
  { id: 'who', name: 'Who takes part', w: 216, sort: 'who', says: 'countries, people, cities' },
  { id: 'text', name: 'Text', w: 280, sort: 'text', says: 'what is written about it' },
  { id: 'status', name: 'Status', w: 112, sort: 'status', says: 'draft, to check, done' },
  { id: 'shots', name: 'Shots', w: 72, sort: 'shots', says: 'how many show it' },
  { id: 'made', name: 'Made', w: 112, sort: 'made', late: true, says: 'when you made it' },
  { id: 'changed', name: 'Last changed', w: 120, sort: 'changed', late: true, says: 'when you last changed it' },
];
const BY = new Map(COLUMNS.map((c) => [c.id, c])), KEY = 'mapmaker.list.columns', FIRST: ColumnId[] = ['when', 'lasts', 'drawn'];

let shown: readonly Column[] = (() => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown;
    if (Array.isArray(kept)) return [...new Set(kept)].flatMap((id) => BY.get(id as ColumnId) ?? []);
    // (The Table had one column by choice.)
    return [...FIRST, ...(localStorage.getItem('mapmaker.table.shots') ? ['shots' as const] : [])].map((id) => BY.get(id)!);
  } catch { return FIRST.map((id) => BY.get(id)!); }
})();
/** The columns shown, in their order. */
export const columnsNow = (): readonly Column[] => shown;
function setColumns(ids: readonly ColumnId[]): void {
  shown = ids.map((id) => BY.get(id)!);
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* not kept */ }
  store.notify();
}
/** One shown or taken away: a new one in the order they are listed in, as far as those there keep to it. */
export function showColumn(id: ColumnId, on: boolean): void {
  const ids = shown.map((c) => c.id).filter((x) => x !== id), place = (x: ColumnId) => COLUMNS.findIndex((c) => c.id === x);
  if (on) { const at = ids.findIndex((x) => place(x) > place(id)); ids.splice(at < 0 ? ids.length : at, 0, id); }
  setColumns(ids);
}
/** One put a place further left or right. */
export function moveColumn(id: ColumnId, by: -1 | 1): void {
  const ids = shown.map((c) => c.id), i = ids.indexOf(id), to = i + by;
  if (i < 0 || to < 0 || to >= ids.length) return;
  [ids[i], ids[to]] = [ids[to], ids[i]];
  setColumns(ids);
}

/** Sorted by a column; by the one it is sorted by already: the other way round. */
export const sortBy = (by: string, down?: boolean): void => { const was = store.timelineSort; store.set({ timelineSort: { by, down: down ?? (was.by === by ? !was.down : !!COLUMNS.find((c) => c.sort === by)?.late) } }); };
const sortName = (by: string): string => (by === 'date' ? 'date' : by === 'name' ? 'name' : COLUMNS.find((c) => c.sort === by)?.name.toLowerCase() ?? 'date');
/** Whether what is shown or sorted by comes from the project's diary, which is read after the project is opened. */
export const fromDiary = (): boolean => store.timelineSort.by === 'made' || store.timelineSort.by === 'changed' || shown.some((c) => c.id === 'made' || c.id === 'changed');
export const sortedSays = (s: Sort): string => `sorted by ${sortName(s.by)}${s.down ? ', last first' : ''}`;

const STATUS_ORDER: Record<Status, number> = { draft: 0, check: 1, done: 2, none: 3 };
const names = new Intl.Collator();
/** Who takes part in an event, as they were called then: those said to, in their order, and those only what is drawn in it names. */
export function whoIn(e: EventRow): { said: string[]; drawn: string[] } {
  const w = store.world!, at = fromStore(e.start_day, e.start_ms), one = (id: string): string => store.engine?.nameAt(id, at) || w.get('entity', id)?.name || '', said = e.presentation.includes('takesPart') ? takesPartOf(e.presentation, w) : [];
  const has = new Set(said.flatMap((o) => ('entity' in o ? [o.entity] : [])));
  return { said: said.map((o: TakesPart) => ('entity' in o ? one(o.entity) : o.name)), drawn: (eventFacts(w).get(e.id)?.involves ?? []).filter((id) => !has.has(id)).map(one).filter(Boolean).sort(names.compare) };
}
/** All of them in a line ('': nobody yet). */
export const whoOf = (e: EventRow): string => { const { said, drawn } = whoIn(e); return [...said, ...drawn].join(', '); };
/** The user's periods an event begins in, of those shown on the timeline and on its chapter: the shortest first. */
export function periodsOf(x: Item): Period[] {
  const w = store.world!, all = periods(w);
  if (x.waits || !all.length) return [];
  const hidden = new Set(periodRows(w).flatMap((r) => (r.hidden ? [r.id] : [])));
  return periodsAt(all, fromStore(x.e.start_day, x.e.start_ms)).filter((p) => { if (hidden.has(p.row)) return false; const on = periodChapters(w, p); return !on || x.of.some((c) => on.has(c)); });
}
/** (More rows of periods than these have no mark beside the lines.) */
const MARKS = 3;
/** The marks at the edge of an event's line: for each row of periods the one it begins in, or none of it. */
export function periodMarks(x: Item): Array<Period | undefined> {
  const w = store.world!, l = periodsOf(x), some = new Set(l.length ? periods(w).map((p) => p.row) : []);
  return l.length ? periodRows(w).filter((r) => !r.hidden && some.has(r.id)).slice(0, MARKS).map((r) => l.find((p) => p.row === r.id)) : [];
}
/** The event one is part of, by choice or by its dates (undefined: none). */
export const partOfOf = (e: EventRow): EventRow | undefined => { const w = store.world!, id = insideOf(w, homeChapter(w, e.id)).get(e.id); return id === undefined ? undefined : w.get('event', id); };
/** What the lines are put in order by ('': nothing there, last whichever way); by date they are a tree, and need none. */
export function valueOf(by: string): ((x: Item) => string | number) | undefined {
  const w = store.world!, facts = eventFacts(w), changes = (id: string) => (facts.get(id)?.changes ?? []).reduce((n, [, m]) => n + m, 0);
  switch (by) {
    case 'name': return (x) => x.name;
    // (One with no date yet has neither.)
    case 'end': return (x) => (x.waits ? '' : x.ye);
    case 'lasts': return (x) => (x.waits ? '' : x.ye - x.ys);
    // (Those still to draw first.)
    case 'drawn': return (x) => (facts.has(x.id) ? x.land || changes(x.id) : statusOf(w, 'event', x.id) === 'none' ? 0 : -1);
    case 'changes': return (x) => changes(x.id);
    case 'type': return (x) => w.get('event_type', x.e.type_id)?.name ?? 'Event';
    case 'chapters': return (x) => x.of.map((id) => w.get('event_group', id)?.name ?? '').join(', ');
    case 'who': return (x) => whoOf(x.e);
    case 'period': return (x) => { const p = periodsOf(x)[0]; return p ? p.start.day : ''; };
    case 'partof': return (x) => partOfOf(x.e)?.name ?? '';
    case 'text': return (x) => x.e.description.trim().slice(0, 80);
    case 'made': return (x) => timesOf('event', x.id)?.made?.at ?? '';
    case 'changed': return (x) => timesOf('event', x.id)?.changed.at ?? '';
    case 'status': return (x) => { const at = statusOf(w, 'event', x.id); return at ? STATUS_ORDER[at] : ''; };
    case 'shots': return (x) => shotsOver(w, x.e);
    default: return undefined;
  }
}

/** The menu that chooses the columns. */
export const columnItems = (): MenuItem[] => COLUMNS.map((c) => { const on = shown.includes(c); return { label: c.name, checked: on, note: c.says, testId: `list-column-${c.id}`, run: () => showColumn(c.id, !on) }; });
/** What to sort by, and which way. */
export function sortItems(): MenuItem[] {
  const now = store.timelineSort, sorts = ['date', 'name', ...COLUMNS.map((c) => c.sort).filter((by, i, all) => by !== 'date' && all.indexOf(by) === i)];
  return [...sorts.map((by): MenuItem => ({ label: by === 'date' ? 'Date' : by === 'name' ? 'Name' : COLUMNS.find((c) => c.sort === by)!.name, checked: now.by === by, note: by === 'date' ? 'the parts of an event under it' : undefined, testId: `list-sort-by-${by}`, run: () => sortBy(by, !!COLUMNS.find((c) => c.sort === by)?.late) })),
    'divider', { label: 'The other way round', checked: now.down, testId: 'list-sort-down', run: () => sortBy(now.by, !now.down) }];
}
/** A heading's own menu. `only`: the lines narrowed by it, where that can be. */
export function headingMenu(e: { clientX: number; clientY: number; preventDefault: () => void }, c: Column, only: (() => void) | null): void {
  const i = shown.indexOf(c), now = store.timelineSort, is = (down: boolean) => now.by === c.sort && now.down === down;
  openMenu(e, [
    { label: c.sort === 'date' || c.late ? 'Earliest first' : 'Sort by it', checked: is(false), testId: 'list-heading-up', run: () => sortBy(c.sort, false) },
    { label: c.sort === 'date' || c.late ? 'Latest first' : 'Sort by it, the other way round', checked: is(true), testId: 'list-heading-down', run: () => sortBy(c.sort, true) },
    'divider',
    ...(only ? [{ label: 'Only some of them…', testId: 'list-heading-only', run: only }, 'divider' as const] : []),
    { label: 'Move it left', disabled: i <= 0, testId: 'list-heading-left', run: () => moveColumn(c.id, -1) },
    { label: 'Move it right', disabled: i >= shown.length - 1, testId: 'list-heading-right', run: () => moveColumn(c.id, 1) },
    { label: 'Take it away', testId: 'list-heading-away', run: () => showColumn(c.id, false) },
  ], c.name);
}
