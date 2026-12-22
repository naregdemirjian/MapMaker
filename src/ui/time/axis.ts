// The ruler of a timeline: how far apart its marks stand at a zoom, what they are called (in the map's own calendar too,
// D149; in deep time as years ago, D134), and the date a place along it means. For the Timeline and for History's (D677).
import {
  type Instant, type Calendar, toApproxYear, fromApproxYear, gregorian, formatYear, floorTo, instant, add, MS_PER_DAY, DEEP_BEFORE_YEAR, PRESENT_YEAR, formatYearsAgo,
} from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { uiFont } from '../ui-font.ts';

/** How high the ruler is (pixels). */
export const RULER = 22;

type Unit = { years: number; kind: 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second' | 'ms'; step: number };

export function chooseUnit(yearsPerPx: number): Unit {
  const minYears = yearsPerPx * 80;
  const yearSteps: number[] = [];
  for (let e = 12; e >= 0; e--) for (const m of [5, 2, 1]) yearSteps.push(m * 10 ** e);
  const fine: Unit[] = [
    { years: 1 / 12 * 6, kind: 'month', step: 6 }, { years: 1 / 12 * 3, kind: 'month', step: 3 }, { years: 1 / 12, kind: 'month', step: 1 },
    { years: 7 / 365.2425, kind: 'day', step: 7 }, { years: 1 / 365.2425, kind: 'day', step: 1 },
    { years: 6 / 8765.82, kind: 'hour', step: 6 }, { years: 1 / 8765.82, kind: 'hour', step: 1 },
    { years: 10 / 525949, kind: 'minute', step: 10 }, { years: 1 / 525949, kind: 'minute', step: 1 },
    { years: 10 / 31556952, kind: 'second', step: 10 }, { years: 1 / 31556952, kind: 'second', step: 1 },
    { years: 0.1 / 31556952, kind: 'ms', step: 100 }, { years: 0.01 / 31556952, kind: 'ms', step: 10 }, { years: 0.001 / 31556952, kind: 'ms', step: 1 },
  ];
  let best: Unit = { years: yearSteps[0], kind: 'year', step: yearSteps[0] };
  for (const y of yearSteps) if (y >= minYears) best = { years: y, kind: 'year', step: y };
  if (best.step === 1 && minYears < 1) for (const f of fine) if (f.years >= minYears) best = f;
  return best;
}

/** A calendar's average year, in Gregorian years (its ticks are spaced by its own years). */
const yearShare = new WeakMap<Calendar, number>();
function yearsPerYear(cal: Calendar): number {
  let v = yearShare.get(cal);
  if (v === undefined) {
    let days = 0;
    for (let y = 1; y <= 400; y++) for (let m = 1; m <= cal.monthsIn(y); m++) days += cal.daysIn(y, m);
    v = (days / 400 / 365.2425) * (cal.hoursPerDay / 24);
    yearShare.set(cal, v);
  }
  return v;
}

/** Ticks along the timeline in a calendar of one's own (D149): its years, its months, its days. */
function ownTicks(start: number, end: number, u: Unit, cal: Calendar): Array<{ t: number; label: string }> {
  const out: Array<{ t: number; label: string }> = [];
  const s0 = fromApproxYear(start);
  if (u.kind === 'year') {
    const step = Math.max(1, Math.round(u.step / yearsPerYear(cal)));
    const y0 = cal.toCivil(s0).year;
    for (let y = Math.ceil(y0 / step) * step; out.length < 400; y += step) {
      const ty = toApproxYear(cal.fromCivil({ year: y }));
      if (ty > end) break;
      if (ty >= start) out.push({ t: ty, label: cal.yearLabel(y) });
    }
    return out;
  }
  if (u.kind === 'month') {
    // (Counted from each year's first month, which always has a tick, with the year.)
    const c = cal.toCivil(s0);
    let y = c.year, m = 1, n = 0;
    for (let i = 0; i < 800 && out.length < 400; i++) {
      if (cal.daysIn(y, m) > 0) {
        const t = cal.fromCivil({ year: y, month: m });
        const ty = toApproxYear(t);
        if (ty > end) break;
        const firstMonth = m === 1 || (m === 2 && cal.daysIn(y, 1) === 0);
        if (ty >= start && n % u.step === 0) out.push({ t: ty, label: firstMonth ? cal.yearLabel(y) : cal.monthName(y, m, true) });
        n++;
      }
      m++;
      if (m > cal.monthsIn(y)) { m = 1; y++; n = 0; }
    }
    return out;
  }
  const base = floorTo(s0, u.kind === 'ms' ? 'second' : u.kind, 1, cal);
  for (let i = 0; i < 2000 && out.length <= 300; i++) {
    const t = u.kind === 'day' ? cal.addDays(base, i * u.step) : add(base, 0, i * u.step * (u.kind === 'hour' ? 3_600_000 : u.kind === 'minute' ? 60_000 : u.kind === 'second' ? 1000 : 1));
    const ty = toApproxYear(t);
    if (ty > end) break;
    if (ty < start) continue;
    const c = cal.toCivil(t);
    const label = u.kind === 'day' ? `${c.day} ${cal.monthName(c.year, c.month, true)}${c.day === 1 && c.month === 1 ? ' ' + cal.yearLabel(c.year) : ''}`
      : u.kind === 'ms' ? `${String(c.second).padStart(2, '0')}.${String(c.millisecond).padStart(3, '0')}`
      : `${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}${u.kind === 'second' ? ':' + String(c.second).padStart(2, '0') : ''}`;
    out.push({ t: ty, label });
  }
  return out;
}

export function ticks(start: number, end: number, u: Unit, cal: Calendar = gregorian): Array<{ t: number; label: string }> {
  if (cal !== gregorian) return ownTicks(start, end, u, cal);
  const out: Array<{ t: number; label: string }> = [];
  if (u.kind === 'year') {
    for (let y = Math.ceil(start / u.step) * u.step; y <= end && out.length < 400; y += u.step) {
      let yr = Math.round(y);
      // (Deep time, D134: ticks at round numbers of years ago, as they are written.)
      if (yr < DEEP_BEFORE_YEAR && u.step >= 1000) yr = PRESENT_YEAR - Math.round((PRESENT_YEAR - yr) / u.step) * u.step;
      // (D524, timeline-112) Far-future years named as years: '1,000,000' alone reads as a count.
      out.push({ t: toApproxYear(gregorian.fromCivil({ year: yr })), label: yr >= 100_000 ? `year ${formatYear(yr)}` : formatYear(yr), yr } as { t: number; label: string });
    }
    // (words-63) A ruler reaching into deep time writes every past year as how long ago, not '1 BCE' beside
    // '1 million years ago'; later years as years ('year 1,000,000').
    const yrs = out as Array<{ t: number; label: string; yr?: number }>;
    if (yrs.some((x) => (x.yr ?? 0) < DEEP_BEFORE_YEAR)) {
      for (const x of yrs) {
        if (x.yr === undefined) continue;
        if (x.yr <= PRESENT_YEAR) x.label = x.yr === PRESENT_YEAR ? 'today' : formatYearsAgo(PRESENT_YEAR - x.yr);
        else if (!x.label.startsWith('year')) x.label = `year ${x.label}`;
      }
    }
    return out;
  }
  let t: Instant;
  const s0 = fromApproxYear(start);
  if (u.kind === 'month') {
    const c = gregorian.toCivil(s0);
    let y = c.year, m = Math.floor((c.month - 1) / u.step) * u.step + 1;
    for (let i = 0; i < 400; i++) {
      t = gregorian.fromCivil({ year: y, month: m });
      const ty = toApproxYear(t);
      if (ty > end) break;
      if (ty >= start) out.push({ t: ty, label: m === 1 ? formatYear(y) : gregorian.format(t, 'month') });
      m += u.step;
      while (m > 12) { m -= 12; y++; }
    }
    return out;
  }
  const unitMs = u.kind === 'day' ? MS_PER_DAY : u.kind === 'hour' ? 3_600_000 : u.kind === 'minute' ? 60_000 : u.kind === 'second' ? 1000 : 1;
  const stepMs = unitMs * u.step;
  const base = floorTo(s0, u.kind === 'ms' ? 'second' : u.kind);
  for (let i = 0; i < 2000; i++) {
    t = add(base, 0, i * stepMs);
    const ty = toApproxYear(t);
    if (ty > end) break;
    if (ty < start) continue;
    const c = gregorian.toCivil(t);
    const label = u.kind === 'day' ? `${c.day} ${gregorian.format(t, 'month').split(' ')[0].slice(0, 3)}${c.day === 1 && c.month === 1 ? ' ' + formatYear(c.year) : ''}`
      : u.kind === 'ms' ? `${String(c.second).padStart(2, '0')}.${String(c.millisecond).padStart(3, '0')}`
      : `${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}${u.kind === 'second' ? ':' + String(c.second).padStart(2, '0') : ''}`;
    out.push({ t: ty, label });
    if (out.length > 300) break;
  }
  return out;
}

/** The date a year (with its fraction) stands for, as fine as the zoom shows. */
export function dateAt(y: number, yearsPerPx: number): Instant {
  const t = fromApproxYear(y), msPerPx = yearsPerPx * 365.2425 * MS_PER_DAY;
  if (msPerPx > MS_PER_DAY) return instant(Math.round(t.day + t.ms / MS_PER_DAY));
  if (msPerPx > 60_000) return instant(t.day, Math.round(t.ms / 60_000) * 60_000);
  if (msPerPx > 1000) return instant(t.day, Math.round(t.ms / 1000) * 1000);
  return t;
}

/** The ruler and its lines down to `h` drawn, `w` wide, from the year `start` to `end`. */
/** The ground of the ruler. */
export const RULER_GROUND = '#252525';
export function paintRuler(ctx: CanvasRenderingContext2D, w: number, h: number, start: number, end: number): void {
  const xOf = (y: number) => ((y - start) / (end - start)) * w, u = chooseUnit((end - start) / w);
  ctx.fillStyle = RULER_GROUND;
  ctx.fillRect(0, 0, w, RULER);
  ctx.font = uiFont();
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;
  // (D505, mapstudio-91) Long labels (deep time, a calendar's own eras) are written only where they do not run
  // into the one before: every second, fourth… tick keeps its name, the others only their mark.
  const tks = ticks(start, end, u, calendarNow());
  const widest = tks.reduce((m, tk) => Math.max(m, ctx.measureText(tk.label).width), 0);
  const gap = tks.length > 1 ? Math.abs(xOf(tks[1].t) - xOf(tks[0].t)) : Infinity;
  const tStep = tks.length > 1 ? (tks[tks.length - 1].t - tks[0].t) / (tks.length - 1) || 1 : 1;
  let every = 1;
  while (every < 64 && gap * every < widest + 14) every *= 2;
  for (const tk of tks) {
    const x = xOf(tk.t);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.moveTo(x + 0.5, RULER); ctx.lineTo(x + 0.5, h); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    // (Counted from the year 0, not from the screen's edge, so the names do not hop as the years move by.)
    const named = every === 1 || Math.round(tk.t / tStep) % every === 0;
    ctx.beginPath(); ctx.moveTo(x + 0.5, RULER - (named ? 7 : 4)); ctx.lineTo(x + 0.5, RULER); ctx.stroke();
    ctx.fillStyle = '#b0b0b0';
    if (named) ctx.fillText(tk.label, x + 4, 10);
  }
}
