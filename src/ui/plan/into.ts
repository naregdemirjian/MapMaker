// Into the project, when the user says so (D662, D670; the rules are domain/plan-into.ts's): a note's map as one event at its
// date, a planned event as an ordinary one. The window turns to Work with the event chosen; the note stays as it is.
import type { CommandResult } from '../../domain/commands.ts';
import { hasLands, putEventIn, putMapIn } from '../../domain/plan-into.ts';
import { noteOf } from '../../domain/plan.ts';
import { whenOf } from '../../domain/plan-time.ts';
import { calendarNow } from '../calendar-now.ts';
import { store } from '../store.ts';
import { guideGoesIn } from './guide.ts';
import { finishWriting, pickNote, planNow } from './plan.ts';
import { turn } from './turn.ts';

/** Has a note's map anything to put into the project? */
export const goesIn = (id = planNow().at): boolean => hasLands(noteOf(planNow().book, id));

export function mapIntoProject(id = planNow().at): void {
  finishWriting();
  const n = noteOf(planNow().book, id);
  if (!n || !goesIn(id)) return;
  // (Its map, its timeline and its date with it: that is where it goes in.)
  pickNote(id, { go: true });
  const done = guideGoesIn(n.map!);
  store.execute((w, e) => then(putMapIn(w, e, n), ({ eventId, coloured }) => {
    done(eventId);
    toWork(eventId);
    const names = coloured.map((c) => store.world!.get('entity', c)!.name);
    if (names.length) store.toast(`${names.length > 3 ? `${names.length} countries have` : `${names.join(' and ')} ${names.length > 1 ? 'have' : 'has'}`} the new colour at every date.`);
  }));
}
export function eventIntoProject(id: string): void {
  finishWriting();
  const e = planNow().book.notes.flatMap((n) => n.events ?? []).find((x) => x.id === id);
  if (!e) return;
  store.setTime(whenOf(e).from);
  store.execute((w) => then(putEventIn(w, e, calendarNow()), toWork));
}
/** What follows a change, as soon as it is made: also where it had to wait for a step back on its way, or is made again with a locked country unlocked. */
function then<T>(r: CommandResult<T>, f: (made: T) => void): CommandResult<T> { queueMicrotask(() => f(r.result)); return r; }

/** Work, in a room where an event is looked at and changed, with this one chosen. */
function toWork(event: string): void {
  const s = store;
  if (s.pageNow() !== 'history' && s.pageNow() !== 'timeline') s.setPage('history');
  s.set({ selection: { kind: 'event', id: event }, multi: null });
  s.openPanel('properties');
  turn(false);
}
