// The planner of border moves (docs/research/borders/PLAN.md, section 4, points 1 and 2; D9002). A change's move
// sets off on the change's date. This file says when it arrives, from the changes around it, so that a move has
// arrived when a change that follows on from it sets off. Pure: it asks the record through a small interface and
// knows no screen; the engine (recorded stages) and the renderer (a film's "Animate every change") call it.
//
// B follows on from A when B is later and
//   (a) another owner's change takes some of the land A takes, or
//   (b) B gives the same owner land that touches A's: the next step of the same advance.
// A change elsewhere does not count. Two changes at the same instant do not follow on from one another.
import { type Instant, compare } from '../core-time/index.ts';

/**
 * Whether what was made before the planner takes its timing by itself: films without a word of their own on it,
 * and changes recorded as moving without one. Decided by the user (22 December 2026, "Only new work"): no. They are
 * drawn by the routine of before, exactly, and a film can be switched over by hand. Settled, not a default to flip:
 * whatever lacks the field or the marker is old. `inTurn` below is the one place that asks the question; every later
 * step of the overhaul asks it there too, so old work stays as it is.
 */
export const KEPT_TAKE_THE_NEW_TIMING = false;

/** Whether a film (`ShotTransitions.inTurn`) or a recorded change (`TransitionSpec.inTurn`) is timed by the planner. */
export function inTurn(own: boolean | undefined | null): boolean {
  return own ?? KEPT_TAKE_THE_NEW_TIMING;
}

/** A change recorded from now on says so itself (the marker `inTurn`), whatever is decided for what was made before. */
export function recordedNow<T extends { inTurn?: boolean }>(spec: T): T {
  return { ...spec, inTurn: true };
}

/**
 * The switch "A length I set is never cut short" (plan, section 7; D9004). On: a length set by hand is part of the
 * history and is kept exactly; a later change on its land is drawn over it, and the next step of its advance waits.
 * Off: the move is sped up to have arrived when the change that follows on from it sets off (still no jump). A
 * change's own word (`TransitionSpec.keep`) wins; without one the project's (`WorldSettings.borderMoves.keepLengths`
 * of the map); without either: on.
 */
export function keepsLength(own: boolean | undefined | null, project: boolean | undefined | null): boolean {
  return own ?? project ?? true;
}

/** A later change of a parcel, as the planner needs it. */
export interface LaterChange { t: Instant; value: string | null }

/** What the planner asks of the record and the land. */
export interface MoveRecord<C extends LaterChange = LaterChange> {
  /** The changes of a parcel (its own, and those of the parcels it was cut from) later than `after`, earliest first. */
  laterOn(face: number, after: Instant): Iterable<C>;
  /** The parcels across a parcel's edges. */
  beside(face: number): Iterable<number>;
  /** Who held a parcel just before one of its changes. */
  heldBefore(face: number, change: C): string | null;
}

const same = (a: string | null, b: string | null): boolean => (a ?? '') === (b ?? '');

/**
 * When the first change that follows on from a change sets off; null when none does. `faces`: the parcels the
 * change gives to `value` at `t` that were another's before (the land of its move).
 */
export function nextFollowing<C extends LaterChange>(rec: MoveRecord<C>, faces: readonly number[], t: Instant, value: string | null): Instant | null {
  let best: Instant | null = null;
  const sooner = (x: Instant): boolean => !best || compare(x, best) < 0;
  const own = new Set(faces);
  // (a) Another owner takes some of this land. (The same owner recorded over it again counts too: the later
  //     record is drawn in place of this move there, so the move must have arrived, or the land would turn back.)
  for (const f of faces) for (const c of rec.laterOn(f, t)) {
    if (!sooner(c.t)) break;
    best = c.t; break;
  }
  // (b) The same owner goes on: land beside this land comes to it (land it held already is no step).
  const seen = new Set<number>();
  for (const f of faces) for (const n of rec.beside(f)) {
    if (own.has(n) || seen.has(n)) continue;
    seen.add(n);
    for (const c of rec.laterOn(n, t)) {
      if (!sooner(c.t)) break;
      if (same(c.value, value) && !same(rec.heldBefore(n, c), value)) { best = c.t; break; }
    }
  }
  return best;
}

/**
 * When a stage arrives: a change recorded as moving, with no length of its own, in an event that lasts. It lasts
 * until the next step of its advance (the change that follows on from it), the last until the event ends. In an
 * event without an end it does not move (null), as before: such an event is a moment, not a stretch of time.
 */
export function stageArrival(eventEnd: Instant | null, next: Instant | null): Instant | null {
  if (!eventEnd) return null;
  if (!next) return eventEnd;
  return compare(next, eventEnd) < 0 ? next : eventEnd;
}

/** A frame's place on a film's clock, as a move sees it. All in seconds of film. */
export interface FilmClock {
  /** Since the frame that shows the day the move sets off (negative: still to come). */
  since: number;
  /** The same for the change that follows on from it; null: none follows. Beyond the film's end: -Infinity. */
  sinceNext: number | null;
  /** From this frame to the film's last frame; undefined: the film has no end to mind (a preview that loops). */
  toEnd?: number;
}

/** A frame within this of a move's setting off shows it setting off (a frame exactly on the date must not show it done). */
const ON_THE_DATE = 1e-3;

/**
 * How long a move takes in a film that gives each change `seconds`: that long, never longer than until the change
 * that follows on from it sets off, never longer than until the film's last frame. The same from every frame of
 * the film, so any frame can be worked out by itself.
 */
export function filmLength(seconds: number, c: FilmClock): number {
  let len = Math.max(0, seconds);
  if (c.sinceNext !== null) len = Math.min(len, c.since - c.sinceNext);
  if (c.toEnd !== undefined) len = Math.min(len, c.since + c.toEnd);
  return Math.max(0, len);
}

/**
 * How far a move has come at a frame of such a film: 0 as it sets off, 1 when it has arrived; below 0: not yet;
 * 1 and above: over (a move with no time at all is over as it sets off).
 */
export function filmProgress(seconds: number, c: FilmClock): number {
  let since = c.since;
  if (!(since >= -ON_THE_DATE)) return -1;
  if (since < 0) since = 0;
  const len = filmLength(seconds, { ...c, since: Math.max(c.since, since) });
  if (!(len > 0)) return 1;
  return since / len;
}
