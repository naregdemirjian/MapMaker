// Divide (D404): an area cut into lots along its streets, or any area cut along a line the user draws. The lots
// are ordinary areas (of a cover of the user's, or the cut area's own) and the lines between them ordinary lines
// (a hedge, a wall, a path: a kind of the user's). Nothing is on the map before Keep; one undo.
import type { World } from '../world-model/world.ts';
import type { CommandResult } from './commands.ts';
import { thingsIn, addThings, updateThing, removeThings, thingById, type NewThing, type Thing } from './flat.ts';
import { pointInRing, ringArea } from './flat-things.ts';
import { lengthOf } from './flat-fill.ts';

/** How to cut an area into lots: a lot's width along the street and its depth (m); two rows back to back, meeting
 * in the middle (`back`), or rows so deep with the inside left whole; how unequal the widths; lots across the
 * short ends too; which way the rows run (degrees clockwise from north; null: along the area's own length). */
export interface LotsAsk { wide: number; deep: number; back: boolean; unequal: number; ends: boolean; turn: number | null }
/** What dividing makes: the lots' outlines, the lines between them, and a lot's usual size (m²). */
export interface Divided { lots: number[][]; lines: number[][]; usual: number }
export const DIVIDE_MOST = 50_000;

const RAD = Math.PI / 180;
const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** A ring cut to one side of a line (kept where `side` ≥ 0). */
function clip(ring: number[], side: (x: number, y: number) => number): number[] {
  const out: number[] = [];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length, ax = ring[i], ay = ring[i + 1], bx = ring[j], by = ring[j + 1], sa = side(ax, ay), sb = side(bx, by);
    if (sa >= 0) out.push(ax, ay);
    if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push(ax + (bx - ax) * t, ay + (by - ay) * t); }
  }
  return out;
}
/** The parts of a straight line that lie inside a ring. */
function segInRing(ring: number[], ax: number, ay: number, bx: number, by: number): number[][] {
  const ts = [0, 1], rx = bx - ax, ry = by - ay;
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length, px = ring[i], py = ring[i + 1], ex = ring[j] - px, ey = ring[j + 1] - py, d = rx * ey - ry * ex;
    if (Math.abs(d) < 1e-12) continue;
    const s = ((px - ax) * ey - (py - ay) * ex) / d, t = ((px - ax) * ry - (py - ay) * rx) / d;
    if (s > 0 && s < 1 && t >= 0 && t <= 1) ts.push(s);
  }
  ts.sort((a, b) => a - b);
  const out: number[][] = [];
  for (let k = 0; k + 1 < ts.length; k++) {
    const a = ts[k], b = ts[k + 1], m = (a + b) / 2;
    if ((b - a) * Math.hypot(rx, ry) < 0.5 || !pointInRing(ring, ax + rx * m, ay + ry * m)) continue;
    // (Parts that follow one another are one line.)
    const last = out[out.length - 1];
    if (last && Math.abs(last[2] - (ax + rx * a)) < 1e-9 && Math.abs(last[3] - (ay + ry * a)) < 1e-9) { last[2] = ax + rx * b; last[3] = ay + ry * b; } else out.push([ax + rx * a, ay + ry * a, ax + rx * b, ay + ry * b]);
  }
  return out;
}
const ringOf = (outline: readonly number[]) => { const g = outline.slice(), n = g.length; return n >= 8 && g[0] === g[n - 2] && g[1] === g[n - 1] ? g.slice(0, n - 2) : g; };

/**
 * An area cut into lots: in its own frame (u along its length, v across), a row along each long side, cut across
 * into lots whose widths are drawn by lot and together fill the row; rows across the short ends too if asked.
 * Every lot is cut to the outline, so the lots together are the area.
 */
export function lotsOf(outline: readonly number[], a: LotsAsk, seed: number): Divided {
  const g = ringOf(outline), none: Divided = { lots: [], lines: [], usual: 0 };
  if (g.length < 6 || ringArea(g) < 4) return none;
  const ang = (a.turn ?? lengthOf(g)) * RAD, ux = Math.sin(ang), uy = Math.cos(ang), vx = uy, vy = -ux;
  const P: number[] = [];
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < g.length; i += 2) { const u = g[i] * ux + g[i + 1] * uy, v = g[i] * vx + g[i + 1] * vy; P.push(u, v); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const L = u1 - u0, W = v1 - v0, wide = Math.max(1, a.wide), deep = Math.max(1, a.deep);
  const back = a.back || W - 2 * deep <= 1, D = back ? W / 2 : deep, E = a.ends && L > 2 * deep + wide ? deep : 0;
  const rnd = mulberry(seed * 7919 + 13), gauss = () => { let s = 0; for (let k = 0; k < 6; k++) s += rnd(); return (s - 3) / Math.sqrt(0.5); };
  const sig = Math.log(Math.max(1, a.unequal)) / 2.563;
  /** Where a row of this length is cut: from 0 to its length, the widths drawn by lot. */
  const cuts = (len: number): number[] => {
    const n = Math.max(1, Math.round(len / wide)), w: number[] = [];
    let sum = 0;
    for (let k = 0; k < n; k++) { const x = Math.max(0.4, Math.min(2.5, Math.exp(gauss() * sig))); w.push(x); sum += x; }
    const at = [0];
    for (let k = 0, s = 0; k < n; k++) { s += w[k]; at.push(k === n - 1 ? len : (s / sum) * len); }
    return at;
  };
  const toMap = (uv: number[]) => { const out: number[] = []; for (let i = 0; i < uv.length; i += 2) out.push(r2(uv[i] * ux + uv[i + 1] * vx), r2(uv[i] * uy + uv[i + 1] * vy)); return out; };
  const lots: number[][] = [], lines: number[][] = [];
  const lot = (ua: number, ub: number, va: number, vb: number) => {
    if (lots.length >= DIVIDE_MOST) return;
    let r = clip(P, (u) => u - ua); r = clip(r, (u) => ub - u); r = clip(r, (_u, v) => v - va); r = clip(r, (_u, v) => vb - v);
    if (r.length >= 6 && ringArea(r) >= 4) lots.push(toMap(r));
  };
  const line = (ua: number, va: number, ub: number, vb: number) => { for (const s of segInRing(P, ua, va, ub, vb)) lines.push(toMap(s)); };
  const ua = u0 + E, ub = u1 - E;
  // The rows along the long sides, and the line (or the two lines) at their backs.
  for (const [va, vb] of [[v0, v0 + D], [v1 - D, v1]] as const) {
    const c = cuts(ub - ua);
    for (let k = 0; k + 1 < c.length; k++) lot(ua + c[k], ua + c[k + 1], va, vb);
    for (let k = 1; k + 1 < c.length; k++) line(ua + c[k], va, ua + c[k], vb);
  }
  line(ua, v0 + D, ub, v0 + D);
  if (!back) { line(ua, v1 - D, ub, v1 - D); lot(ua, ub, v0 + D, v1 - D); }
  // The rows across the short ends.
  if (E) for (const [ea, eb, inner] of [[u0, u0 + E, u0 + E], [u1 - E, u1, u1 - E]] as const) {
    const c = cuts(W);
    for (let k = 0; k + 1 < c.length; k++) lot(ea, eb, v0 + c[k], v0 + c[k + 1]);
    for (let k = 1; k + 1 < c.length; k++) line(ea, v0 + c[k], eb, v0 + c[k]);
    line(inner, v0, inner, v1);
  }
  const sizes = lots.map(ringArea).sort((x, y) => x - y);
  return { lots, lines, usual: sizes.length ? sizes[sizes.length >> 1] : 0 };
}

/**
 * A ring cut along a line: where the line passes through it from edge to edge it falls into two, and each part
 * is cut by the rest of the line. A line that only enters, or passes beside, cuts nothing (the ring comes back).
 */
export function cutRing(outline: readonly number[], line: readonly number[]): number[][] {
  const g = ringOf(outline), n = g.length / 2, m = line.length / 2;
  if (n < 3 || m < 2) return [g];
  interface X { k: number; s: number; i: number; t: number; x: number; y: number }
  const xs: X[] = [];
  for (let k = 0; k + 1 < m; k++) {
    const ax = line[k * 2], ay = line[k * 2 + 1], rx = line[k * 2 + 2] - ax, ry = line[k * 2 + 3] - ay;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, px = g[i * 2], py = g[i * 2 + 1], ex = g[j * 2] - px, ey = g[j * 2 + 1] - py, d = rx * ey - ry * ex;
      if (Math.abs(d) < 1e-12) continue;
      const s = ((px - ax) * ey - (py - ay) * ex) / d, t = ((px - ax) * ry - (py - ay) * rx) / d;
      if (s >= 0 && s <= 1 && t >= 0 && t < 1) xs.push({ k, s, i, t, x: ax + rx * s, y: ay + ry * s });
    }
  }
  xs.sort((a, b) => a.k - b.k || a.s - b.s);
  for (let j = 0; j + 1 < xs.length; j++) {
    const A = xs[j], B = xs[j + 1];
    if (Math.hypot(B.x - A.x, B.y - A.y) < 1e-6 && A.k === B.k) continue;
    // The line's own points between the two crossings; the way between them must lie inside the ring.
    const inner: number[] = [];
    for (let k = A.k + 1; k <= B.k; k++) inner.push(line[k * 2], line[k * 2 + 1]);
    const nx = inner.length ? inner[0] : B.x, ny = inner.length ? inner[1] : B.y;
    if (!pointInRing(g, (A.x + nx) / 2, (A.y + ny) / 2)) continue;
    /** The ring's corners passed going on from a point on side `i` to a point on side `e`. */
    const on = (i: number, ti: number, e: number, te: number) => { const out: number[] = []; let c = (e - i + n) % n; if (c === 0 && ti > te) c = n; for (let k = 1; k <= c; k++) out.push(g[((i + k) % n) * 2], g[((i + k) % n) * 2 + 1]); return out; };
    const backwards: number[] = [];
    for (let k = inner.length - 2; k >= 0; k -= 2) backwards.push(inner[k], inner[k + 1]);
    const one = tidy([A.x, A.y, ...on(A.i, A.t, B.i, B.t), B.x, B.y, ...backwards]), two = tidy([B.x, B.y, ...on(B.i, B.t, A.i, A.t), A.x, A.y, ...inner]);
    if (one.length < 6 || two.length < 6 || ringArea(one) < 0.5 || ringArea(two) < 0.5) continue;
    // The rest of the line, from a hair beyond the second crossing.
    const rest: number[] = [];
    for (let k = B.k + 1; k < m; k++) rest.push(line[k * 2], line[k * 2 + 1]);
    if (rest.length) { const dx = rest[0] - B.x, dy = rest[1] - B.y, l = Math.hypot(dx, dy); if (l > 2e-3) rest.unshift(B.x + (dx / l) * 1e-3, B.y + (dy / l) * 1e-3); }
    return rest.length >= 4 ? [...cutRing(one, rest), ...cutRing(two, rest)] : [one, two];
  }
  return [g];
}
/** A ring's points to the centimetre, none twice running. */
function tidy(g: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < g.length; i += 2) { const x = r2(g[i]), y = r2(g[i + 1]), k = out.length; if (k && out[k - 2] === x && out[k - 1] === y) continue; out.push(x, y); }
  while (out.length >= 4 && out[0] === out[out.length - 2] && out[1] === out[out.length - 1]) out.length -= 2;
  return out;
}

/**
 * Put lots on the map (one step). `areas`: each lot an area, of the cover given, or, where an area of the map is
 * being divided (`of`), with that area's own cover and settings, the area itself taken away. `lines`: the lines
 * between the lots, of the kind given. Returns the ids of what was added.
 */
export function divideOnMap(world: World, spaceId: string, made: Divided, o: { areas: boolean; cover: string; lines: boolean; line: string; of?: string | null; onto?: (things: NewThing[]) => NewThing[] }): CommandResult<string[]> {
  const was = o.of ? thingById(world, o.of) : null;
  if (o.of && (!was || was.kind !== 'area')) throw new Error('That area is no longer there.');
  if (was && o.areas && was.props.locked === true) throw new Error('That area is locked: unlock it in its settings to divide it.');
  const things: NewThing[] = [];
  if (o.areas) for (const g of made.lots) {
    if (was) { const { locked: _l, twin: _t, ...props } = was.props; void _l; void _t; things.push({ kind: 'area', layer: was.layer, props, geom: g }); } else things.push({ kind: 'area', props: { cover: o.cover }, geom: g });
  }
  if (o.lines) for (const g of made.lines) things.push({ kind: 'road', props: { cls: o.line, straight: true }, geom: g });
  if (!things.length) throw new Error('Nothing would be made there: the area is smaller than a lot, or neither lots nor lines are asked for.');
  const lots = o.areas ? made.lots.length : 0, label = lots ? `Divide into ${lots.toLocaleString('en')} lots` : `Divide with ${made.lines.length.toLocaleString('en')} lines`;
  const gone = was && o.areas ? removeThings(world, [was.id], label) : null;
  const add = addThings(world, spaceId, o.onto && !was ? o.onto(things) : things, label, { packed: things.length > 4000, symmetry: false });
  return { label, diffs: [...(gone?.diffs ?? []), ...add.diffs], result: add.result };
}

/**
 * Cut the areas a line passes through (one step): each area the line crosses from edge to edge falls into parts
 * with its own cover and settings; its name stays with the first. `ok`: which areas may be cut (shown, not locked).
 * Returns how many areas were cut and how many parts they are now.
 */
export function cutOnMap(world: World, spaceId: string, line: readonly number[], ok: (t: Thing) => boolean = () => true): CommandResult<{ cut: number; parts: number }> {
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < line.length; i += 2) { box[0] = Math.min(box[0], line[i]); box[1] = Math.min(box[1], line[i + 1]); box[2] = Math.max(box[2], line[i]); box[3] = Math.max(box[3], line[i + 1]); }
  const todo: Array<{ t: Thing; parts: number[][] }> = [];
  for (const t of thingsIn(world, spaceId, box)) {
    if (t.kind !== 'area' || t.geom.length < 6 || t.props.locked === true || !ok(t)) continue;
    const parts = cutRing(t.geom, line);
    if (parts.length > 1) todo.push({ t, parts });
  }
  if (!todo.length) throw new Error('The line cuts nothing: draw it right across an area, from outside it to outside it.');
  const parts = todo.reduce((s, x) => s + x.parts.length, 0), label = todo.length === 1 ? `Cut ${todo[0].t.name || 'an area'} into ${parts}` : `Cut ${todo.length} areas into ${parts}`;
  const diffs: CommandResult['diffs'] = [];
  for (const { t, parts: ps } of todo) {
    // The greatest part stays the thing itself (its name, its place in the order); the others are new, alike.
    const order = ps.map((g) => ({ g, a: ringArea(g) })).sort((x, y) => y.a - x.a);
    diffs.push(...updateThing(world, t.id, { geom: order[0].g }, label).diffs);
    const { twin: _t, ...props } = t.props; void _t;
    diffs.push(...addThings(world, spaceId, order.slice(1).map((x): NewThing => ({ kind: 'area', layer: t.layer, props, geom: x.g })), label, { symmetry: false }).diffs);
  }
  return { label, diffs, result: { cut: todo.length, parts } };
}
