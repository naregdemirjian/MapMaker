// (D8064 to D8069) A flat map of any size: its frame made larger or smaller at any side, whenever the user likes. What lies on the map does not
// move: the frame does. Heights are kept on a lattice of cells counted from a corner of their own, things in plan metres,
// so nothing under them is rewritten; a smaller frame deletes nothing (what lies outside comes back when it grows
// again). Past its first size the hidden globe under the map (D44) grows with it: what is kept in its degrees
// (districts, fronts, places, cameras of shots) is carried to the same places of the plan in the same step.
import { World, Tx } from '../world-model/world.ts';
import type { EventRow } from '../world-model/schema.ts';
import { worldSettings } from '../world-model/world-settings.ts';
import { flatRadiusKm, type Camera } from '../render-engine/camera.ts';
import { lonLatToVec, vecToLonLat } from '../geo-kernel/vec.ts';
import { FLAT_TILE, flatOf, frameOf, groundCells, groundGrid, lonLatOfPlan, planOf, sizeWords, type CellRect, type CommandResult, type FlatGround, type FlatSettings } from './flat.ts';
import { paintKept } from './flat-paint.ts';
import { keepTile, tileOf, yearSpaces } from './flat-ground.ts';

const RAD = Math.PI / 180;
/** The most a flat map can be across, and the least, metres. */
export const MOST_ACROSS = 5_000_000, LEAST_ACROSS = 10;
/** The most cells the ground is kept in. */
export const MOST_CELLS = 4_000_000;

/** A frame in plan metres: [west, south, east, north]. */
export type Frame = [number, number, number, number];
/** What the land beyond the old edge is made as: more of the same, sea, or even ground. */
export type NewLand = 'same' | 'sea' | 'even';

const parse = <T>(text: string | null | undefined, or: T): T => { try { return (JSON.parse(text || 'null') as T) ?? or; } catch { return or; } };
const mm = (v: number) => Math.round(v * 1000) / 1000;

/** The same frame another size: `keep` says which part stays put (-1: the west or south side, 0: the middle, 1: the east or north side). */
export function frameSized(f: Pick<FlatSettings, 'width' | 'height' | 'at'>, width: number, height: number, keep: readonly [number, number] = [0, 0]): Frame {
  const [w, s, e, n] = frameOf(f), side = (a: number, b: number, size: number, k: number): [number, number] => (k < 0 ? [a, a + size] : k > 0 ? [b - size, b] : [(a + b - size) / 2, (a + b + size) / 2]);
  const [x0, x1] = side(w, e, width, keep[0]), [y0, y1] = side(s, n, height, keep[1]);
  return [x0, y0, x1, y1];
}

/** (D8065) A place on the hidden globe (degrees) carried to a globe of another radius: the same place of the plan. */
export function carried(lon: number, lat: number, from: number, to: number): [number, number] {
  const [x, y] = planOf(lon, lat, from);
  return lonLatOfPlan(x, y, to).map((v) => Math.round(v * 1e9) / 1e9) as [number, number];
}
/** (D8065) A camera carried so: the same place in the middle, as near as before. */
export function carriedCamera<T extends Pick<Camera, 'lon' | 'lat' | 'zoom'>>(c: T, from: number, to: number): T {
  const [lon, lat] = carried(c.lon, c.lat, from, to);
  return { ...c, lon, lat, zoom: c.zoom + Math.log2(to / from) };
}

/** What a frame of this size and place would be refused for ('' : nothing). */
export function frameProblem(box: Frame): string {
  const w = box[2] - box[0], h = box[3] - box[1];
  if (!box.every((v) => Number.isFinite(v)) || !(w >= LEAST_ACROSS && h >= LEAST_ACROSS)) return `A flat map is at least ${LEAST_ACROSS} m wide and high.`;
  if (Math.max(w, h) > MOST_ACROSS * 1.000001) return 'A flat map is at most 5,000 km across.';
  if (Math.max(...box.map(Math.abs)) > MOST_ACROSS) return 'That is too far from where the map began: at most 5,000 km.';
  return '';
}

/**
 * A flat map's frame set anew, plan metres [west, south, east, north] (one undo step). What lies on the map stays where
 * it is; the ground under what was outside before is even, at the map's base height.
 */
export function resizeFlat(world: World, spaceId: string, box: Frame, o: { land?: NewLand; label?: string } = {}): CommandResult<void> {
  const sp = world.get('map_space', spaceId), was = flatOf(sp);
  if (!sp || !was) throw new Error('That is not a flat map.');
  const to = box.map(mm) as Frame, problem = frameProblem(to);
  if (problem) throw new Error(problem);
  const width = mm(to[2] - to[0]), height = mm(to[3] - to[1]), at: [number, number] = [(to[0] + to[2]) / 2, (to[1] + to[3]) / 2];
  const { at: _at, dense: _dense, ...rest } = was, now: FlatSettings = { ...rest, width, height, ...(at[0] || at[1] ? { at } : {}) };
  void _at; void _dense;
  return run(world, o.label ?? `The map made ${sizeWords(width, height, was.unit)}`, (tx) => {
    // The hidden globe: large enough for the frame's farthest side (a new map of that reach would have it so); never smaller again.
    const R = sp.radius_m ?? flatRadiusKm(Math.max(was.width, was.height) / 1000) * 1000, reach = Math.max(...to.map(Math.abs));
    const larger = reach > R * Math.tan(5 * RAD) * 1.0001 ? flatRadiusKm((2 * reach) / 1000) * 1000 : R;
    if (larger !== R) carryAll(tx, spaceId, R, larger);
    if (was.ground) { now.ground = groundFor(was, now); newGround(tx, spaceId, was, now, null); }
    const dense = paintKept(tx, spaceId, was, now);
    if (dense) now.dense = dense;
    const row = tx.world.get('map_space', spaceId)!;
    tx.update('map_space', { ...row, radius_m: larger, settings: JSON.stringify({ ...worldSettings(row), flat: now }) });
  });
}

function run<T>(world: World, label: string, fn: (tx: Tx) => T): CommandResult<T> {
  const tx = new Tx(world);
  try { const result = fn(tx); return { label, diffs: tx.finish(), result }; } catch (e) { tx.rollback(); throw e; }
}

/** What the ground's settings say after a size change: the corner its cells are counted from, what of it has been made, and the size its land was made at. */
function groundFor(was: FlatSettings, now: FlatSettings): FlatGround {
  const g = was.ground!, first = groundGrid(was, g), origin = g.origin ?? [first.x0, first.y0] as [number, number];
  const known: CellRect[] = g.origin ? g.known ?? [] : [[0, 0, first.cols - 1, first.rows - 1]], made: [number, number] = g.made ?? [was.width, was.height];
  return { ...g, origin, known: withRect(known, groundCells({ width: now.width, height: now.height, at: now.at }, { cell: g.cell, origin, known })), made };
}
/** The parts of the lattice that are made, with one more: those that lie wholly in another left out, two side by side taken as one. */
export function withRect(list: readonly CellRect[], r: CellRect): CellRect[] {
  let all: CellRect[] = [...list, r];
  const holds = (a: CellRect, b: CellRect) => a[0] <= b[0] && a[1] <= b[1] && a[2] >= b[2] && a[3] >= b[3];
  for (let again = true; again;) {
    again = false;
    all = all.filter((a, i) => !all.some((b, j) => j !== i && holds(b, a) && (!holds(a, b) || j < i)));
    find: for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], wide = a[1] === b[1] && a[3] === b[3] && a[0] <= b[2] + 1 && b[0] <= a[2] + 1, tall = a[0] === b[0] && a[2] === b[2] && a[1] <= b[3] + 1 && b[1] <= a[3] + 1;
      if (!wide && !tall) continue;
      all[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; all.splice(j, 1); again = true;
      break find;
    }
  }
  return all;
}

/** Heights for a block of the lattice's cells, row by row from its north-west one. */
type Maker = (c0: number, r0: number, cols: number, rows: number) => Float32Array;
/** The ground of the cells that come into the frame for the first time: as `make` gives it, or even (null). What was made before keeps its heights. */
function newGround(tx: Tx, spaceId: string, was: FlatSettings, now: FlatSettings, make: Maker | null): void {
  const T = FLAT_TILE, g = now.ground!, first = groundGrid(was, was.ground!), known: CellRect[] = was.ground!.origin ? was.ground!.known ?? [] : [[0, 0, first.cols - 1, first.rows - 1]];
  const [c0, r0, c1, r1] = groundCells(now, { cell: g.cell, origin: g.origin!, known }), years = yearSpaces(tx.world, spaceId);
  for (let j = Math.floor(r0 / T); j <= Math.floor(r1 / T); j++) for (let i = Math.floor(c0 / T); i <= Math.floor(c1 / T); i++) {
    const ca = Math.max(c0, i * T), cb = Math.min(c1, (i + 1) * T - 1), ra = Math.max(r0, j * T), rb = Math.min(r1, (j + 1) * T - 1), near = known.filter((k) => k[0] <= cb && k[2] >= ca && k[1] <= rb && k[3] >= ra);
    if (near.some((k) => k[0] <= ca && k[2] >= cb && k[1] <= ra && k[3] >= rb)) continue;
    const had = tileOf(tx.world, spaceId, i, j), dated = years.map((y) => ({ ...y, d: tileOf(tx.world, y.space, i, j) })).filter((y) => y.d);
    if (!make && !had && !dated.length) continue;
    const fresh = make?.(ca, ra, cb - ca + 1, rb - ra + 1) ?? null, own = had ?? new Float32Array(T * T).fill(g.base);
    for (let r = ra; r <= rb; r++) for (let c = ca; c <= cb; c++) {
      if (near.some((k) => c >= k[0] && c <= k[2] && r >= k[1] && r <= k[3])) continue;
      const v = fresh ? fresh[(r - ra) * (cb - ca + 1) + c - ca] : g.base, q = (r - j * T) * T + c - i * T;
      own[q] = v;
      for (const y of dated) y.d![q] = v;
    }
    keepTile(tx, spaceId, i, j, own);
    for (const y of dated) keepTile(tx, y.space, i, j, y.d!);
  }
}

// ------------------------------------------------------------------------------------------------ the hidden globe

/** Everything of the map that is kept in the degrees of its hidden globe, carried to a globe of another radius: the same places of the plan. */
function carryAll(tx: Tx, spaceId: string, from: number, to: number): void {
  const w = tx.world, go = (lon: number, lat: number) => carried(lon, lat, from, to);
  const pairs = (p: unknown): unknown => (Array.isArray(p) ? p.map((q) => (Array.isArray(q) && typeof q[0] === 'number' && typeof q[1] === 'number' ? [...go(q[0], q[1]), ...q.slice(2)] : q)) : p);
  const line = (p: unknown): unknown => { if (!Array.isArray(p)) return p; const o: number[] = []; for (let i = 0; i + 1 < p.length; i += 2) o.push(...go(p[i], p[i + 1])); return o; };
  const camera = (c: unknown): unknown => { const q = c as Camera | undefined; return q && typeof q.lon === 'number' && typeof q.lat === 'number' && typeof q.zoom === 'number' ? carriedCamera(q, from, to) : c; };
  // Its districts' borders.
  if ((w.arrangements.get(spaceId)?.vertices.size ?? 0) > 0) tx.kernel(spaceId, (arr) => arr.transformVertices((p) => { const [lon, lat] = vecToLonLat(p), q = go(lon, lat); return lonLatToVec(q[0], q[1]); }));
  // What its changes of history place and draw: shapes, people and cities, where a front starts.
  const layers = new Set(w.all('layer').filter((l) => l.space_id === spaceId).map((l) => l.id)), events = new Set<string>();
  for (const e of w.all('effect')) {
    if (e.space_id !== spaceId) continue;
    events.add(e.event_id);
    const intent = parse<Record<string, unknown> | null>(e.intent, null), tr = parse<Record<string, unknown> | null>(e.transition, null), patch: { intent?: string; transition?: string } = {};
    if (intent && Array.isArray(intent.parts)) patch.intent = JSON.stringify({ ...intent, parts: intent.parts.map(line) });
    else if (intent && typeof intent.lon === 'number' && typeof intent.lat === 'number') { const [lon, lat] = go(intent.lon, intent.lat); patch.intent = JSON.stringify({ ...intent, lon, lat }); }
    if (tr && Array.isArray(tr.origin) && typeof tr.origin[0] === 'number' && typeof tr.origin[1] === 'number') patch.transition = JSON.stringify({ ...tr, origin: go(tr.origin[0], tr.origin[1]) });
    if (patch.intent || patch.transition) tx.patch('effect', e.id, patch);
  }
  for (const id of events) {
    const ev = w.get('event', id), fields = parse<Record<string, unknown> | null>(ev?.fields, null), gen = fields?.gen as Record<string, unknown> | undefined;
    if (!ev || !gen || typeof gen !== 'object' || typeof gen.layerId !== 'string' || !layers.has(gen.layerId) || (!Array.isArray(gen.arrows) && !Array.isArray(gen.line))) continue;
    tx.patch('event', id, { fields: JSON.stringify({ ...fields, gen: { ...gen, ...(Array.isArray(gen.arrows) ? { arrows: gen.arrows.map(line) } : {}), ...(Array.isArray(gen.line) ? { line: pairs(gen.line) } : {}) } }) } satisfies Partial<EventRow>);
  }
  // Disasters brushed over a stretch keep the stroke in their look.
  const strokes = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(strokes);
    if (!v || typeof v !== 'object') return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'scatter' && x && typeof x === 'object' && Array.isArray((x as { path?: unknown }).path) ? { ...x, path: pairs((x as { path: unknown }).path) } : strokes(x)]));
  };
  for (const x of w.all('feature')) if (layers.has(x.layer_id) && x.style?.includes('"scatter"')) tx.patch('feature', x.id, { style: JSON.stringify(strokes(parse(x.style, {}))) });
  // Craters.
  const row = w.get('map_space', spaceId)!, st = worldSettings(row) as { sculpt?: unknown };
  if (Array.isArray(st.sculpt) && st.sculpt.length) tx.update('map_space', { ...row, settings: JSON.stringify({ ...st, sculpt: st.sculpt.map((q) => (q && typeof q === 'object' && Array.isArray((q as { path?: unknown }).path) ? { ...q, path: pairs((q as { path: unknown }).path) } : q)) }) });
  // Its shots, saved views and chapters' covers: the same places in view, as near.
  for (const q of w.all('sequence')) {
    const shot = parse<Record<string, unknown> | null>(q.settings, null);
    if (!shot || shot.spaceId !== spaceId) continue;
    const keys = Array.isArray(shot.camera) ? shot.camera.map((k: { camera?: unknown }) => ({ ...k, camera: camera(k.camera) })) : shot.camera;
    const overlays = Array.isArray(shot.overlays) ? shot.overlays.map((v: { box?: { anchor?: unknown } }) => (Array.isArray(v?.box?.anchor) && typeof v.box.anchor[0] === 'number' ? { ...v, box: { ...v.box, anchor: go(v.box.anchor[0], v.box.anchor[1]) } } : v)) : shot.overlays;
    tx.patch('sequence', q.id, { settings: JSON.stringify({ ...shot, camera: keys, ...(overlays ? { overlays } : {}) }) });
  }
  for (const m of w.all('meta')) {
    if (!m.key.startsWith('view:')) continue;
    const v = parse<Record<string, unknown> | null>(m.value, null);
    if (v?.space === spaceId && v.camera) tx.update('meta', { ...m, value: JSON.stringify({ ...v, camera: camera(v.camera) }) });
  }
  for (const g of w.all('event_group')) {
    const s = parse<Record<string, unknown> | null>(g.settings, null), cover = s?.cover as { space?: string; camera?: unknown } | undefined;
    if (cover?.space === spaceId && cover.camera) tx.patch('event_group', g.id, { settings: JSON.stringify({ ...s, cover: { ...cover, camera: camera(cover.camera) } }) });
  }
}
