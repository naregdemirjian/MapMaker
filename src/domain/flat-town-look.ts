// The look of towns (D8050): what a building looks like from above, worked out from its own outline, kind, height and
// id, the same every time, and kept nowhere. The painter (render-engine/flat-town-draw.ts) draws it. Pure.
//
// A flat map keeps the version of this drawing it shows (`FlatSettings.town`): a map made before has none and is drawn
// as it was, until the user picks the new one.
import { roofOfKind, type Roof } from './flat-close.ts';
import type { BuildingClass } from './flat-kinds.ts';

/** The version of the town drawing new maps get (0: as before D8050; 1: before the parts of a city had their tones from afar, D8089). */
export const TOWN_VERSION = 2;
export type TownLook = 'roofs' | 'plan';
export const TOWN_LOOKS: Array<{ id: TownLook | 'before'; name: string; hint: string }> = [
  { id: 'roofs', name: 'Lit roofs', hint: 'Roofs in light and shade, each a little different, with shadows as long as the buildings are high; from far, how built up the town is, each part in the tone of its houses' },
  { id: 'plan', name: 'Plan', hint: 'Plain outlines: no roofs, no shadows' },
  { id: 'before', name: 'Simple blocks', hint: 'As maps were drawn before this look' },
];

/** A draw by lot that is a building's own: from its id, 0 to 1, the same every time. `k`: which draw. */
export function lotOf(id: string, k = 0): number {
  let h = (2166136261 ^ Math.imul(k + 1, 2654435761)) >>> 0;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489917) >>> 0; h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** What of an outline the drawing goes by: its area, how long and how broad it is, which way its length runs, its middle, which way round its points go;
 *  `deep`: how deep its parts are, its breadth when it has four corners (an L of 20 × 20 m with wings of 8 is some 7 deep). */
export interface Foot { area: number; long: number; short: number; deep: number; ux: number; uy: number; cx: number; cy: number; turn: 1 | -1; four: boolean }
export function footOf(g: readonly number[]): Foot {
  const n = g.length >> 1;
  let a = 0, cx = 0, cy = 0, best = -1, ux = 1, uy = 0, round = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, dx = g[2 * j] - g[2 * i], dy = g[2 * j + 1] - g[2 * i + 1], l = dx * dx + dy * dy;
    a += (g[2 * i] - g[0]) * (g[2 * j + 1] - g[1]) - (g[2 * j] - g[0]) * (g[2 * i + 1] - g[1]); cx += g[2 * i]; cy += g[2 * i + 1];
    round += Math.sqrt(l);
    if (l > best) { best = l; ux = dx; uy = dy; }
  }
  const l = Math.sqrt(best) || 1; ux /= l; uy /= l;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < n; i++) { const u = g[2 * i] * ux + g[2 * i + 1] * uy, v = -g[2 * i] * uy + g[2 * i + 1] * ux; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
  let long = u1 - u0, short = v1 - v0;
  if (short > long) { [long, short] = [short, long]; [ux, uy] = [-uy, ux]; }
  return { area: Math.abs(a) / 2, long, short, deep: n === 4 || !(round > 0) ? short : Math.min(short, Math.abs(a) / round), ux, uy, cx: cx / n, cy: cy / n, turn: a >= 0 ? 1 : -1, four: n === 4 };
}

/** A slab: long, narrow, a block of flats and not a house, whatever its kind is called. */
export const isSlab = (f: Pick<Foot, 'area' | 'long' | 'short'>) => f.area > 450 && f.long > 42 && f.long > 2 * f.short;
/**
 * How high a building is drawn where nobody has said how high it stands: a modest height by its kind and its
 * footprint, a little different by lot. For its shadow only: nothing is written on the map.
 */
export function guessHeight(kind: Pick<BuildingClass, 'id' | 'landmark'>, f: Pick<Foot, 'area' | 'long' | 'short'>, lot: number): number {
  const L: Record<string, number> = { church: 15, castle: 14, temple: 12, tower: 26, mill: 12, lighthouse: 24, townhall: 16, ruin: 3 };
  if (kind.landmark) return L[kind.id] ?? 14;
  if (kind.id === 'warehouse') return 7 + 4 * lot;
  if (kind.id === 'barn') return 5 + 2 * lot;
  if (isSlab(f)) return 15 + 12 * lot;
  if (kind.id === 'hall') return f.area > 250 ? 11 + 11 * lot : 8 + 4 * lot;
  return f.area < 60 ? 4 + 2 * lot : f.area < 220 ? 6 + 3 * lot : f.area < 500 ? 9 + 6 * lot : 12 + 8 * lot;
}

/** The roof a building is drawn with. */
export type RoofForm = 'flat' | 'gable' | 'hip' | 'rim';
/**
 * Which roof (D8050): halls, towers, slabs, sheds and all that is broad or high are flat; houses keep their kind's ridge, a
 * few by lot hipped or with the gable to the street; an outline with more than four corners slopes all round.
 */
export function roofFormOf(kind: Pick<BuildingClass, 'id' | 'landmark' | 'roof'>, f: Foot, h: number, lot: number): { form: RoofForm; way: Roof } {
  const base = roofOfKind(kind.roof);
  if (kind.landmark) {
    if (!f.four) return { form: 'rim', way: 'hip' };
    return base && base !== 'flat' ? { form: base === 'hip' ? 'hip' : 'gable', way: base } : { form: kind.id === 'castle' || kind.id === 'ruin' || base === 'flat' ? 'flat' : 'hip', way: 'ridge' };
  }
  // (A kind without a roof of its own, a hall, is flat: that is what towers are made of.)
  if (!base || base === 'flat' || h >= 21 || f.deep > 19 || isSlab(f)) return { form: 'flat', way: 'flat' };
  if (!f.four) return { form: 'rim', way: 'hip' };
  if (base === 'hip') return { form: 'hip', way: 'ridge' };
  if (base === 'front' && f.short > 8 && lot > 0.8) return lot > 0.9 ? { form: 'gable', way: 'across' } : { form: 'hip', way: 'ridge' };
  return { form: 'gable', way: base };
}

/** A roof in plan: its slopes (each a ring and the way it faces, a unit east and north), its ridge, the lines where slopes meet. */
export interface TownRoof { faces: number[][]; way: number[]; ridge: number[]; hips: number[] }
/** The slopes of a ridged, hipped or rimmed roof over an outline (null: the outline is no shape for it). */
export function townRoof(g: readonly number[], form: RoofForm, way: Roof, f: Foot): TownRoof | null {
  const n = g.length >> 1;
  if (n < 3 || form === 'flat') return null;
  const out: TownRoof = { faces: [], way: [], ridge: [], hips: [] };
  if (form === 'rim') {
    const ring = insetBy(g, Math.min(3.2, f.deep * 0.4), f.turn);
    if (!ring) return null;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ex = g[2 * j] - g[2 * i], ey = g[2 * j + 1] - g[2 * i + 1], l = Math.hypot(ex, ey) || 1;
      out.faces.push([g[2 * i], g[2 * i + 1], g[2 * j], g[2 * j + 1], ring[2 * j], ring[2 * j + 1], ring[2 * i], ring[2 * i + 1]]);
      out.way.push((ey / l) * f.turn, (-ex / l) * f.turn);
      out.ridge.push(ring[2 * i], ring[2 * i + 1], ring[2 * j], ring[2 * j + 1]);
      out.hips.push(g[2 * i], g[2 * i + 1], ring[2 * i], ring[2 * i + 1]);
    }
    return out;
  }
  if (n !== 4) return null;
  const P = [0, 1, 2, 3].map((i) => [g[2 * i], g[2 * i + 1]]), len = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]), mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const a = (len(P[0], P[1]) + len(P[2], P[3])) / 2, b = (len(P[1], P[2]) + len(P[3], P[0])) / 2;
  if (a < 0.5 || b < 0.5) return null;
  // (The makers start a house at its street: its first side is its front.)
  const alongFirst = way === 'front' ? true : (a >= b) !== (way === 'across');
  const Q = alongFirst ? P : [P[1], P[2], P[3], P[0]], side = alongFirst ? a : b, end = alongFirst ? b : a;
  let r0 = mid(Q[3], Q[0]), r1 = mid(Q[1], Q[2]);
  const face = (poly: number[][], nx: number, ny: number) => { const l = Math.hypot(nx, ny) || 1; out.faces.push(poly.flat()); out.way.push(nx / l, ny / l); };
  const vx = (Q[3][0] - Q[0][0] + Q[2][0] - Q[1][0]) / 2, vy = (Q[3][1] - Q[0][1] + Q[2][1] - Q[1][1]) / 2, ux = r1[0] - r0[0], uy = r1[1] - r0[1];
  if (form === 'hip') {
    const t = side > 1e-9 ? Math.min(end / 2, side / 2) / side : 0.5, h0 = [r0[0] + ux * t, r0[1] + uy * t], h1 = [r1[0] - ux * t, r1[1] - uy * t];
    r0 = h0; r1 = h1;
    face([Q[3], Q[0], r0], -ux, -uy); face([Q[1], Q[2], r1], ux, uy);
    out.hips.push(Q[0][0], Q[0][1], r0[0], r0[1], Q[3][0], Q[3][1], r0[0], r0[1], Q[1][0], Q[1][1], r1[0], r1[1], Q[2][0], Q[2][1], r1[0], r1[1]);
  }
  face([Q[0], Q[1], r1, r0], -vx, -vy); face([Q[2], Q[3], r0, r1], vx, vy);
  if (len(r0, r1) > 1e-6) out.ridge.push(r0[0], r0[1], r1[0], r1[1]);
  return out;
}

/** An outline moved inwards by `d`, corner by corner (null: it folds over itself). */
export function insetBy(g: readonly number[], d: number, turn: 1 | -1): number[] | null {
  const n = g.length >> 1, out: number[] = [];
  for (let i = 0; i < n; i++) {
    const h = (i + n - 1) % n, j = (i + 1) % n;
    let ax = g[2 * i] - g[2 * h], ay = g[2 * i + 1] - g[2 * h + 1], bx = g[2 * j] - g[2 * i], by = g[2 * j + 1] - g[2 * i + 1];
    const al = Math.hypot(ax, ay), bl = Math.hypot(bx, by);
    if (al < 1e-6 || bl < 1e-6) return null;
    ax /= al; ay /= al; bx /= bl; by /= bl;
    const n1x = -ay * turn, n1y = ax * turn, n2x = -by * turn, n2y = bx * turn, k = d / Math.max(0.35, 1 + n1x * n2x + n1y * n2y);
    out.push(g[2 * i] + (n1x + n2x) * k, g[2 * i + 1] + (n1y + n2y) * k);
  }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((out[2 * j] - out[2 * i]) * (g[2 * j] - g[2 * i]) + (out[2 * j + 1] - out[2 * i + 1]) * (g[2 * j + 1] - g[2 * i + 1]) <= 0) return null; }
  return out;
}

/** The convex shape round some points (x, y…), its points running anticlockwise. */
export function hullOf(p: readonly number[]): number[] {
  const n = p.length >> 1, at = Array.from({ length: n }, (_, i) => i).sort((i, j) => p[2 * i] - p[2 * j] || p[2 * i + 1] - p[2 * j + 1]);
  if (n < 3) return p.slice();
  const cross = (o: number, a: number, b: number) => (p[2 * a] - p[2 * o]) * (p[2 * b + 1] - p[2 * o + 1]) - (p[2 * a + 1] - p[2 * o + 1]) * (p[2 * b] - p[2 * o]);
  const half = (list: number[]) => { const h: number[] = []; for (const i of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], i) <= 0) h.pop(); h.push(i); } h.pop(); return h; };
  return [...half(at), ...half(at.reverse())].flatMap((i) => [p[2 * i], p[2 * i + 1]]);
}
/** What an outline sweeps when it is drawn out by (dx, dy): for one without hollows, its shadow. Anticlockwise. */
export function sweepOf(g: readonly number[], dx: number, dy: number, turn: 1 | -1): number[] {
  const n = g.length >> 1;
  if (n === 4) {
    // (Four corners: the two sides turned to the sweep, in order, without sorting.)
    const out: number[] = [];
    for (let q = 0; q < 4; q++) {
      const i = turn > 0 ? q : 3 - q, h = turn > 0 ? (i + 3) % 4 : (i + 1) % 4, j = turn > 0 ? (i + 1) % 4 : (i + 3) % 4;
      // (An edge a→b of an anticlockwise ring is carried along when the sweep leaves it to the right.)
      const inOut = (g[2 * i] - g[2 * h]) * dy - (g[2 * i + 1] - g[2 * h + 1]) * dx < 0, outOut = (g[2 * j] - g[2 * i]) * dy - (g[2 * j + 1] - g[2 * i + 1]) * dx < 0;
      if (inOut && outOut) out.push(g[2 * i] + dx, g[2 * i + 1] + dy);
      else if (inOut) out.push(g[2 * i] + dx, g[2 * i + 1] + dy, g[2 * i], g[2 * i + 1]);
      else if (outOut) out.push(g[2 * i], g[2 * i + 1], g[2 * i] + dx, g[2 * i + 1] + dy);
      else out.push(g[2 * i], g[2 * i + 1]);
    }
    return out;
  }
  const all = g.slice(0, 2 * n);
  for (let i = 0; i < n; i++) all.push(g[2 * i] + dx, g[2 * i + 1] + dy);
  return hullOf(all);
}
/** The part of an outline inside a convex shape (anticlockwise): what of a roof lies in a shadow. */
export function insideOf(g: readonly number[], convex: readonly number[]): number[] {
  let poly = g.slice();
  for (let i = 0, m = convex.length; i < m && poly.length >= 6; i += 2) {
    const ax = convex[i], ay = convex[i + 1], bx = convex[(i + 2) % m] - ax, by = convex[(i + 3) % m] - ay, out: number[] = [];
    if (Math.abs(bx) + Math.abs(by) < 1e-9) continue;
    for (let k = 0, n = poly.length; k < n; k += 2) {
      const j = (k + 2) % n, px = poly[k], py = poly[k + 1], qx = poly[j], qy = poly[j + 1], sp = bx * (py - ay) - by * (px - ax), sq = bx * (qy - ay) - by * (qx - ax);
      if (sp >= 0) out.push(px, py);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push(px + (qx - px) * t, py + (qy - py) * t); }
    }
    poly = out;
  }
  return poly.length >= 6 ? poly : [];
}

/**
 * A building dragged out as a box, squared to a street (D8056): as wide and as deep as it was dragged, turned about
 * its middle. (Before, the drag's two corners were kept and the sides measured along the street: beside a slanting
 * street a house of 12 × 10 m came out 2 m wide.)
 */
export function squaredBox(a: readonly [number, number], b: readonly [number, number], street: number): { x: number; y: number; w: number; d: number; ang: number } {
  const q = Math.PI / 2, ang = street - q * Math.round(street / q);
  return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: Math.max(2, Math.abs(b[0] - a[0])), d: Math.max(2, Math.abs(b[1] - a[1])), ang };
}
