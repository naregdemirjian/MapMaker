// Events held and moved along a timeline (D245, D677): where they lie, in years, while they are dragged, and their exact dates.
import { store } from '../store.ts';
import { fromStore, toApproxYear, type Instant } from '../../core-time/index.ts';
import { undated } from '../../world-model/schema.ts';

/** An event's dates in years, as dragged (D245). */
export interface Span { id: string; ys: number; ye: number | null }
/** From the first start to the last end (or start) of some events, in years. */
export function spanOf(list: Array<{ ys: number; ye: number | null }>): { a: number; b: number } | null {
  if (!list.length) return null;
  return { a: Math.min(...list.map((x) => x.ys)), b: Math.max(...list.map((x) => x.ye ?? x.ys)) };
}
/** An event's dates in years, as stored (null: no such event, or one with no date yet). */
export function yearsOf(id: string): { ys: number; ye: number | null } | null {
  const e = store.world?.get('event', id);
  if (!e || undated(e)) return null;
  return { ys: toApproxYear(fromStore(e.start_day, e.start_ms)), ye: e.end_day !== null ? toApproxYear(fromStore(e.end_day, e.end_ms ?? 0)) : null };
}
/** An event's dates as stored. */
export function datesOf(id: string): { start: Instant; end: Instant | null } | null {
  const e = store.world?.get('event', id);
  return e && !undated(e) ? { start: fromStore(e.start_day, e.start_ms), end: e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : null } : null;
}
export const spans = (ids: string[]): Span[] => ids.map((id) => { const y = yearsOf(id); return y ? { id, ...y } : null; }).filter((x): x is Span => !!x);
