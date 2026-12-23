// What the Timeline page shows (D659, D685): the events of the timeline viewed, chapter by chapter, with what the rows
// need to know of each. An event stands in the row of every chapter it is in, a theme's too. The chapters inside a
// chapter have rows of their own, or stand all together in its one row: as the user folds them, and until then as the
// height allows. Worked out from what it is given alone.
import type { World } from '../../world-model/world.ts';
import { hasDate, type EventRow } from '../../world-model/schema.ts';
import { fromStore, toApproxYear } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { chaptersOfEvent, chapterTree, homeChapter, UNSORTED, type ChapterNode } from '../../domain/chapters.ts';
import { eventFacts } from '../../domain/event-table.ts';
import { holders, placeOf, type Place } from '../../domain/event-outline.ts';
import { keyEvents } from '../../domain/key-events.ts';
import type { RowChapter, RowEvent } from './rows.ts';

/** An event of the page. */
export interface Item extends RowEvent {
  e: EventRow;
  /** Its name as it is written there: an alternative not in use says so. */
  name: string; off: boolean;
  /** How many places of land change hands in it. */
  land: number;
  /** The chapters and themes it is in. */
  of: readonly string[];
  /** (D689) It has no date yet: `ys` and `ye` are no years (later than all, and earlier). */
  waits?: true;
}
/** A chapter's row. */
export interface Chapter extends RowChapter {
  name: string; colour: string; depth: number; theme: boolean;
  events: Item[];
  /** The chapters inside it: as rows of their own under it (true), or all together in its one row (false); null: it has none. */
  open: boolean | null;
  /** How many chapters are inside it. */
  parts: number;
  /** How many events it has, those of the chapters inside it with them, and their years, first to last. */
  total: number; from: number; to: number;
  /** (D689) How many more there are with no date yet. */
  waits?: number;
  /** (D690) Of a heading of the List: how many places of land change hands in them, and how many of them are still to draw. */
  land?: number; undrawn?: number;
  /** All together: the colour of the chapter each event is in. */
  tints: ReadonlyMap<string, string> | null;
}
export interface Story {
  chapters: Chapter[]; items: ReadonlyMap<string, Item>;
  /** (D689) Those with no date yet, as they were written down: in no row, waiting beside them. */
  waits: readonly Item[];
  /** The first start and the last end (years), and whether an event has an hour of its own; null: no events. */
  span: { from: number; to: number; hours: boolean } | null;
}

/** What is asked of it. */
export interface Asks {
  /** The chapters shown (null: every one), and the one the user is in. */
  filter: ReadonlySet<string> | null; chapter: string | null;
  /** What was folded or opened by hand (see `keyOf`). */
  folded: ReadonlySet<string>;
  /** The height there is for rows. */
  room: number;
  /** The events found by their names: named before all others; `only`: they alone. */
  found: ReadonlySet<string> | null; only: boolean;
  /** How wide a name is at full size, and small. */
  widths: (name: string, key: boolean) => readonly [number, number];
}
/** By hand: folded to a line; its chapters as rows; all together in its one row. */
export const keyOf = { line: (id: string) => `tl:${id}`, rows: (id: string) => `tl:in:${id}`, one: (id: string) => `tl:one:${id}` };

/** The colours of what is in no chapter: alone, and beside chapters. */
export const PLAIN = '#4f7ca8', LOOSE = '#8b929c';
/** (Pixels.) A row at its least, by which the chapters inside others open by themselves; the star before a key event's name; a dot for each other chapter after it. */
const LEAST_ROW = 62;
export const STAR = 15, ALSO = 6, ALSO_MOST = 3;
/** How much room the dots of an event's other chapters take after its name. */
export const alsoWidth = (n: number): number => (n > 1 ? 4 + Math.min(ALSO_MOST, n - 1) * ALSO : 0);

const items = new WeakMap<World, { key: string; of: Map<string, Item> }>();
/** The events, each once (kept while nothing of them changes). */
function itemsOf(w: World, events: readonly EventRow[], a: Pick<Asks, 'found' | 'widths'>, sig: string): Map<string, Item> {
  const key = [sig, w.serial, ...(['event', 'effect', 'feature', 'relation', 'event_group', 'event_group_member'] as const).map((t) => w.tableRevision(t))].join('|'), keys = keyEvents(w), was = items.get(w);
  const full = `${key}|${[...keys].join()}|${a.found ? [...a.found].join() : ''}`;
  if (was?.key === full) return was.of;
  const facts = eventFacts(w), of = new Map<string, Item>();
  for (const e of events) {
    const waits = !hasDate(e), ys = waits ? Infinity : toApproxYear(fromStore(e.start_day, e.start_ms)), off = !!e.variant_group && !e.variant_active, name = off ? `${e.name} (inactive variant)` : e.name, star = keys.has(e.id), at = chaptersOfEvent(w, e.id), more = (star ? STAR : 0) + alsoWidth(at.length), f = facts.get(e.id);
    const [big, small] = a.widths(name, star);
    of.set(e.id, { id: e.id, e, name, off, ...(waits ? { waits } : {}), ys, ye: waits ? -Infinity : e.end_day === null ? ys : Math.max(ys, toApproxYear(fromStore(e.end_day, e.end_ms ?? 0))), w: big + more, small: small + more, key: star, asked: a.found?.has(e.id), weight: f ? f.land || f.drawn : 0, land: f?.land ?? 0, of: at });
  }
  items.set(w, { key: full, of });
  return of;
}

/** The chapters' rows with their events. `events`: those of the timeline viewed, by their start, those with no date yet after them; `sig`: what they and their widths hang on besides the project. */
export function storyOf(w: World, events: readonly EventRow[], a: Asks, sig = ''): Story {
  const all = itemsOf(w, events, a, sig), tree = chapterTree(w), shownRow = (id: string) => !a.filter || a.filter.has(id), apart = cmd.groupsApart(w);
  const places = new Map<string, Place>(), place = (e: EventRow): Place => { let p = places.get(e.id); if (!p) places.set(e.id, (p = placeOf(e.presentation))); return p; };
  // ---- the events of each chapter shown; under a theme alone they wait all the same, unsorted (D673)
  const own = new Map<string, Item[]>(), add = (id: string, x: Item) => { const l = own.get(id); if (l) l.push(x); else own.set(id, [x]); }, seen = new Map<string, Item>(), waits: Item[] = [], waitsIn = new Map<string, string[]>();
  for (const x of all.values()) {
    if (!cmd.eventShown(w, x.id, a.filter) || (a.only && a.found && !x.asked)) continue;
    const at = x.of.filter(shownRow);
    if (x.waits) { waits.push(x); for (const g of at) waitsIn.set(g, [...(waitsIn.get(g) ?? []), x.id]); continue; }
    seen.set(x.id, x);
    for (const g of at) add(g, x);
    if (!at.length || (!homeChapter(w, x.id) && shownRow(UNSORTED))) add(UNSORTED, x);
  }
  const nodes = tree.filter((n) => shownRow(n.id)), by = new Map(tree.map((n) => [n.id, n]));
  /** The nearest chapter shown that one is inside. */
  const over = (n: ChapterNode): ChapterNode | null => { for (let up = n.parent ? by.get(n.parent) : undefined; up; up = up.parent ? by.get(up.parent) : undefined) if (shownRow(up.id)) return up; return null; };
  const inside = new Map<string, ChapterNode[]>();
  for (const n of nodes) { const up = over(n); if (up) { const l = inside.get(up.id); if (l) l.push(n); else inside.set(up.id, [n]); } }
  const rowsIfOpen = nodes.length + (own.has(UNSORTED) ? 1 : 0);
  const isOpen = (n: ChapterNode): boolean => a.chapter === n.id || a.folded.has(keyOf.rows(n.id)) || (!a.folded.has(keyOf.one(n.id)) && rowsIfOpen * LEAST_ROW <= a.room);
  const waitsWith = (id: string): string[] => [...(waitsIn.get(id) ?? []), ...(inside.get(id) ?? []).flatMap((k) => waitsWith(k.id))];
  const withThose = (n: ChapterNode): Item[] => { const kids = inside.get(n.id); return kids ? [...(own.get(n.id) ?? []), ...kids.flatMap(withThose)] : own.get(n.id) ?? []; };
  const sorted = (l: Item[]): Item[] => { const once = [...new Set(l)]; return once.length === l.length && once.every((x, i) => !i || once[i - 1].ys <= x.ys) ? once : once.sort((p, q) => p.ys - q.ys || p.e.start_day - q.e.start_day || p.e.start_ms - q.e.start_ms); };

  const row = (id: string, base: Pick<Chapter, 'name' | 'colour' | 'depth' | 'theme' | 'open' | 'parts'>, mine: Item[], every: Item[], tints: Chapter['tints']): Chapter => {
    // (Part of one by choice, and within its dates: in it here too. Outside them it stands on its own, at its own.)
    const some = mine.some((x) => place(x.e).partOf), here = some ? new Map(mine.map((x) => [x.id, x])) : null, chosen = (x: Item) => { const h = here?.get(place(x.e).partOf ?? ''); return h && h.ye > h.ys && x.ys >= h.ys && x.ye <= h.ye ? h.id : undefined; };
    const held = apart.has(id) && !some ? new Map<string, string>() : holders(mine.map((x) => ({ id: x.id, name: x.name, start: x.ys, end: x.ye > x.ys ? x.ye : null, apart: apart.has(id) || place(x.e).apart, partOf: chosen(x) })));
    return { id, ...base, events: mine, inside: held, shut: a.folded.has(keyOf.line(id)) || (!mine.length && base.open === true), total: every.length, waits: new Set(waitsWith(id)).size, from: every.reduce((m, x) => Math.min(m, x.ys), Infinity), to: every.reduce((m, x) => Math.max(m, x.ye), -Infinity), tints };
  };
  const chapters: Chapter[] = [], alone = a.only && !!a.found, walk = (n: ChapterNode, depth: number) => {
    const kids = inside.get(n.id) ?? [], open = kids.length ? isOpen(n) : null, every = kids.length ? sorted(withThose(n)) : own.get(n.id) ?? [], mine = open === false ? every : own.get(n.id) ?? [];
    // (Only the events found: a chapter with none of them has no row.)
    if (alone && !every.length) return;
    const colours = open === false ? new Map(every.map((x) => { const g = [...x.of].reverse().find((id) => by.get(id) && !by.get(id)!.theme && shownRow(id)) ?? n.id; return [x.id, by.get(g)!.row.color] as const; })) : null;
    const count = (k: ChapterNode): number => 1 + (inside.get(k.id) ?? []).reduce((s, q) => s + count(q), 0);
    chapters.push(row(n.id, { name: n.row.name, colour: n.row.color, depth, theme: n.theme, open, parts: kids.reduce((s, k) => s + count(k), 0) }, mine, every, colours));
    if (open) for (const k of kids) walk(k, depth + 1);
  };
  const tops = nodes.filter((n) => !over(n));
  for (const n of tops) if (!n.theme) walk(n, 0);
  for (const n of tops) if (n.theme) walk(n, 0);
  const loose = own.get(UNSORTED);
  if (loose || a.chapter === UNSORTED) chapters.push(row(UNSORTED, { name: chapters.length ? 'Unsorted' : 'Events', colour: chapters.length ? LOOSE : PLAIN, depth: 0, theme: false, open: null, parts: 0 }, loose ?? [], loose ?? [], null));

  let from = Infinity, to = -Infinity, hours = false;
  for (const x of seen.values()) { from = Math.min(from, x.ys); to = Math.max(to, x.ye); hours ||= x.e.start_ms !== 0 || (x.e.end_ms ?? 0) !== 0; }
  return { chapters, items: seen, waits, span: seen.size ? { from, to, hours } : null };
}

/** (D692) The one row of History's timeline. */
export const ALL = '__all';
/** (D692) All of them in one row, by their start, each in the colour of the chapter it is told in. (Given the same events and `sig` as `storyOf`.) */
export function allInOne(w: World, events: readonly EventRow[], a: Pick<Asks, 'filter' | 'widths'>, sig = ''): { row: Chapter; items: ReadonlyMap<string, Item>; span: Story['span'] } {
  const items = new Map<string, Item>(), colours = new Map(chapterTree(w).map((n) => [n.id, n.row.color])), none = colours.size ? LOOSE : PLAIN;
  let from = Infinity, to = -Infinity, hours = false;
  for (const x of itemsOf(w, events, { found: null, widths: a.widths }, sig).values()) {
    if (x.waits || !cmd.eventShown(w, x.id, a.filter)) continue;
    items.set(x.id, x);
    from = Math.min(from, x.ys); to = Math.max(to, x.ye); hours ||= x.e.start_ms !== 0 || (x.e.end_ms ?? 0) !== 0;
  }
  const list = [...items.values()], tints = new Map(list.map((x) => [x.id, colours.get(homeChapter(w, x.id) ?? '') ?? none]));
  return { items, span: list.length ? { from, to, hours } : null, row: { id: ALL, name: 'Events', colour: LOOSE, depth: 0, theme: false, open: null, parts: 0, events: list, total: list.length, from, to, tints } };
}
