// The dates a period gets from the hand (D687): rounded to what the zoom can show (hours, days, months, years, tens and hundreds
// of years), caught by the other periods' ends and by the marks named on the ruler; and a period moved by whole years or
// months where that is what its dates are.
import { addMs, compare, diffMs, floorTo, fromApproxYear, MS_PER_DAY, stepDate, toApproxYear, type Calendar, type Instant } from '../../core-time/index.ts';
import type { Period } from '../../domain/periods.ts';
import { chooseUnit, dateAt, ticks } from './axis.ts';

/** What dates are rounded to: a unit of the calendar, or so many years. */
export type Grain = { unit: 'hour' | 'day' | 'month' } | { unit: 'year'; step: number };
const YEARS = [1, 5, 10, 50, 100, 500];
/** The finest that the hand can still place (`px`: pixels a year). */
export function grainOf(px: number): Grain {
  if (px / 8765.82 >= 12) return { unit: 'hour' };
  if (px / 365.2425 >= 3) return { unit: 'day' };
  if (px / 12 >= 2) return { unit: 'month' };
  for (let e = 1; e < 1e10; e *= 1000) for (const y of YEARS) if (px * y * e >= 2) return { unit: 'year', step: y * e };
  return { unit: 'year', step: 1e9 };
}
const nextOf = (t: Instant, g: Grain, cal: Calendar): Instant => (g.unit === 'hour' ? addMs(t, 3_600_000) : g.unit === 'year' ? cal.fromCivil({ year: cal.toCivil(t).year + g.step }) : stepDate(t, g.unit, 1, cal));
export function rounded(t: Instant, g: Grain, cal: Calendar): Instant {
  const a = floorTo(t, g.unit, g.unit === 'year' ? g.step : 1, cal), b = nextOf(a, g, cal);
  return diffMs(a, t) <= diffMs(t, b) ? a : b;
}
/** The one after a date, and the one before it, so that nothing is made that lasts no time. */
export const after = (t: Instant, px: number, cal: Calendar): Instant => nextOf(t, grainOf(px), cal);
export function before(t: Instant, px: number, cal: Calendar): Instant { const g = grainOf(px); return floorTo(addMs(t, -1), g.unit, g.unit === 'year' ? g.step : 1, cal); }

/** How near a date is caught (pixels): another period's end or an event, and a mark named on the ruler. */
const NEAR = 8, NAMED = 6;
/** The nearest of some dates to a year, if it is within reach of the hand. */
function caughtBy(y: number, px: number, catches: readonly Instant[]): { t: Instant; far: number } | null {
  let best: { t: Instant; far: number } | null = null;
  for (const t of catches) { const far = Math.abs(toApproxYear(t) - y); if (far <= (best?.far ?? NEAR / px)) best = { t, far }; }
  return best;
}
/**
 * The date at a place along a timeline (`y`: its year, `px`: pixels a year). `catches`: the dates of what it may stand
 * against, in any order (null: only rounded).
 */
export function dateUnder(y: number, px: number, view: { start: number; end: number }, cal: Calendar, catches: readonly Instant[] | null): Instant {
  if (catches) {
    const best = caughtBy(y, px, catches);
    if (best) return best.t;
    for (const t of ticks(view.start, view.end, chooseUnit(1 / px), cal)) if (Math.abs(t.t - y) <= NAMED / px) return dateAt(t.t, 1 / px);
  }
  return rounded(fromApproxYear(y), grainOf(px), cal);
}

const atMonth = (t: Instant, cal: Calendar): boolean => compare(floorTo(t, 'month', 1, cal), t) === 0;
/** How many months from one first of a month to another. */
function months(a: Instant, b: Instant, cal: Calendar): number {
  const p = cal.toCivil(a), q = cal.toCivil(b), a_ = Math.min(p.year, q.year), b_ = Math.max(p.year, q.year);
  // (A calendar's own years may have other numbers of months; far apart, they are reckoned alike.)
  let n = 0;
  if (b_ - a_ < 5000) for (let y = a_; y < b_; y++) n += cal.monthsIn(y); else n = (b_ - a_) * cal.monthsIn(a_);
  return (p.year <= q.year ? n : -n) + q.month - p.month;
}
/** A period moved so that one end of it comes to a date: by whole months where it begins and ends with months and that date is one, else by as many days. */
export function movedTo(p: Pick<Period, 'start' | 'end'>, side: 'start' | 'end', t: Instant, cal: Calendar): { start: Instant; end: Instant } {
  const own = p[side], other = side === 'start' ? p.end : p.start, step = (n: number) => { const c = cal.monthsIn(cal.toCivil(other).year); return n % c === 0 ? stepDate(other, 'year', n / c, cal) : stepDate(other, 'month', n, cal); };
  const by = diffMs(own, t), moved = atMonth(own, cal) && atMonth(other, cal) && atMonth(t, cal) ? step(months(own, t, cal)) : addMs(other, by);
  return side === 'start' ? { start: t, end: moved } : { start: moved, end: t };
}

/** A period moved along by about so many years: until an end of it is caught; else a round date to a round date, and any other by whole days, months or years, so that it keeps its day. */
export function movedBy(p: Pick<Period, 'start' | 'end'>, by: number, px: number, cal: Calendar, catches: readonly Instant[] | null): { start: Instant; end: Instant } {
  const y = toApproxYear(p.start) + by, a = catches && caughtBy(y, px, catches), b = catches && caughtBy(toApproxYear(p.end) + by, px, catches), g = grainOf(px);
  if (a && (!b || a.far <= b.far)) return movedTo(p, 'start', a.t, cal);
  if (b) return movedTo(p, 'end', b.t, cal);
  if (atMonth(p.start, cal) && (g.unit === 'month' || g.unit === 'year')) return movedTo(p, 'start', rounded(fromApproxYear(y), g, cal), cal);
  const days = by * 365.2425, to = g.unit === 'hour' ? addMs(p.start, Math.round(days * 24) * 3_600_000) : g.unit === 'year' ? stepDate(p.start, 'year', Math.round(by / g.step) * g.step, cal) : stepDate(p.start, g.unit, Math.round(g.unit === 'day' ? days : days / 30.436875), cal);
  return movedTo(p, 'start', to, cal);
}

/** How long something lasts, in words, by the calendar ("10 years", "8 months", "3 days"). */
export function longSays(a: Instant, b: Instant, cal: Calendar): string {
  const many = (n: number, one: string) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`, days = diffMs(a, b) / MS_PER_DAY, p = cal.toCivil(a), q = cal.toCivil(b);
  if (days < 1) return many(Math.max(1, Math.round(days * 24)), 'hour');
  const whole = q.year - p.year - (q.month < p.month || (q.month === p.month && q.day < p.day) ? 1 : 0), over = p.month === q.month && p.day === q.day;
  if (whole >= 1) return over ? many(whole, 'year') : `${days / 365.2425 >= 10 ? 'about ' : ''}${days / 365.2425 >= 10 ? many(Math.round(days / 365.2425), 'year') : [many(whole, 'year'), monthsOver(a, b, whole, cal)].filter(Boolean).join(' ')}`;
  if (days >= 60) return `${p.day === q.day ? '' : 'about '}${many(Math.max(1, Math.round(days / 30.436875)), 'month')}`;
  return many(Math.round(days), 'day');
}
function monthsOver(a: Instant, b: Instant, years: number, cal: Calendar): string {
  const from = stepDate(a, 'year', years, cal), n = Math.round(diffMs(from, b) / MS_PER_DAY / 30.436875);
  return n ? `${n} ${n === 1 ? 'month' : 'months'}` : '';
}
/** The years moved only as far as brings a period, or the beginning of a long one, into sight (`edge`: how far from the side); null: it is in sight; `far`: it is nowhere near. */
export function intoSight(p: { start: Instant; end: Instant }, view: { start: number; end: number }, w: number, edge = 12): { start: number; end: number } | 'far' | null {
  const px = w / (view.end - view.start), a = (toApproxYear(p.start) - view.start) * px, b = (toApproxYear(p.end) - view.start) * px, least = Math.min(w / 2, Math.max(120, b - a));
  if (a > 1.5 * w || b < -0.5 * w) return 'far';
  const by = (a > w - 60 ? a + least + edge - w : b < 60 ? b - least - edge : 0) / px;
  return by ? { start: view.start + by, end: view.end + by } : null;
}
