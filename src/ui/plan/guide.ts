// The plan as a guide while working (D662, D670): the borders, arrows and words of a note's map, faint, over the map worked
// on, and every planned event, faint, on the timeline. It is laid over them and only looked at: the map itself has none of
// it, so no picture and no film does either, and the mouse never meets it.
import { useSyncExternalStore } from 'react';
import type { PlanBorder } from '../../domain/plan-map.ts';
import { mapTouched, noteOf, type PlanMap, type PlanNote } from '../../domain/plan.ts';
import { store } from '../store.ts';
import { groundReady, viewOf } from './ground.ts';
import { planNow, type PlanNow } from './plan.ts';
import { onTurn, planning } from './turn.ts';

const KEY = 'mapmaker.planGuide';
let on = ((): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
let told = 0;
const listeners = new Set<() => void>();
const tell = (): void => { told++; for (const f of listeners) f(); };
const heard = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const guiding = (): boolean => on;
export const useGuiding = (): boolean => useSyncExternalStore(heard, guiding);
/** (Drawn again as the lines are there.) */
export const useGuideLines = (): number => useSyncExternalStore(heard, () => told);
export function guide(to = !on): void {
  on = to;
  try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* for this window only */ }
  tell();
}

/** The note whose map guided last, in each project. */
const last = new Map<string | null, string>();
/** The map that guides on the map and the timeline in view, whatever the date: of the note in hand; where that has none here, of the one before it that had, or of the newest that has. */
export function guideMap(p: PlanNow): PlanMap | null {
  const here = (n: PlanNote | undefined): boolean => !!n?.map && n.map.space === store.spaceId && (n.map.branch || store.branch) === store.branch && mapTouched(n.map);
  const n = [noteOf(p.book, p.at), noteOf(p.book, last.get(p.key) ?? null), ...p.book.notes.slice().reverse()].find(here);
  if (n) last.set(p.key, n.id);
  return n?.map ?? null;
}

// Its borders are worked out as Work is turned to, on the copy of the map Plan has at hand; else once, while the hands rest
// (the project just opened). Not after every change of the project: a copy takes too long for that, and what was planned is
// to stay in sight while the real borders are drawn along it.
interface Lines { /** The state of the project they are planned against. */ of: number; borders: PlanBorder[]; /** The event the map was put into the project as: while it is there, nothing of these is planned any more. */ into?: string }
const lines = new WeakMap<readonly unknown[], Lines>();
let soon = 0;
const workOut = (m: PlanMap): void => { lines.set(m.lands, { of: store.world!.revision, borders: viewOf(m)?.borders() ?? [] }); };
export function guideLines(m: PlanMap): PlanBorder[] {
  const known = lines.get(m.lands);
  if (!known && m.lands.length && !soon) soon = window.setTimeout(() => { soon = 0; const now = guideMap(planNow()); if (on && !planning() && store.world && now && !lines.has(now.lands)) { workOut(now); tell(); } }, 400);
  return !known || (known.into && store.world?.get('event', known.into)) ? [] : known.borders;
}
/** Before a map is put into the project; what comes back is told the event it went in as. */
export function guideGoesIn(m: PlanMap): (event: string) => void {
  if (on) workOut(m);
  const was = lines.get(m.lands);
  return (event) => { if (was) lines.set(m.lands, { ...was, of: store.world!.revision, into: event }); };
}
onTurn((plan) => {
  const m = !plan && on && store.world ? guideMap(planNow()) : null;
  if (!m?.lands.length || lines.get(m.lands)?.of === store.world!.revision) return;
  if (groundReady()) workOut(m); else lines.delete(m.lands);
});
