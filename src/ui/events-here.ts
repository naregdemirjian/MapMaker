// The events of the timeline being viewed (D150): the main timeline's, or a branch's own with those of the history
// it shares, begun by the time it split off. The starting maps (and branches' places for changes without an
// event) are never listed.
import { store } from './store.ts';
import { isBaseEvent, type EventRow } from '../world-model/schema.ts';

/** Whether an event is listed in the timeline being viewed. */
export function listedHere(e: EventRow): boolean {
  return !isBaseEvent(e.id) && (!store.engine || store.engine.lists(e));
}

const kept = new WeakMap<object, { key: string; list: EventRow[] }>();

/** The events listed in the timeline being viewed, in order of their start (kept until an event or a branch changes, D150: a list to read, never to change). */
export function eventsHere(): EventRow[] {
  const w = store.world;
  if (!w) return [];
  const key = `${w.serial}|${w.tableRevision('event')}|${w.tableRevision('branch')}|${store.branch}|${store.engine ? 1 : 0}`;
  let k = kept.get(w);
  if (k?.key !== key) kept.set(w, (k = { key, list: w.all('event').filter(listedHere).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms) }));
  return k!.list;
}
