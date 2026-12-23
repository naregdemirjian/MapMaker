// The hand on the periods at the top of a timeline (D658, D687): a drag along an empty place draws one; an end is dragged to
// another date, and where two meet both move with their border; the middle moves it whole. A click chooses it, a
// double-click opens its box. The same on the Timeline page and on History's timeline.
import { compare, fromStore, toApproxYear, type Instant } from '../../core-time/index.ts';
import { changePeriods, newPeriodLook, periodName, periodWhen, rowName, type Period } from '../../domain/periods.ts';
import { newId } from '../../world-model/world.ts';
import { calendarNow } from '../calendar-now.ts';
import { chapterNow } from '../chapter.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { eventsHere } from '../events-here.ts';
import { choosePeriod, openPeriodBox, periodMenu, rowsMenu } from '../period-acts.ts';
import { boxPeriod, forgetHeld, holdPeriods, letGoPeriods, makingNow, type BoxAt } from '../period-draft.ts';
import { store } from '../store.ts';
import { onBand, type Band, type OnBand } from './period-bands.ts';
import { after, before, dateUnder, longSays, movedBy } from './period-dates.ts';

/** A timeline's periods as they lie, for the years in view. `left`, `top`: their corner in the window. */
export interface BandFrame { band: Band; w: number; start: number; end: number; left: number; top: number }

type Press = { x: number; y: number; far: boolean; /** What dates are caught by. */ by: readonly Instant[]; /** Those in the making as it was pressed. */ was: readonly Period[] } & (
  | { is: 'new'; p: Period; from: Instant }
  | { is: 'end'; p: Period; side: 'start' | 'end'; /** From the end to the hand. */ off: number; /** The one that begins or ends there too. */ beside: Period | null }
  | { is: 'whole'; p: Period }
  /** (It follows events: it is where they are.) */
  | { is: 'still'; p: Period });
let press: Press | null = null;

/** How far a press goes before it is a drag. */
const FAR = 4;
const perYear = (f: BandFrame): number => f.w / (f.end - f.start);
const yearAt = (f: BandFrame, x: number): number => f.start + Math.max(0, Math.min(f.w, x)) / perYear(f);
const dateOn = (f: BandFrame, x: number, e: { altKey: boolean }, by: readonly Instant[]): Instant => dateUnder(yearAt(f, x), perYear(f), f, calendarNow(), e.altKey || !store.timelineSnap ? null : by);
const rowAt = (f: BandFrame, y: number): string => (f.band.lanes[Math.max(0, Math.floor(y / f.band.size.lane))] ?? f.band.lanes[f.band.lanes.length - 1])?.row.id ?? '';
/** The ends of the others; and of the events, while those in view are few. */
function caught(f: BandFrame, but: ReadonlySet<string>): Instant[] {
  const list = f.band.lanes.flatMap((l) => l.list).filter((p) => !but.has(p.id)).flatMap((p) => [p.start, p.end]), dates: Instant[] = [], most = f.w / 60;
  for (const e of eventsHere()) {
    const a = fromStore(e.start_day, e.start_ms), b = e.end_day === null ? null : fromStore(e.end_day, e.end_ms ?? 0);
    for (const t of b ? [a, b] : [a]) { const y = toApproxYear(t); if (y >= f.start && y <= f.end) dates.push(t); }
    if (dates.length > most) return list;
  }
  return [...list, ...dates];
}
const newOne = (row: string): Period => { const w = store.world!, now = chapterNow(); return { id: newId('per'), name: '', ...newPeriodLook(w, row), start: store.time, end: store.time, row, on: now && w.get('event_group', now) ? [now] : [], notes: '', made: Date.now() }; };
/** Where one stands in the window. */
export function bandAt(f: BandFrame, id: string): BoxAt | null {
  const q = f.band.list.find((o) => o.p.id === id), y = q ? f.top + q.lane * f.band.size.lane : 0;
  return q && q.b >= 0 && q.a <= f.w ? { x: f.left + Math.max(0, Math.min(f.w, q.a)), y0: y, y1: y + f.band.size.lane } : null;
}
const isBoxed = (id: string): boolean => { const m = makingNow(); return !!m.box && m.held[0]?.id === id; };

/** Pressed (the left button) at a place of them. */
export function bandDown(f: BandFrame, x: number, y: number, e: { altKey: boolean }): void {
  const on = onBand(f.band, x, y), was = makingNow().held;
  if (on.on === 'nothing') {
    const by = caught(f, new Set());
    press = { is: 'new', x, y, far: false, by, was, p: newOne(rowAt(f, y)), from: dateOn(f, x, e, by) };
    return;
  }
  const { p } = on.of, { side } = on;
  if (side) {
    const met = !isBoxed(p.id) && f.band.lanes.flatMap((l) => l.list).find((q) => q.row === p.row && q.id !== p.id && (side === 'start' ? !q.to && !p.from && compare(q.end, p.start) === 0 : !q.from && !p.to && compare(q.start, p.end) === 0));
    press = { is: 'end', x, y, far: false, by: caught(f, new Set([p.id, ...(met ? [met.id] : [])])), was, p, side, off: x - (side === 'start' ? on.of.a : on.of.b), beside: met || null };
  } else press = p.from || p.to ? { is: 'still', x, y, far: false, by: [], was, p } : { is: 'whole', x, y, far: false, by: caught(f, new Set([p.id])), was, p };
}

/** Moved over them; the answer: the cursor. */
export function bandMove(f: BandFrame, x: number, y: number, e: { altKey: boolean }): string {
  const d = press, cal = calendarNow(), px = perYear(f);
  if (!d) return bandOver(f, x, y).cursor;
  const shape = d.is === 'whole' ? 'grabbing' : d.is === 'still' ? 'default' : 'ew-resize';
  if (!d.far && Math.abs(x - d.x) < FAR && (d.is !== 'whole' || Math.abs(y - d.y) < f.band.size.lane / 2)) return shape;
  d.far = true;
  if (d.is === 'new') {
    const t = dateOn(f, x, e, d.by), back = compare(t, d.from) < 0, a = back ? t : d.from, b = back ? d.from : t;
    holdPeriods([{ ...d.p, start: a, end: compare(a, b) < 0 ? b : after(a, px, cal) }], back ? 'start' : 'end');
  } else if (d.is === 'end') {
    // (Never past the other end of it, nor past that of the one it meets. With Alt that one stays as it is.)
    const { p, side } = d, q = e.altKey ? null : d.beside, first = side === 'start' ? q?.start : p.start, last = side === 'start' ? p.end : q?.end;
    const least = first && after(first, px, cal), most = last && before(last, px, cal);
    let t = dateOn(f, x - d.off, e, d.by);
    if (least && compare(t, least) < 0) t = least;
    if (most && compare(t, most) > 0) t = most;
    const ends = (o: Period, s: 'start' | 'end'): Period => ({ ...o, [s]: t, [s === 'start' ? 'from' : 'to']: undefined });
    holdPeriods([ends(p, side), ...(q ? [ends(q, side === 'start' ? 'end' : 'start')] : [])], side);
  } else if (d.is === 'whole') holdPeriods([{ ...d.p, ...movedBy(d.p, (x - d.x) / px, px, cal, e.altKey || !store.timelineSnap ? null : d.by), row: rowAt(f, y) }], 'whole');
  return shape;
}

/** Let go of. */
export function bandUp(f: BandFrame): void {
  const d = press, { held, box } = makingNow();
  press = null;
  if (!d) return;
  if (!d.far) {
    if (d.is !== 'new') { if (!isBoxed(d.p.id)) choosePeriod(d.p.id); } else if (store.selection || store.multi) store.set({ selection: null, multi: null, designAll: null });
    return;
  }
  const [p, q] = held;
  if (!p || d.is === 'still') return;
  if (d.is === 'new') { boxPeriod(p, true, bandAt(f, p.id)); return; }
  if (box) { letGoPeriods(); return; }
  const cal = calendarNow(), name = (o: Period) => `“${periodName(o, cal)}”`, same = compare(p.start, d.p.start) === 0 && compare(p.end, d.p.end) === 0 && p.row === d.p.row;
  if (!same) {
    const to = new Map(held.map((o) => [o.id, o]));
    store.execute((w) => changePeriods(w, held.map((o) => o.id), (o) => { const h = to.get(o.id)!; return { start: h.start, end: h.end, from: h.from, to: h.to, row: h.row }; },
      q ? `Move the border between ${[name(d.p), name(q)].join(' and ')}` : d.is === 'whole' ? `Move the period ${name(d.p)}` : `Change the dates of ${name(d.p)}`));
  }
  forgetHeld();
}
/** Dropped: all as it was before. */
export function bandStops(): void { if (press) { const { was, far } = press; press = null; if (far) letGoPeriods(was); } }

/** A double-click: the box of the one there, or of a new one from there on, of a usual length. */
export function bandTwice(f: BandFrame, x: number, y: number): void {
  const on = onBand(f.band, x, y);
  if (on.on === 'period') { openPeriodBox(on.of.p.id, bandAt(f, on.of.p.id)); return; }
  newAt(f, x, y);
}
function newAt(f: BandFrame, x: number, y: number): void {
  const px = perYear(f), cal = calendarNow(), start = dateOn(f, x, { altKey: false }, caught(f, new Set())), t = dateUnder(toApproxYear(start) + (f.end - f.start) / 8, px, f, cal, null), least = after(start, px, cal), lane = Math.max(0, Math.min(f.band.lanes.length - 1, Math.floor(y / f.band.size.lane)));
  boxPeriod({ ...newOne(rowAt(f, y)), start, end: compare(t, least) < 0 ? least : t }, true, { x: f.left + Math.max(0, Math.min(f.w, (toApproxYear(start) - f.start) * px)), y0: f.top + lane * f.band.size.lane, y1: f.top + (lane + 1) * f.band.size.lane });
}
/** The right button: the menu of the one there, or of the empty place. */
export function bandMenu(e: { clientX: number; clientY: number; preventDefault: () => void }, f: BandFrame, x: number, y: number): void {
  const on = onBand(f.band, x, y), cal = calendarNow();
  if (on.on === 'period') openMenu(e, periodMenu(on.of.p.id, bandAt(f, on.of.p.id)), periodName(on.of.p, cal));
  else openMenu(e, rowsMenu(rowAt(f, y), { label: `New period from ${cal.format(dateOn(f, x, { altKey: false }, []), 'day')}`, run: () => newAt(f, x, y) }), 'Periods');
}

export interface Pointed { id: string | null; cursor: string; says: string }
/** What is under the pointer. */
export function bandOver(f: BandFrame, x: number, y: number): Pointed {
  const on = onBand(f.band, x, y), cal = calendarNow();
  if (on.on === 'nothing') { const several = f.band.lanes.some((l) => l.row.id), row = several ? f.band.lanes.find((l) => l.row.id === rowAt(f, y))?.row : undefined; return { id: null, cursor: 'crosshair', says: `Drag along here: a new period${row ? ` in “${rowName(row)}”` : ''}` }; }
  const { p } = on.of, w = store.world!, event = (id: string | undefined) => (id ? w.get('event', id)?.name : undefined), a = event(p.from), b = event(p.to);
  const follows = p.from && p.from === p.to ? `It lasts as long as “${a}”` : [a && `begins with “${a}”`, b && `ends with “${b}”`].filter(Boolean).join(' and '), said = follows && follows[0] !== 'I' ? `It ${follows}` : follows;
  return { id: p.id, cursor: on.side ? 'ew-resize' : p.from || p.to ? 'default' : 'grab', says: [saysOf(on.of), said, on.side ? 'Drag: another date (Alt: free of what is near)' : 'Click: its page. Double-click: its box'].filter(Boolean).join('\n') };
}
const saysOf = (q: OnBand): string => { const cal = calendarNow(), when = periodWhen(q.p, cal); return [q.p.name, when, longSays(q.p.start, q.p.end, cal)].filter(Boolean).join(' · '); };
