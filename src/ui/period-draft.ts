// Periods in the making (D658, D687): one dragged along the top of a timeline, an end pulled, one whose box is open. They
// are drawn as they will be in every timeline in sight before anything is kept, and apart from the app's own state, so that a
// letter typed into a name, or a drag, draws the periods alone.
import { useSyncExternalStore } from 'react';
import { periodLanes, periodRows, periods, periodSeen, type Period, type PeriodLane, type PeriodRow } from '../domain/periods.ts';
import type { World } from '../world-model/world.ts';
import { chapterNow } from './chapter.ts';
import { store } from './store.ts';

/** (Pixels of the window.) What a box stands beside: how far along, and from where to where down. */
export interface BoxAt { x: number; y0: number; y1: number }
/** The box of the first of those held: a new one (`fresh`), or one there is; `touched`: something of it was said there. */
export interface PeriodBox { fresh: boolean; touched: boolean; at: BoxAt | null; project: string }
/** What of the first the hand has: an end, or all of it. (While it has something the timelines keep the room they have for periods.) */
export type Held = 'start' | 'end' | 'whole';
interface Making { held: readonly Period[]; box: PeriodBox | null; hand: Held | null }

const NOTHING: Making = { held: [], box: null, hand: null };
let now = NOTHING, least = { all: 0, history: 0 };
const listeners = new Set<() => void>();
function put(next: Making): void {
  now = next;
  const w = store.world;
  least = next.hand && w ? { all: Math.max(least.all, shownPeriods(w).lanes.length), history: Math.max(least.history, shownPeriods(w, true).lanes.length) } : { all: 0, history: 0 };
  for (const f of listeners) f();
}
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const makingNow = (): Making => now;
export const useMaking = (): Making => useSyncExternalStore(listen, makingNow);

/** Held in the hand as they are at this moment (an open box stays with the first of them). */
export function holdPeriods(held: readonly Period[], hand: Held): void { put({ held, box: now.box && { ...now.box, touched: true }, hand }); }
/** Out of the hand: with an open box they wait there (`as`: as they were before); else they are as they were kept. */
export function letGoPeriods(as?: readonly Period[]): void { if (now.box) put({ ...now, ...(as ? { held: as } : {}), hand: null }); else forgetHeld(); }
/** The box opened, for one there is or a new one. `at`: where it stands; null: wherever a timeline in sight shows it. */
export function boxPeriod(p: Period, fresh: boolean, at: BoxAt | null): void { put({ held: [p], box: { fresh, touched: false, at, project: store.projectId ?? '' }, hand: null }); }
/** Something of it said in its box. */
export function changeBoxed(how: Partial<Period>): void { const [p, ...rest] = now.held; if (p && now.box) put({ held: [{ ...p, ...how }, ...rest], box: { ...now.box, touched: true }, hand: null }); }
/** (As with an event's boxes, D686) The press that closed the box does nothing more on an empty place. */
let closing = -1;
export const boxClosedBy = (e: { timeStamp: number }, now_ = false): boolean => { if (now_) closing = e.timeStamp; return closing === e.timeStamp; };
/** Nothing in the making any more. */
export function forgetHeld(): void { if (now !== NOTHING) put(NOTHING); }

/** A timeline in sight that shows periods: where one stands in the window, and whether one in the making is at a place of it. */
export interface BandThere { at: (id: string) => BoxAt | null; holds: (x: number, y: number) => boolean }
const there = new Set<BandThere>();
export function bandThere(b: BandThere): () => void { there.add(b); return () => { there.delete(b); }; }
export const standsAt = (id: string): BoxAt | null => { for (const b of there) { const at = b.at(id); if (at) return at; } return null; };
export const heldUnder = (e: { clientX: number; clientY: number }): boolean => [...there].some((b) => b.holds(e.clientX, e.clientY));

export interface Shown { list: readonly Period[]; rows: readonly PeriodRow[]; lanes: readonly PeriodLane[]; held: ReadonlySet<string> }
interface Kept { w: World; all: readonly Period[]; rows: readonly PeriodRow[]; held: readonly Period[]; hand: boolean; chapter: string | null; tree: number; out: Shown }
const kept: { all: Kept | null; history: Kept | null } = { all: null, history: null };
/** The periods seen now, with those in the making in their places: those of the rows shown, on the chapter gone into, and (`history`) those also on History's timeline. The same until something of it changes. */
export function shownPeriods(w: World, history = false): Shown {
  const key = history ? 'history' : 'all', all = periods(w), rows = periodRows(w), { held } = now, hand = !!now.hand, chapter = chapterNow(), tree = w.tableRevision('event_group'), was = kept[key];
  if (was && was.w === w && was.all === all && was.rows === rows && was.held === held && was.hand === hand && was.chapter === chapter && was.tree === tree) return was.out;
  const ids = new Set(held.map((p) => p.id)), into = new Set(held.map((p) => p.row)), open = rows.map((r) => (r.hidden && into.has(r.id) ? { ...r, hidden: false } : r)), shown = new Set(open.filter((r) => !r.hidden).map((r) => r.id));
  const list = [...all.filter((p) => !ids.has(p.id)), ...held].filter((p) => shown.has(p.row) && (ids.has(p.id) || periodSeen(w, p, chapter)) && (!history || p.history));
  // (A row left by the one in the hand keeps its line until that is let go, so that it can be put back.)
  const lanes = periodLanes(open, list, now.hand ? new Set(held.flatMap((p) => all.find((q) => q.id === p.id)?.row ?? [])) : undefined), out: Shown = { list, rows: open, lanes: history ? lanes.filter((l) => l.list.length) : lanes, held: ids };
  kept[key] = { w, all, rows, held, hand, chapter, tree, out };
  return out;
}
/** How many lines of them there are: what is laid out by it is laid anew only when that changes (and gives no room back under the hand). */
export const useLanes = (history = false): number => useSyncExternalStore(listen, () => (store.world ? Math.max(shownPeriods(store.world, history).lanes.length, history ? least.history : least.all) : 0));
