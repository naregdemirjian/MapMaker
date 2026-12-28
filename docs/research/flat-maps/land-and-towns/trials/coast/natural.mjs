// The "natural coast brush": a throwaway prototype (nothing of the app). A pure function on a grid of heights.
// FOURTH ROUND (before: natural-round1.mjs to natural-round3.mjs). The shore comes out of the relief, not out of the brush.
//  - SEA: the land sinks, deep under the brush's core and a little in a wide band round it: near the bay only the
//    valley floors go under (arms), the ridges stay (headlands). Pools cut off from the sea are filled.
//  - LAND: no hills of its own, but the map's own land field, the one its start was made from, shown where the brush
//    lifts it; further from the old shore it turns into a field of the stroke's own.
//
//   makeNatural({ noise, fbm })  gives
//   natural(h, cols, rows, cell, sea, strokeCells, R, mode, rough, seed, relief, { mapSeed, recipe, base, arms })
//
// noise, fbm: the app's own (src/domain/flat-ground.ts). h: Float32Array of metres, row by row from the top.
// cell: metres a cell. sea: the sea's level, metres. strokeCells: [[column, row], ...]. R: the brush's radius in cells.
// mode: 'sea' or 'land'. rough: 0 to 1 (the wander of the brush's edge). seed: the STROKE's own. relief, mapSeed, recipe
// ('coast', 'mountains'), base: what the map's start was made with. arms: how far a bay reaches up the valleys, 0 to 1.
// Gives new heights; the ones given are not touched. natural.coverage: 0 where nothing may have changed.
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

  /** Distance (cells) of every cell to the nearest one where `is` is 1: two passes over the grid (chamfer 3-4, as the app's seaDistance). */
  function distanceTo(is, cols, rows) {
    const d = new Float32Array(cols * rows);
    for (let i = 0; i < d.length; i++) d[i] = is[i] ? 0 : 1e6;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c; let v = d[i]; if (v === 0) continue;
      if (c > 0) v = Math.min(v, d[i - 1] + 1);
      if (r > 0) { v = Math.min(v, d[i - cols] + 1); if (c > 0) v = Math.min(v, d[i - cols - 1] + 4 / 3); if (c < cols - 1) v = Math.min(v, d[i - cols + 1] + 4 / 3); }
      d[i] = v;
    }
    for (let r = rows - 1; r >= 0; r--) for (let c = cols - 1; c >= 0; c--) {
      const i = r * cols + c; let v = d[i]; if (v === 0) continue;
      if (c < cols - 1) v = Math.min(v, d[i + 1] + 1);
      if (r < rows - 1) { v = Math.min(v, d[i + cols] + 1); if (c < cols - 1) v = Math.min(v, d[i + cols + 1] + 4 / 3); if (c > 0) v = Math.min(v, d[i + cols - 1] + 4 / 3); }
      d[i] = v;
    }
    return d;
  }

  function natural(h, cols, rows, cell, sea, strokeCells, R, mode, rough, seed, relief, { mapSeed = 7, recipe = 'coast', base = 20, arms = 0.5 } = {}) {
    const n = cols * rows, out = new Float32Array(h), C = new Float32Array(n), pts = rounded(strokeCells);
    // 0. Each cell is moved by a wander sized to the brush before its distance to the stroke is asked (E: in brushes).
    const outer = (mode === 'sea' ? 3.5 : 1.9) * R, D = strokeDistance(cols, rows, pts, outer + 3), E = new Float32Array(n).fill(1e9);
    const amp = rough * (mode === 'sea' ? 0.9 : 1.5) * R * 1.875, reach = outer + amp * 1.42; // (1.875: fbm is divided by the sum of its octaves)
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const c0 = Math.max(0, Math.floor(x0 - reach)), c1 = Math.min(cols - 1, Math.ceil(x1 + reach)), r0 = Math.max(0, Math.floor(y0 - reach)), r1 = Math.min(rows - 1, Math.ceil(y1 + reach));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const x = c + amp * fbm(c, r, 2.2 * R, seed + 301, 4), y = r + amp * fbm(c, r, 2.2 * R, seed + 302, 4);
      let d;
      if (x < 0 || y < 0 || x >= cols - 1 || y >= rows - 1) d = away(x, y, pts);
      else { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, q = j * cols + i; d = (D[q] * (1 - u) + D[q + 1] * u) * (1 - v) + (D[q + cols] * (1 - u) + D[q + cols + 1] * u) * v; }
      E[r * cols + c] = d / R;
    }
    natural.coverage = C;
    const median = (a) => { a.sort((p, q) => p - q); return a.length ? a[a.length >> 1] : 0; };

    if (mode === 'sea') {
      // 1. The sink: DELTA in the core, and a share (arms) of the usual height round about in a wide band.
      let top = 0; const near = [];
      const core = (e) => 1 - S((e - 0.3) / 1.6), band = (e) => 1 - S((e - 1.2) / 2.3);
      for (let i = 0; i < n; i++) {
        const e = E[i]; if (e >= 3.5) continue;
        C[i] = band(e);
        if (e <= 0.5) top = Math.max(top, h[i] - sea);
        if (e > 1.2 && h[i] > sea) near.push(h[i] - sea);
      }
      const wide = arms * median(near), delta = Math.max(0, top + 0.1 * relief - wide), deepest = 0.25 * relief;
      for (let i = 0; i < n; i++) {
        if (C[i] <= 0) continue;
        let v = h[i] - sea - delta * core(E[i]) - wide * C[i];
        // Under water the depth runs flat far down (slope 1 at the shore); old sea never gets shallower.
        if (v < 0) { v = -deepest * (1 - Math.exp(v / deepest)); if (h[i] < sea) v = Math.min(v, h[i] - sea); }
        out[i] = sea + v;
      }
      // 3. Pools: water not joined to the old sea or the core (8 neighbours) becomes land, a metre above the sea.
      const wet = new Uint8Array(n), todo = [];
      for (let i = 0; i < n; i++) if (out[i] < sea && (h[i] < sea || E[i] <= 0.5)) { wet[i] = 1; todo.push(i); }
      while (todo.length) {
        const i = todo.pop(), c = i % cols, r = (i / cols) | 0;
        for (let b = Math.max(0, r - 1); b <= Math.min(rows - 1, r + 1); b++) for (let a = Math.max(0, c - 1); a <= Math.min(cols - 1, c + 1); a++) { const j = b * cols + a; if (!wet[j] && out[j] < sea) { wet[j] = 1; todo.push(j); } }
      }
      for (let i = 0; i < n; i++) if (out[i] < sea && !wet[i]) out[i] = sea + 1;
      return out;
    }

    // 2. The map's own land field (recipeHeights' relief term, deep inland: without the ramps down to its coast).
    const size = Math.max(cols, rows) / 4.5;
    const field = (c, r, sd) => {
      const m = fbm(c, r, size, sd, 6);
      const rg = ridged(c + fbm(c, r, size * 0.5, sd + 91, 3) * size * 0.18, r + fbm(c, r, size * 0.5, sd + 92, 3) * size * 0.18, size * 0.55, sd + 5, 4);
      if (recipe === 'mountains') { const w = clamp(0.5 + 1.6 * fbm(c, r, size * 1.7, sd + 11, 3)), ms = w * w * (3 - 2 * w); return base - sea + relief * (0.1 * (0.5 + 0.5 * m) + 0.9 * ms * (0.15 + 0.85 * rg)); }
      return relief * 0.06 + relief * (0.3 * (0.5 + 0.5 * m) + 0.7 * rg);
    };
    // How much of its inland height the new land has: what a start's coast has reached as far inland as the brush is wide
    // (its ramp is whole at about a tenth of the map's width). At full height a narrow brush made a block with cliffs.
    const lift = Math.min(1, (14 * R) / cols);
    const old = new Uint8Array(n); for (let i = 0; i < n; i++) old[i] = h[i] >= sea ? 1 : 0;
    const off = distanceTo(old, cols, rows), rr = new Float32Array(n), band = [];
    for (let i = 0; i < n; i++) {
      if (E[i] >= 1.9) continue;
      C[i] = 1 - S((E[i] - 0.1) / 1.8);
      if (C[i] <= 0) continue;
      const c = i % cols, r = (i / cols) | 0, v = S(off[i] / (2 * R));
      rr[i] = lift * ((v < 1 ? field(c, r, mapSeed) * (1 - v) : 0) + (v > 0 ? field(c, r, seed) * v : 0));
      if (C[i] > 0.2 && C[i] < 0.8) band.push(rr[i]);
    }
    const m = 0.6 * median(band), s = 0.03 * relief;
    for (let i = 0; i < n; i++) {
      const c = C[i]; if (c <= 0) continue;
      const a = h[i] - sea, T = rr[i] * S(c / 0.8) - (m * (1 - c) * (1 - c)) / Math.max(c, 0.02), q = s * S(c / 0.2);
      out[i] = sea + 0.5 * (a + T + Math.sqrt((a - T) * (a - T) + q * q)); // (a smooth maximum, without the "- s / 2", as in round 3)
    }
    return out;
  }
  return natural;
}
