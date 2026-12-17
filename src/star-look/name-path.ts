// Where a territory's name is written: along the middle of the territory, turned to its longer
// direction and bent with it when it curves. Worked out in light-years on the map itself from the
// territory's own depth measurements (how far inside the border each point lies), so it does not depend
// on the screen and the same territory always gets the same line.

/** What is needed of a territory (see star-borders/generate.ts): its depth at each point of its grid window. */
export interface NameShape {
  win: { i0: number; j0: number; nx: number; ny: number };
  field: Float32Array;
  depth: number;
  anchor: [number, number] | null;
}

export interface NameLine {
  /** Points along the line as x, y, x, y… in light-years, in reading order on a map with north up. */
  pts: Float64Array;
  /** How far inside the territory each point lies (light-years). */
  room: Float32Array;
  /** The distance along the line to each point (light-years). */
  at: Float64Array;
  /** The point furthest inside the territory. */
  peak: number;
  /** How much longer than wide the territory's deep part is (1: round). */
  elongation: number;
}

function smooth(lo: number, hi: number, v: number): number {
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

/** The depth field at any point of the map (between grid points: their weighted mean; outside the window: well outside). */
export function depthAt(t: NameShape, h: number, x: number, y: number): number {
  const gx = x / h - t.win.i0, gy = y / h - t.win.j0;
  const i = Math.floor(gx), j = Math.floor(gy);
  if (i < 0 || j < 0 || i >= t.win.nx - 1 || j >= t.win.ny - 1) return -1e6;
  const fx = gx - i, fy = gy - j, k = j * t.win.nx + i;
  const a = t.field[k], b = t.field[k + 1], c = t.field[k + t.win.nx], d = t.field[k + t.win.nx + 1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/**
 * The line a territory's name follows. With `curve` off it is level, through the point furthest
 * inside. A round territory gets a level line too; the more drawn-out the territory, the more the line
 * turns to its long direction and takes on its bend. Null when the territory has no inside to speak of.
 */
export function nameLine(t: NameShape, h: number, curve: boolean): NameLine | null {
  if (!t.anchor || !(t.depth > 0) || !(h > 0)) return null;
  const { nx, ny, i0, j0 } = t.win;
  let cx = t.anchor[0], cy = t.anchor[1], angle = 0, bend = 0, slope = 0, offset = 0, elongation = 1;
  if (curve) {
    // The deep part of the territory: everything at least 45% as far inside as its deepest point, counting more the deeper it lies.
    const floor = 0.45 * t.depth;
    let W = 0, mx = 0, my = 0;
    for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) {
      const w = t.field[k] - floor;
      if (w <= 0) continue;
      W += w; mx += w * (i0 + i) * h; my += w * (j0 + j) * h;
    }
    if (W > 0) {
      mx /= W; my /= W;
      let sxx = 0, syy = 0, sxy = 0;
      for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) {
        const w = t.field[k] - floor;
        if (w <= 0) continue;
        const dx = (i0 + i) * h - mx, dy = (j0 + j) * h - my;
        sxx += w * dx * dx; syy += w * dy * dy; sxy += w * dx * dy;
      }
      const tr = sxx + syy, det = sxx * syy - sxy * sxy, disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
      const l1 = tr / 2 + disc, l2 = Math.max(1e-9, tr / 2 - disc);
      elongation = Math.sqrt(Math.max(1, l1 / l2));
      const follow = smooth(1.2, 1.75, elongation);
      if (follow > 0) {
        let a = 0.5 * Math.atan2(2 * sxy, sxx - syy);
        // A name is read from left to right; a territory standing on end is read upwards.
        if (a < -Math.PI / 2 + 0.12) a += Math.PI;
        angle = a * follow;
        const c = Math.cos(angle), s = Math.sin(angle);
        // The gentlest curve through the deep part, measured along (u) and across (v) that direction: v = offset + slope·u + bend·u².
        let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, r0 = 0, r1 = 0, r2 = 0;
        for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) {
          const w0 = t.field[k] - floor;
          if (w0 <= 0) continue;
          const w = w0 * w0;
          const dx = (i0 + i) * h - mx, dy = (j0 + j) * h - my, u = dx * c + dy * s, v = -dx * s + dy * c, u2 = u * u;
          s0 += w; s1 += w * u; s2 += w * u2; s3 += w * u2 * u; s4 += w * u2 * u2;
          r0 += w * v; r1 += w * v * u; r2 += w * v * u2;
        }
        const D = s0 * (s2 * s4 - s3 * s3) - s1 * (s1 * s4 - s3 * s2) + s2 * (s1 * s3 - s2 * s2);
        if (Math.abs(D) > 1e-12 * Math.max(1, s0 * s2 * s4)) {
          offset = (r0 * (s2 * s4 - s3 * s3) - s1 * (r1 * s4 - s3 * r2) + s2 * (r1 * s3 - s2 * r2)) / D;
          slope = ((s0 * (r1 * s4 - r2 * s3) - r0 * (s1 * s4 - s3 * s2) + s2 * (s1 * r2 - s2 * r1)) / D) * follow;
          bend = ((s0 * (s2 * r2 - s3 * r1) - s1 * (s1 * r2 - r1 * s2) + r0 * (s1 * s3 - s2 * s2)) / D) * follow;
          offset *= follow;
        }
        cx = t.anchor[0] + (mx - t.anchor[0]) * follow; cy = t.anchor[1] + (my - t.anchor[1]) * follow;
      }
    }
  }
  const c = Math.cos(angle), s = Math.sin(angle);
  // How far the line could possibly run: the window's diagonal.
  const reach = Math.hypot(nx, ny) * h, step = h / 2, n = Math.max(2, Math.ceil(reach / step));
  // A bend is kept gentle: over the half-length of the window the line never leaves its direction by more than a third of that length.
  const limit = 0.66 / Math.max(reach, 1e-9);
  bend = Math.max(-limit, Math.min(limit, bend));
  slope = Math.max(-0.5, Math.min(0.5, slope));
  const at = (u: number): [number, number] => { const v = offset + slope * u + bend * u * u; return [cx + u * c - v * s, cy + u * s + v * c]; };
  // Start from the point of the line furthest inside, and keep the stretch round it that stays inside.
  let best = -Infinity, u0 = 0;
  for (let q = -n; q <= n; q++) { const [x, y] = at(q * step); const f = depthAt(t, h, x, y); if (f > best) { best = f; u0 = q * step; } }
  if (!(best > 0)) {
    // The fitted line misses the territory (a ring-shaped one, say): fall back to a level line through its deepest point.
    return curve ? nameLine(t, h, false) : null;
  }
  const xs: number[] = [], room: number[] = [];
  const walk = (dir: number): Array<[number, number, number]> => {
    const out: Array<[number, number, number]> = [];
    for (let q = 1; q <= 2 * n; q++) {
      const [x, y] = at(u0 + dir * q * step);
      const f = depthAt(t, h, x, y);
      if (!(f > 0)) break;
      out.push([x, y, f]);
    }
    return out;
  };
  const left = walk(-1).reverse(), right = walk(1), mid = at(u0);
  for (const [x, y, f] of left) { xs.push(x, y); room.push(f); }
  const peak = room.length;
  xs.push(mid[0], mid[1]); room.push(best);
  for (const [x, y, f] of right) { xs.push(x, y); room.push(f); }
  const pts = Float64Array.from(xs), dist = new Float64Array(room.length);
  for (let k = 1; k < room.length; k++) dist[k] = dist[k - 1] + Math.hypot(pts[2 * k] - pts[2 * k - 2], pts[2 * k + 1] - pts[2 * k - 1]);
  return { pts, room: Float32Array.from(room), at: dist, peak, elongation };
}

export interface NameSpan { from: number; to: number; length: number; room: number }

/**
 * The stretch of a name line round its deepest point that stays at least `share` of the deepest
 * depth inside the territory: its first and last point, its length and the room it keeps.
 */
export function nameSpan(line: NameLine, share: number): NameSpan {
  const floor = share * line.room[line.peak];
  let from = line.peak, to = line.peak;
  while (from > 0 && line.room[from - 1] >= floor) from--;
  while (to < line.room.length - 1 && line.room[to + 1] >= floor) to++;
  return { from, to, length: line.at[to] - line.at[from], room: floor };
}

/** The point of a name line a given distance along it, and the direction the line runs there (radians, anticlockwise from the x axis). */
export function pointAlong(line: NameLine, distance: number): { x: number; y: number; angle: number } {
  const n = line.at.length;
  let k = 1;
  while (k < n - 1 && line.at[k] < distance) k++;
  const a = k - 1, span = line.at[k] - line.at[a] || 1, f = (distance - line.at[a]) / span;
  const x0 = line.pts[2 * a], y0 = line.pts[2 * a + 1], x1 = line.pts[2 * k], y1 = line.pts[2 * k + 1];
  // The direction is taken over a wider stretch than one step, so letters turn evenly.
  const b = Math.max(0, a - 2), e = Math.min(n - 1, k + 2);
  return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, angle: Math.atan2(line.pts[2 * e + 1] - line.pts[2 * b + 1], line.pts[2 * e] - line.pts[2 * b]) };
}
