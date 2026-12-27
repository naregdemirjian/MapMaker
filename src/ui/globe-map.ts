// The project's map for the globe (D445): drawn flat by the app's own map renderer as pictures for the globe's looks
// (the whole world, and when the globe rests, what is in view, sharper, as D127's globe draws it), with their names
// placed but not drawn: the globe draws them upright over the sphere. Maps of the Earth on the Earth (its shape, relief
// and coasts are the real Earth's); (D447) maps of an invented planet on that planet. In the app's own bundle: the
// globe's knows nothing of the app.
import { contentRevision } from '../domain/globe-look.ts';
import { store } from './store.ts';
import { MapRenderer, EXPORT_QUALITY, type PassName, type RenderOptions } from '../render-engine/map-renderer.ts';
import type { Camera } from '../render-engine/camera.ts';
import { defaultShot } from '../presentation/sequence.ts';
import { basemapFor, terrainFor, frameSetup, preloadShot, type ExportPassDef } from '../presentation/export-driver.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import type { World } from '../world-model/world.ts';
import type { MapSpaceRow, TableName } from '../world-model/schema.ts';
import { terrainSourceOf, worldSettings } from '../world-model/world-settings.ts';
import { exportTerrain, viewLook } from './map-views.ts';
import type { GlobeSettings, MapPicture } from '../globe3d/settings.ts';
import { borderPlay } from './border-play.ts';
import { drawnWithLooks, globeLooks, looksKey, looksMoment } from './disaster-globe.ts';
import { planning } from './plan/turn.ts';
import { pictureSize } from './globe-boxes.ts';
import { isInventedMap } from './globe-planet.ts';

export { flatToLonLat, pictureSize } from './globe-boxes.ts';

/** What each picture draws of the map (its names are placed in every one, and drawn by the globe). */
export const PICTURE_PASSES: Record<MapPicture, PassName[]> = {
  map: ['background', 'terrain', 'graticule', 'land', 'fills', 'borders', 'fields', 'features', 'cities', 'labels'],
  fills: ['fills', 'borders', 'fields', 'cities', 'labels'],
  lines: ['borders', 'cities', 'labels'],
};

/** Why the project's map cannot be laid on the globe's world now (null: it can): the Earth, or (D447) the invented planet. */
export function globeMapProblem(world: 'earth' | 'invented' = 'earth'): string | null {
  const w = store.world;
  if (!w) return 'No project open.';
  const space = w.get('map_space', store.spaceId);
  if (!space) return 'No map open.';
  if (world === 'invented') return isInventedMap(space) ? null : 'This map belongs on the Earth.';
  if (space.kind !== 'sphere' || terrainSourceOf(space) !== 'earth') {
    return isInventedMap(space) ? 'This map is of its own planet.' : 'The globe cannot show this map.';
  }
  return null;
}

/** (D672) In Plan: the map as the note in hand has it, where that has changed its countries. */
export interface MapPlanned { key: string; world: World; engine: Engine; plan: RenderOptions['plan'] }
let planned: MapPlanned | null = null;
/** Is it another than before? */
export function setMapPlanned(p: MapPlanned | null): boolean { const other = p?.key !== planned?.key; planned = p; return other; }

/**
 * (D1016) The moment of Play the map is drawn at: the flat map's own (D9006), by which borders are on their way while
 * History plays, and for a moment after it stops. Null: the date as recorded (in Plan always, as there).
 */
let moment: ReturnType<typeof borderPlay> = null;
/** (D13010) The moment of the disasters' looks under way on the screen's clock (the Disasters area's `disaster-globe.ts`); null: none runs. */
let looks: ReturnType<typeof looksMoment> = null;
/** The renderer that drew the last picture: Play's clock runs on while anything in it is still on its way. */
let drewLast: MapRenderer | null = null;
/** Takes the moment of the next picture (once for each, as the flat map does). Whether Play's clock runs. */
export function playMoment(): boolean {
  moment = planning() ? null : borderPlay(drewLast ? Object.create(store, { renderer: { value: drewLast } }) as typeof store : store);
  looks = planning() ? null : looksMoment();
  return (!!moment && !moment.rests) || !!looks;
}

/** (D1205) Whether the map is worked on with its relief (the Terrain view), and so shows it on the globe. (Asked again and again: worked out once for the map's settings and the views chosen.) */
let relief: { row: MapSpaceRow; kept: unknown; on: boolean } | null = null;
function withRelief(row: MapSpaceRow | undefined): boolean {
  if (row && (relief?.row !== row || relief.kept !== store.keptViews)) relief = { row, on: store.flatView(row.id, false) === 'terrain', kept: store.keptViews };
  return !!row && relief!.on;
}
/** (D1257) What of the map the user has left off the globe (GlobeShown.tsx), by the names of the map's own switches ('fills': its countries' colours). */
type Left = 'cities' | 'borders' | 'fills' | 'features' | 'fields' | 'rivers';
let left: readonly Left[] = [];
const LEAVES: ReadonlyArray<readonly [keyof GlobeSettings, readonly Left[]]> = [['cities', ['cities']], ['borders', ['borders']], ['countryColours', ['fills']], ['mapThings', ['features', 'fields']], ['mapRivers', ['rivers']]];
export function leaveOff(s: GlobeSettings): void { left = LEAVES.flatMap(([k, l]) => (s[k] ? [] : l)); }
/** One number for each choice of them (under a hundredth: what is added to a project's revision). */
const leftMark = (): number => LEAVES.reduce((n, [, l], i) => n + (left.includes(l[0]) ? 2 ** i : 0), 0) / 1e4;

const workedOn = new WeakMap<World, { row: MapSpaceRow; mark: number; world: World }>();
/**
 * (D1205) The map as it is worked on, for its picture on the globe: with its relief when it is seen in the Terrain view. (The
 * pictures are drawn as a shot's are, which show what the map keeps for its presentation and exports: a map worked on in Terrain
 * came out plain and dull on the globe. One whose shots show the relief keeps it, in the plain view too, as before.) (D1257) And
 * without what is left off the globe. Read only: the project is as it was.
 */
export function asWorkedOn(world: World, id: string): World {
  const row = world.get('map_space', id);
  const relieved = !!row && withRelief(row) && !exportTerrain(row), off = left.filter((x) => x !== 'fills'), mark = leftMark();
  if (!row || (!relieved && !off.length)) return world;
  const kept = workedOn.get(world);
  if (kept?.row === row && kept.mark === mark) return kept.world;
  const set = worldSettings(row), own = { ...row, settings: JSON.stringify({ ...set, ...(relieved ? { terrain: viewLook(row) } : {}), show: { ...set.show, export: { ...set.show?.export, ...(relieved ? { terrain: true } : {}), ...Object.fromEntries(off.map((x) => [x, false])) } } }) };
  const view = Object.create(world) as World;
  view.get = ((table: TableName, k: string | number) => (table === 'map_space' && k === id ? own : world.get(table, k))) as World['get'];
  view.all = ((table: TableName) => (table === 'map_space' ? world.all(table).map((r) => (r.id === id ? own : r)) : world.all(table))) as World['all'];
  view.rows = ((table: TableName) => (table === 'map_space' ? view.all(table) : world.rows(table))) as World['rows'];
  // (Its own by its revision, as a shot's is, shot-looks.ts: what is kept of the project's pictures is not taken for it.)
  Object.defineProperty(view, 'revision', { get: () => world.revision + 0.75 + mark, enumerable: true, configurable: true });
  workedOn.set(world, { row, mark, world: view });
  return view;
}

/** What the map shows now: its pictures are drawn again when this changes. */
export function mapContentKey(): string {
  const e = store.engine;
  // (D1200: a world's look on the globe is none of its map's: a change of it draws nothing of the map anew.)
  return `${store.projectId}|${store.world ? contentRevision(store.world) : 0}|${e?.revision ?? 0}|${store.branch}|${store.spaceId}|${store.time.day}|${store.time.ms}${planned ? `|${planned.key}` : ''}${moment ? `|play-${moment.seconds.toFixed(3)}` : ''}${looksKey(looks)}${withRelief(store.world?.get('map_space', store.spaceId)) ? '|relief' : ''}${left.length ? `|without-${left.join('-')}` : ''}`;
}
/** (D1014) Whether a picture's key is of the map open now (whatever its date and its changes). */
export const ofMapOpen = (key: string): boolean => { const k = key.split('|'); return k[0] === String(store.projectId) && k[4] === store.spaceId; };
/** The key of the same map in Work, without the note in hand. */
export const unplanned = (key: string): string => key.replace(/\|plan-[^|]*/, '');

/** A flat picture of the map (equirectangular): what it shows, its pixels and where they lie, and its names. */
export interface FlatMap {
  key: string; kind: MapPicture;
  /** Its size (pixels), and itself: until its drawer draws the next. */
  canvas: { width: number; height: number }; picture: OffscreenCanvas;
  /** Its box (degrees: west, south, east, north; west may be below -180), all the way round or not; pixels a radian. */
  box: [number, number, number, number]; round: boolean; perRad: number;
  /** The renderer that drew it (it holds where the names were placed), and the scale they were placed at. */
  renderer: MapRenderer; unit: number;
  /** How long it took (ms). */
  ms: number;
  /** (D1012) The drawer that drew it, where one is kept for the pictures after it. */
  by: Drawer | null;
  /** (D1205) Whether disasters' signs or words are on it. */
  signs: boolean;
}

/**
 * (D1012) A renderer that draws picture after picture of the same box (the date played, the map changed) and keeps what
 * stays the same between them (the ground above all), as a film's frames do, with the canvas it draws on.
 */
export interface Drawer { renderer: MapRenderer; canvas: OffscreenCanvas }
export const newDrawer = (): Drawer => ({ renderer: new MapRenderer(), canvas: new OffscreenCanvas(2, 2) });

/**
 * Draws the map open in the project (at History's date, on the timeline being viewed) as a flat picture of a box:
 * `kind` says what of it, `perRad` how sharp, `unit` how large its lines and names are (1 as on a map 1,920 wide);
 * `by`: a drawer kept for the pictures after it (none: this one alone); (D1167) `wanted`: whether it is still asked for once
 * what it is drawn from is there; (D1205) `signsLarger`: the disasters' signs and words so many times as large as `unit` says.
 * Null when the map cannot go on the globe, or the picture is no longer wanted.
 */
export async function drawFlatMap(kind: MapPicture, box: [number, number, number, number], round: boolean, perRad: number, unit: number, most = 16e6, by: Drawer | null = null, wanted: () => boolean = () => true, signsLarger = 1): Promise<FlatMap | null> {
  if (globeMapProblem('earth') && globeMapProblem('invented')) return null;
  const t0 = performance.now();
  const key = mapContentKey(), noted = planned, played = moment, ours = looks;
  const spaceId = store.spaceId, world = asWorkedOn(store.world!, spaceId), engine = store.engine!, time = store.time;
  const size = pictureSize(box, round, perRad, most);
  const b: [number, number, number, number] = round ? [-180, box[1], 180, box[3]] : box;
  const lonMid = (b[0] + b[2]) / 2, latMid = (b[1] + b[3]) / 2;
  // (makeView fits 0.96 of the world's width at zoom 0: the zoom that gives these pixels a radian.)
  const camera: Camera = { lon: lonMid, lat: latMid, zoom: Math.log2((size.perRad * 2 * Math.PI * (359.998 / 360)) / (0.96 * size.width)), rotation: 0, projection: 'equirectangular' };
  const shot = defaultShot(spaceId, camera, time, time, 24, 0);
  shot.width = size.width; shot.height = size.height; shot.overlays = [];
  if (store.branch) shot.branch = store.branch;
  const basemap = await basemapFor(world, spaceId);
  // (D1167: with its rivers, made in pieces that leave the page free; while history plays, not: each date has its own.)
  const ground = await terrainFor(world, spaceId, shot, store.historyPlay.on ? null : 0);
  await preloadShot(world, shot, 0);
  // (The project may have changed while the data came, or another picture been asked for.)
  if (mapContentKey() !== key || !wanted()) return null;
  const def: ExportPassDef = { name: 'globe', label: 'Globe', blend: 'Normal', passes: PICTURE_PASSES[kind].filter((x) => x !== 'fills' || !left.includes('fills')), overlays: false, background: kind === 'map' };
  const { view, t, options } = frameSetup(world, shot, 0, def, size.width, size.height, basemap, ground, null, engine);
  view.unit = unit;
  view.key += `|u${unit.toFixed(5)}`;
  const { renderer, canvas } = by ?? newDrawer();
  if (canvas.width !== size.width || canvas.height !== size.height) { canvas.width = size.width; canvas.height = size.height; }
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  renderer.quality = { ...EXPORT_QUALITY };
  renderer.caching = by ? 'always' : 'off';
  drawnWithLooks(ours, !!played, () => renderer.render(ctx, view, noted ? asWorkedOn(noted.world, spaceId) : world, noted?.engine ?? engine, spaceId, t, { ...options, moving: false, holdNames: false, fillAround: false, textsApart: true, ...(signsLarger !== 1 ? { signsLarger } : {}), plan: noted?.plan, ...(played ? { transitions: played.transitions, mediaSeconds: played.seconds } : {}) }));
  drewLast = renderer;
  return { key, kind, canvas: size, picture: canvas, box: b, round, perRad: size.perRad, renderer, unit, ms: performance.now() - t0, by, signs: globeLooks.last.symbols + globeLooks.last.names > 0 };
}
