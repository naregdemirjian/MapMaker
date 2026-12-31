// Renders a shot frame by frame, pass by pass, offscreen at the exact output size, and streams the
// pixels to the data service, which writes the image sequences. Frames are pure functions of
// (project state, shot, frame number): nothing depends on the screen, the window or timing.
import { mapFiles } from '../domain/flat-pack.ts';
import { Api } from '../ui/api.ts';
import type { World } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import { MapRenderer, DEFAULT_STYLE, EXPORT_QUALITY, STAR_PASSES, frontsMindLand, type PassName, type MapStyle, type RenderOptions } from '../render-engine/map-renderer.ts';
import { FLAT_PASSES } from '../render-engine/flat-draw.ts';
import { resolveLook, isPlainLook, mapStyleOf, basemapStyleOf, finishLook, type Look } from './looks.ts';
import { makeView, viewBounds, partBounds, metresPerPixel, lonLatToScreen, type View } from '../render-engine/camera.ts';
import { type ShotSettings, type OverlayRect, type KeepClear, EVENTS_BOX_ID, joinProblem, timeAt, dateAt, cameraAt, overlaysAt, drawOverlays, filmClock, shotTransitions, screenSecondsSince, isVideoFormat, trailsStart, cuesAt, dateSaid } from './sequence.ts';
import { planVideo, VideoFileEncoder, UploadSink, type VideoPlan } from './video-encoder.ts';
import { motionBlurOf, blurMoments, FrameAverage } from './motion-blur.ts';
import { PHOTO_TEXTURES, RING_TEXTURE } from '../space/planet-photos.ts';
import { videoBytes } from '../export/video-codecs.ts';
import { gregorian, type Instant } from '../core-time/index.ts';
import type { Camera } from '../render-engine/camera.ts';
import { borderScene } from '../star-borders/scene.ts';
import { isStarMap, isFlatMap } from '../world-model/star-map.ts';
import { starScene } from '../world-model/stars.ts';
import { ensureFonts } from '../render-engine/fonts.ts';
import { mapLook, findTheme, themeLibrary, type Theme } from '../star-look/look.ts';
import { encodeTiff, deflateInBrowser } from '../export/tiff.ts';
import { eventsBoxOf, currentEvents, drawEventsBox } from './events-box.ts';
import { eventShown, entityStyle } from '../domain/commands.ts';
import { groupStyle } from '../domain/group-looks.ts';
import { shotLooksAt } from './shot-looks.ts';
import { isFeatureKind } from '../render-engine/feature-style.ts';
import { preloadImages, prepareVideos, preloadAnimations, imageNow } from '../render-engine/assets.ts';
import { disasterImages } from '../render-engine/disaster-draw.ts';
import { makeLocator, wantsLocator } from './locator.ts';
import { basemapSourceOf, loadBasemap, loadBasemapDetail, loadDatasetRecords, DEFAULT_BASEMAP_STYLE, type Basemap, type BasemapStyle } from '../render-engine/basemap.ts';
import { shown, minLakeKm2, terrainLook, seaLevelPoints, planetOf, sculptOf, terrainSourceOf, isSpaceMap, spaceSettingsOf, isPaleoEarth, calendarOfSpace, simOf, statisticsOf } from '../world-model/world-settings.ts';
import { simTerrain, simCovers, simRunoff, simCoverFrame, quickPlanetCover } from '../ui/planet-engine.ts';
import type { RiverLines, RiverRain } from '../terrain/rivers.ts';
import { makeSpaceView, type SpaceView } from '../space/space-view.ts';
import { draws6, galaxyLens } from '../space/galaxy6-view-on.ts';
import type { SkyLook } from '../space/sky-look.ts';
import { SpaceRenderer } from '../space/space-renderer.ts';
import { loadNearbyStars } from '../space/catalogue.ts';
import { loadExoplanets } from '../space/exoplanets.ts';
import { spaceScene, spaceReach } from '../space/scene.ts';
import { galaxyImageNow, galaxyImageReady } from '../space/galaxy-pictures.ts';
import { galaxyVolume, shotOf, shotsAbout } from '../space/galaxy-volume.ts';
import { appearanceOf, currentRender } from '../space/galaxy-look.ts';
import { isPictureCamera, pictureView } from '../space/galaxy-picture-view.ts';
import { galaxyAlpha } from '../space/space-renderer.ts';
import { galaxyFramesFor, type GalaxyFrames, type GalaxyNeed } from './galaxy-frames.ts';
import type { GalaxySettings } from '../space/galaxy.ts';
import { holdingsAt, lanesFor, warsAmong } from '../space/realms.ts';
import { loadPaleo, paleoBetween, paleoGridAt, ageOf, planetAgeOf, glacialSeaAt, type PaleoSet } from '../terrain/paleo.ts';
import { loadBestRelief, reliefKey, reliefDetailNow, makeGround, makeLakes, coverPicture, GROUND_VERSION, RELIEF_CLOSE_M } from '../ui/planet-relief.ts';
import { closeUpNow, closeLevelFor } from '../ui/planet-closeups.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import type { ReliefMap } from '../planet/detail/relief-map.ts';
import { stampsAt } from '../terrain/sculpt.ts';
import { BUILT, sculpted } from '../terrain/sculpt-cache.ts';
import { handLandKept, handLandOf } from '../world-model/hand-land.ts';
import { riversNow, riversReady, runsRivers } from '../terrain/river-cache.ts';
import { planetKey } from '../terrain/planet.ts';
import { planetTerrain } from '../terrain/planet-cache.ts';
import { seaLevelAt } from '../terrain/sea-level.ts';
import { loadEarthTerrain, EARTH_TERRAIN_KEY, type ElevationGrid } from '../terrain/grid.ts';
import { loadEarthCover, loadEarthMapColour, loadEarthIce, coverNow, coverReady, coverAt, paintedCover, type CoverSet, type TerrainCover } from '../terrain/cover.ts';
import { detailNeed, type DetailGrid } from '../terrain/detail.ts';
import { detailNow } from '../terrain/detail-cache.ts';
import { simMapCovers, simCloseColoursNow, simWholeCoverNow, wearColours } from '../ui/mapcolour-sim.ts';
import { ownRock } from '../ui/mapcolour-source.ts';
import { closeColoursNow, closeIceNow } from '../terrain/mapcolour-tiles.ts';
import { refreshPrepared } from '../terrain/prepared.ts';
import { photoNeed, METRES_PER_DEGREE, type PhotoRegion } from '../terrain/photo.ts';
import { photoNow } from '../terrain/photo-cache.ts';
import { landClimateOf } from '../terrain/biomes.ts';
import { PALETTES } from '../terrain/look.ts';

export interface ExportPassDef {
  name: string; label: string; blend: string; passes: PassName[]; overlays: boolean; background: boolean; note?: string; /** A layer pass (D124): only this layer is drawn. */ layerId?: string
  /** A matte of this power's territory instead of a layer of the picture (star maps). */
  matte?: string;
}

export const PASS_DEFS: ExportPassDef[] = [
  { name: 'all', label: 'All', blend: 'Normal', passes: ['background', 'terrain', 'graticule', 'land', 'fills', 'borders', 'fields', 'features', 'cities', 'labels', 'characters', ...FLAT_PASSES], overlays: true, background: true, note: 'everything combined in one image sequence' },
  { name: 'background', label: 'Background', blend: 'Normal', passes: ['background', 'terrain', 'graticule'], overlays: false, background: true, note: 'ocean, terrain colours and grid' },
  { name: 'land', label: 'Land', blend: 'Normal', passes: ['land'], overlays: false, background: false, note: 'land, lakes and coastlines (with terrain colours, only the coastlines; relief without colours lies here); empty for worlds without the Earth basemap' },
  { name: 'fills', label: 'Territory fills', blend: 'Normal', passes: ['fills'], overlays: false, background: false, note: 'lower the opacity in your video editor to taste' },
  { name: 'borders', label: 'Borders', blend: 'Normal', passes: ['borders'], overlays: false, background: false },
  { name: 'fields', label: 'Conditions', blend: 'Normal', passes: ['fields'], overlays: false, background: false, note: 'radiation, fire, smoke and ash, floods, destruction, heatmaps' },
  { name: 'features', label: 'Areas, lines and points', blend: 'Normal', passes: ['features'], overlays: false, background: false, note: 'claims, zones, routes, front lines, battles' },
  { name: 'cities', label: 'Cities', blend: 'Normal', passes: ['cities'], overlays: false, background: false, note: 'city dots and names' },
  { name: 'labels', label: 'Labels', blend: 'Normal', passes: ['labels'], overlays: false, background: false },
  { name: 'characters', label: 'People', blend: 'Normal', passes: ['characters'], overlays: false, background: false, note: 'their markers and names' },
  { name: 'overlays', label: 'Texts (the date, title, text boxes and callouts)', blend: 'Normal', passes: [], overlays: true, background: false, note: 'the date, the title, text boxes and callouts' },
];

/**
 * (D911) A map of space's passes (a galaxy, the stars near the Sun, a solar system; drawn by space-renderer.ts), bottom
 * to top, with the Earth maps' names: the sky with the galaxy, the stars and the grid; the realms; the lanes; the names;
 * the texts. (Before, only the background and the texts were offered, though the three between were drawn.) The places'
 * symbols have no pass of their own: they are in "All" only.
 */
export const SPACE_PASS_DEFS: ExportPassDef[] = [
  PASS_DEFS[0],
  { name: 'background', label: 'Background', blend: 'Normal', passes: ['background', 'terrain', 'graticule'], overlays: false, background: true, note: 'the sky, the galaxy or the stars, and the grid' },
  { name: 'fills', label: 'Realms', blend: 'Normal', passes: ['fills'], overlays: false, background: false, note: 'the realms of those who hold star systems' },
  { name: 'features', label: 'Lanes', blend: 'Normal', passes: ['features'], overlays: false, background: false, note: 'the lanes between star systems' },
  { name: 'labels', label: 'Names', blend: 'Normal', passes: ['labels'], overlays: false, background: false, note: 'the names of stars, arms and realms' },
  PASS_DEFS[PASS_DEFS.length - 1],
];

/**
 * A star map's passes (see star-map-renderer.ts), bottom to top: stacked in this order with Normal blending they
 * give back "All". (Formerly the star maps' own build's list; its combined pass, "beauty", is called "all" here.)
 */
export const STAR_PASS_DEFS: ExportPassDef[] = [
  { name: 'all', label: 'The full picture', blend: 'Normal', passes: [...STAR_PASSES], overlays: true, background: true, note: 'everything combined in one image sequence' },
  { name: 'background', label: 'Colour of space', blend: 'Normal', passes: ['background'], overlays: false, background: true, note: 'the colour of space, and the table top in 3D' },
  { name: 'nebula', label: 'Nebula, dust and grain', blend: 'Normal', passes: ['nebula'], overlays: false, background: false, note: 'nebula clouds, dust, paper grain, darkened corners and scan lines, as the look has them' },
  { name: 'grid', label: 'Grid', blend: 'Normal', passes: ['graticule'], overlays: false, background: false, note: 'rings or squares, with their labels' },
  { name: 'regions', label: 'Regions', blend: 'Normal', passes: ['regions'], overlays: false, background: false, note: 'nebulae, hazards, rifts and other named areas; empty if the map has none' },
  { name: 'fills', label: 'Territory fills', blend: 'Normal', passes: ['fills'], overlays: false, background: false, note: 'lower the opacity in Premiere to taste' },
  { name: 'border-glow', label: 'Border glow', blend: 'Normal', passes: ['borderGlow'], overlays: false, background: false, note: 'the light spilling outward from borders; Screen or Add makes it brighter' },
  { name: 'borders', label: 'Border lines', blend: 'Normal', passes: ['borders'], overlays: false, background: false },
  { name: 'routes', label: 'Routes', blend: 'Normal', passes: ['routes'], overlays: false, background: false, note: 'routes with what is written on them and their travellers; empty if the map has no routes' },
  { name: 'stalks', label: 'Stalks', blend: 'Normal', passes: ['stalks'], overlays: false, background: false, note: 'the lines that show how high each star stands, and the edges of the map’s layer' },
  { name: 'star-glow', label: 'Star glow', blend: 'Normal', passes: ['starGlow'], overlays: false, background: false, note: 'the glow and light spikes round the stars; Screen or Add makes it brighter' },
  { name: 'stars', label: 'Stars', blend: 'Normal', passes: ['stars'], overlays: false, background: false, note: 'the stars themselves, their symbols and the rings of who holds them' },
  { name: 'places', label: 'Places', blend: 'Normal', passes: ['places'], overlays: false, background: false, note: 'stations, battles, fleets, markers, free text and range rings; empty if the map has none' },
  { name: 'star-names', label: 'Star names', blend: 'Normal', passes: ['starNames'], overlays: false, background: false },
  { name: 'labels', label: 'Territory names', blend: 'Normal', passes: ['labels'], overlays: false, background: false },
  { name: 'legend', label: 'Legend and titles', blend: 'Normal', passes: ['legend'], overlays: false, background: false, note: 'title block, legend, scale bar, compass and date stamp, as the look turns them on' },
  { name: 'callouts', label: 'Callouts', blend: 'Normal', passes: ['callouts'], overlays: false, background: false, note: 'the shot’s callouts; empty if it has none' },
  { name: 'overlays', label: 'Text overlays', blend: 'Normal', passes: [], overlays: true, background: false, note: 'dates and titles' },
];

/** The blend of a matte pass: it is not stacked but used to pick out one territory. */
export const MATTE_BLEND = 'Track matte';

/**
 * Each layer on its own (D124): a pass for every layer the shot shows, in their order, bottom first: a territory
 * layer's fills and borders, a layer of areas, lines and points, a layer of conditions. For compositing a layer
 * apart (an occupation over the political map, faded in its own time).
 */
export function layerPassDefs(world: World, shot: ShotSettings): ExportPassDef[] {
  return visibleLayers(world, shot).map((id) => {
    const l = world.get('layer', id)!;
    const passes: PassName[] = l.kind === 'partition' ? ['fills', 'borders'] : l.kind === 'field' ? ['fields'] : ['features'];
    return { name: `layer-${id}`, label: `Layer: ${l.name}`, blend: 'Normal', passes, overlays: false, background: false, layerId: id, note: l.kind === 'partition' ? 'its fills and borders' : l.kind === 'field' ? 'its conditions' : 'its areas, lines and points' };
  });
}

/** Every pass a shot can export, in stacking order (bottom first; "All" first, as the list shows it): the kinds, with each layer's own after the land. */
export function passDefsFor(world: World, shot: ShotSettings): ExportPassDef[] {
  if (isStarMap(world.get('map_space', shot.spaceId))) return STAR_PASS_DEFS;
  if (isSpaceMap(world.get('map_space', shot.spaceId))) return SPACE_PASS_DEFS;
  const at = PASS_DEFS.findIndex((d) => d.name === 'land') + 1;
  return [...PASS_DEFS.slice(0, at), ...layerPassDefs(world, shot), ...PASS_DEFS.slice(at)];
}

/** What a shot exports: its own choice, or everything combined ('all') when it has none. */
export function exportPassesOf(shot: ShotSettings): string[] {
  const known = new Set([...PASS_DEFS, ...STAR_PASS_DEFS].map((d) => d.name));
  // (Layer passes are checked against the map's layers when exporting.)
  const chosen = (shot.exportPasses ?? ['all']).filter((p) => known.has(p) || p.startsWith('layer-'));
  return chosen;
}

/** A size in bytes for people: "850 MB", "2.4 GB", "120 KB". */
export function formatBytes(n: number): string {
  if (!(n > 0)) return '0 KB';
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n / 1024, i = 0;
  while (v >= 1000 && i < units.length - 1) { v /= 1024; i++; }
  return `${v >= 100 ? Math.round(v) : v >= 10 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`;
}

/**
 * How the PNG of a map grows with the picture: a picture twice as wide and high takes about two and a
 * half times the bytes, not four times (flat colour packs to next to nothing; outlines and names,
 * which grow with the width, are what is left). Measured on the benchmark projects from 320 to 1920
 * pixels wide: between 2.3 and 2.7 times for every pass, at every size.
 */
const SIZE_GROWTH = 1.35;
/** The bytes of a picture `times` as wide and high as one of `bytes` (see SIZE_GROWTH). */
export function scaledBytes(bytes: number, times: number): number { return bytes * Math.pow(times, SIZE_GROWTH); }

/**
 * About how many bytes an export will write: one frame from the middle of the shot is drawn for each
 * chosen pass and compressed as PNG, then multiplied by the number of frames. The frame is drawn at
 * most 960 pixels wide and its size worked up from that (scaledBytes): drawing it at full size took
 * twice as long, in the middle of work on the shot. Real frames vary, so this is an estimate.
 */
export async function estimateExportBytes(world: World, engine: Engine, shot: ShotSettings, passNames: string[], scale = 1, gone?: () => boolean): Promise<number> {
  // A video (D121): its bit rate over its length.
  if (isVideoFormat(shot.format)) return videoBytes(Math.max(16, Math.round(shot.width * scale)), Math.max(16, Math.round(shot.height * scale)), shot.fps, shot.frames, shot.videoQuality);
  const defs = passDefsFor(world, shot).filter((d) => passNames.includes(d.name));
  if (!defs.length) return 0;
  const W = Math.max(16, Math.round(shot.width * scale)), H = Math.max(16, Math.round(shot.height * scale));
  const k = Math.min(1, 960 / W);
  const w = Math.max(16, Math.round(W * k)), h = Math.max(16, Math.round(H * k));
  if (spaceSettingsOf(world.get('map_space', shot.spaceId))?.catalogue === 'nearby') await loadNearbyStars();
  const basemap = await basemapFor(world, shot.spaceId);
  const frame = Math.floor(shot.frames / 2);
  const terrain = await terrainFor(world, shot.spaceId, shot, frame);
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  // One renderer for all estimates: what it has prepared (outlines, label places) serves the next estimate too.
  estimator ??= new MapRenderer();
  const renderer = estimator;
  renderer.quality = { ...EXPORT_QUALITY };
  renderer.caching = 'off';
  const detail = await detailForFrame(world, shot, frame, w, h, terrain);
  let perFrame = 0;
  for (const def of defs) {
    await galaxyStillReady(world, shot, frame, def, w, h, gone); if (gone?.()) return 0;
    renderFrame(ctx, renderer, world, engine, shot, frame, def, w, h, basemap, terrain, detail);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    perFrame += blob.size;
  }
  // Uncompressed TIFF (D109): four bytes a pixel; ZIP about a fifth more than PNG.
  if (shot.format === 'tiff') return W * H * 4 * defs.length * shot.frames;
  return scaledBytes(perFrame, W / w) * shot.frames * (shot.format === 'tiff-zip' ? 1.2 : 1);
}

let estimator: MapRenderer | null = null;

export function visibleLayers(world: World, shot: ShotSettings): string[] {
  return world.all('layer')
    .filter((l) => l.space_id === shot.spaceId && (l.kind === 'partition' || l.kind === 'field' || isFeatureKind(l.kind)) && (shot.layers.length ? shot.layers.includes(l.id) : !!l.visible))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((l) => l.id);
}

/** Text overlays and the current-events box of a shot frame (the same in the preview and exports). */
export function drawShotOverlays(ctx: CanvasRenderingContext2D, width: number, height: number, world: World, shot: ShotSettings, frame: number, t: Instant, view?: View, engine?: Engine, full = false, keep?: KeepClear | null): OverlayRect[] {
  // (Callouts point at places on the map: where the frame's view shows them, D107.)
  const project = view ? (lon: number, lat: number) => lonLatToScreen(view, lon, lat) as [number, number] | null : undefined;
  // (Dates in the calendar of the shot's map, D149.)
  const cal = calendarOfSpace(world.get('map_space', shot.spaceId));
  const rects = drawOverlays(ctx, width, height, overlaysAt(shot, frame, t, cal, statisticsOf(world.get('map_space', shot.spaceId)), full), width / 1920, DEFAULT_STYLE.font, project, keep);
  const box = eventsBoxOf(shot.eventsBox);
  if (!box.show) return rects;
  const groups = box.groups ? new Set(box.groups) : null;
  // (D9008) By the date the film says, as its texts: while it stands on its last date, what lasts until then is still listed.
  const says = dateSaid(shot, t), opens = shot.standing ? { t: dateAt(shot, 0), seconds: frame / shot.fps } : null;
  const events = currentEvents(world, box, says, (t0) => screenSecondsSince(shot, frame, t0), (id) => eventShown(world, id, groups), engine, opens);
  const r = drawEventsBox(ctx, width, height, width / 1920, box, says, events, cal);
  if (r) rects.push({ id: EVENTS_BOX_ID, ...r });
  return rects;
}

/**
 * The renderer's colours for a shot's look (D108), and whether it needs finishing (a grade, darker
 * edges, paper); null for the classic look as it is (drawn exactly as before looks existed).
 */
export function lookStyles(shot: ShotSettings): { look: Look; style: MapStyle; basemap: BasemapStyle; finish: boolean } | null {
  const look = resolveLook(shot.look);
  if (isPlainLook(look)) return null;
  return { look, style: mapStyleOf(look, DEFAULT_STYLE), basemap: basemapStyleOf(look, DEFAULT_BASEMAP_STYLE), finish: look.grade !== 'none' || look.vignette > 0 || look.grain > 0 || look.blotches };
}

/** The shot's transition settings for one frame, as the renderer takes them. */
export function transitionOptions(shot: ShotSettings, frame: number) {
  const clock = filmClock(shot);
  return {
    ...shotTransitions(shot), secondsSince: clock.since(frame), secondsToEnd: Math.max(0, (shot.frames - 1 - frame) / shot.fps), clockKey: clock.key,
    // (D9006, border moves) The same clock a little earlier: a fast film's steady flow is drawn by it.
    earlier: (seconds: number) => { const f = Math.max(0, frame - seconds * shot.fps); return { t: timeAt(shot, f), secondsSince: clock.since(f), secondsToEnd: Math.max(0, (shot.frames - 1 - f) / shot.fps) }; },
  };
}

/** The basemap a shot's world shows (loaded on first use), or null. */
export async function basemapFor(world: World, spaceId: string): Promise<Basemap | null> {
  // Every detail level is loaded before exporting, so frames never depend on what was loaded when.
  return basemapSourceOf(world.get('map_space', spaceId)) === 'natural-earth' ? loadBasemapDetail(await loadBasemap()) : null;
}

/** Terrain heights and a name for them (for what pictures of them are kept by); Earth's land cover when the look needs it (D100). */
export interface Ground {
  grid: ElevationGrid; key: string; cover?: TerrainCover | null; paleo?: PaleoSet;
  /** A simulated planet's history (D156): the key its pictures are kept by; and its land seen from space through it (D167). */
  sim?: string; covers?: CoverSet | null;
  /** (D271) The water running off its land at each of its history's pictures, youngest first: its rivers follow it. */
  runoffs?: Array<RiverRain | null>;
  /** (D277) Its relief at about 5 km, where made: today's frames are drawn from it, and close in from its close-ups. */
  relief?: ReliefMap | null; reliefKey?: string;
  /** (D288) The planet whose relief it is: its close-ups. */
  simDef?: PlanetDefinition;
  /** (Map Studio, D4009) With the satellite colours: the whole planet's land in detail coloured by the close-in rule. */
  mapCover?: TerrainCover | null;
  /** (Map Studio, D4040) On a map made by hand: its land built from the real Earth, drawn in the frames whose heights are those it was built from (`handAt`). */
  hand?: { relief: ReliefMap; key: string; def: PlanetDefinition };
}
/** (D4040) The built land of a map made by hand at a moment, as the map on screen shows it (`terrainOf`, store.ts), or null: its own ground then. */
function handAt(ground: Ground | null, space: MapSpaceRow | null | undefined, t: Instant): Ground | null {
  const h = ground?.hand;
  return h && handLandOf(space, t)?.land?.of === h.def.land!.of ? { ...ground!, grid: h.relief.base!, key: h.key } : null;
}

/**
 * (D693) Which of a planet's pictures (its climate, colours and run-off at each moment of its history, each some seconds'
 * work) a shot shows: those either side of its moments, its today alone in a story's years. With no shot, all.
 */
export function picturesShown(set: Pick<PaleoSet, 'ages'>, shot: ShotSettings | null): boolean[] {
  const on = set.ages.map((_, i) => !shot || i === 0);
  if (shot) for (let k = 0; k < Math.max(1, shot.frames); k++) {
    const { a, b, f } = paleoBetween(set, planetAgeOf(timeAt(shot, k)));
    on[a] = true;
    if (f > 0) on[b] = true;
  }
  return on;
}

/**
 * The terrain a shot's world needs in exports, or null: a generated planet's always (D97, made on
 * first use); Earth's (loaded on first use) when its terrain is shown (D95) or its sea level changes
 * over time (D96), with its land cover in the satellite look (D100). (D1166) `frame`: the shot's frame drawn next, by
 * whoever can wait for it: a planet's rivers are then made before it too. (The globe's map does not say one: it gives a
 * picture up whose date has moved on meanwhile.)
 */
export async function terrainFor(world: World, spaceId: string, shot: ShotSettings | null = null, frame: number | null = null): Promise<Ground | null> {
  const space = world.get('map_space', spaceId);
  const planet = planetOf(space);
  if (planet) {
    const look = terrainLook(space), radiusKm = (space?.radius_m ?? 6371008.8) / 1000;
    // (Map Studio, D4040) Its land built from the real Earth, where that was asked for and is kept.
    const def = handLandKept(space), built = def ? (await loadBestRelief(def).catch(() => null))?.relief : null, hand = def && built?.base ? { relief: built, key: `${BUILT}${reliefKey(def)}`, def } : null;
    if (hand && shown(space, 'export', 'lakes')) await makeLakes(hand.def, hand.relief).catch(() => null);
    const plain: Ground = { grid: await planetTerrain(planet), key: planetKey(planet), ...(hand ? { hand } : {}) };
    const { grid, key } = handAt(plain, space, shot ? timeAt(shot, frame ?? 0) : { day: Infinity, ms: 0 }) ?? plain, more = { grid: plain.grid, key: plain.key, ...(hand ? { hand } : {}) };
    if (shot && frame !== null) await riversFor(world, shot, frame, plain);
    // Coloured by the climate models (D169): worked out once for the shot, on its heights at its first frame.
    if (look?.climate && shown(space, 'export', 'terrain') && PALETTES[look.palette].cover && !PALETTES[look.palette].own) {
      const carved = sculpted(grid, key, stampsAt(sculptOf(space), shot ? timeAt(shot, 0) : { day: Infinity, ms: 0 }), radiusKm);
      const c = await quickPlanetCover(planet, radiusKm, carved.grid);
      return { ...more, cover: c ? { ...c, key: `quick-cover:${carved.key}:${radiusKm}` } : null };
    }
    // (D1165: its land's colours ready before the frames ask for them at once, made in pieces that leave the page free.)
    if (look && shown(space, 'export', 'terrain') && PALETTES[look.palette].cover) {
      const carved = sculpted(grid, key, stampsAt(sculptOf(space), shot ? timeAt(shot, frame ?? 0) : { day: Infinity, ms: 0 }), radiusKm);
      await coverReady(carved.grid, carved.key, radiusKm, landClimateOf(planet), !!PALETTES[look.palette].own);
    }
    return more;
  }
  // (The Earth through geological time, D134: each frame takes the heights of its moment, see frameSetup.)
  if (isPaleoEarth(space)) { const p = await loadPaleo(); return { grid: p.grids[0], key: paleoGridAt(p, 0).key, paleo: p }; }
  // A simulated planet (D156): its history, made in workers (or reused), each frame taking its moment's heights.
  const sim = simOf(space);
  const look = terrainLook(space), shownLook = !!look && shown(space, 'export', 'terrain');
  if (sim) {
    const r = await simTerrain(sim);
    // (Its biomes at each of its pictures, when the look colours the land by them: D167.)
    const own = shownLook && PALETTES[look.palette].own && !ownRock(sim); // (Map Studio, D4015: an airless or molten world keeps its own rock's colours)
    const only = picturesShown(r.set, shot);
    const covers = shownLook && PALETTES[look.palette].cover ? await (own ? simMapCovers : simCovers)(sim, r.set.ages, { only }) : null;
    // (And, for the second calculation, the water running off its land at each of them, for its rivers: D271.)
    const runoffs = sim.engine === 2 && shown(space, 'export', 'rivers') ? await Promise.all(r.set.ages.map((_, i) => (only[i] ? simRunoff(sim, { frame: simCoverFrame(i, r.set.ages.length) }) : null))) : null;
    // (Its relief at about 5 km, where made: D277, the finest made, D285; with its ground's colours where the look
    // colours the land, D279.)
    const best = sim.engine === 2 ? await loadBestRelief(sim).catch(() => null) : null, relief = best?.relief ?? null;
    if (relief && covers && !relief.groundBase) await makeGround(sim, relief).catch(() => null);
    // (D338: and its lakes as shapes, where the map shows lakes.)
    if (relief && shown(space, 'export', 'lakes') && !relief.lakeShapes) await makeLakes(sim, relief).catch(() => null);
    // (Map Studio, D4009: with the satellite colours, today's land in detail coloured from its own heights.)
    const mapCover = relief?.base && best && covers && own ? await simWholeCoverNow(sim, relief.base, `sim:${r.key}:paleo:0.0000:relief:${reliefKey(sim, best.quality)}${relief.lakes ? ':lakes' : ''}`).catch(() => null) : null;
    const got: Ground = { grid: r.set.grids[0], key: `sim:${r.key}:${paleoGridAt(r.set, 0).key}`, paleo: r.set, sim: r.key, covers, ...(runoffs ? { runoffs } : {}), ...(best ? { relief: best.relief, reliefKey: reliefKey(sim, best.quality), simDef: sim } : {}), ...(mapCover ? { mapCover } : {}) };
    if (shot && frame !== null) await riversFor(world, shot, frame, got);
    return got;
  }
  // (Conditions spreading over the terrain need its heights too, D103.)
  const fields = world.all('layer').some((l) => l.kind === 'field' && l.space_id === spaceId);
  // (And fronts that mind the land, D142.)
  const fronts = !!shot && frontsMindLand(world, shotTransitions(shot));
  if (!shownLook && !seaLevelPoints(space).length && !sculptOf(space).length && !fields && !fronts) return null;
  return { grid: await loadEarthTerrain(), key: EARTH_TERRAIN_KEY, cover: shownLook && PALETTES[look.palette].cover ? await (PALETTES[look.palette].own ? loadEarthMapColour() : loadEarthCover())
    : shownLook && PALETTES[look.palette].glaciers ? await loadEarthIce() : null }; // (D2001: its mapped ice, laid over the colours by height)
}

// ---- Star maps (see star-map-renderer.ts): their shots' themes, cues and layers, mattes and stills.

/** The theme a star map's shot is drawn with when it has one of its own (null: the map's own look). */
export function shotTheme(world: World, shot: ShotSettings): Theme | null {
  const space = world.get('map_space', shot.spaceId);
  if (!shot.theme || !isStarMap(space)) return null;
  const theme = findTheme(shot.theme, mapLook(space), themeLibrary(world));
  return theme.id === shot.theme ? theme : null;
}

/**
 * The layers of a star map's frame that a shot draws, from the ones asked for: the shot's switches leave some
 * out, and a combined pass or preview with a transparent background has no space or nebula behind it.
 */
export function shotPasses(shot: ShotSettings, wanted: readonly PassName[], clearBehind: boolean): Set<PassName> {
  const hide = new Set(shot.hide ?? []);
  return new Set(wanted.filter((p) => (p !== 'graticule' || shot.graticule) && (p !== 'labels' || shot.labels) && !hide.has(p) && !(clearBehind && p === 'nebula')));
}

/**
 * Everything a frame of a star map's shot is drawn with: its moment of history, its camera, and the options of
 * the renderer (the shot's layers, its theme, its look and its cues). The preview on screen and every export
 * use this one function, so what is seen is what is exported.
 */
export function shotFrame(world: World, shot: ShotSettings, frame: number, passes: Set<PassName>, transparent: boolean): { t: Instant; camera: Camera; opts: RenderOptions } {
  return {
    t: timeAt(shot, frame),
    camera: cameraAt(shot, frame),
    // (D6016) A star map in Deep space is drawn so in every picture of a shot, worked out finely (star-space-out.ts).
    opts: { passes, transparent, layerIds: visibleLayers(world, shot), basemap: null, lookTheme: shotTheme(world, shot), lookOver: shot.lookSet ?? null, shot: cuesAt(shot, frame), deepSpace: { moving: false, out: true }, dateShown: shot.overlays.some((o) => o.kind === 'date' && frame >= o.inFrame && frame <= o.outFrame) },
  };
}

/** Draw one frame of one pass of a star map's shot with a view (the view may be larger than the canvas: a still is drawn in strips). */
function drawStarFrame(ctx: CanvasRenderingContext2D, renderer: MapRenderer, world: World, engine: Engine, shot: ShotSettings, frame: number, def: ExportPassDef, view: View): void {
  const all = def.name === 'all';
  const transparent = all ? shot.transparent : !def.background;
  const passes = shotPasses(shot, def.passes, all && shot.transparent);
  const { t, opts } = shotFrame(world, shot, frame, passes, transparent);
  if (passes.size) renderer.render(ctx, view, world, engine, shot.spaceId, t, def.matte ? { ...opts, matte: def.matte } : opts);
  // (D6009) The date keeps clear of a look's frame and of its panels, whichever layers this picture holds.
  if (def.overlays) drawShotOverlays(ctx, view.width, view.height, world, shot, frame, t, view, engine, false, shot.overlays.some((o) => o.kind === 'date') ? renderer.stars.keepClear(view, world, engine, shot.spaceId, t, opts) : null);
}

/** Whether a shot's star map shows stars that came from the catalogue of real stars (its exports then credit the catalogue). */
export function showsRealStars(world: World, spaceId: string): boolean {
  return isStarMap(world.get('map_space', spaceId)) && starScene(world, spaceId).hasReal;
}

/** The powers that hold territory in a shot (at its start, middle or end), for one matte each. */
export function mattePowers(world: World, engine: Engine, shot: ShotSettings): Array<{ id: string; name: string }> {
  const ids = new Set<string>();
  const star = isStarMap(world.get('map_space', shot.spaceId));
  for (const layerId of visibleLayers(world, shot)) for (const f of [0, Math.floor((shot.frames - 1) / 2), shot.frames - 1]) {
    if (world.get('layer', layerId)?.kind !== 'partition') continue;
    const t = timeAt(shot, f);
    if (star) { for (const p of borderScene(world, engine, shot.spaceId, layerId, t)?.powers ?? []) if (!p.hidden) ids.add(p.id); }
    else for (const st of engine.partitionState(shot.spaceId, layerId, t).values()) if (st.value) ids.add(st.value);
  }
  return [...ids].map((id) => ({ id, name: world.get('entity', id)?.name ?? id })).sort((a, b) => a.name.localeCompare(b.name));
}

/** One matte pass per power: white where the power holds territory, nothing elsewhere. */
export function matteDefs(powers: Array<{ id: string; name: string }>): ExportPassDef[] {
  const used = new Set<string>();
  return powers.map((p) => {
    let name = `matte-${p.name.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '') || p.id}`;
    for (let n = 2; used.has(name); n++) name = `${name}-${n}`;
    used.add(name);
    return { name, label: `Matte: ${p.name}`, blend: MATTE_BLEND, passes: ['fills'] as PassName[], overlays: false, background: false, matte: p.id, note: `white where ${p.name} holds territory; use it as a track matte (alpha or luma) to grade that territory alone` };
  });
}

/** What a frame close in on the Earth is drawn with: finer heights (D101) and the photographs of the place (D138). */
export interface CloseUp { heights: DetailGrid | null; photo: PhotoRegion | null }

/**
 * Close in on the Earth: the finer heights for a frame's view (D101) and, in the satellite look, its
 * photographs (D138), once their tiles are in (each null where it is not wanted: another world, turned off
 * in the look, or zoomed out; null when neither is). (D360) `part`: for that part of the frame alone
 * ([x, y, width, height] in its pixels), a piece of a poster: its own heights, as fine as the whole frame's.
 */
export async function detailForFrame(world: World, shot: ShotSettings, frame: number, width: number, height: number, ground: Ground | null, part?: readonly [number, number, number, number]): Promise<CloseUp | null> {
  const space = world.get('map_space', shot.spaceId), look = terrainLook(space);
  // (Map Studio, D4040) A map made by hand, its land built from the real Earth: that land's close-ups.
  const hand = handAt(ground, space, timeAt(shot, frame))?.hand;
  if (hand) ground = { grid: hand.relief.base!, key: hand.key, relief: hand.relief, reliefKey: reliefKey(hand.def), simDef: hand.def };
  // A simulated planet today (D277): close in, its relief's close-ups (none where the frame's heights are sculpted).
  if (ground?.relief && look && (hand || (ageOf(timeAt(shot, frame)) < 0.5 && !stampsAt(sculptOf(space), timeAt(shot, frame)).length))) {
    const radius = (space?.radius_m ?? 6371008.8) / 1000, view = makeView(cameraAt(shot, frame), width, height);
    const shows = viewBounds(view), around = shows && viewBounds(view, 0.25);
    const mpp = metresPerPixel(view, radius);
    if (!shows || !around || mpp >= RELIEF_CLOSE_M) return null;
    // (D288) Closer in than the relief's cells: the frame's own close-up (made where it is not kept, then kept).
    const level = closeLevelFor(ground.relief, mpp), region = level !== null ? viewBounds(view, 0.1) : null;
    // (Map Studio, D4005: with the satellite colours the close-ups carry no colours of their own.)
    const own = PALETTES[look.palette].own && !(ground.simDef && ownRock(ground.simDef));
    const coarse = own ? null : coverPicture(ground.covers?.covers[0]);
    const heights = level !== null && region && ground.simDef ? await closeUpNow(ground.simDef, ground.relief, shows, region, level, coarse, shown(space, 'export', 'grain')) : reliefDetailNow(ground.relief, ground.reliefKey ?? '', shows, around, 2048, coarse, shown(space, 'export', 'grain'));
    // (Map Studio, D4009) With the satellite colours, their land coloured from their own heights and the planet's climate.
    wearColours(heights, look.colours && own && !hand && ground.simDef && shown(space, 'export', 'terrain') ? await simCloseColoursNow(ground.simDef, heights) : null);
    return { heights, photo: null };
  }
  if (!ground || !look || terrainSourceOf(space) !== 'earth') return null;
  const radius = (space?.radius_m ?? 6371008.8) / 1000;
  const view = makeView(cameraAt(shot, frame), width, height);
  const bounds = (margin: number) => (part ? partBounds(view, part, margin) : viewBounds(view, margin));
  const shows = bounds(0), around = shows && bounds(0.25);
  if (!shows || !around) return null;
  // (The heights' and photographs' sharpness as for the whole frame, so that a poster's pieces meet without a seam.)
  const mpp = metresPerPixel(view, radius);
  let heights: DetailGrid | null = null, photo: PhotoRegion | null = null;
  if (look.detail) {
    const carved = sculpted(ground.grid, ground.key, stampsAt(sculptOf(space), timeAt(shot, frame)), radius);
    // (D358) Our own overview, once made: zooms 6 and coarser from it.
    const own = !!(await refreshPrepared())?.overview;
    const need = detailNeed(bounds(0.1) ?? around, mpp, 900, null, own);
    heights = need ? await detailNow(shows, need, carved) : null;
    // (Map Studio, D4004) With the satellite colours, the finer heights' land in its own colours.
    if (heights) {
      // (D2001: and in the looks that colour it by its height, its mapped ice alone.)
      const c = !look.colours || !shown(space, 'export', 'terrain') ? null : PALETTES[look.palette].own ? await closeColoursNow(heights) : PALETTES[look.palette].glaciers ? await closeIceNow(heights) : null;
      if (c) heights.colour = c; else delete heights.colour;
    }
  }
  if (look.photo && look.colours && PALETTES[look.palette].cover && ground.cover?.photo && shown(space, 'export', 'terrain')) {
    const need = photoNeed(around, metresPerPixel(view, 6371.0088) / METRES_PER_DEGREE, 300);
    photo = need ? await photoNow(shows, need) : null;
  }
  return heights || photo ? { heights, photo } : null;
}

/** Render one frame of one pass into a 2D context of the given size (`detail`: from detailForFrame). */
export function renderFrame(ctx: CanvasRenderingContext2D, renderer: MapRenderer, world0: World, engine: Engine, shot: ShotSettings, frame: number, def: ExportPassDef, width: number, height: number, basemap: Basemap | null = null, ground: Ground | null = null, detail: CloseUp | null = null, lookPx = 1, galaxy: GalaxyFrames | null = null): void {
  // (With the shot's own looks, and its keyed settings at the frame, D239, D240.)
  const world = shotLooksAt(world0, shot, frame);
  const space = world.get('map_space', shot.spaceId);
  if (isSpaceMap(space)) { drawSpaceFrame(ctx, world, engine, shot, frame, def, width, height, true, galaxy); return; }
  if (isStarMap(space)) { ctx.clearRect(0, 0, width, height); drawStarFrame(ctx, renderer, world, engine, shot, frame, def, makeView(cameraAt(shot, frame), width, height)); return; }
  const { view, t, options, ls } = frameSetup(world, shot, frame, def, width, height, basemap, ground, detail, engine, lookPx);
  ctx.clearRect(0, 0, width, height);
  if (options.passes.size) {
    renderer.render(ctx, view, world, engine, shot.spaceId, t, options);
    // The look's finish (D108): its grade, darker edges and paper, over the map and under the texts.
    if (ls?.finish) finishLook(ctx, 0, 0, width, height, ls.look, width / 1920);
  }
  if (def.overlays) drawShotOverlays(ctx, width, height, world, shot, frame, t, view, engine);
}

/**
 * A frame as exported: with the shot's motion blur (D185), the average of pictures drawn at moments about it
 * (each with its videos at that moment); without, the frame itself.
 */
async function exportFrame(ctx: CanvasRenderingContext2D, renderer: MapRenderer, world: World, engine: Engine, shot: ShotSettings, frame: number, def: ExportPassDef, width: number, height: number, basemap: Basemap | null, ground: Ground | null, detail: CloseUp | null, videoFills: Parameters<typeof prepareVideos>[0], galaxy: GalaxyFrames | null = null): Promise<void> {
  const blur = motionBlurOf(shot.motionBlur);
  if (!blur) {
    if (videoFills.length) await prepareVideos(videoFills, frame / shot.fps);
    await galaxyFrameReady(galaxy, world, shot, frame, def, width, height);
    await riversFor(world, shot, frame, ground);
    renderFrame(ctx, renderer, world, engine, shot, frame, def, width, height, basemap, ground, detail, 1, galaxy);
    return;
  }
  const avg = new FrameAverage(width * height * 4);
  for (const at of blurMoments(frame, blur, shot.frames)) {
    if (videoFills.length) await prepareVideos(videoFills, at / shot.fps);
    await galaxyFrameReady(galaxy, world, shot, at, def, width, height);
    await riversFor(world, shot, at, ground);
    renderFrame(ctx, renderer, world, engine, shot, at, def, width, height, basemap, ground, detail, 1, galaxy);
    avg.add(ctx.getImageData(0, 0, width, height).data);
  }
  const out = ctx.createImageData(width, height);
  avg.write(out.data);
  ctx.putImageData(out, 0, 0);
}

/**
 * (D1166) A planet's rivers as a frame will ask for them (`frameSetup`, below: by the heights and the run-off of the
 * frame's moment), worked out before it is drawn, a few milliseconds at a time: the page is not held while they are made.
 */
export async function riversFor(world: World, shot: ShotSettings, frame: number, ground: Ground | null): Promise<RiverLines | null> {
  const space = world.get('map_space', shot.spaceId), planet = planetOf(space);
  if (!ground || !(planet || ground.sim) || !shown(space, 'export', 'rivers') || !runsRivers(planet)) return null;
  const t = timeAt(shot, frame), age = ageOf(t), ages = ground.paleo?.ages ?? [], relief = age < 0.5 ? ground.relief : null;
  const nearest = ages.reduce((near, a, k) => (Math.abs(a - age) < Math.abs(ages[near] - age) ? k : near), 0);
  const past = ground.paleo && !relief?.base ? paleoGridAt(ground.paleo, planetAgeOf(t)) : null;
  const at = relief?.base ? { grid: relief.base, key: `sim:${ground.sim}:paleo:0.0000:relief:${ground.reliefKey}${relief.lakes ? ':lakes' : ''}` }
    : past ? { grid: past.grid, key: `sim:${ground.sim}:${past.key}` } : handAt(ground, space, t) ?? ground;
  const carved = sculpted(at.grid, at.key, stampsAt(sculptOf(space), t), (space?.radius_m ?? 6371008.8) / 1000);
  return riversReady(carved.grid, carved.key, ground.runoffs?.[nearest] ?? null);
}

/**
 * What a frame of a pass is drawn with: its view, its moment and the renderer's options (the passes
 * the shot and the map show among the pass's own), and the shot's look. (Exports and SVG frames, D115.)
 */
export function frameSetup(world: World, shot: ShotSettings, frame: number, def: ExportPassDef, width: number, height: number, basemap: Basemap | null = null, ground: Ground | null = null, detail: CloseUp | null = null, engine?: Engine, lookPx = 1): { view: View; t: Instant; options: RenderOptions; ls: ReturnType<typeof lookStyles> } {
  const t = timeAt(shot, frame);
  const space = world.get('map_space', shot.spaceId);
  const view = makeView(cameraAt(shot, frame), width, height);
  // The Earth through geological time (D134): the heights of the frame's moment, and the sea of the last glacial cycle.
  const simKey = ground?.sim, coverSet = ground?.covers ?? null, paleo = ground?.paleo ? paleoGridAt(ground.paleo, simKey ? planetAgeOf(t) : ageOf(t)) : null;
  // (D271: the run-off of the history's picture nearest the frame's moment.)
  const runoffs = ground?.runoffs ?? null, ages = ground?.paleo?.ages ?? [];
  let nearest = 0;
  for (let k = 1; k < ages.length; k++) if (Math.abs(ages[k] - ageOf(t)) < Math.abs(ages[nearest] - ageOf(t))) nearest = k;
  const rain = runoffs ? runoffs[nearest] ?? null : null;
  // (A simulated planet today, where its relief is made: D277.)
  const relief = ground?.relief?.base && ageOf(t) < 0.5 ? ground.relief : null;
  // (And its ground's colours, where made: D279.)
  // (D352: with the land's fine pattern where the map's exports show it.)
  const grain = shown(space, 'export', 'grain') && relief?.groundBaseFine ? relief.groundBaseFine : null;
  // (Map Studio, D4005: not with the satellite colours, whose land is coloured from the planet's climate.)
  const groundCover = relief?.groundBase && ground && !PALETTES[terrainLook(space)?.palette ?? 'natural'].own ? { ...(grain ?? relief.groundBase), key: `ground:${ground.reliefKey}:${GROUND_VERSION}${grain ? ':grain' : ''}`, ice: true, trueLight: true }
    : relief && ground?.mapCover && PALETTES[terrainLook(space)?.palette ?? 'natural'].own ? ground.mapCover : null; // (Map Studio, D4009)
  if (relief && ground) ground = { grid: relief.base!, key: `sim:${simKey}:paleo:0.0000:relief:${ground.reliefKey}${relief.lakes ? ':lakes' : ''}` };
  else if (paleo && ground) ground = { grid: paleo.grid, key: simKey ? `sim:${simKey}:${paleo.key}` : paleo.key };
  // (Map Studio, D4040: a map made by hand, its land built from the real Earth.)
  const hand = handAt(ground, space, t);
  if (hand) ground = hand;
  // (Map Studio, D4030) A planet's heights shaded near its poles as the map on screen shades them (D621: `terrainOf`, store.ts), whether it has been shown yet or not.
  if (ground && (simKey || planetOf(space))) ground.grid.evenCells = true;
  // (The seas of the ice ages are the Earth's; a simulated planet's sea is in its own heights.)
  const glacial = paleo && !simKey ? glacialSeaAt(ageOf(t)) : 0;
  // What the map shows in exports (D84), on top of the shot's own choices.
  const on = (k: Parameters<typeof shown>[2]) => shown(space, 'export', k);
  const labels = !!shot.labels && on('names'), cities = shot.cities !== false && on('cities');
  const look = terrainLook(space), terrainShown = !!look && on('terrain');
  const seaPoints = seaLevelPoints(space);
  // Sculpting (D98): the strokes holding at the frame's moment, applied to the heights.
  const strokes = stampsAt(sculptOf(space), t);
  const fieldsHere = world.all('layer').some((l) => l.kind === 'field' && l.space_id === shot.spaceId);
  const carved = ground && (terrainShown || seaPoints.length || planetOf(space) || paleo || strokes.length || fieldsHere || frontsMindLand(world, shotTransitions(shot))) ? sculpted(ground.grid, ground.key, strokes, (space?.radius_m ?? 6371008.8) / 1000) : null;
  const rivers = carved && (planetOf(space) || simKey) && on('rivers') && runsRivers(planetOf(space)) ? riversNow(carved.grid, carved.key, rain) : null;
  // The land's colours in the satellite look (D100): Earth's land cover, or the planet's biomes.
  const planet = planetOf(space);
  const bare = carved && terrainShown && PALETTES[look.palette].cover
    ? (planet ? ground?.cover ?? coverNow(carved.grid, carved.key, (space?.radius_m ?? 6371008.8) / 1000, landClimateOf(planet), !!PALETTES[look.palette].own) : groundCover ?? (coverSet ? coverAt(coverSet, ageOf(t)) ?? coverSet.covers[0] : ground?.cover?.over ? null : ground?.cover ?? null))
    : null;
  // (With the biomes painted over it, D169. D2001: or the Earth's mapped ice, laid over the colours by height.)
  const cover = bare ? paintedCover(bare, strokes, (space?.radius_m ?? 6371008.8) / 1000, !!look && !!PALETTES[look.palette].own) : terrainShown && PALETTES[look.palette].glaciers && ground?.cover?.over ? ground.cover : null;
  const terrain = carved ? { grid: carved.grid, key: carved.key, look: terrainShown ? look : null, seaLevel: seaLevelAt(seaPoints, t) + glacial, override: carved.touched && basemap ? { data: carved.touched, key: carved.key } : null, rivers, drawnRivers: carved.rivers, lakes: (hand?.hand?.relief ?? relief)?.lakeShapes && on('lakes') ? (hand?.hand?.relief ?? relief)!.lakeShapes! : null, cover, detail: detail?.heights ?? null, photo: detail?.photo ?? null, ...(lookPx > 1 ? { lookPx } : {}) } : null;
  const passes = new Set<PassName>(def.passes.filter((p) => (p !== 'graticule' || (shot.graticule && on('graticule'))) && (p !== 'labels' || labels) && (p !== 'characters' || (shot.characters !== false && on('characters'))) && (p !== 'cities' || cities) && (p !== 'borders' || on('borders')) && (p !== 'features' || on('features')) && (p !== 'fields' || on('fields')) && (p !== 'terrain' || !!terrain?.look)));
  const transparent = def.name === 'all' ? shot.transparent : !def.background;
  const ls = lookStyles(shot);
  // (Names keep clear of the frame's texts, in every pass: the texts lie over all of them, D178.)
  const keepOut = labels || cities ? overlayKeepOut(world, shot, frame, t, width, height, view, engine) : undefined;
  return { view, t, ls, options: { passes, transparent, layerIds: def.layerId ? [def.layerId] : visibleLayers(world, shot), ...(def.layerId ? { clockLayers: visibleLayers(world, shot) } : {}), basemap, transitions: transitionOptions(shot, frame), mediaSeconds: frame / shot.fps, mediaChannel: 'export', trails: !!shot.trails, trailsSince: trailsStart(shot), layout: { labels, cities }, show: { lakes: on('lakes'), coastline: on('coastline'), rivers: on('rivers'), minLakeKm2: minLakeKm2(space) }, terrain, style: ls?.style, basemapStyle: ls?.basemap, keepOut } };
}

let measuring: CanvasRenderingContext2D | null = null;

/**
 * The boxes a shot's texts will cover in a frame (west, north, east, south, in the frame's pixels), measured by
 * laying them out on a small canvas of their own: the names on the map keep clear of them (D178).
 */
export function overlayKeepOut(world: World, shot: ShotSettings, frame: number, t: Instant, width: number, height: number, view?: View, engine?: Engine): Array<[number, number, number, number]> {
  if (typeof OffscreenCanvas === 'undefined') return [];
  measuring ??= new OffscreenCanvas(8, 8).getContext('2d') as unknown as CanvasRenderingContext2D;
  if (!measuring) return [];
  measuring.save();
  try {
    return drawShotOverlays(measuring, width, height, world, shot, frame, t, view, engine).map((r): [number, number, number, number] => [r.x, r.y, r.x + r.w, r.y + r.h]);
  } finally { measuring.restore(); }
}

/** How many samples a frame of a galaxy in three dimensions takes in an export (D434). */
const GALAXY_STILL_SAMPLES = 32;

/**
 * What a galaxy map's frames need before the first is drawn (D434): the render's picture where the shot looks at it
 * flat; where the graphics card cannot draw the galaxy in three dimensions, its flat picture made at full detail.
 */
export async function galaxyFramesReady(galaxy: GalaxySettings | undefined, shot: ShotSettings): Promise<void> {
  if (!galaxy) return;
  const render = currentRender(galaxy);
  if (render && isPictureCamera(cameraAt(shot, 0))) await preloadImages([render.file]);
  else if (!galaxyVolume()) await galaxyImageReady(galaxy, true).catch(() => null);
}

/** (D910) What a frame's galaxy in three dimensions is drawn with: as the renderer lays it (light as opacity on a see-through frame or a light sky). */
function galaxyNeedOf(galaxy: GalaxySettings, sky: SkyLook | undefined, view: SpaceView, transparent: boolean): GalaxyNeed {
  return { galaxy, look: appearanceOf(galaxy.appearance), view, alpha: galaxyAlpha(sky, transparent) };
}

/**
 * (D910) What a pass's frame needs of its galaxy through the one final path: null where it draws none in three
 * dimensions (another kind of map; the render seen flat; a pass of names, realms or lanes; no graphics card).
 * `world` with the shot's looks at the frame.
 */
export function galaxyNeedAt(world: World, shot: ShotSettings, frame: number, def: ExportPassDef, width: number, height: number, transparent?: boolean): GalaxyNeed | null {
  const settings = spaceSettingsOf(world.get('map_space', shot.spaceId));
  if (!isSpaceMap(world.get('map_space', shot.spaceId)) || settings?.catalogue !== 'galaxy' || !settings.galaxy || !galaxyVolume()) return null;
  const all = def.name === 'all';
  if (!all && !def.passes.includes('background')) return null;
  const scene = spaceScene(settings, timeAt(shot, frame));
  const camera = cameraAt(shot, frame), galaxy = scene.galaxy;
  if (!galaxy || (currentRender(galaxy) && isPictureCamera(camera))) return null;
  const view = makeSpaceView(camera, width, height, scene.radius, !!settings.look?.chart || !!scene.row, galaxyLens(galaxy));
  return galaxyNeedOf(galaxy, settings.look, view, transparent ?? (all ? shot.transparent : !def.background));
}

/** (D3030) The galaxy of a frame that is not drawn through the one final path (the estimate of a shot's size; "Draft (as today)" of a galaxy kept from before) made before the frame is, the page going on meanwhile. */
async function galaxyStillReady(world0: World, shot: ShotSettings, frame: number, def: ExportPassDef, width: number, height: number, gone?: () => boolean): Promise<void> {
  const need = galaxyNeedAt(shotLooksAt(world0, shot, frame), shot, frame, def, width, height);
  if (need) await galaxyVolume()?.stillSoon(need.galaxy, need.look, need.view, 1, need.alpha, GALAXY_STILL_SAMPLES, gone);
}

/** (D910) A frame's galaxy drawn through the one final path before the frame is drawn, where the shot asks for it. */
async function galaxyFrameReady(frames: GalaxyFrames | null, world0: World, shot: ShotSettings, frame: number, def: ExportPassDef, width: number, height: number): Promise<void> {
  if (!frames) return galaxyStillReady(world0, shot, frame, def, width, height);
  const needAt = (at: number): GalaxyNeed | null => galaxyNeedAt(shotLooksAt(world0, shot, at), shot, at, def, width, height), need = needAt(frame);
  // (D3014: where the camera moves, look 6 is told of the frames before and after this one)
  const own = need && draws6(need.galaxy) ? JSON.stringify(cameraAt(shot, frame)) : '', other = (at: number) => { const n = JSON.stringify(cameraAt(shot, at)) === own ? null : needAt(at); return n && shotOf(n.view, 1); };
  if (need) await frames.ready(need, own ? shotsAbout(other, frame, shot.frames, shot.fps) : undefined);
}

/**
 * (D910) A shot's galaxy frames for one export, where its map is a galaxy drawn in three dimensions and the shot asks for
 * the one final path (not "Draft (as today)"); end them when the export ends.
 */
export function galaxyFramesOfShot(world: World, shot: ShotSettings, isCancelled?: () => boolean): GalaxyFrames | null {
  const space = world.get('map_space', shot.spaceId);
  if (!isSpaceMap(space) || spaceSettingsOf(space)?.catalogue !== 'galaxy' || !galaxyVolume()) return null;
  return galaxyFramesFor(shot, { isCancelled }, spaceSettingsOf(space)?.galaxy);
}

/** (D3014) The galaxy of a small picture (`drawSpaceFrame` with `small`), made before that is drawn where it takes a moment (look 6); its render's picture loaded, where that is looked at. */
export async function galaxySmallReady(world: World, shot: ShotSettings, frame: number, width: number, height: number): Promise<void> {
  const settings = shot.spaceSeen ?? spaceSettingsOf(world.get('map_space', shot.spaceId)), scene = spaceScene(settings, timeAt(shot, frame)), galaxy = scene.galaxy, camera = cameraAt(shot, frame), look = settings?.look, render = currentRender(galaxy);
  if (render && isPictureCamera(camera)) return preloadImages([render.file]);
  if (!galaxy) return;
  // (D3030: one of the looks before too, which took the page's time as it was drawn.)
  await galaxyVolume()?.thumbSoon(galaxy, appearanceOf(galaxy.appearance), makeSpaceView(camera, width, height, spaceReach(scene, width, height, camera.rotation), !!look?.chart || !!scene.row, galaxyLens(galaxy)), { over: true, alpha: galaxyAlpha(look, shot.transparent) });
}

/** One space renderer for exports (it keeps nothing between frames but where it drew). */
let spaceRenderer: SpaceRenderer | null = null;

/**
 * A frame of a space map (D110): the stars from the shot's camera (`finish`: with the look's finish). "All" draws everything; the
 * background pass the dark sky, the far stars and the rings; the labels pass the names; the texts
 * pass the texts. Other passes are empty on a space map. (D671) `small`: a little picture of it (a note's, in Plan), its
 * stars and lines this much larger than so small a frame would have them, and a galaxy by the small pictures' own lane.
 * Told back: where places are on it.
 */
export function drawSpaceFrame(ctx: CanvasRenderingContext2D, world: World, engine: Engine, shot: ShotSettings, frame: number, def: ExportPassDef, width: number, height: number, finish = true, frames: GalaxyFrames | null = null, bare = false, small = 0): SpaceView {
  const t = timeAt(shot, frame);
  const settings = shot.spaceSeen ?? spaceSettingsOf(world.get('map_space', shot.spaceId));
  const scene = spaceScene(settings, t);
  const look = settings?.look;
  // A galaxy (D434): its render where the shot looks at it flat, else in three dimensions (its flat picture where the
  // graphics card cannot draw that). (D910) In three dimensions, the frame's picture drawn through the one final path
  // where the shot asks for it (the same picture in every pass), else today's quick picture ("Draft (as today)").
  const camera = cameraAt(shot, frame), galaxy = scene.galaxy;
  const render = galaxy ? currentRender(galaxy) : null;
  const flat = render && isPictureCamera(camera) ? render : null;
  const view: SpaceView = flat ? pictureView(flat, camera, width, height, scene.radius) : makeSpaceView(camera, width, height, spaceReach(scene, width, height, camera.rotation), !!look?.chart || !!scene.row, galaxyLens(galaxy));
  if (small) view.unit *= small;
  const all = def.name === 'all', back = def.passes.includes('background'), names = def.passes.includes('labels');
  const transparent = bare || (all ? shot.transparent : !def.background);
  // (bare, D910: an SVG frame's marks over its picture of the galaxy: no sky and no galaxy.)
  const photo = flat && !bare ? imageNow(flat.file) : null;
  const need = galaxy && !flat && !bare && frames ? galaxyNeedOf(galaxy, look, view, transparent) : null;
  const final = need ? frames!.pictureOf(need) : small && galaxy && !flat && !bare ? galaxyVolume()?.thumb(galaxy, appearanceOf(galaxy.appearance), view, { over: true, alpha: galaxyAlpha(look, transparent) }) ?? null : null;
  const volume = galaxy && !flat && !bare && galaxyVolume() ? (final ? { galaxy, look: appearanceOf(galaxy.appearance), picture: final } : { galaxy, look: appearanceOf(galaxy.appearance), still: GALAXY_STILL_SAMPLES }) : undefined;
  const realms = !all && def.passes.includes('fills'), lanes = !all && def.passes.includes('features');
  ctx.clearRect(0, 0, width, height);
  if (all || back || (names && shot.labels) || realms || lanes) {
    spaceRenderer ??= new SpaceRenderer();
    spaceRenderer.render(ctx, view, scene.cat, {
      rings: scene.rings, axisLabel: scene.axisLabel, orbits: scene.orbits, realmReach: scene.realmReach, armNames: scene.armNames, atlas: scene.atlas, planets: all ? scene.planets : undefined,
      photo, volume, dust: photo || volume || bare ? undefined : scene.dust, picture: galaxy && !photo && !volume && !bare ? galaxyImageNow(galaxy, true) : undefined,
      transparent, grid: !scene.row && shot.graticule && (all || back), dropLines: all && scene.dropLines !== false, names: shot.labels && (all || names) ? 'auto' : 'none', row: scene.row,
      only: all ? undefined : back ? 'background' : realms ? 'realms' : lanes ? 'lanes' : 'names',
      holdings: holdingsAt(world, engine, shot.spaceId, t, (t0) => screenSecondsSince(shot, frame, t0)), lanes: lanesFor(world, engine, shot.spaceId, t),
      look, wars: warsAmong(world, engine, t), seconds: frame / shot.fps,
    });
    const ls = lookStyles(shot);
    if (finish && ls?.finish) finishLook(ctx, 0, 0, width, height, ls.look, width / 1920);
  }
  if (def.overlays) drawShotOverlays(ctx, width, height, world, shot, frame, t, undefined, engine);
  return view;
}

/** Two 32-bit hashes of a frame's pixels: frames with the same pair are taken to be the same picture. */
export function pixelHash(rgba: Uint8ClampedArray): [number, number] {
  const u = new Uint32Array(rgba.buffer, rgba.byteOffset, rgba.byteLength >> 2);
  let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
  for (let i = 0; i < u.length; i++) {
    const v = u[i];
    h1 = Math.imul(h1 ^ v, 16777619);
    h2 = (Math.imul(h2 + v, 2246822519) ^ (h2 >>> 15)) | 0;
  }
  return [h1 >>> 0, h2 >>> 0];
}

/**
 * Credit lines for the data a shot's frames draw (written into an export's manifest and guide; D360: a poster's
 * file and its corner).
 */
export async function creditsFor(world: World, shot: ShotSettings, terrain: Ground | null, basemap: Basemap | null, nearbyStars = false, solarPhotos = false): Promise<string[]> {
  const drawn = creditIdsFor(world, shot, terrain, basemap, nearbyStars, solarPhotos);
  return drawn.size ? (await loadDatasetRecords()).filter((d) => drawn.has(d.id)).map((d) => `${d.name} ${d.version} (${d.licence}): ${d.credit}`) : [];
}

/** The datasets a shot's frames draw, by their ids (D360: a poster's corner names them shortly). */
export function creditIdsFor(world: World, shot: ShotSettings, terrain: Ground | null, basemap: Basemap | null, nearbyStars = false, solarPhotos = false): Set<string> {
  // (Close-up tiles credited whenever the map may use them: the Earth with finer heights close in, D101.)
  const closeUp = !!terrain?.key.startsWith(EARTH_TERRAIN_KEY) && !!terrainLook(world.get('map_space', shot.spaceId))?.detail;
  // (And the photographs of the satellite look, D138, whenever the map is drawn with them.)
  const exportLook = terrainLook(world.get('map_space', shot.spaceId));
  const photographed = !!terrain?.cover?.photo && !!exportLook?.photo && exportLook.colours && !!PALETTES[exportLook.palette].cover && shown(world.get('map_space', shot.spaceId), 'export', 'terrain');
  // (And a simulated planet's land with its fine pattern, learned from photographs of the Earth: D352, closer in D369.)
  const grained = !!terrain?.relief?.groundBaseFine && !!exportLook?.colours && !!PALETTES[exportLook.palette].cover && shown(world.get('map_space', shot.spaceId), 'export', 'terrain') && shown(world.get('map_space', shot.spaceId), 'export', 'grain');
  // (D2001) The Earth's far coasts and islands with its coastline; both poles' heights with its terrain, its lasting ice
  // with the looks that draw it; and the finer heights' own sources at the edges.
  const iced = !!terrain?.key.startsWith(EARTH_TERRAIN_KEY) && !!exportLook?.colours && !!(PALETTES[exportLook.palette].cover || PALETTES[exportLook.palette].glaciers) && shown(world.get('map_space', shot.spaceId), 'export', 'terrain');
  return new Set([...(basemap || terrain?.cover ? ['natural-earth'] : []), ...(basemap ? ['earth-coast'] : []), ...(terrain?.key.startsWith(EARTH_TERRAIN_KEY) ? ['terrain-tiles', 'copernicus-dem', 'pole-heights'] : []), ...(iced ? ['earth-ice'] : []), ...(closeUp ? ['terrain-tiles-close', 'mapterhorn', 'sea-mends'] : []), ...(photographed || grained ? ['s2cloudless'] : []), ...(grained ? ['blue-marble-ng'] : []), ...(nearbyStars ? ['hyg', 'oec'] : []), ...(showsRealStars(world, shot.spaceId) ? ['hyg'] : []), ...(solarPhotos ? ['solar-system-scope'] : []), ...(isPaleoEarth(world.get('map_space', shot.spaceId)) ? ['paleomap', 'paleomap-plates'] : [])]);
}

/**
 * A shot's pictures loaded before its first frame is drawn (its things' and groups' pictures, D237, characters' own
 * pictures as their icons, the current-events box's); its videos, returned, are sought to each frame as it is drawn.
 */
export async function preloadShot(world: World, shot: ShotSettings, frame: number): Promise<Parameters<typeof prepareVideos>[0]> {
  const looked = shotLooksAt(world, shot, frame);
  const fills = [...looked.all('entity').map((e) => entityStyle(e).fill), ...looked.all('entity_group').map((g) => groupStyle(g).fill)].filter((f): f is NonNullable<typeof f> => !!f?.asset);
  const iconPictures = looked.all('entity').map((e) => entityStyle(e).icon?.asset);
  // A flat map's own pictures, animations, videos and symbols' pictures (D386).
  const flat = isFlatMap(world.get('map_space', shot.spaceId)) ? mapFiles(world, shot.spaceId) : [];
  const flatVideos = flat.filter((f) => /\.(mp4|webm|mov)$/i.test(f));
  await preloadImages([eventsBoxOf(shot.eventsBox).image, ...fills.filter((f) => f.kind === 'image').map((f) => f.asset), ...iconPictures, ...disasterImages(world), ...flat.filter((f) => !flatVideos.includes(f))]);
  await preloadAnimations(flat);
  // (D643) A flat map's sheet with a locator: the wider map drawn small first, at a size for this picture.
  if (isFlatMap(world.get('map_space', shot.spaceId)) && wantsLocator(world, shot.spaceId)) await makeLocator(world, null, shot.spaceId, timeAt(shot, frame), Math.max(480, Math.min(2400, Math.round(shot.width * 0.3))));
  return [...fills.filter((f) => f.kind === 'video').map((f) => ({ file: f.asset!, play: f })), ...[...new Set(flatVideos)].map((file) => ({ file, play: { play: 'loop' as const } }))];
}

export interface ExportResult { dir: string; checksums: Record<string, Record<number, string>>; frames: number; seconds: number; file?: string; bytes?: number }

/**
 * What a shot's frames need before the first is drawn (`f0`), so every frame is drawn from the same complete data: its
 * map's pictures, stars and ground, its own pictures and videos, and the credit lines for the data drawn.
 */
async function shotData(world: World, shot: ShotSettings, f0: number): Promise<{ basemap: Basemap | null; terrain: Ground | null; videoFills: Parameters<typeof prepareVideos>[0]; credits: string[] }> {
  const spaceMap = isSpaceMap(world.get('map_space', shot.spaceId));
  // (Only the map of the stars around the Sun draws the HYG catalogue: invented stars, galaxies and the solar system are made here.)
  const nearbyStars = spaceMap && spaceSettingsOf(world.get('map_space', shot.spaceId))?.catalogue === 'nearby';
  // (A solar system as photographed, D191: its pictures loaded before the first frame, and credited.)
  const solarPhotos = spaceMap && spaceSettingsOf(world.get('map_space', shot.spaceId))?.catalogue === 'solar' && !!spaceSettingsOf(world.get('map_space', shot.spaceId))?.look?.photo;
  if (solarPhotos) await preloadImages([...Object.values(PHOTO_TEXTURES), RING_TEXTURE]);
  // (A galaxy, D434: its render's picture loaded, or where the card cannot draw it, its flat picture made, before the first frame.)
  const galaxyDrawn = spaceMap ? spaceSettingsOf(world.get('map_space', shot.spaceId))?.galaxy : undefined;
  if (galaxyDrawn && spaceSettingsOf(world.get('map_space', shot.spaceId))?.catalogue === 'galaxy') await galaxyFramesReady(galaxyDrawn, shot);
  if (nearbyStars) { await loadNearbyStars(); await loadExoplanets(); }
  const basemap = await basemapFor(world, shot.spaceId);
  const terrain = await terrainFor(world, shot.spaceId, shot, f0);
  // (A star map's shipped typefaces too: its lettering is then the same in every frame and on every computer.)
  if (isStarMap(world.get('map_space', shot.spaceId))) await ensureFonts();
  // Pictures and videos: every picture loaded, and every video sought to its frame before drawing.
  // (Groups' fills too, D237: a group's picture fills its members without one of their own.)
  const videoFills = await preloadShot(world, shot, f0);
  // Credit lines for the data drawn in these frames (written into the manifest and the guide).
  const credits = await creditsFor(world, shot, terrain, basemap, !!nearbyStars, solarPhotos);
  return { basemap, terrain, videoFills, credits };
}

export async function runExport(o: {
  projectId: string; world: World; engine: Engine; shot: ShotSettings; shotName: string; passNames: string[]; scale: number;
  /** Also one matte per power that holds territory in the shot (image sequences only). */
  mattes?: boolean;
  frameRange?: [number, number]; onProgress?: (done: number, total: number) => void; isCancelled?: () => boolean;
  /** (D502) Told the export's job and its own folder once the service has made it (to take it away if stopped). */
  onStarted?: (job: { jobId: string; dir: string }) => void;
}): Promise<ExportResult> {
  const width = Math.max(16, Math.round(o.shot.width * o.scale));
  const height = Math.max(16, Math.round(o.shot.height * o.scale));
  // A video (D121) is the whole picture; image sequences are written in stacking order, bottom first
  // (the compositing guide lists them so), the combined picture last.
  const video = isVideoFormat(o.shot.format);
  const known = passDefsFor(o.world, o.shot);
  const defs = video ? known.filter((d) => d.name === 'all') : [...known.filter((d) => d.name !== 'all'), ...known.filter((d) => d.name === 'all')].filter((d) => o.passNames.includes(d.name));
  if (o.mattes && !video) defs.push(...matteDefs(mattePowers(o.world, o.engine, o.shot)));
  if (!defs.length) throw new Error('Choose at least one thing to export.');
  const [f0, f1] = o.frameRange ?? [0, o.shot.frames - 1];
  const started = performance.now();
  // The video's encoder is found first: a video this computer cannot make stops before anything is written.
  const plan = video ? await planVideo(o.shot.format as VideoPlan['format'], width, height, o.shot.fps, o.shot.videoQuality ?? 'good') : null;
  if (plan && 'error' in plan) throw new Error(plan.error);
  // TIFF files (D109) are encoded here from the frame's pixels; PNG by the browser's own encoder.
  const tiff = o.shot.format === 'tiff' || o.shot.format === 'tiff-zip', zipped = o.shot.format === 'tiff-zip';
  // Loaded before the first frame, so every frame is drawn from the same complete data.
  const { basemap, terrain, videoFills, credits } = await shotData(o.world, o.shot, f0);
  const job = await Api.startExport(o.projectId, {
    credits,
    exportDir: o.shot.exportDir ?? null,
    shotName: o.scale === 1 ? o.shotName : `${o.shotName} (preview)`, width: plan ? plan.width : width, height: plan ? plan.height : height, fps: o.shot.fps, frameStart: f0, frameEnd: f1,
    format: plan ? plan.format : tiff ? 'tiff' : 'png',
    ...(plan ? { video: { codec: plan.config.codec, bitrate: plan.bitrate, quality: plan.quality } } : {}),
    passes: defs.map((d) => ({ name: d.name, label: d.label, blend: d.blend, note: d.note })), transparent: plan ? false : o.shot.transparent,
    historicalRange: [dateAt(o.shot, f0), dateAt(o.shot, f1)].map((t) => calendarOfSpace(o.world.get('map_space', o.shot.spaceId)).format(t, 'minute')),
    // (The audio reference track, D151: the second of it heard at the first frame written.)
    ...(o.shot.audio ? { audio: { file: o.shot.audio.asset, name: o.shot.audio.name, offset: o.shot.audio.offset + f0 / o.shot.fps } } : {}),
  });
  o.onStarted?.(job);
  // A fresh renderer per export: no state shared with the interface, so output never depends on it
  // (nor on the working view's performance settings: exports always draw at their own, finest quality).
  const renderer = new MapRenderer();
  renderer.quality = { ...EXPORT_QUALITY };
  renderer.caching = 'always';
  renderer.stars.oneLook = true;   // (D6016) a star map's frames and layers: all in Deep space, or none
  // (D910) A galaxy's frames through the one final path, each picture drawn once for every pass.
  const galaxy = galaxyFramesOfShot(o.world, o.shot, o.isCancelled);
  try {
    if (plan) return await exportVideo(o, plan, job.jobId, renderer, { basemap, terrain, videoFills, f0, f1, started, galaxy });
    return await exportPictures(o, job.jobId, renderer, { basemap, terrain, videoFills, f0, f1, started, galaxy, defs, width, height, tiff, zipped });
  } finally {
    galaxy?.end();
  }
}

/** A shot's frames as image sequences, a set for each pass (runExport). */
async function exportPictures(
  o: Parameters<typeof runExport>[0], jobId: string, renderer: MapRenderer,
  p: { basemap: Basemap | null; terrain: Ground | null; videoFills: Parameters<typeof prepareVideos>[0]; f0: number; f1: number; started: number; galaxy: GalaxyFrames | null; defs: ExportPassDef[]; width: number; height: number; tiff: boolean; zipped: boolean },
): Promise<ExportResult> {
  const { basemap, terrain, videoFills, f0, f1, started, galaxy, defs, width, height, tiff, zipped } = p;
  const job = { jobId };
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
  const total = (f1 - f0 + 1) * defs.length;
  let done = 0;
  // Each frame is drawn, then encoded as a PNG by the browser while the next one is being drawn, and
  // sent to be written. A frame that is pixel for pixel the picture before it in its pass (a still
  // camera between events; the land and the background all through) is not encoded again: its file
  // is copied. Several frames may be on their way at once; each pass's frames are written in order.
  const last = new Map<string, { a: number; b: number; frame: number }>();
  // How many frames may be on their way at once: one for each processor (encoding is what an export
  // of a simple map waits for, and it runs beside the drawing), at least four and at most twelve,
  // and no more than fit in about 400 MB (each holds a whole frame until it is encoded).
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
  const inFlight = Math.max(2, Math.min(Math.max(4, Math.min(12, cores)), Math.floor(400_000_000 / (width * height * 4))));
  const pending = new Set<Promise<unknown>>();
  const queues = new Map<string, Promise<unknown>>();
  let failure: unknown = null;
  const queue = (pass: string, work: () => Promise<unknown>): void => {
    const p = (queues.get(pass) ?? Promise.resolve()).then(work).then(() => { o.onProgress?.(++done, total); }, (e) => { failure ??= e; });
    queues.set(pass, p);
    pending.add(p);
    void p.finally(() => pending.delete(p));
  };
  for (let frame = f0; frame <= f1; frame++) {
    // Close in on the Earth, the frame's finer heights (D101), waited for.
    const detail = await detailForFrame(o.world, o.shot, frame, width, height, terrain);
    for (const def of defs) {
      if (failure) throw failure;
      if (o.isCancelled?.()) { await Promise.allSettled(pending); throw new Error('Export cancelled.'); }
      await exportFrame(ctx, renderer, o.world, o.engine, o.shot, frame, def, width, height, basemap, terrain, detail, videoFills, galaxy);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      const [a, b] = pixelHash(pixels);
      const before = last.get(def.name);
      if (before && before.a === a && before.b === b) {
        const sameAs = before.frame;
        queue(def.name, () => Api.repeatFrame(o.projectId, job.jobId, def.name, frame, sameAs));
      } else if (tiff) {
        last.set(def.name, { a, b, frame });
        // (The pixels are this frame's own copy: encoded while the next frame is drawn.)
        queue(def.name, async () => Api.sendTiffFrame(o.projectId, job.jobId, def.name, frame, new Blob([(await encodeTiff(pixels, width, height, zipped ? 'zip' : 'none', deflateInBrowser)) as BlobPart], { type: 'image/tiff' })));
      } else {
        last.set(def.name, { a, b, frame });
        // The canvas is copied now; encoding goes on in the background.
        const png = canvas.convertToBlob({ type: 'image/png' });
        queue(def.name, async () => Api.sendPngFrame(o.projectId, job.jobId, def.name, frame, await png));
      }
      // Not too many pictures waiting to be encoded and written (each holds a whole frame).
      while (pending.size >= inFlight) await Promise.race(pending);
    }
  }
  await Promise.all(pending);
  if (failure) throw failure;
  const fin = await Api.finishExport(o.projectId, job.jobId);
  return { dir: fin.dir, checksums: fin.checksums, frames: f1 - f0 + 1, seconds: (performance.now() - started) / 1000 };
}

/**
 * A shot as one video file (D121): each frame drawn as the "All" pass is (opaque: a video has no
 * transparency), handed to the browser's encoder while the next is drawn, and the file's bytes sent to
 * the data service as they come. The encoder sets the pace: drawing waits while it has several frames.
 */
async function exportVideo(
  o: Parameters<typeof runExport>[0], plan: VideoPlan, jobId: string, renderer: MapRenderer,
  p: { basemap: Basemap | null; terrain: Ground | null; videoFills: Parameters<typeof prepareVideos>[0]; f0: number; f1: number; started: number; galaxy: GalaxyFrames | null },
): Promise<ExportResult> {
  const { width, height } = plan;
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
  const shot: ShotSettings = { ...o.shot, transparent: false };
  const all = passDefsFor(o.world, o.shot).find((d) => d.name === 'all')!;
  const sink = new UploadSink((at, bytes) => Api.sendVideoBytes(o.projectId, jobId, at, bytes));
  const encoder = new VideoFileEncoder(plan, sink.write);
  const total = p.f1 - p.f0 + 1;
  try {
    for (let frame = p.f0; frame <= p.f1; frame++) {
      if (o.isCancelled?.()) throw new Error('Export cancelled.');
      const detail = await detailForFrame(o.world, shot, frame, width, height, p.terrain);
      await exportFrame(ctx, renderer, o.world, o.engine, shot, frame, all, width, height, p.basemap, p.terrain, detail, p.videoFills, p.galaxy);
      await encoder.add(canvas);
      await sink.room();
      o.onProgress?.(frame - p.f0 + 1, total);
    }
    await encoder.finish();
    await sink.done();
  } catch (e) {
    encoder.close();
    await sink.done().catch(() => undefined);
    throw e;
  }
  const fin = await Api.finishExport(o.projectId, jobId);
  return { dir: fin.dir, checksums: {}, frames: total, seconds: (performance.now() - p.started) / 1000, file: fin.video, bytes: sink.sent };
}

/**
 * (D570, present-41) Several shots joined in order as one film: one export whose frames are the first shot's, then the
 * second's, and so on, at the first shot's size, frame rate and file kind (a video, or the whole picture as one
 * numbered set of pictures). Each shot is drawn with its own map, look, history and camera; `joinProblem` says when
 * shots cannot be joined. A shot's sound is not carried into the joined film.
 */
export async function runJoinedExport(o: {
  projectId: string; world: World; shots: Array<{ name: string; shot: ShotSettings; engine: Engine }>; name: string; scale: number;
  onProgress?: (done: number, total: number) => void; isCancelled?: () => boolean; onStarted?: (job: { jobId: string; dir: string }) => void;
}): Promise<ExportResult> {
  const why = joinProblem(o.shots);
  if (why) throw new Error(why);
  const first = o.shots[0].shot, last = o.shots[o.shots.length - 1].shot;
  const width = Math.max(16, Math.round(first.width * o.scale)), height = Math.max(16, Math.round(first.height * o.scale));
  const video = isVideoFormat(first.format);
  const plan = video ? await planVideo(first.format as VideoPlan['format'], width, height, first.fps, first.videoQuality ?? 'good') : null;
  if (plan && 'error' in plan) throw new Error(plan.error);
  const tiff = first.format === 'tiff' || first.format === 'tiff-zip', zipped = first.format === 'tiff-zip';
  const started = performance.now();
  // Every shot's data loaded before the first frame (its map's pictures and ground), and all their credit lines.
  const parts: Array<{ shot: ShotSettings; engine: Engine; data: Awaited<ReturnType<typeof shotData>>; all: ExportPassDef }> = [];
  for (const x of o.shots) {
    const shot: ShotSettings = plan ? { ...x.shot, transparent: false } : x.shot;
    parts.push({ shot, engine: x.engine, data: await shotData(o.world, shot, 0), all: passDefsFor(o.world, shot).find((d) => d.name === 'all')! });
  }
  const total = parts.reduce((n, p) => n + p.shot.frames, 0);
  const cal = calendarOfSpace(o.world.get('map_space', first.spaceId));
  const job = await Api.startExport(o.projectId, {
    credits: [...new Set(parts.flatMap((p) => p.data.credits))],
    exportDir: first.exportDir ?? null,
    shotName: o.scale === 1 ? o.name : `${o.name} (preview)`, width: plan ? plan.width : width, height: plan ? plan.height : height, fps: first.fps, frameStart: 0, frameEnd: total - 1,
    format: plan ? plan.format : tiff ? 'tiff' : 'png',
    ...(plan ? { video: { codec: plan.config.codec, bitrate: plan.bitrate, quality: plan.quality } } : {}),
    passes: [{ name: 'all', label: parts[0].all.label, blend: parts[0].all.blend, note: parts[0].all.note }], transparent: plan ? false : first.transparent,
    historicalRange: [cal.format(dateAt(first, 0), 'minute'), calendarOfSpace(o.world.get('map_space', last.spaceId)).format(dateAt(last, last.frames - 1), 'minute')],
  });
  o.onStarted?.(job);
  const w = plan ? plan.width : width, h = plan ? plan.height : height;
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
  const sink = plan ? new UploadSink((at, bytes) => Api.sendVideoBytes(o.projectId, job.jobId, at, bytes)) : null;
  const encoder = plan && sink ? new VideoFileEncoder(plan, sink.write) : null;
  // (Pictures: each sent while the next is drawn, in order; one the same as the picture before copied, as runExport does.)
  let queue: Promise<unknown> = Promise.resolve(), failure: unknown = null, before: { a: number; b: number; frame: number } | null = null, done = 0, at = 0;
  const send = (work: () => Promise<unknown>) => { queue = queue.then(work).then(() => { o.onProgress?.(++done, total); }, (e) => { failure ??= e; }); };
  try {
    for (const p of parts) {
      // (A fresh renderer for each shot: no state carried from one map to the next.)
      const renderer = new MapRenderer();
      renderer.quality = { ...EXPORT_QUALITY };
      renderer.caching = 'always';
      renderer.stars.oneLook = true;   // (D6016)
      // (D910) A galaxy shot's frames through the one final path, as its own export would draw them.
      const galaxy = galaxyFramesOfShot(o.world, p.shot, o.isCancelled);
      try {
      for (let frame = 0; frame < p.shot.frames; frame++, at++) {
        if (failure) throw failure;
        if (o.isCancelled?.()) throw new Error('Export cancelled.');
        const detail = await detailForFrame(o.world, p.shot, frame, w, h, p.data.terrain);
        await exportFrame(ctx, renderer, o.world, p.engine, p.shot, frame, p.all, w, h, p.data.basemap, p.data.terrain, detail, p.data.videoFills, galaxy);
        if (encoder && sink) { await encoder.add(canvas); await sink.room(); o.onProgress?.(++done, total); continue; }
        const pixels = ctx.getImageData(0, 0, w, h).data, [a, b] = pixelHash(pixels), n = at;
        if (before && before.a === a && before.b === b) { const same = before.frame; send(() => Api.repeatFrame(o.projectId, job.jobId, 'all', n, same)); }
        else if (tiff) { before = { a, b, frame: n }; send(async () => Api.sendTiffFrame(o.projectId, job.jobId, 'all', n, new Blob([(await encodeTiff(pixels, w, h, zipped ? 'zip' : 'none', deflateInBrowser)) as BlobPart], { type: 'image/tiff' }))); }
        else { before = { a, b, frame: n }; const png = canvas.convertToBlob({ type: 'image/png' }); send(async () => Api.sendPngFrame(o.projectId, job.jobId, 'all', n, await png)); }
        // (Not too many waiting: the queue is drawn level with the drawing every few frames.)
        if (at % 6 === 5) await queue;
      }
      } finally { galaxy?.end(); }
    }
    if (encoder && sink) { await encoder.finish(); await sink.done(); }
    await queue;
    if (failure) throw failure;
  } catch (e) {
    if (encoder) encoder.close();
    if (sink) await sink.done().catch(() => undefined);
    await queue.catch(() => undefined);
    throw e;
  }
  const fin = await Api.finishExport(o.projectId, job.jobId);
  return { dir: fin.dir, checksums: fin.checksums ?? {}, frames: total, seconds: (performance.now() - started) / 1000, ...(plan ? { file: fin.video, bytes: sink!.sent } : {}) };
}

/** Rows drawn at once for a still: a poster is drawn in strips of about this many pixels, so memory stays small whatever its size. */
const STRIP_PIXELS = 4_000_000;

export interface StillResult { file: string; bytes: number; width: number; height: number; seconds: number }

/**
 * A still: one frame of a shot as a single picture of any size, for print or a poster. The camera is
 * the shot's at that frame; the picture is as wide as the shot's view, and a different shape shows
 * more or less above and below. It is drawn in strips from the top (each with a margin, so soft edges
 * meet without a seam) and the data service writes them into one PNG with its print resolution.
 */
export async function runStill(o: {
  projectId: string; world: World; engine: Engine; shot: ShotSettings; shotName: string; frame: number;
  width: number; height: number; dpi: number; text?: boolean;
  onProgress?: (done: number, total: number) => void; isCancelled?: () => boolean;
}): Promise<StillResult> {
  const { width, height } = o;
  const started = performance.now();
  if (!isStarMap(o.world.get('map_space', o.shot.spaceId))) throw new Error('A still is made of a star map\'s shot; for other maps, make a poster.');
  await ensureFonts();
  const credits = await creditsFor(o.world, o.shot, null, null);
  const t = timeAt(o.shot, o.frame);
  const job = await Api.startStill(o.projectId, { name: o.shotName, width, height, dpi: o.dpi, at: gregorian.format(t, 'minute'), credits });
  const view = makeView(cameraAt(o.shot, o.frame), width, height);
  const unit = width / 1920;
  const soft = Math.max(0, ...(o.shot.cues ?? []).map((c) => (c.kind === 'focus' ? c.soft : 0)));
  const rowsPer = Math.max(16, Math.min(height, Math.floor(STRIP_PIXELS / width)));
  const margin = rowsPer >= height ? 0 : Math.ceil((48 + soft) * unit);
  const canvas = new OffscreenCanvas(width, Math.min(height, rowsPer + 2 * margin));
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
  const renderer = new MapRenderer();
  renderer.stars.oneLook = true;   // (D6016) every strip in Deep space, or none
  const all = STAR_PASS_DEFS.find((d) => d.name === 'all')!;
  const def: ExportPassDef = { ...all, overlays: o.text !== false };
  const total = Math.ceil(height / rowsPer);
  try {
    for (let y0 = 0, done = 0; y0 < height; y0 += rowsPer) {
      if (o.isCancelled?.()) throw new Error('Still cancelled.');
      const rows = Math.min(rowsPer, height - y0);
      const top = Math.max(0, Math.min(y0 - margin, height - canvas.height));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(1, 0, 0, 1, 0, -top);
      drawStarFrame(ctx, renderer, o.world, o.engine, o.shot, o.frame, def, view);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const data = ctx.getImageData(0, y0 - top, width, rows).data;
      await Api.sendStillRows(o.projectId, job.stillId, y0, rows, width, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      o.onProgress?.(++done, total);
    }
  } catch (e) {
    await Api.cancelStill(o.projectId, job.stillId).catch(() => undefined);
    throw e;
  }
  const fin = await Api.finishStill(o.projectId, job.stillId);
  return { file: fin.file, bytes: fin.bytes, width, height, seconds: (performance.now() - started) / 1000 };
}

/**
 * (present-9, D527) The frame shown of a map's shot as one picture (PNG), the shot's shape at `scale` times its size,
 * with its look and, if `text`, its texts and events box: drawn as the export's "All" is, then written by the data
 * service in strips. (A star map's shot has its own still: runStill.)
 */
export async function runFramePicture(o: {
  projectId: string; world: World; engine: Engine; shot: ShotSettings; shotName: string; frame: number; scale: number; text: boolean;
}): Promise<StillResult> {
  const started = performance.now();
  const space = o.world.get('map_space', o.shot.spaceId);
  if (isStarMap(space)) throw new Error('A star map\'s shot makes its picture with "Make a still of this frame".');
  const shot: ShotSettings = o.text ? o.shot : { ...o.shot, overlays: [], eventsBox: { ...(o.shot.eventsBox ?? {}), show: false } };
  const width = Math.max(16, Math.round(shot.width * o.scale)), height = Math.max(16, Math.round(shot.height * o.scale));
  const settings = spaceSettingsOf(space);
  if (isSpaceMap(space) && settings?.catalogue === 'solar' && settings.look?.photo) await preloadImages([...Object.values(PHOTO_TEXTURES), RING_TEXTURE]);
  if (isSpaceMap(space) && settings?.catalogue === 'galaxy' && settings.galaxy) await galaxyFramesReady(settings.galaxy, shot);
  if (isSpaceMap(space) && settings?.catalogue === 'nearby') { await loadNearbyStars(); await loadExoplanets(); }
  const basemap = await basemapFor(o.world, shot.spaceId);
  const terrain = await terrainFor(o.world, shot.spaceId, shot, o.frame);
  const videoFills = await preloadShot(o.world, shot, o.frame);
  const credits = await creditsFor(o.world, shot, terrain, basemap);
  const t = timeAt(shot, o.frame);
  const job = await Api.startStill(o.projectId, { name: o.shotName, width, height, dpi: 72, at: calendarOfSpace(space).format(dateSaid(shot, t), 'minute'), credits });
  const renderer = new MapRenderer();
  renderer.quality = { ...EXPORT_QUALITY };
  renderer.caching = 'always';
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
  const all = passDefsFor(o.world, shot).find((d) => d.name === 'all')!;
  // (D910) A galaxy's frame through the one final path, unless the shot asks for "Draft (as today)".
  const galaxy = galaxyFramesOfShot(o.world, shot);
  try {
    const detail = await detailForFrame(o.world, shot, o.frame, width, height, terrain);
    await exportFrame(ctx, renderer, o.world, o.engine, shot, o.frame, all, width, height, basemap, terrain, detail, videoFills, galaxy);
    const rowsPer = Math.max(16, Math.min(height, Math.floor(STRIP_PIXELS / width)));
    for (let y0 = 0; y0 < height; y0 += rowsPer) {
      const rows = Math.min(rowsPer, height - y0);
      const data = ctx.getImageData(0, y0, width, rows).data;
      await Api.sendStillRows(o.projectId, job.stillId, y0, rows, width, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    }
  } catch (e) {
    await Api.cancelStill(o.projectId, job.stillId).catch(() => undefined);
    throw e;
  } finally {
    galaxy?.end();
  }
  const fin = await Api.finishStill(o.projectId, job.stillId);
  return { file: fin.file, bytes: fin.bytes, width, height, seconds: (performance.now() - started) / 1000 };
}
