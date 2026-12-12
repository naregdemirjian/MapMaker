// What the things of a flat map are (D381 step 4): the classes of roads, the kinds of land cover, buildings and
// names, with their sizes in metres; their shapes as drawn (roads smoothed, rivers widening to their mouth); where
// water is (for bridges, and to keep trees off it); trees and patterns scattered in an area from a seed; and the
// generators that save the slow part: a street grid, houses along a road, a block filled with houses.
import type { World } from '../world-model/world.ts';
import { flatOf, thingsOf, thingsIn, type Thing, type NewThing } from './flat.ts';
import { heightsOf, heightAt, lakeOutline, type Heights } from './flat-ground.ts';

export type BBox = [number, number, number, number];

// ------------------------------------------------------------------------------------------------ roads

export interface RoadClass { id: string; name: string; width: number; rank: number; style: 'road' | 'dash' | 'rail' | 'wall' | 'hedge'; fill: string; casing?: string; minPx: number; hideBelow: number }
export const ROAD_CLASSES: RoadClass[] = [
  { id: 'main', name: 'Main road', width: 12, rank: 6, style: 'road', fill: '#f6d36b', casing: '#8a6a32', minPx: 1.6, hideBelow: 0 },
  { id: 'road', name: 'Road', width: 8, rank: 5, style: 'road', fill: '#ffffff', minPx: 1.2, hideBelow: 0 },
  { id: 'street', name: 'Street', width: 6, rank: 4, style: 'road', fill: '#ffffff', minPx: 0.8, hideBelow: 0.25 },
  { id: 'lane', name: 'Lane', width: 4, rank: 3, style: 'road', fill: '#fbf8f0', minPx: 0.6, hideBelow: 0.4 },
  { id: 'track', name: 'Track', width: 3, rank: 2, style: 'dash', fill: '#8a6a45', minPx: 0.8, hideBelow: 0.3 },
  { id: 'path', name: 'Path', width: 1.5, rank: 1, style: 'dash', fill: '#7a5a3a', minPx: 0.7, hideBelow: 0.2 },
  { id: 'rail', name: 'Railway', width: 3, rank: 7, style: 'rail', fill: '#222222', minPx: 1.5, hideBelow: 0 },
  { id: 'wall', name: 'Wall', width: 2.5, rank: 0, style: 'wall', fill: '#4f4036', minPx: 1, hideBelow: 0.1 },
  { id: 'hedge', name: 'Hedge or fence', width: 2, rank: 0, style: 'hedge', fill: '#5f8a45', minPx: 1, hideBelow: 0.25 },
];
export const roadClass = (id: unknown): RoadClass => ROAD_CLASSES.find((k) => k.id === id) ?? ROAD_CLASSES[1];

/** Chaikin's corner cutting: a road drawn through clicked points made smooth (its ends kept). */
export function chaikin(g: number[], passes = 3): number[] {
  let a = g;
  for (let k = 0; k < passes; k++) {
    if (a.length < 6) return a;
    const b = [a[0], a[1]];
    for (let i = 0; i + 2 < a.length; i += 2) {
      const x0 = a[i], y0 = a[i + 1], x1 = a[i + 2], y1 = a[i + 3];
      b.push(0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1, 0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1);
    }
    b.push(a[a.length - 2], a[a.length - 1]);
    // (The first and last cuts replace the ends' neighbours, keeping the ends where they were.)
    b.splice(2, 2); b.splice(b.length - 4, 2);
    a = b;
  }
  return a;
}
const smoothCache = new WeakMap<Thing, number[]>();
/** A road as drawn: smoothed through its points, unless it is to be straight. */
export function smoothRoad(t: Thing): number[] {
  let s = smoothCache.get(t);
  if (!s) smoothCache.set(t, (s = t.props.straight ? t.geom : chaikin(t.geom, 3)));
  return s;
}

// ------------------------------------------------------------------------------------------------ land cover

export interface Cover { id: string; name: string; fill: string; mark: string; pattern: 'trees' | 'rows' | 'dots' | 'tufts' | 'marsh' | 'rocks' | 'none'; spacing: number; tree?: string; treeEdge?: string; edge?: string; edgeWidth?: number; dash?: number[]; film?: string }
export const COVERS: Cover[] = [
  { id: 'wood', name: 'Wood', fill: '#cfe2b6', mark: '#7da462', pattern: 'trees', spacing: 11, tree: '#a9cc8d', treeEdge: '#6c9856', film: '#1e3524' },
  { id: 'pine', name: 'Pine wood', fill: '#c4dab4', mark: '#5f8a55', pattern: 'trees', spacing: 8, tree: '#8fb87f', treeEdge: '#4f7d48', film: '#1a3122' },
  { id: 'orchard', name: 'Orchard', fill: '#e1ebbf', mark: '#86a868', pattern: 'trees', spacing: 9, tree: '#c3db9f', treeEdge: '#86a868', film: '#2a3424' },
  { id: 'scrub', name: 'Scrub', fill: '#e2e8c4', mark: '#97ad74', pattern: 'trees', spacing: 18, tree: '#cbdcaa', treeEdge: '#97ad74', film: '#28302a' },
  { id: 'field', name: 'Fields', fill: '#efe6c2', mark: 'rgba(170,150,95,0.55)', pattern: 'rows', spacing: 7, edge: '#97b070', edgeWidth: 1.4, dash: [1, 2.5], film: '#2a2a22' },
  { id: 'meadow', name: 'Meadow', fill: '#e6eec8', mark: 'rgba(110,150,80,0.6)', pattern: 'tufts', spacing: 14, film: '#252c22' },
  { id: 'marsh', name: 'Marsh', fill: '#dce9df', mark: 'rgba(60,120,150,0.6)', pattern: 'marsh', spacing: 12, film: '#1c2a2a' },
  { id: 'park', name: 'Park', fill: '#d4e8bf', mark: '#84a96b', pattern: 'trees', spacing: 30, tree: '#b3d39b', treeEdge: '#7aa262', edge: '#9fbf86', film: '#1f3024' },
  { id: 'garden', name: 'Gardens', fill: '#e3edcb', mark: '#9cb985', pattern: 'trees', spacing: 16, tree: '#c8dfb2', treeEdge: '#9cb985', film: '#262f25' },
  { id: 'sand', name: 'Sand', fill: '#f2e4b8', mark: 'rgba(170,140,80,0.55)', pattern: 'dots', spacing: 8, film: '#34301f' },
  { id: 'rock', name: 'Rock', fill: '#dedad2', mark: 'rgba(100,95,88,0.6)', pattern: 'rocks', spacing: 12, film: '#2e2d2b' },
  { id: 'built', name: 'Built land', fill: '#e7ddd2', mark: '#c9b9a8', pattern: 'none', spacing: 10, film: '#26262a' },
  { id: 'yard', name: 'Yards and squares', fill: '#ece6dc', mark: '#cdbfae', pattern: 'none', spacing: 10, edge: '#cdbfae', film: '#202023' },
];
export const coverOf = (id: unknown): Cover => COVERS.find((k) => k.id === id) ?? COVERS[0];

// ------------------------------------------------------------------------------------------------ buildings and names

export interface BuildingClass { id: string; name: string; landmark: boolean; symbol?: string }
export const BUILDING_CLASSES: BuildingClass[] = [
  { id: 'house', name: 'House', landmark: false }, { id: 'barn', name: 'Barn or shed', landmark: false }, { id: 'hall', name: 'Hall', landmark: false },
  { id: 'warehouse', name: 'Warehouse', landmark: false }, { id: 'church', name: 'Church', landmark: true, symbol: 'religious-christian' },
  { id: 'temple', name: 'Temple', landmark: true, symbol: 'place-of-worship' }, { id: 'castle', name: 'Castle', landmark: true, symbol: 'castle' },
  { id: 'tower', name: 'Tower', landmark: true, symbol: 'tower' }, { id: 'mill', name: 'Mill', landmark: true, symbol: 'windmill' },
  { id: 'lighthouse', name: 'Lighthouse', landmark: true, symbol: 'lighthouse' }, { id: 'townhall', name: 'Town hall', landmark: true, symbol: 'town-hall' },
  { id: 'ruin', name: 'Ruin', landmark: true, symbol: 'ruins' },
];
export const buildingClass = (id: unknown): BuildingClass => BUILDING_CLASSES.find((k) => k.id === id) ?? BUILDING_CLASSES[0];

/** Kinds of names: their size on the ground for a map 6 km across (scaled with the map), font and manner. */
export interface NameKind { id: string; name: string; size: number; font: string; weight: string; italic: boolean; caps: boolean; spacing: number; colour: 'ink' | 'water' | 'land'; centred: boolean; /** On the screen, px: never smaller or larger, whatever the zoom. */ px: [number, number] }
export const NAME_KINDS: NameKind[] = [
  { id: 'town', name: 'Town or city', size: 72, font: '"Georgia", serif', weight: '600', italic: false, caps: true, spacing: 0.32, colour: 'ink', centred: true, px: [15, 46] },
  { id: 'village', name: 'Village', size: 42, font: '"Georgia", serif', weight: '600', italic: false, caps: false, spacing: 0, colour: 'ink', centred: false, px: [12, 28] },
  { id: 'district', name: 'District', size: 34, font: '"Inter", system-ui, sans-serif', weight: '500', italic: false, caps: true, spacing: 0.45, colour: 'ink', centred: true, px: [11, 30] },
  { id: 'place', name: 'Place', size: 26, font: '"Inter", system-ui, sans-serif', weight: '500', italic: false, caps: false, spacing: 0, colour: 'ink', centred: false, px: [10, 18] },
  { id: 'water', name: 'Water', size: 38, font: '"Georgia", serif', weight: '400', italic: true, caps: false, spacing: 0, colour: 'water', centred: true, px: [11, 28] },
  { id: 'land', name: 'Wood, hill or field', size: 30, font: '"Georgia", serif', weight: '400', italic: true, caps: false, spacing: 0, colour: 'land', centred: true, px: [11, 24] },
  { id: 'label', name: 'Label', size: 22, font: '"Inter", system-ui, sans-serif', weight: '400', italic: false, caps: false, spacing: 0, colour: 'ink', centred: true, px: [10, 18] },
];
export const nameKind = (id: unknown): NameKind => NAME_KINDS.find((k) => k.id === id) ?? NAME_KINDS[3];
/** A size for a name or a symbol on a map of this size (metres), from its size on a map 6 km across. */
export const sizeForMap = (base: number, mapLong: number) => Math.round(base * Math.max(0.05, mapLong / 6000) * 10) / 10;

// ------------------------------------------------------------------------------------------------ geometry

const bboxCache = new WeakMap<Thing, BBox>();
export function bboxOf(t: Thing): BBox {
  let b = bboxCache.get(t);
  if (b) return b;
  const g = t.kind === 'road' ? smoothRoad(t) : t.geom;
  b = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.length; i += 2) { if (g[i] < b[0]) b[0] = g[i]; if (g[i] > b[2]) b[2] = g[i]; if (g[i + 1] < b[1]) b[1] = g[i + 1]; if (g[i + 1] > b[3]) b[3] = g[i + 1]; }
  const pad = t.kind === 'river' ? Number(t.props.mouth ?? 12) : t.kind === 'road' ? Number(t.props.width ?? roadClass(t.props.cls).width) : t.kind === 'picture' ? Math.hypot(Number(t.props.w ?? 100), Number(t.props.h ?? 100)) / 2 : 0;
  b = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
  bboxCache.set(t, b);
  return b;
}
export function pointInRing(g: number[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) {
    const xi = g[i], yi = g[i + 1], xj = g[j], yj = g[j + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** A ring's area (m², positive). */
export function ringArea(g: number[]): number {
  let a = 0;
  for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) a += g[j] * g[i + 1] - g[i] * g[j + 1];
  return Math.abs(a) / 2;
}
/** How far a place is from a segment. */
export function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
/** The nearest point of a polyline to a place: the point, the distance, the segment and how far along it. */
export function nearestOnLine(g: number[], px: number, py: number): { x: number; y: number; d: number; seg: number; t: number } {
  let best = { x: g[0], y: g[1], d: Infinity, seg: 0, t: 0 };
  for (let i = 0; i + 2 < g.length; i += 2) {
    const ax = g[i], ay = g[i + 1], dx = g[i + 2] - ax, dy = g[i + 3] - ay, L2 = dx * dx + dy * dy || 1e-12;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)), x = ax + t * dx, y = ay + t * dy, d = Math.hypot(px - x, py - y);
    if (d < best.d) best = { x, y, d, seg: i / 2, t };
  }
  return best;
}
/** Length of a polyline, metres. */
export function lineLength(g: number[]): number { let L = 0; for (let i = 2; i < g.length; i += 2) L += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]); return L; }

// ------------------------------------------------------------------------------------------------ rivers and water

/** A line with points put in so that none of its pieces is longer than `step`. */
export function densify(g: number[], step: number): number[] {
  if (!(step > 0) || g.length < 4) return g;
  const out = [g[0], g[1]];
  for (let i = 2; i < g.length; i += 2) {
    const dx = g[i] - g[i - 2], dy = g[i + 1] - g[i - 1], k = Math.ceil(Math.hypot(dx, dy) / step);
    for (let j = 1; j <= k; j++) out.push(g[i - 2] + (dx * j) / k, g[i - 1] + (dy * j) / k);
  }
  return out;
}
const riverCache = new WeakMap<Thing, number[]>();
/** A river's water between its banks: from `source` metres wide at its first point to `mouth` at its last. */
export function riverOutline(t: Thing): number[] {
  let r = riverCache.get(t);
  if (r) return r;
  const c = chaikin(t.geom, 2), total = lineLength(c) || 1;
  // (Points no further apart than a fortieth of its length, so that it widens smoothly along long straight stretches.)
  const g = densify(c, total / 40), n = g.length / 2;
  const w0 = Number(t.props.source ?? 2), w1 = Number(t.props.mouth ?? 12);
  const left: number[] = [], right: number[] = [];
  let along = 0;
  for (let i = 0; i < n; i++) {
    if (i) along += Math.hypot(g[i * 2] - g[i * 2 - 2], g[i * 2 + 1] - g[i * 2 - 1]);
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    let dx = g[b * 2] - g[a * 2], dy = g[b * 2 + 1] - g[a * 2 + 1];
    const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    // (Widening with the square root of the way run: a river grows quickly near its source, slowly further on.)
    const hw = (w0 + (w1 - w0) * Math.sqrt(along / total)) / 2;
    left.push(g[i * 2] - dy * hw, g[i * 2 + 1] + dx * hw);
    right.push(g[i * 2] + dy * hw, g[i * 2 + 1] - dx * hw);
  }
  r = [...left];
  for (let i = n - 1; i >= 0; i--) r.push(right[i * 2], right[i * 2 + 1]);
  riverCache.set(t, r);
  return r;
}

export interface WaterIndex { key: string; step: number; hs: Heights | null; sea: number; rings: Array<{ ring: number[]; box: BBox }> }
const waterCache = new WeakMap<World, Map<string, WaterIndex>>();
/** Where the water of a flat map is: the sea (its ground below the sea level), lakes, rivers. */
export function waterIndex(world: World, spaceId: string): WaterIndex {
  const sp = world.get('map_space', spaceId), f = flatOf(sp), hs = heightsOf(world, spaceId);
  const key = `${world.tableRevision('flat_thing')}|${hs?.key ?? ''}|${f?.ground?.sea ?? 0}`;
  let m = waterCache.get(world);
  if (!m) waterCache.set(world, (m = new Map()));
  const kept = m.get(spaceId);
  if (kept && kept.key === key) return kept;
  const rings: WaterIndex['rings'] = [];
  let finest = Infinity;
  for (const t of thingsOf(world, spaceId)) {
    if (t.kind === 'lake') rings.push({ ring: t.geom, box: bboxOf(t) });
    else if (t.kind === 'river') { const r = riverOutline(t); rings.push({ ring: r, box: bboxOf(t) }); finest = Math.min(finest, Number(t.props.mouth ?? 12)); }
  }
  const step = Math.max(0.5, Math.min(hs?.cell ?? 5, finest / 3, 5));
  const w: WaterIndex = { key, step, hs: f?.ground ? hs : null, sea: f?.ground?.sea ?? 0, rings };
  m.set(spaceId, w);
  return w;
}
export function isWaterAt(w: WaterIndex, x: number, y: number): boolean {
  if (w.hs && heightAt(w.hs, x, y) < w.sea) return true;
  for (const r of w.rings) if (x >= r.box[0] && x <= r.box[2] && y >= r.box[1] && y <= r.box[3] && pointInRing(r.ring, x, y)) return true;
  return false;
}

// ------------------------------------------------------------------------------------------------ what lies in an area

function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const seedOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** Where roads and buildings are, on a coarse grid (trees and patterns keep off them). */
interface Obstacles { key: string; cell: number; x0: number; y0: number; cols: number; rows: number; mask: Uint8Array }
const obstacleCache = new WeakMap<World, Map<string, Obstacles>>();
function obstaclesOf(world: World, spaceId: string): Obstacles | null {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) return null;
  const key = `${world.tableRevision('flat_thing')}`;
  let m = obstacleCache.get(world);
  if (!m) obstacleCache.set(world, (m = new Map()));
  const kept = m.get(spaceId);
  if (kept && kept.key === key) return kept;
  const cell = Math.max(1, Math.sqrt((f.width * f.height) / 4_000_000));
  const cols = Math.ceil(f.width / cell), rows = Math.ceil(f.height / cell), mask = new Uint8Array(cols * rows);
  const x0 = -f.width / 2, y0 = f.height / 2;
  const mark = (x: number, y: number) => { const c = Math.floor((x - x0) / cell), r = Math.floor((y0 - y) / cell); if (c >= 0 && r >= 0 && c < cols && r < rows) mask[r * cols + c] = 1; };
  for (const t of thingsOf(world, spaceId)) {
    if (t.kind === 'road') {
      const g = smoothRoad(t), hw = Number(t.props.width ?? roadClass(t.props.cls).width) / 2 + cell * 0.5;
      for (let i = 0; i + 2 < g.length; i += 2) {
        const ax = g[i], ay = g[i + 1], bx = g[i + 2], by = g[i + 3], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / (cell * 0.5)));
        for (let k = 0; k <= n; k++) { const px = ax + ((bx - ax) * k) / n, py = ay + ((by - ay) * k) / n; for (let dy = -hw; dy <= hw; dy += cell * 0.7) for (let dx = -hw; dx <= hw; dx += cell * 0.7) if (dx * dx + dy * dy <= hw * hw) mark(px + dx, py + dy); }
      }
    } else if (t.kind === 'building') {
      const b = bboxOf(t);
      for (let y = b[1]; y <= b[3] + cell; y += cell * 0.7) for (let x = b[0]; x <= b[2] + cell; x += cell * 0.7) if (pointInRing(t.geom, x, y)) mark(x, y);
    }
  }
  const o = { key, cell, x0, y0, cols, rows, mask };
  m.set(spaceId, o);
  return o;
}
const blocked = (o: Obstacles | null, x: number, y: number) => { if (!o) return false; const c = Math.floor((x - o.x0) / o.cell), r = Math.floor((o.y0 - y) / o.cell); return c >= 0 && r >= 0 && c < o.cols && r < o.rows && o.mask[r * o.cols + c] === 1; };

const scatterCache = new WeakMap<Thing, { key: string; pts: Float32Array }>();
/**
 * Trees (or tufts, dots, rocks) scattered in an area from its seed, a spacing apart (jittered), kept off roads,
 * buildings and water: [x, y, size 0..1, …]. At most 40,000 (a larger area gets them further apart).
 */
export function scatterInArea(world: World, spaceId: string, t: Thing, spacing: number, water: WaterIndex): Float32Array {
  const o = obstaclesOf(world, spaceId);
  const key = `${spacing}|${o?.key ?? ''}|${water.key}`;
  const kept = scatterCache.get(t);
  if (kept && kept.key === key) return kept.pts;
  const b = bboxOf(t), area = ringArea(t.geom);
  const s = Math.max(spacing, Math.sqrt(area / 40000));
  const rnd = mulberry(Number(t.props.seed ?? seedOf(t.id)));
  const out: number[] = [];
  for (let y = b[1] + s / 2; y < b[3]; y += s * 0.87) for (let x = b[0] + s / 2 + ((Math.round((y - b[1]) / (s * 0.87)) % 2) * s) / 2; x < b[2]; x += s) {
    const px = x + (rnd() - 0.5) * s * 0.7, py = y + (rnd() - 0.5) * s * 0.7, k = rnd();
    if (!pointInRing(t.geom, px, py) || blocked(o, px, py) || isWaterAt(water, px, py)) continue;
    out.push(px, py, k);
  }
  const pts = new Float32Array(out);
  scatterCache.set(t, { key, pts });
  return pts;
}

/** A field's rows: parallel segments across its box at its angle (cut to the field when drawn), [x0, y0, x1, y1, …]. */
const rowCache = new WeakMap<Thing, { key: number; rows: number[] }>();
export function fieldRows(t: Thing, spacing: number): number[] {
  const kept = rowCache.get(t);
  if (kept && kept.key === spacing) return kept.rows;
  const b = bboxOf(t), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, R = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2;
  const ang = t.props.angle !== undefined ? (Number(t.props.angle) * Math.PI) / 180 : (seedOf(t.id) % 180) * (Math.PI / 180);
  const dx = Math.cos(ang), dy = Math.sin(ang), rows: number[] = [];
  const s = Math.max(spacing, (2 * R) / 3000);
  for (let o = -R; o <= R; o += s) rows.push(cx - dy * o - dx * R, cy + dx * o - dy * R, cx - dy * o + dx * R, cy + dx * o + dy * R);
  rowCache.set(t, { key: spacing, rows });
  return rows;
}

// ------------------------------------------------------------------------------------------------ generators

/** Streets filling a rectangle (its corners `a` and `b`, turned `angleDeg`): every `spacing` metres both ways. */
export function streetGrid(a: [number, number], b: [number, number], spacing: number, angleDeg: number, cls = 'street'): NewThing[] {
  const ang = (angleDeg * Math.PI) / 180, ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux;
  // The rectangle in the turned frame.
  const pa = [a[0] * ux + a[1] * uy, a[0] * vx + a[1] * vy], pb = [b[0] * ux + b[1] * uy, b[0] * vx + b[1] * vy];
  const u0 = Math.min(pa[0], pb[0]), u1 = Math.max(pa[0], pb[0]), v0 = Math.min(pa[1], pb[1]), v1 = Math.max(pa[1], pb[1]);
  const back = (u: number, v: number) => [u * ux + v * vx, u * uy + v * vy];
  const out: NewThing[] = [];
  const n = (lo: number, hi: number) => Math.max(1, Math.round((hi - lo) / spacing));
  const nu = n(u0, u1), nv = n(v0, v1);
  for (let i = 0; i <= nu; i++) { const u = u0 + ((u1 - u0) * i) / nu; out.push({ kind: 'road', props: { cls, straight: true }, geom: [...back(u, v0), ...back(u, v1)] }); }
  for (let j = 0; j <= nv; j++) { const v = v0 + ((v1 - v0) * j) / nv; out.push({ kind: 'road', props: { cls, straight: true }, geom: [...back(u0, v), ...back(u1, v)] }); }
  return out;
}

/** A rectangle building (a ring) centred at (x, y), `w` along the direction `ang` and `d` deep. */
export function rectRing(x: number, y: number, w: number, d: number, ang: number): number[] {
  const ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux, hw = w / 2, hd = d / 2;
  return [x - ux * hw - vx * hd, y - uy * hw - vy * hd, x + ux * hw - vx * hd, y + uy * hw - vy * hd, x + ux * hw + vx * hd, y + uy * hw + vy * hd, x - ux * hw + vx * hd, y - uy * hw + vy * hd];
}

/**
 * Houses along a line (a road), both sides or one: fronts `frontage` metres wide (varied), `depth` deep, set back
 * from the road's edge, with gaps; kept off other roads, buildings and water.
 */
export function housesAlong(world: World, spaceId: string, line: number[], o: { roadWidth: number; frontage: number; depth: number; gap: number; setback: number; sides: 'both' | 'left' | 'right'; seed: number; skipId?: string }): NewThing[] {
  const out: NewThing[] = [];
  const water = waterIndex(world, spaceId);
  const rnd = mulberry(o.seed);
  const g = line, rings: number[][] = [];
  // (The roads and buildings near the line, a city's made ones among them: D391.)
  const reach = o.roadWidth + o.setback + o.depth + o.frontage + 60, lb: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 1 < g.length; i += 2) { lb[0] = Math.min(lb[0], g[i] - reach); lb[1] = Math.min(lb[1], g[i + 1] - reach); lb[2] = Math.max(lb[2], g[i] + reach); lb[3] = Math.max(lb[3], g[i + 1] + reach); }
  const others = thingsIn(world, spaceId, lb).filter((t) => (t.kind === 'road' && t.id !== o.skipId) || t.kind === 'building');
  const clear = (ring: number[]) => {
    for (let i = 0; i < ring.length; i += 2) if (isWaterAt(water, ring[i], ring[i + 1])) return false;
    const box = ringBox(ring);
    for (const t of others) {
      const b = bboxOf(t);
      if (b[0] > box[2] + 30 || b[2] < box[0] - 30 || b[1] > box[3] + 30 || b[3] < box[1] - 30) continue;
      // (Not touching another building: a gap of half a metre at least, D385.)
      if (t.kind === 'building') { if (ringsOverlap(ring, t.geom, 0.5)) return false; continue; }
      const rg = smoothRoad(t), hw = Number(t.props.width ?? roadClass(t.props.cls).width) / 2 + 1;
      for (let i = 0; i < ring.length; i += 2) if (nearestOnLine(rg, ring[i], ring[i + 1]).d < hw) return false;
    }
    for (const r of rings) if (ringsOverlap(ring, r, 0.5)) return false;
    return true;
  };
  for (const side of o.sides === 'both' ? [1, -1] : o.sides === 'left' ? [1] : [-1]) {
    let along = rnd() * o.gap;
    for (let i = 0; i + 2 < g.length; i += 2) {
      const ax = g[i], ay = g[i + 1], bx = g[i + 2], by = g[i + 3], L = Math.hypot(bx - ax, by - ay);
      if (L < 1e-6) continue;
      const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy * side, ny = ux * side;
      while (along < L) {
        const w = o.frontage * (0.75 + 0.5 * rnd()), d = o.depth * (0.8 + 0.4 * rnd());
        if (along + w > L) break;
        const mx = ax + ux * (along + w / 2), my = ay + uy * (along + w / 2), off = o.roadWidth / 2 + o.setback + d / 2;
        const ring = rectRing(mx + nx * off, my + ny * off, w, d, Math.atan2(uy, ux));
        if (clear(ring)) { rings.push(ring); out.push({ kind: 'building', props: { cls: 'house' }, geom: ring }); }
        along += w + o.gap * (0.4 + rnd());
      }
      along -= L;
    }
  }
  return out;
}

function ringBox(g: number[]): BBox {
  const b: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.length; i += 2) { b[0] = Math.min(b[0], g[i]); b[1] = Math.min(b[1], g[i + 1]); b[2] = Math.max(b[2], g[i]); b[3] = Math.max(b[3], g[i + 1]); }
  return b;
}
/** Whether two outlines (taken as convex) come closer than `gap` metres: no line between them keeps them apart. */
export function ringsOverlap(a: number[], b: number[], gap = 0): boolean {
  for (const g of [a, b]) {
    for (let i = 0; i < g.length; i += 2) {
      const j = (i + 2) % g.length, ex = g[j] - g[i], ey = g[j + 1] - g[i + 1], L = Math.hypot(ex, ey);
      if (L < 1e-9) continue;
      const nx = -ey / L, ny = ex / L;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (let k = 0; k < a.length; k += 2) { const p = a[k] * nx + a[k + 1] * ny; a0 = Math.min(a0, p); a1 = Math.max(a1, p); }
      for (let k = 0; k < b.length; k += 2) { const p = b[k] * nx + b[k + 1] * ny; b0 = Math.min(b0, p); b1 = Math.max(b1, p); }
      if (a1 + gap <= b0 || b1 + gap <= a0) return false;
    }
  }
  return true;
}

/**
 * A picture on the ground lined up by two points (D386): the points `a` and `b` on it (plan metres, as it lies now)
 * go to `a2` and `b2`; it is moved, scaled and turned as one (its middle, width, height and turn, clockwise in
 * degrees as the map shows it). Null when the two points are the same.
 */
export function lineUp(p: { x: number; y: number; w: number; h: number; rot: number }, a: [number, number], b: [number, number], a2: [number, number], b2: [number, number]): { x: number; y: number; w: number; h: number; rot: number } | null {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]);
  if (d < 1e-6 || d2 < 1e-6) return null;
  const k = d2 / d, turn = Math.atan2(b2[1] - a2[1], b2[0] - a2[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
  const c = Math.cos(turn), s = Math.sin(turn), mx = p.x - a[0], my = p.y - a[1];
  // (The plan turns anticlockwise for a positive angle, y running north; the picture's turn is clockwise.)
  let rot = p.rot - (turn * 180) / Math.PI;
  rot = ((((rot + 180) % 360) + 360) % 360) - 180;
  return { x: a2[0] + k * (mx * c - my * s), y: a2[1] + k * (mx * s + my * c), w: p.w * k, h: p.h * k, rot };
}

/** A block (a ring drawn round it) filled with houses along its edges, yards behind them. */
export function fillBlock(world: World, spaceId: string, ring: number[], o: { frontage: number; depth: number; gap: number; seed: number }): NewThing[] {
  // Inside the block, houses face its edges: the ring walked so that the inside is on the left.
  let a = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) a += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  const g = a < 0 ? ring : reverseRing(ring);
  const closed = [...g, g[0], g[1]];
  return housesAlong(world, spaceId, closed, { roadWidth: 0, frontage: o.frontage, depth: o.depth, gap: o.gap, setback: 0.5, sides: 'right', seed: o.seed }).filter((t) => {
    for (let i = 0; i < t.geom.length; i += 2) if (!pointInRing(ring, t.geom[i], t.geom[i + 1])) return false;
    return true;
  });
}
function reverseRing(r: number[]): number[] { const out: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) out.push(r[i], r[i + 1]); return out; }

/**
 * The block of land round a place, closed in by roads, rivers and lakes (D385): its outline along the roads' edges,
 * or null when the place is on a road or the land round it is open (no block within `reach` metres).
 */
export function blockAt(world: World, spaceId: string, x: number, y: number, reach = 320): number[] | null {
  const cell = Math.max(0.5, reach / 400), n = Math.ceil((2 * reach) / cell);
  const hs: Heights = { cols: n, rows: n, cell, x0: x - (n * cell) / 2, y0: y + (n * cell) / 2, h: new Float32Array(n * n), key: '', min: 0, max: 1 };
  // (A road or river closes the block along its edge; a lake fills its cells.)
  const line = (g: number[], half: number) => {
    // (The block's edge a pavement's width from the road's: houses there are clear of it, as housesAlong asks.)
    const r = half + Math.max(1.5, cell * 1.5);
    for (let i = 0; i + 3 < g.length; i += 2) {
      const ax = g[i], ay = g[i + 1], bx = g[i + 2], by = g[i + 3];
      const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - hs.x0) / cell)), c1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + r - hs.x0) / cell));
      const r0 = Math.max(0, Math.floor((hs.y0 - Math.max(ay, by) - r) / cell)), r1 = Math.min(n - 1, Math.ceil((hs.y0 - Math.min(ay, by) + r) / cell));
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) {
        const px = hs.x0 + (cc + 0.5) * cell, py = hs.y0 - (rr + 0.5) * cell;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
        if (Math.hypot(px - ax - t * dx, py - ay - t * dy) <= r) hs.h[rr * n + cc] = 1;
      }
    }
  };
  const box: BBox = [hs.x0, hs.y0 - n * cell, hs.x0 + n * cell, hs.y0];
  for (const t of thingsIn(world, spaceId, box)) {
    const b = bboxOf(t);
    if (b[2] < box[0] || b[0] > box[2] || b[3] < box[1] || b[1] > box[3]) continue;
    if (t.kind === 'road') line(smoothRoad(t), Number(t.props.width ?? roadClass(t.props.cls).width) / 2);
    else if (t.kind === 'river') line(t.geom, Number(t.props.mouth ?? 12) / 2);
    else if (t.kind === 'lake') {
      for (let rr = 0; rr < n; rr++) for (let cc = 0; cc < n; cc++) {
        const px = hs.x0 + (cc + 0.5) * cell, py = hs.y0 - (rr + 0.5) * cell;
        if (px >= b[0] && px <= b[2] && py >= b[1] && py <= b[3] && pointInRing(t.geom, px, py)) hs.h[rr * n + cc] = 1;
      }
    }
  }
  const ring = lakeOutline(hs, x, y, 0.5);
  return ring && ring.length >= 6 ? ring : null;
}

/** The direction (radians) of the road nearest a place, within `reach` metres; null when none is that close. */
export function streetDirection(world: World, spaceId: string, x: number, y: number, reach: number): number | null {
  let best: { d: number; ang: number } | null = null;
  for (const t of thingsIn(world, spaceId, [x - reach, y - reach, x + reach, y + reach])) {
    if (t.kind !== 'road') continue;
    const g = smoothRoad(t), n = nearestOnLine(g, x, y);
    if (n.d <= reach && (!best || n.d < best.d)) { const i = n.seg * 2; best = { d: n.d, ang: Math.atan2(g[i + 3] - g[i + 1], g[i + 2] - g[i]) }; }
  }
  return best ? best.ang : null;
}

/** The nearest point of any road to a place within `reach` (for joining roads at shared points). */
export function snapToRoad(world: World, spaceId: string, x: number, y: number, reach: number, skip?: string): [number, number] | null {
  let best: { d: number; p: [number, number] } | null = null;
  for (const t of thingsIn(world, spaceId, [x - reach, y - reach, x + reach, y + reach])) {
    if (t.kind !== 'road' || t.id === skip) continue;
    // Its points first (ends and corners: real junctions), then anywhere along it.
    for (let i = 0; i < t.geom.length; i += 2) { const d = Math.hypot(t.geom[i] - x, t.geom[i + 1] - y); if (d <= reach && (!best || d < best.d * 0.6)) best = { d, p: [t.geom[i], t.geom[i + 1]] }; }
    const n = nearestOnLine(smoothRoad(t), x, y);
    if (n.d <= reach * 0.6 && (!best || n.d < best.d)) best = { d: n.d, p: [n.x, n.y] };
  }
  return best ? best.p : null;
}
