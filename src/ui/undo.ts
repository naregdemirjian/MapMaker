// The app's one Undo (D498; grown from the Galaxy Studio's own, D490).
//
// One Undo button, one Ctrl+Z, one Edit › Undo for the whole app. What it takes back is the last step of whatever is
// being worked in:
//  - on a map, a step of the project: the project's own list, kept in its file (the journal: store.ts, the service).
//    Each step is named, a drag or a stay in a box is one step (D483, D496), and how the map is seen (its view, the
//    zoom, the page, a panel) is never a step.
//  - in a studio (the Galaxy Studio, the Planet Studio), a step of the design, which is not in the project until Use or
//    Apply puts it there as one step: so its steps cannot be the project's. It is a list of the same kind, kept with
//    the design's draft: the code below. While the studio is open it is the app's Undo (`UndoScope`): the same
//    buttons, the same keys, the same words.
// Steps of a list here: each named in words ("Winding: 14° → 24°"); moves of one control in quick succession (a dial
// dragged) are one step, and so is one stay in a text box; 200 steps are kept. Its keys: keys.ts (D497).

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
export function record<T>(st: UndoState<T>, key: string, before: T, after: T, label: (a: T, b: T) => string, now: number, stay = false): UndoState<T> {
  if (same(before, after)) return st;
  const last = st.undo[st.undo.length - 1];
  // (`stay`: typing in a box is one step for as long as the box is stayed in, however long typing pauses: see `sealed`.)
  if (last && last.key === key && (stay ? last.at > 0 : now - last.at < MERGE_MS) && same(last.after, before)) {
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

/** The last step closed: a further move of its control is a step of its own (a text box left after typing). */
export function sealed<T>(st: UndoState<T>): UndoState<T> {
  const last = st.undo[st.undo.length - 1];
  return last && last.at > 0 ? { undo: [...st.undo.slice(0, -1), { ...last, at: 0 }], redo: st.redo } : st;
}

// ---------------------------------------------------------------------------------------------------------------------
// What Undo acts on now.

/**
 * A thing open over the map with steps of its own (a studio): while it is open the app's Undo and Redo are its own.
 * The innermost one open counts.
 */
export interface UndoScope {
  /** What is worked in, for the words ("Nothing to undo in the studio"). */
  place: string;
  undoLabel: string | null;
  redoLabel: string | null;
  undo: () => void;
  redo: () => void;
}

/** What the app's Undo and Redo would do now: for the buttons, the Edit menu and the keys alike. */
export interface UndoNow {
  canUndo: boolean;
  canRedo: boolean;
  /** The step's name ("Give territory to Mongol Empire"), or null with none. */
  undoLabel: string | null;
  redoLabel: string | null;
  /** Where the step is, when it is not where the user is looking ("on Earth copy, at 1241"); '' otherwise. */
  undoWhere: string;
  redoWhere: string;
  /** In a studio: its name. */
  place: string | null;
}

/** The words on hovering over Undo or Redo: the step it takes back, and where, when that is elsewhere. */
export function undoWords(now: UndoNow, which: 'undo' | 'redo'): string {
  const label = which === 'undo' ? now.undoLabel : now.redoLabel, where = which === 'undo' ? now.undoWhere : now.redoWhere;
  const key = which === 'undo' ? 'Ctrl+Z' : 'Ctrl+Y';
  if (!label) return `Nothing to ${which}${now.place ? ` in ${now.place}` : ''} (${key})`;
  return `${which === 'undo' ? 'Undo' : 'Redo'}: ${label}${where ? `, ${where}` : ''} (${key})`;
}
