// Settings stored with each world (map_space.settings, JSON).
import { appearanceOf, galaxyRenderOf, galaxyShapeKey, type GalaxyAppearance, type GalaxyRender } from '../space/galaxy-look.ts';
import { summaryClamped } from '../space/galaxy-options.ts';
import { designOf, designKnown, faceOf, summaryOf, type GalaxyDesign } from '../space/galaxy-design.ts';
import type { MapSpaceRow } from './schema.ts';
import { terrainLookOf, type TerrainLook } from '../terrain/look.ts';
import { cleanSeaLevel, type SeaLevelPoint } from '../terrain/sea-level.ts';
import { planetParamsOf, type PlanetParams } from '../terrain/planet.ts';
import { definitionOf, type PlanetDefinition } from '../planet/model/definition.ts';
import { cleanStamps, type TerrainStamp } from '../terrain/sculpt.ts';
import { skyLookOf, type SkyLook } from '../space/sky-look.ts';
import { solarRowOf, type SolarRow } from '../space/solar-row.ts';
import { ownSystemOf, ownRadius, type OwnSystem } from '../space/own-system.ts';
import { calendarOf, calendarProblems, gregorian, type Calendar, type CalendarDef } from '../core-time/index.ts';
import { cleanStatistics, type Statistic } from '../presentation/statistics.ts';
import { cityFilterOf, type CityFilter } from '../domain/places.ts';

/** The reference geography a world shows under its territories. */
export type BasemapSource = 'natural-earth' | 'none';

/** What is shown on a map (D84): each true unless set false. */
export interface ShowSet { /** (D352) A simulated planet's land seen from space with its fine pattern (learned from photographs of the Earth). */ grain?: boolean; lakes?: boolean; coastline?: boolean; rivers?: boolean; graticule?: boolean; borders?: boolean; names?: boolean; cities?: boolean; characters?: boolean; features?: boolean; fields?: boolean; terrain?: boolean; /** (D618, views-39) A small sign on each place with a map of its own (while working only). */ ownMaps?: boolean }
export const SHOW_ITEMS: Array<{ key: keyof ShowSet; name: string }> = [
  { key: 'borders', name: 'Borders' },
  { key: 'names', name: 'Country names' },
  { key: 'cities', name: 'Cities' },
  { key: 'characters', name: 'Characters' },
  { key: 'features', name: 'Areas, lines and points' },
  { key: 'fields', name: 'Conditions (radiation, fire, floods, heatmaps)' },
  { key: 'lakes', name: 'Lakes' },
  { key: 'rivers', name: 'Rivers' },
  { key: 'coastline', name: 'Coastlines' },
  { key: 'graticule', name: 'Latitude and longitude lines' },
  { key: 'terrain', name: 'Terrain' },
  { key: 'ownMaps', name: 'Signs on places with a map of their own' },
  { key: 'grain', name: 'The land\'s fine pattern from space (learned from photographs of the Earth: Sentinel-2 cloudless by EOX; closer in, NASA\'s Blue Marble)' },
];
/** While working, and in presentation and exports; lakes smaller than minLakeKm2 are not shown in either. */
export interface ShowSettings { working?: ShowSet; export?: ShowSet; minLakeKm2?: number; cities?: unknown }

export interface WorldSettings {
  projection?: string; basemap?: BasemapSource; show?: ShowSettings;
  /** How the world's terrain is drawn (D95); absent: no terrain. */
  terrain?: TerrainLook;
  /** (D506) The terrain's look while it is hidden: shown again as it was. */
  terrainHidden?: TerrainLook;
  /** The sea level at dates (D96), in time order; absent: today's, always. */
  seaLevel?: SeaLevelPoint[];
  /** A generated planet's settings (D97): its terrain is made from them whenever the map is opened. */
  planet?: PlanetParams;
  /** Strokes of the sculpting brush (D98), in the order drawn. */
  sculpt?: TerrainStamp[];
  /** (Map Studio, D4040) A quick planet's land built from pieces of the real Earth, where it was asked for, and which heights it was built from (hand-land.ts). */
  realLand?: { from: 'earth'; outline?: number; of: string };
  /** The Earth through geological time (D134): its land and sea at the moment shown, from the PALEOMAP PaleoDEMs. */
  paleo?: boolean;
  /** A simulated planet (D156): its definition; its land and sea at the moment shown come from its simulated history. */
  sim?: { definition: unknown };
  /** (D9004, border moves) The project's word on lengths set by hand: `keepLengths` false lets a later change speed them up (domain/border-moves.ts `keepsLength`). */
  borderMoves?: import('../domain/border-settings.ts').BorderMoveSettings;
  /** (D1200, globe) Its look on the globe, and that of the worlds of a system without a map (domain/globe-look.ts). */
  globe?: import('../domain/globe-look.ts').GlobeKept;
  /** The world's own calendar (D149); absent: the Gregorian. */
  calendar?: CalendarDef;
  /** Numbers kept over time (D171), shown in shots' texts by their names in braces. */
  statistics?: Statistic[];
  /** Where the map's one light comes from (D186), degrees (0 from the right, 90 from above): shadows and bevels that take it. */
  light?: number;
  /** What this map is on the map it is linked to (D441; that map is the row's `parent_space_id`). */
  link?: MapLink;
  /** Star maps only (see star-map.ts). Files older than format 14 also hold `catalogue` and `featured` here. */
  stars?: {
    radiusLy?: unknown; grid?: boolean; names?: boolean; heights?: boolean; faintest?: number | null;
    stalks?: boolean; depthFor?: unknown; title?: unknown; subtitle?: unknown; routeTypes?: unknown;
    slab?: unknown; slabHeight?: unknown; slabReach?: unknown; slice?: unknown; frame?: unknown;
    /** Files older than format 16 keep lanes here (see star-upgrade.ts). */
    lanes?: unknown; laneArcs?: boolean; laneDistances?: boolean;
    catalogue?: unknown; featured?: unknown;
  };
}

/**
 * A link between two maps (D441), made by the user alone: "this map is ⟨a thing⟩ on ⟨another map⟩". Kept on the
 * closer map. A flat map is a country, a city or an area of a planet map or of a wider flat map; (D442) a planet map
 * is a body of a solar system, a solar system a star of a star map, a star map a system of a galaxy.
 */
export interface MapLink {
  /** ('part', D450: a place of its own on the wider map, tied to nothing there; `name` says what, if the user wishes.) */
  kind: 'country' | 'city' | 'area' | 'body' | 'star' | 'system' | 'part';
  /** The country or city (a thing of the whole project). */
  entity?: string;
  /** The area (drawn on a layer of the wider map). */
  feature?: string;
  /** The body, star or star system, by its number on the wider map. */
  body?: number;
  /** Its name when linked (a space map's bodies and stars are not rows of the project: the name is kept to be read). */
  name?: string;
  /**
   * (D643) A flat map's place and turn on a planet map (`lon`, `lat`, degrees) or a wider flat map (`x`, `y`, its plan
   * metres); `turn`: degrees clockwise. Missing: at its city or area, unturned (see domain/map-place.ts).
   */
  at?: { lon?: number; lat?: number; x?: number; y?: number; turn?: number };
}

/** A map's statistics (D171), cleaned. */
export function statisticsOf(space: Pick<MapSpaceRow, 'settings'> | null | undefined): Statistic[] {
  return space ? cleanStatistics(worldSettings(space).statistics) : [];
}

/** Where a map's light comes from (D186): its own angle, or from the upper left (120°). */
export function mapLightOf(space: Pick<MapSpaceRow, 'settings'> | null | undefined): number {
  const v = space ? worldSettings(space).light : undefined;
  return typeof v === 'number' && Number.isFinite(v) ? ((v % 360) + 360) % 360 : 120;
}

/** A map's own calendar (D149), if it has one that can be a calendar. */
export function calendarDefOf(space: Pick<MapSpaceRow, 'settings'> | null | undefined): CalendarDef | null {
  const d = space ? worldSettings(space).calendar : undefined;
  if (!d || typeof d !== 'object' || !Array.isArray(d.months) || !Array.isArray(d.eras)) return null;
  try { return calendarProblems(d).length ? null : d; } catch { return null; }
}

/** The calendar a map's dates are shown, typed and stepped in (D149): its own, or the Gregorian. */
export function calendarOfSpace(space: Pick<MapSpaceRow, 'settings'> | null | undefined): Calendar {
  const d = calendarDefOf(space);
  return d ? calendarOf(d) : gregorian;
}

/** Whether something is shown, while working or in exports. */
export function shown(space: Pick<MapSpaceRow, 'settings'> | null | undefined, where: 'working' | 'export', key: keyof ShowSet): boolean {
  return space ? worldSettings(space).show?.[where]?.[key] !== false : true;
}

/** The smallest lake shown (square kilometres; 0: all). */
export function minLakeKm2(space: Pick<MapSpaceRow, 'settings'> | null | undefined): number {
  const v = space ? worldSettings(space).show?.minLakeKm2 : 0;
  return typeof v === 'number' && v > 0 ? v : 0;
}

/** Which cities a map shows (D173). */
export function cityFilterOfSpace(space: Pick<MapSpaceRow, 'settings'> | null | undefined): CityFilter {
  return cityFilterOf(space ? worldSettings(space).show?.cities : undefined);
}

export const EARTH_RADIUS_KM = 6371.0088;

export function worldSettings(space: Pick<MapSpaceRow, 'settings'>): WorldSettings {
  try { return (JSON.parse(space.settings) as WorldSettings | null) ?? {}; } catch { return {}; }
}

/**
 * The basemap a world shows. New worlds store it explicitly; worlds made before the basemap existed
 * show Earth's geography when they have Earth's radius.
 */
export function basemapSourceOf(space: Pick<MapSpaceRow, 'settings' | 'radius_m'> | null | undefined): BasemapSource {
  if (!space) return 'none';
  const b = worldSettings(space).basemap;
  if (b === 'natural-earth' || b === 'none') return b;
  return space.radius_m !== null && Math.abs(space.radius_m - EARTH_RADIUS_KM * 1000) < 1 ? 'natural-earth' : 'none';
}

/**
 * The terrain a world has: Earth's elevation for worlds showing Earth's geography (D95), its own for a
 * generated planet (D97); none otherwise.
 */
export function terrainSourceOf(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): 'earth' | 'planet' | 'paleo' | 'sim' | null {
  if (!space || space.kind === 'plane') return null;
  // (The Earth through geological time, D134: its land and sea at the moment shown.)
  if (worldSettings(space).paleo === true && space.kind === 'sphere') return 'paleo';
  // (A simulated planet, D156: its own history.)
  if (space.kind === 'sphere' && definitionOf(worldSettings(space).sim?.definition)) return 'sim';
  if (basemapSourceOf(space) === 'natural-earth') return 'earth';
  return planetParamsOf(worldSettings(space).planet) ? 'planet' : null;
}

/** Whether a map is the Earth through geological time (D134). */
export const isPaleoEarth = (space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): boolean => terrainSourceOf(space) === 'paleo';

/** A simulated planet's definition (D156), or null. */
export function simOf(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): PlanetDefinition | null {
  return space && terrainSourceOf(space) === 'sim' ? definitionOf(worldSettings(space).sim?.definition) : null;
}

/** Whether a map's time is geological time (the Earth's, D134, or a simulated planet's, D156): its land and sea change with the date. */
export const isGeologicalMap = (space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): boolean => {
  const s = terrainSourceOf(space);
  return s === 'paleo' || s === 'sim';
};

/** A generated planet's settings (D97), or null. */
export function planetOf(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): PlanetParams | null {
  return space && terrainSourceOf(space) === 'planet' ? planetParamsOf(worldSettings(space).planet) : null;
}

/** How a world's terrain is drawn, or null when it shows none. */
export function terrainLook(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): TerrainLook | null {
  const source = space && terrainSourceOf(space), look = source ? terrainLookOf(worldSettings(space).terrain) : null;
  // (D359) The richer relief is the Earth's alone: no planet is drawn with it, whatever its settings say.
  // (Map Studio, D4040: but one whose land is built from pieces of the real Earth: that is the Earth's land.)
  if (look?.rich && !drawnRich(space)) delete look.rich;
  return look;
}

/** (Map Studio, D4040) Whether a map's planet has its land built from pieces of the real Earth. */
export const hasRealLand = (space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): boolean => !!simOf(space)?.land || (!!planetOf(space) && !!worldSettings(space!).realLand);
/** (D359; Map Studio, D4040) Whether a map's land can be drawn with the richer relief: the Earth's, and land built from it. */
export const drawnRich = (space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): boolean => terrainSourceOf(space) === 'earth' || hasRealLand(space);

/** A world's sea level over time (D96): its points, checked and in time order (none on worlds without terrain). */
export function seaLevelPoints(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): SeaLevelPoint[] {
  return space && terrainSourceOf(space) ? cleanSeaLevel(worldSettings(space).seaLevel) : [];
}

/** A world's sculpting strokes (D98), checked, in the order drawn (none on worlds without terrain). */
export function sculptOf(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): TerrainStamp[] {
  return space && terrainSourceOf(space) ? cleanStamps(worldSettings(space).sculpt) : [];
}

/**
 * A space map's settings (D110): which stars it shows: the nearby stars, the solar system (D113) and how
 * its distances are drawn, or stars of the user's own (D114) made from a seed.
 */
export interface SpaceSettings {
  catalogue: 'nearby' | 'solar' | 'invented' | 'galaxy'; radiusLy: number; scale?: 'true' | 'compressed';
  /** A solar system of the user's own (D451): only the stars, planets and moons added to it. None: the real one. */
  own?: OwnSystem;
  /** The solar system where its bodies are (with their orbits), or side by side (D133). */
  layout?: 'orbits' | 'side-by-side';
  /** How the side-by-side solar system is drawn (D192): sizes, spacing, which moons. */
  row?: SolarRow;
  /** How the map looks (D130): its stars, sky, grid and names, a flat chart (D131), its realms (D132). Always there when read with spaceSettingsOf. */
  look?: SkyLook;
  invented?: { seed: number; count: number; radiusLy: number; shape: 'sphere' | 'disc' };
  /** A galaxy map (D116): the Milky Way or one's own, its star systems and shape. */
  galaxy?: { kind: 'milkyway' | 'invented'; layout?: 2; seed: number; systems: number; arms: number; pitch: number; radiusLy: number; bar: boolean; baked?: boolean; appearance?: GalaxyAppearance; render?: GalaxyRender; v?: 2; design?: GalaxyDesign };
}

/** Whether a map is a map of the stars (D110). */
export const isSpaceMap = (space: MapSpaceRow | null | undefined): boolean => space?.kind === 'space';

/** A space map's settings, or null for other maps. */
export function spaceSettingsOf(space: MapSpaceRow | null | undefined): SpaceSettings | null {
  if (!space || space.kind !== 'space') return null;
  const o = (worldSettings(space) as { space?: Partial<SpaceSettings> }).space ?? {};
  const look = skyLookOf(o.look);
  // (A system of one's own, D451: where its bodies are; side by side is the real system's.)
  if (o.catalogue === 'solar' && o.own && typeof o.own === 'object') { const own = ownSystemOf(o.own); return { catalogue: 'solar', radiusLy: ownRadius(own), scale: o.scale === 'true' ? 'true' : 'compressed', layout: 'orbits', own, look }; }
  if (o.catalogue === 'solar') return { catalogue: 'solar', radiusLy: 50, scale: o.scale === 'true' ? 'true' : 'compressed', layout: o.layout === 'side-by-side' ? 'side-by-side' : 'orbits', row: solarRowOf(o.row), look };
  if (o.catalogue === 'invented') {
    const i = (o.invented ?? {}) as Partial<NonNullable<SpaceSettings['invented']>>;
    const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
    const inv = { seed: num(i.seed, 1, 1e9, 1), count: num(i.count, 2, 3000, 300), radiusLy: num(i.radiusLy, 5, 5000, 50), shape: i.shape === 'disc' ? 'disc' as const : 'sphere' as const };
    return { catalogue: 'invented', radiusLy: inv.radiusLy, invented: inv, look };
  }
  if (o.catalogue === 'galaxy') {
    const g = (o.galaxy ?? {}) as Partial<NonNullable<SpaceSettings['galaxy']>> & { v?: unknown; design?: unknown };
    const render = galaxyRenderOf(g.render);
    const kind = g.kind === 'invented' ? 'invented' as const : 'milkyway' as const;
    // (The six fields held on their tracks as they always were, from the settings list: D901.)
    let six = summaryClamped(g);
    // (A studio galaxy, D901: its design checked and filled, and the six worked out from it. One made by a newer version
    // of the app is kept as it is and drawn from its six.)
    let design: GalaxyDesign | undefined;
    if (kind === 'invented' && g.v === 2 && g.design && typeof g.design === 'object') {
      const d = designOf(g.design, six);
      if (designKnown(d)) { design = d; six = summaryOf(d); } else design = g.design as GalaxyDesign;
    }
    const gal = {
      kind, ...(kind === 'milkyway' && g.layout === 2 ? { layout: 2 as const } : {}), seed: six.seed, systems: six.systems, arms: six.arms, pitch: six.pitch, radiusLy: six.radiusLy, bar: six.bar,
      ...(g.baked === true ? { baked: true } : {}), ...(g.appearance ? { appearance: appearanceOf(g.appearance) } : {}), ...(render ? { render } : {}),
      ...(design ? { v: 2 as const, design } : {}),
    };
    // (D3020: its view from above made after the map was opened, kept beside it: view-fields.ts.)
    const late = design && designKnown(design) ? faceOf((o as { face?: unknown }).face) : null;
    if (design && late && late.shape === galaxyShapeKey(gal)) gal.design = { ...design, face: late };
    return { catalogue: 'galaxy', radiusLy: gal.kind === 'milkyway' ? 60000 : Math.round(gal.radiusLy * 1.2), galaxy: gal, look };
  }
  return { catalogue: 'nearby', radiusLy: typeof o.radiusLy === 'number' && o.radiusLy > 0 ? o.radiusLy : 50, look };
}
