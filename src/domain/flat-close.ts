// The close-up (D416): what a kind says stands beside and on its lines (a pavement, lane lines, trees, lamps), worked
// out from the kind's numbers and the line's own place, the same every time, kept nowhere. The painter draws it when
// one comes near; Make real (later) turns it into things. Pure.
import type { RoadClass } from './flat-kinds.ts';

export interface CloseUp { pave: number; lanes: number; trees: number; lamps: number }
/** A kind's close-up, cleaned: null when it has none. Pavements and lanes are a road's only. */
export function closeUpOf(k: RoadClass): CloseUp | null {
  const n = (v: unknown, hi: number) => (typeof v === 'number' && v > 0 ? Math.min(hi, v) : 0);
  const c = { pave: k.style === 'road' ? n(k.pave, 100) : 0, lanes: k.style === 'road' ? Math.round(n(k.lanes, 16)) : 0, trees: n(k.treesEvery, 1000), lamps: n(k.lampsEvery, 1000) };
  return c.pave || c.lanes >= 2 || c.trees || c.lamps ? c : null;
}

/** The lines between the lanes of a road so wide: how far from its middle, and whether dashed (the middle one of four or more is solid). */
export function laneLines(width: number, lanes: number): Array<{ off: number; dashed: boolean }> {
  const out: Array<{ off: number; dashed: boolean }> = [];
  if (lanes < 2 || !(width > 0)) return out;
  const lw = width / lanes;
  for (let j = 1; j < lanes; j++) { const off = (j - lanes / 2) * lw; out.push({ off, dashed: !(Math.abs(off) < 1e-9 && lanes >= 4) }); }
  return out;
}

/** How far from a line's middle its trees and its lamps stand, and how wide a tree's crown is drawn, m. */
export function closePlaces(width: number, cu: CloseUp): { treeOff: number; treeR: number; lampOff: number } {
  return {
    treeOff: width / 2 + (cu.pave > 0 ? cu.pave / 2 : 2), treeR: cu.pave > 0 ? Math.max(1, Math.min(3, cu.pave / 2 + 0.3)) : 2,
    lampOff: width / 2 + (cu.pave > 0 ? Math.min(0.6, cu.pave / 2) : 0.8),
  };
}

/**
 * Where the trees and the lamps of a line stand (x, y, x, y…, plan metres): a tree every so far at both sides, the
 * first half a step from the start; a lamp every so far, at one side and the other in turn.
 */
export function closeSpots(g: readonly number[], width: number, cu: CloseUp): { trees: number[]; lamps: number[] } {
  const trees: number[] = [], lamps: number[] = [];
  if (g.length < 4 || (!cu.trees && !cu.lamps)) return { trees, lamps };
  const pl = closePlaces(width, cu);
  let done = 0, nextTree = cu.trees ? cu.trees / 2 : Infinity, nextLamp = cu.lamps ? cu.lamps / 2 : Infinity, lampSide = 1;
  for (let i = 0; i + 3 < g.length && trees.length + lamps.length < 400_000; i += 2) {
    const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], l = Math.hypot(dx, dy);
    if (l < 1e-9) continue;
    const ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    while (nextTree <= done + l) {
      const t = nextTree - done, x = g[i] + ux * t, y = g[i + 1] + uy * t;
      trees.push(x + nx * pl.treeOff, y + ny * pl.treeOff, x - nx * pl.treeOff, y - ny * pl.treeOff);
      nextTree += cu.trees;
    }
    while (nextLamp <= done + l) {
      const t = nextLamp - done, x = g[i] + ux * t, y = g[i + 1] + uy * t;
      lamps.push(x + nx * pl.lampOff * lampSide, y + ny * pl.lampOff * lampSide);
      lampSide = -lampSide; nextLamp += cu.lamps;
    }
    done += l;
  }
  return { trees, lamps };
}

// ---- Buildings: a roof (D417) ----

/** The roofs a kind of building can show close in. */
export type Roof = 'front' | 'ridge' | 'across' | 'hip' | 'flat';
export const ROOFS: Array<{ id: Roof; name: string }> = [
  { id: 'front', name: 'A ridge along its front' }, { id: 'ridge', name: 'A ridge along its length' }, { id: 'across', name: 'A ridge across it' },
  { id: 'hip', name: 'Hipped (sloping at the ends too)' }, { id: 'flat', name: 'Flat, with an edge' },
];
export const roofOfKind = (v: unknown): Roof | null => (v === 'front' || v === 'ridge' || v === 'across' || v === 'hip' || v === 'flat' ? v : null);

/** A roof drawn in plan: its slopes turned to the light (from the north-west) and away from it, and its lines (x1, y1, x2, y2…). */
export interface RoofPlan { light: number[][]; dark: number[][]; lines: number[] }

/**
 * The roof of a footprint (x, y…, plan metres, y north). A ridge or a hipped roof is worked out for a footprint
 * of four corners only (null otherwise: no rule for other shapes yet); a flat roof's edge, a line a little inside
 * the outline, for any footprint.
 */
export function roofOf(g: readonly number[], roof: Roof): RoofPlan | null {
  const n = g.length >> 1;
  if (n < 3) return null;
  if (roof === 'flat') {
    let area = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += g[2 * i] * g[2 * j + 1] - g[2 * j] * g[2 * i + 1]; }
    const sign = area >= 0 ? 1 : -1;
    let short = Infinity;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(g[2 * j] - g[2 * i], g[2 * j + 1] - g[2 * i + 1]); if (l > 0.5) short = Math.min(short, l); }
    const d = Math.min(0.7, short / 5);
    if (!(d > 0.05)) return null;
    const ring: number[] = [];
    for (let i = 0; i < n; i++) {
      const h = (i + n - 1) % n, j = (i + 1) % n;
      let ax = g[2 * i] - g[2 * h], ay = g[2 * i + 1] - g[2 * h + 1], bx = g[2 * j] - g[2 * i], by = g[2 * j + 1] - g[2 * i + 1];
      const al = Math.hypot(ax, ay), bl = Math.hypot(bx, by);
      if (al < 1e-9 || bl < 1e-9) continue;
      ax /= al; ay /= al; bx /= bl; by /= bl;
      // (The inward normals of the two edges; the corner moves along their sum, the further the sharper it is.)
      const n1x = -ay * sign, n1y = ax * sign, n2x = -by * sign, n2y = bx * sign, k = d / Math.max(0.3, 1 + n1x * n2x + n1y * n2y);
      ring.push(g[2 * i] + (n1x + n2x) * k, g[2 * i + 1] + (n1y + n2y) * k);
    }
    const lines: number[] = [];
    for (let i = 0, m = ring.length >> 1; i < m; i++) { const j = (i + 1) % m; lines.push(ring[2 * i], ring[2 * i + 1], ring[2 * j], ring[2 * j + 1]); }
    return { light: ring.length >= 6 ? [ring] : [], dark: [], lines };
  }
  if (n !== 4) return null;
  const P = [0, 1, 2, 3].map((i) => [g[2 * i], g[2 * i + 1]]);
  const len = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]), mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const a = (len(P[0], P[1]) + len(P[2], P[3])) / 2, b = (len(P[1], P[2]) + len(P[3], P[0])) / 2;
  if (a < 0.5 || b < 0.5) return null;
  // The corners turned so that the ridge runs beside Q0→Q1: along the front (the outline's first side: the makers
  // start a house at its street, D400, D409), along the longer pair of sides, or across.
  const alongFirst = roof === 'front' ? true : (a >= b) !== (roof === 'across');
  const Q = alongFirst ? P : [P[1], P[2], P[3], P[0]];
  const side = alongFirst ? a : b, end = alongFirst ? b : a;
  let r0 = mid(Q[3], Q[0]), r1 = mid(Q[1], Q[2]);
  const out: RoofPlan = { light: [], dark: [], lines: [] };
  const c = [(P[0][0] + P[1][0] + P[2][0] + P[3][0]) / 4, (P[0][1] + P[1][1] + P[2][1] + P[3][1]) / 4];
  // A slope faces away from the roof's middle; lit when that is towards the north-west.
  const face = (poly: number[][]) => {
    let mx = 0, my = 0;
    for (const p of poly) { mx += p[0]; my += p[1]; }
    const dx = mx / poly.length - c[0], dy = my / poly.length - c[1];
    (-dx + dy > 0 ? out.light : out.dark).push(poly.flat());
  };
  if (roof === 'hip') {
    const inset = Math.min(end / 2, side / 2), t = side > 1e-9 ? inset / side : 0.5;
    const h0 = [r0[0] + (r1[0] - r0[0]) * t, r0[1] + (r1[1] - r0[1]) * t], h1 = [r1[0] + (r0[0] - r1[0]) * t, r1[1] + (r0[1] - r1[1]) * t];
    r0 = h0; r1 = h1;
    face([Q[0], Q[1], r1, r0]); face([Q[2], Q[3], r0, r1]); face([Q[3], Q[0], r0]); face([Q[1], Q[2], r1]);
    out.lines.push(Q[0][0], Q[0][1], r0[0], r0[1], Q[3][0], Q[3][1], r0[0], r0[1], Q[1][0], Q[1][1], r1[0], r1[1], Q[2][0], Q[2][1], r1[0], r1[1]);
  } else { face([Q[0], Q[1], r1, r0]); face([Q[2], Q[3], r0, r1]); }
  if (len(r0, r1) > 1e-6) out.lines.push(r0[0], r0[1], r1[0], r1[1]);
  return out;
}

// ---- Land: a hedge and trees round its edge (D417) ----

/**
 * Where the trees round an area's edge stand (x, y…): one every so far along its outline, so far inside it, the
 * first half a step from the outline's start.
 */
export function edgeSpots(ring: readonly number[], every: number, inset: number): number[] {
  const out: number[] = [], n = ring.length >> 1;
  if (n < 3 || !(every > 0)) return out;
  let area = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += ring[2 * i] * ring[2 * j + 1] - ring[2 * j] * ring[2 * i + 1]; }
  const sign = area >= 0 ? 1 : -1;
  let done = 0, next = every / 2;
  for (let i = 0; i < n && out.length < 400_000; i++) {
    const j = (i + 1) % n, dx = ring[2 * j] - ring[2 * i], dy = ring[2 * j + 1] - ring[2 * i + 1], l = Math.hypot(dx, dy);
    if (l < 1e-9) continue;
    const ux = dx / l, uy = dy / l, nx = -uy * sign, ny = ux * sign;
    while (next <= done + l) { const t = next - done; out.push(ring[2 * i] + ux * t + nx * inset, ring[2 * i + 1] + uy * t + ny * inset); next += every; }
    done += l;
  }
  return out;
}

/** An area's outline moved inside it by d, corner by corner, and closed (its first point again at the end). */
export function insetRing(ring: readonly number[], d: number): number[] {
  const n = ring.length >> 1, out: number[] = [];
  if (n < 3) return out;
  let area = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += ring[2 * i] * ring[2 * j + 1] - ring[2 * j] * ring[2 * i + 1]; }
  const sign = area >= 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const h = (i + n - 1) % n, j = (i + 1) % n;
    let ax = ring[2 * i] - ring[2 * h], ay = ring[2 * i + 1] - ring[2 * h + 1], bx = ring[2 * j] - ring[2 * i], by = ring[2 * j + 1] - ring[2 * i + 1];
    const al = Math.hypot(ax, ay), bl = Math.hypot(bx, by);
    if (al < 1e-9 || bl < 1e-9) continue;
    ax /= al; ay /= al; bx /= bl; by /= bl;
    const n1x = -ay * sign, n1y = ax * sign, n2x = -by * sign, n2y = bx * sign, k = d / Math.max(0.3, 1 + n1x * n2x + n1y * n2y);
    out.push(ring[2 * i] + (n1x + n2x) * k, ring[2 * i + 1] + (n1y + n2y) * k);
  }
  if (out.length >= 2) out.push(out[0], out[1]);
  return out;
}
