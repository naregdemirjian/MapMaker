// The keys of a full-window studio (D490; the Galaxy Studio plan, D488, section 5): while the Galaxy Studio or the
// Planet Studio is open, no key reaches the map behind it. Undo and redo act on the studio (in a field being typed in,
// on the field); Escape closes the innermost thing (a menu, a bubble, the whole screen), never the studio; Delete,
// Ctrl+E, Ctrl+D, Space, "," and ".", Alt+1 to Alt+5 and every other shortcut of the map do nothing. (Before, Ctrl+Z
// in the Planet Studio undid the project behind it: it removed a map made before, seen in the app.)
//
// How: the map's shortcuts listen on the window, after the event has passed through the page; this listens on the
// document, which the event reaches first on its way up, after the studio's own controls have had it, and stops it.
import { useEffect, useRef } from 'react';
import { store } from './store.ts';
import { studioKeyOf } from './studio-undo.ts';

export interface StudioKeys {
  /** Ctrl+Z (outside a field). */
  undo?: () => void;
  /** Ctrl+Y or Ctrl+Shift+Z (outside a field). */
  redo?: () => void;
  /** Escape: closes the innermost thing the studio has open and says true, or false when nothing is open. */
  escape?: () => boolean;
}

const editable = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  if (el.tagName !== 'INPUT') return false;
  // (A slider or a choice is not typed in: undo there is the studio's.)
  const type = (el as HTMLInputElement).type;
  return !['range', 'checkbox', 'radio', 'button', 'submit', 'color'].includes(type);
};

/** Keeps the map's keys out while the studio using it is open, and gives the studio its undo, redo and Escape. */
export function useStudioKeys(keys: StudioKeys): void {
  const now = useRef(keys);
  now.current = keys;
  useEffect(() => {
    const guard = (e: KeyboardEvent) => {
      // (A question asked over the studio answers its own keys, in its field; none reaches the map.)
      if (store.ask) { e.stopPropagation(); return; }
      const inField = editable(e.target);
      const what = studioKeyOf(e, inField);
      e.stopPropagation();
      if (what === 'escape') {
        // The innermost thing first: a menu open over the studio, then the studio's own (a bubble, the whole screen).
        if (store.menu) { store.set({ menu: null }); e.preventDefault(); return; }
        if (inField) { (e.target as HTMLElement).blur(); e.preventDefault(); return; }
        if (now.current.escape?.()) e.preventDefault();
        return;
      }
      if (what === 'undo' && now.current.undo) { e.preventDefault(); now.current.undo(); return; }
      if (what === 'redo' && now.current.redo) { e.preventDefault(); now.current.redo(); return; }
      // (Ctrl+Z with nothing of the studio's to undo: nothing at all, rather than the browser's own.)
      if (what) e.preventDefault();
    };
    document.addEventListener('keydown', guard);
    return () => document.removeEventListener('keydown', guard);
  }, []);
}
