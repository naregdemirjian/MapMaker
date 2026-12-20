// Hachures (D639): hills drawn as short strokes down the slope, as on old engraved maps. Rows of strokes hang from
// contours at an equal step of height (so that on steep ground the rows lie close and the strokes are short); each
// stroke follows the fall line down to the next row, wider at its top, and steeper ground has them closer together
// and heavier. Flat ground and the sea have none. Worked out in tiles of the map, so only what is seen is made.
import { heightAt, type Heights } from './flat-ground.ts';

/** A tile's strokes: each a wedge [top x, top y, foot x, foot y, width at the top] in plan metres. */
export interface HachureStrokes { strokes: Float32Array; count: number }

/** What the strokes of a ground need from all of it at once: a slope taken as "steep" (rise over run). */
export interface SlopeField { steep: number }

/** The slope (rise over run) of the ground at a cell, by central differences (plan y points north: row 0 is north). */
const gradX = (hs: Pick<Heights, 'cols' | 'rows' | 'cell' | 'h'>, c: number, r: number) => { const cl = Math.max(0, c - 1), cr = Math.min(hs.cols - 1, c + 1); return (hs.h[r * hs.cols + cr] - hs.h[r * hs.cols + cl]) / ((cr - cl || 1) * hs.cell); };
const gradY = (hs: Pick<Heights, 'cols' | 'rows' | 'cell' | 'h'>, c: number, r: number) => { const ru = Math.max(0, r - 1), rd = Math.min(hs.rows - 1, r + 1); return (hs.h[ru * hs.cols + c] - hs.h[rd * hs.cols + c]) / ((rd - ru || 1) * hs.cell); };

/** The least slope taken as steep (1 in 12): on ground gentle all over, the strokes stay light and few. */
export const STEEP_LEAST = 0.08;

/** How far the ground is smoothed for strokes `s` apart, in cells: forms smaller than the strokes are not drawn. */
export const hachureBlur = (s: number, cell: number) => Math.max(1, Math.round((0.8 * s) / cell));

/**
 * The ground's "steep": the slope that only a twentieth of its land exceeds (never under `STEEP_LEAST`, so gentle land
 * stays light), taken over `span` cells either side (the smoothing of the strokes, so that the two agree).
 */
export function slopeField(hs: Pick<Heights, 'cols' | 'rows' | 'cell' | 'h'>, sea: number, span = 1): SlopeField {
  const { cols, rows, h, cell } = hs, land: number[] = [], every = Math.max(1, Math.round(Math.sqrt((cols * rows) / 120_000))), R = Math.max(1, Math.round(span));
  for (let r = 0; r < rows; r += every) for (let c = 0; c < cols; c += every) {
    if (h[r * cols + c] < sea) continue;
    const cl = Math.max(0, c - R), cr = Math.min(cols - 1, c + R), ru = Math.max(0, r - R), rd = Math.min(rows - 1, r + R);
    land.push(Math.hypot((h[r * cols + cr] - h[r * cols + cl]) / ((cr - cl || 1) * cell), (h[ru * cols + c] - h[rd * cols + c]) / ((rd - ru || 1) * cell)));
  }
  land.sort((a, b) => a - b);
  const p95 = land.length ? land[Math.min(land.length - 1, Math.floor(land.length * 0.95))] : 0;
  return { steep: Math.max(STEEP_LEAST, p95) };
}

/** A box blur of radius `R` cells along rows and then columns, twice (near a Gaussian), in place. */
function blur(h: Float32Array, cols: number, rows: number, R: number): void {
  const tmp = new Float32Array(Math.max(cols, rows));
  const pass = (n: number, len: number, idx: (k: number, i: number) => number) => {
    for (let k = 0; k < n; k++) {
      let sum = 0;
      const get = (i: number) => h[idx(k, Math.max(0, Math.min(len - 1, i)))];
      for (let i = -R; i <= R; i++) sum += get(i);
      for (let i = 0; i < len; i++) { tmp[i] = sum / (2 * R + 1); sum += get(i + R + 1) - get(i - R); }
      for (let i = 0; i < len; i++) h[idx(k, i)] = tmp[i];
    }
  };
  for (let t = 0; t < 2; t++) { pass(rows, cols, (r, c) => r * cols + c); pass(cols, rows, (c, r) => r * cols + c); }
}

/** The slope at a point of the plan, from the four cells round it ([dz/dx, dz/dy] into `out`). */
export function slopeAt(hs: Pick<Heights, 'cols' | 'rows' | 'cell' | 'x0' | 'y0' | 'h'>, x: number, y: number, out: [number, number]): [number, number] {
  const fx = Math.max(0, Math.min(hs.cols - 1, (x - hs.x0) / hs.cell - 0.5)), fy = Math.max(0, Math.min(hs.rows - 1, (hs.y0 - y) / hs.cell - 0.5));
  const c = Math.max(0, Math.min(hs.cols - 2, Math.floor(fx))), r = Math.max(0, Math.min(hs.rows - 2, Math.floor(fy))), u = fx - c, v = fy - r;
  out[0] = (gradX(hs, c, r) * (1 - u) + gradX(hs, c + 1, r) * u) * (1 - v) + (gradX(hs, c, r + 1) * (1 - u) + gradX(hs, c + 1, r + 1) * u) * v;
  out[1] = (gradY(hs, c, r) * (1 - u) + gradY(hs, c + 1, r) * u) * (1 - v) + (gradY(hs, c, r + 1) * (1 - u) + gradY(hs, c + 1, r + 1) * u) * v;
  return out;
}

/** How heavy the strokes are at a slope: 0 (none) to 1, against the ground's own steep slope. */
export function steepness(slope: number, steep: number): number {
  return Math.max(0, Math.min(1, slope / steep));
}
/** Below this steepness no stroke is drawn: flat ground stays white, as on the old maps. */
export const HACHURE_MIN = 0.1;


/**
 * The strokes whose tops lie in the box [x0, y0, x1, y1] (plan metres), `s` metres apart along a row on the steepest
 * ground. Rows every `s · 1.2 · steep` metres of height: on the steep ground about a spacing apart, wider on gentler.
 */
export function hachuresIn(hs: Heights, field: SlopeField, sea: number, s: number, box: [number, number, number, number]): HachureStrokes {
  const { cell } = hs, dh = s * 1.2 * field.steep, lMax = s * 2.6, R = hachureBlur(s, cell);
  // The cells of the box and enough round it for the smoothing and the strokes' length, as a little ground of its own.
  const M = R * 2 + Math.ceil(lMax / cell) + 2;
  const c0 = Math.max(0, Math.floor((box[0] - hs.x0) / cell) - M), c1 = Math.min(hs.cols - 1, Math.ceil((box[2] - hs.x0) / cell) + M);
  const r0 = Math.max(0, Math.floor((hs.y0 - box[3]) / cell) - M), r1 = Math.min(hs.rows - 1, Math.ceil((hs.y0 - box[1]) / cell) + M);
  let out = new Float32Array(1024), n = 0;
  if (c1 - c0 < 1 || r1 - r0 < 1 || !(dh > 0)) return { strokes: out, count: 0 };
  const cols = c1 - c0 + 1, rows = r1 - r0 + 1, sub = new Float32Array(cols * rows);
  let min = Infinity, max = -Infinity;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = hs.h[(r0 + r) * hs.cols + c0 + c]; sub[r * cols + c] = v; if (v < min) min = v; if (v > max) max = v; }
  if (max < sea || max - min < dh * 0.5) return { strokes: out, count: 0 };
  // (Smoothed: the strokes show the forms of their own size, not each bump of the ground.)
  blur(sub, cols, rows, R);
  const part: Heights = { ...hs, cols, rows, h: sub, x0: hs.x0 + c0 * cell, y0: hs.y0 - r0 * cell, min, max, key: '' };
  // (The rows' contours at a stride of the grid when the strokes are far apart: fewer points, the same rows.)
  const stride = Math.max(1, Math.floor(s / (2 * cell)));
  const step = Math.min(cell, s) * 0.4, g2: [number, number] = [0, 0];
  // (Where the fall lines gather, in a hollow or a valley's head, strokes would bunch into stars: a stroke is left out
  // when its foot or middle comes within 0.45 spacings of another's.)
  const near = new Map<number, number[]>(), q = s * 0.5, gap2 = (s * 0.45) ** 2;
  const hkey = (x: number, y: number) => Math.floor(x / q) * 73856093 ^ Math.floor(y / q) * 19349663;
  const crowded = (x: number, y: number) => {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const l = near.get(hkey(x + dx * q, y + dy * q));
      if (l) for (let k = 0; k < l.length; k += 2) if ((l[k] - x) ** 2 + (l[k + 1] - y) ** 2 < gap2) return true;
    }
    return false;
  };
  const mark = (x: number, y: number) => { const k = hkey(x, y), l = near.get(k); if (l) l.push(x, y); else near.set(k, [x, y]); };
  const push = (a: number, b: number, c: number, d: number, w: number) => {
    if (n + 5 > out.length) { const o = new Float32Array(out.length * 2); o.set(out); out = o; }
    out[n++] = a; out[n++] = b; out[n++] = c; out[n++] = d; out[n++] = w;
  };
  for (const { level, lines } of rowLines(part, dh, stride, sea)) {
    for (const ln of lines) {
      // Along the row: a stroke each time enough "ink" has gathered (steep ground gathers it faster), from an offset
      // by the line's place so that rows do not start in step.
      let acc = (Math.abs(Math.sin(ln[0] * 12.9898 + ln[1] * 78.233 + level) * 43758.5453) % 1);
      for (let i = 2; i < ln.length; i += 2) {
        const ax = ln[i - 2], ay = ln[i - 1], bx = ln[i], by = ln[i + 1], seg = Math.hypot(bx - ax, by - ay);
        if (seg <= 0) continue;
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        slopeAt(part, mx, my, g2);
        const t0 = steepness(Math.hypot(g2[0], g2[1]), field.steep);
        if (t0 < HACHURE_MIN) { acc = Math.min(acc, 0.5); continue; }
        const rate = (0.3 + 0.7 * t0) / s;
        let pos = 0;
        while (pos + (1 - acc) / rate <= seg) {
          pos += (1 - acc) / rate; acc = 0;
          const x = ax + ((bx - ax) * pos) / seg, y = ay + ((by - ay) * pos) / seg;
          if (x < box[0] || x >= box[2] || y < box[1] || y >= box[3]) continue;
          // Down the fall line to the next row (a little short of it, so the rows show), or until the ground flattens.
          let px = x, py = y, len = 0, tSum = 0, k = 0;
          const stop = level - dh * 0.85;
          for (;;) {
            slopeAt(part, px, py, g2);
            const gx = g2[0], gy = g2[1], g = Math.hypot(gx, gy);
            const t = steepness(g, field.steep);
            if (t < HACHURE_MIN * 0.7 || len >= lMax) break;
            px -= (gx / g) * step; py -= (gy / g) * step; len += step; tSum += t; k++;
            const hv = heightAt(part, px, py);
            if (hv <= stop || hv < sea) break;
          }
          if (len < s * 0.5) continue;
          const mx2 = (x + px) / 2, my2 = (y + py) / 2;
          if (crowded(px, py) || crowded(mx2, my2)) continue;
          mark(px, py); mark(mx2, my2);
          const t = tSum / k;
          push(x, y, px, py, s * (0.08 + 0.44 * t ** 1.3));
        }
        acc += (seg - pos) * rate;
      }
    }
  }
  return { strokes: out, count: n / 5 };
}

/**
 * Contours of `hs` at every multiple of `dh` not below `sea`, as polylines (plan metres): one pass over the squares
 * of the grid (each square crossed by the levels between its corners), joined by the grid edge each crossing lies on.
 * (The general contour routine walks the whole grid once a level and joins by text keys: too slow for this.)
 */
export function rowLines(hs: Pick<Heights, 'cols' | 'rows' | 'cell' | 'x0' | 'y0' | 'h'>, dh: number, stride: number, sea: number): Array<{ level: number; lines: number[][] }> {
  const st = Math.max(1, Math.floor(stride)), cols = Math.floor((hs.cols - 1) / st) + 1, rows = Math.floor((hs.rows - 1) / st) + 1;
  const at = (c: number, r: number) => hs.h[Math.min(hs.rows - 1, r * st) * hs.cols + Math.min(hs.cols - 1, c * st)];
  const E = cols * rows; // edge ids: across (c,r)-(c+1,r): r·cols+c; down (c,r)-(c,r+1): E + r·cols+c
  // A crossing's key: edge · NL + level index; each links to at most two others.
  const link = new Map<number, number>(), link2 = new Map<number, number>();
  let kMin = Infinity, kMax = -Infinity;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = at(c, r); const k = Math.floor(v / dh); if (k < kMin) kMin = k; if (k > kMax) kMax = k; }
  kMin = Math.max(kMin, Math.ceil(sea / dh));
  const NL = Math.max(1, kMax - kMin + 2);
  const add = (p: number, q: number) => { if (link.has(p)) link2.set(p, q); else link.set(p, q); if (link.has(q)) link2.set(q, p); else link.set(q, p); };
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
    const a = at(c, r), b = at(c + 1, r), d = at(c + 1, r + 1), e = at(c, r + 1);
    const top = r * cols + c, bottom = (r + 1) * cols + c, left = E + r * cols + c, right = E + r * cols + c + 1;
    const k0 = Math.max(kMin, Math.ceil(Math.min(a, b, d, e) / dh)), k1 = Math.floor(Math.max(a, b, d, e) / dh);
    for (let k = k0; k <= k1; k++) {
      const level = k * dh, q = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (d >= level ? 2 : 0) | (e >= level ? 1 : 0);
      if (q === 0 || q === 15) continue;
      const kk = k - kMin, T = top * NL + kk, R = right * NL + kk, B = bottom * NL + kk, L = left * NL + kk;
      switch (q) {
        case 1: case 14: add(L, B); break;
        case 2: case 13: add(B, R); break;
        case 3: case 12: add(L, R); break;
        case 4: case 11: add(T, R); break;
        case 6: case 9: add(T, B); break;
        case 7: case 8: add(L, T); break;
        case 5: add(L, T); add(B, R); break;
        case 10: add(T, R); add(L, B); break;
      }
    }
  }
  const point = (key: number, outp: number[]) => {
    const edge = Math.floor(key / NL), level = (key % NL + kMin) * dh, down = edge >= E, id = down ? edge - E : edge, r = Math.floor(id / cols), c = id - r * cols;
    const p = at(c, r), q = down ? at(c, r + 1) : at(c + 1, r), t = (level - p) / (q - p || 1e-9);
    outp.push(hs.x0 + ((c + (down ? 0 : t)) * st + 0.5) * hs.cell, hs.y0 - ((r + (down ? t : 0)) * st + 0.5) * hs.cell);
  };
  const byLevel = new Map<number, number[][]>(), used = new Set<number>();
  const walk = (start: number) => {
    const line: number[] = [];
    let prev = -1, cur = start;
    while (cur !== undefined && !used.has(cur)) {
      used.add(cur); point(cur, line);
      const n1 = link.get(cur)!, n2 = link2.get(cur);
      const next = n1 !== prev && !used.has(n1) ? n1 : n2 !== undefined && n2 !== prev && !used.has(n2) ? n2 : undefined;
      // (A closed ring: back to its start.)
      if (next === undefined && (n1 === start || n2 === start) && line.length > 4) point(start, line);
      prev = cur; cur = next as number;
    }
    const lv = (start % NL + kMin) * dh;
    if (line.length >= 4) { let l = byLevel.get(lv); if (!l) byLevel.set(lv, (l = [])); l.push(line); }
  };
  for (const key of link.keys()) if (!link2.has(key) && !used.has(key)) walk(key);
  for (const key of link.keys()) if (!used.has(key)) walk(key);
  return [...byLevel.entries()].sort((p, q) => q[0] - p[0]).map(([level, lines]) => ({ level, lines }));
}

/** The spacing of the strokes for a view at `mpp` metres a pixel: a cell times a power of two, near `px` pixels. */
export function hachureSpacing(cell: number, mpp: number, px = 4.5): number {
  return cell * 2 ** Math.round(Math.log2((px * mpp) / cell));
}
