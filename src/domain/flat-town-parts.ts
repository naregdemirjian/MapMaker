// A town as it is painted (D8035): what a brush covers as an outline, outlines joined and cut, and the town divided
// into its parts. Parts are drawn by hand, so they overlap and leave gaps: a later part lies over an earlier one,
// a sliver between two goes to its neighbours, and two parts side by side share one line, the seam (a street of
// the town's stands on it). Pure: rings in, rings and lines out.
import { netOf } from './flat-net.ts';
import { pointInRing } from './flat-things.ts';
import { simplify } from './flat-ground.ts';

/** An area as its outer outlines (x, y, …), none of them closed by its first point again. */
export type Rings = number[][];
type Pt = readonly [number, number];
const closed = (g: readonly number[]) => [...g, g[0], g[1]];
const signed = (g: readonly number[]) => { let s = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) s += g[j] * g[i + 1] - g[i] * g[j + 1]; return s / 2; };
export const ringsArea = (rings: Rings) => rings.reduce((s, r) => s + Math.abs(signed(r)), 0);
export const inRings = (rings: Rings, x: number, y: number) => rings.some((r) => pointInRing(r, x, y));
export const ringsBox = (rings: Rings): [number, number, number, number] => { const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]; for (const r of rings) for (let i = 0; i < r.length; i += 2) { b[0] = Math.min(b[0], r[i]); b[1] = Math.min(b[1], r[i + 1]); b[2] = Math.max(b[2], r[i]); b[3] = Math.max(b[3], r[i + 1]); } return b; };

/** A line's corners cut round, by no more than `most` metres either side of a corner; its ends kept (a closed line: all round). */
export function softened(g: readonly number[], most: number, ring = false): number[] {
  const n = g.length / 2, out: number[] = [];
  if (n < 3) return g.slice();
  for (let i = 0; i < n; i++) {
    const x = g[i * 2], y = g[i * 2 + 1];
    if (!ring && (i === 0 || i === n - 1)) { out.push(x, y); continue; }
    const p = (i + n - 1) % n, q = (i + 1) % n, ax = g[p * 2] - x, ay = g[p * 2 + 1] - y, bx = g[q * 2] - x, by = g[q * 2 + 1] - y, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    const d = Math.min(most, 0.4 * la, 0.4 * lb);
    if (d < 0.5) { out.push(x, y); continue; }
    const px = x + (ax / la) * d, py = y + (ay / la) * d, qx = x + (bx / lb) * d, qy = y + (by / lb) * d;
    out.push(px, py, (px + 2 * x + qx) / 4, (py + 2 * y + qy) / 4, qx, qy);
  }
  return out;
}
/** A line followed along a grid's cells, its stairs evened out: each point the mean of those within `w` of it (the ends stay). */
function evened(g: readonly number[], w: number, ring = false): number[] {
  const n = g.length / 2, out = new Array<number>(n * 2);
  for (let i = 0; i < n; i++) {
    const m = ring ? Math.min(w, Math.floor((n - 1) / 2)) : Math.min(w, i, n - 1 - i);
    let x = 0, y = 0, t = 0;
    for (let k = -m; k <= m; k++) { const j = (i + k + n) % n, v = m + 1 - Math.abs(k); x += g[j * 2] * v; y += g[j * 2 + 1] * v; t += v; }
    out[i * 2] = x / t; out[i * 2 + 1] = y / t;
  }
  return out;
}
/** A ring thinned to the points that carry its shape. */
function thinRing(ring: readonly number[], tol: number): number[] {
  if (ring.length <= 8) return ring.slice();
  let far = 0, fd = -1;
  for (let i = 2; i < ring.length; i += 2) { const d = Math.hypot(ring[i] - ring[0], ring[i + 1] - ring[1]); if (d > fd) { fd = d; far = i; } }
  const g = [...simplify(ring.slice(0, far + 2), tol).slice(0, -2), ...simplify([...ring.slice(far), ring[0], ring[1]], tol).slice(0, -2)];
  return g.length >= 6 ? g : ring.slice();
}

// ------------------------------------------------------------------------------------------------ painting

/**
 * What a round brush covers along a stroke, as outlines (what a stroke closes in is covered too). Thin gaps between
 * two passes of a hand going to and fro are filled, and the notches at their ends: anything narrower than about
 * eight tenths of the brush's radius.
 */
export function strokeRings(points: ReadonlyArray<Pt>, radius: number): Rings {
  if (!points.length || !(radius > 0)) return [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of points) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const more = 0.4 * radius, wide = radius + more, R2 = radius * radius, W2 = wide * wide;
  let cell = radius / 10;
  while (((x1 - x0 + 2 * wide) / cell + 6) * ((y1 - y0 + 2 * wide) / cell + 6) > 1_500_000) cell *= 1.5;
  x0 -= wide + 2 * cell; y0 -= wide + 2 * cell;
  // (1: under the brush. 2: within a little more of it.)
  const cols = Math.ceil((x1 + wide + 2 * cell - x0) / cell), rows = Math.ceil((y1 + wide + 2 * cell - y0) / cell), near = new Uint8Array(cols * rows);
  for (let k = 0; k < points.length; k++) {
    const [ax, ay] = points[Math.max(0, k - 1)], [bx, by] = points[k], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - wide - x0) / cell)), c1 = Math.min(cols - 1, Math.ceil((Math.max(ax, bx) + wide - x0) / cell)), r0 = Math.max(0, Math.floor((Math.min(ay, by) - wide - y0) / cell)), r1 = Math.min(rows - 1, Math.ceil((Math.max(ay, by) + wide - y0) / cell));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (near[r * cols + c] === 1) continue;
      const x = x0 + (c + 0.5) * cell, y = y0 + (r + 0.5) * cell, t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0, ex = x - ax - dx * t, ey = y - ay - dy * t, d2 = ex * ex + ey * ey;
      if (d2 <= R2) near[r * cols + c] = 1; else if (d2 <= W2) near[r * cols + c] = 2;
    }
  }
  // (A place a little off the brush is covered where it is hemmed in: everything as far round it as that little is near the brush too.)
  const round = Array.from({ length: 16 }, (_, k): [number, number] => [Math.round((more * Math.cos((k * Math.PI) / 8)) / cell), Math.round((more * Math.sin((k * Math.PI) / 8)) / cell)]), on = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = near[r * cols + c]; if (v === 1 || (v === 2 && round.every(([a, b]) => c + a >= 0 && c + a < cols && r + b >= 0 && r + b < rows && near[(r + b) * cols + c + a] > 0))) on[r * cols + c] = 1; }
  return traced(on, cols, rows, x0, y0, cell);
}
/** The outer outlines of the cells that are on (row 0 the southernmost), anticlockwise, their stairs smoothed (`holes`: with the holes in them, clockwise). */
export function traced(on: Uint8Array, cols: number, rows: number, x0: number, y0: number, cell: number, holes = false): Rings {
  const at = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && on[r * cols + c] === 1, W = cols + 1, next = new Map<number, number[]>();
  const edge = (a: number, b: number) => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!on[r * cols + c]) continue;
    const sw = r * W + c, se = sw + 1, nw = sw + W, ne = nw + 1;
    if (!at(c, r - 1)) edge(sw, se);
    if (!at(c + 1, r)) edge(se, ne);
    if (!at(c, r + 1)) edge(ne, nw);
    if (!at(c - 1, r)) edge(nw, sw);
  }
  const out: Rings = [];
  for (const start of [...next.keys()]) {
    while (next.get(start)?.length) {
      const g: number[] = [];
      let a = start, came = 0;
      for (let guard = 0; guard < 4_000_000; guard++) {
        const l = next.get(a);
        if (!l?.length) break;
        // (Where two corners touch: on to the left, so that each keeps its own outline.)
        let k = 0;
        if (l.length > 1) { const left = came === 1 ? W : came === W ? -1 : came === -1 ? -W : 1; k = Math.max(0, l.findIndex((b) => b - a === left)); }
        const b = l.splice(k, 1)[0], ax = a % W, ay = (a - ax) / W, bx = b % W, by = (b - bx) / W;
        g.push(x0 + ((ax + bx) / 2) * cell, y0 + ((ay + by) / 2) * cell);
        came = b - a; a = b;
        if (a === start) break;
      }
      if (g.length >= 6 && (holes || signed(g) > 0)) out.push(softened(thinRing(evened(g, 5, true), 0.25 * cell), 6 * cell, true).map((v) => Math.round(v * 100) / 100));
    }
  }
  return out;
}

/** Two areas made into one, where the rule says so of a place in the first and in the second; what lies wholly inside is not left open. */
function combined(a: Rings, b: Rings, rule: (inA: boolean, inB: boolean) => boolean): Rings {
  const net = netOf([...a, ...b].filter((r) => r.length >= 6).map((r) => ({ geom: closed(r) })), { reach: 0 }), said = (x: number, y: number) => rule(inRings(a, x, y), inRings(b, x, y)), E = 0.1, edges: Array<{ geom: number[] }> = [];
  for (const st of net.stretches) {
    // (Kept where one side of it is in the result and the other is not.)
    const g = st.geom;
    let at = 0, most = -1;
    for (let i = 0; i + 3 < g.length; i += 2) { const l = Math.hypot(g[i + 2] - g[i], g[i + 3] - g[i + 1]); if (l > most) { most = l; at = i; } }
    const mx = (g[at] + g[at + 2]) / 2, my = (g[at + 1] + g[at + 3]) / 2, nx = (-(g[at + 3] - g[at + 1]) / most) * E, ny = ((g[at + 2] - g[at]) / most) * E;
    if (said(mx + nx, my + ny) !== said(mx - nx, my - ny)) edges.push({ geom: g });
  }
  const out: Rings = [];
  for (const blk of netOf(edges, { reach: 0.05 }).blocks) {
    const g = blk.ring, l = Math.hypot(g[2] - g[0], g[3] - g[1]) || 1;
    let most = -1, at = 0;
    for (let i = 0; i < g.length; i += 2) { const j = (i + 2) % g.length, d = Math.hypot(g[j] - g[i], g[j + 1] - g[i + 1]); if (d > most) { most = d; at = i; } }
    void l;
    const j = (at + 2) % g.length, x = (g[at] + g[j]) / 2 - ((g[j + 1] - g[at + 1]) / most) * E, y = (g[at + 1] + g[j + 1]) / 2 + ((g[j] - g[at]) / most) * E;
    if (blk.area > 50 && said(x, y)) out.push(g.map((v) => Math.round(v * 100) / 100));
  }
  return out.filter((r, i) => !out.some((o, k) => k !== i && ringsArea([o]) > ringsArea([r]) && pointInRing(o, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2)));
}
/** An area with another added to it. */
export const ringsWith = (a: Rings, b: Rings): Rings => (a.length ? combined(a, b, (p, q) => p || q) : b.length > 1 ? combined(b, [], (p) => p) : b);
/** An area with another taken from it. */
export const ringsWithout = (a: Rings, b: Rings): Rings => combined(a, b, (p, q) => p && !q);

// ------------------------------------------------------------------------------------------------ the parts

/** The ground no part was painted on: it is built the town's own way. */
export const REST = 'rest';
/** A line between two parts of a town (`a`, `b`: their ids). */
export interface Seam { geom: number[]; a: string; b: string }
export interface Parted {
  /** The part a place belongs to (null: outside the town). */
  at(x: number, y: number): string | null;
  seams: Seam[];
  /** Each part's ground (m²), the middle of it, and its outlines and holes (to draw it by: within a cell or two of the seams). */
  parts: Map<string, { area: number; middle: [number, number]; rings: Rings }>;
  /** How fine it was read, metres. */
  cell: number;
}
/** Distance (in cells, roughly) of every cell to the nearest one that is off; the edge of the grid counts as off. */
function depth(on: Uint8Array, cols: number, rows: number): Float32Array {
  const d = new Float32Array(cols * rows), S = Math.SQRT2;
  const get = (c: number, r: number) => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : d[r * cols + c]);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c; d[i] = on[i] ? Math.min(get(c - 1, r) + 1, get(c, r - 1) + 1, get(c - 1, r - 1) + S, get(c + 1, r - 1) + S) : 0; }
  for (let r = rows - 1; r >= 0; r--) for (let c = cols - 1; c >= 0; c--) { const i = r * cols + c; if (on[i]) d[i] = Math.min(d[i], get(c + 1, r) + 1, get(c, r + 1) + 1, get(c + 1, r + 1) + S, get(c - 1, r + 1) + S); }
  return d;
}

/**
 * A town divided into its parts. Read on a grid (some 300 cells across the town): every cell belongs to the last
 * part painted over it, or to the rest; what is thinner than a street's width or two of the drawing hand goes to
 * its neighbours; the lines between are followed and smoothed. The town's own outline stays as it was drawn.
 */
export function partTown(rings: Rings, parts: ReadonlyArray<{ id: string; rings: Rings }>): Parted {
  const ids = [REST, ...parts.map((p) => p.id)], b = ringsBox(rings), size = Math.max(b[2] - b[0], b[3] - b[1]), cell = Math.max(3, size / 300), x0 = b[0] - 2 * cell, y0 = b[1] - 2 * cell;
  const cols = Math.ceil((b[2] - b[0]) / cell) + 4, rows = Math.ceil((b[3] - b[1]) / cell) + 4, N = cols * rows, label = new Int16Array(N).fill(-1);
  const paint = (g: readonly number[], v: number) => {
    for (let r = 0; r < rows; r++) {
      const y = y0 + (r + 0.5) * cell, xs: number[] = [];
      for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if (g[i + 1] > y !== g[j + 1] > y) xs.push(((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]) + g[i]);
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let c = Math.max(0, Math.ceil((xs[k] - x0) / cell - 0.5)); c < cols && x0 + (c + 0.5) * cell < xs[k + 1]; c++) if (v === 0 || label[r * cols + c] >= 0) label[r * cols + c] = v;
    }
  };
  for (const g of rings) paint(g, 0);
  parts.forEach((p, i) => { for (const g of p.rings) paint(g, i + 1); });
  const near = (i: number): number[] => { const c = i % cols, out: number[] = []; if (c > 0) out.push(i - 1); if (c < cols - 1) out.push(i + 1); if (i >= cols) out.push(i - cols); if (i < N - cols) out.push(i + cols); return out; };
  /** The cells marked −2 taken by their neighbours, step by step. */
  const spread = () => {
    let edge: number[] = [];
    for (let i = 0; i < N; i++) if (label[i] === -2 && near(i).some((j) => label[j] >= 0)) edge.push(i);
    while (edge.length) {
      const take: Array<[number, number]> = [];
      for (const i of edge) { if (label[i] !== -2) continue; const by = near(i).map((j) => label[j]).filter((v) => v >= 0).sort((p, q) => p - q); if (by.length) take.push([i, by[Math.floor(by.length / 2)]]); }
      const more = new Set<number>();
      for (const [i, v] of take) label[i] = v;
      for (const [i] of take) for (const j of near(i)) if (label[j] === -2) more.add(j);
      edge = [...more];
    }
  };
  if (parts.length) {
    // Slivers: what is not within reach of a place well inside its part. (A part narrow all over stays as it is.)
    const rad = Math.max(1.5, Math.max(12, Math.min(300, 0.013 * size)) / cell), was = label.slice(), thin: number[] = [];
    for (let v = 0; v < ids.length; v++) {
      const on = new Uint8Array(N);
      for (let i = 0; i < N; i++) on[i] = label[i] === v ? 1 : 0;
      const d = depth(on, cols, rows), away = new Uint8Array(N).fill(1);
      let core = false;
      for (let i = 0; i < N; i++) if (d[i] > rad) { away[i] = 0; core = true; }
      if (!core && v > 0) continue;
      const e = core ? depth(away, cols, rows) : null;
      for (let i = 0; i < N; i++) if (on[i] && (!e || e[i] > rad + 0.75)) thin.push(i);
    }
    for (const i of thin) label[i] = -2;
    spread();
    for (let i = 0; i < N; i++) if (label[i] === -2) label[i] = was[i];
    // Crumbs: a patch no bigger than a sliver is wide, cut off from the rest of its part.
    const seen = new Uint8Array(N), least = Math.PI * rad * rad * 1.5, patches: Array<{ v: number; cells: number[] }> = [];
    for (let i = 0; i < N; i++) {
      if (seen[i] || label[i] < 0) continue;
      const v = label[i], cells = [i]; seen[i] = 1;
      for (let k = 0; k < cells.length; k++) for (const j of near(cells[k])) if (!seen[j] && label[j] === v) { seen[j] = 1; cells.push(j); }
      patches.push({ v, cells });
    }
    const most = new Map<number, number>();
    for (const p of patches) most.set(p.v, Math.max(most.get(p.v) ?? 0, p.cells.length));
    let any = false;
    for (const p of patches) if (p.cells.length < least && (p.cells.length < most.get(p.v)! || p.v === 0) && p.cells.some((i) => near(i).some((j) => label[j] >= 0 && label[j] !== p.v))) { for (const i of p.cells) label[i] = -2; any = true; }
    if (any) { spread(); for (let i = 0; i < N; i++) if (label[i] === -2) label[i] = was[i]; }
  }
  const sums = ids.map(() => ({ n: 0, x: 0, y: 0 }));
  for (let i = 0; i < N; i++) if (label[i] >= 0) { const s = sums[label[i]]; s.n++; s.x += x0 + ((i % cols) + 0.5) * cell; s.y += y0 + (Math.floor(i / cols) + 0.5) * cell; }
  const out: Parted['parts'] = new Map();
  ids.forEach((id, v) => {
    const s = sums[v];
    if (!s.n) return;
    const on = new Uint8Array(N);
    // (Its middle: the place of it nearest the mean of its ground, so that it lies in the part.)
    const mx = s.x / s.n, my = s.y / s.n;
    let bd = Infinity, bx = mx, by = my;
    for (let i = 0; i < N; i++) if (label[i] === v) { on[i] = 1; const x = x0 + ((i % cols) + 0.5) * cell, y = y0 + (Math.floor(i / cols) + 0.5) * cell, d = Math.hypot(x - mx, y - my); if (d < bd) { bd = d; bx = x; by = y; } }
    out.set(id, { area: s.n * cell * cell, middle: bd < cell ? [mx, my] : [bx, by], rings: traced(on, cols, rows, x0, y0, cell, true) });
  });
  const at = (x: number, y: number): string | null => {
    const c = Math.floor((x - x0) / cell), r = Math.floor((y - y0) / cell);
    // (Beside the outline as drawn: the cell next to it.)
    for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const p = c + dc, q = r + dr; if (p >= 0 && q >= 0 && p < cols && q < rows && label[q * cols + p] >= 0) return ids[label[q * cols + p]]; }
    return null;
  };
  return { at, seams: parts.length ? seamsOf(label, cols, rows, x0, y0, cell, ids) : [], parts: out, cell };
}

/** The lines between cells of different parts, followed from where three parts (or the outside) meet to the next such place. */
function seamsOf(label: Int16Array, cols: number, rows: number, x0: number, y0: number, cell: number, ids: string[]): Seam[] {
  const W = cols + 1, by = new Map<number, Array<{ to: number; a: number; b: number; used?: boolean; twin?: { used?: boolean } }>>();
  const add = (p: number, q: number, a: number, b: number) => {
    const e = { to: q, a: Math.min(a, b), b: Math.max(a, b) } as { to: number; a: number; b: number; used?: boolean; twin?: { used?: boolean } }, f = { to: p, a: e.a, b: e.b, twin: e } as typeof e;
    e.twin = f;
    (by.get(p) ?? by.set(p, []).get(p)!).push(e); (by.get(q) ?? by.set(q, []).get(q)!).push(f);
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const v = label[r * cols + c];
    if (v < 0) continue;
    const e = c + 1 < cols ? label[r * cols + c + 1] : -1, n = r + 1 < rows ? label[(r + 1) * cols + c] : -1;
    if (e >= 0 && e !== v) add(r * W + c + 1, (r + 1) * W + c + 1, v, e);
    if (n >= 0 && n !== v) add((r + 1) * W + c, (r + 1) * W + c + 1, v, n);
  }
  const outside = (p: number): boolean => { const c = p % W, r = (p - c) / W; for (const [dc, dr] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const q = c + dc, s = r + dr; if (q < 0 || s < 0 || q >= cols || s >= rows || label[s * cols + q] < 0) return true; } return false; };
  const end = (p: number): boolean => { const l = by.get(p)!; return l.length !== 2 || outside(p) || l[0].a !== l[1].a || l[0].b !== l[1].b; };
  const xy = (p: number): [number, number] => { const c = p % W; return [x0 + c * cell, y0 + ((p - c) / W) * cell]; }, seams: Seam[] = [];
  const follow = (from: number, first: { to: number; a: number; b: number; used?: boolean; twin?: { used?: boolean } }, loop: boolean) => {
    const g: number[] = [...xy(from)];
    let p = from, e = first;
    for (let guard = 0; guard < 1_000_000; guard++) {
      e.used = true; if (e.twin) e.twin.used = true;
      const [ax, ay] = xy(p), [bx, by2] = xy(e.to);
      g.push((ax + bx) / 2, (ay + by2) / 2);
      p = e.to;
      if (p === from || end(p)) { g.push(bx, by2); break; }
      const next = by.get(p)!.find((q) => !q.used);
      if (!next) { g.push(bx, by2); break; }
      e = next;
    }
    // (The stairs of the grid smoothed; an end at the town's edge carried on past it, to be cut there.)
    if (loop) { const soft = softened(thinRing(evened(g.slice(2, -2), 5, true), 0.3 * cell), 4 * cell, true); seams.push({ geom: closed(soft).map((v) => Math.round(v * 100) / 100), a: ids[first.a], b: ids[first.b] }); return; }
    const line = softened(simplify(evened(g, 5), 0.3 * cell), 4 * cell);
    for (const side of [0, 1]) {
      const n = line.length, at = side ? p : from;
      if (!outside(at)) continue;
      const i = side ? n - 2 : 0;
      // (The way it runs there: from some cells back.)
      let k = side ? n - 4 : 2;
      while (k > 1 && k < n - 3 && Math.hypot(line[i] - line[k], line[i + 1] - line[k + 1]) < 4 * cell) k += side ? -2 : 2;
      const dx = line[i] - line[k], dy = line[i + 1] - line[k + 1], l = Math.hypot(dx, dy) || 1, ex = line[i] + (dx / l) * 4 * cell, ey = line[i + 1] + (dy / l) * 4 * cell;
      if (side) line.push(ex, ey); else line.unshift(ex, ey);
    }
    seams.push({ geom: line.map((v) => Math.round(v * 100) / 100), a: ids[first.a], b: ids[first.b] });
  };
  for (const [p, l] of by) if (end(p)) for (const e of l) if (!e.used) follow(p, e, false);
  for (const [p, l] of by) for (const e of l) if (!e.used) follow(p, e, true);
  return seams;
}
