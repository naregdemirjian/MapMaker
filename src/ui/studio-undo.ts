// A studio's own undo (D490; the Galaxy Studio plan, D488): every change of the design is a step, named, kept with the
// draft, never in the project's journal (only Use or Apply reaches the project, as one step there). Moves of one
// control in quick succession (a dial dragged) are one step. 200 steps are kept. Its keys: studio-keys.ts.

export interface UndoEntry<T> {
  /** What changed, in words ("Winding: 14° → 24°"). */
  label: string;
  /** The control changed: moves of the same one within MERGE_MS are one step. */
  key: string;
  before: T;
  after: T;
  /** When it was last moved (ms). */
  at: number;
}
export interface UndoState<T> { undo: Array<UndoEntry<T>>; redo: Array<UndoEntry<T>> }

export const UNDO_KEPT = 200;
export const MERGE_MS = 1200;
export const emptyUndo = <T>(): UndoState<T> => ({ undo: [], redo: [] });

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * A change recorded: `before` to `after` by control `key`, named by `label(before, after)`. A change that changes
 * nothing is not a step; a further move of the control just moved is folded into its step (and the step goes if the
 * control is back where it was). Redo is cleared.
 */
export function record<T>(st: UndoState<T>, key: string, before: T, after: T, label: (a: T, b: T) => string, now: number): UndoState<T> {
  if (same(before, after)) return st;
  const last = st.undo[st.undo.length - 1];
  if (last && last.key === key && now - last.at < MERGE_MS && same(last.after, before)) {
    const rest = st.undo.slice(0, -1);
    if (same(last.before, after)) return { undo: rest, redo: [] };
    return { undo: [...rest, { ...last, after, at: now, label: label(last.before, after) }], redo: [] };
  }
  return { undo: [...st.undo, { label: label(before, after), key, before, after, at: now }].slice(-UNDO_KEPT), redo: [] };
}

/** The last step taken back: the state before it, or null when there is none. */
export function undoStep<T>(st: UndoState<T>): { state: UndoState<T>; value: T; entry: UndoEntry<T> } | null {
  const e = st.undo[st.undo.length - 1];
  if (!e) return null;
  return { state: { undo: st.undo.slice(0, -1), redo: [...st.redo, { ...e, at: 0 }] }, value: e.before, entry: e };
}

/** The last step taken back done again, or null. */
export function redoStep<T>(st: UndoState<T>): { state: UndoState<T>; value: T; entry: UndoEntry<T> } | null {
  const e = st.redo[st.redo.length - 1];
  if (!e) return null;
  // (at 0: a move after a redo is a step of its own.)
  return { state: { undo: [...st.undo, { ...e, at: 0 }], redo: st.redo.slice(0, -1) }, value: e.after, entry: e };
}

/** What a key does in a studio (exported for the tests): 'undo', 'redo', 'escape', or null (nothing, kept from the map). */
export function studioKeyOf(e: { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }, inField: boolean): 'undo' | 'redo' | 'escape' | null {
  if (e.key === 'Escape') return 'escape';
  if (inField) return null;
  const mod = (e.ctrlKey || e.metaKey) && !e.altKey, k = e.key.toLowerCase();
  if (mod && k === 'z') return e.shiftKey ? 'redo' : 'undo';
  if (mod && !e.shiftKey && k === 'y') return 'redo';
  return null;
}
