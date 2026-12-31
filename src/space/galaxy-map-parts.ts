// What a galaxy's 2D map draws beside the powers' grounds (D3054, D3055), as shapes: the part of a ground that another occupies or
// claims or that leans to another, a sphere of influence outside all grounds, a neutral zone, the one outline of allies, and the
// lines between two powers (a war's front, a closed or an open border). Plain numbers in the units of the grounds, from their own
// fields, made with them (galaxy-map-borders.ts) beside the page.
import { contour, type Grid, rasterInside, type Ring, ringSegments } from '../star-borders/grid.ts';
import type { Win } from '../star-borders/generate.ts';

/** What is between two powers at a date and is drawn (domain/relations.ts). */
export type TieKind = 'war' | 'alliance' | 'neutral' | 'closed' | 'open';
export interface Tie { kind: TieKind; a: string; b: string }
export type PartKind = 'occupied' | 'disputed' | 'sphere' | 'neutral' | 'allied';
/** A part. `own`: whose ground it lies in; `other`: who occupies it, claims it too, or whom it leans to. `within`: `field` says how far inside its cells lie counted from the rest of that ground alone, over that ground's window; without: it is a shape of its own, and `field` how far inside that they lie (a sphere outside all grounds: `own` is nobody; a neutral zone: `own` and `other` are its two sides; allies: `members`, and `field` goes over all their grounds and the gaps between them). `rings`: where the part ends, for a broken line along it and for a map without a graphics card (none: it is all of its ground). */
export interface MapPart { kind: PartKind; own: string; other: string; within: boolean; win: Win; field: Float32Array; rings: Ring[]; members?: string[] }
/** A line between two powers: its ways (x, y, x, y …), `a` on their left, and how wide the strip is it runs in; of a neutral zone: its middle. */
export interface MapLine { kind: 'war' | 'closed' | 'open' | 'neutral'; a: string; b: string; ways: Float64Array[]; wide: number }
/** A ground as it is needed here, and a system that stands in it (`by`: who occupies it, `rival`: who claims it too, `sphere`: whom it leans to). */
interface Ground { id: string; win: Win; field: Float32Array }
export interface PartSystem { x: number; y: number; power: string; by?: string; rival?: string; sphere?: string }

/** So far off that it is nowhere near (units). */
const FAR = 256;
export const gridOf = (w: Win, h: number): Grid => ({ x0: w.i0 * h, y0: w.j0 * h, h, nx: w.nx, ny: w.ny });
export const spanOf = (all: readonly Win[]): Win => { const i0 = Math.min(...all.map((w) => w.i0)), j0 = Math.min(...all.map((w) => w.j0)); return { i0, j0, nx: Math.max(...all.map((w) => w.i0 + w.nx)) - i0, ny: Math.max(...all.map((w) => w.j0 + w.ny)) - j0 }; };
/** A field over another window (where it has no cells: as far outside as can be). */
export function over(win: Win, from: Win, f: Float32Array, none = -FAR): Float32Array {
  const out = new Float32Array(win.nx * win.ny).fill(none), i0 = Math.max(0, from.i0 - win.i0), i1 = Math.min(win.nx, from.i0 + from.nx - win.i0); if (i1 <= i0) return out;
  for (let j = Math.max(0, from.j0 - win.j0); j < Math.min(win.ny, from.j0 + from.ny - win.j0); j++) { const at = (j + win.j0 - from.j0) * from.nx + i0 + win.i0 - from.i0; out.set(f.subarray(at, at + i1 - i0), j * win.nx + i0); } return out;
}
/** A ground made on another grid, as it is on this one (the systems that lean to a power can lie so far out that all is made coarser with them). */
export function regrid(t: Ground, from: number, to: number): Ground {
  if (from === to) return t; const by = to / from, { win, field } = t, i0 = Math.ceil(win.i0 / by), j0 = Math.ceil(win.j0 / by), nx = Math.floor((win.i0 + win.nx - 1) / by) - i0 + 1, ny = Math.floor((win.j0 + win.ny - 1) / by) - j0 + 1, out = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const u = (i + i0) * by - win.i0, v = (j + j0) * by - win.j0, a = Math.min(win.nx - 2, Math.floor(u)), b = Math.min(win.ny - 2, Math.floor(v)), p = u - a, q = v - b, k = b * win.nx + a; out[j * nx + i] = (field[k] * (1 - p) + field[k + 1] * p) * (1 - q) + (field[k + win.nx] * (1 - p) + field[k + win.nx + 1] * p) * q; }
  return { id: t.id, win: { i0, j0, nx, ny }, field: out };
}
/** The pieces a window's cells fall into where `is` holds: each cell's piece (-1: none), how many cells each has, whether it goes to the window's edge. */
export function pieces(win: Win, is: (k: number) => boolean): { of: Int32Array; size: number[]; open: boolean[] } {
  const { nx, ny } = win, of = new Int32Array(nx * ny).fill(-1), size: number[] = [], open: boolean[] = [], todo: number[] = [];
  for (let first = 0; first < of.length; first++) {
    if (of[first] >= 0 || !is(first)) continue; const id = size.length; size.push(0); open.push(false); of[first] = id; todo.push(first);
    while (todo.length) {
      const k = todo.pop()!, i = k % nx, j = (k - i) / nx; size[id]++; if (!i || !j || i === nx - 1 || j === ny - 1) open[id] = true;
      for (const [q, there] of [[k - 1, i > 0], [k + 1, i < nx - 1], [k - nx, j > 0], [k + nx, j < ny - 1]] as const) if (there && of[q] < 0 && is(q)) { of[q] = id; todo.push(q); }
    }
  }
  return { of, size, open };
}
/** Each of the first's cells changed by the second's. */
const each = (a: Float32Array, b: Float32Array, f: (x: number, y: number) => number): Float32Array => { for (let k = 0; k < a.length; k++) a[k] = f(a[k], b[k]); return a; };
const less = (a: Float32Array, b: Float32Array): Float32Array => { for (let k = 0; k < a.length; k++) if (b[k] < a[k]) a[k] = b[k]; return a; };
const more = (a: Float32Array, b: Float32Array): Float32Array => { for (let k = 0; k < a.length; k++) if (b[k] > a[k]) a[k] = b[k]; return a; };
const turned = (a: Float32Array, by = 0): Float32Array => a.map((v) => -v - by);
/** A field's corners taken off (each cell the mean of itself and its neighbours, lightly, so many times). */
export function eased(f: Float32Array, { nx, ny }: Win, times: number): Float32Array {
  let a = f; for (let n = 0; n < times; n++) { const b = new Float32Array(a.length), c = new Float32Array(a.length); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; b[k] = 0.5 * a[k] + 0.25 * (a[i ? k - 1 : k] + a[i < nx - 1 ? k + 1 : k]); } for (let k = 0; k < c.length; k++) c[k] = 0.5 * b[k] + 0.25 * (b[k >= nx ? k - nx : k] + b[k < c.length - nx ? k + nx : k]); a = c; } return a;
}
/** How far each cell lies inside an outline (outside: less than 0), told as far as `BAND` cells from it; beyond that it is all as far. */
export const BAND = 12;
function depths(win: Win, h: number, rings: Ring[], inside: (k: number) => boolean): Float32Array {
  const { nx, ny, i0, j0 } = win, d = new Float32Array(nx * ny).fill(BAND * BAND), s = ringSegments(rings);
  for (let q = 0; q < s.length; q += 4) {
    const ax = s[q] / h - i0, ay = s[q + 1] / h - j0, dx = (s[q + 2] - s[q]) / h, dy = (s[q + 3] - s[q + 1]) / h, long = dx * dx + dy * dy || 1, i1 = Math.min(nx - 1, Math.floor(Math.max(ax, ax + dx) + BAND)), j1 = Math.min(ny - 1, Math.floor(Math.max(ay, ay + dy) + BAND)), left = Math.max(0, Math.ceil(Math.min(ax, ax + dx) - BAND));
    for (let j = Math.max(0, Math.ceil(Math.min(ay, ay + dy) - BAND)); j <= j1; j++) for (let i = left, k = j * nx + left; i <= i1; i++, k++) { const x = i - ax, y = j - ay; let t = (x * dx + y * dy) / long; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = x - t * dx, v = y - t * dy, w = u * u + v * v; if (w < d[k]) d[k] = w; }
  }
  for (let k = 0; k < d.length; k++) d[k] = (inside(k) ? h : -h) * Math.sqrt(d[k]); return d;
}
/** The same of a shape given by any field, and its outline; the same of outlines. */
interface Shape { field: Float32Array; rings: Ring[] }
const exact = (win: Win, h: number, f: Float32Array): Shape => { const rings = contour(gridOf(win, h), f); return { rings, field: depths(win, h, rings, (k) => f[k] > 0) }; };
const ringed = (win: Win, h: number, rings: Ring[]): Shape => { const inside = rasterInside(gridOf(win, h), rings); return { rings, field: depths(win, h, rings, (k) => inside[k] === 1) }; };

/** The parts of a ground that some of its systems have, by what is said of them: every place goes with the nearest system. */
function cuts(t: Ground, h: number, systems: readonly PartSystem[], said: (s: PartSystem) => string): Map<string, Shape> {
  const out = new Map<string, Shape>(), all = [...new Set(systems.map(said))].sort(); if (!all.some((q) => q)) return out; if (all.length === 1) return out.set(all[0], { field: new Float32Array(t.field.length).fill(BAND * h), rings: [] });
  // (worked out on every other cell: the line is smooth between them)
  const wide = 2 * h, w: Win = { i0: Math.floor(t.win.i0 / 2) - 1, j0: Math.floor(t.win.j0 / 2) - 1, nx: Math.ceil(t.win.nx / 2) + 3, ny: Math.ceil(t.win.ny / 2) + 3 }, { nx, ny } = w, near = new Map(all.map((q) => [q, new Float32Array(nx * ny).fill(FAR * FAR)]));
  for (const s of systems) { const d = near.get(said(s))!; for (let j = 0; j < ny; j++) { const y = ((j + w.j0) * wide - s.y) ** 2; for (let i = 0; i < nx; i++) { const x = (i + w.i0) * wide - s.x, v = x * x + y, k = j * nx + i; if (v < d[k]) d[k] = v; } } }
  for (const d of near.values()) for (let k = 0; k < d.length; k++) d[k] = Math.sqrt(d[k]);
  for (const q of all) { if (!q) continue; const rest = new Float32Array(nx * ny).fill(FAR); for (const [o, d] of near) if (o !== q) less(rest, d); out.set(q, ringed(t.win, h, contour(gridOf(w, wide), eased(each(rest, near.get(q)!, (o, mine) => 0.5 * (o - mine)), w, 1)))); } return out;
}
/** A shape without its pieces that none of some places lies in. */
function holding(win: Win, h: number, f: Float32Array, places: ReadonlyArray<{ x: number; y: number }>): Float32Array {
  const { nx, ny } = win, kept = new Uint8Array(f.length), todo: number[] = [], add = (i: number, j: number): void => { const k = j * nx + i; if (i >= 0 && j >= 0 && i < nx && j < ny && !kept[k] && f[k] > 0) { kept[k] = 1; todo.push(k); } };
  for (const p of places) { const i = Math.round(p.x / h) - win.i0, j = Math.round(p.y / h) - win.j0; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) add(i + a, j + b); }
  while (todo.length) { const k = todo.pop()!, i = k % nx, j = (k - i) / nx; add(i + 1, j); add(i - 1, j); add(i, j + 1); add(i, j - 1); } return f.map((v, k) => (v > 0 && !kept[k] ? -0.25 * h : v));
}
/** A shape with the small pockets in it filled (each no larger than so many cells). */
function filled({ nx, ny }: Win, h: number, f: Float32Array, most: number): Float32Array {
  const seen = new Uint8Array(f.length); for (let first = 0; first < f.length; first++) {
    if (seen[first] || f[first] > 0) continue; const piece = [first]; let open = false; seen[first] = 1;
    for (let q = 0; q < piece.length; q++) { const k = piece[q], i = k % nx, j = (k - i) / nx; if (!i || !j || i === nx - 1 || j === ny - 1) { open = true; continue; } for (const o of [k - 1, k + 1, k - nx, k + nx]) if (!seen[o] && f[o] <= 0) { seen[o] = 1; piece.push(o); } }
    if (!open && piece.length <= most) for (const k of piece) f[k] = 0.25 * h;
  } return f;
}
/** Where two areas meet that keep so wide a strip between them: the line as far from the one as from the other, until they part; the first area on its left. */
function meeting(win: Win, h: number, a: Float32Array, b: Float32Array, wide: number, least: number): Float64Array[] {
  const g = gridOf(win, h), near = more(a.slice(), b), out: Float64Array[] = [], at = (x: number, y: number): number => { const u = x / h - win.i0, v = y / h - win.j0, i = Math.min(win.nx - 2, Math.max(0, Math.floor(u))), j = Math.min(win.ny - 2, Math.max(0, Math.floor(v))), p = u - i, q = v - j, k = j * win.nx + i; return (near[k] * (1 - p) + near[k + 1] * p) * (1 - q) + (near[k + win.nx] * (1 - p) + near[k + win.nx + 1] * p) * q; };
  for (const r of contour(g, each(a.slice(), b, (x, y) => x - y))) {
    // (a place where the strip is a little wider breaks no line; but its ends are where it begins to be)
    const n = r.length / 2, edge = (v: number, from: number, many: number): boolean => { const q = v / h - from; return q < 1.01 || q > many - 2.01; }, off = Array.from({ length: n }, (_, i) => (edge(r[2 * i], win.i0, win.nx) || edge(r[2 * i + 1], win.j0, win.ny) ? FAR : -at(r[2 * i], r[2 * i + 1]) - wide / 2)), ok = off.map((v) => v < 1.25 * h), first = ok.indexOf(false), ways: number[][] = [], end = (way: number[]): number[] => { let l = 0, m = way.length; while (l < m && off[way[l]] > 0.3 * h) l++; while (m > l && off[way[m - 1]] > 0.3 * h) m--; return way.slice(l, m); };
    if (first < 0) ways.push([...Array(n + 1).keys()].map((i) => i % n)); else { let way: number[] = []; for (let q = 1; q <= n; q++) { const i = (first + q) % n; if (ok[i]) way.push(i); else { way = end(way); if (way.length > 2) ways.push(way); way = []; } } }
    for (const way of ways) {
      let p = Float64Array.from(way.flatMap((i) => [r[2 * i], r[2 * i + 1]])); const m = way.length, round = first < 0; let long = 0; for (let i = 1; i < m; i++) long += Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]); if (long < least) continue;
      for (let times = 0; times < 6; times++) { const q = p.slice(); for (let i = 0; i < m; i++) { const [before, after] = round ? [i ? i - 1 : m - 2, i < m - 1 ? i + 1 : 1] : [i - 1, i + 1]; if (before < 0 || after >= m) continue; for (const o of [0, 1]) q[2 * i + o] = 0.5 * p[2 * i + o] + 0.25 * (p[2 * before + o] + p[2 * after + o]); } p = q; } out.push(p);
    }
  }
  return out;
}
/** What can tell of each cell of a window how far inside it lies (`none`: what it says beyond its own). */
export interface Told { win: Win; over(win: Win, none?: number): Float32Array }
/** The lines between powers: where two of them meet, and how wide the strip is that they keep between them. A front runs between what each of the two holds, an occupied part with its occupier. `within`: they are looked for in this window alone. */
export function linesBetween({ h, reach, ties, wide, ground, occupied, within }: { h: number; reach: number; ties: readonly Tie[]; wide(a: string, b: string): number; ground(id: string): Told | null; occupied: ReadonlyArray<Told & { own: string; other: string }>; within?: Win }): MapLine[] {
  return ties.flatMap(({ kind, a, b }) => {
    if (kind === 'alliance' || a === b) return [];
    // (only where the windows of both reach: beyond that they are nowhere near each other)
    const by = (id: string): Array<Told & { own: string; other: string }> => (kind === 'war' ? occupied.filter((p) => p.own === id || p.other === id) : []), span = (id: string): Win | null => { const all = [ground(id), ...by(id).filter((p) => p.other === id)].flatMap((t) => (t ? [t.win] : [])); return all.length ? spanOf(all) : null; }, p = span(a), q = span(b); if (!p || !q) return [];
    const all = [p, q, ...(within ? [within] : [])], i0 = Math.max(...all.map((w) => w.i0)), j0 = Math.max(...all.map((w) => w.j0)), win: Win = { i0, j0, nx: Math.min(...all.map((w) => w.i0 + w.nx)) - i0, ny: Math.min(...all.map((w) => w.j0 + w.ny)) - j0 }; if (win.nx < 3 || win.ny < 3) return [];
    const whole = (id: string): Float32Array => ground(id)?.over(win) ?? new Float32Array(win.nx * win.ny).fill(-FAR), held = (id: string): Float32Array => { const f = whole(id); for (const o of by(id)) if (o.own === id) less(f, turned(o.over(win, FAR))); else more(f, less(o.over(win), whole(o.own))); return f; };
    const between = wide(a, b), ways = meeting(win, h, held(a), held(b), between, 0.3 * reach); return ways.length ? [{ kind, a, b, ways, wide: between }] : [];
  });
}
/** Those of some powers that are all allied with each other, as large groups as there are. */
export function alliances(ties: readonly Tie[], there: ReadonlySet<string>): string[][] {
  const with_ = new Map<string, Set<string>>(), join = (a: string, b: string): void => { const q = with_.get(a); if (q) q.add(b); else with_.set(a, new Set([b])); }; for (const { kind, a, b } of ties) if (kind === 'alliance' && a !== b && there.has(a) && there.has(b)) { join(a, b); join(b, a); }
  const out: string[][] = [], grow = (now: string[], may: string[], had: string[]): void => { if (!may.length && !had.length) { if (now.length > 1 && out.length < 40) out.push([...now].sort()); return; } while (may.length) { const p = may.pop()!, w = with_.get(p)!; grow([...now, p], may.filter((q) => w.has(q)), had.filter((q) => w.has(q))); had.push(p); } };
  grow([], [...with_.keys()].sort(), []); return out.sort((a, b) => (a.join() < b.join() ? -1 : 1));
}

/** What the parts are made of: the grounds (cells `h` apart, all lengths in their units), the systems in them, how far one reaches, the gap two powers keep, what is between two of them, the neutral zones (outlines), and the systems nobody holds that lean to a power with the grounds as they would be if they were that power's. */
export interface PartsFrom { h: number; grounds: readonly Ground[]; systems: readonly PartSystem[]; reach: number; gap(a: string, b: string): number; ties: readonly Tie[]; strips: ReadonlyArray<{ a: string; b: string; rings: Ring[] }>; leaning?: { systems: ReadonlyArray<{ x: number; y: number; sphere: string }>; grounds: readonly Ground[] } }
/** All the parts and lines; of each ground whose border another beside it is to be drawn weaker towards (an ally's, an open one's): how far inside the two together its cells lie. */
export function partsOf({ h, grounds, systems, reach, gap, ties, strips, leaning }: PartsFrom): { parts: MapPart[]; lines: MapLine[]; blocs: Map<string, Float32Array> } {
  const parts: MapPart[] = [], lines: MapLine[] = [], blocs = new Map<string, Float32Array>(), byId = new Map(grounds.map((t) => [t.id, t])); if (!grounds.length && !leaning) return { parts, lines, blocs };

  // ---- of a ground: occupied, disputed, leaning to another
  for (const t of grounds) {
    const own = systems.filter((s) => s.power === t.id); if (!own.some((s) => s.by || s.rival || s.sphere)) continue;
    for (const [q, shape] of cuts(t, h, own, (s) => (s.by ? `occupied|${s.by}` : s.rival ? `disputed|${s.rival}` : s.sphere ? `sphere|${s.sphere}` : ''))) { const at = q.indexOf('|'); parts.push({ kind: q.slice(0, at) as PartKind, own: t.id, other: q.slice(at + 1), within: true, win: t.win, ...shape }); }
  }
  // ---- outside all grounds: what would be a power's if the systems leaning to it were, and is nobody's
  for (const id of new Set(leaning?.systems.map((s) => s.sphere))) {
    const t = leaning!.grounds.find((q) => q.id === id); if (!t) continue; let f: Float32Array = t.field.slice(); for (const o of grounds) less(f, turned(over(t.win, o.win, o.field), o.id === id ? 0 : gap(o.id, id)));
    f = holding(t.win, h, f, leaning!.systems.filter((s) => s.sphere === id)); if (f.some((v) => v > 0)) parts.push({ kind: 'sphere', own: '', other: id, within: false, win: t.win, ...exact(t.win, h, f) });
  }

  // ---- between two: neutral zones (nobody else's ground is in one)
  for (const s of strips) {
    const pts = s.rings.flatMap((r) => [...r]), xs = pts.filter((_, i) => !(i % 2)), ys = pts.filter((_, i) => i % 2); if (!xs.length) continue; const m = 8, low = (v: number[]): number => Math.floor(v.reduce((a, b) => Math.min(a, b)) / h) - m, high = (v: number[]): number => Math.ceil(v.reduce((a, b) => Math.max(a, b)) / h) + m, i0 = low(xs), j0 = low(ys), win: Win = { i0, j0, nx: high(xs) - i0 + 1, ny: high(ys) - j0 + 1 };
    let shape = ringed(win, h, s.rings); const f = shape.field, others = grounds.filter((t) => t.id !== s.a && t.id !== s.b).map((t) => over(win, t.win, t.field)).filter((o) => o.some((v, k) => v > 0 && f[k] > 0)); if (others.length) { for (const o of others) less(f, turned(o)); shape = exact(win, h, f); }
    if (shape.field.some((v) => v > 0)) parts.push({ kind: 'neutral', own: s.a, other: s.b, within: false, win, ...shape });
  }
  if (!grounds.length || !ties.length) return { parts, lines, blocs };

  // ---- between two: where they meet
  const told = (t: Ground): Told => ({ win: t.win, over: (win, none) => over(win, t.win, t.field, none) });
  lines.push(...linesBetween({ h, reach, ties, wide: gap, ground: (id) => { const t = byId.get(id); return t ? told(t) : null; }, occupied: parts.filter((p) => p.kind === 'occupied').map((p) => ({ own: p.own, other: p.other, ...told({ id: '', win: p.win, field: p.field }) })) }));
  // ---- allies: one outline round them and the gaps between them
  const joined = (ids: readonly string[]): Shape & { win: Win } => {
    const wins = ids.map((id) => byId.get(id)!.win), win = spanOf(wins), f = over(win, wins[0], byId.get(ids[0])!.field); for (const id of ids.slice(1)) more(f, over(win, byId.get(id)!.win, byId.get(id)!.field)); let wide = 0; for (const a of ids) for (const b of ids) if (a !== b) wide = Math.max(wide, gap(a, b)); const by = wide / 2 + 1.5 * h, field = exact(win, h, filled(win, h, f.map((v) => v + by), (3 * reach ** 2) / h ** 2)).field.map((v) => v - by); return { win, field, rings: contour(gridOf(win, h), field) };
  };
  const weaker = (ids: readonly string[], j: Shape & { win: Win }): void => { for (const id of ids) { const t = byId.get(id)!, f = over(t.win, j.win, j.field), had = blocs.get(id); blocs.set(id, had ? more(had, f) : f); } };
  for (const members of alliances(ties, new Set(byId.keys()))) { const j = joined(members); parts.push({ kind: 'allied', own: members[0], other: members[1], within: false, ...j, members }); weaker(members, j); }
  for (const { kind, a, b } of ties) if (kind === 'open' && lines.some((l) => l.kind === 'open' && l.a === a && l.b === b)) weaker([a, b], joined([a, b]));
  return { parts, lines, blocs };
}
