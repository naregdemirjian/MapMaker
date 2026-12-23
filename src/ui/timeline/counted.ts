// Events with no room for their names ("+5"), on the Timeline page's rows and on History's timeline (D685, D692): what is said
// of them while they are pointed at, and the list a click opens.
import { fromStore } from '../../core-time/index.ts';
import { whenSays } from '../../domain/event-when.ts';
import { calendarNow } from '../calendar-now.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { store, type MenuItem } from '../store.ts';
import type { CardSays } from '../time/ChangeCard.tsx';
import { chooseEvent } from './acts.ts';
import { yearsToFit } from './rows.ts';
import type { Item } from './story.ts';

const itemsOf = (all: ReadonlyMap<string, Item>, ids: readonly string[]): Item[] => ids.flatMap((id) => all.get(id) ?? []).sort((a, b) => a.ys - b.ys);

/** The years brought closer in to them. */
export function closerIn(all: ReadonlyMap<string, Item>, ids: readonly string[]): void {
  const list = itemsOf(all, ids), f = yearsToFit(Math.min(...list.map((q) => q.ys)), Math.max(...list.map((q) => q.ys)), list.some((q) => q.e.start_ms !== 0)), pad = (f.end - f.start) * 0.12;
  store.set({ timeline: { start: f.start - pad, end: f.end + pad } });
}

/** Each with its date, and closer in to all of them. */
export function listCounted(e: { clientX: number; clientY: number; preventDefault: () => void }, all: ReadonlyMap<string, Item>, ids: readonly string[], chosen: (id: string) => boolean): void {
  const list = itemsOf(all, ids), cal = calendarNow();
  openMenu(e, [{ label: 'Zoom to them', testId: 'tl-count-zoom', run: () => closerIn(all, ids) }, 'divider',
    ...list.map((q): MenuItem => ({ label: q.name, note: whenSays(fromStore(q.e.start_day, q.e.start_ms), q.e.end_day === null ? null : fromStore(q.e.end_day, q.e.end_ms ?? 0), cal, q.e.precision, true), checked: chosen(q.id) || undefined, testId: `tl-count-${q.name}`, run: () => chooseEvent(q.id) }))], `${list.length} events`);
}

/** The first of them by name, on the small card beside the pointer. */
export const countedSays = (all: ReadonlyMap<string, Item>, ids: readonly string[]): CardSays => ({
  title: `${ids.length} ${ids.length === 1 ? 'event' : 'events'}`, when: '', lines: [...ids.slice(0, 6).map((id) => all.get(id)?.name ?? ''), ...(ids.length > 6 ? [`and ${ids.length - 6} more`] : [])], foot: 'Click: the list; or closer in to all of them', lit: null,
});
