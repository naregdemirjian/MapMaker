// The hand on the timeline in Plan (D662, D669): a click at a time writes an event there, a drag draws a stretch of it. A
// planned event is dragged to another time, an end of a stretch is pulled, a click changes its words, and without words
// it is gone. All of it goes into the note in hand, one step each; the project's own events are only looked at.
import { useSyncExternalStore } from 'react';
import { toApproxYear, type Instant } from '../../core-time/index.ts';
import { between, momentAt, movedBy, pulled, sayWhen, whenOf, type When } from '../../domain/plan-time.ts';
import { planId, type PlanEvent, type PlanNote } from '../../domain/plan.ts';
import { calendarNow } from '../calendar-now.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { store } from '../store.ts';
import { freeRow, LANE, type PlannedBar } from '../timeline-layout.ts';
import { eventIntoProject } from './into.ts';
import { beforeNotes, changePlan, finishWriting, leadingTo, pickNote, planNow, planSays, type PlanNow } from './plan.ts';
import { writeOn } from './turn.ts';

/** A planned event, and the note it is in. */
export interface Planned { note: string; e: PlanEvent }
let known: { notes: PlanNote[]; of: PlanNote[]; list: Planned[] } = { notes: [], of: [], list: [] };
/** The planned events of every note. (The same list while none of them changes: a letter typed in a note draws no timeline again.) */
export function plannedNow(p: PlanNow): Planned[] {
  const notes = p.book.notes;
  if (notes === known.notes) return known.list;
  const of = notes.filter((n) => n.events?.length), same = of.length === known.of.length && of.every((n, i) => n.id === known.of[i].id && n.events === known.of[i].events);
  known = { notes, of, list: same ? known.list : of.flatMap((n) => n.events!.map((e) => ({ note: n.id, e }))) };
  return known.list;
}
const plannedOf = (id: string): Planned | undefined => plannedNow(planNow()).find((x) => x.e.id === id);

/** The room above the first row of planned events (pixels). */
export const PAD = 5;
/** The timeline as it is shown: its years, and the rows of the planned events in its own pixels. */
export interface TimeFrame { w: number; start: number; end: number; top: number; foot: number; rows: number; bars: PlannedBar[] }
const perPx = (f: TimeFrame): number => (f.end - f.start) / f.w;
export const xOn = (f: TimeFrame, t: Instant): number => (toApproxYear(t) - f.start) / perPx(f);
const yearAt = (f: TimeFrame, x: number): number => f.start + x * perPx(f);
const meant = (f: TimeFrame, x: number): Instant => momentAt(yearAt(f, Math.max(0, Math.min(f.w, x))), perPx(f), calendarNow());
const say = (w: When): string => sayWhen(w.from, w.to, calendarNow());
const rowAt = (f: TimeFrame, y: number): number => Math.floor((y - f.top - PAD) / LANE);
const inRows = (f: TimeFrame, r: number): number => Math.max(0, Math.min(f.rows - 1, r));
function barAt(f: TimeFrame, x: number, y: number): PlannedBar | null {
  const r = y < f.top ? -1 : rowAt(f, y);
  return f.bars.find((b) => b.lane === r && x >= b.x0 - 2 && x <= b.hit1) ?? null;
}

/** An event's words being written: `id` null: a new one. */
export interface TimeBox extends When { key: number; id: string | null; row: number; was: string; text: string }
/** A stretch being drawn, or an event on its way to another time. */
export interface Held extends When { id: string | null; row: number }
interface Hand { box: TimeBox | null; held: Held | null; /** The moment under the pointer. */ line: Instant | null; /** An event looked at or led to. */ lit: string | null; /** How many timelines are in sight. */ there: number }
let hand: Hand = { box: null, held: null, line: null, lit: null, there: 0 };
const listeners = new Set<() => void>();
function put(h: Partial<Hand>): void {
  if ((Object.keys(h) as Array<keyof Hand>).every((k) => hand[k] === h[k])) return;
  hand = { ...hand, ...h };
  for (const f of listeners) f();
}
export function useTimeHand<T>(part: (h: Hand) => T): T {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => part(hand));
}
/** A timeline has come into sight; the answer: it is gone again. */
export function timelineThere(): () => void {
  put({ there: hand.there + 1 });
  // (Gone with a box open, on the way to another room: what was written is kept.)
  return () => { put({ there: hand.there - 1, line: null, held: null }); press = null; if (!hand.there) shutTime(); };
}

// ---------------------------------------------------------------------------------------------------------------------
// Writing.

let boxes = 0, opened = 0;
function openBox(w: When, row: number, x: Planned | null): void {
  finishWriting();
  if (x && x.note !== planNow().at) pickNote(x.note);
  opened = performance.now();
  put({ box: { ...w, key: ++boxes, id: x?.e.id ?? null, row, was: x?.e.text ?? '', text: x?.e.text ?? '' }, line: null, lit: null });
  planSays(`${say(w)} · Write · Enter: done`);
}
export const timeBoxUntouched = (): boolean => !!hand.box && hand.box.text === hand.box.was;
/** (The box's own: what is written in it now.) */
export function timeWritten(text: string): void { if (hand.box) hand.box.text = text; }
/** The open box closed: what was written is kept, or it is as it was before. An event without words is gone. */
export function shutTime(keep = true): void {
  const b = hand.box;
  if (!b) return;
  put({ box: null });
  planSays(null);
  const text = (keep ? b.text : b.was).trim();
  if (text === b.was) return;
  if (b.id === null) changePlan(planNow().at, 'event', (n) => ({ ...n, events: [...(n.events ?? []), kept(planId('e'), text, b, b.row)] }));
  else if (text) change(b.id, (e) => ({ ...e, text }));
  else removeEvent(b.id);
}
beforeNotes(() => shutTime());

const kept = (id: string, text: string, w: When, row: number): PlanEvent => ({ id, text, from: [w.from.day, w.from.ms], ...(w.to ? { to: [w.to.day, w.to.ms] as [number, number] } : {}), row });
function change(id: string, f: (e: PlanEvent) => PlanEvent): void {
  const x = plannedOf(id);
  if (x) changePlan(x.note, 'event', (n) => ({ ...n, events: n.events!.map((e) => (e.id === id ? f(e) : e)) }));
}
export function removeEvent(id: string): void {
  const x = plannedOf(id);
  if (x) changePlan(x.note, 'event', ({ events, ...n }) => { const left = events!.filter((e) => e.id !== id); return left.length ? { ...n, events: left } : n; });
}

// ---------------------------------------------------------------------------------------------------------------------
// The mouse.

interface Press {
  x: number; y: number; far: boolean;
  what: 'new' | 'move' | 'from' | 'to';
  on: Planned | null; bar: PlannedBar | null;
  /** A box was open as it was pressed: the click only closes that. */
  shuts: boolean;
  /** What a click does where one of the project's events is. */
  click: (() => void) | null;
}
let press: Press | null = null;

/** Which end of a stretch is under the pointer. */
function endAt(b: PlannedBar, x: number, e: PlanEvent): 'from' | 'to' | null {
  if (!e.to || b.x1 - b.x0 < 18) return null;
  return Math.abs(x - b.x1) <= 4 ? 'to' : Math.abs(x - b.x0) <= 4 ? 'from' : null;
}
/** Pressed (the left button) on the tracks or on the planned events. */
export function timeDown(f: TimeFrame, x: number, y: number, click: (() => void) | null): void {
  // (The second press of a double click: the first one has opened the box.)
  if (hand.box && performance.now() - opened < 400) return;
  const shuts = !!hand.box;
  finishWriting();
  const bar = barAt(f, x, y), on = bar?.ids.length === 1 ? plannedOf(bar.ids[0]) ?? null : null;
  press = { x, y, far: false, what: on ? endAt(bar!, x, on.e) ?? 'move' : 'new', on, bar, shuts, click: bar && !on ? () => closerIn(f, bar) : click };
}
/** Where what is held would be now. */
function heldNow(f: TimeFrame, p: Press, x: number, y: number): Held {
  if (!p.on) return { ...between(meant(f, p.x), meant(f, x)), id: null, row: inRows(f, p.y < f.top ? 0 : rowAt(f, p.y)) };
  const w = whenOf(p.on.e), row = p.bar!.lane, by = (x - p.x) * perPx(f);
  if (p.what === 'move') return { ...movedBy(w, by, perPx(f), calendarNow()), id: p.on.e.id, row: inRows(f, row + Math.round((y - p.y) / LANE)) };
  const side = p.what as 'from' | 'to';
  return { ...pulled(w, side, meant(f, xOn(f, w[side]!) + x - p.x)), id: p.on.e.id, row };
}
export function timeMove(f: TimeFrame, x: number, y: number): void {
  const p = press;
  if (!p) return;
  if (!p.far && Math.hypot(x - p.x, y - p.y) < 4) return;
  p.far = true;
  const held = heldNow(f, p, x, y);
  put({ held, line: null, lit: null });
  planSays(say(held));
}
export function timeUp(f: TimeFrame, x: number, y: number): void {
  const p = press;
  press = null;
  if (!p) return;
  put({ held: null });
  planSays(null);
  const row = p.y < f.top ? 0 : inRows(f, rowAt(f, p.y));
  if (p.far) {
    const h = heldNow(f, p, x, y);
    if (!p.on) { openBox(h, free(f, h, row), null); return; }
    change(p.on.e.id, (e) => { const next = kept(e.id, e.text, h, h.row); return same(e, next) ? e : next; });
  } else if (p.on) {
    // (One of another note leads to that note; its words are changed with the next click.)
    if (p.on.note !== planNow().at) { pickNote(p.on.note, { end: true }); return; }
    openBox(whenOf(p.on.e), p.bar!.lane, p.on);
    return;
  } else if (p.click) p.click();
  else if (!p.shuts) { const w = { from: meant(f, p.x), to: null }; openBox(w, free(f, w, row), null); return; }
  writeOn();
}
const same = (a: PlanEvent, b: PlanEvent): boolean => `${a.from}|${a.to}|${a.row}` === `${b.from}|${b.to}|${b.row}`;
/** The row a new event stands in: where it was pressed, or the next one with room for a few words. */
const free = (f: TimeFrame, w: When, row: number): number => { const x0 = xOn(f, w.from); const r = freeRow(f.bars, x0, Math.max(x0 + 80, w.to ? xOn(f, w.to) : 0), row, f.rows); return r < 0 ? row : r; };
/** Given up (Escape, or the mouse taken away by the system): nothing is drawn, nothing moved. */
export function timeStops(): boolean {
  if (!press) return false;
  press = null;
  put({ held: null });
  planSays(null);
  return true;
}
/** The pointer over the tracks (`over`: what one of the project's events there says) or the planned events: what it looks like. */
export function timeHover(f: TimeFrame, x: number, y: number, over: string | null): string {
  if (press?.far) return press.what === 'move' ? 'grabbing' : press.what === 'new' ? 'crosshair' : 'ew-resize';
  if (hand.box) { put({ line: null, lit: null }); return 'default'; }
  const bar = barAt(f, x, y), on = bar?.ids.length === 1 ? plannedOf(bar.ids[0]) : undefined;
  if (over || (bar && !on)) { put({ line: null, lit: null }); planSays(over ?? `${bar!.ids.length} planned events · Click: closer in`); return over ? 'pointer' : 'zoom-in'; }
  if (on) {
    const end = endAt(bar!, x, on.e), mine = on.note === planNow().at;
    put({ line: null, lit: on.e.id });
    planSays(`${say(whenOf(on.e))} · ${end ? 'Drag: longer or shorter' : `Click: ${mine ? 'change the words' : 'to its note'} · Drag: another time`} · Right click: more`);
    return end ? 'ew-resize' : 'pointer';
  }
  const t = meant(f, x);
  put({ line: hand.line && say({ from: t, to: null }) === say({ from: hand.line, to: null }) ? hand.line : t, lit: null });
  planSays(`${say({ from: t, to: null })} · Click: write here · Drag: a stretch of time · Type: a note`);
  return 'crosshair';
}
/** Off the timeline, or on its ruler. */
export function timeLeaves(): void {
  if (press) return;
  const was = hand.line || hand.lit;
  put({ line: null, lit: null });
  if (was && !hand.box) planSays(null);
}
/** A right click: everything else. */
export function timeMenu(e: { clientX: number; clientY: number; preventDefault: () => void }, f: TimeFrame, x: number, y: number): void {
  timeStops();
  finishWriting();
  put({ line: null, lit: null });
  const bar = barAt(f, x, y), on = bar?.ids.length === 1 ? plannedOf(bar.ids[0]) : undefined, w: When = { from: meant(f, x), to: null };
  if (on) eventMenu(e, on, bar!.lane);
  else openMenu(e, [{ label: `Write at ${say(w)}`, run: () => openBox(w, free(f, w, y < f.top ? 0 : inRows(f, rowAt(f, y))), null), testId: 'plan-event-new' }]);
}
/** What a right click on a planned event offers, on the timeline and in its note. */
export function eventMenu(e: { clientX: number; clientY: number; preventDefault: () => void }, x: Planned, lane = x.e.row ?? 0): void {
  openMenu(e, [
    { label: 'Change the words', run: () => { if (toEvent(x.e.id)) openBox(whenOf(x.e), lane, x); }, testId: 'plan-event-change' },
    { label: 'Put into the project', run: () => eventIntoProject(x.e.id), testId: 'plan-event-into' },
    { label: 'Remove', run: () => { removeEvent(x.e.id); writeOn(); }, testId: 'plan-event-remove' },
  ]);
}

// ---------------------------------------------------------------------------------------------------------------------
// Led to: the years moved so that a planned event is in view.

const yearsOf = (e: PlanEvent): number[] => { const w = whenOf(e); return [toApproxYear(w.from), ...(w.to ? [toApproxYear(w.to)] : [])]; };
function seeYears(ys: number[]): void {
  const { start, end } = store.timeline, a = Math.min(...ys), b = Math.max(...ys), len = end - start, room = 0.06 * len;
  if (a > start + room && b < end - room) return;
  // (As close in as it was, where they fit; the moment viewed with them, or the timeline would slide back to that.)
  const now = toApproxYear(store.time), lo = Math.min(a, now), hi = Math.max(b, now), l = Math.max(len, (hi - lo) / 0.7), m = (lo + hi) / 2;
  store.set({ timeline: { start: m - l / 2, end: m + l / 2 } });
}
function closerIn(f: TimeFrame, b: PlannedBar): void {
  const lo = yearAt(f, b.x0), hi = yearAt(f, b.x1), pad = Math.max((hi - lo) * 0.15, (f.end - f.start) * 0.01);
  store.set({ timeline: { start: lo - pad, end: hi + pad } });
}
/** All of the history and of what is planned (Fit, in Plan). */
export function fitPlans(): void {
  store.fitTimeline();
  const ys = plannedNow(planNow()).flatMap((x) => yearsOf(x.e)), { start, end } = store.timeline;
  if (!ys.length) return;
  const lo = Math.min(start, ...ys), hi = Math.max(end, ...ys), pad = (hi - lo) * 0.04;
  if (lo < start || hi > end) store.set({ timeline: { start: lo < start ? lo - pad : start, end: hi > end ? hi + 3 * pad : end } });
}
let out = 0;
/** A planned event shown on the timeline (the Timeline page's, where none is in sight), its note in hand. False: it is no more. */
export function toEvent(id: string): boolean {
  const x = plannedOf(id);
  if (!x || !store.world) return false;
  if (x.note !== planNow().at) pickNote(x.note, { end: true });
  if (!hand.there) { store.setPage('timeline'); if (store.timelineView !== 'tracks') store.set({ timelineView: 'tracks' }); store.openPanel('timeline'); }
  seeYears(yearsOf(x.e));
  put({ lit: id });
  window.clearTimeout(out);
  out = window.setTimeout(() => { if (hand.lit === id) put({ lit: null }); }, 1600);
  return true;
}
// (A note gone to, one of its events in view at least where a timeline is in sight.)
leadingTo((n) => {
  const all = hand.there ? (n.events ?? []).map(yearsOf) : [], { start, end } = store.timeline;
  if (all.length && !all.some((ys) => ys.some((y) => y > start && y < end))) seeYears(all.flat());
});
