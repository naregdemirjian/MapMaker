// The project's map for the globe (D402): drawn flat by the app's own map renderer as pictures for the globe's looks
// (the whole world, and when the globe rests, what is in view, sharper, as D127's globe draws it), with their names
// placed but not drawn: the globe draws them upright over the sphere. Maps of the Earth on the Earth (its shape, relief
// and coasts are the real Earth's); (D404) maps of an invented planet on that planet. In the app's own bundle: the
// globe's knows nothing of the app.
import { store } from './store.ts';
import { MapRenderer, EXPORT_QUALITY, type PassName } from '../render-engine/map-renderer.ts';
import type { Camera } from '../render-engine/camera.ts';
import { defaultShot } from '../presentation/sequence.ts';
import { basemapFor, terrainFor, frameSetup, preloadShot, type ExportPassDef } from '../presentation/export-driver.ts';
import { terrainSourceOf } from '../world-model/world-settings.ts';
import type { MapPicture } from '../globe3d/settings.ts';
import { pictureSize } from './globe-boxes.ts';
import { isInventedMap } from './globe-planet.ts';

export { flatToLonLat, pictureSize } from './globe-boxes.ts';

/** What each picture draws of the map (its names are placed in every one, and drawn by the globe). */
export const PICTURE_PASSES: Record<MapPicture, PassName[]> = {
  map: ['background', 'terrain', 'graticule', 'land', 'fills', 'borders', 'fields', 'features', 'cities', 'labels'],
  fills: ['fills', 'borders', 'cities', 'labels'],
  lines: ['borders', 'cities', 'labels'],
};

/** Why the project's map cannot be laid on the globe's world now (null: it can): the Earth, or (D404) the invented planet. */
export function globeMapProblem(world: 'earth' | 'invented' = 'earth'): string | null {
  const w = store.world;
  if (!w) return 'Open a project to lay its map on the globe.';
  const space = w.get('map_space', store.spaceId);
  if (!space) return 'The project has no map open.';
  if (world === 'invented') return isInventedMap(space) ? null : 'The map open is not of an invented planet: it goes on the Earth.';
  if (space.kind !== 'sphere' || terrainSourceOf(space) !== 'earth') {
    return isInventedMap(space) ? 'The map open is of an invented planet: choose Your planet (The world, above) to see it on its own globe.' : 'The map open is not of a world the globe shows.';
  }
  return null;
}

/** What the map shows now: its pictures are drawn again when this changes. */
export function mapContentKey(): string {
  const e = store.engine;
  return `${store.projectId}|${store.world?.revision ?? 0}|${e?.revision ?? 0}|${store.branch}|${store.spaceId}|${store.time.day}|${store.time.ms}`;
}

/** A flat picture of the map (equirectangular): what it shows, its pixels and where they lie, and its names. */
export interface FlatMap {
  key: string; kind: MapPicture;
  canvas: OffscreenCanvas;
  /** Its box (degrees: west, south, east, north; west may be below -180), all the way round or not; pixels a radian. */
  box: [number, number, number, number]; round: boolean; perRad: number;
  /** The renderer that drew it (it holds where the names were placed), and the scale they were placed at. */
  renderer: MapRenderer; unit: number;
  /** How long it took (ms). */
  ms: number;
}

/**
 * Draws the map open in the project (at History's date, on the timeline being viewed) as a flat picture of a box:
 * `kind` says what of it, `perRad` how sharp, `unit` how large its lines and names are (1 as on a map 1,920 wide).
 * Null when the map cannot go on the globe.
 */
export async function drawFlatMap(kind: MapPicture, box: [number, number, number, number], round: boolean, perRad: number, unit: number, most = 16e6, renderer = new MapRenderer()): Promise<FlatMap | null> {
  if (globeMapProblem('earth') && globeMapProblem('invented')) return null;
  const t0 = performance.now();
  const key = mapContentKey();
  const world = store.world!, engine = store.engine!, spaceId = store.spaceId, time = store.time;
  const size = pictureSize(box, round, perRad, most);
  const b: [number, number, number, number] = round ? [-180, box[1], 180, box[3]] : box;
  const lonMid = (b[0] + b[2]) / 2, latMid = (b[1] + b[3]) / 2;
  // (makeView fits 0.96 of the world's width at zoom 0: the zoom that gives these pixels a radian.)
  const camera: Camera = { lon: lonMid, lat: latMid, zoom: Math.log2((size.perRad * 2 * Math.PI * (359.998 / 360)) / (0.96 * size.width)), rotation: 0, projection: 'equirectangular' };
  const shot = defaultShot(spaceId, camera, time, time, 24, 0);
  shot.width = size.width; shot.height = size.height; shot.overlays = [];
  if (store.branch) shot.branch = store.branch;
  const basemap = await basemapFor(world, spaceId);
  const ground = await terrainFor(world, spaceId, shot);
  await preloadShot(world, shot, 0);
  // (The project may have changed while the data came.)
  if (mapContentKey() !== key) return null;
  const def: ExportPassDef = { name: 'globe', label: 'Globe', blend: 'Normal', passes: PICTURE_PASSES[kind], overlays: false, background: kind === 'map' };
  const { view, t, options } = frameSetup(world, shot, 0, def, size.width, size.height, basemap, ground, null, engine);
  view.unit = unit;
  view.key += `|u${unit.toFixed(5)}`;
  const canvas = new OffscreenCanvas(size.width, size.height);
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  renderer.quality = { ...EXPORT_QUALITY };
  renderer.caching = 'off';
  renderer.render(ctx, view, world, engine, spaceId, t, { ...options, moving: false, holdNames: false, fillAround: false, textsApart: true });
  return { key, kind, canvas, box: b, round, perRad: size.perRad, renderer, unit, ms: performance.now() - t0 };
}
