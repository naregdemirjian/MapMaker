// The List's columns (D688): which are shown and in what order (kept on this computer), and what the lines are sorted by.
// What stands in their cells is ListLines'.
import { eventFacts, involvesText, shotsOver } from '../../domain/event-table.ts';
import { statusOf, type Status } from '../../domain/status.ts';
import { fromStore } from '../../core-time/index.ts';
import type { EventRow } from '../../world-model/schema.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { store, type MenuItem } from '../store.ts';
import type { Sort } from './list.ts';
import type { Item } from './story.ts';

export type ColumnId = 'when' | 'start' | 'end' | 'lasts' | 'drawn' | 'changes' | 'type' | 'chapters' | 'who' | 'status' | 'shots';
export interface Column {
  id: ColumnId; name: string;
  /** (Pixels.) */
  w: number;
  /** What a click on its heading sorts by. */
  sort: string;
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
  { id: 'who', name: 'Who takes part', w: 216, sort: 'who', says: 'in what is drawn' },
  { id: 'status', name: 'Status', w: 112, sort: 'status', says: 'draft, to check, done' },
  { id: 'shots', name: 'Shots', w: 72, sort: 'shots', says: 'how many show it' },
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
export const sortBy = (by: string, down?: boolean): void => { const was = store.timelineSort; store.set({ timelineSort: { by, down: down ?? (was.by === by && !was.down) } }); };
const sortName = (by: string): string => (by === 'date' ? 'date' : by === 'name' ? 'name' : COLUMNS.find((c) => c.sort === by)?.name.toLowerCase() ?? 'date');
export const sortedSays = (s: Sort): string => `sorted by ${sortName(s.by)}${s.down ? ', last first' : ''}`;

const STATUS_ORDER: Record<Status, number> = { draft: 0, check: 1, done: 2, none: 3 };
/** The names of who takes part in an event, as they were called then (`most` of them; '': nobody yet). */
export const whoOf = (e: EventRow, most: number): string => { const f = eventFacts(store.world!).get(e.id); return f ? involvesText(store.world!, f.involves, most, (id) => store.engine?.nameAt(id, fromStore(e.start_day, e.start_ms))) : ''; };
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
    case 'who': return (x) => whoOf(x.e, 999);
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
  return [...sorts.map((by): MenuItem => ({ label: by === 'date' ? 'Date' : by === 'name' ? 'Name' : COLUMNS.find((c) => c.sort === by)!.name, checked: now.by === by, note: by === 'date' ? 'the parts of an event under it' : undefined, testId: `list-sort-by-${by}`, run: () => sortBy(by, false) })),
    'divider', { label: 'The other way round', checked: now.down, testId: 'list-sort-down', run: () => sortBy(now.by, !now.down) }];
}
/** A heading's own menu. */
export function headingMenu(e: { clientX: number; clientY: number; preventDefault: () => void }, c: Column): void {
  const i = shown.indexOf(c), now = store.timelineSort, is = (down: boolean) => now.by === c.sort && now.down === down;
  openMenu(e, [
    { label: c.sort === 'date' ? 'Earliest first' : 'Sort by it', checked: is(false), testId: 'list-heading-up', run: () => sortBy(c.sort, false) },
    { label: c.sort === 'date' ? 'Latest first' : 'Sort by it, the other way round', checked: is(true), testId: 'list-heading-down', run: () => sortBy(c.sort, true) },
    'divider',
    { label: 'Move it left', disabled: i <= 0, testId: 'list-heading-left', run: () => moveColumn(c.id, -1) },
    { label: 'Move it right', disabled: i >= shown.length - 1, testId: 'list-heading-right', run: () => moveColumn(c.id, 1) },
    { label: 'Take it away', testId: 'list-heading-away', run: () => showColumn(c.id, false) },
  ], c.name);
}
