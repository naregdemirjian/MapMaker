// Strokes of the sculpting brush chosen again after they were made (D565, mapstudio-56): which one is under a click,
// and the stroke moved or resized as a whole (its path and its brush's size together). Rivers have their own editing
// (D220); these are the other strokes (a mountain range, an island, a crater, painted land).
import { OUTLINE_TOOLS, type TerrainStamp } from './sculpt.ts';

type LL = [number, number];
type Px = [number, number];
/** Where a map position is on the screen, or null when it is out of sight (the far side of a globe). */
export type Project = (ll: LL) => Px | null;

function segDist(p: Px, a: Px, b: Px): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function inside(p: Px, ring: Px[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/**
 * How far (screen pixels) a point is from a stroke's line, or 0 inside an outline; null when none of it is in sight.
 * (A line of the stroke broken where it goes out of sight.)
 */
export function strokeDistance(st: Pick<TerrainStamp, 'tool' | 'path'>, project: Project, p: Px): number | null {
  const q = st.path.map((ll) => project(ll));
  const seen = q.filter((x): x is Px => !!x);
  if (!seen.length) return null;
  if (OUTLINE_TOOLS.includes(st.tool) && seen.length >= 3 && inside(p, seen)) return 0;
  let best = Infinity;
  for (let i = 0; i < q.length; i++) {
    const a = q[i];
    if (!a) continue;
    best = Math.min(best, Math.hypot(p[0] - a[0], p[1] - a[1]));
    const b = q[i + 1] ?? (OUTLINE_TOOLS.includes(st.tool) && i === q.length - 1 ? q[0] : null);
    if (b && b !== a) best = Math.min(best, segDist(p, a, b));
  }
  return best;
}

/**
 * The stroke under a point of the screen, if any (the last made, which lies on top): within a few pixels of its line
 * (or two fifths of its brush's width, when that is more), or inside an outline. Rivers and the strokes in `skip` (a
 * disaster's crater, which moves with its disaster) are left out.
 */
export function strokeAtScreen(stamps: readonly TerrainStamp[], project: Project, p: Px, pxPerKm: number, skip: ReadonlySet<string> = new Set()): string | null {
  for (let i = stamps.length - 1; i >= 0; i--) {
    const st = stamps[i];
    if (st.tool === 'river' || skip.has(st.id)) continue;
    const d = strokeDistance(st, project, p);
    if (d !== null && d <= Math.max(8, st.radiusKm * pxPerKm * 0.4)) return st.id;
  }
  return null;
}

/** Longitudes made continuous along a path (no jump of 360° where it crosses the date line). */
function unwrapped(path: readonly LL[]): LL[] {
  const out: LL[] = [];
  for (const [lon, lat] of path) {
    let x = lon;
    if (out.length) { const prev = out[out.length - 1][0]; while (x - prev > 180) x -= 360; while (x - prev < -180) x += 360; }
    out.push([x, lat]);
  }
  return out;
}
const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;
const clampLat = (lat: number) => Math.max(-89.9, Math.min(89.9, lat));

/** The middle of a stroke (map position): the middle of the box round its points. */
export function strokeCentre(path: readonly LL[]): LL {
  const u = unwrapped(path);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of u) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return [wrapLon((x0 + x1) / 2), (y0 + y1) / 2];
}

/** A stroke's path moved by so many degrees east and north (its shape kept). */
export function movedPath(path: readonly LL[], dLon: number, dLat: number): LL[] {
  return unwrapped(path).map(([lon, lat]) => [wrapLon(lon + dLon), clampLat(lat + dLat)]);
}

/**
 * A stroke made bigger or smaller about its middle by `factor`: its path and its brush's width together, so a
 * mountain range keeps its look, only larger. (Kept between a twentieth and twenty times; a brush of at least 1 km.)
 */
export function scaledStroke(path: readonly LL[], radiusKm: number, factor: number): { path: LL[]; radiusKm: number } {
  const f = Math.max(0.05, Math.min(20, Number.isFinite(factor) ? factor : 1));
  const u = unwrapped(path), [cx, cy] = strokeCentre(path);
  const c0 = u[0][0], cxu = cx + Math.round((c0 - cx) / 360) * 360;
  return {
    path: u.map(([lon, lat]) => [wrapLon(cxu + (lon - cxu) * f), clampLat(cy + (lat - cy) * f)]),
    radiusKm: Math.max(1, Math.min(5000, radiusKm * f)),
  };
}

/** Where a chosen stroke's handle for resizing is drawn (screen): below and right of its points, past its brush's reach. */
export function resizeHandle(path: readonly LL[], project: Project, radiusPx: number): Px | null {
  const q = path.map((ll) => project(ll)).filter((x): x is Px => !!x);
  if (!q.length) return null;
  let x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of q) { x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const r = Math.max(10, Math.min(radiusPx, 400)) * Math.SQRT1_2;
  return [x1 + r, y1 + r];
}
