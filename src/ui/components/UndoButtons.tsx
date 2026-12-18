// The app's Undo and Redo buttons (D498): the same two wherever they stand (the bar at the top, the star maps' bar, a
// studio's head), acting on whatever is worked in (the store's `undoNow`). Hovering names the step, and where it is
// when that is another map or another date.
import { useEffect, useRef, useState } from 'react';
import { store, useStore } from '../store.ts';
import { keyWords } from '../keys.ts';
import { undoStep, redoStep, undoWords, type UndoState, type UndoEntry } from '../undo.ts';

/** (starmap-21, -93) "Last change: … Undo" for a few seconds after a change, in the star map's bar and the studios'. */
export function LastChange() {
  const s = useStore();
  const [shown, setShown] = useState(false);
  const head = useRef(s.journal.head);
  useEffect(() => {
    if (s.journal.head === head.current) return;
    head.current = s.journal.head;
    setShown(true);
    const t = setTimeout(() => setShown(false), 6000);
    return () => clearTimeout(t);
  }, [s.journal.head]);
  if (!s.journal.undoLabel || !shown) return null;
  return <span className="last" data-testid="last-change">Last change: {s.journal.undoLabel} <button className="small" onClick={() => s.undo()} data-testid="hint-undo">Undo</button></span>;
}

export function UndoButtons({ ids = ['undo', 'redo'], className, arrows = false, icons = false }: { ids?: [string, string]; className?: string; arrows?: boolean; icons?: boolean }) {
  const s = useStore();
  const now = s.undoNow();
  // (shell-96) In the bars: small arrows alone, the step named on hover.
  if (icons) return <>
    <button className={`undo-icon ${className ?? ''}`} disabled={!now.canUndo} title={keyWords(undoWords(now, 'undo'))} aria-label="Undo" onClick={() => s.undo()} data-testid={ids[0]}>↶</button>
    <button className={`undo-icon ${className ?? ''}`} disabled={!now.canRedo} title={keyWords(undoWords(now, 'redo'))} aria-label="Redo" onClick={() => s.redo()} data-testid={ids[1]}>↷</button>
  </>;
  return <>
    <button className={className} disabled={!now.canUndo} title={keyWords(undoWords(now, 'undo'))} onClick={() => s.undo()} data-testid={ids[0]}>{arrows ? '↶ ' : ''}Undo</button>
    <button className={className} disabled={!now.canRedo} title={keyWords(undoWords(now, 'redo'))} onClick={() => s.redo()} data-testid={ids[1]}>{arrows ? '↷ ' : ''}Redo</button>
  </>;
}

/**
 * A studio's steps are the app's Undo while it is open: its list (undo.ts) and what to do with a step taken back or
 * done again (`take`: the list after it, the design then, the step).
 */
export function useUndoScope<T>(place: string, list: UndoState<T>, take: (r: { state: UndoState<T>; value: T; entry: UndoEntry<T> }) => void): void {
  const now = useRef({ list, take });
  now.current = { list, take };
  const scope = useRef({
    place, undoLabel: null as string | null, redoLabel: null as string | null,
    undo: () => { const r = undoStep(now.current.list); if (r) now.current.take(r); },
    redo: () => { const r = redoStep(now.current.list); if (r) now.current.take(r); },
  });
  const undoLabel = list.undo[list.undo.length - 1]?.label ?? null, redoLabel = list.redo[list.redo.length - 1]?.label ?? null;
  // (Set as the studio draws itself, so its own buttons, drawn after, read the step as it is now.)
  scope.current.undoLabel = undoLabel;
  scope.current.redoLabel = redoLabel;
  useEffect(() => store.openUndoScope(scope.current), []);
  // (And told to the rest of the app: the Edit menu's Undo.)
  useEffect(() => { store.notify(); }, [undoLabel, redoLabel]);
}
