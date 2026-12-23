// The events of the timeline being viewed (D150): the main timeline's, or a branch's own with those of the history
// it shares, begun by the time it split off. The starting maps (and branches' places for changes without an
// event) are never listed. Those with no date yet (D689) are in no timeline's time: `eventsHere` leaves them out, and
// what counts or lists all that is written asks for `allHere`.
import { store } from './store.ts';
import { isBaseEvent, undated, type EventRow } from '../world-model/schema.ts';

/** Whether an event belongs to the timeline being viewed, with a date or with none yet. */
export function isHere(e: EventRow): boolean {
  return !isBaseEvent(e.id) && (!store.engine || store.engine.lists(e));
}
/** Whether an event is listed in the timeline being viewed, at its date. */
export const listedHere = (e: EventRow): boolean => !undated(e) && isHere(e);

interface Here { key: string; dated: EventRow[]; waiting: EventRow[]; all: EventRow[] }
const kept = new WeakMap<object, Here>();
function here(): Here | null {
  const w = store.world;
  if (!w) return null;
  const key = `${w.serial}|${w.tableRevision('event')}|${w.tableRevision('branch')}|${store.branch}|${store.engine ? 1 : 0}`, was = kept.get(w);
  if (was?.key === key) return was;
  const mine = w.all('event').filter(isHere), dated = mine.filter((e) => !undated(e)).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms || a.created_seq - b.created_seq);
  const waiting = dated.length === mine.length ? [] : mine.filter(undated).sort((a, b) => a.created_seq - b.created_seq), now: Here = { key, dated, waiting, all: waiting.length ? [...dated, ...waiting] : dated };
  kept.set(w, now);
  return now;
}
const NONE: EventRow[] = [];
/** The events listed in the timeline being viewed, in order of their start (kept until an event or a branch changes, D150: a list to read, never to change). */
export const eventsHere = (): EventRow[] => here()?.dated ?? NONE;
/** (D689) Those with no date yet, as they were written down. */
export const undatedHere = (): EventRow[] => here()?.waiting ?? NONE;
/** Both, those with no date yet last. */
export const allHere = (): EventRow[] => here()?.all ?? NONE;
