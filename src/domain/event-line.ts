// An event written in one line (D659, D686): "The war begins, 1 June 2030", "The siege, 10 Jan – 2 Sep 2031 in The war",
// "2030: the treaty". What its name is, when it is and which chapter it goes into, as far as the words tell; all else stays
// in the name. Nothing is refused: a line without a date is a name. Dates are read as the map's calendar reads them, and in
// the few other ways people write them; what was understood is shown beside the box before anything is made.
import { addMs, compare, stepDate, type Calendar, type Instant, type Precision } from '../core-time/index.ts';

/** When an event is, as it was written. */
export interface When {
  start: Instant; end: Instant | null;
  /** How exactly (as `event.precision`). */
  precision: 'day' | 'month' | 'year' | 'circa';
  /** The end written lies before the start. */
  backwards?: true;
}
export interface EventLine {
  name: string;
  /** Null: no date in it. */
  when: When | null;
  /** (D689) It says that it has none yet: "The king dies, no date". */
  none?: true;
  /** The chapter named: one there is, or (id null) one to be made. */
  chapter: { id: string | null; name: string } | null;
}
export interface Around {
  cal: Calendar;
  /** The date viewed: a day written without its year is in that year. */
  near: Instant;
  chapters?: ReadonlyArray<{ id: string; name: string }>;
  /** "6/1/2030" is the first of June, as the user's computer writes dates. */
  monthFirst?: boolean;
}

interface Dated { at: Instant; as: Precision; /** Only a number: a year, or part of a name. */ bare: boolean; /** Its year was not written. */ yearless: boolean }
/** (`only`: a number alone, which at the head of a line may as well count ships.) */
type Found = When & { only?: boolean };

const words = (s: string): string => (s.toLowerCase().match(/\p{L}[\p{L}\p{M}'’]*/gu) ?? []).join(' ');
/** Spelled with one slip: a letter left out, added or another, or two changed about. */
function slip(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
/** Whether the month read is the one written: a calendar goes by the first letters, and takes "Augsburg 1555" for August. */
function monthMeant(text: string, r: { instant: Instant; precision: Precision }, cal: Calendar): boolean {
  const said = words(text), c = cal.toCivil(r.instant);
  if (r.precision === 'year' || !said || /^\D*[+-]?[\d,]+-\d/.test(text) || (r.precision === 'circa' && c.month === 1 && c.day === 1)) return true;
  const long = words(cal.monthName(c.year, c.month)), short = words(cal.monthName(c.year, c.month, true));
  return [long, short].some((n) => n && ` ${said} `.includes(` ${n} `)) || said.split(' ').some((w) => (w.length >= 3 && long.startsWith(w)) || (w.length >= 6 && slip(w, long)));
}

const yearOf = (t: Instant, cal: Calendar): number => cal.toCivil(t).year;
/** One date. `near`: whose year counts where none is written (null: then it is none). Not `sure`: "march, 1221" may be the end of a name and its year. */
function readDate(raw: string, a: Around, near: Instant | null, sure = true): Dated | null {
  const { cal } = a, s = raw.trim().replace(/(\d)(?:st|nd|rd|th)\b/gi, '$1').replace(/^(?:the )?year (?=\S)/i, '').replace(/^around (?=\S)/i, 'c. ');
  if (!s) return null;
  const bare = /^[+-]?\d[\d,]*$/.test(s), read = (x: string, yearless = false): Dated | null => { const r = cal.parse(x); return r && Number.isFinite(r.instant.day) && monthMeant(x, r, cal) ? { at: r.instant, as: r.precision, bare, yearless } : null; };
  // In numbers: 1.6.2030, 6/1/2030, 2030/6/1.
  let m = /^(\d{1,2})([./])(\d{1,2})\2(\d{3,})$/.exec(s);
  if (m) { const x = Number(m[1]), y = Number(m[3]), first = x <= 12 && (y > 12 || (m[2] === '/' && !!a.monthFirst)); return read(`${m[4]}-${first ? x : y}-${first ? y : x}`); }
  m = /^(\d{3,})[./](\d{1,2})[./](\d{1,2})$/.exec(s);
  if (m) return read(`${m[1]}-${m[2]}-${m[3]}`);
  // Without its year: "12 June", "June 12" (where the years are not so small themselves), "June".
  const day = /^(\d{1,4}) (\p{L}[^\d,]*)$/u.exec(s), after = /^(\p{L}[^\d,]*?)\.? (\d{1,2})$/u.exec(s), dayAfter = after && Math.abs(yearOf(near ?? a.near, cal)) >= 100, year = near && Math.abs(yearOf(near, cal)) < 1e5 ? cal.yearLabel(yearOf(near, cal)) : null;
  if (dayAfter) return year === null ? null : read(`${after[2]} ${after[1]} ${year}`, true);
  // (As it stands; "1 of June 2030".)
  const plain = read(s) ?? (/^\d{1,2} of \p{L}/iu.test(s) ? read(s.replace(' of ', ' ')) : null);
  if (plain) return plain;
  // "June 1, 2030", "1 June, 2030", "June, 2030".
  m = /^(\p{L}[^\d,]*?)\.? (\d{1,4}),? (\S.*)$/u.exec(s);
  const turned = (m && read(`${m[2]} ${m[1]} ${m[3]}`)) || ((m = /^((?:\d{1,4} )?\p{L}[^\d,]*), (\S.*)$/u.exec(s)) && (sure || /^\d/.test(s)) && read(`${m[1]} ${m[2]}`));
  if (turned) return turned;
  if (year === null) return null;
  if (day) return read(`${s} ${year}`, true);
  // (A month alone by its whole name only: "Jan" may be somebody.)
  if (/^\p{L}[^\d,]*$/u.test(s)) { const r = read(`${s} ${year}`, true), c = r && cal.toCivil(r.at); return c && words(cal.monthName(c.year, c.month)) === words(s) ? r : null; }
  return null;
}

/** Whether what reads as a date is meant as one. `sure`: a comma or a word like "in" stands before it. */
function counts(d: Dated, text: string, a: Around, sure: boolean): boolean {
  if (d.yearless && d.as === 'month') return sure;
  if (!d.bare) return true;
  // (A number alone: a year where it has four digits, or a comma before it, or is near the date viewed; "World War 3", "Flight 370" are names.)
  const digits = text.replace(/\D/g, '').length, close = Math.abs(yearOf(d.at, a.cal) - yearOf(a.near, a.cal)) <= 500;
  return sure ? digits >= 3 || close : digits === 4 || (digits >= 3 && close);
}

const FINE: readonly When['precision'][] = ['circa', 'year', 'month', 'day'];
const exact = (p: Precision): When['precision'] => (p === 'month' || p === 'circa' ? p : p === 'year' || p === 'decade' || p === 'century' || p === 'millennium' ? 'year' : 'day');
/** (Of two ends the finer is said: nothing written is lost; "about" counts for both.) */
const both = (x: Precision, y: Precision): When['precision'] => { const p = exact(x), q = exact(y); return p === 'circa' || q === 'circa' ? 'circa' : FINE[Math.max(FINE.indexOf(p), FINE.indexOf(q))]; };

/** From one to the other. What is written once, at the end or at the beginning, counts for both. */
function readPair(x0: string, y0: string, a: Around, sure: boolean, begins: boolean): Found | null {
  const { cal } = a, x = x0.trim();
  let y = y0.trim();
  if (!x || !y) return null;
  // "June 1 – 5, 2030"; "1939–45".
  const md = /^(\p{L}[^\d,]*?)\.? \d{1,2}$/u.exec(x), rest = /^(\d{1,2}),? (\S.*)$/.exec(y);
  if (md && rest && !readDate(y, a, null)) y = `${md[1]} ${rest[1]}, ${rest[2]}`;
  if (/^\d{3,}$/.test(x) && /^\d{2}$/.test(y) && y > x.slice(-2)) y = x.slice(0, -2) + y;
  let A: Dated | null = null, B = readDate(y, a, null);
  if (B) {
    const end = B.at, before = (d: Dated | null) => !!d && compare(d.at, end) <= 0;
    // "10 Jan – 2 Sep 2031", "1 – 5 June 1241", "300 – 200 BCE"; a number before a day or a month is a day of it.
    const tails = [y.replace(/^\d+ /, ''), /(?:^|\s)(\D+)$/.exec(y)?.[1], /[ ,]+(\S+)$/.exec(y)?.[1], cal.yearLabel(yearOf(end, cal))].filter((t): t is string => !!t && t !== y).map((t) => `${x} ${t.trim()}`);
    for (const t of /^\d{1,2}$/.test(x) && exact(B.as) !== 'year' && B.as !== 'circa' ? [...tails, x] : [x, ...tails]) { const d = readDate(t, a, null, begins); if (before(d)) { A = { ...d!, bare: d!.bare || /^\d+$/.test(x) }; break; } }
    // "10 Dec – 2 Feb 2031": of the year before.
    if (!A) { A = readDate(x, a, end, begins); if (A?.yearless && !before(A)) A = { ...A, at: stepDate(A.at, 'year', -1, cal) }; }
  } else {
    A = readDate(x, a, null, begins) ?? readDate(x, a, a.near, begins);
    // (The hour alone: of the same day.)
    if (A) B = /^\d{1,2}:\d\d$/.test(y) ? readDate(`${cal.format(A.at, 'day')}, ${y}`, a, null) : readDate(y, a, A.at);
    if (A && B?.yearless && compare(B.at, A.at) < 0) B = { ...B, at: stepDate(B.at, 'year', 1, cal) };
  }
  if (!A || !B || !(A.bare && !B.bare ? sure || counts(B, y, a, sure) : counts(A, x, a, sure)) || !counts(B, y, a, true)) return null;
  const way = compare(B.at, A.at), precision = both(A.as, B.as);
  if (way < 0) return sure ? { start: A.at, end: B.at, precision, backwards: true } : null;
  return { start: A.at, end: way ? B.at : null, precision, only: A.bare && B.bare };
}

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const LASTS = new RegExp(`^(\\S.*?)(?:, ?(?:for |lasting )?| (?:for|lasting) )(\\d{1,5}|an?|${NUMBERS.join('|')}) (hour|day|week|month|year|decade|century|centurie)s?$`, 'i');
function lasting(from: Instant, n: number, unit: string, cal: Calendar): Instant {
  if (unit === 'hour') return addMs(from, n * 3_600_000);
  const many = { week: 7, decade: 10, century: 100, centurie: 100 }[unit] ?? 1;
  return stepDate(from, unit === 'day' || unit === 'week' ? 'day' : unit === 'month' ? 'month' : 'year', n * many, cal);
}

/** (Nothing longer is a date, or two.) */
const LONGEST = 100;
/** (`begins`: a date begins here if anything does, so "March, 1221" is a month, not the end of a name and a year.) */
function find(raw: string, a: Around, sure: boolean, begins = sure): Found | null {
  let s = raw.trim().replace(/\s+/g, ' ');
  if (!s || s.length > LONGEST) return null;
  const until = /^(?:until|till|up to) (\S.*)$/i.exec(s);
  if (until) { const d = readDate(until[1], a, a.near); return d && counts(d, until[1], a, true) && compare(d.at, a.near) > 0 ? { start: a.near, end: d.at, precision: exact(d.as) } : null; }
  const lead = /^(on|in|at|from|since|during|by|between) (?=\S)/i.exec(s);
  if (lead) { s = s.slice(lead[0].length); sure = begins = true; }
  const one = readDate(s, a, a.near, begins);
  if (one) return counts(one, s, a, sure) ? { start: one.at, end: null, precision: exact(one.as), only: one.bare && !lead } : null;
  const lasts = LASTS.exec(s), from = lasts && readDate(lasts[1], a, a.near, begins);
  if (lasts && from && counts(from, lasts[1], a, sure)) { const n = lasts[2].toLowerCase(); return { start: from.at, end: lasting(from.at, /^\d/.test(n) ? Number(n) : Math.max(1, NUMBERS.indexOf(n) + 1), lasts[3].toLowerCase(), a.cal), precision: exact(from.as) }; }
  for (const m of s.matchAll(lead && /^between/i.test(lead[1]) ? / and |\s*[–—-]\s*/gi : / (?:to|until|till|through) |\s*[–—-]\s*/gi)) {
    const r = readPair(s.slice(0, m.index), s.slice(m.index + m[0].length), a, sure, begins);
    if (r) return r;
  }
  return null;
}
const told = ({ only: _, ...w }: Found): When => w;

/** What is written in a box for when an event is: a date, or from one to another. Null: not understood. */
export function readWhen(text: string, a: Around): When | null { const w = find(text, a, true); return w && told(w); }

/** (Commas, dashes and the like left over at the ends of a name.) */
const trim = (s: string): string => s.replace(/^[\s,;:–—-]+|[\s,;:(–—-]+$/g, '');
/** Where a word begins. */
const starts = (t: string): number[] => [...t.matchAll(/(?<=^|[\s(–—])[^\s–—]/g)].map((m) => m.index);

/** ("The long march 1221", "Sherman's march 1864": no month.) */
const MARCHED = /(?:^|\s)(?:the|an?|his|her|its|their|our|\S+['’]s|long|great|forced|final|last|first|second|third|death|night|day|winter|summer)\s+$/i;
/** The date at the end of a line, and what stands before it; the longest that reads as one. */
function atEnd(t: string, a: Around): { name: string; when: When } | null {
  for (const i of starts(t)) {
    const before = t.slice(0, i), sure = !i || /(?:[,;:(–—]| -)\s*$/.test(before), rest = t.slice(i);
    if (!sure && /^march\b/i.test(rest) && MARCHED.test(before)) continue;
    const w = find(/\(\s*$/.test(before) ? rest.replace(/\)$/, '') : rest, a, sure, sure || /\bof\s*$/i.test(before));
    // ("The war of 1812": of its name, and its date too.)
    if (w) return { name: /\bof\s*$/i.test(before) ? t : trim(before), when: told(w) };
  }
  return null;
}
/** The date a line begins with: "1 June 2030: the war begins". */
function atStart(t: string, a: Around): { name: string; when: When } | null {
  for (const m of [...t.matchAll(/\s*[:;,–—]\s*|\s+-\s+|\s+/g)].reverse()) {
    const mark = !!m[0].trim(), rest = trim(t.slice(m.index)), w = m.index > 0 && rest ? find(t.slice(0, m.index), a, mark) : null;
    if (!w || (!mark && w.only)) continue;
    // ("June 2030 elections" is a name; "1 June 2030 the war begins" is not.)
    return { name: mark || w.precision === 'day' || /^(?:\p{Lu}|(?:the|an?)\s)/u.test(rest) ? rest : t, when: told(w) };
  }
  return null;
}
/** A date that stands in the midst of the name, and stays there: "The retreat of 3 May 1244 from Kiev". */
function within(t: string, a: Around): { name: string; when: When } | null {
  if (!/\d{3}/.test(t)) return null;
  const at = starts(t);
  for (let i = 0; i < at.length; i++) for (let k = Math.min(at.length - 1, i + 7); k > i; k--) {
    const part = trim(t.slice(at[i], at[k])), w = /\d{3}/.test(part) ? find(part, a, false) : null;
    if (w && !w.only) return { name: t, when: told(w) };
  }
  return null;
}

const same = (s: string): string => s.toLowerCase().replace(/^the\s+/, '').replace(/\s+/g, ' ').trim();
const unquoted = (s: string): string => s.replace(/^["“”'‘’]\s*(.*?)\s*["“”'‘’]$/, '$1');

/** What a line says. */
export function readEventLine(text: string, a: Around): EventLine {
  const t = trim(text.slice(0, 400).replace(/\s+/g, ' ')), chapterOf = (x: string) => { const n = same(unquoted(x)); return n ? a.chapters?.find((c) => c.name.toLowerCase() === unquoted(x).toLowerCase()) ?? a.chapters?.find((c) => same(c.name) === n) : undefined; };
  const none = /^(.*?)(?:\s*[,;(]|\s+[–—-])\s*(?:no date(?: yet)?|undated|date (?:unknown|to set))\)?(?:[\s,;]+in\s+(\S.*))?$/i.exec(t), bare = none && trim(none[1]);
  if (none && bare) { const c = none[2] ? chapterOf(none[2]) : null; return { name: bare, when: null, none: true, chapter: none[2] ? { id: c?.id ?? null, name: c?.name ?? unquoted(none[2]) } : null }; }
  // After the date, "in" and a chapter: made if it is new.
  for (const m of t.matchAll(/[\s,;]+in\s+(?=\S)/gi)) {
    const x = trim(t.slice(m.index + m[0].length)), r = !x || find(x, a, true) ? null : atEnd(trim(t.slice(0, m.index)), a);
    if (r) { const c = chapterOf(x); return { ...r, chapter: { id: c?.id ?? null, name: c?.name ?? unquoted(x) } }; }
  }
  // (Still being written: "…, 1 June 2030 to".)
  const open = t.replace(/\s+(?:to|until|till|in|for|from|on|at|and)$/i, ''), r = atEnd(t, a) ?? (open !== t ? atEnd(open, a) : null) ?? atStart(t, a) ?? within(t, a) ?? { name: t, when: null };
  // Elsewhere only a chapter there is: after a comma it is no part of the name.
  for (const m of [...r.name.matchAll(/(\s*[,;])?\s+in\s+(?=\S)/gi)].reverse()) { const c = chapterOf(r.name.slice(m.index + m[0].length)); if (c) return { name: m[1] ? trim(r.name.slice(0, m.index)) : r.name, when: r.when, chapter: { id: c.id, name: c.name } }; }
  return { ...r, chapter: null };
}
