// A town kept with its map (D8036, step T2): where it is, its parts with their names and ways of building, its
// middle, places kept clear. Drawing it changes the plan alone; Build makes ordinary streets and buildings, each
// marked with its part, so that one part can be built again and everything else stays the very same.
//
// The town's own streets come first: one on every seam between two parts, and main streets (to the middle, or as a
// lattice). They belong to the town and stay when a part is built again. The ground between them is each part's;
// side streets of both sides end on them at the same places as far as the two ways of building allow it.
import { newId, type Tx, type World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { addThings, thingsIn, thingsOf, type NewThing, type Thing } from './flat.ts';
import { changePacked, changeProps, chunksIn, chunkThings, removePackedWhere, isPackedId } from './flat-chunks.ts';
import { roadClass, pointInRing, ringsOverlap } from './flat-things.ts';
import { buildingClass } from './flat-kinds.ts';
import { joinEnds, recipeFrom, type Recipe } from './flat-fill.ts';
import { netOf } from './flat-net.ts';
import { buildTown, clipLine, fromMark, mainLattice, mainsFrom, streetMark, townNumbersFrom, type TownAsk, type TownLine, type TownNotes, type TownNumbers } from './flat-town.ts';
import { townAsk } from './flat-town-map.ts';
import { bornInTown, cutMarks, forgetHand, keepMarks, marksOf, middleOf, placesShut } from './flat-town-hand.ts';
import { easingFor, groundFor, groundFrom, groundSaid, layEase, type GroundWish } from './flat-town-ground.ts';
import { easeGone } from './flat-ground.ts';
import { alongHeld, anyKept, Ground, heldGround, heldRoads, inGround, isKept, keepFrom, keepOf, keptMarks, mostly, quartersRow, type Keep, type KeptQuarter } from './flat-town-keep.ts';
export { anyKept, keepOf, keptMarks, quartersRow, type Keep, type KeptQuarter } from './flat-town-keep.ts';
import { partTown, ringsArea, ringsBox, ringsWithout, inRings, REST, type Parted, type Rings } from './flat-town-parts.ts';
import { clearOf, endOn, flipped, goingOn, lineLen, Lines, offLines, outStraight, runsOf } from './flat-town-lines.ts';
import { closedRings, forgotten, grownParts, oldEdge, overEdge, recalled, straightOn, THIN, wasFrom, type TownWas } from './flat-town-grow.ts';
export { clearOf, endOn, flipped, lineLen, Lines, outStraight, runsOf, type Near } from './flat-town-lines.ts';
import { LAYOUTS, type LayoutId, type LayoutNumbers } from './flat-layout.ts';
import { dialled, dialsFrom, MIDDLE, plainWords, wayById, APP_WAYS, type Dials, type Way } from './flat-town-ways.ts';

/** How a part is to be built: its way ('' for a part: the town's), its own numbers where they were changed one by one, the four plain controls, the roll. */
export interface TownWish { way: string; own?: { recipe: Recipe; numbers: TownNumbers }; dials: Dials; seed: number; /** (D8080) What is done to the ground under it (absent: the city's own choice; for a city: nothing). */ ground?: GroundWish; /** As it was last built: what was asked, how much ground, how many things. */ built?: { key: string; area: number; n: number } }
export interface CityLayout { id: LayoutId; numbers: LayoutNumbers; seed: number; at?: [number, number] }
export interface TownPart extends TownWish { id: string; name: string; rings: Rings; /** (D8048) No build touches it: kept as it is, or made the user's own. */ keep?: Keep }
export interface Town {
  id: string; /** Its number among the map's towns. */ n: number; name: string;
  /** Where it is, as painted or outlined; how the ground no part covers is built. */
  rings: Rings; rest: TownWish;
  /** The later over the earlier. */
  parts: TownPart[];
  /** Its middle: the main streets aim at it (null: at the part called a centre, if there is one). */
  centre: [number, number] | null;
  clear: Rings;
  /** Its main streets: by themselves (to the middle if there is one, else a lattice), to the middle, a lattice, none; so far apart (m). */
  mains: 'auto' | 'middle' | 'grid' | 'none' | 'layout'; every: number;
  /** (D8038) Its main roads by one of the layouts (`flat-layout.ts`): which, its numbers, the roll; `at`: the middle it was laid round. Kept while another choice is in use. */
  layout?: CityLayout;
  /** A street along its edge. */
  edge: boolean;
  /** Its main streets were laid: they stay until the whole town is built anew. `laidAs`: what was asked of them then. */
  laid?: boolean; laidAs?: string;
  /** (D8080) What the layer that evens its ground was made from (absent: it has none). */
  eased?: string;
  /** (D8048) Quarters of a great city that no build touches. */
  quarters?: KeptQuarter[];
  /** (D8049) How it was painted when some of its parts were built, where that is otherwise now (a city built in one go; one in quarters has it with them). */
  was?: TownWas[];
}

// ------------------------------------------------------------------------------------------------ kept

const spaceOf = (spaceId: string) => `${spaceId}#town`;
const rowOf = (spaceId: string, id: string) => `${spaceId}#town#${id}`;
const isRing = (g: unknown): g is number[] => Array.isArray(g) && g.length >= 6 && g.length % 2 === 0 && g.every((v) => typeof v === 'number' && Number.isFinite(v));
const ringsFrom = (j: unknown): Rings => (Array.isArray(j) ? j.filter(isRing) : []);
function wishFrom(j: unknown, way: string): TownWish {
  const o = (j && typeof j === 'object' ? j : {}) as Record<string, unknown>, own = o.own as { recipe?: unknown; numbers?: unknown } | undefined, recipe = own && typeof own === 'object' ? recipeFrom(own.recipe) : null, b = o.built as TownWish['built'] | undefined, ground = groundFrom(o.ground);
  return {
    way: typeof o.way === 'string' ? o.way : way, dials: dialsFrom(o.dials), seed: Math.max(1, Math.round(Number(o.seed) || 1)), ...(recipe ? { own: { recipe, numbers: townNumbersFrom(own!.numbers) } } : {}), ...(ground ? { ground } : {}), 
    ...(b && typeof b === 'object' && typeof b.key === 'string' ? { built: { key: b.key, area: Number(b.area) || 0, n: Number(b.n) || 0 } } : {}),
  };
}
function layoutFrom(j: unknown): CityLayout | null {
  const o = (j && typeof j === 'object' ? j : {}) as Record<string, unknown>, at = o.at;
  if (!LAYOUTS.some((l) => l.id === o.id)) return null;
  return { id: o.id as LayoutId, numbers: Object.fromEntries(Object.entries((o.numbers ?? {}) as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]))), seed: Math.max(1, Math.round(Number(o.seed) || 1)), ...(Array.isArray(at) && at.length === 2 && at.every((v) => typeof v === 'number' && Number.isFinite(v)) ? { at: [at[0] as number, at[1] as number] as [number, number] } : {}) };
}
let kept: { world: World; rev: number; by: Map<string, Town[]> } | null = null;
/** The towns kept with a map, in the order they were begun. */
export function townsOf(world: World, spaceId: string): readonly Town[] {
  const rev = world.tableRevision('flat_tile');
  if (!kept || kept.world !== world || kept.rev !== rev) {
    const by = new Map<string, Town[]>();
    for (const row of world.rows('flat_tile')) {
      if (!row.space_id.endsWith('#town')) continue;
      try {
        const j = JSON.parse(row.data) as Record<string, unknown>, rings = ringsFrom(j.rings), space = row.space_id.slice(0, -5), c = j.centre;
        if (!rings.length) continue;
        const parts = (Array.isArray(j.parts) ? j.parts : []).filter((p): p is Record<string, unknown> => !!p && typeof p === 'object' && typeof (p as { id?: unknown }).id === 'string' && ringsFrom((p as { rings?: unknown }).rings).length > 0)
          .map((p): TownPart => { const keep = keepFrom(p.keep); return { ...wishFrom(p, ''), id: String(p.id), name: typeof p.name === 'string' ? p.name.slice(0, 80) : '', rings: ringsFrom(p.rings), ...(keep ? { keep } : {}) }; });
        const town: Town = {
          id: row.id.slice(row.id.lastIndexOf('#') + 1), n: row.i, name: typeof j.name === 'string' && j.name ? j.name.slice(0, 80) : 'City', rings, rest: wishFrom(j.rest, 'courts'), parts,
          centre: Array.isArray(c) && c.length === 2 && c.every((v) => typeof v === 'number' && Number.isFinite(v)) ? [c[0] as number, c[1] as number] : null, clear: ringsFrom(j.clear),
          mains: j.mains === 'middle' || j.mains === 'grid' || j.mains === 'none' || (j.mains === 'layout' && layoutFrom(j.layout)) ? j.mains as Town['mains'] : 'auto', ...(layoutFrom(j.layout) ? { layout: layoutFrom(j.layout)! } : {}), every: Math.max(200, Math.min(5000, Number(j.every) || 800)), edge: j.edge === true, ...(j.laid === true ? { laid: true } : {}), ...(typeof j.laidAs === 'string' ? { laidAs: j.laidAs } : {}), ...(typeof j.eased === 'string' ? { eased: j.eased } : {}),
        };
        const quarters = (Array.isArray(j.quarters) ? j.quarters as Array<Record<string, unknown>> : []).flatMap((q): KeptQuarter[] => { const keep = keepFrom(q?.keep); return keep && typeof q.id === 'string' && Array.isArray(q.rings) && q.rings.length && q.rings.every(isRing) ? [{ id: q.id, rings: q.rings as Rings, keep, ...(typeof q.part === 'string' ? { part: q.part } : {}) }] : []; });
        if (quarters.length) town.quarters = quarters;
        const was = wasFrom(j.was, ringsFrom);
        if (was.length) town.was = was;
        (by.get(space) ?? by.set(space, []).get(space)!).push(town);
      } catch { /* (a row that cannot be read is no town) */ }
    }
    for (const l of by.values()) l.sort((a, b) => a.n - b.n);
    kept = { world, rev, by };
  }
  return kept.by.get(spaceId) ?? [];
}
export const townById = (world: World, spaceId: string, id: string): Town | null => townsOf(world, spaceId).find((t) => t.id === id) ?? null;
const dataOf = (t: Town) => { const { id: _i, n: _n, ...rest } = t; void _i; void _n; return JSON.stringify(rest); };
/** A new town where it was painted. */
export function newTown(world: World, spaceId: string, rings: Rings, way = 'courts'): CommandResult<string> {
  if (!rings.length) throw new Error('A town needs its place: paint it, or draw round it.');
  const all = townsOf(world, spaceId), n = all.reduce((m, t) => Math.max(m, t.n), 0) + 1, id = newId('tn').replace(/[^\w-]/g, '');
  const town: Town = { id, n, name: all.length ? `City ${n}` : 'City', rings, rest: { way, dials: { ...MIDDLE }, seed: 1, ground: { way: 'ease' } }, parts: [], centre: null, clear: [], mains: 'auto', every: 800, edge: false };
  return run(world, 'Paint where the city is', (tx) => { tx.insert('flat_tile', { id: rowOf(spaceId, id), space_id: spaceOf(spaceId), i: n, j: 0, data: dataOf(town) }); return id; });
}
/** The plan of a town changed: one step. */
export function changeTown(world: World, spaceId: string, id: string, patch: (t: Town) => Town, label: string): CommandResult<Town> {
  const row = world.get('flat_tile', rowOf(spaceId, id)), now = townById(world, spaceId, id);
  if (!row || !now) throw new Error('That city is no longer there.');
  const asked = patch(now), next = now.laid && !world.get('flat_chunk', quartersRow(spaceId, id, 'frame')) ? recalled(now, asked) : asked;
  return run(world, label, (tx) => { tx.update('flat_tile', { ...row, data: dataOf(next) }); return next; });
}
/** Forget a city's quarters, and take its main roads off the map where they are kept singly. */
export function forgetQuarters(tx: Tx, spaceId: string, town: string, roads: boolean, ok: (t: Thing) => boolean = () => true): number {
  let n = 0;
  for (const what of ['frame', 'done'] as const) tx.remove('flat_chunk', quartersRow(spaceId, town, what));
  if (roads) for (const t of thingsOf(tx.world, spaceId)) if (typeof t.props.fill === 'string' && t.props.fill.startsWith(`${town}.`) && t.props.locked !== true && ok(t)) { tx.remove('flat_thing', t.id); n++; }
  return n;
}
/** The number a new part gets (its id). */
export const nextPart = (t: Town): string => `p${t.parts.reduce((m, p) => Math.max(m, Number(/^p(\d+)$/.exec(p.id)?.[1] ?? 0)), 0) + 1}`;

// ------------------------------------------------------------------------------------------------ what a part asks for

/** What the things a part made carry (`fill`), until one is changed by hand. The town's own streets: `frame`. */
export const markOf = (town: string, part: string) => `${town}.${part}`;
export const FRAME = 'frame';
export const wishOf = (t: Town, part: string): TownWish => (part === REST ? t.rest : t.parts.find((p) => p.id === part) ?? t.rest);
/** A part's way and its numbers as they stand, its four controls set. */
export function wishNow(world: World, t: Town, part: string): { way: Way | null; recipe: Recipe; numbers: TownNumbers } {
  const w = wishOf(t, part), way = wayById(world, w.way) ?? (part === REST ? APP_WAYS.find((x) => x.id === 'courts')! : null);
  // (A part with no way of its own is built the town's way, as the town's stands.)
  const base = w.own ?? (way ? { recipe: way.recipe, numbers: way.numbers } : wishNow(world, t, REST));
  return { way: way ?? wishNow(world, t, REST).way, ...dialled(base.recipe, base.numbers, w.dials) };
}
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const askKey = (world: World, t: Town, part: string) => {
  const w = wishNow(world, t, part), parted = t.clear.length ? partedOf(t) : null;
  // (Places kept clear count where they lie in the part.)
  const clear = parted ? t.clear.filter((g) => { const b = ringsBox([g]); if (parted.at((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) === part) return true; for (let i = 0; i < g.length; i += 2) if (parted.at(g[i], g[i + 1]) === part) return true; return false; }) : [];
  const ground = groundSaid(t, part);
  return hash(JSON.stringify([w.recipe, w.numbers, wishOf(t, part).seed, ...(clear.length ? [clear] : []), ...(ground.length ? [ground] : [])]));
};
/** What is asked of the main roads, as one word (the layout only where one is in use: every other city's is as it was). */
export const mainsKey = (t: Town) => hash(JSON.stringify([t.centre, t.mains, t.every, t.edge, ...(t.mains === 'layout' && t.layout ? [t.layout.id, Object.entries(t.layout.numbers).sort((a, b) => (a[0] < b[0] ? -1 : 1)), t.layout.seed] : []), ...(groundSaid(t, REST).length ? [groundSaid(t, REST)] : [])]));
/** Whether the main streets are asked for otherwise than they were laid (they change when the whole town is built again). */
export const mainsChanged = (t: Town): boolean => t.laid === true && t.laidAs !== undefined && t.laidAs !== mainsKey(t);
/** Whether a part's ground is larger than it was built. (Read on a grid, it comes out a little otherwise when the city changes elsewhere; where its old outline is known, a strip counts too.) */
const isLarger = (now: number, built: number, known: boolean) => now > built * (known ? 1.005 : 1.04) + 2000;
/** Not built yet; built as it is asked for; asked for otherwise since (or grown). */
export function stateOf(world: World, t: Town, part: string, parted: Parted): 'new' | 'built' | 'changed' {
  const b = wishOf(t, part).built, a = parted.parts.get(part)?.area ?? 0;
  return keepOf(t, part) ? 'built' : !b ? 'new' : b.key !== askKey(world, t, part) || isLarger(a, b.area, !!t.was) ? 'changed' : 'built';
}
/** (D8049) Whether a built part is larger than it was and nothing else is asked of it: the next build adds to it, what stands stays. */
export const onlyLarger = (world: World, t: Town, part: string): boolean => !!t.was?.some((s) => s.of.includes(part)) && !keepOf(t, part) && wishOf(t, part).built?.key === askKey(world, t, part);
const partedKept = new WeakMap<Town, Parted>();
let partedLast: { key: string; parted: Parted } | null = null;
/** A town's parts as they divide it (worked out once for a plan; a change of other things of it leaves it). */
export function partedOf(t: Town): Parted {
  const had = partedKept.get(t);
  if (had) return had;
  const key = JSON.stringify([t.rings, t.parts.map((p) => [p.id, p.rings])]), parted = partedLast?.key === key ? partedLast.parted : partTown(t.rings, t.parts);
  partedLast = { key, parted };
  partedKept.set(t, parted);
  return parted;
}
/** The parts of a town that have ground, the rest last. */
export const partsWithGround = (t: Town, parted: Parted): string[] => [...t.parts.map((p) => p.id), REST].filter((id) => (parted.parts.get(id)?.area ?? 0) > 400);
/** (D8048) What is said where a build is asked for of ground that is kept. */
export const KEPT = 'It is kept as it is: no build touches it. Let it go first.';

// ------------------------------------------------------------------------------------------------ small tools

const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
/**
 * How far apart side streets may end on a street of the town's, so that the ways of both its sides fit it: a
 * module that goes evenly, as nearly as may be, into the blocks of each.
 */
export function joinFor(recipes: readonly Recipe[]): number {
  const sizes = new Map(recipes.map((r) => [`${r.long}|${r.short}`, r]));
  const one = (r: Recipe) => { const long = Math.max(20, r.long), short = Math.max(20, r.short); return long / Math.max(1, Math.round((2 * long) / short)); };
  if (!sizes.size) return 40;
  if (sizes.size === 1) return r2(one([...sizes.values()][0]));
  let best = 40, cost = Infinity;
  for (let J = 24; J <= 60; J += 0.5) {
    let c = 6 / J;
    for (const r of sizes.values()) { const a = Math.max(1, Math.round(r.long / J)), b = Math.max(1, Math.round(r.short / J)); c += 2 * Math.abs((a * J) / r.long - 1) + Math.abs((b * J) / r.short - 1); }
    if (c < cost - 1e-9) { cost = c; best = J; }
  }
  return best;
}

/**
 * (D8047) The blocks that go along a street of the town's, for the ways of both its sides: how far apart rows meet it,
 * and how far apart cross streets. (A way whose blocks are about twice as deep as the other's takes every second place.)
 */
export function bayFor(recipes: readonly Recipe[]): [number, number] {
  const sizes = [...new Map(recipes.map((r) => [`${r.long}|${r.short}`, r])).values()], r1 = (v: number) => Math.round(v * 10) / 10;
  if (!sizes.length) return [80, 160];
  const least = Math.min(...sizes.map((r) => Math.max(20, r.short)));
  let deep = 0, long = 0;
  for (const r of sizes) { const s = Math.max(20, r.short); deep += Math.log(s / 2 ** Math.round(Math.log2(s / least))); long += Math.log(Math.max(20, r.long)); }
  return [r1(Math.exp(deep / sizes.length)), r1(Math.exp(long / sizes.length))];
}

// ------------------------------------------------------------------------------------------------ the town laid out

/** The ground of a part between the town's streets: its ring, the line each side lies on. */
interface Face { part: string; ring: number[]; sides: number[]; area: number }
interface FrameLine extends TownLine { /** New: to be laid. */ pk?: string }
export interface LaidPart { streets: NewThing[]; buildings: NewThing[]; faces: number[][]; notes: TownNotes }
export interface TownLaid {
  parted: Parted;
  /** The town's own streets that are to be laid. */
  frame: NewThing[];
  parts: Map<string, LaidPart>;
  /** What the town made before that goes, and what is left of its streets that are cut. */
  goes: Thing[]; left: Array<{ thing: Thing; geom: number[] }>;
  /** (D8049) Parts that are only larger than they were: what stands of them stays; whether a place is their old ground. */
  grown?: ReadonlySet<string>; stood?: (x: number, y: number) => boolean;
  ms: { frame: number; parts: number };
  done: boolean;
}
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const CENTRAL = new Set(['centre', 'downtown', 'core', 'cbd', 'midtown', 'middle']);
/** The part the main streets aim at when no middle is marked: the first one called a centre (or an old town). */
export function centrePart(t: Town): TownPart | null {
  const old = (p: TownPart) => { const w = plainWords(p.name); return w.includes('old') || w.includes('medieval'); };
  return t.parts.find((p) => plainWords(p.name).some((w) => CENTRAL.has(w)) && !old(p)) ?? t.parts.find((p) => plainWords(p.name).some((w) => CENTRAL.has(w)) || old(p)) ?? null;
}

/**
 * A town laid out, step by step (each `yield` is a place to draw a frame between): its own streets where it has
 * none yet, then each part asked for, its streets alone or with its buildings. Nothing is changed on the map.
 * `anew`: its main streets and seams are laid again too (the whole town built again). `grow` (D8049): of parts that
 * are only larger than they were built, what stands stays, and their new ground is built.
 */
export function* layingTown(world: World, spaceId: string, t: Town, ids: readonly string[], o: { stage: 'streets' | 'all'; anew?: boolean; grow?: boolean; ok?: (t: Thing) => boolean }): Generator<TownLaid, TownLaid> {
  const t0 = now(), parted = partedOf(t), out: TownLaid = { parted, frame: [], parts: new Map(), goes: [], left: [], ms: { frame: 0, parts: 0 }, done: false };
  const want = new Set(ids), box = ringsBox(t.rings), mine = `${t.id}.`, cell = parted.cell, wishes = new Map([REST, ...t.parts.map((p) => p.id)].map((id) => [id, wishNow(world, t, id)]));
  const patternOf = (id: string | null) => (id ? wishes.get(id)!.numbers.pattern : 'grid'), free = (th: Thing) => th.props.locked !== true && (o.ok?.(th) ?? true);
  const grows = o.grow && !o.anew ? grownParts(t, parted, want, (p) => wishOf(t, p).built?.key === askKey(world, t, p)) : null, stands: Thing[] = [];
  if (grows) { out.grown = grows.parts; out.stood = grows.at; }
  /** Well inside the ground that is being built (not merely by its edge). */
  const deep = (x: number, y: number) => { const e = 1.6 * cell; for (const [dx, dy] of [[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]]) { const p = parted.at(x + dx, y + dy); if ((p === null ? !dx && !dy : !want.has(p)) || grows?.at(x + dx, y + dy)) return false; } return true; };
  const seamAt = new Lines(parted.seams);
  // (D8048) Ground that is held: nothing in it goes, nothing is laid or built in it.
  const kept = keptMarks(t), heldAt = kept && new Ground(heldGround(t, () => parted)), held = heldAt || grows ? (x: number, y: number) => !!heldAt?.at(x, y) || !!grows?.at(x, y) : null;
  // What the town made and what of it goes.
  const wide: [number, number, number, number] = [box[0] - 60, box[1] - 60, box[2] + 60, box[3] + 60], gone = new Set<string>(), cuts: Thing[] = [], streetsOf: Thing[] = [];
  for (const th of thingsIn(world, spaceId, wide)) {
    const f = th.props.fill;
    if (typeof f !== 'string' || !f.startsWith(mine) || !free(th)) continue;
    const part = f.slice(mine.length);
    if (grows && th.kind === 'road' && grows.parts.has(part)) stands.push(th);
    if (held && ((kept && isKept(kept, th.props)) || (part !== FRAME && held(...middleOf(th.geom))))) continue;
    if (part === FRAME) {
      if (o.anew) { gone.add(th.id); out.goes.push(th); if (held && th.kind === 'road') streetsOf.push(th); }
      else if (th.kind === 'road') {
        // (A street on a seam that is no more, inside what is built now; a main street inside rings and spokes.)
        const seam = String(th.props.pk ?? '').startsWith('m:s');
        const runs = runsOf(th.geom, 15, 45, (x, y) => (deep(x, y) && (seam ? !seamAt.near(x, y, 1.5 * cell + 14) : patternOf(parted.at(x, y)) === 'rings') ? 1 : 0));
        if (runs.some((r) => r.said)) { gone.add(th.id); out.goes.push(th); for (const r of runs) if (!r.said && lineLen(r.geom) > 20) out.left.push({ thing: th, geom: r.geom.map(r2) }); }
      }
    } else if ((want.has(part) && !grows?.parts.has(part)) || !(part === REST || t.parts.some((p) => p.id === part))) { gone.add(th.id); out.goes.push(th); }
    else cuts.push(th);
  }
  // (D8080) The ground as the plan asks for it, worked out first where it is not known yet.
  const lie = groundFor(world, spaceId, t);
  if (lie?.todo) for (const _ of easingFor(world, lie.todo)) { void _; yield out; }
  // The ground and what stands there and stays; and (D8045) what the user took away, moved or changed of the town's own.
  const hand = placesShut(world, spaceId, t.id, wide), born = (th: Thing) => bornInTown(th) && (typeof th.props.fill !== 'string' || (th.props.fill.startsWith(mine) && th.props.locked === true));
  const all = townAsk(world, spaceId, [box[0], box[1], box[2], box[1], box[2], box[3], box[0], box[3]], wishes.get(REST)!.recipe, wishes.get(REST)!.numbers, 1, { not: (th) => gone.has(th.id), born, hs: groundFor(world, spaceId, t)?.hs });
  if (hand.gone.length) all.gone = hand.gone;
  if (hand.cut.length) all.cut = hand.cut;
  if (streetsOf.length) heldRoads(streetsOf.map((s) => s.geom), all.lines.filter((l) => l.main || l.barrier).map((l) => l.geom), held!, 1.6 * cell + 12).forEach((pieces, i) => { for (const geom of pieces) out.left.push({ thing: streetsOf[i], geom }); });
  for (const l of out.left) { const k = roadClass(l.thing.props.cls), pk = String(l.thing.props.pk ?? ''); all.lines.push({ geom: l.geom, cls: k.id, width: Number(l.thing.props.width ?? k.width), main: pk.startsWith('m:'), ...fromMark(pk) }); }
  all.solids = [...(all.solids ?? []), ...t.clear];
  for (const w of wishes.values()) for (const id of [w.recipe.street, w.numbers.main, 'main', 'road', 'street']) all.widths![id] = roadClass(id).width;
  all.tall = [...new Set([...wishes.values()].flatMap((w) => (w.numbers.mix ?? []).map((m) => m.kind)))].filter((k) => { const b = buildingClass(k); return b.floors !== undefined || b.height !== undefined; });
  const base = joinFor([...wishes.values()].map((w) => w.recipe));
  /** How side streets meet a street between or through these parts; through the parts a line runs through. */
  const numbersOf = (parts: Iterable<string>) => { const r = [...parts].map((p) => wishes.get(p)!.recipe); return { join: joinFor(r), bay: bayFor(r.length ? r : [...wishes.values()].map((w) => w.recipe)) }; };
  const numbersAt = (g: readonly number[]) => { const at = new Set<string>(); for (let i = 0; i < g.length; i += 2) { const p = parted.at(g[i], g[i + 1]); if (p) at.add(p); } return numbersOf(at); };
  // The lines that bound the parts: those on the map, then the new ones.
  const lines: FrameLine[] = [], outlineAt = new Lines(t.rings.map((g) => ({ geom: [...g, g[0], g[1]] })));
  const G = all.ground, height = (x: number, y: number) => { if (!G.h || G.cols < 2) return G.sea + 10; const c = Math.max(0, Math.min(G.cols - 1, Math.round((x - G.x0) / G.cell - 0.5))), r = Math.max(0, Math.min(G.rows - 1, Math.round((G.y0 - y) / G.cell - 0.5))); return G.h[r * G.cols + c]; };
  const wet = (x: number, y: number) => height(x, y) < G.sea || G.waters.some((w) => x >= w.box[0] && x <= w.box[2] && y >= w.box[1] && y <= w.box[3] && pointInRing(w.ring, x, y));
  const shut = (x: number, y: number) => wet(x, y) || wet(x + 7, y) || wet(x - 7, y) || wet(x, y + 7) || wet(x, y - 7) || inRings(t.clear, x, y);
  const beside = (l: TownLine) => l.width / 2 + 15;
  interface Bound { geom: number[]; line: number; outline?: boolean }
  const bounds: Bound[] = [];
  for (const l of all.lines) {
    if (!l.main || l.barrier) continue;
    // (Of the town's own also the short ones that close a border.)
    const least = l.join || l.mine ? 1 : 15;
    if (!l.join) { l.join = base; l.bay = numbersAt(l.geom).bay; }
    const at = lines.push(l) - 1;
    for (const r of runsOf(l.geom, 6, 0, (x, y) => (inRings(t.rings, x, y) || (outlineAt.near(x, y, beside(l) + 2) !== null) ? 1 : 0))) if (r.said && lineLen(r.geom) > least) bounds.push({ geom: r.geom, line: at });
  }
  const mainAt = new Lines(bounds.map((b) => ({ geom: b.geom })));
  /** The line on the map that a place on a new line lies along (−1: none). */
  const along = (x: number, y: number, ux: number, uy: number): number => { const n = mainAt.near(x, y, 36, (b) => bounds[b].line >= 0); return n && n.d <= beside(lines[bounds[n.line].line]) && Math.abs(n.ux * ux + n.uy * uy) > 0.8 ? n.line : -1; };
  /** An end carried on to the line it gives way to. */
  const carried = (g: number[], end: boolean, b: number) => { const i = end ? g.length - 2 : 0, n = mainAt.near(g[i], g[i + 1], 60, (k) => k === b); if (n && n.d >= 0.05) endOn(mainAt, g, end, 60, (k) => k === b); };
  const fresh = (geom: number[], cls: string, o: { join: number; bay: [number, number] }, kind: string): number => lines.push({ geom, cls, width: roadClass(cls).width, main: true, ...o, pk: streetMark(kind, o.join, o.bay) }) - 1;
  const strong = (id: string) => { const s = wishes.get(id)!.recipe.street; return s === 'lane' || s === 'path' ? 0 : s === 'road' || s === 'main' ? 2 : 1; };
  const OUT = -3, SHUT = -2, OPEN = -1;
  /** (D8045) Where one of the town's main streets was that the user took away or moved. */
  const goneAt = hand.roads.length ? new Lines(hand.roads.map((geom) => ({ geom }))) : null, roadGone = (x: number, y: number, ux: number, uy: number) => !!goneAt?.near(x, y, 4, undefined, ux, uy);
  /** The borders that gave way to a street of the map somewhere. */
  const gave: Array<{ runs: ReturnType<typeof runsOf>; street: ((geom: number[]) => number) | null; ring: boolean }> = [];
  /** A line that divides: a new street where it is open ground, nothing where a street of the map runs along it, else a bare edge. */
  const divide = (g: readonly number[], street: ((geom: number[]) => number) | null, outline: boolean) => {
    const runs = goingOn(runsOf(g, 8, 28, (x, y, ux, uy) => { if (!outline && !inRings(t.rings, x, y) && !outlineAt.near(x, y, 24)) return OUT; const m = along(x, y, ux, uy); return m >= 0 ? m : shut(x, y) || roadGone(x, y, ux, uy) ? SHUT : OPEN; }), mainAt, OPEN);
    // (A line that comes back to where it began has no first run and no last.)
    const ring = runs.length > 1 && Math.hypot(g[0] - g[g.length - 2], g[1] - g[g.length - 1]) < 0.01, by = (k: number) => runs[ring ? (k + runs.length) % runs.length : k];
    if (runs.some((r) => r.said >= 0)) gave.push({ runs, street, ring: ring || (runs.length === 1 && Math.hypot(g[0] - g[g.length - 2], g[1] - g[g.length - 1]) < 0.01) });
    runs.forEach((r, k) => {
      if (r.said === OUT || r.said >= 0) return;
      const geom = r.geom.slice();
      if (by(k - 1)?.said >= 0) carried(geom, false, by(k - 1).said);
      if (by(k + 1)?.said >= 0) carried(geom, true, by(k + 1).said);
      bounds.push({ geom, line: r.said === OPEN && street ? street(geom) : -1, ...(outline ? { outline } : {}) });
    });
  };
  for (const g of t.rings) {
    // (The outline begins where it is a corner of nothing: at its first point; its first and last run are one line in the net.)
    const all2 = [...g, g[0], g[1]], runs = bounds.length;
    divide(all2, t.edge ? (geom) => fresh(geom, 'road', { ...numbersAt(geom), join: base }, 'e') : null, true);
    if (bounds.length === runs && !bounds.some((b) => b.line >= 0)) bounds.push({ geom: all2, line: -1, outline: true });
  }
  for (const s of parted.seams) divide(s.geom, (geom) => fresh(geom, Math.max(strong(s.a), strong(s.b)) === 2 ? 'main' : strong(s.a) + strong(s.b) === 0 ? 'street' : 'road', numbersOf([s.a, s.b]), 's'), false);
  // (D8049) Where parts are only larger than they were: a street just outside the old edge of the city, and the main
  // streets that ended there straight on over the new ground.
  const first = lines.length, edgeWas = grows && new Lines(grows.rings.flatMap(closedRings)), offEdge = roadClass('road').width / 2 + 0.5;
  if (grows) for (const rings of grows.rings) for (const g of oldEdge(rings, t.rings, offEdge)) divide(g, (geom) => fresh(geom, 'road', numbersAt(geom), 'e'), false);
  /** What ground lies in a block: how many places of each part (one every so many metres). */
  const votesOf = (ring: number[], area: number, step = Math.max(2, Math.sqrt(area / 90))): Array<[string, number]> => {
    const votes = new Map<string, number>(), bb = ringsBox([ring]);
    for (let x = bb[0] + step / 2; x < bb[2]; x += step) for (let y = bb[1] + step / 2; y < bb[3]; y += step) { if (!pointInRing(ring, x, y)) continue; const p = parted.at(x, y); if (p) votes.set(p, (votes.get(p) ?? 0) + 1); }
    return [...votes].sort((p, q) => q[1] - p[1]);
  };
  // (D8049) A border gives way to a road of the map that runs beside it. Where that road does not reach its corners, or
  // has a gap, the part would run out into its neighbour and be built as that: there short streets close it.
  if (gave.length) {
    /** Parts of which less than half the ground is in blocks of their own. */
    const open = (): string[] => {
      const own = new Map<string, number>();
      for (const b of netOf(bounds, { reach: 1 }).blocks) { if (b.area < 300) continue; const v = votesOf(b.ring, b.area), all = v.reduce((n, x) => n + x[1], 0); if (all) own.set(v[0][0], (own.get(v[0][0]) ?? 0) + (b.area * v[0][1]) / all); }
      return [...parted.parts].filter(([id, p]) => p.area > 1000 && (own.get(id) ?? 0) < 0.5 * p.area).map(([id]) => id);
    };
    if (open().length) {
      const tied = new Set<string>(), tie = (street: ((geom: number[]) => number) | null, ...at: Array<readonly [number, number] | null>) => {
        const geom = at.flatMap((p) => p ?? []), n = geom.length, name = [geom[0], geom[1], geom[n - 2], geom[n - 1]].map(Math.round).join();
        if (n < 4 || lineLen(geom) < 0.1 || tied.has(name)) return;
        tied.add(name); bounds.push({ geom, line: street && !shut(...at[0]!) && !shut(...at[at.length - 1]!) ? street(geom) : -1 });
      };
      const on = (b: number, x: number, y: number): { at: [number, number]; far: number } | null => {
        const g = bounds[b].geom; let best = 60, at: [number, number] | null = null, far = 0;
        for (let i = 0, s = 0; i + 3 < g.length; i += 2) { const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], L = Math.hypot(dx, dy), u = L ? Math.max(0, Math.min(1, ((x - g[i]) * dx + (y - g[i + 1]) * dy) / (L * L))) : 0, d = Math.hypot(x - g[i] - dx * u, y - g[i + 1] - dy * u); if (d < best) { best = d; at = [g[i] + dx * u, g[i + 1] + dy * u]; far = s + L * u; } s += L; }
        return at && { at, far };
      };
      const joined = (a: number, b: number, x: number, y: number) => [[a, b], [b, a]].some(([p, q]) => { const g = bounds[p].geom; return [0, g.length - 2].some((i) => Math.hypot(g[i] - x, g[i + 1] - y) < 60 && !!mainAt.near(g[i], g[i + 1], 1, (k) => k === q)); });
      for (const { runs, street, ring } of gave) runs.forEach((r, k) => {
        if (r.said < 0) return;
        const g = r.geom, first: [number, number] = [g[0], g[1]], last: [number, number] = [g[g.length - 2], g[g.length - 1]], next = runs[k + 1] ?? (ring && runs.length > 1 ? runs[0] : undefined);
        if (k === 0 && !ring) tie(street, first, on(r.said, ...first)?.at ?? null);
        if (!next && !ring) tie(street, last, on(r.said, ...last)?.at ?? null);
        else if (next && next.said >= 0 && next.said !== r.said && !joined(r.said, next.said, ...last)) tie(street, on(r.said, ...last)?.at ?? null, last, on(next.said, ...last)?.at ?? null);
        // (Over a gap in the road along the border.)
        let was = on(r.said, ...first);
        for (let i = 0; i + 3 < g.length; i += 2) {
          const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
          for (let j = 1; j <= n; j++) { const p: [number, number] = [g[i] + (dx * j) / n, g[i + 1] + (dy * j) / n], now = on(r.said, ...p); if (was && now && Math.abs(now.far - was.far) > 5 + 3 * Math.hypot(now.at[0] - was.at[0], now.at[1] - was.at[1])) tie(street, was.at, p, now.at); was = now ?? was; }
        }
      });
      // (What is open still, by whatever chance: its whole border as a bare edge.)
      const still = new Set(open().filter((p) => parted.parts.get(p)!.area > 5000));
      if (still.size) for (const s of parted.seams) if (still.has(s.a) || still.has(s.b)) bounds.push({ geom: s.geom.slice(), line: -1 });
    }
  }
  yield out;
  // Its main streets, where they were not laid before.
  const taken = new Lines(bounds.map((b) => ({ geom: b.geom }))), staysAt = held && out.left.length ? new Lines(out.left) : null;
  /** New main streets put in: not inside `not`, not along another line of the town's. */
  const lay = (made: readonly TownLine[], not: (x: number, y: number) => boolean, gates: readonly number[] = []) => {
    for (const m of made) {
      const [ex, ey] = [m.geom[m.geom.length - 2], m.geom[m.geom.length - 1]], gate = gates.some((v, i) => i % 2 === 0 && Math.hypot(v - ex, gates[i + 1] - ey) < 3);
      // (Never a step inside what it stays out of; along another line only where that goes on for a while.)
      const free = runsOf(gate ? m.geom : outStraight(outlineAt, m.geom), 5, 0, (x, y, ux, uy) => (not(x, y) || roadGone(x, y, ux, uy) ? OUT : OPEN));
      const real = (b: number) => bounds[b].line >= 0 || !!bounds[b].outline, beside = (x: number, y: number, ux: number, uy: number) => { const n = taken.near(x, y, 50, real); return n && Math.abs(n.ux * ux + n.uy * uy) > 0.85 ? n.line : taken.near(x, y, 50, real, ux, uy)?.line ?? OPEN; };
      const runs = free.flatMap((f) => (f.said === OUT ? [f] : goingOn(runsOf(f.geom, 10, 60, beside), taken, OPEN)));
      runs.forEach((r, k) => {
        if (r.said !== OPEN || lineLen(r.geom) < 90) return;
        const geom = r.geom.slice();
        // (An end goes on to the line it gives way to; where it leaves a part that has none, to the line that bounds that part.)
        for (const [j, end] of [[k - 1, false], [k + 1, true]] as const) { const b = runs[j]?.said; if (b !== undefined) endOn(taken, geom, end, b >= 0 ? 90 : 45, b >= 0 ? (q) => q === b : (q) => bounds[q].line >= 0); }
        for (const g of staysAt ? offLines(geom, staysAt) : [geom]) { const b = bounds.push({ geom: g, line: fresh(g.map(r2), m.cls, numbersAt(g), 'r') }) - 1; taken.add(g, b); }
      });
    }
  };
  const inPattern = (x: number, y: number) => patternOf(parted.at(x, y)) === 'rings' || inRings(t.clear, x, y) || (!!held && held(x, y));
  const townAskFor = (ring: number[], main = 'main'): TownAsk => ({ ...all, outline: ring, numbers: { ...wishes.get(REST)!.numbers, pattern: 'grid', turn: null, mainEvery: t.every, main }, sides: [] });
  const around = (g: readonly number[]) => lineLen([...g, g[0], g[1]]);
  const comesIn = (ring: number[]): number[] => { const at: number[] = []; for (const l of lines) if (!l.pk) for (const p of clipLine(ring, l.geom)) for (const i of [0, p.length - 2]) if (outlineAt.near(p[i], p[i + 1], 1) && lineLen(p) < 400) at.push(p[i], p[i + 1]); return at; };
  if ((o.anew || !t.laid) && t.mains !== 'none') {
    const part = t.centre ? null : centrePart(t), aim: [number, number] | null = t.centre ?? (part ? parted.parts.get(part.id)?.middle ?? null : t.mains === 'middle' ? [...parted.parts.values()].reduce<[number, number, number]>((m, p) => [m[0] + p.middle[0] * p.area, m[1] + p.middle[1] * p.area, m[2] + p.area], [0, 0, 0]).map((v, _, a) => v / a[2]).slice(0, 2) as [number, number] : null);
    const ring = aim ? t.rings.find((g) => pointInRing(g, aim[0], aim[1])) : undefined;
    if (t.mains !== 'grid' && aim && ring) {
      const gates = comesIn(ring), made = mainsFrom(townAskFor(ring), aim, Math.max(2, Math.min(9, Math.round(around(ring) / (1.9 * t.every)))), gates);
      lay(made, (x, y) => inPattern(x, y) || (!!part && parted.at(x, y) === part.id), gates);
    } else for (const g of t.rings) lay(mainLattice({ ...townAskFor(g), through: t.centre && pointInRing(g, t.centre[0], t.centre[1]) ? t.centre : null }), inPattern);
    yield out;
  }
  const carriedOn = new Set<number>();
  if (grows) {
    const street = new Lines(bounds.filter((b) => b.line >= first || b.outline)), mains = all.lines.filter((l) => l.main && l.mine);
    for (const l of mains) for (const end of [false, true]) {
      const g = l.geom, i = end ? g.length - 2 : 0;
      if (g.length < 4 || !edgeWas!.near(g[i], g[i + 1], 1.2) || outlineAt.near(g[i], g[i + 1], 2)) continue;
      const had = bounds.length, on = straightOn(g, end, t.rings, shut);
      if (on) lay([{ geom: on, cls: l.cls, width: l.width, main: true }], inPattern);
      if (bounds.length === had) for (const e of overEdge([{ geom: end ? g.slice(-4) : g.slice(0, 4) }], edgeWas!, street, THIN + 8)) { const at = fresh(e.geom, l.cls, numbersAt(e.geom), 'r'); carriedOn.add(at); taken.add(e.geom, bounds.push({ geom: e.geom, line: at }) - 1); }
    }
  }
  // Every part is tied to the town: one that stands alone inside another gets streets out to the rest.
  let net = netOf(bounds, { reach: 1 });
  for (let round = 0; round < 6; round++) {
    const up = net.junctions.map((_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (const s of net.stretches) up[root(s.from)] = root(s.to);
    const comps = new Map<number, { box: [number, number, number, number]; outline: boolean; lines: Set<number>; len: number }>();
    for (const s of net.stretches) {
      const k = root(s.from), c = comps.get(k) ?? comps.set(k, { box: [Infinity, Infinity, -Infinity, -Infinity], outline: false, lines: new Set(), len: 0 }).get(k)!;
      c.lines.add(s.line); c.len += s.length; if (bounds[s.line].outline) c.outline = true;
      for (let i = 0; i < s.geom.length; i += 2) { c.box[0] = Math.min(c.box[0], s.geom[i]); c.box[1] = Math.min(c.box[1], s.geom[i + 1]); c.box[2] = Math.max(c.box[2], s.geom[i]); c.box[3] = Math.max(c.box[3], s.geom[i + 1]); }
    }
    const size = (c: { box: number[] }) => (c.box[2] - c.box[0]) * (c.box[3] - c.box[1]), list = [...comps.values()].sort((a, b) => size(b) - size(a));
    // (An island: it closes ground in, and no outline is in it.)
    const island = list.find((c, i) => i > 0 && !c.outline && [...c.lines].some((l) => net.stretches.some((s) => s.line === l && !s.loose)));
    if (!island) break;
    const mid: [number, number] = [(island.box[0] + island.box[2]) / 2, (island.box[1] + island.box[3]) / 2], ring = t.rings.find((g) => pointInRing(g, mid[0], mid[1])) ?? t.rings[0], own = new Lines([...island.lines].map((l) => ({ geom: bounds[l].geom }))), had = bounds.length;
    const ways = mainsFrom({ ...townAskFor(ring), solids: t.clear }, mid, Math.max(2, Math.min(4, Math.round(island.len / 1300))));
    for (const w of ways) {
      // (From where it leaves the island for the last time.)
      const pts: number[] = [];
      for (const r of runsOf(w.geom, 4, 0, (x, y) => (own.near(x, y, 4) ? 1 : 0))) { if (r.said) { const m = Math.floor(r.geom.length / 4) * 2, n = own.near(r.geom[m], r.geom[m + 1], 6); pts.length = 0; if (n) pts.push(n.x, n.y); } else pts.push(...r.geom.slice(pts.length === 2 ? 0 : 2)); }
      // (Out to the first street of the town's that it meets: from there on the town has its own.)
      out: for (let i = 2, far = 0; i < pts.length; i += 2) {
        const [x, y, dx, dy] = [pts[i - 2], pts[i - 1], pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]], L = Math.hypot(dx, dy);
        for (let s = Math.max(0, 100 - far); s < L; s++) { const n = taken.near(x + (dx * s) / L, y + (dy * s) / L, 1, (q) => bounds[q].line >= 0 && !island.lines.has(q)); if (n) { pts.splice(i, pts.length, n.x, n.y); break out; } }
        far += L;
      }
      if (pts.length >= 4) lay([{ ...w, geom: pts }], (x, y) => inPattern(x, y));
    }
    if (bounds.length === had) break;
    net = netOf(bounds, { reach: 1 });
  }
  // What of the new streets leads somewhere: that is laid.
  const laid = new Map<number, number[][]>();
  for (const s of net.stretches) {
    const l = bounds[s.line].line;
    if (l < 0 || !lines[l].pk) continue;
    if (s.loose) { const [x, y] = [s.geom[s.geom.length - 2], s.geom[s.geom.length - 1]]; if (s.length < 60 || !lines[l].pk!.startsWith('m:r') || ![[40, 0], [-40, 0], [0, 40], [0, -40]].some(([a, b]) => wet(x + a, y + b) || wet(s.geom[0] + a, s.geom[1] + b))) continue; }
    const runs = laid.get(l) ?? laid.set(l, []).get(l)!, last = runs[runs.length - 1];
    if (last && Math.hypot(last[last.length - 2] - s.geom[0], last[last.length - 1] - s.geom[1]) < 0.01) last.push(...s.geom.slice(2)); else runs.push(s.geom.slice());
  }
  // (Each new street is from here on what is laid of it, in one piece or more; what is not laid is no street for anyone.)
  const pieces = new Map<number, number[]>();
  for (let i = 0, n = lines.length; i < n; i++) {
    const l = lines[i];
    if (!l.pk) continue;
    const runs = (laid.get(i) ?? []).filter((g) => lineLen(g) > (carriedOn.has(i) ? 1 : 6)).map((g) => g.map(r2)), at: number[] = [];
    runs.forEach((g, k) => { out.frame.push({ kind: 'road', props: { cls: l.cls, straight: true, pk: l.pk, fill: markOf(t.id, FRAME) }, geom: g }); if (k) at.push(lines.push({ ...l, geom: g }) - 1); else { at.push(i); lines[i] = { ...l, geom: g }; } });
    if (!runs.length) lines[i] = { ...l, geom: [], main: false };
    pieces.set(i, at);
  }
  const lineAt = new Lines(lines);
  /** The street a side of a face lies on (−1: none was laid there). */
  const sideOn = (b: number, ax: number, ay: number, bx: number, by: number): number => { const l = bounds[b].line, at = pieces.get(l); if (l < 0 || !at) return l; const n = lineAt.near((ax + bx) / 2, (ay + by) / 2, 1.5, (k) => at.includes(k)); return n ? n.line : -1; };
  // The ground between: each face the part most of it belongs to.
  const faces: Face[] = [];
  for (const b of net.blocks) {
    if (b.area < 300) continue;
    const top = votesOf(b.ring, b.area)[0], g = b.ring;
    if (top && !(held && mostly(g, held))) faces.push({ part: top[0], ring: g, sides: b.lines.map((l, i) => sideOn(l, g[i * 2], g[i * 2 + 1], g[(i * 2 + 2) % g.length], g[(i * 2 + 3) % g.length])), area: b.area });
  }
  out.ms.frame = now() - t0;
  // (D8049) The old side streets carried on to the street along the old edge: they belong to their part.
  const ends = grows ? overEdge(stands, edgeWas!, new Lines(out.frame.filter((f) => String(f.props!.pk).startsWith('m:e')).map((f) => ({ geom: f.geom }))), 2 * offEdge + 2) : [];
  for (const { of, geom } of ends) all.lines.push({ geom, cls: String(of.props.cls), width: roadClass(of.props.cls).width, main: false });
  // Where streets end already on the town's streets: a part built now meets them there.
  const meets: number[] = [];
  const endsOn = (g: readonly number[], cls: string) => { for (const i of [0, g.length - 2]) { const n = lineAt.near(g[i], g[i + 1], roadClass(cls).width / 2 + 17); if (n && n.d < 2) meets.push(n.x, n.y); } };
  for (const l of all.lines) if (!l.main && !l.barrier) endsOn(l.geom, l.cls);
  // What other parts made that lies where a part is built now goes, or is cut at its edge.
  const mineNow = faces.filter((f) => want.has(f.part)), holds = (x: number, y: number) => mineNow.some((f) => pointInRing(f.ring, x, y)), freshAt = new Lines(out.frame.map((f) => ({ geom: f.geom })));
  const stay: TownAsk['lines'] = [], fell = new Set<string>();
  for (const th of cuts) {
    if (th.kind === 'building') { let x = 0, y = 0; const n = th.geom.length / 2; for (let i = 0; i < th.geom.length; i += 2) { x += th.geom[i] / n; y += th.geom[i + 1] / n; } if ((deep(x, y) && holds(x, y)) || th.geom.some((_, i) => i % 2 === 0 && !!freshAt.near(th.geom[i], th.geom[i + 1], 5)) || !!freshAt.near(x, y, 6)) { fell.add(th.id); out.goes.push(th); } }
    else if (th.kind === 'road') {
      const dip = runsOf(th.geom, 10, 0, (x, y) => (deep(x, y) ? 1 : 0));
      if (!dip.some((r) => r.said)) continue;
      const keep = runsOf(th.geom, 2, 0, (x, y) => (holds(x, y) ? 1 : 0)).filter((r) => !r.said && lineLen(r.geom) > 12);
      fell.add(th.id); out.goes.push(th);
      for (const r of keep) { const g = r.geom.map(r2); for (const i of [0, g.length - 2]) { const n = lineAt.near(g[i], g[i + 1], 4); if (n) { g[i] = r2(n.x); g[i + 1] = r2(n.y); } } out.left.push({ thing: th, geom: g }); endsOn(g, String(th.props.cls)); stay.push({ geom: g, cls: String(th.props.cls), width: roadClass(th.props.cls).width, main: false }); }
    }
  }
  if (fell.size) {
    // (Read again without them: what is built now stands on their ground.)
    const again = townAsk(world, spaceId, all.outline, all.recipe, all.numbers, 1, { not: (th) => gone.has(th.id) || fell.has(th.id), born });
    all.solids = [...(again.solids ?? []), ...t.clear];
    all.lines = [...again.lines.map((l) => (l.main ? lines.find((m) => !m.pk && m.geom.length === l.geom.length && m.geom[0] === l.geom[0] && m.geom[1] === l.geom[1]) ?? l : l)), ...stay];
  }
  yield out;
  // The parts, one after another, each face from its own edges and its own roll.
  const boxes = lines.map((l) => ringsBox([l.geom])), hits = (a: readonly number[], b: readonly number[], pad: number) => a[0] <= b[2] + pad && a[2] >= b[0] - pad && a[1] <= b[3] + pad && a[3] >= b[1] - pad;
  const others = all.lines.filter((l) => !l.main || l.barrier).map((l) => ({ l, b: ringsBox([l.geom]) })), boxed = (l?: number[][]) => (l ?? []).map((g) => ({ g, b: ringsBox([g]) })), solids = boxed(all.solids), theirs = boxed(all.born), empty = boxed(all.gone), cut = boxed(all.cut);
  for (const id of partsWithGround(t, parted)) {
    if (!want.has(id)) continue;
    const w = wishes.get(id)!, part: LaidPart = { streets: [], buildings: [], faces: [], notes: { streetM: 0, mainM: 0, stepsM: 0, droppedM: 0, overM: 0, steepest: 0, closes: 0 } }, marked = new Map<unknown, Record<string, unknown>>(), mark = markOf(t.id, id);
    const own = (th: NewThing): NewThing => { let p = marked.get(th.props); if (!p) marked.set(th.props, (p = { ...th.props, fill: mark })); return { ...th, props: p }; };
    const middle = t.centre && parted.at(t.centre[0], t.centre[1]) === id ? t.centre : parted.parts.get(id)!.middle;
    out.parts.set(id, part);
    for (const { of, geom } of ends) if (of.props.fill === mark) { part.streets.push({ kind: 'road', layer: of.layer, props: { ...of.props }, geom }); part.notes.streetM += lineLen(geom); }
    for (const f of faces.filter((x) => x.part === id).sort((a, b) => b.area - a.area)) {
      const fb = ringsBox([f.ring]), idx = lines.map((_, i) => i).filter((i) => lines[i].main && (f.sides.includes(i) || hits(boxes[i], fb, 30))), at = new Map(idx.map((i, k) => [i, k])), near: number[] = [];
      for (let i = 0; i < meets.length; i += 2) if (hits([meets[i], meets[i + 1], meets[i], meets[i + 1]], fb, 20)) near.push(meets[i], meets[i + 1]);
      const made = buildTown({
        ...all, outline: f.ring, recipe: w.recipe, numbers: { ...w.numbers, centre: w.numbers.pattern === 'rings' ? w.numbers.centre ?? middle : null }, seed: wishOf(t, id).seed * 7919 + Number(hashNumber(`${t.id}|${id}`)) % 100000,
        lines: [...idx.map((i) => lines[i]), ...others.filter((x) => hits(x.b, fb, 30)).map((x) => x.l)], solids: solids.filter((s) => hits(s.b, fb, 5)).map((s) => s.g),
        born: theirs.filter((s) => hits(s.b, fb, 5)).map((s) => s.g), gone: empty.filter((s) => hits(s.b, fb, 5)).map((s) => s.g), cut: cut.filter((s) => hits(s.b, fb, 5)).map((s) => s.g),
        sides: f.sides.map((l) => (l < 0 ? -1 : at.get(l)!)), meets: near, trim: 40, stage: o.stage,
      });
      let streets = [...made.mains, ...made.streets];
      // (A side that runs beside a road of the map: its streets carried on to that road.)
      if (f.sides.some((l) => l < 0)) { const short = (g: number[], i: number) => { const n = lineAt.near(g[i], g[i + 1], 36, (k) => !lines[k].pk); return !!n && n.d > 0.6 && n.d <= beside(lines[n.line]) + 1; }; streets = streets.map((s) => (short(s.geom, 0) || short(s.geom, s.geom.length - 2) ? joinEnds(world, spaceId, [s], 20, (th) => gone.has(th.id) || fell.has(th.id))[0] : s)); }
      for (const s of streets) { part.streets.push(own(s)); endsOn(s.geom, String(s.props!.cls)); }
      for (const b of made.buildings) part.buildings.push(own(b));
      part.faces.push(f.ring);
      const a = part.notes, c = made.notes;
      a.streetM += c.streetM; a.mainM += c.mainM; a.stepsM += c.stepsM; a.droppedM += c.droppedM; a.overM += c.overM; a.closes += c.closes; a.steepest = Math.max(a.steepest, c.steepest);
      yield out;
    }
  }
  out.ms.parts = now() - t0 - out.ms.frame;
  out.done = true;
  return out;
}
export const hashNumber = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** A town laid out in one go. */
export function layTown(world: World, spaceId: string, t: Town, ids: readonly string[], o: { stage: 'streets' | 'all'; anew?: boolean; grow?: boolean; ok?: (t: Thing) => boolean }): TownLaid {
  const g = layingTown(world, spaceId, t, ids, o);
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}

// ------------------------------------------------------------------------------------------------ built

export interface TownBuilt { parts: string[]; streets: number; buildings: number; metres: number; said: string }
/**
 * Build a town, or some of its parts (one step): what they made before goes, what was changed by hand or locked
 * stays and is built round, everything outside them stays as it is. `grow`: see `layingTown`.
 */
export function buildTownOnMap(world: World, spaceId: string, id: string, ids: readonly string[] | 'all', o: { onto?: (things: NewThing[]) => NewThing[]; ok?: (t: Thing) => boolean; anew?: boolean; grow?: boolean } = {}): CommandResult<TownBuilt> {
  const t = townById(world, spaceId, id);
  if (!t) throw new Error('That city is no longer there.');
  const parted = partedOf(t), ground = partsWithGround(t, parted), asked = ids === 'all' ? ground : ids.filter((x) => ground.includes(x)), want = asked.filter((x) => !keepOf(t, x));
  if (!want.length) throw new Error(asked.length ? KEPT : 'There is no ground left for it: other parts lie over it.');
  const laid = layTown(world, spaceId, t, want, { stage: 'all', anew: o.anew, grow: o.grow, ok: o.ok }), things: NewThing[] = laid.frame.slice();
  let streets = laid.frame.length, buildings = 0, metres = laid.frame.reduce((s, f) => s + lineLen(f.geom), 0);
  for (const l of laid.left) things.push({ kind: l.thing.kind, layer: l.thing.layer, name: l.thing.name, props: l.thing.props, geom: l.geom });
  const kept = things.length - laid.frame.length, notes = { stepsM: 0, droppedM: 0, overM: 0, steepest: 0 };
  for (const p of laid.parts.values()) { for (const s of p.streets) things.push(s); for (const b of p.buildings) things.push(b); streets += p.streets.length; buildings += p.buildings.length; metres += p.notes.streetM + p.notes.mainM; notes.stepsM += p.notes.stepsM; notes.droppedM += p.notes.droppedM; notes.overM += p.notes.overM; notes.steepest = Math.max(notes.steepest, p.notes.steepest); }
  if (things.length === kept) throw new Error('Nothing would be built there: it is under water, too small, or taken.');
  const name = (p: string) => (p === REST ? (t.parts.length ? 'the rest' : t.name) : t.parts.find((x) => x.id === p)?.name || 'a part'), label = asked.length === ground.length ? `Build ${t.name}` : `Build ${want.map(name).join(', ')}`;
  const gone = new Set(laid.goes.map((x) => x.id)), diffs: CommandResult['diffs'] = [];
  // (D8080) The ground first: what it is laid out on is there from here on.
  let eased: string | undefined;
  diffs.push(...run(world, label, (tx) => { eased = layEase(tx, spaceId, t); }).diffs);
  if (world.get('flat_chunk', quartersRow(spaceId, id, 'done'))) diffs.push(...run(world, label, (tx) => forgetQuarters(tx, spaceId, id, false)).diffs);
  if (gone.size) diffs.push(...run(world, label, (tx) => { removePackedWhere(tx, spaceId, (x) => gone.has(x.id)); for (const x of gone) if (!isPackedId(x)) tx.remove('flat_thing', x); }).diffs);
  // (What was cut keeps the year and the level it had; what is new takes those worked on.)
  // (D8046) What is built now fits what the user drew there: nothing of it waits to be fitted any more.
  if (marksOf(world, spaceId, id).length) { const all = want.length === ground.length && !laid.grown; diffs.push(...run(world, label, (tx) => (all ? keepMarks(tx, spaceId, id, []) : cutMarks(tx, spaceId, id, (x, y) => want.includes(parted.at(x, y) ?? '') && !laid.stood?.(x, y)))).diffs); }
  const cut = things.slice(laid.frame.length, laid.frame.length + kept), made = [...things.slice(0, laid.frame.length), ...things.slice(laid.frame.length + kept)];
  diffs.push(...addThings(world, spaceId, [...cut, ...(o.onto ? o.onto(made) : made)], label, { packed: true, symmetry: false }).diffs);
  diffs.push(...changeTown(world, spaceId, id, (x) => {
    // (A part this one was painted over has less ground now, and fewer things of its own: that is no change by hand.)
    const lost = (p: string) => { const f = markOf(t.id, p); return laid.goes.reduce((n, g) => n + (g.props.fill === f ? 1 : 0), 0) - laid.left.reduce((n, l) => n + (l.thing.props.fill === f ? 1 : 0), 0); };
    const mark = (w: TownWish, p: string): TownWish => {
      const area = Math.round(parted.parts.get(p)?.area ?? 0);
      if (want.includes(p)) return { ...w, built: { key: askKey(world, x, p), area, n: (laid.grown?.has(p) ? (w.built?.n ?? 0) - lost(p) : 0) + (laid.parts.get(p)?.streets.length ?? 0) + (laid.parts.get(p)?.buildings.length ?? 0) } };
      return w.built ? { ...w, built: { ...w.built, area: Math.min(area, w.built.area), n: w.built.n - lost(p) } } : w;
    };
    const { eased: _e, was: _w, ...plan } = x, was = forgotten(x, want, (p) => isLarger(parted.parts.get(p)?.area ?? 0, wishOf(x, p).built?.area ?? Infinity, true));
    void _e; void _w;
    return { ...plan, ...(was.length ? { was } : {}), ...(eased ? { eased } : {}), rest: mark(x.rest, REST), parts: x.parts.map((p) => ({ ...p, ...mark(p, p.id) })), laid: true, ...(!t.laid || o.anew ? { laidAs: mainsKey(x) } : {}) };
  }, label).diffs);
  const km = (m: number) => (m >= 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`), steep = [notes.stepsM > 0.5 ? `${km(notes.stepsM)} made steps` : '', notes.droppedM > 0.5 ? `${km(notes.droppedM)} left out` : '', notes.overM > 0.5 ? `${km(notes.overM)} steeper than such streets like (the steepest ${Math.round(notes.steepest)} %)` : ''].filter(Boolean);
  return { label, diffs, result: { parts: want, streets, buildings, metres, said: `${buildings.toLocaleString('en')} building${buildings === 1 ? '' : 's'}, ${km(metres)} of street.${steep.length ? ` The land is too steep for some of it: ${steep.join(', ')}.` : ''}` } };
}
/** Take a town out (one step): its plan, and what it made and is still its own, or the plan alone. */
export function takeOutTown(world: World, spaceId: string, id: string, things: boolean, ok: (t: Thing) => boolean = () => true): CommandResult<number> {
  const t = townById(world, spaceId, id);
  if (!t) throw new Error('That city is no longer there.');
  const label = things ? `Take out ${t.name}` : `Forget the plan of ${t.name}`;
  return run(world, label, (tx) => {
    let n = 0;
    // (D8048) What is kept as it is stays, with the main roads along it.
    const kept = things ? keptMarks(t) : null, held = kept && new Ground(heldGround(t, () => partedOf(t))), off = 1.6 * partedOf(t).cell + 12, spared = (x: Thing): boolean => !!held && (x.kind === 'road' && x.props.fill === markOf(id, FRAME) ? alongHeld(x.geom, (a, b) => held.at(a, b), Math.max(18, off)) : isKept(kept!, x.props) || held.at(...middleOf(x.geom))), goes = (x: Thing) => typeof x.props.fill === 'string' && x.props.fill.startsWith(`${id}.`) && x.props.locked !== true && ok(x) && !spared(x);
    if (things) n = removePackedWhere(tx, spaceId, goes, (h) => h.own === undefined || h.own === id);
    n += forgetQuarters(tx, spaceId, id, things, (x) => ok(x) && !spared(x));
    forgetHand(tx, spaceId, id);
    // (D8080) What it did to the ground goes with it; where its streets and houses stay, so does the ground they stand on.
    if (things) easeGone(tx, spaceId, id);
    tx.remove('flat_tile', rowOf(spaceId, id));
    return n;
  });
}
/** A part taken away (one step), with what it built and is still its own; its ground is the town's again. */
export function takeOutPart(world: World, spaceId: string, id: string, part: string, ok: (t: Thing) => boolean = () => true): CommandResult<Town> {
  const t = townById(world, spaceId, id), p = t?.parts.find((x) => x.id === part);
  if (!t || !p) throw new Error('That part is no longer there.');
  const label = `Take out ${p.name || 'a part'}`, gone = p.built ? run(world, label, (tx) => removePackedWhere(tx, spaceId, (x) => x.props.fill === markOf(id, part) && x.props.locked !== true && ok(x))).diffs : [];
  const r = changeTown(world, spaceId, id, (x) => ({ ...withQuarters(x, (x.quarters ?? []).filter((q) => q.part !== part)), parts: x.parts.filter((q) => q.id !== part) }), label);
  return { label, diffs: [...gone, ...r.diffs], result: r.result };
}
const meet = (a: readonly number[], b: readonly number[]) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
/** The ground a part has: as it was painted, without what later parts were painted over. */
const ringsUnder = (t: Town, p: TownPart): Rings => { const over = t.parts.slice(t.parts.findIndex((q) => q.id === p.id) + 1).filter((q) => meet(ringsBox(q.rings), ringsBox(p.rings))), left = over.reduce((g, q) => (g.length ? ringsWithout(g, q.rings) : g), p.rings); return over.length && left.length ? left : p.rings; };
const withQuarters = (t: Town, list: KeptQuarter[]): Town => { const { quarters: _q, ...rest } = t; void _q; return list.length ? { ...rest, quarters: list } : rest; };
/** A quarter as the city's main roads cut it. */
export interface QuarterAt { id: string; ring: number[] }
/** A part held from here on. (What it has from the city it keeps by itself: the ground under it would change with the city's.) */
const heldPart = (t: Town, part: string, keep: Keep, quarters: readonly QuarterAt[]): Town => withQuarters({ ...t, parts: t.parts.map((p) => (p.id === part ? { ...p, ...(p.ground ?? t.rest.ground ? { ground: p.ground ?? t.rest.ground } : {}), rings: ringsUnder(t, p), keep } : p)) }, [...(t.quarters ?? []).filter((q) => q.part !== part), ...quarters.map((q): KeptQuarter => ({ id: q.id, rings: [q.ring.map(r2)], keep, part }))]);
/** The quarters kept one by one, without those on a ring's ground. */
const quartersBeside = (t: Town, ring: number[]) => { const here = new Ground([[ring]]); return (t.quarters ?? []).filter((k) => k.part !== undefined || !mostly(k.rings[0], (x, y) => here.at(x, y))); };
/** (D8048) A part kept as it is, or let go again (one step): no build touches it meanwhile. `quarters`: in a great city, those it has. */
export const keepPart = (world: World, spaceId: string, id: string, part: string, on: boolean, o: { name?: string; quarters?: readonly QuarterAt[] } = {}): CommandResult<Town> =>
  changeTown(world, spaceId, id, (t) => (on ? heldPart(t, part, 'kept', o.quarters ?? []) : withQuarters({ ...t, parts: t.parts.map((p) => { if (p.id !== part) return p; const { keep: _k, ...rest } = p; void _k; return rest; }) }, (t.quarters ?? []).filter((q) => q.part !== part))), on ? `Keep ${o.name ?? 'a part'} as it is` : `Let ${o.name ?? 'a part'} go`);
/** The same for a quarter of a great city. */
export const keepQuarter = (world: World, spaceId: string, id: string, q: QuarterAt, on: boolean): CommandResult<Town> =>
  changeTown(world, spaceId, id, (t) => withQuarters(t, [...quartersBeside(t, q.ring), ...(on ? [{ id: q.id, rings: [q.ring.map(r2)], keep: 'kept' as const }] : [])]), on ? 'Keep a quarter as it is' : 'Let a quarter go');
/** How a quarter is kept: by itself, or with its part. */
export const keepAt = (t: Town, q: { part: string; ring: number[] }): Keep | null => {
  const own = keepOf(t, q.part);
  if (own || !t.quarters?.length) return own;
  const b = ringsBox([q.ring]);
  return t.quarters.find((k) => meet(ringsBox(k.rings), b) && mostly(q.ring, (x, y) => inGround(k.rings, x, y)))?.keep ?? null;
};
/**
 * (D8048) A part, or a quarter of a great city, made the user's own (one step): its streets and buildings are plain
 * things from here on, it leaves the list of the city's parts, and the city builds nothing on its ground.
 */
export function makeYours(world: World, spaceId: string, id: string, what: { part: string; quarters?: readonly QuarterAt[] } | { quarter: QuarterAt }, name = 'a part'): CommandResult<number> {
  const t = townById(world, spaceId, id), label = `Make ${name} yours`, part = 'part' in what ? what.part : null, q = 'quarter' in what ? what.quarter : null;
  if (!t || (part !== null && !t.parts.some((p) => p.id === part))) throw new Error('That part is no longer there.');
  const plain = (p: Readonly<Record<string, unknown>>) => { const { fill: _f, q: _q, pk: _p, ...rest } = p; void _f; void _q; void _p; return rest; };
  const r = run(world, label, (tx) => {
    let n = 0;
    const single = (mine: (th: Thing) => boolean) => { for (const th of thingsOf(world, spaceId)) if (mine(th)) { const row = tx.world.get('flat_thing', th.id); if (row) { tx.update('flat_thing', { ...row, props: JSON.stringify(plain(th.props)) }); n++; } } };
    if (part !== null) {
      const mark = markOf(id, part), mine = (p: Readonly<Record<string, unknown>>) => p.fill === mark;
      n += changeProps(tx, spaceId, (p) => (mine(p) ? plain(p) : null), `\\"fill\\":\\"${mark}\\"`);
      single((th) => mine(th.props));
    } else if (q) {
      // (By place: after a refit what stands in a quarter may carry the name of one before.)
      const G = new Ground([[q.ring]]), b = ringsBox([q.ring]), frame = markOf(id, FRAME), mine = (th: Thing) => typeof th.props.fill === 'string' && th.props.fill.startsWith(`${id}.`) && th.props.fill !== frame && (th.props.q === q.id || G.at(...middleOf(th.geom))), change = new Map<string, Pick<Thing, 'props'>>(), as = new Map<unknown, Record<string, unknown>>();
      for (const row of chunksIn(world, spaceId, [b[0] - 60, b[1] - 60, b[2] + 60, b[3] + 60])) for (const th of chunkThings(row)) if (mine(th)) { let props = as.get(th.props); if (!props) as.set(th.props, (props = plain(th.props))); change.set(th.id, { props }); }
      if (change.size) changePacked(tx, change);
      n += change.size;
      single(mine);
    }
    return n;
  });
  const p = changeTown(world, spaceId, id, (x) => (part !== null ? heldPart(x, part, 'yours', 'quarters' in what ? what.quarters ?? [] : []) : withQuarters(x, [...quartersBeside(x, q!.ring), { id: q!.id, rings: [q!.ring.map(r2)], keep: 'yours' }])), label);
  return { label, diffs: [...r.diffs, ...p.diffs], result: r.result };
}
/**
 * (D8048) What a brush covers, without the ground that is held; of ground the user made their own only where the stroke
 * began in it (`back`: that is the city's again). Nothing left: all of it lies in ground that is kept.
 */
export function outOfKept(t: Town, rings: Rings, at: readonly [number, number]): { rings: Rings; back: (x: Town) => Town } {
  let out = rings;
  const from = (k: { keep: Keep; rings: Rings }) => k.keep === 'yours' && inGround(k.rings, at[0], at[1]), quarters = t.quarters ?? [], whole = new Set(quarters.map((q) => q.part)), parts = t.parts.flatMap((p) => (p.keep ? [{ id: p.id, keep: p.keep, rings: p.rings }] : [])), back = new Set<string>([...quarters.filter((q) => q.part !== undefined && from(q)).map((q) => q.part!), ...parts.filter((p) => !whole.has(p.id) && from(p)).map((p) => p.id)]);
  for (const k of [...quarters.filter((q) => !(q.part === undefined ? from(q) : back.has(q.part))), ...parts.filter((p) => !whole.has(p.id) && !back.has(p.id))]) if (out.length && meet(ringsBox(k.rings), ringsBox(out))) out = ringsWithout(out, k.rings);
  const cover = out, less = (g: Rings) => (meet(ringsBox(g), ringsBox(cover)) ? ringsWithout(g, cover) : g);
  return { rings: out, back: (x) => {
    if (!cover.length) return x;
    const list = (x.quarters ?? []).flatMap((q) => { if (!(q.part === undefined ? from(q) : back.has(q.part))) return [q]; const left = less(q.rings); return left.length ? [{ ...q, rings: left }] : []; });
    return withQuarters({ ...x, parts: x.parts.flatMap((p) => { if (!back.has(p.id)) return [p]; const left = less(p.rings); return left.length ? [{ ...p, rings: left }] : []; }) }, list);
  } };
}
const countKept = new WeakMap<World, { key: string; by: Map<string, number> }>();
/** How many of the things a part built were changed or taken away by hand since. */
export function byHand(world: World, spaceId: string, t: Town, part: string): number {
  const b = wishOf(t, part).built;
  if (!b) return 0;
  const key = `${spaceId}|${world.tableRevision('flat_chunk')}|${world.tableRevision('flat_thing')}`;
  let c = countKept.get(world);
  if (!c || c.key !== key) countKept.set(world, (c = { key, by: new Map() }));
  if (!c.by.has(`${t.id}.`)) {
    const box = ringsBox(t.rings);
    c.by.set(`${t.id}.`, 1);
    for (const x of thingsIn(world, spaceId, [box[0] - 60, box[1] - 60, box[2] + 60, box[3] + 60])) { const f = x.props.fill; if (typeof f === 'string' && f.startsWith(`${t.id}.`)) c.by.set(f, (c.by.get(f) ?? 0) + 1); }
  }
  return Math.max(0, b.n - (c.by.get(markOf(t.id, part)) ?? 0));
}
export { ringsArea, ringsOverlap };
