// The "natural coast brush": a throwaway prototype (nothing of the app). A pure function on a grid of heights.
// THIRD ROUND, another method (rounds before: natural-round1.mjs, natural-round2.mjs). The shore comes out of the
// relief, not out of the brush: the brush only says how much, over a wide band, and the band takes up the change.
//  - SEA: the land sinks as it is. What stands lower than the sinking goes under: valleys become arms of the sea,
//    ridges headlands, hilltops islets.
//  - LAND: hills sized to the brush are added before the shore is found, so capes and coves are the hills' own.
//
//   makeNatural({ noise, fbm })  gives  natural(h, cols, rows, cell, sea, strokeCells, R, mode, rough, seed, relief)
//
// noise, fbm: the app's own (src/domain/flat-ground.ts). h: Float32Array of metres, row by row from the top.
// cell: metres a cell. sea: the sea's level, metres. strokeCells: [[column, row], ...]. R: the brush's radius in cells.
// mode: 'sea' or 'land'. rough: 0 to 1 (the wander of the brush's edge, and how much the new hills shape the shore).
// seed: the STROKE's own. relief: metres from the map's lowest to highest land. Gives new heights; the ones given are not touched.
// natural.coverage: how much of the brush each cell had in the last call (0: nothing may have changed there).
export function makeNatural({ noise, fbm }) {
  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const S = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

  // Copied from src/domain/flat-ground.ts (not exported there): ridged noise, 0 in valleys to 1 on crests.
  function ridged(x, y, size, seed, octaves = 5) {
    let sum = 0, amp = 1, norm = 0, sz = size;
    for (let o = 0; o < octaves && sz >= 1; o++) {
      const d = (noise(x, y, sz, seed + o * 17) + noise(x, y, sz * 1.2, seed + o * 17 + 7001) - 1) * Math.SQRT2, e = Math.min(0.5, 1.5 / sz);
      const r = Math.max(0, 1 + e - Math.sqrt(d * d + e * e));
      sum += amp * r * r; norm += amp; amp *= 0.5; sz /= 2.1;
    }
    return sum / (norm || 1);
  }

  /** Distance (cells) of every cell to the stroke's line, worked out only within `reach` of it; 1e9 beyond. */
  function strokeDistance(cols, rows, pts, reach) {
    const D = new Float32Array(cols * rows).fill(1e9);
    for (let k = 0; k < Math.max(1, pts.length - 1); k++) {
      const a = pts[k], b = pts[Math.min(k + 1, pts.length - 1)], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      const c0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - reach)), c1 = Math.min(cols - 1, Math.ceil(Math.max(a[0], b[0]) + reach));
      const r0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - reach)), r1 = Math.min(rows - 1, Math.ceil(Math.max(a[1], b[1]) + reach));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const t = L2 > 0 ? clamp(((c - a[0]) * dx + (r - a[1]) * dy) / L2) : 0, d = Math.hypot(c - a[0] - dx * t, r - a[1] - dy * t);
        if (d < D[r * cols + c]) D[r * cols + c] = d;
      }
    }
    return D;
  }

  /** The stroke's corners rounded (a hand's line has none). */
  function rounded(p) {
    for (let k = 0; k < 3 && p.length > 2; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(p[p.length - 1]); p = q; }
    return p;
  }
  /** Distance of one place to the stroke (for places off the grid). */
  function away(x, y, pts) {
    let m = 1e9;
    for (let k = 0; k < Math.max(1, pts.length - 1); k++) { const a = pts[k], b = pts[Math.min(k + 1, pts.length - 1)], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 > 0 ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / L2) : 0; m = Math.min(m, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t)); }
    return m;
  }

  function natural(h, cols, rows, cell, sea, strokeCells, R, mode, rough, seed, relief) {
    const out = new Float32Array(h), C = new Float32Array(cols * rows), pts = rounded(strokeCells);
    // 0. Coverage. Each cell is moved by a wander sized to the brush before its distance to the stroke is asked:
    // whole in the inner tenth (sea: three tenths) of the brush, nothing beyond 1.9 (sea: 2.5) brushes and the wander.
    const inner = (mode === 'sea' ? 0.3 : 0.1) * R, outer = (mode === 'sea' ? 2.5 : 1.9) * R;
    const D = strokeDistance(cols, rows, pts, outer + 3), amp = rough * (mode === 'sea' ? 0.9 : 1.5) * R * 1.875; // (1.875: fbm is divided by the sum of its octaves)
    const reach = outer + amp * 1.42;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const c0 = Math.max(0, Math.floor(x0 - reach)), c1 = Math.min(cols - 1, Math.ceil(x1 + reach)), r0 = Math.max(0, Math.floor(y0 - reach)), r1 = Math.min(rows - 1, Math.ceil(y1 + reach));
    let top = 0;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const x = c + amp * fbm(c, r, 2.2 * R, seed + 301, 4), y = r + amp * fbm(c, r, 2.2 * R, seed + 302, 4);
      let d;
      if (x < 0 || y < 0 || x >= cols - 1 || y >= rows - 1) d = away(x, y, pts);
      else { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, q = j * cols + i; d = (D[q] * (1 - u) + D[q + 1] * u) * (1 - v) + (D[q + cols] * (1 - u) + D[q + cols + 1] * u) * v; }
      const k = r * cols + c;
      C[k] = 1 - S((d - inner) / (outer - inner));
      if (d <= 0.5 * R && h[k] - sea > top) top = h[k] - sea;
    }
    natural.coverage = C;
    if (mode === 'sea') {
      // 1. The sea rises here: every cell sinks by the same measure of its coverage; the drowned relief stays whole.
      const sink = top + 0.1 * relief, deepest = 0.25 * relief;
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const k = r * cols + c;
        if (C[k] <= 0) continue;
        let v = h[k] - sea - sink * C[k];
        // Under water the depth runs flat far down (slope 1 at the shore: no wall, no ditch); old sea never gets shallower.
        if (v < 0) { v = -deepest * (1 - Math.exp(v / deepest)); if (h[k] < sea) v = Math.min(v, h[k] - sea); }
        out[k] = sea + v;
      }
      return out;
    }
    // 2. The land rises here. How high: by the land near by, and by the brush.
    const near = [], far = 4 * R, step = Math.max(1, Math.round(R / 8));
    for (let r = Math.max(0, Math.floor(y0 - far)); r <= Math.min(rows - 1, y1 + far); r += step) for (let c = Math.max(0, Math.floor(x0 - far)); c <= Math.min(cols - 1, x1 + far); c += step) if (h[r * cols + c] > sea && away(c, r, pts) <= far) near.push(h[r * cols + c] - sea);
    near.sort((a, b) => a - b);
    const byBrush = 0.05 * 2 * R * cell, H = near.length ? Math.min(Math.max(0.5 * near[near.length >> 1], 0.16 * relief), byBrush) : byBrush;
    const k = 0.4 + 0.8 * rough, big = 1.8 * R;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * cols + c, cov = C[i];
      if (cov <= 0) continue;
      const bx = c + fbm(c, r, big * 0.5, seed + 91, 3) * big * 0.18, by = r + fbm(c, r, big * 0.5, seed + 92, 3) * big * 0.18;
      const N = 0.3 * (0.5 + 0.5 * fbm(c, r, big, seed, 5)) + 0.7 * ridged(bx, by, 1.6 * R, seed + 5, 4);
      // The relief is in before the shore is found: the shore is where T passes the sea.
      const a = h[i] - sea, T = H * (2.2 * cov - 1 + k * (N - 0.5)), s = 0.08 * H;
      // A smooth maximum (a fillet where new meets old), without the "- s / 2" (that would lower all the untouched sea),
      // brought in over the brush's outermost fifth: there T may stand above a deep old floor and would end in a step.
      const v = 0.5 * (a + T + Math.sqrt((a - T) * (a - T) + s * s));
      out[i] = sea + a + (v - a) * S(cov / 0.2);
    }
    return out;
  }
  return natural;
}
