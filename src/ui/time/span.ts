// The stretch of time a timeline shows, in words, and read from words (D656, D677): "1236 – 1244", "May – August 1241",
// "300 – 200 BCE", one year alone. From the beginning of the first to the end of the last, whatever they are.
import { addMs, fromApproxYear, stepDate, toApproxYear, type Calendar, type Instant, type Precision } from '../../core-time/index.ts';

/** How finely the two ends are said for so many years between them. */
const fine = (years: number): Precision => (years >= 3 ? 'year' : years >= 0.25 ? 'month' : years >= 3 / 365 ? 'day' : 'minute');

export function spanSays(start: number, end: number, cal: Calendar): string {
  // (A year of which only the last days are in it is not its first.)
  const p = fine(end - start), a = cal.format(fromApproxYear(start + (p === 'year' ? Math.min(0.5, (end - start) / 2000) : 0)), p), b = cal.format(addMs(fromApproxYear(end), -1), p);
  // (Two dates of a month or finer: the months' names short, for a narrow column; read back all the same.)
  return a === b ? a : [a, b].map((t) => (p === 'year' ? t : t.replace(/(?<=\p{L}{3})\p{L}+(?= \d)/gu, ''))).join(' – ');
}

/** The moment after the last of what a date written so finely stands for. */
function after(t: Instant, p: Precision, cal: Calendar): Instant {
  if (p === 'month' || p === 'day') return stepDate(t, p, 1, cal);
  if (p === 'hour' || p === 'minute' || p === 'second' || p === 'millisecond') return addMs(t, p === 'hour' ? 3_600_000 : p === 'minute' ? 60_000 : p === 'second' ? 1000 : 1);
  return stepDate(t, 'year', 1, cal);
}

/** What was typed, as years; null: not understood. */
export function spanRead(text: string, cal: Calendar): { start: number; end: number } | null {
  const plain = /^\s*(\d+)\s*-\s*(\d{3,})\s*$/.exec(text), parts = plain ? [plain[1], plain[2]] : text.split(/\s+(?:-|to|until)\s+|\s*[–—]\s*/i).map((x) => x.trim());
  if (!parts[0] || parts.length > 2 || (parts.length === 2 && !parts[1])) return null;
  const [one, two] = parts, b = cal.parse(two ?? one);
  if (!b) return null;
  // (What is said once, at the end, counts for both: "300 – 200 BCE", "May – August 1241", "1 – 5 June 1241".)
  const tail = two === undefined ? [] : [two.replace(/^\d+\s+/, ''), /(?:^|\s)(\D+)$/.exec(two)?.[1], /\s(\S+)$/.exec(two)?.[1]].filter((x): x is string => !!x && x !== two && !one.endsWith(x)).map((x) => `${one} ${x}`);
  const before = (x: { instant: Instant } | null) => !!x && toApproxYear(x.instant) <= toApproxYear(b.instant);
  // (A bare number before a day or a month: a day of that month, where it can be one.)
  const tries = /^\d{1,2}$/.test(one) && b.precision !== 'year' && b.precision !== 'circa' ? [...tail, one] : [one, ...tail];
  const a = two === undefined ? b : tries.map((x) => cal.parse(x)).find(before) ?? cal.parse(one);
  if (!a) return null;
  const [p, q] = before(a) ? [a, b] : [b, a], start = toApproxYear(p.instant), end = toApproxYear(after(q.instant, q.precision, cal));
  return end > start ? { start, end } : null;
}

/** Stretches to choose from round a date, for a history so many years long: five shorter than it, the longest first. */
export function spansFor(whole: number): Array<{ years: number; label: string }> {
  const say = (y: number) => (y >= 1e6 ? `${y / 1e6} million years` : y >= 2 ? `${y.toLocaleString('en')} years` : y === 1 ? '1 year' : '1 month');
  return [1e9, 1e8, 1e7, 1e6, 1e5, 1e4, 1000, 500, 100, 50, 10, 1, 1 / 12].filter((y) => y < whole * 0.8 || y <= 1).slice(0, 5).map((years) => ({ years, label: say(years) }));
}
