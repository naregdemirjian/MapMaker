// (D636, story line step 6) The story line turned when drawn: laid out once "along and across" (x along time, y
// across the lines), then drawn downwards (x and y swapped, names left and right) and/or wrapped onto rows (a long
// line cut where nothing of it straddles, each piece one row under the last, like text). Pure: where a place of the
// layout is drawn ("flat": after wrapping, before turning), and back.

/** A stretch along the line that a row would rather not end in; `w`: how much (a strand, which just goes on, less than a stop and its name). */
export interface Span { x0: number; x1: number; w?: number }

/**
 * Where a story line from `start` to `end` is cut into rows at most `width` long: each row ends, within its last
 * three fifths, where the least laid straddles (`blocked`: stops with their names, boxes, strands, meetings;
 * none, where there is such a place), the furthest along of those; the cuts, from `start` to `end`.
 */
export function rowBreaks(start: number, end: number, width: number, blocked: readonly Span[]): number[] {
  const w = Math.max(80, width);
  // How many straddle each stretch between two ends of what is laid (a sweep over the ends).
  const ends: Array<[number, number]> = [];
  for (const b of blocked) if (b.x1 > b.x0) ends.push([b.x0, b.w ?? 1], [b.x1, -(b.w ?? 1)]);
  ends.sort((a, b) => a[0] - b[0]);
  const pts: number[] = [], cov: number[] = [];
  let c = 0;
  for (let i = 0; i < ends.length;) {
    const x = ends[i][0];
    while (i < ends.length && ends[i][0] === x) c += ends[i++][1];
    pts.push(x); cov.push(c); // cov[k]: on (pts[k], pts[k + 1])
  }
  const out = [start];
  let s = start, guard = 0;
  while (end - s > w && guard++ < 100000) {
    const lo = s + w * 0.4, hi = s + w;
    let best = hi, bestC = Infinity;
    // The stretch before the first end, between each two, after the last.
    let a = 0, b = pts.length;
    while (a < b) { const m = (a + b) >> 1; if (pts[m] < lo) a = m + 1; else b = m; }
    for (let k = Math.max(-1, a - 1); k < pts.length; k++) {
      const left = k < 0 ? -Infinity : pts[k], right = k + 1 < pts.length ? pts[k + 1] : Infinity, n = k < 0 ? 0 : cov[k];
      if (left > hi) break;
      if (right < lo) continue;
      const from = Math.max(lo, left), to = Math.min(hi, right);
      if (to <= from) continue;
      const p = right - left > 4 ? Math.max(from, Math.min(to, right - 2)) : (from + to) / 2;
      if (n < bestC || (n === bestC && p > best)) { bestC = n; best = p; }
    }
    if (!Number.isFinite(bestC)) best = hi;
    out.push(best);
    s = best;
  }
  out.push(Math.max(end, s + 1));
  return out;
}

export interface Turn {
  down: boolean;
  /** The cuts between rows (null: one long line). */
  breaks: number[] | null;
  /** From a row's top to the next one's. */
  pitch: number;
  rows: number;
  rowOf: (x: number) => number;
  /** A place of the layout where it is drawn (before turning down). */
  toFlat: (x: number, y: number) => [number, number];
  /** A place drawn (before turning) back to the layout: the row it is in by its height. */
  toScene: (u: number, v: number) => [number, number];
}

export function makeTurn(down: boolean, breaks: number[] | null, pitch: number): Turn {
  if (!breaks || breaks.length < 2) return { down, breaks: null, pitch, rows: 1, rowOf: () => 0, toFlat: (x, y) => [x, y], toScene: (u, v) => [u, v] };
  const rows = breaks.length - 1;
  const rowOf = (x: number) => {
    let a = 0, b = rows - 1;
    while (a < b) { const m = (a + b + 1) >> 1; if (breaks[m] <= x) a = m; else b = m - 1; }
    return a;
  };
  return {
    down, breaks, pitch, rows, rowOf,
    toFlat: (x, y) => { const k = rowOf(x); return [x - breaks[k], y + k * pitch]; },
    toScene: (u, v) => { const k = Math.max(0, Math.min(rows - 1, Math.floor(v / pitch))); return [u + breaks[k], v - k * pitch]; },
  };
}

/**
 * For a page: the row length that makes a wrapped story line of length `length` (rows `pitch` apart, `lead` before
 * each for the lines' names) as near the page's shape (`aspect`: width over height, before turning) as can be.
 */
export function pageRowWidth(length: number, pitch: number, lead: number, aspect: number): number {
  let best = length, err = Infinity;
  for (let n = 1; n <= 80; n++) {
    // (A little more than an even share: rows end where nothing straddles, a little short of their width.)
    const w = (length / n) * (n > 1 ? 1.08 : 1);
    if (w < 240 && n > 1) break;
    const e = Math.abs(Math.log((w + lead) / (n * pitch) / Math.max(1e-6, aspect)));
    if (e < err) { err = e; best = w; }
  }
  return best;
}

/** A box drawn upright from a place (`ax`, `ay`) down the page: on the layout, its width runs across and its height along. */
export function turnBox(b: { x0: number; y0: number; x1: number; y1: number }, ax: number, ay: number): { x0: number; y0: number; x1: number; y1: number } {
  return { x0: ax + (b.y0 - ay), x1: ax + (b.y1 - ay), y0: ay + (b.x0 - ax), y1: ay + (b.x1 - ax) };
}
