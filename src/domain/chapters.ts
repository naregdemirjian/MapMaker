// Chapters (D656, D673): the parts of the story, as a book has them. A chapter is a group of events (D8) that can hold
// chapters of its own; an event has one home chapter and can show in others too; a theme is a label across chapters
// (travellers, trade), a way to look and no home. Here only what is read from them, with no change made
// (domain/commands.ts makes, moves and deletes them).
import type { World } from '../world-model/world.ts';
import { isBaseEvent, type EventGroupRow, type EventGroupMemberRow } from '../world-model/schema.ts';
import { compare, fromStore, type Instant } from '../core-time/index.ts';

/** Where a chapter stands in the work on it; '' where the user has not said. */
export type ChapterStatus = '' | 'planned' | 'working' | 'check' | 'done';
export const CHAPTER_STATUSES: Array<{ id: ChapterStatus; name: string }> = [
  { id: '', name: 'Not said' }, { id: 'planned', name: 'Planned' }, { id: 'working', name: 'Working on' }, { id: 'check', name: 'To check' }, { id: 'done', name: 'Done' },
];
/** What a chapter keeps beside its name, colour and place (JSON in event_group.settings); nothing is set until the user sets it. */
export interface ChapterSettings {
  /** Its years, where they are set by hand; else its events' first to last. */
  from?: [number, number]; to?: [number, number];
  summary?: string; status?: ChapterStatus;
  /** The picture chosen for it: a map as it was seen at a date (else the map at its end). */
  cover?: { space: string; day: number; ms: number; camera: Record<string, unknown> };
}
export function chapterSettings(g: Pick<EventGroupRow, 'settings'>): ChapterSettings {
  if (!g.settings || g.settings === '{}') return {};
  try { const v = JSON.parse(g.settings) as unknown; return v && typeof v === 'object' ? v as ChapterSettings : {}; } catch { return {}; }
}
export const isTheme = (g: Pick<EventGroupRow, 'kind'> | null | undefined): boolean => g?.kind === 'theme';

/** Events that are in no chapter (they may have themes), where a chapter's id is asked for. */
export const UNSORTED = '__ungrouped';

export interface ChapterNode { id: string; row: EventGroupRow; depth: number; parent: string | null; /** Those just inside it, in order. */ inside: string[]; theme: boolean }
interface Index {
  key: string; tree: ChapterNode[]; byId: Map<string, ChapterNode>; within: Map<string, Set<string>>;
  /** Of every event in any: its chapters and themes in the tree's order; and its home. */
  of: Map<string, string[]>; home: Map<string, string>;
}
const kept = new WeakMap<World, Index>();

function index(world: World): Index {
  const key = `${world.tableRevision('event_group')}|${world.tableRevision('event_group_member')}`, was = kept.get(world);
  if (was?.key === key) return was;
  const rows = [...world.rows('event_group')].sort((a, b) => a.sort_order - b.sort_order || a.created_seq - b.created_seq || a.name.localeCompare(b.name));
  const known = new Map(rows.map((r) => [r.id, r]));
  // (One whose chapter is gone, or that would be inside itself, stands by itself; a theme always does.)
  const parentOf = (r: EventGroupRow): string | null => {
    if (isTheme(r) || !r.parent_id) return null;
    const p = known.get(r.parent_id);
    if (!p || isTheme(p)) return null;
    for (let at: EventGroupRow | undefined = p, n = 0; at; at = at.parent_id ? known.get(at.parent_id) : undefined) if (at.id === r.id || ++n > 99) return null;
    return p.id;
  };
  const inside = new Map<string | null, EventGroupRow[]>();
  for (const r of rows) { const p = parentOf(r), l = inside.get(p); if (l) l.push(r); else inside.set(p, [r]); }
  const tree: ChapterNode[] = [], byId = new Map<string, ChapterNode>(), within = new Map<string, Set<string>>();
  const put = (r: EventGroupRow, depth: number, parent: string | null): Set<string> => {
    const kids = inside.get(r.id) ?? [], node: ChapterNode = { id: r.id, row: r, depth, parent, inside: kids.map((k) => k.id), theme: isTheme(r) }, all = new Set([r.id]);
    tree.push(node); byId.set(r.id, node);
    for (const k of kids) for (const x of put(k, depth + 1, r.id)) all.add(x);
    within.set(r.id, all);
    return all;
  };
  const top = inside.get(null) ?? [];
  for (const r of top) if (!isTheme(r)) put(r, 0, null);
  for (const r of top) if (isTheme(r)) put(r, 0, null);
  const place = new Map(tree.map((n, i) => [n.id, i])), of = new Map<string, string[]>(), home = new Map<string, string>();
  for (const m of world.rows('event_group_member')) {
    if (!place.has(m.group_id)) continue;
    const l = of.get(m.event_id);
    if (l) l.push(m.group_id); else of.set(m.event_id, [m.group_id]);
    if (m.home && !byId.get(m.group_id)!.theme) home.set(m.event_id, m.group_id);
  }
  for (const [e, l] of of) {
    if (l.length > 1) l.sort((a, b) => place.get(a)! - place.get(b)!);
    if (!home.has(e)) { const h = l.find((g) => !byId.get(g)!.theme); if (h) home.set(e, h); }
  }
  const made: Index = { key, tree, byId, within, of, home };
  kept.set(world, made);
  return made;
}

/** The chapters in their order, each with those inside it after it; then the themes. */
export const chapterTree = (world: World): ChapterNode[] => index(world).tree;
export const chapterNode = (world: World, id: string): ChapterNode | undefined => index(world).byId.get(id);
/** A chapter and every one inside it. */
export const chapterWithin = (world: World, id: string): ReadonlySet<string> => index(world).within.get(id) ?? new Set();
/** The chapters over one, from the outermost to itself. */
export function chapterPath(world: World, id: string): EventGroupRow[] {
  const out: EventGroupRow[] = [];
  for (let n = chapterNode(world, id); n; n = n.parent ? chapterNode(world, n.parent) : undefined) out.unshift(n.row);
  return out;
}
/** A chapter's name with those it is inside: "Reign › West". */
export const chapterTitle = (world: World, id: string): string => chapterPath(world, id).map((g) => g.name).join(' › ');
/** The chapters and themes an event is in, in the tree's order. */
export const chaptersOfEvent = (world: World, eventId: string): string[] => index(world).of.get(eventId) ?? [];
/** An event's home chapter: the one chosen, or the first it is in; null: it waits, unsorted. */
export const homeChapter = (world: World, eventId: string): string | null => index(world).home.get(eventId) ?? null;

/** Whether an event is in a chapter or one inside it (or under a theme; `UNSORTED`: in no chapter). */
export function inChapter(world: World, eventId: string, chapter: string): boolean {
  const x = index(world);
  if (chapter === UNSORTED) return !x.home.has(eventId);
  const all = x.within.get(chapter), of = x.of.get(eventId);
  return !!all && !!of && of.some((g) => all.has(g));
}

/** How many events each chapter holds, those inside it counted once with it; `UNSORTED`: how many wait. */
export function chapterCounts(world: World, events: Iterable<{ id: string }>): Map<string, number> {
  const x = index(world), out = new Map<string, number>(), add = (k: string) => out.set(k, (out.get(k) ?? 0) + 1);
  for (const e of events) {
    if (isBaseEvent(e.id)) continue;
    if (!x.home.has(e.id)) add(UNSORTED);
    const in_ = new Set<string>();
    for (const g of x.of.get(e.id) ?? []) for (let n = x.byId.get(g); n && !in_.has(n.id); n = n.parent ? x.byId.get(n.parent) : undefined) in_.add(n.id);
    for (const g of in_) add(g);
  }
  return out;
}

/** The years of a chapter: those set by hand, else its events' first to last (those inside it with them); null where it has neither. */
export function chapterSpan(world: World, id: string, events: Iterable<{ id: string; start_day: number; start_ms: number; end_day: number | null; end_ms: number | null }>): { from: Instant; to: Instant; own: boolean } | null {
  const row = chapterNode(world, id)?.row, set = row ? chapterSettings(row) : {};
  let from: Instant | null = null, to: Instant | null = null;
  if (!set.from || !set.to) for (const e of events) {
    if (isBaseEvent(e.id) || !inChapter(world, e.id, id) || !Number.isFinite(e.start_day) || Math.abs(e.start_day) >= 1e12) continue;
    const a = fromStore(e.start_day, e.start_ms), b = e.end_day !== null && Math.abs(e.end_day) < 1e12 ? fromStore(e.end_day, e.end_ms ?? 0) : a;
    if (!from || compare(a, from) < 0) from = a;
    if (!to || compare(b, to) > 0) to = b;
  }
  if (set.from) from = fromStore(set.from[0], set.from[1]);
  if (set.to) to = fromStore(set.to[0], set.to[1]);
  if (!from && !to) return null;
  from ??= to!; to ??= from;
  return compare(from, to) <= 0 ? { from, to, own: !!(set.from || set.to) } : { from: to, to: from, own: true };
}

/** What a chapter holds: how many events, and from when to when (`own`: years set by hand). */
export interface ChapterFacts { count: number; from: Instant | null; to: Instant | null; own: boolean }
/** Every chapter's and theme's facts at once (`UNSORTED`: of those that wait), as `chapterCounts` and `chapterSpan` give them one by one. */
export function chapterFacts(world: World, events: Iterable<{ id: string; start_day: number; start_ms: number; end_day: number | null; end_ms: number | null }>): Map<string, ChapterFacts> {
  const x = index(world), out = new Map<string, ChapterFacts>();
  const of = (id: string): ChapterFacts => { let f = out.get(id); if (!f) out.set(id, (f = { count: 0, from: null, to: null, own: false })); return f; };
  for (const e of events) {
    if (isBaseEvent(e.id)) continue;
    const in_ = new Set<string>(x.home.has(e.id) ? [] : [UNSORTED]);
    for (const g of x.of.get(e.id) ?? []) for (let n = x.byId.get(g); n && !in_.has(n.id); n = n.parent ? x.byId.get(n.parent) : undefined) in_.add(n.id);
    const dated = Number.isFinite(e.start_day) && Math.abs(e.start_day) < 1e12;
    const a = dated ? fromStore(e.start_day, e.start_ms) : null, b = !a ? null : e.end_day !== null && Math.abs(e.end_day) < 1e12 ? fromStore(e.end_day, e.end_ms ?? 0) : a;
    for (const g of in_) {
      const f = of(g);
      f.count++;
      if (a && (!f.from || compare(a, f.from) < 0)) f.from = a;
      if (b && (!f.to || compare(b, f.to) > 0)) f.to = b;
    }
  }
  for (const n of x.tree) {
    const set = chapterSettings(n.row), f = of(n.id);
    if (!set.from && !set.to) continue;
    f.own = true;
    if (set.from) f.from = fromStore(set.from[0], set.from[1]);
    if (set.to) f.to = fromStore(set.to[0], set.to[1]);
    f.from ??= f.to; f.to ??= f.from;
    if (compare(f.from!, f.to!) > 0) [f.from, f.to] = [f.to, f.from];
  }
  return out;
}

/** An event's rows in chapters, as they are kept. */
export const membersOf = (world: World, eventId: string): EventGroupMemberRow[] => world.rows('event_group_member').filter((m) => m.event_id === eventId);
