// The ground under a city, evened (D8080): no slope of it steeper than its streets can climb, the broad lie of the land
// kept. The slopes themselves are made gentler where they are too steep, and the land that has such slopes is found: a
// sheet of differences laid over the land, held at the shores, running out into the land around the city. Hills stay
// hills with their own shapes; there is no edge, no terrace and no wall. Pure: cells in, differences out.

/** A window of a map's cells, with what is wanted of each. */
export interface EaseAsk {
  cols: number; rows: number;
  /** The size of a cell, metres. */
  cell: number;
  /** The land as it lies, metres. */
  h: Float32Array;
  /** The steepest slope wanted at each cell, a rise of so much a metre; 0: no ground of the city's (outside it, or a part left as it is). */
  want: Float32Array;
  /** 1: water; it stays, and so does the land beside it, so that every shore stays where it is. */
  wet: Uint8Array;
  /** The sea's level: no land sinks to it. */
  sea: number;
}

const SOFT = 0.6, OUTSIDE = 0.3, ROUNDS = 3, STEPS = 3;
/** How far out from the city the change runs out, metres: as wide as the height it may have to take up asks for. */
export function easeBand(cell: number, low: number, high: number): number { return Math.max(20 * cell, Math.min(3000, 5 * Math.max(0, high - low))); }

/** How far each cell is from the cells said, metres, and the nearest of them (−1: there is none). */
function reach(on: (i: number) => boolean, cols: number, rows: number, cell: number): { d: Float32Array; of: Int32Array } {
  const n = cols * rows, d = new Float32Array(n), of = new Int32Array(n), B = cell * Math.SQRT2;
  for (let i = 0; i < n; i++) { const o = on(i); d[i] = o ? 0 : 1e9; of[i] = o ? i : -1; }
  const take = (i: number, j: number, s: number) => { const v = d[j] + s; if (v < d[i]) { d[i] = v; of[i] = of[j]; } };
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) { if (c) take(i, i - 1, cell); if (r) { take(i, i - cols, cell); if (c) take(i, i - cols - 1, B); if (c < cols - 1) take(i, i - cols + 1, B); } }
  for (let r = rows - 1, i = n - 1; r >= 0; r--) for (let c = cols - 1; c >= 0; c--, i--) { if (c < cols - 1) take(i, i + 1, cell); if (r < rows - 1) { take(i, i + cols, cell); if (c < cols - 1) take(i, i + cols + 1, B); if (c) take(i, i + cols - 1, B); } }
  return { d, of };
}

// ------------------------------------------------------------------------------------------------ the sheet

/**
 * A sheet of cells: `Wx`, `Wy` the pull between a cell and the one to its right and below, `K` the pull of each back to
 * nought (a neighbour that is held, the band's end). Found by halving the grid again and again, each coarser grid mending
 * what the finer one leaves (conjugate gradients over a multigrid round).
 */
interface Sheet { cols: number; rows: number; Wx: Float32Array; Wy: Float32Array; K: Float32Array }
interface Level extends Sheet { /** One over the sum of its pulls (0: the cell takes no part). */ V: Float32Array; x: Float32Array; b: Float32Array; r: Float32Array; next: Level | null }
function levelOf(s: Sheet): Level {
  const { cols, rows, Wx, Wy, K } = s, n = cols * rows, V = new Float32Array(n);
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) { const D = K[i] + Wx[i] + Wy[i] + (c > 0 ? Wx[i - 1] : 0) + (r > 0 ? Wy[i - cols] : 0); V[i] = D > 0 ? 1 / D : 0; }
  const l: Level = { ...s, V, x: new Float32Array(n), b: new Float32Array(n), r: new Float32Array(n), next: null };
  if (cols > 8 && rows > 8) {
    const C = (cols + 1) >> 1, R = (rows + 1) >> 1, m = C * R, X = new Float32Array(m), Y = new Float32Array(m), Q = new Float32Array(m);
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) { const I = (r >> 1) * C + (c >> 1); Q[I] += K[i]; if (c & 1) X[I] += Wx[i]; if (r & 1) Y[I] += Wy[i]; }
    // (Squares of four taken as one make a sheet twice as stiff as it is.)
    for (let I = 0; I < m; I++) { X[I] *= 0.5; Y[I] *= 0.5; }
    l.next = levelOf({ cols: C, rows: R, Wx: X, Wy: Y, K: Q });
  }
  return l;
}
/** Each cell put where its neighbours pull it, there (or, `back`, back again). */
function relax(l: Level, back: boolean): void {
  const { cols, rows, Wx, Wy, V, x, b } = l, n = cols * rows;
  for (let q = 0; q < n; q++) {
    const i = back ? n - 1 - q : q, v = V[i];
    if (v === 0) continue;
    // (A pull across the grid's edge is nought, so a neighbour counted there counts for nothing.)
    let s = b[i];
    if (i > 0) s += Wx[i - 1] * x[i - 1];
    if (i + 1 < n) s += Wx[i] * x[i + 1];
    if (i >= cols) s += Wy[i - cols] * x[i - cols];
    if (i + cols < n) s += Wy[i] * x[i + cols];
    x[i] = s * v;
  }
}
/** What is left to mend: `b` less the pulls at `x`; with no `b`, the pulls alone (their sum with `x` is given back). */
function left(l: Level, x: Float32Array, b: Float32Array | null, out: Float32Array): number {
  const { cols, rows, Wx, Wy, V } = l, n = cols * rows;
  let dot = 0;
  for (let i = 0; i < n; i++) {
    const v = V[i];
    if (v === 0) { out[i] = 0; continue; }
    let s = x[i] / v;
    if (i > 0) s -= Wx[i - 1] * x[i - 1];
    if (i + 1 < n) s -= Wx[i] * x[i + 1];
    if (i >= cols) s -= Wy[i - cols] * x[i - cols];
    if (i + cols < n) s -= Wy[i] * x[i + cols];
    out[i] = b ? b[i] - s : s;
    dot += s * x[i];
  }
  return dot;
}
function round(l: Level): void {
  l.x.fill(0);
  if (!l.next) { for (let k = 0; k < 12; k++) { relax(l, false); relax(l, true); } return; }
  relax(l, false); relax(l, true);
  left(l, l.x, l.b, l.r);
  const m = l.next, { cols, rows } = l;
  m.b.fill(0);
  for (let r = 0, i = 0; r < rows; r++) { const R = (r >> 1) * m.cols; for (let c = 0; c < cols; c++, i++) m.b[R + (c >> 1)] += l.r[i]; }
  round(m);
  for (let r = 0, i = 0; r < rows; r++) { const R = (r >> 1) * m.cols; for (let c = 0; c < cols; c++, i++) if (l.V[i] !== 0) l.x[i] += m.x[R + (c >> 1)]; }
  relax(l, false); relax(l, true);
}
/** The sheet for some pushes `b`, bettered from what `x` holds in `steps` steps. */
function* settle(top: Level, b: Float32Array, x: Float32Array, steps: number): Generator<void, void> {
  const n = b.length, r = new Float32Array(n), p = new Float32Array(n), q = new Float32Array(n);
  left(top, x, b, r);
  let was = 0;
  for (let k = 0; k < steps; k++) {
    top.b.set(r);
    round(top);
    yield;
    const z = top.x;
    let now = 0;
    for (let i = 0; i < n; i++) now += r[i] * z[i];
    if (!(now > 1e-9)) return;
    const beta = k ? now / was : 0;
    was = now;
    for (let i = 0; i < n; i++) p[i] = z[i] + beta * p[i];
    const pq = left(top, p, null, q);
    if (!(pq > 0)) return;
    const a = now / pq;
    for (let i = 0; i < n; i++) { x[i] += a * p[i]; r[i] -= a * q[i]; }
  }
}

// ------------------------------------------------------------------------------------------------ the easing

/** A slope made gentler: as it is up to six tenths of the steepest wanted, then ever less of it, to the steepest and no further. */
const gentler = (m: number, s: number): number => { const s0 = SOFT * s; return m <= s0 ? m : s0 + (s - s0) * (1 - Math.exp(-(m - s0) / (s - s0))); };

/**
 * The differences that make the city's ground bear its streets: added to the land, cell by cell. Nought at the water and
 * beside it, nought beyond the band, and all nought where no slope is too steep. In slices (each some tens of
 * milliseconds on a great city): the same cells give the same differences wherever they are worked out.
 */
export function* easing(a: EaseAsk): Generator<void, Float32Array> {
  const { cols, rows, cell, h, want, wet, sea } = a, n = cols * rows, d = new Float32Array(n);
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < n; i++) if (want[i] > 0 && !wet[i]) { if (h[i] < low) low = h[i]; if (h[i] > high) high = h[i]; }
  if (!(high > low) || cols < 3 || rows < 3) return d;
  const band = easeBand(cell, low, high), out = reach((i) => want[i] > 0, cols, rows, cell), t = out.d;
  // Held: water, and two cells of land beside it (the surface drawn at a shore is read from that many).
  const free = new Uint8Array(n);
  for (let i = 0; i < n; i++) free[i] = t[i] < band ? 1 : 0;
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) if (wet[i]) for (let y = Math.max(0, r - 2); y <= Math.min(rows - 1, r + 2); y++) for (let x = Math.max(0, c - 2); x <= Math.min(cols - 1, c + 2); x++) free[y * cols + x] = 0;
  // The slope each cell may have: the city's own, and from its edge on out ever more, till at half the band the land is its own.
  const may = new Float32Array(n);
  for (let i = 0; i < n; i++) if (want[i] > 0) may[i] = want[i]; else if (t[i] < band / 2) may[i] = want[out.of[i]] / Math.max(1e-3, (1 - t[i] / (band / 2)) ** 2);
  yield;
  // The pulls: whole in the city, weaker outside (what must give, gives there), to nought at the held cells and more and more so to the band's end.
  const Wx = new Float32Array(n), Wy = new Float32Array(n), K = new Float32Array(n), pull = (i: number, j: number) => (want[i] > 0 && want[j] > 0 ? 1 : OUTSIDE);
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
    if (free[i] && t[i] > 0) K[i] += OUTSIDE * ((8 * (t[i] / band) ** 1.5 * cell) / band) ** 2;
    if (c < cols - 1) { const w = pull(i, i + 1); if (free[i] && free[i + 1]) Wx[i] = w; else if (free[i]) K[i] += w; else if (free[i + 1]) K[i + 1] += w; }
    if (r < rows - 1) { const w = pull(i, i + cols); if (free[i] && free[i + cols]) Wy[i] = w; else if (free[i]) K[i] += w; else if (free[i + cols]) K[i + cols] += w; }
  }
  const top = levelOf({ cols, rows, Wx, Wy, K }), H = Float32Array.from(h), Fx = new Float32Array(n), Fy = new Float32Array(n), b = new Float32Array(n);
  let any = false;
  for (let k = 0; k < ROUNDS; k++) {
    // How much less each step from cell to cell is to rise: first every slope made gentler; then what is still too steep, less by that and a little more.
    const less = (m: number, s: number): number => (k ? (m > s ? 1.3 * (s / m - 1) : 0) : m > SOFT * s ? gentler(m, s) / m - 1 : 0);
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
      if (may[i] === 0) continue;
      const up = r > 0 ? i - cols : i, dn = r < rows - 1 ? i + cols : i, lf = c > 0 ? i - 1 : i, rt = c < cols - 1 ? i + 1 : i;
      if (c < cols - 1 && may[i + 1] > 0) { const s = Math.min(may[i], may[i + 1]), g = H[i + 1] - H[i], q = less(Math.hypot(g, (H[dn] - H[up] + H[dn + 1] - H[up + 1]) / 4) / cell, s); if (q) { Fx[i] += q * g; any = true; } }
      if (r < rows - 1 && may[i + cols] > 0) { const s = Math.min(may[i], may[i + cols]), g = H[i + cols] - H[i], q = less(Math.hypot(g, (H[rt] - H[lf] + H[rt + cols] - H[lf + cols]) / 4) / cell, s); if (q) { Fy[i] += q * g; any = true; } }
    }
    if (!any) return d;
    b.fill(0);
    for (let i = 0; i < n; i++) {
      if (Fx[i]) { const w = Fx[i] * pull(i, i + 1); if (free[i]) b[i] -= w; if (free[i + 1]) b[i + 1] += w; }
      if (Fy[i]) { const w = Fy[i] * pull(i, i + cols); if (free[i]) b[i] -= w; if (free[i + cols]) b[i + cols] += w; }
    }
    yield* settle(top, b, d, STEPS);
    for (let i = 0; i < n; i++) H[i] = h[i] + d[i];
  }
  // (No land sinks to the sea: it stays a metre above it, or where it was if it lay lower. A centimetre is nothing.)
  for (let i = 0; i < n; i++) {
    let v = d[i];
    if (h[i] + v < sea + 1) v = Math.max(v, Math.min(0, sea + 1 - h[i]));
    d[i] = Math.abs(v) < 0.01 ? 0 : v;
  }
  return d;
}
/** The same at once. */
export function eased(a: EaseAsk): Float32Array { const g = easing(a); for (;;) { const r = g.next(); if (r.done) return r.value; } }
