// Grid tools for the border generator. Shapes are worked out on a grid of points laid over the map
// itself (in light-years), never on the screen: a field sampled at the grid's points is turned into
// smooth outlines, and outlines into exact distances. Everything here is plain arithmetic on typed
// arrays, so the same input always gives the same output, on any machine.

/** A grid of points: point (i, j) lies at (x0 + i·h, y0 + j·h). Fields are stored row by row. */
export interface Grid { x0: number; y0: number; h: number; nx: number; ny: number }

/** A closed outline as x, y, x, y… in light-years. Outer edges run anticlockwise, holes clockwise. */
export type Ring = Float64Array;

/**
 * Outlines round a set of grid points, by marching squares. `inside` says which points are in the
 * set; `cross(a, b)` says how far along the grid line from an inside point a to an outside point b
 * the outline lies (0 at a, 1 at b); `join(k)` settles the one ambiguous case, a square (lower-left
 * point k) with only two opposite corners inside: whether those two are joined through its middle.
 * The grid's outermost points always count as outside, which closes every outline.
 */
export function trace(g: Grid, inside: (k: number) => boolean, cross: (a: number, b: number) => number, join: (k: number) => boolean): Ring[] {
  const { nx, ny } = g;
  if (nx < 3 || ny < 3) return [];
  const N = nx * ny;
  const ins = new Uint8Array(N);
  let any = false;
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (inside(k)) { ins[k] = 1; any = true; } }
  if (!any) return [];
  // Edge ids: the edge from point k to the point on its right is k; to the point above it, N + k.
  const next = new Int32Array(2 * N).fill(-1);
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const k = j * nx + i;
      const code = ins[k] | (ins[k + 1] << 1) | (ins[k + nx + 1] << 2) | (ins[k + nx] << 3);
      if (code === 0 || code === 15) continue;
      const B = k, R = N + k + 1, T = k + nx, L = N + k;
      // Each piece runs from one edge of the square to another with the inside on its left.
      switch (code) {
        case 1: next[B] = L; break;
        case 2: next[R] = B; break;
        case 3: next[R] = L; break;
        case 4: next[T] = R; break;
        case 6: next[T] = B; break;
        case 7: next[T] = L; break;
        case 8: next[L] = T; break;
        case 9: next[B] = T; break;
        case 11: next[R] = T; break;
        case 12: next[L] = R; break;
        case 13: next[B] = R; break;
        case 14: next[L] = B; break;
        case 5:
          if (join(k)) { next[B] = R; next[T] = L; } else { next[B] = L; next[T] = R; }
          break;
        default: // 10
          if (join(k)) { next[L] = B; next[R] = T; } else { next[R] = B; next[L] = T; }
      }
    }
  }
  const rings: Ring[] = [];
  const point = (e: number, out: number[]): void => {
    const vertical = e >= N, k0 = vertical ? e - N : e, k1 = vertical ? k0 + nx : k0 + 1;
    let t = ins[k0] ? cross(k0, k1) : 1 - cross(k1, k0);
    if (!(t >= 0)) t = 0; else if (t > 1) t = 1;
    const i = k0 % nx, j = (k0 - i) / nx;
    out.push(g.x0 + (i + (vertical ? 0 : t)) * g.h, g.y0 + (j + (vertical ? t : 0)) * g.h);
  };
  for (let e = 0; e < 2 * N; e++) {
    if (next[e] < 0) continue;
    const pts: number[] = [];
    let cur = e, guard = 0;
    while (next[cur] >= 0 && guard++ < 4 * N) {
      point(cur, pts);
      // A point that lands exactly on the one before it (an outline passing through a grid point) is dropped.
      const n = pts.length;
      if (n >= 4 && Math.abs(pts[n - 2] - pts[n - 4]) < 1e-12 && Math.abs(pts[n - 1] - pts[n - 3]) < 1e-12) pts.length = n - 2;
      const to = next[cur];
      next[cur] = -1;
      cur = to;
    }
    const n = pts.length;
    if (n >= 4 && Math.abs(pts[n - 2] - pts[0]) < 1e-12 && Math.abs(pts[n - 1] - pts[1]) < 1e-12) pts.length = n - 2;
    if (pts.length >= 6) rings.push(Float64Array.from(pts));
  }
  return rings;
}

/**
 * The outline where a field crosses zero (positive is inside). Each outline point sits on a grid
 * line, placed by straight-line interpolation between the two grid points it lies between.
 */
export function contour(g: Grid, f: Float32Array): Ring[] {
  const { nx } = g;
  return trace(
    g,
    (k) => f[k] > 0,
    (a, b) => { const va = f[a], vb = f[b] > 0 ? -1e-9 : f[b]; return va === vb ? 0.5 : va / (va - vb); },
    (k) => f[k] + f[k + 1] + f[k + nx] + f[k + nx + 1] > 0,
  );
}

/** The area enclosed by outlines in square light-years (holes, which run the other way, are subtracted). */
export function ringsArea(rings: Ring[]): number {
  let a = 0;
  for (const r of rings) {
    const n = r.length;
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n;
      a += r[i] * r[j + 1] - r[j] * r[i + 1];
    }
  }
  return a / 2;
}

/** Whether a point is inside a set of outlines (even-odd rule). */
export function insideRings(rings: Ring[], x: number, y: number): boolean {
  let inside = false;
  for (const r of rings) {
    const n = r.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const yi = r[i + 1], yj = r[j + 1];
      if ((yi > y) !== (yj > y) && x < ((r[j] - r[i]) * (y - yi)) / (yj - yi) + r[i]) inside = !inside;
    }
  }
  return inside;
}

/** Straight pieces as x1, y1, x2, y2… */
export type Segments = Float64Array;

export function ringSegments(rings: Ring[]): Segments {
  let count = 0;
  for (const r of rings) count += r.length / 2;
  const out = new Float64Array(count * 4);
  let o = 0;
  for (const r of rings) {
    const n = r.length;
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n;
      out[o++] = r[i]; out[o++] = r[i + 1]; out[o++] = r[j]; out[o++] = r[j + 1];
    }
  }
  return out;
}

function segDist2(px: number, py: number, s: Segments, k: number): number {
  const x1 = s[k], y1 = s[k + 1], dx = s[k + 2] - x1, dy = s[k + 3] - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const ex = px - x1 - t * dx, ey = py - y1 - t * dy;
  return ex * ex + ey * ey;
}

/** The distance from a point to the nearest of some straight pieces (Infinity if there are none). */
export function distanceToSegments(s: Segments, x: number, y: number): number {
  let best = Infinity;
  for (let k = 0; k < s.length; k += 4) { const d = segDist2(x, y, s, k); if (d < best) best = d; }
  return Math.sqrt(best);
}

/**
 * The distance from every grid point to the nearest of some straight pieces, in light-years. Each
 * point learns which piece is nearest from its neighbours (two sweeps each way), then measures to
 * that piece exactly, so distances are exact beside the pieces and very nearly so far from them.
 * Points that no piece can reach keep `far`.
 */
export function distanceField(g: Grid, segs: Segments, far = 1e6): Float32Array {
  const { nx, ny, h } = g;
  const N = nx * ny;
  const d2 = new Float32Array(N).fill(far * far);
  const near = new Int32Array(N).fill(-1);
  const count = segs.length / 4;
  if (!count) return d2.fill(far);
  const offer = (i: number, j: number, k: number): void => {
    if (i < 0 || j < 0 || i >= nx || j >= ny) return;
    const idx = j * nx + i;
    if (near[idx] === k) return;
    const d = segDist2(g.x0 + i * h, g.y0 + j * h, segs, k);
    if (d < d2[idx]) { d2[idx] = d; near[idx] = k; }
  };
  for (let s = 0; s < count; s++) {
    const k = s * 4;
    const dx = segs[k + 2] - segs[k], dy = segs[k + 3] - segs[k + 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (h * 0.5)));
    for (let q = 0; q <= steps; q++) {
      const i = Math.floor((segs[k] + (dx * q) / steps - g.x0) / h), j = Math.floor((segs[k + 1] + (dy * q) / steps - g.y0) / h);
      offer(i, j, k); offer(i + 1, j, k); offer(i, j + 1, k); offer(i + 1, j + 1, k);
    }
  }
  const pull = (idx: number, x: number, y: number, from: number): void => {
    const k = near[from];
    if (k < 0 || k === near[idx]) return;
    const d = segDist2(x, y, segs, k);
    if (d < d2[idx]) { d2[idx] = d; near[idx] = k; }
  };
  for (let round = 0; round < 2; round++) {
    for (let j = 0; j < ny; j++) {
      const y = g.y0 + j * h;
      for (let i = 0; i < nx; i++) {
        const idx = j * nx + i, x = g.x0 + i * h;
        if (i > 0) pull(idx, x, y, idx - 1);
        if (j > 0) {
          pull(idx, x, y, idx - nx);
          if (i > 0) pull(idx, x, y, idx - nx - 1);
          if (i < nx - 1) pull(idx, x, y, idx - nx + 1);
        }
      }
    }
    for (let j = ny - 1; j >= 0; j--) {
      const y = g.y0 + j * h;
      for (let i = nx - 1; i >= 0; i--) {
        const idx = j * nx + i, x = g.x0 + i * h;
        if (i < nx - 1) pull(idx, x, y, idx + 1);
        if (j < ny - 1) {
          pull(idx, x, y, idx + nx);
          if (i < nx - 1) pull(idx, x, y, idx + nx + 1);
          if (i > 0) pull(idx, x, y, idx + nx - 1);
        }
      }
    }
  }
  for (let i = 0; i < N; i++) d2[i] = Math.sqrt(d2[i]);
  return d2;
}

/**
 * The signed depth of every grid point inside a shape given as a field (positive inside): how far
 * the point is from the shape's edge, positive inside and negative outside, in light-years.
 */
export function depthField(g: Grid, f: Float32Array): Float32Array {
  const rings = contour(g, f);
  const N = g.nx * g.ny;
  if (!rings.length) return new Float32Array(N).fill(-1e6);
  const d = distanceField(g, ringSegments(rings));
  const { nx, ny } = g;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    const inside = f[k] > 0 && i > 0 && j > 0 && i < nx - 1 && j < ny - 1;
    if (!inside) d[k] = -d[k];
  }
  return d;
}

/** How far every grid point is from some outlines: positive at the points marked inside, negative elsewhere. */
export function signedDistance(g: Grid, rings: Ring[], inside: (k: number) => boolean): Float32Array {
  const N = g.nx * g.ny;
  if (!rings.length) return new Float32Array(N).fill(-1e6);
  const d = distanceField(g, ringSegments(rings));
  for (let k = 0; k < N; k++) if (!inside(k)) d[k] = -d[k];
  return d;
}

/**
 * Which grid points lie inside a set of outlines (even-odd rule), filled a row at a time.
 * An edge shared by two outlines counts for both, so the inside of their union comes out whole.
 */
export function rasterInside(g: Grid, rings: Ring[]): Uint8Array {
  const { nx, ny, h } = g;
  const out = new Uint8Array(nx * ny);
  const xs: number[] = [];
  for (let j = 0; j < ny; j++) {
    const y = g.y0 + j * h + 1e-9 * h; // a hair off the grid line, so a corner exactly on it is never counted twice
    xs.length = 0;
    for (const r of rings) {
      const n = r.length;
      for (let a = 0, b = n - 2; a < n; b = a, a += 2) {
        const ya = r[a + 1], yb = r[b + 1];
        if ((ya > y) !== (yb > y)) xs.push(((r[b] - r[a]) * (y - ya)) / (yb - ya) + r[a]);
      }
    }
    if (xs.length < 2) continue;
    xs.sort((p, q) => p - q);
    for (let s = 0; s + 1 < xs.length; s += 2) {
      const i0 = Math.max(0, Math.ceil((xs[s] - g.x0) / h)), i1 = Math.min(nx - 1, Math.floor((xs[s + 1] - g.x0) / h));
      for (let i = i0; i <= i1; i++) out[j * nx + i] = 1;
    }
  }
  return out;
}

/** The pieces of a set of outlines that are not shared by two of them (the outer edge of their union). */
export function unsharedSegments(rings: Ring[]): Segments {
  const seen = new Map<string, number>();
  const all = ringSegments(rings);
  const key = (k: number): string => {
    const a = `${all[k]},${all[k + 1]}`, b = `${all[k + 2]},${all[k + 3]}`;
    return a < b ? `${a};${b}` : `${b};${a}`;
  };
  for (let k = 0; k < all.length; k += 4) { const id = key(k); seen.set(id, (seen.get(id) ?? 0) + 1); }
  const keep: number[] = [];
  for (let k = 0; k < all.length; k += 4) if (seen.get(key(k)) === 1) keep.push(all[k], all[k + 1], all[k + 2], all[k + 3]);
  return Float64Array.from(keep);
}

/** Whether the straight line from (ax, ay) to (bx, by) crosses any of some straight pieces. */
export function crossesAny(s: Segments, ax: number, ay: number, bx: number, by: number): boolean {
  const rx = bx - ax, ry = by - ay;
  for (let k = 0; k < s.length; k += 4) {
    const cx = s[k], cy = s[k + 1], sx = s[k + 2] - cx, sy = s[k + 3] - cy;
    const den = rx * sy - ry * sx;
    if (den === 0) continue;
    const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) return true;
  }
  return false;
}
