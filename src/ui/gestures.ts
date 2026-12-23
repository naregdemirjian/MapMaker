// (D504, step 1.10) The mouse's and the touchpad's ways, the same in every view:
// - A pinch zooms (the map, the Timeline, the story line, the strip of changes), by how far the fingers move. A pinch
//   comes as the wheel with Ctrl, without the Ctrl key being down: so a real Ctrl+wheel keeps its own use (the
//   Timeline's tracks up and down), and a pinch is told apart.
// - "I use a touchpad" (Settings, kept on this computer): a two-finger swipe moves the view, up, down and sideways; with
//   a mouse the wheel zooms, as before.
// - Space held gives a moving hand on the map, the Timeline and the story line; a quick tap still plays history.
// - A right-drag moves the view and opens no menu on letting go: a menu opens only when the right button did not move.
import { useSyncExternalStore } from 'react';

/** A wheel event's movement in pixels (lines and pages made pixels). */
export function wheelPixels(e: { deltaX: number; deltaY: number; deltaMode: number }): [number, number] {
  const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
  return [e.deltaX * k, e.deltaY * k];
}

/** How much a wheel event zooms: by how far it moved (a mouse's notch about a quarter; a small pinch a little). */
export function zoomFactor(dy: number, per = 450): number {
  return Math.exp(Math.max(-300, Math.min(300, dy)) / per);
}

/** A turn by how far the wheel moved: a mouse's notch (100) is `perNotch` degrees, a short swipe a few. */
export function turnBy(dy: number, perNotch = 3): number {
  return Math.max(-15, Math.min(15, (dy / 100) * perNotch));
}

export type WheelWay = 'zoom' | 'pinch' | 'move' | 'ctrl' | 'alt' | 'shift';
/**
 * What a wheel event asks of a view: a pinch (zoom by it), Ctrl or Alt held with the wheel (the view's own use), Shift
 * (along), a swipe that moves the view (with a touchpad, or sideways), else the wheel's zoom.
 */
export function wheelWay(e: { ctrlKey: boolean; metaKey?: boolean; altKey: boolean; shiftKey: boolean; deltaX: number; deltaY: number }, touchpad: boolean, ctrlDown: boolean): WheelWay {
  if (e.ctrlKey && !ctrlDown) return 'pinch';
  if (e.ctrlKey || e.metaKey) return 'ctrl';
  if (e.altKey) return 'alt';
  if (e.shiftKey) return 'shift';
  if (touchpad || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return 'move';
  return 'zoom';
}

// ---------------------------------------------------------------------------------------------------------------------
// What the hand and the keys are doing now.

let ctrlDown = false;
/** Whether the Ctrl key itself is down (a pinch sets ctrlKey on the wheel without it). */
export const ctrlKeyDown = (): boolean => ctrlDown;

const TOUCHPAD = 'mapmaker.touchpad';
let touchpad = (() => { try { return globalThis.localStorage?.getItem(TOUCHPAD) === '1'; } catch { return false; } })();
const listeners = new Set<() => void>();
export const touchpadOn = (): boolean => touchpad;
export function setTouchpad(on: boolean): void {
  touchpad = on;
  try { globalThis.localStorage?.setItem(TOUCHPAD, on ? '1' : '0'); } catch { /* storage may be unavailable */ }
  for (const f of listeners) f();
}
export function useTouchpad(): boolean {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => touchpad, () => touchpad);
}
/** A view's wheel event, read: what it asks for. */
export const wheelOf = (e: WheelEvent): WheelWay => wheelWay(e, touchpad, ctrlDown);

/** Space held: the moving hand. `used` once it moved a view (then letting go plays nothing). */
let space: { at: number; used: boolean } | null = null;
export const spaceHeld = (): boolean => !!space;
/** Space went down (not in a text box, nothing open): the hand is in. */
export function spaceDown(): void {
  if (space) return;
  space = { at: performance.now(), used: false };
  document.body?.classList.add('space-hand');
}
/** A view moved with the hand. */
export function spaceUsed(): void { if (space) space.used = true; }
/** Space let go: true for a quick tap that moved nothing (it plays or pauses, as before). */
export function spaceUp(now = performance.now()): boolean {
  const s = space;
  space = null;
  document.body?.classList.remove('space-hand');
  return !!s && !s.used && now - s.at < 500;
}

/** A right press, and how far it has moved: a menu opens only when it did not move (input-3). */
let right: { x: number; y: number; moved: number } | null = null;
export const RIGHT_SLOP = 4;
export const rightMoved = (): boolean => !!right && right.moved >= RIGHT_SLOP;
/** (D691) A menu asked for by a press over what the right button moves, waiting until the button is let go. */
let held: MouseEvent | null = null;
const MOVES = 'canvas, .story-line';
/** (D693) Where a press moves, chooses or draws: a drag begun there never marks the words it passes, on its cards or in the panels beside it. */
const WORKS = 'canvas, .story-line, .tl-rows, .ht', WRITTEN = 'input, textarea, [contenteditable]';
let works = false;

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => { if (e.key === 'Control') ctrlDown = true; }, true);
  window.addEventListener('keyup', (e) => { if (e.key === 'Control') ctrlDown = false; }, true);
  window.addEventListener('blur', () => { ctrlDown = false; if (space) spaceUp(); right = null; });
  window.addEventListener('pointerdown', (e) => { held = null; right = e.button === 2 ? { x: e.clientX, y: e.clientY, moved: 0 } : null; }, true);
  window.addEventListener('pointermove', (e) => {
    if (!right || !(e.buttons & 2)) return;
    right.moved = Math.max(right.moved, Math.hypot(e.clientX - right.x, e.clientY - right.y));
  }, true);
  window.addEventListener('pointerdown', (e) => { works = e.target instanceof Element && !!e.target.closest(WORKS) && !e.target.closest(WRITTEN); }, true);
  for (const k of ['pointerup', 'pointercancel'] as const) window.addEventListener(k, () => { works = false; }, true);
  document.addEventListener('selectstart', (e) => {
    const t = e.target as Node | null, el = t instanceof Element ? t : t?.parentElement;
    if (works && !el?.closest(WRITTEN)) e.preventDefault();
  });
  // (On Windows the menu's event comes as the button is let go: after a drag, it is swallowed here, before any view. On a
  // Mac and on Linux it comes with the press, before it is known whether the view is to be moved: over a view it is kept
  // back, D691, and comes as the button is let go, unless the view was moved.)
  window.addEventListener('contextmenu', (e) => {
    if (e.isTrusted && right && e.buttons & 2 && e.target instanceof Element && e.target.closest(MOVES)) { e.preventDefault(); e.stopPropagation(); held = e; return; }
    if (rightMoved()) { e.preventDefault(); e.stopPropagation(); }
    right = null;
  }, true);
  window.addEventListener('pointerup', (e) => {
    const h = held;
    if (!h || e.button !== 2) return;
    held = null;
    if (rightMoved()) return;
    // (After the view's own letting go, as on Windows.)
    const { clientX, clientY, screenX, screenY, ctrlKey, shiftKey, altKey, metaKey } = h;
    setTimeout(() => h.target!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true, view: window, button: 2, clientX, clientY, screenX, screenY, ctrlKey, shiftKey, altKey, metaKey })), 0);
  }, true);
}
