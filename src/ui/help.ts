// Help that steps aside (D500): first-day help and the long explanations of panels and windows are shown in full the
// first few times and then fold to one line with a small "?" (the full text on hover, on focus, or a click); a fold
// by hand stays folded. One switch, Settings › Show help texts (and Help › Show help texts; a star map's Ctrl+K),
// folds them all to their "?" and quiets the status line's tool hints, or, switched on again, brings every one back.
// Kept on this computer (not with a project): what help one has read is the person's, not the map's. The rules are
// here, kept apart to be tested; the pieces that show them are components/Help.tsx.
import { useSyncExternalStore } from 'react';

/** What is remembered of one note: the sessions it was shown in, and a fold or an opening by hand. */
export interface NoteState { seen: number; folded?: boolean }
export interface HelpState {
  /** Help texts shown (the switch): off, every note is one line with a "?", and the status line names the tool only. */
  on: boolean;
  notes: Record<string, NoteState>;
}

/** How many sessions a note is shown in full before it folds itself (first-day help: once). */
export const TIMES = 3;

export const freshHelp = (): HelpState => ({ on: true, notes: {} });

/** Whatever was kept, made valid. */
export function cleanHelp(raw: unknown): HelpState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const notes: Record<string, NoteState> = {};
  const n = (r.notes && typeof r.notes === 'object' ? r.notes : {}) as Record<string, unknown>;
  for (const [id, v] of Object.entries(n)) {
    if (!v || typeof v !== 'object' || id.length > 80) continue;
    const o = v as Record<string, unknown>;
    const seen = typeof o.seen === 'number' && Number.isFinite(o.seen) ? Math.max(0, Math.min(999, Math.round(o.seen))) : 0;
    notes[id] = typeof o.folded === 'boolean' ? { seen, folded: o.folded } : { seen };
  }
  return { on: r.on !== false, notes };
}

/**
 * Is a note shown in full? Opened by hand: yes. With help texts off, or folded by hand: no. Else for its first `times`
 * sessions.
 */
export function shownInFull(st: HelpState, id: string, times = TIMES): boolean {
  const n = st.notes[id];
  if (n?.folded === false) return true;
  if (!st.on || n?.folded) return false;
  return (n?.seen ?? 0) <= times;
}

/** A note shown in one more session. */
export const withVisit = (st: HelpState, id: string): HelpState => ({ ...st, notes: { ...st.notes, [id]: { ...st.notes[id], seen: (st.notes[id]?.seen ?? 0) + 1 } } });

/** A note folded (or opened in full) by hand. (Opened while help texts are off, it alone is shown.) */
export const withFold = (st: HelpState, id: string, folded: boolean): HelpState => ({ ...st, notes: { ...st.notes, [id]: { seen: st.notes[id]?.seen ?? 0, folded } } });

/** The switch: on again, every note is shown in full again (folds and counts forgotten); off, all fold to their "?". */
export function withHelpTexts(st: HelpState, on: boolean): HelpState {
  if (on) return { on: true, notes: {} };
  return { on: false, notes: Object.fromEntries(Object.entries(st.notes).map(([id, n]) => [id, { seen: n.seen }])) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Kept on this computer, and shared by every piece that shows help.

const KEY = 'mapmaker.help';
let state: HelpState = load();
const listeners = new Set<() => void>();
/** The notes counted in this session (a note mounted twice, or drawn again, counts once). */
const counted = new Set<string>();

function load(): HelpState {
  try { return cleanHelp(JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null')); } catch { return freshHelp(); }
}
function put(next: HelpState): void {
  state = next;
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(state)); } catch { /* storage may be unavailable */ }
  for (const f of listeners) f();
}

export const helpNow = (): HelpState => state;
export const helpTextsOn = (): boolean => state.on;
export function setHelpTexts(on: boolean): void { put(withHelpTexts(state, on)); }
export function foldNote(id: string, folded: boolean): void { put(withFold(state, id, folded)); }
/** A note shown: counted once a session. Says whether it is shown in full (decided as it is first shown, so it does not fold under the reader). */
export function visitNote(id: string, times = TIMES): boolean {
  if (!counted.has(id)) { counted.add(id); put(withVisit(state, id)); }
  return shownInFull(state, id, times);
}

/** The help state, drawn again when it changes. */
export function useHelp(): HelpState {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => state, () => state);
}

/** Is a note shown in full as it is drawn now (its visit of this session counted even before it is recorded)? */
export const fullOnShow = (st: HelpState, id: string, times = TIMES): boolean => shownInFull(counted.has(id) ? st : withVisit(st, id), id, times);
