// The user's hand in a built city (D8045). What the city made and the user took away is remembered as gone: its place
// stays empty however often its part is built again, until it is asked for back. What was moved or reshaped is the
// user's own from then on, and its old place stays empty too.
//
// The memory stands beside the squares, by the square kilometre, and is written in the same step as the change
// itself, so that Undo takes both back. The builders read it (`flat-town.ts`: `gone`, `cut`); nothing here builds.
import { Tx, type World } from '../world-model/world.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import type { CommandResult, Thing } from './flat.ts';
import { chunksOf, chunksIn, chunkThings, CHUNK_M } from './flat-chunks.ts';
import { pointInRing, ringsOverlap } from './flat-things.ts';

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

/** A city of a map: where it is, whether anything of it was built. (Read here from its row: `flat-town-plan.ts` stands on `flat.ts`, which asks this.) */
export interface CityPlace { id: string; rings: number[][]; box: [number, number, number, number]; laid: boolean }
const places = new WeakMap<World, { rev: number; by: Map<string, CityPlace[]> }>();
export function cityPlaces(world: World, spaceId: string): readonly CityPlace[] {
  const rev = world.tableRevision('flat_tile');
  let c = places.get(world);
  if (!c || c.rev !== rev) {
    const by = new Map<string, CityPlace[]>();
    for (const row of world.rows('flat_tile')) {
      if (!row.space_id.endsWith('#town')) continue;
      try {
        const j = JSON.parse(row.data) as { rings?: number[][]; laid?: boolean }, space = row.space_id.slice(0, -5);
        if (!Array.isArray(j.rings) || !j.rings.length) continue;
        (by.get(space) ?? by.set(space, []).get(space)!).push({ id: row.id.slice(row.id.lastIndexOf('#') + 1), rings: j.rings, box: boxOf(j.rings.flat()), laid: j.laid === true });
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
}
