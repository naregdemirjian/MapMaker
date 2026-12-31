// The views of a map (D438, D439): the ways one map can be seen, chosen with the View button. A view changes nothing
// of the map: a planet map's Map, Terrain and Globe are kept on this computer, map by map, out of the undo history
// and the project. So are a map of space's Orbits or Side by side and 3D or Chart (D498; before, they were saved into
// the map and the Undo list, and a switch in the Timeline's small map changed the map's shots): what the map itself
// keeps is what its shots and exports show (set in Presentation, or in Look…), and the first view here.
// Only data and pure functions here; the store holds the choices (store.ts).
import type { MapSpaceRow } from '../world-model/schema.ts';
import { terrainSourceOf, terrainLook, drawnRich, shown, spaceSettingsOf, type SpaceSettings } from '../world-model/world-settings.ts';
import { DEFAULT_TERRAIN_LOOK, terrainLookOf, type TerrainLook } from '../terrain/look.ts';
import { flatOf } from '../domain/flat.ts';
import { DEFAULT_SKY } from '../space/sky-look.ts';
import { draws6 } from '../space/galaxy6-view-on.ts';

export type ViewId = 'map' | 'flat' | 'light' | 'terrain' | 'globe' | 'orbits' | 'row' | '3d' | 'chart' | 'picture';
/** The flat views of a planet map. */
export type FlatView = 'map' | 'terrain';

export interface ViewChoice {
  id: ViewId; name: string; hint: string;
  /** Why it cannot be chosen now (absent: it can). */
  disabled?: string;
}

/** A flat view chosen on this computer, and what the map itself kept then (when the map's own changes, it is followed). */
export interface KeptView { view: FlatView; was: boolean }

type Space = Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'>;

/** Whether the map itself keeps its terrain shown while working (D84, D95): the first view of a map never viewed here. */
export function storedTerrain(space: Space | null | undefined): boolean {
  return !!terrainLook(space) && shown(space, 'working', 'terrain');
}

/** Whether presentation and exports show the map's terrain (kept with the map). */
export function exportTerrain(space: Space | null | undefined): boolean {
  return !!terrainLook(space) && shown(space, 'export', 'terrain');
}

/**
 * The flat view of a map: what was chosen here, while the map's own setting is what it was then; else the map's own
 * (so "What is shown" and undo still show and hide the terrain, as they always did).
 */
export function flatViewOf(space: Space | null | undefined, kept: KeptView | undefined): FlatView {
  if (!space || !terrainSourceOf(space)) return 'map';
  const stored = storedTerrain(space);
  return kept && kept.was === stored ? kept.view : stored ? 'terrain' : 'map';
}

/** How the terrain is drawn in the Terrain view: the map's own look, or the first for its kind (D359: the Earth's richer). */
export function viewLook(space: Space | null | undefined): TerrainLook | null {
  const source = space ? terrainSourceOf(space) : null;
  if (!source) return null;
  return terrainLook(space) ?? terrainLookOf({ ...DEFAULT_TERRAIN_LOOK, ...(drawnRich(space) ? { rich: true } : {}) });
}

/** What the globe shows of a map: the Earth, the map's own invented planet, one of the solar system's planets, or (D1170) a solar system of the user's own with all its worlds (null: nothing). */
export type GlobeScope = 'earth' | 'invented' | 'solar' | 'system';
export function globeScope(space: MapSpaceRow | null | undefined): GlobeScope | null {
  if (!space) return null;
  const st = space.kind === 'space' ? spaceSettingsOf(space) : null;
  if (space.kind === 'space') return st?.catalogue !== 'solar' ? null : st.own ? 'system' : 'solar';
  if (space.kind !== 'sphere') return null;
  const source = terrainSourceOf(space);
  return source === 'earth' ? 'earth' : source === 'planet' || source === 'sim' ? 'invented' : null;
}

/** Why a planet map cannot be seen on the globe (null: it can). */
export function globeProblem(space: MapSpaceRow | null | undefined): string | null {
  if (!space || globeScope(space)) return null;
  return terrainSourceOf(space) === 'paleo' ? 'Earth through time: not yet.' : 'Only the Earth and planets the app made with land of their own have a globe: this planet has no land';
}

const MAP: ViewChoice = { id: 'map', name: 'Plain map', hint: 'Land, sea and what you drew.' };
const TERRAIN: ViewChoice = { id: 'terrain', name: 'Terrain', hint: 'With heights of the land and depths of the sea.' };
const FLAT_VIEWS: ViewChoice[] = [
  { id: 'flat', name: 'Flat', hint: 'Calm and plain: land, water and what you drew. No heights.' },
  { id: 'light', name: 'Light terrain', hint: 'The plain map with gentle relief.' },
  { id: 'terrain', name: 'Terrain', hint: 'Heights in colour and light, with height lines.' },
];
const GLOBE: ViewChoice = { id: 'globe', name: 'Globe', hint: 'The same map on a globe in space.' };

/**
 * The views a map offers: in the studios (`presenting` false) every way to see it; in Presentation, what its shots
 * can show (Map or Terrain: the globe's films are made in the Globe view). `rendered`: a galaxy has a render to see.
 */
export function viewsOf(space: MapSpaceRow | null | undefined, presenting: boolean, rendered = false): ViewChoice[] {
  if (!space) return [];
  if (space.kind === 'space') {
    const cat = spaceSettingsOf(space)?.catalogue;
    // (D548, space-20) A solar system's flat chart of the orbits is a view too, ours and the user's own.
    const chart: ViewChoice = { id: 'chart', name: 'Chart', hint: 'A flat chart of the orbits, seen straight down' };
    if (cat === 'solar' && spaceSettingsOf(space)?.own) {
      return [
        { id: 'orbits', name: 'Orbits', hint: 'Your stars, planets and moons moving in their orbits.' }, chart,
        // (D1170) In Presentation not: as the other globes.
        ...(presenting ? [] : [{ id: 'globe' as const, name: 'Globe', hint: 'Your worlds as they look from space: fly from one to the next.' }]),
      ];
    }
    if (cat === 'solar') {
      return [
        { id: 'orbits', name: 'Orbits', hint: 'The planets where they are, going round the Sun.' },
        chart,
        { id: 'row', name: 'Side by side', hint: 'Sun and planets in a row, their moons below.' },
        // (D551, views-73) Which planet, said.
        ...(presenting ? [] : [{ id: 'globe' as const, name: 'Globe', hint: 'A planet as a globe (the Earth; choose another on the globe)' }]),
      ];
    }
    if (cat === 'galaxy') {
      return [
        { id: '3d', name: '3D', hint: 'The galaxy in 3D, to turn around.' },
        // (D3041) Drawn as a 2D map, by the design chosen on it; galaxies of the new look alone have what it is drawn from.
        ...(!presenting && draws6(spaceSettingsOf(space)?.galaxy) ? [{ id: 'map' as const, name: 'Map', hint: 'The galaxy drawn as a map, in the design you choose.' }] : []),
        // (D551, views-49) Without a picture, choosing it opens the Render… choices (the store does it).
        { id: 'picture', name: 'Picture', hint: rendered ? 'Your render, shown flat.' : 'No picture yet: choose this to make one (Photo-like picture…)' },
      ];
    }
    return [
      { id: '3d', name: '3D', hint: 'The stars in three dimensions' },
      { id: 'chart', name: 'Chart', hint: 'A flat chart, seen straight from above.' },
    ];
  }
  // (D8003) A flat or city map: three looks of the same map, kept with it.
  if (space.kind !== 'sphere') return flatOf(space) ? FLAT_VIEWS : [MAP];
  const out: ViewChoice[] = [MAP];
  // (D548, planets-51) A planet without land of its own shows Terrain greyed too, with the reason.
  if (terrainSourceOf(space)) out.push(TERRAIN);
  else out.push({ ...TERRAIN, disabled: 'Only the Earth and planets the app made with land of their own have heights: this planet has none' });
  if (!presenting) { const why = globeProblem(space); out.push(why ? { ...GLOBE, disabled: why } : GLOBE); }
  return out;
}

// ---------------------------------------------------------------- a map of space's views (D498)
export type SpaceLayout = 'orbits' | 'row';
/**
 * The views of a map of space chosen on this computer: a solar system's layout (Orbits or Side by side) and whether
 * the map is seen as a flat chart. Each with what the map itself kept then (when the map's own changes, through
 * Presentation, Look… or undo, it is followed again).
 */
export type SolarScale = 'true' | 'compressed';
/** (mapstudio-131) …and a solar system's distances, true to scale or compressed. */
export interface KeptSpaceView { layout?: { view: SpaceLayout; was: SpaceLayout }; chart?: { view: boolean; was: boolean }; scale?: { view: SolarScale; was: SolarScale } }
/** The distances a solar system keeps itself (null: not a solar system). */
export const storedScale = (st: SpaceSettings | null | undefined): SolarScale | null => (st && st.catalogue === 'solar' ? (st.scale === 'true' ? 'true' : 'compressed') : null);

/** The layout a solar system keeps itself (what its shots show): null for a map without the choice. */
export function storedLayout(st: SpaceSettings | null | undefined): SpaceLayout | null {
  return st && st.catalogue === 'solar' && !st.own ? (st.layout === 'side-by-side' ? 'row' : 'orbits') : null;
}
/** Whether the map itself is kept as a flat chart. */
export const storedChart = (st: SpaceSettings | null | undefined): boolean => !!st?.look?.chart;

/** What was chosen here that still holds: each part only while the map's own is what it was then. */
export function keptSpaceView(st: SpaceSettings | null | undefined, kept: KeptSpaceView | undefined): KeptSpaceView {
  const out: KeptSpaceView = {};
  if (!st || !kept) return out;
  if (kept.layout && kept.layout.was === storedLayout(st) && kept.layout.view !== kept.layout.was) out.layout = kept.layout;
  if (kept.chart && kept.chart.was === storedChart(st) && kept.chart.view !== kept.chart.was) out.chart = kept.chart;
  if (kept.scale && kept.scale.was === storedScale(st) && kept.scale.view !== kept.scale.was) out.scale = kept.scale;
  return out;
}

/** A map of space's settings as seen while working: the map's own, but for the layout and the chart chosen here. */
export function spaceSettingsSeen(st: SpaceSettings, kept: KeptSpaceView | undefined): SpaceSettings {
  const k = keptSpaceView(st, kept);
  let out = st;
  if (k.layout) out = { ...out, layout: k.layout.view === 'row' ? 'side-by-side' : 'orbits' };
  if (k.chart) out = { ...out, look: { ...(out.look ?? DEFAULT_SKY), chart: k.chart.view } };
  if (k.scale) out = { ...out, scale: k.scale.view };
  return out;
}

// ---------------------------------------------------------------- kept on this computer
const KEY = 'mapmaker.mapViews', MOST = 300;

/** Whatever was kept, made valid (the newest `MOST` maps). */
export function cleanKeptViews(raw: unknown): Record<string, KeptView> {
  const out: Record<string, KeptView> = {};
  if (!raw || typeof raw !== 'object') return out;
  const entries = Object.entries(raw as Record<string, unknown>).filter(([, v]) => {
    const k = v as Partial<KeptView> | null;
    return !!k && (k.view === 'map' || k.view === 'terrain') && typeof k.was === 'boolean';
  });
  for (const [id, v] of entries.slice(-MOST)) out[id] = { view: (v as KeptView).view, was: (v as KeptView).was };
  return out;
}
export function loadKeptViews(): Record<string, KeptView> {
  try { return cleanKeptViews(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return {}; }
}
export function saveKeptViews(v: Record<string, KeptView>): void {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage may be unavailable */ }
}

const SPACE_KEY = 'mapmaker.spaceViews';
export function cleanKeptSpaceViews(raw: unknown): Record<string, KeptSpaceView> {
  const out: Record<string, KeptSpaceView> = {};
  if (!raw || typeof raw !== 'object') return out;
  const layout = (v: unknown) => v === 'orbits' || v === 'row';
  for (const [id, v] of Object.entries(raw as Record<string, unknown>).slice(-MOST)) {
    const k = v as KeptSpaceView | null, one: KeptSpaceView = {};
    if (k?.layout && layout(k.layout.view) && layout(k.layout.was)) one.layout = { view: k.layout.view, was: k.layout.was };
    if (k?.chart && typeof k.chart.view === 'boolean' && typeof k.chart.was === 'boolean') one.chart = { view: k.chart.view, was: k.chart.was };
    const sc = (v: unknown) => v === 'true' || v === 'compressed';
    if (k?.scale && sc(k.scale.view) && sc(k.scale.was)) one.scale = { view: k.scale.view, was: k.scale.was };
    if (one.layout || one.chart || one.scale) out[id] = one;
  }
  return out;
}
export function loadKeptSpaceViews(): Record<string, KeptSpaceView> {
  try { return cleanKeptSpaceViews(JSON.parse(localStorage.getItem(SPACE_KEY) ?? 'null')); } catch { return {}; }
}
export function saveKeptSpaceViews(v: Record<string, KeptSpaceView>): void {
  try { localStorage.setItem(SPACE_KEY, JSON.stringify(v)); } catch { /* storage may be unavailable */ }
}
