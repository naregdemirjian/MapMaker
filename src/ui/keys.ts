// The app's one routing of keys (D497; grown from the Galaxy Studio's guard, D490).
//
// A key belongs to the innermost thing open: a menu, a question, a window, a studio. Only with none of them open does
// it belong to the page and the map. (Before, the map's shortcuts answered behind every window: Delete removed the
// country chosen behind it without a word, Space played history, Ctrl+E opened another window in its place.) And a
// control just clicked does not keep the keyboard: after a click on a button, a tick box or a list the keys are the
// map's again (before, Space pressed Undo a second time and the arrows changed the list's pick instead of the date).
//
// How: the page's and the map's shortcuts listen on the window, as they always did. One guard listens on the document,
// which a key reaches after the controls of the page (and their React handlers) have had it and before the window.
//  1. Something is open over the page: the key stops there. It goes to what is open and asked for keys
//     (`useWindowKeys`), the innermost first, until one uses it. Left over: Escape closes the window on top (its ×),
//     Enter presses its blue main button, Ctrl+Z takes back only what was done since the window opened.
//  2. Nothing is open: the key goes on to the map, unless the control that has the keyboard uses it itself (a text
//     box: every key; a slider: its arrows; a tick box: Space; a button reached with Tab: Space and Enter) or has
//     used it already. Escape backs out one step a press (`PageKeys`).
import { useEffect, useRef } from 'react';
import { sizeKey } from './ui-size.ts';

// ---------------------------------------------------------------------------------------------------------------------
// The rules (no page needed: test/keys.test.ts).

export interface KeyLike { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }

/** The kinds of control that can have the keyboard. */
export type Holder = 'text' | 'list' | 'slider' | 'tick' | 'radio' | 'button' | 'none';

const ARROWS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
const SLIDER_KEYS = new Set([...ARROWS, 'Home', 'End', 'PageUp', 'PageDown']);

/**
 * Does the control that has the keyboard use this key itself? A text box uses every key (its undo is its own); a list
 * every plain key; a slider its arrows; a tick box Space; a button (reached with Tab: one clicked gives the keyboard
 * back) Space and Enter. Everything else is the map's, or the window's.
 */
export function ownKey(holder: Holder, e: KeyLike): boolean {
  if (holder === 'text') return true;
  if (holder === 'none' || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (holder === 'list') return true;
  if (holder === 'slider') return SLIDER_KEYS.has(e.key);
  if (holder === 'tick') return e.key === ' ';
  if (holder === 'radio') return e.key === ' ' || ARROWS.has(e.key);
  return e.key === ' ' || e.key === 'Enter';
}

/** The keys every window answers: 'undo', 'redo', 'escape', or null. While typing, undo and redo are the text box's own. */
export function windowKeyOf(e: KeyLike, typing: boolean): 'undo' | 'redo' | 'escape' | null {
  if (e.key === 'Escape') return 'escape';
  if (typing) return null;
  const mod = (e.ctrlKey || e.metaKey) && !e.altKey, k = e.key.toLowerCase();
  if (mod && k === 'z') return e.shiftKey ? 'redo' : 'undo';
  if (mod && !e.shiftKey && k === 'y') return 'redo';
  return null;
}

/** May Enter press a window's main button from this control? Not from a box of several lines (but Ctrl+Enter does), a list or a button in hand. */
export function enterPressesMain(holder: Holder, e: KeyLike & { repeat?: boolean }, multiline: boolean): boolean {
  if (e.key !== 'Enter' || e.repeat || e.altKey || e.shiftKey) return false;
  if (multiline) return e.ctrlKey || e.metaKey;
  if (holder === 'list' || holder === 'button') return false;
  return true;
}

/**
 * A window's own Undo (D497): Ctrl+Z in a window takes back only what was done since it opened (`mark`: the place in
 * the app's Undo list then), never something on the map behind it; Ctrl+Y only what was taken back there.
 */
export function windowUndo(what: 'undo' | 'redo', since: { mark: number; undone: number }, now: number): boolean {
  if (what === 'undo') { if (now <= since.mark) return false; since.undone++; return true; }
  if (since.undone <= 0) return false;
  since.undone--;
  return true;
}

// ---------------------------------------------------------------------------------------------------------------------
// The page's side: what has the keyboard.

const BUTTON_ROLES = new Set(['button', 'tab', 'menuitem', 'menuitemradio', 'menuitemcheckbox', 'option', 'switch', 'link']);

/** The kind of control an element is, for the keyboard. */
export function holderOf(t: EventTarget | null): Holder {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return 'none';
  if (el.isContentEditable) return 'text';
  const tag = el.tagName;
  if (tag === 'TEXTAREA') return 'text';
  if (tag === 'SELECT') return 'list';
  if (tag === 'INPUT') {
    const type = (el as HTMLInputElement).type;
    if (type === 'range') return 'slider';
    if (type === 'checkbox') return 'tick';
    if (type === 'radio') return 'radio';
    if (type === 'button' || type === 'submit' || type === 'reset' || type === 'color' || type === 'file' || type === 'image') return 'button';
    return 'text';
  }
  if (tag === 'BUTTON' || tag === 'SUMMARY' || (tag === 'A' && el.hasAttribute('href'))) return 'button';
  return BUTTON_ROLES.has(el.getAttribute('role') ?? '') ? 'button' : 'none';
}

/** The key is the focused control's own (typing in a box, a slider's arrows…): not a shortcut of the map. */
export const controlsKey = (e: KeyboardEvent): boolean => ownKey(holderOf(e.target), e);
/** The key is being typed into a text box (or chosen in a list). */
export const typingKey = (e: KeyboardEvent): boolean => { const h = holderOf(e.target); return h === 'text' || (h === 'list' && ownKey(h, e)); };

// ---------------------------------------------------------------------------------------------------------------------
// What is open over the page.

/** A key offered to something open: true when it used the key (nothing under it gets it then). */
export type KeyTaker = (e: KeyboardEvent) => boolean | void;
interface Layer { take: KeyTaker; win: HTMLElement | null }
/** What is open and asked for keys, in the order opened: the last is the innermost. */
const layers: Layer[] = [];
const seen = (el: HTMLElement) => el.getClientRects().length > 0;
/** Those of them that can be seen: a window left open on the other side (Work or Plan) hears nothing. */
const layersNow = (): Layer[] => layers.filter((l) => !l.win || !l.win.isConnected || seen(l.win));

/** Every window is found in the page itself, so one that asks for no keys still keeps them from the map. */
const WINDOWS = '.modal-back, [role="dialog"], .palette-back';
/** Menus and lists open beside a window: a key from inside one is not "behind" the window. */
const BESIDE = '[role="menu"], [role="menubar"], .context-menu, .quiet-panel, .date-popover, .toasts, .kept-note, .messages-list, .not-saving-bar';

/** The window on top (the highest, and of those the last opened), or null with none open. (One left open on the other side of the window, Work or Plan, is out of sight and does not count.) */
export function topWindow(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let top: HTMLElement | null = null, z = -Infinity;
  for (const el of document.querySelectorAll<HTMLElement>(WINDOWS)) {
    if (el.parentElement?.closest(WINDOWS) || !seen(el)) continue;
    const n = Number(getComputedStyle(el).zIndex) || 0;
    if (n >= z) { z = n; top = el; }
  }
  return top;
}

/** Is anything open over the page: a window, a studio, a menu? (The map's own listeners need not ask: the guard does.) */
export const somethingOpen = (): boolean => layersNow().length > 0 || !!topWindow();
/** The start window is a page, not a window over one. */
const START = '.pp-back:not(.over) > .pp';
/** (D666) Is a window or a menu open over the page (the start window being one)? */
export const openOverPage = (): boolean => (topWindow()?.matches(START) ? layersNow().length > 1 : somethingOpen());

/**
 * Keys for a thing open over the page (a window, a studio, a menu), while `on`: it gets each key before whatever was
 * opened earlier, and the map behind gets none. Say true for a key used.
 */
export function useWindowKeys(take: KeyTaker, on = true): void {
  const now = useRef(take);
  now.current = take;
  useEffect(() => {
    if (!on) return;
    // (Its window: the one on top as it opens. A menu's is the window it opened over, or none.)
    const layer: Layer = { take: (e) => now.current(e), win: topWindow() };
    layers.push(layer);
    return () => { layers.splice(layers.indexOf(layer), 1); };
  }, [on]);
}

/** Escape closes the thing (the innermost open only: a menu or a window opened over it goes first). */
export function useEscapeCloses(onClose: () => void, on = true): void {
  useWindowKeys((e) => {
    if (e.key !== 'Escape') return false;
    e.preventDefault();
    onClose();
    return true;
  }, on);
}

/** A question's keys: Enter or Space applies (Space only while not typing), Escape closes. */
export function useAnswerKeys(confirm: () => void, close: () => void): void {
  useWindowKeys((e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return true; }
    const h = holderOf(e.target);
    const space = e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && h !== 'text' && h !== 'list' && h !== 'slider';
    if (!space && (e.key !== 'Enter' || e.shiftKey)) return false;
    if ((e.target as HTMLElement | null)?.tagName === 'TEXTAREA' || h === 'list') return false;
    if (e.repeat) return true;
    e.preventDefault();
    confirm();
    return true;
  });
}

export interface StudioKeys {
  /** Ctrl+Z (outside a field). */
  undo?: () => void;
  /** Ctrl+Y or Ctrl+Shift+Z (outside a field). */
  redo?: () => void;
  /** Escape: closes the innermost thing the studio has open and says true, or false when nothing is open. */
  escape?: () => boolean;
  /** Escape with nothing inside open: the studio closes (its work is kept as a draft, D496). */
  close?: () => void;
  /** (D543) Any other key outside a field: true when the studio used it. */
  other?: (e: KeyboardEvent) => boolean;
}

/**
 * A full-window studio's keys (the Galaxy Studio, the Planet Studio; D490): undo and redo act on the studio (in a
 * field being typed in, on the field); Escape leaves the field, then closes the innermost thing open in the studio,
 * then the studio itself (D497: its work is kept); no other key does anything outside the studio's own controls.
 */
export function useStudioKeys(keys: StudioKeys): void {
  useWindowKeys((e) => {
    const h = holderOf(e.target), typing = h === 'text' || h === 'list';
    const what = windowKeyOf(e, typing);
    if (what === 'escape') {
      e.preventDefault();
      if (typing) (e.target as HTMLElement).blur();
      else if (!keys.escape?.()) keys.close?.();
    } else if (what === 'undo') { e.preventDefault(); keys.undo?.(); }
    else if (what === 'redo') { e.preventDefault(); keys.redo?.(); }
    else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && keys.other?.(e)) e.preventDefault();
    // (Every other key: the studio's own controls have had it, and nothing behind gets it. Ctrl+Z with nothing of the
    // studio's to undo: nothing at all, rather than the browser's own.)
    return true;
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The guard.

/** What the page does with keys the routing decides for it (set by the app: this file knows no project). */
export interface PageKeys {
  /** A key with nothing open, before the map hears it: true when used (the globe's flying keys, D497). */
  first?: (e: KeyboardEvent) => boolean;
  /** (D683) What lies over the whole page (the project's home), while it does: a key that is not a control's own is its own, never the map's under it ('used', or 'mine': the browser's only). */
  cover?: (e: KeyboardEvent) => 'used' | 'mine' | null;
  /** Escape's first rung: history or a shot playing is stopped (true), before anything is given up. */
  stop?: () => boolean;
  /** Escape's last rungs, when nothing half-drawn was given up: what is chosen is let go, then Select is in hand. */
  letGo?: () => void;
  /** The place in the app's Undo list (a window's Ctrl+Z takes back only what was done since it opened). */
  undoMark?: () => number;
  undo?: () => void;
  redo?: () => void;
}
let page: PageKeys = {};
/** The app's own say in the routing. */
export function setPageKeys(p: PageKeys): void { page = p; }

/** (D666) What Work and Plan do with keys (plan/plan-keys.ts: this file knows neither). */
export interface SideKeys {
  /** The key that turns the window over, before anything else hears it, wherever the keyboard is: true when used. */
  turn: (e: KeyboardEvent) => boolean;
  /** Is Plan what is seen? */
  plan: () => boolean;
  /** (Plan) A key with nothing open: 'used'; 'mine', nobody else's but the browser's; null, the control's that has the keyboard. */
  key: (e: KeyboardEvent) => 'used' | 'mine' | null;
}
let sides: SideKeys | null = null;
export function setSideKeys(s: SideKeys): void { sides = s; }
/** Is a key Plan's? Where it is written in, always; elsewhere with nothing open over the page. */
const planHears = (t: HTMLElement | null): boolean => !!sides?.plan() && (!!t?.closest?.('.plan-notes, .plan-words') || (!openOverPage() && !t?.closest?.(START)));

interface Snap { e: KeyboardEvent; layers: Layer[]; top: HTMLElement | null }
/** What was open as the key went down (a control's own handler may close it before the guard hears the key). */
let snap: Snap | null = null;
/** The window on top and where the app's Undo list stood when it opened. */
let since: { win: HTMLElement | null; mark: number; undone: number } = { win: null, mark: 0, undone: 0 };

function noteTop(): HTMLElement | null {
  const top = topWindow();
  if (top !== since.win) since = { win: top, mark: page.undoMark?.() ?? 0, undone: 0 };
  return top;
}

/** A control's own key handler in React (read from the element: the handlers leave no other trace). */
function listensToKeys(from: Element | null, within: Element): boolean {
  for (let el = from; el && within.contains(el); el = el.parentElement) {
    const k = Object.keys(el).find((x) => x.startsWith('__reactProps$'));
    const p = k ? (el as unknown as Record<string, Record<string, unknown> | undefined>)[k] : undefined;
    if (p && (p.onKeyDown || p.onKeyDownCapture || p.onKeyUp || p.onKeyPress)) return true;
  }
  return false;
}

/** The window's blue main button (the one among its buttons at the foot; else its only one). */
function mainButton(win: HTMLElement): HTMLButtonElement | null {
  const on = (sel: string) => [...win.querySelectorAll<HTMLButtonElement>(sel)].filter((b) => seen(b));
  const foot = on('.modal-actions button.primary');
  const all = foot.length ? foot : on('button.primary');
  const b = foot.length ? all[all.length - 1] : all.length === 1 ? all[0] : null;
  return b && !b.disabled ? b : null;
}

const plain = (e: KeyboardEvent) => !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;

/** (shell-81) The menu bar's step to the menu beside the open one (set by the menu bar; false when none of its is open). */
export const menuBar: { step: ((dir: -1 | 1) => boolean) | null } = { step: null };

/** An open menu takes the arrows (comfort-18): down and up walk its entries, round and round; Enter picks the one in hand. */
function menuArrows(e: KeyboardEvent): boolean {
  // (shell-81) Left and right: the menu beside, in the menu bar.
  if (plain(e) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && menuBar.step?.(e.key === 'ArrowLeft' ? -1 : 1)) { e.preventDefault(); return true; }
  if (!plain(e) || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End')) return false;
  const menus = [...document.querySelectorAll<HTMLElement>('[role="menu"]')].filter(seen), menu = menus[menus.length - 1];
  if (!menu || ownKey(holderOf(e.target), e)) return false;
  const items = [...menu.querySelectorAll<HTMLElement>('button:not(:disabled)')].filter(seen);
  if (!items.length) return false;
  const at = items.indexOf(document.activeElement as HTMLElement), n = items.length;
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'ArrowDown' ? (at + 1) % n : at <= 0 ? n - 1 : at - 1;
  e.preventDefault();
  items[next].focus();
  return true;
}

/**
 * The list last clicked in (comfort-7): the up and down arrows walk its rows, each chosen as by a click, until a click
 * lands somewhere else. (The timeline's list has done so all along; the left and right arrows stay the date's.)
 */
let listInHand: HTMLElement | null = null;
const rowsOf = (list: HTMLElement) => [...list.querySelectorAll<HTMLElement>('.row')].filter(seen);
function noteList(t: EventTarget | null): void {
  const row = (t as HTMLElement | null)?.closest?.<HTMLElement>('.row');
  listInHand = null;
  if (!row || row.closest(WINDOWS)) return;
  // (The rows' own box, or the one around it where each row has a box to itself.)
  for (let el = row.parentElement, up = 0; el && up < 3; el = el.parentElement, up++) if (el.querySelectorAll('.row').length > 1) { listInHand = el; return; }
}
function walkList(e: KeyboardEvent): boolean {
  if (!listInHand || !plain(e) || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return false;
  if (!listInHand.isConnected || !seen(listInHand)) { listInHand = null; return false; }
  const rows = rowsOf(listInHand), chosen = rows.filter((r) => r.classList.contains('sel'));
  if (rows.length < 2 || !chosen.length) return false;
  const down = e.key === 'ArrowDown', at = rows.indexOf(down ? chosen[chosen.length - 1] : chosen[0]);
  const next = rows[at + (down ? 1 : -1)];
  e.preventDefault();
  if (next) { next.click(); next.scrollIntoView({ block: 'nearest' }); }
  return true;
}

/** The Menu key, or Shift+F10 (comfort-18): the right-click menu of the row chosen in the list in hand, else of the first row chosen in sight. */
function menuKey(e: KeyboardEvent): boolean {
  if (!(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) || e.ctrlKey || e.metaKey || e.altKey) return false;
  const row = (listInHand?.isConnected ? rowsOf(listInHand).find((r) => r.classList.contains('sel')) : null) ?? [...document.querySelectorAll<HTMLElement>('.row.sel')].find(seen);
  if (!row) return false;
  const r = row.getBoundingClientRect();
  e.preventDefault();
  row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, clientX: Math.round(r.left + Math.min(40, r.width / 2)), clientY: Math.round(r.bottom - 2) }));
  return true;
}

/**
 * A key while something is open: to what is open, the innermost first; never to the map. `behind`: it came from a
 * control of the page behind the window, which got nothing of it.
 */
function toOpen(e: KeyboardEvent, s: Snap, behind = false): void {
  // (A control inside used it: a calendar shut, a box cancelled.)
  const used = () => !behind && e.defaultPrevented;
  if (used()) return;
  // (Ctrl+A outside a text box would turn the words of the whole window blue, the page behind included.)
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'a' && holderOf(e.target) !== 'text') { e.preventDefault(); return; }
  if (!behind && menuArrows(e)) return;
  for (let i = s.layers.length - 1; i >= 0; i--) {
    const l = s.layers[i];
    // (Keys asked for by a window under the one on top wait until that one is closed.)
    if (s.top && l.win && l.win !== s.top) continue;
    // (Closed at this very key by one of its own controls: the key is used.)
    if (!layers.includes(l)) return;
    if (l.take(e) === true || used()) return;
  }
  const top = s.top;
  if (!top || !top.isConnected) return;
  const target = behind ? null : e.target as HTMLElement | null, h = holderOf(target);
  const what = windowKeyOf(e, h === 'text' || (h === 'list' && ownKey(h, e)));
  if (what === 'escape') {
    const x = top.querySelector<HTMLElement>('.modal-head .close, button.close, button[aria-label="Close"]');
    if (x) { e.preventDefault(); x.click(); }
    return;
  }
  if (what) {
    e.preventDefault();
    if (windowUndo(what, since, page.undoMark?.() ?? 0)) (what === 'undo' ? page.undo : page.redo)?.();
    return;
  }
  if (top.matches('.modal-back') && enterPressesMain(h, e, target?.tagName === 'TEXTAREA' || !!target?.isContentEditable)) {
    // (A box with keys of its own, a name that adds a row on Enter, keeps Enter.)
    if (target && top.contains(target) && listensToKeys(target, top)) return;
    const b = mainButton(top);
    if (b) { e.preventDefault(); b.click(); }
  }
}

/** A key with nothing open: the control's own, or the page's and the map's. */
function toPage(e: KeyboardEvent): void {
  // (A control used it: the outline's arrows, a calendar's Escape. The map does not act on it too.)
  if (e.defaultPrevented) { e.stopPropagation(); return; }
  const h = holderOf(e.target);
  // (Typed keys go on: the map's listeners leave them alone themselves, but for the few that end a drawing.)
  if (h === 'text') return;
  if (ownKey(h, e)) { e.stopPropagation(); return; }
  if (walkList(e) || menuKey(e)) { e.stopPropagation(); return; }
  const over = page.cover?.(e);
  if (over) { if (over === 'used') e.preventDefault(); e.stopPropagation(); return; }
  if (page.first?.(e)) { e.preventDefault(); e.stopPropagation(); return; }
  if (e.key === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    // Escape backs out one step a press: what plays stops; then (the map's own listeners) what is half-drawn is given
    // up, which marks the key as used; then what is chosen is let go, and last Select is in hand.
    if (page.stop?.()) { e.preventDefault(); e.stopPropagation(); return; }
    window.addEventListener('keydown', (after) => { if (after === e && !e.defaultPrevented) page.letGo?.(); }, { once: true });
  }
}

/** The first to hear a key (the window, on the way down): what is open now, before any control changes it. */
function down(e: KeyboardEvent): void {
  // (D503, comfort-2) Ctrl+Plus, Ctrl+Minus and Ctrl+0 size the interface everywhere: in a text box, with any window
  // open, on the star map. (In a web browser they are left to the browser's own zoom.)
  if (sizeKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  // (D666) \ turns the window over from anywhere. In Plan no key is Work's: the plan's own first, else the field's.
  if (sides?.turn(e)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  const t = e.target as HTMLElement | null;
  if (planHears(t)) {
    const use = sides!.key(e);
    if (use) { if (use === 'used') e.preventDefault(); e.stopImmediatePropagation(); }
    return;
  }
  const top = noteTop();
  snap = { e, layers: layersNow(), top };
  // A control of the page behind a window still has the keyboard (the window was opened by a key): it gets nothing,
  // Space does not press it, and the key goes to the window.
  if (top && t && t !== document.body && t !== document.documentElement && t.closest && !t.closest(WINDOWS) && !t.closest(BESIDE)) {
    e.stopPropagation();
    if (!e.ctrlKey && !e.metaKey && e.key !== 'Tab' && !/^F\d+$/.test(e.key)) e.preventDefault();
    t.blur?.();
    const s = snap;
    snap = null;
    toOpen(e, s, true);
  }
}

/** After the page's controls, before the map (the document, on the way up). */
function guard(e: KeyboardEvent): void {
  // (D666) In Plan a key left over is nobody's: Work, out of sight, hears nothing.
  if (planHears(e.target as HTMLElement | null)) { snap = null; e.stopPropagation(); return; }
  const s = snap && snap.e === e ? snap : { e, layers: layersNow(), top: noteTop() };
  snap = null;
  if (s.layers.length || s.top) { e.stopPropagation(); toOpen(e, s); return; }
  toPage(e);
}

// (Not a colour box: its chooser stays open only while the box has the keyboard.)
const PRESSED = 'button, summary, a[href], input[type="checkbox"], input[type="radio"], input[type="button"], input[type="submit"], [role="button"], [role="tab"], [role="menuitem"], [role="menuitemradio"], [role="switch"]';

/** After a click on a button, a tick box or a tab the keyboard is given back: to the part with keys around it, else to the page. */
function clicked(e: MouseEvent): void {
  // (A click made by a key, Space on a button reached with Tab, leaves the keyboard where it is.)
  if (e.detail === 0) return;
  const a = document.activeElement as HTMLElement | null, t = e.target as HTMLElement | null;
  if (!a || a === document.body || !a.matches?.(PRESSED) || !t?.closest) return;
  // (Only the control clicked: one given the keyboard by the click's own doing, a calendar's day, keeps it.)
  const mine = a.contains(t) || (t.closest('label') as HTMLLabelElement | null)?.control === a || t.closest('label')?.contains(a);
  if (!mine) return;
  // (A control that asks to keep the keyboard, `data-keys`: a shot's key, clicked, is removed with Delete.)
  if (a.closest('[data-keys]')) return;
  giveBack(a);
}

/**
 * A pick in a list: the keys go back too (before, the arrows went on changing the pick instead of the date). Not while
 * the list is stepped through with its own arrows or letters, shut: then it has the keyboard on purpose.
 */
function picked(e: Event): void {
  const t = e.target as HTMLElement | null;
  if (!t || t.tagName !== 'SELECT' || document.activeElement !== t || (t as HTMLSelectElement).multiple || (t as HTMLSelectElement).size > 1) return;
  if (keyDown === null || keyDown === 'Enter' || keyDown === ' ') giveBack(t);
}
/** The key held down now (null: none, so a pick is the pointer's). */
let keyDown: string | null = null;

function giveBack(el: HTMLElement): void {
  const area = el.parentElement?.closest<HTMLElement>('[tabindex]');
  if (area && !area.matches(PRESSED)) area.focus({ preventScroll: true }); else el.blur();
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  window.addEventListener('keydown', down, true);
  document.addEventListener('keydown', guard);
  window.addEventListener('pointerdown', (e) => { noteTop(); keyDown = null; noteList(e.target); }, true);
  window.addEventListener('keydown', (e) => { keyDown = e.key; }, true);
  window.addEventListener('keyup', () => { keyDown = null; }, true);
  document.addEventListener('click', clicked);
  document.addEventListener('change', picked);
}

// ---------------------------------------------------------------------------------------------------------------------
// The keys' names as written in menus, hints and the list of shortcuts.

/** On a Mac the Command key does what Ctrl does elsewhere (and Ctrl+click there is a right-click). */
export const onMac = (): boolean => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '');

/** A shortcut or a hint as this computer writes it (input-32): on a Mac the Command sign in place of Ctrl, Option in place of Alt. */
export function keyWords(text: string, mac: boolean = onMac()): string {
  // (dialogs-108) A key alone that is a stop or a comma is named, not shown as a lone mark.
  if (text === ',') return 'Comma';
  if (text === '.') return 'Full stop';
  return mac ? text.replace(/\bCtrl\+/g, '⌘').replace(/\bCtrl\b/g, '⌘').replace(/\bAlt\+/g, '⌥').replace(/\bAlt\b/g, 'Option') : text;
}

// ---------------------------------------------------------------------------------------------------------------------
// (D502, input-25) A double-click on a thing means its name: the panel showing it puts the cursor in its name box.

const focusHandled = { name: 0, date: 0 };
/**
 * Non-zero once each time the cursor has been asked into the name box (`store.focusName` counted up: a thing just made,
 * Rename chosen, or the thing double-clicked): the panel showing at that moment puts it there.
 */
export function useFocusRequest(asked: number, what: keyof typeof focusHandled = 'name'): number {
  const key = asked !== focusHandled[what] ? asked : 0;
  useEffect(() => { focusHandled[what] = asked; });
  return key;
}
