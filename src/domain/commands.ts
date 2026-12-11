// Domain commands: every user action is one of these. Each runs inside a transaction against the
// in-memory world and returns the exact row diffs to save (and to undo). Commands never draw anything.
import { appearanceOf, galaxyRenderOf, galaxyShapeKey, type GalaxyAppearance, type GalaxyRender } from '../space/galaxy-look.ts';
import { layerBordersOf, COAST_BORDERS, type LayerBorders, type CoastBorder } from '../render-engine/border-look.ts';
import { countryLookOf, layerLookOf, lookPresetsOf, type CountryLook, type LayerLook, type LookPreset } from '../render-engine/country-look.ts';
import { calendarProblems, type CalendarDef } from '../core-time/index.ts';
import { World, Tx, newId } from '../world-model/world.ts';
import {
  Engine, canonicalFaces, leafDescendants, childrenMap, hashFaces, parseJSON, effectTime, eventStart, type Resolution, type TransitionSpec, type AnnexIntent, type PlaceIntent, type RenameIntent, type ShapeIntent, type RelateIntent, type SystemIntent, type LaneIntent, laneKey, type FeatureAnimStyle, isFeatureAnim,
} from '../temporal-engine/engine.ts';
import { type Instant, type Calendar, toStore, fromStore, NEG_INF, compare, isFiniteInstant, add, addMs, diff, stepDate, MS_PER_DAY } from '../core-time/index.ts';
import { branchAt, branchCuts, seenAt, branchName, branchAndBelow, branchLine } from '../temporal-engine/branches.ts';
import {
  BASE_EVENT_ID, MAIN_BRANCH, SCHEMA_VERSION, baseEventOf, isBaseEvent, type RowDiff, type EffectRow, type EventRow, type EntityRow, type LayerKind, type FeatureRow, type RelationRow, type MapSpaceRow,
} from '../world-model/schema.ts';
import { type Vec3, vecToLonLat, normalize, lonLatToVec, angle, arcDirectionAtEnd } from '../geo-kernel/vec.ts';
import { TopologyError, type PathStep } from '../geo-kernel/arrangement.ts';
import { worldSettings, terrainSourceOf, simOf, calendarOfSpace, EARTH_RADIUS_KM, type BasemapSource, type ShowSet, type ShowSettings } from '../world-model/world-settings.ts';
import { frontSourceOf } from '../render-engine/front-source.ts';
import { buildFrontField, frontLines, reachedAt } from '../render-engine/front-field.ts';
import { borderShiftSteps, shiftDates, MAX_SHIFT_STEPS, type ShiftStep } from './border-shifts.ts';
import { definitionOf, definitionProblems, canonicalDefinition, type PlanetDefinition } from '../planet/model/definition.ts';
import { skyLookOf, presetLook, type SkyLook } from '../space/sky-look.ts';
import { solarRowOf, type SolarRow } from '../space/solar.ts';
import { FIRST_OWN_ID } from '../space/own-system.ts';
import { terrainLookOf, DEFAULT_TERRAIN_LOOK, type TerrainLook } from '../terrain/look.ts';
import { cleanSeaLevel, type SeaLevelPoint } from '../terrain/sea-level.ts';
import { planetParamsOf, PLANET_PRESETS, type PlanetParams } from '../terrain/planet.ts';
import { cleanStamps, isSculptTool, SCULPT_TOOLS, type TerrainStamp } from '../terrain/sculpt.ts';
import { BIOMES } from '../terrain/biomes.ts';
import { resolvePointStyle, type LabelStyle, type CountryLabel, type PointStyle, resolveCityStyle, type CityStyle } from '../render-engine/label-style.ts';
import { DEFAULT_FEATURE_STYLE, isFeatureKind, type FeatureKind, type FeatureStyle } from '../render-engine/feature-style.ts';
import { relationKind, isRelationKind, type RelationKind } from './relations.ts';
import { drawingOf, drawingsOf, shapeOf, nextDrawingName, NEW_DRAWING, MOST_DRAWINGS, MOST_SHAPES, type Drawing, type DrawShape } from './drawings.ts';
import { groupStyle } from './group-looks.ts';
import { DEFAULT_SOURCES, fieldLayerStyleOf, fieldSourceOf, isFieldType, FIELD_TYPES, type FieldSource, type FieldType } from './fields.ts';
import { planDisaster, isDisasterId, lookChecked, oldLook, DISASTERS, type DisasterId, type DisasterLook } from './disasters.ts';
import { disasterThings, disasterTagOf, type DisasterTag, type DisasterThing } from './disaster-things.ts';
import { MOST_SCATTERED, SIZE_STEPS, sizeAtStep, type Scatter } from './scatter.ts';
import { cleanIcon, type CharacterIcon, type RouteStyle } from '../render-engine/icons.ts';
import type { TerritoryFill, FrontTeeth } from '../render-engine/map-renderer.ts';
export type { CharacterIcon } from '../render-engine/icons.ts';
import { cleanStatistics, type Statistic } from '../presentation/statistics.ts';
export { FEATURE_KINDS, DEFAULT_FEATURE_STYLE, isFeatureKind, featureStyle, type FeatureKind, type FeatureStyle } from '../render-engine/feature-style.ts';
import { featureStyle as featureLook } from '../render-engine/feature-style.ts';
import { cityFilterOf, placeMeta, placeMetaOf, sameCity, type CityFilter, type TodayPlace } from './places.ts';
import { ringFromMapPoints } from '../render-engine/stroke.ts';
import { zoneFinder } from './reach.ts';
import { TRANSITION_LOOKS } from '../presentation/sequence.ts';
import { flatRadiusKm } from '../render-engine/camera.ts';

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

/**
 * Initial content of a new project: types, the base-world event and a first world (null: none, D235: the first map is
 * chosen in Map Studio's gallery; its id is then '').
 */
export function seedProject(world: World, name: string, firstWorld: { name: string; radiusKm: number } | null = { name: 'Earth', radiusKm: 6371.0088 }): CommandResult<{ spaceId: string }> {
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
    return { spaceId: firstWorld ? createWorldIn(tx, firstWorld.name, firstWorld.radiusKm, 'natural-earth') : '' };
  });
}

/**
 * A flat map (a city, a region): a plan of the given width, with no geography. Stored as a small part
 * of a large sphere (see camera.ts FLAT_EXTENT_DEG), so it uses the same kernel at no extra cost.
 */
export function createFlatMap(world: World, name: string, widthKm: number): CommandResult<string> {
  if (!(widthKm > 0) || widthKm > 5000) throw new Error('A flat map is between a few metres and 5,000 km wide.');
  return run(world, `Create flat map "${name}"`, (tx) => createWorldIn(tx, name, flatRadiusKm(widthKm), 'none', { kind: 'flat', widthKm }));
}

export function createWorldIn(tx: Tx, name: string, radiusKm: number, basemap: BasemapSource, flat?: { kind: 'flat'; widthKm: number }): string {
  const w = tx.world;
  const spaceId = newId('space');
  const bodyId = newId('ent');
  tx.insert('entity', { id: bodyId, type_id: 'body', branch_id: MAIN_BRANCH, name, color: '#7a8b99', notes: '', created_seq: w.nextSeq('entity'), style: '{}', group_id: '' });
  const root = w.ids.next('face');
  tx.insert('map_space', {
    id: spaceId, name, kind: flat ? 'plane' : 'sphere', body_id: bodyId, radius_m: radiusKm * 1000, unit: null, parent_space_id: null,
    root_face: root, sort_order: w.all('map_space').length,
    settings: JSON.stringify(flat ? { projection: 'flat', basemap: 'none', widthKm: flat.widthKm } : { projection: 'equirectangular', basemap }),
  });
  tx.insert('face', { id: root, space_id: spaceId, parent_id: null, is_leaf: 1 });
  tx.insert('layer', {
    id: newId('layer'), space_id: spaceId, kind: 'partition', name: 'Political', sort_order: 0, visible: 1,
    style: JSON.stringify({ fillOpacity: 0.78, borderWidth: 1.4 }), export_pass: 'political',
  });
  return spaceId;
}

/**
 * A generated planet (D97): a round map whose terrain is made from the settings given (the same every
 * time), shown in its preset's colours.
 */
export function createPlanet(world: World, name: string, radiusKm: number, params: PlanetParams): CommandResult<string> {
  if (!(radiusKm > 0)) throw new Error('A round map needs a positive radius.');
  const planet = planetParamsOf(params);
  if (!planet) throw new Error('Those are not settings for a planet.');
  const preset = PLANET_PRESETS[planet.preset];
  return run(world, `Create planet "${name}"`, (tx) => {
    const id = createWorldIn(tx, name, radiusKm, 'none');
    const space = tx.world.get('map_space', id)!;
    tx.update('map_space', { ...space, settings: JSON.stringify({ ...worldSettings(space), planet, terrain: terrainLookOf({ palette: preset.palette, relief: preset.relief }) }) });
    return id;
  });
}

/**
 * A simulated planet (D156): a round map of the planet's radius whose land and sea, mountains and sea floor at
 * the moment shown come from the simulated history of its definition (the same every time), drawn with relief.
 */
export function createSimPlanet(world: World, name: string, definition: PlanetDefinition): CommandResult<string> {
  // (Checked as given: reading it back would bring values into their ranges silently.)
  const problems = definitionProblems(definition);
  if (problems.length) throw new Error(problems[0]);
  const def = definitionOf(definition);
  if (!def) throw new Error('That is not a planet that can be simulated.');
  return run(world, `Create planet "${name}"`, (tx) => {
    const id = createWorldIn(tx, name, def.body.radiusKm, 'none');
    const space = tx.world.get('map_space', id)!;
    // (D271: a planet of the second calculation is seen as from space, its land by what covers it; one of the first
    // is drawn by its heights, as its maps were made.)
    tx.update('map_space', { ...space, settings: JSON.stringify({ ...worldSettings(space), sim: { definition: canonicalDefinition({ ...def, name }) }, terrain: terrainLookOf({ palette: def.engine === 2 ? 'satellite' : 'natural', relief: true, detail: false }) }) });
    return id;
  });
}

/** A simulated planet's definition changed (D156): its history is simulated again from it. */
export function setSimDefinition(world: World, spaceId: string, definition: PlanetDefinition): CommandResult<void> {
  const space = world.get('map_space', spaceId);
  if (!space || !simOf(space)) throw new Error('Only a simulated planet has a definition.');
  const problems = definitionProblems(definition);
  if (problems.length) throw new Error(problems[0]);
  const def = definitionOf(definition);
  if (!def) throw new Error('That is not a planet that can be simulated.');
  return run(world, `Change the planet "${space.name}"`, (tx) => {
    tx.update('map_space', { ...space, radius_m: def.body.radiusKm * 1000, settings: JSON.stringify({ ...worldSettings(space), sim: { definition: canonicalDefinition(def) } }) });
  });
}

/**
 * A map of the Earth through geological time (D134): the Earth's radius, no present-day geography; its land
 * and sea, mountains and sea floor at the moment shown, from 540 million years ago to today, drawn with relief.
 */
export function createPaleoEarth(world: World, name: string): CommandResult<string> {
  return run(world, `Create map "${name}"`, (tx) => {
    const id = createWorldIn(tx, name, EARTH_RADIUS_KM, 'none');
    const space = tx.world.get('map_space', id)!;
    tx.update('map_space', { ...space, settings: JSON.stringify({ ...worldSettings(space), paleo: true, terrain: terrainLookOf({ palette: 'natural', relief: true, detail: false }) }) });
    return id;
  });
}

/**
 * Makes a planet anew from other settings (D97): its terrain changes everywhere, its history stays. A round map
 * with no terrain of its own (no Earth under it) becomes a generated planet, in its preset's colours (D179).
 */
export function setWorldPlanet(world: World, spaceId: string, params: PlanetParams): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  const source = terrainSourceOf(space);
  const blank = source === null && space.kind === 'sphere';
  if (source !== 'planet' && !blank) throw new Error('Only a generated planet can be made anew.');
  const planet = planetParamsOf(params);
  if (!planet) throw new Error('Those are not settings for a planet.');
  const preset = PLANET_PRESETS[planet.preset];
  return run(world, blank ? `Make "${space.name}" a planet` : `Make "${space.name}" anew`, (tx) => {
    tx.update('map_space', { ...space, settings: JSON.stringify({ ...worldSettings(space), planet, ...(blank ? { terrain: terrainLookOf({ palette: preset.palette, relief: preset.relief }) } : {}) }) });
  });
}

/**
 * A stroke of the sculpting brush (D98), kept in the base world (`from` null) or from a date on: one
 * undoable step. Its path is rounded to about a metre and kept to 600 points at most.
 */
export function addTerrainStamp(world: World, spaceId: string, stamp: Omit<TerrainStamp, 'id'>): CommandResult<string> {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  if (!terrainSourceOf(space)) throw new Error('Only maps of the Earth and generated planets have terrain to sculpt.');
  if (!isSculptTool(stamp.tool)) throw new Error(`Unknown sculpting brush: ${String(stamp.tool)}`);
  let path = (stamp.path ?? []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[1]) <= 90).map(([lon, lat]) => [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5] as [number, number]);
  if (!path.length) throw new Error('A stroke needs at least one place on the map.');
  if (path.length > 600) { const step = path.length / 600; path = Array.from({ length: 600 }, (_, i) => path[Math.min(path.length - 1, Math.round(i * step))]); }
  if (!(stamp.radiusKm > 0) || !Number.isFinite(stamp.strength)) throw new Error('A stroke needs a size and a strength.');
  if (stamp.tool === 'biome' && !(typeof stamp.biome === 'string' && stamp.biome in BIOMES)) throw new Error('Choose a biome to paint.');
  const settings = worldSettings(space);
  return run(world, `Sculpt the terrain (${SCULPT_TOOLS.find((t) => t.id === stamp.tool)!.name.toLowerCase()})`, (tx) => {
    const id = newId('stamp');
    const next = [...cleanStamps(settings.sculpt), ...cleanStamps([{ ...stamp, id, path }])];
    tx.update('map_space', { ...space, settings: JSON.stringify({ ...settings, sculpt: next }) });
    return id;
  });
}

/**
 * Changes a stroke kept on a map (D220: a river's points, its settings, its valley, another shape of it): one undoable
 * step. Its count of changes goes up, so what was worked out from it is worked out again.
 */
export function updateTerrainStamp(world: World, spaceId: string, id: string, patch: Partial<Pick<TerrainStamp, 'path' | 'river' | 'radiusKm' | 'strength' | 'seed'>>): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  const settings = worldSettings(space);
  const all = cleanStamps(settings.sculpt);
  const old = all.find((st) => st.id === id);
  if (!old) throw new Error('That stroke is no longer on the map.');
  const path = patch.path ? patch.path.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[1]) <= 90).map(([lon, lat]) => [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5] as [number, number]) : old.path;
  if (old.tool === 'river' && path.length < 2) throw new Error('A river needs two points at least: its source and its mouth.');
  const [next] = cleanStamps([{ ...old, ...patch, path, rev: (old.rev ?? 0) + 1 }]);
  if (!next) throw new Error('Those are not settings for this stroke.');
  return run(world, old.tool === 'river' ? 'Change a river' : 'Change a stroke of the terrain', (tx) => {
    tx.update('map_space', { ...space, settings: JSON.stringify({ ...settings, sculpt: all.map((st) => (st.id === id ? next : st)) }) });
  });
}

/** Takes one stroke away from a map (D220: a river), in one undoable step. */
export function removeTerrainStamp(world: World, spaceId: string, id: string): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  const settings = worldSettings(space);
  const all = cleanStamps(settings.sculpt);
  const old = all.find((st) => st.id === id);
  if (!old) throw new Error('That stroke is no longer on the map.');
  return run(world, old.tool === 'river' ? 'Remove a river' : 'Remove a stroke of the terrain', (tx) => {
    tx.update('map_space', { ...space, settings: JSON.stringify({ ...settings, sculpt: all.filter((st) => st.id !== id) }) });
  });
}

/** Takes every sculpting stroke away (D98), in one undoable step. */
export function clearTerrainStamps(world: World, spaceId: string): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  const { sculpt: _old, ...rest } = worldSettings(space);
  return run(world, `Remove the sculpting of "${space.name}"`, (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify(rest) }); });
}

/**
 * A map of the stars around the Sun (D110): the HYG database's stars within 50 light-years, seen in
 * three dimensions. It keeps an empty parcel map, like every map, so that what asks for one finds it.
 */
export function createSpaceMap(world: World, name: string, catalogue: 'nearby' | 'solar' | 'invented' | 'galaxy' = 'nearby', invented?: { seed: number; count: number; radiusLy: number; shape: 'sphere' | 'disc' }, galaxy?: GalaxyChoice, own = false): CommandResult<string> {
  if (catalogue === 'invented' && (!invented || !(invented.count >= 2 && invented.count <= 3000) || !(invented.radiusLy >= 5 && invented.radiusLy <= 5000))) throw new Error('An invented star map has between 2 and 3,000 stars, within 5 to 5,000 light-years.');
  if (catalogue === 'galaxy') checkGalaxy(galaxy);
  return run(world, catalogue === 'solar' ? `Create solar system map "${name}"` : catalogue === 'galaxy' ? `Create galaxy map "${name}"` : `Create star map "${name}"`, (tx) => {
    const id = createWorldIn(tx, name, 6371.0088, 'none');
    const space = tx.world.get('map_space', id)!;
    // (A new solar system, D208: true to scale, as photographed, side by side as a poster.)
    // (A solar system of one's own, D408: nothing in it; every orbit with room, until true distances are asked for.)
    const sp = catalogue === 'solar' && own ? { catalogue: 'solar', radiusLy: 50, scale: 'compressed', look: presetLook('photographic'), own: { bodies: [], next: FIRST_OWN_ID } }
      : catalogue === 'solar' ? { catalogue: 'solar', radiusLy: 50, scale: 'true', look: presetLook('photographic'), row: { sizes: 'poster', spacing: 'even', moons: 'none', chosen: [] } }
      : catalogue === 'invented' ? { catalogue: 'invented', radiusLy: invented!.radiusLy, invented: { ...invented, seed: Math.round(invented!.seed), count: Math.round(invented!.count) } }
      : catalogue === 'galaxy' ? { catalogue: 'galaxy', radiusLy: galaxy!.kind === 'milkyway' ? 60000 : Math.round(galaxy!.radiusLy * 1.2), galaxy: { ...galaxy!, seed: Math.round(galaxy!.seed), systems: Math.round(galaxy!.systems), arms: Math.round(galaxy!.arms) } }
      : { catalogue: 'nearby', radiusLy: 50 };
    tx.update('map_space', { ...space, kind: 'space', settings: JSON.stringify({ projection: 'equirectangular', basemap: 'none', space: sp }) });
    return id;
  });
}

/** A galaxy map's settings (D116): the Milky Way or one's own, how many star systems, its arms, size and bar. */
export interface GalaxyChoice { kind: 'milkyway' | 'invented'; seed: number; systems: number; arms: number; pitch: number; radiusLy: number; bar: boolean }
function checkGalaxy(g: GalaxyChoice | undefined): void {
  if (!g || !(g.systems >= 0 && g.systems <= 5000)) throw new Error('A galaxy map has up to 5,000 star systems.');
  if (g.kind === 'invented' && (!(g.arms >= 1 && g.arms <= 8) || !(g.pitch >= 4 && g.pitch <= 40) || !(g.radiusLy >= 1000 && g.radiusLy <= 500000))) throw new Error('A galaxy of your own has 1 to 8 arms wound at 4° to 40°, and a radius of 1,000 to 500,000 light-years.');
}

/**
 * A galaxy map made again from other settings (D116): other star systems, or for one's own another
 * shape. Systems keep their numbers, so what is held and the lanes stay with the same numbers.
 */
export function setGalaxy(world: World, spaceId: string, galaxy: GalaxyChoice): CommandResult {
  const space = world.get('map_space', spaceId);
  const o = space ? (worldSettings(space) as { space?: Record<string, unknown> }) : null;
  if (!space || space.kind !== 'space' || o?.space?.catalogue !== 'galaxy') throw new Error('Only a galaxy map can be made again.');
  checkGalaxy(galaxy);
  const before = (o.space.galaxy ?? {}) as Record<string, unknown>;
  const next: Record<string, unknown> = { ...galaxy, seed: Math.round(galaxy.seed), systems: Math.round(galaxy.systems), arms: Math.round(galaxy.arms) };
  // (Its look in three dimensions stays; its render too while it still shows the galaxy's shape, D391.)
  if (before.appearance) next.appearance = before.appearance;
  const render = galaxyRenderOf(before.render);
  if (render && render.shape === galaxyShapeKey(next as unknown as GalaxyChoice)) next.render = before.render;
  return run(world, 'Make the galaxy again', (tx) => tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, radiusLy: galaxy.kind === 'milkyway' ? 60000 : Math.round(galaxy.radiusLy * 1.2), galaxy: next } }) }));
}

/** A galaxy map's settings as kept, or an error for any other map. */
function galaxyMap(world: World, spaceId: string): { space: MapSpaceRow; o: { space: Record<string, unknown> } & Record<string, unknown>; galaxy: Record<string, unknown> } {
  const space = world.get('map_space', spaceId);
  const o = space ? (worldSettings(space) as { space?: Record<string, unknown> }) : null;
  if (!space || space.kind !== 'space' || o?.space?.catalogue !== 'galaxy') throw new Error('Only a galaxy map has a galaxy to draw.');
  return { space, o: o as { space: Record<string, unknown> } & Record<string, unknown>, galaxy: { ...(o.space.galaxy as Record<string, unknown>) } };
}

/**
 * A galaxy map's render (D391): the picture made from the working view, kept with the project, that the map shows
 * flat; or none (the map is seen in three dimensions again). The picture's file stays in the project, so undo brings
 * the render back.
 */
export function setGalaxyRender(world: World, spaceId: string, render: GalaxyRender | null): CommandResult {
  const { space, o, galaxy } = galaxyMap(world, spaceId);
  if (render) {
    const r = galaxyRenderOf(render);
    if (!r) throw new Error('That is not a render of the galaxy.');
    galaxy.render = r;
  } else delete galaxy.render;
  delete galaxy.baked;
  return run(world, render ? 'Render the galaxy' : 'Remove the galaxy\'s render', (tx) => tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, galaxy } }) }));
}

/** How a galaxy map's galaxy looks in three dimensions (D391): its brightness, dust, gas, stars, glow. */
export function setGalaxyAppearance(world: World, spaceId: string, appearance: Partial<GalaxyAppearance>, label = 'Change how the galaxy looks'): CommandResult {
  const { space, o, galaxy } = galaxyMap(world, spaceId);
  galaxy.appearance = appearanceOf({ ...appearanceOf(galaxy.appearance), ...appearance });
  return run(world, label, (tx) => tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, galaxy } }) }));
}

/**
 * A galaxy map's picture baked or not (D193): painted at full detail and kept as one picture, or the draft
 * made while working. The galaxy itself, what is held in it and its lanes stay as they are.
 */
export function setGalaxyBaked(world: World, spaceId: string, baked: boolean): CommandResult {
  const space = world.get('map_space', spaceId);
  const o = space ? (worldSettings(space) as { space?: Record<string, unknown> }) : null;
  if (!space || space.kind !== 'space' || o?.space?.catalogue !== 'galaxy') throw new Error('Only a galaxy map has a picture to bake.');
  const galaxy = { ...(o.space.galaxy as Record<string, unknown>) };
  if (baked) galaxy.baked = true; else delete galaxy.baked;
  return run(world, baked ? 'Bake the galaxy' : 'Draw the galaxy as a draft', (tx) => tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, galaxy } }) }));
}

/**
 * An invented star map made again from other settings (D114): another seed, more or fewer stars, another
 * size or shape. Stars keep their numbers, so what is held and the lanes stay with the same numbers.
 */
export function setInventedStars(world: World, spaceId: string, invented: { seed: number; count: number; radiusLy: number; shape: 'sphere' | 'disc' }): CommandResult {
  const space = world.get('map_space', spaceId);
  const o = space ? (worldSettings(space) as { space?: Record<string, unknown> }) : null;
  if (!space || space.kind !== 'space' || o?.space?.catalogue !== 'invented') throw new Error('Only an invented star map can be made again.');
  if (!(invented.count >= 2 && invented.count <= 3000) || !(invented.radiusLy >= 5 && invented.radiusLy <= 5000)) throw new Error('An invented star map has between 2 and 3,000 stars, within 5 to 5,000 light-years.');
  return run(world, 'Make the stars again', (tx) => tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, radiusLy: invented.radiusLy, invented: { ...invented, seed: Math.round(invented.seed), count: Math.round(invented.count) } } }) }));
}

/** How a space map looks (D130, D131, D132): its stars, sky, grid and names, a flat chart, its realms; one undo step. */
export function setSkyLook(world: World, spaceId: string, look: SkyLook, label = 'Change how the stars look'): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space || space.kind !== 'space') throw new Error('That is not a map of space.');
  const o = worldSettings(space) as { space?: Record<string, unknown> };
  return run(world, label, (tx) => tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, look: skyLookOf(look) } }) }));
}

/** How a solar system map lays out its bodies (D133): where they are, with their orbits, or side by side. */
export function setSolarLayout(world: World, spaceId: string, layout: 'orbits' | 'side-by-side'): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space || space.kind !== 'space') throw new Error('That is not a map of space.');
  const o = worldSettings(space) as { space?: Record<string, unknown> };
  if (o.space?.catalogue !== 'solar') throw new Error('Only the solar system can be laid out side by side.');
  if (o.space.own) throw new Error('A solar system of your own is shown by its orbits: side by side is the real one\'s.');
  return run(world, layout === 'side-by-side' ? 'The solar system side by side' : 'The solar system as it moves', (tx) => tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, layout } }) }));
}

/** How the side-by-side solar system is drawn (D192): the bodies' sizes, the spacing of the row, which moons. */
export function setSolarRow(world: World, spaceId: string, row: SolarRow): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space || space.kind !== 'space') throw new Error('That is not a map of space.');
  const o = worldSettings(space) as { space?: Record<string, unknown> };
  if (o.space?.catalogue !== 'solar') throw new Error('Only the solar system can be laid out side by side.');
  if (o.space.own) throw new Error('A solar system of your own is shown by its orbits: side by side is the real one\'s.');
  return run(world, 'Change the solar system side by side', (tx) => tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, row: solarRowOf(row) } }) }));
}

/** How a solar system map draws its distances (D113): true, or compressed so the inner planets have room. */
export function setSolarScale(world: World, spaceId: string, scale: 'true' | 'compressed'): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space || space.kind !== 'space') throw new Error('That is not a map of space.');
  const o = worldSettings(space) as { space?: Record<string, unknown> };
  if (o.space?.catalogue !== 'solar') throw new Error('Only the solar system has a choice of scale.');
  return run(world, scale === 'true' ? 'Distances true to scale' : 'Distances compressed', (tx) => tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, scale } }) }));
}

export function createWorld(world: World, name: string, radiusKm: number, basemap: BasemapSource = 'none'): CommandResult<string> {
  if (!(radiusKm > 0)) throw new Error('A round map needs a positive radius.');
  return run(world, `Create map "${name}"`, (tx) => createWorldIn(tx, name, radiusKm, basemap));
}

/** Show or hide Earth's geography (Natural Earth) under a world's territories. */
export function setWorldBasemap(world: World, spaceId: string, basemap: BasemapSource): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  const label = basemap === 'none' ? `Hide Earth's geography on "${space.name}"` : `Show Earth's geography on "${space.name}"`;
  return run(world, label, (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify({ ...worldSettings(space), basemap }) }); });
}

/** What a map shows while working and in exports, and its smallest lake (D84). */
export function setWorldShow(world: World, spaceId: string, patch: { working?: ShowSet; export?: ShowSet; minLakeKm2?: number; cities?: CityFilter }): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  const cur = worldSettings(space).show ?? {};
  const show: ShowSettings = {
    ...cur,
    ...(patch.working ? { working: { ...cur.working, ...patch.working } } : {}),
    ...(patch.export ? { export: { ...cur.export, ...patch.export } } : {}),
    ...(patch.minLakeKm2 !== undefined ? { minLakeKm2: Math.max(0, patch.minLakeKm2) } : {}),
    ...(patch.cities !== undefined ? { cities: cityFilterOf(patch.cities) } : {}),
  };
  return run(world, `Change what "${space.name}" shows`, (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify({ ...worldSettings(space), show }) }); });
}

/** Turns a world's terrain on (with the look given, completed with the defaults), changes its look, or (null) turns it off (D95). */
/**
 * (D396) Whether presentation and exports show a map's terrain: the View button's choice in Presentation. Turned on
 * for a map that has no terrain look yet, the map takes its first look, and its working view stays as it was (the
 * View button's own there).
 */
export function setExportTerrain(world: World, spaceId: string, on: boolean): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  const source = terrainSourceOf(space);
  if (on && !source) throw new Error('Only maps of the Earth and generated planets have terrain.');
  const settings = worldSettings(space), cur = terrainLookOf(settings.terrain), show = settings.show ?? {};
  const first = on && !cur;
  const next = {
    ...settings,
    ...(first ? { terrain: terrainLookOf({ ...DEFAULT_TERRAIN_LOOK, ...(source === 'earth' ? { rich: true } : {}) }) } : {}),
    show: { ...show, export: { ...show.export, terrain: on }, ...(first ? { working: { ...show.working, terrain: false } } : {}) },
  };
  return run(world, on ? `Show the terrain of "${space.name}" in presentation and exports` : `Hide the terrain of "${space.name}" in presentation and exports`,
    (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify(next) }); });
}

export function setWorldTerrain(world: World, spaceId: string, patch: Partial<TerrainLook> | null): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  if (patch && !terrainSourceOf(space)) throw new Error('Only maps of the Earth and generated planets have terrain.');
  const settings = worldSettings(space);
  const cur = terrainLookOf(settings.terrain);
  // (D359) The richer relief is the Earth's alone, and an Earth map's terrain is turned on with it (the user's choice
  // of 8 December 2026); a look kept before stays as it was.
  const earth = terrainSourceOf(space) === 'earth';
  const next = patch ? terrainLookOf({ ...(cur ?? { ...DEFAULT_TERRAIN_LOOK, ...(earth ? { rich: true } : {}) }), ...patch }) : null;
  if (next?.rich && !earth) delete next.rich;
  const { terrain: _old, ...rest } = settings;
  const label = !patch ? `Hide the terrain of "${space.name}"` : cur ? `Change the terrain of "${space.name}"` : `Show the terrain of "${space.name}"`;
  return run(world, label, (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify(next ? { ...rest, terrain: next } : rest) }); });
}

/** Gives a map a calendar of its own (D149), or (null) the Gregorian again. Nothing stored is changed: only how its dates are written. */
export function setMapCalendar(world: World, spaceId: string, def: CalendarDef | null): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  if (def) {
    const problems = calendarProblems(def);
    if (problems.length) throw new Error(problems[0]);
  }
  const { calendar: _old, ...rest } = worldSettings(space);
  const label = def ? `Give "${space.name}" the ${def.name} calendar` : `Use the Gregorian calendar for "${space.name}"`;
  return run(world, label, (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify(def ? { ...rest, calendar: def } : rest) }); });
}

/** Where a map's light comes from (D186): every shadow and bevel taking the map's light turns with it. */
export function setMapLight(world: World, spaceId: string, angle: number): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  if (!Number.isFinite(angle)) throw new Error('The light needs an angle.');
  const a = ((Math.round(angle) % 360) + 360) % 360;
  return run(world, `The light from ${a}°`, (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify({ ...worldSettings(space), light: a }) }); });
}

/** A map's statistics (D171): numbers kept over time and shown in shots' texts as "{name}". The whole list, in one step. */
export function setMapStatistics(world: World, spaceId: string, stats: Statistic[]): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  const clean = cleanStatistics(stats);
  const names = new Set<string>();
  for (const st of clean) {
    const k = st.name.toLowerCase();
    if (k === 'date') throw new Error('"date" already shows the date: give the statistic another name.');
    if (names.has(k)) throw new Error(`Two statistics are called "${st.name}".`);
    names.add(k);
  }
  const { statistics: _old, ...rest } = worldSettings(space);
  return run(world, 'Change statistics', (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify(clean.length ? { ...rest, statistics: clean } : rest) }); });
}

/** Sets a world's sea level over time (D96): the whole list of dated levels, in one step; none for today's. */
export function setWorldSeaLevel(world: World, spaceId: string, points: SeaLevelPoint[]): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  if (!terrainSourceOf(space)) throw new Error('Only maps of the Earth and generated planets have a sea level.');
  const clean = cleanSeaLevel(points);
  if (clean.length !== points.length && points.some((p) => !Number.isFinite(p?.day) || !Number.isFinite(p?.m))) throw new Error('A sea level needs a date and a height in metres.');
  const { seaLevel: _old, ...rest } = worldSettings(space);
  return run(world, `Change the sea level of "${space.name}"`, (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify(clean.length ? { ...rest, seaLevel: clean } : rest) }); });
}

export function createLayer(world: World, spaceId: string, name: string, kind: LayerKind = 'partition'): CommandResult<string> {
  return run(world, `Create layer "${name}"`, (tx) => {
    const id = newId('layer');
    const order = world.all('layer').filter((l) => l.space_id === spaceId).length;
    const style = kind === 'partition' ? { fillOpacity: 0.6, borderWidth: 1 } : { ...DEFAULT_FEATURE_STYLE[kind as FeatureKind] };
    tx.insert('layer', { id, space_id: spaceId, kind, name, sort_order: order, visible: 1, style: JSON.stringify(style), export_pass: name.toLowerCase().replace(/\W+/g, '-') });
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

/**
 * Where a layer's territory ends at the coast, how its borders meet the coast (D221): along the coastline, as drawn
 * (over the sea too), or none; one undo step.
 */
export function setLayerCoastBorder(world: World, id: string, mode: CoastBorder): CommandResult {
  const layer = world.get('layer', id);
  if (!layer) throw new Error('That layer no longer exists.');
  if (!COAST_BORDERS.some((m) => m.id === mode)) throw new Error('That is not a way for borders to meet the coast.');
  const style = { ...parseJSON<Record<string, unknown>>(layer.style, {}), coastBorder: mode };
  return run(world, `Borders of "${layer.name}" at the coast: ${COAST_BORDERS.find((m) => m.id === mode)!.name.toLowerCase()}`, (tx) => tx.patch('layer', id, { style: JSON.stringify(style) }));
}

/**
 * Whether a country's land carries on over the sea where it was drawn (D221), its colour and border kept there,
 * instead of ending at the coast with the rest of its layer; one undo step.
 */
export function setEntityOverSea(world: World, id: string, on: boolean): CommandResult {
  const e = world.get('entity', id);
  if (!e) throw new Error('That country no longer exists.');
  const next: EntityStyle = { ...entityStyle(e) };
  if (on) next.overSea = true; else delete next.overSea;
  return run(world, on ? `Let ${e.name}'s land carry on over the sea` : `End ${e.name}'s land at the coast`, (tx) => { tx.update('entity', { ...e, style: JSON.stringify(next) }); });
}

/**
 * How strongly a territory layer's colours cover what is under them (0 to 1) and how wide its borders are (in
 * pixels at 1920 wide); one undo step. (The renderer and exports always read them; now they can be changed.)
 */
export function setLayerLook(world: World, id: string, patch: { fillOpacity?: number; borderWidth?: number }): CommandResult {
  const layer = world.get('layer', id);
  if (!layer) throw new Error('That layer no longer exists.');
  const style = parseJSON<Record<string, unknown>>(layer.style, {});
  if (patch.fillOpacity !== undefined) { if (!Number.isFinite(patch.fillOpacity)) throw new Error('Opacity must be a number.'); style.fillOpacity = Math.round(Math.max(0, Math.min(1, patch.fillOpacity)) * 100) / 100; }
  if (patch.borderWidth !== undefined) { if (!Number.isFinite(patch.borderWidth)) throw new Error('Border width must be a number.'); style.borderWidth = Math.round(Math.max(0, Math.min(20, patch.borderWidth)) * 100) / 100; }
  return run(world, `Restyle "${layer.name}"`, (tx) => tx.patch('layer', id, { style: JSON.stringify(style) }));
}

/**
 * A country's look of its own (D181): its elevation, the opacity of its fill and its stack of effects (shadows,
 * strokes…); null takes it away (the country then has its layer's look). One undo step.
 */
export function setCountryLook(world: World, id: string, look: CountryLook | null): CommandResult {
  const e = world.get('entity', id);
  if (!e) throw new Error('That country no longer exists.');
  const next: EntityStyle = { ...entityStyle(e) };
  const clean = look ? countryLookOf(look) : null;
  if (look && !clean) throw new Error('That is not a look.');
  if (clean) next.look = clean; else delete next.look;
  return run(world, clean ? `Change the look of ${e.name}` : `${e.name} looks like its layer again`, (tx) => tx.patch('entity', id, { style: JSON.stringify(next) }));
}

/** A country's drawings by hand (D251), as kept in its style, checked. */
export function drawingsOfEntity(e: { style?: string } | null | undefined): Drawing[] {
  return drawingsOf(entityStyle(e).drawings);
}

/** A country drawn on by hand (D251): one that exists, and a country or a faction. */
function drawnOn(world: World, id: string) {
  const e = world.get('entity', id);
  if (!e) throw new Error('That country no longer exists.');
  if (e.type_id !== 'polity' && e.type_id !== 'faction') throw new Error('Only a country is drawn on by hand.');
  return e;
}

function putDrawings(world: World, id: string, label: string, list: Drawing[]): CommandResult {
  const e = drawnOn(world, id);
  const next: EntityStyle = { ...entityStyle(e) };
  if (list.length) next.drawings = list; else delete next.drawings;
  return run(world, label, (tx) => tx.patch('entity', id, { style: JSON.stringify(next) }));
}

function freshDrawing(list: Drawing[], init: Partial<Omit<Drawing, 'id' | 'shapes'>>): Drawing {
  if (list.length >= MOST_DRAWINGS) throw new Error(`A country has ${MOST_DRAWINGS} drawings at most.`);
  return drawingOf({ ...NEW_DRAWING, ...init, id: newId('drw'), name: init.name ?? nextDrawingName(list), shapes: [] })!;
}

/** A new drawing, empty, over a country's others (D251); its id. */
export function addDrawing(world: World, id: string, init: Partial<Omit<Drawing, 'id' | 'shapes'>> = {}): CommandResult<string> {
  const e = drawnOn(world, id);
  const list = drawingsOfEntity(e), d = freshDrawing(list, init);
  return { ...putDrawings(world, id, `A new drawing on ${e.name}`, [...list, d]), result: d.id };
}

/**
 * A shape drawn into one of a country's drawings, or into a new one over the others (`drawingId` null, made with
 * `init`'s looks); the drawing's id. One undo step.
 */
export function addDrawingShape(world: World, id: string, drawingId: string | null, shape: DrawShape, init: Partial<Omit<Drawing, 'id' | 'shapes'>> = {}): CommandResult<string> {
  const e = drawnOn(world, id);
  const clean = shapeOf(shape);
  if (!clean) throw new Error('That shape has too few points to draw.');
  let list = drawingsOfEntity(e);
  let d = drawingId ? list.find((x) => x.id === drawingId) ?? null : null;
  if (drawingId && !d) throw new Error('That drawing no longer exists.');
  if (!d) { d = freshDrawing(list, init); list = [...list, d]; }
  if (d.shapes.length >= MOST_SHAPES) throw new Error(`A drawing holds ${MOST_SHAPES} shapes at most: start another.`);
  const into = d.id;
  list = list.map((x) => (x.id === into ? { ...x, shapes: [...x.shapes, clean] } : x));
  return { ...putDrawings(world, id, `Draw on ${e.name} (${d.name})`, list), result: into };
}

/** One of a drawing's shapes changed (D252: its points or handles moved). */
export function updateDrawingShape(world: World, id: string, drawingId: string, index: number, shape: DrawShape): CommandResult {
  const e = drawnOn(world, id);
  const list = drawingsOfEntity(e), d = list.find((x) => x.id === drawingId);
  if (!d) throw new Error('That drawing no longer exists.');
  if (!d.shapes[index]) throw new Error('That shape is no longer in the drawing.');
  const clean = shapeOf(shape);
  if (!clean) throw new Error('That shape has too few points to draw.');
  return putDrawings(world, id, `Reshape the drawing "${d.name}" of ${e.name}`, list.map((x) => (x.id === drawingId ? { ...x, shapes: x.shapes.map((s, k) => (k === index ? clean : s)) } : x)));
}

/** One of a drawing's shapes taken away (the drawing kept, even with none left: drawn into again). */
export function removeDrawingShape(world: World, id: string, drawingId: string, index: number): CommandResult {
  const e = drawnOn(world, id);
  const list = drawingsOfEntity(e), d = list.find((x) => x.id === drawingId);
  if (!d?.shapes[index]) throw new Error('That shape is no longer in the drawing.');
  return putDrawings(world, id, `Take a shape away from the drawing "${d.name}"`, list.map((x) => (x.id === drawingId ? { ...x, shapes: x.shapes.filter((_, k) => k !== index) } : x)));
}

/** A drawing's name or looks changed (its shapes kept). */
export function updateDrawing(world: World, id: string, drawingId: string, patch: Partial<Omit<Drawing, 'id' | 'shapes'>>): CommandResult {
  const e = drawnOn(world, id);
  const list = drawingsOfEntity(e), d = list.find((x) => x.id === drawingId);
  if (!d) throw new Error('That drawing no longer exists.');
  const next = drawingOf({ ...d, ...patch, id: d.id, shapes: d.shapes })!;
  const label = patch.name !== undefined && next.name !== d.name ? `Rename the drawing "${d.name}" to "${next.name}"` : `Change the drawing "${d.name}" of ${e.name}`;
  return putDrawings(world, id, label, list.map((x) => (x.id === drawingId ? next : x)));
}

/** A drawing put in place of itself, whole (D254: made a pattern that follows the country, or laid on the land). */
export function setDrawing(world: World, id: string, drawingId: string, next: Drawing, label: string): CommandResult {
  const e = drawnOn(world, id);
  const list = drawingsOfEntity(e);
  if (!list.some((x) => x.id === drawingId)) throw new Error('That drawing no longer exists.');
  const clean = drawingOf({ ...next, id: drawingId });
  if (!clean) throw new Error('That is not a drawing.');
  return putDrawings(world, id, label, list.map((x) => (x.id === drawingId ? clean : x)));
}

/** A drawing taken away from a country's design. */
export function removeDrawing(world: World, id: string, drawingId: string): CommandResult {
  const e = drawnOn(world, id);
  const list = drawingsOfEntity(e), d = list.find((x) => x.id === drawingId);
  if (!d) throw new Error('That drawing no longer exists.');
  return putDrawings(world, id, `Remove the drawing "${d.name}" of ${e.name}`, list.filter((x) => x.id !== drawingId));
}

/** A drawing moved `by` places among a country's drawings (later ones are drawn over earlier ones). */
export function moveDrawing(world: World, id: string, drawingId: string, by: number): CommandResult {
  const e = drawnOn(world, id);
  const list = drawingsOfEntity(e), k = list.findIndex((x) => x.id === drawingId);
  if (k < 0) throw new Error('That drawing no longer exists.');
  const to = Math.max(0, Math.min(list.length - 1, k + by));
  const next = list.slice();
  const [d] = next.splice(k, 1);
  next.splice(to, 0, d);
  return putDrawings(world, id, `Move the drawing "${d.name}" ${to > k ? 'over' : 'under'} the others`, next);
}

/** The same look given to several countries at once (a preset, D185); null: each looks like its layer again. One undo step. */
export function setCountriesLook(world: World, ids: string[], look: CountryLook | null, what = 'a look'): CommandResult {
  const clean = look ? countryLookOf(look) : null;
  if (look && !clean) throw new Error('That is not a look.');
  const rows = ids.map((id) => world.get('entity', id)).filter((e): e is NonNullable<typeof e> => !!e);
  if (!rows.length) throw new Error('Choose a country first.');
  return run(world, rows.length === 1 ? `Give ${rows[0].name} ${what}` : `Give ${rows.length} countries ${what}`, (tx) => {
    for (const e of rows) {
      const next: EntityStyle = { ...entityStyle(e) };
      if (clean) next.look = clean; else delete next.look;
      tx.patch('entity', e.id, { style: JSON.stringify(next) });
    }
  });
}

/**
 * Countries each given a look of their own (an effect added to each one's, D238), in one undo step; `what` names it
 * ("a drop shadow").
 */
export function setCountriesOwnLooks(world: World, looks: Array<[string, CountryLook]>, what: string): CommandResult {
  const rows = looks.map(([id, look]) => [world.get('entity', id), countryLookOf(look)] as const).filter((r): r is readonly [NonNullable<typeof r[0]>, CountryLook] => !!r[0] && !!r[1]);
  if (!rows.length) throw new Error('Choose a country first.');
  return run(world, rows.length === 1 ? `Give ${rows[0][0].name} ${what}` : `Give ${rows.length} countries ${what}`, (tx) => {
    for (const [e, look] of rows) tx.patch('entity', e.id, { style: JSON.stringify({ ...entityStyle(e), look }) });
  });
}

/** Label settings laid on several countries' labels at once (an effect of the Effects panel, D238): one undo step. */
export function setLabelsWith(world: World, ids: string[], patch: CountryLabel, what: string): CommandResult {
  const rows = ids.map((id) => world.get('entity', id)).filter((e): e is NonNullable<typeof e> => !!e);
  if (!rows.length) throw new Error('Choose a country first.');
  return run(world, rows.length === 1 ? `${what} for the label of ${rows[0].name}` : `${what} for ${rows.length} labels`, (tx) => {
    for (const e of rows) {
      const st = entityStyle(e);
      const label = Object.fromEntries(Object.entries({ ...(st.label ?? {}), ...patch }).filter(([, v]) => v !== undefined && v !== null && v !== '')) as CountryLabel;
      tx.patch('entity', e.id, { style: JSON.stringify({ ...st, label }) });
    }
  });
}

/** The project's looks kept under names (D185). */
export function lookPresets(world: World): LookPreset[] {
  return lookPresetsOf(parseJSON<unknown>(world.get('meta', 'look_presets')?.value ?? '[]', []));
}

function putLookPresets(world: World, label: string, list: LookPreset[]): CommandResult {
  const value = JSON.stringify(list);
  return run(world, label, (tx) => {
    if (world.get('meta', 'look_presets')) tx.update('meta', { key: 'look_presets', value }); else tx.insert('meta', { key: 'look_presets', value });
  });
}

/** Keep a look under a name (one of the same name is replaced). */
export function saveLookPreset(world: World, name: string, look: CountryLook): CommandResult & { result: string } {
  const clean = countryLookOf(look), n = name.trim().slice(0, 80);
  if (!clean) throw new Error('That is not a look.');
  if (!n) throw new Error('Give the look a name.');
  const list = lookPresets(world), same = list.find((p) => p.name.toLowerCase() === n.toLowerCase());
  const id = same?.id ?? newId('look');
  const r = putLookPresets(world, `Keep the look "${n}"`, same ? list.map((p) => (p.id === id ? { id, name: n, look: clean } : p)) : [...list, { id, name: n, look: clean }]);
  return { ...r, result: id };
}

/** A kept look renamed (D250); a name another kept look has is refused. */
export function renameLookPreset(world: World, id: string, name: string): CommandResult {
  const list = lookPresets(world), p = list.find((x) => x.id === id), n = name.trim().slice(0, 80);
  if (!p) throw new Error('That look is no longer kept.');
  if (!n) throw new Error('Give the look a name.');
  if (list.some((x) => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw new Error(`A look is already kept as "${n}".`);
  return putLookPresets(world, `Rename the look "${p.name}" to "${n}"`, list.map((x) => (x.id === id ? { ...x, name: n } : x)));
}

export function deleteLookPreset(world: World, id: string): CommandResult {
  const list = lookPresets(world), p = list.find((x) => x.id === id);
  if (!p) throw new Error('That look is no longer kept.');
  return putLookPresets(world, `Forget the look "${p.name}"`, list.filter((x) => x.id !== id));
}

/** Presets from a file (another project's): added, those of a name already kept replacing it. Returns how many. */
export function importLookPresets(world: World, file: unknown): CommandResult & { result: number } {
  const incoming = lookPresetsOf(file);
  if (!incoming.length) throw new Error('There are no looks in that file.');
  const list = [...lookPresets(world)];
  for (const p of incoming) {
    const i = list.findIndex((x) => x.name.toLowerCase() === p.name.toLowerCase());
    if (i >= 0) list[i] = { ...p, id: list[i].id }; else list.push({ ...p, id: newId('look') });
  }
  const r = putLookPresets(world, incoming.length === 1 ? `Add the look "${incoming[0].name}"` : `Add ${incoming.length} looks`, list.slice(0, 200));
  return { ...r, result: incoming.length };
}

/**
 * A territory layer's look (D181): the elevation, opacity and effects of its countries without a look of their own,
 * and the blend mode it is laid on the map with; null takes it away. One undo step.
 */
export function setLayerEffects(world: World, id: string, look: LayerLook | null): CommandResult {
  const layer = world.get('layer', id);
  if (!layer) throw new Error('That layer no longer exists.');
  const style = parseJSON<Record<string, unknown>>(layer.style, {});
  const clean = look ? layerLookOf(look) : null;
  if (look && !clean) throw new Error('That is not a look.');
  if (clean) style.look = clean; else delete style.look;
  return run(world, `Change the look of "${layer.name}"`, (tx) => tx.patch('layer', id, { style: JSON.stringify(style) }));
}

/**
 * How a territory layer's borders look (D183): a style for those between countries, one for their edges against
 * nobody, and special borders between two named countries; null takes them away (plain lines again). One undo step.
 */
export function setLayerBorders(world: World, id: string, borders: LayerBorders | null): CommandResult {
  const layer = world.get('layer', id);
  if (!layer) throw new Error('That layer no longer exists.');
  const style = parseJSON<Record<string, unknown>>(layer.style, {});
  const clean = borders ? layerBordersOf(borders) : null;
  if (clean) {
    for (const p of clean.pairs) if (!world.get('entity', p.a) || !world.get('entity', p.b)) throw new Error('A special border is between two countries that exist.');
    style.borders = clean;
  } else delete style.borders;
  return run(world, `Change the borders of "${layer.name}"`, (tx) => tx.patch('layer', id, { style: JSON.stringify(style) }));
}

/**
 * How a territory layer is filled (D88): solid, or see-through stripes, crossed stripes or dots in each
 * owner's colour (occupation and control over the political map).
 */
export function setLayerFill(world: World, id: string, fill: TerritoryFill): CommandResult {
  const layer = world.get('layer', id);
  if (!layer) throw new Error('That layer no longer exists.');
  if (!['solid', 'hatch', 'cross', 'dots'].includes(fill)) throw new Error('Unknown fill.');
  const style = parseJSON<Record<string, unknown>>(layer.style, {});
  if (fill === 'solid') delete style.fill; else style.fill = fill;
  return run(world, `Fill "${layer.name}" ${fill === 'solid' ? 'solid' : fill === 'dots' ? 'with dots' : 'with stripes'}`, (tx) => tx.patch('layer', id, { style: JSON.stringify(style) }));
}

/**
 * Front lines on a territory layer (D89): the border between two countries at war, while the war
 * holds, drawn as a front line with teeth toward the second country of the war (or the first, or none);
 * null: none. Its colour, if given.
 */
export function setLayerFronts(world: World, id: string, fronts: FrontTeeth | null, color?: string): CommandResult {
  const layer = world.get('layer', id);
  if (!layer) throw new Error('That layer no longer exists.');
  if (fronts !== null && !['second', 'first', 'plain'].includes(fronts)) throw new Error('Unknown kind of front line.');
  if (color !== undefined && !/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Choose a colour.');
  const style = parseJSON<Record<string, unknown>>(layer.style, {});
  if (fronts === null) delete style.fronts; else style.fronts = fronts;
  if (color !== undefined) style.frontColor = color;
  return run(world, fronts === null ? `No front lines on "${layer.name}"` : `Front lines on "${layer.name}"`, (tx) => tx.patch('layer', id, { style: JSON.stringify(style) }));
}

// ---------------------------------------------------------------- looks: label styles, entity styles

/** How a country's territory is filled: its colour (default), a picture, or a video. */
export interface CountryFill {
  kind: 'color' | 'image' | 'video';
  /** A project asset name, or a file shipped with the app (for example 'data/flags/fr.svg'). */
  asset?: string;
  /** How the picture covers the territory: fill (covering, stretched up to twice rather than cropped; the default), cover (cropped), contain, stretch, or tile (repeat). */
  fit?: 'cover' | 'contain' | 'stretch' | 'tile' | 'fill';
  /**
   * Land in several pieces (D82): auto (pieces far from the rest get their own copy), whole (one
   * picture over everything), each (a copy per piece), near (pieces farther apart than gapKm get their own).
   */
  pieces?: 'auto' | 'whole' | 'each' | 'near';
  gapKm?: number;
  /** Tile size in pixels of a 1920-wide frame. */
  tileSize?: number;
  /** Videos: loop, or play once and hold the last frame. */
  play?: 'loop' | 'once';
  speed?: number;
  /** Videos: seconds into the video at the start of a shot. */
  start?: number;
  /** Switched off for now: the country shows its colour; the picture is kept for switching back. */
  off?: boolean;
}

/** What is stored in entity.style (JSON). */
export interface EntityStyle {
  label?: CountryLabel; fill?: CountryFill; pictures?: string[]; icon?: CharacterIcon;
  /** Locked (D87): its land and borders stay as they are. */
  locked?: boolean;
  /** A character as a unit (D90): the country or faction it belongs to (drawn in its colour), and how its route is shown. */
  side?: string; route?: RouteStyle;
  /** Its look beyond its colour (D181): elevation, opacity, a stack of effects. */
  look?: CountryLook;
  /** A city's importance as rated (D219: which show zoomed out, and how large), instead of from its people. */
  importance?: number;
  /** A city shown at every scale (D229), however far out the map is seen, where cities are otherwise left out. */
  alwaysShown?: boolean;
  /** Its land carries on over the sea where it was drawn (D221), where its layer otherwise ends at the coast. */
  overSea?: boolean;
  /** Its colour chosen for it alone (D237): kept where its group draws its members in the group's colour. */
  ownColor?: boolean;
  /** Drawings by hand (D251): parts of its design drawn in the Looks studio, fixed to the land. */
  drawings?: Drawing[];
}

export function entityStyle(e: { style?: string } | null | undefined): EntityStyle {
  return parseJSON<EntityStyle>(e?.style ?? '{}', {}) ?? {};
}

/** The project's general label style (all country labels), as stored. */
export function generalLabelStyle(world: World): Partial<LabelStyle> {
  return parseJSON<Partial<LabelStyle>>(world.get('meta', 'label_style')?.value ?? '{}', {}) ?? {};
}

/** Change the general label style (only the fields given; null resets a field to the default). */
export function pointStyle(world: World): PointStyle {
  return resolvePointStyle(world.get('meta', 'point_style')?.value);
}

export function setPointStyle(world: World, patch: Partial<PointStyle>): CommandResult {
  const value = JSON.stringify({ ...pointStyle(world), ...patch });
  return run(world, 'Change the size of cities and characters', (tx) => {
    if (world.get('meta', 'point_style')) tx.update('meta', { key: 'point_style', value }); else tx.insert('meta', { key: 'point_style', value });
  });
}

/** How cities are drawn (D219), for the whole project. */
export function cityStyle(world: World): CityStyle {
  return resolveCityStyle(world.get('meta', 'city_style')?.value);
}

/** Changes how cities are drawn (D219): one undoable step. */
export function setCityStyle(world: World, patch: Partial<CityStyle>): CommandResult {
  const value = JSON.stringify(resolveCityStyle(JSON.stringify({ ...cityStyle(world), ...patch })));
  return run(world, 'Change how cities are drawn', (tx) => {
    if (world.get('meta', 'city_style')) tx.update('meta', { key: 'city_style', value }); else tx.insert('meta', { key: 'city_style', value });
  });
}

export function setGeneralLabelStyle(world: World, patch: Partial<Record<keyof LabelStyle, unknown>>): CommandResult {
  const next: Record<string, unknown> = { ...generalLabelStyle(world) };
  for (const [k, v] of Object.entries(patch)) { if (v === null) delete next[k]; else next[k] = v; }
  return run(world, 'Change the look of all labels', (tx) => {
    const row = world.get('meta', 'label_style');
    const value = JSON.stringify(next);
    if (row) tx.update('meta', { key: 'label_style', value }); else tx.insert('meta', { key: 'label_style', value });
  });
}

/** Rates a city's importance (D219; null: from its people, or not rated for a city of one's own): one undoable step. */
export function setCityImportance(world: World, id: string, importance: number | null): CommandResult {
  const e = world.get('entity', id);
  if (!e || e.type_id !== 'settlement') throw new Error('That city no longer exists.');
  const next: EntityStyle = { ...entityStyle(e) };
  if (importance === null || !Number.isFinite(importance)) delete next.importance; else next.importance = Math.max(3, Math.min(9, importance));
  return run(world, `Rate ${e.name}'s importance`, (tx) => { tx.update('entity', { ...e, style: JSON.stringify(next) }); });
}

/** A city shown at every scale, or as its importance decides (D229): one undoable step. */
export function setCityAlwaysShown(world: World, id: string, on: boolean): CommandResult {
  const e = world.get('entity', id);
  if (!e || e.type_id !== 'settlement') throw new Error('That city no longer exists.');
  const next: EntityStyle = { ...entityStyle(e) };
  if (on) next.alwaysShown = true; else delete next.alwaysShown;
  return run(world, on ? `Always show ${e.name}` : `Show ${e.name} by its importance`, (tx) => { tx.update('entity', { ...e, style: JSON.stringify(next) }); });
}

/** Change parts of an entity's look. `label: null` returns its label to the general style. */
export function setEntityStyle(world: World, id: string, patch: { label?: CountryLabel | null; fill?: CountryFill | null; icon?: CharacterIcon | null; side?: string | null; route?: RouteStyle | null }): CommandResult {
  const e = world.get('entity', id);
  if (!e) throw new Error('That country no longer exists.');
  const next: EntityStyle = { ...entityStyle(e) };
  if (patch.label === null) delete next.label;
  else if (patch.label !== undefined) {
    const clean = Object.fromEntries(Object.entries(patch.label).filter(([, v]) => v !== undefined && v !== null && v !== '')) as CountryLabel;
    if (Object.keys(clean).length) next.label = clean; else delete next.label;
  }
  if (patch.fill === null || patch.fill?.kind === 'color') delete next.fill;
  else if (patch.fill) {
    if (!patch.fill.asset) throw new Error('Choose a picture or video first.');
    next.fill = patch.fill;
  }
  if (patch.icon !== undefined) {
    const icon = cleanIcon(patch.icon);
    if (patch.icon && !icon) throw new Error('That icon is not known.');
    if (icon) next.icon = icon; else delete next.icon;
  }
  if (patch.side !== undefined) {
    const side = patch.side ? world.get('entity', patch.side) : null;
    if (patch.side && (!side || (side.type_id !== 'polity' && side.type_id !== 'faction'))) throw new Error('A unit belongs to a country or a faction.');
    if (side) next.side = side.id; else delete next.side;
  }
  if (patch.route !== undefined) {
    if (patch.route !== null && patch.route !== 'trail' && patch.route !== 'arrow') throw new Error('Unknown route.');
    if (patch.route) next.route = patch.route; else delete next.route;
  }
  return run(world, `Change the look of "${e.name}"`, (tx) => { tx.patch('entity', id, { style: JSON.stringify(next) }); });
}

/** Where pictures for notes are kept: a country (or other entity), an area, line or point, or an event. */
export type PictureHolder = { kind: 'entity' | 'feature' | 'event'; id: string };

/** The pictures kept with the notes of something (project asset file names, in order). */
export function picturesOf(world: World, h: PictureHolder): string[] {
  const row = h.kind === 'entity' ? world.get('entity', h.id) : h.kind === 'feature' ? world.get('feature', h.id) : world.get('event', h.id);
  if (!row) return [];
  const text = h.kind === 'event' ? (row as EventRow).fields : (row as { style: string }).style;
  const list = parseJSON<{ pictures?: unknown } | null>(text, null)?.pictures;
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string' && !!x) : [];
}

/** Set the pictures kept with the notes of something (one undo step). */
export function setPictures(world: World, h: PictureHolder, pictures: string[]): CommandResult {
  const list = pictures.filter((x) => typeof x === 'string' && /^[\w\-.]+$/.test(x));
  const label = list.length > picturesOf(world, h).length ? 'Add picture' : 'Remove picture';
  if (h.kind === 'entity') {
    const e = world.get('entity', h.id);
    if (!e) throw new Error('That no longer exists.');
    const next: EntityStyle = { ...entityStyle(e), pictures: list };
    if (!list.length) delete next.pictures;
    return run(world, label, (tx) => { tx.patch('entity', h.id, { style: JSON.stringify(next) }); });
  }
  if (h.kind === 'feature') {
    const f = world.get('feature', h.id);
    if (!f) throw new Error('That no longer exists.');
    const next: Record<string, unknown> = { ...parseJSON<Record<string, unknown>>(f.style, {}), pictures: list };
    if (!list.length) delete next.pictures;
    return run(world, label, (tx) => { tx.patch('feature', h.id, { style: JSON.stringify(next) }); });
  }
  const ev = world.get('event', h.id);
  if (!ev) throw new Error('That event no longer exists.');
  const next: Record<string, unknown> = { ...parseJSON<Record<string, unknown>>(ev.fields, {}), pictures: list };
  if (!list.length) delete next.pictures;
  return run(world, label, (tx) => { tx.patch('event', h.id, { fields: JSON.stringify(next) }); });
}

// ---------------------------------------------------------------- entities

export function createEntity(world: World, e: { type_id: string; name: string; color?: string; notes?: string }): CommandResult<string> {
  if (!e.name.trim()) throw new Error('Give it a name.');
  return run(world, `Create "${e.name}"`, (tx) => insertEntity(tx, e));
}
/** A new country, city or other thing of the project, within a change being made (also by a link to a new one, D398). */
export function insertEntity(tx: Tx, e: { type_id: string; name: string; color?: string; notes?: string }): string {
  const world = tx.world, id = newId('ent');
  tx.insert('entity', { id, type_id: e.type_id, branch_id: MAIN_BRANCH, name: e.name.trim(), color: e.color ?? suggestColor(world), notes: e.notes ?? '', created_seq: world.nextSeq('entity'), style: '{}', group_id: '' });
  return id;
}

export function updateEntity(world: World, id: string, patch: Partial<Pick<EntityRow, 'name' | 'color' | 'notes' | 'type_id'>>): CommandResult {
  return run(world, 'Edit entity', (tx) => tx.patch('entity', id, patch));
}

export function deleteEntity(world: World, id: string): CommandResult {
  return deleteEntities(world, [id]);
}

/**
 * Delete countries, characters or cities, and take them out of history: the land they were given goes
 * back to whoever held it before, their places and annexations go, changes left empty are removed.
 * One undo step however many.
 */
export function deleteEntities(world: World, ids: string[]): CommandResult {
  const set = new Set(ids.filter((id) => world.get('entity', id)));
  if (!set.size) throw new Error('Those no longer exist.');
  const first = world.get('entity', [...set][0])!.name;
  return run(world, set.size === 1 ? `Delete "${first}"` : `Delete ${set.size} items`, (tx) => {
    purgeFromHistory(tx, set);
    // Areas, lines and points that belonged to them stay, belonging to nothing.
    for (const f of tx.world.all('feature')) if (set.has(f.entity_id)) tx.patch('feature', f.id, { entity_id: '' });
    // Their relationships go, with the changes that began and ended them.
    removeRelations(tx, new Set(tx.world.all('relation').filter((r) => set.has(r.a) || set.has(r.b)).map((r) => r.id)));
    for (const id of set) tx.remove('entity', id);
  });
}

function purgeFromHistory(tx: Tx, gone: Set<string>): number {
  let n = 0;
  for (const ef of tx.world.all('effect')) {
    if (ef.kind === 'place' || ef.kind === 'rename' || ef.kind === 'system' || ef.kind === 'lane') {
      const it = parseJSON<{ entity?: string } | null>(ef.intent, null);
      if (it?.entity && gone.has(it.entity)) { tx.remove('effect', ef.id); n++; }
      continue;
    }
    if (ef.kind === 'annex') {
      const it = parseJSON<AnnexIntent | null>(ef.intent, null);
      if (it && (gone.has(it.from) || gone.has(it.to))) { tx.remove('effect', ef.id); n++; }
      continue;
    }
    const res = parseJSON<Resolution>(ef.resolution, { set: [] });
    const kept = (res.set ?? []).filter(([, v]) => !v || !gone.has(v));
    if (kept.length === (res.set ?? []).length) continue;
    n++;
    if (kept.length) tx.patch('effect', ef.id, { resolution: JSON.stringify({ ...res, set: kept }) });
    else tx.remove('effect', ef.id);
  }
  return n;
}

/** History Health: take countries that no longer exist out of history (their land goes back to its previous holders). */
export function purgeDeletedOwners(world: World): CommandResult<number> {
  const exists = new Set(world.all('entity').map((e) => e.id));
  const gone = new Set<string>();
  for (const ef of world.all('effect')) {
    for (const [, v] of parseJSON<Resolution>(ef.resolution, { set: [] }).set ?? []) if (v && !exists.has(v)) gone.add(v);
    const it = parseJSON<{ entity?: string; from?: string; to?: string } | null>(ef.intent, null);
    for (const v of [it?.entity, it?.from, it?.to]) if (v && !exists.has(v) && (ef.kind === 'place' || ef.kind === 'annex' || ef.kind === 'rename' || ef.kind === 'system' || ef.kind === 'lane')) gone.add(v);
  }
  return run(world, 'Remove deleted countries from history', (tx) => purgeFromHistory(tx, gone));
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
    id, type_id: e.type_id ?? 'general', branch_id: branchAt(tx.world, tx.world.branch, e.start), name: e.name.trim(), start_day: sd, start_ms: sm,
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
  if (isBaseEvent(id) && (patch.start || patch.end)) throw new Error('The starting map has no date.');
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

/**
 * Events moved together by an amount of the map's calendar (the table of events' Shift dates, D242): each keeps its
 * length, and its changes recorded at dates of their own go with it. One undo step.
 */
export function shiftEvents(world: World, ids: string[], unit: 'day' | 'month' | 'year', n: number, cal?: Calendar): CommandResult {
  const evs = ids.map((id) => world.get('event', id)).filter((e): e is EventRow => !!e && !isBaseEvent(e.id));
  if (!evs.length) throw new Error('Choose the events to move first.');
  if (!Number.isInteger(n) || n === 0) throw new Error('Move them by a whole number of days, months or years.');
  const step = (t: Instant) => stepDate(t, unit, n, cal);
  const amount = `${Math.abs(n)} ${unit}${Math.abs(n) === 1 ? '' : 's'}`;
  return retimeEvents(world, evs.map((e) => ({
    id: e.id, start: step(fromStore(e.start_day, e.start_ms)), end: e.end_day !== null ? step(fromStore(e.end_day, e.end_ms ?? 0)) : null, carry: step,
  })), `Move ${evs.length === 1 ? `"${evs[0].name}"` : `${evs.length} events`} ${amount} ${n > 0 ? 'later' : 'earlier'}`);
}

/** An event's new dates (D245), and where its changes recorded at dates of their own go (`carry`; without it they stay). */
export interface Retimed { id: string; start: Instant; end: Instant | null; carry?: (t: Instant) => Instant }

/**
 * Events given new dates together (D242, D245): moved, made longer or shorter, stretched, those after them moved
 * along; each event's changes recorded at dates of their own carried as its `carry` says. One undo step.
 */
export function retimeEvents(world: World, list: Retimed[], label: string): CommandResult {
  const rows = list.map((r) => ({ r, e: world.get('event', r.id) })).filter((x): x is { r: Retimed; e: EventRow } => !!x.e && !isBaseEvent(x.e.id));
  if (!rows.length) throw new Error('Choose the events to move first.');
  for (const { r, e } of rows) if (r.end && compare(r.end, r.start) < 0) throw new Error(`"${e.name}" would end before it starts.`);
  const carried = new Map(rows.filter((x) => x.r.carry).map((x) => [x.e.id, x.r.carry!]));
  const dated = world.all('effect').filter((ef) => carried.has(ef.event_id) && ef.at_day !== null);
  return run(world, label, (tx) => {
    for (const { r, e } of rows) {
      const [sd, sm] = toStore(r.start);
      const end = r.end ? toStore(r.end) : null;
      tx.update('event', { ...e, start_day: sd, start_ms: sm, end_day: end ? end[0] : null, end_ms: end ? end[1] : null });
    }
    for (const ef of dated) {
      const [d, ms] = toStore(carried.get(ef.event_id)!(fromStore(ef.at_day!, ef.at_ms ?? 0)));
      tx.update('effect', { ...ef, at_day: d, at_ms: ms });
    }
  });
}

/** Dates moved by the time from `a` to `b`, exactly (D245). */
export function shiftBy(a: Instant, b: Instant): (t: Instant) => Instant {
  const d = diff(a, b);
  return (t) => add(t, d.days, d.ms);
}

/**
 * Dates stretched about `anchor` so that `from` goes to `to` (D245): the times between in proportion, those beyond
 * likewise. Dates in whole days stay in whole days.
 */
export function stretchAbout(anchor: Instant, from: Instant, to: Instant): (t: Instant) => Instant {
  const days = (t: Instant) => (t.day - anchor.day) + (t.ms - anchor.ms) / MS_PER_DAY;
  const k = days(from) === 0 ? 1 : days(to) / days(from);
  return (t) => {
    const d = days(t) * k;
    if (t.ms === 0 && anchor.ms === 0) return add(anchor, Math.round(d));
    const whole = Math.floor(d);
    return add(anchor, whole, Math.round((d - whole) * MS_PER_DAY));
  };
}

/**
 * Events from a list (the table of events' Import a list, D242), with nothing drawn into them yet: each of the type
 * of its name (or a plain event) and in the groups it names, made when the project has none of that name. One undo
 * step for the whole list.
 */
export function importEvents(world: World, list: Array<{ name: string; start: Instant; end: Instant | null; precision?: string; type?: string; groups?: string[] }>): CommandResult<string[]> {
  if (!list.length) throw new Error('There are no events in that list.');
  const types = new Map(world.all('event_type').map((t) => [t.name.toLowerCase(), t.id]));
  return run(world, list.length === 1 ? `Add "${list[0].name}" from a list` : `Add ${list.length} events from a list`, (tx) => {
    const groups = new Map(tx.world.all('event_group').map((g) => [g.name.toLowerCase(), g.id]));
    const ids: string[] = [];
    for (const e of list) {
      const id = insertEventIn(tx, { name: e.name, start: e.start, end: e.end, precision: e.precision, type_id: (e.type && types.get(e.type.toLowerCase())) || undefined });
      for (const name of e.groups ?? []) {
        let g = groups.get(name.toLowerCase());
        if (!g) {
          const all = tx.world.all('event_group');
          g = newId('grp');
          tx.insert('event_group', { id: g, name, color: GROUP_COLORS[all.length % GROUP_COLORS.length], sort_order: all.reduce((m, x) => Math.max(m, x.sort_order), -1) + 1, created_seq: tx.world.nextSeq('event_group') });
          groups.set(name.toLowerCase(), g);
        }
        insertMember(tx, g, id);
      }
      ids.push(id);
    }
    return ids;
  });
}

export function deleteEvent(world: World, id: string): CommandResult {
  if (isBaseEvent(id)) throw new Error('The starting map cannot be deleted.');
  return deleteEvents(world, [id]);
}

/** Delete many events and their changes at once (one undo step). The starting map is never deleted. */
export function deleteEvents(world: World, ids: string[]): CommandResult {
  const set = new Set(ids.filter((id) => !isBaseEvent(id) && world.get('event', id)));
  if (!set.size) throw new Error('Choose at least one event.');
  const first = world.get('event', [...set][0])!.name;
  return run(world, set.size === 1 ? `Delete event "${first}"` : `Delete ${set.size} events`, (tx) => {
    for (const ef of world.all('effect')) if (set.has(ef.event_id)) tx.remove('effect', ef.id);
    for (const m of world.all('event_group_member')) if (set.has(m.event_id)) tx.remove('event_group_member', m.id);
    for (const id of set) tx.remove('event', id);
  });
}

// ---------------------------------------------------------------- branches: alternative timelines (D150)

/** Colours given to branches in turn (their mark in the title bar and lists). */
export const BRANCH_COLORS = ['#e07a5f', '#81b29a', '#f2cc8f', '#6d9dc5', '#b07aa1', '#e15759', '#59a14f', '#edc948'];

export interface BranchInput { name: string; from: Instant; parent?: string; color?: string; notes?: string }

/**
 * A branch that splits from `parent` (the timeline being viewed, unless given) at the moment `from`: its history
 * is the parent's up to and including that moment, live, then its own (D150).
 */
export function createBranch(world: World, b: BranchInput): CommandResult<string> {
  const name = b.name.trim();
  if (!name) throw new Error('Give the branch a name.');
  const parent = b.parent ?? world.branch;
  if (parent !== MAIN_BRANCH && !world.get('branch', parent)) throw new Error('The timeline to branch from no longer exists.');
  if (!isFiniteInstant(b.from)) throw new Error('A branch splits off at a date.');
  if (name.toLowerCase() === 'main timeline' || world.all('branch').some((r) => r.name.trim().toLowerCase() === name.toLowerCase())) throw new Error(`There is already a branch called "${name}".`);
  return run(world, `Branch "${name}" from ${branchName(world, parent)}`, (tx) => {
    const id = newId('br');
    const [d, ms] = toStore(b.from);
    const n = tx.world.all('branch').length;
    tx.insert('branch', { id, name, parent_id: parent, from_day: d, from_ms: ms, color: b.color ?? BRANCH_COLORS[n % BRANCH_COLORS.length], notes: b.notes ?? '', created_seq: tx.world.nextSeq('branch') });
    insertBranchBase(tx, id);
    return id;
  });
}

/** A branch renamed, recoloured, described, or split off at another moment (what it shares changes with it, live). */
export function updateBranch(world: World, id: string, patch: { name?: string; color?: string; notes?: string; from?: Instant }): CommandResult {
  const row = world.get('branch', id);
  if (!row) throw new Error('That branch no longer exists.');
  const name = patch.name?.trim();
  if (patch.name !== undefined && !name) throw new Error('Give the branch a name.');
  if (name && (name.toLowerCase() === 'main timeline' || world.all('branch').some((r) => r.id !== id && r.name.trim().toLowerCase() === name.toLowerCase()))) throw new Error(`There is already a branch called "${name}".`);
  if (patch.from && !isFiniteInstant(patch.from)) throw new Error('A branch splits off at a date.');
  return run(world, patch.from ? `Branch "${row.name}" splits off at another date` : `Edit branch "${row.name}"`, (tx) => {
    const next = { ...row };
    if (name) next.name = name;
    if (patch.color !== undefined) next.color = patch.color;
    if (patch.notes !== undefined) next.notes = patch.notes;
    if (patch.from) [next.from_day, next.from_ms] = toStore(patch.from);
    tx.update('branch', next);
  });
}

/**
 * A branch deleted with every branch that splits from it, and their own events and changes (one step to undo).
 * What they shared with the timeline they came from is that timeline's and stays.
 */
export function deleteBranch(world: World, id: string): CommandResult<number> {
  const row = world.get('branch', id);
  if (!row) throw new Error('That branch no longer exists.');
  const gone = branchAndBelow(world, id);
  return run(world, gone.size > 1 ? `Delete branch "${row.name}" and the ${gone.size - 1} branch${gone.size === 2 ? '' : 'es'} from it` : `Delete branch "${row.name}"`, (tx) => {
    const events = new Set(world.all('event').filter((e) => gone.has(e.branch_id)).map((e) => e.id));
    for (const ef of world.all('effect')) if (events.has(ef.event_id)) tx.remove('effect', ef.id);
    for (const m of world.all('event_group_member')) if (events.has(m.event_id)) tx.remove('event_group_member', m.id);
    for (const e of events) tx.remove('event', e);
    for (const b of gone) tx.remove('branch', b);
    return [...events].filter((e) => !isBaseEvent(e)).length;
  });
}

/** A branch's own place for changes made without an event (see baseEventOf), made like the starting map. */
function insertBranchBase(tx: Tx, branch: string): void {
  const base = tx.world.get('event', BASE_EVENT_ID);
  if (!base) throw new Error('The starting map is missing.');
  tx.insert('event', { ...base, id: baseEventOf(branch), branch_id: branch, name: 'Changes without an event', created_seq: tx.world.nextSeq('event'), variant_group: null, variant_active: 1 });
}

/**
 * Where a change made without an event at `t` is kept (D150): the starting map's (from the beginning, or a date
 * of the main timeline), or that of the branch the date belongs to in the branch being edited (see branchAt).
 */
function correctionEvent(tx: Tx, t: Instant | null): string {
  const w = tx.world;
  const branch = t && t.day !== -Infinity ? branchAt(w, w.branch, t) : MAIN_BRANCH;
  const id = baseEventOf(branch);
  if (!w.get('event', id)) insertBranchBase(tx, branch);
  return id;
}

/** The event a change in this edit mode goes into: the event recorded into, or the place for changes without an event (see correctionEvent). */
function eventForMode(tx: Tx, mode: EditMode): string {
  return mode.kind === 'new' ? mode.eventId : correctionEvent(tx, mode.t);
}

/**
 * A change recorded into an event at `at` (null: from the event's start) must be part of the history of the
 * branch being edited (D150), or it would vanish as it is made: an event of the history the branch shares with
 * the timeline it split from takes no change dated after the split, and another branch's events none at all.
 */
function recordable(world: World, eventId: string, at: [number, number] | null): void {
  const ev = world.get('event', eventId);
  if (!ev || isBaseEvent(ev.id)) return;
  const owner = ev.branch_id || MAIN_BRANCH;
  if (owner === world.branch) return;
  const t = at ? fromStore(at[0], at[1]) : eventStart(ev);
  if (seenAt(branchCuts(world, world.branch), owner, t)) return;
  if (branchLine(world, world.branch).includes(owner)) throw new Error(`"${ev.name}" is part of the history this branch shares with ${branchName(world, owner)}, up to the moment it split off. A change after that would not be part of this branch: record it in an event of this branch.`);
  throw new Error(`"${ev.name}" is an event of ${branchName(world, owner)}, not of ${branchName(world, world.branch)}.`);
}

// ---------------------------------------------------------------- groups of countries (folders) and changes to many at once

/** Make a group (folder) in the list, optionally moving some countries (or cities, characters) into it. */
export function createEntityGroup(world: World, name: string, members: string[] = []): CommandResult<string> {
  if (!name.trim()) throw new Error('Give the group a name.');
  return run(world, `Create group "${name.trim()}"`, (tx) => {
    const id = newId('egrp');
    const n = world.all('entity_group').length;
    tx.insert('entity_group', { id, name: name.trim(), color: GROUP_COLORS[n % GROUP_COLORS.length], sort_order: n, created_seq: world.nextSeq('entity_group'), style: '{}' });
    for (const m of members) if (world.get('entity', m)) tx.patch('entity', m, { group_id: id });
    return id;
  });
}

export function renameEntityGroup(world: World, id: string, name: string): CommandResult {
  if (!world.get('entity_group', id)) throw new Error('That group no longer exists.');
  if (!name.trim()) throw new Error('Give the group a name.');
  return run(world, 'Rename group', (tx) => tx.patch('entity_group', id, { name: name.trim() }));
}

/** Delete a group; what was in it stays, ungrouped. */
export function deleteEntityGroup(world: World, id: string): CommandResult {
  const g = world.get('entity_group', id);
  if (!g) throw new Error('That group no longer exists.');
  return run(world, `Delete group "${g.name}"`, (tx) => {
    for (const e of world.all('entity')) if (e.group_id === id) tx.patch('entity', e.id, { group_id: '' });
    tx.remove('entity_group', id);
  });
}

/** A group's colour (its row in the lists; its members' where it draws them in it, D237): one undo step. */
export function setEntityGroupColor(world: World, id: string, color: string): CommandResult {
  const g = world.get('entity_group', id);
  if (!g) throw new Error('That group no longer exists.');
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Choose a colour.');
  return run(world, `Colour of "${g.name}"`, (tx) => tx.patch('entity_group', id, { color: color.toLowerCase() }));
}

/**
 * A group's looks (D237), laid over its members' as an adjustment layer: its members drawn in its colour or not, a
 * fill, a look (elevation, fill strength, effects) and label settings for all of them. Only the parts given change;
 * null takes a part away. One undo step.
 */
export function setGroupStyle(world: World, id: string, patch: { colorMembers?: boolean | null; fill?: CountryFill | null; look?: CountryLook | null; label?: CountryLabel | null }): CommandResult {
  const g = world.get('entity_group', id);
  if (!g) throw new Error('That group no longer exists.');
  const next: Record<string, unknown> = { ...groupStyle(g) };
  if (patch.colorMembers !== undefined) { if (patch.colorMembers) next.colorMembers = true; else delete next.colorMembers; }
  if (patch.fill !== undefined) {
    if (patch.fill === null || patch.fill.kind === 'color') delete next.fill;
    else { if (!patch.fill.asset) throw new Error('Choose a picture or video first.'); next.fill = patch.fill; }
  }
  if (patch.look !== undefined) {
    const clean = patch.look ? countryLookOf(patch.look) : null;
    if (patch.look && !clean) throw new Error('That is not a look.');
    if (clean) next.look = clean; else delete next.look;
  }
  if (patch.label !== undefined) {
    const clean = patch.label ? Object.fromEntries(Object.entries(patch.label).filter(([k, v]) => k !== 'text' && v !== undefined && v !== null && v !== '')) : {};
    if (Object.keys(clean).length) next.label = clean; else delete next.label;
  }
  return run(world, `Change the looks of "${g.name}"`, (tx) => tx.patch('entity_group', id, { style: JSON.stringify(next) }));
}

/**
 * A country's (or character's, city's) colour, chosen for it alone (D237): kept where its group draws its members in
 * the group's colour; `own` false gives it back the group's (its colour is kept for when it leaves). One undo step.
 */
export function setEntityColor(world: World, id: string, color: string | null, own = true): CommandResult {
  const e = world.get('entity', id);
  if (!e) throw new Error('That no longer exists.');
  if (color !== null && !/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Choose a colour.');
  const next: EntityStyle = { ...entityStyle(e) };
  if (own) next.ownColor = true; else delete next.ownColor;
  return run(world, own ? `Colour of ${e.name}` : `${e.name} in its group's colour`, (tx) => tx.patch('entity', id, { ...(color !== null ? { color: color.toLowerCase() } : {}), style: JSON.stringify(next) }));
}

/** Put countries (or cities, characters) into a group, or take them out ('' = no group). */
export function setEntitiesGroup(world: World, ids: string[], groupId: string): CommandResult {
  if (groupId && !world.get('entity_group', groupId)) throw new Error('That group no longer exists.');
  return run(world, groupId ? `Move to "${world.get('entity_group', groupId)!.name}"` : 'Take out of the group', (tx) => {
    for (const id of ids) { const e = world.get('entity', id); if (e && e.group_id !== groupId) tx.patch('entity', id, { group_id: groupId }); }
  });
}

/** Hide or show the labels of many countries at once (one undo step). */
export function setLabelsHidden(world: World, ids: string[], hidden: boolean): CommandResult {
  return run(world, hidden ? 'Hide labels' : 'Show labels', (tx) => {
    for (const id of ids) {
      const e = world.get('entity', id);
      if (!e) continue;
      const st = entityStyle(e);
      const label: CountryLabel = { ...(st.label ?? {}) };
      if (hidden) label.hidden = true; else delete label.hidden;
      const next: EntityStyle = { ...st, label };
      if (!Object.keys(label).length) delete next.label;
      const json = JSON.stringify(next);
      if (json !== (e.style || '{}')) tx.patch('entity', id, { style: json });
    }
  });
}

/**
 * Switch the pictures and videos of many countries off (they show their colours) or back on. The
 * picture each one had is kept, so switching back restores it.
 */
export function setFillsShown(world: World, ids: string[], shown: boolean): CommandResult {
  return run(world, shown ? 'Show pictures' : 'Use colours', (tx) => {
    for (const id of ids) {
      const e = world.get('entity', id);
      const st = entityStyle(e);
      if (!e || !st.fill?.asset) continue;
      const fill: CountryFill = { ...st.fill };
      if (shown) delete fill.off; else fill.off = true;
      tx.patch('entity', id, { style: JSON.stringify({ ...st, fill }) });
    }
  });
}

/** Make an alternative version of an event (story planning): the copy becomes the active version. */
export function createVariant(world: World, eventId: string, name: string): CommandResult<string> {
  return run(world, `Create alternative "${name}"`, (tx) => {
    const ev = world.get('event', eventId);
    if (!ev || isBaseEvent(ev.id)) throw new Error('Choose an event first.');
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
    const groups = world.all('event_group');
    const count = groups.length;
    // After the last group (D209): with groups taken away, their count could tie with one still there.
    const last = groups.reduce((m, g) => Math.max(m, g.sort_order), -1);
    tx.insert('event_group', { id, name: n, color: color ?? GROUP_COLORS[count % GROUP_COLORS.length], sort_order: last + 1, created_seq: world.nextSeq('event_group') });
    return id;
  });
}

/**
 * An event's own time on screen in presentations (D92): its changes take this many screen seconds from
 * the moment they happen, however fast a shot's clock runs ("out of sync with the clock"); null: they
 * follow the clock.
 */
export function setEventScreenSeconds(world: World, id: string, seconds: number | null): CommandResult {
  const e = world.get('event', id);
  if (!e) throw new Error('That event no longer exists.');
  if (seconds !== null && !(seconds > 0 && seconds <= 600)) throw new Error('Choose between a tenth of a second and ten minutes.');
  const p = parseJSON<Record<string, unknown>>(e.presentation, {}) ?? {};
  if (seconds === null) delete p.screen; else p.screen = { seconds: Math.round(seconds * 100) / 100 };
  return run(world, seconds === null ? `"${e.name}" follows the clock` : `"${e.name}" takes ${seconds} s on screen`, (tx) => tx.patch('event', id, { presentation: JSON.stringify(p) }));
}

/**
 * An event's own transition look (D137): its changes look this way wherever they animate (the working view and
 * every shot), and take the look's style where a shot animates them; null: the shot's look.
 */
export function setEventLook(world: World, id: string, look: string | null): CommandResult {
  const e = world.get('event', id);
  if (!e) throw new Error('That event no longer exists.');
  const l = look === null ? null : TRANSITION_LOOKS.find((x) => x.id === look);
  if (look !== null && !l) throw new Error('There is no look of that name.');
  const p = parseJSON<Record<string, unknown>>(e.presentation, {}) ?? {};
  if (!l) delete p.look; else p.look = l.id;
  return run(world, l ? `"${e.name}" looks ${l.name}` : `"${e.name}" looks as the shot does`, (tx) => tx.patch('event', id, { presentation: JSON.stringify(p) }));
}

export function updateEventGroup(world: World, id: string, patch: { name?: string; color?: string }): CommandResult {
  const g = world.get('event_group', id);
  if (!g) throw new Error('That group no longer exists.');
  const name = patch.name?.trim();
  if (patch.name !== undefined && !name) throw new Error('Give the group a name.');
  if (name && world.all('event_group').some((o) => o.id !== id && o.name.toLowerCase() === name.toLowerCase())) throw new Error(`There is already a group called "${name}".`);
  return run(world, `Change event group "${g.name}"`, (tx) => { tx.patch('event_group', id, { ...(name ? { name } : {}), ...(patch.color ? { color: patch.color } : {}) }); });
}

/** Put the event groups in this order (D209: the timeline's tracks, top to bottom); groups not named keep their places after. */
export function orderEventGroups(world: World, ids: string[]): CommandResult {
  const all = world.all('event_group').sort((a, b) => a.sort_order - b.sort_order || a.created_seq - b.created_seq);
  const order = [...ids.filter((id) => all.some((g) => g.id === id)), ...all.map((g) => g.id).filter((id) => !ids.includes(id))];
  return run(world, 'Reorder event groups', (tx) => { order.forEach((id, i) => { if (world.get('event_group', id)!.sort_order !== i) tx.patch('event_group', id, { sort_order: i }); }); });
}

/** Move an event from one group to another (D209: dragged onto another track); `to` null: into no group but those it has besides. */
export function moveEventToGroup(world: World, eventId: string, from: string | null, to: string | null): CommandResult {
  const ev = world.get('event', eventId);
  if (!ev || isBaseEvent(ev.id)) throw new Error('Choose an event first.');
  if (to && !world.get('event_group', to)) throw new Error('That group no longer exists.');
  const now = groupsOfEvent(world, eventId);
  const next = [...new Set([...(to ? [to] : []), ...now.filter((g) => g !== from)])];
  const name = to ? world.get('event_group', to)!.name : 'no group';
  return run(world, `"${ev.name}" to ${to ? `"${name}"` : name}`, (tx) => {
    for (const m of world.all('event_group_member').filter((x) => x.event_id === eventId)) if (!next.includes(m.group_id)) tx.remove('event_group_member', m.id);
    for (const g of next) insertMember(tx, g, eventId);
  });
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
  if (!ev || isBaseEvent(ev.id)) throw new Error('Choose an event first.');
  for (const g of groupIds) if (!world.get('event_group', g)) throw new Error('That group no longer exists.');
  const want = new Set(groupIds);
  return run(world, `Change the groups of "${ev.name}"`, (tx) => {
    for (const m of world.all('event_group_member').filter((x) => x.event_id === eventId)) if (!want.has(m.group_id)) tx.remove('event_group_member', m.id);
    for (const g of want) insertMember(tx, g, eventId);
  });
}

/** Add many events to one event group (one undo step); events already in it are left as they are. */
export function addEventsToGroup(world: World, eventIds: string[], groupId: string): CommandResult {
  const g = world.get('event_group', groupId);
  if (!g) throw new Error('That group no longer exists.');
  return run(world, `Add to "${g.name}"`, (tx) => {
    for (const id of eventIds) if (!isBaseEvent(id) && world.get('event', id)) insertMember(tx, groupId, id);
  });
}

/** The groups an event belongs to, in display order. */
export function groupsOfEvent(world: World, eventId: string): string[] {
  return eventGroupIndex(world).get(eventId) ?? [];
}

/** The groups of every event that is in any (in the groups' order), kept until groups or memberships change. */
const groupIndexes = new WeakMap<World, { key: string; index: Map<string, string[]> }>();
function eventGroupIndex(world: World): Map<string, string[]> {
  const key = `${world.tableRevision('event_group')}|${world.tableRevision('event_group_member')}`;
  let kept = groupIndexes.get(world);
  if (!kept || kept.key !== key) {
    const order = new Map(world.rows('event_group').map((g) => [g.id, g.sort_order]));
    const index = new Map<string, string[]>();
    for (const m of world.rows('event_group_member')) {
      const l = index.get(m.event_id);
      if (l) l.push(m.group_id); else index.set(m.event_id, [m.group_id]);
    }
    for (const l of index.values()) l.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    groupIndexes.set(world, (kept = { key, index }));
  }
  return kept.index;
}

/**
 * Whether an event is shown under a group filter: null shows every event; otherwise the event shows
 * if it is in a chosen group, or if it is in no group and 'ungrouped' is chosen.
 */
export function eventShown(world: World, eventId: string, filter: Set<string> | null): boolean {
  if (!filter) return true;
  const groups = eventGroupIndex(world).get(eventId);
  if (!groups || !groups.length) return filter.has(UNGROUPED);
  return groups.some((g) => filter.has(g));
}
export const UNGROUPED = '__ungrouped';

// ---------------------------------------------------------------- today's countries

export interface CountryToAdd {
  name: string;
  /** Each polygon: its outline, then its holes, as [lon, lat] points. */
  polygons: Array<Array<Array<[number, number]>>>;
  color?: string;
  /** A picture to fill it with (for example its flag), for countries created now. */
  fill?: CountryFill;
}

/**
 * Add countries and their territory in one step: each country is created (or an existing one with
 * the same name is used) and its land is painted as a correction or as part of an event. All outlines
 * go into the map together, so the map's structure is rebuilt once however many countries there are.
 * With `into`, their land is given to that existing country instead (Greece's borders added to a
 * country of the user's own, say), and no countries are created. With `onlyFrom` (D171), only land those
 * owners hold at the edit's moment is given ('' for land nobody holds): a province taken from one country, never
 * the sea or a neighbour's land along a border drawn a little differently. With `clear`, the land goes to
 * nobody; with `outside`, the change is to the land those owners hold outside the outlines instead.
 */
export function addCountries(world: World, engine: Engine, o: { spaceId: string; layerId: string; countries: CountryToAdd[]; mode: EditMode; snap?: number; newEvent?: EventInput; into?: NewOwner; transition?: TransitionSpec | null; onlyFrom?: string[]; clear?: boolean; outside?: boolean; label?: string }): CommandResult<{ entities: string[]; eventId: string | null }> {
  checkTarget(world, { spaceId: o.spaceId, layerId: o.layerId, mode: o.newEvent ? undefined : o.mode, value: typeof o.into === 'string' ? o.into : undefined });
  if (!o.countries.length) throw new Error('Choose at least one country.');
  if (o.outside && !o.onlyFrom) throw new Error('Say whose land outside the outlines changes.');
  const intoName = o.into === undefined ? '' : typeof o.into === 'string' ? world.get('entity', o.into)!.name : o.into.name.trim();
  const label = o.label ? o.label : o.clear ? `Clear ${o.outside ? 'land outside ' : ''}${o.countries.length === 1 ? o.countries[0].name : `${o.countries.length} regions`}` : o.into
    ? `Add ${o.countries.length === 1 ? o.countries[0].name : `${o.countries.length} countries`} to ${intoName}`
    : o.countries.length === 1 ? `Add ${o.countries[0].name}` : `Add ${o.countries.length} countries`;
  return run(world, label, (tx) => {
    // Optionally the event they belong to is created in the same step (one undo).
    const eventId = o.newEvent ? insertEventIn(tx, o.newEvent) : null;
    if (eventId) o = { ...o, mode: { kind: 'new', eventId } };
    // Into a country made in the same step (the region picker's "a new country").
    const into = o.into === undefined ? undefined : ownerIn(tx, o.into);
    const existing = new Map(world.all('entity').filter((e) => e.type_id === 'polity' || e.type_id === 'faction').map((e) => [e.name.toLowerCase(), e.id]));
    const entities: string[] = [];
    // Outlines: each polygon's outer ring and holes, oriented with the area they surround on the left.
    const rings: Vec3[][] = [];
    const parts: Array<Array<{ outer: number; holes: number[] }>> = [];
    for (const c of o.countries) {
      const polys: Array<{ outer: number; holes: number[] }> = [];
      for (const poly of c.polygons) {
        const outer = ringFromMapPoints(poly[0], 1);
        if (!outer) continue;
        const entry = { outer: rings.push(outer) - 1, holes: [] as number[] };
        for (const h of poly.slice(1)) { const hr = ringFromMapPoints(h, 1); if (hr) entry.holes.push(rings.push(hr) - 1); }
        polys.push(entry);
      }
      parts.push(polys);
    }
    const paths = tx.kernel(o.spaceId, (arr) => arr.insertPaths(rings, { closed: true, snap: o.snap ?? 1e-8 }));
    const arr = world.arrangement(o.spaceId);
    const lefts = arr.facesLeftOfMany(paths);
    // Each outline's ring as given (lon, lat), for checking what the map says it encloses.
    const ringOf: Array<Array<[number, number]>> = [];
    for (const c of o.countries) for (const poly of c.polygons) { if (ringFromMapPoints(poly[0], 1)) { ringOf.push(poly[0] as Array<[number, number]>); for (const h of poly.slice(1)) if (ringFromMapPoints(h, 1)) ringOf.push(h as Array<[number, number]>); } }
    const insideOf = (i: number) => {
      const found = arr.isSimpleCycle(paths[i]) && arr.separatesFaces(paths[i]) ? lefts[i] : arr.facesWoundBy(paths[i]);
      return enclosedOnly(arr, found, paths[i], ringOf[i]);
    };
    const items: Array<{ leaves: Iterable<number>; value: string | null }> = [];
    // Only land held by these owners at the edit's moment (D171).
    let heldBy: ((f: number) => boolean) | null = null;
    if (o.onlyFrom) {
      const from = new Set(o.onlyFrom);
      const ev = o.mode.kind === 'new' ? world.get('event', o.mode.eventId) : undefined;
      const t = o.mode.kind === 'new' ? o.mode.at ?? (ev ? eventStart(ev) : NEG_INF) : o.mode.t;
      const ownerOf = ownerReader(arr, engine.partitionState(o.spaceId, o.layerId, t));
      heldBy = (f) => from.has(ownerOf(f) ?? '');
    }
    // Everything the owners hold outside the outlines (D171), or (clear) the land given to nobody: one change.
    if (o.outside || o.clear) {
      const inside = new Set<number>();
      for (const polys of parts) for (const p of polys) {
        const holes = new Set<number>();
        for (const h of p.holes) for (const f of leafDescendants(arr, insideOf(h))) holes.add(f);
        for (const f of leafDescendants(arr, insideOf(p.outer))) if (!holes.has(f)) inside.add(f);
      }
      const faces = o.outside ? arr.leafFaces().filter((f) => !inside.has(f) && heldBy!(f)) : [...inside].filter((f) => !heldBy || heldBy(f));
      const value = o.clear ? null : into ?? null;
      if (faces.length) {
        if (o.mode.kind === 'new') {
          const [kept] = withoutLocked(world, engine, o.spaceId, o.layerId, o.mode, [{ leaves: faces, value }]);
          const set = [...kept.leaves];
          if (set.length) chainRecorded(tx, insertAssignEffect(tx, { eventId: o.mode.eventId, spaceId: o.spaceId, layerId: o.layerId, faces: canonicalFaces(arr, set), value, at: o.mode.at ?? null, transition: o.transition ?? null, intent: { op: 'paint', value } }));
        } else writeAssignments(tx, engine, o.spaceId, o.layerId, o.mode, [{ leaves: faces, value }]);
      }
      return { entities: into ? [into] : [], eventId };
    }
    o.countries.forEach((c, k) => {
      // Into an existing country: its territory grows; no country of this name is created.
      let id = into ?? existing.get(c.name.toLowerCase());
      if (!id) {
        id = newId('ent');
        const style = c.fill?.asset ? JSON.stringify({ fill: c.fill }) : '{}';
        tx.insert('entity', { id, type_id: 'polity', branch_id: MAIN_BRANCH, name: c.name, color: c.color ?? suggestColor(world), notes: '', created_seq: world.nextSeq('entity'), style, group_id: '' });
        existing.set(c.name.toLowerCase(), id);
      }
      if (!entities.includes(id)) entities.push(id);
      const faces = new Set<number>();
      for (const p of parts[k]) {
        const holes = new Set<number>();
        for (const h of p.holes) for (const f of leafDescendants(arr, insideOf(h))) holes.add(f);
        for (const f of leafDescendants(arr, insideOf(p.outer))) if (!holes.has(f) && (!heldBy || heldBy(f))) faces.add(f);
      }
      if (!faces.size) return;
      if (o.mode.kind === 'new') {
        const [kept] = withoutLocked(world, engine, o.spaceId, o.layerId, o.mode, [{ leaves: faces, value: id }]);
        faces.clear();
        for (const f of kept.leaves) faces.add(f);
        if (!faces.size) return;
      }
      if (o.mode.kind === 'new') chainRecorded(tx, insertAssignEffect(tx, { eventId: o.mode.eventId, spaceId: o.spaceId, layerId: o.layerId, faces: canonicalFaces(arr, [...faces]), value: id, at: o.mode.at ?? null, transition: o.transition ?? null, intent: { op: 'paint', value: id } }));
      else items.push({ leaves: faces, value: id });
    });
    if (o.mode.kind !== 'new' && items.length) writeAssignments(tx, engine, o.spaceId, o.layerId, o.mode, items);
    return { entities, eventId };
  });
}

/**
 * Give the land within outlines (longitude, latitude; each polygon its outline, then its holes) to an owner, or to
 * nobody, taking only the land the owners in `onlyFrom` hold at the edit's moment (D222: what an advance takes from a
 * neighbour, a buffer zone along a border): as a correction from a date or in an event (made in the same step with
 * `newEvent`); one undo step under `label`.
 */
export function giveLand(world: World, engine: Engine, o: { spaceId: string; layerId: string; polygons: Array<Array<Array<[number, number]>>>; value: string | null; onlyFrom: string[]; mode: EditMode; newEvent?: EventInput; transition?: TransitionSpec | null; label: string }): CommandResult<{ eventId: string | null }> {
  if (!o.polygons.length) throw new Error('There is no land to give.');
  if (!o.onlyFrom.length) throw new Error('Say whose land is taken.');
  if (o.value !== null && o.onlyFrom.includes(o.value) && o.onlyFrom.length === 1) throw new Error('A country cannot take land from itself.');
  const r = addCountries(world, engine, { spaceId: o.spaceId, layerId: o.layerId, countries: [{ name: o.label, polygons: o.polygons }], mode: o.mode, newEvent: o.newEvent, into: o.value ?? undefined, clear: o.value === null, onlyFrom: o.onlyFrom, transition: o.transition, label: o.label });
  return { label: r.label, diffs: r.diffs, result: { eventId: r.result.eventId } };
}

/**
 * Divide the land an owner holds among zones (D223: zones of control round its cities): each parcel of `from`'s land
 * at the edit's moment goes to the zone it lies in (judged by points just inside it against the zones' outlines; a
 * point in none counts for the zone nearest it), each zone to its owner (an existing one, or a country made in the
 * same step; a zone whose owner is `from` stays with it). The zones' outlines go into the map first, so that the
 * parcels follow them. As a correction from a date or in an event (made in the same step with `newEvent`); one undo
 * step under `label`.
 */
export function divideLand(world: World, engine: Engine, o: { spaceId: string; layerId: string; from: string; zones: Array<{ owner: NewOwner; polygons: Array<Array<Array<[number, number]>>> }>; mode: EditMode; newEvent?: EventInput; transition?: TransitionSpec | null; label: string }): CommandResult<{ entities: string[]; eventId: string | null }> {
  checkTarget(world, { spaceId: o.spaceId, layerId: o.layerId, mode: o.newEvent ? undefined : o.mode });
  const country = world.get('entity', o.from);
  if (!country) throw new Error('That country no longer exists.');
  if (o.zones.length < 2) throw new Error('Divide the land among two places at least.');
  if (isLocked(world, o.from)) throw new Error(`${country.name} is locked: unlock it to divide its land.`);
  return run(world, o.label, (tx) => {
    const eventId = o.newEvent ? insertEventIn(tx, o.newEvent) : null;
    const mode: EditMode = eventId ? { kind: 'new', eventId } : o.mode;
    const owners = o.zones.map((z) => ownerIn(tx, z.owner));
    // The zones' outlines into the map, all at once.
    const rings: Vec3[][] = [];
    for (const z of o.zones) for (const p of z.polygons) for (const r of p) { const v = ringFromMapPoints(r, 1); if (v) rings.push(v); }
    if (rings.length) tx.kernel(o.spaceId, (arr) => arr.insertPaths(rings, { closed: true, snap: 1e-8 }));
    const arr = world.arrangement(o.spaceId);
    const ev = mode.kind === 'new' ? world.get('event', mode.eventId) : undefined;
    const t = mode.kind === 'new' ? mode.at ?? (ev ? eventStart(ev) : o.newEvent?.start ?? NEG_INF) : mode.t;
    const ownerOf = ownerReader(arr, engine.partitionState(o.spaceId, o.layerId, t));
    const zoneOf = zoneFinder(o.zones.map((z) => z.polygons));
    const leaves: number[][] = o.zones.map(() => []);
    for (const f of arr.leafFaces()) {
      if (ownerOf(f) !== o.from) continue;
      // (Points just inside the parcel, each counted for its zone: the parcel goes to the zone most of them lie in.)
      const votes = new Map<number, number>();
      for (const [lon, lat] of insidePoints(arr, f)) { const z = zoneOf(lon, lat); if (z >= 0) votes.set(z, (votes.get(z) ?? 0) + 1); }
      let best = -1, most = 0;
      for (const [z, c] of votes) if (c > most) { most = c; best = z; }
      if (best >= 0 && owners[best] !== o.from) leaves[best].push(f);
    }
    const items = owners.map((value, k) => ({ leaves: leaves[k], value })).filter((it) => it.leaves.length);
    if (mode.kind === 'new') {
      for (const it of withoutLocked(world, engine, o.spaceId, o.layerId, mode, items)) {
        const set = [...it.leaves];
        if (set.length) chainRecorded(tx, insertAssignEffect(tx, { eventId: mode.eventId, spaceId: o.spaceId, layerId: o.layerId, faces: canonicalFaces(arr, set), value: it.value, at: mode.at ?? null, transition: o.transition ?? null, intent: { op: 'paint', value: it.value } }));
      }
    } else if (items.length) writeAssignments(tx, engine, o.spaceId, o.layerId, mode, items);
    return { entities: [...new Set(owners.filter((x) => x !== o.from))], eventId };
  });
}

/** Points just inside a parcel: the middles of some of its sides (about `most`), moved a couple of metres into it. */
function insidePoints(arr: ReturnType<World['arrangement']>, f: number, most = 9): Array<[number, number]> {
  const NUDGE = 2e-5; // degrees: about two metres
  const rings = arr.faceRingsLonLat(f);
  const sides = rings.reduce((n, r) => n + r.length, 0);
  const step = Math.max(1, Math.floor(sides / most));
  const out: Array<[number, number]> = [];
  let k = 0;
  for (const r of rings) for (let i = 0; i < r.length; i++, k++) {
    if (k % step) continue;
    const [ax, ay] = r[i], [bx0, by] = r[(i + 1) % r.length];
    const bx = bx0 + 360 * Math.round((ax - bx0) / 360);
    const cos = Math.max(0.05, Math.cos((((ay + by) / 2) * Math.PI) / 180));
    const dx = (bx - ax) * cos, dy = by - ay, len = Math.hypot(dx, dy);
    if (!(len > 0)) continue;
    // (A parcel lies on the left of its rings.)
    out.push([(ax + bx) / 2 + ((-dy / len) * NUDGE) / cos, (ay + by) / 2 + (dx / len) * NUDGE]);
  }
  return out;
}

/**
 * What an outline encloses, checked against the outline itself (D177). Where the map's parcels disagree with
 * themselves (old borders and new ones crossing almost along each other, as today's country outlines and province
 * outlines do round the Aral Sea), the faces found inside an outline can run far beyond it: a province took a whole
 * region. When the faces found cover clearly more than the outline encloses, only those that lie inside the outline
 * are kept: points just inside each face (the middles of some of its borders, moved a couple of metres into it) are
 * tested against the outline as given, and most must be inside it.
 */
function enclosedOnly(arr: ReturnType<World['arrangement']>, found: Set<number>, path: PathStep[], ring: Array<[number, number]> | undefined): Set<number> {
  if (!ring || ring.length < 3) return found;
  let area = 0;
  for (const f of leafDescendants(arr, found)) area += arr.faceArea(f);
  const want = arr.pathLeftArea(path);
  if (area <= want * 1.15 + 1e-9) return found;
  // A test for the inside of the outline (longitudes taken round to its side of the planet).
  const ref = ring[0][0];
  const xs = ring.map(([lon]) => lon + 360 * Math.round((ref - lon) / 360)), ys = ring.map(([, lat]) => lat);
  const inside = (lon: number, lat: number) => {
    const x = lon + 360 * Math.round((ref - lon) / 360);
    let c = false;
    for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) if ((ys[i] > lat) !== (ys[j] > lat) && x < ((xs[j] - xs[i]) * (lat - ys[i])) / (ys[j] - ys[i]) + xs[i]) c = !c;
    return c;
  };
  const NUDGE = 2e-5; // degrees: about two metres, far more than the map's rounding
  // (The faces found may miss some of those inside: every face over the outline's box is looked at.)
  let w = Infinity, e = -Infinity, so = Infinity, no2 = -Infinity;
  for (let i = 0; i < xs.length; i++) { w = Math.min(w, xs[i]); e = Math.max(e, xs[i]); so = Math.min(so, ys[i]); no2 = Math.max(no2, ys[i]); }
  const kept = new Set<number>();
  for (const f of arr.leafFaces()) {
    const rings = arr.faceRingsLonLat(f);
    let over = false;
    for (const r of rings) { for (const [lon, lat] of r) { const x = lon + 360 * Math.round((ref - lon) / 360); if (x >= w && x <= e && lat >= so && lat <= no2) { over = true; break; } } if (over) break; }
    if (!over) continue;
    const edges = rings.reduce((n, r) => n + r.length, 0);
    const step = Math.max(1, Math.floor(edges / 9));
    let yes = 0, no = 0, k = 0;
    for (const r of rings) for (let i = 0; i < r.length; i++, k++) {
      if (k % step) continue;
      const [ax, ay] = r[i], [bx0, by] = r[(i + 1) % r.length];
      const bx = bx0 + 360 * Math.round((ax - bx0) / 360);
      const cos = Math.max(0.05, Math.cos((((ay + by) / 2) * Math.PI) / 180));
      const dx = (bx - ax) * cos, dy = by - ay, len = Math.hypot(dx, dy);
      if (!(len > 0)) continue;
      // The face lies on the left of its rings: the point is moved that way.
      const mx = (ax + bx) / 2 + ((-dy / len) * NUDGE) / cos, my = (ay + by) / 2 + (dx / len) * NUDGE;
      if (inside(mx, my)) yes++; else no++;
    }
    if (yes > no) kept.add(f);
  }
  return kept;
}

/**
 * Territories from a map of a date (improvement B, D120; read from GeoJSON by domain/geojson-import.ts): each
 * country given the land the map shows from date `t` (or, at the beginning of time, as the starting map). A
 * country of the same name already in the project goes on, its land changing; others are created. With
 * `replace`, land of the layer that the map does not show becomes nobody's at that date, so that a series of
 * maps, each of its year, plays as the history between them. One undo step.
 */
export function importTerritories(world: World, engine: Engine, o: { spaceId: string; layerId: string; t: Instant; countries: CountryToAdd[]; replace: boolean; label?: string; snap?: number; matchKm?: number }): CommandResult<{ entities: string[]; created: number; cleared: number; skipped: string[] }> {
  const start = o.t.day === -Infinity;
  const mode: EditMode = start ? { kind: 'correct', t: NEG_INF } : { kind: 'change', t: o.t };
  checkTarget(world, { spaceId: o.spaceId, layerId: o.layerId, mode });
  if (!o.countries.length) throw new Error('The map holds no countries to import.');
  const tol = matchTolerance(world, o.spaceId, o.matchKm);
  return run(world, o.label ?? `Import ${o.countries.length} ${o.countries.length === 1 ? 'country' : 'countries'}`, (tx) => {
    // Who holds what at that date, before the new outlines cut the parcels.
    const before = o.replace ? engine.partitionState(o.spaceId, o.layerId, o.t) : null;
    const placed = placeOutlines(tx, o.spaceId, o.countries, tol, o.snap ?? 1e-8);
    const arr = world.arrangement(o.spaceId);
    const owners = ownersByName(world);
    const items: Array<{ leaves: Iterable<number>; value: string | null }> = [];
    const entities: string[] = [], covered = new Set<number>();
    let created = 0;
    o.countries.forEach((c, k) => {
      const faces = [...placed.faces[k]].filter((f) => !covered.has(f));
      if (!faces.length) return;
      const r = owners.idFor(tx, c);
      if (r.created) created++;
      if (!entities.includes(r.id)) entities.push(r.id);
      for (const f of faces) covered.add(f);
      items.push({ leaves: faces, value: r.id });
    });
    // Land the map does not show: nobody's from that date.
    let cleared = 0;
    if (before) {
      const gone = new Set<number>();
      for (const [face, st] of before) if (st.value) for (const leaf of leafDescendants(arr, [face])) if (!covered.has(leaf)) gone.add(leaf);
      if (gone.size) { items.push({ leaves: gone, value: null }); cleared = gone.size; }
    }
    if (items.length) writeAssignments(tx, engine, o.spaceId, o.layerId, mode, items);
    return { entities, created, cleared, skipped: placed.skipped };
  });
}

/**
 * Territories from a dataset that dates each of its shapes (as CShapes does, D123): a shape is its country's
 * land from its first date to its last. At every date where shapes begin or end, those beginning take their land
 * (their outlines put in then, following the borders already there) and the land of those ending that no shape
 * of the time covers becomes nobody's. The earliest shapes can be the starting map. One undo step for it all.
 */
export function importDatedTerritories(world: World, engine: Engine, o: { spaceId: string; layerId: string; shapes: Array<CountryToAdd & { from: Instant; to: Instant }>; earliestAsStart: boolean; label?: string; snap?: number; matchKm?: number }): CommandResult<{ entities: string[]; created: number; dates: number; skipped: string[]; from: Instant | null; to: Instant | null }> {
  checkTarget(world, { spaceId: o.spaceId, layerId: o.layerId, mode: { kind: 'correct', t: NEG_INF } });
  if (!o.shapes.length) throw new Error('The file holds no dated shapes to import.');
  const tol = matchTolerance(world, o.spaceId, o.matchKm);
  // Every moment where something begins or ends, in order.
  const key = (t: Instant) => `${t.day}|${t.ms}`;
  const moments = new Map<string, Instant>();
  for (const sh of o.shapes) { moments.set(key(sh.from), sh.from); if (Number.isFinite(sh.to.day)) moments.set(key(sh.to), sh.to); }
  const times = [...moments.values()].sort(compare);
  const finite = times.filter((t) => Number.isFinite(t.day));
  const earliest = finite[0] ?? null;
  return run(world, o.label ?? `Import ${o.shapes.length} dated ${o.shapes.length === 1 ? 'shape' : 'shapes'}`, (tx) => {
    const arr = world.arrangement(o.spaceId);
    const owners = ownersByName(world);
    const faces: Array<Set<number> | null> = o.shapes.map(() => null);
    const entities: string[] = [], skipped: string[] = [];
    let created = 0, dates = 0;
    for (const t of times) {
      const starting = o.shapes.map((sh, i) => [sh, i] as const).filter(([sh]) => compare(sh.from, t) === 0);
      if (starting.length) {
        const placed = placeOutlines(tx, o.spaceId, starting.map(([sh]) => sh), tol, o.snap ?? 1e-8);
        starting.forEach(([, i], k) => { faces[i] = placed.faces[k]; });
        for (const n of placed.skipped) if (!skipped.includes(n)) skipped.push(n);
      }
      const kids = childrenMap(arr);
      const now = (i: number) => leafDescendants(arr, faces[i] ?? [], kids);
      // The land of every shape of the time.
      const covered = new Set<number>();
      o.shapes.forEach((sh, i) => { if (faces[i] && compare(sh.from, t) <= 0 && compare(t, sh.to) < 0) for (const f of now(i)) covered.add(f); });
      const items: Array<{ leaves: Iterable<number>; value: string | null }> = [], taken = new Set<number>();
      for (const [sh, i] of starting) {
        const land = [...now(i)].filter((f) => !taken.has(f));
        if (!land.length) continue;
        const r = owners.idFor(tx, sh);
        if (r.created) created++;
        if (!entities.includes(r.id)) entities.push(r.id);
        for (const f of land) taken.add(f);
        items.push({ leaves: land, value: r.id });
      }
      const gone = new Set<number>();
      o.shapes.forEach((sh, i) => { if (faces[i] && compare(sh.to, t) === 0) for (const f of now(i)) if (!covered.has(f)) gone.add(f); });
      if (gone.size) items.push({ leaves: gone, value: null });
      if (!items.length) continue;
      dates++;
      const start = !Number.isFinite(t.day) || (o.earliestAsStart && earliest && compare(t, earliest) === 0 && !times.some((x) => !Number.isFinite(x.day)));
      writeAssignments(tx, engine, o.spaceId, o.layerId, start ? { kind: 'correct', t: NEG_INF } : { kind: 'change', t }, items);
    }
    return { entities, created, dates, skipped, from: earliest, to: finite.length ? finite[finite.length - 1] : null };
  });
}

/** How close (radians) a border must be to one already on the map to be taken as it (imports, D120): `km` on this map's planet, 5 km unless given. */
function matchTolerance(world: World, spaceId: string, km?: number): number {
  const radiusKm = (world.get('map_space', spaceId)?.radius_m ?? 6371008.8) / 1000;
  return Math.max(0, km ?? 5) / radiusKm;
}

/** Countries and factions by name (case ignored), and a new country for a name not yet in the project. */
function ownersByName(world: World): { idFor: (tx: Tx, c: { name: string; color?: string }) => { id: string; created: boolean } } {
  const existing = new Map(world.all('entity').filter((e) => e.type_id === 'polity' || e.type_id === 'faction').map((e) => [e.name.toLowerCase(), e.id]));
  return {
    idFor(tx, c) {
      const known = existing.get(c.name.toLowerCase());
      if (known) return { id: known, created: false };
      const id = newId('ent');
      tx.insert('entity', { id, type_id: 'polity', branch_id: MAIN_BRANCH, name: c.name, color: c.color ?? suggestColor(world), notes: '', created_seq: world.nextSeq('entity'), style: '{}', group_id: '' });
      existing.set(c.name.toLowerCase(), id);
      return { id, created: true };
    },
  };
}

/**
 * Puts the outlines of countries into the parcel map and gives each its leaf parcels (its pieces less their
 * holes; a parcel goes to the first country covering it). Borders within `tol` of borders already there follow
 * them (D120: no slivers between a border and the same border drawn again). An outline that cannot be joined to
 * the borders around it is found by halves (the others go in), tried as drawn, and otherwise left out: its
 * country is named in `skipped`.
 */
function placeOutlines(tx: Tx, spaceId: string, countries: CountryToAdd[], tol: number, snap: number): { faces: Array<Set<number>>; skipped: string[] } {
  const world = tx.world;
  const rings: Vec3[][] = [];
  const parts: Array<Array<{ outer: number; holes: number[] }>> = [];
  for (const c of countries) {
    const polys: Array<{ outer: number; holes: number[] }> = [];
    for (const poly of c.polygons) {
      const outer = ringFromMapPoints(poly[0], 1);
      if (!outer) continue;
      const entry = { outer: rings.push(outer) - 1, holes: [] as number[] };
      for (const h of poly.slice(1)) { const hr = ringFromMapPoints(h, 1); if (hr) entry.holes.push(rings.push(hr) - 1); }
      polys.push(entry);
    }
    parts.push(polys);
  }
  const arr = world.arrangement(spaceId);
  // Each outline along the borders already there (kept as drawn where that leaves too few points for an area).
  const use = rings.map((r) => { if (!tol) return r; const f = arr.followBorders(r, tol, true); return f.length >= 3 ? f : r; });
  // The parcels inside each outline, worked out as soon as it is in (and followed through later splits below):
  // an outline put in by itself, when the whole set could not go in at once, is never put in again.
  const inside: Array<Set<number> | null> = rings.map(() => null);
  const tryInsert = (idx: number[]): boolean => {
    try {
      const ps = tx.kernel(spaceId, (a) => a.insertPaths(idx.map((i) => use[i]), { closed: true, snap }));
      const lefts = arr.facesLeftOfMany(ps);
      idx.forEach((i, k) => { const p = ps[k]; inside[i] = arr.isSimpleCycle(p) && arr.separatesFaces(p) ? lefts[k] : arr.facesWoundBy(p); });
      return true;
    } catch (e) {
      if (!(e instanceof TopologyError)) throw e;
      return false;
    }
  };
  const all = rings.map((_, i) => i), failed = new Set<number>();
  if (all.length && !tryInsert(all)) {
    const halves = (idx: number[]): void => {
      if (!idx.length || tryInsert(idx)) return;
      if (idx.length === 1) {
        const i = idx[0];
        if (use[i] !== rings[i]) { use[i] = rings[i]; if (tryInsert(idx)) return; }
        failed.add(i);
        return;
      }
      halves(idx.slice(0, idx.length >> 1));
      halves(idx.slice(idx.length >> 1));
    };
    halves(all);
  }
  const kids = childrenMap(arr);
  const insideOf = (i: number): Set<number> => leafDescendants(arr, inside[i] ?? [], kids);
  const covered = new Set<number>(), skipped: string[] = [];
  const faces = countries.map((c, k) => {
    const mine = new Set<number>();
    for (const p of parts[k]) {
      if (failed.has(p.outer)) continue;
      const holes = new Set<number>();
      for (const h of p.holes) for (const f of insideOf(h)) holes.add(f);
      for (const f of insideOf(p.outer)) if (!holes.has(f) && !covered.has(f)) mine.add(f);
    }
    if (parts[k].some((p) => failed.has(p.outer) || p.holes.some((h) => failed.has(h)))) skipped.push(c.name);
    for (const f of mine) covered.add(f);
    return mine;
  });
  return { faces, skipped };
}

// ---------------------------------------------------------------- locked countries (D87)

/** Whether a country is locked: its land and borders stay as they are until it is unlocked. */
export function isLocked(world: World, id: string | null | undefined): boolean {
  if (!id) return false;
  const e = world.get('entity', id);
  return !!e && e.style.includes('"locked"') && entityStyle(e).locked === true;
}

/** Lock or unlock countries (one undo step); the rest of their look is kept. */
export function setLocked(world: World, ids: string[], locked: boolean): CommandResult {
  for (const id of ids) if (!world.get('entity', id)) throw new Error('One of them no longer exists.');
  const what = ids.length === 1 ? `"${world.get('entity', ids[0])!.name}"` : `${ids.length} countries`;
  return run(world, `${locked ? 'Lock' : 'Unlock'} ${what}`, (tx) => {
    for (const id of ids) {
      if (isLocked(world, id) === locked) continue;
      const st = entityStyle(world.get('entity', id));
      if (locked) st.locked = true; else delete st.locked;
      tx.patch('entity', id, { style: JSON.stringify(st) });
    }
  });
}

/** The locked countries whose land edits left out since this was last asked (their names). */
let lockedLeftOut = new Set<string>();
export function takeLockedSkipped(): string[] {
  const out = [...lockedLeftOut];
  lockedLeftOut = new Set();
  return out;
}

/** Refuse an edit that would change a locked country. */
function refuseLocked(world: World, ids: Iterable<string | null | undefined>): void {
  for (const id of ids) if (id && isLocked(world, id)) throw new Error(`"${world.get('entity', id)!.name}" is locked: unlock it to change its land.`);
}

/** The moment an edit takes effect: who holds the land then is what a lock keeps. */
function editMoment(world: World, mode: EditMode): Instant {
  if (mode.kind !== 'new') return mode.t;
  if (mode.at) return mode.at;
  const ev = world.get('event', mode.eventId);
  return ev ? eventStart(ev) : NEG_INF;
}

/**
 * An edit's land without what locked countries hold at the edit's moment (named for takeLockedSkipped);
 * land is never given to a locked country (refused). Nothing to do when no country is locked.
 */
function withoutLocked<T extends { leaves: Iterable<number>; value: string | null }>(world: World, engine: Engine, spaceId: string, layerId: string, mode: EditMode, items: T[]): Array<{ leaves: number[]; value: string | null }> {
  if (!world.all('entity').some((e) => e.style.includes('"locked"') && isLocked(world, e.id))) return items.map((x) => ({ leaves: [...x.leaves], value: x.value }));
  refuseLocked(world, items.map((x) => x.value));
  const t = editMoment(world, mode);
  return items.map((x) => ({
    value: x.value,
    leaves: [...x.leaves].filter((leaf) => {
      const held = engine.latest(spaceId, layerId, leaf, t)?.value ?? null;
      if (!held || !isLocked(world, held)) return true;
      lockedLeftOut.add(world.get('entity', held)!.name);
      return false;
    }),
  }));
}

// ---------------------------------------------------------------- territory

export type EditMode =
  | { kind: 'new'; eventId: string; at?: Instant | null }
  /** Retroactive: fixes the period being viewed inside the change that started it (the starting map at NEG_INF). */
  | { kind: 'correct'; t: Instant }
  /** "Correct this period": a change from `t` on, until something later changes the area; no event. */
  | { kind: 'change'; t: Instant };

/** Write territory changes as the edit mode says (one change for all the items). */
function writeAssignments(tx: Tx, engine: Engine, spaceId: string, layerId: string, mode: EditMode, items: Array<{ leaves: Iterable<number>; value: string | null }>, extra: { transition?: TransitionSpec | null; intent?: unknown } = {}): void {
  items = withoutLocked(tx.world, engine, spaceId, layerId, mode, items);
  const arr = tx.world.arrangement(spaceId);
  if (mode.kind === 'correct' || (mode.kind === 'change' && mode.t.day === -Infinity)) {
    correctPeriods(tx, engine, spaceId, layerId, items, mode.t);
    return;
  }
  const sets: Array<[number[], string | null]> = items.map((x) => [canonicalFaces(arr, x.leaves), x.value]);
  const nonEmpty = sets.filter(([f]) => f.length);
  if (!nonEmpty.length) return;
  const id = mode.kind === 'new'
    ? insertAssignEffect(tx, { eventId: mode.eventId, spaceId, layerId, faces: nonEmpty[0][0], value: nonEmpty[0][1], at: mode.at ?? null, transition: extra.transition ?? null, intent: extra.intent })
    : insertAssignEffect(tx, { eventId: correctionEvent(tx, mode.t), spaceId, layerId, faces: nonEmpty[0][0], value: nonEmpty[0][1], at: mode.t, intent: extra.intent });
  if (nonEmpty.length > 1) tx.patch('effect', id, { resolution: JSON.stringify({ set: nonEmpty } satisfies Resolution) });
  if (mode.kind === 'new') chainRecorded(tx, id);
}

/**
 * Changes recorded to last "until the next change recorded into the event" (D86): a change put into
 * an event ends the one just before it on the same layer, if that one was recorded so; and one so
 * recorded itself lasts until the change just after it, if there is one (else until the event ends).
 */
function chainRecorded(tx: Tx, effectId: string): void {
  const world = tx.world;
  const ef = world.get('effect', effectId);
  const ev = ef ? world.get('event', ef.event_id) : undefined;
  if (!ef || !ev || isBaseEvent(ev.id) || ef.kind !== 'assign') return;
  const t = effectTime(ef, ev);
  let before: Instant | null = null, after: Instant | null = null;
  const others = world.all('effect').filter((f) => f.id !== ef.id && f.event_id === ev.id && f.kind === 'assign' && f.layer_id === ef.layer_id);
  for (const f of others) {
    const ft = effectTime(f, ev);
    const c = compare(ft, t);
    if (c < 0 && (!before || compare(ft, before) > 0)) before = ft;
    if (c > 0 && (!after || compare(ft, after) < 0)) after = ft;
  }
  if (before) {
    for (const f of others) {
      const spec = parseJSON<TransitionSpec | null>(f.transition, null);
      if (spec?.next && compare(effectTime(f, ev), before) === 0) tx.patch('effect', f.id, { transition: JSON.stringify({ ...spec, until: toStore(t) }) });
    }
  }
  const own = parseJSON<TransitionSpec | null>(ef.transition, null);
  if (own?.next) {
    const { until: _old, ...rest } = own;
    tx.patch('effect', ef.id, { transition: JSON.stringify(after ? { ...rest, until: toStore(after) } : rest) });
  }
}

/**
 * How long a change in an event takes (D86): until a moment, for a while from its own time, or (null)
 * until its event ends. It keeps how it spreads; it is no longer tied to the next change recorded.
 */
export function setEffectLength(world: World, effectId: string, length: { until: Instant } | { for: { n: number; unit: 'day' | 'month' | 'year' } } | null): CommandResult {
  const ef = world.get('effect', effectId);
  if (!ef) throw new Error('That change no longer exists.');
  const spec = parseJSON<TransitionSpec | null>(ef.transition, null);
  if (!spec || spec.style === 'instant') throw new Error('This change happens at once: choose how it spreads first.');
  const { until: _u, for: _f, next: _n, ...rest } = spec;
  let next: TransitionSpec = rest;
  if (length && 'until' in length) next = { ...rest, until: toStore(length.until) };
  else if (length && 'for' in length) {
    const n = Math.round(length.for.n);
    if (!(n >= 1)) throw new Error('A change takes at least one day, month or year.');
    if (!['day', 'month', 'year'].includes(length.for.unit)) throw new Error('Unknown unit of time.');
    next = { ...rest, for: { n, unit: length.for.unit } };
  }
  return run(world, 'Change how long a change takes', (tx) => tx.patch('effect', effectId, { transition: JSON.stringify(next) }));
}

function nextOrdinal(world: World, eventId: string): number {
  return world.all('effect').filter((f) => f.event_id === eventId).reduce((m, f) => Math.max(m, f.ordinal), 0) + 1;
}

function insertAssignEffect(tx: Tx, o: { eventId: string; spaceId: string; layerId: string; faces: number[]; value: string | null; at?: Instant | null; transition?: TransitionSpec | null; intent?: unknown }): string {
  const id = newId('eff');
  const at = o.at ? toStore(o.at) : null;
  recordable(tx.world, o.eventId, at);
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
  correctPeriods(tx, engine, spaceId, layerId, [{ leaves, value }], t);
}

/**
 * Several corrections of the period being viewed at once: every change they fall under is read
 * first, then each is written once (one re-reading of history however many items there are).
 */
function correctPeriods(tx: Tx, engine: Engine, spaceId: string, layerId: string, items: Array<{ leaves: Iterable<number>; value: string | null }>, t: Instant): void {
  const world = tx.world;
  const arr = world.arrangement(spaceId);
  // effect id ('' = nothing set it yet) -> the sets of parcels and their new owners, in item order
  const byEffect = new Map<string, Array<[number[], string | null]>>();
  for (const { leaves, value } of items) {
    const groups = new Map<string, number[]>();
    for (const leaf of leaves) {
      const a = engine.latest(spaceId, layerId, leaf, t);
      const key = a ? a.effectId : '';
      let l = groups.get(key);
      if (!l) groups.set(key, (l = []));
      l.push(leaf);
    }
    for (const [effectId, faces] of groups) {
      let l = byEffect.get(effectId);
      if (!l) byEffect.set(effectId, (l = []));
      l.push([canonicalFaces(arr, faces), value]);
    }
  }
  for (const [effectId, sets] of byEffect) {
    if (effectId) {
      const ef = world.get('effect', effectId)!;
      const res = parseJSON<Resolution>(ef.resolution, { set: [] });
      res.set.push(...sets);
      tx.patch('effect', effectId, { resolution: JSON.stringify(res) });
      continue;
    }
    // Nothing set it yet: correct the base world (its undated change; dated ones are changes made
    // without an event).
    const base = world.all('effect').find((f) => f.event_id === BASE_EVENT_ID && f.layer_id === layerId && f.kind === 'assign' && f.at_day === null);
    if (base) {
      const res = parseJSON<Resolution>(base.resolution, { set: [] });
      res.set.push(...sets);
      tx.patch('effect', base.id, { resolution: JSON.stringify(res) });
    } else {
      const id = insertAssignEffect(tx, { eventId: BASE_EVENT_ID, spaceId, layerId, faces: sets[0][0], value: sets[0][1] });
      // The change's assignments are its resolution sets: the first is written by insertAssignEffect.
      if (sets.length > 1) tx.patch('effect', id, { resolution: JSON.stringify({ set: sets }) });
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
  return run(world, p.mode.kind === 'new' ? `Give territory to ${who}` : p.mode.kind === 'change' ? `Change territory to ${who}` : `Correct territory to ${who}`, (tx) => {
    const faces: number[] = [];
    paintInside(tx, engine, p, faces);
    return { faces };
  });
}

/** Refuse territory edits that would refer to the wrong map, a missing layer, event or owner. */
function checkTarget(world: World, o: { spaceId: string; layerId: string; value?: string | null; mode?: EditMode; eventId?: string }): void {
  const layer = world.get('layer', o.layerId);
  if (!world.get('map_space', o.spaceId)) throw new Error('That map no longer exists.');
  if (!layer) throw new Error('That layer no longer exists.');
  if (layer.space_id !== o.spaceId) throw new Error(`The layer "${layer.name}" belongs to another map.`);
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
  // All rings go in together (one rebuild of the map's structure); each is then read in turn.
  const paths = tx.kernel(p.spaceId, (arr) => arr.insertPaths(rings, { closed: true, snap: p.snap }));
  for (const path of paths) {
    const arr = world.arrangement(p.spaceId);
    // A simple outline paints what lies on its left (so shapes larger than a hemisphere work).
    // Check that against the area the outline encloses, computed independently from its points: if
    // they differ, the outline crosses, folds back or overlaps itself, and it paints every area it
    // goes around instead (DECISIONS D23), exactly as drawn.
    let inside = arr.facesLeftOf(path);
    const enclosed = arr.pathLeftArea(path);
    const full = 4 * Math.PI;
    // A simple loop encloses exactly its left side; only other outlines need the area comparison
    // (which on a large map costs more than the rest of the edit).
    const simple = enclosed > 1e-15 && enclosed < full - 1e-15 && arr.isSimpleCycle(path) && arr.separatesFaces(path);
    let covered = enclosed;
    if (!simple) { covered = 0; for (const f of leafDescendants(arr, inside)) covered += arr.faceArea(f); }
    if (!simple && (enclosed < 1e-15 || enclosed > full - 1e-15 || Math.abs(covered - enclosed) > 1e-9 + 1e-6 * enclosed)) {
      inside = arr.facesWoundBy(path);
      let wound = 0;
      for (const f of leafDescendants(arr, inside)) wound += arr.faceArea(f);
      if (wound < 1e-15) throw new Error('This outline encloses no area (it may be too thin at this zoom level). Draw it a little wider.');
    }
    for (const f of inside) insideAll.add(f);
  }
  const arr = world.arrangement(p.spaceId);
  const inside = [...leafDescendants(arr, insideAll)];
  writeAssignments(tx, engine, p.spaceId, p.layerId, p.mode, [{ leaves: inside, value: p.value }], { transition: p.mode.kind === 'new' ? p.transition ?? null : null, intent: { op: 'paint', value: p.value } });
  for (const f of inside) out.push(f);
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
    writeAssignments(tx, engine, o.spaceId, o.layerId, o.mode, [{ leaves: o.leaves, value: o.value }], { transition: o.transition ?? null });
  });
}

// ---------------------------------------------------------------- splitting and merging (Stage 2, D76)

/** Who gets the land: an existing owner, or a new country made in the same step. */
export type NewOwner = string | { name: string; color?: string; type_id?: string };

function ownerIn(tx: Tx, to: NewOwner): string {
  if (typeof to === 'string') {
    if (!tx.world.get('entity', to)) throw new Error('That owner no longer exists.');
    return to;
  }
  if (!to.name.trim()) throw new Error('Give the new country a name.');
  const id = newId('ent');
  tx.insert('entity', { id, type_id: to.type_id ?? 'polity', branch_id: MAIN_BRANCH, name: to.name.trim(), color: to.color ?? suggestColor(tx.world), notes: '', created_seq: tx.world.nextSeq('entity'), style: '{}', group_id: '' });
  return id;
}

/** The owner of every parcel at a date, also for parcels split since the date was read (children inherit). */
export function ownerReader(arr: ReturnType<World['arrangement']>, states: Map<number, { value: string | null }>): (f: number) => string | null {
  return (f) => {
    const st = states.get(f);
    if (st) return st.value;
    for (const a of arr.ancestors(f)) { const x = states.get(a); if (x) return x.value; }
    return null;
  };
}

/**
 * Where an end of a split line stops inside the country a little short of its edge (D204: drawn a touch too
 * short, or ending over the sea where the country's land is shown ending at the coast but its parcels reach
 * further out), the line is carried on straight to the edge, at most `most` radians: the points to add, going
 * away from that end. Nothing when the end is outside the country, or the edge is further than that.
 */
export function reachEdge(line: Vec3[], atStart: boolean, inside: (p: Vec3) => boolean, most: number): Vec3[] {
  const n = line.length, end = atStart ? line[0] : line[n - 1];
  if (n < 2 || !(most > 0) || !inside(end)) return [];
  // (The direction of the last stretch of the line, not of its last wobble.)
  let back: Vec3 | null = null;
  for (let i = 1; i < n; i++) { const p = atStart ? line[i] : line[n - 1 - i]; back = p; if (angle(p, end) > most * 0.15) break; }
  if (!back || angle(back, end) < 1e-9) return [];
  const d = arcDirectionAtEnd(back, end);
  const at = (th: number): Vec3 => normalize([end[0] * Math.cos(th) + d[0] * Math.sin(th), end[1] * Math.cos(th) + d[1] * Math.sin(th), end[2] * Math.cos(th) + d[2] * Math.sin(th)]);
  const step = most / 48;
  let lo = 0, hi = 0;
  for (let th = step; th <= most * (1 + 1e-9); th += step) { if (!inside(at(th))) { hi = th; break; } lo = th; }
  if (!hi) return [];
  for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (inside(at(mid))) lo = mid; else hi = mid; }
  // (A little past the edge, so that the line meets it however the border is snapped.)
  const past = Math.min(most, hi + step * 0.25);
  const out: Vec3[] = [];
  for (let th = step; th < past; th += step) out.push(at(th));
  out.push(at(past));
  return out;
}

/**
 * Split a country along a line: the line becomes a border (it cuts the parcel map, as an outline
 * does), and the part of the country on the side that was clicked (`pick`: its land reached from
 * there without crossing the line) goes to `to`, an existing owner or a new country. The country is
 * the one holding `pick` on date `t`. With `newEvent`, an event is made for it in the same step.
 */
export function splitTerritory(world: World, engine: Engine, o: { spaceId: string; layerId: string; line: Vec3[]; pick: Vec3; t: Instant; snap: number; to: NewOwner; mode: EditMode; newEvent?: EventInput; transition?: TransitionSpec | null }): CommandResult<{ owner: string; faces: number[]; eventId?: string }> {
  checkTarget(world, { spaceId: o.spaceId, layerId: o.layerId, mode: o.newEvent ? undefined : o.mode });
  if (o.line.length < 2) throw new Error('Draw a line across the country.');
  const states = engine.partitionState(o.spaceId, o.layerId, o.t);
  const country = engine.valueAtPoint(o.spaceId, o.layerId, o.pick, o.t);
  if (!country) throw new Error('Click the part of a country that changes hands.');
  refuseLocked(world, [country, typeof o.to === 'string' ? o.to : null]);
  const name = world.get('entity', country)?.name ?? 'the country';
  if (typeof o.to === 'string' && o.to === country) throw new Error(`That part already belongs to ${name}.`);
  // Ends that stop a little short of the country's edge are carried on to it (a third of the line's length at most).
  let length = 0;
  for (let i = 1; i < o.line.length; i++) length += angle(o.line[i - 1], o.line[i]);
  const inside = (p: Vec3) => engine.valueAtPoint(o.spaceId, o.layerId, p, o.t) === country;
  const line = [...reachEdge(o.line, true, inside, length / 3).reverse(), ...o.line, ...reachEdge(o.line, false, inside, length / 3)];
  return run(world, `Split ${name}`, (tx) => {
    const [path] = tx.kernel(o.spaceId, (arr) => arr.insertPaths([line], { closed: false, snap: o.snap }));
    const arr = world.arrangement(o.spaceId);
    // (Who holds what is read again once the line has cut the map (D204): a parcel the line splits that no change
    // names keeps its id and the other piece becomes its sibling, which the state read before the cut does not
    // know of; the engine follows lineage as it is now.)
    const ownerOf = ownerReader(arr, engine.partitionState(o.spaceId, o.layerId, o.t));
    const barrier = new Set(path.map((st) => st.seg));
    // The country's land reached from the click without crossing the line.
    const start = arr.locate(o.pick);
    const part = new Set([start]);
    const queue = [start];
    const topo = arr.topology();
    while (queue.length) {
      const f = queue.pop()!;
      for (const c of topo.facesCycles.get(f) ?? []) for (const h of topo.cycles.get(c)!) {
        const sid = h >> 1;
        if (barrier.has(sid)) continue;
        const sg = arr.segments.get(sid)!;
        const g = (h & 1) === 0 ? sg.right_face : sg.left_face;
        if (g !== f && !part.has(g) && ownerOf(g) === country) { part.add(g); queue.push(g); }
      }
    }
    // The line must divide the country: somewhere along it, the country lies on both sides, one side in the part and the other not.
    let divides = false;
    for (const id of barrier) {
      const sg = arr.segments.get(id)!;
      if (ownerOf(sg.left_face) === country && ownerOf(sg.right_face) === country && part.has(sg.left_face) !== part.has(sg.right_face)) { divides = true; break; }
    }
    if (!divides) throw new Error(`The line does not cut ${name} in two. Draw it right across, from outside the country to outside it (or from border to border).`);
    const owner = ownerIn(tx, o.to);
    const eventId = o.newEvent ? insertEventIn(tx, o.newEvent) : undefined;
    const mode: EditMode = eventId ? { kind: 'new', eventId } : o.mode;
    const faces = [...part];
    writeAssignments(tx, engine, o.spaceId, o.layerId, mode, [{ leaves: faces, value: owner }], { transition: mode.kind === 'new' ? o.transition ?? null : null, intent: { op: 'paint', value: owner } });
    return { owner, faces, eventId };
  });
}

/**
 * Merge countries: all the land the others hold on date `t` goes to `into` (one of them, another
 * owner, or a new country made in the same step). The others keep their names and history; from then
 * on they hold no land there.
 */
export function mergeTerritory(world: World, engine: Engine, o: { spaceId: string; layerId: string; ids: string[]; into: NewOwner; t: Instant; mode: EditMode; newEvent?: EventInput; transition?: TransitionSpec | null }): CommandResult<{ owner: string; faces: number[]; eventId?: string }> {
  checkTarget(world, { spaceId: o.spaceId, layerId: o.layerId, mode: o.newEvent ? undefined : o.mode });
  for (const id of o.ids) if (!world.get('entity', id)) throw new Error('One of them no longer exists.');
  refuseLocked(world, [...o.ids, typeof o.into === 'string' ? o.into : null]);
  // (Into one of them, another country, or a new one: at least one country's land moves.)
  const moving = new Set(o.ids.filter((id) => id !== o.into));
  if (!moving.size) throw new Error('Choose at least two countries to merge.');
  const leaves: number[] = [];
  for (const [f, st] of engine.partitionState(o.spaceId, o.layerId, o.t)) if (st.value && moving.has(st.value)) leaves.push(f);
  const names = o.ids.map((id) => world.get('entity', id)!.name);
  if (!leaves.length) throw new Error(`${moving.size === 1 ? `${world.get('entity', [...moving][0])!.name} holds` : 'They hold'} no land on this map at this date.`);
  return run(world, `Merge ${names.join(', ')}`, (tx) => {
    const owner = ownerIn(tx, o.into);
    const eventId = o.newEvent ? insertEventIn(tx, o.newEvent) : undefined;
    const mode: EditMode = eventId ? { kind: 'new', eventId } : o.mode;
    writeAssignments(tx, engine, o.spaceId, o.layerId, mode, [{ leaves, value: owner }], { transition: mode.kind === 'new' ? o.transition ?? null : null, intent: { op: 'paint', value: owner } });
    return { owner, faces: leaves, eventId };
  });
}

/** Intention-bearing change: everything `from` holds just before the event goes to `to`. */
export function annex(world: World, engine: Engine, o: { spaceId: string; layerId: string; eventId: string; from: string; to: string; at?: Instant | null; transition?: TransitionSpec | null }): CommandResult<string> {
  const a = world.get('entity', o.from)?.name ?? '?', b = world.get('entity', o.to)?.name ?? '?';
  return run(world, `${b} annexes ${a}`, (tx) => {
    checkTarget(world, { spaceId: o.spaceId, layerId: o.layerId, value: o.to, eventId: o.eventId });
    if (!world.get('entity', o.from)) throw new Error('That owner no longer exists.');
    refuseLocked(world, [o.from, o.to]);
    const id = newId('eff');
    const at = o.at ? toStore(o.at) : null;
    recordable(world, o.eventId, at);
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

// ---------------------------------------------------------------- generated border shifts (D195)

/** How a change's border shifts were generated (kept with the change, to make them again or take them away). */
export interface BorderShifts {
  /** When the change itself was, before it was moved to the end of its shifts. */
  from: [number, number]; until: [number, number];
  every: { n: number; unit: 'day' | 'week' | 'month' | 'year' };
  pushBack: number; roughness: number; seed: number;
  /** How many dated steps were made (the change itself, at `until`, is one more). */
  steps: number;
  /** How the change spread before (given back when the shifts are taken away). */
  transition: string;
}

export interface BorderShiftInput {
  effectId: string;
  /** A step this often, from the change's own date. */
  every: { n: number; unit: 'day' | 'week' | 'month' | 'year' };
  /** The date by which the gainer holds all of the change. */
  until: Instant;
  /** How much the other side pushes back (0 to 1), how ragged the front is (0 to 1), and a number for the pattern. */
  pushBack: number; roughness: number; seed: number;
  /** How near a border a new one snaps to it (radians). */
  snap: number;
}

/** The generated shifts of a change, if it has any. */
export function borderShiftsOf(world: World, effectId: string): BorderShifts | null {
  const ef = world.get('effect', effectId);
  const made = ef ? (parseJSON<{ shifts?: BorderShifts }>(ef.intent, {}).shifts ?? null) : null;
  return made && Array.isArray(made.from) && Array.isArray(made.until) ? made : null;
}

/** The changes generated as a change's shifts, in order of time. */
export function generatedShifts(world: World, effectId: string): EffectRow[] {
  return world.all('effect').filter((f) => { const i = parseJSON<{ op?: string; of?: string }>(f.intent, {}); return i.op === 'shift' && i.of === effectId; })
    .sort((a, b) => (a.at_day ?? 0) - (b.at_day ?? 0) || (a.at_ms ?? 0) - (b.at_ms ?? 0));
}

type LonLatRings = Array<Array<[number, number]>>;
/** Whether a place lies within a parcel's outline (its rings filled by the even-odd rule). */
function withinRings(rings: LonLatRings, x: number, y: number): boolean {
  let inside = false;
  for (const r of rings) for (let q = 0, p = r.length - 1; q < r.length; p = q++) {
    const a = r[p], b = r[q];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function boxOfRings(rings: LonLatRings): [number, number, number, number] {
  let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
  for (const r of rings) for (const [x, y] of r) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [w, s, e, n];
}
/** Places inside a parcel: those of a grid over it that fall within it (a finer grid if few do; for a sliver, middles of its corners). */
function placesIn(rings: LonLatRings): Array<[number, number]> {
  const [w, s, e, n] = boxOfRings(rings), out: Array<[number, number]> = [];
  for (const N of [5, 11, 23]) {
    out.length = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = w + ((i + 0.5) / N) * (e - w), y = s + ((j + 0.5) / N) * (n - s);
      if (withinRings(rings, x, y)) out.push([x, y]);
    }
    if (out.length >= 3) return out;
  }
  if (out.length) return out;
  const r = rings[0] ?? [];
  for (let q = 1; q + 1 < r.length && out.length < 3; q++) {
    const x = (r[0][0] + r[q][0] + r[q + 1][0]) / 3, y = (r[0][1] + r[q][1] + r[q + 1][1]) / 3;
    if (withinRings(rings, x, y)) out.push([x, y]);
  }
  return out;
}
/** Whether most of a parcel has been reached at a step (looked at in the places given). */
function mostlyReached(places: Array<[number, number]>, step: ShiftStep): boolean {
  let yes = 0;
  for (const [x, y] of places) if (reachedAt(step.field, x, y, step.level)) yes++;
  return places.length > 0 && yes * 2 >= places.length;
}

/**
 * Border shifts generated for a change in an event (D195). The change says what one country gains; between its
 * date and `until`, at every step of time asked for, the land the gainer holds by then is worked out
 * (domain/border-shifts.ts: a front through the land from its own border, with the other side pushing back here
 * and there) and written as a change of its own: land to the gainer, and land given back to who held it before.
 * The change itself moves to `until`, where the gainer holds all of it. The parcels are cut along each step's
 * border. Shifts generated before for the same change are replaced. One step to undo.
 */
export function generateBorderShifts(world: World, engine: Engine, o: BorderShiftInput): CommandResult<{ steps: number }> {
  const ef = world.get('effect', o.effectId), ev = ef ? world.get('event', ef.event_id) : undefined;
  if (!ef || !ev || ef.kind !== 'assign' || !ef.space_id || !ef.layer_id) throw new Error('Choose a change of territory to generate border shifts for.');
  if (isBaseEvent(ev.id)) throw new Error('Border shifts are generated for a change in an event: the event says when they begin.');
  const intent = parseJSON<Record<string, unknown>>(ef.intent, {});
  if (intent.op === 'shift') throw new Error('This change is one of the generated shifts: generate them from the change they lead up to.');
  const res = parseJSON<Resolution>(ef.resolution, { set: [] });
  if (res.set.length !== 1 || !res.set[0][1]) throw new Error('Border shifts are generated for land one country gains: this change gives land to several, or to nobody.');
  const [faces, owner] = res.set[0] as [number[], string];
  const spaceId = ef.space_id, layerId = ef.layer_id;
  const made = borderShiftsOf(world, ef.id);
  const start = made ? fromStore(made.from[0], made.from[1]) : effectTime(ef, ev);
  if (!isFiniteInstant(start) || !isFiniteInstant(o.until) || compare(o.until, start) <= 0) throw new Error('The shifts need an end after the date of the change.');
  const n = Math.round(o.every.n);
  if (!(n >= 1)) throw new Error('A step is at least one day, week, month or year long.');
  const cal = calendarOfSpace(world.get('map_space', spaceId));
  const next = (t: Instant) => (o.every.unit === 'week' ? stepDate(t, 'day', 7 * n, cal) : stepDate(t, o.every.unit, n, cal));
  const dates = shiftDates(start, o.until, next, (a, b) => compare(a, b) < 0);
  if (dates.length > MAX_SHIFT_STEPS) throw new Error(`That would be more than ${MAX_SHIFT_STEPS} steps: choose longer steps, or an earlier end.`);
  const pushBack = Math.max(0, Math.min(1, o.pushBack)), roughness = Math.max(0, Math.min(1, o.roughness)), seed = Math.abs(Math.round(o.seed)) % 2147483647;
  // Who held what just before the change.
  const states = engine.partitionState(spaceId, layerId, addMs(start, -1));
  return run(world, 'Generate border shifts', (tx) => {
    for (const f of generatedShifts(world, ef.id)) tx.remove('effect', f.id);
    const arr0 = world.arrangement(spaceId);
    const first = new Map<number, string | null>();
    for (const l of leafDescendants(arr0, faces)) first.set(l, states.get(l)?.value ?? null);
    const changing = [...first.keys()].filter((l) => first.get(l) !== owner);
    if (!changing.length) throw new Error('This change gives its country no land it did not hold already.');
    refuseLocked(world, [owner, ...new Set(changing.map((l) => first.get(l)))]);
    // The change's parcels as they are cut step by step: each piece with who held it before the change and who
    // holds it now. (A piece is known by where it lies: when a parcel is cut, its pieces are found in the parcel
    // they were cut from by a place inside them, whatever numbers the parcel map gives them.)
    interface Piece { rings: LonLatRings; box: [number, number, number, number]; before: string | null; held: string | null }
    let pieces: Piece[] = changing.map((l) => { const rings = arr0.faceRingsLonLat(l), before = first.get(l) ?? null; return { rings, box: boxOfRings(rings), before, held: before }; });
    const pieceAt = (x: number, y: number) => pieces.find((q) => x >= q.box[0] && x <= q.box[2] && y >= q.box[1] && y <= q.box[3] && withinRings(q.rings, x, y));
    // Where the gainer comes from: its own border with the change, or the points the change was drawn to spread from.
    const spec = parseJSON<TransitionSpec | null>(ef.transition, null);
    const points = spec?.style === 'advance' && spec.origin ? [spec.origin, ...(spec.origins ?? [])].map((q) => lonLatToVec(q[0], q[1])) : [];
    const src = frontSourceOf(arr0, changing, owner, { origin: points[0] ?? null, ...(points.length > 1 ? { origins: points } : {}) }, points.length ? 'advance' : 'border', states);
    const field = src ? buildFrontField(src.rings, src.source, { roughness, seed, cells: 160 }) : null;
    if (!field) throw new Error('This change is too small, or too large, to generate border shifts across.');
    const steps = borderShiftSteps(field, { steps: dates.length, pushBack, seed });
    const reach = 2.5 * Math.max(field.dlon, field.dlat);
    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      // The step's border: cut into the parcels (lines that end at the change's edge carried a little past it,
      // so that they meet the edge whatever its bends).
      const closed: Vec3[][] = [], open: Vec3[][] = [];
      for (const line of frontLines(st.field, st.level)) {
        if (line.length < 2) continue;
        const a = line[0], z = line[line.length - 1];
        if (line.length > 3 && a[0] === z[0] && a[1] === z[1]) { closed.push(line.slice(0, -1).map((q) => lonLatToVec(q[0], q[1]))); continue; }
        const beyond = (p: [number, number], q: [number, number]): [number, number] => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return [p[0] + ((p[0] - q[0]) / d) * reach, Math.max(-89.9, Math.min(89.9, p[1] + ((p[1] - q[1]) / d) * reach))]; };
          open.push([beyond(a, line[1]), ...line, beyond(z, line[line.length - 2])].map((q) => lonLatToVec(q[0], q[1])));
      }
      if (closed.length) tx.kernel(spaceId, (arr) => arr.insertPaths(closed, { closed: true, snap: o.snap }));
      if (open.length) tx.kernel(spaceId, (arr) => arr.insertPaths(open, { closed: false, snap: o.snap }));
      const arr = world.arrangement(spaceId);
      // Every piece of the change: the gainer's if the step has reached most of it, else its holder before the change.
      const sets = new Map<string | null, number[]>(), now: Piece[] = [];
      for (const leaf of leafDescendants(arr, faces)) {
        const rings = arr.faceRingsLonLat(leaf), places = placesIn(rings);
        const from = places.length ? pieceAt(places[0][0], places[0][1]) : undefined;
        if (!from) continue;
        const to = mostlyReached(places, st) ? owner : from.before;
        now.push({ rings, box: boxOfRings(rings), before: from.before, held: to });
        if (to !== from.held) { const list = sets.get(to); if (list) list.push(leaf); else sets.set(to, [leaf]); }
      }
      pieces = now;
      if (!sets.size) continue;
      const entries = [...sets].map(([value, leaves]): [number[], string | null] => [canonicalFaces(arr, leaves), value]);
      // (The gainer's land first: it names the change.)
      entries.sort((x, y) => (x[1] === owner ? 0 : 1) - (y[1] === owner ? 0 : 1));
      const id = insertAssignEffect(tx, { eventId: ev.id, spaceId, layerId, faces: entries[0][0], value: entries[0][1], at: dates[i], intent: { op: 'shift', of: ef.id, step: i + 1 } });
      if (entries.length > 1) tx.patch('effect', id, { resolution: JSON.stringify({ set: entries } satisfies Resolution) });
    }
    // The change itself: at the end, where the gainer holds all of it (and the event lasts at least until then).
    const until = toStore(o.until);
    const { shifts: _old, ...rest } = intent;
    const kept: BorderShifts = { from: toStore(start), until, every: { n, unit: o.every.unit }, pushBack, roughness, seed, steps: steps.length, transition: made ? made.transition : ef.transition };
    tx.patch('effect', ef.id, { at_day: until[0], at_ms: until[1], transition: '', intent: JSON.stringify({ ...rest, shifts: kept }) });
    const end = ev.end_day === null || ev.end_ms === null ? null : fromStore(ev.end_day, ev.end_ms);
    if (!end || compare(end, o.until) < 0) tx.patch('event', ev.id, { end_day: until[0], end_ms: until[1] });
    return { steps: steps.length };
  });
}

/** A change's generated shifts taken away: the change is at its own date again, spreading as it did before. */
export function removeBorderShifts(world: World, effectId: string): CommandResult {
  const ef = world.get('effect', effectId), made = borderShiftsOf(world, effectId);
  if (!ef || !made) throw new Error('This change has no generated border shifts.');
  return run(world, 'Remove generated border shifts', (tx) => {
    for (const f of generatedShifts(world, effectId)) tx.remove('effect', f.id);
    const { shifts: _old, ...rest } = parseJSON<Record<string, unknown>>(ef.intent, {});
    tx.patch('effect', effectId, { at_day: made.from[0], at_ms: made.from[1], transition: made.transition ?? '', intent: JSON.stringify(rest) });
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

// ---------------------------------------------------------------- characters (points, never territory)

/**
 * Place a character on a map from a date on: a point, with no borders. Without an event (mode
 * 'change') or as part of an event (mode 'new'). Placing a character again at the same moment moves
 * that placement instead of adding another. `arrive`: travels here from its previous place
 * (moving steadily between the two dates), or appears here at the date.
 */
export function placeCharacter(world: World, o: { spaceId: string; entity: string; lon: number; lat: number; mode: EditMode; arrive?: 'travel' | 'jump' }): CommandResult<string> {
  const e = world.get('entity', o.entity);
  if (!e) throw new Error('That character no longer exists.');
  if (!world.get('map_space', o.spaceId)) throw new Error('That map no longer exists.');
  if (!Number.isFinite(o.lon) || !Number.isFinite(o.lat) || Math.abs(o.lat) > 90) throw new Error('That place is not on the map.');
  const lon = ((((o.lon + 180) % 360) + 360) % 360) - 180;
  // Characters travel between their places; cities and other places move (if at all) at once.
  const arrive = o.arrive ?? (e.type_id === 'character' ? undefined : 'jump');
  return run(world, `Place ${e.name}`, (tx) => writePlacement(tx, o.spaceId, o.entity, o.mode, { lon, lat: o.lat, arrive }));
}

/**
 * Today's cities and capitals (D173), added as cities (dated points) that remember their country, population,
 * share, capital and economic importance, in a group "Today's cities": from the beginning, from a date, or in an
 * event, as the edit mode says. A city already in the project (the same name, and the same country if it is one
 * of today's) is placed on this map if it is not on it yet, else left as it is. One undo step; returns the cities placed.
 */
/**
 * Today's places as the cities of a project (D188): for each, the city already in it that is that place (of the same
 * name, country and region, or standing where the place is), if any, and whether it is on this map.
 */
function todaysCitiesIn(world: World, spaceId: string, places: TodayPlace[]): Array<{ p: TodayPlace; id: string | null; here: boolean }> {
  // Where each city stands (on this map if it is placed here, else wherever it first was), and which are placed here.
  const placedHere = new Set<string>(), at = new Map<string, [number, number]>();
  for (const f of world.all('effect')) {
    if (f.kind !== 'place') continue;
    const it = parseJSON<PlaceIntent | null>(f.intent, null);
    if (!it?.entity || typeof it.lon !== 'number' || typeof it.lat !== 'number') continue;
    if (f.space_id === spaceId) { if (!placedHere.has(it.entity)) at.set(it.entity, [it.lon, it.lat]); placedHere.add(it.entity); }
    else if (!at.has(it.entity)) at.set(it.entity, [it.lon, it.lat]);
  }
  // (Never one of the same name elsewhere: two Portlands in the United States, a Rome of one's own on another map.)
  const cities = world.all('entity').filter((e) => e.type_id === 'settlement').map((e) => ({ id: e.id, name: e.name, meta: placeMetaOf(e.style), at: at.get(e.id) ?? null }));
  return places.map((p) => { const id = sameCity(p, cities); return { p, id, here: !!id && placedHere.has(id) }; });
}

/** Today's places that are not yet cities on a map (D188): what "Add" would add. */
export function todaysCitiesMissing(world: World, spaceId: string, places: TodayPlace[]): TodayPlace[] {
  return todaysCitiesIn(world, spaceId, places).filter((x) => !x.here).map((x) => x.p);
}

export function addCities(world: World, o: { spaceId: string; places: TodayPlace[]; mode: EditMode }): CommandResult<string[]> {
  const space = world.get('map_space', o.spaceId);
  if (!space || space.kind !== 'sphere') throw new Error('Today\'s cities go on round maps.');
  const todo = todaysCitiesIn(world, o.spaceId, o.places).filter((x) => !x.here);
  if (!todo.length) throw new Error(o.places.length ? 'Those cities are already on the map.' : 'Choose some cities.');
  return run(world, `Add ${todo.length === 1 ? todo[0].p.name : `${todo.length} cities`}`, (tx) => {
    let group = tx.world.all('entity_group').find((g) => g.name === 'Today\'s cities')?.id;
    if (!group) {
      group = newId('egrp');
      const n = tx.world.all('entity_group').length;
      tx.insert('entity_group', { id: group, name: 'Today\'s cities', color: GROUP_COLORS[n % GROUP_COLORS.length], sort_order: n, created_seq: tx.world.nextSeq('entity_group'), style: '{}' });
    }
    const ids: string[] = [];
    for (const { p, id: have } of todo) {
      let id = have;
      if (!id) {
        id = newId('ent');
        tx.insert('entity', { id, type_id: 'settlement', branch_id: MAIN_BRANCH, name: p.name, color: '#f4efe6', notes: `${p.capital === 'national' ? 'Capital of ' : p.capital === 'regional' ? `Capital of ${p.region}, ` : ''}${p.country}. About ${p.population.toLocaleString('en-US')} people (Natural Earth).`, created_seq: tx.world.nextSeq('entity'), style: JSON.stringify({ place: placeMeta(p) }), group_id: group });
      }
      // (A city already in the project, from another map: placed on this one too.)
      writePlacement(tx, o.spaceId, id, o.mode, { lon: ((((p.lon + 180) % 360) + 360) % 360) - 180, lat: p.lat, arrive: 'jump' });
      ids.push(id);
    }
    return ids;
  });
}

/**
 * Stars of a space map held by a country or faction from a date on (D111): without an event (mode
 * 'change'), in an event (mode 'new'), or from the beginning (mode 'correct' at NEG_INF). `entity` ''
 * gives them to nobody from then on. One undo step; giving a star again at the same moment, in the
 * same event, replaces that change. `label` names them for the undo list.
 */
export function holdStars(world: World, o: { spaceId: string; stars: number[]; entity: string; mode: EditMode; label?: string }): CommandResult<number> {
  const space = world.get('map_space', o.spaceId);
  if (!space || space.kind !== 'space') throw new Error('Stars are held on star maps.');
  const e = o.entity ? world.get('entity', o.entity) : null;
  if (o.entity && !e) throw new Error('That country or faction no longer exists.');
  const stars = [...new Set(o.stars.filter((x) => Number.isInteger(x) && x >= 0))];
  if (!stars.length) throw new Error('Choose at least one star.');
  const what = o.label ?? (stars.length === 1 ? 'a star' : `${stars.length} stars`);
  return run(world, e ? `Give ${what} to ${e.name}` : `${what[0].toUpperCase()}${what.slice(1)} held by nobody`, (tx) => {
    if (o.mode.kind === 'new' && !tx.world.get('event', o.mode.eventId)) throw new Error('That event no longer exists.');
    const eventId = eventForMode(tx, o.mode);
    const t: Instant | null = o.mode.kind === 'new' ? o.mode.at ?? null : o.mode.t;
    const at = t && t.day !== -Infinity ? toStore(t) : null;
    recordable(tx.world, eventId, at);
    // (The event's changes looked through once, not once a star (D180): which of these stars it already gives at
    // this moment, and where its next change goes in its order. Thousands of a galaxy's systems at once stay quick.)
    const same = new Map<number, string>();
    let ordinal = 0;
    for (const f of tx.world.rows('effect')) {
      if (f.event_id !== eventId) continue;
      ordinal = Math.max(ordinal, f.ordinal);
      if (f.kind !== 'system' || f.space_id !== o.spaceId || f.at_day !== (at ? at[0] : null) || f.at_ms !== (at ? at[1] : null)) continue;
      const star = parseJSON<SystemIntent | null>(f.intent, null)?.star;
      if (star !== undefined && !same.has(star)) same.set(star, f.id);
    }
    for (const star of stars) {
      const intent: SystemIntent = { op: 'system', star, entity: o.entity };
      const id = same.get(star);
      if (id) { tx.patch('effect', id, { intent: JSON.stringify(intent) }); continue; }
      tx.insert('effect', {
        id: newId('eff'), event_id: eventId, ordinal: ++ordinal, kind: 'system', space_id: o.spaceId, layer_id: null,
        at_day: at ? at[0] : null, at_ms: at ? at[1] : null, transition: '', intent: JSON.stringify(intent), resolution: JSON.stringify({ set: [] }), basis_hash: '',
      });
    }
    return stars.length;
  });
}

/**
 * A lane between two stars of a space map from a date on (D112): opened (belonging to a country or
 * faction, or to nobody) or closed. Opened in an event with a length and `grow`, it grows from star `a`
 * to star `b` over the rest of the event (an expedition, a fleet on its way). One undo step; the same
 * lane at the same moment in the same event replaces that change.
 */
export function setLane(world: World, o: { spaceId: string; a: number; b: number; on: boolean; entity: string; mode: EditMode; grow?: boolean; label?: string }): CommandResult<string> {
  const space = world.get('map_space', o.spaceId);
  if (!space || space.kind !== 'space') throw new Error('Lanes join stars on star maps.');
  if (!Number.isInteger(o.a) || !Number.isInteger(o.b) || o.a < 0 || o.b < 0) throw new Error('Choose two stars.');
  if (o.a === o.b) throw new Error('A lane joins two different stars.');
  const e = o.entity ? world.get('entity', o.entity) : null;
  if (o.entity && !e) throw new Error('That country or faction no longer exists.');
  const what = o.label ?? 'a lane';
  return run(world, o.on ? `Open ${what}${e ? ` (${e.name})` : ''}` : `Close ${what}`, (tx) => {
    if (o.mode.kind === 'new' && !tx.world.get('event', o.mode.eventId)) throw new Error('That event no longer exists.');
    const eventId = eventForMode(tx, o.mode);
    const t: Instant | null = o.mode.kind === 'new' ? o.mode.at ?? null : o.mode.t;
    const at = t && t.day !== -Infinity ? toStore(t) : null;
    recordable(tx.world, eventId, at);
    const intent: LaneIntent = { op: 'lane', a: o.a, b: o.b, on: o.on, entity: o.entity };
    const transition = o.on && o.grow && o.mode.kind === 'new' ? JSON.stringify({ grow: true }) : '';
    const key = laneKey(o.a, o.b);
    const same = tx.world.all('effect').find((f) => {
      if (f.kind !== 'lane' || f.space_id !== o.spaceId || f.event_id !== eventId || f.at_day !== (at ? at[0] : null) || f.at_ms !== (at ? at[1] : null)) return false;
      const it = parseJSON<LaneIntent | null>(f.intent, null);
      return !!it && laneKey(it.a, it.b) === key;
    });
    if (same) { tx.patch('effect', same.id, { intent: JSON.stringify(intent), transition }); return same.id; }
    const id = newId('eff');
    tx.insert('effect', {
      id, event_id: eventId, ordinal: nextOrdinal(tx.world, eventId), kind: 'lane', space_id: o.spaceId, layer_id: null,
      at_day: at ? at[0] : null, at_ms: at ? at[1] : null, transition, intent: JSON.stringify(intent), resolution: JSON.stringify({ set: [] }), basis_hash: '',
    });
    return id;
  });
}

/** A character leaves the map from a date on (until placed again). */
export function characterLeaves(world: World, o: { spaceId: string; entity: string; mode: EditMode }): CommandResult<string> {
  const e = world.get('entity', o.entity);
  if (!e) throw new Error('That character no longer exists.');
  return run(world, `${e.name} leaves the map`, (tx) => writePlacement(tx, o.spaceId, o.entity, o.mode, { off: true }));
}

/** Whether a character travels to a placement from the previous one, or appears there. */
export function setPlacementArrival(world: World, effectId: string, arrive: 'travel' | 'jump'): CommandResult {
  const ef = world.get('effect', effectId);
  if (!ef || ef.kind !== 'place') throw new Error('That placement no longer exists.');
  const it = parseJSON<PlaceIntent>(ef.intent, { op: 'place', entity: '' });
  return run(world, arrive === 'travel' ? 'Travels there' : 'Appears there', (tx) => tx.patch('effect', effectId, { intent: JSON.stringify({ ...it, arrive }) }));
}

/**
 * A new name from a date on (Constantinople becomes Istanbul): for a country, city or character.
 * Without an event (mode 'change'), in an event (mode 'new'), or from the beginning (mode 'correct' at
 * NEG_INF). Renaming again at the same moment replaces that name.
 */
export function renameFrom(world: World, o: { entity: string; name: string; mode: EditMode }): CommandResult<string> {
  const e = world.get('entity', o.entity);
  if (!e) throw new Error('That no longer exists.');
  const name = o.name.trim();
  if (!name) throw new Error('Give the new name.');
  return run(world, `${e.name} is called ${name}`, (tx) => {
    if (o.mode.kind === 'new' && !world.get('event', o.mode.eventId)) throw new Error('That event no longer exists.');
    const eventId = eventForMode(tx, o.mode);
    const t: Instant | null = o.mode.kind === 'new' ? o.mode.at ?? null : o.mode.t;
    const at = t && t.day !== -Infinity ? toStore(t) : null;
    recordable(world, eventId, at);
    const same = world.all('effect').find((f) => f.kind === 'rename' && f.event_id === eventId && f.at_day === (at ? at[0] : null) && f.at_ms === (at ? at[1] : null)
      && parseJSON<RenameIntent | null>(f.intent, null)?.entity === o.entity);
    const intent = JSON.stringify({ op: 'rename', entity: o.entity, name } satisfies RenameIntent);
    if (same) { tx.patch('effect', same.id, { intent }); return same.id; }
    const id = newId('eff');
    tx.insert('effect', {
      id, event_id: eventId, ordinal: nextOrdinal(world, eventId), kind: 'rename', space_id: null, layer_id: null,
      at_day: at ? at[0] : null, at_ms: at ? at[1] : null, transition: '', intent, resolution: JSON.stringify({ set: [] }), basis_hash: '',
    });
    return id;
  });
}

/** A placement made without an event holds from the beginning instead of from its date (the starting map). */
export function placementFromBeginning(world: World, effectId: string): CommandResult {
  const ef = world.get('effect', effectId);
  if (!ef || ef.kind !== 'place') throw new Error('That placement no longer exists.');
  if (!isBaseEvent(ef.event_id)) throw new Error('This place belongs to an event; change the event instead.');
  return run(world, 'From the beginning', (tx) => tx.patch('effect', effectId, { at_day: null, at_ms: null }));
}

// ---------------------------------------------------------------- areas, lines and points (feature layers)

/** The kind of a feature (its layer's), or null when its layer is gone or is not a feature layer. */
export function featureKind(world: World, f: Pick<FeatureRow, 'layer_id'>): FeatureKind | null {
  const k = world.get('layer', f.layer_id)?.kind;
  return k && isFeatureKind(k) ? k : null;
}

/**
 * Checked shape parts for a kind of feature (see ShapeIntent): longitudes brought into -180..180 for
 * the first point of each part and kept continuous along it, latitudes within the poles, consecutive
 * repeats dropped. An area needs a ring of three places or more, a line two, a point one.
 */
export function shapeParts(kind: FeatureKind, parts: Array<Array<[number, number]>>): number[][] {
  const out: number[][] = [];
  const need = kind === 'area' ? 3 : kind === 'line' ? 2 : 1;
  for (const pts of kind === 'point' ? parts.slice(0, 1) : parts) {
    const flat: number[] = [];
    let prevLon = NaN, prevLat = NaN;
    for (const [lon0, lat0] of kind === 'point' ? pts.slice(0, 1) : pts) {
      if (!Number.isFinite(lon0) || !Number.isFinite(lat0)) continue;
      const lat = Math.max(-90, Math.min(90, lat0));
      let lon = ((((lon0 + 180) % 360) + 360) % 360) - 180;
      // Continuous along the part: never a jump of more than half a turn between neighbours.
      if (prevLon === prevLon) lon += 360 * Math.round((prevLon - lon) / 360);
      if (lon === prevLon && lat === prevLat) continue;
      flat.push(+lon.toFixed(7), +lat.toFixed(7));
      prevLon = lon; prevLat = lat;
    }
    // A ring given closed (its last place repeats its first) is kept open: rings close themselves.
    if (kind === 'area' && flat.length >= 4 && Math.abs(flat[0] - flat[flat.length - 2]) < 1e-9 && Math.abs(flat[1] - flat[flat.length - 1]) < 1e-9) flat.splice(-2, 2);
    if (flat.length >= 2 * need) out.push(flat);
  }
  if (!out.length) throw new Error(kind === 'area' ? 'An area needs at least three places.' : kind === 'line' ? 'A line needs at least two places.' : 'That place is not on the map.');
  return out;
}

/**
 * Draw a new area, line or point on a feature layer: it exists from the date the edit mode gives
 * ('correct' at the beginning of time: always), as part of an event (mode 'new') or not.
 */
export function createFeature(world: World, o: { layerId: string; name: string; entity?: string; parts: Array<Array<[number, number]>>; mode: EditMode; style?: FeatureStyle; anim?: FeatureAnimStyle | null; animUntil?: Instant | null }): CommandResult<string> {
  const layer = world.get('layer', o.layerId);
  if (!layer || !isFeatureKind(layer.kind)) throw new Error('Choose a layer of areas, lines or points first.');
  if (o.entity && !world.get('entity', o.entity)) throw new Error('That country or faction no longer exists.');
  const parts = shapeParts(layer.kind, o.parts);
  const name = o.name.trim() || ({ area: 'Area', line: 'Line', point: 'Point' } as const)[layer.kind];
  return run(world, `Draw "${name}"`, (tx) => {
    const id = newId('feat');
    tx.insert('feature', { id, layer_id: layer.id, name, entity_id: o.entity ?? '', style: o.style ? JSON.stringify(o.style) : '{}', notes: '', created_seq: world.nextSeq('feature') });
    writeShape(tx, id, o.mode, { parts, anim: o.anim ?? null, animUntil: o.animUntil ?? null });
    return id;
  });
}

/**
 * A new shape for a feature. Mode 'new' (in an event) or 'change' (no event): from that date on,
 * until it is shaped again. Mode 'correct': the shape the feature has at that date is redrawn,
 * wherever it began (at the beginning of time when the feature does not exist yet).
 */
export function reshapeFeature(world: World, engine: Engine, o: { feature: string; parts: Array<Array<[number, number]>>; mode: EditMode; anim?: FeatureAnimStyle | null }): CommandResult<string> {
  const f = world.get('feature', o.feature);
  const kind = f ? featureKind(world, f) : null;
  if (!f || !kind) throw new Error('That area, line or point no longer exists.');
  const parts = shapeParts(kind, o.parts);
  return run(world, `Reshape "${f.name}"`, (tx) => correctOrWrite(tx, engine, f, o.mode, { parts, anim: o.anim ?? null }));
}

/** A feature stops existing from a date on (until shaped again): a city wall torn down, a claim given up. */
export function endFeature(world: World, engine: Engine, o: { feature: string; mode: EditMode }): CommandResult<string> {
  const f = world.get('feature', o.feature);
  if (!f) throw new Error('That area, line or point no longer exists.');
  if (o.mode.kind === 'correct' && o.mode.t.day === -Infinity) throw new Error('To remove it altogether, delete it.');
  return run(world, `"${f.name}" ends`, (tx) => correctOrWrite(tx, engine, f, o.mode.kind === 'correct' ? { kind: 'change', t: o.mode.t } : o.mode, { off: true }));
}

/** Name, what it belongs to, look and notes of a feature (not dated). */
export function updateFeature(world: World, id: string, patch: Partial<{ name: string; entity_id: string; style: FeatureStyle | null; notes: string; layer_id: string }>): CommandResult {
  const f = world.get('feature', id);
  if (!f) throw new Error('That area, line or point no longer exists.');
  if (patch.entity_id && !world.get('entity', patch.entity_id)) throw new Error('That country or faction no longer exists.');
  if (patch.layer_id !== undefined) {
    const to = world.get('layer', patch.layer_id), from = world.get('layer', f.layer_id);
    if (!to || to.kind !== from?.kind || to.space_id !== from.space_id) throw new Error('It can only move to another layer of the same kind on the same map.');
  }
  const row: Partial<FeatureRow> = {};
  if (patch.name !== undefined) row.name = patch.name.trim() || f.name;
  if (patch.entity_id !== undefined) row.entity_id = patch.entity_id;
  if (patch.notes !== undefined) row.notes = patch.notes;
  if (patch.layer_id !== undefined) row.layer_id = patch.layer_id;
  if (patch.style !== undefined) row.style = patch.style ? JSON.stringify({ ...parseJSON<object>(f.style, {}), ...patch.style }) : '{}';
  return run(world, `Change "${f.name}"`, (tx) => tx.patch('feature', id, row));
}

/** A new field layer (D102): radiation, fire, smoke and ash, flood, destruction, a heatmap or a custom one. */
export function createFieldLayer(world: World, spaceId: string, name: string, type: FieldType): CommandResult<string> {
  if (!world.get('map_space', spaceId)) throw new Error('That map no longer exists.');
  if (!isFieldType(type)) throw new Error('Unknown kind of field.');
  const n = name.trim() || FIELD_TYPES[type].name;
  return run(world, `Create layer "${n}"`, (tx) => {
    const id = newId('layer');
    const order = world.all('layer').filter((l) => l.space_id === spaceId).length;
    tx.insert('layer', { id, space_id: spaceId, kind: 'field', name: n, sort_order: order, visible: 1, style: JSON.stringify({ field: { type, opacity: 1 } }), export_pass: n.toLowerCase().replace(/\W+/g, '-') });
    return id;
  });
}

/**
 * A field layer's kind, opacity, and for a heatmap the layer of points it is worked out from, how far
 * each point spreads and how many make the colours full (D105); not dated: how it is drawn.
 */
export function setFieldLayerStyle(world: World, layerId: string, patch: Partial<{ type: FieldType; opacity: number; from: string | null; kernelKm: number; full: number | null }>): CommandResult {
  const layer = world.get('layer', layerId);
  if (!layer || layer.kind !== 'field') throw new Error('That field layer no longer exists.');
  if (patch.type !== undefined && !isFieldType(patch.type)) throw new Error('Unknown kind of field.');
  if (patch.from) {
    const from = world.get('layer', patch.from);
    if (!from || from.kind !== 'point' || from.space_id !== layer.space_id) throw new Error('A heatmap is worked out from a layer of points on the same map.');
  }
  let o: Record<string, unknown> = {};
  try { o = JSON.parse(layer.style || '{}') ?? {}; } catch { o = {}; }
  const next = { ...fieldLayerStyleOf(layer.style), ...patch };
  next.opacity = Math.max(0, Math.min(1, Number.isFinite(next.opacity) ? next.opacity : 1));
  return run(world, `Change "${layer.name}"`, (tx) => tx.patch('layer', layerId, { style: JSON.stringify({ ...o, field: next }) }));
}

/**
 * A source of a field at a place (a strike, a fire, a release), starting at the moment the edit mode
 * gives (in an event, or not); its strength, size, shape and life are the field's usual ones unless given.
 */
export function addFieldSource(world: World, o: { layerId: string; name: string; at: [number, number]; mode: EditMode; source?: Partial<FieldSource> }): CommandResult<string> {
  const layer = world.get('layer', o.layerId);
  if (!layer || layer.kind !== 'field') throw new Error('Choose a field layer first.');
  const [lon, lat] = o.at;
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) throw new Error('That place is not on the map.');
  const type = fieldLayerStyleOf(layer.style).type;
  const source = fieldSourceOf({ ...DEFAULT_SOURCES[type], ...o.source }, type);
  const name = o.name.trim() || FIELD_TYPES[type].name;
  return run(world, `Add "${name}"`, (tx) => {
    const id = newId('feat');
    tx.insert('feature', { id, layer_id: layer.id, name, entity_id: '', style: JSON.stringify({ source }), notes: '', created_seq: world.nextSeq('feature') });
    writeShape(tx, id, o.mode, { parts: [[((lon + 540) % 360) - 180, lat]], anim: null });
    return id;
  });
}

/**
 * Many sources of a field at once (in one step): imported strikes, a scenario's sites. Each starts at
 * the moment the edit mode gives, with the field's usual settings unless given.
 */
export function addFieldSources(world: World, o: { layerId: string; sources: Array<{ name: string; at: [number, number]; source?: Partial<FieldSource> }>; mode: EditMode }): CommandResult<string[]> {
  const layer = world.get('layer', o.layerId);
  if (!layer || layer.kind !== 'field') throw new Error('Choose a field layer first.');
  const type = fieldLayerStyleOf(layer.style).type;
  for (const s of o.sources) if (!Number.isFinite(s.at[0]) || !Number.isFinite(s.at[1]) || Math.abs(s.at[1]) > 90) throw new Error('A place is not on the map.');
  return run(world, `Add ${o.sources.length} sources to "${layer.name}"`, (tx) => o.sources.map((s) => {
    const id = newId('feat');
    const source = fieldSourceOf({ ...DEFAULT_SOURCES[type], ...s.source }, type);
    tx.insert('feature', { id, layer_id: layer.id, name: s.name.trim() || FIELD_TYPES[type].name, entity_id: '', style: JSON.stringify({ source }), notes: '', created_seq: tx.world.nextSeq('feature') });
    writeShape(tx, id, o.mode, { parts: [[((s.at[0] + 540) % 360) - 180, s.at[1]]], anim: null });
    return id;
  }));
}

/**
 * A disaster from a template (D104): its conditions, each on the map's first field layer of its kind
 * (made if there is none), and an impact's crater in the terrain (from moment `t` on), all in a new
 * event named after it starting at `t`, or in the event being recorded (`eventId`); one undoable step.
 * Returns the event.
 */
export function addDisaster(world: World, o: { spaceId: string; disaster: DisasterId; size: number; windDeg?: number; at: [number, number]; t: Instant; eventId?: string | null; seed?: number; look?: DisasterLook }): CommandResult<string> {
  const space = world.get('map_space', o.spaceId);
  if (!space || space.kind !== 'sphere') throw new Error('Disasters are placed on round maps.');
  if (!isDisasterId(o.disaster)) throw new Error('Unknown kind of disaster.');
  const [lon0, lat] = o.at;
  if (!Number.isFinite(lon0) || !Number.isFinite(lat) || Math.abs(lat) > 90) throw new Error('That place is not on the map.');
  const lon = ((lon0 + 540) % 360) - 180;
  const ev = o.eventId ? world.get('event', o.eventId) : null;
  if (o.eventId && !ev) throw new Error('That event no longer exists.');
  const look = lookOf(o.look), t0 = DISASTERS.find((d) => d.id === o.disaster)!;
  const plan = planDisaster(o.disaster, o.size, o.windDeg ?? 90, look);
  return run(world, plan.name, (tx) => {
    const eventId = ev ? ev.id : insertEventIn(tx, { name: plan.name, start: o.t, end: null });
    const at = ev && compare(o.t, fromStore(ev.start_day, ev.start_ms)) > 0 ? o.t : null;
    // (One thing, D363: each of its sources says which disaster it is of and what was asked for.)
    const x = Math.max(t0.size.min, Math.min(t0.size.max, Number.isFinite(o.size) ? o.size : t0.size.value));
    disasterIn(tx, space.id, plan, lon, lat, eventId, at, o.t, o.seed ?? 1, { id: newId('dis'), kind: o.disaster, size: x, windDeg: o.windDeg ?? 90, ...(look ? { look } : {}), ...(ev ? {} : { own: true as const }) });
    return eventId;
  });
}

/** The disaster with an id, or an error saying it is gone. */
function thingOf(world: World, id: string): DisasterThing {
  const th = disasterThings(world).get(id);
  if (!th) throw new Error('That disaster no longer exists.');
  return th;
}
/** A source's stored style with its source and tag changed. */
function restyle(f: FeatureRow, source: FieldSource | null, tag: Partial<DisasterTag> | null): string {
  let own: Record<string, unknown> = {};
  try { own = JSON.parse(f.style || '{}') ?? {}; } catch { own = {}; }
  return JSON.stringify({ ...own, ...(source ? { source } : {}), ...(tag ? { disaster: { ...(own.disaster as object), ...tag } } : {}) });
}

/**
 * A disaster placed before D363, gathered from its loose sources (its id starts with "old:"): its sources take
 * their tags, so it is one thing by them from now on (the same id).
 */
function adopt(tx: Tx, th: DisasterThing): void {
  if (!th.id.startsWith('old:')) return;
  for (const p of th.parts) {
    const f = tx.world.get('feature', p.featureId);
    if (f) tx.patch('feature', f.id, { style: restyle(f, null, { id: th.id, kind: th.kind, size: th.size, windDeg: th.windDeg, ...(th.look ? { look: th.look } : {}), part: p.part, ...(th.crater ? { crater: th.crater } : {}), ...(th.ownEvent ? { own: true as const } : {}) }) });
  }
}

/**
 * A disaster changed as one thing (D363): its size, its wind (direction and kind) or where it lies. Its conditions
 * are planned afresh and each takes its new settings, keeping its shape (its seed) and whether it is shown; its
 * crater is resized; its own event is renamed. One undoable step.
 */
export function updateDisaster(world: World, id: string, patch: { size?: number; windDeg?: number; wind?: DisasterLook['wind']; ground?: DisasterLook['ground']; burst?: 'air' | 'ground'; rings?: boolean; zones?: boolean; air?: boolean; stages?: boolean; tsunami?: boolean }): CommandResult {
  const th = thingOf(world, id), t0 = DISASTERS.find((d) => d.id === th.kind)!;
  const size = patch.size === undefined ? th.size : Math.max(t0.size.min, Math.min(t0.size.max, Number.isFinite(patch.size) ? patch.size : th.size));
  const windDeg = patch.windDeg === undefined || !Number.isFinite(patch.windDeg) ? th.windDeg : ((patch.windDeg % 360) + 360) % 360;
  // (A look chosen for a disaster drawn the way before D362 gives it the shapes of D362; a burst chosen for a strike of
  // D362, its stages of D364.)
  const base = th.look ?? oldLook(th.kind);
  const strike = th.kind === 'nuclear' && (patch.burst !== undefined || patch.rings !== undefined || base.burst);
  const asked = patch.wind !== undefined || patch.ground !== undefined || patch.burst !== undefined || patch.rings !== undefined || patch.zones !== undefined || patch.air !== undefined || patch.stages !== undefined || patch.tsunami !== undefined;
  const zones = patch.zones ?? base.zones, air = patch.air ?? base.air, tsunami = patch.tsunami ?? base.tsunami;
  // (Stages, D366: an earthquake's, an impact's or an eruption's, once given; a tsunami chosen gives them too.)
  const stages = (th.kind === 'earthquake' || th.kind === 'meteor' || th.kind === 'volcano' || th.kind === 'wildfire' || th.kind === 'flood') && (patch.stages || base.stages || patch.tsunami);
  const look = asked ? lookOf({ wind: patch.wind ?? base.wind, ground: patch.ground ?? base.ground, ...(strike ? { burst: patch.burst ?? base.burst ?? 'air', rings: patch.rings ?? base.rings ?? false } : {}), ...(zones !== undefined ? { zones } : {}), ...(air !== undefined ? { air } : {}), ...(stages ? { stages: true } : {}), ...(tsunami !== undefined ? { tsunami } : {}) }) ?? th.look ?? undefined : th.look ?? undefined;
  const plan = planDisaster(th.kind, size, windDeg, look);
  const ringsChanged = patch.rings !== undefined && patch.rings !== !!th.look?.rings;
  const airChanged = patch.air !== undefined && patch.air !== !!th.look?.air;
  const tsunamiChanged = patch.tsunami !== undefined && patch.tsunami !== !!th.look?.tsunami;
  const space = world.get('map_space', th.spaceId);
  const tag = { size, windDeg, ...(look ? { look } : {}) };
  return run(world, `Change "${th.name}"`, (tx) => {
    adopt(tx, th);
    // Each condition planned afresh (matched by its name), keeping its shape and, unless the rings were switched,
    // whether it is shown.
    const named = (n: string) => n.toLowerCase();
    const done = new Set<number>();
    for (const p of th.parts) {
      const f = tx.world.get('feature', p.featureId);
      const k = plan.sources.findIndex((x, i) => !done.has(i) && named(x.name) === named(p.name));
      const at = k >= 0 ? k : plan.sources[p.part] && !done.has(p.part) ? p.part : -1;
      if (!f || at < 0) continue;
      done.add(at);
      const planned = plan.sources[at].source, hidden = ringsChanged || (airChanged && plan.sources[at].type === 'airborne') || (tsunamiChanged && plan.sources[at].type === 'wave') ? planned.hidden : p.source.hidden;
      const source = fieldSourceOf({ ...DEFAULT_SOURCES[p.type], ...planned, hidden: undefined, seed: p.source.seed, ...(hidden ? { hidden: true } : {}) }, p.type);
      tx.patch('feature', f.id, { style: restyle(f, source, tag) });
    }
    // Conditions the plan has and the disaster lacks (a strike given a burst, D364): placed as its others are.
    const first = th.parts.find((p) => p.effectId && tx.world.get('effect', p.effectId));
    const ef = first?.effectId ? tx.world.get('effect', first.effectId) : undefined;
    const tagged = th.parts.map((p) => disasterTagOf(tx.world.get('feature', p.featureId)?.style)).find((x) => x);
    let craterId = th.crater;
    if (space && plan.crater && !craterId && terrainSourceOf(space) && th.t) {
      craterId = newId('stamp');
      const settings = worldSettings(space);
      const stamp = { id: craterId, tool: 'crater' as const, path: [[th.at[0], th.at[1]]] as Array<[number, number]>, radiusKm: plan.crater.radiusKm, strength: plan.crater.depthM, seed: first?.source.seed ?? 1, from: { day: th.t.day, ms: th.t.ms } };
      tx.update('map_space', { ...space, settings: JSON.stringify({ ...settings, sculpt: [...cleanStamps(settings.sculpt), ...cleanStamps([stamp])] }) });
    } else if (space && !plan.crater && craterId) {
      const sp = tx.world.get('map_space', space.id)!, settings = worldSettings(sp);
      tx.update('map_space', { ...sp, settings: JSON.stringify({ ...settings, sculpt: cleanStamps(settings.sculpt).filter((st) => st.id !== craterId) }) });
      craterId = null;
    }
    if (ef && tagged) plan.sources.forEach((p, i) => {
      if (done.has(i)) return;
      const layer = fieldLayerFor(tx, th.spaceId, p.type);
      const source = fieldSourceOf({ ...DEFAULT_SOURCES[p.type], ...p.source, seed: first!.source.seed }, p.type);
      const fid = newId('feat');
      tx.insert('feature', { id: fid, layer_id: layer.id, name: `${plan.name.replace(/ \(.*\)$/, '')}: ${p.name.toLowerCase()}`, entity_id: '', style: JSON.stringify({ source, disaster: { ...tagged, ...tag, part: i } }), notes: '', created_seq: tx.world.nextSeq('feature') });
      writeShape(tx, fid, { kind: 'new', eventId: ef.event_id, at: ef.at_day !== null && ef.at_day !== undefined ? fromStore(ef.at_day, ef.at_ms ?? 0) : null }, { parts: [[th.at[0], th.at[1]]], anim: null });
    });
    // (Every source says which crater is its disaster's.)
    if (craterId !== th.crater) for (const f of tx.world.all('feature')) {
      const tg = disasterTagOf(f.style);
      if (tg?.id !== th.id) continue;
      const own = JSON.parse(f.style) as Record<string, unknown>, d = { ...(own.disaster as Record<string, unknown>) };
      if (craterId) d.crater = craterId; else delete d.crater;
      tx.patch('feature', f.id, { style: JSON.stringify({ ...own, disaster: d }) });
    }
    const ev = th.eventId ? tx.world.get('event', th.eventId) : undefined;
    if (ev && th.ownEvent && ev.name === th.name && plan.name !== th.name) tx.patch('event', ev.id, { name: plan.name });
    const sp = tx.world.get('map_space', th.spaceId);
    if (sp && craterId && plan.crater) {
      const settings = worldSettings(sp), all = cleanStamps(settings.sculpt);
      if (all.some((st) => st.id === craterId)) tx.update('map_space', { ...sp, settings: JSON.stringify({ ...settings, sculpt: all.map((st) => (st.id === craterId ? cleanStamps([{ ...st, radiusKm: plan.crater!.radiusKm, strength: plan.crater!.depthM, rev: (st.rev ?? 0) + 1 }])[0] ?? st : st)) }) });
    }
  });
}

/** The map's first field layer of a kind, made where there is none (named after its kind). */
function fieldLayerFor(tx: Tx, spaceId: string, type: FieldType) {
  let layer = tx.world.all('layer').filter((l) => l.space_id === spaceId && l.kind === 'field' && fieldLayerStyleOf(l.style).type === type).sort((a, b) => a.sort_order - b.sort_order)[0];
  if (!layer) {
    const name = FIELD_TYPES[type].name;
    layer = tx.insert('layer', { id: newId('layer'), space_id: spaceId, kind: 'field', name, sort_order: tx.world.all('layer').filter((l) => l.space_id === spaceId).length, visible: 1, style: JSON.stringify({ field: { type, opacity: 1 } }), export_pass: name.toLowerCase().replace(/\W+/g, '-') });
  }
  return layer;
}

/** A disaster moved as one thing (D363): its conditions and its crater to another place. One undoable step. */
export function moveDisaster(world: World, id: string, at: [number, number]): CommandResult {
  const th = thingOf(world, id);
  if (!Number.isFinite(at[0]) || !Number.isFinite(at[1]) || Math.abs(at[1]) > 90) throw new Error('That place is not on the map.');
  const lon = Math.round((((at[0] + 540) % 360) - 180) * 1e5) / 1e5, lat = Math.round(at[1] * 1e5) / 1e5;
  const space = world.get('map_space', th.spaceId);
  return run(world, `Move "${th.name}"`, (tx) => {
    adopt(tx, th);
    for (const p of th.parts) {
      const ef = p.effectId ? tx.world.get('effect', p.effectId) : undefined;
      if (!ef) continue;
      const intent = parseJSON<ShapeIntent | null>(ef.intent, null);
      if (intent) tx.patch('effect', ef.id, { intent: JSON.stringify({ ...intent, parts: [[lon, lat]] }) });
    }
    if (space && th.crater) {
      const settings = worldSettings(space), all = cleanStamps(settings.sculpt);
      if (all.some((st) => st.id === th.crater)) tx.update('map_space', { ...space, settings: JSON.stringify({ ...settings, sculpt: all.map((st) => (st.id === th.crater ? { ...st, path: [[lon, lat]] as Array<[number, number]>, rev: (st.rev ?? 0) + 1 } : st)) }) });
    }
  });
}

/**
 * A disaster moved in time as one thing (D363) to moment `t`: its own event starts then; in an event it shares
 * (one being recorded when it was placed), it strikes at `t` within that event. Its crater holds from then.
 */
export function retimeDisaster(world: World, id: string, t: Instant): CommandResult {
  const th = thingOf(world, id);
  const ev = th.eventId ? world.get('event', th.eventId) : undefined;
  if (!ev || isBaseEvent(ev.id)) throw new Error('This disaster has no event to move in time.');
  if (!Number.isFinite(t.day) || !Number.isFinite(t.ms)) throw new Error('Choose a date first.');
  const start = fromStore(ev.start_day, ev.start_ms), end = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : null;
  if (!th.ownEvent && (compare(t, start) < 0 || (end && compare(t, end) > 0))) throw new Error(`It is part of "${ev.name}": it can strike only while that event lasts. Move the event, or place the disaster anew.`);
  if (th.ownEvent && end && compare(t, end) > 0) throw new Error(`"${ev.name}" ends before that: change its end first.`);
  const space = world.get('map_space', th.spaceId);
  return run(world, `"${th.name}" at another moment`, (tx) => {
    adopt(tx, th);
    const [d, ms] = toStore(t);
    const inEvent = !th.ownEvent && compare(t, start) > 0;
    if (th.ownEvent) tx.patch('event', ev.id, { start_day: d, start_ms: ms });
    for (const p of th.parts) if (p.effectId && tx.world.get('effect', p.effectId)) tx.patch('effect', p.effectId, { at_day: inEvent ? d : null, at_ms: inEvent ? ms : null });
    if (space && th.crater) {
      const settings = worldSettings(space), all = cleanStamps(settings.sculpt);
      if (all.some((st) => st.id === th.crater)) tx.update('map_space', { ...space, settings: JSON.stringify({ ...settings, sculpt: all.map((st) => (st.id === th.crater ? { ...st, from: { day: t.day, ms: t.ms }, rev: (st.rev ?? 0) + 1 } : st)) }) });
    }
  });
}

/** One of a disaster's conditions shown or not (D363): kept either way. One undoable step. */
export function showDisasterPart(world: World, id: string, part: number, shown: boolean): CommandResult {
  const th = thingOf(world, id), p = th.parts.find((x) => x.part === part);
  if (!p || !world.get('feature', p.featureId)) throw new Error('That condition no longer exists.');
  const { hidden: _was, ...rest } = p.source;
  return run(world, `${shown ? 'Show' : 'Hide'} "${th.name}": ${p.name}`, (tx) => {
    adopt(tx, th);
    tx.patch('feature', p.featureId, { style: restyle(tx.world.get('feature', p.featureId)!, shown ? rest : { ...rest, hidden: true }, null) });
  });
}

/** A disaster taken away as one thing (D363): its conditions, its crater, and its own event. One undoable step. */
export function removeDisaster(world: World, id: string): CommandResult {
  const th = thingOf(world, id);
  const space = world.get('map_space', th.spaceId), ids = new Set(th.parts.map((p) => p.featureId));
  return run(world, `Remove "${th.name}"`, (tx) => {
    for (const ef of tx.world.all('effect')) if (ef.kind === 'shape' && ids.has(parseJSON<ShapeIntent | null>(ef.intent, null)?.feature ?? '')) tx.remove('effect', ef.id);
    for (const fid of ids) if (tx.world.get('feature', fid)) tx.remove('feature', fid);
    if (space && th.crater) {
      const settings = worldSettings(space), all = cleanStamps(settings.sculpt);
      if (all.some((st) => st.id === th.crater)) tx.update('map_space', { ...space, settings: JSON.stringify({ ...settings, sculpt: all.filter((st) => st.id !== th.crater) }) });
    }
    if (th.ownEvent && th.eventId && tx.world.get('event', th.eventId)) {
      for (const m of tx.world.all('event_group_member')) if (m.event_id === th.eventId) tx.remove('event_group_member', m.id);
      tx.remove('event', th.eventId);
    }
  });
}

/**
 * Many disasters at once (D233), scattered by a brush along `path` (one place: a dab) within `widthKm` of it: `count`
 * of them, of sizes spread between `least` and `most` (on a scale of ratios), happening over `spreadDays` from `t`
 * (each at a moment of its own), as a new event (or in the one being recorded). Kept as one source for each of the
 * disaster's conditions, holding the recipe; laid out the same whenever drawn. Conditions that spread over the
 * terrain are circles here, and impacts leave no craters. One undoable step; returns the event.
 */
export function addDisasterScatter(world: World, o: { spaceId: string; disaster: DisasterId; least: number; most: number; windDeg?: number; path: Array<[number, number]>; widthKm: number; count: number; spreadDays: number; t: Instant; eventId?: string | null; seed?: number; look?: DisasterLook }): CommandResult<string> {
  const space = world.get('map_space', o.spaceId);
  if (!space || space.kind !== 'sphere') throw new Error('Disasters are placed on round maps.');
  if (!isDisasterId(o.disaster)) throw new Error('Unknown kind of disaster.');
  const path = o.path.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[1]) <= 90).map(([lon, lat]) => [Math.round(((((lon + 540) % 360) - 180)) * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5] as [number, number]);
  if (!path.length) throw new Error('That place is not on the map.');
  const count = Math.round(o.count);
  if (!(count >= 1 && count <= MOST_SCATTERED)) throw new Error(`From 1 to ${MOST_SCATTERED.toLocaleString('en')} at once.`);
  if (!(o.widthKm >= 0) || !(o.spreadDays >= 0)) throw new Error('The brush and the span cannot be less than nothing.');
  const ev = o.eventId ? world.get('event', o.eventId) : null;
  if (o.eventId && !ev) throw new Error('That event no longer exists.');
  const t0 = DISASTERS.find((d) => d.id === o.disaster)!;
  const clamp = (v: number) => Math.max(t0.size.min, Math.min(t0.size.max, Number.isFinite(v) ? v : t0.size.value));
  const least = clamp(Math.min(o.least, o.most)), most = clamp(Math.max(o.least, o.most));
  const mid = sizeAtStep(least, most, (SIZE_STEPS - 1) / 2);
  const wind = o.windDeg ?? 90, look = lookOf(o.look);
  const plan = planDisaster(o.disaster, mid, wind, look), lo = planDisaster(o.disaster, least, wind, look), hi = planDisaster(o.disaster, most, wind, look);
  const sizes = least === most ? planDisaster(o.disaster, least, wind).name.replace(/^[^(]*\(|\)$/g, '') : `${lo.name.replace(/^[^(]*\(|\)$/g, '')} to ${hi.name.replace(/^[^(]*\(|\)$/g, '')}`;
  const name = `${count.toLocaleString('en')} × ${t0.name.toLowerCase()} (${sizes})`;
  const seed = Math.round(o.seed ?? 1);
  return run(world, name, (tx) => {
    const eventId = ev ? ev.id : insertEventIn(tx, { name: name[0].toUpperCase() + name.slice(1), start: o.t, end: null });
    const at = ev && compare(o.t, fromStore(ev.start_day, ev.start_ms)) > 0 ? o.t : null;
    plan.sources.forEach((p, i) => {
      let layer = tx.world.all('layer').filter((l) => l.space_id === space.id && l.kind === 'field' && fieldLayerStyleOf(l.style).type === p.type).sort((a, b) => a.sort_order - b.sort_order)[0];
      if (!layer) {
        const ln = FIELD_TYPES[p.type].name;
        layer = tx.insert('layer', { id: newId('layer'), space_id: space.id, kind: 'field', name: ln, sort_order: tx.world.all('layer').filter((l) => l.space_id === space.id).length, visible: 1, style: JSON.stringify({ field: { type: p.type, opacity: 1 } }), export_pass: ln.toLowerCase().replace(/\W+/g, '-') });
      }
      const base = fieldSourceOf({ ...DEFAULT_SOURCES[p.type], ...p.source, seed }, p.type);
      const ratio = (a: number | undefined, b: number) => (a !== undefined && b > 0 ? Math.max(1e-4, a / b) : 1);
      const l = lo.sources[i]?.source ?? p.source, h = hi.sources[i]?.source ?? p.source;
      const scatter: Scatter = { path, widthKm: o.widthKm, count, seed: seed + i * 104729, reach: [ratio(l.radiusKm, base.radiusKm), ratio(h.radiusKm, base.radiusKm)], strength: [ratio(l.intensity, base.intensity), ratio(h.intensity, base.intensity)], spreadDays: o.spreadDays };
      const id = newId('feat');
      tx.insert('feature', { id, layer_id: layer.id, name: `${name}: ${p.name.toLowerCase()}`, entity_id: '', style: JSON.stringify({ source: { ...base, scatter } }), notes: '', created_seq: tx.world.nextSeq('feature') });
      writeShape(tx, id, { kind: 'new', eventId, at }, { parts: [[path[0][0], path[0][1]]], anim: null });
    });
    return eventId;
  });
}

/** A disaster's look (D362) checked: undefined (the look before) unless both its wind and its ground are known. */
function lookOf(look: DisasterLook | undefined): DisasterLook | undefined {
  return lookChecked(look) ?? undefined;
}

/**
 * Another shape (D362) for sources of fields (a disaster's conditions): each given seed `seed` (a scatter keeps its
 * layout; each of its disasters takes another shape). One undoable step.
 */
export function reshapeSources(world: World, ids: string[], seed: number): CommandResult {
  const rows = ids.map((id) => world.get('feature', id)).filter((f): f is NonNullable<typeof f> => !!f && world.get('layer', f.layer_id)?.kind === 'field');
  if (!rows.length) throw new Error('That disaster no longer exists.');
  const n = Math.max(1, Math.round(Math.abs(seed)) % 1_000_000_000);
  return run(world, 'Another shape', (tx) => {
    for (const f of rows) {
      let own: Record<string, unknown> = {};
      try { own = JSON.parse(f.style || '{}') ?? {}; } catch { own = {}; }
      const src = (own.source && typeof own.source === 'object' ? own.source : {}) as Record<string, unknown>;
      tx.patch('feature', f.id, { style: JSON.stringify({ ...own, source: { ...src, seed: n } }) });
    }
  });
}

/** A disaster's conditions (and crater) in an event, at moment `at` of it (null: its start); `t` the moment itself. */
function disasterIn(tx: Tx, spaceId: string, plan: ReturnType<typeof planDisaster>, lon: number, lat: number, eventId: string, at: Instant | null, t: Instant, seed: number, tag?: Omit<DisasterTag, 'part' | 'crater'>): void {
  const space = tx.world.get('map_space', spaceId)!;
  // (Its crater's stroke, known beforehand so that each source can say which it is.)
  const craterId = plan.crater && terrainSourceOf(space) ? newId('stamp') : null;
  for (const [part, p] of plan.sources.entries()) {
    let layer = tx.world.all('layer').filter((l) => l.space_id === space.id && l.kind === 'field' && fieldLayerStyleOf(l.style).type === p.type).sort((a, b) => a.sort_order - b.sort_order)[0];
    if (!layer) {
      const name = FIELD_TYPES[p.type].name;
      layer = tx.insert('layer', { id: newId('layer'), space_id: space.id, kind: 'field', name, sort_order: tx.world.all('layer').filter((l) => l.space_id === space.id).length, visible: 1, style: JSON.stringify({ field: { type: p.type, opacity: 1 } }), export_pass: name.toLowerCase().replace(/\W+/g, '-') });
    }
    const source = fieldSourceOf({ ...DEFAULT_SOURCES[p.type], ...p.source, seed }, p.type);
    const id = newId('feat');
    tx.insert('feature', { id, layer_id: layer.id, name: `${plan.name.replace(/ \(.*\)$/, '')}: ${p.name.toLowerCase()}`, entity_id: '', style: JSON.stringify({ source, ...(tag ? { disaster: { ...tag, part, ...(craterId ? { crater: craterId } : {}) } } : {}) }), notes: '', created_seq: tx.world.nextSeq('feature') });
    writeShape(tx, id, { kind: 'new', eventId, at }, { parts: [[lon, lat]], anim: null });
  }
  // The crater stays for good: a change to the terrain from the moment of the impact.
  if (plan.crater && craterId) {
    const settings = worldSettings(space);
    const stamp = { id: craterId, tool: 'crater' as const, path: [[Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5]] as Array<[number, number]>, radiusKm: plan.crater.radiusKm, strength: plan.crater.depthM, seed, from: { day: t.day, ms: t.ms } };
    tx.update('map_space', { ...space, settings: JSON.stringify({ ...settings, sculpt: [...cleanStamps(settings.sculpt), ...cleanStamps([stamp])] }) });
  }
}

/** The great circle from `a` to `b` ([lon, lat] degrees), `f` of the way along (0 to 1), as places about every `stepDeg` degrees. */
export function greatCircle(a: [number, number], b: [number, number], f = 1, stepDeg = 1.5): Array<[number, number]> {
  const r = Math.PI / 180;
  const v = ([lon, lat]: [number, number]) => [Math.cos(lat * r) * Math.cos(lon * r), Math.cos(lat * r) * Math.sin(lon * r), Math.sin(lat * r)];
  const p = v(a), q = v(b);
  const w = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
  const n = Math.max(2, Math.ceil((w * f) / r / stepDeg) + 1);
  const out: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const s = (f * i) / (n - 1);
    const k1 = w > 1e-9 ? Math.sin((1 - s) * w) / Math.sin(w) : 1 - s, k2 = w > 1e-9 ? Math.sin(s * w) / Math.sin(w) : s;
    const x = k1 * p[0] + k2 * q[0], y = k1 * p[1] + k2 * q[1], z = k1 * p[2] + k2 * q[2];
    out.push([Math.atan2(y, x) / r, Math.atan2(z, Math.hypot(x, y)) / r]);
  }
  return out;
}

/** One missile of a salvo: where from and to, when it is launched (absent: at the salvo's launch), how far it gets before it is shot down (absent: all the way). */
/** One missile of a salvo: launched at `launch` (absent: the salvo's launch); arriving at `arrive` (D176: a flight of its own, e.g. a cannonball's; absent: the salvo's arrival). */
export interface MissileFlight { from: [number, number]; to: [number, number]; launch?: Instant; arrive?: Instant; shotDown?: number; name?: string }

/**
 * A salvo of missiles (D171), one event from the launch to the moment they arrive: each missile a line on a
 * layer of missiles (made if the map has none) drawn as a missile, seen flying along the great circle to its
 * target over the event; those not shot down end in a nuclear strike of `yieldKt` there as they arrive (0: none),
 * or with `strike` 'conventional', in ground ruined and burning around the place.
 * One undoable step; returns the event.
 */
export function missileSalvo(world: World, o: { spaceId: string; name: string; launch: Instant; arrive: Instant; flights: MissileFlight[]; entity?: string; color?: string; yieldKt?: number; strike?: 'nuclear' | 'conventional'; windDeg?: number; layerId?: string; description?: string; seed?: number }): CommandResult<string> {
  const space = world.get('map_space', o.spaceId);
  if (!space || space.kind !== 'sphere') throw new Error('Missiles fly on round maps.');
  if (!o.flights.length) throw new Error('A salvo needs at least one missile.');
  if (compare(o.arrive, o.launch) <= 0) throw new Error('Missiles arrive after they are launched.');
  if (o.entity && !world.get('entity', o.entity)) throw new Error('That country or faction no longer exists.');
  const given = o.layerId ? world.get('layer', o.layerId) : undefined;
  if (o.layerId && (!given || given.kind !== 'line' || given.space_id !== space.id)) throw new Error('Choose a layer of lines on this map.');
  return run(world, `Missiles: ${o.name}`, (tx) => {
    let layer = given ?? tx.world.all('layer').filter((l) => l.space_id === space.id && l.kind === 'line' && featureLook('line', l.style, undefined).look === 'missile').sort((a, b) => a.sort_order - b.sort_order)[0];
    if (!layer) layer = tx.insert('layer', { id: newId('layer'), space_id: space.id, kind: 'line', name: 'Missiles', sort_order: tx.world.all('layer').filter((l) => l.space_id === space.id).length, visible: 1, style: JSON.stringify({ look: 'missile', color: '#ffb347', width: 2.5, showName: false }), export_pass: 'missiles' });
    const eventId = insertEventIn(tx, { name: o.name, type_id: 'war', start: o.launch, end: o.arrive, description: o.description ?? '' });
    // A conventional warhead: the ground ruined and burning around where it lands, no fallout.
    const plan: ReturnType<typeof planDisaster> | null = o.strike === 'conventional'
      ? { name: 'Missile strike', crater: null, sources: [
        { type: 'damage', name: 'Destruction', source: { shape: 'circle', radiusKm: 6, intensity: 70, rise: 0, hold: 365, decay: 730, grow: 0, noise: 0.4 } },
        { type: 'fire', name: 'Fire', source: { shape: 'circle', radiusKm: 9, intensity: 0.9, rise: 0.01, hold: 0.3, decay: 0.5, grow: 0.05, noise: 0.5 } },
      ] }
      : (o.yieldKt ?? 0) > 0 ? planDisaster('nuclear', o.yieldKt!, o.windDeg ?? 90) : null;
    o.flights.forEach((m, i) => {
      const reach = Math.max(0.02, Math.min(1, m.shotDown ?? 1));
      const id = newId('feat');
      tx.insert('feature', { id, layer_id: layer!.id, name: m.name ?? `${o.name} ${i + 1}`, entity_id: o.entity ?? '', style: o.color ? JSON.stringify({ color: o.color }) : '{}', notes: '', created_seq: tx.world.nextSeq('feature') });
      const launch = m.launch && compare(m.launch, o.launch) > 0 && compare(m.launch, o.arrive) < 0 ? m.launch : null;
      const arrive = m.arrive && compare(m.arrive, launch ?? o.launch) > 0 && compare(m.arrive, o.arrive) < 0 ? m.arrive : null;
      writeShape(tx, id, { kind: 'new', eventId, at: launch }, { parts: shapeParts('line', [greatCircle(m.from, m.to, reach)]), anim: 'draw', animUntil: arrive });
      if (plan && reach >= 1) disasterIn(tx, space.id, plan, ((m.to[0] + 540) % 360) - 180, m.to[1], eventId, arrive ?? o.arrive, arrive ?? o.arrive, (o.seed ?? 1) + i);
    });
    return eventId;
  });
}

/** A source's strength, size, shape or life (not dated: they are told from when it starts). */
export function updateFieldSource(world: World, id: string, patch: Partial<FieldSource>): CommandResult {
  const f = world.get('feature', id), layer = f ? world.get('layer', f.layer_id) : undefined;
  if (!f || !layer || layer.kind !== 'field') throw new Error('That source no longer exists.');
  const type = fieldLayerStyleOf(layer.style).type;
  let own: Record<string, unknown> = {};
  try { own = JSON.parse(f.style || '{}') ?? {}; } catch { own = {}; }
  const source = fieldSourceOf({ ...fieldSourceOf(own.source, type), ...patch }, type);
  return run(world, `Change "${f.name}"`, (tx) => tx.patch('feature', id, { style: JSON.stringify({ ...own, source }) }));
}

/** Delete features and all their shapes over time (one undo step). */
export function deleteFeatures(world: World, ids: string[]): CommandResult {
  const set = new Set(ids.filter((id) => world.get('feature', id)));
  if (!set.size) throw new Error('Those no longer exist.');
  const first = world.get('feature', [...set][0])!.name;
  return run(world, set.size === 1 ? `Delete "${first}"` : `Delete ${set.size} areas, lines and points`, (tx) => {
    for (const ef of tx.world.all('effect')) if (ef.kind === 'shape' && set.has(parseJSON<ShapeIntent | null>(ef.intent, null)?.feature ?? '')) tx.remove('effect', ef.id);
    for (const id of set) tx.remove('feature', id);
  });
}

/** A shape made without an event holds from the beginning instead of from its date. */
export function shapeFromBeginning(world: World, effectId: string): CommandResult {
  const ef = world.get('effect', effectId);
  if (!ef || ef.kind !== 'shape') throw new Error('That shape no longer exists.');
  if (!isBaseEvent(ef.event_id)) throw new Error('This shape belongs to an event; change the event instead.');
  return run(world, 'From the beginning', (tx) => tx.patch('effect', effectId, { at_day: null, at_ms: null }));
}

/** 'correct': redraw the shape in force at the date; otherwise write a new step as the mode says. */
function correctOrWrite(tx: Tx, engine: Engine, f: FeatureRow, mode: EditMode, what: { parts?: number[][]; off?: boolean; anim?: FeatureAnimStyle | null }): string {
  if (mode.kind === 'correct') {
    const steps = engine.featureHistory(f.id);
    let k = -1;
    for (let i = 0; i < steps.length; i++) if (compare(steps[i].t, mode.t) <= 0) k = i;
    const st = k >= 0 ? steps[k] : null;
    if (st && st.parts) {
      const ef = tx.world.get('effect', st.effectId)!;
      tx.patch('effect', ef.id, { intent: JSON.stringify({ op: 'shape', feature: f.id, ...(what.off ? { off: true } : { parts: what.parts }) } satisfies ShapeIntent) });
      return ef.id;
    }
    // Not there at that date (not yet, or no longer): it is given this shape from that date.
    if (st && !st.parts) return writeShape(tx, f.id, { kind: 'change', t: mode.t }, what);
    return writeShape(tx, f.id, { kind: 'correct', t: NEG_INF }, what);
  }
  return writeShape(tx, f.id, mode, what);
}

function writeShape(tx: Tx, feature: string, mode: EditMode, what: { parts?: number[][]; off?: boolean; anim?: FeatureAnimStyle | null; animUntil?: Instant | null }): string {
  const world = tx.world;
  if (mode.kind === 'new' && !world.get('event', mode.eventId)) throw new Error('That event no longer exists.');
  const eventId = eventForMode(tx, mode);
  const t: Instant | null = mode.kind === 'new' ? mode.at ?? null : mode.t;
  const at = t && t.day !== -Infinity ? toStore(t) : null;
  recordable(world, eventId, at);
  const intent: ShapeIntent = what.off ? { op: 'shape', feature, off: true } : { op: 'shape', feature, parts: what.parts };
  // The same feature, event and moment: that shape is replaced.
  const same = world.all('effect').find((f) => f.kind === 'shape' && f.event_id === eventId && f.at_day === (at ? at[0] : null) && f.at_ms === (at ? at[1] : null)
    && parseJSON<ShapeIntent | null>(f.intent, null)?.feature === feature);
  // (Appearing until a moment of its own within the event, D176, or until the event's end.)
  const transition = what.anim && mode.kind === 'new' && !what.off ? JSON.stringify({ style: what.anim, ...(what.animUntil ? { until: toStore(what.animUntil) } : {}) }) : '';
  if (same) { tx.patch('effect', same.id, { intent: JSON.stringify(intent), ...(what.anim !== undefined ? { transition } : {}) }); return same.id; }
  const layer = world.get('layer', world.get('feature', feature)?.layer_id ?? '');
  const id = newId('eff');
  tx.insert('effect', {
    id, event_id: eventId, ordinal: nextOrdinal(world, eventId), kind: 'shape', space_id: layer?.space_id ?? null, layer_id: layer?.id ?? null,
    at_day: at ? at[0] : null, at_ms: at ? at[1] : null, transition, intent: JSON.stringify(intent), resolution: JSON.stringify({ set: [] }), basis_hash: '',
  });
  return id;
}

/** How a shape change appears over the rest of its event (D79): drawn, grown, faded in; null: at once. */
export function setShapeAnimation(world: World, effectId: string, style: FeatureAnimStyle | null): CommandResult {
  const ef = world.get('effect', effectId);
  if (!ef || ef.kind !== 'shape') throw new Error('That change of shape no longer exists.');
  if (style && !isFeatureAnim(style)) throw new Error('Unknown way of appearing.');
  return run(world, style ? 'Animate a shape' : 'Shape at once', (tx) => tx.patch('effect', effectId, { transition: style ? JSON.stringify({ style }) : '' }));
}

// ---------------------------------------------------------------- relationships between entities

/** The relationship of a kind between two entities, if there is one (either way round for mutual kinds). */
export function findRelation(world: World, kind: string, a: string, b: string): RelationRow | undefined {
  const mutual = relationKind(kind)?.mutual;
  return world.all('relation').find((r) => r.kind === kind && ((r.a === a && r.b === b) || (mutual && r.a === b && r.b === a)));
}

/**
 * A relationship begins (A is at war with B, A is part of B…) as the edit mode says: in an event,
 * from the date viewed, or always ('correct' at the beginning of time). `until`: it ends then
 * (in the same event, or without one). The same kind between the same two again (a second war)
 * adds a period to the relationship there is.
 */
export function relate(world: World, o: { kind: RelationKind; a: string; b: string; mode: EditMode; until?: Instant | null; notes?: string }): CommandResult<string> {
  if (!isRelationKind(o.kind)) throw new Error('Choose what kind of relationship it is.');
  const ea = world.get('entity', o.a), eb = world.get('entity', o.b);
  if (!ea || !eb) throw new Error('Choose who it is between.');
  if (o.a === o.b) throw new Error('A relationship needs two different parties.');
  const k = relationKind(o.kind)!;
  const start: Instant | null = o.mode.kind === 'new' ? (o.mode.at ?? eventStartOf(world, o.mode.eventId)) : o.mode.t;
  if (o.until && start && compare(o.until, start) <= 0) throw new Error('It must end after it begins.');
  return run(world, `${ea.name} ${k.sentence} ${eb.name}`, (tx) => {
    let r = findRelation(world, o.kind, o.a, o.b);
    if (!r) {
      r = { id: newId('rel'), kind: o.kind, a: o.a, b: o.b, notes: o.notes ?? '', created_seq: world.nextSeq('relation') };
      tx.insert('relation', r);
    }
    writeRelate(tx, r.id, o.mode, true);
    if (o.until) writeRelate(tx, r.id, o.mode.kind === 'new' ? { kind: 'new', eventId: o.mode.eventId, at: o.until } : { kind: 'change', t: o.until }, false);
    return r.id;
  });
}

/** A relationship ends (peace is made, a province breaks away) as the edit mode says. */
export function endRelation(world: World, o: { relation: string; mode: EditMode }): CommandResult<string> {
  const r = world.get('relation', o.relation);
  if (!r) throw new Error('That relationship no longer exists.');
  if (o.mode.kind === 'correct' && o.mode.t.day === -Infinity) throw new Error('To remove it altogether, delete it.');
  return run(world, `End of "${describeRelation(world, r)}"`, (tx) => writeRelate(tx, r.id, o.mode.kind === 'correct' ? { kind: 'change', t: o.mode.t } : o.mode, false));
}

/** A relationship holds again from a date (a second war between the same two). */
export function resumeRelation(world: World, o: { relation: string; mode: EditMode }): CommandResult<string> {
  const r = world.get('relation', o.relation);
  if (!r) throw new Error('That relationship no longer exists.');
  return run(world, `"${describeRelation(world, r)}" again`, (tx) => writeRelate(tx, r.id, o.mode, true));
}

export function updateRelation(world: World, id: string, patch: { notes?: string }): CommandResult {
  if (!world.get('relation', id)) throw new Error('That relationship no longer exists.');
  return run(world, 'Change relationship', (tx) => tx.patch('relation', id, { ...(patch.notes !== undefined ? { notes: patch.notes } : {}) }));
}

/** Delete relationships and every change that began or ended them (one undo step). */
export function deleteRelations(world: World, ids: string[]): CommandResult {
  const set = new Set(ids.filter((id) => world.get('relation', id)));
  if (!set.size) throw new Error('Those no longer exist.');
  return run(world, set.size === 1 ? `Delete "${describeRelation(world, world.get('relation', [...set][0])!)}"` : `Delete ${set.size} relationships`, (tx) => removeRelations(tx, set));
}

/** "Kingdom of Testa is at war with Duchy of Proba". */
export function describeRelation(world: World, r: Pick<RelationRow, 'kind' | 'a' | 'b'>): string {
  const name = (id: string) => world.get('entity', id)?.name ?? '(deleted)';
  return `${name(r.a)} ${relationKind(r.kind)?.sentence ?? r.kind} ${name(r.b)}`;
}

function removeRelations(tx: Tx, ids: Set<string>): void {
  if (!ids.size) return;
  for (const ef of tx.world.all('effect')) if (ef.kind === 'relate' && ids.has(parseJSON<RelateIntent | null>(ef.intent, null)?.relation ?? '')) tx.remove('effect', ef.id);
  for (const id of ids) tx.remove('relation', id);
}

function eventStartOf(world: World, eventId: string): Instant | null {
  const ev = world.get('event', eventId);
  return ev ? fromStore(ev.start_day, ev.start_ms) : null;
}

function writeRelate(tx: Tx, relation: string, mode: EditMode, on: boolean): string {
  const world = tx.world;
  if (mode.kind === 'new' && !world.get('event', mode.eventId)) throw new Error('That event no longer exists.');
  const eventId = eventForMode(tx, mode);
  const t: Instant | null = mode.kind === 'new' ? mode.at ?? null : mode.t;
  const at = t && t.day !== -Infinity ? toStore(t) : null;
  recordable(world, eventId, at);
  const intent = JSON.stringify({ op: 'relate', relation, on } satisfies RelateIntent);
  // The same relationship, event and moment: that step is replaced.
  const same = world.all('effect').find((f) => f.kind === 'relate' && f.event_id === eventId && f.at_day === (at ? at[0] : null) && f.at_ms === (at ? at[1] : null)
    && parseJSON<RelateIntent | null>(f.intent, null)?.relation === relation);
  if (same) { tx.patch('effect', same.id, { intent }); return same.id; }
  const id = newId('eff');
  tx.insert('effect', {
    id, event_id: eventId, ordinal: nextOrdinal(world, eventId), kind: 'relate', space_id: null, layer_id: null,
    at_day: at ? at[0] : null, at_ms: at ? at[1] : null, transition: '', intent, resolution: JSON.stringify({ set: [] }), basis_hash: '',
  });
  return id;
}

function writePlacement(tx: Tx, spaceId: string, entity: string, mode: EditMode, what: { lon?: number; lat?: number; off?: boolean; arrive?: 'travel' | 'jump' }): string {
  const world = tx.world;
  if (mode.kind === 'new' && !world.get('event', mode.eventId)) throw new Error('That event no longer exists.');
  const eventId = eventForMode(tx, mode);
  const t: Instant | null = mode.kind === 'new' ? mode.at ?? null : mode.t;
  const at = t && t.day !== -Infinity ? toStore(t) : null;
  recordable(world, eventId, at);
  // The same character, map, event and moment: move that placement.
  const same = world.all('effect').find((f) => {
    if (f.kind !== 'place' || f.space_id !== spaceId || f.event_id !== eventId || f.at_day !== (at ? at[0] : null) || f.at_ms !== (at ? at[1] : null)) return false;
    return parseJSON<PlaceIntent | null>(f.intent, null)?.entity === entity;
  });
  const prev = same ? parseJSON<PlaceIntent | null>(same.intent, null) : null;
  const intent: PlaceIntent = what.off
    ? { op: 'place', entity, off: true }
    : { op: 'place', entity, lon: what.lon, lat: what.lat, arrive: what.arrive ?? prev?.arrive ?? 'travel' };
  if (same) { tx.patch('effect', same.id, { intent: JSON.stringify(intent) }); return same.id; }
  const id = newId('eff');
  tx.insert('effect', {
    id, event_id: eventId, ordinal: nextOrdinal(world, eventId), kind: 'place', space_id: spaceId, layer_id: null,
    // No parcels: an empty resolution, in the same shape as every other change's.
    at_day: at ? at[0] : null, at_ms: at ? at[1] : null, transition: '', intent: JSON.stringify(intent), resolution: JSON.stringify({ set: [] }), basis_hash: '',
  });
  return id;
}

export function deleteEffect(world: World, effectId: string): CommandResult {
  return run(world, 'Remove change', (tx) => tx.remove('effect', effectId));
}

/** Several changes taken out at once (the timeline's Delete key, D376), with the border shifts made from them: one undo step. */
export function deleteEffects(world: World, effectIds: string[]): CommandResult {
  const ids = new Set(effectIds.filter((id) => world.get('effect', id)));
  if (!ids.size) throw new Error('Those changes no longer exist.');
  for (const id of [...ids]) for (const f of generatedShifts(world, id)) ids.add(f.id);
  const n = effectIds.filter((id) => world.get('effect', id)).length;
  return run(world, n === 1 ? 'Remove change' : `Remove ${n} changes`, (tx) => { for (const id of ids) tx.remove('effect', id); });
}

/** Another starting point for an expansion (D91): it spreads from all of them at once (pincers, encirclement). */
export function addTransitionOrigin(world: World, effectId: string, at: [number, number]): CommandResult {
  const ef = world.get('effect', effectId);
  if (!ef) throw new Error('That change no longer exists.');
  const spec = parseJSON<TransitionSpec | null>(ef.transition, null);
  if (!spec || spec.style !== 'advance' || !spec.origin) throw new Error('Only an expansion starts from points: choose "Expansion" for it first.');
  if (!Number.isFinite(at[0]) || !Number.isFinite(at[1]) || Math.abs(at[1]) > 90) throw new Error('Click on the map.');
  if ((spec.origins?.length ?? 0) >= 15) throw new Error('An expansion starts from at most 16 points.');
  const next: TransitionSpec = { ...spec, origins: [...(spec.origins ?? []), [at[0], at[1]]] };
  return run(world, 'Add a starting point', (tx) => tx.patch('effect', effectId, { transition: JSON.stringify(next) }));
}

/** An expansion back to its first starting point only (D91). */
export function clearTransitionOrigins(world: World, effectId: string): CommandResult {
  const ef = world.get('effect', effectId);
  if (!ef) throw new Error('That change no longer exists.');
  const spec = parseJSON<TransitionSpec | null>(ef.transition, null);
  if (!spec?.origins) return run(world, 'Only the first starting point', () => undefined);
  const { origins: _o, ...rest } = spec;
  return run(world, 'Only the first starting point', (tx) => tx.patch('effect', effectId, { transition: JSON.stringify(rest) }));
}

export function setEffectTransition(world: World, effectId: string, spec: TransitionSpec | null): CommandResult {
  return run(world, 'Change transition', (tx) => tx.patch('effect', effectId, { transition: spec ? JSON.stringify(spec) : '' }));
}

// ---------------------------------------------------------------- border geometry ("correct for all time")

/**
 * Tidy a map's parcels (D151): borders that no change tells apart on either side, left by edits since undone or
 * changed, are taken away and their parcels made whole again. History is unchanged in every layer, every branch
 * and every version; one step to undo. Returns what went.
 */
export function tidyParcels(world: World, spaceId: string): CommandResult<{ parcels: number; borders: number; points: number }> {
  if (!world.get('map_space', spaceId)) throw new Error('That map no longer exists.');
  return run(world, 'Tidy unused borders', (tx) => {
    const referenced = world.referencedFaces(spaceId);
    return tx.kernel(spaceId, (arr) => arr.mergeUnreferenced(referenced));
  });
}

export function moveVertex(world: World, o: { spaceId: string; vertexId: number; to: Vec3; snap: number; guard?: LockGuard }): CommandResult {
  if (o.guard) refuseLockedAround(world, o.spaceId, o.vertexId, o.guard);
  return run(world, 'Move border point (all time)', (tx) => tx.kernel(o.spaceId, (arr) => arr.moveVertex(o.vertexId, o.to, o.snap)));
}

/** For border points moved or taken away for all time: whose land around the point is read, on which layer and date (D87). */
export interface LockGuard { engine: Engine; layerId: string; t: Instant }

/** Refuse to reshape a border for all time where a locked country holds land around the point (on the date viewed). */
function refuseLockedAround(world: World, spaceId: string, vertexId: number, g: LockGuard): void {
  if (!world.all('entity').some((e) => e.style.includes('"locked"') && isLocked(world, e.id))) return;
  const arr = world.arrangement(spaceId);
  const ownerOf = ownerReader(arr, g.engine.partitionState(spaceId, g.layerId, g.t));
  const around = new Set<string | null>();
  for (const sg of arr.segments.values()) if (sg.a === vertexId || sg.b === vertexId) { around.add(ownerOf(sg.left_face)); around.add(ownerOf(sg.right_face)); }
  refuseLocked(world, around);
}

/**
 * Move a border point from a date on (Stage 3, D77): the border between two countries runs through
 * the new place from then on, and the land between the old and the new line changes hands (it goes to
 * the country the point moved away from). For all time, a border point is moved with moveVertex
 * instead. Only a point on a border between exactly two owners on that date can be moved so.
 */
export function moveBorderFrom(world: World, engine: Engine, o: { spaceId: string; layerId: string; vertexId: number; to: Vec3; t: Instant; mode: EditMode; snap: number }): CommandResult<{ gainer: string | null }> {
  checkTarget(world, { spaceId: o.spaceId, layerId: o.layerId, mode: o.mode });
  const arr = world.arrangement(o.spaceId);
  if (!arr.vertices.has(o.vertexId)) throw new Error('That border point no longer exists.');
  const states = engine.partitionState(o.spaceId, o.layerId, o.t);
  const ownerOf = ownerReader(arr, states);
  // The borders through the point on that date (segments with different owners on their two sides).
  const borders: Array<{ other: number; sides: [string | null, string | null] }> = [];
  for (const sg of arr.segments.values()) {
    if (sg.a !== o.vertexId && sg.b !== o.vertexId) continue;
    const l = ownerOf(sg.left_face), r = ownerOf(sg.right_face);
    if ((l ?? '') !== (r ?? '')) borders.push({ other: sg.a === o.vertexId ? sg.b : sg.a, sides: [l, r] });
  }
  if (borders.length === 0) throw new Error('This point is not on a border on this date.');
  if (borders.length !== 2) throw new Error(`This point joins ${borders.length} borders: only a point on a border between two countries can be moved from a date. Use the Territory brush here.`);
  const pair = new Set(borders.flatMap((b) => b.sides.map((x) => x ?? '')));
  if (pair.size !== 2) throw new Error('This point joins borders of more than two countries: use the Territory brush here.');
  const [x, y] = [...pair].map((v) => v || null);
  refuseLocked(world, [x, y]);
  const v = arr.v(o.vertexId);
  // The land between the old line (P, V, N) and the new one (P, V', N); its owner now loses it.
  const pts = [arr.v(borders[0].other), o.to, arr.v(borders[1].other), v].map((q) => vecToLonLat(q));
  const ring = ringFromMapPoints(pts, 0.25);
  if (!ring) throw new Error('Move the point a little further.');
  const mid = normalize([v[0] + o.to[0], v[1] + o.to[1], v[2] + o.to[2]]);
  // (The new place and the land on the way must belong to the two countries of the border.)
  const before = engine.valueAtPoint(o.spaceId, o.layerId, mid, o.t);
  const dest = engine.valueAtPoint(o.spaceId, o.layerId, o.to, o.t);
  const ours = (v: string | null) => (v ?? '') === (x ?? '') || (v ?? '') === (y ?? '');
  if (!ours(before) || !ours(dest)) throw new Error('The point was moved across another country (or out to sea): move it less far, or use the Territory brush.');
  const gainer = (before ?? '') === (x ?? '') ? y : x;
  const r = paintTerritory(world, engine, { spaceId: o.spaceId, layerId: o.layerId, ring, value: gainer, snap: o.snap, mode: o.mode });
  return { label: `Move a border point from ${o.t.day === -Infinity ? 'the beginning' : 'a date'}`, diffs: r.diffs, result: { gainer } };
}

export function insertBorderVertex(world: World, o: { spaceId: string; segmentId: number; at: Vec3 }): CommandResult<number> {
  return run(world, 'Add border point', (tx) => tx.kernel(o.spaceId, (arr) => arr.insertVertexOnSegment(o.segmentId, o.at)));
}

export function removeBorderVertex(world: World, o: { spaceId: string; vertexId: number; guard?: LockGuard }): CommandResult {
  if (o.guard) refuseLockedAround(world, o.spaceId, o.vertexId, o.guard);
  return run(world, 'Remove border point', (tx) => tx.kernel(o.spaceId, (arr) => arr.removeVertex(o.vertexId)));
}

/** Draw a dividing line (e.g. a new border inside a country) without changing anyone's territory yet. */
export function drawLine(world: World, o: { spaceId: string; points: Vec3[]; snap: number }): CommandResult {
  return run(world, 'Draw border line', (tx) => tx.kernel(o.spaceId, (arr) => arr.insertPath(o.points, { closed: false, snap: o.snap })));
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
