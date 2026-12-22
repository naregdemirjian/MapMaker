// The plan as it is worked on (D667): the notes in hand, kept as they are written (domain/plan.ts has their rules).
//
// A state of its own beside the app's store: a letter typed in a note draws that note again and nothing else. One plan for
// each project, and one of loose notes for the start window (its key is null). What is written is on the disk within a
// second, nothing asked and nothing said; if it cannot be written it is kept in this browser and brought back at the next
// opening. Another window's notes are taken in when this one is looked at again, and as either of the two is saved.
import { useSyncExternalStore } from 'react';
import { Api } from '../api.ts';
import { store } from '../store.ts';
import { compare, instant } from '../../core-time/index.ts';
import { dateAt } from '../../presentation/sequence.ts';
import {
  NO_PLAN, NO_STEPS, backTo, bookToKeep, changeNote, endOfChange, isBlank, mapToGoOn, mapTouched, mergeBooks, noteOf, noteToWriteIn, readBook, removeNote, stepBack, stepped, stepsWith, withLine,
  type PlanBook, type PlanLine, type PlanNote, type PlanPlace,
} from '../../domain/plan.ts';
import { globeUi } from '../globe-state.ts';
import { loadPage } from '../shell/studios.ts';
import { forgetGround, seeAs, seenAs, shotNow } from './ground.ts';
import { forgetPlanHand, onTurn, planning, turn } from './turn.ts';

export interface PlanNow {
  /** The project's id; null: the notes that belong to none. */
  key: string | null;
  book: PlanBook;
  /** The note in hand. */
  at: string;
  line: PlanLine;
  /** What is looked for in the notes. */
  find: string;
  /** What the hand would do now, on the bottom line (null: what can be done at all). */
  says: string | null;
  /** The notes across the whole window. */
  full: boolean;
  /** Asked of the page: the cursor into this note (at its end, or where it was). A new one each time it is asked. */
  hand: { id: string; end?: number | boolean } | null;
}
interface Kept { rev: number; dirty: boolean; saving: Promise<void> | null; timer: number; read: Promise<void> | null; failed: boolean }

const plans = new Map<string | null, PlanNow>(), files = new Map<string | null, Kept>();
const fresh = (key: string | null): PlanNow => { const book = withLine(NO_PLAN, Date.now()); return { key, book, at: book.notes[0].id, line: NO_STEPS, find: '', says: null, full: false, hand: null }; };
let now: PlanNow = fresh(null);
plans.set(null, now);
const listeners = new Set<() => void>();
export const planNow = (): PlanNow => now;
export function usePlan(): PlanNow {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => now);
}
/** Part of the plan, for a place that must not draw itself again at every letter. */
export function usePlanPart<T>(part: (p: PlanNow) => T): T {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => part(now));
}
function put(p: Partial<PlanNow>, key = now.key): void {
  const was = plans.get(key)!, next = { ...was, ...p };
  plans.set(key, next);
  if (now.key !== key) return;
  now = next;
  for (const f of listeners) f();
}

// ---------------------------------------------------------------------------------------------------------------------
// Kept on the disk.

const STASH = 'mapmaker.plan.';
const stashOf = (key: string | null) => `${STASH}${key ?? ''}`;
function stash(key: string | null): void { try { localStorage.setItem(stashOf(key), JSON.stringify(bookToKeep(plans.get(key)!.book, Date.now()))); } catch { /* no room: the next try to save says so */ } }
function stashed(key: string | null): PlanBook | null { try { const t = localStorage.getItem(stashOf(key)); return t ? readBook(JSON.parse(t)) : null; } catch { return null; } }
function unstash(key: string | null): void { try { localStorage.removeItem(stashOf(key)); } catch { /* nothing kept */ } }

const fileOf = (key: string | null): Kept => { let f = files.get(key); if (!f) files.set(key, (f = { rev: 0, dirty: false, saving: null, timer: 0, read: null, failed: false })); return f; };

/** Notes written elsewhere (on the disk, by another window) taken in beside what is here. */
function takeIn(key: string | null, there: PlanBook): void {
  const p = plans.get(key)!, book = withLine(mergeBooks(p.book, there), Date.now());
  if (book.notes.length === p.book.notes.length && book.notes.every((n, i) => n === p.book.notes[i]) && Object.keys(book.gone).length === Object.keys(p.book.gone).length) return;
  put({ book, line: stepsWith(p.line, p.book, book), at: noteOf(book, p.at) ? p.at : book.notes[book.notes.length - 1].id }, key);
}
/** Read from the disk: at the first opening whole, later only if it was written since. */
function read(key: string | null, first = false): Promise<void> {
  const f = fileOf(key);
  return (f.read ??= (async () => {
    try {
      const r = await Api.plan(key, first ? undefined : f.rev);
      if (r && r.rev >= f.rev) { f.rev = r.rev; takeIn(key, readBook(r.book)); }
      const mine = first ? stashed(key) : null;
      if (mine) { takeIn(key, mine); f.dirty = true; void save(key); }
    } catch { /* (The service is away: the bar at the bottom says so; the next look tries again.) */ } finally { f.read = null; }
  })());
}
function save(key: string | null): Promise<void> {
  const f = fileOf(key);
  window.clearTimeout(f.timer);
  if (f.saving) return f.saving;
  if (!f.dirty) return Promise.resolve();
  return (f.saving = (async () => {
    try {
      while (f.dirty) {
        // (Not before the notes there have been read: they would be written over by an empty page.)
        await f.read;
        f.dirty = false;
        const r = await Api.savePlan(key, f.rev, bookToKeep(plans.get(key)!.book, Date.now()));
        f.rev = r.rev;
        // (Another window wrote meanwhile: both together, and once more.)
        if ('clash' in r) { takeIn(key, readBook(r.clash)); f.dirty = true; }
      }
      unstash(key);
      f.failed = false;
    } catch (e) {
      f.dirty = true;
      stash(key);
      if (!f.failed) store.toast(`The notes could not be saved: ${(e as Error).message} They are kept on this computer, and saved as soon as it works.`, 'error');
      f.failed = true;
      f.timer = window.setTimeout(() => { void save(key); }, 5000);
    } finally { f.saving = null; }
  })());
}
/** The notes on the disk now (a version being kept, a project copied or closed: what was typed last is in it). */
export const planSaved = (): Promise<void> => save(now.key);
function changed(): void {
  const f = fileOf(now.key), key = now.key;
  f.dirty = true;
  window.clearTimeout(f.timer);
  f.timer = window.setTimeout(() => { void save(key); }, 600);
}
/** The plan of the project opened (null: no project, the loose notes). */
export function openPlan(key: string | null): void {
  if (key === now.key && files.has(key)) return;
  finishWriting();
  if (now.key !== key) void save(now.key);
  const known = plans.has(key);
  if (!known) plans.set(key, fresh(key));
  now = plans.get(key)!;
  for (const f of listeners) f();
  forgetPlanHand();
  forgetGround();
  void read(key, !files.has(key) || !known);
}

// ---------------------------------------------------------------------------------------------------------------------
// Written, taken back, found.

/** What is being written on the map or on the timeline is finished in the note it was begun in, before another note comes to hand (map-hand.ts, time-hand.ts). */
const finishers = new Set<() => void>();
export function beforeNotes(f: () => void): void { finishers.add(f); }
export const finishWriting = (): void => { for (const f of finishers) f(); };

/** The globe's height over the ground at the flat map's zoom 0.5 (globe-state.ts, `goOver`: as close on both). */
const GLOBE_ALT = 16500;
/** What is seen now: where a note begun now belongs. */
export function placeNow(): PlanPlace | undefined {
  const s = store, shot = shotNow(), set = shot && s.openShot()?.settings, t = set ? dateAt(set, shot.frame) : s.time, space = set ? set.spaceId : s.spaceId;
  if (now.key === null || !s.world?.get('map_space', space) || !Number.isFinite(t.day)) return undefined;
  const at = { space, day: t.day, ms: t.ms, branch: set?.branch ?? s.branch };
  if (shot) return { ...at, shot };
  // (Over the globe: the same place on the flat map, about as close.)
  const g = s.globeShown() && globeUi().scope !== 'solar' ? globeUi().stats : null, as = seenAs();
  const { lon, lat, zoom, rotation, tilt, eye, height, target } = g ? { ...s.camera, lon: g.lon, lat: g.lat, zoom: 0.5 + Math.log2(GLOBE_ALT / Math.max(1, g.altitude)) } : s.camera;
  return { ...at, camera: { lon, lat, zoom, ...(rotation ? { rotation } : {}), ...(tilt ? { tilt } : {}), ...(eye ? { eye } : {}), ...(height ? { height } : {}), ...(target ? { target } : {}) }, ...(as ? { as } : {}) };
}
/** A note changed, as a step that can be taken back (`kind`: typing goes on in one step while it does not pause). */
export function changePlan(id: string, kind: string, change: (n: PlanNote) => PlanNote): void {
  const t = Date.now(), book = changeNote(now.book, id, change, t, placeNow());
  if (book === now.book) return;
  put({ line: stepped(now.line, now.book, id, kind, t), book: withLine(book, t), at: id, says: null });
  changed();
}
export const writeNote = (id: string, text: string): void => changePlan(id, 'typing', (n) => (n.text === text ? n : { ...n, text }));

/** The last thing taken back, whatever it was (or put forward again), the cursor at the end of what changed. */
export function planBack(forward = false): void {
  finishWriting();
  const r = stepBack(now.line, now.book, now.at, forward);
  if (!r) return;
  const t = Date.now(), book = withLine(backTo(r.book, now.book, t), t), at = noteOf(book, r.at) ? r.at! : noteOf(book, now.at) ? now.at : book.notes[book.notes.length - 1].id;
  const was = noteOf(now.book, at)?.text ?? '', is = noteOf(book, at)!.text;
  put({ book, line: r.line, at, says: null, find: '', hand: { id: at, end: was === is ? undefined : endOfChange(was, is) } });
  changed();
}

/** A note taken in hand. `go`: its map and its date with it, `room`: from another room, too; `end`: the cursor at its end. */
export function pickNote(id: string, { go = false, end = false, room = false }: { go?: boolean; end?: boolean; room?: boolean } = {}): void {
  if (id !== now.at || go) finishWriting();
  const n = noteOf(now.book, id), same = id === now.at;
  if (!n) return;
  if (!same || now.says || end) put({ at: id, says: null, ...(end ? { hand: { id, end } } : {}) });
  if (go) lead(n, same, room);
}
/**
 * Its map and its date, or its shot at its frame. False: it is not to be seen in the room one is in (`room`: gone to then,
 * Presentation for what is planned on a shot, the page last worked on for what is planned on a map).
 */
function goTo(n: PlanNote, room: boolean): boolean {
  const s = store, w = s.world, p = n.map ? { ...n.place, ...n.map } : n.place, drawn = room && mapTouched(n.map);
  if (!p || !w?.get('map_space', p.space)) return false;
  const shot = (n.map ? n.map.shot : p.shot) ?? null, row = shot && w.get('sequence', shot.id) ? shot : null;
  if (row && (s.mode === 'present' || drawn)) {
    if (s.mode !== 'present') s.setPage('shots');
    if (s.shotId !== row.id) s.chooseShot(row.id, p.space);
    s.set({ shotFrame: row.frame, presentCamera: null, playing: false });
    return false;
  }
  // (With a shot open the map is out of sight: nothing of it is moved unseen.)
  if (shotNow()) { if (!drawn) return false; s.setPage(loadPage()); }
  if (p.space !== s.spaceId) s.openMap(p.space);
  if (p.branch && p.branch !== s.branch && w.get('branch', p.branch)) s.setBranch(p.branch);
  if (n.map) seeAs(n.map.as ?? '');
  const t = instant(p.day, p.ms);
  if (compare(t, s.time)) { if (s.historyPlay.on) s.set({ historyPlay: { ...s.historyPlay, on: false } }); s.setTime(t); }
  return true;
}
/** What of a note is planned on a map or on the timeline brought into view (small.ts and time-hand.ts know where that is). `came`: the map in view is its own; `same`: it was the note in hand already. */
const leads: Array<(n: PlanNote, same: boolean, came: boolean) => void> = [];
export function leadingTo(f: (n: PlanNote, same: boolean, came: boolean) => void): void { leads.push(f); }
function lead(n: PlanNote, same: boolean, room = false): void { const came = goTo(n, room); for (const f of leads) f(n, same, came); }
/** The line that waits at the end taken in hand, the cursor left where it is (something done on the map begins a note of its own): its id. */
export function freshNote(): string { const id = now.book.notes[now.book.notes.length - 1].id; put({ at: id, says: null, find: '' }); return id; }
/** The next note: the line that waits at the end. */
export function nextNote(): void {
  finishWriting();
  const id = now.book.notes[now.book.notes.length - 1].id;
  put({ at: id, says: null, find: '', hand: { id, end: true } });
}
/** The next note, begun with the map of this one: what is planned goes on from there. (It has none: an empty one.) */
export function nextFrom(id = now.at): void {
  finishWriting();
  const n = noteOf(now.book, id), map = mapToGoOn(n);
  if (!n || !map) { nextNote(); return; }
  const next = now.book.notes[now.book.notes.length - 1].id;
  lead(n, id === now.at);
  changePlan(next, 'next', (x) => ({ ...x, map, ...(n.place ? { place: n.place } : {}) }));
  put({ find: '', hand: { id: next, end: true } });
}
/** Has a note a map to go on from? */
export const goesOn = (id = now.at): boolean => !!mapToGoOn(noteOf(now.book, id));
export function takeNoteAway(id: string): void {
  finishWriting();
  const t = Date.now(), i = now.book.notes.findIndex((n) => n.id === id);
  if (i < 0 || isBlank(now.book.notes[i])) return;
  const book = withLine(removeNote(now.book, id, t), t), at = book.notes[Math.min(i, book.notes.length - 1)].id;
  put({ line: stepped(now.line, now.book, id, 'remove', t), book, at, hand: { id: at, end: true }, says: 'The note is gone · Ctrl+Z: back' });
  changed();
}
export const findInNotes = (find: string): void => put({ find });
export const planSays = (says: string | null): void => { if (says !== now.says) put({ says }); };
export const notesFull = (full = !now.full): void => put({ full });

/** (The software's own Find) a note opened: Plan turned to, the note in hand. */
export function openNote(id: string): void {
  put({ find: '' });
  pickNote(id, { go: true, end: true, room: true });
  forgetPlanHand();
  if (!planning()) turn(true);
}

// ---------------------------------------------------------------------------------------------------------------------
// The turn, and the window left and looked at again.

/** The cursor waits in a fresh line after half an hour away or on a new day. */
function freshLine(): void {
  const at = noteToWriteIn(now.book, now.at, Date.now());
  if (at && at !== now.at) { put({ at }); forgetPlanHand(); }
}
if (typeof window !== 'undefined') {
  onTurn((on) => {
    if (on) { freshLine(); put({ says: null }); void read(now.key); } else void save(now.key);
  });
  window.addEventListener('focus', (e) => { if (e.target === window) void read(now.key); });
  window.addEventListener('blur', (e) => { if (e.target === window) void save(now.key); });
  // (Closing: what is not on the disk yet is kept here first, then sent on its way.)
  window.addEventListener('pagehide', () => { for (const [key, f] of files) if (f.dirty || f.saving) { stash(key); f.dirty = true; void save(key); } });
}
