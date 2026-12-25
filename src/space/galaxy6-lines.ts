// Look 6 of the galaxies (D3009; its file of its own since D3023): what lies along a line, on the cells of a map: for every
// cell near a line its nearest place on it and how far off it lies. The foundation's arms, lanes and rings are laid by it
// (galaxy6-foundation.ts, galaxy6-rings.ts).

export const smooth = (x: number): number => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); };
/** Cells a side of the blocks a line is looked for in: some 0.6 units (fewer cells make no quicker blocks). */
const blockOf = (N: number): number => Math.max(Math.min(N / 64, 16), 4);
/** Cells a side of a square of numbers. */
export const sideOf = (a: ArrayLike<number>): number => Math.round(Math.sqrt(a.length));
/** Places of the cells (as they are, or pushed about), and for each block of cells the middle and half the breadth of its places. */
export interface Places { x: Float32Array; y: Float32Array; box: Float32Array }
export function placesOf(x: Float32Array, y: Float32Array): Places {
  const N = sideOf(x), BLOCK = blockOf(N), B = N / BLOCK, box = new Float32Array(B * B * 3);
  for (let b = 0; b < B * B; b++) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const j0 = Math.floor(b / B) * BLOCK, i0 = (b % B) * BLOCK;
    for (let j = j0; j < j0 + BLOCK; j++) for (let i = i0; i < i0 + BLOCK; i++) { const c = j * N + i, u = x[c], v = y[c]; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    box[b * 3] = (x0 + x1) / 2; box[b * 3 + 1] = (y0 + y1) / 2; box[b * 3 + 2] = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2) / 2;
  }
  return { x, y, box };
}
/** For every cell nearer than `reach` to a line: the point of the line before the nearest place on it, how far on from that (0 to 1), and how far off the cell lies. */
export function nearLine(px: ArrayLike<number>, py: ArrayLike<number>, n: number, reach: number, p: Places, each: (cell: number, i: number, t: number, d: number) => void): void {
  const N = sideOf(p.x), BLOCK = blockOf(N), B = N / BLOCK, few = new Int32Array(n);
  let step = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { const x = px[i], y = py[i]; if (i) { const u = x - px[i - 1], v = y - py[i - 1]; step = Math.max(step, Math.sqrt(u * u + v * v)); } if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  for (let b = 0; b < B * B; b++) {
    const cx = p.box[b * 3], cy = p.box[b * 3 + 1], h = p.box[b * 3 + 2], room = reach + h; let least = 1e9, m = 0;
    if (cx < x0 - room || cx > x1 + room || cy < y0 - room || cy > y1 + room) continue;
    for (let i = 0; i < n; i++) { const u = px[i] - cx, v = py[i] - cy, q = u * u + v * v; if (q < least) least = q; }
    least = Math.sqrt(least); if (least > reach + h + step) continue;
    const far = (least + 2 * h + step) ** 2; for (let i = 0; i < n; i++) { const u = px[i] - cx, v = py[i] - cy; if (u * u + v * v <= far) few[m++] = i; }
    const j0 = Math.floor(b / B) * BLOCK, i0 = (b % B) * BLOCK;
    for (let j = j0; j < j0 + BLOCK; j++) for (let e = i0; e < i0 + BLOCK; e++) {
      const c = j * N + e, x = p.x[c], y = p.y[c]; let best = 1e9, k = 0;
      for (let q = 0; q < m; q++) { const i = few[q], u = px[i] - x, v = py[i] - y, w = u * u + v * v; if (w < best) { best = w; k = i; } }
      // (then along the two stretches that meet at the nearest point)
      let at = Math.min(k, n - 2), t = k - at;
      for (let q = k - 1; q <= k; q++) {
        if (q < 0 || q >= n - 1) continue;
        const u = px[q + 1] - px[q], v = py[q + 1] - py[q], f = Math.min(Math.max(((x - px[q]) * u + (y - py[q]) * v) / (u * u + v * v || 1), 0), 1), gx = x - px[q] - f * u, gy = y - py[q] - f * v, w = gx * gx + gy * gy;
        if (w <= best) { best = w; at = q; t = f; }
      }
      const d = Math.sqrt(best); if (d <= reach) each(c, at, t, d);
    }
  }
}
/** A line's sideways direction at each of its points (length 1): to the left of its way. */
export function sideways(x: ArrayLike<number>, y: ArrayLike<number>, n: number): [Float64Array, Float64Array] {
  const a = new Float64Array(n), b = new Float64Array(n);
  for (let i = 0; i < n; i++) { const p = Math.max(i - 1, 0), q = Math.min(i + 1, n - 1), u = x[q] - x[p], v = y[q] - y[p], l = Math.hypot(u, v) || 1; a[i] = -v / l; b[i] = u / l; }
  return [a, b];
}
