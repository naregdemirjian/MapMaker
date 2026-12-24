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
import { type Lag, lagOf, FLOWS_ON, TOO_FAST } from '../domain/border-moves.ts';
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
  /** (D9028) Those of them whose event takes a time of its own on the screen, and (D9030) those that wait for such a one. */
  own?: ReadonlyMap<string, Assignment>;
  /** (D9030) The changes that wait until an event's own time on the screen is over where they go. */
  waits?: ReadonlyMap<string, Wait>;
  /** In a playing at several speeds: the flow until the last one was chosen, and the place from which this one is. */
  before?: Flow; from?: number;
}

/** A change's gainer: what one record of it moves for. */
export const nameOf = (a: Assignment): string => `${a.effectId}|${a.value ?? ''}`;

/** The changes of a layer by their owners, in time order: once for each list of them (a history changed has a new one). */
const byOwner = new WeakMap<readonly Assignment[], Map<string, Assignment[]>>();
/** (D9031) Whether the owner of a change takes other land after it, as long as `during` holds (`takes`: a change gives its owner any at all). */
export function takesElsewhere(changes: readonly Assignment[], a: Assignment, during: (c: Assignment) => boolean, takes: (c: Assignment) => boolean): boolean {
  let lists = byOwner.get(changes);
  if (!lists) {
    byOwner.set(changes, (lists = new Map()));
    for (const c of changes) { const its = lists.get(c.value ?? ''); if (its) its.push(c); else lists.set(c.value ?? '', [c]); }
  }
  const its = lists.get(a.value ?? '') ?? [];
  let i = 0;
  for (let hi = its.length; i < hi; ) { const mid = (i + hi) >> 1; if (compare(its[mid]!.t, a.t) > 0) hi = mid; else i = mid + 1; }
  for (; i < its.length && during(its[i]!); i++) if (takes(its[i]!)) return true;
  return false;
}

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
/**
 * (D9030) The seconds a change told longer would take with nothing told (`step`: without what it waits for another, which comes on top by itself),
 * the most that any other takes, all its waiting too, that sets off with it for the same taker (`beside`; those changes are named by `with`), and by
 * how many it was told longer.
 */
export interface Least { step: number; beside: number; longer: number; with: string }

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
 * takes with nothing told. A step of such a run is kept after all where the run would not leave it as long. (`apart`: those
 * found so; asked again as the flow is found more closely, they stay so.)
 */
export function keptLengths(q: ToldLengths, apart = new Set<string>()): Told[][] {
  const lows = new Map(q.told.map((a) => [a, (q.own?.(a) === undefined && q.least?.(a)) || null] as const));
  for (const [a, low] of lows) if (low && low.beside > low.step + 0.02) apart.add(nameOf(a));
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
    const low = lows.get(a) ?? null, least = low ? Math.max(low.step, low.beside) : 0;
    const seconds = own ?? Math.max(toldSeconds(q.seconds, takes), low ? least + low.longer / 2 : 0);
    if (!Number.isFinite(seconds) || !(takes > 0)) continue;
    const name = nameOf(a), next = q.after(a), prev = q.before(a), inTime = !next || compare(a.end, next.t) <= 0, asRun = !apart.has(name);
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
 * (D9030) An event's own time on the screen is never shared. What comes before it in the row shares by itself; what comes after
 * it waits for the whole of it, and shares from then on (none so much that it cannot be seen).
 */
export function shareOut(rows: readonly Told[][], seconds: number, late: (t: Instant) => number): boolean {
  let any = false;
  for (const row of rows) {
    /** When the one before is there, and the last event's own time before it is over. */
    let there = -Infinity, over = -Infinity;
    for (let i = 0, j = 0; i < row.length; i = j) {
      if (row[i].own) { there = over = Math.max(row[i].at + late(row[i].t), there) + row[i].seconds; j = i + 1; continue; }
      for (j = i; j < row.length && !row[j].own; j++);
      const part = row.slice(i, j), sets = part.map((x) => x.at + late(x.t)), from = there, own = over;
      const lengths = (share: number) => part.map((x, k) => Math.max(x.takes, x.least, share * x.seconds, own > sets[k] ? TOO_FAST : 0));
      /** How much later than by itself each arrives (by itself: once the event's own time is over). */
      const lates = (share: number): number[] => { there = from; return lengths(share).map((len, k) => { there = sets[k] + stretchFor(Math.max(0, there - sets[k]) / len) * len; return there - Math.max(sets[k], own) - len; }); };
      // (Later than that only where even the shortest of them would be.)
      const most = lates(0).map((x) => Math.max(LATE_AT_MOST * seconds, x) + 0.02), tooLate = (share: number): boolean => lates(share).some((x, k) => x > most[k]);
      if (!tooLate(1)) continue;
      let share = 0, hi = 1;
      for (let k = 0; k < 20; k++) { const mid = (share + hi) / 2; if (tooLate(mid)) hi = mid; else share = mid; }
      lates(share);
      lengths(share).forEach((len, k) => { if (part[k].seconds - len > 0.01) any = true; part[k].seconds = len; });
    }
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

// ---- (D9030) an event's own time on the screen is seen whole: what follows on from it waits

/** A change that waits: for so many seconds after its date is shown; how long it then takes; and for which other (`nameOf`). `date`: the one shown as it sets off (found when first asked for). */
export interface Wait { wait: number; seconds: number; by: string; date?: Instant }

/** What the waiting asks of the record and of the film. All in seconds of the screen. */
export interface Waiting {
  /** The changes that move in the film, in time order, one record for each gainer. */
  changes: readonly Assignment[];
  /** When a change's date is shown. */
  shown(a: Assignment): number;
  /** Whether a change is kept whatever sets off meanwhile, or was found to wait before the speed was changed: with none of those on its way nothing waits. */
  begins(a: Assignment): boolean;
  /** How long a change takes once it has set off, what that is, and whether it is kept. `set`: it had set off, or had begun to wait, before the speed was changed: as it was planned then. */
  takes(a: Assignment): { seconds: number; as: 'own' | 'dates' | 'plain'; kept: boolean; set?: { wait: number; by: string } };
  land(a: Assignment): readonly number[];
  beside(face: number): readonly number[];
  /** Whether a parcel is its taker's as a change's date comes (not by another change of that very moment). */
  holds(face: number, a: Assignment): boolean;
  /** Told to go on its own date. */
  alone(a: Assignment): boolean;
  /** The film's last picture (Infinity: it has no end to mind). */
  end: number;
}
/** A change still on its way as the next one looked at is shown. `arrives`: at the latest; `goes`: were it to wait at no border; `delay`: how much later than by itself; `whole`: for the sake of an event's own time on the screen. */
interface OnItsWay { a: Assignment; name: string; as: 'own' | 'dates' | 'plain'; land: ReadonlySet<number>; arrives: number; goes: number; delay: number; whole: boolean; behind: OnItsWay[] }
/** Two moments closer than this (seconds) are one. */
const NEAR = 0.02;

/**
 * (D9030) Which changes wait for an event's own time on the screen, so that it is seen whole:
 *  - a later change of land that such an event is still taking sets off when the event has arrived there, and then goes in
 *    its own time; what depends on that one waits in turn (one told in dates, or a later step of the same event, is not
 *    waited for longer than it was itself held up: by the record it never was whole);
 *  - the next event with a time of its own for the same taker, beside it, sets off when it has arrived. Any other next step
 *    waits at its border (D9010).
 * Nothing else on the map waits, nor what is told to go on its own date. Where the last of such a chain would arrive after
 * the film's last picture, all of the chain are shown for the same share of their lengths. `lengths`: those so shortened.
 */
export function waitsOn(q: Waiting): { waits: Map<string, Wait>; lengths: Map<string, { a: Assignment; seconds: number }> } {
  const shares = new Map<string, number>();
  const gone = (): { waits: Map<string, Wait>; all: OnItsWay[] } => {
    const waits = new Map<string, Wait>(), all: OnItsWay[] = [];
    let live: OnItsWay[] = [];
    for (const a of q.changes) {
      if (!live.length && !q.begins(a)) continue;
      const x = q.shown(a);
      if (live.length) live = live.filter((g) => g.arrives > x + NEAR);
      if (!live.length && !q.begins(a)) continue;
      const its = q.takes(a), land = q.land(a), name = nameOf(a);
      if (!land.length) continue;
      const seconds = Math.max(1e-3, its.seconds * (shares.get(name) ?? 1)), behind: OnItsWay[] = [];
      let sets = x, by = '';
      const until = (g: OnItsWay, at: number): void => { if (at > x + NEAR) behind.push(g); if (at > sets + NEAR) { sets = at; by = g.name; } };
      const before = q.alone(a) ? [] : live.filter((g) => compare(g.a.t, a.t) < 0), same = (g: OnItsWay): boolean => a.value !== null && g.a.value === a.value;
      // The land it takes is still being taken.
      for (const g of before) if (g.whole && land.some((f) => g.land.has(f))) until(g, g.as === 'dates' || g.a.eventId === a.eventId ? Math.min(g.arrives, x + g.delay) : g.arrives);
      const next = before.filter((g) => same(g) && land.some((f) => q.beside(f).some((n) => g.land.has(n))));
      if (its.as === 'own') for (const g of next) if (g.whole && g.a.eventId !== a.eventId) until(g, g.arrives);
      // Whether its taker holds land beside it that is there; if not, the first of it that will be.
      let first: OnItsWay | null = null, held = !next.length;
      if (!held) {
        const own = new Set(land);
        for (const f of land) for (const n of held ? [] : q.beside(f)) {
          if (own.has(n) || !q.holds(n, a)) continue;
          const g = next.findLast((y) => y.land.has(n));
          if (!g || g.arrives <= sets + NEAR) held = true;
          else if (!first || g.arrives < first.arrives) first = g;
        }
      }
      if (its.as === 'own' && !held && first) { until(first, first.arrives); held = true; }
      if (its.set) { sets = x + its.set.wait; by = its.set.by; }
      // (A step whose only border is with land still on its way waits there, at the most until that has arrived: D9010.)
      const late = held ? 0 : Math.max(0, ...next.map((g) => (g.whole ? g.arrives - sets : 0))), goes = sets + seconds, arrives = late > NEAR ? sets + seconds * stretchFor(late / seconds) : goes;
      if (late > NEAR) for (const g of next) if (g.whole && g.arrives > sets + NEAR && !behind.includes(g)) behind.push(g);
      const waits1 = sets > x + NEAR, whole = (its.as === 'own' && its.kept) || waits1 || late > NEAR;
      if (waits1) waits.set(name, { wait: sets - x, seconds, by });
      if (!whole && !its.kept) continue;
      const g: OnItsWay = { a, name, as: its.as, land: new Set(land), arrives, goes, delay: Math.max(0, arrives - x - seconds), whole, behind };
      live.push(g); all.push(g);
    }
    return { waits, all };
  };
  let got = gone();
  const lengths = new Map<string, { a: Assignment; seconds: number }>();
  if (Number.isFinite(q.end)) for (let k = 0; k < 4; k++) {
    const late = got.all.filter((g) => g.goes > q.end + 1e-3 && g.behind.length);
    if (!late.length) break;
    // All that wait for each other, up to those that come too late.
    const chain = new Map<string, OnItsWay>(), queue = [...late];
    for (const g of queue) if (!chain.has(g.name)) { chain.set(g.name, g); queue.push(...g.behind); }
    let lo = 0, hi = 1;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      for (const n of chain.keys()) shares.set(n, mid);
      if (gone().all.some((g) => chain.has(g.name) && g.goes > q.end)) hi = mid; else lo = mid;
    }
    for (const n of chain.keys()) shares.set(n, lo);
    got = gone();
    for (const g of chain.values()) lengths.set(g.name, { a: g.a, seconds: Math.max(1e-3, q.takes(g.a).seconds * lo) });
  }
  return { waits: got.waits, lengths };
}
