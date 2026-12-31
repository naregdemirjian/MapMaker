// Land from the real Earth (Map Studio, D4040): the line along which a new piece is cut against what lies there already:
// the cheapest of all lines through their overlap, where crossing a cell costs as much as the two differ there (the
// least cut through a grid of cells, found by filling it with as much flow as it takes: Dinic's way).

/** What a cell must be: the new piece's, what was there before, either (the line decides), or no part of it. */
export const NEW = 1, OLD = 2, FREE = 0, NONE = 3;
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];

/**
 * Which cells the new piece takes (1; else 0) on an `n` × `n` grid: `must` says what each must be, `cost` how much a line
 * through it costs (0 or more). `total`: the line's cost.
 */
export function cheapestCut(n: number, must: Uint8Array, cost: Float32Array): { mine: Uint8Array; total: number } {
  const N = n * n, cap = Array.from({ length: 8 }, () => new Int32Array(N)), step = DX.map((x, d) => x + DY[d] * n), SCALE = 256;
  let any = false;
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) {
    if (must[k] === NONE) continue;
    if (must[k] === NEW) any = true;
    for (let d = 0; d < 8; d++) {
      const u = x + DX[d], v = y + DY[d];
      if (u < 0 || v < 0 || u >= n || v >= n || must[k + step[d]] === NONE) continue;
      // (Eight neighbours weighed so that a line costs about the same whichever way it runs.)
      cap[d][k] = Math.min(1e8, Math.round(SCALE * (d & 1 ? 0.2 : 0.4) * (cost[k] + cost[k + step[d]] + 0.02)));
    }
  }
  const mine = new Uint8Array(N);
  if (!any) return { mine, total: 0 };
  const level = new Int32Array(N), queue = new Int32Array(N), turn = new Uint8Array(N), via = new Uint8Array(N), path = new Int32Array(N);
  let flow = 0;
  for (;;) {
    // How far each cell is from the new piece's own, by links with room left.
    level.fill(-1);
    let head = 0, tail = 0, found = false;
    for (let k = 0; k < N; k++) if (must[k] === NEW) { level[k] = 0; queue[tail++] = k; }
    const starts = tail;
    while (head < tail) {
      const k = queue[head++];
      if (must[k] === OLD) { found = true; continue; }
      for (let d = 0; d < 8; d++) if (cap[d][k] > 0) { const m = k + step[d]; if (level[m] < 0) { level[m] = level[k] + 1; queue[tail++] = m; } }
    }
    if (!found) break;
    turn.fill(0);
    // As much as goes along the shortest ways, until none is left.
    for (let s = 0; s < starts; s++) {
      const from = queue[s];
      let at = from, len = 0;
      for (;;) {
        if (must[at] === OLD) {
          let push = 0x7fffffff;
          for (let q = 0; q < len; q++) push = Math.min(push, cap[via[q]][path[q]]);
          let back = 0;
          for (let q = len - 1; q >= 0; q--) { const k = path[q], d = via[q]; cap[d][k] -= push; cap[(d + 4) & 7][k + step[d]] += push; if (cap[d][k] === 0) back = q; }
          flow += push;
          len = back; at = path[back];
          continue;
        }
        let went = false;
        while (turn[at] < 8) {
          const d = turn[at];
          if (cap[d][at] > 0 && level[at + step[d]] === level[at] + 1) { path[len] = at; via[len++] = d; at += step[d]; went = true; break; }
          turn[at]++;
        }
        if (went) continue;
        if (len === 0) break;
        level[at] = -2;
        at = path[--len]; turn[at]++;
      }
    }
  }
  // The new piece's: every cell still reached from it.
  for (let k = 0; k < N; k++) if (level[k] >= 0 && must[k] !== OLD) mine[k] = 1;
  return { mine, total: flow / SCALE };
}

/** A grid (`n` × `n`) smoothed by a bell of `sigma` cells (its rim held beyond it), `off`: cells that count for nothing. */
export function bell(g: Float32Array, n: number, sigma: number, tmp = new Float32Array(n * n)): Float32Array {
  const r = Math.max(1, Math.ceil(3 * sigma)), w = new Float32Array(2 * r + 1);
  let s = 0;
  for (let q = -r; q <= r; q++) s += w[q + r] = Math.exp(-(q * q) / (2 * sigma * sigma));
  for (let q = 0; q < w.length; q++) w[q] /= s;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (let q = -r; q <= r; q++) { const u = x + q; v += w[q + r] * g[y * n + (u < 0 ? 0 : u >= n ? n - 1 : u)]; } tmp[y * n + x] = v; }
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let q = -r; q <= r; q++) { const u = y + q, o = (u < 0 ? 0 : u >= n ? n - 1 : u) * n, k = y * n, wq = w[q + r]; for (let x = 0; x < n; x++) out[k + x] += wq * tmp[o + x]; }
  return out;
}
