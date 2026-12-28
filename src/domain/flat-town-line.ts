// The line of quarters waiting to be built (D8040): which comes next (nearest the middle of the view, its squares free),
// what is finished and can be put on the map, and what is remembered with the city: the quarters it was cut into, and
// which of them stand as they were asked for. The building itself is done elsewhere (`flat-town-job.ts`), by as many
// helpers as there are; the city comes out the same in whatever order they finish.
//
// What a city remembers of its quarters stands beside the squares, not with the plan: the plan is kept with the ground,
// and a note there would have the ground drawn again with every quarter.
import type { World } from '../world-model/world.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import { run, type CommandResult } from './commands.ts';
import { addThings, flatOf, layerFor, thingsOf, type NewThing, type Thing } from './flat.ts';
import { CHUNK_M, chunkId, chunksIn, chunksOf, chunkThings, headOf } from './flat-chunks.ts';
import { simplify } from './flat-ground.ts';
import { paintOf } from './flat-paint.ts';
import { changeTown, FRAME, mainsKey, markOf, townById, type Town } from './flat-town-plan.ts';
import { keptDone, keptFrame, keptMarks, placesIn, quartersRow as rowId, type KeptDone, type KeptFrame } from './flat-town-keep.ts';
import { closedRings, overEdge } from './flat-town-grow.ts';
import { Lines } from './flat-town-lines.ts';
export { keptDone, keptFrame, type KeptDone, type KeptFrame } from './flat-town-keep.ts';
import { ringsArea, ringsBox, type Rings } from './flat-town-parts.ts';
import { foreignIn, foreignOf, knowForeign, layAnew, quarterAsk, type CityAsk, type CityFrame, type CityLaid, type Quarter } from './flat-town-city.ts';
import type { QuarterDone, QuarterJob } from './flat-town-job.ts';
import { easeCame, layEase } from './flat-town-ground.ts';
import { cutMarks, keepMarks, marksOf, type HandMark } from './flat-town-hand.ts';
import { pointInRing, roadClass } from './flat-things.ts';

// ------------------------------------------------------------------------------------------------ what is remembered

const spaceOf = (spaceId: string) => `${spaceId}#town`;
type Tx = Parameters<Parameters<typeof run>[2]>[0];
function keep(tx: Tx, spaceId: string, town: string, what: 'frame' | 'done', v: KeptFrame | KeptDone): void {
  const id = rowId(spaceId, town, what), row = { id, space_id: spaceOf(spaceId), i: 0, j: what === 'frame' ? 0 : 1, head: '{"n":0,"next":1,"box":[0,0,0,0],"layers":{},"sorts":{}}', data: JSON.stringify(v) };
  if (tx.world.get('flat_chunk', id)) tx.update('flat_chunk', row); else tx.insert('flat_chunk', row);
}

/** What a quarter is built from, with the other roll asked for it. */
export const keyOf = (q: Quarter, rolls: Record<string, number>): string => (rolls[q.id] ? `${q.key}:${rolls[q.id]}` : q.key);
/** The quarters that do not stand as they are asked for. */
export function quartersToDo(world: World, spaceId: string, town: string, frame: CityFrame): Quarter[] {
  const k = keptDone(world, spaceId, town), stand = standing(world, spaceId, town, frame);
  return frame.quarters.filter((q) => !q.held && k.done[q.id] !== keyOf(q, k.rolls) && !stand.has(q.id));
}
const standKept = new WeakMap<CityFrame, { row: KeptDone; by: ReadonlyMap<string, string> }>();
/**
 * (D8049) The quarters of a city painted larger that stand as they are, though a street was laid along the old edge
 * beside them: each with the name it had. The same ground, of the same part, asked for as it was built.
 */
export function standing(world: World, spaceId: string, town: string, frame: CityFrame): ReadonlyMap<string, string> {
  const k = keptDone(world, spaceId, town), had = standKept.get(frame);
  if (had?.row === k) return had.by;
  const by = new Map<string, string>(), asked = (key: string) => key.slice(key.indexOf('.') + 1), old = (keptFrame(world, spaceId, town)?.quarters ?? []).filter((o) => k.done[o.id]).map((o) => ({ ...o, b: ringsBox([o.ring]) }));
  // (Outlines are kept thinned: a place this near one may lie on either side of it. A wedge may reach a little farther now, to where the street meets a road.)
  const within = (a: number[], b: number[]) => { const at = new Lines(closedRings([b])); let n = 0, on = 0, by = 0; for (const [x, y] of placesIn(a, 12)) { n++; if (pointInRing(b, x, y)) on++; else if (at.near(x, y, 16)) by++; } return on >= 0.6 * n && on + by >= Math.min(0.97, 1 - 1000 / ringsArea([a])) * n; };
  for (const q of frame.quarters) {
    if (!q.was || q.held || k.done[q.id] === keyOf(q, k.rolls)) continue;
    const b = ringsBox([q.ring]), as = asked(q.key), o = old.find((o) => o.part === q.part && o.b[0] <= b[2] && o.b[2] >= b[0] && o.b[1] <= b[3] && o.b[3] >= b[1] && asked(k.done[o.id]) === `${as}${k.rolls[o.id] ? `:${k.rolls[o.id]}` : ''}` && within(q.ring, o.ring) && within(o.ring, q.ring));
    if (o) by.set(q.id, o.id);
  }
  standKept.set(frame, { row: k, by });
  return by;
}
/** A quarter's outline for looking at from far (cut at its farthest point: a closed line has no ends to hold on to). */
function thin(g: readonly number[]): number[] {
  let f = 0, d = 0;
  for (let i = 2; i < g.length; i += 2) { const q = Math.hypot(g[i] - g[0], g[i + 1] - g[1]); if (q > d) { d = q; f = i; } }
  return [...simplify(g.slice(0, f + 2), 10).slice(0, -2), ...simplify([...g.slice(f), g[0], g[1]], 10).slice(0, -2)].map(Math.round);
}
// (A street's end goes a little past the quarter's edge, on to the middle of the main road.)
const PAD = 30;
/** The squares a box touches. */
export const squaresOf = (spaceId: string, b: readonly number[]): string[] => { const out: string[] = []; for (let i = Math.floor((b[0] - PAD) / CHUNK_M); i <= Math.floor((b[2] + PAD) / CHUNK_M); i++) for (let j = Math.floor((b[1] - PAD) / CHUNK_M); j <= Math.floor((b[3] + PAD) / CHUNK_M); j++) out.push(chunkId(spaceId, i, j)); return out; };

/**
 * The first step of a build: the main roads on the map (each an ordinary road of its own, to be found again without
 * reading the squares), and the quarters written down. From here on the city is whole, its quarters still to come.
 */
export function beginCity(world: World, spaceId: string, id: string, ask: CityAsk, frame: CityFrame, o: { run: string; anew?: boolean; ok?: (t: Thing) => boolean; onto?: (things: NewThing[]) => NewThing[]; /** Quarters to be built with another roll; and those to be built again as they are. */ again?: readonly string[]; redo?: readonly string[] }): CommandResult<{ roads: number; todo: number }> {
  const t = townById(world, spaceId, id);
  if (!t) throw new Error('That city is no longer there.');
  if (!frame.quarters.length) throw new Error(frame.note || 'Nothing would be built there: it is under water, or too small.');
  const label = `Build ${t.name}`, anew = layAnew(t, o.anew), mark = markOf(id, FRAME), goes = new Set(frame.goes), had = keptFrame(world, spaceId, id), was = keptDone(world, spaceId, id);
  // (D8080) The ground the frame was laid on is known, and is there from here on: the roads, and every quarter, on it.
  easeCame(world, ask, frame.eased);
  let eased: string | undefined;
  const quarters = frame.quarters.map((q) => ({ id: q.id, part: q.part, ring: thin(q.ring) })), now = new Map(quarters.map((q) => [q.id, JSON.stringify(q.ring)]));
  // (D8049) Of a city painted larger: the old quarters that stand though a street was laid along the old edge.
  const stand = anew ? new Map<string, string>() : standing(world, spaceId, id, frame), stood = new Set(stand.values());
  // (Squares with ground of quarters that are no more: what the city made there and no quarter holds now goes.)
  const stale: Rings = had ? had.quarters.filter((q) => now.get(q.id) !== JSON.stringify(q.ring) && !stood.has(q.id)).map((q) => q.ring) : t.laid ? t.rings : [], sweep = new Set(was.sweep);
  if (stale.length) { const there = new Set(chunksOf(world, spaceId).map((r) => r.id)); for (const g of stale) for (const s of squaresOf(spaceId, ringsBox([g]))) if (there.has(s)) sweep.add(s); }
  const diffs: CommandResult['diffs'] = [], rolls = { ...was.rolls };
  // (D8048) A quarter in ground that is held stands as it is, whatever is asked for; one the new main roads name otherwise is known by its place.
  const held = new Set(frame.quarters.filter((q) => q.held).map((q) => q.id));
  for (const [q, o] of stand) if (q !== o && was.rolls[o]) rolls[q] = was.rolls[o];
  for (const q of o.again ?? []) if (!held.has(q)) rolls[q] = (rolls[q] ?? 0) + 1;
  for (const q of Object.keys(rolls)) if (!now.has(q)) delete rolls[q];
  const keys = new Map(frame.quarters.map((q) => [q.id, keyOf(q, rolls)])), redo = new Set(o.redo ?? []), done = Object.fromEntries(Object.entries(was.done).filter(([q, k]) => held.has(q) || (keys.get(q) === k && !redo.has(q)))), over = (was.over ?? []).filter((q) => done[q] !== undefined);
  for (const q of held) if (done[q] === undefined) { done[q] = keys.get(q)!; over.push(q); }
  for (const q of stand.keys()) if (done[q] === undefined && !redo.has(q)) { done[q] = keys.get(q)!; over.push(q); }
  diffs.push(...run(world, label, (tx) => { eased = layEase(tx, spaceId, t); }).diffs);
  diffs.push(...run(world, label, (tx) => {
    for (const th of thingsOf(world, spaceId)) if (th.props.fill === mark && th.props.locked !== true && (o.ok?.(th) ?? true) && (anew || goes.has(th.id))) tx.remove('flat_thing', th.id);
    // (D8046) Laid anew, a road the user drew through the city before is one of its main roads now; nothing waits to be fitted.
    if (anew) { for (const th of thingsOf(tx.world, spaceId)) if (th.props.fit === 1) { const row = tx.world.get('flat_thing', th.id), { fit: _f, ...props } = th.props; void _f; if (row) tx.update('flat_thing', { ...row, props: JSON.stringify(props) }); } keepMarks(tx, spaceId, id, []); }
    keep(tx, spaceId, id, 'frame', { on: { rings: ask.rings, parts: ask.parts }, quarters });
    keep(tx, spaceId, id, 'done', { run: o.run, done, rolls, sweep: [...sweep], ...(over.length ? { over } : {}) });
  }).diffs);
  if (frame.roads.length) { const roads = frame.roads.map((r): NewThing => ({ kind: 'road', props: { cls: r.cls, straight: true, pk: r.pk, fill: mark }, geom: r.geom })); diffs.push(...addThings(world, spaceId, o.onto ? o.onto(roads) : roads, label, { symmetry: false }).diffs); }
  // (D8049) The old side streets carried on to the street along the old edge: they belong to the quarters they come from.
  const edge = anew || !had ? [] : frame.roads.filter((r) => r.pk.startsWith('m:e'));
  if (edge.length) {
    const near = new Map<string, FlatChunkRow>(), half = roadClass('road').width / 2 + 0.5;
    for (const r of edge) { const b = ringsBox([r.geom]); for (const row of chunksIn(world, spaceId, [b[0] - 20, b[1] - 20, b[2] + 20, b[3] + 20])) near.set(row.id, row); }
    const streets = [...near.values()].flatMap((row) => chunkThings(row).filter((th) => th.kind === 'road' && typeof th.props.fill === 'string' && th.props.fill.startsWith(`${id}.`) && th.props.fill !== mark && th.props.locked !== true && (o.ok?.(th) ?? true)));
    const ends = overEdge(streets, new Lines(closedRings(had!.on.rings)), new Lines(edge), 2 * half + 2).map(({ of, geom }): NewThing => ({ kind: 'road', layer: of.layer, props: { ...of.props }, geom }));
    if (ends.length) diffs.push(...addThings(world, spaceId, ends, label, { packed: true, symmetry: false }).diffs);
  }
  diffs.push(...changeTown(world, spaceId, id, (x) => {
    const plain = <T extends { built?: unknown }>(w: T): T => { const { built: _b, ...rest } = w; void _b; return rest as T; };
    const { eased: _e, ...plan } = x;
    void _e;
    return { ...plan, ...(eased ? { eased } : {}), rest: plain(x.rest), parts: x.parts.map((p) => (p.keep ? p : plain(p))), laid: true, ...(anew ? { laidAs: mainsKey(x) } : {}), ...(x.mains === 'layout' && x.layout && ask.centre && !x.centre ? { layout: { ...x.layout, at: ask.centre } } : {}) } satisfies Town;
  }, label).diffs);
  return { label, diffs, result: { roads: frame.roads.length, todo: frame.quarters.length - Object.keys(done).length } };
}

/**
 * (D8046) The quarters beside main roads that were moved or taken away, once the blocks along them are fitted: they
 * stand as they are, though they were not built as such. (`frame`: the quarters the roads cut now.) False: nothing of
 * the kind.
 */
export function quartersFitted(tx: Tx, spaceId: string, town: string, frame: CityFrame, marks: readonly HandMark[]): boolean {
  const had = keptFrame(tx.world, spaceId, town), was = keptDone(tx.world, spaceId, town);
  if (!had || frame.roads.length || frame.goes.length) return false;
  const old = had.quarters.filter((q) => q.id in was.done).map((q) => ({ ring: q.ring, b: ringsBox([q.ring]) })), stood = (x: number, y: number) => old.some((q) => x >= q.b[0] && x <= q.b[2] && y >= q.b[1] && y <= q.b[3] && pointInRing(q.ring, x, y));
  const by: number[] = [];
  for (const m of marks) for (let i = 0; i + 3 < m.geom.length; i += 2) { const dx = m.geom[i + 2] - m.geom[i], dy = m.geom[i + 3] - m.geom[i + 1], L = Math.hypot(dx, dy) || 1, n = Math.max(1, Math.ceil(L / 25)); for (let k = 0; k <= n; k++) for (const e of [-6, 6]) by.push(m.geom[i] + (dx * k) / n - (dy / L) * e, m.geom[i + 1] + (dy * k) / n + (dx / L) * e); }
  const now = new Set(frame.quarters.map((q) => q.id)), done = Object.fromEntries(Object.entries(was.done).filter(([q]) => now.has(q))), over = new Set((was.over ?? []).filter((q) => now.has(q)));
  let n = 0;
  for (const q of frame.quarters) {
    const key = keyOf(q, was.rolls);
    if (done[q.id] === key) continue;
    const b = ringsBox([q.ring]);
    let near = false, all = 0, on = 0;
    for (let i = 0; i < by.length && !near; i += 2) near = by[i] >= b[0] && by[i] <= b[2] && by[i + 1] >= b[1] && by[i + 1] <= b[3] && pointInRing(q.ring, by[i], by[i + 1]);
    if (!near) continue;
    for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const x = b[0] + ((b[2] - b[0]) * i) / 10, y = b[1] + ((b[3] - b[1]) * j) / 10; if (pointInRing(q.ring, x, y)) { all++; if (stood(x, y)) on++; } }
    if (!all || on < 0.85 * all) continue;
    done[q.id] = key; over.add(q.id); n++;
  }
  if (!n) return false;
  keep(tx, spaceId, town, 'frame', { on: had.on, quarters: frame.quarters.map((q) => ({ id: q.id, part: q.part, ring: thin(q.ring) })) });
  keep(tx, spaceId, town, 'done', { ...was, done, over: [...over] });
  return true;
}

// ------------------------------------------------------------------------------------------------ the line

interface Held { row: FlatChunkRow | null; /** The square on the map when it was first held. */ was: FlatChunkRow | null; since: number; by: Set<string> }
export interface LineJob extends QuarterJob { base: Map<string, FlatChunkRow | null> }
/** Finished squares are held back until every quarter that touches them is built (each is then written once), but no longer than this, ms. */
const HOLD_MS = 6000;

export class CityLine {
  readonly spaceId: string; readonly town: string; readonly ask: CityAsk; readonly frame: CityFrame; readonly run: string;
  /** Asked for in this build; built and on the map. */
  readonly all: number; built = 0; private ground = 0;
  streets = 0; buildings = 0; metres = 0; area = 0; readonly notes = { stepsM: 0, droppedM: 0, overM: 0, steepest: 0 };
  private readonly todo = new Map<string, { q: Quarter; squares: string[]; x: number; y: number }>();
  private readonly doing = new Map<string, { q: Quarter; squares: string[]; x: number; y: number }>();
  private readonly sweep: Set<string>; private readonly sweeping = new Set<string>();
  private readonly busy = new Set<string>(); private readonly touch = new Map<string, number>();
  private readonly held = new Map<string, Held>(); private readonly left = new Map<string, Set<string>>();
  /** The quarters that touch each square. */
  private readonly near = new Map<string, string[]>();
  private readonly keys = new Map<string, string>(); private readonly made = new Map<string, QuarterDone & { area: number }>();
  private fixed: string[] = []; private readonly more: Record<string, unknown> | null;
  /** (D8048) Ground that is held: what stands on it stays, whichever quarter is built beside it. */
  private readonly shut: Array<{ g: Rings; b: number[] }>;
  constructor(world: World, spaceId: string, town: string, ask: CityAsk, frame: CityFrame, o: { run: string; more?: Record<string, unknown> | null; only?: (q: Quarter) => boolean }) {
    this.spaceId = spaceId; this.town = town; this.ask = ask; this.frame = frame; this.run = o.run; this.more = o.more ?? null;
    const k = keptDone(world, spaceId, town);
    for (const q of frame.quarters) {
      const key = keyOf(q, k.rolls), b = ringsBox([q.ring]), squares = squaresOf(spaceId, b);
      this.keys.set(q.id, key);
      for (const s of squares) { const l = this.near.get(s); if (l) l.push(q.id); else this.near.set(s, [q.id]); }
      if (q.held || k.done[q.id] === key || o.only?.(q) === false) continue;
      this.todo.set(q.id, { q, squares, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }); this.ground += q.area;
      for (const s of squares) this.touch.set(s, (this.touch.get(s) ?? 0) + 1);
    }
    this.all = this.todo.size; this.sweep = new Set(k.sweep);
    this.shut = [...frame.quarters.filter((q) => q.held).map((q) => [q.ring]), ...(ask.held ?? [])].map((g) => ({ g, b: ringsBox(g) }));
  }
  /** Nothing waits, nothing is being built, nothing is held back. */
  get over(): boolean { return !this.todo.size && !this.doing.size && !this.sweep.size && !this.sweeping.size && !this.held.size && !this.left.size; }
  /** A quarter is finished that changed no square (all of it water, say): the next step says so. */
  get bare(): boolean { for (const l of this.left.values()) if (!l.size) return true; return false; }
  get waiting(): number { return this.todo.size + this.doing.size; }
  /** How many quarters are built, those not on the map yet among them; the share of the ground that is. */
  get finished(): number { return this.built + this.made.size; }
  get share(): number { let a = this.area; for (const m of this.made.values()) a += m.area; return this.ground ? a / this.ground : 1; }
  /** The quarters being built now. */
  get now(): Quarter[] { return [...this.doing.values()].map((e) => e.q); }
  waits(id: string): boolean { return this.todo.has(id); }
  private at(world: World, s: string): FlatChunkRow | null { const h = this.held.get(s); return h ? h.row : world.get('flat_chunk', s) ?? null; }
  /** A square changed by hand since it was read: what was held of it counts no more, and the quarters in it are built again. */
  private checked(world: World, s: string): void {
    const h = this.held.get(s);
    if (!h || (world.get('flat_chunk', s) ?? null) === h.was) return;
    this.held.delete(s);
    for (const id of h.by) this.again(id);
  }
  private again(id: string): void {
    const q = this.frame.quarters.find((x) => x.id === id);
    if (!q || this.todo.has(id) || this.doing.has(id)) return;
    const b = ringsBox([q.ring]), squares = squaresOf(this.spaceId, b);
    this.left.delete(id); this.made.delete(id);
    this.todo.set(id, { q, squares, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 });
    for (const s of squares) this.touch.set(s, (this.touch.get(s) ?? 0) + 1);
  }
  /** The next quarter to build, the nearest to a place whose squares no other is working on (null: none just now). */
  next(world: World, x: number, y: number): LineJob | null {
    let best: { q: Quarter; squares: string[] } | null = null, bd = Infinity;
    for (const e of this.todo.values()) { const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd && !e.squares.some((s) => this.busy.has(s))) { bd = d; best = e; } }
    const f = flatOf(world.get('map_space', this.spaceId))!;
    this.fixed = f.layers.filter((l) => l.locked).map((l) => l.id);
    const plan = townById(world, this.spaceId, this.town), kept = plan && keptMarks(plan);
    const job = (quarter: string, squares: string[], rest: Pick<QuarterJob, 'ask' | 'ring' | 'mark' | 'stay'>): LineJob => {
      for (const s of squares) { this.checked(world, s); this.busy.add(s); }
      const base = new Map(squares.map((s): [string, FlatChunkRow | null] => [s, this.at(world, s)]));
      const others = new Set<string>();
      for (const s of squares) for (const q of this.near.get(s) ?? []) others.add(q);
      return { space: this.spaceId, others: [...others], mine: `${this.town}.`, fixed: this.fixed, layers: { building: layerFor(f, 'building'), road: layerFor(f, 'road'), area: layerFor(f, 'area') }, more: this.more, ...(kept ? { kept: { parts: [...kept.parts], quarters: [...kept.quarters] } } : {}), rows: [...base.values()].filter((r): r is FlatChunkRow => !!r), quarter, squares, base, ...rest };
    };
    if (best) {
      const { q, squares } = best, qb = ringsBox([q.ring]), stay = this.shut.filter(({ b }) => b[0] < qb[2] && b[2] > qb[0] && b[1] < qb[3] && b[3] > qb[1]).map((h) => h.g);
      this.doing.set(q.id, this.todo.get(q.id)!); this.todo.delete(q.id);
      const paint = paintOf(world, this.spaceId), k = keptDone(world, this.spaceId, this.town);
      return job(q.id, squares, { ask: quarterAsk(this.ask, this.frame, q, foreignIn(world, this.spaceId, this.town, qb, kept), { roll: k.rolls[q.id] ?? 0, paint: paint?.any ? paint : null }), ring: q.ring, mark: markOf(this.town, q.part), ...(stay.length ? { stay } : {}) });
    }
    // (What no quarter holds any more is cleared once no quarter waits for the square.)
    for (const s of this.sweep) if (!this.busy.has(s) && !(this.touch.get(s) ?? 0)) {
      this.sweep.delete(s);
      if (!this.at(world, s)) continue;
      this.sweeping.add(s);
      const over = new Set(keptDone(world, this.spaceId, this.town).over), stay = [...this.frame.quarters.filter((q) => over.has(q.id) && (this.near.get(s) ?? []).includes(q.id)).map((q) => [q.ring]), ...this.shut.filter(({ b }) => squaresOf(this.spaceId, b).includes(s)).map((h) => h.g)];
      return job('', [s], { ask: null, ring: [], mark: '', ...(stay.length ? { stay } : {}) });
    }
    return null;
  }
  /** A quarter comes back from its helper (`done` null: it failed, and is left out). */
  took(world: World, job: LineJob, done: QuarterDone | null, now: number): void {
    for (const s of job.squares) this.busy.delete(s);
    if (!job.quarter) this.sweeping.delete(job.squares[0]);
    const e = this.doing.get(job.quarter);
    if (e) { this.doing.delete(job.quarter); for (const s of e.squares) this.touch.set(s, this.touch.get(s)! - 1); }
    // (A square was changed by hand meanwhile: built again on what is there now.)
    if (job.squares.some((s) => this.at(world, s) !== job.base.get(s))) { for (const s of job.squares) this.checked(world, s); if (job.quarter) this.again(job.quarter); else this.sweep.add(job.squares[0]); return; }
    if (!done) return;
    for (const r of done.rows) { const h = this.held.get(r.id); if (h) { h.row = r.row; if (job.quarter) h.by.add(job.quarter); } else this.held.set(r.id, { row: r.row, was: world.get('flat_chunk', r.id) ?? null, since: now, by: new Set(job.quarter ? [job.quarter] : []) }); }
    if (job.quarter && e) { this.left.set(job.quarter, new Set(done.rows.map((r) => r.id))); this.made.set(job.quarter, { ...done, rows: [], area: e.q.area }); }
  }
  /** The squares that can be put on the map now, some `most` letters of text at a time (`whole`: also those other quarters still touch). */
  ready(now: number, most = 2.5e6, whole = false): string[] {
    const out: string[] = [];
    let n = 0;
    for (const [s, h] of this.held) {
      if (this.busy.has(s) || !(whole || !(this.touch.get(s) ?? 0) || now - h.since > HOLD_MS)) continue;
      out.push(s); n += h.row ? h.row.data.length : 0;
      if (n > most) break;
    }
    return out;
  }
  /** Put squares on the map: one piece of the build. */
  step(world: World, squares: readonly string[]): CommandResult<number> {
    const t = townById(world, this.spaceId, this.town), k = keptDone(world, this.spaceId, this.town);
    // (The build was taken back meanwhile: nothing more of it is put on the map.)
    if (!t || k.run !== this.run) return { label: '', diffs: [], result: 0 };
    for (const s of squares) this.checked(world, s);
    const put = squares.filter((s) => this.held.has(s)), done = { ...k.done }, foreign = new Map(put.map((s) => { const r = world.get('flat_chunk', s); return [s, r ? foreignOf(r, this.town) : { lines: [], solids: [], born: [] }]; })), finished: string[] = [];
    for (const [q, left] of this.left) { for (const s of put) left.delete(s); if (!left.size) { finished.push(q); done[q] = this.keys.get(q)!; } }
    const rings = marksOf(world, this.spaceId, this.town).length ? finished.map((id) => this.frame.quarters.find((q) => q.id === id)!.ring) : [];
    const r = run(world, `Build ${t.name}`, (tx) => {
      for (const s of put) { const row = this.held.get(s)!.row, had = tx.world.get('flat_chunk', s); if (row && had) tx.update('flat_chunk', row); else if (row) tx.insert('flat_chunk', row); else if (had) tx.remove('flat_chunk', s); }
      const { over: _over, ...was } = k, over = (_over ?? []).filter((q) => !finished.includes(q));
      if (finished.length) cutMarks(tx, this.spaceId, this.town, (x, y) => rings.some((g) => pointInRing(g, x, y)));
      keep(tx, this.spaceId, this.town, 'done', { ...was, ...(over.length ? { over } : {}), done, sweep: [...this.sweep, ...this.sweeping, ...[...this.held.keys()].filter((s) => k.sweep.includes(s) && !put.includes(s))] });
      return finished.length;
    });
    for (const s of put) { this.held.delete(s); const row = world.get('flat_chunk', s); if (row) { knowForeign(row, this.town, foreign.get(s)!); headOf(row); } }
    for (const q of finished) { const m = this.made.get(q)!; this.left.delete(q); this.made.delete(q); this.built++; this.area += m.area; this.streets += m.streets; this.buildings += m.buildings; this.metres += m.metres; this.notes.stepsM += m.notes.stepsM; this.notes.droppedM += m.notes.droppedM; this.notes.overM += m.notes.overM; this.notes.steepest = Math.max(this.notes.steepest, m.notes.steepest); }
    return r;
  }
  /** A quarter is taken out of the line (the plan was changed there while it waited). */
  drop(id: string): void { const e = this.todo.get(id); if (!e) return; this.todo.delete(id); for (const s of e.squares) this.touch.set(s, this.touch.get(s)! - 1); }
}
