// What is typed is kept as typing pauses, and when the window closes (D496; the review's continuity-1). Before, a box
// kept what was typed only once it was left: closing or reloading the window straight after typing threw it away
// without a word (seen with a country's notes and with a typed number).
//
// - A box marked `data-keep` (the names, notes, descriptions and texts of Properties, of a shot and of the star screen;
//   every number box) keeps what is typed a moment after typing pauses, without the box being left: it is told as if
//   it had been left (the box's own way of keeping), while the cursor stays where it is. One stay in a box is one step
//   to undo, however often typing pauses (the store's gesture, D483; a pause of some seconds saves what there is).
// - When the window is closed or loaded again, the box being typed in is left first, so what it holds is kept, and what
//   waits to be written is sent in a way that outlives the window.

/** How long after the last key a box keeps what is typed (ms). */
export const TYPING_PAUSE_MS = 900;

let pausing = false;
/**
 * True while a box is being told to keep what is typed because typing paused (not because it was left): a box that
 * tidies what it holds when left (a number box sets a typed number within its limits) does not tidy it then.
 */
export const typingPaused = (): boolean => pausing;

/**
 * A name's box asks this before it keeps what is typed: at a pause in typing, a name that still begins or ends with a
 * space (or is empty) waits, as names are kept without them and the box would lose the space just typed.
 */
export const settled = (text: string): boolean => !pausing || (text === text.trim() && text !== '');

export interface KeepTypedHooks {
  /** One stay in a box begins and ends (one step to undo). */
  begin: () => void;
  end: () => void;
  /** The window is going: what waits to be written is sent now. */
  closing: () => void;
}

const marked = (t: EventTarget | null): HTMLElement | null => {
  const el = t as HTMLElement | null;
  return el && typeof el.matches === 'function' && el.matches('[data-keep]') ? el : null;
};

export function installKeepTyped(doc: Document, win: Window, hooks: KeepTypedHooks): () => void {
  let box: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const leave = () => {
    if (!box) return;
    clearTimeout(timer);
    box = null;
    hooks.end();
  };
  /** The box keeps what it holds, as if left, the cursor staying in it. */
  const keep = () => {
    const el = box;
    if (!el) return;
    if (!el.isConnected || doc.activeElement !== el) { leave(); return; }
    pausing = true;
    try { el.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null })); } finally { pausing = false; }
  };
  const onInput = (e: Event) => {
    const el = marked(e.target);
    if (box && box !== el) leave();
    if (!el) return;
    if (!box) { box = el; hooks.begin(); }
    clearTimeout(timer);
    timer = setTimeout(keep, TYPING_PAUSE_MS);
  };
  // (After the page's own handlers have kept what the box holds: this listens on the document, they below it.)
  const onFocusOut = (e: Event) => { if (!pausing && box && e.target === box) leave(); };
  const onFocusIn = (e: Event) => { if (box && e.target !== box) leave(); };
  const onHidden = () => { if (doc.visibilityState === 'hidden') { clearTimeout(timer); keep(); } };
  const onClose = () => {
    // The box being typed in is left (any box: a date, a name being changed in a list), so it keeps what it holds.
    const a = doc.activeElement as HTMLElement | null;
    if (a && a !== doc.body && typeof a.blur === 'function' && /^(INPUT|TEXTAREA)$/.test(a.tagName)) a.blur();
    leave();
    hooks.closing();
  };
  doc.addEventListener('input', onInput, true);
  doc.addEventListener('focusout', onFocusOut);
  doc.addEventListener('focusin', onFocusIn);
  doc.addEventListener('visibilitychange', onHidden);
  win.addEventListener('beforeunload', onClose);
  win.addEventListener('pagehide', onClose);
  return () => {
    doc.removeEventListener('input', onInput, true);
    doc.removeEventListener('focusout', onFocusOut);
    doc.removeEventListener('focusin', onFocusIn);
    doc.removeEventListener('visibilitychange', onHidden);
    win.removeEventListener('beforeunload', onClose);
    win.removeEventListener('pagehide', onClose);
    leave();
  };
}
