// The List (D659, D688): the story of the Timeline page as lines, one for each event, under its chapter; for reading,
// sorting and changing many. The same chapters, events and years as the Story's rows, so that the ruler, the periods, the
// strip and the hand are one for both. Pure: which lines there are and where (`listOf`: nothing of the years in view), and
// the bars they have on the years (`listRows`, in the shape the rows are drawn in); their words are ListLines'.
import type { World } from '../../world-model/world.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterTree, homeChapter, UNSORTED } from '../../domain/chapters.ts';
import { holders } from '../../domain/event-outline.ts';
import { xOf, type Row, type Rows, type Scale } from './rows.ts';
import { LOOSE, PLAIN, type Chapter, type Item } from './story.ts';

/** (Pixels.) The height of an event's line, and of a chapter's heading. */
export const LINE = 30, HEADING = 34;
/** (Pixels.) How far a chapter inside another stands in, and a part of an event; where names begin; from a bar to its name. */
const IN_CHAPTER = 14, IN_EVENT = 18, HEAD = 8, NAME = 26, TO_NAME = 7;

/** What is folded by hand: a chapter's lines, and the parts of an event. (The keys the Table and the Outline had.) */
export const foldOf = { chapter: (id: string): string => `chap:${id === UNSORTED ? 'none' : id}`, event: (id: string): string => `ol:${id}` };
/** The row of an event's line; a heading's is its chapter's own. */
export const lineId = (event: string): string => `e:${event}`;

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
  /** Null: the heading of its chapter. */
  event: Item | null;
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
export interface List {
  lines: ListLine[]; height: number;
  /** For each line, the chapter it draws: a heading's own, and for an event one that has it alone. */
  rows: ReadonlyMap<string, Chapter>;
  /** Which line a row is. */
  at: ReadonlyMap<string, number>;
  /** All that can be folded. */
  folds: { chapters: string[]; events: string[] };
  /** What must be open for an event to have a line: its chapter and those that one is in, the events it is a part of. */
  way: (event: string) => string[];
}

/** What is asked of it. */
export interface ListAsks {
  /** The chapters shown, in order. */
  chapters: readonly ListChapter[];
  /** The events shown, in order of their start, and the one chapter each stands in (`UNSORTED`: in none). */
  items: Iterable<Item>; homeOf: (x: Item) => string;
  /** Never under a longer event that holds it only by its dates. */
  apart: (chapter: string, x: Item) => boolean;
  folded: ReadonlySet<string>;
  /** The chapter the user is in: always there, and open. */
  entered: string | null;
  /** Something is looked for: the events that answer. */
  keep: ((x: Item) => boolean) | null;
  sort: Sort; value?: (x: Item) => string | number;
}

/** The chapters of a project whose events are shown (`filter`; null: every one), and where in them each event stands. */
export function chaptersFor(w: World, filter: ReadonlySet<string> | null): Pick<ListAsks, 'chapters' | 'homeOf' | 'apart'> {
  const tree = chapterTree(w), by = new Map(tree.map((n) => [n.id, n])), shown = (id: string): boolean => !filter || filter.has(id), flat = cmd.groupsApart(w);
  const over = (id: string): string | null => { for (let up = by.get(id)?.parent ?? null; up; up = by.get(up)?.parent ?? null) if (shown(up)) return up; return null; };
  return {
    chapters: [...tree.filter((n) => !n.theme), ...tree.filter((n) => n.theme)].filter((n) => shown(n.id)).map((n) => ({ id: n.id, name: n.row.name, colour: n.row.color, theme: n.theme, parent: over(n.id) })),
    // (Its home; that one hidden, the next it is in; a theme only where nothing else has it.)
    homeOf: (x) => {
      const home = homeChapter(w, x.id), at = x.of.filter(shown);
      return home && shown(home) ? home : at.find((id) => !by.get(id)?.theme) ?? (!home && shown(UNSORTED) ? UNSORTED : at[0] ?? UNSORTED);
    },
    apart: (chapter, x) => flat.has(chapter) || cmd.eventApart(x.e.presentation),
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
  const own = new Map<string, Item[]>(), inside = new Map<string | null, ListChapter[]>(), alone = !a.chapters.length;
  const lines: ListLine[] = [], rows = new Map<string, Chapter>(), folds = { chapters: [] as string[], events: [] as string[] }, colours = new Map(a.chapters.map((c) => [c.id, c.colour]));
  const homes = new Map<string, string>(), held = new Map<string, ReadonlyMap<string, string>>(), up = new Map(a.chapters.map((c) => [c.id, c.parent]));
  for (const x of a.items) { const home = a.homeOf(x); homes.set(x.id, home); push(own, home, x); }
  for (const c of a.chapters) push(inside, c.parent, c);
  if (own.has(UNSORTED) || a.entered === UNSORTED) push(inside, null, { id: UNSORTED, name: alone ? 'Events' : 'Unsorted', colour: alone ? PLAIN : LOOSE, parent: null, theme: false });

  let y = 0;
  const put = (l: Omit<ListLine, 'y'>) => { lines.push({ ...l, y }); y += l.h; };
  const every = (id: string): Item[] => [...(own.get(id) ?? []), ...(inside.get(id) ?? []).flatMap((k) => every(k.id))];
  const byColumn = (p: Item, q: Item): number => compared(a.value!(p), a.value!(q), a.sort.down) || p.ys - q.ys || (p.id < q.id ? -1 : 1);

  /** The lines of a chapter's own events. */
  const events = (ch: Chapter, mine: readonly Item[], depth: number) => {
    const line = (x: Item, parts: number, more: Pick<ListLine, 'under' | 'held' | 'open' | 'only'>) => {
      const id = lineId(x.id);
      rows.set(id, { ...ch, events: [x], total: 1, from: x.ys, to: x.ye, open: null, parts: 0, tints: null, shut: false });
      put({ id, chapter: ch.id, event: x, depth: parts, inset: (alone ? HEAD : NAME) + IN_CHAPTER * depth + IN_EVENT * parts, h: LINE, ...more });
    };
    if (a.sort.by !== 'date') { for (const x of (a.keep ? mine.filter(a.keep) : [...mine]).sort(byColumn)) line(x, 0, { under: null, held: 0, open: true }); return; }
    const kids = new Map<string | null, Item[]>(), kidsOf = (x: Item) => kids.get(x.id) ?? [];
    for (const x of mine) push(kids, ch.inside?.get(x.id) ?? null, x);
    const wanted = (x: Item): boolean => !a.keep || a.keep(x) || kidsOf(x).some(wanted), count = (x: Item): number => kidsOf(x).reduce((n, k) => n + 1 + count(k), 0);
    const walk = (list: readonly Item[], parts: number, under: string | null) => {
      for (const x of a.sort.down ? [...list].reverse() : list) {
        if (!wanted(x)) continue;
        const held = kidsOf(x), open = !held.length || (a.keep ? held.some(wanted) : !a.folded.has(foldOf.event(x.id)));
        line(x, parts, { under, held: count(x), open, ...(a.keep && !a.keep(x) ? { only: true } : {}) });
        if (held.length && open) walk(held, parts + 1, x.id);
      }
    };
    walk(kids.get(null) ?? [], 0, null);
  };

  /** A chapter's heading with its lines (`hid`: what it is in is folded, only what can be folded in it is noted). */
  const chapter = (c: ListChapter, depth: number, hid: boolean) => {
    const all = every(c.id), mine = own.get(c.id) ?? [];
    if (a.keep ? !all.some(a.keep) : c.theme && !all.length && a.entered !== c.id) return;
    const open = alone || !!a.keep || a.entered === c.id || !a.folded.has(foldOf.chapter(c.id));
    const within = holders(mine.map((x) => ({ id: x.id, name: x.name, start: x.ys, end: x.ye > x.ys ? x.ye : null, apart: a.apart(c.id, x) })));
    held.set(c.id, within);
    if (!alone) folds.chapters.push(foldOf.chapter(c.id));
    for (const id of new Set(within.values())) folds.events.push(foldOf.event(id));
    if (!hid) {
      const ch: Chapter = {
        id: c.id, name: c.name, colour: c.colour, depth, theme: c.theme, open: null, parts: 0, inside: within, shut: !open,
        // (Folded, its life line has the marks of all in it; open, they are on lines of their own.)
        events: open ? [] : [...all].sort((p, q) => p.ys - q.ys), tints: open ? null : new Map(all.map((x) => [x.id, colours.get(a.homeOf(x)) ?? c.colour])),
        total: all.length, from: all.reduce((m, x) => Math.min(m, x.ys), Infinity), to: all.reduce((m, x) => Math.max(m, x.ye), -Infinity),
      };
      rows.set(c.id, ch);
      if (!alone) put({ id: c.id, chapter: c.id, event: null, depth, inset: HEAD + IN_CHAPTER * depth, under: null, held: all.length, open, h: HEADING });
      if (open) events(ch, mine, depth);
    }
    for (const k of inside.get(c.id) ?? []) chapter(k, depth + 1, hid || !open);
  };
  for (const c of inside.get(null) ?? []) chapter(c, 0, false);
  const way = (event: string): string[] => {
    const home = homes.get(event), keys: string[] = [];
    if (home === undefined) return keys;
    for (let c: string | null = home; c; c = up.get(c) ?? null) keys.push(foldOf.chapter(c));
    for (let h = held.get(home)?.get(event); h; h = held.get(home)!.get(h)) keys.push(foldOf.event(h));
    return keys;
  };
  return { lines, height: y, rows, at: new Map(lines.map((l, i) => [l.id, i])), folds, way };
}

/** The lines on the years: each event's bar with its name beside it, after it, or before it where it would run out of the view. */
export function listRows(list: List, s: Scale, from: number, to: number, wide: (x: Item) => number): Rows {
  const va = xOf(s, from), vb = xOf(s, to), plain = { first: 0, step: 0, cards: null, pins: [], slid: null, gone: null, ranks: null, deep: 0, next: null, last: null };
  const rows = list.lines.map((l): Row => {
    const x = l.event, base = { ...plain, id: l.id, y: l.y, h: l.h, line: l.h / 2 };
    if (!x) return { ...base, look: 'shut', names: null, inView: 0 };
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
  for (let k = i; k < list.lines.length && list.lines[k].y < scroll + HEADING; k++) if (!list.lines[k].event && list.lines[k].y > scroll) { next = list.lines[k]; break; }
  return { line: list.lines[at], y: Math.min(0, (next?.y ?? Infinity) - scroll - HEADING) };
}
