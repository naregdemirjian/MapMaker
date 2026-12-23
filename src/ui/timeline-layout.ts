// Planned events in rows of their own (D669), and a date drawn to the nearest of some (D201). (Pixels. Where the events of the
// project lie: `timeline/rows.ts`.)

/** A row of planned events, the height of one; a bar is at least so wide. */
export const LANE = 20, BAR = 14;
const MIN_BAR = 8;

/** (D669) A planned event: the row it was put in, and how much of its name there is room for. */
export interface PlannedEvent { id: string; x0: number; x1: number; labelW: number; row: number }
export interface PlannedBar { ids: string[]; x0: number; x1: number; lane: number; /** Where its name ends: within it, or after it. */ hit1: number }
/** An event with its name: where it ends, the name inside it where it fits, else after it. */
const namedEnd = (e: { x0: number; x1: number; labelW: number }): number => (e.x1 - e.x0 > e.labelW + 8 ? e.x1 : e.x1 + e.labelW + 8);
const wide = <T extends { x0: number; x1: number }>(e: T): T => ({ ...e, x1: Math.max(e.x1, e.x0 + MIN_BAR) });
/** The row nearest to the one asked for (that one, those below it, those above it) with room from x0 to x1; none has: -1. */
export function freeRow(bars: Array<{ lane: number; x0: number; hit1: number }>, x0: number, x1: number, want: number, rows: number): number {
  const free = (r: number) => !bars.some((b) => b.lane === r && b.x0 < x1 + 4 && b.hit1 > x0 - 4), from = Math.max(0, Math.min(want, rows - 1));
  for (let r = from; r < rows; r++) if (free(r)) return r;
  for (let r = from - 1; r >= 0; r--) if (free(r)) return r;
  return -1;
}
/** How many rows planned events take, packed with their names. */
export function plannedRows(events: PlannedEvent[]): number {
  const ends: number[] = [];
  for (const e of events.map(wide).sort((a, b) => a.x0 - b.x0)) { const r = ends.findIndex((x) => x < e.x0 - 4); ends[r < 0 ? ends.length : r] = namedEnd(e); }
  return ends.length;
}
/**
 * Planned events in rows of their own under the others: each in the row it was put in, or in the next one with room for it
 * and its name (those given first stay). No row has: in one with room for itself, the name before it cut short. Not even
 * that: joined with what is there.
 */
export function layoutPlanned(events: PlannedEvent[], rows: number): PlannedBar[] {
  const bars: PlannedBar[] = [], alone = () => bars.map((b) => ({ ...b, hit1: b.x1 }));
  for (const e of events.map(wide)) {
    const end = namedEnd(e), named = freeRow(bars, e.x0, end, e.row, rows), lane = named >= 0 ? named : freeRow(alone(), e.x0, e.x1, e.row, rows);
    bars.push({ ids: [e.id], x0: e.x0, x1: e.x1, lane: lane >= 0 ? lane : Math.max(0, Math.min(e.row, rows - 1)), hit1: end });
  }
  const out: PlannedBar[] = [];
  for (const b of bars.sort((p, q) => p.lane - q.lane || p.x0 - q.x0)) {
    const last = out[out.length - 1];
    if (last?.lane !== b.lane) { out.push(b); continue; }
    if (b.x0 < last.x1) { last.ids.push(...b.ids); last.x1 = last.hit1 = Math.max(last.x1, b.x1); continue; }
    last.hit1 = Math.max(last.x1, Math.min(last.hit1, b.x0 - 4));
    out.push(b);
  }
  return out;
}

/** A value drawn to the nearest of some values (in order) when within `tolerance` of it; else as it is. */
export function snap(value: number, sorted: number[], tolerance: number): number {
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] < value) lo = mid + 1; else hi = mid; }
  let best = value, d = tolerance;
  for (const c of [sorted[lo - 1], sorted[lo]]) if (c !== undefined && Math.abs(c - value) <= d) { best = c; d = Math.abs(c - value); }
  return best;
}
