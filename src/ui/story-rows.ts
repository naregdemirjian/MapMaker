// The Story list's rows (D656, D674), worked out without drawing any: the story as a table of contents (each chapter, those
// inside it, its events under it; the themes; what waits unsorted), or every event by its date under the year's heading.
import type { World } from '../world-model/world.ts';
import { undated, type EventRow } from '../world-model/schema.ts';
import { compare, fromStore, type Instant } from '../core-time/index.ts';
import type { Period, PeriodRow } from '../domain/periods.ts';
import { chapterFacts, chapterNode, chapterTree, chaptersOfEvent, homeChapter, UNSORTED, type ChapterFacts, type ChapterNode } from '../domain/chapters.ts';

export type StoryRow =
  /** `count`: its events as listed (narrowed by what is looked for); `holds`: there is something to open. */
  | { kind: 'chapter'; key: string; id: string; name: string; color: string; depth: number; theme: boolean; open: boolean; holds: boolean; count: number; facts: ChapterFacts | null }
  /** `chapter`: the one it is listed under; `away`: at home in another and shown here too; `say`: how exactly its date is said there. */
  | { kind: 'event'; key: string; ev: EventRow; chapter: string | null; depth: number; away: boolean; say: 'year' | 'month' | 'day' }
  | { kind: 'year' | 'head' | 'empty'; key: string; text: string; depth: number; /** (An empty chapter's.) */ chapter?: string }
  /** (D687) The user's periods, under the rest: their heading, the rows they stand in where there are several, and they themselves (`off`: their row is hidden on the timelines). */
  | { kind: 'periods'; key: string; open: boolean; count: number; depth: number }
  | { kind: 'lane'; key: string; row: PeriodRow; depth: number }
  | { kind: 'period'; key: string; p: Period; off: boolean; depth: number };
/** Events in the order of time, each at its row: the date viewed is a line among them (those with no date yet stand under them, in no run). */
export interface StoryRun { events: EventRow[]; at: number[]; /** The end of the chapter they are of: past it there is no line (null: always one). */ until: Instant | null }
export interface StoryRows { rows: StoryRow[]; runs: StoryRun[]; /** The events listed, each once, in their order. */ order: string[]; /** How many answer what is asked for, also in chapters that are folded. */ found: number }

export interface StoryAsk {
  /** The events of the timeline viewed, in the order of time, those with no date yet (D689) after them. */
  events: EventRow[];
  by: 'chapter' | 'date';
  open: (chapter: string) => boolean;
  /** Whether a name answers what is looked for (null: nothing is). */
  finds: ((name: string) => boolean) | null;
  /** Whether an event is wanted at all (only those with nothing drawn). */
  wants: ((id: string) => boolean) | null;
  /** By date: whether an event is shown (the chapters hidden by hand, the one entered). */
  shows: (id: string) => boolean;
  /** By date: the heading an event stands under (its year). */
  headOf: (e: EventRow) => string;
  /** The user's periods and their rows; `says`: what one is called. */
  periods?: { list: readonly Period[]; rows: readonly PeriodRow[]; open: boolean; says: (p: Period) => string };
}

/** The periods at the foot of the list, in their rows. (They are no events: not where only some of those are asked for.) */
function periodPart(rows: StoryRow[], o: StoryAsk): void {
  const q = o.periods, list = q && !o.wants ? q.list.filter((p) => !o.finds || o.finds(q.says(p))) : [];
  if (!q || !list.length) return;
  const open = !!o.finds || q.open, several = q.rows.length > 1;
  rows.push({ kind: 'periods', key: 'periods', open, count: list.length, depth: 0 });
  if (open) for (const row of q.rows) {
    // (Those of the first row, as long as that has no name of its own, stand at once under the heading.)
    const mine = list.filter((p) => p.row === row.id), own = several && !!(row.id || row.name);
    // (A row with nothing in it is said too: it is there to be filled.)
    if (own && (mine.length || !o.finds)) rows.push({ kind: 'lane', key: `lane:${row.id}`, row, depth: 0 });
    for (const p of mine) rows.push({ kind: 'period', key: `period:${p.id}`, p, off: row.hidden, depth: own ? 1 : 0 });
  }
}

export function storyRows(w: World, o: StoryAsk): StoryRows {
  const rows: StoryRow[] = [], runs: StoryRun[] = [];
  const run = (events: EventRow[], at: number[], until: Instant | null) => { let n = events.length; while (n && undated(events[n - 1])) n--; if (n) runs.push(n === events.length ? { events, at, until } : { events: events.slice(0, n), at: at.slice(0, n), until }); };
  const wanted = (e: EventRow) => (!o.wants || o.wants(e.id)) && (!o.finds || o.finds(e.name));
  if (o.by === 'date') {
    const events = o.events.filter((e) => wanted(e) && o.shows(e.id)), at: number[] = [];
    let head: string | null = null;
    for (const e of events) {
      const h = o.headOf(e);
      if (h !== head) rows.push({ kind: 'year', key: `y:${rows.length}`, text: (head = h), depth: 0 });
      at.push(rows.length);
      rows.push({ kind: 'event', key: e.id, ev: e, chapter: null, depth: 0, away: false, say: 'day' });
    }
    run(events, at, null);
    periodPart(rows, o);
    return { rows, runs, order: events.map((e) => e.id), found: events.length };
  }
  // The events each chapter lists itself; those of the chapters inside it stand under them.
  const under = new Map<string, EventRow[]>(), listed = o.wants || o.finds ? o.events.filter(wanted) : o.events;
  const put = (c: string, e: EventRow) => { const l = under.get(c); if (l) l.push(e); else under.set(c, [e]); };
  for (const e of listed) {
    if (!homeChapter(w, e.id)) put(UNSORTED, e);
    for (const c of chaptersOfEvent(w, e.id)) put(c, e);
  }
  const facts = chapterFacts(w, o.events), left = listed === o.events ? facts : chapterFacts(w, listed), count = (id: string) => left.get(id)?.count ?? 0;
  const order = new Set<string>();
  // (What is looked for: only the chapters that have it, in their own name or in what they hold.)
  const has = (n: ChapterNode): boolean => listed === o.events || count(n.id) > 0 || !!o.finds?.(n.row.name) || n.inside.some((id) => has(chapterNode(w, id)!));
  const eventsOf = (id: string, depth: number, theme: boolean) => {
    const events = under.get(id) ?? [], f = facts.get(id);
    if (!events.length) return;
    // (Said as exactly as the stretch asks for: the year in a century, the month in some years, the day in one.)
    const days = f?.from && f.to ? f.to.day - f.from.day : 0, say = days > 12 * 366 ? 'year' : days > 366 ? 'month' : 'day';
    run(events, events.map((_, i) => rows.length + i), f?.to ?? null);
    for (const e of events) {
      rows.push({ kind: 'event', key: `${id}/${e.id}`, ev: e, chapter: id, depth, away: !theme && id !== UNSORTED && homeChapter(w, e.id) !== id, say });
      order.add(e.id);
    }
  };
  const walk = (n: ChapterNode): void => {
    const inside = n.inside.map((id) => chapterNode(w, id)!).filter(has), own = under.get(n.id)?.length ?? 0;
    const open = o.finds ? inside.length > 0 || own > 0 : o.open(n.id);
    rows.push({ kind: 'chapter', key: n.id, id: n.id, name: n.row.name, color: n.row.color, depth: n.depth, theme: n.theme, open, holds: inside.length > 0 || own > 0, count: count(n.id), facts: facts.get(n.id) ?? null });
    if (!open) return;
    // (Those inside it first, as folders stand before files.)
    for (const k of inside) walk(k);
    eventsOf(n.id, n.depth + 1, n.theme);
    if (!inside.length && !own) rows.push({ kind: 'empty', key: `${n.id}/none`, text: n.theme ? 'No event has it yet' : 'No events in it yet', depth: n.depth + 1, chapter: n.id });
  };
  const top = chapterTree(w).filter((n) => !n.parent && has(n)), themes = top.filter((n) => n.theme);
  for (const n of top) if (!n.theme) walk(n);
  if (under.get(UNSORTED)?.length) {
    const open = !!o.finds || o.open(UNSORTED);
    rows.push({ kind: 'chapter', key: UNSORTED, id: UNSORTED, name: 'Unsorted', color: '', depth: 0, theme: false, open, holds: true, count: count(UNSORTED), facts: facts.get(UNSORTED) ?? null });
    if (open) eventsOf(UNSORTED, 1, false);
  }
  if (themes.length) {
    rows.push({ kind: 'head', key: 'themes', text: 'Themes', depth: 0 });
    for (const n of themes) walk(n);
  }
  periodPart(rows, o);
  return { rows, runs, order: [...order], found: listed.length };
}

/** The row a line for the date stands over (`rows.length`: under the last), in a run; null where the date is not in it. */
export function lineIn(r: StoryRun, rows: StoryRow[], t: Instant): number | null {
  const n = r.events.length;
  let lo = 0, hi = n;
  while (lo < hi) { const m = (lo + hi) >> 1; if (compare(fromStore(r.events[m].start_day, r.events[m].start_ms), t) > 0) hi = m; else lo = m + 1; }
  if (r.until && (lo === 0 || (lo === n && compare(t, r.until) > 0))) return null;
  if (lo === n) return r.at[n - 1] + 1;
  return rows[r.at[lo] - 1]?.kind === 'year' ? r.at[lo] - 1 : r.at[lo];
}
