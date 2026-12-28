// The ground under a city, as its plan asks for it (D8080): left as it is, eased until its streets can climb it, or made
// level; a part of the city may ask for its own. What that comes to is worked out from the land, the outline and the
// waters (`flat-ease.ts`), read by the sketch before anything is built, and kept with the city as a layer over the land
// when it is built (`flat-ground.ts`): never written into the land.
import type { World, Tx } from '../world-model/world.ts';
import { FLAT_TILE, flatOf, seaNow, thingsOf } from './flat.ts';
import { easeGone, easesOf, easeSpace, heightsOf, keepTile, landUnder, tileId, type Heights } from './flat-ground.ts';
import { fineWindow, sharedOut, tilesOf } from './flat-grown.ts';
import { easeBand, eased, easing, type EaseAsk } from './flat-ease.ts';
import { bboxOf, riverOutline } from './flat-things.ts';
import type { Rings } from './flat-town-parts.ts';

/** What is done to the ground under a city or a part: left, eased (no steeper than its streets can climb), made level. */
export type GroundWay = 'leave' | 'ease' | 'level';
export interface GroundWish { way: GroundWay; /** The steepest slope it may keep, per cent (absent: its way's usual one). */ steep?: number }
export const GROUND_WAYS: ReadonlyArray<{ id: GroundWay; name: string; about: string }> = [
  { id: 'leave', name: 'Leave', about: 'The land stays as it is; streets too steep to climb become steps or are left out' },
  { id: 'ease', name: 'Ease', about: 'Steep slopes under the city are made gentle enough for its streets; hills stay hills, shores stay' },
  { id: 'level', name: 'Level', about: 'The ground under the city is made nearly flat' },
];
/** The steepest slope a way keeps when nothing else is said, per cent. */
export const usualSteep = (way: GroundWay): number => (way === 'level' ? 2 : 8);
/** A wish read from what was kept; null: none (a city with none stays on the land as it is, a part goes with its city). */
export function groundFrom(j: unknown): GroundWish | null {
  const o = (j && typeof j === 'object' ? j : {}) as Record<string, unknown>, steep = Number(o.steep);
  return o.way !== 'leave' && o.way !== 'ease' && o.way !== 'level' ? null : { way: o.way, ...(Number.isFinite(steep) && steep > 0 && o.way !== 'leave' ? { steep: Math.max(0.5, Math.min(30, steep)) } : {}) };
}
/** What of a city's plan the ground goes by. */
export interface CityOnGround { id: string; rings: Rings; rest: { ground?: GroundWish }; parts: ReadonlyArray<{ id: string; rings: Rings; ground?: GroundWish }>; /** What the layer it has was made from. */ eased?: string }
const LEFT: GroundWish = { way: 'leave' };
/** What is asked of the ground under a part (or the rest of the city). */
export const groundWish = (t: CityOnGround, part: string): GroundWish => t.parts.find((p) => p.id === part)?.ground ?? t.rest.ground ?? LEFT;
/** The same as a word for what a part is built from: nothing where the ground is left, so that a city built before this is as it was. */
export const groundSaid = (t: CityOnGround, part: string): Array<string | number> => { const g = groundWish(t, part); return g.way === 'leave' ? [] : [g.way, g.steep ?? usualSteep(g.way)]; };
const slopeOf = (g: GroundWish): number => (g.way === 'leave' ? 0 : (g.steep ?? usualSteep(g.way)) / 100);

/** What is to be worked out for a city's ground: a block of cells `f` times finer than the map's, its first the lattice's (`c0`, `r0`). `key` tells it from every other. */
export interface EaseTask extends EaseAsk { key: string; f: number; c0: number; r0: number }
/** No more cells than this are eased in one go: a map whose ground is kept finer than its cells is eased on the finest that fits. */
const MOST = 1.6e6;

/** A ring filled in on a block of cells, row by row. */
function fill(a: { cols: number; rows: number; cell: number }, x0: number, y0: number, g: readonly number[], put: (i: number) => void): void {
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < g.length; i += 2) { if (g[i] < lo) lo = g[i]; if (g[i] > hi) hi = g[i]; }
  for (let r = Math.max(0, Math.floor((y0 - hi) / a.cell)); r <= Math.min(a.rows - 1, Math.ceil((y0 - lo) / a.cell)); r++) {
    const y = y0 - (r + 0.5) * a.cell, xs: number[] = [];
    for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if (g[i + 1] > y !== g[j + 1] > y) xs.push(g[i] + ((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]));
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let c = Math.max(0, Math.ceil((xs[k] - x0) / a.cell - 0.5)); c <= Math.min(a.cols - 1, Math.floor((xs[k + 1] - x0) / a.cell - 0.5)); c++) put(r * a.cols + c);
  }
}
/** What a city's ground asks for, over the land without the city's own layer (null: it is left as it is everywhere). */
function taskFor(world: World, spaceId: string, t: CityOnGround, hs: Heights, sea: number): EaseTask | null {
  if (![t.rest, ...t.parts].some((w) => (w.ground?.way ?? 'leave') !== 'leave')) return null;
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of t.rings) for (let i = 0; i < r.length; i += 2) { box[0] = Math.min(box[0], r[i]); box[1] = Math.min(box[1], r[i + 1]); box[2] = Math.max(box[2], r[i]); box[3] = Math.max(box[3], r[i + 1]); }
  // How far the change can reach: by the heights in the city's box (the routine goes by those of its own ground, which are no more).
  let low = Infinity, high = -Infinity;
  for (let r = Math.max(0, Math.floor((hs.y0 - box[3]) / hs.cell)); r <= Math.min(hs.rows - 1, Math.ceil((hs.y0 - box[1]) / hs.cell)); r++) for (let c = Math.max(0, Math.floor((box[0] - hs.x0) / hs.cell)); c <= Math.min(hs.cols - 1, Math.ceil((box[2] - hs.x0) / hs.cell)); c++) { const v = Math.max(sea, hs.h[r * hs.cols + c]); if (v < low) low = v; if (v > high) high = v; }
  if (!(high > low)) return null;
  const pad = easeBand(hs.cell, low, high) + 3 * hs.cell, wide: [number, number, number, number] = [box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad];
  // The land there, at the finest cells it is kept at (as many as fit); beyond the map's edge the heights of the edge go on, so that what runs out there is ready when the map grows.
  const on = fineWindow(hs, wide, MOST), f = Math.round(hs.cell / on.cell), cell = on.cell, ox = hs.x0 - (hs.c0 ?? 0) * hs.cell, oy = hs.y0 + (hs.r0 ?? 0) * hs.cell;
  const c0 = Math.floor((wide[0] - ox) / hs.cell) * f, r0 = Math.floor((oy - wide[3]) / hs.cell) * f, cols = Math.ceil((wide[2] - ox) / hs.cell) * f - c0, rows = Math.ceil((oy - wide[1]) / hs.cell) * f - r0;
  if (cols < 3 || rows < 3 || cols * rows > 2 * MOST) return null;
  const h = new Float32Array(cols * rows), want = new Float32Array(cols * rows), wet = new Uint8Array(cols * rows), x0 = ox + c0 * cell, y0 = oy - r0 * cell, a: EaseTask = { cols, rows, cell, h, want, wet, sea, key: '', f, c0, r0 };
  const dc = Math.round((x0 - on.x0) / cell), dr = Math.round((on.y0 - y0) / cell);
  for (let r = 0, i = 0; r < rows; r++) { const o = Math.max(0, Math.min(on.rows - 1, r + dr)) * on.cols; for (let c = 0; c < cols; c++, i++) { const v = on.h[o + Math.max(0, Math.min(on.cols - 1, c + dc))]; h[i] = v; if (v < sea) wet[i] = 1; } }
  // Whose ground each cell is: a later part over an earlier one, within the city.
  const s = slopeOf(t.rest.ground ?? LEFT), city = new Uint8Array(cols * rows);
  for (const g of t.rings) fill(a, x0, y0, g, (i) => { city[i] = 1; want[i] = s; });
  for (const p of t.parts) if (p.ground) { const v = slopeOf(p.ground); for (const g of p.rings) fill(a, x0, y0, g, (i) => { if (city[i]) want[i] = v; }); } else for (const g of p.rings) fill(a, x0, y0, g, (i) => { if (city[i]) want[i] = s; });
  // The waters: a lake whole, a river as wide as it is and at least the cells it runs through.
  for (const th of thingsOf(world, spaceId)) {
    if (!(th.kind === 'lake' && th.geom.length >= 6) && !(th.kind === 'river' && th.geom.length >= 4)) continue;
    const b = bboxOf(th);
    if (b[0] > wide[2] || b[2] < wide[0] || b[1] > wide[3] || b[3] < wide[1]) continue;
    if (th.kind === 'lake') { fill(a, x0, y0, th.geom, (i) => { wet[i] = 1; }); continue; }
    fill(a, x0, y0, riverOutline(th), (i) => { wet[i] = 1; });
    for (let k = 0; k + 3 < th.geom.length; k += 2) {
      const dx = th.geom[k + 2] - th.geom[k], dy = th.geom[k + 3] - th.geom[k + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (cell / 2)));
      for (let q = 0; q <= n; q++) { const c = Math.floor((th.geom[k] + (dx * q) / n - x0) / cell), r = Math.floor((y0 - th.geom[k + 1] - (dy * q) / n) / cell); if (c >= 0 && r >= 0 && c < cols && r < rows) wet[r * cols + c] = 1; }
    }
  }
  let k = 17, m = 5;
  const sum = (v: Int32Array | Uint8Array) => { for (let i = 0; i < v.length; i++) { k = (Math.imul(k, 31) + v[i]) | 0; m = (Math.imul(m, 16777619) ^ v[i]) | 0; } };
  sum(new Int32Array(h.buffer)); sum(new Int32Array(want.buffer)); sum(wet);
  a.key = `${f}:${c0},${r0},${cols}x${rows}|${sea}|${(k >>> 0).toString(36)}${(m >>> 0).toString(36)}`;
  return a;
}

/** The ground a city is laid out and built on. */
export interface CityGround {
  /** The heights: with what the city asks of the ground where that is known, else (`todo`) the land under it. */
  hs: Heights;
  /** What the ground is made from, as one word ('' : it is left as it is). */
  key: string;
  /** To be worked out first (`easing`), and given to `knowEase`; asked again, the ground is then ready. */
  todo: EaseTask | null;
}
/** What was worked out last, by its key: the differences, and the heights with them. */
const known = new WeakMap<World, Map<string, { task: Pick<EaseTask, 'f' | 'c0' | 'r0' | 'cols' | 'rows' | 'cell' | 'key'>; d: Float32Array; on?: { from: string; hs: Heights } }>>();
export function knowEase(world: World, task: Pick<EaseTask, 'f' | 'c0' | 'r0' | 'cols' | 'rows' | 'cell' | 'key'>, d: Float32Array): void {
  let m = known.get(world);
  if (!m) known.set(world, (m = new Map()));
  const { f, c0, r0, cols, rows, cell, key } = task;
  m.delete(key); m.set(key, { task: { f, c0, r0, cols, rows, cell, key }, d });
  // (A great city's are some megabytes: the last few are enough for the plan's changes to and fro.)
  while (m.size > 6) m.delete(m.keys().next().value!);
}
/** Whether the layer kept with a city is the one made from `key` (one that came out empty has no rows, and says so; one let go with the whole land has none either, and does not). */
const NONE = '|none', stands = (world: World, spaceId: string, t: CityOnGround, key: string): boolean => t.eased === key + NONE || (t.eased === key && easesOf(world, spaceId).some((l) => l.town === t.id));
const tasks = new WeakMap<object, { world: World; at: string; ground: CityGround | null }>();
/** The ground under a city as its plan asks for it now (null: the map has none). Looked up once for a plan, the land and the waters as they are. */
export function groundFor(world: World, spaceId: string, t: CityOnGround): CityGround | null {
  const g = flatOf(world.get('map_space', spaceId))?.ground;
  if (!g) return null;
  const under = landUnder(world, spaceId, t.id)!, at = `${under.key}|${world.tableRevision('flat_thing')}|${seaNow(g)}`, had = tasks.get(t);
  if (had && had.world === world && had.at === at && !had.ground?.todo) return had.ground;
  const task = had?.world === world && had.at === at ? had.ground!.todo : taskFor(world, spaceId, t, under, seaNow(g)), done = task && known.get(world)?.get(task.key);
  let ground: CityGround;
  if (!task) ground = { hs: under, key: '', todo: null };
  else if (stands(world, spaceId, t, task.key)) ground = { hs: heightsOf(world, spaceId)!, key: task.key, todo: null };
  else if (done) {
    if (done.on?.from !== under.key) done.on = { from: under.key, hs: raised(under, done.task, done.d) };
    ground = { hs: done.on.hs, key: task.key, todo: null };
  } else ground = { hs: under, key: task.key, todo: task };
  tasks.set(t, { world, at, ground });
  return ground;
}
/** The land with the differences on it, as it is read once they are kept. */
function raised(hs: Heights, a: Pick<EaseTask, 'f' | 'c0' | 'r0' | 'cols' | 'rows' | 'cell' | 'key'>, d: Float32Array): Heights {
  const s = a.f === 1 ? { larger: tilesOf(a.c0, a.r0, a.cols, a.rows, d), finer: null } : sharedOut(a.cell * a.f, a.f, a.c0, a.r0, a.cols, a.rows, d);
  return withTiles(hs, a.f, s.larger, s.finer, `${hs.key}|on ${a.key}`);
}
function withTiles(hs: Heights, f: number, larger: Map<string, Float32Array>, finer: Map<string, Float32Array> | null, key: string): Heights {
  const T = FLAT_TILE, h = new Float32Array(hs.h), C0 = hs.c0 ?? 0, R0 = hs.r0 ?? 0;
  for (const [k, d] of larger) {
    const [i, j] = k.split(':').map(Number), x = i * T - C0, y = j * T - R0;
    for (let r = Math.max(0, -y); r < Math.min(T, hs.rows - y); r++) for (let c = Math.max(0, -x); c < Math.min(T, hs.cols - x); c++) { const v = d[r * T + c]; if (v !== 0) h[(y + r) * hs.cols + x + c] += v; }
  }
  const out: Heights = { ...hs, h, key };
  if (finer?.size && hs.kept) out.kept = hs.kept.map((l) => { if (l.f !== f) return l; const tiles = new Map(l.tiles); for (const [k, d] of finer) { const had = tiles.get(k); tiles.set(k, had ? had.map((v, q) => v + d[q]) : d); } return { ...l, tiles }; });
  let lo = Infinity, hi = -Infinity;
  for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; }
  out.min = lo; out.max = hi;
  return out;
}
/** What is to be worked out worked out, step by step; its end makes it known. */
export function* easingFor(world: World, task: EaseTask): Generator<void, void> { knowEase(world, task, yield* easing(task)); }
/** The ground at once (where nothing need be drawn between). */
export function groundReady(world: World, spaceId: string, t: CityOnGround): CityGround | null {
  const g = groundFor(world, spaceId, t);
  if (!g?.todo) return g;
  for (const _ of easingFor(world, g.todo)) void _;
  return groundFor(world, spaceId, t);
}

/**
 * The layer a city's plan asks for, kept with it in place of the one it had (within a step, before anything is built).
 * Gives what it was made from, for the plan (`eased`); undefined: the ground is left, and no layer is kept.
 */
export function layEase(tx: Tx, spaceId: string, t: CityOnGround): string | undefined {
  const g = groundReady(tx.world, spaceId, t);
  if (g?.key && stands(tx.world, spaceId, t, g.key)) return t.eased;
  const done = g?.key ? known.get(tx.world)!.get(g.key)! : null;
  if (!done) { easeGone(tx, spaceId, t.id); return undefined; }
  const { f, c0, r0, cols, rows, cell } = done.task, s = f === 1 ? { larger: tilesOf(c0, r0, cols, rows, done.d), finer: new Map<string, Float32Array>() } : sharedOut(cell * f, f, c0, r0, cols, rows, done.d), now = new Set<string>();
  for (const [q, tiles] of [[1, s.larger], [f, s.finer]] as const) for (const [k, d] of tiles) { const [i, j] = k.split(':').map(Number), space = easeSpace(spaceId, t.id, q); now.add(tileId(space, i, j)); keepTile(tx, space, i, j, d); }
  for (const l of easesOf(tx.world, spaceId)) if (l.town === t.id) for (const k of l.tiles.keys()) { const id = `${easeSpace(spaceId, t.id, l.f)}:${k}`; if (!now.has(id)) tx.remove('flat_tile', id); }
  return now.size ? g!.key : g!.key + NONE;
}

// ------------------------------------------------------------------------------------------------ on the side thread

/** What came of a task beside the thing asked for. */
export interface Eased { task: Pick<EaseTask, 'f' | 'c0' | 'r0' | 'cols' | 'rows' | 'cell' | 'key'>; d: Float32Array }
/** (On the side thread.) The ground of an ask made ready, if it is not: its heights are the eased ones from here on. */
export function easeFirst(ask: { hs: Heights | null; ease?: EaseTask }): Eased | null {
  const a = ask.ease;
  if (!a || !ask.hs) return null;
  const d = eased(a), { f, c0, r0, cols, rows, cell, key } = a;
  delete ask.ease;
  ask.hs = raised(ask.hs, a, d);
  return { task: { f, c0, r0, cols, rows, cell, key }, d };
}
/** (Back on the map's own.) The same for the ask that was sent, and known from here on. */
export function easeCame(world: World, ask: { hs: Heights | null; ease?: EaseTask }, came: Eased | undefined): void {
  if (!came || !ask.hs) return;
  knowEase(world, came.task, came.d);
  if (ask.ease?.key !== came.task.key) return;
  delete ask.ease;
  ask.hs = raised(ask.hs, came.task, came.d);
}
