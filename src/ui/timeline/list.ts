// The List (D659, D688): the story of the Timeline page as lines, one for each event, under its chapter (D690: or its type, its
// status, its period); for reading, sorting and changing many, and (D689) for writing it as an outline: those with no date yet
// stand where they were put, and a line being written has its place among them. The same chapters, events and years as the
// Story's rows, so that the ruler, the periods, the strip and the hand are one for both. Pure: which lines there are and where (`listOf`: nothing of the years in
// view), and the bars they have on the years (`listRows`, in the shape the rows are drawn in); their words are ListLines'.
import type { Calendar } from '../../core-time/index.ts';
import { fromStore } from '../../core-time/index.ts';
import type { EventRow } from '../../world-model/schema.ts';
import { undated } from '../../world-model/schema.ts';
import type { World } from '../../world-model/world.ts';
import * as cmd from '../../domain/commands.ts';
import { chaptersOfEvent, chapterTree, homeChapter, UNSORTED } from '../../domain/chapters.ts';
import { holders, levels, type OutlineEvent } from '../../domain/event-outline.ts';
import { insideOf, outlineEvent } from '../../domain/event-place.ts';
import { eventTypes, typeColor } from '../../domain/event-types.ts';
import { periodChapters, periodName, periods, periodsAt } from '../../domain/periods.ts';
import { STATUS_NAMES, statusesOf, statusOf } from '../../domain/status.ts';
import { xOf, type Row, type Rows, type Scale } from './rows.ts';
import { LOOSE, PLAIN, type Chapter, type Item } from './story.ts';

/** (Pixels.) The height of an event's line, and of a chapter's heading. */
export const LINE = 30, HEADING = 34;
/** (Pixels.) How far a chapter inside another stands in, and a part of an event; where names begin. */
const IN_CHAPTER = 14, IN_EVENT = 18, HEAD = 8, NAME = 26;
/** From an event's bar to its name on the years: clear of the ring around a chosen one. */
export const TO_NAME = 11;

/** What is folded by hand: a chapter's lines, and the parts of an event. (The keys the Table and the Outline had.) */
export const foldOf = { chapter: (id: string): string => `chap:${id === UNSORTED ? 'none' : id}`, event: (id: string): string => `ol:${id}` };
/** The row of an event's line; a heading's is its chapter's own. The one of the line being written, and of the one after a chapter's last that offers it. */
export const lineId = (event: string): string => `e:${event}`, NEW_LINE = 'new:', addLineId = (chapter: string): string => `add:${chapter}`;

/** What the lines of a chapter stand in order of: 'date' (parts under what holds them), or a column. */
export interface Sort { by: string; down: boolean }
export interface ListChapter {
  id: string; name: string; colour: string; theme: boolean;
  /** The nearest chapter shown that it is inside. */
  parent: string | null;
}
export interface ListLine {
  /** Its row's: a chapter's, or `lineId` of its event. */
  id: string; chapter: string;
  /** Null: the heading of its chapter, or what `extra` says. */
  event: Item | null;
  /** (D689) A new event is being written in it; or it offers one, after its chapter's last. */
  extra?: 'new' | 'add';
  /** How deep it is: a heading among chapters, an event among the parts it is one of; and how far in its words begin. */
  depth: number; inset: number;
  /** The event it is a part of, where that has a line above it. */
  under: string | null;
  /** How many events are inside it, and whether their lines are there. */
  held: number; open: boolean;
  /** While something is looked for: here only for what it holds. */
  only?: boolean;
  y: number; h: number;
}
/** (D689) Where a new event is being written: in which chapter; to be part of what (null: on top); right beneath which one beside it (null: before them all). */
export interface Writing { chapter: string; under: string | null; below: string | null }
export interface List {
  lines: ListLine[]; height: number;
  /** (D690) What the headings are: 'chapter', 'type', 'status', or 'period:' and the row of periods. A line's `chapter` is the id of its heading. */
  by: string;
  /** Latest first; and in order of a column, where nothing is under anything. */
  down: boolean; flat: boolean;
  /** For each line, the chapter it draws: a heading's own, and for an event one that has it alone. */
  rows: ReadonlyMap<string, Chapter>;
  /** Which line a row is. */
  at: ReadonlyMap<string, number>;
  /** All that can be folded. */
  folds: { chapters: string[]; events: string[] };
  /** What must be open for an event to have a line: its heading and those that one is in, the events it is a part of. */
  way: (event: string) => string[];
  /** The one an event is in (null: none), and the chapter it stands in. */
  holder: (event: string) => string | null; home: (event: string) => string | undefined;
  /** The events of a chapter that are in one of its events (null: in none), in the order they are shown in. */
  level: (chapter: string, under: string | null) => readonly string[];
  /** (D690) Something is looked for: the lines are of those found; and all under a heading, with those of the chapters inside it. */
  narrowed: boolean; all: (chapter: string) => string[];
}

/** What is asked of it. */
export interface ListAsks {
  /** (D690) What the headings are ('chapter' where nothing is said); the last one, of those that are under no other (null: there is none such); and a bar's colour, where it is not its heading's. */
  by?: string; none?: ListChapter | null; tint?: (x: Item) => string;
  /** The chapters shown, in order. */
  chapters: readonly ListChapter[];
  /** The events shown, in order of their start, those with no date yet after them; and the one chapter each stands in (`UNSORTED`: in none). */
  items: Iterable<Item>; homeOf: (x: Item) => string;
  /** What it says of its place among those of that chapter. */
  outline: (chapter: string, x: Item) => OutlineEvent;
  folded: ReadonlySet<string>;
  /** The chapter the user is in: always there, and open. */
  entered: string | null;
  /** Something is looked for: the events that answer. */
  keep: ((x: Item) => boolean) | null;
  sort: Sort; value?: (x: Item) => string | number;
  /** (D690) Whether nothing of one is still to draw. */
  drawn?: (id: string) => boolean;
  /** (D689) A line being written, and whether one after each chapter's last offers it. */
  write?: Writing | null; adds?: boolean;
}

/** The chapters of a project whose events are shown (`filter`; null: every one), and where in them each event stands. */
export function chaptersFor(w: World, filter: ReadonlySet<string> | null): Pick<ListAsks, 'chapters' | 'homeOf' | 'outline'> {
  const tree = chapterTree(w), by = new Map(tree.map((n) => [n.id, n])), shown = (id: string): boolean => !filter || filter.has(id), flat = cmd.groupsApart(w);
  const over = (id: string): string | null => { for (let up = by.get(id)?.parent ?? null; up; up = by.get(up)?.parent ?? null) if (shown(up)) return up; return null; };
  return {
    chapters: [...tree.filter((n) => !n.theme), ...tree.filter((n) => n.theme)].filter((n) => shown(n.id)).map((n) => ({ id: n.id, name: n.row.name, colour: n.row.color, theme: n.theme, parent: over(n.id) })),
    // (Its home; that one hidden, the next it is in; a theme only where nothing else has it.)
    homeOf: (x) => {
      const home = homeChapter(w, x.id), at = x.of.filter(shown);
      return home && shown(home) ? home : at.find((id) => !by.get(id)?.theme) ?? (!home && shown(UNSORTED) ? UNSORTED : at[0] ?? UNSORTED);
    },
    outline: (chapter, x) => outlineEvent(x.e, flat.has(chapter)),
  };
}

/** (D690) The heading an event stands under where they are types, statuses, or the periods of one row (the shortest it begins in). */
export function groupIn(w: World, by: string): (e: EventRow) => string {
  if (by === 'type') return (e) => `type:${w.get('event_type', e.type_id) ? e.type_id : ''}`;
  if (by === 'status') return (e) => `status:${statusOf(w, 'event', e.id) ?? ''}`;
  // (One of certain chapters is of their events only.)
  const mine = periods(w).filter((p) => `period:${p.row}` === by), on = new Map(mine.map((p) => [p.id, periodChapters(w, p)]));
  return (e) => `period:${(undated(e) ? undefined : periodsAt(mine, fromStore(e.start_day, e.start_ms)).find((p) => { const of = on.get(p.id); return !of || chaptersOfEvent(w, e.id).some((c) => of.has(c)); })?.id) ?? ''}`;
}
/**
 * (D690) Types, statuses or periods as the headings, for the events shown. An event stands under the one it is part of where
 * that is under the same heading, never under one of another chapter that only holds it by its dates; its bar keeps its chapter's colour.
 */
export function groupsFor(w: World, by: string, items: readonly Item[], cal: Calendar): Pick<ListAsks, 'by' | 'none' | 'tint' | 'chapters' | 'homeOf' | 'outline'> {
  const of = groupIn(w, by), at = new Map(items.map((x) => [x.id, of(x.e)])), some = new Set(at.values()), one = (id: string, name: string, colour: string): ListChapter => ({ id, name, colour, theme: false, parent: null });
  const over = (id: string): string | undefined => insideOf(w, homeChapter(w, id)).get(id);
  return {
    by, homeOf: (x) => at.get(x.id)!,
    chapters: by === 'type' ? eventTypes(w).filter((t) => some.has(`type:${t.id}`)).map((t) => one(`type:${t.id}`, t.name, typeColor(w, t.id) ?? PLAIN))
      : by === 'status' ? statusesOf('event').map((s) => one(`status:${s}`, STATUS_NAMES[s], LOOSE))
        : periods(w).filter((p) => `period:${p.row}` === by).map((p) => one(`period:${p.id}`, periodName(p, cal), p.color)),
    none: one(`${by.split(':')[0]}:`, by === 'type' ? 'Event' : by === 'status' ? 'No status' : 'In no period', LOOSE),
    tint: (x) => { const c = homeChapter(w, x.id); return (c && w.get('event_group', c)?.color) || (chapterTree(w).length ? LOOSE : PLAIN); },
    outline: (group, x) => { let up = over(x.id); while (up && at.get(up) !== group) up = over(up); return { ...outlineEvent(x.e, true), partOf: up }; },
  };
}

const push = <K, T>(m: Map<K, T[]>, k: K, x: T): void => { const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); };
/** Two values of a column, `down` the other way round: numbers by size, words as a reader sorts them; nothing ('') is last both ways. */
const compared = (u: string | number, v: string | number, down: boolean): number => {
  if ((u === '') !== (v === '')) return u === '' ? 1 : -1;
  const n = typeof u === 'number' && typeof v === 'number' ? u - v : String(u).localeCompare(String(v), undefined, { numeric: true, sensitivity: 'base' });
  return down ? -n : n;
};

export function listOf(a: ListAsks): List {
  const own = new Map<string, Item[]>(), inside = new Map<string | null, ListChapter[]>(), alone = !a.chapters.length, flat = a.sort.by !== 'date', down = a.sort.down;
  const lines: ListLine[] = [], rows = new Map<string, Chapter>(), folds = { chapters: [] as string[], events: [] as string[] }, colours = new Map(a.chapters.map((c) => [c.id, c.colour]));
  const homes = new Map<string, string>(), held = new Map<string, ReadonlyMap<string, string>>(), order = new Map<string, ReadonlyMap<string | null, readonly string[]>>(), up = new Map(a.chapters.map((c) => [c.id, c.parent]));
  for (const x of a.items) { const home = a.homeOf(x); homes.set(x.id, home); push(own, home, x); }
  for (const c of a.chapters) push(inside, c.parent, c);
  const none = a.none === undefined ? { id: UNSORTED, name: alone ? 'Events' : 'Unsorted', colour: alone ? PLAIN : LOOSE, parent: null, theme: false } : a.none;
  if (none && (own.has(none.id) || a.entered === none.id || a.write?.chapter === none.id)) push(inside, null, none);

  let y = 0;
  const put = (l: Omit<ListLine, 'y'>) => { lines.push({ ...l, y }); y += l.h; };
  const every = (id: string): Item[] => [...(own.get(id) ?? []), ...(inside.get(id) ?? []).flatMap((k) => every(k.id))];
  const byColumn = (p: Item, q: Item): number => compared(a.value!(p), a.value!(q), down) || (p.ys === q.ys ? 0 : p.ys - q.ys) || p.e.created_seq - q.e.created_seq || (p.id < q.id ? -1 : 1);

  /** The lines of a chapter's own events. */
  const events = (ch: Chapter, mine: readonly Item[], depth: number) => {
    const inset = (parts: number) => (alone ? HEAD : NAME) + IN_CHAPTER * depth + IN_EVENT * parts;
    const line = (x: Item, parts: number, more: Pick<ListLine, 'under' | 'held' | 'open' | 'only'>) => {
      const id = lineId(x.id);
      // (With no date yet it has a line, and nothing on the years.)
      rows.set(id, { ...ch, ...(a.tint ? { colour: a.tint(x) } : {}), events: x.waits ? [] : [x], total: x.waits ? 0 : 1, from: x.ys, to: x.ye, open: null, parts: 0, tints: null, shut: false });
      put({ id, chapter: ch.id, event: x, depth: parts, inset: inset(parts), h: LINE, ...more });
    };
    const w = a.write?.chapter === ch.id ? a.write : null, extra = (kind: 'new' | 'add', parts: number, under: string | null) => {
      const id = kind === 'new' ? NEW_LINE : addLineId(ch.id);
      rows.set(id, { ...ch, events: [], total: 0, open: null, parts: 0, tints: null, shut: false });
      put({ id, chapter: ch.id, event: null, extra: kind, depth: parts, inset: inset(parts), under, held: 0, open: true, h: LINE });
    };
    let written = !w;
    const fresh = (parts: number, under: string | null) => { if (!written) { written = true; extra('new', parts, under); } };
    if (flat) {
      if (w && w.below === null) fresh(0, null);
      for (const x of (a.keep ? mine.filter(a.keep) : [...mine]).sort(byColumn)) { line(x, 0, { under: null, held: 0, open: true }); if (w?.below === x.id) fresh(0, null); }
    } else {
      const by = new Map(mine.map((x) => [x.id, x])), level = order.get(ch.id)!, kidsOf = (id: string | null) => (level.get(id) ?? []).map((k) => by.get(k)!);
      const wanted = (x: Item): boolean => !a.keep || a.keep(x) || kidsOf(x.id).some(wanted), count = (x: Item): number => kidsOf(x.id).reduce((n, k) => n + 1 + count(k), 0);
      const walk = (parts: number, under: string | null) => {
        const list = kidsOf(under), here = !!w && w.under === under;
        if (here && w.below === null) fresh(parts, under);
        for (const x of down ? list.reverse() : list) {
          if (!wanted(x)) continue;
          const kids = kidsOf(x.id), open = !kids.length || (a.keep ? kids.some(wanted) : !a.folded.has(foldOf.event(x.id)));
          line(x, parts, { under, held: count(x), open, ...(a.keep && !a.keep(x) ? { only: true } : {}) });
          if (open && (kids.length || w?.under === x.id)) walk(parts + 1, x.id);
          if (here && w.below === x.id) fresh(parts, under);
        }
        // (What it was to stand beneath is gone.)
        if (here) fresh(parts, under);
      };
      walk(0, null);
    }
    fresh(0, null);
    // (An empty type or status offers none: its heading is enough to write under, or to drop one on.)
    if (a.adds && !a.keep && !ch.theme && (mine.length || !a.by || a.by === 'chapter')) extra('add', 0, null);
  };

  /** A chapter's heading with its lines (`hid`: what it is in is folded, only what can be folded in it is noted). */
  const chapter = (c: ListChapter, depth: number, hid: boolean) => {
    const all = every(c.id), mine = own.get(c.id) ?? [];
    if (a.keep ? !all.some(a.keep) : c.theme && !all.length && a.entered !== c.id) return;
    const open = alone || !!a.keep || a.entered === c.id || !a.folded.has(foldOf.chapter(c.id));
    const said = mine.map((x) => a.outline(c.id, x)), within = holders(said);
    held.set(c.id, within); order.set(c.id, levels(said, within));
    if (!alone) folds.chapters.push(foldOf.chapter(c.id));
    for (const id of new Set(within.values())) folds.events.push(foldOf.event(id));
    if (!hid) {
      // (While something is looked for, what its heading says is of those found.)
      const told = a.keep ? all.filter(a.keep) : all, dated = told.filter((x) => !x.waits), ch: Chapter = {
        id: c.id, name: c.name, colour: c.colour, depth, theme: c.theme, open: null, parts: 0, inside: within, shut: !open,
        // (Folded, its life line has the marks of all in it; open, they are on lines of their own.)
        events: open ? [] : dated.sort((p, q) => p.ys - q.ys), tints: open ? null : new Map(told.map((x) => [x.id, a.tint ? a.tint(x) : colours.get(a.homeOf(x)) ?? c.colour])),
        total: dated.length, waits: told.length - dated.length, from: dated.reduce((m, x) => Math.min(m, x.ys), Infinity), to: dated.reduce((m, x) => Math.max(m, x.ye), -Infinity), land: told.reduce((n, x) => n + x.land, 0), undrawn: a.drawn ? told.reduce((n, x) => n + (a.drawn!(x.id) ? 0 : 1), 0) : 0,
      };
      rows.set(c.id, ch);
      if (!alone) put({ id: c.id, chapter: c.id, event: null, depth, inset: HEAD + IN_CHAPTER * depth, under: null, held: all.length, open, h: HEADING });
      if (open) events(ch, mine, depth);
    }
    for (const k of inside.get(c.id) ?? []) chapter(k, depth + 1, hid || !open);
  };
  for (const c of inside.get(null) ?? []) chapter(c, 0, false);
  const holder = (event: string): string | null => held.get(homes.get(event) ?? '')?.get(event) ?? null;
  const way = (event: string): string[] => {
    const home = homes.get(event), keys: string[] = [];
    if (home === undefined) return keys;
    for (let c: string | null = home; c; c = up.get(c) ?? null) keys.push(foldOf.chapter(c));
    for (let h = holder(event); h; h = holder(h)) keys.push(foldOf.event(h));
    return keys;
  };
  const level = (c: string, under: string | null): readonly string[] => { const l = order.get(c)?.get(under) ?? []; return down ? [...l].reverse() : l; };
  return { lines, height: y, by: a.by ?? 'chapter', down, flat, rows, at: new Map(lines.map((l, i) => [l.id, i])), folds, way, holder, home: (event) => homes.get(event), level, narrowed: !!a.keep, all: (id) => (a.keep ? every(id).filter(a.keep) : every(id)).map((x) => x.id) };
}

// ---- the places a new event can be written in (D689), as they are shown

/** Right beneath a line: as the first part of an event whose parts are open, else after it, beside it; of a line that offers one: after its chapter's last. */
export function beneath(list: List, l: ListLine): Writing {
  if (l.extra) return { chapter: l.chapter, under: null, below: list.flat ? list.lines.filter((q) => q.event && q.chapter === l.chapter).at(-1)?.event!.id ?? null : list.level(l.chapter, null).at(-1) ?? null };
  if (!l.event) return { chapter: l.chapter, under: null, below: null };
  return !list.flat && l.held && l.open ? { chapter: l.chapter, under: l.event.id, below: null } : { chapter: l.chapter, under: l.under, below: l.event.id };
}
/** One level in: the last part of the one it stands beneath. Null: it stands beneath none. */
export const inward = (list: List, w: Writing): Writing | null => (list.flat || w.below === null ? null : { chapter: w.chapter, under: w.below, below: list.level(w.chapter, w.below).at(-1) ?? null });
/** One level out: right beneath what it was in. Null: it is in nothing. */
export const outward = (list: List, w: Writing): Writing | null => (w.under === null ? null : { chapter: w.chapter, under: list.holder(w.under), below: w.under });
/** What one written there comes after among those beside it, earliest first, as is kept with one that has no date yet (null: first; undefined: nothing says). */
export function comesAfter(list: List, w: Writing): string | null | undefined {
  if (list.flat) return undefined;
  if (!list.down) return w.below;
  const l = list.level(w.chapter, w.under);
  return (w.below === null ? l[0] : l[l.indexOf(w.below) + 1]) ?? null;
}
/** The event right above one beside it (null: it is the first). */
export function aboveIn(list: List, event: string): string | null {
  const home = list.home(event), l = home === undefined || list.flat ? [] : list.level(home, list.holder(event));
  return l[l.indexOf(event) - 1] ?? null;
}

/** The lines on the years: each event's bar with its name beside it, after it, or before it where it would run out of the view. */
export function listRows(list: List, s: Scale, from: number, to: number, wide: (x: Item) => number): Rows {
  const va = xOf(s, from), vb = xOf(s, to), plain = { first: 0, step: 0, cards: null, pins: [], slid: null, gone: null, ranks: null, deep: 0, next: null, last: null };
  const rows = list.lines.map((l): Row => {
    const x = l.event, base = { ...plain, id: l.id, y: l.y, h: l.h, line: l.h / 2 };
    if (!x || x.waits) return { ...base, look: x || l.extra ? 'empty' : 'shut', names: null, inView: 0 };
    const a = xOf(s, x.ys), b = xOf(s, x.ye), w = wide(x), left = b + TO_NAME + w > vb - 4 && a - TO_NAME - w >= va + 4;
    return { ...base, look: 'one', inView: 1, names: { used: 1, counts: [], names: [left ? { id: x.id, lane: 0, x: a, a: a - TO_NAME - w, b: a + 4, left, next: Infinity } : { id: x.id, lane: 0, x: b, a: b - 4, b: b + TO_NAME + w, left, next: Infinity }] } };
  });
  return { rows, height: list.height, kept: new Map(), counted: 0 };
}

/** The first line that ends below a height. */
export function lineAt(list: List, y: number): number {
  let lo = 0, hi = list.lines.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (list.lines[m].y + list.lines[m].h <= y) lo = m + 1; else hi = m; }
  return lo;
}
/** The heading that stays at the top while its chapter's lines pass under it, pushed up by the next; null: it is in sight itself. */
export function headingOver(list: List, scroll: number): { line: ListLine; y: number } | null {
  if (scroll <= 0) return null;
  const i = lineAt(list, scroll), here = list.lines[i], at = here && list.at.get(here.chapter);
  if (!here || at === undefined || list.lines[at].y >= scroll) return null;
  // (What pushes it: the next heading, if it comes that near.)
  let next: ListLine | undefined;
  for (let k = i; k < list.lines.length && list.lines[k].y < scroll + HEADING; k++) if (!list.lines[k].event && !list.lines[k].extra && list.lines[k].y > scroll) { next = list.lines[k]; break; }
  return { line: list.lines[at], y: Math.min(0, (next?.y ?? Infinity) - scroll - HEADING) };
}
