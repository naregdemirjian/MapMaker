// The List written as an outline (D689): where a new event is being written, and the next one after it; events put into the
// one above them, a level out, or among those beside them, by the keys, a menu or the hand. What stands where is the domain's
// (`event-place.ts`); here it is read from the List as it is shown (latest first, or by a column).
import { isNoDate } from '../../core-time/index.ts';
import { homeChapter, UNSORTED } from '../../domain/chapters.ts';
import { moveInList, putInList, standing, takeOut } from '../../domain/event-place.ts';
import * as cmd from '../../domain/commands.ts';
import { undated } from '../../world-model/schema.ts';
import { store, type MenuItem } from '../store.ts';
import { addEvent, addLines, putByHand, type Into, type Typed } from './adding.ts';
import { aboveIn, beneath, comesAfter, foldOf, type List, type ListLine, type Writing } from './list.ts';

/** A new event being written: its place; `said`: the level is the user's own word, whatever date it gets (else its dates decide). */
export interface WritingNow extends Writing { said: boolean; /** Where the one before it was written: there again, once that is undone. */ earlier?: WritingNow }
/** The place it has now: what it was to stand beneath, or in, may have been undone. */
export function stillThere(w: WritingNow): WritingNow {
  const has = (id: string | null) => id === null || !!store.world!.get('event', id);
  let at: WritingNow | undefined = w;
  while (at && !(has(at.under) && has(at.below))) at = at.earlier;
  return at ?? w;
}
const nameOf = (id: string): string => store.world!.get('event', id)?.name ?? '';
const plural = (n: number): string => (n === 1 ? 'one event' : `${n} events`);
export const chapterInto = (chapter: string): Into => (chapter === UNSORTED ? null : { id: chapter });

/** Right beneath a line. */
export function writingAt(list: List, l: ListLine): WritingNow {
  const w = beneath(list, l), none = !!w.under && undated(store.world!.get('event', w.under)!);
  return { ...w, said: w.under !== null && (none || (w.below !== null && putByHand(w.below))) };
}
/** What is folded over a place, opened. */
export function openTo(list: List, w: Pick<Writing, 'chapter' | 'under'>): void {
  const keys = new Set([foldOf.chapter(w.chapter), ...(w.under ? [...list.way(w.under), foldOf.event(w.under)] : [])]);
  if (store.collapsed.some((k) => keys.has(k))) store.set({ collapsed: store.collapsed.filter((k) => !keys.has(k)) });
}

/** Beneath one just made there: at the same level, if it is still in it (its dates may have put it elsewhere). */
function beneathMade(list: List, w: WritingNow, id: string): WritingNow {
  const world = store.world!, home = homeChapter(world, id), was = w.chapter === UNSORTED ? null : w.chapter, theme = !!was && world.get('event_group', was)?.kind === 'theme', chapter = home === was || theme ? w.chapter : home ?? UNSORTED;
  if (list.flat) return { chapter, under: null, below: id, said: false };
  const { inside } = standing(world, home), over = (x: string): string | null => inside.get(x) ?? null;
  let at: string = id;
  while (over(at) !== null && over(at) !== w.under) at = over(at)!;
  return chapter === w.chapter && over(at) === w.under ? { ...w, below: at } : { chapter, under: over(id), below: id, said: over(id) !== null && putByHand(id) };
}
/** The event written there, made in one step; `next`: where the one after it is written. Null: refused (and said why). */
export function addAt(list: List, w: WritingNow, t: Typed): { id: string; next: WritingNow } | null {
  const same = JSON.stringify(t.into) === JSON.stringify(chapterInto(w.chapter)), place = !same ? undefined : isNoDate(t.start) ? { under: w.under, after: comesAfter(list, w) } : w.said ? { under: w.under, own: w.under === null } : undefined;
  const id = addEvent({ ...t, place });
  return id ? { id, next: { ...beneathMade(list, w, id), earlier: w } } : null;
}
/** Lines pasted there. */
export function addLinesAt(list: List, w: WritingNow, text: string): { ids: string[]; next: WritingNow } | null {
  const ids = addLines(text, chapterInto(w.chapter), { under: w.under, after: comesAfter(list, w), said: w.said });
  if (!ids) return null;
  // (Beneath the last of them that stands at that level.)
  const { inside } = standing(store.world!, homeChapter(store.world!, ids[ids.length - 1])), top = [...ids].reverse().find((id) => (inside.get(id) ?? null) === w.under);
  return { ids, next: { ...beneathMade(list, w, top ?? ids[ids.length - 1]), earlier: w } };
}

// ---- events there are

const flat = (list: List): boolean => { if (list.flat) store.toast('Sorted by a column, no event stands inside another here: sort them by date first.', 'refusal'); return list.flat; };
/** Of some events the one whose line comes first, of those in no other of them. */
const firstOf = (list: List, ids: readonly string[]): string | undefined => {
  const all = new Set(ids), inOne = (id: string) => { for (let up = list.holder(id); up; up = list.holder(up)) if (all.has(up)) return true; return false; };
  return list.lines.find((l) => l.event && all.has(l.event.id) && !inOne(l.event.id))?.event!.id;
};
/** The event some would become part of, a level in: the one above the first of them. */
export const overThem = (list: List, ids: readonly string[]): string | null => { const id = firstOf(list, ids); return id ? aboveIn(list, id) : null; };
/** Tab: into the one above them. */
export function putInside(list: List, ids: readonly string[]): boolean {
  if (!ids.length || flat(list)) return false;
  const up = overThem(list, ids);
  if (!up) { store.toast(`${ids.length === 1 ? `“${nameOf(ids[0])}” has` : 'They have'} no event above ${ids.length === 1 ? 'it' : 'them'} to be part of.`, 'refusal'); return false; }
  if (!store.did((w) => putInList(w, ids, { under: up, ...(list.down ? { after: null } : {}) }))) return false;
  openTo(list, { chapter: list.home(up)!, under: up });
  return true;
}
/** Shift+Tab: a level out. */
export const putOutside = (list: List, ids: readonly string[]): boolean => !!ids.length && !flat(list) && store.did((w) => takeOut(w, ids));
/** Alt with ↑ or ↓: past the one beside them, as it is shown. */
export const putPast = (list: List, ids: readonly string[], by: -1 | 1): boolean => !!ids.length && !flat(list) && store.did((w) => moveInList(w, ids, list.down ? (-by as -1 | 1) : by));

/** What the menu of events has for their places in the List. */
export function placeItems(list: List, ids: readonly string[]): MenuItem[] {
  if (list.flat) return [];
  const first = firstOf(list, ids), up = overThem(list, ids), holder = first ? list.holder(first) : null, one = ids.length === 1 ? store.world!.get('event', ids[0]) : undefined;
  return [
    { label: up ? `Part of “${nameOf(up)}”` : 'Part of the one above', shortcut: 'Tab', disabled: !up, why: 'No event stands above it at its level', testId: 'event-into', run: () => void putInside(list, ids) },
    ...(holder ? [{ label: `Not part of “${nameOf(holder)}”`, shortcut: 'Shift+Tab', testId: 'event-apart', run: () => void putOutside(list, ids) }] : []),
    ...(one && cmd.eventApart(one.presentation) ? [{ label: 'Inside longer events again', testId: 'event-inside', run: () => void store.did((w) => cmd.setEventApart(w, one.id, false)) }] : []),
  ];
}

// ---- the hand

/** Where events in the hand would go: the line marked, and where at it; and what is done. */
export interface Dropping { line: string; where: 'above' | 'on' | 'below'; inset: number; chapter: string; under: string | null; after?: string | null; says: string }
/** `f`: how far down the line (0 to 1). Null: nothing would change, or it cannot go there. */
export function dropAt(list: List, ids: readonly string[], l: ListLine, f: number): Dropping | null {
  const carried = new Set(ids), home = l.chapter, title = home === UNSORTED ? 'no chapter' : `“${store.world!.get('event_group', home)?.name ?? ''}”`, from = new Set(ids.map((id) => list.home(id)));
  const elsewhere = from.size > 1 || !from.has(home), whole = (where: Dropping['where']): Dropping | null => (elsewhere ? { line: l.id, where, inset: l.inset, chapter: home, under: null, says: `Into ${title}` } : null);
  if (l.extra) return elsewhere ? whole('above') : null;
  if (!l.event) return whole('on');
  if (list.flat) return whole('on');
  for (let up: string | null = l.event.id; up; up = list.holder(up)) if (carried.has(up)) return null;
  const T = l.event.id;
  if (f >= 0.28 && f <= 0.72) return ids.every((id) => list.holder(id) === T) ? null : { line: l.id, where: 'on', inset: l.inset, chapter: home, under: T, ...(list.down ? { after: null } : {}), says: `Part of “${nameOf(T)}”` };
  const w: Writing = f > 0.5 ? beneath(list, l) : { chapter: home, under: list.holder(T), below: aboveIn(list, T) };
  // (What it would come after is in the hand itself: the one before that.)
  const beside = [...list.level(home, w.under)];
  if (list.down) beside.reverse();
  let after = comesAfter(list, w) ?? null;
  while (after !== null && carried.has(after)) after = beside[beside.indexOf(after) - 1] ?? null;
  const waits = ids.filter((id) => undated(store.world!.get('event', id)!)), same = !elsewhere && ids.every((id) => list.holder(id) === w.under);
  if (same && (!waits.length || (ids.length === 1 && (beside[beside.indexOf(ids[0]) - 1] ?? null) === after))) return null;
  return { line: l.id, where: f > 0.5 ? 'below' : 'above', inset: f > 0.5 && w.under === T ? l.inset + 18 : l.inset, chapter: home, under: w.under, after, says: w.under && !same ? `Part of “${nameOf(w.under)}”` : elsewhere ? `Into ${title}` : same ? 'Here' : 'On its own' };
}
export function dropped(list: List, ids: readonly string[], d: Dropping): void {
  const theme = store.world!.get('event_group', d.chapter)?.kind === 'theme';
  if (theme && !d.under) { store.did((w) => cmd.addEventsToGroup(w, [...ids], d.chapter)); return; }
  if (store.did((w) => putInList(w, ids, { under: d.under, after: d.after, chapter: d.under ? undefined : d.chapter === UNSORTED ? null : d.chapter }))) openTo(list, d);
}
export const carriedSays = (ids: readonly string[]): string => (ids.length === 1 ? nameOf(ids[0]) : plural(ids.length));
