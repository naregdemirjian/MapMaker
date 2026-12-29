// How built a square kilometre is (D8052): a small picture of 64 × 64 cells, each saying how much of it is built over
// and how high, kept with the square when it is written, so that a city seen from far is drawn without its buildings
// being read. And its main lines, for the same picture. Pure.

/** Cells a side of a square kilometre; a cell's side, metres. */
export const BUILT_N = 64;
export const BUILT_CELL = 1000 / BUILT_N;
/** How much a building counts by its height: a low house half, a tower of 190 m or more whole. */
export const builtWeight = (h: number): number => 0.5 + 0.5 * Math.max(0, Math.min(1, Math.log2(Math.max(h, 6) / 6) / 5));
/** A height to weigh a building by when none is kept with it: by its footprint alone (m²). */
export const builtHeight = (props: Record<string, unknown>, area: number): number => {
  const h = props.height, f = props.floors;
  if (typeof h === 'number' && h > 0) return h;
  if (typeof f === 'number' && f > 0) return f * 3;
  return area > 900 ? 16 : area > 300 ? 12 : 7;
};

/**
 * Lay a building over the cells of a square: its box within the square (metres from the square's south-west corner)
 * and its true area, shared out over the cells the box covers. What reaches over the square's edge counts at the edge.
 */
export function layBuilt(v: Float32Array, x0: number, y0: number, x1: number, y1: number, area: number, weight: number): void {
  const w = Math.max(0.1, x1 - x0), h = Math.max(0.1, y1 - y0), share = (Math.min(area, w * h) / (w * h)) * weight / (BUILT_CELL * BUILT_CELL);
  const at = (c: number) => Math.max(0, Math.min(BUILT_N - 1, c));
  const c0 = Math.floor(x0 / BUILT_CELL), c1 = Math.floor((x0 + w) / BUILT_CELL), r0 = Math.floor(y0 / BUILT_CELL), r1 = Math.floor((y0 + h) / BUILT_CELL);
  for (let r = r0; r <= r1; r++) {
    const dy = Math.min(y0 + h, (r + 1) * BUILT_CELL) - Math.max(y0, r * BUILT_CELL);
    if (!(dy > 0)) continue;
    for (let c = c0; c <= c1; c++) {
      const dx = Math.min(x0 + w, (c + 1) * BUILT_CELL) - Math.max(x0, c * BUILT_CELL);
      if (dx > 0) v[at(r) * BUILT_N + at(c)] += dx * dy * share;
    }
  }
}

/** The picture as a short text: 16 steps, two cells to a byte ('' for nothing built). */
export function packBuilt(v: Float32Array): string {
  const n = v.length >> 1, b = new Uint8Array(n);
  let any = false;
  const step = (x: number) => (x > 0 ? Math.max(1, Math.min(15, Math.round(x * 15))) : 0);
  for (let i = 0; i < n; i++) { b[i] = (step(v[2 * i]) << 4) | step(v[2 * i + 1]); if (b[i]) any = true; }
  if (!any) return '';
  let s = '';
  for (let i = 0; i < n; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096));
  return btoa(s);
}
/** The picture from its text: each cell 0 to 15 (null: not one). */
export function unpackBuilt(s: string): Uint8Array | null {
  const out = new Uint8Array(BUILT_N * BUILT_N);
  if (!s) return out;
  let t: string;
  try { t = atob(s); } catch { return null; }
  if (t.length * 2 !== out.length) return null;
  for (let i = 0; i < t.length; i++) { const b = t.charCodeAt(i); out[2 * i] = b >> 4; out[2 * i + 1] = b & 15; }
  return out;
}

/** Lines never kept for the far picture: the small ones. Any other (main roads, railways, kinds of the user's) is. */
const SMALL = new Set(['street', 'lane', 'track', 'path', 'wall', 'hedge', 'trees']);
export const farLine = (cls: unknown): boolean => !SMALL.has(String(cls ?? ''));
