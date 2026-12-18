// (D503, comfort-1, -2, -8, -9) The interface size: the whole window zoomed at once, 90 % to 150 %, the words the
// Timeline, the strip and the maps draw included (the desktop window's own zoom, so drawn words stay sharp: the canvases
// follow the screen's pixels). Kept on this computer, not with a project. Ctrl+Plus, Ctrl+Minus and Ctrl+0 everywhere
// (the key routing in keys.ts hears them first). Only the sizes the screen has room for are offered: the window's
// smallest layout is 1,000 × 640 at 100 %. In a web browser the browser's own zoom does this (Ctrl+Plus passes to it).
import { useSyncExternalStore } from 'react';

export const SIZES = [0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5] as const;
/** The window's smallest layout at 100 % (as the desktop window's least size). */
export const LEAST: readonly [number, number] = [1000, 640];

/** A size kept, made valid (the nearest offered). */
export function cleanSize(raw: unknown): number {
  const v = typeof raw === 'number' && Number.isFinite(raw) ? raw : 1;
  return SIZES.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), 1 as number);
}

/** The sizes a screen of this room (in its own pixels at 100 %) can show without leaving less than the smallest layout; 90 % and 100 % always. */
export function sizesWithRoom(screenW: number, screenH: number): number[] {
  return SIZES.filter((f) => f <= 1 || (screenW / f >= LEAST[0] && screenH / f >= LEAST[1]));
}

/** The next size up (+1) or down (-1) among those with room; the same at either end. */
export function stepSize(now: number, by: 1 | -1, offered: number[]): number {
  const i = offered.indexOf(cleanSize(now));
  if (i < 0) return by > 0 ? offered[offered.length - 1] : offered[0];
  return offered[Math.max(0, Math.min(offered.length - 1, i + by))];
}

/** Ctrl+Plus (= or + on either keyboard), Ctrl+Minus, Ctrl+0: what each asks for. */
export function sizeKeyOf(e: { key: string; code?: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): 'larger' | 'smaller' | 'normal' | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') return 'larger';
  if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') return 'smaller';
  if (e.key === '0' || e.code === 'Numpad0') return 'normal';
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Kept on this computer; applied by the desktop window (its preload gives the page this one call).

interface Desktop { setUiSize?: (f: number) => void }
const desktop = (): Desktop | undefined => (globalThis as { mapMakerDesktop?: Desktop }).mapMakerDesktop;
/** Whether this window can zoom itself (the desktop app); in a browser, the browser's own zoom does it. */
export const canSize = (): boolean => typeof desktop()?.setUiSize === 'function';

const KEY = 'mapmaker.uiSize';
let size = load();
const listeners = new Set<() => void>();
function load(): number {
  try { return cleanSize(JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '1')); } catch { return 1; }
}

export const uiSizeNow = (): number => size;
export function setUiSize(f: number): void {
  size = cleanSize(f);
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(size)); } catch { /* storage may be unavailable */ }
  desktop()?.setUiSize?.(size);
  for (const l of listeners) l();
}
/** The screen's room at 100 % (the page's own pixels shrink as it is zoomed). */
export function offeredSizes(): number[] {
  const s = globalThis.screen;
  if (!s) return [...SIZES];
  return sizesWithRoom(s.availWidth * size, s.availHeight * size);
}
/** A key of the three: true when it was one (and the size changed, or was already at its end). */
export function sizeKey(e: KeyboardEvent): boolean {
  const k = sizeKeyOf(e);
  if (!k || !canSize()) return false;
  setUiSize(k === 'normal' ? 1 : stepSize(size, k === 'larger' ? 1 : -1, offeredSizes()));
  return true;
}
/** Applied once as the page starts (the desktop window starts at 100 %). */
export function applyUiSize(): void { if (size !== 1) desktop()?.setUiSize?.(size); }

export function useUiSize(): number {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => size, () => size);
}
