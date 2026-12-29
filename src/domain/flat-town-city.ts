// A whole city's main roads and the quarters between them (D8038, D8039; step T6 of
// `docs/research/flat-maps/land-and-towns/BUILD-PLAN.md`). A city with a layout, or one too large to be built in one
// go, is made in two steps. First its frame: the main roads of the layout laid on the real ground (round what is
// steep, over water by bridges), a road along the water, a street where two parts meet away from a main road. They
// cut the city into quarters. Then each quarter by itself, from its own edges and its own roll, so that any order
// gives the same city and one quarter can be built again alone.
//
// What is worked out here is asked for in plain numbers and texts (`CityAsk`), so that it can be done on a side
// thread as well; `cityAsk` reads them from the map.
import type { World } from '../world-model/world.ts';
import { flatOf, frameOf, seaNow, thingsOf, type Thing } from './flat.ts';
import { chunkThings, chunksIn, headOf } from './flat-chunks.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import { contourLines, heightAt, simplify, smoothLine, type Heights } from './flat-ground.ts';
import { fineWindow } from './flat-grown.ts';
import { bboxOf, pointInRing, riverOutline, roadClass, smoothRoad, type BBox } from './flat-things.ts';
import { buildingClass } from './flat-kinds.ts';
import { connectWay, type ConnectGround } from './flat-connect.ts';
import { layoutDefaults, layoutLines, ringCentre, type LayoutGround, type LayoutId, type LayoutNumbers } from './flat-layout.ts';
import { netOf } from './flat-net.ts';
import { clipLine, fromMark, mainLattice, mainsFrom, streetMark, type TownAsk, type TownGround, type TownLine, type TownNumbers } from './flat-town.ts';
import { inRings, partTown, REST, ringsArea, ringsBox, type Rings } from './flat-town-parts.ts';
import type { Recipe } from './flat-fill.ts';
import { bornInTown, placesShut, TOWN_AT_ONCE } from './flat-town-hand.ts';
import type { Paint } from './flat-paint.ts';
import { easeFirst, groundFor, groundSaid, type Eased, type EaseTask } from './flat-town-ground.ts';
import { goingOn, offLines } from './flat-town-lines.ts';
import { closedRings, oldEdge, overEdge, THIN } from './flat-town-grow.ts';
import { alongHeld, anyKept, Ground, heldGround, heldRoads, isKept, keptFrame, mostly, type KeptMarks } from './flat-town-keep.ts';
import { bayFor, centrePart, endOn, FRAME, hash, hashNumber, joinFor, lineLen, Lines, mainsKey, markOf, partedOf, runsOf, wishNow, wishOf, type CityLayout, type Town } from './flat-town-plan.ts';

export { TOWN_AT_ONCE };
/** Whether a city is built quarter by quarter. */
export const inQuarters = (t: Pick<Town, 'mains' | 'layout' | 'rings'>): boolean => (t.mains === 'layout' && !!t.layout) || ringsArea(t.rings) > TOWN_AT_ONCE;

type Water = { ring: number[]; box: BBox };
/** A line that bounds quarters, or may not be crossed. `id`: its row, for one of the city's own that is on the map. */
export interface CityLine extends TownLine { id?: string; pk?: string; /** (D8046) Drawn through the built city: the blocks beside it make room for it, the quarters stay as they are. */ fit?: boolean }
export interface CityLaid { rings: Rings; parts: Array<{ id: string; rings: Rings }> }
export interface CityWish { recipe: Recipe; numbers: TownNumbers; seed: number; key: string }
export interface CityAsk {
  id: string; rings: Rings; clear: Rings; parts: Array<{ id: string; rings: Rings }>;
  wishes: Record<string, CityWish>;
  mains: Town['mains']; layout: CityLayout | null; every: number; edge: boolean;
  /** The middle the main roads are laid round (null: the middle of each piece of the city). */
  centre: [number, number] | null;
  hs: Heights | null; sea: number; lakes: Water[]; rivers: Water[]; bounds: BBox;
  /** (D8080) The ground under it is evened: what it is made from, as one word; `ease`: still to be worked out, before anything is laid (`hs` is the land till then). */
  lie?: string; ease?: EaseTask;
  /** The map's own main lines and barriers in the city's box, and the city's roads that are laid. */
  lines: CityLine[];
  widths: Record<string, number>; tall: string[];
  /** (D8045) Main roads of the city's own that the user took away or moved: none is laid there again. */
  gone?: number[][];
  /** (D8048) Ground no build touches: quarters kept as they are, or made the user's own (each its outline and holes); the names of those kept one by one. */
  held?: Rings[]; named?: string[];
  /** The city as its main roads were laid last: on that ground, and on the borders between those parts, they are left as they are (null: all are laid now). */
  laid: CityLaid | null;
}
/** A quarter: the ground between main roads. `sides[k]`: the line its side from point k to the next lies on (−1: none). */
export interface Quarter { id: string; part: string; ring: number[]; sides: number[]; area: number; /** Its shape and the roads round it, as one word; with the wish of its part, what it is built from. */ geo: string; key: string; /** (D8048) It lies in ground no build touches: it stands as it is. */ held?: true; /** (D8049) It is old ground of a city painted larger: at most a street laid along the old edge is new to it. */ was?: true }
/** The name of a main road that stays with held ground while the others are laid anew. */
const STAYS = 'stays', ALONG = 18;
/** (D8049) The mark of a short piece that carries an old main road on to the street along the old edge. */
const CARRIED = 'x';
export interface CityFrame {
  /** The roads to lay, and those of the city's own on the map that go. */
  roads: Array<{ geom: number[]; cls: string; pk: string }>; goes: string[];
  /** Every line that bounds, those to be laid among them: what `sides` counts by. */
  lines: CityLine[];
  quarters: Quarter[];
  note: string; ms: number; done: boolean;
  /** (D8080) The ground, where this was worked out with it. */
  eased?: Eased;
}

// ------------------------------------------------------------------------------------------------ read from the map

const lineOf = (t: Thing): CityLine => { const k = roadClass(t.props.cls), pk = typeof t.props.pk === 'string' ? t.props.pk : ''; return { geom: smoothRoad(t), cls: k.id, width: Number(t.props.width ?? k.width), main: k.style === 'road' && (pk ? pk.startsWith('m:') : k.rank >= 5), barrier: k.style !== 'road' && k.style !== 'dash', ...(pk ? { pk } : {}), ...(t.props.fit === 1 ? { fit: true } : {}) }; };
/** Whether a line bounds quarters (one drawn through the built city does once the whole city is laid anew). */
const bounds = (l: CityLine, anew: boolean): boolean => (l.main || !!l.barrier) && (anew || !l.fit);
/** What stands on a square that a town did not make itself, or that is its own no longer: its lines and its buildings (`born`: those the town made and the user changed or locked). `gone`, `cut`: places of buildings and side streets the user took away or moved (D8045). */
export interface Foreign { lines: CityLine[]; solids: number[][]; born: number[][]; gone?: number[][]; cut?: number[][] }
const NOTHING: Foreign = { lines: [], solids: [], born: [] };
const foreigns = new WeakMap<FlatChunkRow, { town: string; f: Foreign }>(), foreignsKept = new WeakMap<FlatChunkRow, { town: string; f: Foreign }>();
const readForeign = (things: Iterable<Thing>, mine: string, kept: KeptMarks | null = null): Foreign => {
  let out: Foreign | null = null;
  for (const t of things) {
    const f = t.props.fill;
    const own = typeof f === 'string' && f.startsWith(mine) && t.props.locked !== true;
    if (own && !(kept && isKept(kept, t.props))) continue;
    if (t.kind === 'building' && t.geom.length >= 6) (out ??= { lines: [], solids: [], born: [] })[bornInTown(t) && !own ? 'born' : 'solids'].push(t.geom);
    else if (t.kind === 'area' && t.props.room === 1 && t.geom.length >= 6) (out ??= { lines: [], solids: [], born: [] }).solids.push(t.geom);
    else if (t.kind === 'road' && t.geom.length >= 4) (out ??= { lines: [], solids: [], born: [] }).lines.push(lineOf(t));
  }
  return out ?? NOTHING;
};
/** The same of one square, read once (a square of nothing but the town's own things is quick to know from its properties). `kept`: with what the town made that is kept (D8048): it is built round like anything else that stands there. */
export function foreignOf(row: FlatChunkRow, town: string, kept: KeptMarks | null = null): Foreign {
  if (kept?.said.some((s) => row.data.includes(s))) {
    const was = foreignsKept.get(row);
    if (was?.town === kept.key) return was.f;
    const f = readForeign(chunkThings(row), `${town}.`, kept);
    foreignsKept.set(row, { town: kept.key, f });
    return f;
  }
  const had = foreigns.get(row);
  if (had?.town === town) return had.f;
  const f = headOf(row).own === town ? NOTHING : readForeign(chunkThings(row), `${town}.`);
  foreigns.set(row, { town, f });
  return f;
}
/** Say what a square holds that is not the town's, where it is known (a square the town has just built on). */
export const knowForeign = (row: FlatChunkRow, town: string, f: Foreign): void => { foreigns.set(row, { town, f }); };

/** The middle the main roads are laid round: the one marked, the one they were laid round before, the part called a centre. */
export function layoutMiddle(t: Town): [number, number] | null {
  if (t.centre) return t.centre;
  if (t.mains === 'layout' && t.layout?.at) return t.layout.at;
  const part = centrePart(t);
  if (part) { const c = ringCentre(part.rings.reduce((a, b) => (ringsArea([b]) > ringsArea([a]) ? b : a))); return [Math.round(c[0]), Math.round(c[1])]; }
  return null;
}
/** What of its frame is still to lay: all of it (nothing laid yet, or something else asked of it since), or only what is new ground. */
export const layAnew = (t: Town, anew = false): boolean => anew || !t.laid || (t.laidAs !== undefined && t.laidAs !== mainsKey(t));

/** A city as it is asked for, read from its plan and the map. `laid`: the city as its main roads were laid last. */
export function cityAsk(world: World, spaceId: string, t: Town, o: { anew?: boolean; laid?: CityLaid | null } = {}): CityAsk {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) throw new Error('That is not a flat map.');
  const box = ringsBox(t.rings), wide: BBox = [box[0] - 60, box[1] - 60, box[2] + 60, box[3] + 60], anew = layAnew(t, o.anew), frame = markOf(t.id, FRAME);
  const wishes: CityAsk['wishes'] = {}, widths: Record<string, number> = {}, tall = new Set<string>();
  for (const id of [REST, ...t.parts.map((p) => p.id)]) {
    const w = wishNow(world, t, id), seed = wishOf(t, id).seed;
    wishes[id] = { recipe: w.recipe, numbers: w.numbers, seed, key: hash(JSON.stringify([w.recipe, w.numbers, seed, ...(groundSaid(t, id).length ? [groundSaid(t, id)] : [])])) };
    for (const c of [w.recipe.street, w.numbers.main]) widths[c] = roadClass(c).width;
    for (const m of w.numbers.mix ?? []) { const b = buildingClass(m.kind); if (b.floors !== undefined || b.height !== undefined) tall.add(m.kind); }
  }
  for (const c of ['main', 'road', 'street', 'lane', 'path']) widths[c] = roadClass(c).width;
  const lie = groundFor(world, spaceId, t);
  const ask: CityAsk = {
    id: t.id, rings: t.rings, clear: t.clear, parts: t.parts.map((p) => ({ id: p.id, rings: p.rings })), wishes, mains: t.mains, layout: t.mains === 'layout' ? t.layout ?? null : null, every: t.every, edge: t.edge, centre: layoutMiddle(t),
    hs: lie?.hs ?? null, ...(lie?.key ? { lie: lie.key } : {}), ...(lie?.todo ? { ease: lie.todo } : {}), sea: f.ground ? seaNow(f.ground) : 0, lakes: [], rivers: [], bounds: frameOf(f),
    lines: [], widths, tall: [...tall], laid: anew ? null : o.laid ?? { rings: t.rings, parts: t.parts.map((p) => ({ id: p.id, rings: p.rings })) },
  };
  const near = (b: BBox) => b[0] <= wide[2] && b[2] >= wide[0] && b[1] <= wide[3] && b[3] >= wide[1];
  const held = anyKept(t) ? heldGround(t, () => partedOf(t)) : [], roads: CityLine[] = [], named = (t.quarters ?? []).filter((q) => q.part === undefined).map((q) => q.id);
  if (held.length) ask.held = held;
  if (named.length) ask.named = named;
  for (const th of thingsOf(world, spaceId)) {
    if (th.kind === 'lake' && th.geom.length >= 6) { const b = bboxOf(th); if (near(b)) ask.lakes.push({ ring: th.geom, box: b }); }
    else if (th.kind === 'river' && th.geom.length >= 4) { const b = bboxOf(th); if (near(b)) ask.rivers.push({ ring: riverOutline(th), box: b }); }
    else if (th.kind === 'road' && th.geom.length >= 4) {
      const own = th.props.fill === frame && th.props.locked !== true;
      if ((own && anew && !held.length) || !near(bboxOf(th))) continue;
      const l = lineOf(th);
      if (own && anew) { roads.push({ ...l, ...fromMark(l.pk), id: STAYS }); continue; }
      if (own) ask.lines.push({ ...l, ...fromMark(l.pk), id: th.id });
      else if (bounds(l, anew)) ask.lines.push(l);
    }
  }
  for (const row of chunksIn(world, spaceId, wide)) for (const l of foreignOf(row, t.id).lines) if (bounds(l, false) && near(ringsBox([l.geom]))) ask.lines.push(l);
  const gone = placesShut(world, spaceId, t.id).roads;
  if (gone.length) ask.gone = gone;
  if (held.length && anew) {
    // (Laid anew, the main roads along held ground stay; those of a city built in one go before stand in the squares.)
    if (!keptFrame(world, spaceId, t.id)) for (const row of new Set(held.flatMap((r) => chunksIn(world, spaceId, ringsBox(r))))) for (const th of chunkThings(row)) if (th.kind === 'road' && th.props.fill === frame && th.props.locked !== true) { const l = lineOf(th); roads.push({ ...l, ...fromMark(l.pk), id: STAYS }); }
    const H = new Ground(held);
    heldRoads(roads.map((l) => l.geom), ask.lines.map((l) => l.geom), (x, y) => H.at(x, y), ALONG).forEach((pieces, i) => { for (const geom of pieces) ask.lines.push({ ...roads[i], geom }); });
  }
  return ask;
}

// ------------------------------------------------------------------------------------------------ the water

/** How far every place of the city is from wide water (the sea, lakes, rivers of some 60 m and more), on a grid. */
class Shore {
  readonly cols: number; readonly rows: number; readonly cell: number; readonly x0: number; readonly y0: number;
  readonly d: Float32Array; readonly any: boolean;
  constructor(ask: CityAsk) {
    const b = ringsBox(ask.rings), long = Math.max(b[2] - b[0], b[3] - b[1]), cell = (this.cell = Math.max(8, long / 1500)), pad = 6 * cell + 80;
    this.x0 = b[0] - pad; this.y0 = b[3] + pad;
    const cols = (this.cols = Math.ceil((b[2] - b[0] + 2 * pad) / cell)), rows = (this.rows = Math.ceil((b[3] - b[1] + 2 * pad) / cell)), n = cols * rows, wet = new Uint8Array(n);
    if (ask.hs) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (heightAt(ask.hs, this.x0 + (c + 0.5) * cell, this.y0 - (r + 0.5) * cell) < ask.sea) wet[r * cols + c] = 1;
    for (const w of [...ask.lakes, ...ask.rivers]) this.fill(wet, w.ring);
    // Wide: what holds a round of 30 m, grown back to its own banks; and no pond of less than six hectares.
    const inner = this.from((i) => !wet[i]), core = this.from((i) => wet[i] === 1 && inner[i] >= Math.max(30, 1.2 * cell)), water = new Uint8Array(n), back = Math.max(30, 1.2 * cell) + 1.6 * cell;
    for (let i = 0; i < n; i++) if (wet[i] && core[i] <= back) water[i] = 1;
    const seen = new Uint8Array(n), least = 60_000 / (cell * cell);
    let any = false;
    for (let s = 0; s < n; s++) {
      if (!water[s] || seen[s]) continue;
      const list = [s];
      seen[s] = 1;
      for (let k = 0; k < list.length; k++) { const i = list[k], c = i % cols; for (const j of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (j >= 0 && j < n && water[j] && !seen[j]) { seen[j] = 1; list.push(j); } }
      if (list.length < least) for (const i of list) water[i] = 0; else any = true;
    }
    this.any = any;
    this.d = this.from((i) => water[i] === 1);
  }
  /** A ring filled in on the grid, row by row. */
  private fill(v: Uint8Array, g: readonly number[]): void {
    const { cols, rows, cell, x0, y0 } = this;
    let lo = Infinity, hi = -Infinity;
    for (let i = 1; i < g.length; i += 2) { lo = Math.min(lo, g[i]); hi = Math.max(hi, g[i]); }
    for (let r = Math.max(0, Math.floor((y0 - hi) / cell)); r <= Math.min(rows - 1, Math.ceil((y0 - lo) / cell)); r++) {
      const y = y0 - (r + 0.5) * cell, xs: number[] = [];
      for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if (g[i + 1] > y !== g[j + 1] > y) xs.push(g[i] + ((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]));
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let c = Math.max(0, Math.ceil((xs[k] - x0) / cell - 0.5)); c <= Math.min(cols - 1, Math.floor((xs[k + 1] - x0) / cell - 0.5)); c++) v[r * cols + c] = 1;
    }
  }
  /** How far each cell is from the cells said (metres; straight and slanting steps). */
  private from(on: (i: number) => boolean): Float32Array {
    const { cols, rows, cell } = this, d = new Float32Array(cols * rows), B = cell * Math.SQRT2;
    for (let i = 0; i < d.length; i++) d[i] = on(i) ? 0 : 1e9;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c; let v = d[i]; if (c) v = Math.min(v, d[i - 1] + cell); if (r) { v = Math.min(v, d[i - cols] + cell); if (c) v = Math.min(v, d[i - cols - 1] + B); if (c < cols - 1) v = Math.min(v, d[i - cols + 1] + B); } d[i] = v; }
    for (let r = rows - 1; r >= 0; r--) for (let c = cols - 1; c >= 0; c--) { const i = r * cols + c; let v = d[i]; if (c < cols - 1) v = Math.min(v, d[i + 1] + cell); if (r < rows - 1) { v = Math.min(v, d[i + cols] + cell); if (c < cols - 1) v = Math.min(v, d[i + cols + 1] + B); if (c) v = Math.min(v, d[i + cols - 1] + B); } d[i] = v; }
    return d;
  }
  at(x: number, y: number): number { const c = Math.floor((x - this.x0) / this.cell), r = Math.floor((this.y0 - y) / this.cell); return c < 0 || r < 0 || c >= this.cols || r >= this.rows ? 1e9 : this.d[r * this.cols + c]; }
  /** The lines so far from the water. */
  lines(L: number): number[][] {
    const top = 1.9 * L, h = new Float32Array(this.d.length);
    for (let i = 0; i < h.length; i++) h[i] = Math.min(this.d[i], top);
    const f: Heights = { cols: this.cols, rows: this.rows, cell: this.cell, x0: this.x0, y0: this.y0, h, key: '', min: 0, max: top, year: null };
    return contourLines(f, L).filter((c) => Math.abs(c.level - L) < 1e-6).flatMap((c) => c.lines).filter((g) => lineLen(g) > 400).map((g) => simplify(smoothLine(g, 4), 0.25 * this.cell));
  }
}

// ------------------------------------------------------------------------------------------------ the frame

const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
/** How far from the water's edge the road along it runs, metres. */
const SHORE_ROAD = 60;
/** Two bridges land at least so far from each other, metres. */
const BRIDGES_APART = 150;
/** The steepest a main road is laid where a way round is to be found (as `flat-town.ts` has it). */
const STEEP = 0.08;

/** A way found over the ground as a main road runs: in long bends (its ends stay). */
function eased(g: readonly number[]): number[] {
  const p: number[] = [];
  for (let i = 0; i + 3 < g.length; i += 2) { const L = Math.hypot(g[i + 2] - g[i], g[i + 3] - g[i + 1]), n = Math.max(1, Math.round(L / 30)); for (let k = 0; k < n; k++) p.push(g[i] + ((g[i + 2] - g[i]) * k) / n, g[i + 1] + ((g[i + 3] - g[i + 1]) * k) / n); }
  p.push(g[g.length - 2], g[g.length - 1]);
  return simplify(smoothLine(p, 24), 2.5);
}
/** A quarter's outline without doubled points and spikes (where two roads part at a sharp angle): each side keeps the line it lies on. */
function cleaned(ring: readonly number[], sides: readonly number[]): { ring: number[]; sides: number[] } {
  const p: Array<[number, number, number]> = sides.map((s, k) => [ring[k * 2], ring[k * 2 + 1], s]);
  const len = (a: number, b: number) => Math.hypot(p[b][0] - p[a][0], p[b][1] - p[a][1]);
  for (let again = true; again && p.length > 3; ) {
    again = false;
    for (let k = 0; k < p.length && p.length > 3; k++) {
      const a = (k + p.length - 1) % p.length, b = (k + 1) % p.length, la = len(a, k), lb = len(k, b);
      const spike = la > 0 && lb > 0 && ((p[k][0] - p[a][0]) * (p[b][0] - p[k][0]) + (p[k][1] - p[a][1]) * (p[b][1] - p[k][1])) / (la * lb) < -0.985;
      if (la >= 1 && !spike) continue;
      // (The side before and the side after become one: it lies on the line of the longer.)
      if (lb > la) p[a][2] = p[k][2];
      p.splice(k, 1); k--; again = true;
    }
  }
  // (It begins at its westernmost point, whatever line was read first.)
  let f = 0;
  for (let k = 1; k < p.length; k++) if (p[k][0] < p[f][0] - 1e-6 || (Math.abs(p[k][0] - p[f][0]) <= 1e-6 && p[k][1] < p[f][1])) f = k;
  const q = [...p.slice(f), ...p.slice(0, f)];
  return { ring: q.flatMap((v) => [r2(v[0]), r2(v[1])]), sides: q.map((v) => v[2]) };
}

/** What bounds the quarters: the city's outline (bare, but where a road runs along it) and the main lines. */
interface Bound { geom: number[]; line: number; outline?: boolean }
class Bounds {
  readonly list: Bound[] = []; readonly taken = new Lines(); readonly outlineAt: Lines;
  readonly lines: CityLine[]; private readonly rings: Rings;
  constructor(rings: Rings, lines: CityLine[], edge: ((geom: number[]) => number) | null) {
    this.rings = rings; this.lines = lines;
    const outlines = rings.map((g) => [...g, g[0], g[1]]);
    this.outlineAt = new Lines(outlines.map((g) => ({ geom: g })));
    lines.forEach((l, at) => {
      if (!l.main || l.barrier || l.geom.length < 4) return;
      for (const r of runsOf(l.geom, 6, 0, (x, y) => (inRings(rings, x, y) || this.outlineAt.near(x, y, l.width / 2 + 17) !== null ? 1 : 0))) if (r.said && lineLen(r.geom) > (l.pk?.startsWith(`m:${CARRIED}:`) ? 1 : 15)) this.add({ geom: r.geom, line: at });
    });
    for (const g of outlines) {
      // (Where a road runs along the edge, that road is the edge.)
      const along = (x: number, y: number, ux: number, uy: number) => { const n = this.taken.near(x, y, 36, (k) => this.list[k].line >= 0); return n && n.d <= lines[this.list[n.line].line].width / 2 + 15 && Math.abs(n.ux * ux + n.uy * uy) > 0.8 ? n.line : -1; };
      const runs = runsOf(g, 8, 28, along);
      if (runs.length < 2) { if (!(runs[0]?.said >= 0)) this.add({ geom: g, line: edge ? edge(g) : -1, outline: true }); continue; }
      runs.forEach((r, k) => {
        if (r.said >= 0) return;
        const geom = r.geom.slice();
        for (const [j, end] of [[k - 1, false], [k + 1, true]] as const) { const on = runs[(j + runs.length) % runs.length].said, i = end ? geom.length - 2 : 0, n = on >= 0 ? this.taken.near(geom[i], geom[i + 1], 60, (q) => q === on) : null; if (n && n.d > 0.05) { if (end) geom.push(n.x, n.y); else geom.unshift(n.x, n.y); } }
        this.add({ geom, line: edge ? edge(geom) : -1, outline: true });
      });
      // (D8049) A street along an old edge and another road are the edge in turn, and do not meet there: closed between them.
      const old = (k: number) => k >= 0 && lines[this.list[k].line].pk?.startsWith('m:e') === true;
      runs.forEach((r, k) => {
        const s = runs[(k + 1) % runs.length], x = r.geom[r.geom.length - 2], y = r.geom[r.geom.length - 1];
        if (r.said < 0 || s.said < 0 || r.said === s.said || !(old(r.said) || old(s.said))) return;
        const a = this.taken.near(x, y, 60, (q) => q === r.said), b = this.taken.near(x, y, 60, (q) => q === s.said);
        if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 1) return;
        // (They meet somewhere near: a corner.)
        const other = new Lines([{ geom: this.list[s.said].geom }]);
        if (runsOf(this.list[r.said].geom, 0.8, 0, (u, v) => (Math.hypot(u - x, v - y) < 70 && other.near(u, v, 1) ? 1 : 0)).some((q) => q.said)) return;
        const geom = [a.x, a.y, b.x, b.y];
        this.add({ geom, line: edge ? edge(geom) : -1, outline: true });
      });
    }
  }
  add(b: Bound): number { const k = this.list.push(b) - 1; this.taken.add(b.geom, k); return k; }
  readonly road = (k: number): boolean => this.list[k].line >= 0;
}
/**
 * A layout's numbers for a whole city so many metres long: as Layout has them, which are real cities' of some 16 km; in a
 * larger one there are more rings and roads, so that they reach as far out in it.
 */
export function layoutForCity(id: LayoutId, long: number): LayoutNumbers {
  const n = layoutDefaults(id, long), k = long / 16000;
  if (k <= 1) return n;
  if (id === 'rings') { const rings = Math.min(8, Math.round(n.rings * Math.sqrt(k))); return { ...n, rings, apart: Math.round((n.apart * k * n.rings) / rings / 100) * 100 }; }
  if (id === 'grown') return { ...n, roads: Math.min(20, Math.round(n.roads * Math.sqrt(k))) };
  return n;
}
let shoreKept: { key: string; shore: Shore } | null = null;
function shoreFor(ask: CityAsk): Shore {
  const key = hash(JSON.stringify([ask.hs?.key ?? '', ask.sea, ask.rings, ask.lakes.map((w) => [w.box, w.ring.length]), ask.rivers.map((w) => [w.box, w.ring.length])]));
  if (shoreKept?.key !== key) shoreKept = { key, shore: new Shore(ask) };
  return shoreKept.shore;
}
const same = (a: Rings, b: Rings) => a.length === b.length && a.every((g, i) => g.length === b[i].length && g.every((v, k) => v === b[i][k]));
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * A city's frame worked out, step by step (each `yield`: a place to stop for a moment): the same asking gives the same
 * frame. The roads that are still to be laid first; then the quarters, read from the lines alone as they will stand on
 * the map, so that they are found the very same when the city is looked at again. Nothing is changed on the map.
 */
export function* layingCity(ask: CityAsk): Generator<CityFrame, CityFrame> {
  const t0 = now(), out: CityFrame = { roads: [], goes: [], lines: [], quarters: [], note: '', ms: 0, done: false };
  // (D8080) The ground first: the roads are laid on it.
  const eased = easeFirst(ask);
  if (eased) out.eased = eased;
  const parted = partTown(ask.rings, ask.parts);
  yield out;
  const H = ask.held?.length ? new Ground(ask.held) : null, held = (x: number, y: number) => !!H && H.at(x, y);
  const wet = wetOf(ask), shore = shoreFor(ask), shoreAt = Math.max(SHORE_ROAD, 1.8 * shore.cell);
  yield out;
  const W = (id: string) => ask.wishes[id] ?? ask.wishes[REST], all = [REST, ...ask.parts.map((p) => p.id)], base = joinFor(all.map((id) => W(id).recipe));
  /** The ways of the parts a line runs through. */
  const waysAt = (g: readonly number[]) => { const at = new Set<string>(); for (let i = 0; i < g.length; i += 2) { const p = parted.at(g[i], g[i + 1]); if (p) at.add(p); } return [...at].map((p) => W(p).recipe); }, bayAt = (g: readonly number[]) => { const r = waysAt(g); return bayFor(r.length ? r : all.map((id) => W(id).recipe)); };
  for (const l of ask.lines) if (l.main && !l.join) { l.join = base; l.bay = bayAt(l.geom); }
  const laid = ask.laid?.rings ?? null, whole = !laid || !same(laid, ask.rings), moved = !ask.laid || whole || JSON.stringify(ask.laid.parts) !== JSON.stringify(ask.parts);
  if (!moved) out.lines.push(...ask.lines);
  else {
    const seams = parted.seams, before = ask.laid ? new Lines(partTown(ask.laid.rings, ask.laid.parts).seams) : null;
    const lines: CityLine[] = ask.lines.slice(), joinAt = (g: readonly number[]) => joinFor(waysAt(g));
    const fresh = (geom: number[], cls: string, kind: string): number => { const join = joinAt(geom), bay = bayAt(geom); return lines.push({ geom, cls, width: ask.widths[cls] ?? 8, main: true, join, bay, pk: streetMark(kind, join, bay) }) - 1; };
    const apart = ask.layout ? Math.max(200, Math.min(4000, ask.layout.numbers.apart ?? 1600)) : ask.every, room = Math.max(50, Math.min(260, 0.17 * apart)), seamAt = new Lines(seams);
    for (const l of ask.lines) if (l.id && l.id !== STAYS && l.pk?.startsWith('m:s') && !(H && alongHeld(l.geom, held, ALONG))) {
      // (A street on a border that is no more goes, once the ground there is built again.)
      if (runsOf(l.geom, 15, 45, (x, y) => (seamAt.near(x, y, 1.5 * parted.cell + room) ? 0 : 1)).some((r) => r.said)) { out.goes.push(l.id); lines[lines.indexOf(l)] = { ...l, geom: [], main: false }; }
    }
    const B = new Bounds(ask.rings, lines, ask.edge && whole ? (g) => fresh(g, 'road', 'e') : null), { taken } = B;
    // (A part laid out in rings and spokes keeps its own middle, unless it is a city in itself.)
    const own = new Set(all.filter((id) => W(id).numbers.pattern === 'rings' && (parted.parts.get(id)?.area ?? 0) < 12e6));
    const kept = (x: number, y: number) => { if (inRings(ask.clear, x, y) || held(x, y)) return true; const p = own.size ? parted.at(x, y) : null; return p !== null && own.has(p); };
    const OUT = -3, OPEN = -1, goneAt = ask.gone?.length ? new Lines(ask.gone.map((geom) => ({ geom }))) : null;
    /** A new road put in: cut to the city, out of what it stays out of, giving way to a line it runs along (nearer than `room`). */
    const stays = ask.lines.filter((l) => l.id === STAYS), staysAt = stays.length ? new Lines(stays) : null;
    const lay = (line: readonly number[], cls: string, o: { room?: number; least?: number; not?: (x: number, y: number) => boolean; kind?: string } = {}) => {
      const near = o.room ?? 50, least = o.least ?? 90, not = o.not ?? ((x: number, y: number) => (laid !== null && inRings(laid, x, y)) || kept(x, y));
      for (const ring of ask.rings) for (const piece of clipLine(ring, line)) {
        if (lineLen(piece) < 20) continue;
        // (Beside a line also where another crosses that one. A street along the old edge runs beside the bare new one.)
        const real = o.kind === 'e' ? B.road : undefined, beside = (x: number, y: number, ux: number, uy: number) => { const n = taken.near(x, y, near, real); return n && Math.abs(n.ux * ux + n.uy * uy) > 0.85 ? n.line : taken.near(x, y, near, real, ux, uy)?.line ?? OPEN; };
        const runs = runsOf(piece, 5, 0, (x, y, ux, uy) => (not(x, y) || goneAt?.near(x, y, 6, undefined, ux, uy) ? OUT : OPEN)).flatMap((f) => (f.said === OUT ? [f] : goingOn(runsOf(f.geom, 10, Math.max(60, near), beside), taken, OPEN)));
        runs.forEach((r, k) => {
          if (r.said !== OPEN || lineLen(r.geom) < least) return;
          const geom = r.geom.slice();
          for (const [j, end] of [[k - 1, false], [k + 1, true]] as const) {
            const b = runs[j]?.said;
            // (To the line it gives way to; to the line that bounds what it stays out of; an end of its own to a road close by.)
            if (b !== undefined && b >= 0) endOn(taken, geom, end, near + 40, (q) => q === b); else endOn(taken, geom, end, b === OUT ? 45 : 30, B.road);
          }
          if (geom.length >= 4) for (const g of staysAt ? offLines(geom, staysAt) : [geom]) B.add({ geom: g, line: fresh(g, cls, o.kind ?? 'r') });
        });
      }
    };
    /** A new road without what of it would lie lengthwise in water, in the sea or along a river (a bridge across is no longer than this): there the road along the water goes on for it. */
    const ashore = (g: number[]): number[][] => (!shore.any ? [g] : runsOf(g, 12, 0, (x, y) => (shore.at(x, y) < 0.95 * shoreAt ? 1 : 0)).filter((r) => { if (!r.said) return true; let l = 0; for (const p of runsOf(r.geom, 12, 0, (x, y) => (wet(x, y) ? 1 : 0))) if (p.said) l += lineLen(p.geom); return l <= 420; }).reduce<number[][]>((all, r) => { const last = all[all.length - 1]; if (last && Math.hypot(last[last.length - 2] - r.geom[0], last[last.length - 1] - r.geom[1]) < 0.01) last.push(...r.geom.slice(2)); else all.push(r.geom.slice()); return all; }, []));
    if (whole && ask.mains !== 'none') {
      // The road along the water: it closes the quarters by the shore, and the main roads end on it.
      if (shore.any) { for (const g of shore.lines(shoreAt)) lay(g, 'road', { least: 200, kind: 'w' }); yield out; }
    }
    // (D8049) Painted larger: a street just outside the old edge, so that the quarters behind it stay as they are.
    const edgeFrom = lines.length, offEdge = (ask.widths.road ?? 8) / 2 + 0.5;
    if (whole && laid) { for (const e of oldEdge(laid, ask.rings, offEdge)) for (const g of ashore(e)) lay(g, 'road', { room: 24, least: 30, kind: 'e', not: (x, y) => inRings(ask.clear, x, y) || held(x, y) }); yield out; }
    const edgeTo = lines.length, short = new Set<number>();
    if (whole && ask.mains !== 'none') {
      // The main roads, the wide ones first.
      const over = overGround(ask, wet);
      for (const ring of ask.rings) {
        const c = ask.centre && (pointInRing(ring, ask.centre[0], ask.centre[1]) || ask.rings.length === 1) ? ask.centre : ringCentre(ring);
        if (ask.layout) {
          const made = layoutLines({ hs: ask.hs, sea: ask.sea, lakes: ask.lakes, rivers: ask.rivers } satisfies LayoutGround, { outline: ring, centre: c }, { id: ask.layout.id, numbers: ask.layout.numbers, main: 'road', wide: 'main', cover: '', steep: 0, seed: ask.layout.seed });
          // (From afar the city is known by its main roads: a layout's wide ones where it has them every so often; else all of its roads, as rings and spokes.)
          const N = ask.layout.numbers, few = !((N.wideEvery ?? 0) > 0 || (N.wideAt ?? 0) > 0 || (N.motorways ?? 0) > 0);
          if (made.note) out.note = made.note;
          yield out;
          for (const r of [...made.roads.filter((x) => x.wide), ...made.roads.filter((x) => !x.wide)]) { for (const g of ashore(over(r.line))) lay(g, r.wide || few ? 'main' : 'road'); yield out; }
        } else {
          // (The choices a city without a layout has: to its middle, or a lattice.)
          const mid = ask.centre && pointInRing(ring, ask.centre[0], ask.centre[1]) ? ask.centre : null, g = latticeAsk(ask, ring, ask.every, lines, 'main');
          const ways = ask.mains !== 'grid' && mid ? mainsFrom(g, mid, Math.max(2, Math.min(9, Math.round(lineLen([...ring, ring[0], ring[1]]) / (1.9 * ask.every))))) : mainLattice({ ...g, through: mid });
          yield out;
          for (const l of ways) { for (const g of ashore(l.geom)) lay(g, l.cls); yield out; }
        }
      }
    }
    // A street where two parts meet, unless a road runs near there already: then the border is that road. (Where the
    // border has not moved since, what is there stays.)
    const strong = (id: string) => { const s = W(id).recipe.street; return s === 'lane' || s === 'path' ? 0 : s === 'road' || s === 'main' ? 2 : 1; };
    for (const s of seams) for (const g of ashore(s.geom)) lay(g, Math.max(strong(s.a), strong(s.b)) === 2 ? 'main' : strong(s.a) + strong(s.b) === 0 ? 'street' : 'road', { room, least: 120, kind: 's', not: (x, y) => inRings(ask.clear, x, y) || held(x, y) || !!before?.near(x, y, 1.5 * parted.cell + 12) });
    yield out;
    // (The old main roads that no new one goes on from end on the street along the old edge, or on the edge as it is now.)
    if (whole && laid) {
      const street = new Lines(B.list.filter((b) => b.outline || (b.line >= edgeFrom && b.line < edgeTo))), mine = ask.lines.filter((l) => l.id && l.id !== STAYS && l.main), next = (k: number) => B.list[k].line >= edgeTo;
      for (const { of, geom } of overEdge(mine, new Lines(closedRings(laid)), street, THIN + 8)) if (!taken.near(geom[0], geom[1], 1, next)) { const line = fresh(geom, of.cls, CARRIED); short.add(line); B.add({ geom, line }); }
    }
    let net = netOf(B.list, { reach: 1 });
    yield out;
    // What is left too large between them gets main streets of its own (with no main roads asked for: ordinary streets).
    if (whole && (ask.mains !== 'none' || ringsArea(ask.rings) > TOWN_AT_ONCE)) {
      let any = false;
      const every = Math.max(1000, Math.min(2000, ask.layout ? apart : ask.every));
      for (const b of net.blocks) {
        const mid = ringCentre(b.ring);
        if (b.area < QUARTER_MOST || (laid && inRings(laid, mid[0], mid[1])) || kept(mid[0], mid[1])) continue;
        for (const l of mainLattice(latticeAsk(ask, b.ring, every, lines, 'road'))) for (const g of ashore(l.geom)) lay(g, ask.mains === 'none' ? 'street' : 'road');
        any = true;
        yield out;
      }
      if (any) { net = netOf(B.list, { reach: 1 }); yield out; }
    }
    // Of two bridges that land on one spot, or cross, one is laid: the user's own, then the wider, then the shorter. None ends in
    // the water (as where a road gives way to another in mid-stream), and each is straight.
    if (shore.any) {
      const spans: Array<{ k: number; geom: number[]; stays: boolean; ends: boolean; width: number; len: number }> = [], over = (x: number, y: number) => (shore.at(x, y) < shoreAt && wet(x, y) ? 1 : 0);
      B.list.forEach((b, k) => { const l = lines[b.line]; if (l && !b.outline) runsOf(b.geom, 8, 0, over).forEach((r, i, runs) => { if (r.said && (lineLen(r.geom) > 40 || i === 0 || i === runs.length - 1)) spans.push({ k, geom: r.geom, stays: !l.pk || !!l.id, ends: i === 0 || i === runs.length - 1, width: l.width, len: lineLen(r.geom) }); }); });
      spans.sort((a, b) => Number(b.stays) - Number(a.stays) || b.width - a.width || a.len - b.len);
      const ends = (g: number[]) => [[g[0], g[1]], [g[g.length - 2], g[g.length - 1]]], side = (a: number[], b: number[], p: number[]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      const stay: typeof spans = [], gone = new Map<number, number[][]>(), at = (k: number) => gone.get(k) ?? gone.set(k, []).get(k)!;
      for (const s of spans) {
        const [a, b] = ends(s.geom);
        const twin = !s.stays && (s.ends || stay.some((t) => { const [c, d] = ends(t.geom); return [a, b].some((p) => [c, d].some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < BRIDGES_APART)) || (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0); }));
        if (twin) at(s.k).push(a); else { stay.push(s); if (!s.stays && s.len > 1.001 * Math.hypot(a[0] - b[0], a[1] - b[1])) at(s.k); }
      }
      for (const [k, out] of gone) {
        const b = B.list[k], pieces: number[][] = [[]];
        for (const r of runsOf(b.geom, 8, 0, over)) { if (r.said && out.some((p) => p[0] === r.geom[0] && p[1] === r.geom[1])) { pieces.push([]); continue; } const last = pieces[pieces.length - 1], g = r.said ? ends(r.geom).flat() : r.geom; last.push(...(last.length ? g.slice(2) : g)); }
        B.list[k] = { geom: [], line: -1 };
        for (const geom of pieces) if (geom.length >= 4) B.add({ geom, line: b.line });
      }
      if (gone.size) { net = netOf(B.list, { reach: 1 }); yield out; }
    }
    // Every ring of roads is tied to the rest: one that stands alone gets two streets out.
    for (let round = 0; round < 4; round++) {
      const up = net.junctions.map((_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
      for (const s of net.stretches) up[root(s.from)] = root(s.to);
      const comps = new Map<number, { set: Set<number>; len: number; outline: boolean; ring: boolean }>();
      for (const s of net.stretches) { const k = root(s.from), c = comps.get(k) ?? comps.set(k, { set: new Set(), len: 0, outline: false, ring: false }).get(k)!; c.set.add(s.line); c.len += s.length; if (B.list[s.line].outline) c.outline = true; if (!s.loose) c.ring = true; }
      const alone = [...comps.values()].sort((a, b) => b.len - a.len).filter((c, i) => i > 0 && !c.outline && c.ring && [...c.set].some((k) => { const l = B.list[k].line; return l >= 0 && lines[l].pk !== undefined && (!lines[l].id || lines[l].id === STAYS); }));
      let any = false;
      for (const c of alone) {
        const from: Array<{ x: number; y: number; n: NonNullable<ReturnType<Lines['near']>> }> = [];
        for (const k of c.set) for (let i = 0, g = B.list[k].geom; i < g.length; i += 2) { const n = taken.near(g[i], g[i + 1], 1500, (q) => B.road(q) && !c.set.has(q)); if (n && n.d > 1) from.push({ x: g[i], y: g[i + 1], n }); }
        from.sort((a, b) => a.n.d - b.n.d);
        const one = from[0], two = one && from.find((p) => Math.hypot(p.x - one.x, p.y - one.y) > 0.2 * c.len);
        for (const p of [one, two]) if (p) { const g = [p.x, p.y, p.n.x, p.n.y]; B.add({ geom: g, line: fresh(g, 'road', 'r') }); any = true; }
      }
      if (!any) break;
      net = netOf(B.list, { reach: 1 });
      yield out;
    }
    // What of the new roads leads somewhere is laid, in stretches from crossing to crossing no longer than some 3 km.
    const runs = new Map<number, number[][]>();
    for (const s of net.stretches) {
      const l = B.list[s.line].line;
      if (l < 0 || !lines[l].pk || lines[l].id || s.loose) continue;
      const list = runs.get(l) ?? runs.set(l, []).get(l)!, last = list[list.length - 1];
      if (last && lineLen(last) < 2500 && Math.hypot(last[last.length - 2] - s.geom[0], last[last.length - 1] - s.geom[1]) < 0.01) last.push(...s.geom.slice(2)); else list.push(s.geom.slice());
    }
    const goes = new Set(out.goes);
    for (const l of ask.lines) if (l.id === STAYS) out.roads.push({ geom: l.geom, cls: l.cls, pk: l.pk! });
    for (const l of ask.lines) if (!(l.id && goes.has(l.id))) out.lines.push(l);
    for (const [i, list] of [...runs].sort((a, b) => a[0] - b[0])) for (const g of list) if (lineLen(g) > (short.has(i) ? 1 : 6)) { const geom = g.map(r2), l = lines[i]; out.roads.push({ geom, cls: l.cls, pk: l.pk! }); out.lines.push({ ...l, geom }); }
    yield out;
  }
  // The quarters: the ground between the lines as they stand now; each the part most of it belongs to. The strip
  // between the road along the water and the water is none.
  const B = new Bounds(ask.rings, out.lines, null), net = netOf(B.list, { reach: 1 }), ids = new Set<string>(), found: Quarter[] = [];
  // (D8049) Whether an outline lies on the ground the city had before it was painted larger, or hardly beyond it.
  const edgeWas = laid && whole ? new Lines(closedRings(laid)) : null, old = (g: number[]) => { if (!edgeWas) return false; for (let i = 0; i < g.length; i += 2) if (!inRings(laid!, g[i], g[i + 1]) && !edgeWas.near(g[i], g[i + 1], THIN + 6)) return false; return true; };
  yield out;
  let looked = 0;
  for (const b of net.blocks) {
    if (b.area < 400) continue;
    const votes = new Map<string, number>(), bb = ringsBox([b.ring]), step = Math.max(4, Math.sqrt(b.area / 90));
    let dry = 0, n = 0, h = 0;
    for (let x = bb[0] + step / 2; x < bb[2]; x += step) for (let y = bb[1] + step / 2; y < bb[3]; y += step) {
      if (!pointInRing(b.ring, x, y)) continue;
      const p = parted.at(x, y);
      if (p) votes.set(p, (votes.get(p) ?? 0) + 1);
      n++;
      if (H?.at(x, y)) h++;
      if ((!shore.any || shore.at(x, y) > 0.85 * shoreAt) && !wet(x, y)) dry++;
    }
    if (++looked % 20 === 0) yield out;
    const top = [...votes].sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1))[0];
    if (!top || (dry < 0.3 * n && 2 * h <= n)) continue;
    const c = cleaned(b.ring, b.lines.map((l) => B.list[l].line)), mid = ringCentre(c.ring);
    if (c.sides.length < 3) continue;
    found.push({ id: `${Math.round(mid[0] / 10)}_${Math.round(mid[1] / 10)}`, part: top[0], ring: c.ring, sides: c.sides, area: b.area, geo: '', key: '', ...(2 * h > n ? { held: true } : {}), ...(old(c.ring) ? { was: true } : {}) });
  }
  found.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : b.area - a.area));
  for (const q of found) {
    // (A name that what stands in a kept quarter carries is no other quarter's.)
    while (ids.has(q.id) || (!q.held && ask.named?.includes(q.id))) q.id += 'b';
    ids.add(q.id);
    const clear = ask.clear.filter((r) => pointInRing(q.ring, r[0], r[1])), side = (l: number) => (l < 0 ? '' : `${out.lines[l].cls}|${out.lines[l].width}|${out.lines[l].join ?? 0}`);
    q.geo = hash(JSON.stringify([q.ring.map((v) => Math.round(v * 2)), q.sides.map(side), clear]));
    q.key = `${q.geo}.${W(q.part).key}`;
    out.quarters.push(q);
  }
  out.ms = now() - t0;
  out.done = true;
  return out;
}
/** A piece of the city left larger than this between main roads gets main streets of its own (m²). */
const QUARTER_MOST = 9e6;
const wetOf = (ask: CityAsk) => {
  const hit = (ws: Water[], x: number, y: number) => ws.some((w) => x >= w.box[0] && x <= w.box[2] && y >= w.box[1] && y <= w.box[3] && pointInRing(w.ring, x, y));
  return (x: number, y: number) => (!!ask.hs && heightAt(ask.hs, x, y) < ask.sea) || hit(ask.lakes, x, y) || hit(ask.rivers, x, y);
};
/** What the town builder is asked for a lattice of main streets in a ring. */
const latticeAsk = (ask: CityAsk, ring: number[], every: number, lines: readonly CityLine[], main: string): TownAsk => {
  const N = ask.wishes[REST], b = ringsBox([ring]);
  return { outline: ring, recipe: N.recipe, numbers: { ...N.numbers, pattern: 'grid', turn: null, mainEvery: every, main }, seed: 1, ground: windowOf(ask, b), lines: lines.filter((l) => !l.pk && l.geom.length >= 4), solids: ask.clear, widths: ask.widths, sides: [] };
};
/** A road over the real ground: where it would be too steep, or go lengthwise through water, the cheapest way from before to after. */
function overGround(ask: CityAsk, wet: (x: number, y: number) => boolean): (line: number[]) => number[] {
  const hs = ask.hs, ground: ConnectGround = { hs, wet, built: () => false, bounds: ask.bounds };
  // (A bridge is straight, from bank to bank.)
  const straight = (g: number[]): number[] => {
    const res: number[] = [];
    for (const { said, geom: k } of runsOf(g, 8, 0, (x, y) => (wet(x, y) ? 1 : 0))) { const p = said && lineLen(k) <= 600 ? [...k.slice(0, 2), ...k.slice(-2)] : k; for (let i = res.length ? 2 : 0; i < p.length; i++) res.push(p[i]); }
    return res;
  };
  return (line) => {
    if (!hs) return line;
    const st = Math.max(20, 0.8 * hs.cell), pts: number[] = [];
    for (let i = 0; i + 3 < line.length; i += 2) { const L = Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]), n = Math.max(1, Math.round(L / st)); for (let k = 0; k < n; k++) pts.push(line[i] + ((line[i + 2] - line[i]) * k) / n, line[i + 1] + ((line[i + 3] - line[i + 1]) * k) / n); }
    pts.push(line[line.length - 2], line[line.length - 1]);
    const n = pts.length / 2, h = new Float32Array(n), w = new Uint8Array(n), bad = new Uint8Array(n);
    for (let i = 0; i < n; i++) { h[i] = heightAt(hs, pts[2 * i], pts[2 * i + 1]); w[i] = wet(pts[2 * i], pts[2 * i + 1]) ? 1 : 0; }
    const m = Math.max(1, Math.round(50 / st));
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - m), b = Math.min(n - 1, i + m), L = Math.hypot(pts[2 * b] - pts[2 * a], pts[2 * b + 1] - pts[2 * a + 1]) || 1; if (!w[a] && !w[b] && Math.abs(h[b] - h[a]) / L > 1.35 * STEEP) bad[i] = 1; }
    for (let i = 0; i < n; i++) if (w[i]) { let j = i; while (j < n && w[j]) j++; if ((j - i) * st > 420) bad.fill(1, i, j); i = j; }
    if (!bad.includes(1)) return w.includes(1) ? straight(line) : line;
    // (Steep places closer than 300 m are one; from 200 m before to 200 m after, no longer than 3 km a piece.)
    const gap = Math.round(300 / st), pad = Math.round(200 / st), most = Math.max(4, Math.round(3000 / st)), res: number[] = [];
    let at = 0;
    for (let i = 0; i < n; i++) {
      if (!bad[i]) continue;
      let j = i, last = i;
      while (j < n && j - last <= gap) { if (bad[j]) last = j; j++; }
      let a = Math.max(at, i - pad), b = Math.min(n - 1, last + pad);
      while (a > at && w[a]) a--;
      while (b < n - 1 && w[b]) b++;
      if (b - a < 2) continue;
      const k = Math.max(1, Math.ceil((b - a) / most)), stops = [a];
      for (let q = 1; q < k; q++) { let s = Math.round(a + ((b - a) * q) / k); for (let e = 0; e < most / 4; e++) { if (s + e < b && !bad[s + e] && !w[s + e]) { s += e; break; } if (s - e > stops[stops.length - 1] && !bad[s - e] && !w[s - e]) { s -= e; break; } } if (s > stops[stops.length - 1] && s < b) stops.push(s); }
      stops.push(b);
      for (let q = at; q < a; q++) res.push(pts[2 * q], pts[2 * q + 1]);
      for (let q = 0; q + 1 < stops.length; q++) {
        const A = stops[q], Z = stops[q + 1], direct = Math.hypot(pts[2 * Z] - pts[2 * A], pts[2 * Z + 1] - pts[2 * A + 1]);
        const way = direct > 60 ? connectWay(ground, [pts[2 * A], pts[2 * A + 1], pts[2 * Z], pts[2 * Z + 1]], { water: 'bridge', steep: 100 * STEEP, offBuilt: false, width: 10, alt: 0, cells: 6000 }) : null;
        if (way && way.length < 2.6 * direct) res.push(...way.line.slice(0, -2)); else for (let s = A; s < Z; s++) res.push(pts[2 * s], pts[2 * s + 1]);
      }
      at = b; i = b;
    }
    for (let q = at; q < n; q++) res.push(pts[2 * q], pts[2 * q + 1]);
    return straight(eased(res));
  };
}
/** A city's frame in one go. */
/** What the main roads and the quarters' shapes depend on, as one word: while it stays, only what the quarters are built as has changed (`asWished`). */
export function roadsKey(ask: CityAsk): string {
  const sum = (g: readonly number[]) => { let s = g.length; for (let i = 0; i < g.length; i++) s = (Math.imul(s, 31) + Math.round(g[i] * 100)) | 0; return s; };
  let h = 0;
  if (ask.hs && ask.lie === undefined) { const b = new Int32Array(ask.hs.h.buffer, ask.hs.h.byteOffset, ask.hs.h.length); for (let i = 0; i < b.length; i++) h = (Math.imul(h, 31) + b[i]) | 0; }
  const wish = (id: string) => { const w = ask.wishes[id], r = w.recipe, n = w.numbers; return [r.long, r.short, r.bent, r.streets, r.street, n.pattern, n.turn, n.bend, n.main]; };
  return hash(JSON.stringify([ask.rings.map(sum), ask.clear.map(sum), ask.parts.map((p) => [p.id, p.rings.map(sum)]), Object.keys(ask.wishes).map(wish), ask.mains, ask.layout && [ask.layout.id, ask.layout.numbers, ask.layout.seed], ask.every, ask.edge, ask.centre, h, ask.hs?.cols, ask.sea, ask.lakes.map((w) => sum(w.ring)), ask.rivers.map((w) => sum(w.ring)), ask.lines.map((l) => [l.cls, l.width, l.join, l.id, sum(l.geom)]), ask.laid && [ask.laid.rings.map(sum), ask.laid.parts.map((p) => [p.id, p.rings.map(sum)])], ...(ask.gone ? [ask.gone.map(sum)] : []), ...(ask.lie === undefined ? [] : [ask.lie])])) + (ask.held ? `/${hash(JSON.stringify([ask.held.map((r) => r.map(sum)), ask.named ?? []]))}` : '');
}
/** (D8048) The same roads and quarters where only what is kept has changed (`was`, `now`: their keys). Null: something else has, or there are roads to lay, which go by it. */
export function asHeld(frame: CityFrame, ask: CityAsk, was: string, now: string): CityFrame | null {
  if (was.split('/')[0] !== now.split('/')[0] || frame.roads.length || frame.goes.length) return null;
  const H = ask.held?.length ? new Ground(ask.held) : null;
  return { ...frame, quarters: frame.quarters.map((q) => { const { held: _h, ...rest } = q; void _h; return H && mostly(q.ring, (x, y) => H.at(x, y)) ? { ...rest, held: true as const } : rest; }) };
}
/** The same frame with its quarters asked for as the parts are now. */
export const asWished = (frame: CityFrame, ask: CityAsk): CityFrame => ({ ...frame, quarters: frame.quarters.map((q) => ({ ...q, key: `${q.geo}.${(ask.wishes[q.part] ?? ask.wishes[REST]).key}` })) });

export function layCity(ask: CityAsk): CityFrame { const g = layingCity(ask); for (;;) { const r = g.next(); if (r.done) return r.value; } }

/** The ground's window in a box and a little round it, copied. */
export function windowOf(ask: Pick<CityAsk, 'hs' | 'sea' | 'lakes' | 'rivers'>, b: BBox, pad = 400): TownGround {
  const g: TownGround = { x0: 0, y0: 0, cell: 1, cols: 0, rows: 0, h: null, sea: ask.sea, waters: [] }, w: BBox = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad], hs = ask.hs && fineWindow(ask.hs, w);
  if (hs) {
    const c0 = Math.max(0, Math.floor((w[0] - hs.x0) / hs.cell) - 1), c1 = Math.min(hs.cols - 1, Math.ceil((w[2] - hs.x0) / hs.cell) + 1), r0 = Math.max(0, Math.floor((hs.y0 - w[3]) / hs.cell) - 1), r1 = Math.min(hs.rows - 1, Math.ceil((hs.y0 - w[1]) / hs.cell) + 1);
    if (c1 > c0 && r1 > r0) {
      const cols = c1 - c0 + 1, rows = r1 - r0 + 1, h = new Float32Array(cols * rows);
      for (let r = 0; r < rows; r++) h.set(hs.h.subarray((r0 + r) * hs.cols + c0, (r0 + r) * hs.cols + c0 + cols), r * cols);
      Object.assign(g, { x0: hs.x0 + c0 * hs.cell, y0: hs.y0 - r0 * hs.cell, cell: hs.cell, cols, rows, h });
    }
  }
  const meets = (q: BBox) => q[0] <= w[2] && q[2] >= w[0] && q[1] <= w[3] && q[3] >= w[1];
  g.waters = [...ask.lakes, ...ask.rivers].filter((x) => meets(x.box)).map((x) => ({ ring: x.ring, box: x.box as [number, number, number, number] }));
  return g;
}
const boxes = new WeakMap<CityFrame, BBox[]>();
/**
 * What the town builder is asked for one quarter: its own edges, the main roads near it, what stands there that the
 * city did not make (`near`), its own roll. Nothing of any other quarter counts, so any order gives the same city.
 * (Where the city has main roads, a quarter's own are plain roads: from afar the city's are what is seen.)
 */
export function quarterAsk(ask: CityAsk, frame: CityFrame, q: Quarter, near: Foreign, o: { roll?: number; stage?: 'streets' | 'all'; paint?: Paint | null } = {}): TownAsk {
  const w = ask.wishes[q.part] ?? ask.wishes[REST], fb = ringsBox([q.ring]), hits = (a: readonly number[], pad: number) => a[0] <= fb[2] + pad && a[2] >= fb[0] - pad && a[1] <= fb[3] + pad && a[3] >= fb[1] - pad;
  let bs = boxes.get(frame);
  if (!bs) boxes.set(frame, (bs = frame.lines.map((l) => ringsBox([l.geom]))));
  const mine = new Set(q.sides), idx: number[] = [];
  frame.lines.forEach((l, i) => { if (l.geom.length >= 4 && (mine.has(i) || hits(bs![i], 30))) idx.push(i); });
  const at = new Map(idx.map((i, k) => [i, k])), rings = w.numbers.pattern === 'rings', part = ask.parts.find((p) => p.id === q.part);
  const middle = (): [number, number] => ask.centre && (q.part === REST ? inRings(ask.rings, ...ask.centre) : part && inRings(part.rings, ...ask.centre)) ? ask.centre : (ringCentre((part?.rings ?? ask.rings).reduce((a, b) => (ringsArea([b]) > ringsArea([a]) ? b : a))) as [number, number]);
  return {
    outline: q.ring, recipe: w.recipe, numbers: { ...w.numbers, centre: rings ? w.numbers.centre ?? middle() : null, ...(ask.mains !== 'none' && w.numbers.main === 'main' ? { main: 'road' } : {}) }, seed: hashNumber(`${ask.id}|${q.part}|${w.seed}|${q.id}|${o.roll ?? 0}`) % 1_000_000_007,
    ground: windowOf(ask, fb), lines: [...idx.map((i) => { const { id: _i, ...l } = frame.lines[i]; void _i; return l; }), ...near.lines.filter((l) => (l.fit || (!l.main && !l.barrier)) && hits(ringsBox([l.geom]), 30)).map((l) => (l.fit ? { ...l, main: false } : l))],
    solids: [...near.solids.filter((g) => hits(ringsBox([g]), 5)), ...ask.clear.filter((g) => hits(ringsBox([g]), 5))], born: near.born, gone: near.gone ?? [], cut: near.cut ?? [], paint: o.paint ?? null, widths: ask.widths, sides: q.sides.map((l) => (l < 0 ? -1 : at.get(l) ?? -1)), trim: 40, tall: ask.tall, stage: o.stage ?? 'all',
  };
}
/** What stands in a box that the city did not make: from the squares there and from what is kept singly. */
export function foreignIn(world: World, spaceId: string, town: string, b: BBox, kept: KeptMarks | null = null): Foreign {
  const shut = placesShut(world, spaceId, town, [b[0] - 5, b[1] - 5, b[2] + 5, b[3] + 5]), out: Foreign = { lines: [], solids: [], born: [], gone: shut.gone, cut: shut.cut }, w: BBox = [b[0] - 30, b[1] - 30, b[2] + 30, b[3] + 30], meets = (g: readonly number[]) => { const q = ringsBox([g as number[]]); return q[0] <= w[2] && q[2] >= w[0] && q[1] <= w[3] && q[3] >= w[1]; };
  for (const row of chunksIn(world, spaceId, w)) { const f = foreignOf(row, town, kept); for (const l of f.lines) if (meets(l.geom)) out.lines.push(l); for (const g of f.solids) if (meets(g)) out.solids.push(g); for (const g of f.born) if (meets(g)) out.born.push(g); }
  const mine = `${town}.`;
  for (const t of thingsOf(world, spaceId)) {
    if ((t.kind !== 'road' && t.kind !== 'building' && !(t.kind === 'area' && t.props.room === 1)) || (typeof t.props.fill === 'string' && t.props.fill.startsWith(mine))) continue;
    if (!meets(t.geom)) continue;
    // (D8046) Ground the user drew in the built city is kept free of it.
    if (t.kind === 'area') { if (t.geom.length >= 6) out.solids.push(t.geom); } else if (t.kind === 'building') { if (t.geom.length >= 6) (bornInTown(t) ? out.born : out.solids).push(t.geom); } else if (t.geom.length >= 4) out.lines.push(lineOf(t));
  }
  return out;
}
