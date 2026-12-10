// The planet's detailed map is laid on the faces of a cube blown up onto the sphere (Stage 2 of the Planet Studio's
// overhaul, D272). Each of the six faces is a square split into tiles, four for every tile of the level above, and
// each tile into T × T cells; a cell's place on the sphere comes from its place on the face by the equal-angle
// mapping, so cells are near square everywhere (none squeezed at the poles, as a latitude-longitude grid's are).
//
// A face's coordinates (a, b) run from −1 to 1 (a eastward or to the face's right, b upward); beyond ±1 they carry on
// smoothly onto the neighbouring faces, which is how a tile's margin reaches past its face's edge.
export type V3 = [number, number, number];

/** Cells along a tile's side. */
export const T = 256;

/** Each face: its centre, its right and its up (unit vectors). The four round the equator have up to the north. */
const FACES: Array<{ c: V3; r: V3; u: V3 }> = [
  { c: [1, 0, 0], r: [0, 1, 0], u: [0, 0, 1] },
  { c: [0, 1, 0], r: [-1, 0, 0], u: [0, 0, 1] },
  { c: [-1, 0, 0], r: [0, -1, 0], u: [0, 0, 1] },
  { c: [0, -1, 0], r: [1, 0, 0], u: [0, 0, 1] },
  { c: [0, 0, 1], r: [0, 1, 0], u: [-1, 0, 0] },
  { c: [0, 0, -1], r: [0, 1, 0], u: [1, 0, 0] },
];

/** Cells along a face's side at levels 0 to 20, looked up (D370: raising 2 to a power each time was a third of the joins' time). */
const FACE_CELLS = Array.from({ length: 21 }, (_, l) => T * 2 ** l);
/** Cells along a face's side at a level (the same numbers as `T * 2 ** level`). */
export const faceCells = (level: number) => FACE_CELLS[level] ?? T * 2 ** level;

/** The unit vector of face coordinates (a, b) on face `f` (a, b may run past ±1 onto the faces around). */
export function faceDir(f: number, a: number, b: number, out: V3 = [0, 0, 0]): V3 {
  const F = FACES[f], U = Math.tan((Math.PI / 4) * a), V = Math.tan((Math.PI / 4) * b);
  const x = F.c[0] + U * F.r[0] + V * F.u[0], y = F.c[1] + U * F.r[1] + V * F.u[1], z = F.c[2] + U * F.r[2] + V * F.u[2];
  const l = Math.hypot(x, y, z);
  out[0] = x / l; out[1] = y / l; out[2] = z / l;
  return out;
}

/** The face a direction lies on (the one whose centre it is nearest). */
export function faceOf(p: ArrayLike<number>): number {
  const ax = Math.abs(p[0]), ay = Math.abs(p[1]), az = Math.abs(p[2]);
  if (ax >= ay && ax >= az) return p[0] >= 0 ? 0 : 2;
  if (ay >= az) return p[1] >= 0 ? 1 : 3;
  return p[2] >= 0 ? 4 : 5;
}

/**
 * A direction's coordinates (a, b) on face `f`, past ±1 where it lies beyond that face's edge (for directions within
 * 90° of the face's centre).
 */
export function faceAB(f: number, p: ArrayLike<number>, out: [number, number] = [0, 0]): [number, number] {
  const F = FACES[f];
  const d = p[0] * F.c[0] + p[1] * F.c[1] + p[2] * F.c[2];
  const U = (p[0] * F.r[0] + p[1] * F.r[1] + p[2] * F.r[2]) / d, V = (p[0] * F.u[0] + p[1] * F.u[1] + p[2] * F.u[2]) / d;
  out[0] = (4 / Math.PI) * Math.atan(U);
  out[1] = (4 / Math.PI) * Math.atan(V);
  return out;
}

/** Face coordinates of a cell's centre at a level, from its column `gi` and row `gj` across the whole face (row 0 at the top). */
export const cellA = (gi: number, n: number) => -1 + (2 * (gi + 0.5)) / n;
export const cellB = (gj: number, n: number) => 1 - (2 * (gj + 0.5)) / n;
/** The (fractional) column and row across a face at a level of face coordinates. */
export const colOf = (a: number, n: number) => ((a + 1) / 2) * n - 0.5;
export const rowOf = (b: number, n: number) => ((1 - b) / 2) * n - 0.5;

/** Longitude and latitude (degrees) of a direction. */
export function lonLatOf(p: ArrayLike<number>): [number, number] {
  return [(Math.atan2(p[1], p[0]) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, p[2]))) * 180) / Math.PI];
}
/** The direction of a longitude and latitude (degrees). */
export function dirOf(lon: number, lat: number, out: V3 = [0, 0, 0]): V3 {
  const lo = (lon * Math.PI) / 180, la = (lat * Math.PI) / 180;
  out[0] = Math.cos(la) * Math.cos(lo); out[1] = Math.cos(la) * Math.sin(lo); out[2] = Math.sin(la);
  return out;
}

/** A tile: its level, face and place among the face's 2^level × 2^level tiles. */
export interface TileId { level: number; face: number; x: number; y: number }
export const tileKey = (t: TileId) => `${t.level}/${t.face}/${t.x}/${t.y}`;

/** The tile of a level holding a direction. */
export function tileAt(level: number, p: ArrayLike<number>): TileId {
  const f = faceOf(p), [a, b] = faceAB(f, p), n = faceCells(level), k = 2 ** level;
  const gi = Math.max(0, Math.min(n - 1, Math.floor(colOf(a, n) + 0.5))), gj = Math.max(0, Math.min(n - 1, Math.floor(rowOf(b, n) + 0.5)));
  return { level, face: f, x: Math.min(k - 1, Math.floor(gi / T)), y: Math.min(k - 1, Math.floor(gj / T)) };
}

/** Metres across a cell at the middle of a face at a level, on a planet of `radiusKm`. */
export const cellMetres = (level: number, radiusKm: number) => ((Math.PI / 2) * radiusKm * 1000) / faceCells(level);
