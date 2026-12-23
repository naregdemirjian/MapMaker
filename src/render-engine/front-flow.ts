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
  /** (D9030) For a change told longer than it takes by itself. Null: told shorter (it takes what was told). */
  least?(a: Assignment): Least | null;
}
/** (D9030) The seconds a change told longer would take with nothing told (`alone`; `step`: were it to wait for no other), the most that any other takes so that sets off with it for the same taker (`beside`; those changes are named by `with`), and by how many it was told longer. */
export interface Least { alone: number; step: number; beside: number; longer: number; with: string }

/** How long a length told by hand is on the screen: long enough to be seen, and the longer the longer it was told. */
export const toldSeconds = (seconds: number, takes: number): number => Math.max(takes, seconds + takes / 2);

/** What follows on from a kept length sets off when it has come as far as by the dates: after so many seconds. */
export const wantOf = (seconds: number, takes: number, gap: number): number => seconds * Math.min(1, gap / Math.max(1e-9, takes));

/** A kept length told by hand in the row of its advance: its place in the row on the film's clock, how long it takes by the dates, and on the screen; `least`: never less than this (D9030); `own`: its event's own time on the screen; `low`: of one told longer than by itself. */
export interface Told { name: string; t: Instant; at: number; takes: number; seconds: number; least: number; own?: true; low?: Least }

/** Told lengths in a row of one advance may arrive so many times the film's seconds for a change later than by themselves. */
const LATE_AT_MOST = 1;

/**
 * Which told lengths are kept in a film or a playing: all of them, but the steps of a run told one by one, each until the
 * next at the latest: they go as any run does, each until the next sets off (and the last of them at the run's pace, unless
 * it was told much longer than the steps before it). In rows: those of one advance that may have to wait for each other.
 * (D9028) The steps of one event that takes a time of its own on the screen are such a run too.
 * (D9030) One told longer than by itself is never shown for less than with nothing told, nor there before others that set off
 * with it for the same taker and were told nothing, or less: half of what was told comes on top of the longest any of them
 * takes with nothing told. A step of such a run is kept after all where the run would not leave it as long.
 */
export function keptLengths(q: ToldLengths): Told[][] {
  const lows = new Map(q.told.map((a) => [a, (q.own?.(a) === undefined && q.least?.(a)) || null] as const)), apart = new Set<string>();
  for (let k = 0; ; k++) {
    const rows = rowsOf(q, lows, apart), its = new Set(rows.flatMap((row) => row.map((x) => x.name))), had = apart.size;
    // (One that would go as a step of a run while one told no more than it, that sets off with it, is kept: it would be there first.)
    for (const [a, low] of lows) if (low && !its.has(nameOf(a)) && [...lows].some(([b, l]) => l?.with === low.with && l.longer <= low.longer && its.has(nameOf(b)))) apart.add(nameOf(a));
    if (apart.size === had || k > 6) return rows;
  }
}
function rowsOf(q: ToldLengths, lows: ReadonlyMap<Assignment, Least | null>, apart: ReadonlySet<string>): Told[][] {
  const run = new Set<string>(), rows = new Map<string, Told[]>();
  for (const a of q.told) {
    const own = q.own?.(a), dates = q.secs(a.t, a.end), takes = own === undefined ? dates : Math.max(1e-3, Number.isFinite(dates) ? Math.min(dates, own) : 0);
    const low = lows.get(a) ?? null, least = low ? Math.max(low.alone, low.beside) : 0;
    const seconds = own ?? Math.max(toldSeconds(q.seconds, takes), low ? least + low.longer / 2 : 0);
    if (!Number.isFinite(seconds) || !(takes > 0)) continue;
    const name = nameOf(a), next = q.after(a), prev = q.before(a), inTime = !next || compare(a.end, next.t) <= 0, asRun = !apart.has(name) && (!low || low.beside <= low.step + 0.02);
    if (own !== undefined) { if (next?.eventId === a.eventId) continue; }
    else if (asRun && next?.transition?.byHand && inTime && q.secs(a.t, next.t) < seconds) { run.add(name); continue; }
    else if (asRun && prev && inTime && run.has(nameOf(prev)) && takes <= 1.5 * q.secs(prev.t, a.t)) continue;
    // The kept one of its advance that it may still have to wait for.
    let row: Told[] | undefined, by = 0;
    if (rows.size) for (let p = prev, to = a; p && !row; to = p, p = q.before(p)) {
      const d = q.secs(p.t, to.t);
      by += d; row = rows.get(nameOf(p));
      if (!row && !(d <= FLOWS_ON * q.seconds)) break;
    }
    const last = row?.[row.length - 1];
    if (!last || by > last.seconds + LATE_AT_MOST * q.seconds) row = [];
    row!.push({ name, t: a.t, at: row!.length ? last!.at + by : 0, takes, seconds, least, ...(own === undefined ? {} : { own: true as const }), ...(low ? { low } : {}) });
    rows.set(name, row!);
  }
  return [...new Set(rows.values())];
}

/**
 * Where many follow each other so quickly that an advance would come far behind the dates, each waiting for the one before,
 * all of its row are shown for the same share of their lengths, none for less than by the dates, nor (D9030) than its
 * `least`. `late`: how far behind the borders are as they show a date. Whether any was shortened: the flow is then another.
 * (D9030) An event's own time on the screen is never shared: what follows on waits for the whole of it.
 */
export function shareOut(rows: readonly Told[][], seconds: number, late: (t: Instant) => number): boolean {
  let any = false;
  for (const row of rows) {
    if (row.length < 2 || row.every((x) => x.own)) continue;
    const sets = row.map((x) => x.at + late(x.t)), lengths = (share: number) => row.map((x) => (x.own ? x.seconds : Math.max(x.takes, x.least, share * x.seconds)));
    /** How much later than by itself each arrives. */
    const lates = (share: number): number[] => {
      let there = -Infinity;
      return lengths(share).map((len, i) => { there = sets[i] + stretchFor(Math.max(0, there - sets[i]) / len, row[i].own) * len; return there - sets[i] - len; });
    };
    // (Later than that only where even the shortest of them would be.)
    const most = lates(0).map((x) => Math.max(LATE_AT_MOST * seconds, x) + 0.02), over = (share: number): boolean => lates(share).some((x, i) => x > most[i]);
    if (!over(1)) continue;
    let share = 0, hi = 1;
    for (let k = 0; k < 20; k++) { const mid = (share + hi) / 2; if (over(mid)) hi = mid; else share = mid; }
    lengths(share).forEach((len, i) => { if (row[i].seconds - len > 0.01) any = true; row[i].seconds = len; });
  }
  return any;
}

/** (D9030) Of those told longer that set off together for one taker, none told more is shown for less than one told less, also where the row of the one had to share and that of the other had not. Whether any was longer for it. */
export function inOrder(rows: readonly Told[][]): boolean {
  const together = new Map<string, Told[]>();
  let any = false;
  for (const row of rows) for (const x of row) if (x.low) { const its = together.get(x.low.with); if (its) its.push(x); else together.set(x.low.with, [x]); }
  for (const its of together.values()) if (its.length > 1) for (const x of its) {
    const most = Math.max(...its.map((y) => (y.low!.longer <= x.low!.longer ? y.seconds : 0)));
    if (most > x.seconds + 0.01) { x.seconds = x.least = most; any = true; }
  }
  return any;
}
