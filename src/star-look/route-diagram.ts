// (D6018) The Route diagram's plain arithmetic: which colour each route gets, how routes that share a leg lie side
// by side, where a line passes a stop, how it parts from its neighbours, what kind of stop a stop is, whether a
// leg can hold its length. No drawing here (render-engine/star-diagram.ts draws), so that the tests can check
// every number. Nothing is random and nothing reads a clock.
import type { LookReader } from './frame-room.ts';
import { isHex } from './colour.ts';

export type P = [number, number];

const num = (v: unknown, or = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : or);

// ---------------------------------------------------------------- colours, given out by order

/** How many colours the list of strong colours holds (`diagram.c1` to `diagram.c8`). */
export const DIAGRAM_COLOURS = 8;

/** The look's list of strong colours, in order. */
export function paletteOf(get: LookReader): string[] {
  const out: string[] = [];
  for (let i = 1; i <= DIAGRAM_COLOURS; i++) { const c = get(`diagram.c${i}`); if (typeof c === 'string' && isHex(c)) out.push(c); }
  return out.length ? out : ['#d8343a'];
}

/**
 * The colour of each route. A route the user gave a colour of its own keeps it; every other route takes the
 * colour of its place in the map's own order of routes (hidden and closed ones counted), round the list. So a
 * route keeps its colour when another is added after it, hidden, shown or given a colour of its own.
 */
export function routeColours(routes: Array<{ id: string; own?: string | null }>, palette: string[]): Map<string, string> {
  const out = new Map<string, string>();
  const list = palette.length ? palette : ['#d8343a'];
  routes.forEach((r, i) => out.set(r.id, r.own ? r.own : list[i % list.length]));
  return out;
}

// ---------------------------------------------------------------- legs shared by several routes

/** A stop as legs are compared by it: a star by its id, a place in open space by where it is. */
export function stopKey(stop: { star?: { id: string } | null; x: number; y: number }): string {
  return stop.star ? `s:${stop.star.id}` : `p:${stop.x},${stop.y}`;
}

/**
 * Whether a leg from (ax, ay) to (bx, by) on the map (light-years) runs the way its bundle is counted: towards
 * the map's right, or straight up. Counted by the map and not by the screen, so that turning the camera never
 * swaps two lines, and a bundle that runs on through a stop keeps its order.
 */
export function runsForward(ax: number, ay: number, bx: number, by: number): boolean {
  return bx > ax || (bx === ax && by >= ay);
}

/** One leg of one route, as bundles are made of them: from stop `a` to stop `b`, the route's `seq`-th leg. `path`: how it travels (legs that travel differently never share). */
export interface LegRef { route: string; order: number; seq: number; path: string; a: string; b: string; forward: boolean; width: number }

/** The name of the bundle a leg belongs to: the same for every route that runs between the same two stops in the same way, either way round. */
export function bundleKey(l: Pick<LegRef, 'path' | 'a' | 'b' | 'forward'>): string {
  return `${l.path}|${l.forward ? `${l.a}>${l.b}` : `${l.b}>${l.a}`}`;
}

/**
 * Where lines of these widths lie when they run side by side with `gap` between them, the bundle centred on the
 * true path: for each, how far its middle lies to the left of the path (looking the way the bundle is counted;
 * negative: to the right). The first line is the leftmost.
 */
export function sideBySide(widths: number[], gap: number): number[] {
  const total = widths.reduce((a, w) => a + w, 0) + Math.max(0, gap) * Math.max(0, widths.length - 1);
  const out: number[] = [];
  let done = 0;
  for (const w of widths) { out.push(total / 2 - done - w / 2); done += w + Math.max(0, gap); }
  return out;
}

/** The routes that share one leg: counted from stop `a` to stop `b`, each route's place to the left of that way. */
export interface Bundle { key: string; a: string; b: string; routes: string[]; offsets: Map<string, number> }

/**
 * The bundles of a map: every leg with the routes that run it and each route's place. The order is fixed: the
 * map's own order of routes. A route that runs the same leg twice (there and back) has one place. A leg only one
 * route runs is a bundle of one, on the true path.
 *
 * Which way a bundle is counted: by the map (`runsForward`), and then, where two or more routes run on together
 * through a stop from one shared leg into the next, the next is counted the same way on, so that the lines keep
 * their sides round a bend and never cross there. (Where a ring of shared legs cannot all agree, the first in
 * the list of names keeps its way.)
 */
export function bundlesOf(legs: LegRef[], gap: number): Map<string, Bundle> {
  const by = new Map<string, Map<string, LegRef>>();
  for (const l of legs) {
    if (l.a === l.b) continue;
    const k = bundleKey(l);
    let m = by.get(k);
    if (!m) by.set(k, (m = new Map()));
    const had = m.get(l.route);
    if (!had || l.width > had.width) m.set(l.route, l);
  }
  const out = new Map<string, Bundle>();
  for (const [key, m] of by) {
    const members = [...m.values()].sort((p, q) => p.order - q.order || (p.route < q.route ? -1 : 1));
    const offs = sideBySide(members.map((l) => l.width), gap), one = members[0];
    out.set(key, { key, a: one.forward ? one.a : one.b, b: one.forward ? one.b : one.a, routes: members.map((l) => l.route), offsets: new Map(members.map((l, i) => [l.route, offs[i]])) });
  }
  // Routes that run on together: for each stop two shared legs meet at, which routes pass from one into the other.
  const through = new Map<string, { k1: string; k2: string; at: string; routes: Set<string> }>();
  const byRoute = new Map<string, LegRef[]>();
  for (const l of legs) { const list = byRoute.get(l.route); if (list) list.push(l); else byRoute.set(l.route, [l]); }
  for (const [route, list] of byRoute) {
    list.sort((p, q) => p.seq - q.seq);
    for (let i = 1; i < list.length; i++) {
      const p = list[i - 1], q = list[i];
      if (q.seq !== p.seq + 1 || p.b !== q.a || p.a === p.b || q.a === q.b) continue;
      const k1 = bundleKey(p), k2 = bundleKey(q);
      if (k1 === k2 || out.get(k1)!.routes.length < 2 || out.get(k2)!.routes.length < 2) continue;
      const id = k1 < k2 ? `${k1}\n${k2}\n${p.b}` : `${k2}\n${k1}\n${p.b}`;
      const t = through.get(id);
      if (t) t.routes.add(route); else through.set(id, { k1, k2, at: p.b, routes: new Set([route]) });
    }
  }
  const links = new Map<string, Array<{ to: string; at: string }>>();
  for (const t of through.values()) {
    if (t.routes.size < 2) continue;
    for (const [from, to] of [[t.k1, t.k2], [t.k2, t.k1]]) { const l = links.get(from); if (l) l.push({ to, at: t.at }); else links.set(from, [{ to, at: t.at }]); }
  }
  const settled = new Set<string>();
  // (Counted the other way, with every route's place as it was: so the lines change sides on the picture.)
  const turn = (b: Bundle): void => { const a = b.a; b.a = b.b; b.b = a; };
  for (const seed of [...links.keys()].sort()) {
    if (settled.has(seed)) continue;
    settled.add(seed);
    const queue = [seed];
    while (queue.length) {
      const k = queue.shift()!, b = out.get(k)!;
      for (const l of [...links.get(k)!].sort((p, q) => (p.to < q.to ? -1 : p.to > q.to ? 1 : 0))) {
        if (settled.has(l.to)) continue;
        settled.add(l.to);
        const n = out.get(l.to)!;
        // One of the two runs into the stop and the other out of it.
        if ((b.b === l.at) === (n.b === l.at)) turn(n);
        queue.push(l.to);
      }
    }
  }
  return out;
}

/** How far a route's line lies to the left of the true path on one of its legs, looking the way the route travels: away from the stop `from`. */
export function legOffset(b: Bundle | undefined, route: string, from: string): number {
  const o = b?.offsets.get(route) ?? 0;
  return !b || from === b.a ? o : -o;
}

// ---------------------------------------------------------------- where a line passes a stop

/** The left-hand side of a direction on the picture (y grows downwards): a unit vector. */
export function leftOf(dx: number, dy: number): P {
  const len = Math.hypot(dx, dy);
  return len > 1e-9 ? [dy / len || 0, -dx / len || 0] : [0, -1];
}

/** One side of a stop for one route: the leg that arrives or leaves, how many routes its bundle holds, its place in the bundle (left of travel) and the left-hand side of its direction at the stop. */
export interface LegEnd { size: number; offset: number; left: P }

/**
 * Where a route's line passes a stop, as a step away from the stop's true place. The larger bundle decides (its
 * lines pass the stop side by side, and the capsule of the stop lies across them). Two bundles of one size in
 * which the route keeps its side turn the corner together, parallel all the way (a mitre); otherwise the arriving
 * leg decides, and the leaving leg parts smoothly from there.
 */
export function stationStep(arrive: LegEnd | null, leave: LegEnd | null): P {
  const of = (e: LegEnd): P => [e.left[0] * e.offset || 0, e.left[1] * e.offset || 0];
  if (!arrive && !leave) return [0, 0];
  if (!arrive) return of(leave!);
  if (!leave) return of(arrive);
  if (arrive.size !== leave.size) return of(arrive.size > leave.size ? arrive : leave);
  if (Math.abs(arrive.offset - leave.offset) < 1e-6) {
    const dot = arrive.left[0] * leave.left[0] + arrive.left[1] * leave.left[1];
    // (A line that all but turns back on itself has no mitre worth drawing.)
    if (1 + dot > 0.35) return [(arrive.left[0] + leave.left[0]) * arrive.offset / (1 + dot), (arrive.left[1] + leave.left[1]) * arrive.offset / (1 + dot)];
  }
  return of(arrive);
}

const smooth = (a: number, b: number, v: number): number => { if (!(b > a)) return v >= b ? 1 : 0; const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * How much of the step at its first stop, and of the step at its last, a line still carries `s` along a leg `length`
 * long, when it parts over `part`: all of it at the stop, none beyond `part` (never more than half the leg), with no
 * corner at either end.
 */
export function partShare(s: number, length: number, part: number): [number, number] {
  const reach = Math.max(0, Math.min(part, length / 2));
  return [1 - smooth(0, reach, s), smooth(length - reach, length, s)];
}

/**
 * A leg's true path moved to where the route's line runs: `offset` to the left of travel along it, passing its
 * first stop at `from` and its last at `to` (steps away from the stops' true places), and parting smoothly between.
 * A leg that needs no parting keeps its own points; one that does is cut fine enough to bend evenly.
 */
export function offsetPath(pts: P[], offset: number, from: P, to: P, part: number, fine = 3): P[] {
  if (pts.length < 2) return pts.map((p) => [p[0], p[1]] as P);
  const first = leftOf(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), n = pts.length - 1, last = leftOf(pts[n][0] - pts[n - 1][0], pts[n][1] - pts[n - 1][1]);
  const d0: P = [from[0] - first[0] * offset, from[1] - first[1] * offset], d1: P = [to[0] - last[0] * offset, to[1] - last[1] * offset];
  const plain = Math.hypot(d0[0], d0[1]) < 0.05 && Math.hypot(d1[0], d1[1]) < 0.05;
  if (plain && Math.abs(offset) < 1e-6) return pts.map((p) => [p[0], p[1]] as P);
  // The path cut into steps of about `fine` (only where it must bend), with the left-hand side at each point.
  let src = pts;
  if (!plain) {
    src = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(d / Math.max(0.5, fine)));
      for (let j = 1; j <= k; j++) src.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
    }
  }
  const m = src.length - 1, along: number[] = [0];
  for (let i = 1; i <= m; i++) along.push(along[i - 1] + Math.hypot(src[i][0] - src[i - 1][0], src[i][1] - src[i - 1][1]));
  const length = along[m], out: P[] = [];
  for (let i = 0; i <= m; i++) {
    const a = src[Math.max(0, i - 1)], b = src[Math.min(m, i + 1)], left = leftOf(b[0] - a[0], b[1] - a[1]);
    const [w0, w1] = plain ? [0, 0] : partShare(along[i], length, part);
    out.push([src[i][0] + left[0] * offset + d0[0] * w0 + d1[0] * w1, src[i][1] + left[1] * offset + d0[1] * w0 + d1[1] * w1]);
  }
  return out;
}

// ---------------------------------------------------------------- stops

export type StopKind = 'meet' | 'end' | 'stop';

/** What a stop is: where two or more routes meet; the end of its one route; or a stop along the way. */
export function stopKindOf(routes: number, end: boolean): StopKind {
  return routes >= 2 ? 'meet' : end ? 'end' : 'stop';
}

export interface StopSizes { stop: number; ring: number; meet: number; open: number; end: number }

/** The look's sizes for stops, in design pixels: a disc's half-size, its ring, and how much larger, smaller or stronger the special ones are. */
export function stopSizes(get: LookReader): StopSizes {
  return { stop: Math.max(1, num(get('diagram.stop'), 5)), ring: Math.max(0.3, num(get('diagram.ring'), 1.8)), meet: Math.max(1, num(get('diagram.meet'), 1.3)), open: Math.max(0.2, num(get('diagram.open'), 0.7)), end: Math.max(1, num(get('diagram.end'), 1.4)) };
}

/**
 * A stop's disc: its half-size to the outside of its ring, and the ring's weight (pixels; `unit` pixels to a design
 * pixel). A disc is never narrower than the line it sits on; where routes meet it is larger, in open space smaller;
 * the end of a route has a stronger ring. `own`: the star's own "larger or smaller".
 */
export function stopDisc(kind: StopKind, open: boolean, lineWidth: number, z: StopSizes, unit: number, own = 1): { r: number; ring: number } {
  const ring = z.ring * unit * (kind === 'end' ? z.end : kind === 'meet' ? Math.min(z.end, 1.15) : 1) * (open ? Math.max(0.6, z.open) : 1);
  const least = lineWidth / 2 + ring * 0.75 + 0.6 * unit;
  const r = Math.max(z.stop * unit * (kind === 'meet' ? z.meet : 1), least) * (open ? z.open : 1) * Math.max(0.3, own);
  return { r: Math.max(r, open ? lineWidth / 2 + ring * 0.4 : least * Math.min(1, Math.max(0.3, own))), ring };
}

/** The two points farthest apart among some (the ends of the capsule that joins the lines at a stop); null when all are one place. */
export function farthestPair(points: P[]): [P, P] | null {
  let best = 0.25, pair: [P, P] | null = null;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    const d = Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]);
    if (d > best) { best = d; pair = [points[i], points[j]]; }
  }
  return pair;
}

// ---------------------------------------------------------------- lengths on the legs

/**
 * Whether a leg `screen` pixels long between two stops of these half-sizes can hold a pill `pill` pixels long with
 * `room` to spare at either side. (A leg too short on the screen gets no pill, and nothing is squeezed.)
 */
export function pillFits(screen: number, pill: number, stopA: number, stopB: number, room: number): boolean {
  return screen >= pill + stopA + stopB + 2 * room;
}

/** A pill's half-sizes for a text `textWidth` wide written `size` tall. */
export function pillBox(textWidth: number, size: number): { w: number; h: number } {
  const h = size * 1.62;
  return { w: Math.max(h, textWidth + size * 1.05), h };
}

type Box = [number, number, number, number];
const hit = (a: Box, b: Box): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/** The first of some places (each a box) that lies on none of the boxes taken; -1 when every one does. */
export function firstFree(tries: Box[], taken: Box[]): number {
  return tries.findIndex((t) => !taken.some((b) => hit(t, b)));
}

/** How much of what a name should keep off (each box with its weight) a box would cover. */
export function coverCost(box: Box, off: Array<{ box: Box; weight: number }>): number {
  let cost = 0;
  for (const o of off) if (hit(box, o.box)) cost += o.weight;
  return cost;
}

// ---------------------------------------------------------------- the key's list of routes

/** One route's line in the key: its whole length in light-years ("34.6 ly") and, where the map holds how long it takes, the time ("34.6 ly · 3 y 2 mo"). */
export function routeFacts(length: number, time: string | null): string {
  const ly = Number.isFinite(length) && length > 0 ? `${length >= 100 ? Math.round(length) : Number(length.toFixed(1))} ly` : '';
  return [ly, time ?? ''].filter(Boolean).join(' · ');
}

/** The routes the key lists when it may list `most`: the first of them in the map's own order, and how many are left out. */
export function listed<T>(routes: T[], most: number): { rows: T[]; more: number } {
  const n = Math.max(1, Math.round(most));
  return routes.length <= n ? { rows: routes, more: 0 } : { rows: routes.slice(0, n), more: routes.length - n };
}
