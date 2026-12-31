// Land from the real Earth (Map Studio, D4040): values laid evenly over a ball (the six faces of the cube, as the
// relief's cells are, ../detail/cube.ts), read at any direction and smoothed over a distance on the ground. With these a
// planet and the Earth are described alike: how much of a place is land, how high it lies, how rough it is.
import { faceDir, faceOf, faceAB, cellA, cellB, type V3 } from '../detail/cube.ts';

/** One value to each cell of the cube's six faces (`N` × `N` cells a face, row by row, face by face). */
export interface BallField { N: number; data: Float32Array }

const dirsKept = new Map<number, { dirs: Float32Array; area: Float32Array }>();
/** The direction of every cell's middle (three numbers a cell), and each cell's share of the ball (their sum is 1). */
export function ballCells(N: number): { dirs: Float32Array; area: Float32Array } {
  const kept = dirsKept.get(N);
  if (kept) return kept;
  const dirs = new Float32Array(18 * N * N), area = new Float32Array(6 * N * N), p: V3 = [0, 0, 0];
  let sum = 0;
  for (let f = 0, k = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const a = cellA(i, N), b = cellB(j, N), U = Math.tan((Math.PI / 4) * a), V = Math.tan((Math.PI / 4) * b);
    faceDir(f, a, b, p);
    dirs[3 * k] = p[0]; dirs[3 * k + 1] = p[1]; dirs[3 * k + 2] = p[2];
    area[k] = ((1 + U * U) * (1 + V * V)) / Math.pow(1 + U * U + V * V, 1.5);
    sum += area[k];
  }
  for (let k = 0; k < area.length; k++) area[k] /= sum;
  const made = { dirs, area };
  dirsKept.set(N, made);
  return made;
}

/** The cell that holds a direction. */
export function ballCell(N: number, p: ArrayLike<number>): number {
  const f = faceOf(p);
  faceAB(f, p, ab);
  const i = Math.max(0, Math.min(N - 1, Math.floor(((ab[0] + 1) / 2) * N))), j = Math.max(0, Math.min(N - 1, Math.floor(((1 - ab[1]) / 2) * N)));
  return (f * N + j) * N + i;
}

const ab: [number, number] = [0, 0];
/** Several fields of one size read at a direction (bilinear between the cells of its face). */
export function ballRead(N: number, fields: ArrayLike<number>[], p: ArrayLike<number>, out: Float32Array | Float64Array | number[], o = 0): void {
  const f = faceOf(p);
  faceAB(f, p, ab);
  const x = Math.max(0, Math.min(N - 1.001, ((ab[0] + 1) / 2) * N - 0.5)), y = Math.max(0, Math.min(N - 1.001, ((1 - ab[1]) / 2) * N - 0.5));
  const i = Math.floor(x), j = Math.floor(y), tx = x - i, ty = y - j, k = (f * N + j) * N + i;
  const a = (1 - tx) * (1 - ty), b = tx * (1 - ty), c = (1 - tx) * ty, d = tx * ty;
  for (let q = 0; q < fields.length; q++) { const g = fields[q]; out[o + q] = g[k] * a + g[k + 1] * b + g[k + N] * c + g[k + N + 1] * d; }
}

/** Cells along a side of the blocks the smoothing goes by. */
const BLOCK = 8;
/**
 * Fields smoothed over the ball: each cell the mean of those around it, weighed by a bell of `sigma` (radians) and by
 * `weight` (one to a cell; none: all alike). Where nothing of any weight is near, 0. `N` a multiple of 8.
 */
export function smoothOnBall(N: number, fields: ArrayLike<number>[], sigma: number, weight: ArrayLike<number> | null = null): { fields: Float32Array[]; weight: Float32Array } {
  const { dirs, area } = ballCells(N), n = 6 * N * N, K = fields.length, B = N / BLOCK, blocks = 6 * B * B;
  const out = fields.map(() => new Float32Array(n)), sums = new Float32Array(n);
  // Every block's middle, and how far its cells reach from it.
  const mid = new Float32Array(3 * blocks), reach = new Float32Array(blocks), cells = new Int32Array(blocks * BLOCK * BLOCK);
  for (let f = 0, b = 0; f < 6; f++) for (let y = 0; y < B; y++) for (let x = 0; x < B; x++, b++) {
    let sx = 0, sy = 0, sz = 0;
    for (let q = 0; q < BLOCK * BLOCK; q++) { const k = (f * N + y * BLOCK + (q >> 3)) * N + x * BLOCK + (q & 7); cells[b * 64 + q] = k; sx += dirs[3 * k]; sy += dirs[3 * k + 1]; sz += dirs[3 * k + 2]; }
    const l = Math.hypot(sx, sy, sz);
    mid[3 * b] = sx / l; mid[3 * b + 1] = sy / l; mid[3 * b + 2] = sz / l;
    let least = 1;
    for (let q = 0; q < 64; q++) { const k = cells[b * 64 + q]; least = Math.min(least, (dirs[3 * k] * sx + dirs[3 * k + 1] * sy + dirs[3 * k + 2] * sz) / l); }
    reach[b] = Math.acos(Math.max(-1, least));
  }
  // The bell by 1 − cos of the angle, looked up; nothing past three sigmas.
  const far = 3 * sigma, end = 1 - Math.cos(Math.min(Math.PI, far)), STEPS = 2048, bell = new Float32Array(STEPS + 2);
  for (let s = 0; s <= STEPS; s++) bell[s] = Math.exp(-((s / STEPS) * end) / (sigma * sigma));
  const scale = STEPS / end, sum = new Float64Array(K);
  // The sources' own numbers side by side (each cell's place, weight and weighed values), read one after another.
  const w = new Float32Array(n);
  for (let k = 0; k < n; k++) w[k] = area[k] * (weight ? weight[k] : 1);
  const near = new Int32Array(blocks);
  for (let b = 0; b < blocks; b++) {
    let m = 0;
    for (let c = 0; c < blocks; c++) {
      const dot = mid[3 * b] * mid[3 * c] + mid[3 * b + 1] * mid[3 * c + 1] + mid[3 * b + 2] * mid[3 * c + 2];
      if (dot >= Math.cos(Math.min(Math.PI, far + reach[b] + reach[c]))) near[m++] = c;
    }
    for (let q = 0; q < 64; q++) {
      const k = cells[b * 64 + q], px = dirs[3 * k], py = dirs[3 * k + 1], pz = dirs[3 * k + 2];
      let ws = 0;
      sum.fill(0);
      for (let r = 0; r < m; r++) for (let o = near[r] * 64, e = o + 64; o < e; o++) {
        const c = cells[o], wc = w[c];
        if (wc === 0) continue;
        const u = 1 - (px * dirs[3 * c] + py * dirs[3 * c + 1] + pz * dirs[3 * c + 2]);
        if (u >= end) continue;
        const g = bell[(u * scale + 0.5) | 0] * wc;
        ws += g;
        for (let v = 0; v < K; v++) sum[v] += g * fields[v][c];
      }
      sums[k] = ws;
      if (ws > 0) for (let v = 0; v < K; v++) out[v][k] = sum[v] / ws;
    }
  }
  return { fields: out, weight: sums };
}

/**
 * Values on a cube's faces laid straight (not by equal angles, as the relief's cells are): read at a direction without
 * any angle worked out, for what is read millions of times. `N` × `N` a face; 0 to N along each side.
 */
export interface CubeMap { N: number; data: Float32Array }
export function cubeMapOf(N: number, value: (x: number, y: number, z: number) => number): CubeMap {
  const data = new Float32Array(6 * N * N);
  for (let f = 0, k = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const u = (2 * (i + 0.5)) / N - 1, v = (2 * (j + 0.5)) / N - 1, l = 1 / Math.sqrt(1 + u * u + v * v), s = f & 1 ? -l : l;
    data[k] = f < 2 ? value(s, u * l, v * l) : f < 4 ? value(u * l, s, v * l) : value(u * l, v * l, s);
  }
  return { N, data };
}
/** The value of the cell that holds a direction (of any length). */
export function cubeMapAt(m: CubeMap, x: number, y: number, z: number): number {
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, az = z < 0 ? -z : z, N = m.N, h = N / 2;
  let f: number, u: number, v: number;
  if (ax >= ay && ax >= az) { f = x < 0 ? 1 : 0; u = y / ax; v = z / ax; } else if (ay >= az) { f = y < 0 ? 3 : 2; u = x / ay; v = z / ay; } else { f = z < 0 ? 5 : 4; u = x / az; v = y / az; }
  let i = ((u + 1) * h) | 0, j = ((v + 1) * h) | 0;
  if (i >= N) i = N - 1;
  if (j >= N) j = N - 1;
  return m.data[(f * N + j) * N + i];
}
