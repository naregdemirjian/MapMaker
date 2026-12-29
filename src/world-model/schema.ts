// The tables of a Map Maker project. The same definitions drive the SQLite schema (server), the
// in-memory replica (interface) and the generic row diffs used for saving, undo and redo.
import type { VertexRow, SegmentRow, FaceRow } from '../geo-kernel/arrangement.ts';
import { NO_DATE } from '../core-time/instant.ts';

export type { VertexRow, SegmentRow, FaceRow };

export type LayerKind = 'partition' | 'area' | 'line' | 'point' | 'field' | 'track';
export type EffectKind = 'assign' | 'annex' | 'set_attribute' | 'place' | 'rename' | 'shape' | 'relate' | 'system' | 'lane' | 'ground' | 'claim';
export type Json = string; // stored JSON text

export interface MetaRow { key: string; value: string }
export interface MapSpaceRow {
  /** 'space': a map of the stars around the Sun (D110), drawn in three dimensions; it keeps an empty parcel map. */
  id: string; name: string; kind: 'sphere' | 'plane' | 'space'; body_id: string | null; radius_m: number | null;
  unit: string | null; parent_space_id: string | null; root_face: number; sort_order: number; settings: Json;
}
export interface EntityTypeRow { id: string; name: string; category: string; builtin: number }
export interface EntityRow {
  id: string; type_id: string; branch_id: string; name: string; color: string; notes: string; created_seq: number;
  /** Look of the entity on the map (JSON): label overrides, fills. Added in file format 3. */
  style: Json;
  /** The user's group (folder) it is listed in; '' for none. Added in file format 4. */
  group_id: string;
}
/**
 * A group (folder) of countries, factions, cities or characters, made by the user. Added in file format 4.
 * `style`: its looks (JSON, see domain/group-looks.ts GroupStyle), laid over its members' as an adjustment layer is
 * over the clips under it (D237). Added in file format 8.
 */
export interface EntityGroupRow { id: string; name: string; color: string; sort_order: number; created_seq: number; style: Json; /** (D7009) The group it is in ('' none), and the user's words on it. */ parent_id: string; notes: string }
export interface LayerRow { id: string; space_id: string; kind: LayerKind; name: string; sort_order: number; visible: number; style: Json; export_pass: string }
export interface EventTypeRow { id: string; name: string; builtin: number; fields: Json }
export interface EventRow {
  id: string; type_id: string; branch_id: string; name: string;
  start_day: number; start_ms: number; end_day: number | null; end_ms: number | null;
  precision: string; precedence: number; description: string; fields: Json; presentation: Json;
  created_seq: number; variant_group: string | null; variant_active: number;
}
export interface EffectRow {
  id: string; event_id: string; ordinal: number; kind: EffectKind; space_id: string | null; layer_id: string | null;
  at_day: number | null; at_ms: number | null; transition: Json; intent: Json; resolution: Json; basis_hash: string;
}
/**
 * A chapter of the story, chosen by the user (a reign, a war, a century): a group of events (D8), since D673 a part of
 * the story with chapters of its own inside. `parent_id`: the chapter it is inside ('' for none); `kind`: '' a chapter,
 * 'theme' a label across chapters (travellers, trade); `settings`: its years set by hand, summary, status and cover
 * (JSON, see domain/chapters.ts ChapterSettings). All three added in file format 17.
 */
export interface EventGroupRow { id: string; name: string; color: string; sort_order: number; created_seq: number; parent_id: string; kind: string; settings: Json }
/**
 * An event in a chapter or under a theme; it can be in several. Key: `${group_id}|${event_id}`. `home`: 1 for the
 * chapter that is its home, where it is in several (0 on all: the first of them). Added in file format 17.
 */
export interface EventGroupMemberRow { id: string; group_id: string; event_id: string; home: number }
export interface SequenceRow { id: string; name: string; created_seq: number; settings: Json }
/**
 * An area, line or point on a feature layer (a claim, an influence zone, a river, a road, a manual
 * frontline, a battle, a base). Its shapes over time, and when it exists, are changes of kind
 * 'shape' (see temporal-engine ShapeIntent). `entity_id`: what it belongs to or stands for ('' for
 * nothing); `style`: its own look (JSON, see FeatureStyle). Added in file format 5.
 */
export interface FeatureRow { id: string; layer_id: string; name: string; entity_id: string; style: Json; notes: string; created_seq: number; /** (D7009) The group it is in ('' none), as an entity's. */ group_id: string }
/**
 * A relationship between two entities: at war, allied, part of, vassal of, member of, leads,
 * successor of, travels with (see domain/relations.ts). When it holds is given by changes of kind
 * 'relate' that begin and end it (see temporal-engine RelateIntent). Added in file format 6.
 */
export interface RelationRow { id: string; kind: string; a: string; b: string; notes: string; created_seq: number }
/**
 * An alternative timeline (Stage 13, D150): it splits from `parent_id` (the main timeline, 'main', or another
 * branch) at the moment `from_day`/`from_ms`. Its history is its parent's up to and including that moment, live,
 * and then its own events: those whose `branch_id` is its id. Added in file format 7.
 */
/** A story line (D379): a view of the events as lines, with its own look, pictures, notes and drawn lines (JSON in `settings`). */
export interface StoryRow { id: string; name: string; created_seq: number; settings: Json }
/**
 * A thing on a flat map (D381): a road, a building, an area of land, a river or lake, a symbol, a name, a picture.
 * `layer`: the flat map's own layer it is on (map_space.settings.flat.layers); `geom`: its points in plan metres
 * (JSON, x east and y north of the map's middle, [x0, y0, x1, y1, …]); `props`: what it is (JSON, by kind).
 * Added in file format 10.
 */
export interface FlatThingRow { id: string; space_id: string; layer: string; kind: string; name: string; props: Json; geom: Json; created_seq: number }
/**
 * A tile of a flat map's ground (D381): heights in metres of FLAT_TILE × FLAT_TILE cells (Float32, base64), only the
 * tiles changed from the map's even ground being kept. Key: `${space_id}:${i}:${j}`. Added in file format 10.
 */
export interface FlatTileRow { id: string; space_id: string; i: number; j: number; data: string }
/**
 * The things of one square kilometre of a flat map, kept together (D391: a city's buildings, streets and lots,
 * too many for a row each). `i`, `j`: the square (its south-west corner at i km east and j km north of the map's
 * middle); `head`: how many things, their box, layers and sorts (JSON); `data`: the things, written short (JSON, see
 * domain/flat-chunks.ts). Key: `${space_id}:${i}:${j}`. Added in file format 11.
 */
export interface FlatChunkRow { id: string; space_id: string; i: number; j: number; head: Json; data: Json }
/** A kind of line, land, building or name the user made or changed (D392): `id` is `<block>:<kind_id>`. */
export interface FlatKindRow { id: string; block: string; kind_id: string; name: string; props: Json; gone: number; into_id: string; created_seq: number }
export interface BranchRow { id: string; name: string; parent_id: string; from_day: number; from_ms: number; color: string; notes: string; created_seq: number }
/**
 * A star of a star map. Stars belong to the project: real ones are copied in from the catalogue when
 * a map is started from them, and from then on they are the user's to rename, hide, move or delete.
 * x and y are light-years on the map's plane and z the height above (+) or below (-) it.
 * `original_name` is the name the star came with, real or generated ('' for one made by hand) and `designation` its
 * catalogue designation, if any. `numbered` marks a name that is only a catalogue number: such names
 * are written small, and only once the map is zoomed in. `system` ties the stars of one system
 * together ('' for a single star) and `source` says where the star came from ('hyg:<n>', 'gen', 'own').
 * rank: 0 ordinary, 1 major, 2 capital. visibility: 0 shown, 1 dimmed (a faint unnamed dot), 2 hidden.
 */
export interface StarRow {
  id: string; space_id: string; name: string; original_name: string; designation: string; numbered: number;
  x: number; y: number; z: number; cls: string; spectrum: string; abs_mag: number; system: string; source: string;
  rank: number; visibility: number; locked: number; notes: string; style: Json;
}
/** A named set of stars on one star map (a sector, an alliance, anything). `style` holds how it is marked. */
export interface StarGroupRow { id: string; space_id: string; name: string; color: string; sort_order: number; created_seq: number; visible: number; style: Json }
/** Membership of a star in a group; a star can belong to several groups. Key: `${group_id}|${star_id}`. */
export interface StarGroupMemberRow { id: string; group_id: string; star_id: string }
/**
 * A route on a star map: stops joined in order (see world-model/routes.ts). `type` is a route type
 * (a built-in one such as 'trade', or one of the map's own); `path` how it travels between its stops:
 * 'hops' (a line from stop to stop), 'free' (a free curving path through them) or 'jump' (from stop to
 * stop with nothing between, like a wormhole). `stops` is JSON: each a star ({star: id}) or a bare place
 * ({x, y} in light-years). `opens` and `closes` are JSON dates ([day, ms]) or null (always). `travel` is
 * JSON: a traveller moving along it ({who, from, to}) or null. `speed` is light-years a year (0: not given).
 */
export interface StarRouteRow {
  id: string; space_id: string; name: string; type: string; path: string; stops: Json; opens: Json; closes: Json;
  travel: Json; speed: number; notes: string; visible: number; created_seq: number;
}
/**
 * A place on a star map: a marker at a star (`star_id`) or in open space (`x`, `y`), or a piece of free
 * text. `kind`: station, battle, fleet, anomaly, marker, text or range (a ring of everything within one
 * jump). `data` is JSON for what a kind needs (a symbol, the words, a turn and a bend, a radius).
 */
export interface StarPlaceRow {
  id: string; space_id: string; name: string; kind: string; star_id: string; x: number; y: number;
  data: Json; opens: Json; closes: Json; notes: string; visible: number; created_seq: number;
}
/**
 * A region on a star map: a named area nobody owns (nebula, hazard, rift, zone). `shape` is JSON:
 * points drawn by hand ({points: [[x, y], ...]}) or wrapped round stars ({stars: [ids], margin}).
 */
export interface StarRegionRow {
  id: string; space_id: string; name: string; kind: string; shape: Json; opens: Json; closes: Json;
  notes: string; visible: number; created_seq: number;
}

export interface Rows {
  meta: MetaRow; map_space: MapSpaceRow; entity_type: EntityTypeRow; entity: EntityRow; layer: LayerRow;
  event_type: EventTypeRow; event: EventRow; effect: EffectRow; sequence: SequenceRow;
  event_group: EventGroupRow; event_group_member: EventGroupMemberRow; entity_group: EntityGroupRow;
  feature: FeatureRow; relation: RelationRow; branch: BranchRow; story: StoryRow; flat_thing: FlatThingRow; flat_tile: FlatTileRow; flat_chunk: FlatChunkRow; flat_kind: FlatKindRow;
  star: StarRow; star_group: StarGroupRow; star_group_member: StarGroupMemberRow;
  star_route: StarRouteRow; star_place: StarPlaceRow; star_region: StarRegionRow;
  vertex: VertexRow; segment: SegmentRow; face: FaceRow;
}
export type TableName = keyof Rows;
export type AnyRow = Rows[TableName];

type ColType = 'text' | 'int' | 'real' | 'text?' | 'int?' | 'real?';
export interface TableDef {
  key: string; columns: Record<string, ColType>; kernel?: boolean;
  /** Values for columns added after a table was first released: rows written before have none. */
  defaults?: Record<string, string | number>;
}

export const TABLES: { [K in TableName]: TableDef } = {
  meta: { key: 'key', columns: { key: 'text', value: 'text' } },
  map_space: { key: 'id', columns: { id: 'text', name: 'text', kind: 'text', body_id: 'text?', radius_m: 'real?', unit: 'text?', parent_space_id: 'text?', root_face: 'int', sort_order: 'int', settings: 'text' } },
  entity_type: { key: 'id', columns: { id: 'text', name: 'text', category: 'text', builtin: 'int' } },
  entity: { key: 'id', columns: { id: 'text', type_id: 'text', branch_id: 'text', name: 'text', color: 'text', notes: 'text', created_seq: 'int', style: 'text', group_id: 'text' }, defaults: { style: '{}', group_id: '' } },
  layer: { key: 'id', columns: { id: 'text', space_id: 'text', kind: 'text', name: 'text', sort_order: 'int', visible: 'int', style: 'text', export_pass: 'text' } },
  event_type: { key: 'id', columns: { id: 'text', name: 'text', builtin: 'int', fields: 'text' } },
  event: { key: 'id', columns: { id: 'text', type_id: 'text', branch_id: 'text', name: 'text', start_day: 'int', start_ms: 'int', end_day: 'int?', end_ms: 'int?', precision: 'text', precedence: 'int', description: 'text', fields: 'text', presentation: 'text', created_seq: 'int', variant_group: 'text?', variant_active: 'int' } },
  effect: { key: 'id', columns: { id: 'text', event_id: 'text', ordinal: 'int', kind: 'text', space_id: 'text?', layer_id: 'text?', at_day: 'int?', at_ms: 'int?', transition: 'text', intent: 'text', resolution: 'text', basis_hash: 'text' } },
  sequence: { key: 'id', columns: { id: 'text', name: 'text', created_seq: 'int', settings: 'text' } },
  event_group: { key: 'id', columns: { id: 'text', name: 'text', color: 'text', sort_order: 'int', created_seq: 'int', parent_id: 'text', kind: 'text', settings: 'text' }, defaults: { parent_id: '', kind: '', settings: '{}' } },
  event_group_member: { key: 'id', columns: { id: 'text', group_id: 'text', event_id: 'text', home: 'int' }, defaults: { home: 0 } },
  entity_group: { key: 'id', columns: { id: 'text', name: 'text', color: 'text', sort_order: 'int', created_seq: 'int', style: 'text', parent_id: 'text', notes: 'text' }, defaults: { style: '{}', parent_id: '', notes: '' } },
  feature: { key: 'id', columns: { id: 'text', layer_id: 'text', name: 'text', entity_id: 'text', style: 'text', notes: 'text', created_seq: 'int', group_id: 'text' }, defaults: { group_id: '' } },
  relation: { key: 'id', columns: { id: 'text', kind: 'text', a: 'text', b: 'text', notes: 'text', created_seq: 'int' } },
  branch: { key: 'id', columns: { id: 'text', name: 'text', parent_id: 'text', from_day: 'int', from_ms: 'int', color: 'text', notes: 'text', created_seq: 'int' } },
  story: { key: 'id', columns: { id: 'text', name: 'text', created_seq: 'int', settings: 'text' } },
  flat_thing: { key: 'id', columns: { id: 'text', space_id: 'text', layer: 'text', kind: 'text', name: 'text', props: 'text', geom: 'text', created_seq: 'int' } },
  flat_tile: { key: 'id', columns: { id: 'text', space_id: 'text', i: 'int', j: 'int', data: 'text' } },
  flat_chunk: { key: 'id', columns: { id: 'text', space_id: 'text', i: 'int', j: 'int', head: 'text', data: 'text' } },
  flat_kind: { key: 'id', columns: { id: 'text', block: 'text', kind_id: 'text', name: 'text', props: 'text', gone: 'int', into_id: 'text', created_seq: 'int' } },
  star: { key: 'id', columns: { id: 'text', space_id: 'text', name: 'text', original_name: 'text', designation: 'text', numbered: 'int', x: 'real', y: 'real', z: 'real', cls: 'text', spectrum: 'text', abs_mag: 'real', system: 'text', source: 'text', rank: 'int', visibility: 'int', locked: 'int', notes: 'text', style: 'text' } },
  star_group: { key: 'id', columns: { id: 'text', space_id: 'text', name: 'text', color: 'text', sort_order: 'int', created_seq: 'int', visible: 'int', style: 'text' } },
  star_group_member: { key: 'id', columns: { id: 'text', group_id: 'text', star_id: 'text' } },
  star_route: { key: 'id', columns: { id: 'text', space_id: 'text', name: 'text', type: 'text', path: 'text', stops: 'text', opens: 'text', closes: 'text', travel: 'text', speed: 'real', notes: 'text', visible: 'int', created_seq: 'int' } },
  star_place: { key: 'id', columns: { id: 'text', space_id: 'text', name: 'text', kind: 'text', star_id: 'text', x: 'real', y: 'real', data: 'text', opens: 'text', closes: 'text', notes: 'text', visible: 'int', created_seq: 'int' } },
  star_region: { key: 'id', columns: { id: 'text', space_id: 'text', name: 'text', kind: 'text', shape: 'text', opens: 'text', closes: 'text', notes: 'text', visible: 'int', created_seq: 'int' } },
  vertex: { key: 'id', kernel: true, columns: { id: 'int', space_id: 'text', lon: 'int', lat: 'int' } },
  segment: { key: 'id', kernel: true, columns: { id: 'int', space_id: 'text', a: 'int', b: 'int', left_face: 'int', right_face: 'int' } },
  face: { key: 'id', kernel: true, columns: { id: 'int', space_id: 'text', parent_id: 'int?', is_leaf: 'int' } },
};

export const TABLE_NAMES = Object.keys(TABLES) as TableName[];

/** One row-level change. Insert: before = null. Delete: after = null. */
export interface RowDiff { table: TableName; before: AnyRow | null; after: AnyRow | null }

export function rowKey(table: TableName, row: AnyRow): string | number {
  return (row as unknown as Record<string, string | number>)[TABLES[table].key];
}

export function invertDiffs(diffs: RowDiff[]): RowDiff[] {
  return [...diffs].reverse().map((d) => ({ table: d.table, before: d.after, after: d.before }));
}

/**
 * Several commands' changes as one (D483: a number dragged, saved as one step): each row as it was before the first
 * and as it is after the last, in the order the rows were first changed; a row back as it was is left out. Where a
 * row was made or taken away along the way, the changes are kept as they came, one after another (their order then
 * matters).
 */
export function composeDiffs(diffs: RowDiff[]): RowDiff[] {
  if (diffs.some((d) => !d.before || !d.after)) return [...diffs];
  const byRow = new Map<string, RowDiff>();
  for (const d of diffs) {
    const k = `${d.table}\u0000${rowKey(d.table, d.after!)}`;
    const was = byRow.get(k);
    if (was) was.after = d.after;
    else byRow.set(k, { table: d.table, before: d.before, after: d.after });
  }
  return [...byRow.values()].filter((d) => JSON.stringify(d.before) !== JSON.stringify(d.after));
}

/**
 * The project file format. 1: first release. 2: event groups (tables event_group, event_group_member).
 * 3: entity.style (label looks and fills). 4: groups of countries (table entity_group, entity.group_id).
 * 5: areas, lines and points on feature layers (table feature; changes of kind 'shape').
 * 6: relationships between entities (table relation; changes of kind 'relate').
 * 7: branches, alternative timelines (table branch; events' branch_id naming one).
 * 8: looks of groups of countries (entity_group.style, D237).
 * 9: story lines, the timeline's second view with its own looks, pictures and notes (table story, D379).
 * 10: flat maps' own things and ground (tables flat_thing and flat_tile, D381).
 * 11: things of a flat map kept by the square kilometre (table flat_chunk, D391).
 * 12: kinds of lines, land, buildings and names the user made or changed (table flat_kind, D392).
 * 13 to 16: the star maps overhaul (D452 to D481), built apart from 3 to 12 as its own 3 to 6 and renumbered when
 * the branches were joined (D482):
 * 13: star maps (map spaces of kind 'plane' measured in light-years, `unit` 'ly', with their own parcel map);
 * no table changes, but older versions of Map Maker cannot show such a map, so they must refuse the file.
 * 14: stars belong to the project (tables star, star_group, star_group_member). A star map that showed
 * the bundled catalogue gets those stars copied in; lanes refer to star rows; featured stars become
 * a group (see world-model/star-upgrade.ts).
 * 15: borders made from held stars. Effects of kind 'claim' say who holds which star from when, and a
 * star map's layer stores how its borders are shaped (see star-borders/settings.ts). No table changes
 * shape, but older versions would show such a map without its territories, so they must refuse the file.
 * 16: routes, places and regions (tables star_route, star_place, star_region). A star map's lanes become
 * routes of the type "Lane", and its lane settings become part of its look (see world-model/routes.ts).
 * 17: chapters (D656, D673). A group of events is read as a chapter: it can be inside another (parent_id) or be a
 * theme (kind), and keeps its years, summary, status and cover (settings); an event in several has a home (home).
 * 18: groups for everything (D7009). An area, a line, a point or a strike can be in a group (feature.group_id), a group
 * in another (entity_group.parent_id), and a group has a note (entity_group.notes).
 * A file saved by the star maps' own builds before the join says 3 to 6. It is told apart by its entity table,
 * which never had the column `style` (format 3 here), and upgraded as 13 to 16 (see ProjectDb.migrate).
 * Older files are upgraded when opened (see ProjectDb.migrate), after an automatic backup.
 */
export const SCHEMA_VERSION = 18;
/** How far a file saved by the star maps' own builds (3 to 6 there) moves in the joined numbering (D482). */
export const STAR_BUILD_FORMAT_OFFSET = 10;

/** A row with values for any columns it predates (old backups, old undo history). */
export function withDefaults<T extends AnyRow>(table: TableName, row: T): T {
  const d = TABLES[table].defaults;
  if (!d) return row;
  const r = row as unknown as Record<string, unknown>;
  let missing = false;
  for (const k of Object.keys(d)) if (r[k] === undefined || r[k] === null) { missing = true; break; }
  if (!missing) return row;
  const out: Record<string, unknown> = { ...r };
  for (const [k, v] of Object.entries(d)) if (out[k] === undefined || out[k] === null) out[k] = v;
  return out as unknown as T;
}
export const BASE_EVENT_ID = 'evt_base';
export const MAIN_BRANCH = 'main';

/**
 * Where a branch keeps the changes made without an event in it ("correct this period" from a date after it split
 * off, D150): an event of its own like the starting map, never listed. The main timeline's is the starting map.
 */
export function baseEventOf(branch: string): string {
  return branch === MAIN_BRANCH ? BASE_EVENT_ID : `${BASE_EVENT_ID}:${branch}`;
}
/** The starting map, or a branch's own place for changes made without an event (see baseEventOf). */
export function isBaseEvent(id: string): boolean {
  return id === BASE_EVENT_ID || id.startsWith(`${BASE_EVENT_ID}:`);
}
/** (D689) An event written down before its date is known: it has no place in time, and nothing can be drawn into it. */
export const undated = (e: Pick<EventRow, 'start_day'>): boolean => e.start_day === NO_DATE.day;
/** An event with a place in time: neither one with no date yet nor the starting map, which is before all time. */
export function hasDate(e: Pick<EventRow, 'start_day'>): boolean {
  return !undated(e) && Number.isFinite(e.start_day) && Math.abs(e.start_day) < Number.MAX_SAFE_INTEGER;
}
