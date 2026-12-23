// The planner of border moves (docs/research/borders/PLAN.md, section 4, points 1 and 2; D9002). A change's move
// sets off on the change's date. This file says when it arrives, from the changes around it, so that a move has
// arrived when a change that follows on from it sets off. Pure: it asks the record through a small interface and
// knows no screen; the engine (recorded stages) and the renderer (a film's "Animate every change") call it.
//
// B follows on from A when B is later and
//   (a) another owner's change takes some of the land A takes, or
//   (b) B gives the same owner land that touches A's: the next step of the same advance.
// A change elsewhere does not count. Two changes at the same instant do not follow on from one another.
import { type Instant, compare, diffMs, addMs } from '../core-time/index.ts';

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

/** A later change of a parcel, as the planner needs it (`effectId`: the change of the record it is part of). */
export interface LaterChange { t: Instant; value: string | null; effectId?: string }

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
 * (D9006) The next step of the same advance, when it is also the first change to follow on: the same owner gains
 * land beside this land before anybody takes any of it. A run of steps is a chain of these. Null: none, or another
 * owner's change (or its own owner's on the same land) comes first or at the same moment. (D9012: but for land the very
 * same change gives back, as each step of the generated border shifts does.)
 */
export function nextStep<C extends LaterChange>(rec: MoveRecord<C>, faces: readonly number[], t: Instant, value: string | null): C | null {
  const own = new Set(faces), seen = new Set<number>();
  let best: C | null = null;
  for (const f of faces) for (const n of rec.beside(f)) {
    if (own.has(n) || seen.has(n)) continue;
    seen.add(n);
    for (const c of rec.laterOn(n, t)) {
      if (best && compare(c.t, best.t) >= 0) break;
      if (same(c.value, value) && !same(rec.heldBefore(n, c), value)) { best = c; break; }
    }
  }
  if (best) for (const f of faces) for (const c of rec.laterOn(f, t)) {
    const after = compare(c.t, best.t);
    if (after > 0) break;
    if (after < 0 || c.effectId === undefined || c.effectId !== best.effectId) return null;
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

// ---- (D9006) pace: a run of steps keeps a steady pace; fast films in one flow

/** A step in a film lasts until the next step of its advance when that sets off within this many times the film's seconds for a change; beyond that the advance rests, and each step is shown by itself. */
export const FLOWS_ON = 2.5;

/** How a move eases, as a part of a run: it sets off gently only at the run's start, and comes to rest only at its end. */
export type PacedEase = 'linear' | 'smooth' | 'in' | 'out' | 'setOff' | 'arrive';
/** The share of a step's time over which a run gathers speed at its start, and loses it at its end. */
export const RAMP = 0.3;
/** How much faster than its mean a step with such a ramp goes when at speed. */
export const AT_SPEED = 1 / (1 - RAMP / 2);

/**
 * The easing of a step of a run: `before`, a step of the same advance arrives just as it sets off; `after`, the next
 * sets off just as it arrives. Only a move that eases in and out by itself ('smooth') is evened; any other is as set.
 */
export function pacedEase(own: PacedEase | undefined, before: boolean, after: boolean): PacedEase {
  const e = own ?? 'linear';
  if (e !== 'smooth' || (!before && !after)) return e;
  return before && after ? 'linear' : after ? 'setOff' : 'arrive';
}

/** The two eases of a run's ends: speed gathered over the first part of the time, then kept; and its mirror. */
export function easeSetOff(x: number): number { return x < RAMP ? (AT_SPEED * x * x) / (2 * RAMP) : AT_SPEED * (x - RAMP / 2); }
export function easeArrive(x: number): number { return 1 - easeSetOff(1 - x); }
export function uneaseSetOff(y: number): number { const knee = (AT_SPEED * RAMP) / 2; return y < knee ? Math.sqrt((2 * RAMP * y) / AT_SPEED) : y / AT_SPEED + RAMP / 2; }
export function uneaseArrive(y: number): number { return 1 - uneaseSetOff(1 - y); }

/**
 * How long the last step of a run takes in a film, so that it keeps the run's pace: its land at the rate the step
 * before took its own (`rate`: land a second), a little longer for coming to rest; between a third of the film's
 * seconds for a change and twice them.
 */
export function lastStepSeconds(seconds: number, land: number, rate: number): number {
  if (!(rate > 0) || !(land > 0)) return seconds;
  return Math.min(2 * seconds, Math.max(seconds / 3, (land / rate) * AT_SPEED));
}

/** Steps that take less than this (seconds of film) are too quick for the eye. */
export const TOO_FAST = 0.3;
/** A fast film's steady flow is never further behind the dates than this (seconds of film). */
export const BEHIND_AT_MOST = 1.5;
/** How fast the flow catches up with the dates when the steps are over: this much of what it is behind, each second of story shown. */
const CATCH_UP = 0.5;

/** A move too quick for the eye: where its date falls on a film's clock (seconds), and how long it has on the dates. */
export interface FastMove { at: number; len: number }
/** How far behind the dates a film's flow is, at places of the clock the borders are shown by: [place, seconds behind], in order. */
export type Lag = Array<[number, number]>;

/** Set-offs and arrivals closer together than this (seconds of the film) are one: the film's clock cannot tell them apart well. */
const ONE_PLACE = 1e-4;

/** Crowds of quick steps that share what the flow may fall behind: the stretches `i0` to `i1`, how far behind it is as they begin, and the time each of their steps is shown for at least. */
interface Crowd { i0: number; i1: number; from: number; level: number }

/**
 * (Plan 4.7) The steady flow of a fast film. Where steps come too quick for the eye, the borders are shown through
 * a clock that falls behind the film's own through each crowd of quick steps, so that each takes about half
 * the film's seconds for a change, never more than `BEHIND_AT_MOST` behind; when the crowd is over it catches up, and
 * it has caught up by the film's last frame (`end`, on the same clock; absent: no end to mind). Everything that moves
 * is shown through the same clock, so no move overtakes another: what holds on the dates holds in the flow.
 * (D9008) Where there is not time enough for all, the quickest get theirs first and all of a crowd are shown for as
 * long as one another: a step of a day among steps of a year is seen as well as they are (it had its share by its date
 * alone: a frame, or none). Crowds that follow so close that the second begins behind share alike.
 */
export function flowLag(fast: readonly FastMove[], seconds: number, end = Infinity, from?: { at: number; lag: number }): Lag {
  // (D9022: `from`, how far behind it is as a playing goes on at another speed, or after a pause, and the place shown then: from there on.)
  const start = from ?? null;
  const moves = fast.filter((m) => Number.isFinite(m.at) && m.len >= ONE_PLACE && (!start || m.at + m.len > start.at + ONE_PLACE)), out: Lag = [];
  if (!moves.length) return start && start.lag > 0 ? [[start.at, start.lag], [start.at + start.lag / CATCH_UP, 0]] : out;
  const want = Math.max(TOO_FAST, seconds / 2);
  // The places where a quick step sets off or is over; of each stretch between two of them, how long the quickest step on it has on the dates (Infinity: none is).
  const at: number[] = [];
  const sets = (m: FastMove) => (start ? Math.max(m.at, start.at) : m.at);
  for (const x of moves.flatMap((m) => [sets(m), m.at + m.len]).sort((x, y) => x - y)) if (!at.length || x - at[at.length - 1]! >= ONE_PLACE) at.push(x);
  const placeOf = (x: number) => { let lo = 0, hi = at.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (at[mid]! <= x) lo = mid; else hi = mid - 1; } return lo; };
  const has = new Array<number>(at.length - 1).fill(Infinity), free = at.map((_, i) => i);
  const nextFree = (i: number): number => { let j = i; while (free[j] !== j) j = free[j] = free[free[j]!]!; return j; };
  for (const m of [...moves].sort((x, y) => x.len - y.len)) {
    const to = placeOf(m.at + m.len);
    for (let i = nextFree(placeOf(sets(m))); i < to; i = nextFree(i)) { has[i] = m.len; free[i] = i + 1; }
  }
  /** How far behind it may be at a place: it must have caught up at the end. */
  const room = (x: number) => Math.max(0, Math.min(BEHIND_AT_MOST, CATCH_UP * (end - x)));
  /** Through some stretches with every step shown for so long: how far behind it is after each; null: more than it may. */
  const through = (c: Crowd, level: number, each?: (i: number, lag: number) => void): number | null => {
    let lag = c.from;
    for (let i = c.i0; i < c.i1; i++) {
      const d = at[i + 1]! - at[i]!, more = d * Math.max(0, level / has[i]! - 1), most = room(at[i + 1]!);
      if (more > 0 && lag + more > most + 1e-9) return null;
      lag = has[i] === Infinity ? Math.max(0, lag - CATCH_UP * d) : Math.min(lag + more, most);
      each?.(i, lag);
    }
    return lag;
  };
  const levelled = (c: Crowd): Crowd => {
    if (through(c, want) !== null) return { ...c, level: want };
    let lo = 0, hi = want;
    for (let k = 0; k < 36; k++) { const mid = (lo + hi) / 2; if (through(c, mid) !== null) lo = mid; else hi = mid; }
    return { ...c, level: lo };
  };
  const crowds: Crowd[] = [];
  for (let i = 0; i < has.length;) {
    if (has[i] === Infinity) { i++; continue; }
    const i0 = i;
    while (i < has.length && has[i] !== Infinity) i++;
    const fromLast = (c: Crowd | undefined) => (c ? Math.max(0, through(c, c.level)! - CATCH_UP * (at[i0]! - at[c.i1]!)) : start ? Math.max(0, start.lag - CATCH_UP * (at[i0]! - start.at)) : 0);
    let c = levelled({ i0, i1: i, from: fromLast(crowds[crowds.length - 1]), level: 0 });
    // (Still behind from the crowd before, which had more: the two share.)
    while (c.from > 0 && crowds.length && c.level < crowds[crowds.length - 1]!.level - 1e-6) { const last = crowds.pop()!; c = levelled({ i0: last.i0, i1: c.i1, from: last.from, level: 0 }); }
    crowds.push(c);
  }
  let last: [number, number] | null = null;
  const put = (x: number, lag: number) => {
    // (Caught up on the way.)
    if (last && last[1] > 0 && lag === 0 && x - last[0] > last[1] / CATCH_UP) out.push([last[0] + last[1] / CATCH_UP, 0]);
    out.push((last = [x, lag]));
  };
  if (start) put(start.at, start.lag);
  for (const c of crowds) { put(at[c.i0]!, c.from); through(c, c.level, (i, lag) => put(at[i + 1]!, lag)); }
  if (last && last[1] > 0) out.push([last[0] + last[1] / CATCH_UP, 0]);
  return out;
}

/** How far behind the flow is at a place of the film's own clock (seconds). */
export function lagAt(lag: Lag, x: number): number {
  if (!lag.length || x <= lag[0][0] + lag[0][1]) return lag.length ? lag[0][1] : 0;
  for (let i = 0; i + 1 < lag.length; i++) {
    const [u0, l0] = lag[i], [u1, l1] = lag[i + 1], x0 = u0 + l0, x1 = u1 + l1;
    if (x > x1) continue;
    if (!(x1 > x0)) return l1;
    return l0 + ((l1 - l0) * (x - x0)) / (x1 - x0);
  }
  return 0;
}

/** Whether a film (`ShotTransitions.fast`) shows steps too quick for the eye in one steady flow (the default), or each exactly on its date. */
export function inFlow(fast: 'flow' | 'dates' | undefined | null): boolean {
  return fast !== 'dates';
}

// ---- (D9022) History played at one speed and then at another, or stopped for a moment and played on

/** A stretch of playing at one speed: from this date on, so many years of story a second. `stood`: for so many seconds the clock ran on there first while the date stood (Play had been stopped; what was under way went on). `was`: what was on its way as it began, by the move. */
export interface PlayStretch { t: Instant; rate: number; stood?: number; was?: ReadonlyMap<string, SoFar> }
/** How far a move is seen to have come (`p`), and its own count of it (`raw`: 1 when its own time is over; one that waits behind a longer move goes on to more). */
export interface SoFar { p: number; raw: number }

const YEAR_MS = 365.2425 * 86_400_000;
const msASecond = (g: PlayStretch): number => Math.max(1e-9, g.rate) * YEAR_MS;

/** Seconds of playing from the beginning to a date: as it comes (a pause on that very date is still to come), or, `after`, when it goes on from there. The last stretch runs on. */
export function playedTo(segs: readonly PlayStretch[], x: Instant, after = false): number {
  let sum = 0;
  for (let i = 0; i < segs.length; i++) {
    const a = segs[i]!, b = segs[i + 1], c = compare(x, a.t);
    if (i && (after ? c < 0 : c <= 0)) break;
    sum += (i ? a.stood ?? 0 : 0) + diffMs(a.t, b && compare(x, b.t) > 0 ? b.t : x) / msASecond(a);
  }
  return sum;
}
/** The date so many seconds of playing after the beginning. */
export function playedAt(segs: readonly PlayStretch[], seconds: number): Instant {
  let left = seconds;
  for (let i = 0; i < segs.length; i++) {
    const a = segs[i]!, b = segs[i + 1], per = msASecond(a);
    if (i && (left -= a.stood ?? 0) <= 0) return a.t;
    const len = b ? diffMs(a.t, b.t) / per : Infinity;
    if (left <= len) return addMs(a.t, Math.round(left * per));
    left -= len;
  }
  return segs[0]!.t;
}
/**
 * How far a move is seen to have come that takes `k` times its own time, at its count `raw`. One that waits behind a longer
 * move waits for another time once the speed is changed, or Play was stopped (what goes by the dates stood still): it goes on from
 * where it was seen then, and arrives when the new wait is over.
 */
export function waitsOn(was: SoFar | undefined, raw: number, k: number): number {
  if (!was || Math.abs(was.raw / k - was.p) < 1e-4) return raw / k;
  if (raw >= k) return Math.max(1, raw / k);
  return raw <= was.raw ? was.p : was.p + ((1 - was.p) * (raw - was.raw)) / (k - was.raw);
}
/** The stretch in which a change sets off (one on the very date on which the next begins: before that). */
const stretchAt = (segs: readonly PlayStretch[], t: Instant): number => { let i = segs.length - 1; while (i > 0 && compare(segs[i]!.t, t) >= 0) i--; return i; };
/** Seconds from one date to another at the speed at which the first was played. */
export function secondsAsPlayed(segs: readonly PlayStretch[], a: Instant, b: Instant): number { return diffMs(a, b) / msASecond(segs[stretchAt(segs, a)]!); }

/**
 * How far a move has come at a date (`extra`: so many seconds later, the date standing), and the seconds since it set off
 * (`at` null: those it takes in all). It keeps the pace it set off with, `seconds` for all of it or until what follows on from
 * it (`next`) sets off, whatever speed is chosen on its way, and goes faster only where the next one comes sooner now: nothing
 * under way jumps, and nothing that has arrived sets off again. Past its end it goes on counting.
 * `told`: when it arrives by the history, for a move told a length of its own that was too short to be seen at the speed it set
 * off at (so it takes longer on the screen): slowed down or stopped on its way, it goes no further than the history has it.
 */
export function playedThrough(segs: readonly PlayStretch[], seconds: number, t: Instant, next: Instant | null, at: Instant | null, extra = 0, told?: Instant): { progress: number; seconds: number } {
  if (at && compare(at, t) < 0) return { progress: diffMs(t, at) / msASecond(segs[stretchAt(segs, t)]!) >= -ON_THE_DATE ? 0 : -1, seconds: 0 };
  const first = stretchAt(segs, t), len = Math.max(1e-6, Math.min(seconds, next ? diffMs(t, next) / msASecond(segs[first]!) : Infinity));
  let p = 0, took = 0, from = t;
  for (let i = first; ; i++) {
    const per = msASecond(segs[i]!), then = segs[i + 1], here = !then || (!!at && compare(at, then.t) <= 0), to = here ? at : then.t;
    // What is left of its way: at its own pace, or by the time the next one sets off.
    let rest = p < 1 ? Math.min((1 - p) * len, next ? diffMs(from, next) / per : Infinity) : 0;
    if (p < 1 && !(rest > 1e-9)) { p = 1; rest = 0; }
    const pace = p < 1 ? (1 - p) / rest : 1 / len, on = to ? diffMs(from, to) / per : Infinity, stands = here ? extra : then!.stood ?? 0;
    if (!at && on + stands >= rest) return { progress: 1, seconds: took + rest };
    const has = told && compare(to!, told) < 0 ? diffMs(t, to!) / diffMs(t, told) : Infinity;
    p = i === first ? p + pace * on : Math.min(p + pace * on, Math.max(p, has));
    if (stands > 0) p = Math.min(p + pace * stands, Math.max(p, has));
    took += on + stands;
    if (here) return { progress: p, seconds: took };
    from = to!;
  }
}
