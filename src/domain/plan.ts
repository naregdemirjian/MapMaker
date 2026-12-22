// A project's plan (D662, D667): what is thought out beside the project, in the person's own words, and never changes it.
//
// One stream of notes, the oldest first. A note is its words and, where something was done to them, its own version of a map
// (plan-map.ts) and its planned events. Nothing is asked of a note: no title, no kind, no folder. The book is a plain value,
// never changed in place: every change gives a new one that shares all it did not touch, so taking back is putting the one
// before in its place. It is kept as a file beside the project's database (plan.json), outside the project's history.
import { fold } from './search.ts';

/**
 * A place of a map: longitude and latitude (a town's and a flat star map's too); in space, the map's own three measures
 * (light-years; astronomical units as drawn); on the picture of a shot, shares of its width and height.
 */
export type Spot = [number, number] | [number, number, number];
/** How a map stood: the middle and the closeness, and in space the way it was looked at. */
export interface PlanCamera { lon: number; lat: number; zoom: number; rotation?: number; tilt?: number; eye?: number; height?: number; target?: [number, number, number] }
/** A shot of Presentation, and the frame of it that was seen. */
export interface PlanShot { id: string; frame: number }
/** Where a note was begun: the map and the moment of the story shown then, and how the map stood (or the shot open then). */
export interface PlanPlace {
  space: string; day: number; ms: number;
  branch?: string;
  camera?: PlanCamera;
  shot?: PlanShot;
  /** How the map was seen, where its places hang on that (a solar system side by side, or true to scale; a planet's globe). */
  as?: string;
}
/** Words at a place of the map. */
export interface PlanWord { id: string; at: Spot; text: string }
/** An arrow: from a place over another to a third, and the line as it was drawn (to make a border of it by hand; empty where there are none). */
export interface PlanArrow { id: string; from: Spot; bend: Spot; to: Spot; raw: number[] }
/** What a note does to a country: one of its own (`made`), another name or colour, its land where it differs from the project's. */
export interface PlanLand {
  id: string; made?: boolean; name?: string; colour?: string;
  /** The countries of the project whose land, as they have it there, is this one's here. */
  takes?: string[];
  /** The land it has here beyond that and its own: closed rings, the land on their left (plan-map.ts, packRing). */
  land?: string[];
  /** (D672) On a star map: the stars it holds here beyond those; and the power whose way of holding space it has (the one it was cut from). */
  stars?: string[]; like?: string;
}
/** A note's own version of a map: only what differs from the project's at its moment. */
export interface PlanMap {
  space: string; branch: string; layer: string; day: number; ms: number;
  /** Not the map but the picture of a shot is what is written on, at any frame of it. */
  shot?: PlanShot;
  as?: string;
  /** The same map without countries. */
  coasts?: boolean;
  lands: PlanLand[]; words: PlanWord[]; arrows: PlanArrow[];
}
/** A planned event: its words at a moment of the story, or over a stretch of it. */
export interface PlanEvent { id: string; text: string; from: [number, number]; to?: [number, number]; row?: number }
export interface PlanNote {
  id: string;
  /** When it was begun, and last changed (milliseconds). */
  made: number; edited: number;
  text: string;
  place?: PlanPlace;
  map?: PlanMap;
  events?: PlanEvent[];
}
/** The notes, and when those taken away were (so that a window which still has one does not bring it back). */
export interface PlanBook { v: 1; notes: PlanNote[]; gone: Record<string, number> }

export const NO_PLAN: PlanBook = Object.freeze({ v: 1 as const, notes: [], gone: {} });
/** After this long away (milliseconds) the cursor waits in a fresh line. */
export const FRESH_AFTER = 30 * 60_000;
const DAY = 86_400_000;

let count = 0;
/** A name for a new thing of the plan: unlike any other's, whichever window makes it. */
export const planId = (kind: 'n' | 'w' | 'a' | 'c' | 'e'): string => `${kind}${Date.now().toString(36)}${(++count % 1296).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Has a map anything planned on it? (Coasts only is something, too.) */
export const mapTouched = (m: PlanMap | undefined): boolean => !!m && (!!m.coasts || m.lands.length > 0 || m.words.length > 0 || m.arrows.length > 0);
/** A line nothing was written on yet. */
export const isBlank = (n: PlanNote): boolean => !n.text.trim() && !mapTouched(n.map) && !n.events?.length;
export const noteOf = (b: PlanBook, id: string | null): PlanNote | undefined => (id ? b.notes.find((n) => n.id === id) : undefined);
export const blankNote = (now: number): PlanNote => ({ id: planId('n'), made: now, edited: 0, text: '' });

/** The book with an empty line at its end, to write on (the same book where one waits already). */
export function withLine(b: PlanBook, now: number): PlanBook {
  const last = b.notes[b.notes.length - 1];
  return last && isBlank(last) ? b : { ...b, notes: [...b.notes, blankNote(now)] };
}
/** One note changed. (Begun now, if nothing was on it yet: a line that waited since yesterday is a note of today.) */
export function changeNote(b: PlanBook, id: string, change: (n: PlanNote) => PlanNote, now: number, place?: PlanPlace): PlanBook {
  const i = b.notes.findIndex((n) => n.id === id);
  if (i < 0) return b;
  const was = b.notes[i], next = change(was);
  if (next === was) return b;
  const begun = isBlank(was), notes = b.notes.slice();
  notes[i] = { ...next, edited: now, ...(begun ? { made: now, ...(next.place ?? place ? { place: next.place ?? place } : {}) } : {}) };
  return { ...b, notes };
}
/** A note taken away. (A moment after it was last changed at the earliest: later is gone, see `mergeBooks`.) */
export function removeNote(b: PlanBook, id: string, now: number): PlanBook {
  const n = noteOf(b, id);
  return n ? { ...b, notes: b.notes.filter((x) => x !== n), gone: { ...b.gone, [id]: Math.max(now, n.edited + 1) } } : b;
}
/** The map of a note as the next one begins with it: its borders, its countries and their names, without what was written and pointed out on it (null: it has none). */
export const mapToGoOn = (n: PlanNote | undefined): PlanMap | null => (n?.map && (n.map.coasts || n.map.lands.length) ? { ...n.map, words: [], arrows: [] } : null);
/** The note the cursor waits in as Plan is opened: the one in hand, or a fresh line after half an hour away or on a new day. */
export function noteToWriteIn(b: PlanBook, at: string | null, now: number): string | null {
  const n = noteOf(b, at), last = b.notes[b.notes.length - 1];
  if (n && !isBlank(n) && now - n.edited < FRESH_AFTER && sameDay(n.edited, now)) return n.id;
  return last?.id ?? null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Kept, and brought together.

/** What is kept of the book: every note with something on it; one emptied by hand is gone. (After two months that is forgotten.) */
export function bookToKeep(b: PlanBook, now: number): PlanBook {
  const gone = Object.fromEntries(Object.entries(b.gone).filter(([, t]) => now - t < 60 * DAY));
  for (const n of b.notes) if (isBlank(n) && n.edited) gone[n.id] = n.edited;
  return { v: 1, notes: b.notes.filter((n) => !isBlank(n)), gone };
}
/** Two versions of the same book (two windows open on one project): every note of both, each as it was changed last. */
export function mergeBooks(a: PlanBook, b: PlanBook): PlanBook {
  const gone: Record<string, number> = { ...a.gone };
  for (const [id, t] of Object.entries(b.gone)) gone[id] = Math.max(t, gone[id] ?? 0);
  const by = new Map<string, PlanNote>();
  for (const n of [...a.notes, ...b.notes]) { const was = by.get(n.id); if (!was || n.edited > was.edited) by.set(n.id, n); }
  const notes = [...by.values()].filter((n) => !(gone[n.id] > n.edited));
  // (Changed or brought back since: no longer gone.)
  for (const n of notes) delete gone[n.id];
  // (In the order they were begun; the line that waits stays the last.)
  notes.sort((x, y) => Number(isBlank(x)) - Number(isBlank(y)) || x.made - y.made || (x.id < y.id ? -1 : 1));
  return { v: 1, notes, gone };
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === 'string';
const pair = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && num(v[0]) && num(v[1]);
const three = (v: unknown): v is [number, number, number] => Array.isArray(v) && v.length === 3 && v.every(num);
const spot = (v: unknown): v is Spot => pair(v) || three(v);
const list = <T,>(v: unknown, read: (x: Record<string, unknown>) => T | null): T[] => (Array.isArray(v) ? v.map((x) => (x && typeof x === 'object' ? read(x as Record<string, unknown>) : null)).filter((x): x is T => x !== null) : []);

const cameraOf = (c: Record<string, unknown> | undefined): PlanCamera | undefined => {
  if (!c || !num(c.lon) || !num(c.lat) || !num(c.zoom)) return undefined;
  const more = (['rotation', 'tilt', 'eye', 'height'] as const).filter((k) => num(c[k])).map((k) => [k, c[k]]);
  return { lon: c.lon, lat: c.lat, zoom: c.zoom, ...Object.fromEntries(more), ...(three(c.target) ? { target: c.target } : {}) };
};
/** The shot something was planned on, and how the map was seen then: what a place and a map have alike. */
const seenIn = (r: Record<string, unknown>): { shot?: PlanShot; as?: string } => {
  const sh = r.shot as Record<string, unknown> | undefined;
  return { ...(sh && str(sh.id) ? { shot: { id: sh.id, frame: num(sh.frame) ? sh.frame : 0 } } : {}), ...(str(r.as) && r.as ? { as: r.as } : {}) };
};

/** A book as it was kept, whatever the file says: what cannot be read is left out, never the whole of it. */
export function readBook(raw: unknown): PlanBook {
  const r = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const seen = new Set<string>();
  const notes = list(r.notes, (n): PlanNote | null => {
    if (!str(n.id) || seen.has(n.id)) return null;
    seen.add(n.id);
    const made = num(n.made) ? n.made : 0, p = n.place as Record<string, unknown> | undefined, m = n.map as Record<string, unknown> | undefined;
    const cam = cameraOf(p?.camera as Record<string, unknown> | undefined);
    const place: PlanPlace | undefined = p && str(p.space) && num(p.day) ? { space: p.space, day: p.day, ms: num(p.ms) ? p.ms : 0, ...(str(p.branch) ? { branch: p.branch } : {}), ...(cam ? { camera: cam } : {}), ...seenIn(p) } : undefined;
    const map: PlanMap | undefined = m && str(m.space) && str(m.layer) && num(m.day) ? {
      space: m.space, branch: str(m.branch) ? m.branch : '', layer: m.layer, day: m.day, ms: num(m.ms) ? m.ms : 0, ...seenIn(m), ...(m.coasts === true ? { coasts: true } : {}),
      lands: list(m.lands, (l) => (str(l.id) ? { id: l.id, ...(l.made === true ? { made: true } : {}), ...(str(l.name) ? { name: l.name } : {}), ...(str(l.colour) ? { colour: l.colour } : {}), ...(Array.isArray(l.takes) ? { takes: l.takes.filter(str) } : {}), ...(Array.isArray(l.land) ? { land: l.land.filter(str) } : {}), ...(Array.isArray(l.stars) ? { stars: l.stars.filter(str) } : {}), ...(str(l.like) ? { like: l.like } : {}) } : null)),
      words: list(m.words, (w) => (str(w.id) && spot(w.at) && str(w.text) ? { id: w.id, at: w.at, text: w.text } : null)),
      arrows: list(m.arrows, (a) => (str(a.id) && spot(a.from) && spot(a.bend) && spot(a.to) ? { id: a.id, from: a.from, bend: a.bend, to: a.to, raw: Array.isArray(a.raw) ? a.raw.filter(num) : [] } : null)),
    } : undefined;
    const events = list(n.events, (e) => (str(e.id) && pair(e.from) ? { id: e.id, text: str(e.text) ? e.text : '', from: e.from, ...(pair(e.to) ? { to: e.to } : {}), ...(num(e.row) ? { row: e.row } : {}) } : null));
    return { id: n.id, made, edited: num(n.edited) ? n.edited : made, text: str(n.text) ? n.text : '', ...(place ? { place } : {}), ...(mapTouched(map) ? { map } : {}), ...(events.length ? { events } : {}) };
  });
  const gone = Object.fromEntries(Object.entries(r.gone && typeof r.gone === 'object' ? r.gone : {}).filter((x): x is [string, number] => num(x[1])));
  return { v: 1, notes, gone };
}

// ---------------------------------------------------------------------------------------------------------------------
// Read, found, taken back.

const sameDay = (a: number, b: number): boolean => new Date(a).toDateString() === new Date(b).toDateString();
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** When a note was written, as its small grey line says it: "Today 02:25", "Yesterday 21:40", "12 December 21:40". */
export function writtenAt(ms: number, now: number): string {
  const d = new Date(ms), n = new Date(now), time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (sameDay(ms, now)) return `Today ${time}`;
  const y = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `Yesterday ${time}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === n.getFullYear() ? '' : ` ${d.getFullYear()}`} ${time}`;
}

/** All the words of a note: its own, those on its map, the names it gave, its planned events. */
export const wordsOf = (n: PlanNote): string => [n.text, ...(n.map ? [...n.map.words.map((w) => w.text), ...n.map.lands.map((l) => l.name ?? '')] : []), ...(n.events ?? []).map((e) => e.text)].filter(Boolean).join('\n');
/** Does a note hold what is looked for: every word of it, anywhere (accents and capitals the same)? */
export function noteAnswers(n: PlanNote, words: string): boolean {
  const want = fold(words).split(/\s+/).filter(Boolean);
  if (!want.length) return true;
  const all = fold(wordsOf(n));
  return want.every((w) => all.includes(w));
}
/** A few words of a note around what was looked for, on one line, for the software's own Find. */
export function noteGlimpse(n: PlanNote, words = '', most = 90): string {
  const all = wordsOf(n).replace(/\s+/g, ' ').trim(), first = fold(words).split(/\s+/).find(Boolean) ?? '';
  const i = first ? Math.max(0, fold(all).indexOf(first)) : 0, from = i > most / 2 ? i - Math.floor(most / 3) : 0;
  return `${from ? '…' : ''}${all.slice(from, from + most).trim()}${from + most < all.length ? '…' : ''}`;
}

/** A step that can be taken back: the book as it was, the note it was about, and what kind of change it was. */
export interface PlanStep { book: PlanBook; at: string | null; kind: string; when: number }
export interface PlanLine { past: PlanStep[]; future: PlanStep[] }
export const NO_STEPS: PlanLine = Object.freeze({ past: [], future: [] });
/** Typing with pauses shorter than this (milliseconds) is one step. */
const ONE_GO = 900;
const MOST_STEPS = 500;

/** The line with a step more, or the last one carried on (the same words typed on without a pause). */
export function stepped(line: PlanLine, was: PlanBook, at: string | null, kind: string, now: number): PlanLine {
  const last = line.past[line.past.length - 1];
  if (last && !line.future.length && kind.startsWith('typing') && last.kind === kind && last.at === at && now - last.when < ONE_GO) return { past: [...line.past.slice(0, -1), { ...last, when: now }], future: [] };
  return { past: [...line.past.slice(-MOST_STEPS + 1), { book: was, at, kind, when: now }], future: [] };
}
/** The last thing taken back (or put forward again): the book then, and the note it was about. Null with nothing left. */
export function stepBack(line: PlanLine, now: PlanBook, at: string | null, forward = false): { line: PlanLine; book: PlanBook; at: string | null } | null {
  const from = forward ? line.future : line.past, step = from[from.length - 1];
  if (!step) return null;
  const mirror: PlanStep = { book: now, at: step.at, kind: step.kind, when: 0 }, rest = from.slice(0, -1);
  return { book: step.book, at: step.at ?? at, line: forward ? { past: [...line.past, mirror], future: rest } : { past: rest, future: [...line.future, mirror] } };
}
/**
 * A book taken back, still knowing what came from elsewhere meanwhile (another window's notes), and newer than what was
 * kept: the notes that differ count as changed now, so that no older version wins over them.
 */
export function backTo(book: PlanBook, from: PlanBook, now: number): PlanBook {
  const were = new Map(from.notes.map((n) => [n.id, n])), gone = { ...from.gone };
  const notes = book.notes.map((n) => { const edited = Math.max(now, gone[n.id] ?? 0); delete gone[n.id]; return were.get(n.id) === n ? n : { ...n, edited }; });
  const kept = new Set(notes.map((n) => n.id));
  for (const n of from.notes) if (!kept.has(n.id) && !isBlank(n)) gone[n.id] = Math.max(now, n.edited + 1);
  return { v: 1, notes, gone };
}
/** What another window wrote put into every step too: a step back here never takes back what was written there. */
export function stepsWith(line: PlanLine, before: PlanBook, after: PlanBook): PlanLine {
  const was = new Map(before.notes.map((n) => [n.id, n])), is = new Map(after.notes.map((n) => [n.id, n]));
  const other = new Set([...is.keys(), ...was.keys()].filter((id) => was.get(id) !== is.get(id)));
  if (!other.size) return line;
  const news = after.notes.filter((n) => other.has(n.id));
  const into = (s: PlanStep): PlanStep => {
    const notes = [...s.book.notes.filter((n) => !other.has(n.id)), ...news].sort((x, y) => Number(isBlank(x)) - Number(isBlank(y)) || x.made - y.made);
    return { ...s, book: { ...s.book, notes } };
  };
  return { past: line.past.map(into), future: line.future.map(into) };
}
/** Where two texts part, counted from the end of what differs in the second: where the cursor belongs after a step back. */
export function endOfChange(was: string, is: string): number {
  let i = 0, a = was.length, b = is.length;
  while (i < a && i < b && was[i] === is[i]) i++;
  while (a > i && b > i && was[a - 1] === is[b - 1]) { a--; b--; }
  return b;
}
