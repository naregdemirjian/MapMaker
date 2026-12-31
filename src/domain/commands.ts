// Domain commands: every user action is one of these. Each runs inside a transaction against the
// in-memory world and returns the exact row diffs to save (and to undo). Commands never draw anything.
import { appearanceOf, galaxyRenderOf, galaxyShapeKey, type GalaxyAppearance, type GalaxyRender } from '../space/galaxy-look.ts';
import { galaxyOption, onTrack, summaryClamped } from '../space/galaxy-options.ts';
import { designOf, designKnown, designWith, liveDesign, type GalaxyDesign, type GalaxyFace } from '../space/galaxy-design.ts';
import { keepRealms, SYSTEM_ID_BASE, type GalaxySettings, type HeldStar } from '../space/galaxy.ts';
import { layerBordersOf, COAST_BORDERS, type LayerBorders, type CoastBorder, type OwnBorder } from '../render-engine/border-look.ts';
import { countryLookOf, layerLookOf, lookPresetsOf, type CountryLook, type LayerLook, type LookPreset } from '../render-engine/country-look.ts';
import { calendarProblems, type CalendarDef } from '../core-time/index.ts';
import { World, Tx, newId } from '../world-model/world.ts';
import {
  Engine, canonicalFaces, leafDescendants, childrenMap, hashFaces, parseJSON, effectTime, eventStart, type Resolution, type TransitionSpec, type AnnexIntent, type PlaceIntent, type RenameIntent, type ShapeIntent, type RelateIntent, type SystemIntent, type LaneIntent, laneKey, type FeatureAnimStyle, isFeatureAnim,
  CLAIM_SLOTS, type ClaimSlot, type ClaimResolution,
} from '../temporal-engine/engine.ts';
import { type Instant, type Calendar, toStore, fromStore, isNoDate, NEG_INF, compare, isFiniteInstant, add, addMs, diff, stepDate, MS_PER_DAY, gregorian } from '../core-time/index.ts';
import { branchAt, branchCuts, seenAt, branchName, branchAndBelow, branchLine } from '../temporal-engine/branches.ts';
import {
  BASE_EVENT_ID, MAIN_BRANCH, SCHEMA_VERSION, baseEventOf, isBaseEvent, undated, type RowDiff, type EffectRow, type EventRow, type EntityRow, type LayerKind, type FeatureRow, type RelationRow, type MapSpaceRow, type LayerRow, type StarRow,
} from '../world-model/schema.ts';
import { type Vec3, vecToLonLat, normalize, lonLatToVec, angle, arcDirectionAtEnd } from '../geo-kernel/vec.ts';
import { TopologyError, type PathStep } from '../geo-kernel/arrangement.ts';
import { worldSettings, terrainSourceOf, simOf, planetOf, drawnRich, calendarOfSpace, EARTH_RADIUS_KM, type BasemapSource, type ShowSet, type ShowSettings, type WorldSettings } from '../world-model/world-settings.ts';
import { frontSourceOf } from '../render-engine/front-source.ts';
import { buildFrontField, frontLines, reachedAt } from '../render-engine/front-field.ts';
import { borderShiftSteps, shiftDates, MAX_SHIFT_STEPS, type ShiftStep } from './border-shifts.ts';
import { definitionOf, definitionProblems, canonicalDefinition, type LandFrom, type PlanetDefinition } from '../planet/model/definition.ts';
import { skyLookOf, presetLook, type SkyLook } from '../space/sky-look.ts';
import { mapBordersOf, unset, withoutPowers } from '../space/galaxy-map-settings.ts';
import { asKept, type Held } from '../space/system-standing.ts';
import { type GroundIntent, groundOf, type GroundPart, touches } from '../space/galaxy-map-hand.ts';
import { gridKey } from '../space/galaxy-map-sectors.ts';
import { solarRowOf, NEW_SOLAR_ROW, type SolarRow } from '../space/solar-row.ts';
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
import { UNSORTED, chapterNode, chapterSettings, chapterTree, chapterWithin, chaptersOfEvent, homeChapter, isTheme, type ChapterSettings } from './chapters.ts';
import { DEFAULT_SOURCES, fieldLayerStyleOf, fieldSourceOf, isFieldType, FIELD_TYPES, type FieldSource, type FieldType } from './fields.ts';
import { planDisaster, isDisasterId, lookChecked, oldLook, defaultLook, DISASTERS, type DisasterId, type DisasterLook, type LookChange } from './disasters.ts';
import { disasterThings, disasterTagOf, lookJobs, looksLabel, type DisasterTag, type DisasterThing } from './disaster-things.ts';
import { MOST_SCATTERED, MOST_OUT, SIZE_STEPS, sizeAtStep, type Scatter } from './scatter.ts';
import { setStrikes, strikeSeed } from './disaster-sets.ts';
import { cleanIcon, type CharacterIcon, type RouteStyle } from '../render-engine/icons.ts';
import type { TerritoryFill, FrontTeeth } from '../render-engine/map-renderer.ts';
export type { CharacterIcon } from '../render-engine/icons.ts';
import { cleanStatistics, type Statistic } from '../presentation/statistics.ts';
import { periodsLetGo } from './periods.ts';
import { placeOf } from './event-outline.ts';
import { keepingPlaces, partsBy, partsLetGo, putMade, withItsParts, type PlaceOfNew } from './event-place.ts';
export { FEATURE_KINDS, DEFAULT_FEATURE_STYLE, isFeatureKind, featureStyle, type FeatureKind, type FeatureStyle } from '../render-engine/feature-style.ts';
import { featureStyle as featureLook } from '../render-engine/feature-style.ts';
import { cityFilterOf, placeMeta, placeMetaOf, sameCity, type CityFilter, type TodayPlace } from './places.ts';
import { ringFromMapPoints } from '../render-engine/stroke.ts';
import { zoneFinder } from './reach.ts';
import { TRANSITION_LOOKS } from '../presentation/sequence.ts';
import { flatRadiusKm } from '../render-engine/camera.ts';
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
import type { StarRouteRow, StarPlaceRow, StarRegionRow, EventGroupMemberRow } from '../world-model/schema.ts';
import { seedToRow, isStarClass, starGroupStyle, type StarSeed } from '../world-model/stars.ts';
import { ZONE_ENTITY_TYPE } from '../world-model/star-upgrade.ts';
import {
  borderSettings, styleWithBorders, clampTo, pairKey, isPower, LIMITS, CHANGE_STYLES, CHANGE_EASES, MAX_CHANGE_DAYS, parseChangeLook,
  type BorderSettings, type PowerShape, type PowerBorder, type Handle, type TreatyLine, type Alliance, type StoredInstant, type ChangeLook, type EventChangeLook,
} from '../star-borders/settings.ts';
import { NEW_POWER, type ChangePlan } from '../star-borders/plan.ts';
import {
  mapLook, storedLook, withValues, withoutScope, withTheme, asTheme, findTheme, themeLibrary, prunedLook, itemCount, scopeFields, cleanTheme, newMapLook, THEMES,
  type MapLook, type LookScope, type Theme,
} from '../star-look/look.ts';
import { FIELD, type LookValue } from '../star-look/fields.ts';
import { PALETTES, paletteColours } from '../star-look/colour.ts';

/** (D8041) A step that goes on being made for a while (a city built in the background): its pieces are saved as parts of it, so one Undo takes all of it back. `seq`: its number, once it is saved. */
export interface GrowingStep { seq: number | null }
export interface CommandResult<T = unknown> { label: string; diffs: RowDiff[]; result: T; /** (D8041) The step it begins, or is a piece of. */ grows?: GrowingStep }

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
  { id: 'character', name: 'Person', category: 'people' },
  { id: 'settlement', name: 'City or settlement', category: 'places' },
  { id: 'unit', name: 'Military unit', category: 'military' },
  { id: 'body', name: 'Planet, moon or habitat', category: 'astronomy' },
  // An area nobody may hold (star maps): drawn by hand, it keeps every generated border out.
  { id: ZONE_ENTITY_TYPE.id, name: ZONE_ENTITY_TYPE.name, category: ZONE_ENTITY_TYPE.category },
];
/** (D684) A kind's name as the app says it now (a project keeps the words of the day it was made). */
export const entityTypeName = (w: World, id: string): string => BUILTIN_ENTITY_TYPES.find((t) => t.id === id)?.name ?? w.get('entity_type', id)?.name ?? '';

export const BUILTIN_EVENT_TYPES = [
  { id: 'base', name: 'Base world' },
  { id: 'general', name: 'General' },
  { id: 'founding', name: 'Founding' },
  { id: 'conquest', name: 'Conquest' },
  { id: 'war', name: 'War' },
  { id: 'treaty', name: 'Treaty' },
  { id: 'revolution', name: 'Revolution' },
  { id: 'collapse', name: 'Collapse' },
  { id: 'disaster', name: 'Disaster' },
];

/** The colours new countries get. */
export const PALETTE = ['#c8553d', '#2f7f8f', '#d9a441', '#6a4c93', '#3a7d44', '#b5446e', '#3d5a80', '#e07a5f', '#81b29a', '#9c6644', '#5e60ce', '#c9a227'];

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
    // (D9006, border moves) A map made from now on: History's Play moves its plain changes (ui/border-play.ts).
    // (D1200, globe) ...and it starts with a plain look of its own on the globe (globe-look.ts).
    settings: JSON.stringify(flat ? { projection: 'flat', basemap: 'none', widthKm: flat.widthKm, borderMoves: { play: true } } : { projection: 'equirectangular', basemap, borderMoves: { play: true }, globe: { own: true } }),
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
 * (planets-10, mapstudio-6) A planet map's land from the generated planet's settings (sliders, seed): a generated
 * planet's changed, or a blank planet given land of its own. What is drawn on it stays. Undo brings the land before
 * back. Not for the Earth, the Earth through time or a simulated planet: their land comes from elsewhere.
 */
export function setPlanetLand(world: World, spaceId: string, params: PlanetParams): CommandResult<boolean> {
  const space = world.get('map_space', spaceId);
  if (!space || space.kind !== 'sphere') throw new Error('That map no longer exists.');
  const source = terrainSourceOf(space);
  if (source && source !== 'planet') throw new Error('This map\'s land comes from the Earth or from its history, not from these settings.');
  const planet = planetParamsOf(params);
  if (!planet) throw new Error('Those are not settings for a planet.');
  const preset = PLANET_PRESETS[planet.preset], was = worldSettings(space);
  return run(world, source ? `Change the land of "${space.name}"` : `Give "${space.name}" land`, (tx) => {
    tx.update('map_space', { ...space, settings: JSON.stringify({ ...was, planet, ...(was.terrain ? {} : { terrain: terrainLookOf({ palette: preset.palette, relief: preset.relief }) }) }) });
    return true;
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
 * (Map Studio, D4040) A planet's land today built from pieces of the real Earth, or (null) its own again. The planet itself
 * stays the same: its history and climate, or the settings and strokes it was made with by hand, and everything drawn on
 * it. The land is drawn with the Earth's richer relief (D359), as a new map of the Earth is.
 */
export function setRealLand(world: World, spaceId: string, land: LandFrom | null): CommandResult<void> {
  const space = world.get('map_space', spaceId), def = simOf(space);
  if (!space || !(def || planetOf(space))) throw new Error('Only an invented planet can have its land built from the real Earth.');
  if (!def && land && !land.of) throw new Error('It is not said which heights that land was built from.');
  const settings = worldSettings(space), look = terrainLookOf(settings.terrain), { rich: _r, ...plain } = look ?? DEFAULT_TERRAIN_LOOK;
  let changed: WorldSettings;
  if (def) {
    const { land: _l, ...own } = def, definition = definitionOf(land ? { ...own, land } : own);
    if (!definition) throw new Error('That is not a planet that can be simulated.');
    changed = { ...settings, sim: { definition: canonicalDefinition(definition) } };
  } else {
    const { realLand: _b, ...own } = settings;
    changed = land ? { ...own, realLand: { ...land, of: land.of! } } : own;
  }
  return run(world, land ? `Build the land of "${space.name}" from the real Earth` : `Give "${space.name}" its own land again`, (tx) => {
    tx.update('map_space', { ...space, settings: JSON.stringify({ ...changed, ...(look ? { terrain: terrainLookOf(land ? { ...plain, rich: true } : plain) } : {}) }) });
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
  if (old.tool === 'river' && path.length < 2) throw new Error('A river needs two points.');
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
    // (A solar system of one's own, D451: nothing in it; every orbit with room, until true distances are asked for.)
    const sp = catalogue === 'solar' && own ? { catalogue: 'solar', radiusLy: 50, scale: 'compressed', look: presetLook('photographic'), own: { bodies: [], next: FIRST_OWN_ID } }
      // (space-84) A new solar system opens with its distances compressed, as one of one's own does: true to scale the
      // inner planets crowd round the Sun and their names pile up. (Kept maps keep theirs.)
      : catalogue === 'solar' ? { catalogue: 'solar', radiusLy: 50, scale: 'compressed', look: presetLook('photographic'), row: NEW_SOLAR_ROW }
      : catalogue === 'invented' ? { catalogue: 'invented', radiusLy: invented!.radiusLy, invented: { ...invented, seed: Math.round(invented!.seed), count: Math.round(invented!.count) } }
      : catalogue === 'galaxy' ? { catalogue: 'galaxy', radiusLy: galaxy!.kind === 'milkyway' ? 60000 : Math.round(galaxy!.radiusLy * 1.2), galaxy: galaxyRecord(galaxy!) }
      : { catalogue: 'nearby', radiusLy: 50 };
    tx.update('map_space', { ...space, kind: 'space', settings: JSON.stringify({ projection: 'equirectangular', basemap: 'none', space: sp }) });
    return id;
  });
}

/**
 * A galaxy map's settings (D116): the Milky Way or one's own, how many star systems, its arms, size and bar; a studio
 * galaxy's design with them (D901: its own record, `v` 2; the six fields are set on it).
 */
export interface GalaxyChoice { kind: 'milkyway' | 'invented'; layout?: 2; seed: number; systems: number; arms: number; pitch: number; radiusLy: number; bar: boolean; v?: 2; design?: GalaxyDesign }
function checkGalaxy(g: GalaxyChoice | undefined): void {
  // (The tracks from the settings list, D901; the words as they were.)
  const o = (k: string) => galaxyOption(k)!, n = (v: number) => v.toLocaleString('en-GB');
  if (!g || !onTrack(o('systems'), g.systems)) throw new Error(`A galaxy map has up to ${n(o('systems').max)} star systems.`);
  if (g.kind === 'invented' && (!onTrack(o('arms'), g.arms) || !onTrack(o('winding'), g.pitch) || !onTrack(o('size'), g.radiusLy))) throw new Error(`A galaxy of your own has ${o('arms').min} to ${o('arms').max} arms wound at ${o('winding').min}° to ${o('winding').max}°, and a radius of ${n(o('size').min)} to ${n(o('size').max)} light-years.`);
}

/**
 * A galaxy as kept (D116): today's, as it always was (the choice as given, its counts whole); a studio galaxy (D901)
 * with its design checked and the six set on it (`before`: the map's design, kept when only the six are given).
 */
function galaxyRecord(g: GalaxyChoice, before?: GalaxyDesign | null): Record<string, unknown> {
  const next: Record<string, unknown> = { ...g, seed: Math.round(g.seed), systems: Math.round(g.systems), arms: Math.round(g.arms) };
  delete next.v; delete next.design;
  const six = summaryClamped(next);
  const was = g.kind === 'invented' ? (g.v === 2 && g.design ? designOf(g.design, six) : before ?? null) : null;
  if (was && designKnown(was)) {
    const design = designWith(was, six);
    // (Its face-on picture while it shows this shape: D901.)
    if (design.face && design.face.shape !== galaxyShapeKey({ ...next, v: 2, design } as unknown as GalaxyChoice)) delete design.face;
    Object.assign(next, { v: 2, design });
  } else if (was) Object.assign(next, { v: 2, design: g.design ?? before });
  return next;
}

/**
 * A galaxy map made again from other settings (D116): other star systems, or for one's own another
 * shape. Systems keep their numbers, so what is held and the lanes stay with the same numbers.
 */
export function setGalaxy(world: World, spaceId: string, galaxy: GalaxyChoice, name?: string): CommandResult {
  const space = world.get('map_space', spaceId);
  const o = space ? (worldSettings(space) as { space?: Record<string, unknown> }) : null;
  if (!space || space.kind !== 'space' || o?.space?.catalogue !== 'galaxy') throw new Error('Only a galaxy map can be made again.');
  checkGalaxy(galaxy);
  const before = (o.space.galaxy ?? {}) as Record<string, unknown>;
  const kept = before.v === 2 && before.design && typeof before.design === 'object' ? designOf(before.design, summaryClamped(before)) : null;
  // (D3029) The look it was made with stays, whatever design it is given (the user: a kept galaxy keeps its look for ever);
  // one of the six numbers alone, from before the studio, never gets the new one.
  const given = galaxy.v === 2 && galaxy.design?.gen ? galaxy.design : null, look = given && (kept ? kept.gen.look : Math.min(given.gen.look, 5));
  if (given && look !== given.gen.look) galaxy = { ...galaxy, design: { ...given, gen: { ...given.gen, look: look! } } };
  let next = galaxyRecord(galaxy, kept);
  const held = heldStarsOf(world, spaceId);
  if (liveDesign(next as unknown as GalaxySettings)?.gen.systems) {
    // (D902: star systems that ride the galaxy keep their realms whole, the held ones kept past the count.)
    next = keepRealms(before as unknown as GalaxySettings, next as unknown as GalaxySettings, held) as unknown as Record<string, unknown>;
  } else {
    // (Today's star systems are their numbers in order: never fewer than the highest held, or it would leave the map
    // without a word, as the studio already keeps them, D490.)
    const top = Math.max(-1, ...held.map((h) => h.id).filter((id) => id >= SYSTEM_ID_BASE));
    if (top >= 0 && (next.systems as number) < top - SYSTEM_ID_BASE + 1) next = galaxyRecord({ ...galaxy, systems: Math.min(galaxyOption('systems')!.max, top - SYSTEM_ID_BASE + 1) }, kept);
  }
  // (Its look in three dimensions stays; its render too while it still shows the galaxy's shape, D434.)
  if (before.appearance) next.appearance = before.appearance;
  const render = galaxyRenderOf(before.render);
  if (render && render.shape === galaxyShapeKey(next as unknown as GalaxyChoice)) next.render = before.render;
  // (Renamed in the same step when a name is given: the Galaxy Studio's Apply is one step, D490.)
  const named = name?.trim() ? name.trim() : space.name;
  return run(world, named !== space.name ? `Make the galaxy again, as "${named}"` : 'Make the galaxy again', (tx) => tx.update('map_space', { ...space, name: named, settings: JSON.stringify({ ...o, space: { ...o.space, radiusLy: galaxy.kind === 'milkyway' ? 60000 : Math.round(galaxy.radiusLy * 1.2), galaxy: next } }) }));
}

/**
 * The star systems of a space map ever held or touched by a lane (D902), each with the realm it belongs to: the holder
 * it was given to last (by the event's time), or the lane's owner for one only on a lane.
 */
export function heldStarsOf(world: World, spaceId: string): HeldStar[] {
  const last = new Map<number, { realm: string; t: number }>(), laned = new Map<number, string>();
  for (const ef of world.all('effect')) {
    if (ef.space_id !== spaceId || (ef.kind !== 'system' && ef.kind !== 'lane')) continue;
    const it = parseJSON<{ star?: number; entity?: string; a?: number; b?: number } | null>(ef.intent, null);
    if (!it) continue;
    const ev = world.get('event', ef.event_id), t = ev ? ev.start_day * 1e9 + (ev.start_ms ?? 0) / 1e3 + ef.ordinal * 1e-3 : -Infinity;
    if (ef.kind === 'system' && Number.isInteger(it.star)) {
      const was = last.get(it.star!);
      if (!was || t >= was.t) last.set(it.star!, { realm: it.entity || was?.realm || '', t });
    } else if (ef.kind === 'lane') for (const s of [it.a, it.b]) if (Number.isInteger(s) && !laned.has(s!)) laned.set(s!, it.entity ?? '');
  }
  const out: HeldStar[] = [...last].map(([id, x]) => ({ id, realm: x.realm }));
  for (const [id, realm] of laned) if (!last.has(id)) out.push({ id, realm });
  return out.sort((a, b) => a.id - b.id);
}

/** A galaxy map's settings as kept, or an error for any other map. */
function galaxyMap(world: World, spaceId: string): { space: MapSpaceRow; o: { space: Record<string, unknown> } & Record<string, unknown>; galaxy: Record<string, unknown> } {
  const space = world.get('map_space', spaceId);
  const o = space ? (worldSettings(space) as { space?: Record<string, unknown> }) : null;
  if (!space || space.kind !== 'space' || o?.space?.catalogue !== 'galaxy') throw new Error('Only a galaxy map has a galaxy to draw.');
  return { space, o: o as { space: Record<string, unknown> } & Record<string, unknown>, galaxy: { ...(o.space.galaxy as Record<string, unknown>) } };
}

/**
 * A galaxy map's render (D434): the picture made from the working view, kept with the project, that the map shows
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

/** (D3020) A galaxy's view from above, made once its map is open: kept with the map, no step of Undo (view-fields.ts). */
export function setGalaxyFace(world: World, spaceId: string, face: GalaxyFace): CommandResult {
  const { space, o } = galaxyMap(world, spaceId);
  return run(world, 'Keep the galaxy\'s view from above', (tx) => tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o.space, face } }) }));
}

/** How a galaxy map's galaxy looks in three dimensions (D434): its brightness, dust, gas, stars, glow. */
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

/** (D3053) After deletions: how the borders of powers that are no more were shaped on the galaxies' 2D maps goes too. */
function pruneMapBorders(tx: Tx, gone: Set<string>): void {
  for (const space of tx.world.all('map_space')) {
    const o = space.kind === 'space' ? (worldSettings(space) as { space?: { look?: { galaxyMap?: { borders?: unknown } } } }) : null, map = o?.space?.look?.galaxyMap, next = withoutPowers(mapBordersOf(map?.borders), gone); if (!next) continue;
    const { borders: _, ...rest } = map!; tx.update('map_space', { ...space, settings: JSON.stringify({ ...o, space: { ...o!.space, look: { ...o!.space!.look, galaxyMap: unset(next) ? rest : { ...rest, borders: next } } } }) });
  }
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

/** What a new star map starts with. */
export interface StarMapOptions {
  /** How far the map reaches from its centre, in light-years. Made larger if the stars given need it. */
  radiusLy?: number;
  /** The stars to start with: none (an empty map), a generated field, or the real stars. */
  stars?: StarSeed[];
  /** For stars from a spreadsheet: the names of the groups each star belongs to, in the same order as the stars. */
  groupsOf?: ReadonlyArray<readonly string[] | undefined>;
  settings?: Partial<Omit<StarMapSettings, 'radiusLy' | 'lanes'>>;
  /** The theme it starts in (the one new star maps start in, when left out). */
  theme?: string;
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
      root_face: root, sort_order: w.all('map_space').length, settings: JSON.stringify({ projection: 'starPlane', basemap: 'none', stars: { ...DEFAULT_STAR_MAP, ...options.settings, radiusLy }, look: newMapLook(options.theme) }),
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
        // (D6000) A camera in 3D circles a point in space, which moves as a star there would.
        if (typeof c.eye === 'number' || typeof c.height === 'number') {
          const [x, y, z] = reframePoint(rf, [...lonLatToPlane(c.lon, c.lat), typeof c.height === 'number' ? c.height : 0]), at = planeToLonLat(x, y);
          return { ...k, camera: { ...c, lon: at[0], lat: at[1], height: r3(z), rotation: Math.round(wrapDeg((typeof c.rotation === 'number' ? c.rotation : 0) + turn) * 1e6) / 1e6 } };
        }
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
  for (const s of seeds) if (Math.hypot(s.x, s.y) > cfg.radiusLy + 1e-6) throw new Error(`That is outside the map, which reaches ${cfg.radiusLy} light-years from its centre. Make the map larger first, in Stars mode under "The map reaches".`);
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
/** (starmap-66) Free text may stand in the margin round the map's circle ("to the Core"), up to a quarter beyond it. */
const TEXT_MARGIN = 1.25;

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
    if (Math.hypot(x, y) > cfg.radiusLy * (input.kind === 'text' ? TEXT_MARGIN : 1) + 1e-6) throw new Error(`That is outside the map, which reaches ${cfg.radiusLy} light-years from its centre.`);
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
    if (Math.hypot(x, y) > cfg.radiusLy * (r.kind === 'text' ? TEXT_MARGIN : 1) + 1e-6) throw new Error(`That is outside the map, which reaches ${cfg.radiusLy} light-years from its centre.`);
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

const REGION_WORDS: Record<RegionKind, string> = { nebula: 'nebula', dust: 'dust cloud', hazard: 'hazard', rift: 'rift', zone: 'zone' };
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
  if (!(radiusKm > 0)) throw new Error('A round map needs a positive radius.');
  return run(world, `Create map "${name}"`, (tx) => createWorldIn(tx, name, radiusKm, basemap));
}

/** Show or hide Earth's geography (Natural Earth) under a world's territories. */
export function setWorldBasemap(world: World, spaceId: string, basemap: BasemapSource): CommandResult {
  const space = world.get('map_space', spaceId);
  if (!space) throw new Error('That map no longer exists.');
  if (isStarMap(space) && basemap !== 'none') throw new Error("A star map cannot show Earth's geography.");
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
 * (D439) Whether presentation and exports show a map's terrain: the View button's choice in Presentation. Turned on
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
    ...(first ? { terrain: terrainLookOf({ ...DEFAULT_TERRAIN_LOOK, ...(drawnRich(space) ? { rich: true } : {}) }) } : {}),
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
  // (Map Studio, D4040: and so is a planet's whose land is built from pieces of the real Earth.)
  const earth = drawnRich(space);
  // (D506, dialogs-3) Hidden, the look is kept aside; shown again, it comes back as it was, not as at first.
  const hidden = terrainLookOf(settings.terrainHidden);
  const next = patch ? terrainLookOf({ ...(cur ?? hidden ?? { ...DEFAULT_TERRAIN_LOOK, ...(earth ? { rich: true } : {}) }), ...patch }) : null;
  if (next?.rich && !earth) delete next.rich;
  const { terrain: _old, terrainHidden: _hidden, ...rest } = settings;
  const label = !patch ? `Hide the terrain of "${space.name}"` : cur ? `Change the terrain of "${space.name}"` : `Show the terrain of "${space.name}"`;
  const kept = !patch && (cur ?? hidden) ? { ...rest, terrainHidden: cur ?? hidden } : rest;
  return run(world, label, (tx) => { tx.update('map_space', { ...space, settings: JSON.stringify(next ? { ...rest, terrain: next } : kept) }); });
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
  const was = world.get('layer', id), named = `"${was?.name ?? ''}"`;
  const label = patch.name !== undefined && patch.name !== was?.name ? `Rename the layer to "${patch.name}"`
    : Object.keys(patch).length === 1 && patch.visible !== undefined ? `${patch.visible ? 'Show' : 'Hide'} the layer ${named}` : `Change the layer ${named}`;
  return run(world, label, (tx) => tx.patch('layer', id, patch));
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

/**
 * Whose drawings by hand: a country's (D251: drawn on its land, cut by its borders) or a layer's (D567, looks-93: over the
 * whole map, cut by nothing, shown with the layer). `name` as said in the steps to undo.
 */
interface DrawOwner { id: string; name: string; layer: boolean; drawings: Drawing[] }

/** The drawings of a country or a layer (D567), checked; none for anything else. */
export function drawingsOfOwner(world: World, id: string): Drawing[] {
  const e = world.get('entity', id);
  if (e) return drawingsOfEntity(e);
  const l = world.get('layer', id);
  return l ? drawingsOf(parseJSON<{ drawings?: unknown }>(l.style, {}).drawings) : [];
}

/** A country or a layer drawn on by hand: one that exists, and a country, a faction or a layer. */
function drawnOn(world: World, id: string): DrawOwner {
  const e = world.get('entity', id);
  if (e) {
    if (e.type_id !== 'polity' && e.type_id !== 'faction') throw new Error('Only a country is drawn on by hand.');
    return { id, name: e.name, layer: false, drawings: drawingsOfEntity(e) };
  }
  const l = world.get('layer', id);
  if (l) return { id, name: `"${l.name}"`, layer: true, drawings: drawingsOfOwner(world, id) };
  throw new Error('That country no longer exists.');
}

function putDrawings(world: World, id: string, label: string, list: Drawing[]): CommandResult {
  const owner = drawnOn(world, id);
  if (owner.layer) {
    const style = parseJSON<Record<string, unknown>>(world.get('layer', id)!.style, {});
    if (list.length) style.drawings = list; else delete style.drawings;
    return run(world, label, (tx) => tx.patch('layer', id, { style: JSON.stringify(style) }));
  }
  const next: EntityStyle = { ...entityStyle(world.get('entity', id)) };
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
  const list = e.drawings, d = freshDrawing(list, e.layer ? { ...init, mode: 'land' } : init);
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
  let list = e.drawings;
  let d = drawingId ? list.find((x) => x.id === drawingId) ?? null : null;
  if (drawingId && !d) throw new Error('That drawing no longer exists.');
  if (!d) { d = freshDrawing(list, e.layer ? { ...init, mode: 'land' } : init); list = [...list, d]; }
  if (d.shapes.length >= MOST_SHAPES) throw new Error(`A drawing holds ${MOST_SHAPES} shapes at most: start another.`);
  const into = d.id;
  list = list.map((x) => (x.id === into ? { ...x, shapes: [...x.shapes, clean] } : x));
  return { ...putDrawings(world, id, `Draw on ${e.name} (${d.name})`, list), result: into };
}

/** One of a drawing's shapes changed (D252: its points or handles moved). */
export function updateDrawingShape(world: World, id: string, drawingId: string, index: number, shape: DrawShape): CommandResult {
  const e = drawnOn(world, id);
  const list = e.drawings, d = list.find((x) => x.id === drawingId);
  if (!d) throw new Error('That drawing no longer exists.');
  if (!d.shapes[index]) throw new Error('That shape is no longer in the drawing.');
  const clean = shapeOf(shape);
  if (!clean) throw new Error('That shape has too few points to draw.');
  return putDrawings(world, id, `Reshape the drawing "${d.name}" of ${e.name}`, list.map((x) => (x.id === drawingId ? { ...x, shapes: x.shapes.map((s, k) => (k === index ? clean : s)) } : x)));
}

/** One of a drawing's shapes taken away (the drawing kept, even with none left: drawn into again). */
export function removeDrawingShape(world: World, id: string, drawingId: string, index: number): CommandResult {
  const e = drawnOn(world, id);
  const list = e.drawings, d = list.find((x) => x.id === drawingId);
  if (!d?.shapes[index]) throw new Error('That shape is no longer in the drawing.');
  return putDrawings(world, id, `Take a shape away from the drawing "${d.name}"`, list.map((x) => (x.id === drawingId ? { ...x, shapes: x.shapes.filter((_, k) => k !== index) } : x)));
}

/** A drawing's name or looks changed (its shapes kept). */
export function updateDrawing(world: World, id: string, drawingId: string, patch: Partial<Omit<Drawing, 'id' | 'shapes'>>): CommandResult {
  const e = drawnOn(world, id);
  const list = e.drawings, d = list.find((x) => x.id === drawingId);
  if (!d) throw new Error('That drawing no longer exists.');
  const next = drawingOf({ ...d, ...patch, ...(e.layer ? { mode: 'land' as const, tile: null } : {}), id: d.id, shapes: d.shapes })!;
  const label = patch.name !== undefined && next.name !== d.name ? `Rename the drawing "${d.name}" to "${next.name}"` : `Change the drawing "${d.name}" of ${e.name}`;
  return putDrawings(world, id, label, list.map((x) => (x.id === drawingId ? next : x)));
}

/** A drawing put in place of itself, whole (D254: made a pattern that follows the country, or laid on the land). */
export function setDrawing(world: World, id: string, drawingId: string, next: Drawing, label: string): CommandResult {
  const e = drawnOn(world, id);
  const list = e.drawings;
  if (!list.some((x) => x.id === drawingId)) throw new Error('That drawing no longer exists.');
  const clean = drawingOf({ ...next, id: drawingId });
  if (!clean) throw new Error('That is not a drawing.');
  if (e.layer && clean.mode === 'pattern') throw new Error('A drawing over the whole map follows no country: it stays where it is drawn.');
  return putDrawings(world, id, label, list.map((x) => (x.id === drawingId ? clean : x)));
}

/** A drawing taken away from a country's design. */
export function removeDrawing(world: World, id: string, drawingId: string): CommandResult {
  const e = drawnOn(world, id);
  const list = e.drawings, d = list.find((x) => x.id === drawingId);
  if (!d) throw new Error('That drawing no longer exists.');
  return putDrawings(world, id, `Remove the drawing "${d.name}" of ${e.name}`, list.filter((x) => x.id !== drawingId));
}

/** A drawing moved `by` places among a country's drawings (later ones are drawn over earlier ones). */
export function moveDrawing(world: World, id: string, drawingId: string, by: number): CommandResult {
  const e = drawnOn(world, id);
  const list = e.drawings, k = list.findIndex((x) => x.id === drawingId);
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
  /** (D7001) Its own border with its neighbours, and its own coast, instead of its layer's. */
  border?: OwnBorder; coast?: OwnBorder;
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
  /** (D534, looks-8, session-2) A city's own marker: its dot (as all cities' when unset), its sizes, and its colour shown. */
  cityLook?: CityLook;
  /** (looks-124) A person's round marker's size (1: as at first). */
  markerSize?: number;
}

/** A city's own marker (D534): the dot's kind, its size whatever all cities' is (`dotScale`, D7008), its colour drawn. Set before D7008: the dot's and the name's size beside all cities' (`dotSize`, `nameSize`). */
export interface CityLook { dot?: 'map' | 'filled' | 'ring' | 'square'; dotScale?: number; dotSize?: number; nameSize?: number; colored?: boolean }

/** A city's own marker set (D534): unset parts are as all cities'. One undo step. */
export function setCityLook(world: World, id: string, patch: Partial<CityLook>): CommandResult {
  const e = world.get('entity', id);
  if (!e) throw new Error('That city no longer exists.');
  const st = entityStyle(e);
  const next = Object.fromEntries(Object.entries({ ...(st.cityLook ?? {}), ...patch }).filter(([, v]) => v !== undefined && v !== null && v !== false)) as CityLook;
  return run(world, `The marker of ${e.name}`, (tx) => {
    const { cityLook: _c, ...rest } = st;
    tx.patch('entity', id, { style: JSON.stringify(Object.keys(next).length ? { ...rest, cityLook: next } : rest) });
  });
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
  return run(world, 'Change the size of cities and people', (tx) => {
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
export function setEntityStyle(world: World, id: string, patch: { label?: CountryLabel | null; fill?: CountryFill | null; icon?: CharacterIcon | null; side?: string | null; route?: RouteStyle | null; markerSize?: number | null }): CommandResult {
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
  if (patch.markerSize !== undefined) {
    if (patch.markerSize === null || patch.markerSize === 1) delete next.markerSize;
    else if (!(patch.markerSize >= 0.3 && patch.markerSize <= 4)) throw new Error('A marker is 30 % to 400 % of its usual size.');
    else next.markerSize = patch.markerSize;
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
/** A new country, city or other thing of the project, within a change being made (also by a link to a new one, D441). */
export function insertEntity(tx: Tx, e: { type_id: string; name: string; color?: string; notes?: string }): string {
  const world = tx.world, id = newId('ent');
  tx.insert('entity', { id, type_id: e.type_id, branch_id: MAIN_BRANCH, name: e.name.trim(), color: e.color ?? suggestColor(world), notes: e.notes ?? '', created_seq: world.nextSeq('entity'), style: '{}', group_id: '' });
  return id;
}

export function updateEntity(world: World, id: string, patch: Partial<Pick<EntityRow, 'name' | 'color' | 'notes' | 'type_id'>>): CommandResult {
  // (D498: a step says what it did and to what, for Undo's words.)
  const e = world.get('entity', id), keys = Object.keys(patch), named = `"${e?.name ?? ''}"`;
  const label = patch.name !== undefined && patch.name !== e?.name ? `Rename to "${patch.name}"`
    : keys.length === 1 && keys[0] === 'color' ? `Change the colour of ${named}`
    : keys.length === 1 && keys[0] === 'notes' ? `Change the notes of ${named}`
    : keys.length === 1 && keys[0] === 'type_id' ? `Change what ${named} is`
    : `Change ${named}`;
  return run(world, label, (tx) => tx.patch('entity', id, patch));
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
    // On star maps: their border settings, agreements, handles and alliance memberships go with them.
    for (const layer of tx.world.all('layer')) {
      const b = borderSettings(layer);
      const has = (id: string) => set.has(id);
      const pairs = Object.keys(b.pairs).filter((k) => k.split('|').some(has));
      const touched = Object.keys(b.powers).some(has) || pairs.length > 0 || b.handles.some((h) => h.power !== null && has(h.power)) || b.alliances.some((a) => a.members.some(has))
        || b.lines.some((l) => l.powers !== 'all' && l.powers.some(has)) || (b.known !== null && has(b.known));
      if (!touched) continue;
      for (const id of set) delete b.powers[id];
      for (const k of pairs) delete b.pairs[k];
      b.handles = b.handles.filter((h) => h.power === null || !has(h.power));
      b.alliances = b.alliances.map((a) => ({ ...a, members: a.members.filter((m) => !has(m)) }));
      b.lines = b.lines.map((l) => (l.powers === 'all' ? l : { ...l, powers: l.powers.filter((m) => !has(m)) }));
      if (b.known !== null && has(b.known)) b.known = null;
      tx.patch('layer', layer.id, { style: styleWithBorders(layer, b) });
    }
    pruneLooks(tx, { powers: set }); pruneMapBorders(tx, set);
    // Areas, lines and points that belonged to them stay, belonging to nothing.
    for (const f of tx.world.all('feature')) if (set.has(f.entity_id)) tx.patch('feature', f.id, { entity_id: '' });
    // Their relationships go, with the changes that began and ended them.
    removeRelations(tx, new Set(tx.world.all('relation').filter((r) => set.has(r.a) || set.has(r.b)).map((r) => r.id)));
    for (const id of set) tx.remove('entity', id);
  });
}

function purgeFromHistory(tx: Tx, gone: Set<string>): number {
  let n = 0; const drawn = new Set<string>(); // (D3058: what was drawn by hand on a galaxy's map for one that is gone; its end goes with it)
  for (const ef of tx.world.all('effect')) {
    if (ef.kind === 'ground') { if (groundWho(ef).some((id) => gone.has(id))) { drawn.add(`${ef.space_id}|${groundOf(parseJSON<unknown>(ef.intent, null))?.id}`); tx.remove('effect', ef.id); n++; } continue; }
    if (ef.kind === 'place' || ef.kind === 'rename' || ef.kind === 'system' || ef.kind === 'lane') {
      const it = parseJSON<{ entity?: string } | null>(ef.intent, null);
      if (it?.entity && gone.has(it.entity)) { tx.remove('effect', ef.id); n++; }
      // (D3054: a system occupied, claimed or influenced by, or taken from, one that is gone is simply held.)
      else if (ef.kind === 'system' && it) { const { owner, rival, sphere, ...held } = it as SystemIntent; if ([owner, rival, sphere].some((v) => v && gone.has(v))) { tx.patch('effect', ef.id, { intent: JSON.stringify(held) }); n++; } }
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
  if (drawn.size) for (const ef of tx.world.all('effect')) { const g = ef.kind === 'ground' ? groundOf(parseJSON<unknown>(ef.intent, null)) : null; if (g?.end && drawn.has(`${ef.space_id}|${g.id}`)) tx.remove('effect', ef.id); }
  return n;
}

/** History Health: take countries that no longer exist out of history (their land goes back to its previous holders). */
export function purgeDeletedOwners(world: World): CommandResult<number> {
  const exists = new Set(world.all('entity').map((e) => e.id));
  const gone = new Set<string>();
  for (const ef of world.all('effect')) {
    for (const [, v] of parseJSON<Resolution>(ef.resolution, { set: [] }).set ?? []) if (v && !exists.has(v)) gone.add(v);
    const it = parseJSON<{ entity?: string; from?: string; to?: string; owner?: string; rival?: string; sphere?: string } | null>(ef.intent, null);
    for (const v of [it?.entity, it?.from, it?.to, ...(ef.kind === 'system' ? [it?.owner, it?.rival, it?.sphere] : []), ...(ef.kind === 'ground' ? groundWho(ef) : [])]) if (v && !exists.has(v) && (ef.kind === 'place' || ef.kind === 'annex' || ef.kind === 'rename' || ef.kind === 'system' || ef.kind === 'lane' || ef.kind === 'ground')) gone.add(v);
  }
  return run(world, 'Remove deleted countries from history', (tx) => purgeFromHistory(tx, gone));
}

// ---------------------------------------------------------------- events

export interface EventInput {
  name: string; type_id?: string; /** (`NO_DATE`: it has none yet, D689.) */ start: Instant; end?: Instant | null; precision?: string; description?: string; precedence?: number;
  /** Its chapters, the first its own (not said: where the user is working, `World.newEventsIn`; none: Unsorted). */
  groups?: string[];
}

/** A new event, within a change being made (also by a plan put into the project, D670). */
export function insertEventIn(tx: Tx, e: EventInput): string {
  if (!e.name.trim()) throw new Error('Give the event a name.');
  // (D689: one with no date yet has no end either.)
  const end_ = isNoDate(e.start) ? null : e.end;
  if (end_ && compare(end_, e.start) < 0) throw new Error('An event cannot end before it starts.');
  const id = newId('evt');
  const [sd, sm] = toStore(e.start);
  const end = end_ ? toStore(end_) : null;
  tx.insert('event', {
    id, type_id: e.type_id ?? 'general', branch_id: branchAt(tx.world, tx.world.branch, e.start), name: e.name.trim(), start_day: sd, start_ms: sm,
    end_day: end ? end[0] : null, end_ms: end ? end[1] : null, precision: e.precision ?? 'day', precedence: e.precedence ?? 0,
    description: e.description ?? '', fields: '{}', presentation: '{}', created_seq: tx.world.nextSeq('event'), variant_group: null, variant_active: 1,
  });
  for (const g of e.groups ?? tx.world.newEventsIn) if (tx.world.get('event_group', g)) insertMember(tx, g, id);
  return id;
}

export interface NewEvent extends EventInput {
  /** (D629) Its settings on the story line. */
  presentation?: string;
  /** (D686) A chapter of that name inside `parent` (else on top): the one there is, or made with the event. */
  newChapter?: { name: string; parent?: string };
  /** (D689) Its place in its chapter's list; of several made at once, one can be named by its number among them. */
  place?: PlaceOfNew;
}
function insertNewEvent(tx: Tx, e: NewEvent): string {
  const name = e.newChapter?.name.trim(), parent = e.newChapter?.parent ?? '';
  const into = name ? tx.world.all('event_group').find((g) => (g.parent_id || '') === parent && !isTheme(g) && g.name.toLowerCase() === name.toLowerCase())?.id ?? insertChapter(tx, { name, parent }) : null;
  const id = insertEventIn(tx, into ? { ...e, groups: [into, ...(e.groups ?? [])] } : e);
  if (e.presentation) tx.patch('event', id, { presentation: e.presentation });
  return id;
}
const chaptersThere = (world: World, e: NewEvent): void => { for (const g of [...(e.groups ?? []), ...(e.newChapter?.parent ? [e.newChapter.parent] : [])]) if (!world.get('event_group', g)) throw new Error('That chapter no longer exists.'); };

/** Create an event; `groups` puts it in those chapters in the same step. */
export function createEvent(world: World, e: NewEvent): CommandResult<string> {
  chaptersThere(world, e);
  return run(world, `Create event "${e.name}"${e.newChapter ? ` in the chapter "${e.newChapter.name.trim()}"` : ''}`, (tx) => { const id = insertNewEvent(tx, e); putMade(tx, [id], [e.place]); return id; });
}

/** (D686) Several at once, as one step: lines pasted where one is typed. */
export function createEvents(world: World, list: readonly NewEvent[]): CommandResult<string[]> {
  if (!list.length) throw new Error('There are no events to add.');
  for (const e of list) chaptersThere(world, e);
  return run(world, list.length === 1 ? `Create event "${list[0].name}"` : `Create ${list.length} events`, (tx) => { const ids = list.map((e) => insertNewEvent(tx, e)); putMade(tx, ids, list.map((e) => e.place)); return ids; });
}

/** What a change changes, in a word, where it is one thing ("dates"): for the step's name (D680). */
function partChanged(patch: object, words: Record<string, string>): string | null {
  const said = new Set(Object.keys(patch).map((k) => words[k] ?? ''));
  return said.size === 1 ? [...said][0] || null : null;
}

/** (D690) Several events given one type, in one step. */
export function setEventTypes(world: World, ids: readonly string[], type: string): CommandResult {
  const evs = ids.map((id) => world.get('event', id)).filter((e): e is EventRow => !!e && !isBaseEvent(e.id));
  if (!evs.length) throw new Error('Choose an event first.');
  if (evs.length === 1) return updateEvent(world, evs[0].id, { type_id: type });
  return run(world, `${evs.length} events: ${world.get('event_type', type)?.name ?? 'Event'}`, (tx) => { for (const e of evs) if (e.type_id !== type) tx.patch('event', e.id, { type_id: type }); });
}

export function updateEvent(world: World, id: string, patch: Partial<EventInput> & { variant_group?: string | null; variant_active?: number }): CommandResult {
  if (isBaseEvent(id) && (patch.start || patch.end)) throw new Error('The starting map has no date.');
  const was = world.get('event', id), part = partChanged(patch, { description: 'notes', start: 'dates', end: 'dates', precision: 'dates', type_id: 'type' });
  // (D689) Its date given, or taken away: only from one that nothing is drawn in, at a date.
  const none = !!was && undated(was), away = !!patch.start && isNoDate(patch.start), given = none && !!patch.start && !away;
  if (none && !given && patch.end) throw new Error(`"${was.name}" has no date yet: give it its start first.`);
  if (away) {
    if (world.rows('effect').some((f) => f.event_id === id)) throw new Error(`"${was?.name}" has changes drawn in it: they need its date.`);
    patch = { ...patch, end: null, precision: 'day' };
  }
  return run(world, patch.name !== undefined && patch.name !== was?.name ? `Rename the event to "${patch.name}"` : given ? `Give "${was.name}" its date` : away ? `Take the date of "${was?.name}" away` : `Change the ${part ? `${part} of` : 'event'} "${was?.name ?? ''}"`, (tx) => {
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
    if (away) periodsLetGo(tx, new Set([id]));
    // (Given a date while another timeline is viewed: it belongs where that date is, as one made there.)
    if (given && ev.branch_id === world.branch) next.branch_id = branchAt(world, world.branch, patch.start!);
    if (patch.start || patch.end !== undefined) keepingPlaces(tx, [id], () => tx.update('event', next)); else tx.update('event', next);
  });
}

/**
 * Events moved together by an amount of the map's calendar (the table of events' Shift dates, D242): each keeps its
 * length, and its changes recorded at dates of their own go with it. One undo step.
 */
export function shiftEvents(world: World, ids: string[], unit: 'day' | 'month' | 'year', n: number, cal?: Calendar): CommandResult {
  const some = ids.map((id) => world.get('event', id)).filter((e): e is EventRow => !!e && !isBaseEvent(e.id)), evs = some.filter((e) => !undated(e));
  if (!some.length) throw new Error('Choose the events to move first.');
  if (!evs.length) throw new Error(`${some.length === 1 ? `"${some[0].name}" has` : 'They have'} no date yet to move ${some.length === 1 ? 'it' : 'them'} from.`);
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
    keepingPlaces(tx, rows.map((x) => x.e.id), () => {
      for (const { r, e } of rows) {
        const [sd, sm] = toStore(r.start);
        const end = r.end ? toStore(r.end) : null;
        tx.update('event', { ...e, start_day: sd, start_ms: sm, end_day: end ? end[0] : null, end_ms: end ? end[1] : null });
      }
    });
    for (const ef of dated) {
      const [d, ms] = toStore(carried.get(ef.event_id)!(fromStore(ef.at_day!, ef.at_ms ?? 0)));
      tx.update('effect', { ...ef, at_day: d, at_ms: ms });
    }
  });
}

/** (D677) Whether changes can be given other dates apart from their event: each has one of its own, and is no step of a border's shifts. */
export const datedApart = (world: World, ids: string[]): boolean => ids.length > 0 && ids.every((id) => {
  const f = world.get('effect', id), i = parseJSON<{ op?: string; shifts?: unknown }>(f?.intent ?? '', {});
  return !!f && f.at_day !== null && i.op !== 'shift' && !i.shifts;
});
/** (D677) Changes with dates of their own (made without an event, or at a moment within a long one) moved in time as `by` says, their events left where they are. One undo step. */
export function redateChanges(world: World, ids: string[], by: (t: Instant) => Instant, label: string): CommandResult {
  if (!datedApart(world, ids)) throw new Error('These changes have no date of their own: move their event.');
  const rows = ids.map((id) => world.get('effect', id)!).map((f) => ({ f, at: toStore(by(fromStore(f.at_day!, f.at_ms ?? 0))) }));
  for (const { f, at } of rows) recordable(world, f.event_id, at);
  return run(world, label, (tx) => { for (const { f, at } of rows) tx.patch('effect', f.id, { at_day: at[0], at_ms: at[1] }); });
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
    // (The first of a name, where chapters inside others share it.)
    const groups = new Map([...chapterTree(tx.world)].reverse().map((n) => [n.row.name.toLowerCase(), n.id]));
    const ids: string[] = [];
    for (const e of list) {
      const id = insertEventIn(tx, { name: e.name, start: e.start, end: e.end, precision: e.precision, type_id: (e.type && types.get(e.type.toLowerCase())) || undefined, groups: e.groups?.length ? [] : undefined });
      for (const name of e.groups ?? []) {
        let g = groups.get(name.toLowerCase());
        if (!g) groups.set(name.toLowerCase(), (g = insertChapter(tx, { name })));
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
    periodsLetGo(tx, set);
    for (const ef of world.all('effect')) if (set.has(ef.event_id)) tx.remove('effect', ef.id);
    keepingPlaces(tx, set, () => {
      partsLetGo(tx, set);
      for (const m of world.all('event_group_member')) if (set.has(m.event_id)) tx.remove('event_group_member', m.id);
      for (const id of set) tx.remove('event', id);
    });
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
    periodsLetGo(tx, events);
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
  if (undated(ev)) throw new Error(`"${ev.name}" has no date yet: give it one first, then draw into it.`);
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
    tx.insert('entity_group', { id, name: name.trim(), color: GROUP_COLORS[n % GROUP_COLORS.length], sort_order: n, created_seq: world.nextSeq('entity_group'), style: '{}', parent_id: '', notes: '' });
    for (const m of members) if (world.get('entity', m)) tx.patch('entity', m, { group_id: id });
    return id;
  });
}

export function renameEntityGroup(world: World, id: string, name: string): CommandResult {
  if (!world.get('entity_group', id)) throw new Error('That group no longer exists.');
  if (!name.trim()) throw new Error('Give the group a name.');
  return run(world, 'Rename group', (tx) => tx.patch('entity_group', id, { name: name.trim() }));
}

/** Delete a group; what was in it stays, one up. */
export function deleteEntityGroup(world: World, id: string): CommandResult {
  const g = world.get('entity_group', id);
  if (!g) throw new Error('That group no longer exists.');
  return run(world, `Delete group "${g.name}"`, (tx) => {
    // (D7009: into the group it was in, or into none.)
    const up = g.parent_id && g.parent_id !== id && world.get('entity_group', g.parent_id) ? g.parent_id : '';
    for (const e of world.all('entity')) if (e.group_id === id) tx.patch('entity', e.id, { group_id: up });
    for (const f of world.all('feature')) if (f.group_id === id) tx.patch('feature', f.id, { group_id: up });
    for (const x of world.all('entity_group')) if (x.parent_id === id) tx.patch('entity_group', x.id, { parent_id: up });
    for (const m of world.all('meta')) if (m.key.startsWith('look:') && m.value.includes(id)) { const { group, ...l } = JSON.parse(m.value) as { group?: string }; if (group === id) tx.update('meta', { key: m.key, value: JSON.stringify({ ...l, ...(up ? { group: up } : {}) }) }); }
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
  return run(world, `Create the variant "${name}"`, (tx) => {
    const ev = world.get('event', eventId);
    if (!ev || isBaseEvent(ev.id)) throw new Error('Choose an event first.');
    const group = ev.variant_group ?? newId('alt');
    if (!ev.variant_group) tx.patch('event', ev.id, { variant_group: group, variant_active: 0 });
    for (const other of world.all('event')) if (other.variant_group === group && other.id !== ev.id) tx.patch('event', other.id, { variant_active: 0 });
    if (ev.variant_group) tx.patch('event', ev.id, { variant_active: 0 });
    const id = newId('evt');
    tx.insert('event', { ...ev, id, name, variant_group: group, variant_active: 1, created_seq: world.nextSeq('event') });
    for (const ef of world.all('effect').filter((f) => f.event_id === ev.id)) tx.insert('effect', { ...ef, id: newId('eff'), event_id: id });
    // The alternative belongs to the same chapters as the original.
    for (const m of world.all('event_group_member').filter((g) => g.event_id === ev.id)) insertMember(tx, m.group_id, id, m.home);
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

// ---------------------------------------------------------------- chapters (event groups)
// Events belong to the project; the user keeps them in chapters (a reign, a war, a world of their own; event groups,
// D8, until D673) and chooses which the timeline shows. An event can be in several: one is its home. A chapter can hold
// chapters; a theme is a label across them. What is only read from them: domain/chapters.ts.

export const GROUP_COLORS = ['#4f9bd9', '#e0a458', '#7bc47f', '#d1495b', '#a77dc2', '#5fb7b0', '#c9b458', '#e07a9a'];

function insertMember(tx: Tx, groupId: string, eventId: string, home = 0): void {
  const id = `${groupId}|${eventId}`, was = tx.world.get('event_group_member', id);
  if (!was) tx.insert('event_group_member', { id, group_id: groupId, event_id: eventId, home });
  else if (home && !was.home) tx.patch('event_group_member', id, { home });
}

/** Whether a chapter of that name is there already, beside where one would be (inside the same one, or on top). */
function nameTaken(world: World, name: string, parent: string, but = ''): void {
  if (world.all('event_group').some((g) => g.id !== but && (g.parent_id || '') === parent && g.name.toLowerCase() === name.toLowerCase())) throw new Error(`There is already a chapter called "${name}"${parent ? ' there' : ''}.`);
}
function insertChapter(tx: Tx, c: { name: string; color?: string; parent?: string; theme?: boolean }): string {
  const id = newId('grp'), all = tx.world.all('event_group'), parent = c.theme ? '' : c.parent ?? '';
  // After the last (D209): with some taken away, their count could tie with one still there.
  const last = all.reduce((m, g) => Math.max(m, g.sort_order), -1);
  tx.insert('event_group', { id, name: c.name, color: c.color ?? GROUP_COLORS[all.length % GROUP_COLORS.length], sort_order: last + 1, created_seq: tx.world.nextSeq('event_group'), parent_id: parent, kind: c.theme ? 'theme' : '', settings: '{}' });
  return id;
}

/** A new chapter, inside another where one is given (D673), or a theme. */
export function createEventGroup(world: World, name: string, color?: string, more: { parent?: string; theme?: boolean } = {}): CommandResult<string> {
  const n = name.trim(), parent = more.theme ? '' : more.parent ?? '';
  if (!n) throw new Error(more.theme ? 'Give the theme a name.' : 'Give the chapter a name.');
  if (parent && (!world.get('event_group', parent) || isTheme(world.get('event_group', parent)))) throw new Error('That chapter no longer exists.');
  nameTaken(world, n, parent);
  return run(world, `New ${more.theme ? 'theme' : 'chapter'} "${n}"`, (tx) => insertChapter(tx, { name: n, color, parent, theme: more.theme }));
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
/**
 * (D518, scale-2) An event drawn on its own, never inside a longer event that only holds it by its dates (on the
 * timeline's tracks, in the Outline and on the story line); `false`: inside again.
 */
export function setEventApart(world: World, id: string, apart: boolean): CommandResult {
  const e = world.get('event', id);
  if (!e) throw new Error('That event no longer exists.');
  const p = parseJSON<Record<string, unknown>>(e.presentation, {}) ?? {};
  // (D689: nor part of one by choice.)
  if (apart) { p.apart = true; delete p.partOf; } else delete p.apart;
  return run(world, apart ? `"${e.name}" on its own` : `"${e.name}" inside longer events again`, (tx) => tx.patch('event', id, { presentation: JSON.stringify(p) }));
}

/** (D518) Whether an event is drawn on its own, never inside a longer one (see setEventApart). */
export function eventApart(presentation: string | null | undefined): boolean {
  return placeOf(presentation).apart === true;
}

/**
 * (D604, scale-2) The event groups whose events are never drawn inside one another by their dates alone (on the
 * timeline's tracks, in the Outline's chapters and on the story line). Stored in meta 'groups_apart' (a list of ids).
 */
export function groupsApart(world: World): Set<string> {
  const ids = parseJSON<unknown>(world.get('meta', 'groups_apart')?.value ?? '[]', []);
  return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string' && !!world.get('event_group', x)) : []);
}

/** (D604, scale-2) A group's events kept apart from one another (`true`), or drawn inside longer ones again. */
export function setGroupApart(world: World, groupId: string, apart: boolean): CommandResult {
  const g = world.get('event_group', groupId);
  if (!g) throw new Error('That chapter no longer exists.');
  const ids = groupsApart(world);
  if (apart) ids.add(groupId); else ids.delete(groupId);
  const value = JSON.stringify([...ids]);
  return run(world, apart ? `"${g.name}": events never inside one another` : `"${g.name}": events inside longer ones again`, (tx) => {
    if (world.get('meta', 'groups_apart')) tx.update('meta', { key: 'groups_apart', value }); else tx.insert('meta', { key: 'groups_apart', value });
  });
}

export function setEventLook(world: World, id: string, look: string | null): CommandResult {
  const e = world.get('event', id);
  if (!e) throw new Error('That event no longer exists.');
  const l = look === null ? null : TRANSITION_LOOKS.find((x) => x.id === look);
  if (look !== null && !l) throw new Error('There is no look of that name.');
  const p = parseJSON<Record<string, unknown>>(e.presentation, {}) ?? {};
  // (D7003: `lookSet`, what is set by hand over it; none of it left by a look given whole.)
  delete p.lookSet;
  delete p.wears;
  if (!l) delete p.look; else { p.look = l.id; p.lookSet = {}; }
  return run(world, l ? `"${e.name}" looks ${l.name}` : `"${e.name}" looks as the shot does`, (tx) => tx.patch('event', id, { presentation: JSON.stringify(p) }));
}

/** A chapter's name, colour, years, summary, cover; or made a theme (`theme`), or a chapter again. Undefined: as it was; null: not set. */
export interface ChapterPatch {
  name?: string; color?: string; theme?: boolean;
  from?: Instant | null; to?: Instant | null; summary?: string | null; cover?: ChapterSettings['cover'] | null;
}
export function updateEventGroup(world: World, id: string, patch: ChapterPatch): CommandResult {
  const g = world.get('event_group', id);
  if (!g) throw new Error('That chapter no longer exists.');
  const name = patch.name?.trim(), was = isTheme(g), theme = patch.theme ?? was;
  if (patch.name !== undefined && !name) throw new Error(was ? 'Give the theme a name.' : 'Give the chapter a name.');
  if (name) nameTaken(world, name, theme ? '' : g.parent_id || '', id);
  const next: ChapterSettings = { ...chapterSettings(g) };
  if (patch.from !== undefined) { if (patch.from) next.from = toStore(patch.from); else delete next.from; }
  if (patch.to !== undefined) { if (patch.to) next.to = toStore(patch.to); else delete next.to; }
  if (next.from && next.to && compare(fromStore(...next.to), fromStore(...next.from)) < 0) throw new Error('A chapter cannot end before it starts.');
  if (patch.summary !== undefined) { if (patch.summary?.trim()) next.summary = patch.summary; else delete next.summary; }
  if (patch.cover !== undefined) { if (patch.cover) next.cover = patch.cover; else delete next.cover; }
  const word = was ? 'theme' : 'chapter', settings = JSON.stringify(next), part = partChanged(patch, { color: 'colour', from: 'years', to: 'years', summary: 'text', cover: 'cover' });
  const label = name && name !== g.name ? `Rename the ${word} "${g.name}" to "${name}"` : theme !== was ? `"${g.name}" ${theme ? 'as a theme' : 'as a chapter'}` : `Change the ${part ? `${part} of` : word} "${g.name}"`;
  return run(world, label, (tx) => {
    // (A theme holds no chapters and is in none: those inside it take its place.)
    if (theme && !was) for (const x of world.all('event_group')) if (x.parent_id === id) tx.patch('event_group', x.id, { parent_id: g.parent_id });
    tx.patch('event_group', id, { ...(name ? { name } : {}), ...(patch.color ? { color: patch.color } : {}), ...(theme !== was ? { kind: theme ? 'theme' : '', parent_id: '' } : {}), ...(settings !== (g.settings || '{}') ? { settings } : {}) });
  });
}

/** Put the chapters in this order (D209: the timeline's tracks, top to bottom); those not named keep their places after. */
export function orderEventGroups(world: World, ids: string[]): CommandResult {
  const all = chapterTree(world).map((n) => n.id);
  const order = [...ids.filter((id) => all.includes(id)), ...all.filter((id) => !ids.includes(id))];
  return run(world, 'Reorder chapters', (tx) => { order.forEach((id, i) => { if (world.get('event_group', id)!.sort_order !== i) tx.patch('event_group', id, { sort_order: i }); }); });
}

/** (D673) A chapter put inside another (`parent`; '' for the top), before one that is there already or after them all. */
export function moveChapter(world: World, id: string, parent: string, before: string | null = null): CommandResult {
  const g = world.get('event_group', id), p = parent ? world.get('event_group', parent) : null;
  if (!g || (parent && !p)) throw new Error('That chapter no longer exists.');
  if (parent && (isTheme(g) || isTheme(p))) throw new Error('A theme goes across the chapters: it is inside none and holds none.');
  if (parent && chapterWithin(world, id).has(parent)) throw new Error('A chapter cannot go inside itself.');
  if ((g.parent_id || '') !== parent) nameTaken(world, g.name, parent, id);
  // (With all inside it, so that the kept order is always the one seen.)
  const all = chapterTree(world).map((n) => n.id), its = all.filter((x) => chapterWithin(world, id).has(x)), order = all.filter((x) => !its.includes(x)), at = before ? order.indexOf(before) : -1;
  order.splice(at < 0 ? order.length : at, 0, ...its);
  return run(world, parent ? `"${g.name}" into "${p!.name}"` : g.parent_id ? `"${g.name}" out of "${world.get('event_group', g.parent_id)?.name ?? 'its chapter'}"` : `Move the ${isTheme(g) ? 'theme' : 'chapter'} "${g.name}"`, (tx) => {
    if ((g.parent_id || '') !== parent) tx.patch('event_group', id, { parent_id: parent });
    order.forEach((x, i) => { if (world.get('event_group', x)!.sort_order !== i) tx.patch('event_group', x, { sort_order: i }); });
  });
}

/** Move an event from one chapter to another (D209: dragged onto another track); `to` null: into none but those it has besides. */
export function moveEventToGroup(world: World, eventId: string, from: string | null, to: string | null): CommandResult {
  const ev = world.get('event', eventId);
  if (!ev || isBaseEvent(ev.id)) throw new Error('Choose an event first.');
  if (to && !world.get('event_group', to)) throw new Error('That chapter no longer exists.');
  const now = groupsOfEvent(world, eventId), home = homeChapter(world, eventId);
  const next = [...new Set([...(to ? [to] : []), ...now.filter((g) => g !== from)])];
  const name = to ? `"${world.get('event_group', to)!.name}"` : 'no chapter';
  return run(world, `"${ev.name}" to ${name}`, (tx) => withItsParts(tx, eventId, () => {
    for (const m of world.all('event_group_member').filter((x) => x.event_id === eventId)) if (!next.includes(m.group_id)) tx.remove('event_group_member', m.id);
    for (const g of next) insertMember(tx, g, eventId);
    // (Its home moves with it; where it is in several, the one it went to is said to be its home.)
    if (to && home === from && !isTheme(world.get('event_group', to))) sayHome(tx, eventId, to);
  }));
}

/** The chapter said to be an event's home, where it is in more than one (else the only one is). `mine`: its rows, where they are known. */
function sayHome(tx: Tx, eventId: string, chapter: string, mine = tx.world.all('event_group_member').filter((m) => m.event_id === eventId)): void {
  const in_ = mine.filter((m) => !isTheme(tx.world.get('event_group', m.group_id)));
  for (const m of in_) { const home = in_.length > 1 && m.group_id === chapter ? 1 : 0; if ((m.home ? 1 : 0) !== home) tx.patch('event_group_member', m.id, { home }); }
}

/**
 * (D673) Events given a home chapter: out of the one that was, into this one (null: they wait, unsorted). The chapters
 * they only show in, and their themes, stay. One undo step.
 */
export function moveToChapter(world: World, eventIds: string[], chapter: string | null): CommandResult {
  const c = chapter ? world.get('event_group', chapter) : null, ids = eventIds.filter((id) => !isBaseEvent(id) && world.get('event', id));
  if (chapter && !c) throw new Error('That chapter no longer exists.');
  if (!ids.length) throw new Error('Choose an event first.');
  if (c && isTheme(c)) return addEventsToGroup(world, ids, c.id);
  const what = ids.length === 1 ? `"${world.get('event', ids[0])!.name}"` : `${ids.length} events`;
  // (D689: what is part of them by choice goes with them.)
  return run(world, c ? `${what} to "${c.name}"` : `${what} out of ${ids.length === 1 ? 'its chapter' : 'their chapters'}`, (tx) => { const all = partsBy(world, ids); keepingPlaces(tx, all, () => homeTo(tx, all, chapter)); });
}
/** The same, within a change being made. */
export function homeTo(tx: Tx, ids: readonly string[], chapter: string | null): void {
  const world = tx.world, homes = new Map(ids.map((id) => [id, homeChapter(world, id)])), rows = memberRows(world, new Set(ids));
  for (const id of ids) {
    const home = homes.get(id), mine = (rows.get(id) ?? []).filter((m) => !isTheme(world.get('event_group', m.group_id)));
    // (Out of its chapter: out of all it is in, else the next would be its home unasked.)
    const out = chapter ? mine.filter((m) => m.group_id === home && home !== chapter) : mine;
    for (const m of out) tx.remove('event_group_member', m.id);
    if (!chapter) continue;
    insertMember(tx, chapter, id);
    sayHome(tx, id, chapter, [...mine.filter((m) => !out.includes(m) && m.group_id !== chapter), world.get('event_group_member', `${chapter}|${id}`)!]);
  }
}
/** Some events' rows in chapters and themes, by event. */
function memberRows(world: World, ids: ReadonlySet<string>): Map<string, EventGroupMemberRow[]> {
  const out = new Map<string, EventGroupMemberRow[]>();
  for (const m of world.rows('event_group_member')) if (ids.has(m.event_id)) { const l = out.get(m.event_id); if (l) l.push(m); else out.set(m.event_id, [m]); }
  return out;
}

/** Delete a chapter. Its events stay, and the chapters inside it: they go up into the one it was in, if it was in one. */
export function deleteEventGroup(world: World, id: string): CommandResult {
  const g = world.get('event_group', id);
  if (!g) throw new Error('That chapter no longer exists.');
  const up = chapterNode(world, id)?.parent ?? '';
  return run(world, `Delete the ${isTheme(g) ? 'theme' : 'chapter'} "${g.name}"`, (tx) => {
    const mine = world.all('event_group_member').filter((x) => x.group_id === id), rows = memberRows(world, new Set(mine.map((m) => m.event_id)));
    const homes = new Set(mine.filter((m) => homeChapter(world, m.event_id) === id).map((m) => m.event_id));
    for (const m of mine) {
      tx.remove('event_group_member', m.id);
      if (!up || isTheme(g)) continue;
      insertMember(tx, up, m.event_id);
      if (homes.has(m.event_id)) sayHome(tx, m.event_id, up, [...rows.get(m.event_id)!.filter((x) => x.group_id !== id && x.group_id !== up), world.get('event_group_member', `${up}|${m.event_id}`)!]);
    }
    for (const x of world.all('event_group')) if (x.parent_id === id) tx.patch('event_group', x.id, { parent_id: up });
    tx.remove('event_group', id);
  });
}

/** Put an event in exactly these chapters and themes (taking it out of any others); its home stays while it is among them. */
export function setEventGroups(world: World, eventId: string, groupIds: string[]): CommandResult {
  const ev = world.get('event', eventId);
  if (!ev || isBaseEvent(ev.id)) throw new Error('Choose an event first.');
  for (const g of groupIds) if (!world.get('event_group', g)) throw new Error('That chapter no longer exists.');
  const want = new Set(groupIds), home = homeChapter(world, eventId);
  return run(world, `Change the chapters of "${ev.name}"`, (tx) => withItsParts(tx, eventId, () => {
    for (const m of world.all('event_group_member').filter((x) => x.event_id === eventId)) if (!want.has(m.group_id)) tx.remove('event_group_member', m.id);
    for (const g of want) insertMember(tx, g, eventId);
    if (home && want.has(home) && homeChapter(world, eventId) !== home) sayHome(tx, eventId, home);
  }));
}

/** Add many events to one chapter or theme (one undo step); events already in it are left as they are, and a home stays a home. */
export function addEventsToGroup(world: World, eventIds: string[], groupId: string): CommandResult {
  const g = world.get('event_group', groupId);
  if (!g) throw new Error('That chapter no longer exists.');
  return run(world, `Add to "${g.name}"`, (tx) => {
    const place = new Map(chapterTree(world).map((n, i) => [n.id, i])), ids = eventIds.filter((id) => !isBaseEvent(id) && world.get('event', id)), homes = new Map(ids.map((id) => [id, homeChapter(world, id)]));
    for (const id of ids) {
      const home = homes.get(id);
      insertMember(tx, groupId, id);
      // (Shown in one that comes before its home: its home is said, so that it stays.)
      if (home && !isTheme(g) && place.get(groupId)! < place.get(home)!) tx.patch('event_group_member', `${home}|${id}`, { home: 1 });
    }
  });
}

/** (D690) Many events taken out of one chapter or theme, in one step: the others they are in stay. */
export function takeFromGroup(world: World, eventIds: readonly string[], groupId: string): CommandResult {
  const g = world.get('event_group', groupId), these = new Set(eventIds), rows = world.rows('event_group_member').filter((m) => m.group_id === groupId && these.has(m.event_id));
  if (!g) throw new Error('That chapter no longer exists.');
  if (!rows.length) throw new Error(`None of them is in "${g.name}".`);
  return run(world, `${rows.length === 1 ? `"${world.get('event', rows[0].event_id)?.name}"` : `${rows.length} events`} out of "${g.name}"`, (tx) => {
    for (const m of rows) withItsParts(tx, m.event_id, () => { if (world.get('event_group_member', m.id)) tx.remove('event_group_member', m.id); });
  });
}

/** The chapters and themes an event is in, in their order. */
export const groupsOfEvent = (world: World, eventId: string): string[] => chaptersOfEvent(world, eventId);

/**
 * Whether an event is shown under a choice of chapters: null shows every event; otherwise the event shows if it is in
 * one of them, or if it is in no chapter and 'ungrouped' is chosen.
 */
export function eventShown(world: World, eventId: string, filter: ReadonlySet<string> | null): boolean {
  if (!filter) return true;
  return chaptersOfEvent(world, eventId).some((g) => filter.has(g)) || (filter.has(UNGROUPED) && !homeChapter(world, eventId));
}
export const UNGROUPED = UNSORTED;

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

/** The locked countries whose land edits left out since this was last asked (their names, by id). */
let lockedLeftOut = new Map<string, string>();
export function takeLockedSkipped(): string[] {
  const out = [...lockedLeftOut.values()];
  lockedLeftOut = new Map();
  return out;
}
/** The same, by id, without taking them (D499: the note names each by the name it has at the date). */
export function lockedSkippedIds(): string[] { return [...lockedLeftOut.keys()]; }

/** (D670) A locked country's land left as it was, to be named as the others are. */
export function leaveLocked(world: World, id: string): void { lockedLeftOut.set(id, world.get('entity', id)!.name); }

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
      lockedLeftOut.set(held, world.get('entity', held)!.name);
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

export function insertAssignEffect(tx: Tx, o: { eventId: string; spaceId: string; layerId: string; faces: number[]; value: string | null; at?: Instant | null; transition?: TransitionSpec | null; intent?: unknown }): string {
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

const NO_AREA = 'This outline encloses no area (it may be too thin at this zoom level). Draw it a little wider.';

/** The parcels an outline goes round, once it is cut into the map (null: it holds none). */
export function facesInside(arr: ReturnType<World['arrangement']>, path: PathStep[]): Set<number> | null {
  // A simple outline paints what lies on its left (so shapes larger than a hemisphere work).
  // Check that against the area the outline encloses, computed independently from its points: if
  // they differ, the outline crosses, folds back or overlaps itself, and it paints every area it
  // goes around instead (DECISIONS D23), exactly as drawn.
  const inside = arr.facesLeftOf(path), enclosed = arr.pathLeftArea(path), full = 4 * Math.PI;
  // A simple loop encloses exactly its left side; only other outlines need the area comparison
  // (which on a large map costs more than the rest of the edit).
  if (enclosed > 1e-15 && enclosed < full - 1e-15 && arr.isSimpleCycle(path) && arr.separatesFaces(path)) return inside;
  const area = (faces: Iterable<number>) => { let a = 0; for (const f of leafDescendants(arr, faces)) a += arr.faceArea(f); return a; };
  if (enclosed >= 1e-15 && enclosed <= full - 1e-15 && Math.abs(area(inside) - enclosed) <= 1e-9 + 1e-6 * enclosed) return inside;
  const wound = arr.facesWoundBy(path);
  return area(wound) < 1e-15 ? null : wound;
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
  const paths = tx.kernel(p.spaceId, (arr) => arr.insertPaths(rings, { closed: true, snap: p.snap, dropTooSmall: true }));
  for (const path of paths) {
    const inside = facesInside(world.arrangement(p.spaceId), path);
    // (D482, after the star maps' D460) One loop of a stroke that crossed itself may hold nothing: it is left out.
    if (!inside) { if (paths.length === 1) throw new Error(NO_AREA); continue; }
    for (const f of inside) insideAll.add(f);
  }
  if (insideAll.size === 0) throw new Error(NO_AREA);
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
  /** (D9022) For a country annexed whole: what the annexation was worked out from (given back too). */
  basis?: string;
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
  // (D9022) A drawn or filled change, or a country annexed whole: what it held goes step by step, the annexation takes the last of it.
  if (!ef || !ev || (ef.kind !== 'assign' && ef.kind !== 'annex') || !ef.space_id || !ef.layer_id) throw new Error('Choose a change of territory to generate border shifts for.');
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
    const basis = made ? made.basis : ef.basis_hash;
    const kept: BorderShifts = { from: toStore(start), until, every: { n, unit: o.every.unit }, pushBack, roughness, seed, steps: steps.length, transition: made ? made.transition : ef.transition, ...(basis ? { basis } : {}) };
    tx.patch('effect', ef.id, { at_day: until[0], at_ms: until[1], transition: '', intent: JSON.stringify({ ...rest, shifts: kept }) });
    // (An annexation is held to what its country has just before it: by then only the last of its land.)
    if (ef.kind === 'annex') tx.patch('effect', ef.id, { basis_hash: hashFaces(engine.basisFor(world.get('effect', ef.id)!, (intent as unknown as AnnexIntent).from)) });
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
    tx.patch('effect', effectId, { at_day: made.from[0], at_ms: made.from[1], transition: made.transition ?? '', intent: JSON.stringify(rest), ...(made.basis ? { basis_hash: made.basis } : {}) });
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
  if (!e) throw new Error('That person no longer exists.');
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
      tx.insert('entity_group', { id: group, name: 'Today\'s cities', color: GROUP_COLORS[n % GROUP_COLORS.length], sort_order: n, created_seq: tx.world.nextSeq('entity_group'), style: '{}', parent_id: '', notes: '' });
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
 * same event, replaces that change. `label` names them for the undo list. `each` (D3054): what each becomes, its
 * standing in it, in place of all given to one; `said`: the step's whole name.
 */
export function holdStars(world: World, o: { spaceId: string; stars: number[]; entity: string; mode: EditMode; label?: string; each?: ReadonlyMap<number, Held>; said?: string }): CommandResult<number> {
  const space = world.get('map_space', o.spaceId);
  if (!space || space.kind !== 'space') throw new Error('Stars are held on star maps.');
  const e = o.entity ? world.get('entity', o.entity) : null;
  if (o.entity && !e) throw new Error('That country or faction no longer exists.');
  const stars = [...new Set(o.stars.filter((x) => Number.isInteger(x) && x >= 0))];
  if (!stars.length) throw new Error('Choose at least one star.');
  const what = o.label ?? (stars.length === 1 ? 'a star' : `${stars.length} stars`);
  return run(world, o.said ?? (e ? `Give ${what} to ${e.name}` : `${what[0].toUpperCase()}${what.slice(1)} held by nobody`), (tx) => {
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
      const own = o.each?.get(star), intent: SystemIntent = { op: 'system', star, ...(own ? asKept(own) : { entity: o.entity }) };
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

/** (D3058) Whose something drawn by hand is; of a treaty line the two it is between. */
const groundWho = (ef: EffectRow): string[] => { const { entity, line } = parseJSON<Partial<GroundIntent> | null>(ef.intent, null) ?? {}; return line ? [line.a, line.b] : entity ? [entity] : []; };
/**
 * (D3058) What is drawn by hand on a galaxy's 2D map, there from a date on (space/galaxy-map-hand.ts): ground for a country
 * or faction (`entity`), a place kept clear of all (`clear`), or, with neither, what was drawn there taken away; or a treaty
 * line. One undo step. What touches the last thing drawn at the same moment, in the same event, and is of the same,
 * becomes a part of that; whole sectors, and what is taken away, also where they do not touch it.
 */
export function drawGround(world: World, o: { spaceId: string; mode: EditMode; entity?: string; clear?: boolean; parts?: GroundPart[]; line?: { a: string; b: string; points: number[] } }): CommandResult<string> {
  const space = world.get('map_space', o.spaceId), called = (id: string): string => { const e = world.get('entity', id); if (!e) throw new Error('That country or faction no longer exists.'); return e.name; };
  if (!space || space.kind !== 'space') throw new Error('Ground is drawn by hand on the map of a galaxy.');
  const who = o.entity ? called(o.entity) : '', id = newId('gnd'), intent = groundOf({ op: 'ground', id, ...(o.line ? { line: o.line } : { entity: o.entity, clear: o.clear, parts: o.parts }) });
  if (!intent) throw new Error(o.line ? 'A treaty line has two points at the least, and two powers it is between.' : 'There is nothing drawn yet.');
  const what = intent.line ? `A treaty line between ${called(intent.line.a)} and ${called(intent.line.b)}` : who ? `Ground for ${who}` : intent.clear ? 'A place kept clear' : 'Take away ground drawn by hand';
  return run(world, what, (tx) => {
    if (o.mode.kind === 'new' && !tx.world.get('event', o.mode.eventId)) throw new Error('That event no longer exists.');
    const eventId = eventForMode(tx, o.mode), t: Instant | null = o.mode.kind === 'new' ? o.mode.at ?? null : o.mode.t, at = t && t.day !== -Infinity ? toStore(t) : null;
    recordable(tx.world, eventId, at);
    const drawn = groundRows(tx.world, o.spaceId), last = drawn.filter(({ ef }) => ef.event_id === eventId && ef.at_day === (at ? at[0] : null) && ef.at_ms === (at ? at[1] : null)).sort((a, b) => a.ef.ordinal - b.ef.ordinal).pop(), was = last?.ground;
    if (was?.parts && intent.parts && was.entity === intent.entity && was.clear === intent.clear && !drawn.some(({ ground }) => ground.end && ground.id === was.id)) {
      const had = was.parts, free = !intent.entity && !intent.clear;
      if (free || intent.parts.every((q) => ('cells' in q ? had.some((h) => 'cells' in h) : touches(q, had)))) { tx.patch('effect', last!.ef.id, { intent: JSON.stringify({ ...was, parts: joined([...had, ...intent.parts]) }) }); return was.id; }
    }
    tx.insert('effect', { id: newId('eff'), event_id: eventId, ordinal: nextOrdinal(tx.world, eventId), kind: 'ground', space_id: o.spaceId, layer_id: null, at_day: at ? at[0] : null, at_ms: at ? at[1] : null, transition: '', intent: JSON.stringify(intent), resolution: JSON.stringify({ set: [] }), basis_hash: '' });
    return id;
  });
}
/** Sectors of one grid as one piece, each once. */
function joined(parts: GroundPart[]): GroundPart[] {
  const out: GroundPart[] = [], grids = new Map<string, { cells: number[]; had: Set<string> }>();
  for (const q of parts) { if (!('cells' in q)) { out.push(q); continue; } const key = gridKey(q.of); let g = grids.get(key); if (!g) { grids.set(key, g = { cells: [], had: new Set() }); out.push({ cells: g.cells, of: q.of }); } for (let k = 0; k < q.cells.length; k += 2) { const c = `${q.cells[k]},${q.cells[k + 1]}`; if (!g.had.has(c)) { g.had.add(c); g.cells.push(q.cells[k], q.cells[k + 1]); } } }
  return out;
}
/** All that was ever drawn by hand on a galaxy's map, with its ends. */
const groundRows = (world: World, spaceId: string): Array<{ ef: EffectRow; ground: GroundIntent }> => world.all('effect').flatMap((ef) => { const ground = ef.kind === 'ground' && ef.space_id === spaceId ? groundOf(parseJSON<unknown>(ef.intent, null)) : null; return ground ? [{ ef, ground }] : []; });
const groundRow = (world: World, spaceId: string, id: string): { ef: EffectRow; ground: GroundIntent } => { const q = groundRows(world, spaceId).find(({ ground }) => ground.id === id && !ground.end); if (!q) throw new Error('That is no longer on the map.'); return q; };
/** (D3058) Something drawn by hand changed, for as long as it is there: whose it is (`entity`, or `clear`), its shape, the points of a treaty line, or the two it is between. */
export function changeGround(world: World, o: { spaceId: string; id: string; entity?: string; clear?: boolean; parts?: GroundPart[]; line?: Partial<{ a: string; b: string; points: number[] }> }): CommandResult {
  const { ef, ground } = groundRow(world, o.spaceId, o.id), { entity, clear, ...rest } = ground, whose = o.entity || o.clear ? { ...(o.entity ? { entity: o.entity } : { clear: true as const }) } : { ...(entity ? { entity } : {}), ...(clear ? { clear } : {}) };
  if (o.entity && !world.get('entity', o.entity)) throw new Error('That country or faction no longer exists.');
  const next = groundOf(ground.line ? { ...ground, line: { ...ground.line, ...o.line } } : { ...rest, ...whose, ...(o.parts ? { parts: o.parts } : {}) }); if (!next) throw new Error('There would be nothing left of it.');
  return run(world, o.entity || o.clear ? 'Whose the ground is' : ground.line ? 'Change the treaty line' : 'Change the ground\'s shape', (tx) => tx.patch('effect', ef.id, { intent: JSON.stringify(next) }));
}
/** (D3058) Something drawn by hand is there no more from a date on (`mode`; null: it goes on). */
export function endGround(world: World, o: { spaceId: string; id: string; mode: EditMode | null }): CommandResult {
  const { ef } = groundRow(world, o.spaceId, o.id), { mode } = o, t = !mode ? null : mode.kind === 'new' ? mode.at ?? (world.get('event', mode.eventId) ? eventStart(world.get('event', mode.eventId)!) : null) : mode.t;
  if (mode) { const ev = world.get('event', ef.event_id); if (!t || (ev && compare(t, effectTime(ef, ev)) <= 0)) throw new Error('It begins on this date: go to a later one to end it, or delete it.'); }
  return run(world, mode ? 'It ends' : 'It goes on', (tx) => {
    for (const q of groundRows(tx.world, o.spaceId)) if (q.ground.end && q.ground.id === o.id) tx.remove('effect', q.ef.id); if (!mode) return;
    const eventId = eventForMode(tx, mode), own = mode.kind === 'new' ? mode.at ?? null : mode.t, at = own ? toStore(own) : null; recordable(tx.world, eventId, at);
    tx.insert('effect', { id: newId('eff'), event_id: eventId, ordinal: nextOrdinal(tx.world, eventId), kind: 'ground', space_id: o.spaceId, layer_id: null, at_day: at ? at[0] : null, at_ms: at ? at[1] : null, transition: '', intent: JSON.stringify({ op: 'ground', id: o.id, end: true } satisfies GroundIntent), resolution: JSON.stringify({ set: [] }), basis_hash: '' });
  });
}
/** (D3058) Something drawn by hand deleted: as if it had never been drawn. */
export function deleteGround(world: World, spaceId: string, id: string): CommandResult {
  const { ground } = groundRow(world, spaceId, id); return run(world, ground.line ? 'Delete the treaty line' : ground.clear ? 'Delete the place kept clear' : 'Delete the ground drawn by hand', (tx) => { for (const q of groundRows(tx.world, spaceId)) if (q.ground.id === id) tx.remove('effect', q.ef.id); });
}

/** A character leaves the map from a date on (until placed again). */
export function characterLeaves(world: World, o: { spaceId: string; entity: string; mode: EditMode }): CommandResult<string> {
  const e = world.get('entity', o.entity);
  if (!e) throw new Error('That person no longer exists.');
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
  if (!o.name.trim()) throw new Error('Give the new name.');
  return run(world, `${e.name} is called ${o.name.trim()}`, (tx) => renameIn(tx, o));
}
/** The same within a change being made (also by a plan put into the project, D670). */
export function renameIn(tx: Tx, o: { entity: string; name: string; mode: EditMode }): string {
  const world = tx.world, name = o.name.trim();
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
    tx.insert('feature', { id, layer_id: layer.id, name, entity_id: o.entity ?? '', style: o.style ? JSON.stringify(o.style) : '{}', notes: '', created_seq: world.nextSeq('feature'), group_id: '' });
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
    tx.insert('feature', { id, layer_id: layer.id, name, entity_id: '', style: JSON.stringify({ source }), notes: '', created_seq: world.nextSeq('feature'), group_id: '' });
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
    tx.insert('feature', { id, layer_id: layer.id, name: s.name.trim() || FIELD_TYPES[type].name, entity_id: '', style: JSON.stringify({ source }), notes: '', created_seq: tx.world.nextSeq('feature'), group_id: '' });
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
  if (!space || (space.kind !== 'sphere' && space.kind !== 'plane')) throw new Error('Disasters are placed on round and flat maps.');
  if (!isDisasterId(o.disaster)) throw new Error('Unknown kind of disaster.');
  // (D647: on a flat map, the disasters it offers, sized as it sizes them.)
  const flat = space.kind === 'plane';
  if (flat && !DISASTERS.find((d) => d.id === o.disaster)!.flat) throw new Error('That disaster is not offered on flat maps.');
  const [lon0, lat] = o.at;
  if (!Number.isFinite(lon0) || !Number.isFinite(lat) || Math.abs(lat) > 90) throw new Error('That place is not on the map.');
  const lon = ((lon0 + 540) % 360) - 180;
  const ev = o.eventId ? world.get('event', o.eventId) : null;
  if (o.eventId && !ev) throw new Error('That event no longer exists.');
  const look = flat ? { ...(lookOf(o.look) ?? defaultLook(o.disaster)), flat: true as const } : lookOf(o.look, o.disaster), t0 = DISASTERS.find((d) => d.id === o.disaster)!;
  const range = flat ? t0.flat!.size : t0.size;
  const plan = planDisaster(o.disaster, o.size, o.windDeg ?? 90, look);
  return run(world, plan.name, (tx) => {
    const eventId = ev ? ev.id : insertEventIn(tx, { name: plan.name, start: o.t, end: null });
    const at = ev && compare(o.t, fromStore(ev.start_day, ev.start_ms)) > 0 ? o.t : null;
    // (One thing, D363: each of its sources says which disaster it is of and what was asked for.)
    const x = Math.max(range.min, Math.min(range.max, Number.isFinite(o.size) ? o.size : range.value));
    disasterIn(tx, space.id, plan, lon, lat, eventId, at, o.t, o.seed ?? 1, { id: newId('dis'), kind: o.disaster, size: x, windDeg: o.windDeg ?? 90, ...(look ? { look } : {}), ...(ev ? {} : { own: true as const }) });
    return eventId;
  });
}

/**
 * (D13009) One of many brushed at once made a thing of its own: it is taken out of the set's recipe (the rest stay one
 * thing, each as it was) and placed as a single disaster at its place, of its size, at its moment, in the set's look
 * and by its own lot, so that nothing on the map changes by it. It can then be given a look, moved or deleted by
 * itself. `member`: its row among the set's strikes (`setStrikes`). One step: one undo puts it back. Its id.
 */
export function takeFromSet(world: World, id: string, member: number): CommandResult<string> {
  const th = thingOf(world, id), set = th.set, space = world.get('map_space', th.spaceId);
  if (!set || !th.t || !space) throw new Error('That is not many brushed at once.');
  if (!th.look?.appearance || !th.parts.every((p) => disasterTagOf(world.get('feature', p.featureId)?.style))) throw new Error('Give them a look first: one with the earlier look cannot be taken out.');
  const s = setStrikes(set), j = Math.round(member);
  if (!(j >= 0 && j < s.n)) throw new Error('That one is not among them.');
  if (s.n < 2) throw new Error('It is the last of them: change or move it as it is.');
  if ((set.scatter.out?.length ?? 0) >= MOST_OUT) throw new Error(`No more than ${MOST_OUT.toLocaleString('en')} can be taken out of one stroke.`);
  const was = s.was ? s.was[j] : j, size = Number(s.kt[j].toPrecision(4)), look = th.look, lon = s.lon[j], lat = s.lat[j];
  const ms = th.t.ms + Math.round(s.delay[j] * 86_400_000), days = Math.floor(ms / 86_400_000), t: Instant = { day: th.t.day + days, ms: ms - days * 86_400_000 };
  const plan = planDisaster(th.kind, size, th.windDeg, look);
  // (Its lot as it had it in the set: a strike's by its number; another kind's shape by its own source's.)
  const seed = th.kind === 'nuclear' ? strikeSeed(set.scatter.seed, was) : (th.parts[0].source.seed + 7919 * (was + 1)) % 1e9;
  const one = newId('dis'), ev = th.eventId ? world.get('event', th.eventId) : undefined;
  return run(world, `One taken out of "${th.name}"`, (tx) => {
    for (const p of th.parts) {
      const f = tx.world.get('feature', p.featureId), sc = p.source.scatter;
      if (!f || !sc) continue;
      const own = parseJSON<Record<string, unknown>>(f.style, {}) ?? {};
      tx.patch('feature', f.id, { style: JSON.stringify({ ...own, source: fieldSourceOf({ ...p.source, scatter: { ...sc, out: [...(sc.out ?? []), was] } }, p.type) }) });
    }
    // (The set's own event is the set's: the one taken out gets its own, so that each can be deleted without the other.)
    const shared = ev && !th.ownEvent;
    const eventId = shared ? ev.id : insertEventIn(tx, { name: plan.name, start: t, end: null });
    const at = shared && compare(t, fromStore(ev.start_day, ev.start_ms)) > 0 ? t : null;
    disasterIn(tx, space.id, plan, lon, lat, eventId, at, t, seed, { id: one, kind: th.kind, size, windDeg: th.windDeg, look, ...(shared ? {} : { own: true as const }) });
    return one;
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
  if (th.set) throw new Error('Many strikes brushed at once keep their sizes and wind: brush them anew to change those.');
  // (D647: one placed on a flat map keeps the flat map's sizes.)
  const range = th.look?.flat && t0.flat ? t0.flat.size : t0.size;
  const size = patch.size === undefined ? th.size : Math.max(range.min, Math.min(range.max, Number.isFinite(patch.size) ? patch.size : th.size));
  const windDeg = patch.windDeg === undefined || !Number.isFinite(patch.windDeg) ? th.windDeg : ((patch.windDeg % 360) + 360) % 360;
  // (A look chosen for a disaster drawn the way before D362 gives it the shapes of D362; a burst chosen for a strike of
  // D362, its stages of D364.)
  const base = th.look ?? oldLook(th.kind);
  const strike = th.kind === 'nuclear' && (patch.burst !== undefined || patch.rings !== undefined || base.burst);
  const asked = patch.wind !== undefined || patch.ground !== undefined || patch.burst !== undefined || patch.rings !== undefined || patch.zones !== undefined || patch.air !== undefined || patch.stages !== undefined || patch.tsunami !== undefined;
  const zones = patch.zones ?? base.zones, air = patch.air ?? base.air, tsunami = patch.tsunami ?? base.tsunami;
  // (Stages, D366: an earthquake's, an impact's or an eruption's, once given; a tsunami chosen gives them too.)
  const stages = (th.kind === 'earthquake' || th.kind === 'meteor' || th.kind === 'volcano' || th.kind === 'wildfire' || th.kind === 'flood') && (patch.stages || base.stages || patch.tsunami);
  const look = asked ? lookOf({ wind: patch.wind ?? base.wind, ground: patch.ground ?? base.ground, ...(strike ? { burst: patch.burst ?? base.burst ?? 'air', rings: patch.rings ?? base.rings ?? false } : {}), ...(zones !== undefined ? { zones } : {}), ...(air !== undefined ? { air } : {}), ...(stages ? { stages: true } : {}), ...(tsunami !== undefined ? { tsunami } : {}), ...(base.flat ? { flat: true as const } : {}), ...(base.ways ? { ways: base.ways } : {}), ...(base.appearance ? { appearance: base.appearance, extras: base.extras, style: base.style, wears: base.wears } : {}) }, th.kind) ?? th.look ?? undefined : th.look ?? undefined;
  const plan = planDisaster(th.kind, size, windDeg, look);
  const ringsChanged = patch.rings !== undefined && patch.rings !== !!th.look?.rings;
  const airChanged = patch.air !== undefined && patch.air !== !!th.look?.air;
  const tsunamiChanged = patch.tsunami !== undefined && patch.tsunami !== !!th.look?.tsunami;
  return run(world, `Change "${th.name}"`, (tx) => replanDisaster(tx, th, size, windDeg, look, plan, (type) => ringsChanged || (airChanged && type === 'airborne') || (tsunamiChanged && type === 'wave')));
}

/**
 * A disaster's conditions brought in line with a plan (D363), within a step: each planned afresh (matched by its
 * name), keeping its shape and, unless `asPlanned` says so of its kind, whether it is shown; those the plan has and
 * the disaster lacks placed as its others are; its crater made, resized or taken away; its own event renamed.
 */
function replanDisaster(tx: Tx, th: DisasterThing, size: number, windDeg: number, look: DisasterLook | undefined, plan: ReturnType<typeof planDisaster>, asPlanned: (type: FieldType, name: string) => boolean): void {
  const space = tx.world.get('map_space', th.spaceId);
  const tag = { size, windDeg, ...(look ? { look } : {}) };
  {
    adopt(tx, th);
    // Each condition planned afresh (matched by its name), keeping its shape and, unless the rings were switched,
    // whether it is shown.
    const named = (n: string) => n.toLowerCase();
    const done = new Set<number>();
    for (const p of th.parts) {
      const f = tx.world.get('feature', p.featureId);
      const k = plan.sources.findIndex((x, i) => !done.has(i) && named(x.name) === named(p.name));
      const at = k >= 0 ? k : plan.sources[p.part] && !done.has(p.part) ? p.part : -1;
      // (D13006) A condition the plan no longer has (the fallout and thin smoke only a look has, once the look is taken
      // off): kept, not shown, and told what its disaster is now, as its others are.
      if (f && at < 0) tx.patch('feature', f.id, { style: restyle(f, { ...p.source, hidden: true }, tag) });
      if (!f || at < 0) continue;
      done.add(at);
      const planned = plan.sources[at].source, hidden = asPlanned(plan.sources[at].type, plan.sources[at].name) ? planned.hidden : p.source.hidden;
      const source = fieldSourceOf({ ...DEFAULT_SOURCES[p.type], ...planned, hidden: undefined, seed: p.source.seed, ...(hidden ? { hidden: true } : {}) }, p.type);
      // (D13007: which of the plan's conditions it is, where the plan has them in another order now.)
      tx.patch('feature', f.id, { style: restyle(f, source, at === p.part ? tag : { ...tag, part: at }) });
    }
    // Conditions the plan has and the disaster lacks (a strike given a burst, D364): placed as its others are.
    const first = th.parts.find((p) => p.effectId && tx.world.get('effect', p.effectId));
    const ef = first?.effectId ? tx.world.get('effect', first.effectId) : undefined;
    const tagged = th.parts.map((p) => disasterTagOf(tx.world.get('feature', p.featureId)?.style)).find((x) => x);
    let craterId = th.crater;
    if (space && plan.crater && !craterId && terrainSourceOf(space) && th.t) {
      craterId = newId('stamp');
      const settings = worldSettings(space);
      const stamp = { id: craterId, tool: 'crater' as const, path: [[th.at[0], th.at[1]]] as Array<[number, number]>, radiusKm: plan.crater.radiusKm, strength: plan.crater.depthM, seed: first?.source.seed ?? 1, from: { day: th.t.day, ms: th.t.ms }, dry: true as const };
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
      tx.insert('feature', { id: fid, layer_id: layer.id, name: `${plan.name.replace(/ \(.*\)$/, '')}: ${p.name.toLowerCase()}`, entity_id: '', style: JSON.stringify({ source, disaster: { ...tagged, ...tag, part: i } }), notes: '', created_seq: tx.world.nextSeq('feature'), group_id: tx.world.get('feature', first?.featureId ?? '')?.group_id ?? '' });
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
  }
}

/**
 * Nuclear strikes given a ready-made look, or a change to it (D13001): this one, all on the map, or those chosen, in
 * one undoable step. A look is a whole: a strike kept from before takes all of it (its conditions of before kept, not
 * shown); one that has a look keeps what was switched on by hand. Strikes on flat maps and other kinds are left as
 * they are. Returns how many were changed.
 */
export function setDisasterLooks(world: World, ids: string[], change: LookChange): CommandResult<number> {
  // (D13004: every kind of disaster on a round map, each kind's own look; the work is in `lookJobs` of `disaster-things.ts`.)
  const things = [...new Set(ids)].map((id) => disasterThings(world).get(id)).filter((th): th is DisasterThing => !!th && !th.look?.flat);
  if (!things.length) throw new Error('No disaster to change the look of.');
  const jobs = lookJobs(things, change);
  return run(world, looksLabel(things), (tx) => {
    for (const j of jobs) {
      // (D13002) A set brushed at once: its sources keep their recipe; they take the look in their tags and are shown as the look says (a strike's not at all).
      if (j.th.set) { adopt(tx, j.th); for (const p of j.th.parts) { const f = tx.world.get('feature', p.featureId); if (f) tx.patch('feature', f.id, { style: restyle(f, j.setSource(p), { look: j.look, set: { least: j.th.set.least, most: j.th.set.most } }) }); } setLacks(tx, j.th, j.look, j.plan); continue; }
      replanDisaster(tx, j.th, j.th.size, j.th.windDeg, j.look, j.plan, j.asPlanned);
    }
    return jobs.length;
  });
}

/**
 * (D13007) The conditions a brushed set of another kind than strikes lacks and its look shows (the mud its floods leave,
 * smoke chosen for its fires): placed as its others are, by the same recipe, sized as its least and its most.
 */
function setLacks(tx: Tx, th: DisasterThing, look: DisasterLook, plan: ReturnType<typeof planDisaster>): void {
  const first = th.parts[0], ef = first?.effectId ? tx.world.get('effect', first.effectId) : undefined, tag = disasterTagOf(tx.world.get('feature', first?.featureId ?? '')?.style), sc = th.set?.scatter;
  if (th.kind === 'nuclear' || !first || !ef || !tag || !sc) return;
  const has = new Set(th.parts.map((p) => p.name.toLowerCase())), lo = planDisaster(th.kind, th.set!.least, th.windDeg, look), hi = planDisaster(th.kind, th.set!.most, th.windDeg, look);
  plan.sources.forEach((p, i) => {
    if (p.source.hidden || has.has(p.name.toLowerCase())) return;
    const layer = fieldLayerFor(tx, th.spaceId, p.type), base = fieldSourceOf({ ...DEFAULT_SOURCES[p.type], ...p.source, seed: first.source.seed }, p.type), fid = newId('feat');
    tx.insert('feature', { id: fid, layer_id: layer.id, name: `${th.name}: ${p.name.toLowerCase()}`, entity_id: '', style: JSON.stringify({ source: { ...base, scatter: { ...sc, ...scatterShares(base, sameIn(lo, p, i), sameIn(hi, p, i)) } }, disaster: { ...tag, look, part: i } }), notes: '', created_seq: tx.world.nextSeq('feature'), group_id: tx.world.get('feature', first.featureId)?.group_id ?? '' });
    writeShape(tx, fid, { kind: 'new', eventId: ef.event_id, at: ef.at_day !== null && ef.at_day !== undefined ? fromStore(ef.at_day, ef.at_ms ?? 0) : null }, { parts: [[sc.path[0][0], sc.path[0][1]]], anim: null });
  });
}
/** (D13007) The same condition in the plan of another size: by its name, for a larger one may have more of them (the wave round the world of a great eruption, before its lava's). */
function sameIn(plan: ReturnType<typeof planDisaster>, p: { type: FieldType; name: string }, i: number): Partial<FieldSource> | undefined {
  const like = (x: { type: FieldType; name: string } | undefined) => x?.type === p.type && x.name === p.name;
  return (like(plan.sources[i]) ? plan.sources[i] : plan.sources.find(like) ?? (plan.sources[i]?.type === p.type ? plan.sources[i] : undefined))?.source;
}
/** How much smaller and larger, weaker and stronger the least and the most of a scatter are than the middle one it is kept as. */
function scatterShares(base: FieldSource, lo: Partial<FieldSource> | undefined, hi: Partial<FieldSource> | undefined): Pick<Scatter, 'reach' | 'strength'> {
  const ratio = (a: number | undefined, b: number) => (a !== undefined && b > 0 ? Math.max(1e-4, a / b) : 1);
  return { reach: [ratio(lo?.radiusKm ?? base.radiusKm, base.radiusKm), ratio(hi?.radiusKm ?? base.radiusKm, base.radiusKm)], strength: [ratio(lo?.intensity ?? base.intensity, base.intensity), ratio(hi?.intensity ?? base.intensity, base.intensity)] };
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
  if (th.set) throw new Error('Many strikes brushed at once stay where they were brushed.');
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
      periodsLetGo(tx, new Set([th.eventId]));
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
  if (!space || space.kind !== 'sphere') throw new Error('Many disasters with a brush are placed on round maps.');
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
  const wind = o.windDeg ?? 90, look = lookOf(o.look, o.disaster);
  const plan = planDisaster(o.disaster, mid, wind, look), lo = planDisaster(o.disaster, least, wind, look), hi = planDisaster(o.disaster, most, wind, look);
  const sizes = least === most ? planDisaster(o.disaster, least, wind).name.replace(/^[^(]*\(|\)$/g, '') : `${lo.name.replace(/^[^(]*\(|\)$/g, '')} to ${hi.name.replace(/^[^(]*\(|\)$/g, '')}`;
  const name = `${count.toLocaleString('en')} × ${t0.name.toLowerCase()} (${sizes})`;
  const seed = Math.round(o.seed ?? 1);
  // (D13002) Nuclear strikes brushed with a ready-made look are one thing: each of its sources carries its tag.
  // (D13004: so are the other kinds; their conditions then lie at the same places, so that an area's outline lies round its sign.)
  const setTag = look?.appearance ? { id: newId('dis'), kind: o.disaster, size: mid, windDeg: wind, look, set: { least, most }, ...(ev ? {} : { own: true as const }) } : null;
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
      const scatter: Scatter = { path, widthKm: o.widthKm, count, seed: setTag && o.disaster !== 'nuclear' ? seed : seed + i * 104729, ...scatterShares(base, sameIn(lo, p, i) ?? p.source, sameIn(hi, p, i) ?? p.source), spreadDays: o.spreadDays };
      const id = newId('feat');
      tx.insert('feature', { id, layer_id: layer.id, name: `${name}: ${p.name.toLowerCase()}`, entity_id: '', style: JSON.stringify({ source: { ...base, scatter }, ...(setTag ? { disaster: { ...setTag, part: i } } : {}) }), notes: '', created_seq: tx.world.nextSeq('feature'), group_id: '' });
      writeShape(tx, id, { kind: 'new', eventId, at }, { parts: [[path[0][0], path[0][1]]], anim: null });
    });
    return eventId;
  });
}

/** A disaster's look (D362) checked: undefined (the look before) unless both its wind and its ground are known. */
function lookOf(look: DisasterLook | undefined, kind?: DisasterId): DisasterLook | undefined {
  return lookChecked(look, kind) ?? undefined;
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
    tx.insert('feature', { id, layer_id: layer.id, name: `${plan.name.replace(/ \(.*\)$/, '')}: ${p.name.toLowerCase()}`, entity_id: '', style: JSON.stringify({ source, ...(tag ? { disaster: { ...tag, part, ...(craterId ? { crater: craterId } : {}) } } : {}) }), notes: '', created_seq: tx.world.nextSeq('feature'), group_id: '' });
    writeShape(tx, id, { kind: 'new', eventId, at }, { parts: [[lon, lat]], anim: null });
  }
  // The crater stays for good: a change to the terrain from the moment of the impact.
  if (plan.crater && craterId) {
    const settings = worldSettings(space);
    const stamp = { id: craterId, tool: 'crater' as const, path: [[Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5]] as Array<[number, number]>, radiusKm: plan.crater.radiusKm, strength: plan.crater.depthM, seed, from: { day: t.day, ms: t.ms }, dry: true as const };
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
export function missileSalvo(world: World, o: { spaceId: string; name: string; launch: Instant; arrive: Instant; flights: MissileFlight[]; entity?: string; color?: string; yieldKt?: number; strike?: 'nuclear' | 'conventional'; windDeg?: number; layerId?: string; description?: string; seed?: number; /** (D13009) Their look (absent: as before the looks), and the look of the nuclear strikes they end in (absent: loose conditions, as before). */ look?: 'symbol' | 'realistic'; strikeLook?: DisasterLook }): CommandResult<string> {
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
    // (D13009) With a look for its strikes each is a strike as any other: one thing, pressed and changed as one.
    const strikeLook = o.strike !== 'conventional' ? lookOf(o.strikeLook, 'nuclear') : undefined;
    // A conventional warhead: the ground ruined and burning around where it lands, no fallout.
    const plan: ReturnType<typeof planDisaster> | null = o.strike === 'conventional'
      ? { name: 'Missile strike', crater: null, sources: [
        { type: 'damage', name: 'Destruction', source: { shape: 'circle', radiusKm: 6, intensity: 70, rise: 0, hold: 365, decay: 730, grow: 0, noise: 0.4 } },
        { type: 'fire', name: 'Fire', source: { shape: 'circle', radiusKm: 9, intensity: 0.9, rise: 0.01, hold: 0.3, decay: 0.5, grow: 0.05, noise: 0.5 } },
      ] }
      : (o.yieldKt ?? 0) > 0 ? planDisaster('nuclear', o.yieldKt!, o.windDeg ?? 90, strikeLook) : null;
    o.flights.forEach((m, i) => {
      const reach = Math.max(0.02, Math.min(1, m.shotDown ?? 1));
      const id = newId('feat');
      tx.insert('feature', { id, layer_id: layer!.id, name: m.name ?? `${o.name} ${i + 1}`, entity_id: o.entity ?? '', style: JSON.stringify({ ...(o.color ? { color: o.color } : {}), ...(o.look === 'symbol' || o.look === 'realistic' ? { missile: o.look, ...(strikeLook && plan && reach >= 1 ? { ring: false } : {}) } : {}) }), notes: '', created_seq: tx.world.nextSeq('feature'), group_id: '' });
      const launch = m.launch && compare(m.launch, o.launch) > 0 && compare(m.launch, o.arrive) < 0 ? m.launch : null;
      const arrive = m.arrive && compare(m.arrive, launch ?? o.launch) > 0 && compare(m.arrive, o.arrive) < 0 ? m.arrive : null;
      writeShape(tx, id, { kind: 'new', eventId, at: launch }, { parts: shapeParts('line', [greatCircle(m.from, m.to, reach)]), anim: 'draw', animUntil: arrive });
      if (plan && reach >= 1) disasterIn(tx, space.id, plan, ((m.to[0] + 540) % 360) - 180, m.to[1], eventId, arrive ?? o.arrive, arrive ?? o.arrive, (o.seed ?? 1) + i, strikeLook ? { id: newId('dis'), kind: 'nuclear', size: o.yieldKt!, windDeg: o.windDeg ?? 90, look: strikeLook } : undefined);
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

/** (D7009) Countries, cities and people with areas, lines and points, deleted together: one undo step. */
export function deleteThings(world: World, entities: string[], features: string[]): CommandResult {
  const a = deleteEntities(world, entities), b = deleteFeatures(world, features);
  return { ...a, label: `Delete ${entities.length + features.length} items`, diffs: [...a.diffs, ...b.diffs] };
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

/** (D9005, border moves) The transitions of several changes set together, as one step for Undo. */
export function setEffectTransitions(world: World, items: Array<[string, TransitionSpec | null]>, label = 'Change transition'): CommandResult {
  for (const [id] of items) if (!world.get('effect', id)) throw new Error('That change no longer exists.');
  return run(world, label, (tx) => { for (const [id, spec] of items) tx.patch('effect', id, { transition: spec ? JSON.stringify(spec) : '' }); });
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

export function insertClaimEffect(tx: Tx, o: { eventId: string; spaceId: string; layerId: string; at: Instant | null; entries: ClaimResolution['stars']; reach?: ClaimResolution['reach'] }): string {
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
  const id = insertEventIn(tx, { name: 'Border changes', start: t });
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
  const t = mode.kind === 'correct' || mode.kind === 'auto' || mode.kind === 'change' ? mode.t : mode.at ?? effectTime({ at_day: null, at_ms: null } as EffectRow, world.get('event', mode.eventId)!);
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
    // (A joined line's "change from this date", D482, is a change on that date like the star map's own.)
    const eventId = mode.kind === 'auto' || mode.kind === 'change' ? autoClaimEvent(tx, mode.t) : mode.eventId;
    const at = mode.kind === 'auto' || mode.kind === 'change' ? null : mode.at ?? null;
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
      tx.insert('entity', { id: powerId, type_id: 'polity', branch_id: MAIN_BRANCH, name: plan.newPower.name.trim(), color: plan.newPower.color || suggestColor(world), notes: '', created_seq: world.nextSeq('entity'), style: '{}', group_id: '' });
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
  for (const q of world.all('sequence')) if (parseJSON<{ theme?: string }>(q.settings, {}).theme === themeId) usedBy.push(`the shot "${q.name}"`);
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
  const was = world.get('sequence', id);
  return run(world, patch.name !== undefined && patch.name !== was?.name ? `Rename the shot to "${patch.name}"` : `Change the shot "${was?.name ?? ''}"`, (tx) => tx.patch('sequence', id, {
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.settings !== undefined ? { settings: JSON.stringify(patch.settings) } : {}),
  }));
}

export function deleteSequence(world: World, id: string): CommandResult {
  return run(world, 'Delete shot', (tx) => tx.remove('sequence', id));
}

/** (present-10, D528) The shots put in a new order: `ids` in the order wanted, given the places (created_seq) they hold now. One step. */
export function orderSequences(world: World, ids: string[]): CommandResult {
  return run(world, 'Put the shots in a new order', (tx) => {
    const rows = ids.map((id) => world.get('sequence', id)).filter((r): r is NonNullable<typeof r> => !!r);
    const places = rows.map((r) => r.created_seq).sort((a, b) => a - b);
    rows.forEach((r, i) => { if (r.created_seq !== places[i]) tx.patch('sequence', r.id, { created_seq: places[i] }); });
  });
}

/** (present-11, D528) A copy of a shot (its look, texts and settings), placed just after it. One step. */
export function duplicateSequence(world: World, id: string, name: string): CommandResult<string> {
  const was = world.get('sequence', id);
  if (!was) throw new Error('No such shot.');
  return run(world, `Duplicate the shot "${was.name}"`, (tx) => {
    const all = world.all('sequence').sort((a, b) => a.created_seq - b.created_seq);
    const after = all.slice(all.findIndex((r) => r.id === id) + 1), next = world.nextSeq('sequence');
    const copy = newId('seq');
    after.forEach((r, i) => tx.patch('sequence', r.id, { created_seq: after[i + 1]?.created_seq ?? next }));
    tx.insert('sequence', { id: copy, name, created_seq: after[0]?.created_seq ?? next, settings: was.settings });
    return copy;
  });
}
