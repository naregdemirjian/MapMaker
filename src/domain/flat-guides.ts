// Guides and symmetry (D399). A guide is a line, a circle, a grid or a number of ways round a centre: drawn over
// the map, never part of it, for the pens and the makers to land on. With symmetry on (round a guide of ways, or
// across a guide line) what is put on the map in one part is put in the others too, and what is changed in one
// part changes in the others, until "Make separate": then each part is its own. The parts are ordinary things;
// what ties them is a mark each carries (`props.twin`, `props.twinAt`), alive only while that symmetry is on.
import type { FlatSettings, Guide, NewThing, Thing, FlatKind } from './flat.ts';

type Pt = [number, number];
type Box = [number, number, number, number];
const RAD = Math.PI / 180;
const r2 = (v: number) => Math.round(v * 100) / 100;
/** A direction as the map shows it: degrees clockwise from north. */
export const bearingOf = (ax: number, ay: number, bx: number, by: number) => ((Math.atan2(bx - ax, by - ay) / RAD) + 360) % 360;

/** What a guide is called in the list. */
export function guideName(g: Guide, fmt: (m: number) => string): string {
  return g.kind === 'line' ? 'Line' : g.kind === 'circle' ? `Circle, radius ${fmt(g.r)}` : g.kind === 'grid' ? `Grid, ${fmt(g.step)}` : `${g.n} way${g.n === 1 ? '' : 's'} round a centre`;
}

// --- Landing on guides -------------------------------------------------------------------------------------------

type Prim = { kind: 'line'; x: number; y: number; dx: number; dy: number; half?: boolean } | { kind: 'circle'; x: number; y: number; r: number };
/** The pieces of the guides near a place: straight lines (a way is half a line, from its centre) and circles; and the places that count by themselves (centres, a line's two points). */
function near(guides: readonly Guide[], x: number, y: number): { prims: Prim[]; marks: Pt[] } {
  const prims: Prim[] = [], marks: Pt[] = [];
  for (const g of guides) {
    if (g.kind === 'line') {
      const l = Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]);
      if (l > 0) prims.push({ kind: 'line', x: g.a[0], y: g.a[1], dx: (g.b[0] - g.a[0]) / l, dy: (g.b[1] - g.a[1]) / l });
      marks.push(g.a, g.b);
    } else if (g.kind === 'circle') { prims.push({ kind: 'circle', x: g.c[0], y: g.c[1], r: g.r }); marks.push(g.c); }
    else if (g.kind === 'grid') {
      // (Of each of its two families of lines, the one nearest the place.)
      const a = g.angle * RAD, ux = Math.sin(a), uy = Math.cos(a), vx = uy, vy = -ux;
      const pu = (x - g.c[0]) * ux + (y - g.c[1]) * uy, pv = (x - g.c[0]) * vx + (y - g.c[1]) * vy;
      const ku = Math.round(pu / g.step) * g.step, kv = Math.round(pv / g.step) * g.step;
      prims.push({ kind: 'line', x: g.c[0] + ux * ku, y: g.c[1] + uy * ku, dx: vx, dy: vy }, { kind: 'line', x: g.c[0] + vx * kv, y: g.c[1] + vy * kv, dx: ux, dy: uy });
    } else {
      for (let k = 0; k < g.n; k++) { const a = (g.angle + (360 * k) / g.n) * RAD; prims.push({ kind: 'line', x: g.c[0], y: g.c[1], dx: Math.sin(a), dy: Math.cos(a), half: true }); }
      marks.push(g.c);
    }
  }
  return { prims, marks };
}
function onto(p: Prim, x: number, y: number): Pt {
  if (p.kind === 'circle') { const d = Math.hypot(x - p.x, y - p.y); return d > 0 ? [p.x + ((x - p.x) * p.r) / d, p.y + ((y - p.y) * p.r) / d] : [p.x + p.r, p.y]; }
  let t = (x - p.x) * p.dx + (y - p.y) * p.dy;
  if (p.half && t < 0) t = 0;
  return [p.x + p.dx * t, p.y + p.dy * t];
}
function crossings(a: Prim, b: Prim): Pt[] {
  if (a.kind === 'line' && b.kind === 'line') {
    const det = a.dx * b.dy - a.dy * b.dx;
    if (Math.abs(det) < 1e-9) return [];
    const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / det, s = ((b.x - a.x) * a.dy - (b.y - a.y) * a.dx) / det;
    if ((a.half && t < 0) || (b.half && s < 0)) return [];
    return [[a.x + a.dx * t, a.y + a.dy * t]];
  }
  if (a.kind === 'circle' && b.kind === 'circle') return [];
  const l = a.kind === 'line' ? a : (b as Prim & { kind: 'line' }), c = a.kind === 'circle' ? a : (b as Prim & { kind: 'circle' });
  const t0 = (c.x - l.x) * l.dx + (c.y - l.y) * l.dy, px = l.x + l.dx * t0, py = l.y + l.dy * t0, d = Math.hypot(c.x - px, c.y - py);
  if (d > c.r) return [];
  const h = Math.sqrt(c.r * c.r - d * d);
  return [t0 - h, t0 + h].filter((t) => !l.half || t >= 0).map((t) => [l.x + l.dx * t, l.y + l.dy * t] as Pt);
}
/**
 * Where a place lands on the guides, within a reach (metres): first a place that counts by itself (a centre, a
 * line's point, where two guides cross), else the nearest place on the nearest guide. Null: no guide is near.
 */
export function snapToGuides(guides: readonly Guide[], x: number, y: number, reach: number): Pt | null {
  if (!guides.length) return null;
  const { prims, marks } = near(guides, x, y);
  let best: Pt | null = null, bd = reach;
  const take = (p: Pt) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d <= bd) { bd = d; best = p; } };
  for (const m of marks) take(m);
  const close = prims.filter((p) => { const q = onto(p, x, y); return Math.hypot(q[0] - x, q[1] - y) <= reach * 1.5; });
  for (let i = 0; i < close.length; i++) for (let j = i + 1; j < close.length; j++) for (const q of crossings(close[i], close[j])) take(q);
  if (best) return [r2((best as Pt)[0]), r2((best as Pt)[1])];
  for (const p of close) take(onto(p, x, y));
  return best ? [r2((best as Pt)[0]), r2((best as Pt)[1])] : null;
}

// --- Symmetry ------------------------------------------------------------------------------------------------------

/** One of the ways a part is made from the first: mirrored (across the axis) or not, then turned (degrees clockwise). */
export interface SymOp { flip: boolean; turn: number }
/** The symmetry that is on: its centre, its axis (a bearing), its parts, and the mark's beginning. */
export interface Symmetry { c: Pt; axis: number; ops: SymOp[]; run: string }

/** The symmetry of a map, if one is on (and its guide is still there). */
export function symmetryOf(f: Pick<FlatSettings, 'guides' | 'symmetry'>): Symmetry | null {
  const s = f.symmetry, g = s ? f.guides.find((x) => x.id === s.guide) : null;
  if (!s || !g) return null;
  if (g.kind === 'line') return { c: g.a, axis: bearingOf(g.a[0], g.a[1], g.b[0], g.b[1]), ops: [{ flip: false, turn: 0 }, { flip: true, turn: 0 }], run: s.run };
  if (g.kind !== 'ways') return null;
  const ops: SymOp[] = [];
  for (let k = 0; k < g.n; k++) ops.push({ flip: false, turn: (360 * k) / g.n });
  if (g.mirror) for (let k = 0; k < g.n; k++) ops.push({ flip: true, turn: (360 * k) / g.n });
  return ops.length > 1 ? { c: g.c, axis: g.angle, ops, run: s.run } : null;
}
/** How many parts a guide would make. */
export const partsOf = (g: Guide): number => (g.kind === 'line' ? 2 : g.kind === 'ways' ? g.n * (g.mirror ? 2 : 1) : 1);

/** The way from one part to another. */
export function relOp(from: SymOp, to: SymOp): SymOp {
  const flip = from.flip !== to.flip;
  return { flip, turn: (((flip ? from.turn + to.turn : to.turn - from.turn) % 360) + 360) % 360 };
}
const RINGS: FlatKind[] = ['area', 'lake', 'building'];
/** Points mirrored and turned. */
export function opPoints(geom: readonly number[], s: Pick<Symmetry, 'c' | 'axis'>, op: SymOp): number[] {
  const ax = Math.sin(s.axis * RAD), ay = Math.cos(s.axis * RAD), a = -op.turn * RAD, c = Math.cos(a), sn = Math.sin(a);
  const out = new Array<number>(geom.length);
  for (let i = 0; i + 1 < geom.length; i += 2) {
    let x = geom[i] - s.c[0], y = geom[i + 1] - s.c[1];
    if (op.flip) { const d = 2 * (x * ax + y * ay); x = d * ax - x; y = d * ay - y; }
    out[i] = r2(s.c[0] + x * c - y * sn); out[i + 1] = r2(s.c[1] + x * sn + y * c);
  }
  return out;
}
/** A thing as it lies in another part (a picture on the screen stays; a name and an upright symbol stay upright). */
export function opThing(t: { kind: FlatKind; props: Record<string, unknown>; geom: number[] }, s: Pick<Symmetry, 'c' | 'axis'>, op: SymOp): { props: Record<string, unknown>; geom: number[] } {
  if (t.kind === 'picture' && t.props.on === 'screen') return { props: t.props, geom: t.geom };
  if (!op.flip && !op.turn) return { props: t.props, geom: t.geom.slice() };
  let geom = opPoints(t.geom, s, op);
  // (A ring mirrored runs the other way round: turned back, so that it runs as it did.)
  if (op.flip && RINGS.includes(t.kind)) { const g: number[] = []; for (let i = geom.length - 2; i >= 0; i -= 2) g.push(geom[i], geom[i + 1]); geom = g; }
  const props = { ...t.props }, rot = typeof props.rot === 'number' ? props.rot : 0;
  if (t.kind === 'picture' || (t.kind === 'symbol' && rot)) props.rot = r2(((((op.flip ? 2 * s.axis - rot : rot) + op.turn) % 360) + 540) % 360 - 180);
  return { props, geom };
}
const live = (s: Symmetry, props: Record<string, unknown>): boolean => typeof props.twin === 'string' && props.twin.startsWith(`${s.run}:`) && typeof props.twinAt === 'number' && props.twinAt >= 0 && props.twinAt < s.ops.length;
const same = (a: readonly number[], b: readonly number[], tol = 0.011) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
const boxOf = (g: readonly number[]): Box => { const b: Box = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i + 1 < g.length; i += 2) { b[0] = Math.min(b[0], g[i]); b[1] = Math.min(b[1], g[i + 1]); b[2] = Math.max(b[2], g[i]); b[3] = Math.max(b[3], g[i + 1]); } return b; };

let count = 0;
/**
 * New things with their other parts: each thing, then (after all of them) what it is in every other part, tied by
 * a mark. A thing that is the same in another part (at the centre, on the mirror) is not put there twice.
 */
export function expandSymmetry(s: Symmetry | null, things: readonly NewThing[]): NewThing[] {
  if (!s) return things as NewThing[];
  const first: NewThing[] = [], more: NewThing[] = [];
  const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
  for (const t of things) {
    const { twin: _a, twinAt: _b, ...own } = t.props ?? {};
    void _a; void _b;
    const kind = t.kind, parts: NewThing[] = [];
    for (let k = 1; k < s.ops.length; k++) {
      const o = opThing({ kind, props: own, geom: t.geom }, s, s.ops[k]);
      if (same(o.geom, t.geom) || parts.some((p) => same(p.geom, o.geom))) continue;
      parts.push({ ...t, props: { ...o.props, twinAt: k }, geom: o.geom });
    }
    if (!parts.length) { first.push({ ...t, props: own }); continue; }
    const gid = `${s.run}:${stamp}${(count++).toString(36)}`;
    first.push({ ...t, props: { ...own, twin: gid, twinAt: 0 } });
    for (const p of parts) more.push({ ...p, props: { ...p.props, twin: gid } });
  }
  return [...first, ...more];
}

/** A thing's other parts as they are on the map, each with the way from the thing to it. */
export interface Sibling { of: Thing; thing: Thing; rel: SymOp }
/**
 * The other parts of things, found where they must lie (`lookup` gives the things that may show in a box). A part
 * that was moved away by itself, or is among the things given, is not one any more.
 */
export function siblingsOf(s: Symmetry | null, things: readonly Thing[], lookup: (box: Box) => Iterable<Thing>): Sibling[] {
  if (!s) return [];
  const by = new Map<string, Thing[]>(), ids = new Set<string>();
  const u: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const t of things) {
    ids.add(t.id);
    if (!live(s, t.props)) continue;
    const gid = t.props.twin as string, l = by.get(gid);
    if (l) l.push(t); else by.set(gid, [t]);
    const b = boxOf(t.geom);
    u[0] = Math.min(u[0], b[0]); u[1] = Math.min(u[1], b[1]); u[2] = Math.max(u[2], b[2]); u[3] = Math.max(u[3], b[3]);
  }
  if (!by.size) return [];
  const out: Sibling[] = [], seen = new Set<string>();
  for (const g of s.ops) {
    const b = boxOf(opPoints([u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]], s, g));
    for (const x of lookup([b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1])) {
      if (seen.has(x.id) || ids.has(x.id) || !live(s, x.props)) continue;
      const list = by.get(x.props.twin as string);
      if (!list) continue;
      const xb = boxOf(x.geom);
      for (const t of list) {
        if (t.props.twinAt === x.props.twinAt || t.kind !== x.kind) continue;
        const rel = relOp(s.ops[t.props.twinAt as number], s.ops[x.props.twinAt as number]);
        if (!same(boxOf(opPoints(t.geom, s, rel)), xb, 0.06)) continue;
        out.push({ of: t, thing: x, rel }); seen.add(x.id);
        break;
      }
    }
  }
  return out;
}
/** What a part becomes when the thing it belongs to becomes `after`. */
export function followed(s: Symmetry, sib: Sibling, after: { name: string; layer: string; props: Record<string, unknown>; geom: number[] }): { name: string; layer: string; props: Record<string, unknown>; geom: number[] } {
  const o = opThing({ kind: sib.of.kind, props: after.props, geom: after.geom }, s, sib.rel);
  return { name: after.name, layer: after.layer, props: { ...o.props, twin: sib.thing.props.twin, twinAt: sib.thing.props.twinAt }, geom: o.geom };
}

/** A guide cleaned (null: not one). */
export function cleanGuide(g: unknown): Guide | null {
  const v = g as Record<string, unknown> | null;
  if (!v || typeof v !== 'object' || typeof v.id !== 'string') return null;
  const pt = (p: unknown): Pt | null => (Array.isArray(p) && p.length === 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])) ? [Number(p[0]), Number(p[1])] : null);
  const n = (x: unknown, d: number, lo: number, hi: number) => { const q = Number(x); return Number.isFinite(q) ? Math.max(lo, Math.min(hi, q)) : d; };
  if (v.kind === 'line') { const a = pt(v.a), b = pt(v.b); return a && b && (a[0] !== b[0] || a[1] !== b[1]) ? { id: v.id, kind: 'line', a, b } : null; }
  const c = pt(v.c);
  if (!c) return null;
  if (v.kind === 'circle') return { id: v.id, kind: 'circle', c, r: n(v.r, 100, 0.01, 1e7) };
  if (v.kind === 'grid') return { id: v.id, kind: 'grid', c, step: n(v.step, 100, 0.01, 1e7), angle: n(v.angle, 0, -360, 360) };
  if (v.kind === 'ways') return { id: v.id, kind: 'ways', c, n: Math.round(n(v.n, 8, 1, 72)), angle: n(v.angle, 0, -360, 360), ...(v.mirror ? { mirror: true } : {}) };
  return null;
}
