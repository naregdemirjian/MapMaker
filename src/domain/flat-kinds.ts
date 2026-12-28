// Kinds (D392): a kind is a named set of settings, nothing more. The app brings starter kinds of lines, land,
// buildings and names (the lists below, fixed until D392); the user changes them, copies them, makes kinds of
// their own, joins and deletes them. What the user made or changed is kept in the project (table flat_kind): a row
// with a starter's id stands for that starter as changed. A deleted kind is marked gone, not removed, and a kind
// joined into another points at it: the things of either keep working without one of them being rewritten (a
// city has two million).
//
// Looked up everywhere by `roadClass(id)` and its like, from the kinds in use: `useKinds(world)` sets them (the
// painter, the store and the makers call it; with no call, the starter kinds).
import { World, Tx } from '../world-model/world.ts';
import type { FlatKindRow, RowDiff } from '../world-model/schema.ts';
import { flatOf } from './flat.ts';

// ------------------------------------------------------------------------------------------------ the starter kinds

export interface RoadClass { id: string; name: string; width: number; rank: number; style: 'road' | 'dash' | 'rail' | 'wall' | 'hedge'; fill: string; casing?: string; minPx: number; hideBelow: number; /** Drawn as a main road: its colour kept when thin, the looks' main colour. */ main?: boolean; /** Its colours are the user's: no look recolours it. */ own?: boolean; /** How high it stands, m (a wall, a deck); the level it lies on (D393). */ height?: number; level?: string; /** Over water (D395): a bridge, a tunnel, or it runs on as it is. Unset: a bridge, but for walls and hedges. */ water?: 'bridge' | 'tunnel' | 'none'; /** Other lines it meets (D395): it joins them, or passes over or under them. Unset: joins. */ meets?: 'join' | 'over' | 'under'; /** The close-up (D416), drawn when one comes near: a pavement at either side, m; lanes marked on it; a tree and a lamp every so many metres at either side (0 or absent: none). */ pave?: number; lanes?: number; treesEvery?: number; lampsEvery?: number }
/** What a kind of line does over water, and with the lines it meets (D395). */
export const overWater = (k: RoadClass): 'bridge' | 'tunnel' | 'none' => k.water ?? (k.style === 'hedge' || k.style === 'wall' ? 'none' : 'bridge');
export const meetsOf = (k: RoadClass): 'join' | 'over' | 'under' => k.meets ?? 'join';
export const ROAD_CLASSES: RoadClass[] = [
  { id: 'main', name: 'Main road', main: true, width: 12, rank: 6, style: 'road', fill: '#f6d36b', casing: '#8a6a32', minPx: 1.6, hideBelow: 0, pave: 4, lanes: 4 },
  { id: 'road', name: 'Road', width: 8, rank: 5, style: 'road', fill: '#ffffff', minPx: 1.2, hideBelow: 0, pave: 3, lanes: 2 },
  { id: 'street', name: 'Street', width: 6, rank: 4, style: 'road', fill: '#ffffff', minPx: 0.8, hideBelow: 0.25, pave: 2 },
  { id: 'lane', name: 'Lane', width: 4, rank: 3, style: 'road', fill: '#fbf8f0', minPx: 0.6, hideBelow: 0.4 },
  { id: 'track', name: 'Track', width: 3, rank: 2, style: 'dash', fill: '#8a6a45', minPx: 0.8, hideBelow: 0.3 },
  { id: 'path', name: 'Path', width: 1.5, rank: 1, style: 'dash', fill: '#7a5a3a', minPx: 0.7, hideBelow: 0.2 },
  { id: 'rail', name: 'Railway', width: 3, rank: 7, style: 'rail', fill: '#222222', minPx: 1.5, hideBelow: 0 },
  { id: 'wall', name: 'Wall', width: 2.5, rank: 0, style: 'wall', fill: '#4f4036', minPx: 1, hideBelow: 0.1 },
  { id: 'hedge', name: 'Hedge or fence', width: 2, rank: 0, style: 'hedge', fill: '#5f8a45', minPx: 1, hideBelow: 0.25 },
  { id: 'trees', name: 'Row of trees', width: 5, rank: 0, style: 'hedge', fill: '#6f9f58', minPx: 1, hideBelow: 0.25 },
];

export interface Cover { id: string; name: string; fill: string; mark: string; pattern: 'trees' | 'rows' | 'dots' | 'tufts' | 'marsh' | 'rocks' | 'picture' | 'none'; spacing: number; /** (D646) The picture of the pattern 'picture' (a project file), repeated every `spacing` metres. */ tile?: string; tree?: string; treeEdge?: string; edge?: string; edgeWidth?: number; dash?: number[]; film?: string; /** The close-up (D417): a hedge so wide round its edge, m; a tree every so many metres round its edge. */ hedge?: number; edgeTrees?: number; /** Its colours are the user's: no look recolours it. */ own?: boolean; level?: string }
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
  // (For the sites, D414.)
  { id: 'pitch', name: 'Sports pitch', fill: '#bfe3a4', mark: '#ffffff', pattern: 'none', spacing: 10, edge: '#ffffff', edgeWidth: 1.4, film: '#22382a' },
  { id: 'parking', name: 'Car park', fill: '#e2e0dc', mark: '#bdb8b0', pattern: 'none', spacing: 10, edge: '#bdb8b0', film: '#2a2a2c' },
  { id: 'cemetery', name: 'Cemetery', fill: '#d9e6cc', mark: 'rgba(90,110,80,0.55)', pattern: 'dots', spacing: 6, edge: '#9fb38c', film: '#232b24' },
];

export interface BuildingClass { id: string; name: string; landmark: boolean; symbol?: string; /** A colour of its own (unset: the look's). */ colour?: string; /** How high it stands, m, and its floors: any number (D393). */ height?: number; floors?: number; level?: string; /** The close-up (D417): the roof drawn on it close in ('front', 'ridge', 'across', 'hip', 'flat'; unset: none). */ roof?: string }
export const BUILDING_CLASSES: BuildingClass[] = [
  { id: 'house', name: 'House', landmark: false, roof: 'front' }, { id: 'barn', name: 'Barn or shed', landmark: false, roof: 'ridge' }, { id: 'hall', name: 'Hall', landmark: false },
  { id: 'warehouse', name: 'Warehouse', landmark: false, roof: 'flat' }, { id: 'church', name: 'Church', landmark: true, symbol: 'religious-christian', roof: 'ridge' },
  { id: 'temple', name: 'Temple', landmark: true, symbol: 'place-of-worship' }, { id: 'castle', name: 'Castle', landmark: true, symbol: 'castle' },
  { id: 'tower', name: 'Tower', landmark: true, symbol: 'tower' }, { id: 'mill', name: 'Mill', landmark: true, symbol: 'windmill' },
  { id: 'lighthouse', name: 'Lighthouse', landmark: true, symbol: 'lighthouse' }, { id: 'townhall', name: 'Town hall', landmark: true, symbol: 'town-hall' },
  { id: 'ruin', name: 'Ruin', landmark: true, symbol: 'ruins' },
];

/** Kinds of names: their size on the ground for a map 6 km across (scaled with the map), font and manner. */
export interface NameKind { id: string; name: string; size: number; font: string; weight: string; italic: boolean; caps: boolean; spacing: number; /** The look's ink, water or land colour, or a colour of its own (#rrggbb). */ colour: string; centred: boolean; /** On the screen, px: never smaller or larger, whatever the zoom. */ px: [number, number]; level?: string }
export const NAME_KINDS: NameKind[] = [
  { id: 'town', name: 'Town or city', size: 72, font: '"Georgia", serif', weight: '600', italic: false, caps: true, spacing: 0.32, colour: 'ink', centred: true, px: [15, 46] },
  { id: 'village', name: 'Village', size: 42, font: '"Georgia", serif', weight: '600', italic: false, caps: false, spacing: 0, colour: 'ink', centred: false, px: [12, 28] },
  { id: 'district', name: 'District', size: 34, font: '"Inter", system-ui, sans-serif', weight: '500', italic: false, caps: true, spacing: 0.45, colour: 'ink', centred: true, px: [11, 30] },
  { id: 'place', name: 'Place', size: 26, font: '"Inter", system-ui, sans-serif', weight: '500', italic: false, caps: false, spacing: 0, colour: 'ink', centred: false, px: [10, 18] },
  { id: 'water', name: 'Water', size: 38, font: '"Georgia", serif', weight: '400', italic: true, caps: false, spacing: 0, colour: 'water', centred: true, px: [11, 28] },
  { id: 'land', name: 'Wood, hill or field', size: 30, font: '"Georgia", serif', weight: '400', italic: true, caps: false, spacing: 0, colour: 'land', centred: true, px: [11, 24] },
  { id: 'label', name: 'Label', size: 22, font: '"Inter", system-ui, sans-serif', weight: '400', italic: false, caps: false, spacing: 0, colour: 'ink', centred: true, px: [10, 18] },
];

/** A size for a name or a symbol on a map of this size (metres), from its size on a map 6 km across. */
export const sizeForMap = (base: number, mapLong: number) => Math.round(base * Math.max(0.05, mapLong / 6000) * 10) / 10;

// ------------------------------------------------------------------------------------------------ the kinds in use

export type KindBlock = 'road' | 'area' | 'building' | 'name';
export interface KindOf { road: RoadClass; area: Cover; building: BuildingClass; name: NameKind }
export type AnyKind = KindOf[KindBlock];
export const KIND_BLOCKS: Array<{ id: KindBlock; name: string; one: string }> = [
  { id: 'road', name: 'Lines', one: 'line' }, { id: 'area', name: 'Land', one: 'land' },
  { id: 'building', name: 'Buildings', one: 'building' }, { id: 'name', name: 'Names', one: 'name' },
];
const STARTERS: { [B in KindBlock]: KindOf[B][] } = { road: ROAD_CLASSES, area: COVERS, building: BUILDING_CLASSES, name: NAME_KINDS };
/** What an id nobody knows stands for (as before D392). */
const FALLBACK: Record<KindBlock, string> = { road: 'road', area: 'wood', building: 'house', name: 'place' };

/** A kind as the list of kinds shows it. */
export interface KindEntry<B extends KindBlock = KindBlock> {
  kind: KindOf[B];
  /** It came with the app; `changed`: the user changed it since. */
  starter: boolean; changed: boolean;
  /** Deleted (its things keep its settings); joined into another kind (its things are that kind's now). */
  gone: boolean; into: string;
}
export class Kinds {
  readonly by: { [B in KindBlock]: Map<string, KindEntry<B>> } = { road: new Map(), area: new Map(), building: new Map(), name: new Map() };
  constructor(rows: readonly FlatKindRow[] = []) {
    for (const b of KIND_BLOCKS) for (const k of STARTERS[b.id]) (this.by[b.id] as Map<string, KindEntry>).set(k.id, { kind: k, starter: true, changed: false, gone: false, into: '' });
    for (const r of [...rows].sort((a, b) => a.created_seq - b.created_seq)) {
      const m = this.by[r.block as KindBlock] as Map<string, KindEntry> | undefined;
      if (!m) continue;
      const was = m.get(r.kind_id);
      let props: Record<string, unknown> = {};
      try { props = JSON.parse(r.props) as Record<string, unknown>; } catch { /* a row nobody can read: the starter, or the fallback */ }
      const base = was?.kind ?? STARTERS[r.block as KindBlock].find((k) => k.id === FALLBACK[r.block as KindBlock])!;
      m.set(r.kind_id, { kind: { ...base, ...props, id: r.kind_id, name: r.name } as AnyKind, starter: !!was?.starter, changed: !!was?.starter, gone: !!r.gone, into: r.into_id });
    }
  }
  /** The entry an id stands for, through what it was joined into. */
  entry<B extends KindBlock>(block: B, id: unknown): KindEntry<B> {
    const m = this.by[block];
    let e = m.get(String(id ?? ''));
    for (let hop = 0; e && e.into && hop < 8; hop++) e = m.get(e.into);
    return e ?? m.get(FALLBACK[block])!;
  }
  get<B extends KindBlock>(block: B, id: unknown): KindOf[B] { return this.entry(block, id).kind; }
  /** The kinds offered when choosing one: not deleted, not joined away. `also`: a thing's own kind, whatever its state. */
  listed<B extends KindBlock>(block: B, also?: unknown): KindOf[B][] {
    const out: KindOf[B][] = [];
    for (const e of this.by[block].values()) if (!e.gone && !e.into) out.push(e.kind);
    if (also !== undefined) { const k = this.get(block, also); if (!out.includes(k)) out.push(k); }
    return out;
  }
  /** Every kind, deleted ones too (the key of a map lists what its things are). */
  all<B extends KindBlock>(block: B): KindOf[B][] { return [...this.by[block].values()].filter((e) => !e.into).map((e) => e.kind); }
}

const STARTER_KINDS = new Kinds();
let inUse = STARTER_KINDS;
/** Goes up whenever the kinds in use change: what was worked out from a kind (a road's box, a wood's trees) is stale. */
export let kindsEpoch = 0;
const cache = new WeakMap<World, { rev: number; kinds: Kinds }>();
/** A project's kinds (the same object until one changes). */
export function kindsOf(world: World): Kinds {
  const rev = world.tableRevision('flat_kind');
  let c = cache.get(world);
  if (!c || c.rev !== rev) cache.set(world, (c = { rev, kinds: world.rows('flat_kind').length ? new Kinds(world.rows('flat_kind')) : STARTER_KINDS }));
  return c.kinds;
}
/** Make a project's kinds the ones looked up from here on. */
export function useKinds(world: World | null | undefined): Kinds {
  const k = world ? kindsOf(world) : STARTER_KINDS;
  if (k !== inUse) { inUse = k; kindsEpoch++; }
  return k;
}
export const kindsInUse = (): Kinds => inUse;
export const roadClass = (id: unknown): RoadClass => inUse.get('road', id);
export const coverOf = (id: unknown): Cover => inUse.get('area', id);
export const buildingClass = (id: unknown): BuildingClass => inUse.get('building', id);
export const nameKind = (id: unknown): NameKind => inUse.get('name', id);

const KIND_OF_THING: Record<string, [KindBlock, string] | undefined> = { road: ['road', 'cls'], area: ['area', 'cover'], building: ['building', 'cls'], name: ['name', 'nk'] };
/** The kind of a thing, if it is of a block that has kinds. */
export function kindOfThing(t: { kind: string; props: Record<string, unknown> }): AnyKind | null {
  const b = KIND_OF_THING[t.kind];
  return b ? inUse.get(b[0], t.props[b[1]]) : null;
}
/** The level a thing lies on (D393): its own, else its kind's, else the ground; a level that is no more: the ground. */
export function levelOf(f: { levels: ReadonlyArray<{ id: string }> }, t: { kind: string; props: Record<string, unknown> }): string {
  if (!f.levels.length) return 'ground';
  // (A thing's own level is `lvl`: a lake's `level` is its water's height.)
  const own = t.props.lvl ?? kindOfThing(t)?.level;
  return typeof own === 'string' && f.levels.some((l) => l.id === own) ? own : 'ground';
}
/** How high a thing stands, metres: its own height, its kind's, or three metres a floor; unknown: null. */
export function heightOf(t: { kind: string; props: Record<string, unknown> }): number | null {
  const k = kindOfThing(t) as { height?: number; floors?: number } | null;
  const h = t.props.height ?? k?.height;
  if (typeof h === 'number') return h;
  const fl = t.props.floors ?? k?.floors;
  return typeof fl === 'number' ? fl * 3 : null;
}

// ------------------------------------------------------------------------------------------------ changing them

export interface CommandResult<T = unknown> { label: string; diffs: RowDiff[]; result: T }
function run<T>(world: World, label: string, fn: (tx: Tx) => T): CommandResult<T> {
  const tx = new Tx(world);
  try { const result = fn(tx); return { label, diffs: tx.finish(), result }; } catch (e) { tx.rollback(); throw e; }
}
const rowId = (block: KindBlock, id: string) => `${block}:${id}`;
const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, 80);
function put(tx: Tx, block: KindBlock, id: string, patch: { name?: string; props?: Record<string, unknown>; gone?: boolean; into?: string }): void {
  const was = tx.world.get('flat_kind', rowId(block, id));
  const e = kindsOf(tx.world).by[block].get(id) as KindEntry | undefined;
  const { id: _i, name: _n, ...settings } = (e?.kind ?? {}) as unknown as Record<string, unknown>;
  void _i; void _n;
  const row: FlatKindRow = {
    id: rowId(block, id), block, kind_id: id, name: patch.name ?? was?.name ?? e?.kind.name ?? 'Kind',
    props: JSON.stringify(patch.props ?? settings), gone: (patch.gone ?? !!was?.gone) ? 1 : 0, into_id: patch.into ?? was?.into_id ?? '',
    created_seq: was?.created_seq ?? tx.world.rows('flat_kind').reduce((m, r) => Math.max(m, r.created_seq), 0) + 1,
  };
  if (was) tx.update('flat_kind', row); else tx.insert('flat_kind', row);
}
const newKindId = () => `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/**
 * A new kind: a copy of another (`from`), or of the block's plainest, with settings of its own on top. Returns its
 * id. Names may repeat: a kind is told apart by its id, and the user names things as they like.
 */
export function addKind<B extends KindBlock>(world: World, block: B, name: string, o: { from?: string; settings?: Partial<KindOf[B]> } = {}): CommandResult<string> {
  const n = cleanName(name);
  if (!n) throw new Error('A kind needs a name.');
  return run(world, `New kind: ${n}`, (tx) => {
    const { id: _i, name: _n, ...base } = kindsOf(world).get(block, o.from ?? FALLBACK[block]) as unknown as Record<string, unknown>;
    void _i; void _n;
    const id = newKindId();
    const { id: _a, name: _b, ...own } = (o.settings ?? {}) as Record<string, unknown>;
    void _a; void _b;
    tx.insert('flat_kind', { id: rowId(block, id), block, kind_id: id, name: n, props: JSON.stringify({ ...base, ...own }), gone: 0, into_id: '', created_seq: world.rows('flat_kind').reduce((m, r) => Math.max(m, r.created_seq), 0) + 1 });
    return id;
  });
}
/** Change a kind: its name, any of its settings. Everything of the kind follows. */
export function changeKind<B extends KindBlock>(world: World, block: B, id: string, patch: Partial<KindOf[B]>, label?: string): CommandResult<void> {
  const e = kindsOf(world).by[block].get(id) as KindEntry | undefined;
  if (!e) throw new Error('That kind is not there.');
  const { id: _i, name, ...own } = patch as Record<string, unknown>;
  void _i;
  const n = name === undefined ? undefined : cleanName(String(name));
  if (n === '') throw new Error('A kind needs a name.');
  return run(world, label ?? `Change the kind ${e.kind.name}`, (tx) => {
    const { id: _a, name: _b, ...now } = e.kind as unknown as Record<string, unknown>;
    void _a; void _b;
    const props: Record<string, unknown> = { ...now, ...own };
    for (const k of Object.keys(props)) if (props[k] === undefined) delete props[k];
    put(tx, block, id, { name: n, props });
    // Everything of the kind follows. A line drawn before D392 carries the width its kind had, and a name the size
    // its kind had on its map: those that still have exactly that follow too (one that was set otherwise is its own).
    const was = e.kind as unknown as { width?: number; size?: number };
    const width = block === 'road' && typeof own.width === 'number' && own.width !== was.width ? own.width : null;
    const size = block === 'name' && typeof own.size === 'number' && own.size !== was.size ? own.size : null;
    if (width === null && size === null) return;
    const kinds = kindsOf(tx.world), long = new Map<string, number>();
    for (const r of [...tx.world.rows('flat_thing')]) {
      if (r.kind !== (block === 'road' ? 'road' : 'name')) continue;
      let p: Record<string, unknown>;
      try { p = JSON.parse(r.props) as Record<string, unknown>; } catch { continue; }
      if (kinds.get(block, block === 'road' ? p.cls : p.nk).id !== id) continue;
      if (width !== null) { if (p.width !== was.width) continue; delete p.width; }
      else {
        let l = long.get(r.space_id);
        if (l === undefined) { const f = flatOf(tx.world.get('map_space', r.space_id)); long.set(r.space_id, (l = f ? Math.max(f.width, f.height) : 6000)); }
        if (p.size !== sizeForMap(was.size!, l)) continue;
        p.size = sizeForMap(size!, l);
      }
      tx.update('flat_thing', { ...r, props: JSON.stringify(p) });
    }
  });
}
/** Delete a kind: it is offered no more; the things of that kind stay as they are. */
export function deleteKind(world: World, block: KindBlock, id: string): CommandResult<void> {
  const k = kindsOf(world), e = k.by[block].get(id) as KindEntry | undefined;
  if (!e) throw new Error('That kind is not there.');
  if (k.listed(block).length <= 1) throw new Error('One kind has to stay.');
  return run(world, `Delete the kind ${e.kind.name}`, (tx) => put(tx, block, id, { gone: true }));
}
/** Bring a deleted kind back. */
export function restoreKind(world: World, block: KindBlock, id: string): CommandResult<void> {
  const e = kindsOf(world).by[block].get(id) as KindEntry | undefined;
  if (!e) throw new Error('That kind is not there.');
  return run(world, `Bring back the kind ${e.kind.name}`, (tx) => put(tx, block, id, { gone: false, into: '' }));
}
/** Join a kind into another: its things are the other kind's from now on (their own settings stay theirs). */
export function joinKind(world: World, block: KindBlock, id: string, into: string): CommandResult<void> {
  const k = kindsOf(world), a = k.by[block].get(id) as KindEntry | undefined, b = k.by[block].get(into) as KindEntry | undefined;
  if (!a || !b) throw new Error('That kind is not there.');
  if (k.entry(block, into).kind.id === id || id === into) throw new Error('A kind cannot be joined into itself.');
  return run(world, `Join ${a.kind.name} into ${b.kind.name}`, (tx) => put(tx, block, id, { into }));
}
/** A starter kind as it came with the app (what the user changed on it is dropped; undo brings it back). */
export function resetKind(world: World, block: KindBlock, id: string): CommandResult<void> {
  const e = kindsOf(world).by[block].get(id) as KindEntry | undefined;
  if (!e?.starter) throw new Error('Only a kind that came with the app can be set back.');
  return run(world, `${e.kind.name} as it came`, (tx) => tx.remove('flat_kind', rowId(block, id)));
}

// ------------------------------------------------------------------------------------------------ the library, and packs (D393)

/** A pack: a library in one file, to bring into another project: kinds, and what else was saved. */
export const PACK_KIND = 'mapmaker-pack';
export interface Pack {
  /** Version 2 (D646): the files its pictures and patterns use go with it. A pack of version 1 is read as before. */
  kind: typeof PACK_KIND; version: 1 | 2; name: string;
  kinds: Array<{ block: KindBlock; id: string; name: string; settings: Record<string, unknown> }>;
  /** What else was saved (D396): stamps and layouts, each as it is kept. */
  saved?: Array<{ block: SavedBlock; id: string; name: string; props: Record<string, unknown> }>;
  /** (D646) The project files it uses (pictures, own symbols, picture patterns), by their name, in base 64. */
  files?: Array<{ name: string; data: string }>;
}
/** The other things a library keeps beside kinds, as rows of the same table: stamps (D396), layouts (D394), Fill's templates (D403), lists of names (D412), looks (D413), (D646) starts of the user's own and pictures, and (D8033) ways of building a part of a town. */
export const SAVED_BLOCKS = ['stamp', 'layout', 'recipe', 'names', 'look', 'start', 'picture', 'way'] as const;
export type SavedBlock = (typeof SAVED_BLOCKS)[number];
const isSaved = (b: unknown): b is SavedBlock => (SAVED_BLOCKS as readonly unknown[]).includes(b);
/** A project's library as a pack: the kinds the user made, and the app's kinds as the user changed them. */
export function packOf(world: World, name: string): Pack {
  const k = kindsOf(world), out: Pack = { kind: PACK_KIND, version: 1, name: cleanName(name) || 'Library', kinds: [] };
  for (const b of KIND_BLOCKS) for (const e of k.by[b.id].values()) {
    if (e.gone || e.into || (e.starter && !e.changed)) continue;
    // (A level belongs to one map, not to the library.)
    const { id, name: n, level: _l, ...settings } = e.kind as unknown as Record<string, unknown>;
    void _l;
    out.kinds.push({ block: b.id, id: String(id), name: String(n), settings });
  }
  const saved: NonNullable<Pack['saved']> = [];
  for (const r of [...world.rows('flat_kind')].sort((x, y) => x.created_seq - y.created_seq)) {
    if (!isSaved(r.block) || r.gone) continue;
    try { const props = JSON.parse(r.props); if (props && typeof props === 'object') saved.push({ block: r.block, id: r.kind_id, name: r.name, props }); } catch { /* left out */ }
  }
  if (saved.length) out.saved = saved;
  return out;
}
/** What a file holds, if it is a pack. */
export function packFrom(json: unknown): Pack | null {
  const j = json as Partial<Pack> | null;
  if (!j || typeof j !== 'object' || j.kind !== PACK_KIND || !Array.isArray(j.kinds)) return null;
  const kinds = j.kinds.filter((x) => x && KIND_BLOCKS.some((b) => b.id === x.block) && typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id) && typeof x.name === 'string' && cleanName(x.name) && x.settings && typeof x.settings === 'object')
    .map((x) => ({ block: x.block, id: x.id, name: cleanName(x.name), settings: { ...x.settings } }));
  const saved = (Array.isArray(j.saved) ? j.saved : []).filter((x) => x && isSaved(x.block) && typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id) && typeof x.name === 'string' && cleanName(x.name) && x.props && typeof x.props === 'object' && !Array.isArray(x.props))
    .map((x) => ({ block: x.block, id: x.id, name: cleanName(x.name).slice(0, 60), props: x.props }));
  const files = (Array.isArray(j.files) ? j.files : []).filter((x) => x && typeof x.name === 'string' && /^[a-f0-9]{24}\.[a-z0-9]{2,5}$/.test(x.name) && typeof x.data === 'string' && x.data.length > 0)
    .map((x) => ({ name: x.name, data: x.data }));
  return { kind: PACK_KIND, version: files.length ? 2 : 1, name: typeof j.name === 'string' ? cleanName(j.name) : 'Library', kinds, ...(saved.length ? { saved } : {}), ...(files.length ? { files } : {}) };
}
/**
 * Bring a pack into a project (one undo step): a kind the project does not have is added; one it has (the same
 * kind brought in before, or an app's kind) takes the pack's settings and name.
 */
export function importPack(world: World, pack: Pack): CommandResult<{ added: number; changed: number }> {
  return run(world, `Bring in the pack ${pack.name}`, (tx) => {
    let added = 0, changed = 0;
    for (const x of pack.kinds) {
      const { id: _i, name: _n, level: _l, ...settings } = x.settings as Record<string, unknown>;
      void _i; void _n; void _l;
      const has = kindsOf(tx.world).by[x.block].get(x.id) as KindEntry | undefined;
      const { id: _a, name: _b, ...base } = (has?.kind ?? kindsOf(tx.world).get(x.block, FALLBACK[x.block])) as unknown as Record<string, unknown>;
      void _a; void _b;
      put(tx, x.block, x.id, { name: x.name, props: { ...base, ...settings }, gone: false, into: '' });
      if (has) changed++; else added++;
    }
    // Stamps and layouts: one of the same name (or brought in before) is written over, another is added.
    for (const x of pack.saved ?? []) {
      const rows = tx.world.rows('flat_kind');
      const was = rows.find((r) => r.block === x.block && r.kind_id === x.id) ?? rows.find((r) => r.block === x.block && !r.gone && r.name.toLowerCase() === x.name.toLowerCase());
      const props = JSON.stringify(x.props);
      if (was) { tx.update('flat_kind', { ...was, name: x.name, props, gone: 0 }); changed++; }
      else { tx.insert('flat_kind', { id: `${x.block}:${x.id}`, block: x.block, kind_id: x.id, name: x.name, props, gone: 0, into_id: '', created_seq: rows.reduce((m, r) => Math.max(m, r.created_seq), 0) + 1 }); added++; }
    }
    return { added, changed };
  });
}
