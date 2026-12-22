// The app's Undo and Redo buttons (D498): the same two wherever they stand (the bar at the top, the star maps' bar, a
// studio's head), acting on whatever is worked in (the store's `undoNow`). Hovering names the step, and where it is
// when that is another map or another date.
import { useEffect, useRef, useState } from 'react';
import { store, useStore } from '../store.ts';
import { keyWords } from '../keys.ts';
import { openMenu } from './ContextMenu.tsx';
import { undoStep, redoStep, undoWords, type UndoState, type UndoEntry } from '../undo.ts';
import { Icon } from './Icon.tsx';
import { planBack, usePlanPart } from '../plan/plan.ts';

/** (shell-49, D553) A quiet "Saved" in the status line for a moment once each change has been written. */
export function SavedMark() {
  const s = useStore();
  const [on, setOn] = useState(false);
  const head = useRef(s.journal.head);
  useEffect(() => {
    if (s.journal.head === head.current) return;
    head.current = s.journal.head;
    let live = true, t: ReturnType<typeof setTimeout> | undefined;
    void s.flush().then(() => { if (!live || s.savingStopped) return; setOn(true); t = setTimeout(() => setOn(false), 2500); });
    return () => { live = false; if (t) clearTimeout(t); setOn(false); };
  }, [s.journal.head]);
  return on ? <span className="saved-mark muted" data-testid="saved-mark" title="Everything is saved as you work (Ctrl+S says so)">Saved</span> : null;
}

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

/**
 * (shell-37, D553) The last steps by name, newest first, as they were made here (the saved history keeps only the
 * step to undo next by name): kept as the project's journal moves, by project.
 */
let stepsOf = { project: '', head: 0, labels: [] as string[] };
function recentSteps(): string[] {
  const s = store, j = s.journal;
  if (stepsOf.project !== (s.projectId ?? '')) stepsOf = { project: s.projectId ?? '', head: j.head, labels: j.undoLabel ? [j.undoLabel] : [] };
  else if (j.head !== stepsOf.head) {
    const labels = j.head > stepsOf.head ? [...stepsOf.labels, ...(j.undoLabel ? [j.undoLabel] : [])] : stepsOf.labels.slice(0, Math.max(0, stepsOf.labels.length - (stepsOf.head - j.head)));
    if (j.undoLabel && labels[labels.length - 1] !== j.undoLabel) labels.splice(labels.length ? labels.length - 1 : 0, 1, j.undoLabel);
    if (!j.undoLabel) labels.length = 0;
    stepsOf = { project: stepsOf.project, head: j.head, labels: labels.slice(-20) };
  }
  return [...stepsOf.labels].reverse();
}

/** (D667) The same two buttons in Plan: the notes' own steps. */
function PlanStep({ forward = false }: { forward?: boolean }) {
  const can = usePlanPart((p) => (forward ? p.line.future : p.line.past).length > 0), name = forward ? 'Redo' : 'Undo';
  return <button className="icon-only undo-icon plan-only" disabled={!can} title={keyWords(`${name} in Plan (${forward ? 'Ctrl+Y' : 'Ctrl+Z'})`)} aria-label={name} onPointerDown={(e) => e.preventDefault()} onClick={() => planBack(forward)} data-testid={forward ? 'plan-redo' : 'plan-undo'}><Icon name={forward ? 'redo' : 'undo'} /></button>;
}

export function UndoButtons({ ids = ['undo', 'redo'], className, arrows = false, icons = false }: { ids?: [string, string]; className?: string; arrows?: boolean; icons?: boolean }) {
  const s = useStore();
  const now = s.undoNow();
  const main = ids[0] === 'undo';
  const steps = main && !s.inUndoScope ? recentSteps() : [];
  const list = (e: React.MouseEvent) => openMenu(e, steps.slice(0, 12).map((label, i) => ({ label: i ? `${label} (and the ${i === 1 ? 'step' : `${i} steps`} after it)` : label, run: () => { for (let k = 0; k <= i; k++) s.undo(); }, testId: `undo-list-${i}` })), 'Undo back to');
  // (shell-96) In the bars: small arrows alone, the step named on hover; (shell-37, D553) the last steps in a list.
  if (icons) return <>
    <PlanStep />
    <button className={`icon-only undo-icon plan-away ${className ?? ''}`} disabled={!now.canUndo} title={keyWords(undoWords(now, 'undo'))} aria-label="Undo" onClick={() => s.undo()} data-testid={ids[0]}><Icon name="undo" /></button>
    {main && steps.length > 1 && <button className={`icon-only undo-icon plan-hide ${className ?? ''} undo-list`} onClick={list} title="The last steps: undo several at once" aria-label="The last steps" data-testid="undo-list"><Icon name="down" /></button>}
    <PlanStep forward />
    <button className={`icon-only undo-icon plan-away ${className ?? ''}`} disabled={!now.canRedo} title={keyWords(undoWords(now, 'redo'))} aria-label="Redo" onClick={() => s.redo()} data-testid={ids[1]}><Icon name="redo" /></button>
  </>;
  return <>
    <button className={className} disabled={!now.canUndo} title={keyWords(undoWords(now, 'undo'))} onClick={() => s.undo()} data-testid={ids[0]}>{arrows && <Icon name="undo" size={14} />}{arrows ? ' ' : ''}Undo</button>
    {main && steps.length > 1 && <button className={`icon-only ${className ?? ''} undo-list`} onClick={list} title="The last steps: undo several at once" aria-label="The last steps" data-testid="undo-list"><Icon name="down" /></button>}
    <button className={className} disabled={!now.canRedo} title={keyWords(undoWords(now, 'redo'))} onClick={() => s.redo()} data-testid={ids[1]}>{arrows && <Icon name="redo" size={14} />}{arrows ? ' ' : ''}Redo</button>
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
