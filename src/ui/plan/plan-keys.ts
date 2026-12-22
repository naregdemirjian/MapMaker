// The keys of the two sides (D666, D667): \ turns the window over from anywhere, also while writing; in Plan every other
// key is the notes', and nothing Work does with keys happens. A letter typed with nothing in hand lands in the note.
import { flushSync } from 'react-dom';
import { arrowStep, stepDate } from '../../core-time/steps.ts';
import { calendarNow } from '../calendar-now.ts';
import { command, commandForKey } from '../commands.ts';
import { holderOf, openOverPage, setSideKeys } from '../keys.ts';
import { menuKeys, openBarMenu } from '../shell/MenuBar.tsx';
import { stepShot } from '../shot-actions.ts';
import { store } from '../store.ts';
import { boxUntouched, handStops } from './map-hand.ts';
import { findInNotes, nextFrom, nextNote, notesFull, planBack, planNow, planSaved } from './plan.ts';
import './rest.ts';
import { timeBoxUntouched, timeStops } from './time-hand.ts';
import { mapAloneKey, onTurn, planAlone, planning, sidesNow, turnKeyDown, turnKeyUp, turnsOver, WORK_WINDOW, writeOn } from './turn.ts';

/** A field for a folder's path, where \ is a letter. */
const pathField = (t: HTMLElement | null): boolean => !!t?.closest?.('[data-path]');

function side(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null, writing = holderOf(t) === 'text';
  if (writing && pathField(t)) return false;
  if (turnsOver(e, writing)) { turnKeyDown(e.repeat, e.timeStamp); return true; }
  // (Shift and the key: the map alone. While writing it is the letter |, except in the notes, where the cursor always is.)
  if ((!writing || !!t?.closest?.('.plan-note')) && mapAloneKey(e)) {
    if (!e.repeat) { if (planning()) planAlone(); else if (store.world) store.toggleBare(); }
    return true;
  }
  return false;
}

/** The date a step on or back, or the shot open, as the same keys do in Work. */
function step(e: KeyboardEvent): boolean {
  const s = store, d = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : -1, shot = s.openShot()?.settings;
  if (shot && !e.key.startsWith('Page')) { stepShot(shot, e); return true; }
  if (e.key === 'Home' || e.key === 'End') return false;
  if (!s.world || s.mode !== 'world' || !Number.isFinite(s.time.day)) return false;
  if (s.historyPlay.on) s.set({ historyPlay: { ...s.historyPlay, on: false } });
  s.setTime(e.key.startsWith('Page') ? stepDate(s.time, 'year', d, calendarNow()) : arrowStep(s.time, d, e, calendarNow()));
  return true;
}

function key(e: KeyboardEvent): 'used' | 'mine' | null {
  const t = e.target as HTMLElement | null, holder = holderOf(t), field = holder === 'text' || holder === 'list', note = !!t?.closest?.('.plan-note');
  const mod = (e.ctrlKey || e.metaKey) && !e.altKey, k = e.key.toLowerCase();
  // (An unfinished letter of a script written with several keys is the box's own.)
  if (e.isComposing) return null;
  // (A border drawn by mistake, its name waited for: the border is what is taken back.)
  if (mod && (k === 'z' || (k === 'y' && !e.shiftKey)) && (!field || note || boxUntouched() || timeBoxUntouched())) { planBack(k === 'y' || e.shiftKey); return 'used'; }
  if (mod && e.key === 'Enter' && !e.repeat) { if (e.shiftKey) nextFrom(); else nextNote(); return 'used'; }
  if (mod && !e.shiftKey && k === 'k') { const box = document.querySelector<HTMLInputElement>('.studio-bar .search input'); if (box) box.focus(); else store.set({ palette: true }); return 'used'; }
  if (mod && !e.shiftKey && k === 'f') { document.querySelector<HTMLInputElement>('.plan-find')?.focus(); return 'used'; }
  if (mod && !e.shiftKey && k === 's') { void planSaved().then(() => store.result('All saved.')); return 'used'; }
  if (mod || (e.altKey && !e.ctrlKey)) {
    // The commands that only look, by the keys they have in Work; the box's own keys stay its own.
    const c = commandForKey(e);
    if (c) { c.run(store); return 'used'; }
    if (!field && e.altKey && !e.shiftKey && /^Key[A-Z]$/.test(e.code)) {
      const letter = e.code.slice(3).toLowerCase(), keys = menuKeys(), id = Object.keys(keys).find((x) => keys[x] === letter);
      if (id && openBarMenu(id)) return 'used';
    }
    return field ? null : 'mine';
  }
  if (e.key === 'Escape') {
    if (handStops() || timeStops()) return 'used';
    const p = planNow();
    if (field && !note && !t?.matches('.plan-find')) return null;
    if (p.find) findInNotes(''); else if (p.full) notesFull(false); else if (sidesNow().alone) planAlone(false);
    flushSync(() => writeOn());
    return 'used';
  }
  if (field) return null;
  if (e.key === 'Tab' || ((holder === 'button' || holder === 'tick' || holder === 'radio') && (e.key === ' ' || e.key === 'Enter'))) return null;
  if (e.key === ' ') { if (!e.repeat && store.world && !store.globeShown()) command('play').run(store); return 'used'; }
  if (/^(Arrow(Left|Right)|Page(Up|Down)|Home|End)$/.test(e.key)) return step(e) ? 'used' : 'mine';
  // A letter: the cursor goes to the note in hand, and the letter with it (the notes shown again if they were not).
  if (e.key.length === 1) { if (sidesNow().alone) planAlone(false); flushSync(() => writeOn()); return null; }
  return 'mine';
}

setSideKeys({ turn: side, plan: planning, key });
onTurn((on) => {
  // (A menu open is of the side it was opened on.)
  if (store.menu) store.set({ menu: null });
  // A window left open in Work waits there, as it was, out of sight; one opened from Plan stays.
  document.documentElement.classList.toggle(WORK_WINDOW, on && openOverPage());
});
window.addEventListener('keyup', (e) => { if (e.key === '\\' || e.code === 'Backslash') turnKeyUp(e.timeStamp); }, true);
