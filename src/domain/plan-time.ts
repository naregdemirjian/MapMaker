// Planned events in time (D662, D669): the moment a place on the timeline stands for, no finer than the zoom shows it; how
// a moment and a stretch are said; an event at another time. Years are counted as the timeline counts them (toApproxYear).
import { DEEP_BEFORE_YEAR, PRESENT_YEAR, add, compare, floorTo, fromApproxYear, gregorian, instant, isNoDate, stepDate, toApproxYear, type Calendar, type Instant } from '../core-time/index.ts';
import type { PlanEvent } from './plan.ts';

/** What can be told apart on the timeline: a number of years, or one of the finer parts of a date. */
export interface Unit { kind: 'year' | 'month' | 'day' | 'hour' | 'minute'; step: number }
const DAYS = 365.2425, HOUR = 3_600_000, MINUTE = 60_000;
/** (Pixels.) A part of a date is meant once it is so wide; and a rounder one so near is what was meant. */
const WIDE = 5, NEAR = 4;

/** The finest that can be pointed at where a pixel is so many years. */
export function unitAt(perPx: number): Unit {
  const px = 1 / perPx;
  if (px >= WIDE * DAYS * 1440) return { kind: 'minute', step: 1 };
  if (px >= WIDE * DAYS * 24) return { kind: 'hour', step: 1 };
  if (px >= WIDE * DAYS) return { kind: 'day', step: 1 };
  if (px >= WIDE * 12) return { kind: 'month', step: 1 };
  for (let e = 0; e < 13; e++) for (const m of [1, 2, 5]) if (m * 10 ** e * px >= 1) return { kind: 'year', step: m * 10 ** e };
  return { kind: 'year', step: 10 ** 13 };
}
const on = (t: Instant, u: Unit, n: number, cal: Calendar): Instant =>
  u.kind === 'hour' ? add(t, 0, n * HOUR) : u.kind === 'minute' ? add(t, 0, n * MINUTE) : stepDate(t, u.kind, n * u.step, cal);
/** The beginning of a part of a date nearest to a place in time. */
function nearest(y: number, u: Unit, cal: Calendar): Instant {
  const t = fromApproxYear(y), a = floorTo(t, u.kind, 1, cal), b = on(a, { ...u, step: 1 }, 1, cal);
  const at = y - toApproxYear(a) <= toApproxYear(b) - y ? a : b;
  if (u.kind !== 'year' || u.step === 1) return at;
  const year = cal.toCivil(at).year;
  // (Deep time is counted back from today: round numbers of years ago, as the ruler has them.)
  return cal.fromCivil({ year: cal === gregorian && year < DEEP_BEFORE_YEAR && u.step >= 1000 ? PRESENT_YEAR - Math.round((PRESENT_YEAR - year) / u.step) * u.step : Math.round(year / u.step) * u.step });
}
const ROUNDER: Partial<Record<Unit['kind'], Unit['kind']>> = { month: 'year', day: 'month', hour: 'day', minute: 'hour' };
/** The moment meant by a place on the timeline (in years, where a pixel is `perPx` of them). */
export function momentAt(y: number, perPx: number, cal: Calendar = gregorian): Instant {
  const u = unitAt(perPx);
  let best = nearest(y, u, cal);
  for (let k = ROUNDER[u.kind]; k; k = ROUNDER[k]) {
    const r = nearest(y, { kind: k, step: 1 }, cal);
    if (Math.abs(toApproxYear(r) - y) > NEAR * perPx) break;
    best = r;
  }
  return best;
}

/** How fine a moment is meant: a year's beginning is that year, a month's that month. */
export function meantAs(t: Instant, cal: Calendar = gregorian): 'year' | 'month' | 'day' | 'minute' {
  const c = cal.toCivil(t);
  if (c.hour || c.minute || c.second || c.millisecond) return 'minute';
  // (A year may begin with a month that has no days in it.)
  return c.day !== 1 ? 'day' : c.month === 1 || (c.month === 2 && cal.daysIn(c.year, 1) === 0) ? 'year' : 'month';
}
/** A moment in words, no finer than it is. */
export function sayMoment(t: Instant, cal: Calendar = gregorian): string {
  if (isNoDate(t)) return cal.format(t);
  const as = meantAs(t, cal);
  return as === 'year' ? cal.yearLabel(cal.toCivil(t).year) : cal.format(t, as);
}
/** A moment for a narrow column, no finer than it is: "1253", "Sep 1236", "11 Apr 1241". */
export function sayShort(t: Instant, cal: Calendar = gregorian): string {
  if (isNoDate(t)) return cal.format(t);
  const as = meantAs(t, cal), c = cal.toCivil(t), year = cal.yearLabel(c.year);
  return as === 'year' ? year : `${as === 'month' ? '' : `${c.day} `}${cal.monthName(c.year, c.month, true)} ${year}`;
}
/** From when to when, in words: "1253", "1261 to 1284". `short`: "1261–1284", for a narrow column. */
export function sayWhen(from: Instant, to: Instant | null, cal: Calendar = gregorian, short = false): string {
  const a = sayMoment(from, cal), b = to ? sayMoment(to, cal) : a;
  return b === a ? a : short && !/ /.test(a + b) ? `${a}–${b}` : `${a} to ${b}`;
}

/** The years alone, for a narrow column: "1206–1240", "500–200 BCE", "1241". */
export function sayYears(from: Instant, to: Instant, cal: Calendar = gregorian): string {
  const a = cal.format(from, 'year'), b = cal.format(to, 'year');
  if (a === b) return a;
  const era = / \D+$/.exec(b)?.[0] ?? '', short = era && a.endsWith(era) ? a.slice(0, -era.length) : a;
  return / /.test(short) ? `${short} to ${b}` : `${short}–${b}`;
}

export interface When { from: Instant; to: Instant | null }
export const whenOf = (e: PlanEvent): When => ({ from: instant(e.from[0], e.from[1]), to: e.to ? instant(e.to[0], e.to[1]) : null });
/** From one moment to another, whichever comes first (the same twice: that moment). */
export function between(a: Instant, b: Instant): When {
  const d = compare(a, b);
  return d === 0 ? { from: a, to: null } : d < 0 ? { from: a, to: b } : { from: b, to: a };
}
/** At another time: moved by so many years, in whole steps of what the zoom shows (a day of March stays that day of March). */
export function movedBy(w: When, years: number, perPx: number, cal: Calendar = gregorian): When {
  const u = unitAt(perPx), y = toApproxYear(w.from), one = toApproxYear(on(w.from, u, 1, cal)) - y;
  const short = (k: number) => y + years - toApproxYear(on(w.from, u, k, cal));
  let n = Math.round(years / one);
  // (Months and years are not all as long as the first one: what is still missing is gone too.)
  for (let i = 0; i < 6; i++) { const more = Math.round(short(n) / one); if (!more) break; n += more; }
  for (const k of [n - 1, n + 1]) if (Math.abs(short(k)) < Math.abs(short(n)) - 1e-12) n = k;
  return n ? { from: on(w.from, u, n, cal), to: w.to && on(w.to, u, n, cal) } : w;
}
/** One end of a stretch at another moment; pulled up to the other end or past it, what is left is that moment. */
export function pulled(w: When, side: 'from' | 'to', at: Instant): When {
  const other = side === 'from' ? w.to ?? w.from : w.from, past = side === 'from' ? compare(at, other) >= 0 : compare(at, other) <= 0;
  return past ? { from: other, to: null } : side === 'from' ? { from: at, to: other } : { from: other, to: at };
}
