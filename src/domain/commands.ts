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
import { lonLatToVec, vecToLonLat, type Vec3 } from '../geo-kernel/vec.ts';
import { TooSmallError } from '../geo-kernel/arrangement.ts';
import { worldSettings, type BasemapSource } from '../world-model/world-settings.ts';
import {
  DEFAULT_STAR_MAP, STAR_MAP_RADIUS_LY, STAR_MAP_MAX_RADIUS_LY, DEPTH_FOR, SLAB_MIN_REACH, SLAB_MAX_REACH, SLAB_MAX_HEIGHT, clampStarMapRadius, isStarMap, starMapSettings, lonLatToPlane, planeToLonLat, type StarMapSettings,
} from '../world-model/star-map.ts';
import {
  reframePoint, reframeFlat, reframeTurnDeg, reframeTiltDeg, reframeFrame, frameJSON, isRotation, isNoReframe, MAX_TILT_DEG, type Reframe,
} from '../world-model/star-frame.ts';
import {
  decodeRoute, decodePlace, decodeRegion, dateText, networkPairs, pairOf, routeTypesOf, BUILTIN_ROUTE_TYPES, PLACE_KIND_IDS, REGION_KIND_IDS, PLACE_SYMBOLS,
  type RouteStop, type RoutePath, type Traveller, type PlaceKind, type RegionKind, type NetworkHow,
} from '../world-model/routes.ts';
import { decodeStar } from '../world-model/stars.ts';
import type { StarRouteRow, StarPlaceRow, StarRegionRow } from '../world-model/schema.ts';
import { seedToRow, isStarClass, starGroupStyle, type StarSeed } from '../world-model/stars.ts';
import { ZONE_ENTITY_TYPE } from '../world-model/star-upgrade.ts';
import {
  borderSettings, styleWithBorders, clampTo, pairKey, isPower, LIMITS, CHANGE_STYLES, CHANGE_EASES, MAX_CHANGE_DAYS, parseChangeLook,
  type BorderSettings, type PowerShape, type PowerBorder, type Handle, type TreatyLine, type Alliance, type StoredInstant, type ChangeLook, type EventChangeLook,
} from '../star-borders/settings.ts';
import { NEW_POWER, type ChangePlan } from '../star-borders/plan.ts';
import {
  mapLook, storedLook, withValues, withoutScope, withTheme, asTheme, findTheme, themeLibrary, prunedLook, itemCount, scopeFields, cleanTheme, THEMES,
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
  /** For stars from a spreadsheet: the names of the groups each star belongs to, in the same order as the stars. */
  groupsOf?: ReadonlyArray<readonly string[] | undefined>;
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
      root_face: root, sort_order: w.all('map_space').length, settings: JSON.stringify({ projection: 'starPlane', basemap: 'none', stars: { ...DEFAULT_STAR_MAP, ...options.settings, radiusLy } }),
    });
    tx.insert('face', { id: root, space_id: spaceId, parent_id: null, is_leaf: 1 });
    tx.insert('layer', {
      id: newId('layer'), space_id: spaceId, kind: 'partition', name: 'Political', sort_order: 0, visible: 1,
      style: '{}', export_pass: 'political',
    });
    const ids = insertStars(tx, spaceId, seeds);
    if (options.groupsOf) insertListGroups(tx, spaceId, ids, options.groupsOf);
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
  if (next.depthFor !== undefined && !DEPTH_FOR.some(([id]) => id === next.depthFor) && world.get('star_group', next.depthFor)?.space_id !== spaceId) throw new Error('That group no longer exists.');
  if (next.slab !== undefined && next.slab !== 'off' && next.slab !== 'hide' && next.slab !== 'faint') throw new Error('The layer can be off, hide the stars outside it, or dim them.');
  if (next.slabHeight !== undefined) {
    if (!Number.isFinite(next.slabHeight)) throw new Error('The height of the layer must be a number.');
    next.slabHeight = Math.max(-SLAB_MAX_HEIGHT, Math.min(SLAB_MAX_HEIGHT, next.slabHeight));
  }
  if (next.slabReach !== undefined) {
    if (!Number.isFinite(next.slabReach)) throw new Error('The thickness of the layer must be a number.');
    next.slabReach = Math.max(SLAB_MIN_REACH, Math.min(SLAB_MAX_REACH, next.slabReach));
  }
  return run(world, label ?? `Change how "${space.name}" shows its stars`, (tx) => writeStarSettings(tx, spaceId, next));
}

// ---------------------------------------------------------------- re-centring and turning a star map

/** What a reframe does with stars that end up beyond the edge of the map. */
export type ReframeBeyond = 'grow' | 'trim';

export interface ReframeOutcome { stars: number; removed: number; radiusLy: number }

const r3 = (v: number): number => Math.round(v * 1000) / 1000 || 0;
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4 || 0;
/** An angle in degrees brought into −180..180. */
const wrapDeg = (a: number): number => ((((a + 180) % 360) + 360) % 360) - 180;

/**
 * Where the stars of a star map go when it is re-centred or turned (see world-model/star-frame.ts), and
 * how far from the new centre they and the things drawn in open space would then reach. Stars move by
 * p' = R·(p − c), keeping their real distances; what is drawn on the map moves with its plane.
 */
export function reframePreview(world: World, spaceId: string, rf: Reframe): { stars: Array<{ id: string; x: number; y: number; z: number }>; reach: number; flatReach: number } {
  const stars = world.all('star').filter((s) => s.space_id === spaceId).map((s) => {
    const [x, y, z] = reframePoint(rf, [s.x, s.y, s.z]).map(r4);
    return { id: s.id, x, y, z };
  });
  const reach = stars.reduce((m, s) => Math.max(m, Math.hypot(s.x, s.y)), 0);
  // Things drawn on the map that must stay inside it: places in open space and the bare stops of routes.
  let flatReach = 0;
  const flat = (x: number, y: number) => { const p = reframeFlat(rf, x, y); flatReach = Math.max(flatReach, Math.hypot(p[0], p[1])); };
  for (const p of world.all('star_place')) if (p.space_id === spaceId && !p.star_id) flat(p.x, p.y);
  for (const r of world.all('star_route')) if (r.space_id === spaceId) for (const st of decodeRoute(r).stops) if (!('star' in st)) flat(st.x, st.y);
  return { stars, reach, flatReach };
}

/**
 * Re-centre a star map, turn it, or tilt its plane, as one step of Undo. Everything with a place on the
 * map moves together: stars (with their heights), routes, places, regions, border handles and treaty
 * lines, areas drawn by hand, the arrows of war fronts and the lines of cessions, the way fronts sweep,
 * the camera of every shot of the map and its callouts. Claims, groups and looks belong to stars and
 * stay as they are. The map grows to take every star (`beyond: 'grow'`, up to the largest size), or the
 * stars that end up beyond its edge are deleted (`'trim'`, as Delete would, so Undo brings them back).
 */
export function reframeStarMap(world: World, spaceId: string, rf: Reframe, o: { beyond?: ReframeBeyond; label?: string } = {}): CommandResult<ReframeOutcome> {
  const { space, cfg } = starMapOf(world, spaceId);
  if (!rf.centre.every((v) => Number.isFinite(v)) || !isRotation(rf.rotation, 1e-6)) throw new Error('That is not a way the map can be turned.');
  if (isNoReframe(rf)) throw new Error('That would leave the map as it is.');
  if (reframeTiltDeg(rf) > MAX_TILT_DEG + 1e-6) throw new Error(`The map's plane can be tilted by ${MAX_TILT_DEG}° at most: further, what is drawn on the map would be squashed flat.`);
  const beyond = o.beyond ?? 'grow';
  const preview = reframePreview(world, spaceId, rf);
  let radiusLy = cfg.radiusLy;
  const gone = new Set<string>();
  if (beyond === 'trim') for (const s of preview.stars) if (Math.hypot(s.x, s.y) > radiusLy + 1e-6) gone.add(s.id);
  const keptReach = preview.stars.reduce((m, s) => (gone.has(s.id) ? m : Math.max(m, Math.hypot(s.x, s.y))), 0);
  const need = Math.max(beyond === 'trim' ? 0 : keptReach, preview.flatReach);
  if (need > STAR_MAP_MAX_RADIUS_LY + 1e-6) {
    throw new Error(beyond === 'trim'
      ? `Something drawn on the map would end up ${need.toFixed(0)} light-years from the new centre; a star map can reach ${STAR_MAP_MAX_RADIUS_LY} at most.`
      : `The furthest star would end up ${need.toFixed(0)} light-years from the new centre; a star map can reach ${STAR_MAP_MAX_RADIUS_LY} at most. Choose to leave out the stars beyond the edge instead.`);
  }
  if (need > radiusLy + 1e-6) radiusLy = clampStarMapRadius(Math.ceil(need - 1e-6));
  if (gone.size === preview.stars.length && gone.size > 0) throw new Error('Every star would end up beyond the edge of the map.');
  const turn = reframeTurnDeg(rf), tilted = reframeTiltDeg(rf) > 0.01;
  const flat = (x: number, y: number): [number, number] => reframeFlat(rf, x, y).map(r3) as [number, number];
  const lonLat = (lon: number, lat: number): [number, number] => { const [x, y] = lonLatToPlane(lon, lat); const p = reframeFlat(rf, x, y); return planeToLonLat(p[0], p[1]); };
  const label = o.label ?? `Re-centre or turn "${space.name}"`;
  return run(world, label, (tx) => {
    const w = tx.world;
    // 1. Stars beyond the edge go first, exactly as Delete takes them.
    if (gone.size) {
      for (const m of w.all('star_group_member')) if (gone.has(m.star_id)) tx.remove('star_group_member', m.id);
      pruneRoutesOfStars(tx, gone);
      for (const layer of w.all('layer').filter((l) => l.space_id === spaceId)) {
        const b = borderSettings(layer);
        const ids = Object.keys(b.stars).filter((id) => gone.has(id));
        if (!ids.length) continue;
        for (const id of ids) delete b.stars[id];
        tx.patch('layer', layer.id, { style: styleWithBorders(layer, b) });
      }
      for (const id of gone) tx.remove('star', id);
      pruneLooks(tx, { stars: gone });
    }
    // 2. The stars that stay.
    const at = new Map<string, { x: number; y: number; z: number }>();
    for (const s of preview.stars) {
      if (gone.has(s.id)) continue;
      at.set(s.id, s);
      tx.patch('star', s.id, { x: s.x, y: s.y, z: s.z });
    }
    // 3. Routes: their bare stops (stops at stars follow the stars).
    for (const r of w.all('star_route')) {
      if (r.space_id !== spaceId) continue;
      const stops = decodeRoute(r).stops;
      if (!stops.some((st) => !('star' in st))) continue;
      tx.patch('star_route', r.id, { stops: JSON.stringify(stops.map((st) => ('star' in st ? st : (([x, y]) => ({ x, y }))(flat(st.x, st.y))))) });
    }
    // 4. Places: those at a star sit where it now is; the rest move with the plane, and text and fleets turn with it.
    for (const p of w.all('star_place')) {
      if (p.space_id !== spaceId) continue;
      const star = p.star_id ? at.get(p.star_id) : undefined;
      const [x, y] = star ? [star.x, star.y] : flat(p.x, p.y);
      const data = (() => { try { return (JSON.parse(p.data || '{}') as Record<string, unknown> | null) ?? {}; } catch { return {}; } })();
      const patch: Partial<StarPlaceRow> = { x, y };
      if (typeof data.angle === 'number' && Number.isFinite(data.angle) && Math.abs(turn) > 1e-9) patch.data = JSON.stringify({ ...data, angle: Math.round(wrapDeg(data.angle - turn) * 1000) / 1000 });
      tx.patch('star_place', p.id, patch);
    }
    // 5. Regions drawn by hand (regions wrapped round stars follow the stars).
    for (const g of w.all('star_region')) {
      if (g.space_id !== spaceId) continue;
      const reg = decodeRegion(g);
      if (!reg.points) continue;
      tx.patch('star_region', g.id, { shape: JSON.stringify({ points: reg.points.map(([x, y]) => flat(x, y)) }) });
    }
    // 6. Border handles and treaty lines.
    for (const layer of w.all('layer')) {
      if (layer.space_id !== spaceId) continue;
      const b = borderSettings(layer);
      if (!b.handles.length && !b.lines.length) continue;
      b.handles = b.handles.map((h) => { const [x, y] = flat(h.x, h.y); return { ...h, x, y }; });
      b.lines = b.lines.map((l) => ({ ...l, points: l.points.map(([x, y]) => flat(x, y)) }));
      tx.patch('layer', layer.id, { style: styleWithBorders(layer, b) });
    }
    // 7. Areas drawn by hand, in the map's parcel map.
    if ((w.arrangements.get(spaceId)?.vertices.size ?? 0) > 0) {
      tx.kernel(spaceId, (arr) => arr.transformVertices((p) => { const [lon, lat] = vecToLonLat(p); const q = lonLat(lon, lat); return lonLatToVec(q[0], q[1]); }));
    }
    // 8. History: the arrows of fronts and the lines of cessions kept with the events that tools wrote, the
    // way fronts sweep, and where advancing changes drawn by hand start.
    const layers = new Set(w.all('layer').filter((l) => l.space_id === spaceId).map((l) => l.id));
    const events = new Set(w.all('effect').filter((e) => e.space_id === spaceId).map((e) => e.event_id));
    for (const ev of w.all('event')) {
      let fields: Record<string, unknown> = {}, pres: Record<string, unknown> = {};
      try { fields = (JSON.parse(ev.fields || '{}') as Record<string, unknown> | null) ?? {}; } catch { /* left as it is */ }
      try { pres = (JSON.parse(ev.presentation || '{}') as Record<string, unknown> | null) ?? {}; } catch { /* left as it is */ }
      const patch: Partial<EventRow> = {};
      const gen = fields.gen as Record<string, unknown> | undefined;
      if (gen && typeof gen === 'object' && typeof gen.layerId === 'string' && layers.has(gen.layerId)) {
        const next = { ...gen };
        if (Array.isArray(gen.arrows)) next.arrows = (gen.arrows as number[][]).map((a) => [...flat(a[0], a[1]), ...flat(a[2], a[3])]);
        if (Array.isArray(gen.line)) next.line = (gen.line as number[][]).map((q) => flat(q[0], q[1]));
        if (next.arrows !== gen.arrows || next.line !== gen.line) patch.fields = JSON.stringify({ ...fields, gen: next });
      }
      const change = pres.change as Record<string, unknown> | undefined;
      if ((events.has(ev.id) || patch.fields) && change && typeof change.heading === 'number' && Math.abs(turn) > 1e-9) {
        patch.presentation = JSON.stringify({ ...pres, change: { ...change, heading: Math.round((change.heading + (turn * Math.PI) / 180) * 1e6) / 1e6 } });
      }
      if (patch.fields || patch.presentation) tx.patch('event', ev.id, patch);
    }
    for (const e of w.all('effect')) {
      if (e.space_id !== spaceId || !e.transition || e.transition === '{}') continue;
      const tr = parseJSON<TransitionSpec | null>(e.transition, null);
      if (!tr || !Array.isArray(tr.origin)) continue;
      const q = lonLat(tr.origin[0], tr.origin[1]);
      tx.patch('effect', e.id, { transition: JSON.stringify({ ...tr, origin: [Math.round(q[0] * 1e7) / 1e7, Math.round(q[1] * 1e7) / 1e7] }) });
    }
    // 9. Shots of this map: the camera keeps showing the same stars, and callouts at a point stay on it.
    for (const seq of w.all('sequence')) {
      let shot: Record<string, unknown>;
      try { shot = JSON.parse(seq.settings) as Record<string, unknown>; } catch { continue; }
      if (!shot || shot.spaceId !== spaceId) continue;
      const keys = Array.isArray(shot.camera) ? shot.camera as Array<{ camera?: Record<string, unknown> }> : [];
      const camera = keys.map((k) => {
        const c = k.camera;
        if (!c || typeof c.lon !== 'number' || typeof c.lat !== 'number') return k;
        const [lon, lat] = lonLat(c.lon, c.lat);
        return { ...k, camera: { ...c, lon, lat, rotation: Math.round(wrapDeg((typeof c.rotation === 'number' ? c.rotation : 0) + turn) * 1e6) / 1e6 } };
      });
      const cues = Array.isArray(shot.cues) ? (shot.cues as Array<Record<string, unknown>>).map((c) => {
        const a = c.anchor as { kind?: string; x?: number; y?: number; height?: number } | undefined;
        if (c.kind !== 'callout' || !a || a.kind !== 'point' || typeof a.x !== 'number' || typeof a.y !== 'number') return c;
        const h = typeof a.height === 'number' ? a.height : 0;
        if (Math.abs(h) < 1e-9) { const [x, y] = flat(a.x, a.y); return { ...c, anchor: { ...a, x, y } }; }
        const [x, y, z] = reframePoint(rf, [a.x, a.y, h]).map(r3);
        return { ...c, anchor: { ...a, x, y, height: z } };
      }) : shot.cues;
      tx.patch('sequence', seq.id, { settings: JSON.stringify({ ...shot, camera, ...(cues ? { cues } : {}) }) });
    }
    // 10. The map itself: where it now sits, how far it reaches, and its layer kept on the same stars.
    const slabHeight = tilted ? cfg.slabHeight : Math.max(-SLAB_MAX_HEIGHT, Math.min(SLAB_MAX_HEIGHT, r3(cfg.slabHeight - rf.centre[2])));
    writeStarSettings(tx, spaceId, { frame: frameJSON(reframeFrame(cfg.frame, rf)), radiusLy, slabHeight });
    return { stars: at.size, removed: gone.size, radiusLy };
  });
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

/** Put stars just added into the groups a list names for them: a group of that name on the map is used, or a new one made. */
function insertListGroups(tx: Tx, spaceId: string, ids: string[], groupsOf: ReadonlyArray<readonly string[] | undefined>): void {
  const byName = new Map<string, string>();
  const mine = tx.world.all('star_group').filter((g) => g.space_id === spaceId);
  for (const g of mine) byName.set(g.name.toLowerCase(), g.id);
  let count = mine.length, order = mine.reduce((m, g) => Math.max(m, g.sort_order + 1), 0);
  ids.forEach((starId, i) => {
    for (const raw of groupsOf[i] ?? []) {
      const name = raw.trim();
      if (!name) continue;
      let gid = byName.get(name.toLowerCase());
      if (!gid) {
        gid = newId('sgrp');
        tx.insert('star_group', {
          id: gid, space_id: spaceId, name, color: GROUP_COLORS[count++ % GROUP_COLORS.length], sort_order: order++,
          created_seq: tx.world.nextSeq('star_group'), visible: 1, style: JSON.stringify({ ring: true, named: false, sector: false }),
        });
        byName.set(name.toLowerCase(), gid);
      }
      insertStarMember(tx, gid, starId);
    }
  });
}

/**
 * Add the stars read from a spreadsheet to a map, with the groups the list names. With grow, a
 * map too small for them is made larger (to the most a map can reach); without, stars beyond the
 * edge are refused. Returns the new stars' ids.
 */
export function importStars(world: World, spaceId: string, stars: ReadonlyArray<{ seed: StarSeed; groups?: readonly string[] }>, options: { grow?: boolean; label?: string } = {}): CommandResult<string[]> {
  const { cfg } = starMapOf(world, spaceId);
  if (!stars.length) throw new Error('There are no stars to add.');
  const have = world.all('star').filter((s) => s.space_id === spaceId).length;
  if (have + stars.length > MAX_STARS) throw new Error(`A star map can hold at most ${MAX_STARS.toLocaleString('en')} stars.`);
  const reach = stars.reduce((m, s) => Math.max(m, Math.hypot(s.seed.x, s.seed.y)), 0);
  let radiusLy = cfg.radiusLy;
  if (reach > radiusLy + 1e-6) {
    if (!options.grow) throw new Error(`Some of those stars lie beyond the edge of the map, which reaches ${cfg.radiusLy} light-years from its centre.`);
    radiusLy = clampStarMapRadius(Math.ceil(reach - 1e-6));
    if (reach > radiusLy + 1e-6) throw new Error(`Those stars reach ${reach.toFixed(0)} light-years from the centre; a star map can reach ${STAR_MAP_MAX_RADIUS_LY} at most.`);
  }
  const label = options.label ?? (stars.length === 1 ? 'Add a star from a list' : `Add ${stars.length} stars from a list`);
  return run(world, label, (tx) => {
    if (radiusLy !== cfg.radiusLy) writeStarSettings(tx, spaceId, { radiusLy });
    const ids = insertStars(tx, spaceId, stars.map((s) => s.seed));
    insertListGroups(tx, spaceId, ids, stars.map((s) => s.groups));
    return ids;
  });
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
    pruneRoutesOfStars(tx, gone);
    for (const spaceId of new Set(stars.map((s) => s.space_id))) {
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

// ---------------------------------------------------------------- routes, places and regions (star maps)
//
// They are rows of their own (see world-model/routes.ts), each with its own dates; none of them is part
// of the history of borders. Every change is one step of Undo.

/** The most routes, places or regions one map can hold, each. */
export const MAX_ROUTES = 5000;

export interface RouteInput {
  type?: string; path?: RoutePath; stops: RouteStop[]; name?: string;
  opens?: Instant | null; closes?: Instant | null; travel?: Traveller | null; speed?: number; notes?: string;
}
export type RoutePatch = Partial<Omit<RouteInput, 'stops'>> & { stops?: RouteStop[]; visible?: boolean };

function checkStops(world: World, spaceId: string, cfg: StarMapSettings, stops: RouteStop[]): RouteStop[] {
  const out: RouteStop[] = [];
  for (const s of stops) {
    if ('star' in s) {
      if (world.get('star', s.star)?.space_id !== spaceId) throw new Error('That star no longer exists.');
      out.push({ star: s.star });
    } else {
      if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) throw new Error('A stop needs a place.');
      if (Math.hypot(s.x, s.y) > cfg.radiusLy + 1e-6) throw new Error(`That stop is outside the map, which reaches ${cfg.radiusLy} light-years from its centre.`);
      out.push({ x: Math.round(s.x * 1000) / 1000, y: Math.round(s.y * 1000) / 1000 });
    }
  }
  // The same stop twice in a row adds nothing.
  const kept = out.filter((s, i) => i === 0 || JSON.stringify(s) !== JSON.stringify(out[i - 1]));
  if (kept.length < 2) throw new Error('A route needs at least two different stops.');
  return kept;
}

function checkType(cfg: StarMapSettings, type: string): string {
  if (!routeTypesOf(cfg.routeTypes).some((t) => t.id === type)) throw new Error('That kind of route no longer exists.');
  return type;
}

function checkDates(opens: Instant | null, closes: Instant | null): void {
  if (opens && closes && compare(opens, closes) >= 0) throw new Error('It must open before it closes.');
}

function travelText(t: Traveller | null): string {
  if (!t) return 'null';
  if (compare(t.from, t.to) >= 0) throw new Error('The traveller must set off before arriving.');
  return JSON.stringify({ who: t.who.trim().slice(0, 120), from: toStore(t.from), to: toStore(t.to) });
}

function stopWords(world: World, stops: RouteStop[]): string {
  const name = (s: RouteStop) => ('star' in s ? world.get('star', s.star)?.name ?? 'a star' : 'open space');
  return stops.length === 2 ? `${name(stops[0])} and ${name(stops[1])}` : `${name(stops[0])}, ${stops.length - 2} more and ${name(stops[stops.length - 1])}`;
}

function routeWords(world: World, r: StarRouteRow): string {
  if (r.name.trim()) return `"${r.name.trim()}"`;
  return `the route between ${stopWords(world, decodeRoute(r).stops)}`;
}

function insertRoute(tx: Tx, spaceId: string, cfg: StarMapSettings, input: RouteInput, seq: number): string {
  const type = checkType(cfg, input.type ?? 'lane');
  const stops = checkStops(tx.world, spaceId, cfg, input.stops);
  checkDates(input.opens ?? null, input.closes ?? null);
  const builtin = BUILTIN_ROUTE_TYPES.find((t) => t.id === type);
  const path: RoutePath = input.path ?? builtin?.path ?? 'hops';
  const id = newId('route');
  tx.insert('star_route', {
    id, space_id: spaceId, name: (input.name ?? '').trim().slice(0, 120), type, path, stops: JSON.stringify(stops),
    opens: dateText(input.opens ?? null), closes: dateText(input.closes ?? null), travel: travelText(input.travel ?? null),
    speed: input.speed && input.speed > 0 ? input.speed : 0, notes: input.notes ?? '', visible: 1, created_seq: seq,
  });
  return id;
}

function routeCount(world: World, spaceId: string): number {
  return world.all('star_route').filter((r) => r.space_id === spaceId).length;
}

/** Lay a route through stops (stars or bare places), as one step. Returns its id. */
export function addRoute(world: World, spaceId: string, input: RouteInput): CommandResult<string> {
  const { cfg } = starMapOf(world, spaceId);
  if (routeCount(world, spaceId) >= MAX_ROUTES) throw new Error(`A star map can hold at most ${MAX_ROUTES.toLocaleString('en')} routes.`);
  const types = routeTypesOf(cfg.routeTypes);
  const typeName = (types.find((t) => t.id === (input.type ?? 'lane'))?.name ?? 'route').toLowerCase();
  const label = input.name?.trim() ? `Add the ${typeName} "${input.name.trim()}"` : `Add a ${typeName} between ${stopWords(world, input.stops)}`;
  return run(world, label, (tx) => insertRoute(tx, spaceId, cfg, input, world.nextSeq('star_route')));
}

/** Change a route: its stops, type, way of travelling, name, dates, traveller, speed, notes, or whether it is shown. */
export function updateRoute(world: World, id: string, patch: RoutePatch): CommandResult {
  const r = world.get('star_route', id);
  if (!r) throw new Error('That route no longer exists.');
  const { cfg } = starMapOf(world, r.space_id);
  const old = decodeRoute(r);
  const next: StarRouteRow = { ...r };
  if (patch.stops) next.stops = JSON.stringify(checkStops(world, r.space_id, cfg, patch.stops));
  if (patch.type !== undefined) next.type = checkType(cfg, patch.type);
  if (patch.path !== undefined) next.path = patch.path === 'free' || patch.path === 'jump' ? patch.path : 'hops';
  if (patch.name !== undefined) next.name = patch.name.trim().slice(0, 120);
  const opens = patch.opens !== undefined ? patch.opens : old.opens, closes = patch.closes !== undefined ? patch.closes : old.closes;
  checkDates(opens, closes);
  if (patch.opens !== undefined) next.opens = dateText(patch.opens);
  if (patch.closes !== undefined) next.closes = dateText(patch.closes);
  if (patch.travel !== undefined) next.travel = travelText(patch.travel);
  if (patch.speed !== undefined) next.speed = patch.speed > 0 && Number.isFinite(patch.speed) ? patch.speed : 0;
  if (patch.notes !== undefined) next.notes = patch.notes;
  if (patch.visible !== undefined) next.visible = patch.visible ? 1 : 0;
  const what = routeWords(world, r);
  const keys = Object.keys(patch);
  const label = patch.name !== undefined && keys.length === 1 && next.name ? `Rename ${what} to "${next.name}"`
    : patch.stops && keys.length === 1 ? `Change the stops of ${what}`
      : patch.travel !== undefined && keys.length === 1 ? (patch.travel ? `Send a traveller along ${what}` : `Take the traveller off ${what}`)
        : patch.visible !== undefined && keys.length === 1 ? `${patch.visible ? 'Show' : 'Hide'} ${what}`
          : `Change ${what}`;
  return run(world, label, (tx) => { tx.update('star_route', next); });
}

/** Delete routes. */
export function deleteRoutes(world: World, ids: string[]): CommandResult {
  const rows = ids.map((id) => world.get('star_route', id)).filter((r): r is StarRouteRow => !!r);
  if (!rows.length) throw new Error('That route no longer exists.');
  return run(world, rows.length === 1 ? `Delete ${routeWords(world, rows[0])}` : `Delete ${rows.length} routes`, (tx) => {
    for (const r of rows) tx.remove('star_route', r.id);
    pruneItemLooks(tx, { routes: new Set(rows.map((r) => r.id)) });
  });
}

/** The two-stop lane joining two stars, if there is one. */
function laneBetween(world: World, spaceId: string, a: string, b: string): StarRouteRow | undefined {
  const key = pairOf(a, b);
  return world.all('star_route').find((r) => {
    if (r.space_id !== spaceId || r.type !== 'lane') return false;
    const stops = decodeRoute(r).stops;
    return stops.length === 2 && 'star' in stops[0] && 'star' in stops[1] && pairOf(stops[0].star, stops[1].star) === key;
  });
}

/** Join two stars with a lane (a route of two stops of the type "Lane"), or take that lane away if it is there. */
export function toggleStarLane(world: World, spaceId: string, a: string, b: string): CommandResult<boolean> {
  const { cfg } = starMapOf(world, spaceId);
  const sa = world.get('star', a), sb = world.get('star', b);
  if (!sa || !sb || sa.space_id !== spaceId || sb.space_id !== spaceId) throw new Error('That star no longer exists.');
  if (a === b) throw new Error('A lane joins two different stars.');
  const have = laneBetween(world, spaceId, a, b);
  if (have) {
    const r = run(world, `Remove the lane between ${sa.name} and ${sb.name}`, (tx) => { tx.remove('star_route', have.id); pruneItemLooks(tx, { routes: new Set([have.id]) }); });
    return { ...r, result: false };
  }
  if (routeCount(world, spaceId) >= MAX_ROUTES) throw new Error(`A star map can hold at most ${MAX_ROUTES.toLocaleString('en')} routes.`);
  const r = run(world, `Add a lane between ${sa.name} and ${sb.name}`, (tx) => insertRoute(tx, spaceId, cfg, { type: 'lane', stops: [{ star: a }, { star: b }] }, world.nextSeq('star_route')));
  return { ...r, result: true };
}

/**
 * Build a network among stars as one step: a route of two stops for every pair the rule joins (see
 * networkPairs). Pairs already joined by a two-stop route of the same type are skipped. Returns the new routes' ids.
 */
export function addNetwork(world: World, spaceId: string, starIds: string[], how: NetworkHow, type = 'lane'): CommandResult<string[]> {
  const { cfg } = starMapOf(world, spaceId);
  checkType(cfg, type);
  const stars = starIds.map((id) => world.get('star', id)).filter((s): s is StarRow => !!s && s.space_id === spaceId).map(decodeStar);
  if (stars.length < 2) throw new Error('Choose at least two stars to join.');
  const have = new Set(world.all('star_route').filter((r) => r.space_id === spaceId && r.type === type).map((r) => decodeRoute(r).stops)
    .filter((st) => st.length === 2 && 'star' in st[0] && 'star' in st[1]).map((st) => pairOf((st[0] as { star: string }).star, (st[1] as { star: string }).star)));
  const pairs = networkPairs(stars, how).filter((p) => !have.has(pairOf(p.a.id, p.b.id)));
  if (!pairs.length) throw new Error(how.kind === 'within' ? `No two of those stars are within ${how.distance} light-years of each other without a route already.` : 'Those stars are already joined.');
  if (routeCount(world, spaceId) + pairs.length > MAX_ROUTES) throw new Error(`That would make more than ${MAX_ROUTES.toLocaleString('en')} routes.`);
  const typeName = (routeTypesOf(cfg.routeTypes).find((t) => t.id === type)?.name ?? 'route').toLowerCase();
  return run(world, `Join ${stars.length} stars with ${pairs.length} ${pairs.length === 1 ? typeName : `${typeName}s`}`, (tx) => {
    let seq = world.nextSeq('star_route');
    return pairs.map((p) => insertRoute(tx, spaceId, cfg, { type, path: 'hops', stops: [{ star: p.a.id }, { star: p.b.id }] }, seq++));
  });
}

/** Add a route type of the map's own. Returns its id. */
export function addRouteType(world: World, spaceId: string, name: string): CommandResult<string> {
  const { cfg } = starMapOf(world, spaceId);
  const n = name.trim().slice(0, 60);
  if (!n) throw new Error('Give the kind of route a name.');
  if (routeTypesOf(cfg.routeTypes).some((t) => t.name.toLowerCase() === n.toLowerCase())) throw new Error(`There is already a kind of route called "${n}".`);
  return run(world, `Add the kind of route "${n}"`, (tx) => {
    const id = newId('rtype');
    writeStarSettings(tx, spaceId, { routeTypes: [...cfg.routeTypes, { id, name: n }] });
    return id;
  });
}

export function renameRouteType(world: World, spaceId: string, id: string, name: string): CommandResult {
  const { cfg } = starMapOf(world, spaceId);
  const old = cfg.routeTypes.find((t) => t.id === id);
  if (!old) throw new Error(BUILTIN_ROUTE_TYPES.some((t) => t.id === id) ? 'The built-in kinds of route keep their names.' : 'That kind of route no longer exists.');
  const n = name.trim().slice(0, 60);
  if (!n) throw new Error('Give the kind of route a name.');
  if (routeTypesOf(cfg.routeTypes).some((t) => t.id !== id && t.name.toLowerCase() === n.toLowerCase())) throw new Error(`There is already a kind of route called "${n}".`);
  return run(world, `Rename the kind of route "${old.name}" to "${n}"`, (tx) => writeStarSettings(tx, spaceId, { routeTypes: cfg.routeTypes.map((t) => (t.id === id ? { id, name: n } : t)) }));
}

/** Delete a route type of the map's own; refused while routes are of that type. */
export function deleteRouteType(world: World, spaceId: string, id: string): CommandResult {
  const { cfg } = starMapOf(world, spaceId);
  const old = cfg.routeTypes.find((t) => t.id === id);
  if (!old) throw new Error(BUILTIN_ROUTE_TYPES.some((t) => t.id === id) ? 'The built-in kinds of route cannot be deleted.' : 'That kind of route no longer exists.');
  const used = world.all('star_route').filter((r) => r.space_id === spaceId && r.type === id).length;
  if (used) throw new Error(`${used === 1 ? 'A route is' : `${used} routes are`} of the kind "${old.name}". Give ${used === 1 ? 'it' : 'them'} another kind first.`);
  return run(world, `Delete the kind of route "${old.name}"`, (tx) => {
    writeStarSettings(tx, spaceId, { routeTypes: cfg.routeTypes.filter((t) => t.id !== id) });
    pruneItemLooks(tx, { routeTypes: new Set([id]) });
  });
}

export interface PlaceInput {
  kind: PlaceKind; starId?: string; x?: number; y?: number; name?: string;
  symbol?: string; text?: string; size?: number; angle?: number; bend?: number; radius?: number;
  opens?: Instant | null; closes?: Instant | null; notes?: string;
}
export type PlacePatch = Partial<PlaceInput> & { visible?: boolean };

const PLACE_WORDS: Record<PlaceKind, string> = { station: 'station', battle: 'battle', fleet: 'fleet', anomaly: 'anomaly', marker: 'marker', text: 'text', range: 'range ring' };

function placeData(kind: PlaceKind, p: { symbol?: string; text?: string; size?: number; angle?: number; bend?: number; radius?: number }, old: Record<string, unknown> = {}): string {
  const d: Record<string, unknown> = { ...old };
  if (p.symbol !== undefined) { if (!PLACE_SYMBOLS.some((x) => x[0] === p.symbol)) throw new Error('There is no such symbol.'); d.symbol = p.symbol; }
  if (p.text !== undefined) d.text = p.text.slice(0, 500);
  if (p.size !== undefined) d.size = Math.max(0.3, Math.min(6, p.size));
  if (p.angle !== undefined) d.angle = ((p.angle % 360) + 540) % 360 - 180;
  if (p.bend !== undefined) d.bend = Math.max(-1, Math.min(1, p.bend));
  if (p.radius !== undefined) { if (!(p.radius > 0) || p.radius > 500) throw new Error('A range is more than 0 and at most 500 light-years.'); d.radius = p.radius; }
  if (kind === 'text' && !String(d.text ?? '').trim()) throw new Error('Write the words first.');
  if (kind === 'range' && d.radius === undefined) d.radius = 5;
  return JSON.stringify(d);
}

function placeWords(r: StarPlaceRow): string {
  const kind = PLACE_WORDS[(PLACE_KIND_IDS.has(r.kind as PlaceKind) ? r.kind : 'marker') as PlaceKind];
  if (r.kind === 'text') { const t = String(decodePlace(r).text).trim(); return `the text "${t.length > 24 ? `${t.slice(0, 24)}…` : t}"`; }
  return r.name.trim() ? `the ${kind} "${r.name.trim()}"` : `a ${kind}`;
}

/** Put a place on the map: at a star, or in open space. Returns its id. */
export function addPlace(world: World, spaceId: string, input: PlaceInput): CommandResult<string> {
  const { cfg } = starMapOf(world, spaceId);
  if (!PLACE_KIND_IDS.has(input.kind)) throw new Error('There is no such kind of place.');
  if (world.all('star_place').filter((p) => p.space_id === spaceId).length >= MAX_ROUTES) throw new Error(`A star map can hold at most ${MAX_ROUTES.toLocaleString('en')} places.`);
  let starId = input.starId ?? '', x = input.x ?? 0, y = input.y ?? 0;
  if (starId) {
    const st = world.get('star', starId);
    if (st?.space_id !== spaceId) throw new Error('That star no longer exists.');
    x = st.x; y = st.y;
  } else {
    if (input.kind === 'range') throw new Error('A range ring is drawn round a star.');
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('A place needs a position.');
    if (Math.hypot(x, y) > cfg.radiusLy + 1e-6) throw new Error(`That is outside the map, which reaches ${cfg.radiusLy} light-years from its centre.`);
  }
  checkDates(input.opens ?? null, input.closes ?? null);
  const data = placeData(input.kind, { symbol: input.kind === 'marker' ? input.symbol ?? 'diamond' : input.symbol, text: input.text, size: input.size, angle: input.angle, bend: input.bend, radius: input.radius });
  const name = (input.name ?? '').trim().slice(0, 120);
  const what = input.kind === 'text' ? `the text "${(input.text ?? '').trim().slice(0, 24)}"` : name ? `the ${PLACE_WORDS[input.kind]} "${name}"` : `a ${PLACE_WORDS[input.kind]}`;
  return run(world, `Add ${what}`, (tx) => {
    const id = newId('place');
    tx.insert('star_place', {
      id, space_id: spaceId, name, kind: input.kind, star_id: starId, x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, data,
      opens: dateText(input.opens ?? null), closes: dateText(input.closes ?? null), notes: input.notes ?? '', visible: 1, created_seq: world.nextSeq('star_place'),
    });
    return id;
  });
}

/** Change a place: what it is, where it is (a star, or open space), its name, symbol, words, size, turn, bend, range, dates or notes. */
export function updatePlace(world: World, id: string, patch: PlacePatch): CommandResult {
  const r = world.get('star_place', id);
  if (!r) throw new Error('That place no longer exists.');
  const { cfg } = starMapOf(world, r.space_id);
  const old = decodePlace(r);
  const next: StarPlaceRow = { ...r };
  const kind = patch.kind ?? old.kind;
  if (!PLACE_KIND_IDS.has(kind)) throw new Error('There is no such kind of place.');
  next.kind = kind;
  if (patch.starId !== undefined && patch.starId) {
    const st = world.get('star', patch.starId);
    if (st?.space_id !== r.space_id) throw new Error('That star no longer exists.');
    next.star_id = st.id; next.x = st.x; next.y = st.y;
  } else if (patch.x !== undefined || patch.y !== undefined || patch.starId === '') {
    const x = patch.x ?? r.x, y = patch.y ?? r.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('A place needs a position.');
    if (Math.hypot(x, y) > cfg.radiusLy + 1e-6) throw new Error(`That is outside the map, which reaches ${cfg.radiusLy} light-years from its centre.`);
    next.star_id = ''; next.x = Math.round(x * 1000) / 1000; next.y = Math.round(y * 1000) / 1000;
  }
  if (next.kind === 'range' && !next.star_id) throw new Error('A range ring is drawn round a star.');
  if (patch.name !== undefined) next.name = patch.name.trim().slice(0, 120);
  const opens = patch.opens !== undefined ? patch.opens : old.opens, closes = patch.closes !== undefined ? patch.closes : old.closes;
  checkDates(opens, closes);
  if (patch.opens !== undefined) next.opens = dateText(patch.opens);
  if (patch.closes !== undefined) next.closes = dateText(patch.closes);
  next.data = placeData(kind, patch, JSON.parse(r.data || '{}') as Record<string, unknown>);
  if (patch.notes !== undefined) next.notes = patch.notes;
  if (patch.visible !== undefined) next.visible = patch.visible ? 1 : 0;
  const keys = Object.keys(patch);
  const moved = keys.every((k) => k === 'x' || k === 'y' || k === 'starId');
  const label = moved ? `Move ${placeWords(r)}` : patch.name !== undefined && keys.length === 1 && next.name ? `Rename ${placeWords(r)} to "${next.name}"`
    : patch.visible !== undefined && keys.length === 1 ? `${patch.visible ? 'Show' : 'Hide'} ${placeWords(r)}` : `Change ${placeWords(r)}`;
  return run(world, label, (tx) => { tx.update('star_place', next); });
}

export function deletePlaces(world: World, ids: string[]): CommandResult {
  const rows = ids.map((id) => world.get('star_place', id)).filter((r): r is StarPlaceRow => !!r);
  if (!rows.length) throw new Error('That place no longer exists.');
  return run(world, rows.length === 1 ? `Delete ${placeWords(rows[0])}` : `Delete ${rows.length} places`, (tx) => {
    for (const r of rows) tx.remove('star_place', r.id);
    pruneItemLooks(tx, { places: new Set(rows.map((r) => r.id)) });
  });
}

export interface RegionInput {
  kind: RegionKind; name?: string; points?: Array<[number, number]>; stars?: string[]; margin?: number;
  opens?: Instant | null; closes?: Instant | null; notes?: string;
}
export type RegionPatch = Partial<RegionInput> & { visible?: boolean };

function regionShape(world: World, spaceId: string, cfg: StarMapSettings, p: { points?: Array<[number, number]>; stars?: string[]; margin?: number }, old: Record<string, unknown> = {}): string {
  const margin = p.margin ?? (typeof old.margin === 'number' ? old.margin : 2.5);
  if (!(margin > 0) || margin > 100) throw new Error('The margin round the stars is more than 0 and at most 100 light-years.');
  if (p.points) {
    const pts = p.points.filter((q) => Number.isFinite(q[0]) && Number.isFinite(q[1])).map((q): [number, number] => [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000]);
    if (pts.length < 3) throw new Error('A region needs at least three points.');
    if (pts.some((q) => Math.hypot(q[0], q[1]) > cfg.radiusLy * 1.5)) throw new Error('That reaches too far outside the map.');
    return JSON.stringify({ points: pts });
  }
  const stars = p.stars ?? (Array.isArray(old.stars) ? old.stars as string[] : null);
  if (stars) {
    const ids = [...new Set(stars)];
    if (!ids.length) throw new Error('Choose the stars the region wraps round.');
    for (const id of ids) if (world.get('star', id)?.space_id !== spaceId) throw new Error('That star no longer exists.');
    return JSON.stringify({ stars: ids, margin });
  }
  if (Array.isArray(old.points)) return JSON.stringify({ points: old.points });
  throw new Error('A region is drawn by hand or wrapped round stars.');
}

const REGION_WORDS: Record<RegionKind, string> = { nebula: 'nebula', hazard: 'hazard', rift: 'rift', zone: 'zone' };
function regionWords(r: StarRegionRow): string {
  const kind = REGION_WORDS[(REGION_KIND_IDS.has(r.kind as RegionKind) ? r.kind : 'zone') as RegionKind];
  return r.name.trim() ? `the ${kind} "${r.name.trim()}"` : `a ${kind}`;
}

/** Make a region: drawn by hand (points) or wrapped round stars. Returns its id. */
export function addRegion(world: World, spaceId: string, input: RegionInput): CommandResult<string> {
  const { cfg } = starMapOf(world, spaceId);
  if (!REGION_KIND_IDS.has(input.kind)) throw new Error('There is no such kind of region.');
  if (world.all('star_region').filter((p) => p.space_id === spaceId).length >= MAX_ROUTES) throw new Error(`A star map can hold at most ${MAX_ROUTES.toLocaleString('en')} regions.`);
  const shape = regionShape(world, spaceId, cfg, input);
  checkDates(input.opens ?? null, input.closes ?? null);
  const name = (input.name ?? '').trim().slice(0, 120);
  return run(world, name ? `Add the ${REGION_WORDS[input.kind]} "${name}"` : `Add a ${REGION_WORDS[input.kind]}`, (tx) => {
    const id = newId('region');
    tx.insert('star_region', {
      id, space_id: spaceId, name, kind: input.kind, shape, opens: dateText(input.opens ?? null), closes: dateText(input.closes ?? null),
      notes: input.notes ?? '', visible: 1, created_seq: world.nextSeq('star_region'),
    });
    return id;
  });
}

export function updateRegion(world: World, id: string, patch: RegionPatch): CommandResult {
  const r = world.get('star_region', id);
  if (!r) throw new Error('That region no longer exists.');
  const { cfg } = starMapOf(world, r.space_id);
  const old = decodeRegion(r);
  const next: StarRegionRow = { ...r };
  if (patch.kind !== undefined) { if (!REGION_KIND_IDS.has(patch.kind)) throw new Error('There is no such kind of region.'); next.kind = patch.kind; }
  if (patch.points || patch.stars || patch.margin !== undefined) next.shape = regionShape(world, r.space_id, cfg, patch, JSON.parse(r.shape || '{}') as Record<string, unknown>);
  if (patch.name !== undefined) next.name = patch.name.trim().slice(0, 120);
  const opens = patch.opens !== undefined ? patch.opens : old.opens, closes = patch.closes !== undefined ? patch.closes : old.closes;
  checkDates(opens, closes);
  if (patch.opens !== undefined) next.opens = dateText(patch.opens);
  if (patch.closes !== undefined) next.closes = dateText(patch.closes);
  if (patch.notes !== undefined) next.notes = patch.notes;
  if (patch.visible !== undefined) next.visible = patch.visible ? 1 : 0;
  const keys = Object.keys(patch);
  const label = patch.name !== undefined && keys.length === 1 && next.name ? `Rename ${regionWords(r)} to "${next.name}"`
    : (patch.points || patch.stars) && keys.length === 1 ? `Reshape ${regionWords(r)}`
      : patch.visible !== undefined && keys.length === 1 ? `${patch.visible ? 'Show' : 'Hide'} ${regionWords(r)}` : `Change ${regionWords(r)}`;
  return run(world, label, (tx) => { tx.update('star_region', next); });
}

export function deleteRegions(world: World, ids: string[]): CommandResult {
  const rows = ids.map((id) => world.get('star_region', id)).filter((r): r is StarRegionRow => !!r);
  if (!rows.length) throw new Error('That region no longer exists.');
  return run(world, rows.length === 1 ? `Delete ${regionWords(rows[0])}` : `Delete ${rows.length} regions`, (tx) => {
    for (const r of rows) tx.remove('star_region', r.id);
    pruneItemLooks(tx, { regions: new Set(rows.map((r) => r.id)) });
  });
}

/**
 * When stars are deleted: they leave the routes that stop at them (a route left with fewer than two
 * stops goes), places at them go, and regions wrapped round them let them go (a region left round no
 * star goes). Undoing the deletion brings all of it back.
 */
function pruneRoutesOfStars(tx: Tx, gone: Set<string>): void {
  const world = tx.world;
  const routesGone = new Set<string>(), placesGone = new Set<string>(), regionsGone = new Set<string>();
  for (const r of world.all('star_route')) {
    const stops = decodeRoute(r).stops;
    if (!stops.some((s) => 'star' in s && gone.has(s.star))) continue;
    const kept = stops.filter((s) => !('star' in s && gone.has(s.star))).filter((s, i, a) => i === 0 || JSON.stringify(s) !== JSON.stringify(a[i - 1]));
    if (kept.length < 2) { tx.remove('star_route', r.id); routesGone.add(r.id); } else tx.update('star_route', { ...r, stops: JSON.stringify(kept) });
  }
  for (const p of world.all('star_place')) if (p.star_id && gone.has(p.star_id)) { tx.remove('star_place', p.id); placesGone.add(p.id); }
  for (const g of world.all('star_region')) {
    const reg = decodeRegion(g);
    if (!reg.stars || !reg.stars.some((id) => gone.has(id))) continue;
    const kept = reg.stars.filter((id) => !gone.has(id));
    if (!kept.length) { tx.remove('star_region', g.id); regionsGone.add(g.id); } else tx.update('star_region', { ...g, shape: JSON.stringify({ stars: kept, margin: reg.margin }) });
  }
  if (routesGone.size || placesGone.size || regionsGone.size) pruneItemLooks(tx, { routes: routesGone, places: placesGone, regions: regionsGone });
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
  if (s.level === 'routeKind') {
    const own = world.all('map_space').flatMap((sp) => (isStarMap(sp) ? starMapSettings(sp)?.routeTypes ?? [] : []));
    const name = routeTypesOf(own).find((t) => t.id === s.id)?.name ?? 'route';
    return `the look of every ${name.toLowerCase()}`;
  }
  if (s.level === 'route') { const r = world.get('star_route', s.id); return r ? `the look of ${routeWords(world, r)}` : 'the look of a route'; }
  if (s.level === 'place') { const r = world.get('star_place', s.id); return r ? `the look of ${placeWords(r)}` : 'the look of a place'; }
  if (s.level === 'region') { const r = world.get('star_region', s.id); return r ? `the look of ${regionWords(r)}` : 'the look of a region'; }
  return `the look of "${world.get('entity', s.id)?.name ?? ''}"`;
}

function checkScope(world: World, spaceId: string, s: LookScope): void {
  if (s.level === 'group' && world.get('star_group', s.id)?.space_id !== spaceId) throw new Error('That group no longer exists.');
  if (s.level === 'star' && world.get('star', s.id)?.space_id !== spaceId) throw new Error('That star no longer exists.');
  if (s.level === 'power' && !world.get('entity', s.id)) throw new Error('That power no longer exists.');
  if (s.level === 'routeKind' && !routeTypesOf(starMapOf(world, spaceId).cfg.routeTypes).some((t) => t.id === s.id)) throw new Error('That kind of route no longer exists.');
  if (s.level === 'route' && world.get('star_route', s.id)?.space_id !== spaceId) throw new Error('That route no longer exists.');
  if (s.level === 'place' && world.get('star_place', s.id)?.space_id !== spaceId) throw new Error('That place no longer exists.');
  if (s.level === 'region' && world.get('star_region', s.id)?.space_id !== spaceId) throw new Error('That region no longer exists.');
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
  pruneItemLooks(tx, gone);
}

/** After deletions: what a look set for any item (or kind of route) that no longer exists goes too. */
function pruneItemLooks(tx: Tx, gone: { stars?: Set<string>; groups?: Set<string>; powers?: Set<string>; routes?: Set<string>; places?: Set<string>; regions?: Set<string>; routeTypes?: Set<string> }): void {
  const test = (set: Set<string> | undefined) => (set?.size ? (id: string) => !set.has(id) : undefined);
  const has = {
    stars: test(gone.stars), groups: test(gone.groups), powers: test(gone.powers), routes: test(gone.routes),
    places: test(gone.places), regions: test(gone.regions), routeKinds: test(gone.routeTypes),
  };
  if (!Object.values(has).some(Boolean)) return;
  for (const space of tx.world.all('map_space')) {
    if (!isStarMap(space)) continue;
    const look = mapLook(space);
    const next = prunedLook(look, has);
    if (itemCount(next) !== itemCount(look)) writeLook(tx, space.id, next);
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
