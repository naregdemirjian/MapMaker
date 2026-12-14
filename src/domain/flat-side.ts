// The side view (D420): what stands within a band along a line drawn on a flat map, seen from the side. Across:
// the distance along the line; up: the ground under the line, and each building from the ground where it stands
// (and its level's height above it) to its top. Roads and areas on a level above or below the ground are decks and
// tunnels: slabs at their level. Buildings are listed far to near (the viewer stands to the right of the line as it
// is drawn), so the near ones are drawn over the far. Nothing is changed: a height dragged in the view is set with
// the ordinary change of a thing.
import type { World } from '../world-model/world.ts';
import { thingsIn, flatOf, seaNow, type Thing } from './flat.ts';
import { heightOf, levelOf, useKinds } from './flat-kinds.ts';
import { heightsOf, heightAt } from './flat-ground.ts';

/** How high a building of no known height is drawn, m (drawn faint, to tell it). */
export const SIDE_UNKNOWN = 4;
/** How many things a side view shows at most (the nearest to the line first). */
export const SIDE_MOST = 6000;

export interface SideItem {
  id: string; name: string; kind: 'building' | 'deck';
  /** From and to along the line, m. */
  a: number; b: number;
  /** Its foot and its top, m (the ground's heights). */
  base: number; top: number;
  /** How far from the line it stands, m (more: farther from the viewer). */
  depth: number;
  /** Whether its height is known (else it is drawn `SIDE_UNKNOWN` high). */
  known: boolean;
  /** The building's height, m (0 for a deck). */
  height: number;
}
export interface SideView {
  length: number;
  /** The ground under the line, a height every `step` metres from its start. */
  step: number; ground: number[];
  /** The sea's level, if the map has ground. */
  sea: number | null;
  items: SideItem[];
  /** The lowest and the highest of all that is shown, m. */
  low: number; high: number;
  /** Buildings left out because there are more than `SIDE_MOST`. */
  more: number;
}

/** The side view along a line (x0, y0, x1, y1), of what stands within `band` metres either side of it. */
export function sideView(world: World, spaceId: string, line: readonly number[], band: number, ok: (t: Thing) => boolean = () => true): SideView {
  useKinds(world);
  const f = flatOf(world.get('map_space', spaceId));
  const x0 = line[0], y0 = line[1], dx = line[2] - x0, dy = line[3] - y0, L = Math.hypot(dx, dy);
  const out: SideView = { length: L, step: 1, ground: [], sea: null, items: [], low: 0, high: 0, more: 0 };
  if (!f || !(L > 0)) return out;
  const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, w = Math.max(1, band);
  const hs = heightsOf(world, spaceId), at = (x: number, y: number) => (hs ? heightAt(hs, x, y) : 0);
  out.sea = hs && f.ground ? seaNow(f.ground) : null;
  out.step = Math.max(L / 600, 0.5);
  for (let k = 0; k * out.step <= L + 1e-6; k++) { const d = Math.min(L, k * out.step); out.ground.push(at(x0 + ux * d, y0 + uy * d)); }
  const zOf = new Map(f.levels.map((l) => [l.id, l.z]));
  const box: [number, number, number, number] = [Math.min(x0, x0 + dx) - w, Math.min(y0, y0 + dy) - w, Math.max(x0, x0 + dx) + w, Math.max(y0, y0 + dy) + w];
  const items: SideItem[] = [];
  for (const t of thingsIn(world, spaceId, box)) {
    if (!ok(t)) continue;
    const g = t.geom, z = zOf.get(levelOf(f, t)) ?? 0;
    if (t.kind === 'building' && g.length >= 6) {
      let a = Infinity, b = -Infinity, cx = 0, cy = 0;
      for (let i = 0; i < g.length; i += 2) { const s = (g[i] - x0) * ux + (g[i + 1] - y0) * uy; if (s < a) a = s; if (s > b) b = s; cx += g[i]; cy += g[i + 1]; }
      cx /= g.length / 2; cy /= g.length / 2;
      const depth = (cx - x0) * nx + (cy - y0) * ny;
      if (Math.abs(depth) > w || b < 0 || a > L) continue;
      const h = heightOf(t), base = at(cx, cy) + z;
      items.push({ id: t.id, name: t.name, kind: 'building', a, b, base, top: base + (h ?? SIDE_UNKNOWN), depth, known: h !== null, height: h ?? 0 });
      continue;
    }
    // A deck or a tunnel: a road or an area on a level that is not the ground's, where it passes through the band.
    if ((t.kind !== 'road' && t.kind !== 'area') || !z || g.length < 4) continue;
    let a = Infinity, b = -Infinity, dsum = 0, n = 0;
    const m = g.length, last = t.kind === 'area' ? m : m - 2;
    for (let i = 0; i < last; i += 2) {
      const j = (i + 2) % m;
      let s1 = (g[i] - x0) * ux + (g[i + 1] - y0) * uy, d1 = (g[i] - x0) * nx + (g[i + 1] - y0) * ny;
      let s2 = (g[j] - x0) * ux + (g[j + 1] - y0) * uy, d2 = (g[j] - x0) * nx + (g[j + 1] - y0) * ny;
      // (The part of this side within the band.)
      if ((d1 < -w && d2 < -w) || (d1 > w && d2 > w)) continue;
      for (const edge of [-w, w]) {
        if ((d1 - edge) * (d2 - edge) < 0) {
          const k = (edge - d1) / (d2 - d1), s = s1 + (s2 - s1) * k;
          if (edge < 0 ? d1 < edge : d1 > edge) { s1 = s; d1 = edge; } else { s2 = s; d2 = edge; }
        }
      }
      a = Math.min(a, s1, s2); b = Math.max(b, s1, s2); dsum += (d1 + d2) / 2; n++;
    }
    if (!n || b < 0 || a > L) continue;
    a = Math.max(0, a); b = Math.min(L, b);
    if (b - a < 0.5) { const mid = (a + b) / 2; a = mid - 0.5; b = mid + 0.5; }
    const mid = (a + b) / 2, top = at(x0 + ux * mid, y0 + uy * mid) + z;
    items.push({ id: t.id, name: t.name, kind: 'deck', a, b, base: top - 1, top, depth: dsum / n, known: true, height: 0 });
  }
  if (items.length > SIDE_MOST) {
    items.sort((p, q) => Math.abs(p.depth) - Math.abs(q.depth));
    out.more = items.length - SIDE_MOST;
    items.length = SIDE_MOST;
  }
  items.sort((p, q) => q.depth - p.depth || p.a - q.a);
  out.items = items;
  let low = Infinity, high = -Infinity;
  for (const v of out.ground) { if (v < low) low = v; if (v > high) high = v; }
  for (const it of items) { if (it.base < low) low = it.base; if (it.top > high) high = it.top; }
  if (out.sea !== null && low < out.sea) high = Math.max(high, out.sea);
  out.low = Number.isFinite(low) ? low : 0; out.high = Number.isFinite(high) ? high : 0;
  return out;
}

/** The item of a side view at a place (along, up), the nearest to the viewer first; `slack`: metres either way. */
export function sideItemAt(v: SideView, along: number, up: number, slack = 0): SideItem | null {
  for (let k = v.items.length - 1; k >= 0; k--) { const it = v.items[k]; if (along >= it.a - slack && along <= it.b + slack && up >= it.base - slack && up <= it.top + slack) return it; }
  return null;
}
