// Into the project, when the user says so (D662, D670; the rules are domain/plan-into.ts's): a note's map as one event at its
// date, a planned event as an ordinary one. The window turns to Work with the event chosen; the note stays as it is.
import { setPowerBorder, type CommandResult } from '../../domain/commands.ts';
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
  store.execute((w, e) => then(putMapIn(w, e, n), ({ eventId, coloured, locked }) => {
    done(eventId);
    toWork(eventId);
    if (locked?.length) {
      // (D672) As with locked countries on other maps: said, and in one click done after all.
      const who = locked.map((c) => store.engine?.nameAt(c, store.time) ?? store.world!.get('entity', c)!.name), one = who.length === 1, layer = n.map!.layer;
      const again = () => { store.undo(); void store.flush().then(() => { if (locked.every((c) => store.execute((x) => ({ ...setPowerBorder(x, layer, c, { locked: null }), result: true })))) mapIntoProject(id); }); };
      store.toast(`The stars of ${one ? who[0] : `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}`} were left as they were: ${one ? 'it is' : 'they are'} locked.`, 'info', { label: 'Unlock and apply', run: again });
    }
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
