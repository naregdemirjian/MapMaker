// Domain commands: every user action is one of these. Each runs inside a transaction against the
// in-memory world and returns the exact row diffs to save (and to undo). Commands never draw anything.
import { World, Tx, newId } from '../world-model/world.ts';
import {
  Engine, canonicalFaces, leafDescendants, hashFaces, parseJSON, effectTime, CLAIM_SLOTS,
  type Resolution, type TransitionSpec, type AnnexIntent, type ClaimSlot, type ClaimResolution,
} from '../temporal-engine/engine.ts';
import { type Instant, toStore, fromStore, NEG_INF, compare, gregorian } from '../core-time/index.ts';
import {
  BASE_EVENT_ID, MAIN_BRANCH, SCHEMA_VERSION, type RowDiff, type EffectRow, type EventRow, type EntityRow, type LayerKind, type LayerRow, type MapSpaceRow, type StarRow,
} from '../world-model/schema.ts';
import type { Vec3 } from '../geo-kernel/vec.ts';
import { TooSmallError } from '../geo-kernel/arrangement.ts';
import { worldSettings, type BasemapSource } from '../world-model/world-settings.ts';
import {
  DEFAULT_STAR_MAP, STAR_MAP_RADIUS_LY, STAR_MAP_MAX_RADIUS_LY, clampStarMapRadius, isStarMap, starMapSettings, laneKey, type StarMapSettings,
} from '../world-model/star-map.ts';
import { seedToRow, isStarClass, starGroupStyle, type StarSeed } from '../world-model/stars.ts';
import { ZONE_ENTITY_TYPE } from '../world-model/star-upgrade.ts';
import {
  borderSettings, styleWithBorders, clampTo, pairKey, isPower, LIMITS, CHANGE_STYLES, CHANGE_EASES, MAX_CHANGE_DAYS, parseChangeLook,
  type BorderSettings, type PowerShape, type PowerBorder, type Handle, type TreatyLine, type Alliance, type StoredInstant, type ChangeLook, type EventChangeLook,
} from '../star-borders/settings.ts';
import { NEW_POWER, type ChangePlan } from '../star-borders/plan.ts';
import {
  mapLook, storedLook, withValues, withoutScope, withTheme, asTheme, findTheme, themeLibrary, prunedLook, scopeFields, cleanTheme, THEMES,
  type MapLook, type LookScope, type Theme,
} from '../star-look/look.ts';
import { FIELD, type LookValue } from '../star-look/fields.ts';
import { PALETTES, paletteColours } from '../star-look/colour.ts';

export interface CommandResult<T = unknown> { label: string; diffs: RowDiff[]; result: T }

export function run<T>(world: World, label: string, fn: (tx: Tx) => T): CommandResult<T> {
  const tx = new Tx(world);
  try {
    const result = fn(tx);
    return { label, diffs: tx.finish(), result };
  } catch (e) {
    tx.rollback();
    throw e;
  }
}

export const BUILTIN_ENTITY_TYPES = [
  { id: 'polity', name: 'Country or territory', category: 'political' },
  { id: 'faction', name: 'Faction or organisation', category: 'political' },
  { id: 'character', name: 'Character', category: 'people' },
  { id: 'settlement', name: 'City or settlement', category: 'places' },
  { id: 'unit', name: 'Military unit', category: 'military' },
  { id: 'body', name: 'Planet, moon or habitat', category: 'astronomy' },
  // An area nobody may hold (star maps): drawn by hand, it keeps every generated border out.
  { id: ZONE_ENTITY_TYPE.id, name: ZONE_ENTITY_TYPE.name, category: ZONE_ENTITY_TYPE.category },
];

export const BUILTIN_EVENT_TYPES = [
  { id: 'base', name: 'Base world' },
  { id: 'general', name: 'Event' },
  { id: 'founding', name: 'Founding' },
  { id: 'conquest', name: 'Conquest' },
  { id: 'war', name: 'War' },
  { id: 'treaty', name: 'Treaty' },
  { id: 'revolution', name: 'Revolution' },
  { id: 'collapse', name: 'Collapse' },
  { id: 'disaster', name: 'Disaster' },
];

const PALETTE = ['#c8553d', '#2f7f8f', '#d9a441', '#6a4c93', '#3a7d44', '#b5446e', '#3d5a80', '#e07a5f', '#81b29a', '#9c6644', '#5e60ce', '#c9a227'];

export function suggestColor(world: World): string {
  const used = new Set(world.all('entity').map((e) => e.color));
  return PALETTE.find((c) => !used.has(c)) ?? PALETTE[world.all('entity').length % PALETTE.length];
}

// ---------------------------------------------------------------- project and worlds

/** Initial content of a new project: types, the base-world event and a first world. */
export function seedProject(world: World, name: string, firstWorld = { name: 'Earth', radiusKm: 6371.0088 }): CommandResult<{ spaceId: string }> {
  return run(world, 'Create project', (tx) => {
    tx.insert('meta', { key: 'schema_version', value: String(SCHEMA_VERSION) });
    tx.insert('meta', { key: 'project_name', value: name });
    tx.insert('meta', { key: 'created_at', value: new Date().toISOString() });
    for (const t of BUILTIN_ENTITY_TYPES) tx.insert('entity_type', { ...t, builtin: 1 });
    for (const t of BUILTIN_EVENT_TYPES) tx.insert('event_type', { ...t, builtin: 1, fields: '{}' });
    const [sd, sm] = toStore(NEG_INF);
    tx.insert('event', {
      id: BASE_EVENT_ID, type_id: 'base', branch_id: MAIN_BRANCH, name: 'Base world', start_day: sd, start_ms: sm,
      end_day: null, end_ms: null, precision: 'exact', precedence: 0, description: 'How the world is before any recorded event.',
      fields: '{}', presentation: '{}', created_seq: 0, variant_group: null, variant_active: 1,
    });
    return { spaceId: createWorldIn(tx, firstWorld.name, firstWorld.radiusKm, 'natural-earth') };
  });
}

function createWorldIn(tx: Tx, name: string, radiusKm: number, basemap: BasemapSource): string {
  const w = tx.world;
  const spaceId = newId('space');
  const bodyId = newId('ent');
  tx.insert('entity', { id: bodyId, type_id: 'body', branch_id: MAIN_BRANCH, name, color: '#7a8b99', notes: '', created_seq: w.nextSeq('entity') });
  const root = w.ids.next('face');
  tx.insert('map_space', {
    id: spaceId, name, kind: 'sphere', body_id: bodyId, radius_m: radiusKm * 1000, unit: null, parent_space_id: null,
    root_face: root, sort_order: w.all('map_space').length, settings: JSON.stringify({ projection: 'equirectangular', basemap }),
  });
  tx.insert('face', { id: root, space_id: spaceId, parent_id: null, is_leaf: 1 });
  tx.insert('layer', {
    id: newId('layer'), space_id: spaceId, kind: 'partition', name: 'Political', sort_order: 0, visible: 1,
    style: JSON.stringify({ fillOpacity: 0.78, borderWidth: 1.4 }), export_pass: 'political',
  });
  return spaceId;
}

/** What a new star map starts with. */
export interface StarMapOptions {
  /** How far the map reaches from its centre, in light-years. Made larger if the stars given need it. */
  radiusLy?: number;
  /** The stars to start with: none (an empty map), a generated field, or the real stars. */
  stars?: StarSeed[];
  settings?: Partial<Omit<StarMapSettings, 'radiusLy' | 'lanes'>>;
}

/** The most stars one map can hold. */
export const MAX_STARS = 20000;

/**
 * A star map: a flat map in light-years with its own territories and history. Its stars are the
 * project's own from the start, whether invented, generated or copied from the real catalogue.
 */
export function createStarMap(world: World, name: string, options: StarMapOptions = {}): CommandResult<string> {
  const seeds = options.stars ?? [];
  if (seeds.length > MAX_STARS) throw new Error(`A star map can hold at most ${MAX_STARS.toLocaleString('en')} stars.`);
  const reach = seeds.reduce((m, s) => Math.max(m, Math.hypot(s.x, s.y)), 0);
  const radiusLy = clampStarMapRadius(Math.max(options.radiusLy ?? STAR_MAP_RADIUS_LY, Math.ceil(reach - 1e-6)));
  if (reach > radiusLy + 1e-6) throw new Error(`Those stars reach ${reach.toFixed(0)} light-years from the centre; a star map can reach ${STAR_MAP_MAX_RADIUS_LY} at most.`);
  return run(world, `Create star map "${name}"`, (tx) => {
    const w = tx.world;
    const spaceId = newId('space');
    const root = w.ids.next('face');
    tx.insert('map_space', {
      id: spaceId, name, kind: 'plane', body_id: null, radius_m: null, unit: 'ly', parent_space_id: null,
      root_face: root, sort_order: w.all('map_space').length, settings: JSON.stringify({ projection: 'starPlane', basemap: 'none', stars: { ...DEFAULT_STAR_MAP, ...options.settings, radiusLy, lanes: [] } }),
    });
    tx.insert('face', { id: root, space_id: spaceId, parent_id: null, is_leaf: 1 });
    tx.insert('layer', {
      id: newId('layer'), space_id: spaceId, kind: 'partition', name: 'Political', sort_order: 0, visible: 1,
      style: '{}', export_pass: 'political',
    });
    insertStars(tx, spaceId, seeds);
    return spaceId;
  });
}

function starMapOf(world: World, spaceId: string): { space: MapSpaceRow; cfg: StarMapSettings } {
  const space = world.get('map_space', spaceId);
  const cfg = starMapSettings(space);
  if (!space || !cfg) throw new Error('That star map no longer exists.');
  return { space, cfg };
}

function writeStarSettings(tx: Tx, spaceId: string, patch: Partial<StarMapSettings>): void {
  const { space, cfg } = starMapOf(tx.world, spaceId);
  tx.update('map_space', { ...space, settings: JSON.stringify({ ...worldSettings(space), stars: { ...cfg, ...patch } }) });
}

/** Change how a star map shows its stars (names, heights, grid, the faintest stars, lanes' look, its size). */
export function setStarMapOptions(world: World, spaceId: string, patch: Partial<StarMapSettings>, label?: string): CommandResult {
  const { space } = starMapOf(world, spaceId);
  const next = { ...patch };
  if (next.radiusLy !== undefined) {
    next.radiusLy = clampStarMapRadius(next.radiusLy);
    const reach = world.all('star').filter((s) => s.space_id === spaceId).reduce((m, s) => Math.max(m, Math.hypot(s.x, s.y)), 0);
    if (reach > next.radiusLy + 1e-6) throw new Error(`Some stars lie further out than that: the furthest is ${reach.toFixed(1)} light-years from the centre. Move or delete them first.`);
  }
  if (next.depthFor !== undefined && next.depthFor !== 'all' && world.get('star_group', next.depthFor)?.space_id !== spaceId) throw new Error('That group no longer exists.');
  return run(world, label ?? `Change how "${space.name}" shows its stars`, (tx) => writeStarSettings(tx, spaceId, next));
}

function insertStars(tx: Tx, spaceId: string, seeds: StarSeed[]): string[] {
  const world = tx.world;
  const taken = new Set(world.all('star').filter((s) => s.space_id === spaceId).map((s) => s.name.toLowerCase()));
  let n = 1;
  const ids: string[] = [];
  for (const seed of seeds) {
    if (!Number.isFinite(seed.x) || !Number.isFinite(seed.y) || (seed.z !== undefined && !Number.isFinite(seed.z))) throw new Error('A star needs a position.');
    let name = (seed.name ?? '').trim();
    if (!name) { do name = `New star ${n++}`; while (taken.has(name.toLowerCase())); }
    taken.add(name.toLowerCase());
    const id = seed.id ?? newId('star');
    tx.insert('star', seedToRow({ ...seed, name }, id, spaceId));
    ids.push(id);
  }
  return ids;
}

/** Add stars to a map (made by hand, generated, or the real ones) as one step. Returns their ids. */
export function addStars(world: World, spaceId: string, seeds: StarSeed[], label?: string): CommandResult<string[]> {
  const { cfg } = starMapOf(world, spaceId);
  if (!seeds.length) throw new Error('There are no stars to add.');
  const have = world.all('star').filter((s) => s.space_id === spaceId).length;
  if (have + seeds.length > MAX_STARS) throw new Error(`A star map can hold at most ${MAX_STARS.toLocaleString('en')} stars.`);
  for (const s of seeds) if (Math.hypot(s.x, s.y) > cfg.radiusLy + 1e-6) throw new Error(`That is outside the map, which reaches ${cfg.radiusLy} light-years from its centre. Make the map larger first, in Style mode under "The map reaches".`);
  const what = seeds.length === 1 ? (seeds[0].name?.trim() ? `Add the star "${seeds[0].name.trim()}"` : 'Add a star') : `Add ${seeds.length} stars`;
  return run(world, label ?? what, (tx) => insertStars(tx, spaceId, seeds));
}

export type StarPatch = Partial<{ name: string; rank: number; visibility: number; locked: boolean; notes: string; cls: string; spectrum: string; abs_mag: number; x: number; y: number; z: number; designation: string }>;

function describeStars(world: World, ids: string[]): string {
  if (ids.length === 1) return `"${world.get('star', ids[0])?.name ?? 'a star'}"`;
  return `${ids.length} stars`;
}

/** Change one or many stars at once: name, rank, visibility, lock, notes, type, brightness or position. */
export function updateStars(world: World, ids: string[], patch: StarPatch, label?: string): CommandResult {
  const rows = ids.map((id) => world.get('star', id));
  if (!rows.length || rows.some((r) => !r)) throw new Error('That star no longer exists.');
  const stars = rows as StarRow[];
  const name = patch.name?.trim();
  if (patch.name !== undefined && !name) throw new Error('Give the star a name.');
  if (name !== undefined && stars.length > 1) throw new Error('Rename stars one at a time.');
  for (const k of ['x', 'y', 'z', 'abs_mag'] as const) if (patch[k] !== undefined && !Number.isFinite(patch[k])) throw new Error('That is not a number.');
  if (patch.cls !== undefined && !isStarClass(patch.cls)) throw new Error('That is not a kind of star.');
  const moving = patch.x !== undefined || patch.y !== undefined;
  if (moving) {
    const locked = stars.filter((s) => s.locked === 1 && patch.locked !== false);
    if (locked.length) throw new Error(locked.length === 1 ? `"${locked[0].name}" is locked in place. Unlock it to move it.` : `${locked.length} of these stars are locked in place. Unlock them to move them.`);
    const { cfg } = starMapOf(world, stars[0].space_id);
    for (const s of stars) if (Math.hypot(patch.x ?? s.x, patch.y ?? s.y) > cfg.radiusLy + 1e-6) throw new Error(`That is outside the map, which reaches ${cfg.radiusLy} light-years from its centre.`);
  }
  const who = describeStars(world, ids);
  const auto = name !== undefined ? `Rename "${stars[0].name}" to "${name}"`
    : patch.visibility !== undefined ? `${['Show', 'Dim', 'Hide'][patch.visibility] ?? 'Change'} ${who}`
    : patch.rank !== undefined ? `Make ${who} ${['ordinary', 'major', stars.length === 1 ? 'a capital' : 'capitals'][patch.rank] ?? 'ordinary'}`
    : patch.locked !== undefined ? `${patch.locked ? 'Lock' : 'Unlock'} ${who}`
    : moving || patch.z !== undefined ? `Move ${who}`
    : `Change ${who}`;
  return run(world, label ?? auto, (tx) => {
    for (const s of stars) {
      const next: StarRow = { ...s };
      if (name !== undefined && name !== s.name) { next.name = name; next.numbered = 0; }
      if (patch.rank !== undefined) next.rank = Math.max(0, Math.min(2, Math.round(patch.rank)));
      if (patch.visibility !== undefined) next.visibility = Math.max(0, Math.min(2, Math.round(patch.visibility)));
      if (patch.locked !== undefined) next.locked = patch.locked ? 1 : 0;
      if (patch.notes !== undefined) next.notes = patch.notes;
      if (patch.cls !== undefined) next.cls = patch.cls;
      if (patch.spectrum !== undefined) next.spectrum = patch.spectrum.trim();
      if (patch.designation !== undefined) next.designation = patch.designation.trim();
      if (patch.abs_mag !== undefined) next.abs_mag = patch.abs_mag;
      if (patch.x !== undefined) next.x = patch.x;
      if (patch.y !== undefined) next.y = patch.y;
      if (patch.z !== undefined) next.z = patch.z;
      tx.update('star', next);
    }
  });
}

/** Move stars to new places on the map (their heights stay). Locked stars refuse. */
export function moveStars(world: World, moves: Array<{ id: string; x: number; y: number }>): CommandResult {
  if (!moves.length) throw new Error('There is nothing to move.');
  const stars = moves.map((m) => world.get('star', m.id));
  if (stars.some((s) => !s)) throw new Error('That star no longer exists.');
  const locked = (stars as StarRow[]).filter((s) => s.locked === 1);
  if (locked.length) throw new Error(locked.length === 1 ? `"${locked[0].name}" is locked in place. Unlock it to move it.` : `${locked.length} of these stars are locked in place. Unlock them to move them.`);
  const { cfg } = starMapOf(world, stars[0]!.space_id);
  for (const m of moves) {
    if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) throw new Error('That is not a place on the map.');
    if (Math.hypot(m.x, m.y) > cfg.radiusLy + 1e-6) throw new Error(`That is outside the map, which reaches ${cfg.radiusLy} light-years from its centre.`);
  }
  return run(world, `Move ${describeStars(world, moves.map((m) => m.id))}`, (tx) => {
    for (const m of moves) tx.patch('star', m.id, { x: m.x, y: m.y });
  });
}

/** Give a star back the name it came with. */
export function restoreStarName(world: World, id: string): CommandResult {
  const s = world.get('star', id);
  if (!s) throw new Error('That star no longer exists.');
  if (!s.original_name || s.original_name === s.name) throw new Error('This star already has the name it came with.');
  // A name that is only a catalogue number goes back to being treated as one.
  const numbered = (s.designation === '' && /^hyg:(?!0$)/.test(s.source)) || (s.source === 'gen' && /^[A-Z]{2} \d+/.test(s.original_name));
  return run(world, `Give "${s.name}" back its name "${s.original_name}"`, (tx) => { tx.patch('star', id, { name: s.original_name, numbered: numbered ? 1 : 0 }); });
}

/** Delete stars, with their lanes and their places in groups, as one step. */
export function deleteStars(world: World, ids: string[]): CommandResult {
  const stars = ids.map((id) => world.get('star', id)).filter((s): s is StarRow => !!s);
  if (!stars.length) throw new Error('That star no longer exists.');
  const gone = new Set(stars.map((s) => s.id));
  return run(world, `Delete ${describeStars(world, stars.map((s) => s.id))}`, (tx) => {
    for (const m of world.all('star_group_member')) if (gone.has(m.star_id)) tx.remove('star_group_member', m.id);
    for (const spaceId of new Set(stars.map((s) => s.space_id))) {
      const { cfg } = starMapOf(world, spaceId);
      const lanes = cfg.lanes.filter((l) => !gone.has(l[0]) && !gone.has(l[1]));
      if (lanes.length !== cfg.lanes.length) writeStarSettings(tx, spaceId, { lanes });
      // A deleted star's own reach and strength go with it. (Claims on it stay in the events that
      // made them and are passed over, so undoing the deletion brings everything back.)
      for (const layer of world.all('layer').filter((l) => l.space_id === spaceId)) {
        const b = borderSettings(layer);
        const ids = Object.keys(b.stars).filter((id) => gone.has(id));
        if (!ids.length) continue;
        for (const id of ids) delete b.stars[id];
        tx.patch('layer', layer.id, { style: styleWithBorders(layer, b) });
      }
    }
    for (const s of stars) tx.remove('star', s.id);
    pruneLooks(tx, { stars: gone });
  });
}

/**
 * Add a lane between two stars, or remove it if it is already there. Lanes belong to the map, not to
 * its history: they are there on every date.
 */
export function toggleStarLane(world: World, spaceId: string, a: string, b: string): CommandResult<boolean> {
  const { cfg } = starMapOf(world, spaceId);
  const sa = world.get('star', a), sb = world.get('star', b);
  if (!sa || !sb || sa.space_id !== spaceId || sb.space_id !== spaceId) throw new Error('That star no longer exists.');
  if (a === b) throw new Error('A lane joins two different stars.');
  const key = laneKey(a, b);
  const has = cfg.lanes.some((l) => l[0] === key[0] && l[1] === key[1]);
  const lanes = has ? cfg.lanes.filter((l) => !(l[0] === key[0] && l[1] === key[1])) : [...cfg.lanes, key];
  const r = run(world, `${has ? 'Remove the lane' : 'Add a lane'} between ${sa.name} and ${sb.name}`, (tx) => writeStarSettings(tx, spaceId, { lanes }));
  return { ...r, result: !has };
}

/** Remove several lanes at once. */
export function removeStarLanes(world: World, spaceId: string, lanes: Array<[string, string]>): CommandResult {
  const { cfg } = starMapOf(world, spaceId);
  const gone = new Set(lanes.map((l) => laneKey(l[0], l[1]).join('|')));
  const kept = cfg.lanes.filter((l) => !gone.has(l.join('|')));
  if (kept.length === cfg.lanes.length) throw new Error('Those lanes are no longer there.');
  const n = cfg.lanes.length - kept.length;
  return run(world, n === 1 ? 'Remove a lane' : `Remove ${n} lanes`, (tx) => writeStarSettings(tx, spaceId, { lanes: kept }));
}

// ---------------------------------------------------------------- star groups

function insertStarMember(tx: Tx, groupId: string, starId: string): void {
  const id = `${groupId}|${starId}`;
  if (!tx.world.get('star_group_member', id)) tx.insert('star_group_member', { id, group_id: groupId, star_id: starId });
}

/** Make a group of stars on a map (a sector, an alliance, any set the user wants to handle together). */
export function createStarGroup(world: World, spaceId: string, name: string, options: { color?: string; starIds?: string[]; ring?: boolean; named?: boolean; sector?: boolean } = {}): CommandResult<string> {
  starMapOf(world, spaceId);
  const n = name.trim();
  if (!n) throw new Error('Give the group a name.');
  const mine = world.all('star_group').filter((g) => g.space_id === spaceId);
  if (mine.some((g) => g.name.toLowerCase() === n.toLowerCase())) throw new Error(`There is already a group called "${n}".`);
  const members = options.starIds ?? [];
  for (const id of members) if (world.get('star', id)?.space_id !== spaceId) throw new Error('That star no longer exists.');
  return run(world, members.length ? `Group ${members.length === 1 ? 'a star' : `${members.length} stars`} as "${n}"` : `Create the group "${n}"`, (tx) => {
    const id = newId('sgrp');
    tx.insert('star_group', {
      id, space_id: spaceId, name: n, color: options.color ?? GROUP_COLORS[mine.length % GROUP_COLORS.length], sort_order: mine.reduce((m, g) => Math.max(m, g.sort_order + 1), 0),
      created_seq: world.nextSeq('star_group'), visible: 1, style: JSON.stringify({ ring: options.ring !== false, named: options.named === true, sector: options.sector === true }),
    });
    for (const s of members) insertStarMember(tx, id, s);
    return id;
  });
}

export function updateStarGroup(world: World, id: string, patch: Partial<{ name: string; color: string; visible: boolean; ring: boolean; named: boolean; sector: boolean }>): CommandResult {
  const g = world.get('star_group', id);
  if (!g) throw new Error('That group no longer exists.');
  const name = patch.name?.trim();
  if (patch.name !== undefined && !name) throw new Error('Give the group a name.');
  if (name && world.all('star_group').some((o) => o.id !== id && o.space_id === g.space_id && o.name.toLowerCase() === name.toLowerCase())) throw new Error(`There is already a group called "${name}".`);
  const style = starGroupStyle(g);
  const label = name && name !== g.name ? `Rename the group "${g.name}" to "${name}"` : patch.visible !== undefined ? `${patch.visible ? 'Show' : 'Hide'} the marks of "${g.name}"`
    : patch.sector !== undefined ? (patch.sector ? `Make "${g.name}" a sector` : `Stop "${g.name}" being a sector`) : `Change the group "${g.name}"`;
  return run(world, label, (tx) => {
    tx.update('star_group', {
      ...g, name: name ?? g.name, color: patch.color ?? g.color, visible: patch.visible === undefined ? g.visible : patch.visible ? 1 : 0,
      style: JSON.stringify({ ring: patch.ring ?? style.ring, named: patch.named ?? style.named, sector: patch.sector ?? style.sector }),
    });
  });
}

/** Delete a group. Its stars stay; they only leave the group. */
export function deleteStarGroup(world: World, id: string): CommandResult {
  const g = world.get('star_group', id);
  if (!g) throw new Error('That group no longer exists.');
  return run(world, `Delete the group "${g.name}"`, (tx) => {
    for (const m of world.all('star_group_member').filter((x) => x.group_id === id)) tx.remove('star_group_member', m.id);
    const cfg = starMapSettings(world.get('map_space', g.space_id));
    if (cfg && cfg.depthFor === id) writeStarSettings(tx, g.space_id, { depthFor: 'all' });
    tx.remove('star_group', id);
    pruneLooks(tx, { groups: new Set([id]) });
  });
}

/** Put stars into a group, or take them out of it. */
export function setStarGroupMembers(world: World, groupId: string, starIds: string[], member: boolean): CommandResult {
  const g = world.get('star_group', groupId);
  if (!g) throw new Error('That group no longer exists.');
  for (const id of starIds) if (world.get('star', id)?.space_id !== g.space_id) throw new Error('That star no longer exists.');
  const who = describeStars(world, starIds);
  return run(world, member ? `Add ${who} to "${g.name}"` : `Take ${who} out of "${g.name}"`, (tx) => {
    for (const s of starIds) {
      if (member) insertStarMember(tx, groupId, s);
      else tx.remove('star_group_member', `${groupId}|${s}`);
    }
  });
}

export function createWorld(world: World, name: string, radiusKm: number, basemap: BasemapSource = 'none'): CommandResult<string> {
  if (!(radiusKm > 0)) throw new Error('A world needs a positive radius.');
  return run(world, `Create world "${name}"`, (tx) => createWorldIn(tx, name, radiusKm, basemap));
}

/** Show or hide Earth's geography (Natural Earth) under a world's territories. */
export function setWorldBasemap(world: World, spaceId: string, basemap: BasemapSource): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That world no longer exists.');
  if (isStarMap(space) && basemap !== 'none') throw new Error("A star map cannot show Earth's geography.");
  const label = basemap === 'none' ? `Hide Earth's geography on "${space.name}"` : `Show Earth's geography on "${space.name}"`;
  return run(world, label, (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify({ ...worldSettings(space), basemap }) }); });
}

export function createLayer(world: World, spaceId: string, name: string, kind: LayerKind = 'partition'): CommandResult<string> {
  return run(world, `Create layer "${name}"`, (tx) => {
    const id = newId('layer');
    const order = world.all('layer').filter((l) => l.space_id === spaceId).length;
    tx.insert('layer', { id, space_id: spaceId, kind, name, sort_order: order, visible: 1, style: JSON.stringify({ fillOpacity: 0.6, borderWidth: 1 }), export_pass: name.toLowerCase().replace(/\W+/g, '-') });
    return id;
  });
}

export function updateLayer(world: World, id: string, patch: Partial<{ name: string; visible: number; style: string; sort_order: number }>): CommandResult {
  return run(world, 'Change layer', (tx) => tx.patch('layer', id, patch));
}

/** Whether a layer's territory ends at the coast (on worlds that show Earth's geography). */
export function setLayerClipToLand(world: World, id: string, clip: boolean): CommandResult {
  const layer = world.get('layer', id);
  if (!layer) throw new Error('That layer no longer exists.');
  const style = { ...parseJSON<Record<string, unknown>>(layer.style, {}), clipToLand: clip };
  return run(world, clip ? `End "${layer.name}" at the coast` : `Let "${layer.name}" cover the sea`, (tx) => tx.patch('layer', id, { style: JSON.stringify(style) }));
}

/** How strongly a layer's territory is coloured in (0 to 1) and how wide its border lines are drawn. */
export function setLayerLook(world: World, id: string, patch: { fillOpacity?: number; borderWidth?: number }): CommandResult {
  const layer = world.get('layer', id);
  if (!layer) throw new Error('That layer no longer exists.');
  const style = { ...parseJSON<Record<string, unknown>>(layer.style, {}) };
  if (patch.fillOpacity !== undefined) {
    if (!Number.isFinite(patch.fillOpacity)) throw new Error('That is not a number.');
    style.fillOpacity = Math.round(Math.max(0, Math.min(1, patch.fillOpacity)) * 100) / 100;
  }
  if (patch.borderWidth !== undefined) {
    if (!Number.isFinite(patch.borderWidth)) throw new Error('That is not a number.');
    style.borderWidth = Math.round(Math.max(0.3, Math.min(6, patch.borderWidth)) * 10) / 10;
  }
  return run(world, `Change how "${layer.name}" is drawn`, (tx) => tx.patch('layer', id, { style: JSON.stringify(style) }));
}

// ---------------------------------------------------------------- entities

export function createEntity(world: World, e: { type_id: string; name: string; color?: string; notes?: string }): CommandResult<string> {
  if (!e.name.trim()) throw new Error('Give it a name.');
  return run(world, `Create "${e.name}"`, (tx) => {
    const id = newId('ent');
    tx.insert('entity', { id, type_id: e.type_id, branch_id: MAIN_BRANCH, name: e.name.trim(), color: e.color ?? suggestColor(world), notes: e.notes ?? '', created_seq: world.nextSeq('entity') });
    return id;
  });
}

export function updateEntity(world: World, id: string, patch: Partial<Pick<EntityRow, 'name' | 'color' | 'notes' | 'type_id'>>): CommandResult {
  return run(world, 'Edit entity', (tx) => tx.patch('entity', id, patch));
}

export function deleteEntity(world: World, id: string): CommandResult {
  const name = world.get('entity', id)?.name ?? '';
  return run(world, `Delete "${name}"`, (tx) => {
    // Its border settings, agreements, handles and alliance memberships go with it. What it held
    // stays recorded in history, where History Health flags it.
    for (const layer of world.all('layer')) {
      const b = borderSettings(layer);
      const pairs = Object.keys(b.pairs).filter((k) => k.split('|').includes(id));
      const touched = !!b.powers[id] || pairs.length > 0 || b.handles.some((h) => h.power === id) || b.alliances.some((a) => a.members.includes(id))
        || b.lines.some((l) => l.powers !== 'all' && l.powers.includes(id)) || b.known === id;
      if (!touched) continue;
      delete b.powers[id];
      for (const k of pairs) delete b.pairs[k];
      b.handles = b.handles.filter((h) => h.power !== id);
      b.alliances = b.alliances.map((a) => ({ ...a, members: a.members.filter((m) => m !== id) }));
      b.lines = b.lines.map((l) => (l.powers === 'all' ? l : { ...l, powers: l.powers.filter((m) => m !== id) }));
      if (b.known === id) b.known = null;
      tx.patch('layer', layer.id, { style: styleWithBorders(layer, b) });
    }
    tx.remove('entity', id);
    pruneLooks(tx, { powers: new Set([id]) });
  });
}

// ---------------------------------------------------------------- events

export interface EventInput {
  name: string; type_id?: string; start: Instant; end?: Instant | null; precision?: string; description?: string; precedence?: number;
}

function insertEventIn(tx: Tx, e: EventInput): string {
  if (!e.name.trim()) throw new Error('Give the event a name.');
  if (e.end && compare(e.end, e.start) < 0) throw new Error('An event cannot end before it starts.');
  const id = newId('evt');
  const [sd, sm] = toStore(e.start);
  const end = e.end ? toStore(e.end) : null;
  tx.insert('event', {
    id, type_id: e.type_id ?? 'general', branch_id: MAIN_BRANCH, name: e.name.trim(), start_day: sd, start_ms: sm,
    end_day: end ? end[0] : null, end_ms: end ? end[1] : null, precision: e.precision ?? 'day', precedence: e.precedence ?? 0,
    description: e.description ?? '', fields: '{}', presentation: '{}', created_seq: tx.world.nextSeq('event'), variant_group: null, variant_active: 1,
  });
  return id;
}

/** Create an event; `groups` puts it in those event groups in the same step. */
export function createEvent(world: World, e: EventInput & { groups?: string[] }): CommandResult<string> {
  for (const g of e.groups ?? []) if (!world.get('event_group', g)) throw new Error('That group no longer exists.');
  return run(world, `Create event "${e.name}"`, (tx) => {
    const id = insertEventIn(tx, e);
    for (const g of e.groups ?? []) insertMember(tx, g, id);
    return id;
  });
}

export function updateEvent(world: World, id: string, patch: Partial<EventInput> & { variant_group?: string | null; variant_active?: number }): CommandResult {
  if (id === BASE_EVENT_ID && (patch.start || patch.end)) throw new Error('The base world has no date.');
  return run(world, 'Edit event', (tx) => {
    const ev = world.get('event', id);
    if (!ev) throw new Error('Unknown event');
    const next: EventRow = { ...ev };
    if (patch.name !== undefined) next.name = patch.name;
    if (patch.type_id !== undefined) next.type_id = patch.type_id;
    if (patch.description !== undefined) next.description = patch.description;
    if (patch.precision !== undefined) next.precision = patch.precision;
    if (patch.precedence !== undefined) next.precedence = patch.precedence;
    if (patch.start) [next.start_day, next.start_ms] = toStore(patch.start);
    if (patch.end !== undefined) {
      if (patch.end === null) { next.end_day = null; next.end_ms = null; } else [next.end_day, next.end_ms] = toStore(patch.end);
    }
    if (patch.variant_group !== undefined) next.variant_group = patch.variant_group;
    if (patch.variant_active !== undefined) next.variant_active = patch.variant_active;
    if (next.end_day !== null && (next.end_day < next.start_day || (next.end_day === next.start_day && (next.end_ms ?? 0) < next.start_ms))) {
      throw new Error('An event cannot end before it starts.');
    }
    tx.update('event', next);
  });
}

export function deleteEvent(world: World, id: string): CommandResult {
  if (id === BASE_EVENT_ID) throw new Error('The base world cannot be deleted.');
  const name = world.get('event', id)?.name ?? '';
  return run(world, `Delete event "${name}"`, (tx) => {
    for (const ef of world.all('effect').filter((f) => f.event_id === id)) tx.remove('effect', ef.id);
    for (const m of world.all('event_group_member').filter((g) => g.event_id === id)) tx.remove('event_group_member', m.id);
    tx.remove('event', id);
  });
}

/** Make an alternative version of an event (story planning): the copy becomes the active version. */
export function createVariant(world: World, eventId: string, name: string): CommandResult<string> {
  return run(world, `Create alternative "${name}"`, (tx) => {
    const ev = world.get('event', eventId);
    if (!ev || ev.id === BASE_EVENT_ID) throw new Error('Choose an event first.');
    const group = ev.variant_group ?? newId('alt');
    if (!ev.variant_group) tx.patch('event', ev.id, { variant_group: group, variant_active: 0 });
    for (const other of world.all('event')) if (other.variant_group === group && other.id !== ev.id) tx.patch('event', other.id, { variant_active: 0 });
    if (ev.variant_group) tx.patch('event', ev.id, { variant_active: 0 });
    const id = newId('evt');
    tx.insert('event', { ...ev, id, name, variant_group: group, variant_active: 1, created_seq: world.nextSeq('event') });
    for (const ef of world.all('effect').filter((f) => f.event_id === ev.id)) tx.insert('effect', { ...ef, id: newId('eff'), event_id: id });
    // The alternative belongs to the same groups as the original.
    for (const m of world.all('event_group_member').filter((g) => g.event_id === ev.id)) insertMember(tx, m.group_id, id);
    return id;
  });
}

export function activateVariant(world: World, eventId: string): CommandResult {
  return run(world, 'Switch alternative', (tx) => {
    const ev = world.get('event', eventId);
    if (!ev?.variant_group) throw new Error('This event has no alternatives.');
    for (const other of world.all('event')) if (other.variant_group === ev.variant_group) tx.patch('event', other.id, { variant_active: other.id === eventId ? 1 : 0 });
  });
}

// ---------------------------------------------------------------- event groups
// Events belong to the project; the user groups them (by country, by world, or groups of their own)
// and chooses which groups the timeline shows (DECISIONS D8). An event can be in several groups.

const GROUP_COLORS = ['#4f9bd9', '#e0a458', '#7bc47f', '#d1495b', '#a77dc2', '#5fb7b0', '#c9b458', '#e07a9a'];

function insertMember(tx: Tx, groupId: string, eventId: string): void {
  const id = `${groupId}|${eventId}`;
  if (!tx.world.get('event_group_member', id)) tx.insert('event_group_member', { id, group_id: groupId, event_id: eventId });
}

export function createEventGroup(world: World, name: string, color?: string): CommandResult<string> {
  const n = name.trim();
  if (!n) throw new Error('Give the group a name.');
  if (world.all('event_group').some((g) => g.name.toLowerCase() === n.toLowerCase())) throw new Error(`There is already a group called "${n}".`);
  return run(world, `Create event group "${n}"`, (tx) => {
    const id = newId('grp');
    const count = world.all('event_group').length;
    tx.insert('event_group', { id, name: n, color: color ?? GROUP_COLORS[count % GROUP_COLORS.length], sort_order: count, created_seq: world.nextSeq('event_group') });
    return id;
  });
}

export function updateEventGroup(world: World, id: string, patch: { name?: string; color?: string }): CommandResult {
  const g = world.get('event_group', id);
  if (!g) throw new Error('That group no longer exists.');
  const name = patch.name?.trim();
  if (patch.name !== undefined && !name) throw new Error('Give the group a name.');
  if (name && world.all('event_group').some((o) => o.id !== id && o.name.toLowerCase() === name.toLowerCase())) throw new Error(`There is already a group called "${name}".`);
  return run(world, `Change event group "${g.name}"`, (tx) => { tx.patch('event_group', id, { ...(name ? { name } : {}), ...(patch.color ? { color: patch.color } : {}) }); });
}

/** Delete a group. Its events stay; they only leave the group. */
export function deleteEventGroup(world: World, id: string): CommandResult {
  const g = world.get('event_group', id);
  if (!g) throw new Error('That group no longer exists.');
  return run(world, `Delete event group "${g.name}"`, (tx) => {
    for (const m of world.all('event_group_member').filter((x) => x.group_id === id)) tx.remove('event_group_member', m.id);
    tx.remove('event_group', id);
  });
}

/** Put an event in exactly these groups (taking it out of any others). */
export function setEventGroups(world: World, eventId: string, groupIds: string[]): CommandResult {
  const ev = world.get('event', eventId);
  if (!ev || ev.id === BASE_EVENT_ID) throw new Error('Choose an event first.');
  for (const g of groupIds) if (!world.get('event_group', g)) throw new Error('That group no longer exists.');
  const want = new Set(groupIds);
  return run(world, `Change the groups of "${ev.name}"`, (tx) => {
    for (const m of world.all('event_group_member').filter((x) => x.event_id === eventId)) if (!want.has(m.group_id)) tx.remove('event_group_member', m.id);
    for (const g of want) insertMember(tx, g, eventId);
  });
}

/** The groups an event belongs to, in display order. */
export function groupsOfEvent(world: World, eventId: string): string[] {
  const order = new Map(world.all('event_group').map((g) => [g.id, g.sort_order]));
  return world.all('event_group_member').filter((m) => m.event_id === eventId).map((m) => m.group_id).sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
}

/**
 * Whether an event is shown under a group filter: null shows every event; otherwise the event shows
 * if it is in a chosen group, or if it is in no group and 'ungrouped' is chosen.
 */
export function eventShown(world: World, eventId: string, filter: Set<string> | null): boolean {
  if (!filter) return true;
  const groups = world.all('event_group_member').filter((m) => m.event_id === eventId);
  if (!groups.length) return filter.has(UNGROUPED);
  return groups.some((m) => filter.has(m.group_id));
}
export const UNGROUPED = '__ungrouped';

// ---------------------------------------------------------------- territory

export type EditMode =
  | { kind: 'new'; eventId: string; at?: Instant | null }
  | { kind: 'correct'; t: Instant };

function nextOrdinal(world: World, eventId: string): number {
  return world.all('effect').filter((f) => f.event_id === eventId).reduce((m, f) => Math.max(m, f.ordinal), 0) + 1;
}

function insertAssignEffect(tx: Tx, o: { eventId: string; spaceId: string; layerId: string; faces: number[]; value: string | null; at?: Instant | null; transition?: TransitionSpec | null; intent?: unknown }): string {
  const id = newId('eff');
  const at = o.at ? toStore(o.at) : null;
  tx.insert('effect', {
    id, event_id: o.eventId, ordinal: nextOrdinal(tx.world, o.eventId), kind: 'assign', space_id: o.spaceId, layer_id: o.layerId,
    at_day: at ? at[0] : null, at_ms: at ? at[1] : null,
    transition: o.transition ? JSON.stringify(o.transition) : '',
    intent: JSON.stringify(o.intent ?? { op: 'set', value: o.value }),
    resolution: JSON.stringify({ set: [[o.faces, o.value]] } satisfies Resolution), basis_hash: '',
  });
  return id;
}

/** "Correct this period": change the value from the moment the current one was set, inside that same change. */
function correctPeriod(tx: Tx, engine: Engine, spaceId: string, layerId: string, leaves: Iterable<number>, value: string | null, t: Instant): void {
  const world = tx.world;
  const arr = world.arrangement(spaceId);
  const groups = new Map<string, number[]>();
  for (const leaf of leaves) {
    const a = engine.latest(spaceId, layerId, leaf, t);
    const key = a ? a.effectId : '';
    let l = groups.get(key);
    if (!l) groups.set(key, (l = []));
    l.push(leaf);
  }
  for (const [effectId, faces] of groups) {
    const canon = canonicalFaces(arr, faces);
    if (effectId) {
      const ef = world.get('effect', effectId)!;
      const res = parseJSON<Resolution>(ef.resolution, { set: [] });
      res.set.push([canon, value]);
      tx.patch('effect', effectId, { resolution: JSON.stringify(res) });
    } else {
      // Nothing set it yet: correct the base world.
      const base = world.all('effect').find((f) => f.event_id === BASE_EVENT_ID && f.layer_id === layerId && f.kind === 'assign');
      if (base) {
        const res = parseJSON<Resolution>(base.resolution, { set: [] });
        res.set.push([canon, value]);
        tx.patch('effect', base.id, { resolution: JSON.stringify(res) });
      } else insertAssignEffect(tx, { eventId: BASE_EVENT_ID, spaceId, layerId, faces: canon, value });
    }
  }
}

export interface PaintInput {
  spaceId: string; layerId: string;
  /** Closed ring as unit vectors, interior on the left (counter-clockwise on the map). */
  ring?: Vec3[];
  /** Several rings painted together (e.g. a lasso split where it crossed itself). */
  rings?: Vec3[][];
  value: string | null;
  snap: number;
  mode: EditMode;
  transition?: TransitionSpec | null;
}

/** Give an area to an owner (or clear it). The area's outline permanently cuts the parcel map. */
export function paintTerritory(world: World, engine: Engine, p: PaintInput): CommandResult<{ faces: number[] }> {
  const who = p.value ? world.get('entity', p.value)?.name ?? 'someone' : 'nobody';
  return run(world, p.mode.kind === 'new' ? `Give territory to ${who}` : `Correct territory to ${who}`, (tx) => {
    const faces: number[] = [];
    paintInside(tx, engine, p, faces);
    return { faces };
  });
}

/** Refuse territory edits that would refer to the wrong map, a missing layer, event or owner. */
function checkTarget(world: World, o: { spaceId: string; layerId: string; value?: string | null; mode?: EditMode; eventId?: string }): void {
  const layer = world.get('layer', o.layerId);
  if (!world.get('map_space', o.spaceId)) throw new Error('That world no longer exists.');
  if (!layer) throw new Error('That layer no longer exists.');
  if (layer.space_id !== o.spaceId) throw new Error(`The layer "${layer.name}" belongs to another world.`);
  if (layer.kind !== 'partition') throw new Error(`The layer "${layer.name}" does not hold territory.`);
  if (o.value && !world.get('entity', o.value)) throw new Error('That owner no longer exists.');
  const eventId = o.eventId ?? (o.mode?.kind === 'new' ? o.mode.eventId : undefined);
  if (eventId && !world.get('event', eventId)) throw new Error('That event no longer exists.');
}

function paintInside(tx: Tx, engine: Engine, p: PaintInput, out: number[] = []): string {
  const world = tx.world;
  checkTarget(world, p);
  const rings = p.rings ?? (p.ring ? [p.ring] : []);
  if (rings.length === 0) throw new Error('Nothing to paint.');
  // Collect each ring's inside right after inserting it: a later ring may split earlier borders,
  // and pieces of split parcels are covered through their parent (children inherit).
  const insideAll = new Set<number>();
  const full = 4 * Math.PI;
  let leftOut: Error | null = null;
  for (const r of rings) {
    let faces: Set<number>;
    try {
      faces = tx.kernel(p.spaceId, (arr) => {
        const path = arr.insertPath(r, { closed: true, snap: p.snap });
        // The parcels the outline goes round. An outline fitted to borders that are already there
        // often touches itself; counting how many times it goes round each parcel still tells inside
        // from outside, and an outline too folded to tell is refused there.
        const enclosed = arr.enclosedBy(path);
        if (enclosed.area < 1e-15 || enclosed.area > full - 1e-15) throw new TooSmallError('This outline encloses no area (it may be too thin at this zoom level). Draw it a little wider.');
        // Safety check: the parcels about to change must add up to the area the outline encloses,
        // worked out separately from the outline's own points. If they do not, the parcel map and
        // the outline disagree, and painting could change far more than was drawn. Refusing undoes
        // the geometry too.
        let gap = (enclosed.signed - arr.pathLeftArea(path)) % full;
        if (gap > full / 2) gap -= full; else if (gap < -full / 2) gap += full;
        if (Math.abs(gap) > 1e-9 + 1e-6 * enclosed.area) throw new Error('This outline crosses or folds back on itself. Draw it as separate shapes.');
        return enclosed.faces;
      });
    } catch (e) {
      // A stroke that crossed itself arrives as several loops, and one of them can be too small to
      // hold anything at this zoom. Leave that loop out (its geometry is undone) and paint the rest.
      if (rings.length > 1 && e instanceof TooSmallError) { leftOut = e; continue; }
      throw e;
    }
    for (const f of faces) insideAll.add(f);
  }
  if (insideAll.size === 0 && leftOut) throw leftOut;
  const arr = world.arrangement(p.spaceId);
  const inside = [...leafDescendants(arr, insideAll)];
  if (p.mode.kind === 'new') {
    insertAssignEffect(tx, { eventId: p.mode.eventId, spaceId: p.spaceId, layerId: p.layerId, faces: canonicalFaces(arr, inside), value: p.value, at: p.mode.at ?? null, transition: p.transition ?? null, intent: { op: 'paint', value: p.value } });
  } else {
    correctPeriod(tx, engine, p.spaceId, p.layerId, inside, p.value, p.mode.t);
  }
  out.push(...inside);
  return 'paint';
}

/** Create an event and give it a territorial change, as one undoable step. */
export function paintWithNewEvent(world: World, engine: Engine, e: EventInput, p: Omit<PaintInput, 'mode'>): CommandResult<{ eventId: string }> {
  const painted = { label: '' };
  const r = run(world, `Create event "${e.name}"`, (tx) => {
    const eventId = insertEventIn(tx, e);
    const inner = paintInside(tx, engine, { ...p, mode: { kind: 'new', eventId } });
    painted.label = inner;
    return { eventId };
  });
  return r;
}

/** Give a set of existing parcels to an owner (used by the region picker and fill tool). */
export function assignFaces(world: World, engine: Engine, o: { spaceId: string; layerId: string; leaves: number[]; value: string | null; mode: EditMode; transition?: TransitionSpec | null }): CommandResult {
  const who = o.value ? world.get('entity', o.value)?.name ?? 'someone' : 'nobody';
  return run(world, `Give territory to ${who}`, (tx) => {
    checkTarget(world, o);
    const arr = world.arrangement(o.spaceId);
    if (o.mode.kind === 'new') insertAssignEffect(tx, { eventId: o.mode.eventId, spaceId: o.spaceId, layerId: o.layerId, faces: canonicalFaces(arr, o.leaves), value: o.value, at: o.mode.at ?? null, transition: o.transition ?? null });
    else correctPeriod(tx, engine, o.spaceId, o.layerId, o.leaves, o.value, o.mode.t);
  });
}

/** Intention-bearing change: everything `from` holds just before the event goes to `to`. */
export function annex(world: World, engine: Engine, o: { spaceId: string; layerId: string; eventId: string; from: string; to: string; at?: Instant | null; transition?: TransitionSpec | null }): CommandResult<string> {
  const a = world.get('entity', o.from)?.name ?? '?', b = world.get('entity', o.to)?.name ?? '?';
  return run(world, `${b} annexes ${a}`, (tx) => {
    checkTarget(world, { spaceId: o.spaceId, layerId: o.layerId, value: o.to, eventId: o.eventId });
    if (!world.get('entity', o.from)) throw new Error('That owner no longer exists.');
    const id = newId('eff');
    const at = o.at ? toStore(o.at) : null;
    const row: EffectRow = {
      id, event_id: o.eventId, ordinal: nextOrdinal(world, o.eventId), kind: 'annex', space_id: o.spaceId, layer_id: o.layerId,
      at_day: at ? at[0] : null, at_ms: at ? at[1] : null, transition: o.transition ? JSON.stringify(o.transition) : '',
      intent: JSON.stringify({ op: 'annex', from: o.from, to: o.to } satisfies AnnexIntent), resolution: JSON.stringify({ set: [] }), basis_hash: '',
    };
    tx.insert('effect', row);
    const basis = engine.basisFor(row, o.from);
    tx.patch('effect', id, { resolution: JSON.stringify({ set: [[basis, o.to]] }), basis_hash: hashFaces(basis) });
    return id;
  });
}

/** History Health: accept a stale intention as stored. */
export function keepAsStored(world: World, engine: Engine, effectId: string): CommandResult {
  return run(world, 'Keep change as stored', (tx) => {
    const ef = world.get('effect', effectId);
    const intent = ef ? parseJSON<AnnexIntent | null>(ef.intent, null) : null;
    if (!ef || !intent) throw new Error('Nothing to keep.');
    tx.patch('effect', effectId, { basis_hash: hashFaces(engine.basisFor(ef, intent.from)) });
  });
}

/** History Health: work the intention out again from history as it now stands. */
export function reapplyIntent(world: World, engine: Engine, effectId: string): CommandResult {
  return run(world, 'Re-apply intention', (tx) => {
    const ef = world.get('effect', effectId);
    const intent = ef ? parseJSON<AnnexIntent | null>(ef.intent, null) : null;
    if (!ef || !intent) throw new Error('Nothing to re-apply.');
    const basis = engine.basisFor(ef, intent.from);
    tx.patch('effect', effectId, { resolution: JSON.stringify({ set: [[basis, intent.to]] }), basis_hash: hashFaces(basis) });
  });
}

export function deleteEffect(world: World, effectId: string): CommandResult {
  return run(world, 'Remove change', (tx) => tx.remove('effect', effectId));
}

export function setEffectTransition(world: World, effectId: string, spec: TransitionSpec | null): CommandResult {
  return run(world, 'Change transition', (tx) => tx.patch('effect', effectId, { transition: spec ? JSON.stringify(spec) : '' }));
}

// ---------------------------------------------------------------- star claims
// On a star map a power's territory is worked out from the stars it holds (see star-borders/). Who
// holds a star is history: a claim effect in an event, read by the temporal engine like any other
// change. A star can also be occupied by a second power, disputed with one, or lie in a power's
// sphere of influence.

/**
 * How a claim is dated. 'new' puts it in an event; 'correct' changes what is true on a date, back to
 * when that was last set; 'auto' records a change on a date, in an event made for that date's border
 * changes (found again and reused for every further change on the same date).
 */
export type ClaimMode = EditMode | { kind: 'auto'; t: Instant };

export interface ClaimInput {
  spaceId: string; layerId: string; starIds: string[];
  /** What is being set: who owns the stars (the default), who occupies them, who disputes them, or whose sphere of influence they lie in. */
  slot?: ClaimSlot;
  /** The power, or null for nobody (release the stars, end the occupation or dispute, leave the sphere). */
  value: string | null;
  mode: ClaimMode;
}

const AUTO_CLAIM_FIELDS = '{"auto":"claims"}';

function starNames(world: World, ids: string[]): string {
  if (ids.length === 1) return world.get('star', ids[0])?.name ?? 'a star';
  return `${ids.length} stars`;
}

function claimLabel(world: World, ids: string[], slot: ClaimSlot, value: string | null): string {
  const stars = starNames(world, ids), who = value ? world.get('entity', value)?.name ?? 'someone' : '';
  if (slot === 'owner') return value ? `Give ${stars} to ${who}` : `Release ${stars}`;
  if (slot === 'occupier') return value ? `${who} occupies ${stars}` : `End the occupation of ${stars}`;
  if (slot === 'rival') return value ? `${who} disputes ${stars}` : `End the dispute over ${stars}`;
  return value ? `Put ${stars} in the sphere of influence of ${who}` : `Take ${stars} out of every sphere of influence`;
}

function appendClaims(tx: Tx, effectId: string, entries: ClaimResolution['stars']): void {
  const ef = tx.world.get('effect', effectId)!;
  const res = parseJSON<Partial<ClaimResolution>>(ef.resolution, {});
  const stars = Array.isArray(res.stars) ? res.stars : [];
  tx.patch('effect', effectId, { resolution: JSON.stringify({ ...res, stars: [...stars, ...entries] } satisfies ClaimResolution) });
}

function insertClaimEffect(tx: Tx, o: { eventId: string; spaceId: string; layerId: string; at: Instant | null; entries: ClaimResolution['stars']; reach?: ClaimResolution['reach'] }): string {
  const id = newId('eff');
  const at = o.at ? toStore(o.at) : null;
  tx.insert('effect', {
    id, event_id: o.eventId, ordinal: nextOrdinal(tx.world, o.eventId), kind: 'claim', space_id: o.spaceId, layer_id: o.layerId,
    at_day: at ? at[0] : null, at_ms: at ? at[1] : null, transition: '', intent: JSON.stringify({ op: 'claim' }),
    resolution: JSON.stringify((o.reach?.length ? { stars: o.entries, reach: o.reach } : { stars: o.entries }) satisfies ClaimResolution), basis_hash: '',
  });
  return id;
}

/** The event that holds the border changes made on one date without naming an event (made on first use). */
function autoClaimEvent(tx: Tx, t: Instant): string {
  const [day, ms] = toStore(t);
  const found = tx.world.all('event').find((e) => e.fields === AUTO_CLAIM_FIELDS && e.start_day === day && e.start_ms === ms && e.end_day === null && (!e.variant_group || e.variant_active === 1));
  if (found) return found.id;
  const id = insertEventIn(tx, { name: `Border changes, ${gregorian.format(t, t.ms ? 'minute' : 'day')}`, start: t });
  tx.patch('event', id, { fields: AUTO_CLAIM_FIELDS });
  return id;
}

/**
 * Change who holds stars: their owner, or who occupies or disputes them, or whose sphere they lie in.
 * Stars that already are as asked are left alone; the result says how many changed. Giving a star
 * a new owner (or none) also ends any occupation or dispute recorded on it.
 */
export function claimStars(world: World, engine: Engine, o: ClaimInput): CommandResult<{ changed: string[]; eventId: string | null }> {
  const slot = o.slot ?? 'owner';
  if (!CLAIM_SLOTS.includes(slot)) throw new Error('That is not a way to hold a star.');
  checkTarget(world, { spaceId: o.spaceId, layerId: o.layerId, value: o.value, mode: o.mode.kind === 'auto' ? undefined : o.mode });
  if (!starMapSettings(world.get('map_space', o.spaceId))) throw new Error('Stars can only be held on a star map.');
  const who = o.value ? world.get('entity', o.value)! : null;
  if (who && !isPower(who)) throw new Error(`"${who.name}" cannot hold stars. Only countries and factions can.`);
  const ids = [...new Set(o.starIds)];
  if (!ids.length) throw new Error('Choose at least one star.');
  for (const id of ids) if (world.get('star', id)?.space_id !== o.spaceId) throw new Error('That star no longer exists.');
  const layer = world.get('layer', o.layerId)!;
  const borders = borderSettings(layer);
  if (who && borders.powers[who.id]?.locked) throw new Error(`"${who.name}" is locked. Unlock it in the list of powers to change what it holds.`);
  // The moment the change takes hold, for telling what is true just now.
  const mode = o.mode;
  const t = mode.kind === 'correct' || mode.kind === 'auto' ? mode.t : mode.at ?? effectTime({ at_day: null, at_ms: null } as EffectRow, world.get('event', mode.eventId)!);
  const state = engine.claimState(o.layerId, t).stars;
  let lockedOwner: EntityRow | null = null, needsOwner = 0, own = 0;
  const change = ids.filter((id) => {
    const now = state.get(id);
    if ((now?.[slot] ?? null) === o.value) return false;
    const owner = now?.owner ?? null;
    if (slot === 'owner' && owner && borders.powers[owner]?.locked) { lockedOwner = world.get('entity', owner) ?? null; return false; }
    if ((slot === 'occupier' || slot === 'rival') && o.value) {
      if (!owner) { needsOwner++; return false; }
      if (owner === o.value) { own++; return false; }
    }
    if (slot === 'sphere' && o.value && owner === o.value) { own++; return false; }
    return true;
  });
  if (!change.length) {
    if (lockedOwner) throw new Error(`"${(lockedOwner as EntityRow).name}" is locked. Unlock it in the list of powers to change what it holds.`);
    if (needsOwner) throw new Error(ids.length === 1 ? 'Nobody holds this star yet. Give it to a power first.' : 'Nobody holds these stars yet. Give them to a power first.');
    if (own) throw new Error(`${who!.name} already holds ${ids.length === 1 ? 'this star' : 'these stars'}.`);
  }
  return run(world, claimLabel(world, change.length ? change : ids, slot, o.value), (tx) => {
    if (!change.length) return { changed: [], eventId: null };
    const entries = (starIds: string[]): ClaimResolution['stars'] => {
      const out: ClaimResolution['stars'] = [[starIds, slot, o.value]];
      if (slot === 'owner') {
        // A new owner (or none) ends an occupation or a dispute.
        for (const extra of ['occupier', 'rival'] as const) {
          const set = starIds.filter((id) => !!state.get(id)?.[extra] || !!engine.claimLatest(o.layerId, id, extra, t)?.value);
          if (set.length) out.push([set, extra, null]);
        }
      }
      return out;
    };
    if (mode.kind === 'correct') {
      // Change it from the moment the present state was set, inside the change that set it.
      const groups = new Map<string, string[]>();
      for (const id of change) {
        const key = engine.claimLatest(o.layerId, id, slot, t)?.effectId ?? '';
        const l = groups.get(key);
        if (l) l.push(id); else groups.set(key, [id]);
      }
      for (const [effectId, starIds] of groups) {
        if (effectId && world.get('effect', effectId)) { appendClaims(tx, effectId, entries(starIds)); continue; }
        const base = world.all('effect').find((f) => f.event_id === BASE_EVENT_ID && f.layer_id === o.layerId && f.kind === 'claim');
        if (base) appendClaims(tx, base.id, entries(starIds));
        else insertClaimEffect(tx, { eventId: BASE_EVENT_ID, spaceId: o.spaceId, layerId: o.layerId, at: null, entries: entries(starIds) });
      }
      return { changed: change, eventId: null };
    }
    const eventId = mode.kind === 'auto' ? autoClaimEvent(tx, mode.t) : mode.eventId;
    const at = mode.kind === 'auto' ? null : mode.at ?? null;
    const stored = at ? toStore(at) : null;
    const same = world.all('effect').find((f) => f.event_id === eventId && f.kind === 'claim' && f.layer_id === o.layerId && f.at_day === (stored ? stored[0] : null) && f.at_ms === (stored ? stored[1] : null));
    if (same) appendClaims(tx, same.id, entries(change));
    else insertClaimEffect(tx, { eventId, spaceId: o.spaceId, layerId: o.layerId, at, entries: entries(change) });
    return { changed: change, eventId };
  });
}

// ---------------------------------------------------------------- changes of border written by a tool
// A wave, a front, a retreat, a cession, a split, a merger or a change of reach is worked out as a
// plan first (star-borders/plan.ts) and looked at on the map. Accepting it writes one event: every
// star's change on its own date inside it, and the recipe kept with it so the tool can be run again.

/** Accept a plan as one event. `replaces`: the event a re-run stands in for (its changes on this layer are rewritten, its name and look kept). */
export function applyPlan(world: World, spaceId: string, plan: ChangePlan, replaces: string | null = null): CommandResult<{ eventId: string; powerId: string | null }> {
  if (plan.problem) throw new Error(plan.problem);
  const layer = world.get('layer', plan.recipe.layerId);
  if (!layer || layer.space_id !== spaceId || layer.kind !== 'partition' || !starMapSettings(world.get('map_space', spaceId))) throw new Error('This only works on a territory layer of a star map.');
  const old = replaces ? world.get('event', replaces) : null;
  if (replaces && (!old || old.id === BASE_EVENT_ID)) throw new Error('The event to run again no longer exists.');
  for (const s of plan.steps) {
    if (s.value && s.value !== NEW_POWER && !isPower(world.get('entity', s.value))) throw new Error('A power in this plan no longer exists.');
    for (const id of s.stars) if (world.get('star', id)?.space_id !== spaceId) throw new Error('A star in this plan no longer exists.');
  }
  if (plan.steps.some((s) => s.value === NEW_POWER) && !plan.newPower) throw new Error('The plan names a new power but does not say what to call it.');
  return run(world, plan.name, (tx) => {
    let powerId: string | null = null;
    if (plan.newPower) {
      powerId = newId('ent');
      tx.insert('entity', { id: powerId, type_id: 'polity', branch_id: MAIN_BRANCH, name: plan.newPower.name.trim(), color: plan.newPower.color || suggestColor(world), notes: '', created_seq: world.nextSeq('entity') });
    }
    // Once made, the new power is an ordinary one: a re-run of the recipe finds it by its id.
    const recipe = plan.recipe.kind === 'split' && powerId ? { ...plan.recipe, into: powerId } : plan.recipe;
    const fields = JSON.stringify({ gen: recipe });
    let eventId: string;
    if (old) {
      eventId = old.id;
      for (const ef of world.all('effect').filter((f) => f.event_id === old.id && f.kind === 'claim' && f.layer_id === layer.id)) tx.remove('effect', ef.id);
      const [sd, sm] = toStore(plan.start), end = plan.end ? toStore(plan.end) : null;
      tx.update('event', { ...old, start_day: sd, start_ms: sm, end_day: end ? end[0] : null, end_ms: end ? end[1] : null, fields });
    } else {
      eventId = insertEventIn(tx, { name: plan.name, type_id: plan.type, start: plan.start, end: plan.end });
      tx.patch('event', eventId, { fields, presentation: JSON.stringify(Object.keys(plan.look).length ? { change: plan.look } : {}) });
    }
    const dated = new Map<string, { at: Instant; entries: ClaimResolution['stars']; reach: NonNullable<ClaimResolution['reach']> }>();
    const on = (at: Instant) => {
      const key = `${at.day}:${at.ms}`;
      let g = dated.get(key);
      if (!g) dated.set(key, (g = { at, entries: [], reach: [] }));
      return g;
    };
    for (const s of plan.steps) on(s.at).entries.push([s.stars, s.slot, s.value === NEW_POWER ? powerId : s.value]);
    for (const r of plan.reach) on(r.at).reach.push([r.power, r.reach]);
    for (const g of [...dated.values()].sort((a, b) => compare(a.at, b.at))) {
      insertClaimEffect(tx, { eventId, spaceId, layerId: layer.id, at: compare(g.at, plan.start) === 0 ? null : g.at, entries: g.entries, reach: g.reach });
    }
    return { eventId, powerId };
  });
}

/** Move the date on which one star changes inside an event (a star of a wave or a front, say), keeping everything else as written. */
export function moveClaimDate(world: World, o: { eventId: string; layerId: string; starId: string; from: Instant; to: Instant }): CommandResult {
  const ev = world.get('event', o.eventId);
  if (!ev || ev.id === BASE_EVENT_ID) throw new Error('That event no longer exists.');
  const start = fromStore(ev.start_day, ev.start_ms);
  if (compare(o.to, start) < 0) throw new Error('A change cannot come before its event starts. Move the start of the event first.');
  if (compare(o.to, o.from) === 0) return run(world, 'Change the date', () => undefined);
  const name = world.get('star', o.starId)?.name ?? 'a star';
  return run(world, `Change the date ${name} changes hands`, (tx) => {
    const moved: ClaimResolution['stars'] = [];
    let spaceId = '';
    for (const ef of world.all('effect').filter((f) => f.event_id === ev.id && f.kind === 'claim' && f.layer_id === o.layerId)) {
      if (compare(effectTime(ef, ev), o.from) !== 0) continue;
      spaceId = ef.space_id ?? '';
      const res = parseJSON<Partial<ClaimResolution>>(ef.resolution, {});
      const keep: ClaimResolution['stars'] = [];
      for (const [stars, slot, value] of Array.isArray(res.stars) ? res.stars : []) {
        if (!stars.includes(o.starId)) { keep.push([stars, slot, value]); continue; }
        moved.push([[o.starId], slot, value]);
        const rest = stars.filter((id) => id !== o.starId);
        if (rest.length) keep.push([rest, slot, value]);
      }
      if (!keep.length && !res.reach?.length) tx.remove('effect', ef.id);
      else tx.patch('effect', ef.id, { resolution: JSON.stringify({ ...res, stars: keep }) });
    }
    if (!moved.length) throw new Error('That star does not change on that date in this event.');
    const stored = toStore(o.to), atStart = compare(o.to, start) === 0;
    const same = world.all('effect').find((f) => f.event_id === ev.id && f.kind === 'claim' && f.layer_id === o.layerId && compare(effectTime(f, ev), o.to) === 0);
    if (same) appendClaims(tx, same.id, moved);
    else insertClaimEffect(tx, { eventId: ev.id, spaceId, layerId: o.layerId, at: atStart ? null : o.to, entries: moved });
    // The event grows to hold a change moved past its end.
    const end = ev.end_day !== null && ev.end_ms !== null ? fromStore(ev.end_day, ev.end_ms) : start;
    if (compare(o.to, end) > 0) tx.patch('event', ev.id, { end_day: stored[0], end_ms: stored[1] });
  });
}

/** How an event's own border changes look. A value given as null goes back to following the map's. */
export function setEventChangeLook(world: World, eventId: string, patch: { [K in keyof EventChangeLook]?: EventChangeLook[K] | null }): CommandResult {
  const ev = world.get('event', eventId);
  if (!ev) throw new Error('That event no longer exists.');
  if (patch.style && !CHANGE_STYLES.includes(patch.style)) throw new Error('That is not a way a change can look.');
  if (patch.ease && !CHANGE_EASES.includes(patch.ease)) throw new Error('That is not a way a change can move.');
  if (patch.days !== undefined && patch.days !== null && !(Number.isFinite(patch.days) && patch.days >= 0)) throw new Error('That is not a length of time.');
  return run(world, 'Change how the change looks', (tx) => {
    const all = parseJSON<Record<string, unknown>>(ev.presentation, {});
    const look: Record<string, unknown> = { ...parseChangeLook(all.change) };
    for (const [k, v] of Object.entries(patch)) { if (v === null) delete look[k]; else if (v !== undefined) look[k] = k === 'days' ? Math.min(MAX_CHANGE_DAYS, v as number) : v; }
    const next = { ...all };
    if (Object.keys(look).length) next.change = look; else delete next.change;
    tx.patch('event', eventId, { presentation: JSON.stringify(next) });
  });
}

// ---------------------------------------------------------------- how borders are shaped
// Reach, roundness and the rest are rules for drawing, kept with the layer (star-borders/settings.ts).
// They are not history: they apply on every date.

function bordersOf(world: World, layerId: string): { layer: LayerRow; b: BorderSettings } {
  const layer = world.get('layer', layerId);
  if (!layer) throw new Error('That layer no longer exists.');
  if (layer.kind !== 'partition' || !starMapSettings(world.get('map_space', layer.space_id))) throw new Error('Only a territory layer of a star map has generated borders.');
  return { layer, b: borderSettings(layer) };
}

function changeBorders<T>(world: World, layerId: string, label: string, fn: (b: BorderSettings) => T): CommandResult<T> {
  const { layer, b } = bordersOf(world, layerId);
  return run(world, label, (tx) => {
    const result = fn(b);
    const style = styleWithBorders(layer, b);
    if (style !== layer.style) tx.patch('layer', layer.id, { style });
    return result;
  });
}

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const SHAPE_KEYS = ['reach', 'roundness', 'bridging', 'strength', 'tidy'] as const;
const SHAPE_WORDS: Record<keyof PowerShape | 'sphere' | 'known' | 'gap', string> = {
  reach: 'reach', roundness: 'roundness', bridging: 'bridging', strength: 'strength', tidy: 'tidying', sphere: 'sphere of influence', known: 'known space', gap: 'gap',
};

export interface MapBorderPatch extends Partial<PowerShape> { on?: boolean; gap?: number; rings?: boolean; names?: boolean; rankReach?: [number, number, number]; known?: string | null; change?: Partial<ChangeLook> }

/** Change the values every power starts from, and the map-wide switches. */
export function setMapBorders(world: World, layerId: string, patch: MapBorderPatch, label?: string): CommandResult {
  const keys = Object.keys(patch) as Array<keyof MapBorderPatch>;
  const auto = patch.on !== undefined ? (patch.on ? 'Work borders out from held stars' : 'Stop working borders out from held stars')
    : patch.change ? 'Change how border changes look'
    : keys.length === 1 && keys[0] in SHAPE_WORDS ? `Change the ${SHAPE_WORDS[keys[0] as keyof typeof SHAPE_WORDS]} of every power` : 'Change how borders are drawn';
  return changeBorders(world, layerId, label ?? auto, (b) => {
    for (const k of SHAPE_KEYS) { const v = patch[k]; if (v !== undefined) { if (!finite(v)) throw new Error('That is not a number.'); b.defaults = { ...b.defaults, [k]: clampTo(k, v) }; } }
    if (patch.gap !== undefined) { if (!finite(patch.gap)) throw new Error('That is not a number.'); b.gap = clampTo('gap', patch.gap); }
    if (patch.on !== undefined) b.on = patch.on;
    if (patch.rings !== undefined) b.rings = patch.rings;
    if (patch.names !== undefined) b.names = patch.names;
    if (patch.rankReach) { if (patch.rankReach.length !== 3 || !patch.rankReach.every(finite)) throw new Error('That is not a number.'); b.rankReach = patch.rankReach.map((v) => clampTo('rankReach', v)) as [number, number, number]; }
    if (patch.known !== undefined) {
      if (patch.known && patch.known !== 'all' && !isPower(world.get('entity', patch.known))) throw new Error('That power no longer exists.');
      b.known = patch.known;
    }
    if (patch.change) {
      const c = patch.change;
      if (c.style !== undefined && !CHANGE_STYLES.includes(c.style)) throw new Error('That is not a way a change can look.');
      if (c.ease !== undefined && !CHANGE_EASES.includes(c.ease)) throw new Error('That is not a way a change can move.');
      if (c.days !== undefined && !(finite(c.days) && c.days >= 0)) throw new Error('That is not a length of time.');
      b.change = { style: c.style ?? b.change.style, days: c.days !== undefined ? Math.min(MAX_CHANGE_DAYS, c.days) : b.change.days, ease: c.ease ?? b.change.ease };
    }
  });
}

/** A power's own border values. A value given as null goes back to following the map's value. */
export type PowerBorderPatch = { [K in keyof PowerBorder]?: PowerBorder[K] | null };

export function setPowerBorder(world: World, layerId: string, powerId: string, patch: PowerBorderPatch, label?: string): CommandResult {
  const e = world.get('entity', powerId);
  if (!isPower(e)) throw new Error('That power no longer exists.');
  const keys = Object.keys(patch) as Array<keyof PowerBorder>;
  const auto = patch.hidden !== undefined && patch.hidden !== null ? `${patch.hidden ? 'Hide' : 'Show'} the territory of ${e!.name}`
    : patch.locked !== undefined && patch.locked !== null ? `${patch.locked ? 'Lock' : 'Unlock'} ${e!.name}`
    : keys.length === 1 && keys[0] in SHAPE_WORDS ? `Change the ${SHAPE_WORDS[keys[0] as keyof typeof SHAPE_WORDS]} of ${e!.name}` : `Change the border of ${e!.name}`;
  return changeBorders(world, layerId, label ?? auto, (b) => {
    const p: PowerBorder = { ...b.powers[powerId] };
    for (const k of [...SHAPE_KEYS, 'sphere', 'known'] as const) {
      const v = patch[k];
      if (v === undefined) continue;
      if (v === null) { delete p[k]; continue; }
      if (!finite(v)) throw new Error('That is not a number.');
      p[k] = clampTo(k, v);
      if ((k === 'sphere' || k === 'known') && p[k] === 0) delete p[k];
    }
    for (const k of ['hidden', 'locked'] as const) {
      const v = patch[k];
      if (v === undefined) continue;
      if (v) p[k] = true; else delete p[k];
    }
    if (Object.keys(p).length) b.powers[powerId] = p; else delete b.powers[powerId];
  });
}

/** Stars' own reach and strength, where they should differ from their holder's (null: follow the holder again). */
export function setStarBorder(world: World, layerId: string, starIds: string[], patch: { reach?: number | null; strength?: number | null }): CommandResult {
  const { layer } = bordersOf(world, layerId);
  if (!starIds.length) throw new Error('Choose at least one star.');
  for (const id of starIds) if (world.get('star', id)?.space_id !== layer.space_id) throw new Error('That star no longer exists.');
  const what = patch.reach !== undefined && patch.strength === undefined ? 'reach' : patch.strength !== undefined && patch.reach === undefined ? 'strength' : 'reach and strength';
  return changeBorders(world, layerId, `Change the ${what} of ${starNames(world, starIds)}`, (b) => {
    for (const id of starIds) {
      const s = { ...b.stars[id] };
      for (const k of ['reach', 'strength'] as const) {
        const v = patch[k];
        if (v === undefined) continue;
        if (v === null) { delete s[k]; continue; }
        if (!finite(v)) throw new Error('That is not a number.');
        s[k] = clampTo(k, v);
      }
      if (Object.keys(s).length) b.stars[id] = s; else delete b.stars[id];
    }
  });
}

/** What two powers keep between them: an empty strip (null: the map's value), shown as a named neutral zone or not. */
export function setPairBorder(world: World, layerId: string, a: string, c: string, patch: { gap?: number | null; neutral?: boolean; name?: string }): CommandResult {
  const ea = world.get('entity', a), ec = world.get('entity', c);
  if (!isPower(ea) || !isPower(ec) || a === c) throw new Error('Choose two different powers.');
  return changeBorders(world, layerId, `Change the border between ${ea!.name} and ${ec!.name}`, (b) => {
    const key = pairKey(a, c);
    const p = { ...b.pairs[key] };
    if (patch.gap !== undefined) {
      if (patch.gap === null) delete p.gap;
      else { if (!finite(patch.gap)) throw new Error('That is not a number.'); p.gap = clampTo('gap', patch.gap); }
    }
    if (patch.neutral !== undefined) { if (patch.neutral) p.neutral = true; else delete p.neutral; }
    if (patch.name !== undefined) { if (patch.name.trim()) p.name = patch.name.trim(); else delete p.name; }
    if (Object.keys(p).length) b.pairs[key] = p; else delete b.pairs[key];
  });
}

function checkPlace(world: World, spaceId: string, x: number, y: number): void {
  const { cfg } = starMapOf(world, spaceId);
  if (!finite(x) || !finite(y)) throw new Error('That is not a place on the map.');
  if (Math.hypot(x, y) > cfg.radiusLy * 1.5 + 1e-6) throw new Error('That is too far outside the map.');
}

const dates = (d: { from?: StoredInstant; until?: StoredInstant }): { from: StoredInstant; until: StoredInstant } => {
  const from = d.from ?? null, until = d.until ?? null;
  if (from && until && compare(fromStore(until[0], until[1]), fromStore(from[0], from[1])) <= 0) throw new Error('It cannot end before it starts.');
  return { from, until };
};

/** Add a handle: a point in empty space that pulls a power's border out to it, or pushes borders away. */
export function addHandle(world: World, layerId: string, h: { x: number; y: number; power: string | null; kind?: 'pull' | 'push'; radius?: number }): CommandResult<string> {
  const { layer } = bordersOf(world, layerId);
  checkPlace(world, layer.space_id, h.x, h.y);
  const kind = h.kind ?? 'pull';
  const e = h.power ? world.get('entity', h.power) : null;
  if (h.power && !isPower(e)) throw new Error('That power no longer exists.');
  if (kind === 'pull' && !e) throw new Error('Choose the power whose border the handle pulls.');
  return changeBorders(world, layerId, kind === 'pull' ? `Add a handle that pulls the border of ${e!.name}` : `Add a handle that pushes ${e ? `the border of ${e.name}` : 'every border'} away`, (b) => {
    const id = newId('hnd');
    b.handles.push({ id, x: h.x, y: h.y, power: h.power, kind, radius: clampTo('radius', h.radius ?? 3), from: null, until: null });
    return id;
  });
}

export function updateHandle(world: World, layerId: string, id: string, patch: Partial<Omit<Handle, 'id'>>, label?: string): CommandResult {
  const { layer, b } = bordersOf(world, layerId);
  const h = b.handles.find((x) => x.id === id);
  if (!h) throw new Error('That handle no longer exists.');
  const next: Handle = { ...h, ...patch, id };
  checkPlace(world, layer.space_id, next.x, next.y);
  if (next.power && !isPower(world.get('entity', next.power))) throw new Error('That power no longer exists.');
  if (next.kind === 'pull' && !next.power) throw new Error('Choose the power whose border the handle pulls.');
  if (!finite(next.radius)) throw new Error('That is not a number.');
  next.radius = clampTo('radius', next.radius);
  Object.assign(next, dates(next));
  const moved = patch.x !== undefined || patch.y !== undefined;
  return changeBorders(world, layerId, label ?? (moved ? 'Move a handle' : 'Change a handle'), (bb) => { bb.handles = bb.handles.map((x) => (x.id === id ? next : x)); });
}

export function deleteHandle(world: World, layerId: string, id: string): CommandResult {
  const { b } = bordersOf(world, layerId);
  if (!b.handles.some((x) => x.id === id)) throw new Error('That handle no longer exists.');
  return changeBorders(world, layerId, 'Remove a handle', (bb) => { bb.handles = bb.handles.filter((x) => x.id !== id); });
}

/** Draw a treaty line: a line the powers it binds may not cross. */
export function addTreatyLine(world: World, layerId: string, l: { points: Array<[number, number]>; name?: string; powers?: 'all' | string[] }): CommandResult<string> {
  const { layer, b } = bordersOf(world, layerId);
  const points: Array<[number, number]> = [];
  for (const p of l.points) {
    checkPlace(world, layer.space_id, p[0], p[1]);
    const last = points[points.length - 1];
    if (!last || Math.hypot(last[0] - p[0], last[1] - p[1]) > 1e-6) points.push([p[0], p[1]]);
  }
  if (points.length < 2) throw new Error('A treaty line needs at least two points.');
  if (points.length > 500) throw new Error('That line has too many points.');
  const powers = l.powers ?? 'all';
  if (powers !== 'all') for (const p of powers) if (!isPower(world.get('entity', p))) throw new Error('That power no longer exists.');
  const taken = new Set(b.lines.map((x) => x.name.toLowerCase()));
  let name = l.name?.trim() ?? '';
  for (let n = b.lines.length + 1; !name; n++) if (!taken.has(`treaty line ${n}`)) name = `Treaty line ${n}`;
  return changeBorders(world, layerId, `Draw the treaty line "${name}"`, (bb) => {
    const id = newId('trl');
    bb.lines.push({ id, name, points, powers, from: null, until: null });
    return id;
  });
}

export function updateTreatyLine(world: World, layerId: string, id: string, patch: Partial<Omit<TreatyLine, 'id'>>): CommandResult {
  const { layer, b } = bordersOf(world, layerId);
  const l = b.lines.find((x) => x.id === id);
  if (!l) throw new Error('That treaty line no longer exists.');
  const next: TreatyLine = { ...l, ...patch, id };
  next.name = next.name.trim();
  if (!next.name) throw new Error('Give the line a name.');
  if (next.points.length < 2) throw new Error('A treaty line needs at least two points.');
  for (const p of next.points) checkPlace(world, layer.space_id, p[0], p[1]);
  if (next.powers !== 'all') for (const p of next.powers) if (!isPower(world.get('entity', p))) throw new Error('That power no longer exists.');
  Object.assign(next, dates(next));
  return changeBorders(world, layerId, `Change the treaty line "${l.name}"`, (bb) => { bb.lines = bb.lines.map((x) => (x.id === id ? next : x)); });
}

export function deleteTreatyLine(world: World, layerId: string, id: string): CommandResult {
  const { b } = bordersOf(world, layerId);
  const l = b.lines.find((x) => x.id === id);
  if (!l) throw new Error('That treaty line no longer exists.');
  return changeBorders(world, layerId, `Remove the treaty line "${l.name}"`, (bb) => { bb.lines = bb.lines.filter((x) => x.id !== id); });
}

/** Make an alliance: several powers drawn as one bloc, with one outline round all of them. */
export function createAlliance(world: World, layerId: string, name: string, o: { members?: string[]; color?: string } = {}): CommandResult<string> {
  const { b } = bordersOf(world, layerId);
  const n = name.trim();
  if (!n) throw new Error('Give the alliance a name.');
  if (b.alliances.some((a) => a.name.toLowerCase() === n.toLowerCase())) throw new Error(`There is already an alliance called "${n}".`);
  const members = [...new Set(o.members ?? [])];
  for (const m of members) if (!isPower(world.get('entity', m))) throw new Error('That power no longer exists.');
  return changeBorders(world, layerId, `Create the alliance "${n}"`, (bb) => {
    const id = newId('ali');
    bb.alliances.push({ id, name: n, color: o.color ?? GROUP_COLORS[(bb.alliances.length + 3) % GROUP_COLORS.length], members, from: null, until: null });
    return id;
  });
}

export function updateAlliance(world: World, layerId: string, id: string, patch: Partial<Omit<Alliance, 'id'>>): CommandResult {
  const { b } = bordersOf(world, layerId);
  const a = b.alliances.find((x) => x.id === id);
  if (!a) throw new Error('That alliance no longer exists.');
  const next: Alliance = { ...a, ...patch, id };
  next.name = next.name.trim();
  if (!next.name) throw new Error('Give the alliance a name.');
  if (b.alliances.some((x) => x.id !== id && x.name.toLowerCase() === next.name.toLowerCase())) throw new Error(`There is already an alliance called "${next.name}".`);
  next.members = [...new Set(next.members)];
  for (const m of next.members) if (!isPower(world.get('entity', m))) throw new Error('That power no longer exists.');
  Object.assign(next, dates(next));
  const label = patch.members ? `Change who belongs to "${a.name}"` : patch.name && next.name !== a.name ? `Rename the alliance "${a.name}" to "${next.name}"` : `Change the alliance "${a.name}"`;
  return changeBorders(world, layerId, label, (bb) => { bb.alliances = bb.alliances.map((x) => (x.id === id ? next : x)); });
}

export function deleteAlliance(world: World, layerId: string, id: string): CommandResult {
  const { b } = bordersOf(world, layerId);
  const a = b.alliances.find((x) => x.id === id);
  if (!a) throw new Error('That alliance no longer exists.');
  return changeBorders(world, layerId, `Delete the alliance "${a.name}"`, (bb) => { bb.alliances = bb.alliances.filter((x) => x.id !== id); });
}

/** The limits of each border value, for the interface's sliders. */
export const BORDER_LIMITS = LIMITS;

// ---------------------------------------------------------------- border geometry ("correct for all time")

export function moveVertex(world: World, o: { spaceId: string; vertexId: number; to: Vec3; snap: number }): CommandResult {
  return run(world, 'Move border point (all time)', (tx) => tx.kernel(o.spaceId, (arr) => arr.moveVertex(o.vertexId, o.to, o.snap)));
}

export function insertBorderVertex(world: World, o: { spaceId: string; segmentId: number; at: Vec3 }): CommandResult<number> {
  return run(world, 'Add border point', (tx) => tx.kernel(o.spaceId, (arr) => arr.insertVertexOnSegment(o.segmentId, o.at)));
}

export function removeBorderVertex(world: World, o: { spaceId: string; vertexId: number }): CommandResult {
  return run(world, 'Remove border point', (tx) => tx.kernel(o.spaceId, (arr) => arr.removeVertex(o.vertexId)));
}

/** Draw a dividing line (e.g. a new border inside a country) without changing anyone's territory yet. */
export function drawLine(world: World, o: { spaceId: string; points: Vec3[]; snap: number }): CommandResult {
  return run(world, 'Draw border line', (tx) => tx.kernel(o.spaceId, (arr) => arr.insertPath(o.points, { closed: false, snap: o.snap })));
}

// ---------------------------------------------------------------- the look of a star map (see star-look/)

function writeLook(tx: Tx, spaceId: string, look: MapLook): void {
  const { space } = starMapOf(tx.world, spaceId);
  const settings: Record<string, unknown> = { ...worldSettings(space) };
  const stored = storedLook(look);
  if (stored) settings.look = stored; else delete settings.look;
  tx.update('map_space', { ...space, settings: JSON.stringify(settings) });
}

function scopeWords(world: World, s: LookScope): string {
  if (s.level === 'map') return 'the look of the map';
  if (s.level === 'kind') return s.kind === 'capital' ? 'the look of capitals' : 'the look of major stars';
  if (s.level === 'group') return `the look of the group "${world.get('star_group', s.id)?.name ?? ''}"`;
  if (s.level === 'star') return `the look of ${world.get('star', s.id)?.name ?? 'a star'}`;
  return `the look of "${world.get('entity', s.id)?.name ?? ''}"`;
}

function checkScope(world: World, spaceId: string, s: LookScope): void {
  if (s.level === 'group' && world.get('star_group', s.id)?.space_id !== spaceId) throw new Error('That group no longer exists.');
  if (s.level === 'star' && world.get('star', s.id)?.space_id !== spaceId) throw new Error('That star no longer exists.');
  if (s.level === 'power' && !world.get('entity', s.id)) throw new Error('That power no longer exists.');
}

/**
 * Change settings of a star map's look at one level: the whole map, a kind of star, a group, one star
 * or one power. A value of undefined hands the setting back to the level below. One step to undo.
 */
export function setLook(world: World, spaceId: string, scope: LookScope, patch: Record<string, LookValue | undefined>, label?: string): CommandResult {
  const { space } = starMapOf(world, spaceId);
  checkScope(world, spaceId, scope);
  const next = withValues(mapLook(space), scope, patch);
  const keys = Object.keys(patch);
  const what = keys.length === 1 ? `"${FIELD.get(keys[0])?.label ?? keys[0]}" in ${scopeWords(world, scope)}` : scopeWords(world, scope);
  return run(world, label ?? `Change ${what}`, (tx) => writeLook(tx, spaceId, next));
}

/** Give several stars the same settings at once (each as its own, single-star setting), as one step. */
export function setStarsLook(world: World, spaceId: string, starIds: string[], patch: Record<string, LookValue | undefined>): CommandResult {
  const { space } = starMapOf(world, spaceId);
  let next = mapLook(space);
  const ids = starIds.filter((id) => world.get('star', id)?.space_id === spaceId);
  if (!ids.length) throw new Error('That star no longer exists.');
  for (const id of ids) next = withValues(next, { level: 'star', id }, patch);
  return run(world, `Change the look of ${describeStars(world, ids)}`, (tx) => writeLook(tx, spaceId, next));
}

/** Take away everything some levels set themselves, so that each looks like the level below again. One step. */
export function clearLook(world: World, spaceId: string, scopes: LookScope[]): CommandResult {
  const { space } = starMapOf(world, spaceId);
  if (!scopes.length) throw new Error('There is nothing to reset.');
  let next = mapLook(space);
  for (const scope of scopes) next = withoutScope(next, scope);
  const one = scopes[0];
  const words = scopes.length > 1 ? `Reset the look of ${scopes.length} things` : one.level === 'map' ? 'Take back every change to the theme' : `Reset ${scopeWords(world, one)}`;
  return run(world, words, (tx) => writeLook(tx, spaceId, next));
}

/** Copy what one level sets onto another level of the same sort (a star's look onto other stars, a power's onto another power). */
export function pasteLook(world: World, spaceId: string, values: Record<string, LookValue>, scopes: LookScope[]): CommandResult {
  const { space } = starMapOf(world, spaceId);
  if (!scopes.length) throw new Error('Select what to paste the look onto first.');
  let next = mapLook(space);
  for (const scope of scopes) {
    checkScope(world, spaceId, scope);
    const allowed = new Set(scopeFields(scope).map((f) => f.key));
    const fit = Object.fromEntries(Object.entries(values).filter(([k]) => allowed.has(k) && k !== 'name.dx' && k !== 'name.dy'));
    next = withValues(withoutScope(next, scope), scope, fit);
  }
  return run(world, scopes.length === 1 ? `Paste a look onto ${scopeWords(world, scopes[0]).replace(/^the look of /, '')}` : `Paste a look onto ${scopes.length} things`, (tx) => writeLook(tx, spaceId, next));
}

/**
 * Choose a theme for a star map. The map's own changes to its old theme go with the old theme; what
 * was set for kinds of star, groups, single stars and powers stays.
 */
export function applyTheme(world: World, spaceId: string, themeId: string): CommandResult {
  const { space } = starMapOf(world, spaceId);
  const look = mapLook(space);
  const theme = findTheme(themeId, look, themeLibrary(world));
  if (theme.id !== themeId) throw new Error('That theme no longer exists.');
  const next = withTheme(look, themeId);
  return run(world, `Use the theme "${theme.name}" on "${space.name}"`, (tx) => writeLook(tx, spaceId, next));
}

function freeThemeName(world: World, wanted: string): string {
  const taken = new Set([...THEMES, ...themeLibrary(world)].map((t) => t.name.toLowerCase()));
  const base = wanted.trim().slice(0, 56) || 'My theme';
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base} ${n}`.toLowerCase())) return `${base} ${n}`;
}

/** Keep the map's look as it stands as a theme of the project's own, and put the map on it. Returns the new theme's id. */
export function saveTheme(world: World, spaceId: string, name: string, note = ''): CommandResult<string> {
  const { space } = starMapOf(world, spaceId);
  if (!name.trim()) throw new Error('Give the theme a name.');
  const look = mapLook(space);
  const id = newId('theme');
  const theme = asTheme(look, themeLibrary(world), id, freeThemeName(world, name), note.slice(0, 200));
  const next: MapLook = { ...look, theme: id, set: {}, kinds: { major: {}, capital: {} }, themes: [...look.themes, theme] };
  return run(world, `Save the theme "${theme.name}"`, (tx) => { writeLook(tx, spaceId, next); return id; });
}

/** Add a theme read from a theme file to the project (kept with this map; every star map of the project can use it). Returns its id. */
export function importTheme(world: World, spaceId: string, raw: unknown): CommandResult<string> {
  const { space } = starMapOf(world, spaceId);
  const clean = cleanTheme(raw);
  if (!clean) throw new Error('That is not a theme.');
  const look = mapLook(space);
  const id = newId('theme');
  const theme: Theme = { ...clean, id, name: freeThemeName(world, clean.name), builtin: false };
  return run(world, `Add the theme "${theme.name}"`, (tx) => { writeLook(tx, spaceId, { ...look, themes: [...look.themes, theme] }); return id; });
}

function holderOfTheme(world: World, themeId: string): MapSpaceRow | undefined {
  return world.all('map_space').find((sp) => isStarMap(sp) && mapLook(sp).themes.some((t) => t.id === themeId));
}

export function renameTheme(world: World, themeId: string, name: string): CommandResult {
  const holder = holderOfTheme(world, themeId);
  if (!holder) throw new Error('Only themes made in this project can be renamed.');
  if (!name.trim()) throw new Error('Give the theme a name.');
  const look = mapLook(holder);
  const old = look.themes.find((t) => t.id === themeId)!;
  if (old.name === name.trim()) throw new Error('That is its name already.');
  const fresh = freeThemeName(world, name);
  return run(world, `Rename the theme "${old.name}" to "${fresh}"`, (tx) => writeLook(tx, holder.id, { ...look, themes: look.themes.map((t) => (t.id === themeId ? { ...t, name: fresh } : t)) }));
}

/** Delete one of the project's own themes. Refused while a map or a shot still uses it. */
export function deleteTheme(world: World, themeId: string): CommandResult {
  const holder = holderOfTheme(world, themeId);
  if (!holder) throw new Error('Only themes made in this project can be deleted.');
  const theme = mapLook(holder).themes.find((t) => t.id === themeId)!;
  const usedBy = world.all('map_space').filter((sp) => isStarMap(sp) && mapLook(sp).theme === themeId).map((sp) => `the map "${sp.name}"`);
  for (const q of world.all('sequence')) if (parseJSON<{ look?: string }>(q.settings, {}).look === themeId) usedBy.push(`the shot "${q.name}"`);
  if (usedBy.length) throw new Error(`"${theme.name}" is in use by ${usedBy.slice(0, 3).join(', ')}${usedBy.length > 3 ? ` and ${usedBy.length - 3} more` : ''}. Choose another theme there first.`);
  const look = mapLook(holder);
  return run(world, `Delete the theme "${theme.name}"`, (tx) => writeLook(tx, holder.id, { ...look, themes: look.themes.filter((t) => t.id !== themeId) }));
}

/** Give the powers the colours of a palette, in the order they are listed, as one step. (This changes the powers' own colours, on every map.) */
export function applyPalette(world: World, paletteId: string, powerIds: string[]): CommandResult {
  const palette = PALETTES.find((p) => p.id === paletteId);
  if (!palette) throw new Error('That palette no longer exists.');
  const powers = powerIds.map((id) => world.get('entity', id)).filter((e): e is EntityRow => !!e);
  if (!powers.length) throw new Error('There are no powers to colour yet.');
  const colours = paletteColours(palette, powers.length);
  return run(world, `Colour the powers from the palette "${palette.name}"`, (tx) => {
    powers.forEach((e, i) => { if (e.color.toLowerCase() !== colours[i]) tx.patch('entity', e.id, { color: colours[i] }); });
  });
}

/** After deletions: what a look set for stars, groups or powers that no longer exist goes too. */
function pruneLooks(tx: Tx, gone: { stars?: Set<string>; groups?: Set<string>; powers?: Set<string> }): void {
  for (const space of tx.world.all('map_space')) {
    if (!isStarMap(space)) continue;
    const look = mapLook(space);
    const next = prunedLook(look, { star: (id) => !gone.stars?.has(id), group: (id) => !gone.groups?.has(id), power: (id) => !gone.powers?.has(id) });
    if (Object.keys(next.stars).length !== Object.keys(look.stars).length || Object.keys(next.groups).length !== Object.keys(look.groups).length || Object.keys(next.powers).length !== Object.keys(look.powers).length) writeLook(tx, space.id, next);
  }
}

// ---------------------------------------------------------------- presentation (kept apart from world data)

export function createSequence(world: World, name: string, settings: unknown): CommandResult<string> {
  return run(world, `Create shot "${name}"`, (tx) => {
    const id = newId('seq');
    tx.insert('sequence', { id, name, created_seq: world.nextSeq('sequence'), settings: JSON.stringify(settings) });
    return id;
  });
}

export function updateSequence(world: World, id: string, patch: { name?: string; settings?: unknown }): CommandResult {
  return run(world, 'Edit shot', (tx) => tx.patch('sequence', id, {
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.settings !== undefined ? { settings: JSON.stringify(patch.settings) } : {}),
  }));
}

export function deleteSequence(world: World, id: string): CommandResult {
  return run(world, 'Delete shot', (tx) => tx.remove('sequence', id));
}
