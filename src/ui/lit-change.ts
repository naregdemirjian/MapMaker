// A change of land pointed at on History's timeline, lit on the map while the pointer is on it (D677). And the onion skin: the
// borders as they were a moment before, faintly, while land is drawn (a switch on the tool's bar, kept on this computer).
import { useSyncExternalStore } from 'react';
import { addMs, compare, NEG_INF, type Instant } from '../core-time/index.ts';
import type { LandChange, LandLedger, LandMove } from '../domain/land-ledger.ts';
import { store } from './store.ts';

/** The parcels that change hands, and who gives them to whom in a few words. */
export interface LitChange { faces: number[]; says: string }
let lit: LitChange | null = null, onion = (() => { try { return localStorage.getItem('mapmaker.onion') === '1'; } catch { return false; } })();
const listeners = new Set<() => void>();
const tell = () => { for (const f of listeners) f(); };
const hear = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export function lightChange(l: LitChange | null): void { if (l !== lit) { lit = l; tell(); } }
export const useLitChange = (): LitChange | null => useSyncExternalStore(hear, () => lit);
export const useOnion = (): boolean => useSyncExternalStore(hear, () => onion);
export function setOnion(on: boolean): void {
  onion = on;
  try { localStorage.setItem('mapmaker.onion', on ? '1' : '0'); } catch { /* storage may be unavailable */ }
  tell();
}

/** The tools that give land. */
export const givesLand = (tool: string): boolean => tool === 'lasso' || tool === 'polygon' || tool === 'pen';
/** When the land was last another: just before the last change at or before a date (or before the event recorded into, where that is earlier). */
export function momentBefore(land: LandLedger, t: Instant): Instant | null {
  let lo = 0, hi = land.changes.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (compare(land.changes[m].t, t) <= 0) lo = m + 1; else hi = m; }
  const last = land.changes[lo - 1]?.t, id = store.recordEventId;
  if (!last || compare(last, NEG_INF) <= 0) return null;
  const its = id ? land.changes.find((c) => c.eventId === id)?.t : null;
  return its && compare(its, last) < 0 ? its : last;
}
export const justBefore = (t: Instant): Instant => addMs(t, -1);

export const nameOf = (id: string | null): string => (id ? store.world?.get('entity', id)?.name ?? 'a country deleted since' : 'nobody');
/** What went from whom to whom over several changes, the most first. */
export function movesOf(changes: LandChange[]): LandMove[] {
  const all = new Map<string, LandMove>();
  for (const c of changes) for (const m of c.moves) {
    const k = `${m.from}>${m.to}`, had = all.get(k);
    if (had) { had.area += m.area; had.faces = [...had.faces, ...m.faces]; } else all.set(k, { ...m });
  }
  return [...all.values()].sort((a, b) => b.area - a.area);
}
