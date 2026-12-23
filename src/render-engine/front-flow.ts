// A film, or a playing of History, as its borders are shown (docs/research/borders/PLAN.md, section 12; D9026): what is
// worked out once for all of its pictures, for new work only.
//
//  - The steady flow of a fast film (D9006): how far behind the dates the borders are as each date is shown. A date is
//    then a moment of the screen, and every move is told in seconds of the screen from when its own date is shown: it goes
//    evenly, whatever crowd of quick steps elsewhere holds the dates up meanwhile, and is not hurried afterwards.
//  - The lengths told by hand that are kept: the film's seconds and half of what was told, or what was told when that is
//    longer, whatever sets off meanwhile. What follows on waits for it as it does by the dates (D9004, D9010).
//    (D9028) So is the time on the screen told for an event (D92), against the steps of other events.
import type { Assignment } from '../temporal-engine/engine.ts';
import { type Instant, compare } from '../core-time/index.ts';
import { type Lag, lagOf, FLOWS_ON } from '../domain/border-moves.ts';
import { stretchFor } from './front-field.ts';

/** What is worked out for a film's or a playing's borders on one layer. */
export interface Flow {
  /** The first change that moves; a date's place on the clock is told from it, in seconds. */
  anchor: Instant | null;
  place: (t: Instant) => number;
  /** How far behind the dates the borders are, by the dates' places; none: on the dates. */
  lag: Lag;
  /** The changes whose length, told by hand, is kept (`nameOf`), and how long each is on the screen (seconds). */
  kept: ReadonlyMap<string, number>;
  /** (D9028) Those of them whose event takes a time of its own on the screen. */
  own?: ReadonlyMap<string, Assignment>;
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
  /** (D9028) The seconds of a change whose event takes a time of its own on the screen. */
  own?(a: Assignment): number | undefined;
  /** Seconds of the film from one date to another. */
  secs(a: Instant, b: Instant): number;
  /** The step of the same advance before a change, and the one after it. */
  before(a: Assignment): Assignment | null;
  after(a: Assignment): Assignment | null;
}

/** How long a length told by hand is on the screen: long enough to be seen, and the longer the longer it was told. */
export const toldSeconds = (seconds: number, takes: number): number => Math.max(takes, seconds + takes / 2);

/** What follows on from a kept length sets off when it has come as far as by the dates: after so many seconds. */
export const wantOf = (seconds: number, takes: number, gap: number): number => seconds * Math.min(1, gap / Math.max(1e-9, takes));

/** A kept length told by hand in the row of its advance: its place in the row on the film's clock, how long it takes by the dates, and on the screen. */
export interface Told { name: string; t: Instant; at: number; takes: number; seconds: number }

/** Told lengths in a row of one advance may arrive so many times the film's seconds for a change later than by themselves. */
const LATE_AT_MOST = 1;

/**
 * Which told lengths are kept in a film or a playing: all of them, but the steps of a run told one by one, each until the
 * next at the latest: they go as any run does, each until the next sets off (and the last of them at the run's pace, unless
 * it was told much longer than the steps before it). In rows: those of one advance that may have to wait for each other.
 * (D9028) The steps of one event that takes a time of its own on the screen are such a run too.
 */
export function keptLengths(q: ToldLengths): Told[][] {
  const run = new Set<string>(), rows = new Map<string, Told[]>();
  for (const a of q.told) {
    const own = q.own?.(a), dates = q.secs(a.t, a.end), takes = own === undefined ? dates : Math.max(1e-3, Number.isFinite(dates) ? Math.min(dates, own) : 0), seconds = own ?? toldSeconds(q.seconds, takes);
    if (!Number.isFinite(seconds) || !(takes > 0)) continue;
    const name = nameOf(a), next = q.after(a), prev = q.before(a), inTime = !next || compare(a.end, next.t) <= 0;
    if (own !== undefined) { if (next?.eventId === a.eventId) continue; }
    else if (next?.transition?.byHand && inTime && q.secs(a.t, next.t) < seconds) { run.add(name); continue; }
    else if (prev && inTime && run.has(nameOf(prev)) && takes <= 1.5 * q.secs(prev.t, a.t)) continue;
    // The kept one of its advance that it may still have to wait for.
    let row: Told[] | undefined, by = 0;
    if (rows.size) for (let p = prev, to = a; p && !row; to = p, p = q.before(p)) {
      const d = q.secs(p.t, to.t);
      by += d; row = rows.get(nameOf(p));
      if (!row && !(d <= FLOWS_ON * q.seconds)) break;
    }
    const last = row?.[row.length - 1];
    if (!last || by > last.seconds + LATE_AT_MOST * q.seconds) row = [];
    row!.push({ name, t: a.t, at: row!.length ? last!.at + by : 0, takes, seconds });
    rows.set(name, row!);
  }
  return [...new Set(rows.values())];
}

/**
 * Where many follow each other so quickly that an advance would come far behind the dates, each waiting for the one before,
 * all of its row are shown for the same share of their lengths, none for less than by the dates. `late`: how far behind the
 * borders are as they show a date. Whether any was shortened: the flow is then another.
 */
export function shareOut(rows: readonly Told[][], seconds: number, late: (t: Instant) => number): boolean {
  let any = false;
  for (const row of rows) {
    if (row.length < 2) continue;
    const sets = row.map((x) => x.at + late(x.t)), lengths = (share: number) => row.map((x) => Math.max(x.takes, share * x.seconds));
    const over = (share: number): boolean => {
      let there = -Infinity;
      return lengths(share).some((len, i) => { there = sets[i] + stretchFor(Math.max(0, there - sets[i]) / len) * len; return there - sets[i] - len > LATE_AT_MOST * seconds + 0.02; });
    };
    if (!over(1)) continue;
    let share = 0, hi = 1;
    for (let k = 0; k < 20; k++) { const mid = (share + hi) / 2; if (over(mid)) hi = mid; else share = mid; }
    lengths(share).forEach((len, i) => { if (row[i].seconds - len > 0.01) any = true; row[i].seconds = len; });
  }
  return any;
}
