// One quarter of a city built and packed away from the map (D8039, D8040): everything it needs is given in plain
// numbers and texts, the squares it touches among them, and the squares come back as they are to be kept. So it can
// be done on a side thread, and the map's own thread only puts the finished squares in their place.
import { World } from '../world-model/world.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import { run } from './commands.ts';
import type { FlatKind, NewThing, Thing } from './flat.ts';
import { addPacked, CHUNK_M, chunkId, forgetThings, removePackedWhere } from './flat-chunks.ts';
import { pointInRing } from './flat-things.ts';
import { inGround, isKept } from './flat-town-keep.ts';
import { buildTown, type TownAsk } from './flat-town.ts';

export interface QuarterJob {
  space: string;
  /** What the city's things carry: `<town>.`, and with it the part whose quarter this is. */
  mine: string; mark: string;
  /** The quarter: its name (every thing it makes carries it, `q`), what it is built from, its outline. No `ask`: the squares are only cleared of what belongs to no quarter any more. */
  quarter: string; ask: TownAsk | null; ring: number[];
  /** The names of the quarters there are now in and round these squares: their things are left alone. `stay`: ground where what quarters before them made stands and stays (D8046), or that is kept as it is (D8048). */
  others: string[]; stay?: number[][][];
  /** (D8048) The parts and the quarters that are kept as they are: what carries their names stays. */
  kept?: { parts: string[]; quarters: string[] };
  /** The layers that are locked: what is on them stays. The layer each kind goes on. */
  fixed: string[]; layers: Partial<Record<FlatKind, string>>;
  /** What else every thing made carries (the year or the level worked on). */
  more: Record<string, unknown> | null;
  /** The squares it touches (nothing is put in any other), and those of them that hold things, as they are. */
  squares: string[]; rows: FlatChunkRow[];
}
export interface QuarterDone {
  /** The squares that changed (null: nothing is left in it). */
  rows: Array<{ id: string; row: FlatChunkRow | null }>;
  streets: number; buildings: number; metres: number;
  notes: { stepsM: number; droppedM: number; overM: number; steepest: number };
  ms: number;
}

/** A place on a thing: half way along a line, the middle of an outline's corners. */
export function placeOf(t: Pick<Thing, 'kind' | 'geom'>): [number, number] {
  const g = t.geom, n = g.length / 2;
  if (t.kind !== 'road') { let x = 0, y = 0; for (let i = 0; i < g.length; i += 2) { x += g[i] / n; y += g[i + 1] / n; } return [x, y]; }
  let left = 0;
  for (let i = 2; i < g.length; i += 2) left += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]);
  left /= 2;
  for (let i = 2; i < g.length; i += 2) { const l = Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]); if (left <= l && l > 0) { const k = left / l; return [g[i - 2] + (g[i] - g[i - 2]) * k, g[i - 1] + (g[i + 1] - g[i - 1]) * k]; } left -= l; }
  return [g[0], g[1]];
}

export function workQuarter(job: QuarterJob): QuarterDone {
  const t0 = performance.now(), w = new World(), before = new Map(job.rows.map((r) => [r.id, r])), fixed = new Set(job.fixed);
  run(w, '', (tx) => { for (const r of job.rows) tx.insert('flat_chunk', r); });
  const out: QuarterDone = { rows: [], streets: 0, buildings: 0, metres: 0, notes: { stepsM: 0, droppedM: 0, overM: 0, steepest: 0 }, ms: 0 }, things: Array<{ kind: FlatKind; layer: string; name: string; props: Record<string, unknown>; geom: number[] }> = [];
  if (job.ask) {
    const squares = new Set(job.squares), inside = (g: readonly number[]) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); y0 = Math.min(y0, g[i + 1]); y1 = Math.max(y1, g[i + 1]); } return squares.has(chunkId(job.space, Math.floor((x0 + x1) / 2 / CHUNK_M), Math.floor((y0 + y1) / 2 / CHUNK_M))); };
    const made = buildTown(job.ask), props = new Map<unknown, Record<string, unknown>>();
    const put = (t: NewThing) => { let p = props.get(t.props); if (!p) props.set(t.props, (p = { ...t.props, ...(job.more ?? {}), q: job.quarter, fill: job.mark })); if (inside(t.geom)) things.push({ kind: t.kind, layer: job.layers[t.kind] ?? '', name: '', props: p, geom: t.geom }); };
    for (const s of made.mains) put(s);
    for (const s of made.streets) put(s);
    for (const b of made.buildings) put(b);
    out.streets = made.mains.length + made.streets.length; out.buildings = made.buildings.length; out.metres = made.notes.streetM + made.notes.mainM;
    out.notes = { stepsM: made.notes.stepsM, droppedM: made.notes.droppedM, overM: made.notes.overM, steepest: made.notes.steepest };
  }
  const own = (t: Thing) => typeof t.props.fill === 'string' && t.props.fill.startsWith(job.mine) && t.props.locked !== true && !fixed.has(t.layer);
  // (What it made before goes; so does what a quarter that is no more made here.)
  const others = new Set(job.others), kept = job.kept && { mine: job.mine, parts: new Set(job.kept.parts), quarters: new Set(job.kept.quarters) }, goes = (t: Thing) => { if (!own(t) || (kept && isKept(kept, t.props))) return false; if (job.ask && t.props.q === job.quarter) return true; if (others.has(String(t.props.q ?? ''))) return false; const [x, y] = placeOf(t); return !job.stay?.some((g) => inGround(g, x, y)) && (!job.ask || pointInRing(job.ring, x, y)); };
  run(w, '', (tx) => { if (job.rows.length) removePackedWhere(tx, job.space, goes); if (things.length) addPacked(tx, job.space, things); });
  const seen = new Set<string>();
  for (const r of w.rows('flat_chunk')) { seen.add(r.id); const b = before.get(r.id); if (!b || b.data !== r.data) out.rows.push({ id: r.id, row: { ...r } }); }
  for (const id of before.keys()) if (!seen.has(id)) out.rows.push({ id, row: null });
  forgetThings();
  out.ms = performance.now() - t0;
  return out;
}
