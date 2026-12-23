// What a hand on the timeline does to the events once it lets go (D209, D245, D576, D685): moved in time with those chosen
// with them and, if wished, those after them; made longer or shorter; stretched together; put into another chapter. Each
// of it exactly, by whole amounts of time, and as one step to undo.
import { compare, fromStore, type Instant } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { eventsHere } from '../events-here.ts';
import { eventFilterSet } from '../chapter.ts';
import { store } from '../store.ts';
import { datesOf, spans, yearsOf, type Span } from '../time/moves.ts';

const plural = (n: number, one: string): string => (n === 1 ? one : `${n} ${one}s`);

/** The events shown on the timeline that start at or after a date (in years), but those given (D245). */
export function eventsAfter(pivot: number, but: readonly string[]): Span[] {
  const skip = new Set(but), filter = eventFilterSet(), w = store.world!;
  return spans(eventsHere().filter((e) => !skip.has(e.id) && cmd.eventShown(w, e.id, filter) && yearsOf(e.id)!.ys >= pivot - 1e-9).map((e) => e.id));
}

/** Moved by what brings the start of `id` to `to`, all of `ids`, and `after` with them. */
export function moveEvents(id: string, ids: readonly string[], to: Instant, after: readonly Span[]): void {
  const by = cmd.shiftBy(datesOf(id)!.start, to), w = store.world!;
  const list = [...ids, ...after.map((a) => a.id)].flatMap((x): cmd.Retimed[] => { const r = datesOf(x); return r ? [{ id: x, start: by(r.start), end: r.end && by(r.end), carry: by }] : []; });
  const what = `Move ${ids.length === 1 ? `"${w.get('event', id)?.name}"` : `${ids.length} events`}`, n = after.length;
  store.execute((wd) => cmd.retimeEvents(wd, list, n ? `${what}, and the ${plural(n, 'event')} after ${ids.length > 1 ? 'them' : 'it'}` : what));
}

/** One end of an event put at another date; with `after`, the events after it moved by as much. */
export function pullEvent(id: string, side: 'start' | 'end', to: Instant, after: readonly Span[]): void {
  const own = datesOf(id)!, w = store.world!;
  if (side === 'start' || !after.length || !own.end) { store.execute((wd) => cmd.updateEvent(wd, id, side === 'end' ? { end: to } : { start: to })); return; }
  const by = cmd.shiftBy(own.end, to), end = by(own.end), list: cmd.Retimed[] = [{ id, start: own.start, end }, ...after.flatMap((a) => { const r = datesOf(a.id); return r ? [{ id: a.id, start: by(r.start), end: r.end && by(r.end), carry: by }] : []; })];
  store.execute((wd) => cmd.retimeEvents(wd, list, `Make "${w.get('event', id)?.name}" ${compare(end, own.end!) > 0 ? 'longer' : 'shorter'}, and the ${plural(after.length, 'event')} after it`));
}

/** Events stretched about one end of the time they take together; those after them along. */
export function stretchEvents(ids: readonly string[], side: 'start' | 'end', to: Instant, after: readonly Span[]): void {
  const rows = ids.flatMap((id) => { const d = datesOf(id); return d ? [{ id, ...d }] : []; });
  if (rows.length < 2) return;
  const first = rows.reduce((m, r) => (compare(r.start, m) < 0 ? r.start : m), rows[0].start), last = rows.reduce((m, r) => { const t = r.end ?? r.start; return compare(t, m) > 0 ? t : m; }, rows[0].end ?? rows[0].start);
  const anchor = side === 'end' ? first : last, from = side === 'end' ? last : first;
  if (compare(to, from) === 0) return;
  const map = cmd.stretchAbout(anchor, from, to), by = cmd.shiftBy(from, to);
  const list: cmd.Retimed[] = [...rows.map((r) => ({ id: r.id, start: map(r.start), end: r.end && map(r.end), carry: map })), ...after.flatMap((a) => { const r = datesOf(a.id); return r ? [{ id: a.id, start: by(r.start), end: r.end && by(r.end), carry: by }] : []; })];
  store.execute((wd) => cmd.retimeEvents(wd, list, `${(compare(to, from) > 0) === (side === 'end') ? 'Stretch' : 'Shrink'} ${rows.length} events${after.length ? `, and move the ${plural(after.length, 'event')} after them` : ''}`));
}

/** Put from one chapter's row into another's: out of the one (where they were in it), into the other. One step. */
export function intoChapter(ids: readonly string[], from: string, to: string): void {
  const w = store.world!, out = from === cmd.UNGROUPED ? null : from, into = to === cmd.UNGROUPED ? null : to;
  const move = (id: string) => store.execute((wd) => cmd.moveEventToGroup(wd, id, out && cmd.groupsOfEvent(wd, id).includes(out) ? out : null, into));
  if (ids.length === 1) { move(ids[0]); return; }
  store.beginGesture();
  ids.forEach(move);
  store.endGesture(false, `${ids.length} events to ${into ? `"${w.get('event_group', into)?.name ?? 'the chapter'}"` : 'no chapter'}`);
}

/** An event chosen alone, the date at its start. */
export function chooseEvent(id: string): void {
  const e = store.world!.get('event', id);
  if (e) store.set({ selection: { kind: 'event', id }, multi: null, time: fromStore(e.start_day, e.start_ms) });
}
/** (D686) The rows of the Timeline page, while they are drawn: an event's boxes opened over it. False: it has no place there. */
let boxesOver: ((id: string) => boolean) | null = null;
export const opensBoxes = (f: typeof boxesOver): void => { boxesOver = f; };
/** An event's name ready for typing (F2, Rename): where it stands on the timeline, else at the top of its page. */
export function renameEvent(id: string): void {
  store.set({ selection: { kind: 'event', id }, multi: null });
  if (store.pageNow() === 'timeline' && boxesOver?.(id)) return;
  store.openPanel('properties');
  store.set({ focusName: store.focusName + 1 });
}
/** A chapter chosen: its page. */
export const chooseChapter = (id: string): void => { if (id !== cmd.UNGROUPED) store.set({ selection: { kind: 'chapter', id }, multi: null, designAll: null }); };
