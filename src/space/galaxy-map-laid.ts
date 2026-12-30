// What the borders of a galaxy's 2D map make of what is laid down by hand (D3058, D3059): ground given to a power and places kept
// clear, laid over the borders the star maps' engine draws by who holds what; a treaty line, which the border of two powers
// follows; and borders that run along a grid of sectors, each sector the ground of whoever holds most of the systems in it.
// Plain numbers in the units of the grounds, `h` of them from cell to cell (galaxy-map-borders.ts, whose worker makes all this).
import { contour, crossesAny, depthField, distanceField, rasterInside, type Ring, ringsArea, type Segments, signedDistance, unsharedSegments } from '../star-borders/grid.ts';
import type { Territory, Win } from '../star-borders/generate.ts';
import { cellsOf, type GroundPart, type Hand, layerAt } from './galaxy-map-hand.ts';
import { gridOf, over, pieces, spanOf } from './galaxy-map-parts.ts';
import { gridKey, outlinesOf, type Sector, type SectorGrid, sectorOf, sectorsOf, middleOf } from './galaxy-map-sectors.ts';

/** A power's ground, as the engine gives it, and all of them with the strips between two that keep a neutral zone. */
export type LaidGround = Pick<Territory, 'id' | 'rings' | 'area' | 'anchor' | 'depth' | 'bbox' | 'win' | 'field'>;
export interface Laid { h: number; grounds: Map<string, LaidGround>; strips: Array<{ a: string; b: string; rings: Ring[] }> }
/** A system: where it stands, and whose it is. */
interface Spot { x: number; y: number; power: string }

/** So far off that it is nowhere near. */
const FAR = 256;
const CLEAR = '';

/** A ground from any field that is more than 0 inside it. */
function made(id: string, win: Win, h: number, f: Float32Array): LaidGround {
  const g = gridOf(win, h), rings = contour(g, f), field = signedDistance(g, rings, (k) => f[k] > 0); let at = -1, depth = 0; for (let k = 0; k < field.length; k++) if (field[k] > depth) { depth = field[k]; at = k; }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const r of rings) for (let i = 0; i < r.length; i += 2) { if (r[i] < x0) x0 = r[i]; if (r[i] > x1) x1 = r[i]; if (r[i + 1] < y0) y0 = r[i + 1]; if (r[i + 1] > y1) y1 = r[i + 1]; }
  return { id, rings, area: Math.abs(ringsArea(rings)), anchor: at < 0 ? null : [(win.i0 + (at % win.nx)) * h, (win.j0 + Math.floor(at / win.nx)) * h], depth, bbox: [x0, y0, x1, y1], win, field };
}
/** The window that takes in a box and so much round it. */
const windowOf = ([x0, y0, x1, y1]: readonly number[], h: number, room: number): Win => { const i0 = Math.floor((x0 - room) / h) - 1, j0 = Math.floor((y0 - room) / h) - 1; return { i0, j0, nx: Math.ceil((x1 + room) / h) + 2 - i0, ny: Math.ceil((y1 + room) / h) + 2 - j0 }; };
/** The neutral strip between two grounds that keep so much between them. */
function stripOf(p: LaidGround, q: LaidGround, h: number, wide: number, clear: { win: Win; f: Float32Array } | null): Ring[] {
  const win = spanOf([p.win, q.win]), a = over(win, p.win, p.field), b = over(win, q.win, q.field), c = clear && over(win, clear.win, clear.f); for (let k = 0; k < a.length; k++) a[k] = Math.min(-a[k], -b[k], 1.5 * wide + a[k] + b[k], c ? -c[k] : FAR); return contour(gridOf(win, h), a);
}

// ---- ground given by hand, and places kept clear

/** How far inside what is drawn for each power every cell lies, and (`CLEAR`) inside the places kept clear: told as far out as `room`. */
export interface HandFields { win: Win; of: Map<string, Float32Array> }
export function handFields(hand: Hand, unit: number, h: number, room: number): HandFields | null {
  const boxes = hand.layers.flatMap((l) => (l.who || l.clear ? l.parts.map((q) => ways(q, unit).reduce((b, w) => grown(b, w.p, w.r), [Infinity, Infinity, -Infinity, -Infinity])) : [])); if (!boxes.length) return null;
  const box = [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))], win = windowOf(box, h, room + 4 * h), of = new Map<string, Float32Array>(), n = win.nx * win.ny;
  for (const l of hand.layers) {
    const d = new Float32Array(n).fill(-FAR); for (const q of l.parts) lay(d, win, h, q, unit, room + 2 * h);
    // (what is drawn later lies over what was drawn before)
    for (const f of of.values()) for (let k = 0; k < n; k++) if (-d[k] < f[k]) f[k] = -d[k]; if (!l.who && !l.clear) continue; const had = of.get(l.who); if (!had) of.set(l.who, d); else for (let k = 0; k < n; k++) if (d[k] > had[k]) had[k] = d[k];
  }
  return { win, of };
}
/** A piece as ways, in units (`r`: half its width; 0: an outline). */
const ways = (q: GroundPart, unit: number): Array<{ p: Float64Array; r: number }> => ('p' in q ? [{ p: Float64Array.from(q.p, (v) => v / unit), r: q.r / unit }] : ('ring' in q ? [q.ring] : cellsOf(q).flatMap((c) => outlinesOf(q.of, c))).map((p) => ({ p: Float64Array.from(p, (v) => v / unit), r: 0 })));
const grown = (b: number[], p: ArrayLike<number>, r: number): number[] => { for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i] - r); b[1] = Math.min(b[1], p[i + 1] - r); b[2] = Math.max(b[2], p[i] + r); b[3] = Math.max(b[3], p[i + 1] + r); } return b; };
/** One piece laid on a field: how far inside it each cell lies, where that is more than was there. */
function lay(d: Float32Array, win: Win, h: number, q: GroundPart, unit: number, room: number): void {
  const all = ways(q, unit);
  if ('p' in q) {
    // (a stroke: from piece to piece of its way)
    const [{ p, r }] = all, m = p.length, reach = r + room; for (let s = 0; s < Math.max(1, m / 2 - 1); s++) {
      const ax = p[2 * s] / h - win.i0, ay = p[2 * s + 1] / h - win.j0, dx = (2 * s + 2 < m ? p[2 * s + 2] / h - win.i0 : ax) - ax, dy = (2 * s + 3 < m ? p[2 * s + 3] / h - win.j0 : ay) - ay, l = dx * dx + dy * dy || 1, e = reach / h, i0 = Math.max(0, Math.ceil(Math.min(ax, ax + dx) - e)), i1 = Math.min(win.nx - 1, Math.floor(Math.max(ax, ax + dx) + e)), j1 = Math.min(win.ny - 1, Math.floor(Math.max(ay, ay + dy) + e));
      for (let j = Math.max(0, Math.ceil(Math.min(ay, ay + dy) - e)); j <= j1; j++) for (let i = i0, k = j * win.nx + i0; i <= i1; i++, k++) { const x = i - ax, y = j - ay; let t = (x * dx + y * dy) / l; t = t < 0 ? 0 : t > 1 ? 1 : t; const v = r - h * Math.hypot(x - t * dx, y - t * dy); if (v > d[k]) d[k] = v; }
    } return;
  }
  const rings = all.map((w) => w.p), w = windowOf(rings.reduce((b, p) => grown(b, p, 0), [Infinity, Infinity, -Infinity, -Infinity]), h, room), g = gridOf(w, h), inside = rasterInside(g, rings), far = distanceField(g, unsharedSegments(rings));
  for (let j = Math.max(0, win.j0 - w.j0); j < Math.min(w.ny, win.j0 + win.ny - w.j0); j++) for (let i = Math.max(0, win.i0 - w.i0); i < Math.min(w.nx, win.i0 + win.nx - w.i0); i++) { const k = j * w.nx + i, v = inside[k] ? far[k] : -far[k], o = (j + w.j0 - win.j0) * win.nx + i + w.i0 - win.i0; if (v > d[o]) d[o] = v; }
}

/** Where a ground given by hand meets the ground the same power has by its systems, the corner between them is filled so far (units). */
const FILLET = 1.6;
/** What the engine drew, with what is laid by hand over it. Ground given by hand stays as it was drawn, and the ground others have by their systems keeps off it by all of the gap; two given by hand that meet keep off by half of it each. Scraps cut off with no system in them go (`tidy`: smaller than that). */
export function withHand(from: Laid, hand: HandFields | null, spots: readonly Spot[], gap: (a: string, b: string) => number, neutral: ReadonlyArray<readonly [string, string]>, tidy: number): Laid {
  if (!hand) return from; const { h } = from, { win: hw, of } = hand, grounds = new Map(from.grounds), plain = new Map<string, { win: Win; f: Float32Array; corner?: Float32Array; any: boolean }>();
  for (const id of new Set([...from.grounds.keys(), ...[...of.keys()].filter((q) => q !== CLEAR)])) {
    const t = from.grounds.get(id), own = of.get(id), there = !!t?.rings.length, win = own ? (there ? spanOf([t.win, hw]) : hw) : t!.win, others = [...of].filter(([q]) => q !== id).map(([q, f]) => ({ f: over(win, hw, f), by: q === CLEAR ? 0 : gap(id, q) })), f = there ? over(win, t.win, t.field) : new Float32Array(win.nx * win.ny).fill(-FAR), mine = own && over(win, hw, own), corner = mine && new Float32Array(f.length); let any = !!own;
    for (let k = 0; k < f.length; k++) {
      let v = f[k]; const was = v; for (const o of others) { const q = -o.f[k] - o.by; if (q < v) v = q; } if (v < was && (v <= 0 ? was > 0 : was < 1.5 * h)) any = true;
      if (mine) { let m = mine[k]; for (const o of others) { const q = (m - o.f[k] - o.by) / 2; if (o.by && q < m) m = q; } const near = 1 - Math.abs(v - m) / FILLET; if (near > 0 && v > -FILLET && m > -FILLET) corner![k] = (near * near * FILLET) / 4; if (m > v) v = m; } f[k] = v;
    }
    plain.set(id, { win, f, ...(corner ? { corner } : {}), any });
  }
  for (const [id, { win, f, corner, any }] of plain) {
    if (!any) continue; const mine = of.get(id) && over(win, hw, of.get(id)!);
    // (the filled corner keeps off the others as well)
    if (corner) { const all = [...plain].filter(([q]) => q !== id).map(([q, o]) => ({ f: over(win, o.win, o.f), by: gap(id, q) })), clear = of.get(CLEAR); if (clear) all.push({ f: over(win, hw, clear), by: 0 }); for (let k = 0; k < f.length; k++) if (corner[k]) { let v = f[k] + corner[k]; for (const o of all) v = Math.min(v, Math.max(f[k], -o.f[k] - o.by)); f[k] = v; } }
    const p = pieces(win, (k) => f[k] > 0), holds = new Uint8Array(p.size.length); for (const s of spots) if (s.power === id) { const i = Math.round(s.x / h) - win.i0, j = Math.round(s.y / h) - win.j0; if (i >= 0 && j >= 0 && i < win.nx && j < win.ny) { const q = p.of[j * win.nx + i]; if (q >= 0) holds[q] = 1; } }
    if (mine) for (let k = 0; k < f.length; k++) if (mine[k] > 0 && p.of[k] >= 0) holds[p.of[k]] = 1; for (let k = 0; k < f.length; k++) { const q = p.of[k]; if (q >= 0 && !holds[q] && p.size[q] * h * h < tidy) f[k] = -0.25 * h; }
    grounds.set(id, made(id, win, h, f));
  }
  const touched = new Set([...plain].flatMap(([id, q]) => (q.any ? [id] : []))), clear = of.get(CLEAR); return touched.size ? { h, grounds, strips: again(from, grounds, neutral, touched, gap, clear ? { win: hw, f: clear } : null) } : from;
}
/** The strips between the pairs that keep a neutral zone: of those with a ground that was changed, anew. */
function again(from: Laid, grounds: ReadonlyMap<string, LaidGround>, neutral: ReadonlyArray<readonly [string, string]>, touched: ReadonlySet<string>, gap: (a: string, b: string) => number, clear: { win: Win; f: Float32Array } | null): Laid['strips'] {
  const strips = from.strips.filter((s) => !touched.has(s.a) && !touched.has(s.b)); for (const [a, b] of neutral) { const p = grounds.get(a), q = grounds.get(b); if ((touched.has(a) || touched.has(b)) && p?.rings.length && q?.rings.length) { const rings = stripOf(p, q, from.h, gap(a, b), clear); if (rings.length) strips.push({ a, b, rings }); } } return strips;
}
/** A ground with the places kept clear cut out of it. */
export function keptOut(t: LaidGround, h: number, hand: HandFields | null): LaidGround { const c = hand?.of.get(CLEAR); if (!c) return t; const f = over(t.win, hand!.win, c); for (let k = 0; k < f.length; k++) f[k] = Math.min(t.field[k], -f[k]); return made(t.id, t.win, h, f); }

// ---- treaty lines

/** The point of some straight pieces nearest to a place. */
function nearest(s: Segments, x: number, y: number): [number, number] | null {
  let best = Infinity, out: [number, number] | null = null; for (let k = 0; k < s.length; k += 4) { const dx = s[k + 2] - s[k], dy = s[k + 3] - s[k + 1], l = dx * dx + dy * dy; let t = l ? ((x - s[k]) * dx + (y - s[k + 1]) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = s[k] + t * dx, v = s[k + 1] + t * dy, d = (x - u) ** 2 + (y - v) ** 2; if (d < best) { best = d; out = [u, v]; } } return out;
}
/**
 * The border of two powers led along the treaty lines between them. From each end of a line the border goes the shortest way
 * back to the course it had (or to where the ground of both ends), and the land between the line and that course goes to the
 * other side of it, whoever's systems lie there. Which side of the line is whose: where more of its own systems are and
 * fewer of the other's, the near ones counting for more. `from`: made with no gap between the two; `lines`: x, y, x, y … (units).
 */
export function alongTreaty(from: Laid, a: string, b: string, lines: ReadonlyArray<ArrayLike<number>>, spots: readonly Spot[], gap: number, reach: number): { a: LaidGround; b: LaidGround } | null {
  const { h, grounds } = from, p = grounds.get(a), q = grounds.get(b); if (!p?.rings.length || !q?.rings.length) return null;
  const win = spanOf([p.win, q.win]), { nx, ny } = win, n = nx * ny, g = gridOf(win, h), fa = over(win, p.win, p.field), fb = over(win, q.win, q.field), who = new Uint8Array(n), both = new Float32Array(n), side = new Float32Array(n), walls: number[] = [], next = [1, -1, nx, -nx], X = (k: number): number => (win.i0 + (k % nx)) * h, Y = (k: number): number => (win.j0 + Math.floor(k / nx)) * h;
  // (a border may run through a cell's very middle, between two powers whose systems stand evenly: that is the one's or the other's, or nothing would join them)
  for (let k = 0; k < n; k++) { both[k] = Math.max(fa[k], fb[k]); if (!both[k] && fa[k] === fb[k]) both[k] = 1e-3 * h; who[k] = both[k] <= 0 ? 0 : fa[k] > fb[k] ? 1 : 2; side[k] = who[k] === 1 ? fa[k] : who[k] ? -fb[k] : fa[k] - fb[k]; }
  const whole = depthField(g, both), rim = contour(g, both).filter((r) => ringsArea([r]) > 0), course = Float64Array.from([...segmentsOf(contour(g, side)).filter((_, i, l) => { const s = i - (i % 4); return at(whole, (l[s] + l[s + 2]) / 2, (l[s + 1] + l[s + 3]) / 2) > 0.5 * h; }), ...rim.flatMap((r) => [...segmentsOf([r])])]); let parted = false;
  function at(f: Float32Array, x: number, y: number): number { const i = Math.round(x / h) - win.i0, j = Math.round(y / h) - win.j0; return i < 0 || j < 0 || i >= nx || j >= ny ? -FAR : f[j * nx + i]; }
  for (const drawn of lines) {
    // (moved by a hair, no two ways alike: a line, or the way back from its end, that ran through the cells' very middles would part none of them)
    const line = Float64Array.from(drawn, (v, i) => v + (i % 2 ? 6.789e-5 : 1.2345e-4) * h), own = segmentsOf([line], false), m = line.length, wall = [...own]; for (const e of [0, m - 2]) { const x = line[e], y = line[e + 1]; if (at(whole, x, y) <= 0) continue; const c = nearest(course, x, y); if (!c) continue; const l = Math.hypot(c[0] - x, c[1] - y), on = (l + 1.2 * h) / (l || 1); if (l > 1e-6) wall.push(x, y, x + (c[0] - x) * on, y + (c[1] - y) * on); }
    // ---- which side is whose (+: the first power's is on the line's left)
    let left = 0; for (const s of spots) if (s.power === a || s.power === b) { let best = Infinity, sign = 0; for (let k = 0; k < own.length; k += 4) { const dx = own[k + 2] - own[k], dy = own[k + 3] - own[k + 1], l = dx * dx + dy * dy || 1, u = s.x - own[k], v = s.y - own[k + 1], t = Math.max(0, Math.min(1, (u * dx + v * dy) / l)), d = Math.hypot(u - t * dx, v - t * dy) * (1 + 1e-6 * (t === 0 || t === 1 ? 1 : 0)); if (d < best) { best = d; sign = Math.sign(dx * v - dy * u); } } left += (s.power === a ? sign : -sign) * Math.exp(-best / (6 * reach)); }
    // ---- the cells beside the line that are on the wrong side of it, and all that hangs together with them on that side
    const segs = Float64Array.from(wall), near = distanceField(g, segs), cut = (k: number, o: number): boolean => near[k] < 1.1 * h && crossesAny(segs, X(k), Y(k), X(o), Y(o)), wrong: number[] = [], right = new Uint8Array(n);
    for (let k = 0; k < n; k++) if (who[k] && near[k] < 1.1 * h) for (const d of next) { const o = k + d; if (o < 0 || o >= n || (d === 1 && k % nx === nx - 1) || (d === -1 && !(k % nx))) continue; for (let w = 0; w < own.length; w += 4) { if (!crossesAny(own.subarray(w, w + 4), X(k), Y(k), X(o), Y(o))) continue; const v = Math.sign((own[w + 2] - own[w]) * (Y(k) - own[w + 1]) - (own[w + 3] - own[w + 1]) * (X(k) - own[w])); if (v * left > 0 === (who[k] === 1)) right[k] = 1; else wrong.push(k); } }
    const seen = new Uint8Array(n), turn: number[] = []; for (const first of wrong) {
      if (seen[first]) continue; const is = who[first], piece = [first]; let whose = false, other = false; seen[first] = 1;
      for (let e = 0; e < piece.length; e++) { const k = piece[e]; if (right[k]) whose = true; for (const d of next) { const o = k + d; if (o < 0 || o >= n || !who[o] || (who[o] === is && seen[o]) || cut(k, o)) continue; if (who[o] !== is) other = true; else { seen[o] = 1; piece.push(o); } } }
      // (the line does not part it from what is on its own side, or it lies nowhere near the other's: it stays as it is)
      if (other && !whose) turn.push(...piece);
    }
    for (const k of turn) { who[k] = 3 - who[k]; side[k] = (who[k] === 1 ? 1 : -1) * Math.max(1e-6, Math.abs(side[k])); } if (turn.length) { parted = true; walls.push(...wall); }
  }
  if (!parted) return { a: apart(a, 1), b: apart(b, -1) };
  // ---- beside a line the border is the line itself, to the point; outside both the nearest cell tells whose side it is
  const segs = Float64Array.from(walls), near = distanceField(g, segs), was = side.slice(); for (let k = 0; k < n; k++) if (who[k] && near[k] < 1.1 * h) for (const d of next) { const o = k + d; if (o >= 0 && o < n && who[o] && who[o] !== who[k] && crossesAny(segs, X(k), Y(k), X(o), Y(o))) side[k] = (was[k] > 0 ? 1 : -1) * Math.max(1e-6, Math.min(near[k], h)); }
  const todo: number[] = [], known = new Uint8Array(n); for (let k = 0; k < n; k++) if (who[k]) { known[k] = 1; todo.push(k); } for (let e = 0; e < todo.length; e++) { const k = todo[e]; for (const d of next) { const o = k + d; if (o < 0 || o >= n || known[o] || (d === 1 && k % nx === nx - 1) || (d === -1 && !(k % nx))) continue; known[o] = 1; side[o] = side[k] > 0 ? h : -h; todo.push(o); } }
  return { a: apart(a, 1), b: apart(b, -1) };
  /** The one's part of the ground of both: half the gap from the border. */
  function apart(id: string, sign: 1 | -1): LaidGround { const line = contour(g, side), far = line.length ? signedDistance(g, line, (k) => side[k] > 0) : side.map((v) => (v > 0 ? FAR : -FAR)); return made(id, win, h, whole.map((v, k) => Math.min(v, sign * far[k] - gap / 2))); }
}
/** The straight pieces of some ways (`round`: each goes back to where it began). */
function segmentsOf(all: ReadonlyArray<ArrayLike<number>>, round = true): Float64Array { const out: number[] = []; for (const p of all) for (let i = 0; i < p.length - (round ? 0 : 2); i += 2) { const o = (i + 2) % p.length; out.push(p[i], p[i + 1], p[o], p[o + 1]); } return Float64Array.from(out); }
/** The same for all treaty lines, one pair after the other. */
export function withTreaties(from: Laid, lines: ReadonlyArray<{ a: string; b: string; points: ArrayLike<number> }>, spots: readonly Spot[], gap: (a: string, b: string) => number, neutral: ReadonlyArray<readonly [string, string]>, reach: number): Laid {
  const grounds = new Map(from.grounds), touched = new Set<string>(), pairs = new Map<string, { a: string; b: string; all: Array<ArrayLike<number>> }>(); for (const { a, b, points } of lines) { const k = a < b ? `${a}|${b}` : `${b}|${a}`, q = pairs.get(k); if (q) q.all.push(points); else pairs.set(k, { a, b, all: [points] }); }
  for (const { a, b, all } of pairs.values()) { const r = alongTreaty({ ...from, grounds }, a, b, all, spots, gap(a, b), reach); if (r) { grounds.set(a, r.a); grounds.set(b, r.b); touched.add(a); touched.add(b); } } return touched.size ? { h: from.h, grounds, strips: again(from, grounds, neutral, touched, gap, null) } : from;
}

// ---- borders by sectors

/** Whose each sector is: of the power that holds most of the systems in it (as many held by two: nobody's); where something is drawn by hand over its middle, of whom that says. */
export function sectorOwners(grid: SectorGrid, radius: number, spots: readonly Spot[], hand: Hand | undefined): Map<string, { of: Sector; who: string }> {
  const held = new Map<string, { of: Sector; n: Map<string, number> }>(), out = new Map<string, { of: Sector; who: string }>(); for (const s of spots) { const of = sectorOf(grid, s.x, s.y), key = of.join(); let q = held.get(key); if (!q) held.set(key, q = { of, n: new Map() }); q.n.set(s.power, (q.n.get(s.power) ?? 0) + 1); }
  for (const [key, { of, n }] of held) { const l = [...n].sort((a, b) => b[1] - a[1]); if (l.length === 1 || l[0][1] > l[1][1]) out.set(key, { of, who: l[0][0] }); }
  if (hand?.layers.length) { const own = gridKey(grid), all = new Map([...sectorsOf(grid, radius), ...hand.layers.flatMap((l) => l.parts.flatMap((q) => ('cells' in q && gridKey(q.of) === own ? cellsOf(q) : [])))].map((c) => [c.join(), c])); for (const [key, of] of [...held].map(([k, q]) => [k, q.of] as const)) all.set(key, of); for (const [key, of] of all) { const l = layerAt(hand, ...middleOf(grid, of)); if (l?.who) out.set(key, { of, who: l.who }); else if (l) out.delete(key); } }
  return out;
}
/** The grounds along the sectors: `h` and all lengths in units, the grid in light-years. */
export function sectorGrounds(owners: ReadonlyMap<string, { of: Sector; who: string }>, grid: SectorGrid, unit: number, h: number, room: number, gap: (a: string, b: string) => number, neutral: ReadonlyArray<readonly [string, string]>): Laid {
  const of = new Map<string, Ring[]>(); for (const { of: c, who } of owners.values()) { const rings = outlinesOf(grid, c).map((p) => Float64Array.from(p, (v) => v / unit)), had = of.get(who); if (had) had.push(...rings); else of.set(who, rings); }
  const whole = new Map([...of].map(([id, rings]) => { const win = windowOf(rings.reduce((b, p) => grown(b, p, 0), [Infinity, Infinity, -Infinity, -Infinity]), h, room + 4 * h), far = distanceField(gridOf(win, h), unsharedSegments(rings)); for (let j = 0, k = 0; j < win.ny; j++) for (let i = 0; i < win.nx; i++, k++) if (owners.get(sectorOf(grid, (win.i0 + i) * h * unit, (win.j0 + j) * h * unit).join())?.who !== id) far[k] = -far[k]; return [id, { win, far }] as const; }));
  const grounds = new Map<string, LaidGround>(); for (const [id, { win, far }] of whole) { const f = far.slice(); for (const [o, q] of whole) { if (o === id) continue; const by = gap(id, o), other = over(win, q.win, q.far); for (let k = 0; k < f.length; k++) { const v = (far[k] - other[k] - by) / 2; if (v < f[k]) f[k] = v; } } grounds.set(id, made(id, win, h, f)); }
  const from: Laid = { h, grounds, strips: [] }; return { ...from, strips: again(from, grounds, neutral, new Set(grounds.keys()), gap, null) };
}
