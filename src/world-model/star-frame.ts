// Where a star map sits in space, and how it is re-centred or turned.
//
// Every star map has a frame: the position of its centre in galactic coordinates (light-years from the
// Sun; x towards the galactic centre, y towards galactic longitude 90°, z towards the north galactic
// pole) and its own three directions in those coordinates (the map's right, its up, and the height out
// of its plane). A map of invented stars has one too: it is what "coreward" means there, and it lets the
// map be turned and re-centred like any other. A new map is seen from above the galactic plane with the
// galactic centre at the top and the Sun (or its own home star) at the centre.
//
// Re-centring and turning (a reframe) moves every star by p' = R·(p − c): c is the new centre in the
// map's present light-years, R the turn (its rows are the new directions in the present ones). What is
// drawn on the map itself (places, regions, handles, treaty lines, areas drawn by hand) lies in its
// plane and moves with it: it is turned with the plane and laid onto the new one, which for a tilt
// shortens it along the tilt. That map of the plane keeps straight lines straight and never turns the
// map over, because a tilt is kept below 80 degrees.

export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

export interface StarMapFrame {
  /** The map's centre in galactic light-years from the Sun. */
  centre: Vec3;
  /** The map's right, up and height directions, each a unit vector in galactic coordinates. */
  axes: Mat3;
}

/** Seen from above the galactic plane with the galactic centre at the top (galactic longitude runs anticlockwise). */
export const GALACTIC_AXES: Mat3 = [[0, -1, 0], [1, 0, 0], [0, 0, 1]];
export const DEFAULT_FRAME: StarMapFrame = { centre: [0, 0, 0], axes: GALACTIC_AXES };
export const IDENTITY: Mat3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** The steepest tilt a reframe may give the map's plane (degrees): beyond it what is drawn on the map would be squashed to a line. */
export const MAX_TILT_DEG = 80;

const RAD = Math.PI / 180;
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const unit = (a: Vec3): Vec3 => scale(a, 1 / (Math.hypot(...a) || 1));

export function mul(a: Mat3, b: Mat3): Mat3 {
  const col = (j: number): Vec3 => [b[0][j], b[1][j], b[2][j]];
  return a.map((row) => [dot(row, col(0)), dot(row, col(1)), dot(row, col(2))]) as Mat3;
}
export function transpose(m: Mat3): Mat3 {
  return [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];
}
export function apply(m: Mat3, v: Vec3): Vec3 {
  return [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
}

/** Rows that are unit vectors at right angles to each other, in a right-handed order (a turn, not a mirror). */
export function isRotation(m: unknown, tol = 1e-6): m is Mat3 {
  if (!Array.isArray(m) || m.length !== 3 || !m.every((r) => Array.isArray(r) && r.length === 3 && r.every((x) => typeof x === 'number' && Number.isFinite(x)))) return false;
  const r = m as Mat3;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (Math.abs(dot(r[i], r[j]) - (i === j ? 1 : 0)) > tol) return false;
  return dot(cross(r[0], r[1]), r[2]) > 0;
}

/** Rounded so that the settings stay short; a turn rounded this way is still a turn to within a millionth. */
const round = (x: number, d = 1e9): number => Math.round(x * d) / d || 0;

/** A frame from stored settings (missing or damaged: the default). */
export function frameFrom(v: unknown): StarMapFrame {
  const f = v as Partial<StarMapFrame> | null | undefined;
  if (!f || typeof f !== 'object') return DEFAULT_FRAME;
  const c = f.centre;
  const centre: Vec3 = Array.isArray(c) && c.length === 3 && c.every((x) => typeof x === 'number' && Number.isFinite(x)) ? [c[0], c[1], c[2]] : [0, 0, 0];
  return { centre, axes: isRotation(f.axes, 1e-5) ? orthonormal(f.axes) : GALACTIC_AXES };
}

/** The same turn with its rows made exactly at right angles again (rounding wears them down a little each time). */
export function orthonormal(m: Mat3): Mat3 {
  const x = unit(m[0]);
  const z = unit(cross(x, m[1]));
  const y = cross(z, x);
  // No negative zeros: a frame compares equal to the same frame written by hand.
  return [x, y, z].map((r) => r.map((v) => v || 0)) as Mat3;
}

/** A frame as it is stored. */
export function frameJSON(f: StarMapFrame): StarMapFrame {
  const a = orthonormal(f.axes);
  return { centre: f.centre.map((x) => round(x, 1e6)) as Vec3, axes: a.map((r) => r.map((x) => round(x)) as Vec3) as Mat3 };
}

export function isDefaultFrame(f: StarMapFrame): boolean {
  return Math.hypot(...f.centre) < 1e-6 && isGalacticOrientation(f);
}

/** The map is seen from above the galactic plane with the galactic centre at its top. */
export function isGalacticOrientation(f: StarMapFrame): boolean {
  return f.axes.every((r, i) => r.every((x, j) => Math.abs(x - GALACTIC_AXES[i][j]) < 1e-6));
}

/** Where a galactic position (light-years from the Sun) lies on the map: [right, up, height]. */
export function frameGalacticToMap(f: StarMapFrame, g: Vec3): Vec3 {
  return apply(f.axes, [g[0] - f.centre[0], g[1] - f.centre[1], g[2] - f.centre[2]]);
}

/** The galactic position (light-years from the Sun) of a place on the map. */
export function frameMapToGalactic(f: StarMapFrame, p: Vec3): Vec3 {
  const g = apply(transpose(f.axes), p);
  return [g[0] + f.centre[0], g[1] + f.centre[1], g[2] + f.centre[2]];
}

/**
 * The way to the galactic centre on the map, as a unit vector [right, up] (for an invented map:
 * "coreward"). The galactic centre is so far away that it is the same from every star. Null when it
 * lies straight above or below the map.
 */
export function corewardOnMap(f: StarMapFrame): [number, number] | null {
  const x = f.axes[0][0], y = f.axes[1][0];
  const l = Math.hypot(x, y);
  return l < 0.02 ? null : [x / l, y / l];
}

// ---------------------------------------------------------------- reframes

/** A change of centre and turn, in the map's present light-years. */
export interface Reframe {
  /** The new centre, in the map's present light-years (with its height). */
  centre: Vec3;
  /** The turn: its rows are the new right, up and height in the present ones. */
  rotation: Mat3;
}

export const NO_REFRAME: Reframe = { centre: [0, 0, 0], rotation: IDENTITY };

export function isNoReframe(r: Reframe): boolean {
  return Math.hypot(...r.centre) < 1e-9 && r.rotation.every((row, i) => row.every((x, j) => Math.abs(x - IDENTITY[i][j]) < 1e-12));
}

/** Where a star goes: p' = R·(p − c). */
export function reframePoint(r: Reframe, p: Vec3): Vec3 {
  return apply(r.rotation, [p[0] - r.centre[0], p[1] - r.centre[1], p[2] - r.centre[2]]);
}

/** Where something drawn on the map's plane goes: turned with the plane and laid onto the new one. */
export function reframeFlat(r: Reframe, x: number, y: number): [number, number] {
  const R = r.rotation, dx = x - r.centre[0], dy = y - r.centre[1];
  return [R[0][0] * dx + R[0][1] * dy, R[1][0] * dx + R[1][1] * dy];
}

/** How much a turn of the map's plane turns things drawn on it (degrees, anticlockwise), for text and symbols that have a turn of their own. */
export function reframeTurnDeg(r: Reframe): number {
  const [x, y] = [r.rotation[0][0], r.rotation[1][0]];
  return Math.atan2(y, x) / RAD;
}

/** How steeply a reframe tilts the map's plane (degrees). */
export function reframeTiltDeg(r: Reframe): number {
  return Math.acos(Math.max(-1, Math.min(1, r.rotation[2][2]))) / RAD;
}

/** The frame after a reframe. */
export function reframeFrame(f: StarMapFrame, r: Reframe): StarMapFrame {
  return { centre: frameMapToGalactic(f, r.centre), axes: orthonormal(mul(r.rotation, f.axes)) };
}

/** Turn the map in its plane by `turn` degrees (anticlockwise as seen), then tip its top towards the viewer by `tipUp` and its right side by `tipRight`. */
export function freeTurn(turn: number, tipUp: number, tipRight: number): Mat3 {
  const t = turn * RAD, a = tipUp * RAD, b = tipRight * RAD;
  // Rotations of the stars (active): about the height, about the map's right, about its up.
  const Rz: Mat3 = [[Math.cos(t), -Math.sin(t), 0], [Math.sin(t), Math.cos(t), 0], [0, 0, 1]];
  const Rx: Mat3 = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
  const Ry: Mat3 = [[Math.cos(b), 0, -Math.sin(b)], [0, 1, 0], [Math.sin(b), 0, Math.cos(b)]];
  return mul(Ry, mul(Rx, Rz));
}

/**
 * The turn that lays a plane through the map's centre flat: `normal` (in the map's present
 * directions) becomes the new height. The map turns as little as possible on the way, so its top stays
 * as near to where it was as the tilt allows.
 */
export function layFlat(normal: Vec3): Mat3 {
  let n = unit(normal);
  if (n[2] < 0) n = scale(n, -1);
  const z: Vec3 = [0, 0, 1];
  const axis = cross(z, n), s = Math.hypot(...axis), c = n[2];
  if (s < 1e-12) return IDENTITY;
  const k = scale(axis, 1 / s);
  // Rodrigues: Q turns z onto n about k; the stars move by the opposite turn, R = Qᵀ.
  const K: Mat3 = [[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]];
  const K2 = mul(K, K);
  const Q = IDENTITY.map((row, i) => row.map((v, j) => v + s * K[i][j] + (1 - c) * K2[i][j])) as Mat3;
  return orthonormal(transpose(Q));
}

/** The eigenvalues and eigenvectors of a symmetric 3×3 matrix (Jacobi), smallest first. */
export function symmetricEigen(m: Mat3): Array<{ value: number; vector: Vec3 }> {
  const a = m.map((r) => [...r]) as number[][];
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 50; sweep++) {
    const off = a[0][1] ** 2 + a[0][2] ** 2 + a[1][2] ** 2;
    if (off < 1e-30) break;
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]] as const) {
      if (Math.abs(a[p][q]) < 1e-300) continue;
      const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) {
        const akp = a[k][p], akq = a[k][q];
        a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq;
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p][k], aqk = a[q][k];
        a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk;
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[k][p], vkq = v[k][q];
        v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq;
      }
    }
  }
  return [0, 1, 2].map((i) => ({ value: a[i][i], vector: [v[0][i], v[1][i], v[2][i]] as Vec3 })).sort((x, y) => x.value - y.value);
}

/**
 * The plane through the map's centre that runs closest to the given points (each relative to the
 * new centre), as its normal; null when the points do not settle one (fewer than two, or all on one
 * line through the centre).
 */
export function planeNormalThrough(points: Vec3[]): Vec3 | null {
  if (points.length < 2) return null;
  const m: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of points) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i][j] += p[i] * p[j];
  const [low, mid] = symmetricEigen(m);
  // The two largest spreads must both be real: otherwise the points lie on a line and any plane through it fits.
  const total = m[0][0] + m[1][1] + m[2][2];
  if (total <= 1e-12 || mid.value - low.value < 1e-6 * total) return null;
  return unit(low.vector);
}

/** How far a set of points lies from the plane through the centre with this normal (the largest, in light-years). */
export function furthestFromPlane(points: Vec3[], normal: Vec3): number {
  return points.reduce((m, p) => Math.max(m, Math.abs(dot(p, unit(normal)))), 0);
}
