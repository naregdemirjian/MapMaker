// Step 1's measures (D4040; the plan's page 13), of a square of heights in metres (`n` × `n` cells of `km`): the trials'
// (kit/dress2.py, kit/rivers.py) in the app's language.

/** Blobs of cells for which `is` holds, joined across their sides: each cell's blob (0: none), each blob's size, and whether it touches the square's edge. */
function blobs(n: number, is: (k: number) => boolean): { of: Int32Array; size: number[]; edge: boolean[] } {
  const of = new Int32Array(n * n), size = [0], edge = [false], stack = new Int32Array(n * n);
  for (let s = 0; s < n * n; s++) {
    if (of[s] || !is(s)) continue;
    const id = size.length;
    let top = 0, count = 0, out = false;
    stack[top++] = s; of[s] = id;
    while (top) {
      const k = stack[--top], x = k % n, y = (k - x) / n;
      count++;
      if (!x || !y || x === n - 1 || y === n - 1) out = true;
      if (x && !of[k - 1] && is(k - 1)) { of[k - 1] = id; stack[top++] = k - 1; }
      if (x < n - 1 && !of[k + 1] && is(k + 1)) { of[k + 1] = id; stack[top++] = k + 1; }
      if (y && !of[k - n] && is(k - n)) { of[k - n] = id; stack[top++] = k - n; }
      if (y < n - 1 && !of[k + n] && is(k + n)) { of[k + n] = id; stack[top++] = k + n; }
    }
    size.push(count); edge.push(out);
  }
  return { of, size, edge };
}
export const landShare = (h: Float32Array): number => { let s = 0; for (const v of h) if (v > 0) s++; return s / h.length; };
/** The coast's length (km): the cells' sides between land and sea. */
export function coastKm(h: Float32Array, n: number, km: number): number {
  let s = 0;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const l = h[k] > 0; if (i < n - 1 && l !== h[k + 1] > 0) s++; if (j < n - 1 && l !== h[k + n] > 0) s++; }
  return s * km;
}
/** Islands: lands of less than 40,000 square kilometres. */
export function islands(h: Float32Array, n: number, km: number): number { return blobs(n, (k) => h[k] > 0).size.filter((s, i) => i > 0 && s * km * km < 40_000).length; }
/** Small water below the sea's level shut in by land (under 3,000 square kilometres each): how many, and their share of the land (per cent). */
export function pools(h: Float32Array, n: number, km: number): [number, number] {
  const b = blobs(n, (k) => h[k] <= 0), shut = b.size.map((s, i) => (i > 0 && !b.edge[i] && s * km * km <= 3000 ? s : 0)), land = Math.max(1, landShare(h) * n * n);
  return [shut.filter((s) => s > 0).length, (100 * shut.reduce((a, c) => a + c, 0)) / land];
}
/** The land's slopes (degrees), all of them, to be put together from several squares. */
export function slopesOf(h: Float32Array, n: number, km: number): Float32Array {
  const out = new Float32Array(n * n);
  let c = 0;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    if (!(h[k] > 0)) continue;
    const a = i ? k - 1 : k, b = i < n - 1 ? k + 1 : k, u = j ? k - n : k, d = j < n - 1 ? k + n : k;
    out[c++] = (Math.atan(Math.hypot((h[b] - h[a]) / (b - a), (h[d] - h[u]) / ((d - u) / n)) / (km * 1000)) * 180) / Math.PI;
  }
  return out.slice(0, c);
}
/** The middle of some values, and what a tenth of them is over. */
export function middleAndTenth(v: Float32Array): [number, number] { const s = Float32Array.from(v).sort(); return s.length ? [s[Math.floor(0.5 * (s.length - 1))], s[Math.floor(0.9 * (s.length - 1))]] : [0, 0]; }
/**
 * Valleys with no way out: the share of the land (per cent) that lies more than 10 m below the lowest way out of its hollow
 * (the hollows filled lowest first, from the sea and the square's edge).
 */
export function hollows(h: Float32Array, n: number): number {
  const N = n * n, z = new Float32Array(N), done = new Uint8Array(N), heap = new Int32Array(N + 1);
  let size = 0;
  const push = (k: number) => { let i = ++size; while (i > 1 && z[heap[i >> 1]] > z[k]) { heap[i] = heap[i >> 1]; i >>= 1; } heap[i] = k; };
  const pop = (): number => { const top = heap[1], last = heap[size--]; let i = 1; for (;;) { let c = 2 * i; if (c > size) break; if (c < size && z[heap[c + 1]] < z[heap[c]]) c++; if (z[heap[c]] >= z[last]) break; heap[i] = heap[c]; i = c; } if (size) heap[i] = last; return top; };
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { z[k] = Math.max(0, h[k]); if (h[k] <= 0 || !i || !j || i === n - 1 || j === n - 1) { done[k] = 1; push(k); } }
  while (size) {
    const k = pop(), x = k % n, y = (k - x) / n;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const u = x + a, v = y + b, m = v * n + u;
      if (u < 0 || v < 0 || u >= n || v >= n || done[m]) continue;
      done[m] = 1;
      if (z[m] < z[k]) z[m] = z[k];
      push(m);
    }
  }
  let deep = 0, land = 0;
  for (let k = 0; k < N; k++) if (h[k] > 0) { land++; if (z[k] - h[k] > 10) deep++; }
  return (100 * deep) / Math.max(1, land);
}
