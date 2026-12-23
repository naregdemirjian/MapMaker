// When an event is, as briefly as can be said (D685): "10 Jan – 2 Sep 2031", "Nov – Dec 1240", "1206–1240"; and how long
// it lasts: "8 months". In the calendar of the map it is told in.
import { compare, diffMs, isNoDate, MS_PER_DAY, toApproxYear, type Calendar, type Instant } from '../core-time/index.ts';
import { sayMoment } from './plan-time.ts';

/** A day, its month short; `year`: with it. */
const day = (t: Instant, cal: Calendar, year: boolean): string => { const c = cal.toCivil(t); return `${c.day} ${cal.monthName(c.year, c.month, true)}${year ? ` ${cal.yearLabel(c.year)}` : ''}`; };
const month = (t: Instant, cal: Calendar, year: boolean): string => { const c = cal.toCivil(t); return `${cal.monthName(c.year, c.month, true)}${year ? ` ${cal.yearLabel(c.year)}` : ''}`; };
/** (Deep time, and calendars without months, say no more than the year.) */
const yearOnly = (t: Instant, cal: Calendar): boolean => cal.format(t, 'day') === cal.format(t, 'year');

/** From when to when. `as`: how exactly it is meant (an event's own precision). `short`: by months, for a small card. */
export function whenSays(start: Instant, end: Instant | null, cal: Calendar, as: string = 'day', short = false): string {
  if (isNoDate(start)) return cal.format(start);
  const a = cal.toCivil(start), over = end && compare(end, start) > 0 ? end : null, b = over ? cal.toCivil(over) : null;
  if (as === 'year' || as === 'circa' || yearOnly(start, cal)) {
    const x = cal.format(start, as === 'circa' ? 'circa' : 'year'), y = over ? cal.format(over, 'year') : x, era = / \D+$/.exec(y)?.[0] ?? '';
    // (What both end with is said once: "264–146 BCE", "66–60 million years ago".)
    return !over || x === y || cal.format(start, 'year') === y ? x : `${era && x.endsWith(era) ? x.slice(0, -era.length) : x}–${y}`;
  }
  if (!over || !b) return as === 'month' || short && a.day === 1 && !start.ms ? month(start, cal, true) : start.ms ? sayMoment(start, cal) : cal.format(start, 'day');
  // (Hours apart: the hours.)
  if (a.year === b.year && a.month === b.month && a.day === b.day) return `${cal.format(start, 'day')}, ${two(a.hour)}:${two(a.minute)} – ${two(b.hour)}:${two(b.minute)}`;
  if (as === 'month' || short) return a.year === b.year ? (a.month === b.month ? (short ? `${a.day} – ${b.day} ${month(start, cal, true)}` : month(start, cal, true)) : `${month(start, cal, false)} – ${month(over, cal, true)}`) : `${month(start, cal, true)} – ${month(over, cal, true)}`;
  return a.year === b.year ? `${a.month === b.month ? a.day : day(start, cal, false)} – ${day(over, cal, true)}` : `${day(start, cal, true)} – ${day(over, cal, true)}`;
}
const two = (n: number): string => String(n).padStart(2, '0');

/** How long it lasts, in the unit that says it best; '': a moment. */
export function lastsSays(start: Instant, end: Instant | null): string {
  if (!end || isNoDate(start) || compare(end, start) <= 0) return '';
  const days = Math.abs(diffMs(start, end)) / MS_PER_DAY, n = (v: number, one: string) => { const r = Math.max(1, Math.round(v)); return `${r.toLocaleString('en')} ${one}${r === 1 ? '' : 's'}`; };
  if (!Number.isFinite(days)) return n(toApproxYear(end) - toApproxYear(start), 'year');
  if (days < 1) return days * 24 < 1 ? n(days * 1440, 'minute') : n(days * 24, 'hour');
  if (days < 14) return n(days, 'day');
  if (days < 60) return n(days / 7, 'week');
  if (days < 700) return n(days / 30.44, 'month');
  const years = days / 365.2425;
  return n(years, 'year');
}

/** A length as it is typed ("35 days", "3 months", "2 y"): how many of which. Null: not understood. */
export function readLasts(text: string): { n: number; unit: 'day' | 'month' | 'year' } | null {
  const m = /^\s*(\d+)\s*(d|days?|w|weeks?|mo|months?|y|yrs?|years?)\.?\s*$/i.exec(text), n = m ? Number(m[1]) : 0;
  if (!m || !(n > 0) || n > 1e9) return null;
  const u = m[2][0].toLowerCase();
  return u === 'w' ? { n: n * 7, unit: 'day' } : { n, unit: u === 'd' ? 'day' : u === 'm' ? 'month' : 'year' };
}
