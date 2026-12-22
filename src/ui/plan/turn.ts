// Work and Plan (D662, D666): the two sides of the same window, and the turn from one to the other.
//
// Both sides are there all the time and one word on the page's root (`planning`) says which is seen (styles.css, "Plan"):
// nothing is opened, built or loaded at the turn. What changes the project goes out of sight; the map stays where it is,
// to the pixel, and shows more of itself where Work's lists and tools were (camera.ts, widerView). Each side is left as it
// was: a word half written with the cursor in it, the tool in hand, what is chosen, an open window. No control hears that
// the keyboard left it, so none takes a half-written word as finished.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { NO_ROOM, type Room } from '../../render-engine/camera.ts';

export const PLANNING = 'planning';
/** In Plan, the map alone (Shift and the key): the notes out of sight too. (On the root on either side; it says something in Plan only.) */
const ALONE = 'plan-alone';
/** In Plan, while a window of Work's is left open, out of sight. */
export const WORK_WINDOW = 'work-window';
export const workWindow = (): boolean => sides.on && document.documentElement.classList.contains(WORK_WINDOW);

export interface Sides { on: boolean; alone: boolean }
let sides: Sides = { on: false, alone: false };
const listeners = new Set<() => void>();
const tell = () => { for (const f of listeners) f(); };

/** Which side of the window is seen. */
export const sidesNow = (): Sides => sides;
/** Is Plan what is seen? */
export const planning = (): boolean => sides.on;
export function useSides(): Sides {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => sides);
}

// ---------------------------------------------------------------------------------------------------------------------
// The map's frame on either side.

/** The box a map is drawn in: its size now, what it shows beyond the frame Work gives it, and what the other side would show beyond it. */
export interface MapBox { w: number; h: number; room: Room; other: Room }
const boxes = new Set<(both: boolean) => void>();

const sameRoom = (a: Room, b: Room) => a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom;
interface Place { x: number; y: number; w: number; h: number }
function placeOf(el: HTMLElement): Place {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: Math.max(50, el.clientWidth), h: Math.max(50, el.clientHeight) };
}
/** Where an element stands on the other side of the window (the page is laid out so for a moment, never painted). */
function placeBeyond(el: HTMLElement): Place {
  const c = document.documentElement.classList, on = c.contains(PLANNING);
  c.toggle(PLANNING, !on);
  const p = placeOf(el);
  c.toggle(PLANNING, on);
  return p;
}
/** What a frame shows beyond another (whole pixels; less than none where it reaches less far). */
function beyond(wide: Place, narrow: Place): Room {
  const left = Math.round(narrow.x - wide.x), top = Math.round(narrow.y - wide.y);
  return { left, top, right: wide.w - narrow.w - left, bottom: wide.h - narrow.h - top };
}

/**
 * The box of a map's own element, followed as it changes: with the window's size or a panel's as they change, and at the
 * turn in the very same frame, so that the map never jumps.
 */
export function useMapBox(ref: { current: HTMLElement | null }, w: number, h: number): MapBox {
  const [box, setBox] = useState<MapBox>({ w, h, room: NO_ROOM, other: NO_ROOM });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let later = 0;
    const look = (both: boolean) => {
      if (!el.isConnected) return;
      const here = placeOf(el), there = sides.on || both ? placeBeyond(el) : null;
      const room = sides.on && there ? beyond(here, there) : NO_ROOM;
      setBox((was) => {
        const other = sides.on ? NO_ROOM : there ? beyond(there, here) : was.other;
        return was.w === here.w && was.h === here.h && sameRoom(was.room, room) && sameRoom(was.other, other) ? was : { w: here.w, h: here.h, room, other };
      });
      // (What the other side would show is measured once the window rests: a panel's edge being dragged costs no more than before.)
      window.clearTimeout(later);
      if (!there) later = window.setTimeout(() => { if (!sides.on) look(true); }, 500);
    };
    boxes.add(look);
    const ro = new ResizeObserver(() => look(false));
    ro.observe(el);
    return () => { ro.disconnect(); boxes.delete(look); window.clearTimeout(later); };
  }, [ref]);
  return box;
}

// ---------------------------------------------------------------------------------------------------------------------
// The keyboard on either side: the control that had it, and the words marked in it.

interface Hand { el: HTMLElement; from: number | null; to: number | null; dir: 'forward' | 'backward' | 'none' | null }
const hands: { work: Hand | null; plan: Hand | null } = { work: null, plan: null };
/** Where the cursor goes when Plan is opened with none of its own: the note in hand. */
let firstHand: (() => HTMLElement | null) | null = null;
export function setPlanHand(f: () => HTMLElement | null): void { firstHand = f; }
/** Where the cursor was in Plan no longer counts: at the next turn it goes to the note in hand. */
export function forgetPlanHand(): void { hands.plan = null; }
/** The cursor to the note in hand, now. */
export function writeOn(): void { const el = sides.on ? firstHand?.() : null; if (el && document.activeElement !== el) el.focus({ preventScroll: true }); }

function handNow(): Hand | null {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) return null;
  const t = el as HTMLInputElement;
  let from: number | null = null, to: number | null = null, dir: Hand['dir'] = null;
  // (Boxes of numbers and of colours have no words marked: asking them throws.)
  try { from = t.selectionStart ?? null; to = t.selectionEnd ?? null; dir = t.selectionDirection ?? null; } catch { /* none */ }
  return { el, from, to, dir };
}
function giveHand(h: Hand | null): void {
  const el = h?.el.isConnected ? h.el : null;
  if (!el) { (document.activeElement as HTMLElement | null)?.blur?.(); return; }
  el.focus({ preventScroll: true });
  if (h!.from !== null && h!.to !== null) try { (el as HTMLInputElement).setSelectionRange(h!.from, h!.to, h!.dir ?? undefined); } catch { /* none */ }
}
/** While the keyboard changes hands at the turn no control hears of it: a field left half written stays as it is. */
function quietly(f: () => void): void {
  const hush = (e: Event) => e.stopImmediatePropagation(), kinds = ['focus', 'blur', 'focusin', 'focusout'];
  for (const k of kinds) window.addEventListener(k, hush, true);
  try { f(); } finally { for (const k of kinds) window.removeEventListener(k, hush, true); }
}

// ---------------------------------------------------------------------------------------------------------------------
// The turn.

/** What else is to be done at the turn, before the window is painted (menus closed). */
const atTurn = new Set<(on: boolean) => void>();
export function onTurn(f: (on: boolean) => void): () => void { atTurn.add(f); return () => { atTurn.delete(f); }; }

/** Turns the window over: Work to Plan, or back. All of it in one go, before the next picture on the screen. */
export function turn(to = !sides.on): void {
  if (to === sides.on || typeof document === 'undefined') return;
  hands[sides.on ? 'plan' : 'work'] = handNow();
  quietly(() => {
    document.documentElement.classList.toggle(PLANNING, to);
    flushSync(() => {
      sides = { ...sides, on: to };
      for (const f of atTurn) f(to);
      for (const look of [...boxes]) look(false);
      tell();
    });
    const back = hands[to ? 'plan' : 'work'], lost = to && !back?.el.isConnected;
    // (A box being written in on the map is made anew with the map's things: the cursor goes back to its place in it.)
    const box = lost && back?.el.matches('.plan-write') ? document.querySelector<HTMLElement>('.plan-write') : null, first = lost ? box ?? firstHand?.() : null;
    giveHand(first ? { ...(box ? back! : { from: null, to: null, dir: null }), el: first } : back);
  });
}

/** (Plan) The map alone, and back: the notes, the lines of words and the time bar out of sight. */
export function planAlone(to = !sides.alone): void {
  if (to === sides.alone) return;
  document.documentElement.classList.toggle(ALONE, to);
  flushSync(() => { sides = { ...sides, alone: to }; for (const look of [...boxes]) look(false); tell(); });
}

// ---------------------------------------------------------------------------------------------------------------------
// The key.

/** Held longer than this (milliseconds), the key only shows the other side while it is held. */
const HELD_MS = 350;
let down: { at: number } | null = null;

interface TurnKey { key: string; code: string; shiftKey: boolean; metaKey: boolean; ctrlKey: boolean; altKey: boolean }
/**
 * Is this the key that turns the window over? The one that writes \ (with two or three keys on some keyboards), or the key
 * at its place on a keyboard where it writes something else: that one not while `writing`, where its letter is wanted.
 */
export const turnsOver = (e: TurnKey, writing = false): boolean =>
  !e.metaKey && (e.key === '\\' || (!writing && e.code === 'Backslash' && !e.shiftKey && !e.ctrlKey && !e.altKey));
/** Shift and the key: the map alone. */
export const mapAloneKey = (e: TurnKey): boolean => e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key !== '\\' && (e.code === 'Backslash' || e.key === '|');

/** A button of the mouse held: something is being drawn or dragged, and ends on the side it was begun on. */
let pressed = false;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => { pressed = true; }, true);
  for (const k of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(k, (e) => { if (k !== 'blur' || e.target === window) pressed = false; }, true);
}
/** The key pressed at a moment (the event's own, not when a busy window gets to it): the window turned over at once. */
export function turnKeyDown(repeat: boolean, at: number): void {
  if (repeat || pressed) return;
  down = { at };
  turn();
}
/** The key let go: after a long press, back to the side it was on. */
export function turnKeyUp(at: number): void {
  if (down && at - down.at > HELD_MS) turn();
  down = null;
}
if (typeof window !== 'undefined') window.addEventListener('blur', (e) => { if (e.target === window) down = null; });
