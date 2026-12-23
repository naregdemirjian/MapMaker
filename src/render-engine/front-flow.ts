// A film, or a playing of History, as its borders are shown (docs/research/borders/PLAN.md, section 12; D9026): what is
// worked out once for all of its pictures, for new work only.
//
//  - The steady flow of a fast film (D9006): how far behind the dates the borders are as each date is shown. A date is
//    then a moment of the screen, and every move is told in seconds of the screen from when its own date is shown: it goes
//    evenly, whatever crowd of quick steps elsewhere holds the dates up meanwhile, and is not hurried afterwards.
//  - The lengths told by hand that are kept: the film's seconds and half of what was told, or what was told when that is
//    longer, whatever sets off meanwhile. What follows on waits for it as it does by the dates (D9004, D9010).
import type { Assignment } from '../temporal-engine/engine.ts';
import { type Instant, compare } from '../core-time/index.ts';
import { type Lag, lagOf, FLOWS_ON } from '../domain/border-moves.ts';

/** What is worked out for a film's or a playing's borders on one layer. */
export interface Flow {
  /** The first change that moves; a date's place on the clock is told from it, in seconds. */
  anchor: Instant | null;
  place: (t: Instant) => number;
  /** How far behind the dates the borders are, by the dates' places; none: on the dates. */
  lag: Lag;
  /** The changes whose length, told by hand, is kept (`nameOf`). */
  kept: ReadonlySet<string>;
  /** In a playing at several speeds: the flow until the last one was chosen, and the place from which this one is. */
  before?: Flow; from?: number;
}

/** A change's gainer: what one record of it moves for. */
export const nameOf = (a: Assignment): string => `${a.effectId}|${a.value ?? ''}`;

/** Whether the borders are anywhere behind the dates. */
export const isBehind = (f: Flow): boolean => f.lag.length > 0 || (!!f.before && isBehind(f.before));

/** How far behind its own place a date is shown (seconds). */
export function lateIn(f: Flow, t: Instant): number {
  const u = f.place(t);
  return f.before && u < f.from! ? lateIn(f.before, t) : lagOf(f.lag, u);
}

/** What the keeping of told lengths asks of the record and of the film. */
export interface ToldLengths {
  /** The changes with a length told by hand that is not to be cut short, in time order, one record for each gainer. */
  told: readonly Assignment[];
  /** The film's seconds for a change. */
  seconds: number;
  /** Seconds of the film from one date to another. */
  secs(a: Instant, b: Instant): number;
  /** The step of the same advance before a change, and the one after it. */
  before(a: Assignment): Assignment | null;
  after(a: Assignment): Assignment | null;
}

/** How long a length told by hand is on the screen: long enough to be seen, and the longer the longer it was told. */
export const toldSeconds = (seconds: number, takes: number): number => Math.max(takes, seconds + takes / 2);

/** A run is never later than this many times the film's seconds for a change when one more told length of it is kept. */
const LATE_AT_MOST = 2;

/**
 * Which told lengths are kept in a film or a playing. All of them, but
 *  - the steps of a run told one by one, each until the next at the latest: they go as any run does, each until the next
 *    sets off (and the last of them at the run's pace, unless it was told much longer than the steps before it);
 *  - those beyond the first few of one advance that follow each other so quickly that it would fall far behind the dates.
 */
export function keptLengths(q: ToldLengths): Set<string> {
  const kept = new Set<string>(), run = new Set<string>(), busy = new Map<string, number>();
  for (const a of q.told) {
    const takes = q.secs(a.t, a.end), len = toldSeconds(q.seconds, takes);
    if (!Number.isFinite(len) || !(takes > 0)) continue;
    const name = nameOf(a), next = q.after(a), prev = q.before(a), inTime = !next || compare(a.end, next.t) <= 0;
    if (next?.transition?.byHand && inTime && q.secs(a.t, next.t) < len) { run.add(name); continue; }
    if (prev && inTime && run.has(nameOf(prev)) && takes <= 1.5 * q.secs(prev.t, a.t)) continue;
    // How late its advance is already as it sets off, by the kept lengths before it (each step waits for the one before).
    let late = 0;
    if (busy.size) for (let p = prev, to = a; p; to = p, p = q.before(p)) {
      const gap = q.secs(p.t, to.t), its = busy.get(nameOf(p));
      if (its !== undefined) { late = Math.max(0, its - gap); break; }
      if (!(gap <= FLOWS_ON * q.seconds)) break;
    }
    if (late > LATE_AT_MOST * q.seconds) continue;
    kept.add(name);
    busy.set(name, late + len);
  }
  return kept;
}
