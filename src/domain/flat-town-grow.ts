// A built city painted larger (D8049): what stands stays. A street is laid just outside the old edge, so that nothing
// that stands there is in its way; the old streets are carried on to it; only the ground beyond it is built. Shared by
// the two builders (`flat-town-plan.ts` for a city built in one go, `flat-town-city.ts` for one in quarters).
import type { Town } from './flat-town-plan.ts';
import { clipLine } from './flat-town.ts';
import { pointInRing } from './flat-things.ts';
import { lineLen, Lines, runsOf } from './flat-town-lines.ts';
import { partTown, REST, type Parted, type Rings } from './flat-town-parts.ts';

/** New ground no deeper than this beyond a street along the old edge gets no such street, metres. */
export const THIN = 14;
export const closedRings = (rings: Rings): Array<{ geom: number[] }> => rings.map((g) => ({ geom: [...g, g[0], g[1]] }));
const r2 = (v: number) => Math.round(v * 100) / 100 + 0;

/** An outline moved outwards, as a closed line. */
function movedOut(ring: readonly number[], d: number): number[] {
  const p: Array<[number, number]> = [], far = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.5;
  for (let i = 0; i < ring.length; i += 2) { const q: [number, number] = [ring[i], ring[i + 1]]; if (!p.length || far(p[p.length - 1], q)) p.push(q); }
  while (p.length > 1 && !far(p[0], p[p.length - 1])) p.pop();
  let area = 0;
  p.forEach(([x, y], i) => { const [a, b] = p[(i + 1) % p.length]; area += x * b - a * y; });
  const n = p.length, side = area > 0 ? d : -d, out: number[] = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = p[(i + n - 1) % n], [x, y] = p[i], [bx, by] = p[(i + 1) % n], la = Math.hypot(x - ax, y - ay), lb = Math.hypot(bx - x, by - y);
    const mx = (y - ay) / la + (by - y) / lb, my = -(x - ax) / la - (bx - x) / lb, m2 = mx * mx + my * my || 1e-9, k = side * Math.min(2 / m2, 2.5 / Math.sqrt(m2));
    out.push(r2(x + mx * k), r2(y + my * k));
  }
  out.push(out[0], out[1]);
  return out;
}
/** Where the street along the old edge runs, so far outside it: where that lies inside the city now, with ground beyond it. */
export function oldEdge(was: Rings, now: Rings, off: number): number[][] {
  const at = new Lines(closedRings(now)), out: number[][] = [];
  for (const ring of was) {
    const g = movedOut(ring, off), pieces = now.flatMap((r) => clipLine(r, g));
    // (A piece over the place where the outline begins comes in two.)
    if (pieces.length > 1) { const a = pieces[0], z = pieces[pieces.length - 1]; if (Math.hypot(z[z.length - 2] - a[0], z[z.length - 1] - a[1]) < 0.01) { pieces[0] = [...z, ...a.slice(2)]; pieces.pop(); } }
    for (const p of pieces) if (lineLen(p) > 30 && runsOf(p, 5, 0, (x, y) => (at.near(x, y, THIN) ? 0 : 1)).some((r) => r.said)) out.push(p);
  }
  return out;
}
/** The old streets carried on from the old edge to the street laid along it (or to other lines), no farther than `most`: a piece for each end that is there. */
export function overEdge<T extends { geom: readonly number[] }>(streets: Iterable<T>, was: Lines, street: Lines, most: number): Array<{ of: T; geom: number[] }> {
  const out: Array<{ of: T; geom: number[] }> = [];
  for (const of of streets) for (const end of [false, true]) {
    const g = of.geom, i = end ? g.length - 2 : 0, j = end ? i - 2 : 2, x = g[i], y = g[i + 1];
    if (g.length < 4 || !was.near(x, y, 1.2)) continue;
    const n = street.near(x, y, most), L = Math.hypot(x - g[j], y - g[j + 1]) || 1;
    if (!n || n.d < 0.6) continue;
    // (On in its own direction where that meets the street soon.)
    let to: { x: number; y: number } = n;
    for (let s = 0; s < 2.5 * most; s += 0.2) { const m = street.near(x + ((x - g[j]) / L) * s, y + ((y - g[j + 1]) / L) * s, 0.2); if (m) { to = m; break; } }
    out.push({ of, geom: [r2(x), r2(y), r2(to.x), r2(to.y)] });
  }
  return out;
}
/** A main street that ended on the old edge goes straight on over the new ground: to the edge as it is now, or to where it may not go. */
export function straightOn(g: readonly number[], end: boolean, now: Rings, shut: (x: number, y: number) => boolean): number[] | null {
  const n = g.length, i = end ? n - 2 : 0, x = g[i], y = g[i + 1], ring = now.find((r) => pointInRing(r, x, y));
  let j = i, back = 0;
  while (back < 25 && (end ? j > 0 : j < n - 2)) { const k = end ? j - 2 : j + 2; back += Math.hypot(g[k] - g[j], g[k + 1] - g[j + 1]); j = k; }
  const L = Math.hypot(x - g[j], y - g[j + 1]);
  if (!ring || L < 1) return null;
  const ux = (x - g[j]) / L, uy = (y - g[j + 1]) / L, on = clipLine(ring, [x + ux * 0.01, y + uy * 0.01, x + ux * 20000, y + uy * 20000])[0];
  if (!on || Math.hypot(on[0] - x, on[1] - y) > 1) return null;
  const far = Math.hypot(on[2] - x, on[3] - y);
  let s = 0;
  while (s < far && !shut(x + ux * s, y + uy * s)) s += 5;
  s = Math.min(s, far);
  return s > 1 ? [x, y, r2(x + ux * s), r2(y + uy * s)] : null;
}

// ------------------------------------------------------------------------------------------------ what a small city remembers

/** A city as it was painted when some of its parts were built (`of`), and is no more. */
export interface TownWas { rings: Rings; parts: Array<{ id: string; rings: Rings }>; of: string[] }
/** Its plan changed: where it is painted otherwise from here on, what was built remembers the ground it was built on. */
export function recalled(now: Town, next: Town): Town {
  const same = next.rings === now.rings && next.parts.length === now.parts.length && next.parts.every((p, i) => p.id === now.parts[i].id && p.rings === now.parts[i].rings);
  if (same) return next;
  const had = new Set((next.was ?? []).flatMap((s) => s.of)), of = [...(now.rest.built ? [REST] : []), ...now.parts.filter((p) => p.built).map((p) => p.id)].filter((p) => !had.has(p));
  return of.length ? { ...next, was: [...(next.was ?? []), { rings: now.rings, parts: now.parts.map((p) => ({ id: p.id, rings: p.rings })), of }] } : next;
}
/** The parts of these that are only larger than they were built, nothing else asked of them (`as`). */
export interface Grown { parts: ReadonlySet<string>; /** Whether a place is ground its part stood on already. */ at(x: number, y: number): boolean; /** The outlines the city had. */ rings: Rings[] }
export function grownParts(t: Town, parted: Parted, ids: Iterable<string>, as: (part: string) => boolean): Grown | null {
  const want = new Set(ids), list = (t.was ?? []).flatMap((s) => { const of = new Set(s.of.filter((p) => want.has(p) && as(p))); return of.size ? [{ of, rings: s.rings, parted: partTown(s.rings, s.parts) }] : []; });
  if (!list.length) return null;
  return { parts: new Set(list.flatMap((s) => [...s.of])), rings: list.map((s) => s.rings), at: (x, y) => { const p = parted.at(x, y); return p !== null && list.some((s) => s.of.has(p) && s.parted.at(x, y) === p); } };
}
/** What is remembered once some parts are built: nothing of them; of the others while their ground is larger than it was. */
export function forgotten(t: Town, built: readonly string[], larger: (part: string) => boolean): TownWas[] {
  return (t.was ?? []).flatMap((s) => { const of = s.of.filter((p) => !built.includes(p) && larger(p)); return of.length ? [{ ...s, of }] : []; });
}
export const wasFrom = (j: unknown, rings: (v: unknown) => Rings): TownWas[] => (Array.isArray(j) ? j as Array<Record<string, unknown>> : []).flatMap((s): TownWas[] => {
  const r = rings(s?.rings), of = Array.isArray(s?.of) ? s.of.filter((p): p is string => typeof p === 'string') : [], parts = (Array.isArray(s?.parts) ? s.parts as Array<Record<string, unknown>> : []).flatMap((p) => (typeof p?.id === 'string' ? [{ id: p.id, rings: rings(p.rings) }] : []));
  return r.length && of.length ? [{ rings: r, parts, of }] : [];
});
