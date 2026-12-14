// The tables of a Map Maker project. The same definitions drive the SQLite schema (server), the
// in-memory replica (interface) and the generic row diffs used for saving, undo and redo.
import type { VertexRow, SegmentRow, FaceRow } from '../geo-kernel/arrangement.ts';

export type { VertexRow, SegmentRow, FaceRow };

export type LayerKind = 'partition' | 'area' | 'line' | 'point' | 'field' | 'track';
export type EffectKind = 'assign' | 'annex' | 'set_attribute' | 'claim';
export type Json = string; // stored JSON text

export interface MetaRow { key: string; value: string }
export interface MapSpaceRow {
  id: string; name: string; kind: 'sphere' | 'plane'; body_id: string | null; radius_m: number | null;
  unit: string | null; parent_space_id: string | null; root_face: number; sort_order: number; settings: Json;
}
export interface EntityTypeRow { id: string; name: string; category: string; builtin: number }
export interface EntityRow { id: string; type_id: string; branch_id: string; name: string; color: string; notes: string; created_seq: number }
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
/** A group of events chosen by the user (by country, by world, or any grouping of their own). */
export interface EventGroupRow { id: string; name: string; color: string; sort_order: number; created_seq: number }
/** Membership of an event in a group; an event can belong to several groups. Key: `${group_id}|${event_id}`. */
export interface EventGroupMemberRow { id: string; group_id: string; event_id: string }
export interface SequenceRow { id: string; name: string; created_seq: number; settings: Json }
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
  event_group: EventGroupRow; event_group_member: EventGroupMemberRow;
  star: StarRow; star_group: StarGroupRow; star_group_member: StarGroupMemberRow;
  star_route: StarRouteRow; star_place: StarPlaceRow; star_region: StarRegionRow;
  vertex: VertexRow; segment: SegmentRow; face: FaceRow;
}
export type TableName = keyof Rows;
export type AnyRow = Rows[TableName];

type ColType = 'text' | 'int' | 'real' | 'text?' | 'int?' | 'real?';
export interface TableDef { key: string; columns: Record<string, ColType>; kernel?: boolean }

export const TABLES: { [K in TableName]: TableDef } = {
  meta: { key: 'key', columns: { key: 'text', value: 'text' } },
  map_space: { key: 'id', columns: { id: 'text', name: 'text', kind: 'text', body_id: 'text?', radius_m: 'real?', unit: 'text?', parent_space_id: 'text?', root_face: 'int', sort_order: 'int', settings: 'text' } },
  entity_type: { key: 'id', columns: { id: 'text', name: 'text', category: 'text', builtin: 'int' } },
  entity: { key: 'id', columns: { id: 'text', type_id: 'text', branch_id: 'text', name: 'text', color: 'text', notes: 'text', created_seq: 'int' } },
  layer: { key: 'id', columns: { id: 'text', space_id: 'text', kind: 'text', name: 'text', sort_order: 'int', visible: 'int', style: 'text', export_pass: 'text' } },
  event_type: { key: 'id', columns: { id: 'text', name: 'text', builtin: 'int', fields: 'text' } },
  event: { key: 'id', columns: { id: 'text', type_id: 'text', branch_id: 'text', name: 'text', start_day: 'int', start_ms: 'int', end_day: 'int?', end_ms: 'int?', precision: 'text', precedence: 'int', description: 'text', fields: 'text', presentation: 'text', created_seq: 'int', variant_group: 'text?', variant_active: 'int' } },
  effect: { key: 'id', columns: { id: 'text', event_id: 'text', ordinal: 'int', kind: 'text', space_id: 'text?', layer_id: 'text?', at_day: 'int?', at_ms: 'int?', transition: 'text', intent: 'text', resolution: 'text', basis_hash: 'text' } },
  sequence: { key: 'id', columns: { id: 'text', name: 'text', created_seq: 'int', settings: 'text' } },
  event_group: { key: 'id', columns: { id: 'text', name: 'text', color: 'text', sort_order: 'int', created_seq: 'int' } },
  event_group_member: { key: 'id', columns: { id: 'text', group_id: 'text', event_id: 'text' } },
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
 * The project file format. 1: first release. 2: event groups (tables event_group, event_group_member).
 * 3: star maps (map spaces of kind 'plane' with their own parcel map); no table changes, but older
 * versions of Map Maker cannot show such a map, so they must refuse the file.
 * 4: stars belong to the project (tables star, star_group, star_group_member). A star map that showed
 * the bundled catalogue gets those stars copied in; lanes refer to star rows; featured stars become
 * a group (see world-model/star-upgrade.ts).
 * 5: borders made from held stars. Effects of kind 'claim' say who holds which star from when, and a
 * star map's layer stores how its borders are shaped (see star-borders/settings.ts). No table changes
 * shape, but older versions would show such a map without its territories, so they must refuse the file.
 * 6: routes, places and regions (tables star_route, star_place, star_region). A star map's lanes become
 * routes of the type "Lane", and its lane settings become part of its look (see world-model/routes.ts).
 * Older files are upgraded when opened (see ProjectDb.migrate), after an automatic backup.
 */
export const SCHEMA_VERSION = 6;
export const BASE_EVENT_ID = 'evt_base';
export const MAIN_BRANCH = 'main';
