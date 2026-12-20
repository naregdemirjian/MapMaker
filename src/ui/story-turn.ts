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
  /** From a row's top to the next one's, where rows are all as tall (no bands given). */
  pitch: number;
  rows: number;
  /** (D642) Where each row's top is drawn (before turning), how far each row is moved down, and where the last ends. */
  top: number[]; shift: number[]; end: number;
  rowOf: (x: number) => number;
  /** A place of the layout where it is drawn (before turning down). */
  toFlat: (x: number, y: number) => [number, number];
  /** A place drawn (before turning) back to the layout: the row it is in by its height. */
  toScene: (u: number, v: number) => [number, number];
}

/** (D642) How tall a row is: from y0 to y1 of the layout (what is drawn in it). */
export interface Band { y0: number; y1: number }

/**
 * Rows `pitch` apart, all as tall as the whole story line; or (D642) with `bands`, each as tall as what is drawn in it,
 * `gap` between them (the first where it is unwrapped).
 */
export function makeTurn(down: boolean, breaks: number[] | null, pitch: number, bands?: readonly Band[] | null, gap = 0): Turn {
  if (!breaks || breaks.length < 2) return { down, breaks: null, pitch, rows: 1, top: [0], shift: [0], end: pitch - gap, rowOf: () => 0, toFlat: (x, y) => [x, y], toScene: (u, v) => [u, v] };
  const rows = breaks.length - 1;
  const rowOf = (x: number) => {
    let a = 0, b = rows - 1;
    while (a < b) { const m = (a + b + 1) >> 1; if (breaks[m] <= x) a = m; else b = m - 1; }
    return a;
  };
  const top: number[] = [], shift: number[] = [];
  let end = 0;
  if (bands && bands.length === rows) {
    let at = bands[0].y0;
    for (let k = 0; k < rows; k++) { top.push(at); shift.push(at - bands[k].y0); end = at + bands[k].y1 - bands[k].y0; at = end + gap; }
  } else {
    for (let k = 0; k < rows; k++) { top.push(k * pitch); shift.push(k * pitch); }
    end = rows * pitch - gap;
  }
  /** The row a height drawn is in: the last whose top (less half the gap) is above it. */
  const rowAt = (v: number) => {
    let a = 0, b = rows - 1;
    while (a < b) { const m = (a + b + 1) >> 1; if (top[m] - gap / 2 <= v) a = m; else b = m - 1; }
    return a;
  };
  return {
    down, breaks, pitch, rows, rowOf, top, shift, end,
    toFlat: (x, y) => { const k = rowOf(x); return [x - breaks[k], y + shift[k]]; },
    toScene: (u, v) => { const k = rowAt(v); return [u + breaks[k], v - shift[k]]; },
  };
}

/** (D642) Something drawn, for the rows' heights: cut at a row's ends (lines, boxes), or drawn whole in the row `at` is in (stops with their names, things placed). */
export interface Drawn { x0: number; x1: number; y0: number; y1: number; at?: number }

/**
 * (D642) How tall each row is: from the highest to the lowest of what is drawn in it (`floor`: a height each row reaches
 * up to at least, such as the sections' headings; `fallback` for a row with nothing).
 */
export function rowBands(breaks: readonly number[], drawn: readonly Drawn[], floor: number | null, fallback: Band): Band[] {
  const rows = breaks.length - 1, out = Array.from({ length: rows }, () => ({ y0: Infinity, y1: -Infinity }));
  const rowOf = (x: number) => {
    let a = 0, b = rows - 1;
    while (a < b) { const m = (a + b + 1) >> 1; if (breaks[m] <= x) a = m; else b = m - 1; }
    return a;
  };
  const grow = (k: number, d: Drawn) => { out[k].y0 = Math.min(out[k].y0, d.y0); out[k].y1 = Math.max(out[k].y1, d.y1); };
  for (const d of drawn) {
    if (d.at !== undefined) { grow(rowOf(d.at), d); continue; }
    for (let k = rowOf(d.x0), last = rowOf(d.x1); k <= last; k++) if ((k === 0 || d.x1 > breaks[k]) && (k === rows - 1 || d.x0 < breaks[k + 1])) grow(k, d);
  }
  return out.map((b) => {
    if (!Number.isFinite(b.y0)) return { ...fallback };
    return floor === null ? b : { y0: Math.min(b.y0, floor), y1: Math.max(b.y1, floor + 1) };
  });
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
