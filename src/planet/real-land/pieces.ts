// Land from the real Earth (Map Studio, D4040): a piece of the Earth on a planet, and the way from a place on the planet
// to the real place it is laid from.
//
// A piece lives in a flat plane of its own, in kilometres round its middle (east and north). A place on the planet is
// brought into that plane by its distance and direction from the piece's middle there; the plane is turned (and, for a
// piece laid as in a mirror, turned over); and carried onto the Earth round the real place's middle by the same distances
// and directions. On a planet as large as the Earth nothing at all is stretched by this; on another only a little, near
// the piece's rim. Poles and the date line are places like any other.
//
// What a piece keeps (its recipe): the two middles, the turn, whether it is mirrored, how much of each place on its
// plane is its own (`own`: 0 to 255, its joins with its neighbours, worked out once and kept, so that every finer level is
// cut along the same line) and by how much its land is made higher or lower and its sea floor deeper or shallower there
// (`land`, `sea`: smooth factors; the sea's level and so every shore stay the piece's own). Nothing else is needed to lay
// the same real land again at any cell size.
import type { V3 } from '../detail/cube.ts';

export const EARTH_KM = 6371.0088;
/** How far a piece reaches from its middle (km): a first piece's 1,300 km and the overlap round it. */
export const REACH_KM = 720;
/** The plane's grid of `own`: its cells (km) and how many a side (its middle in the middle cell). */
export const OWN_KM = 10, OWN_N = 2 * (REACH_KM / OWN_KM + 2) + 1;
/** The plane's grid of the two factors: its cells (km) and how many a side. */
export const FACTOR_KM = 40, FACTOR_N = 2 * (REACH_KM / FACTOR_KM + 2) + 1;

export interface Piece {
  /** Its middle on the planet and the real place's middle on the Earth: longitude and latitude (degrees). */
  at: [number, number];
  from: [number, number];
  /** How far it is turned (radians, anticlockwise from the Earth's east to the planet's), and whether it is laid as in a mirror (its east and west changed about, before it is turned). */
  turn: number;
  mirror: boolean;
  /** (D4069) A piece of the open sea: what of its real ground stands above `SUNK_M` under the sea is laid as a bank under water (`sunk`): the open sea stays sea. */
  sunk?: boolean;
  own: Uint8Array;
  land: Float32Array;
  sea: Float32Array;
}

/** A place on a ball with its own east and north. */
export interface Frame { c: V3; e: V3; n: V3 }
export function frameAt(lon: number, lat: number): Frame {
  const lo = (lon * Math.PI) / 180, la = (lat * Math.PI) / 180, cl = Math.cos(la), sl = Math.sin(la), co = Math.cos(lo), so = Math.sin(lo);
  return { c: [cl * co, cl * so, sl], e: [-so, co, 0], n: [-sl * co, -sl * so, cl] };
}

/** A direction in a frame's plane: kilometres east and north of its middle, by distance and direction from it. */
export function toPlane(f: Frame, radiusKm: number, x: number, y: number, z: number, out: Float64Array | number[], o = 0): void {
  const u = x * f.e[0] + y * f.e[1] + z * f.e[2], v = x * f.n[0] + y * f.n[1] + z * f.n[2], w = x * f.c[0] + y * f.c[1] + z * f.c[2];
  const s = Math.hypot(u, v), k = s < 1e-9 ? radiusKm : (radiusKm * Math.atan2(s, w)) / s;
  out[o] = u * k; out[o + 1] = v * k;
}
/** The direction of a place in a frame's plane. */
export function fromPlane(f: Frame, radiusKm: number, x: number, y: number, out: Float64Array | number[], o = 0): void {
  const r = Math.hypot(x, y), a = r / radiusKm, c = Math.cos(a), s = r < 1e-9 ? 1 / radiusKm : Math.sin(a) / r;
  for (let q = 0; q < 3; q++) out[o + q] = c * f.c[q] + s * (x * f.e[q] + y * f.n[q]);
}

/** A piece ready to be read: its frames, and its turn worked out. */
export interface Laid { piece: Piece; at: Frame; from: Frame; radiusKm: number; /** The plane's east and north on the planet as the Earth's: (X, Y) = (a x + b y, c x + d y). */ a: number; b: number; c: number; d: number }
export function laid(piece: Pick<Piece, 'at' | 'from' | 'turn' | 'mirror'>, radiusKm: number): Laid {
  const co = Math.cos(piece.turn), si = Math.sin(piece.turn), m = piece.mirror ? -1 : 1;
  // (Turned back by `turn`, then east and west changed about where it is mirrored.)
  return { piece: piece as Piece, at: frameAt(...piece.at), from: frameAt(...piece.from), radiusKm, a: m * co, b: m * si, c: -si, d: co };
}
/** The Earth's direction a place in a piece's plane (km) is laid from. */
export function earthOf(l: Laid, x: number, y: number, out: Float64Array | number[], o = 0): void {
  fromPlane(l.from, EARTH_KM, l.a * x + l.b * y, l.c * x + l.d * y, out, o);
}

/** The four weights of a smooth curve (a cubic B-spline: no kink or step between its cells) at `t` between two cells. */
export function smoothWeights(t: number, w: Float64Array, o = 0): void {
  const s = 1 - t, t2 = t * t, t3 = t2 * t;
  w[o] = (s * s * s) / 6; w[o + 1] = (3 * t3 - 6 * t2 + 4) / 6; w[o + 2] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6; w[o + 3] = t3 / 6;
}
const wx = new Float64Array(4), wy = new Float64Array(4);
/** A plane's grid (`n` × `n` cells of `cell` km round its middle, rows from the north) read smoothly at a place of the plane (km); its rim holds beyond it. */
export function planeRead(g: ArrayLike<number>, n: number, cell: number, x: number, y: number): number {
  const h = (n - 1) / 2;
  let fx = x / cell + h, fy = h - y / cell;
  if (fx < 1) fx = 1; else if (fx > n - 2.0001) fx = n - 2.0001;
  if (fy < 1) fy = 1; else if (fy > n - 2.0001) fy = n - 2.0001;
  const i = Math.floor(fx), j = Math.floor(fy);
  smoothWeights(fx - i, wx); smoothWeights(fy - j, wy);
  let s = 0;
  for (let q = 0; q < 4; q++) { const o = (j - 1 + q) * n + i - 1; s += wy[q] * (g[o] * wx[0] + g[o + 1] * wx[1] + g[o + 2] * wx[2] + g[o + 3] * wx[3]); }
  return s;
}

/** Kilometres between two places on a ball (degrees). */
export function kmBetween(a: readonly [number, number], b: readonly [number, number], radiusKm: number): number {
  const R = Math.PI / 180, dLat = (b[1] - a[1]) * R, dLon = (b[0] - a[0]) * R, s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.sin(dLon / 2) ** 2;
  return 2 * radiusKm * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** (D4069) A piece of the open sea lays no land: real ground above this depth (m) is folded under the sea. */
export const SUNK_M = 200;
/** A height as a piece of the open sea lays it: the deep floor as it is; an island and its shelf as a bank between `SUNK_M` and a few metres under the sea, its form kept (the higher the real land, the shallower the bank). */
export const sunk = (v: number): number => (v > -SUNK_M ? -SUNK_M * (1 - 0.97 * Math.tanh((v + SUNK_M) / 1500)) : v);
