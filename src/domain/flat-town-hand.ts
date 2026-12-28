// The user's hand in a built city (D8045). What the city made and the user took away is remembered as gone: its place
// stays empty however often its part is built again, until it is asked for back. What was moved or reshaped is the
// user's own from then on, and its old place stays empty too.
//
// The memory stands beside the squares, by the square kilometre, and is written in the same step as the change
// itself, so that Undo takes both back. The builders read it (`flat-town.ts`: `gone`, `cut`); nothing here builds.
//
// (D8046) A street drawn, moved or taken away in a built city, a park, a square or a building of the user's own put
// there, is also marked: the blocks beside it do not fit it yet. They are fitted when asked for (`flat-town-refit.ts`).
import { Tx, type World } from '../world-model/world.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import type { CommandResult, Thing } from './flat.ts';
import { chunksOf, chunksIn, chunkThings, CHUNK_M } from './flat-chunks.ts';
import { pointInRing, ringsOverlap, roadClass, smoothRoad } from './flat-things.ts';
import { lineLen, runsOf } from './flat-town-lines.ts';

function run<T>(world: World, label: string, fn: (tx: Tx) => T): CommandResult<T> {
  const tx = new Tx(world);
  try { const result = fn(tx); return { label, diffs: tx.finish(), result }; } catch (e) { tx.rollback(); throw e; }
}

type Box = readonly [number, number, number, number];
/** Something that is gone from its place. `main`: one of the city's main roads. `moved`: it stands elsewhere now (it is not counted as taken away). */
export interface Gone { road: boolean; main: boolean; moved: boolean; geom: number[] }

const boxOf = (g: readonly number[], pad = 0): [number, number, number, number] => { const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i + 1 < g.length; i += 2) { b[0] = Math.min(b[0], g[i] - pad); b[1] = Math.min(b[1], g[i + 1] - pad); b[2] = Math.max(b[2], g[i] + pad); b[3] = Math.max(b[3], g[i + 1] + pad); } return b; };
const meets = (a: readonly number[], b: readonly number[]) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
/** The middle of a thing's points. */
export function middleOf(g: readonly number[]): [number, number] { let x = 0, y = 0; const n = g.length / 2; for (let i = 0; i + 1 < g.length; i += 2) { x += g[i] / n; y += g[i + 1] / n; } return [x, y]; }

// ------------------------------------------------------------------------------------------------ the cities of a map, as far as it matters here

/** Past this much ground a city without a layout is built in quarters too (up to it: in one go), m². */
export const TOWN_AT_ONCE = 200e6;
/** A city of a map: where it is, how much ground, whether anything of it was built, whether quarter by quarter. (Read here from its row: `flat-town-plan.ts` stands on `flat.ts`, which asks this.) */
export interface CityPlace { id: string; rings: number[][]; box: [number, number, number, number]; area: number; laid: boolean; great: boolean; /** (D8048) Its ground that is kept, or the user's own: each its outline and holes. */ held: number[][][] }
const areaOf = (g: readonly number[]) => { let s = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) s += g[j] * g[i + 1] - g[i] * g[j + 1]; return Math.abs(s / 2); };
const places = new WeakMap<World, { rev: number; by: Map<string, CityPlace[]> }>();
export function cityPlaces(world: World, spaceId: string): readonly CityPlace[] {
  const rev = world.tableRevision('flat_tile');
  let c = places.get(world);
  if (!c || c.rev !== rev) {
    const by = new Map<string, CityPlace[]>();
    for (const row of world.rows('flat_tile')) {
      if (!row.space_id.endsWith('#town')) continue;
      try {
        const j = JSON.parse(row.data) as { rings?: number[][]; laid?: boolean; mains?: string; layout?: unknown; parts?: Array<{ id?: string; rings?: number[][]; keep?: string }>; quarters?: Array<{ rings?: number[][]; part?: string }> }, space = row.space_id.slice(0, -5);
        if (!Array.isArray(j.rings) || !j.rings.length) continue;
        const area = j.rings.reduce((n, g) => n + areaOf(g), 0), one = j.quarters ?? [], held = [...one.map((q) => q.rings ?? []), ...(j.parts ?? []).filter((p) => p.keep && !one.some((q) => q.part === p.id)).map((p) => p.rings ?? [])];
        (by.get(space) ?? by.set(space, []).get(space)!).push({ id: row.id.slice(row.id.lastIndexOf('#') + 1), rings: j.rings, box: boxOf(j.rings.flat()), area, laid: j.laid === true, held, great: (j.mains === 'layout' && !!j.layout) || area > TOWN_AT_ONCE });
      } catch { /* (a row that cannot be read is no city) */ }
    }
    places.set(world, (c = { rev, by }));
  }
  return c.by.get(spaceId) ?? [];
}
/** Whether a thing was made by a town builder, whatever was done to it since. */
export const bornInTown = (t: Pick<Thing, 'props'>): boolean => typeof t.props.q === 'string' || typeof t.props.pk === 'string';
/** The city that made a thing which is still its own (null: none, or it was changed by hand since). */
const ownerOf = (here: readonly CityPlace[], t: Pick<Thing, 'props'>): CityPlace | null => { const f = t.props.fill; if (typeof f !== 'string') return null; const id = f.slice(0, Math.max(0, f.indexOf('.'))); return (id && here.find((c) => c.id === id)) || null; };

// ------------------------------------------------------------------------------------------------ kept

const rowOf = (spaceId: string, town: string, i: number, j: number) => `${spaceId}#town#${town}#gone#${i}_${j}`;
const CELL = /#gone#(-?\d+)_(-?\d+)$/;
const read = new WeakMap<FlatChunkRow, Gone[]>();
/** What one row remembers: each entry its sort (1: a road, 2: a main one, 4: moved), then its points in centimetres from the square's corner. */
function entries(row: FlatChunkRow): Gone[] {
  let l = read.get(row);
  if (l) return l;
  l = [];
  const at = CELL.exec(row.id);
  try {
    if (at) for (const a of (JSON.parse(row.data) as { t: number[][] }).t) {
      const geom: number[] = [];
      let x = Number(at[1]) * CHUNK_M * 100, y = Number(at[2]) * CHUNK_M * 100;
      for (let k = 1; k + 1 < a.length; k += 2) { x += a[k]; y += a[k + 1]; geom.push(x / 100, y / 100); }
      l.push({ road: !!(a[0] & 1), main: !!(a[0] & 2), moved: !!(a[0] & 4), geom });
    }
  } catch { /* (a row that cannot be read remembers nothing) */ }
  read.set(row, l);
  return l;
}
function write(tx: Tx, spaceId: string, town: string, i: number, j: number, list: readonly Gone[]): void {
  const id = rowOf(spaceId, town, i, j), had = tx.world.get('flat_chunk', id);
  if (!list.length) { if (had) tx.remove('flat_chunk', id); return; }
  const box = boxOf(list.flatMap((g) => boxOf(g.geom))), t = list.map((g) => {
    const a = [(g.road ? 1 : 0) + (g.main ? 2 : 0) + (g.moved ? 4 : 0)];
    let x = i * CHUNK_M * 100, y = j * CHUNK_M * 100;
    for (let k = 0; k + 1 < g.geom.length; k += 2) { const p = Math.round(g.geom[k] * 100), q = Math.round(g.geom[k + 1] * 100); a.push(p - x, q - y); x = p; y = q; }
    return a;
  });
  const row: FlatChunkRow = { id, space_id: `${spaceId}#town`, i: 0, j: 2, head: JSON.stringify({ n: 0, next: 1, box, layers: {}, sorts: {} }), data: JSON.stringify({ t }) };
  if (had) tx.update('flat_chunk', row); else tx.insert('flat_chunk', row);
}
const rowsOf = (world: World, spaceId: string, town: string): FlatChunkRow[] => { const head = `${spaceId}#town#${town}#gone#`; return chunksOf(world, `${spaceId}#town`).filter((r) => r.id.startsWith(head)); };

/**
 * Things of a map are about to be taken away, or (`moved`) put elsewhere, by hand: what of them a city made is noted as
 * gone from its place, in the same step.
 */
export function noteGone(tx: Tx, spaceId: string, things: readonly Thing[], moved = false): void {
  const here = cityPlaces(tx.world, spaceId);
  if (!here.length) return;
  const by = new Map<string, { town: string; i: number; j: number; list: Gone[] }>();
  for (const t of things) {
    if ((t.kind !== 'building' || t.geom.length < 6) && (t.kind !== 'road' || t.geom.length < 4)) continue;
    const [x, y] = middleOf(t.geom);
    let town = ownerOf(here, t);
    // (One that was changed by hand before and stood on its own place still; not one that was moved over another's.)
    if (!town && !moved && bornInTown(t)) { town = here.find((c) => c.laid && c.rings.some((g) => pointInRing(g, x, y))) ?? null; if (town && t.kind === 'building' && overOwn(tx.world, spaceId, town.id, t.geom)) town = null; }
    if (!town) continue;
    const i = Math.floor(x / CHUNK_M), j = Math.floor(y / CHUNK_M), key = `${town.id}|${i}|${j}`;
    (by.get(key) ?? by.set(key, { town: town.id, i, j, list: [] }).get(key)!).list.push({ road: t.kind === 'road', main: String(t.props.pk ?? '').startsWith('m:'), moved, geom: t.geom });
  }
  for (const e of by.values()) { const had = tx.world.get('flat_chunk', rowOf(spaceId, e.town, e.i, e.j)); write(tx, spaceId, e.town, e.i, e.j, [...(had ? entries(had) : []), ...e.list]); }
}
/** Whether a building stands over one that is the city's own. */
function overOwn(world: World, spaceId: string, town: string, g: number[]): boolean {
  const b = boxOf(g), mine = `${town}.`;
  for (const r of chunksIn(world, spaceId, b)) for (const t of chunkThings(r)) if (t.kind === 'building' && t.geom !== g && typeof t.props.fill === 'string' && t.props.fill.startsWith(mine) && meets(boxOf(t.geom), b) && ringsOverlap(t.geom, g, -0.3)) return true;
  return false;
}

/** What is gone from a city, in a box or in all of it. */
export function goneFromCity(world: World, spaceId: string, town: string, box?: Box): Gone[] {
  const out: Gone[] = [];
  for (const r of rowsOf(world, spaceId, town)) {
    if (box) { let b: number[]; try { b = (JSON.parse(r.head) as { box: number[] }).box; } catch { continue; } if (!meets(b, box)) continue; }
    for (const g of entries(r)) if (!box || meets(boxOf(g.geom), box)) out.push(g);
  }
  return out;
}
/** The same as the builders take it: the outlines of buildings that are gone, the side streets, the main roads. */
export function placesShut(world: World, spaceId: string, town: string, box?: Box): { gone: number[][]; cut: number[][]; roads: number[][] } {
  const out = { gone: [] as number[][], cut: [] as number[][], roads: [] as number[][] };
  for (const g of goneFromCity(world, spaceId, town, box)) (g.road ? (g.main ? out.roads : out.cut) : out.gone).push(g.geom);
  return out;
}
const counted = new WeakMap<World, { rev: number; by: Map<string, Gone[]> }>();
/** What was taken away by hand from a city (not what was moved), read once while nothing changes. */
export function takenAway(world: World, spaceId: string, town: string): readonly Gone[] {
  const rev = world.tableRevision('flat_chunk'), key = `${spaceId}|${town}`;
  let c = counted.get(world);
  if (!c || c.rev !== rev) counted.set(world, (c = { rev, by: new Map() }));
  let l = c.by.get(key);
  if (!l) c.by.set(key, (l = goneFromCity(world, spaceId, town).filter((g) => !g.moved)));
  return l;
}
/** Forget that some things were taken away (one step): the next build puts them back. Returns them. */
export function bringBack(world: World, spaceId: string, town: string, which: (g: Gone) => boolean, label = 'Bring back what was taken away'): CommandResult<Gone[]> {
  return run(world, label, (tx) => {
    const back: Gone[] = [];
    for (const r of rowsOf(tx.world, spaceId, town)) {
      const at = CELL.exec(r.id)!, all = entries(r), stay = all.filter((g) => g.moved || !which(g));
      if (stay.length === all.length) continue;
      for (const g of all) if (!stay.includes(g)) back.push(g);
      write(tx, spaceId, town, Number(at[1]), Number(at[2]), stay);
    }
    return back;
  });
}
/** Forget all that is remembered of the user's hand in a city (its plan goes). */
export function forgetHand(tx: Tx, spaceId: string, town: string): void {
  for (const r of rowsOf(tx.world, spaceId, town)) tx.remove('flat_chunk', r.id);
  if (tx.world.get('flat_chunk', marksRow(spaceId, town))) tx.remove('flat_chunk', marksRow(spaceId, town));
}

// ------------------------------------------------------------------------------------------------ what the blocks have still to be fitted to (D8046)

/** A change by hand the blocks beside it do not fit yet. `line`: a street that runs there now; `gone`: the place of one that ran there, or the outline of an area or a building that stood there; `area`: ground of the user's own; `building`: one of theirs over the city's. `main`: a main road of the city's own is meant; `water`: a river (streets may run beside it). */
export interface HandMark { kind: 'line' | 'gone' | 'area' | 'building'; main: boolean; water?: boolean; /** Half a line's width, m. */ half: number; geom: number[] }
type Put = { kind: string; props?: Record<string, unknown>; geom: readonly number[] };
const MARKS = ['line', 'gone', 'area', 'building'] as const, MOST_MARKS = 2000;
const marksRow = (spaceId: string, town: string) => `${spaceId}#town#${town}#marks`;
const marksRead = new WeakMap<FlatChunkRow, HandMark[]>();
export function marksOf(world: World, spaceId: string, town: string): readonly HandMark[] {
  const row = world.get('flat_chunk', marksRow(spaceId, town));
  if (!row) return [];
  let l = marksRead.get(row);
  if (!l) {
    l = [];
    try {
      for (const a of (JSON.parse(row.data) as { m: number[][] }).m) {
        const geom: number[] = [];
        let x = 0, y = 0;
        for (let k = 2; k + 1 < a.length; k += 2) { x += a[k]; y += a[k + 1]; geom.push(x / 100, y / 100); }
        l.push({ kind: MARKS[a[0] & 3], main: !!(a[0] & 4), ...(a[0] & 8 ? { water: true } : {}), half: a[1] / 100, geom });
      }
    } catch { /* (a row that cannot be read marks nothing) */ }
    marksRead.set(row, l);
  }
  return l;
}
export function keepMarks(tx: Tx, spaceId: string, town: string, list: readonly HandMark[]): void {
  const id = marksRow(spaceId, town), had = tx.world.get('flat_chunk', id);
  if (!list.length) { if (had) tx.remove('flat_chunk', id); return; }
  const m = list.slice(-MOST_MARKS).map((k) => { const a = [MARKS.indexOf(k.kind) + (k.main ? 4 : 0) + (k.water ? 8 : 0), Math.round(k.half * 100)]; let x = 0, y = 0; for (let i = 0; i + 1 < k.geom.length; i += 2) { const p = Math.round(k.geom[i] * 100), q = Math.round(k.geom[i + 1] * 100); a.push(p - x, q - y); x = p; y = q; } return a; });
  const row: FlatChunkRow = { id, space_id: `${spaceId}#town`, i: 0, j: 3, head: JSON.stringify({ n: 0, next: 1, box: [0, 0, 0, 0], layers: {}, sorts: {} }), data: JSON.stringify({ m }) };
  if (had) tx.update('flat_chunk', row); else tx.insert('flat_chunk', row);
}
/** What was built anew needs no fitting: the marks on ground that is `inside` go. */
export function cutMarks(tx: Tx, spaceId: string, town: string, inside: (x: number, y: number) => boolean): void {
  const had = marksOf(tx.world, spaceId, town), list = had.flatMap((m): HandMark[] => {
    if (m.kind === 'area' || m.kind === 'building') return inside(...middleOf(m.geom)) ? [] : [m];
    const runs = runsOf(m.geom, 10, 0, (x, y, ux, uy) => (inside(x - uy * 4, y + ux * 4) && inside(x + uy * 4, y - ux * 4) ? 1 : 0));
    return runs.some((r) => r.said) ? runs.filter((r) => !r.said && lineLen(r.geom) > 5).map((r) => ({ ...m, geom: r.geom })) : [m];
  });
  if (list.length !== had.length || list.some((m, i) => m !== had[i])) keepMarks(tx, spaceId, town, list);
}
/** Whether anything of a line (or of an outline) lies in a city. */
function touches(c: CityPlace, g: readonly number[], closed: boolean): boolean {
  if (!meets(boxOf(g), c.box)) return false;
  const n = g.length / 2;
  for (let k = 0; k < (closed ? n : n - 1); k++) {
    const j = (k + 1) % n, dx = g[j * 2] - g[k * 2], dy = g[j * 2 + 1] - g[k * 2 + 1], steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 40));
    for (let s = 0; s <= steps; s++) { const x = g[k * 2] + (dx * s) / steps, y = g[k * 2 + 1] + (dy * s) / steps; if (c.rings.some((r) => pointInRing(r, x, y))) return true; }
  }
  return false;
}
/** (D8048) Whether all of a line (or of an outline) lies in ground of the city that is held: nothing is fitted to anything there. */
function inHeld(c: CityPlace, g: readonly number[]): boolean {
  const odd = (x: number, y: number) => c.held.some((rings) => { let is = false; for (const r of rings) if (pointInRing(r, x, y)) is = !is; return is; });
  for (let i = 0; i + 1 < g.length; i += 2) { const j = Math.min(i + 2, g.length - 2), dx = g[j] - g[i], dy = g[j + 1] - g[i + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 25)); for (let k = 0; k < n; k++) if (!odd(g[i] + (dx * k) / n, g[i + 1] + (dy * k) / n)) return false; }
  return true;
}
/** A line the blocks have to make room for (a river too; a hedge or a row of trees is none), and how wide it is. */
const lineWide = (t: Put): number => { if (t.geom.length < 4) return 0; if (t.kind === 'river') return Math.max(4, Number(t.props?.source) || 0, Number(t.props?.mouth) || 0); if (t.kind !== 'road') return 0; const k = roadClass(t.props?.cls); return k.id === 'hedge' || k.id === 'trees' ? 0 : Number(t.props?.width ?? k.width) || k.width; };
/** Ground of the user's own that keeps the city off it: any but built-up land, and no more than about a quarter of the city. */
const ownGround = (t: Put, c: CityPlace): boolean => t.kind === 'area' && t.geom.length >= 6 && t.props?.cover !== 'built' && areaOf(t.geom) < 0.27 * c.area;
/**
 * Something about to be put on a map by hand: in a built city an area says that its ground is kept free there
 * (`room`), and a main road drawn through a great one that it does not cut its quarters anew (`fit`: the blocks
 * beside it make room for it, all else stays as it is).
 */
export function putInCity<T extends Put>(world: World, spaceId: string, t: T): T {
  if (typeof t.props?.fill === 'string' || (t.kind !== 'area' && t.kind !== 'road')) return t;
  for (const c of cityPlaces(world, spaceId)) {
    if (!c.laid) continue;
    if (t.kind === 'area') { if (ownGround(t, c) && touches(c, t.geom, true)) return { ...t, props: { ...t.props, room: 1 } }; } else if (c.great && t.kind === 'road' && lineWide(t) > 0 && !String(t.props?.pk ?? '').startsWith('m:') && touches(c, t.geom, false)) return { ...t, props: { ...t.props, fit: 1 } };
  }
  return t;
}
/** Whether ground is kept free: an area drawn in the built city, or water. */
const keepsRoom = (t: Put): boolean => t.geom.length >= 6 && (t.kind === 'lake' || t.props?.room === 1);
/** A line as it is drawn on the map: a road with bends is a curve through its points. */
export const asDrawn = (t: Put): number[] => (t.kind === 'road' && t.geom.length >= 4 ? smoothRoad({ geom: [...t.geom], props: t.props ?? {} }) : [...t.geom]);
const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.02);
const shut = (g: readonly number[]) => [...g, g[0], g[1]];
/** Changes by hand in the built cities of a map, marked in the same step: what was there before (`was`) and what is there now. */
export function markHand(tx: Tx, spaceId: string, was: readonly Put[], now: readonly Put[]): void {
  const here = cityPlaces(tx.world, spaceId).filter((c) => c.laid), many = now.length > 300;
  if (!here.length) return;
  for (const c of here) {
    const had = marksOf(tx.world, spaceId, c.id);
    let list = [...had];
    // (One that was marked and never fitted to: its mark goes, and nothing has to be mended where it was.)
    const unmarked = (kind: HandMark['kind'], g: readonly number[]) => { const n = list.length; list = list.filter((m) => m.kind !== kind || !same(m.geom, g)); return list.length < n; };
    for (const t of was) {
      const w = lineWide(t), main = String(t.props?.pk ?? '').startsWith('m:');
      if (w > 0) { const g = asDrawn(t); if (touches(c, g, false) && !unmarked('line', g)) list.push({ kind: 'gone', main, half: w / 2, geom: g }); }
      else if (t.kind === 'lake' || t.kind === 'area' ? keepsRoom(t) : t.kind === 'building' && !bornInTown({ props: t.props ?? {} }) && typeof t.props?.fill !== 'string') { if (touches(c, t.geom, true) && !unmarked(t.kind === 'building' ? 'building' : 'area', t.geom)) list.push({ kind: 'gone', main: false, half: 0, geom: shut(t.geom) }); }
    }
    for (const t of now) {
      if (typeof t.props?.fill === 'string') continue;
      const w = lineWide(t), main = String(t.props?.pk ?? '').startsWith('m:');
      if (w > 0) { const g = asDrawn(t); if (touches(c, g, false)) { unmarked('line', g); list.push({ kind: 'line', main, ...(t.kind === 'river' ? { water: true } : {}), half: w / 2, geom: g }); } }
      else if (t.kind === 'area' || t.kind === 'lake') { if (keepsRoom(t) && touches(c, t.geom, true)) { unmarked('area', t.geom); list.push({ kind: 'area', main: false, half: 0, geom: [...t.geom] }); } }
      else if (t.kind === 'building' && !many && t.geom.length >= 6 && touches(c, t.geom, true) && overOwn(tx.world, spaceId, c.id, [...t.geom])) list.push({ kind: 'building', main: false, half: 0, geom: [...t.geom] });
    }
    if (c.held.length) list = list.filter((m) => had.includes(m) || !inHeld(c, m.geom));
    if (list.length !== had.length || list.some((m, i) => m !== had[i])) keepMarks(tx, spaceId, c.id, list);
  }
}
