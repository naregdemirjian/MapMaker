// Work kept on closing, as the windows use it (D496; the keeping is drafts.ts): a window's work as a draft (`useDraft`,
// and `useField` for a window of several boxes), the line that says a window went on where it left off (`LeftOff`),
// and the note after closing (`KeptNote`: "Your new event is kept · Back to it · Throw it away"; for a studio, D490,
// "Your galaxy changes are kept, not on the map yet · Apply now · Back to the studio").
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { readDraft, writeDraft, dropDraft, keptKindOf, sameWork, fieldOf, withField, type Draft, type FormWork } from '../drafts.ts';
import { studioKindOf } from '../studio-drafts.ts';
import { toJSONValue, fromJSONValue, type Instant } from '../../core-time/index.ts';
import { Icon } from './Icon.tsx';

export interface DraftHandle<T> {
  kind: string;
  target: string;
  /** The work as it is. */
  work: T;
  set: (next: T | ((cur: T) => T)) => void;
  /** It differs from what the window starts with (`base`): there is work to keep. */
  changed: boolean;
  /** The window went on from work kept before (until started afresh). */
  resumed: boolean;
  /** Back to what the window starts with; the kept work goes. */
  startAgain: () => void;
  /** The work was used (Create, Use, Save): nothing left to keep. Call it as the project takes the work. */
  done: () => void;
}

/**
 * A window's work, kept as a draft while it differs from `base` (what the window starts with: the map's calendar, an
 * empty form): it begins from the draft kept before, if there is one, and every change is written at once.
 */
export function useDraft<T>(kind: string, target: string, base: T, o: { memory?: boolean; differs?: (work: T, base: T) => boolean } = {}): DraftHandle<T> {
  const [start] = useState(() => readDraft<Draft<T>>(kind, target));
  const [work, setWork] = useState<T>(start ? start.work : base);
  const differs = o.differs ?? ((a: T, b: T) => !sameWork(a, b));
  const [resumed, setResumed] = useState(!!start && !start.handed && differs(start.work, base));
  // (Once used, the draft is gone and stays gone, whatever is still drawn of the window as it closes.)
  const used = useRef(false);
  // (What the window starts with changed meanwhile, by Undo or elsewhere: work not touched follows it.)
  const [lastBase, setLastBase] = useState(base);
  if (!sameWork(base, lastBase)) { if (sameWork(work, lastBase)) setWork(base); setLastBase(base); }
  const changed = useMemo(() => differs(work, base), [work, base]);
  useEffect(() => {
    if (used.current) return;
    if (!changed) dropDraft(kind, target); else writeDraft(kind, target, { v: 1, work, savedAt: Date.now() }, { memory: o.memory });
  }, [work, changed]);
  return {
    kind, target, work, changed, resumed,
    set: (next) => { used.current = false; setWork(next); },
    startAgain: () => { setWork(base); setResumed(false); },
    done: () => { used.current = true; dropDraft(kind, target); setResumed(false); },
  };
}

/** A form's work: the boxes changed, by name. */
export const useForm = (kind: string, target: string, o: { memory?: boolean } = {}): DraftHandle<FormWork> => useDraft<FormWork>(kind, target, NOTHING, { ...o, differs: someKept });
const NOTHING: FormWork = {};
const someKept = (work: FormWork) => Object.keys(work).length > 0;

/**
 * One box of a form, used as a state of its own: the kept value if it was changed before, else `initial` (what the
 * window starts with today). `ok` says whether a kept value still holds (a country since deleted does not).
 */
export function useField<V>(form: DraftHandle<FormWork>, key: string, initial: V | (() => V), ok?: (v: V) => boolean): [V, (v: V | ((cur: V) => V)) => void] {
  const [init] = useState(initial);
  let value = fieldOf(form.work, key, init);
  if (value !== init && ok && !ok(value)) value = init;
  const set = (v: V | ((cur: V) => V)) => form.set((cur) => withField(cur, key, typeof v === 'function' ? (v as (c: V) => V)(fieldOf(cur, key, init)) : v, init));
  return [value, set];
}

/** A date box of a form (a moment is kept as its day and the time within it). */
export function useInstantField(form: DraftHandle<FormWork>, key: string, initial: Instant | null | (() => Instant | null)): [Instant | null, (t: Instant | null) => void] {
  const [init] = useState(initial);
  const [kept, setKept] = useField<unknown>(form, key, init ? toJSONValue(init) : null);
  let value: Instant | null = null;
  try { value = kept === null ? null : fromJSONValue(kept); } catch { value = init; }
  return [value, (t) => setKept(t ? toJSONValue(t) : null)];
}

/** In a window that went on from kept work: says so, and offers to start afresh. */
export function LeftOff({ draft, text = 'Where you left off: this is what you typed or chose before.', again = 'Start afresh', testId = 'left-off' }: { draft: Pick<DraftHandle<unknown>, 'resumed' | 'changed' | 'startAgain'>; text?: string; again?: string; testId?: string }) {
  if (!draft.resumed || !draft.changed) return null;
  return (
    <p className="left-off" data-testid={testId}>
      <span>{text}</span>
      <button className="link" onClick={draft.startAgain} data-testid={`${testId}-again`}>{again}</button>
    </p>
  );
}

/** How long a brief note stays (ms): the work stays kept after it. */
const BRIEF_MS = 14000;

export function KeptNote() {
  const s = useStore();
  const asked = s.keptNote;
  // A brief note leaves by itself.
  useEffect(() => {
    if (!asked || !keptKindOf(asked.kind)?.brief) return;
    const t = setTimeout(() => { if (store.keptNote === asked) store.set({ keptNote: null }); }, BRIEF_MS);
    return () => clearTimeout(t);
  }, [asked]);
  // (D499) The note after closing is kept in the list of the last messages too.
  useEffect(() => {
    if (!asked) return;
    const d = readDraft(asked.kind, asked.target), k = keptKindOf(asked.kind);
    if (d && k) store.logMessage(k.text(asked.target, d));
  }, [asked]);
  if (s.dialog || s.pending || !s.world) return null;
  let note = asked && readDraft(asked.kind, asked.target) ? asked : null;
  // (A map since deleted has no work to go back to.)
  if (note && note.target !== 'new' && !s.world.get('map_space', note.target)) note = null;
  // A studio's work not used is said again on its map whenever that is in view, until put away for the visit (D490).
  if (!note && s.spaceId) {
    const kind = studioKindOf(s.spaceId);
    if (kind && readDraft(kind, s.spaceId) && !s.keptNoteHidden.includes(`${kind}:${s.spaceId}`)) note = { kind, target: s.spaceId };
  }
  const k = note ? keptKindOf(note.kind) : null;
  if (!note || !k) return null;
  const { kind, target } = note;
  const draft = readDraft(kind, target)!;
  const hide = () => store.set({ keptNote: null, keptNoteHidden: [...store.keptNoteHidden.filter((x) => x !== `${kind}:${target}`), `${kind}:${target}`] });
  // (D499) One of the app's messages: its × and one button, the work's own way back; a second choice (throw the work
  // away, or back to the studio beside Apply now) is a quiet word after it, as both are the user's only way there.
  const main = k.apply
    ? <button className="small toast-do" onClick={() => { if (k.apply!.run(target, draft)) store.set({ keptNote: null }); }} data-testid="kept-note-apply">{k.apply.label(target)}</button>
    : <button className="small toast-do" onClick={() => k.back.run(target, draft)} data-testid="kept-note-back">{k.back.label}</button>;
  const second = k.apply
    ? <button className="link toast-link" onClick={() => k.back.run(target, draft)} data-testid="kept-note-back">{k.back.label}</button>
    : k.drop ? <button className="link toast-link" onClick={() => dropDraft(kind, target)} data-testid="kept-note-drop">{k.drop}</button> : null;
  return (
    <div className={`toast kept kept-note${k.brief ? ' brief' : ''}`} role="status" data-testid="kept-note" data-kind={kind}>
      <div className="toast-body"><span className="toast-text" data-testid="kept-note-text">{k.text(target, draft)}</span></div>
      {main}
      {second}
      <button className="toast-close icon-only" onClick={hide} aria-label="Put this away" title="Put this away (your work stays kept: it is there when you open it again)" data-testid="kept-note-hide"><Icon name="close" size={12} /></button>
    </div>
  );
}
