// The border generator: from "who holds which star" to the shape of every territory.
//
// It works in the map's own space (light-years), never on the screen, so a border is the same at
// every zoom, on every machine and in every export. It is a pure function: the same input always
// gives exactly the same shapes.
//
// In outline:
//   1. Each power gets a natural shape from its own stars alone: every star spreads a soft blob of
//      presence as far as its reach, blobs that come near each other merge (bridging), treaty lines
//      stop the spread, and the result is rounded off (roundness). Handles pull it out or push it in.
//   2. Where two powers' natural shapes overlap, each point goes to the power whose star is nearer,
//      counted in reaches and strength, so no power's star is ever swallowed by a larger neighbour.
//   3. Pairs of powers that keep a gap both step back from each other by half of it.
//   4. Areas drawn by hand override everything above: they belong to whoever they were given to.
//   5. Scraps and pockets smaller than each power's "tidy" size are cleared away.
// The outcome is one grid saying who owns each point, and outlines traced from it, so two
// neighbours always share exactly the same border.
import {
  type Grid, type Ring, type Segments, trace, contour, ringSegments, distanceField, depthField, signedDistance,
  rasterInside, unsharedSegments, crossesAny, ringsArea, insideRings,
} from './grid.ts';
import { pairKey } from './settings.ts';

export interface GenPower {
  id: string;
  /** The power's own reach in light-years (what its roundness is measured against). */
  reach: number;
  roundness: number; bridging: number; strength: number; tidy: number;
}
export interface GenStar {
  id: string; x: number; y: number;
  /** The power that holds it. */
  power: string;
  /** How far this star's control extends, in light-years (the power's reach, the star's own, and its rank, already combined). */
  reach: number;
  /** This star's own strength (1 unless it sets one). */
  strength: number;
  occupier: string | null; rival: string | null;
  /** The sector (star group) it is filed under, if any. */
  sector: string | null;
}
export interface GenHandle { x: number; y: number; power: string | null; kind: 'pull' | 'push'; radius: number }
export interface GenLine { points: Array<[number, number]>; powers: 'all' | string[] }
/** Parcels drawn by hand: given to a power, or (zone) kept clear of every power. */
export interface GenArea { owner: string; zone: boolean; rings: Ring[] }
export interface GenPair { gap?: number; neutral?: boolean; name?: string }

export interface BorderInput {
  powers: GenPower[];
  stars: GenStar[];
  handles: GenHandle[];
  lines: GenLine[];
  areas: GenArea[];
  /** The gap every pair of neighbours keeps unless the pair sets its own. */
  gap: number;
  /** Keyed by pairKey(a, b). */
  pairs: Map<string, GenPair>;
  /** 1: full detail. 2: a quicker, coarser pass (used while a slider is being dragged). */
  coarse?: number;
}

/** A window onto the one grid every power shares: grid point (i, j) lies at (i·h, j·h). */
export interface Win { i0: number; j0: number; nx: number; ny: number }

export interface Territory {
  id: string;
  rings: Ring[];
  /** Square light-years. */
  area: number;
  /** The point furthest inside (where its name goes), and how far inside that is. */
  anchor: [number, number] | null;
  depth: number;
  bbox: [number, number, number, number];
  /** The parts under another power's occupation, and the parts another power disputes. */
  occupied: Array<{ by: string; rings: Ring[] }>;
  disputed: Array<{ by: string; rings: Ring[] }>;
  sectors: Array<{ id: string; rings: Ring[]; anchor: [number, number] | null }>;
  /** How far inside (+) or outside (−) the territory each grid point of `win` is, in light-years. */
  win: Win;
  field: Float32Array;
}
export interface Strip { a: string; b: string; name: string; rings: Ring[]; anchor: [number, number] | null; depth: number }
export interface Zone { id: string; rings: Ring[]; anchor: [number, number] | null; depth: number }

export interface BorderResult {
  /** The spacing of the grid the shapes were worked out on, in light-years. */
  h: number;
  territories: Map<string, Territory>;
  /** Named neutral zones between pairs of powers that keep a gap. */
  strips: Strip[];
  /** Keep-clear areas drawn by hand. */
  zones: Zone[];
  /** Whose territory a point of the map is in (null: nobody's). */
  ownerAt(x: number, y: number): string | null;
}

const EMPTY: BorderResult = { h: 1, territories: new Map(), strips: [], zones: [], ownerAt: () => null };

const gridOf = (w: Win, h: number): Grid => ({ x0: w.i0 * h, y0: w.j0 * h, h, nx: w.nx, ny: w.ny });

function winOf(minX: number, minY: number, maxX: number, maxY: number, h: number, margin: number): Win {
  const i0 = Math.floor((minX - margin) / h) - 1, j0 = Math.floor((minY - margin) / h) - 1;
  const i1 = Math.ceil((maxX + margin) / h) + 1, j1 = Math.ceil((maxY + margin) / h) + 1;
  return { i0, j0, nx: i1 - i0 + 1, ny: j1 - j0 + 1 };
}
function meet(a: Win, b: Win): Win | null {
  const i0 = Math.max(a.i0, b.i0), j0 = Math.max(a.j0, b.j0);
  const i1 = Math.min(a.i0 + a.nx, b.i0 + b.nx), j1 = Math.min(a.j0 + a.ny, b.j0 + b.ny);
  return i1 - i0 >= 3 && j1 - j0 >= 3 ? { i0, j0, nx: i1 - i0, ny: j1 - j0 } : null;
}
function span(a: Win | null, b: Win): Win {
  if (!a) return b;
  const i0 = Math.min(a.i0, b.i0), j0 = Math.min(a.j0, b.j0);
  const i1 = Math.max(a.i0 + a.nx, b.i0 + b.nx), j1 = Math.max(a.j0 + a.ny, b.j0 + b.ny);
  return { i0, j0, nx: i1 - i0, ny: j1 - j0 };
}
function ringsBox(rings: Ring[]): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (let i = 0; i < r.length; i += 2) {
    if (r[i] < x0) x0 = r[i]; if (r[i] > x1) x1 = r[i];
    if (r[i + 1] < y0) y0 = r[i + 1]; if (r[i + 1] > y1) y1 = r[i + 1];
  }
  return [x0, y0, x1, y1];
}

/** The point of a field with the highest value (null if none is positive). */
function peak(g: Grid, f: Float32Array): { at: [number, number] | null; value: number } {
  let best = 0, at = -1;
  for (let k = 0; k < f.length; k++) if (f[k] > best) { best = f[k]; at = k; }
  if (at < 0) return { at: null, value: 0 };
  const i = at % g.nx, j = (at - i) / g.nx;
  return { at: [g.x0 + i * g.h, g.y0 + j * g.h], value: best };
}

/** A line with the points that barely matter taken out (never moving it by more than `tol`). */
function simplify(pts: Array<[number, number]>, tol: number): Array<[number, number]> {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, len2 = dx * dx + dy * dy;
    let worst = -1, far = tol * tol;
    for (let i = a + 1; i < b; i++) {
      let t = len2 > 0 ? ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      const ex = pts[i][0] - ax - t * dx, ey = pts[i][1] - ay - t * dy, d = ex * ex + ey * ey;
      if (d > far) { far = d; worst = i; }
    }
    if (worst >= 0) { keep[worst] = 1; stack.push([a, worst], [worst, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Treaty lines as a power meets them: the straight pieces it may not cross, and points just clear of every corner and end, by which its influence can pass round. */
interface Walls { segs: Segments; vias: Float64Array; key: string }

function wallsOf(lines: Array<Array<[number, number]>>, h: number): Walls | null {
  const segs: number[] = [], vias: number[] = [];
  const eps = h * 0.02;
  for (const raw of lines) {
    const pts = simplify(raw, h * 0.5).filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-9);
    if (pts.length < 2) continue;
    for (let i = 0; i + 1 < pts.length; i++) segs.push(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    const unit = (a: [number, number], b: [number, number]): [number, number] => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const n = pts.length;
    const out0 = unit(pts[1], pts[0]), out1 = unit(pts[n - 2], pts[n - 1]);
    vias.push(pts[0][0] + out0[0] * eps, pts[0][1] + out0[1] * eps, pts[n - 1][0] + out1[0] * eps, pts[n - 1][1] + out1[1] * eps);
    for (let i = 1; i + 1 < n; i++) {
      const u = unit(pts[i - 1], pts[i]), v = unit(pts[i], pts[i + 1]);
      const nx = -(u[1] + v[1]), ny = u[0] + v[0], l = Math.hypot(nx, ny);
      if (l < 1e-6) continue;
      vias.push(pts[i][0] + (nx / l) * eps, pts[i][1] + (ny / l) * eps, pts[i][0] - (nx / l) * eps, pts[i][1] - (ny / l) * eps);
    }
  }
  if (!segs.length) return null;
  return { segs: Float64Array.from(segs), vias: Float64Array.from(vias), key: segs.join(',') };
}

interface Blob { x: number; y: number; reach: number; weight: number }

/**
 * A power's presence: every star (and pull handle) spreads a blob that is 1 at the star and fades to
 * nothing at reach ÷ c, and the blobs add up. Round a treaty line the distance is measured the long
 * way, past the line's end or corner, so presence never passes through it.
 */
function presence(g: Grid, blobs: Blob[], c: number, walls: Walls | null): Float32Array {
  const { nx, ny, h } = g;
  const out = new Float32Array(nx * ny);
  const nv = walls ? walls.vias.length / 2 : 0;
  const legs = new Float64Array(nv);
  for (const b of blobs) {
    const rs = b.reach / c, rs2 = rs * rs;
    const i0 = Math.max(0, Math.ceil((b.x - rs - g.x0) / h)), i1 = Math.min(nx - 1, Math.floor((b.x + rs - g.x0) / h));
    const j0 = Math.max(0, Math.ceil((b.y - rs - g.y0) / h)), j1 = Math.min(ny - 1, Math.floor((b.y + rs - g.y0) / h));
    let blocked = false;
    if (walls) {
      for (let k = 0; k < walls.segs.length && !blocked; k += 4) {
        const x1 = walls.segs[k], y1 = walls.segs[k + 1], dx = walls.segs[k + 2] - x1, dy = walls.segs[k + 3] - y1, len2 = dx * dx + dy * dy;
        let t = len2 > 0 ? ((b.x - x1) * dx + (b.y - y1) * dy) / len2 : 0;
        t = Math.max(0, Math.min(1, t));
        if (Math.hypot(b.x - x1 - t * dx, b.y - y1 - t * dy) < rs) blocked = true;
      }
      if (blocked) for (let v = 0; v < nv; v++) {
        const vx = walls.vias[v * 2], vy = walls.vias[v * 2 + 1], d = Math.hypot(vx - b.x, vy - b.y);
        legs[v] = d < rs && !crossesAny(walls.segs, b.x, b.y, vx, vy) ? d : Infinity;
      }
    }
    for (let j = j0; j <= j1; j++) {
      const y = g.y0 + j * h, dy = y - b.y;
      for (let i = i0; i <= i1; i++) {
        const x = g.x0 + i * h, dx = x - b.x;
        let d2 = dx * dx + dy * dy;
        if (d2 >= rs2) continue;
        if (blocked && crossesAny(walls!.segs, b.x, b.y, x, y)) {
          let best = rs;
          for (let v = 0; v < nv; v++) {
            if (legs[v] >= best) continue;
            const vx = walls!.vias[v * 2], vy = walls!.vias[v * 2 + 1], d = legs[v] + Math.hypot(x - vx, y - vy);
            if (d < best && !crossesAny(walls!.segs, vx, vy, x, y)) best = d;
          }
          if (best >= rs) continue;
          d2 = best * best;
        }
        const a = 1 - d2 / rs2;
        out[j * nx + i] += a * a * a;
      }
    }
  }
  return out;
}

/**
 * Make a shape's edge lie exactly on the treaty lines that stop it. Beside a line the field is
 * replaced by the distance to the line (positive in front of it, negative behind), so the outline
 * traced from the field runs along the line itself instead of stepping from grid point to grid point.
 */
function pinToWalls(g: Grid, m: Float32Array, walls: Walls): void {
  const { nx, ny, h } = g;
  const dw = distanceField(g, walls.segs);
  const s = 0.05 / h, band = 1.5 * h;
  const was = m.slice();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (dw[k] >= band) continue;
    if (was[k] > 0) { m[k] = Math.min(was[k], s * dw[k]); continue; }
    const x = g.x0 + i * h, y = g.y0 + j * h;
    const behind =
      (i > 0 && was[k - 1] > 0 && crossesAny(walls.segs, x - h, y, x, y)) || (i < nx - 1 && was[k + 1] > 0 && crossesAny(walls.segs, x + h, y, x, y)) ||
      (j > 0 && was[k - nx] > 0 && crossesAny(walls.segs, x, y - h, x, y)) || (j < ny - 1 && was[k + nx] > 0 && crossesAny(walls.segs, x, y + h, x, y));
    if (behind) m[k] = -Math.max(s * dw[k], 1e-9);
  }
}

/** How strongly bridging joins stars: the share of a star's blob that marks its edge. */
function bridgeC(bridging: number): number {
  return 0.85 - 0.5 * Math.max(0, Math.min(1, bridging));
}

/**
 * The shape a power would have with no neighbours: how far inside (+) or outside (−) it every grid
 * point is, in light-years.
 */
function naturalDepth(g: Grid, blobs: Blob[], c: number, rho: number, reach: number, walls: Walls | null, pushes: Array<{ x: number; y: number; r: number }>): Float32Array {
  const T = (1 - c * c) ** 3;
  const m = presence(g, blobs, c, walls);
  for (let k = 0; k < m.length; k++) m[k] -= T;
  if (walls) pinToWalls(g, m, walls);
  let depth = depthField(g, m);
  if (rho > g.h * 0.5) {
    // Rounding off: grow the shape by rho, then shrink it back. Hollows and notches narrower than
    // that fill in; everything else returns to where it was.
    for (let k = 0; k < depth.length; k++) depth[k] += rho;
    depth = depthField(g, depth);
    for (let k = 0; k < depth.length; k++) depth[k] -= rho;
  }
  for (const p of pushes) {
    // Cut the disc out, rounding the two corners the cut leaves so no thin horns stay behind.
    const soft = Math.min(0.3 * reach, 0.6 * p.r);
    for (let j = 0; j < g.ny; j++) {
      const dy = g.y0 + j * g.h - p.y;
      for (let i = 0; i < g.nx; i++) {
        const dx = g.x0 + i * g.h - p.x, k = j * g.nx + i, v = Math.sqrt(dx * dx + dy * dy) - p.r;
        const near = Math.max(soft - Math.abs(v - depth[k]), 0) / soft;
        depth[k] = Math.min(v, depth[k]) - near * near * soft * 0.25;
      }
    }
  }
  return depth;
}

/** The grid spacing for an input: fine enough for its smallest reach, coarse enough for its size, and one of a fixed ladder of sizes so that small changes do not shift the grid. */
export function gridSpacing(input: BorderInput): number {
  let minReach = Infinity, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x: number, y: number, r: number): void => {
    if (x - r < x0) x0 = x - r; if (x + r > x1) x1 = x + r;
    if (y - r < y0) y0 = y - r; if (y + r > y1) y1 = y + r;
  };
  for (const s of input.stars) { if (s.reach < minReach) minReach = s.reach; grow(s.x, s.y, s.reach * 2); }
  for (const a of input.areas) { const b = ringsBox(a.rings); if (b[0] <= b[2]) { grow(b[0], b[1], 0); grow(b[2], b[3], 0); } }
  if (!Number.isFinite(minReach)) minReach = 4;
  const size = x1 >= x0 ? Math.max(x1 - x0, y1 - y0) : 0;
  const raw = Math.max(Math.max(0.2, minReach) / 9, size / 640) * Math.max(1, input.coarse ?? 1);
  return 2 ** (Math.round(Math.log2(raw) * 2) / 2);
}

interface Work {
  power: GenPower; index: number;
  stars: GenStar[]; blobs: Blob[]; pulls: GenHandle[];
  win: Win; g: Grid; off: number;
  depth: Float32Array; F: Float32Array;
}

/** Work out every territory. `memo` (optional) keeps each power's natural shape between calls, so changing one power does not redo the others. */
export function generateBorders(input: BorderInput, memo?: Map<string, Float32Array>): BorderResult {
  const powers = [...input.powers].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const indexOf = new Map(powers.map((p, i) => [p.id, i]));
  const starsOf = new Map<string, GenStar[]>();
  for (const s of [...input.stars].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    if (!indexOf.has(s.power)) continue;
    let list = starsOf.get(s.power);
    if (!list) starsOf.set(s.power, (list = []));
    list.push(s);
  }
  const areaOwners = new Map<string, { owner: string; zone: boolean; rings: Ring[] }>();
  for (const a of input.areas) {
    if (!a.rings.length || (!a.zone && !indexOf.has(a.owner))) continue;
    const key = (a.zone ? 'z:' : 'p:') + a.owner;
    const e = areaOwners.get(key);
    if (e) e.rings.push(...a.rings); else areaOwners.set(key, { owner: a.owner, zone: a.zone, rings: [...a.rings] });
  }
  if (!starsOf.size && !areaOwners.size) return EMPTY;

  const h = gridSpacing(input);
  const gapOf = (a: string, b: string): number => Math.max(0, input.pairs.get(pairKey(a, b))?.gap ?? input.gap);
  let maxGap = Math.max(0, input.gap);
  for (const p of input.pairs.values()) if ((p.gap ?? 0) > maxGap) maxGap = p.gap!;

  const lineWalls = input.lines.map((l) => ({ line: l, pts: l.points }));
  const wallsFor = (id: string): Walls | null => wallsOf(lineWalls.filter((l) => l.line.powers === 'all' || l.line.powers.includes(id)).map((l) => l.pts), h);

  // --- 1. every power's natural shape ---------------------------------------------------------
  const works: Work[] = [];
  let all: Win | null = null;
  for (const power of powers) {
    const stars = starsOf.get(power.id) ?? [];
    const area = areaOwners.get('p:' + power.id);
    if (!stars.length && !area) continue;
    const c = bridgeC(power.bridging);
    const pulls = stars.length ? input.handles.filter((hd) => hd.kind === 'pull' && hd.power === power.id) : [];
    const pushes = input.handles.filter((hd) => hd.kind === 'push' && (hd.power === null || hd.power === power.id)).map((hd) => ({ x: hd.x, y: hd.y, r: hd.radius }));
    const blobs: Blob[] = [
      ...stars.map((s) => ({ x: s.x, y: s.y, reach: s.reach, weight: Math.max(0.01, s.strength) })),
      ...pulls.map((hd) => ({ x: hd.x, y: hd.y, reach: hd.radius, weight: 1 })),
    ];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const b of blobs) {
      const rs = b.reach / c;
      if (b.x - rs < x0) x0 = b.x - rs; if (b.x + rs > x1) x1 = b.x + rs;
      if (b.y - rs < y0) y0 = b.y - rs; if (b.y + rs > y1) y1 = b.y + rs;
    }
    if (area) { const b = ringsBox(area.rings); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
    const rho = power.roundness * 1.5 * power.reach;
    const win = winOf(x0, y0, x1, y1, h, rho + maxGap + 4 * h);
    const g = gridOf(win, h);
    let depth: Float32Array;
    if (blobs.length) {
      const walls = wallsFor(power.id);
      const key = memo ? JSON.stringify([h, win, c, rho, power.reach, blobs.map((b) => [b.x, b.y, b.reach]), pushes, walls?.key ?? '']) : '';
      const hit = memo?.get(key);
      if (hit) depth = hit;
      else {
        depth = naturalDepth(g, blobs, c, rho, power.reach, walls, pushes);
        if (memo) { if (memo.size >= 96) memo.delete(memo.keys().next().value!); memo.set(key, depth); }
      }
    } else depth = new Float32Array(win.nx * win.ny).fill(-1e6);
    works.push({ power, index: works.length, stars, blobs, pulls, win, g, off: 0, depth, F: new Float32Array(depth.length) });
    all = span(all, win);
  }
  const areaWork = [...areaOwners.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, a], zi) => {
    const b = ringsBox(a.rings);
    const win = winOf(b[0], b[1], b[2], b[3], h, 4 * h);
    all = span(all, win);
    return { ...a, zi, win, g: gridOf(win, h), A: null as Float32Array | null };
  });
  if (!all) return EMPTY;
  const G: Win = all;
  const GN = G.nx * G.ny;
  for (const w of works) w.off = (w.win.j0 - G.j0) * G.nx + (w.win.i0 - G.i0);
  const workOf = new Map(works.map((w) => [w.power.id, w]));
  /** For a grid point of one window, the same point's index in another window (−1 if outside it). */
  const into = (from: Win, k: number, to: Win): number => {
    const i = (k % from.nx) + from.i0 - to.i0, j = Math.floor(k / from.nx) + from.j0 - to.j0;
    return i >= 0 && j >= 0 && i < to.nx && j < to.ny ? j * to.nx + i : -1;
  };

  // --- 2. who wins where natural shapes overlap -------------------------------------------------
  const count = new Uint8Array(GN);
  for (const w of works) for (let j = 0; j < w.win.ny; j++) for (let i = 0; i < w.win.nx; i++) {
    if (w.depth[j * w.win.nx + i] > 0) count[w.off + j * G.nx + i]++;
  }
  const contested = new Uint8Array(GN);
  for (let j = 1; j < G.ny - 1; j++) for (let i = 1; i < G.nx - 1; i++) {
    const k = j * G.nx + i;
    if (count[k] >= 2 || count[k - 1] >= 2 || count[k + 1] >= 2 || count[k - G.nx] >= 2 || count[k + G.nx] >= 2) contested[k] = 1;
  }
  const best = new Float32Array(GN), second = new Float32Array(GN);
  const own = new Int32Array(GN).fill(-1);
  for (const w of works) {
    const { win, g, depth, F, blobs } = w;
    const st = Math.max(0.01, w.power.strength);
    for (let j = 0; j < win.ny; j++) for (let i = 0; i < win.nx; i++) {
      const k = j * win.nx + i, gk = w.off + j * G.nx + i;
      let v = depth[k];
      if (contested[gk] && blobs.length && v > -2 * h) {
        // Nearness to this power's own stars, counted in reaches and strength, decides the contest.
        const x = g.x0 + i * h, y = g.y0 + j * h;
        let t = Infinity;
        for (const b of blobs) {
          const d = Math.hypot(x - b.x, y - b.y) / (b.reach * b.weight * st);
          if (d < t) t = d;
        }
        v = (v > 0 ? Math.min(v, w.power.reach) : v) / Math.max(t, 0.05);
      }
      F[k] = v;
      if (v > best[gk]) { second[gk] = best[gk]; best[gk] = v; own[gk] = w.index; } else if (v > second[gk]) second[gk] = v;
    }
  }
  for (const w of works) for (let j = 0; j < w.win.ny; j++) for (let i = 0; i < w.win.nx; i++) {
    const k = j * w.win.nx + i, gk = w.off + j * G.nx + i;
    w.F[k] -= own[gk] === w.index ? second[gk] : best[gk];
  }

  const insideOf = (w: Work) => (k: number): boolean => own[w.off + Math.floor(k / w.win.nx) * G.nx + (k % w.win.nx)] === w.index;
  /** A power's outline from the ownership grid. Where it meets another power both use the same numbers, so the two outlines are the same line. */
  const outline = (w: Work): Ring[] => {
    const { win, F } = w;
    const gAt = (k: number): number => w.off + Math.floor(k / win.nx) * G.nx + (k % win.nx);
    return trace(
      w.g,
      insideOf(w),
      (a, b) => {
        let va = F[a], vb = F[b];
        const q = own[gAt(b)];
        if (q >= 0 && q !== w.index) {
          const o = works[q], oa = into(win, a, o.win), ob = into(win, b, o.win);
          if (oa >= 0 && ob >= 0) { va -= o.F[oa]; vb -= o.F[ob]; }
        }
        return va >= 0 && vb <= 0 && va > vb ? va / (va - vb) : 0.5;
      },
      (k) => {
        // Two opposite corners are this power's. They join unless the other two belong to one power that comes earlier.
        const kb = insideOf(w)(k) ? k + 1 : k, kd = insideOf(w)(k) ? k + win.nx : k + win.nx + 1;
        const ob = own[gAt(kb)], od = own[gAt(kd)];
        return !(ob === od && ob >= 0 && ob < w.index);
      },
    );
  };

  // --- 3. gaps ---------------------------------------------------------------------------------
  const strips: Strip[] = [];
  const gapPairs: Array<{ a: Work; b: Work; gap: number; win: Win }> = [];
  if (maxGap > 0) {
    for (let a = 0; a < works.length; a++) for (let b = a + 1; b < works.length; b++) {
      const gap = gapOf(works[a].power.id, works[b].power.id);
      const win = gap > 0 ? meet(works[a].win, works[b].win) : null;
      if (win) gapPairs.push({ a: works[a], b: works[b], gap, win });
    }
  }
  if (gapPairs.length) {
    const sigma = new Map<number, Float32Array>();
    for (const p of gapPairs) for (const w of [p.a, p.b]) {
      if (!sigma.has(w.index)) sigma.set(w.index, signedDistance(w.g, outline(w), insideOf(w)));
    }
    const release = new Uint8Array(GN);
    for (const p of gapPairs) {
      const sa = sigma.get(p.a.index)!, sb = sigma.get(p.b.index)!;
      const pair = input.pairs.get(pairKey(p.a.power.id, p.b.power.id));
      const strip = pair?.neutral ? new Float32Array(p.win.nx * p.win.ny) : null;
      let any = false;
      for (let j = 0; j < p.win.ny; j++) for (let i = 0; i < p.win.nx; i++) {
        const gi = i + p.win.i0, gj = j + p.win.j0;
        const ka = (gj - p.a.win.j0) * p.a.win.nx + (gi - p.a.win.i0), kb = (gj - p.b.win.j0) * p.b.win.nx + (gi - p.b.win.i0);
        const gk = (gj - G.j0) * G.nx + (gi - G.i0);
        const da = sa[ka], db = sb[kb];
        // Each side keeps only what is at least the whole gap further from the other than from its own edge.
        const ra = (da - db - p.gap) / 2, rb = (db - da - p.gap) / 2;
        if (ra < p.a.F[ka]) p.a.F[ka] = ra;
        if (rb < p.b.F[kb]) p.b.F[kb] = rb;
        if ((own[gk] === p.a.index && ra <= 0) || (own[gk] === p.b.index && rb <= 0)) release[gk] = 1;
        if (strip) {
          const v = Math.min((p.gap - Math.abs(da - db)) / 2, (da + db + p.gap) / 2);
          strip[j * p.win.nx + i] = v;
          if (v > 0) any = true;
        }
      }
      if (strip && any) {
        const sg = gridOf(p.win, h), pk = peak(sg, strip);
        strips.push({ a: p.a.power.id, b: p.b.power.id, name: pair?.name ?? '', rings: contour(sg, strip), anchor: pk.at, depth: pk.value });
      }
    }
    for (let k = 0; k < GN; k++) if (release[k]) own[k] = -1;
  }

  // --- 4. areas drawn by hand --------------------------------------------------------------------
  const forced = new Uint8Array(GN);
  for (const a of areaWork) {
    const inside = rasterInside(a.g, a.rings);
    const A = distanceField(a.g, unsharedSegments(a.rings));
    for (let k = 0; k < A.length; k++) if (!inside[k]) A[k] = -A[k];
    a.A = A;
    const mine = a.zone ? null : workOf.get(a.owner) ?? null;
    for (const w of works) {
      if (w === mine) continue;
      const m = meet(w.win, a.win);
      if (!m) continue;
      for (let j = 0; j < m.ny; j++) for (let i = 0; i < m.nx; i++) {
        const gi = i + m.i0, gj = j + m.j0;
        const v = -A[(gj - a.win.j0) * a.win.nx + (gi - a.win.i0)];
        if (v > 3 * h) continue;
        const k = (gj - w.win.j0) * w.win.nx + (gi - w.win.i0);
        if (v < w.F[k]) w.F[k] = v;
      }
    }
  }
  for (const a of areaWork) {
    const A = a.A!, mine = a.zone ? null : workOf.get(a.owner) ?? null;
    for (let j = 0; j < a.win.ny; j++) for (let i = 0; i < a.win.nx; i++) {
      const v = A[j * a.win.nx + i];
      if (v < -3 * h) continue;
      const gi = i + a.win.i0, gj = j + a.win.j0, gk = (gj - G.j0) * G.nx + (gi - G.i0);
      if (mine) {
        const k = (gj - mine.win.j0) * mine.win.nx + (gi - mine.win.i0);
        if (v > mine.F[k]) mine.F[k] = v;
      }
      if (v > 0) { own[gk] = mine ? mine.index : -2 - a.zi; forced[gk] = 1; }
    }
  }

  // --- 5. tidying --------------------------------------------------------------------------------
  {
    const comp = new Int32Array(GN).fill(-1);
    const queue = new Int32Array(GN);
    const owner: number[] = [], size: number[] = [], edge: boolean[] = [], area: boolean[] = [], nbr: number[] = [];
    for (let start = 0; start < GN; start++) {
      if (comp[start] >= 0 || own[start] < -1) continue;
      const id = owner.length, o = own[start];
      owner.push(o); size.push(0); edge.push(false); area.push(false); nbr.push(-9);
      let head = 0, tail = 0;
      queue[tail++] = start; comp[start] = id;
      while (head < tail) {
        const k = queue[head++], i = k % G.nx, j = (k - i) / G.nx;
        size[id]++;
        if (forced[k]) area[id] = true;
        if (i === 0 || j === 0 || i === G.nx - 1 || j === G.ny - 1) edge[id] = true;
        for (let d = 0; d < 4; d++) {
          const ni = i + (d === 0 ? 1 : d === 1 ? -1 : 0), nj = j + (d === 2 ? 1 : d === 3 ? -1 : 0);
          if (ni < 0 || nj < 0 || ni >= G.nx || nj >= G.ny) continue;
          const n = nj * G.nx + ni;
          if (own[n] === o) { if (comp[n] < 0) { comp[n] = id; queue[tail++] = n; } } else if (nbr[id] === -9) nbr[id] = own[n]; else if (nbr[id] !== own[n]) nbr[id] = -8;
        }
      }
    }
    const flag = (x: number, y: number, want: number): number[] => {
      const out: number[] = [];
      const fi = Math.floor(x / h) - G.i0, fj = Math.floor(y / h) - G.j0;
      for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const i = fi + di, j = fj + dj;
        if (i < 0 || j < 0 || i >= G.nx || j >= G.ny) continue;
        const k = j * G.nx + i;
        if (own[k] === want && comp[k] >= 0) out.push(comp[k]);
      }
      return out;
    };
    const anchored = new Uint8Array(owner.length), pulled = new Uint8Array(owner.length), pushed = new Uint8Array(owner.length);
    for (const w of works) {
      for (const s of w.stars) for (const c of flag(s.x, s.y, w.index)) anchored[c] = 1;
      for (const p of w.pulls) for (const c of flag(p.x, p.y, w.index)) pulled[c] = 1;
    }
    for (const hd of input.handles) if (hd.kind === 'push') for (const c of flag(hd.x, hd.y, -1)) pushed[c] = 1;
    const cell = h * h;
    const fate = new Int32Array(owner.length).fill(-9); // −1: released; a power's index: filled in for it
    for (let c = 0; c < owner.length; c++) {
      const o = owner[c];
      if (o >= 0) {
        if (!anchored[c] && !area[c] && (pulled[c] || size[c] * cell < works[o].power.tidy)) fate[c] = -1;
      } else if (!edge[c] && !pushed[c] && nbr[c] >= 0 && size[c] * cell < works[nbr[c]].power.tidy) fate[c] = nbr[c];
    }
    for (let k = 0; k < GN; k++) {
      const c = comp[k];
      if (c < 0 || fate[c] === -9) continue;
      const i = k % G.nx + G.i0, j = Math.floor(k / G.nx) + G.j0;
      if (fate[c] === -1) {
        const w = works[own[k]], wk = (j - w.win.j0) * w.win.nx + (i - w.win.i0);
        w.F[wk] = Math.min(w.F[wk], -0.25 * h);
        own[k] = -1;
      } else {
        const w = works[fate[c]], wi = i - w.win.i0, wj = j - w.win.j0;
        if (wi < 1 || wj < 1 || wi >= w.win.nx - 1 || wj >= w.win.ny - 1) continue;
        const wk = wj * w.win.nx + wi;
        w.F[wk] = Math.max(w.F[wk], 0.25 * h);
        own[k] = w.index;
      }
    }
  }

  // --- 6. the finished shapes --------------------------------------------------------------------
  const territories = new Map<string, Territory>();
  for (const w of works) {
    const rings = outline(w);
    const field = signedDistance(w.g, rings, insideOf(w));
    const pk = peak(w.g, field);
    const t: Territory = {
      id: w.power.id, rings, area: Math.abs(ringsArea(rings)), anchor: pk.at, depth: pk.value, bbox: ringsBox(rings),
      occupied: [], disputed: [], sectors: [], win: w.win, field,
    };
    if (rings.length) {
      for (const [label, part] of partition(w, field, (s) => (s.occupier ? 'o' + s.occupier : s.rival ? 'r' + s.rival : null), rings)) {
        (label[0] === 'o' ? t.occupied : t.disputed).push({ by: label.slice(1), rings: part.rings });
      }
      for (const [label, part] of partition(w, field, (s) => s.sector, rings)) t.sectors.push({ id: label, rings: part.rings, anchor: part.anchor });
    }
    territories.set(w.power.id, t);
  }
  const zones: Zone[] = areaWork.filter((a) => a.zone).map((a) => {
    const pk = peak(a.g, a.A!);
    return { id: a.owner, rings: contour(a.g, a.A!), anchor: pk.at, depth: pk.value };
  });

  const list = [...territories.values()].filter((t) => t.rings.length);
  return {
    h, territories, strips, zones,
    ownerAt(x, y) {
      for (const t of list) if (x >= t.bbox[0] && x <= t.bbox[2] && y >= t.bbox[1] && y <= t.bbox[3] && insideRings(t.rings, x, y)) return t.id;
      return null;
    },
  };
}

/**
 * Divide one territory among sets of its own stars (the stars a rival occupies, or the stars of each
 * sector): every point goes with the nearest star, counted in reaches. Stars with no label keep the
 * rest. Returns the outline of each labelled part.
 */
function partition(w: Work, field: Float32Array, labelOf: (s: GenStar) => string | null, whole: Ring[]): Map<string, { rings: Ring[]; anchor: [number, number] | null }> {
  const out = new Map<string, { rings: Ring[]; anchor: [number, number] | null }>();
  const labels = [...new Set(w.stars.map(labelOf))];
  const named = labels.filter((l): l is string => l !== null).sort();
  if (!named.length) return out;
  const { g } = w, N = g.nx * g.ny;
  if (labels.length === 1) {
    out.set(named[0], { rings: whole, anchor: peak(g, field).at });
    return out;
  }
  const nearest = new Map<string | null, Float32Array>();
  for (const l of labels) nearest.set(l, new Float32Array(N).fill(1e9));
  for (const s of w.stars) {
    const arr = nearest.get(labelOf(s))!;
    for (let j = 0; j < g.ny; j++) {
      const dy = g.y0 + j * g.h - s.y;
      for (let i = 0; i < g.nx; i++) {
        const k = j * g.nx + i;
        if (field[k] < -2 * g.h) continue;
        const dx = g.x0 + i * g.h - s.x, d = Math.sqrt(dx * dx + dy * dy) / s.reach;
        if (d < arr[k]) arr[k] = d;
      }
    }
  }
  for (const l of named) {
    const mine = nearest.get(l)!, e = new Float32Array(N);
    for (let k = 0; k < N; k++) {
      if (field[k] < -2 * g.h) { e[k] = field[k]; continue; }
      let other = 1e9;
      for (const [o, arr] of nearest) if (o !== l && arr[k] < other) other = arr[k];
      e[k] = Math.min(field[k], (other - mine[k]) * w.power.reach);
    }
    const rings = contour(g, e);
    if (rings.length) out.set(l, { rings, anchor: peak(g, e).at });
  }
  return out;
}

/**
 * A shape grown outwards by `grow` light-years, with discs added to it, then (optionally) shrunk
 * back by `shrink`, which leaves it larger by grow − shrink with every narrow channel closed up. Used
 * for spheres of influence, the outline round an alliance and the edge of known space. Worked out on
 * its own grid, as fine as `h` unless the shape is very large.
 */
export function grownRings(rings: Ring[], discs: Array<{ x: number; y: number; r: number }>, grow: number, shrink: number, h: number): Ring[] {
  let [x0, y0, x1, y1] = ringsBox(rings);
  for (const d of discs) {
    if (d.x - d.r < x0) x0 = d.x - d.r; if (d.x + d.r > x1) x1 = d.x + d.r;
    if (d.y - d.r < y0) y0 = d.y - d.r; if (d.y + d.r > y1) y1 = d.y + d.r;
  }
  if (!(x1 >= x0)) return [];
  const size = Math.max(x1 - x0, y1 - y0) + 2 * grow;
  const step = Math.max(h, 2 ** (Math.round(Math.log2(size / 360) * 2) / 2));
  const g = gridOf(winOf(x0, y0, x1, y1, step, grow + 3 * step), step);
  const N = g.nx * g.ny;
  let f: Float32Array;
  if (rings.length) {
    const inside = rasterInside(g, rings);
    f = distanceField(g, unsharedSegments(rings));
    for (let k = 0; k < N; k++) f[k] = (inside[k] ? f[k] : -f[k]) + grow;
  } else f = new Float32Array(N).fill(-1e6);
  for (const d of discs) {
    const i0 = Math.max(0, Math.floor((d.x - d.r - g.x0) / step)), i1 = Math.min(g.nx - 1, Math.ceil((d.x + d.r - g.x0) / step));
    const j0 = Math.max(0, Math.floor((d.y - d.r - g.y0) / step)), j1 = Math.min(g.ny - 1, Math.ceil((d.y + d.r - g.y0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * g.nx + i, v = d.r - Math.hypot(g.x0 + i * step - d.x, g.y0 + j * step - d.y);
      if (v > f[k]) f[k] = v;
    }
  }
  if (shrink > 0) {
    f = depthField(g, f);
    for (let k = 0; k < N; k++) f[k] -= shrink;
  }
  return contour(g, f);
}
