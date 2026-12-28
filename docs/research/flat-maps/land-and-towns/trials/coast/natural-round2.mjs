// The "natural coast brush": a throwaway prototype (nothing of the app). A pure function on a grid of heights.
// SECOND ROUND. The first (natural-round1.mjs) was the study's plan to the letter; its faults and what changed here:
//  - its coast hardly wandered (only a narrow band could move): now the DISTANCE to the stroke wanders, by up to
//    about a third of a brush (measured), with waves up to three brushes long. Sure land or sea: the stroke's inner third; sure to
//    stay as it was: beyond about 2.3 brushes (the first kept 1.35);
//  - its bays did not follow the land (hills of 300 and 600 m both went under at nearly the same place): now the land
//    is let down by an amount set by the MEAN height round about, so what is low for its surroundings goes under first;
//  - its new land was a table with a wall round it: now it climbs from the coast to the stroke's middle, its coast
//    pushed out by hills and in by valleys, and it fades out over land that stands already;
//  - its sea floor had a ditch or a wall at the brush's rim: now the start's law meets the old floor where the two are equal.
//
//   makeNatural({ noise, fbm })  gives  natural(h, cols, rows, cell, sea, strokeCells, R, mode, rough, seed, relief)
//
// noise, fbm: the app's own (src/domain/flat-ground.ts). h: Float32Array of metres, row by row from the top.
// cell: metres a cell. sea: the sea's level, metres. strokeCells: [[column, row], ...]. R: the brush's radius in cells.
// mode: 'sea' (a bay) or 'land' (an island, a peninsula). rough: 0 to 1. seed, relief: those the map's land was made
// with. Gives new heights; the ones given are not touched. Self-contained: its text is run inside the page.
export function makeNatural({ noise, fbm }) {
  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const S = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const smooth = (a, b, v) => S((v - a) / (b - a));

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

  /** The mean over a square of 2k+1 cells a side, everywhere (a running sum along the rows, then the columns). */
  function mean(f, cols, rows, k) {
    const a = new Float32Array(f.length), b = new Float32Array(f.length);
    for (let r = 0; r < rows; r++) { let s = 0, m = 0; const o = r * cols; for (let c = -k; c < cols; c++) { if (c + k < cols) { s += f[o + c + k]; m++; } if (c - k - 1 >= 0) { s -= f[o + c - k - 1]; m--; } if (c >= 0) a[o + c] = s / m; } }
    const s = new Float64Array(cols); let m = 0;
    for (let r = -k; r < rows; r++) {
      if (r + k < rows) { m++; for (let c = 0; c < cols; c++) s[c] += a[(r + k) * cols + c]; }
      if (r - k - 1 >= 0) { m--; for (let c = 0; c < cols; c++) s[c] -= a[(r - k - 1) * cols + c]; }
      if (r >= 0) for (let c = 0; c < cols; c++) b[r * cols + c] = s[c] / m;
    }
    return b;
  }

  /** The stroke's corners rounded (each cut twice, then twice more): a hand's line has none. */
  function rounded(p) {
    for (let k = 0; k < 4 && p.length > 2; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(p[p.length - 1]); p = q; }
    return p;
  }

  return function natural(h, cols, rows, cell, sea, strokeCells, R, mode, rough, seed, relief) {
    const out = new Float32Array(h), n = cols * rows, FAR = 2.4 * R;
    const D = strokeDistance(cols, rows, rounded(strokeCells), 3.6 * R);
    const size = Math.max(cols, rows) / 4.5;                                   // the start's own size of features (recipeHeights)
    const waves = Math.max(1, Math.min(6, Math.floor(Math.log2(Math.max(1, R))) + 1)); // from 3 R down to 3 cells
    const law = (d) => Math.min(0.6 * relief, (3.6 * relief * d) / cols);      // the start's depth by distance (cells) from the coast
    const DEEP = 0.08 * relief;
    // How high the land stands round about (only asked for the sea).
    let round = null;
    if (mode === 'sea') { const up = new Float32Array(n); for (let i = 0; i < n; i++) up[i] = Math.max(0, h[i] - sea); round = mean(up, cols, rows, Math.max(1, Math.round(R))); }
    const fresh = new Uint8Array(n);                                           // land that was sea before
    for (let i = 0; i < n; i++) {
      if (D[i] >= FAR) continue;
      const c = i % cols, r = (i / cols) | 0;
      const wander = rough * 0.75 * fbm(c, r, 3 * R, seed + 301, waves);       // in brushes
      if (mode === 'sea') {
        const t = S((1.8 - D[i] / R - wander) / 1.5);                          // 1 in the inner third, 0 beyond 1.8 brushes (and the wander)
        if (t <= 0) continue;
        const v = h[i] - t * (1.7 * round[i] + DEEP);
        out[i] = Math.min(v, h[i] * (1 - t) + (sea - DEEP) * t);               // (the second: the middle is under water for sure)
      } else {
        const m = fbm(c, r, size, seed, 6);
        const rg = ridged(c + fbm(c, r, size * 0.5, seed + 91, 3) * size * 0.18, r + fbm(c, r, size * 0.5, seed + 92, 3) * size * 0.18, size * 0.55, seed + 5, 4);
        const hills = 0.3 * (0.5 + 0.5 * m) + 0.7 * rg;                        // the start's own hills, at the same cells
        const p = 1 - D[i] / R + wander + 0.7 * (hills - 0.55);                // 0 at the new coast, about 1 in the middle
        if (p <= 0) continue;
        const q = Math.min(1.3, p), target = sea + 0.06 * relief * Math.min(1, 2.5 * q) + relief * hills * 0.5 * q;
        const old = S((h[i] - sea) / (0.25 * relief));                         // land that stands already is left as it is
        const v = h[i] + (1 - old) * Math.max(0, target - h[i]);
        if (v >= sea && h[i] < sea) fresh[i] = 1;
        out[i] = v;
      }
    }
    // The sea's floor by the start's own law, from the new coast.
    const is = mode === 'sea' ? new Uint8Array(n) : fresh;
    if (mode === 'sea') for (let i = 0; i < n; i++) is[i] = out[i] >= sea ? 1 : 0;
    const d = distanceTo(is, cols, rows), k = Math.max(1, Math.round(R / 5)), soft = mean(mean(d, cols, rows, k), cols, rows, k);
    for (let i = 0; i < n; i++) {
      if (out[i] >= sea) continue;
      const w = S(d[i] / (3 * k)), deep = law(d[i] + (soft[i] - d[i]) * w), was = sea - h[i];
      if (mode === 'land') {
        // Shoals round the new land, until they are as deep as the sea was (met softly).
        const e = 0.02 * relief * S(was / (0.1 * relief)), g = Math.max(0, e - Math.abs(was - deep)) / (e || 1);
        out[i] = sea - Math.max(0.001 * relief, Math.min(was, deep) - (g * g * e) / 4);
      } else if (D[i] < 3.5 * R) {
        // The bay's floor; where there was sea before, never shallower than it was. Nothing further than the brush's surroundings.
        const v = Math.max(deep, was), near = 1 - smooth(2 * R, 3.5 * R, D[i]);
        out[i] = sea - Math.max(0.001 * relief, was > 0 ? was + (v - was) * near : deep);
      }
    }
    return out;
  };
}
