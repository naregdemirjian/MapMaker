// How a film stands at its start and at its end (docs/research/borders/PLAN.md, section 9 step 6; D9008). A film made for
// the user shows the borders standing for a moment before its first change, gives its last change its whole time, and
// rests a moment on the finished map. Said in seconds of film, never as a share of its years: the shot's dates (its
// time keys) fill what is between, so From, To, the pacing and the length are chosen as ever. Pure: no screen.
// What the software works out itself is worked out in film-moves.ts.

/** Seconds of film a shot stands on its first date before it moves on, and on its last date at its end. */
export interface Standing {
  before: number;
  after: number;
  /** Which of the two the software works out, from the history as it stands. Absent: both are set by hand. */
  auto?: 'both' | 'before' | 'after';
  /** (Only on the trial films the software measures by, film-moves.ts; never kept.) Not cut down, however little is left for the dates. */
  uncut?: boolean;
}
/** The same in whole frames. */
export interface StandingFrames { before: number; after: number }

/** The borders stand at least this long before a film's first change (seconds). */
export const STAND_BEFORE = 1;
/** The finished map is shown at least this long at a film's end (seconds). */
export const REST_AFTER = 1;
/** How fast the date still goes while a film stands, at most: a second of story (in milliseconds) a second. (Not quite still: every frame has a moment of its own, and a change on the first date sets off exactly when the film has stood.) */
export const STANDS_AT = 1000;
/** At least this share of a film is left for its dates, however long it is told to stand. */
export const FOR_THE_DATES = 0.25;

/** A film's standing in whole frames, cut down alike when the film is too short for it; null: it does not stand. */
export function standingFrames(s: Standing, fps: number, frames: number): StandingFrames | null {
  const n = frames - 1, unit = (v: number) => (Number.isFinite(v) && v > 0 ? v * fps : 0);
  let before = unit(s.before), after = unit(s.after);
  const most = s.uncut ? Infinity : Math.max(0, n * (1 - FOR_THE_DATES)), sum = before + after;
  if (sum > most) { before *= most / sum; after *= most / sum; }
  // (To the nearest frame; a hair over a whole number of frames is that number.)
  before = Math.floor(before + 1e-6); after = Math.floor(after + 1e-6);
  return (before || after) && n - before - after >= 1 ? { before, after } : null;
}

/** Where in a film's dates its first change sets off and its last thing happens (shares of the dates' time, 0 to 1), and how long after that the borders are at rest (seconds). */
export interface FilmChanges { first: number; last: number; settles: number }

/** How long a film must stand whose dates take `seconds` on screen (null: nothing changes in it). What the dates themselves leave at either end counts. */
export function standingNeeded(seconds: number, c: FilmChanges | null): { before: number; after: number } {
  if (!c) return { before: 0, after: 0 };
  return { before: Math.max(0, STAND_BEFORE - c.first * seconds), after: Math.max(0, c.settles + REST_AFTER - (1 - c.last) * seconds) };
}

/**
 * How long the dates of a film may take so that they and the standing fill `total` seconds. `by`: what is set by hand
 * (the rest is worked out). The dates always keep `FOR_THE_DATES` of the film.
 */
export function datesWithin(total: number, c: FilmChanges | null, by: { before?: number; after?: number } = {}): number {
  const stands = (d: number) => { const n = standingNeeded(d, c); return (by.before ?? n.before) + (by.after ?? n.after); };
  let lo = total * FOR_THE_DATES, hi = total;
  if (lo + stands(lo) >= total) return lo;
  // (The longer the dates take, the less must be stood; never as much less as they take longer: one answer.)
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (mid + stands(mid) > total) hi = mid; else lo = mid; }
  return lo;
}
