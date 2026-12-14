// Renders a shot frame by frame, pass by pass, offscreen at the exact output size, and streams the
// pixels to the data service, which writes the image sequences. Frames are pure functions of
// (project state, shot, frame number): nothing depends on the screen, the window or timing.
import { Api } from '../ui/api.ts';
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import { MapRenderer, DEFAULT_STYLE, ALL_PASSES, type PassName, type RenderOptions } from '../render-engine/map-renderer.ts';
import { makeView, type Camera, type View } from '../render-engine/camera.ts';
import { type ShotSettings, timeAt, cameraAt, overlaysAt, drawOverlays, cuesAt } from './sequence.ts';
import { gregorian, type Instant } from '../core-time/index.ts';
import { borderScene } from '../star-borders/scene.ts';
import { basemapSourceOf, loadBasemap, loadDatasetRecords, type Basemap } from '../render-engine/basemap.ts';
import { isStarMap } from '../world-model/star-map.ts';
import { starScene } from '../world-model/stars.ts';
import { ensureFonts } from '../render-engine/fonts.ts';
import { mapLook, findTheme, themeLibrary, type Theme } from '../star-look/look.ts';

export interface ExportPassDef {
  name: string; label: string; blend: string; passes: PassName[]; overlays: boolean; background: boolean; note?: string;
  /** Offered only for planets ('planet') or only for star maps ('stars'); absent: for both. */
  only?: 'planet' | 'stars';
  /** A matte of this power's territory instead of a layer of the picture. */
  matte?: string;
}

/** The layers of an export, bottom to top: stacked in this order with Normal blending they give back the beauty pass. */
export const PASS_DEFS: ExportPassDef[] = [
  { name: 'background', label: 'Background', blend: 'Normal', passes: ['background', 'graticule'], overlays: false, background: true, note: 'ocean and grid', only: 'planet' },
  { name: 'background', label: 'Background', blend: 'Normal', passes: ['background'], overlays: false, background: true, note: 'the colour of space, and the table top in the tilt view', only: 'stars' },
  { name: 'nebula', label: 'Nebula', blend: 'Normal', passes: ['nebula'], overlays: false, background: false, note: 'nebula clouds, dust, paper grain, darkened corners and scan lines, as the look has them', only: 'stars' },
  { name: 'grid', label: 'Grid', blend: 'Normal', passes: ['graticule'], overlays: false, background: false, note: 'rings or squares, with their labels', only: 'stars' },
  { name: 'regions', label: 'Regions', blend: 'Normal', passes: ['regions'], overlays: false, background: false, note: 'nebulae, hazards, rifts and other named areas; empty if the map has none', only: 'stars' },
  { name: 'land', label: 'Land (Natural Earth)', blend: 'Normal', passes: ['land'], overlays: false, background: false, note: 'land, lakes and coastlines; empty for worlds without the Earth basemap', only: 'planet' },
  { name: 'fills', label: 'Territory fills', blend: 'Normal', passes: ['fills'], overlays: false, background: false, note: 'lower the opacity in Premiere to taste' },
  { name: 'border-glow', label: 'Border glow', blend: 'Normal', passes: ['borderGlow'], overlays: false, background: false, note: 'the light spilling outward from borders; Screen or Add makes it brighter', only: 'stars' },
  { name: 'borders', label: 'Borders', blend: 'Normal', passes: ['borders'], overlays: false, background: false, only: 'planet' },
  { name: 'borders', label: 'Border lines', blend: 'Normal', passes: ['borders'], overlays: false, background: false, only: 'stars' },
  { name: 'routes', label: 'Routes', blend: 'Normal', passes: ['routes'], overlays: false, background: false, note: 'routes with what is written on them and their travellers; empty if the map has no routes', only: 'stars' },
  { name: 'stalks', label: 'Stalks', blend: 'Normal', passes: ['stalks'], overlays: false, background: false, note: 'the lines that show how high each star stands, and the edges of the map’s layer', only: 'stars' },
  { name: 'star-glow', label: 'Star glow', blend: 'Normal', passes: ['starGlow'], overlays: false, background: false, note: 'the glow and light spikes round the stars; Screen or Add makes it brighter', only: 'stars' },
  { name: 'stars', label: 'Stars', blend: 'Normal', passes: ['stars'], overlays: false, background: false, note: 'the stars themselves, their symbols and the rings of who holds them', only: 'stars' },
  { name: 'places', label: 'Places', blend: 'Normal', passes: ['places'], overlays: false, background: false, note: 'stations, battles, fleets, markers, free text and range rings; empty if the map has none', only: 'stars' },
  { name: 'star-names', label: 'Star names', blend: 'Normal', passes: ['starNames'], overlays: false, background: false, only: 'stars' },
  { name: 'labels', label: 'Labels', blend: 'Normal', passes: ['labels'], overlays: false, background: false, only: 'planet' },
  { name: 'labels', label: 'Territory names', blend: 'Normal', passes: ['labels'], overlays: false, background: false, only: 'stars' },
  { name: 'legend', label: 'Legend and titles', blend: 'Normal', passes: ['legend'], overlays: false, background: false, note: 'title block, legend, scale bar, compass and date stamp, as the look turns them on', only: 'stars' },
  { name: 'callouts', label: 'Callouts', blend: 'Normal', passes: ['callouts'], overlays: false, background: false, note: 'the shot’s callouts; empty if it has none', only: 'stars' },
  { name: 'overlays', label: 'Text overlays', blend: 'Normal', passes: [], overlays: true, background: false, note: 'dates and titles' },
  { name: 'beauty', label: 'Beauty (everything)', blend: 'Normal', passes: [...ALL_PASSES], overlays: true, background: true, note: 'reference: compare your composite with this' },
];

/** The blend of a matte pass: it is not stacked but used to pick out one territory. */
export const MATTE_BLEND = 'Track matte';

export function visibleLayers(world: World, shot: ShotSettings): string[] {
  return world.all('layer')
    .filter((l) => l.space_id === shot.spaceId && l.kind === 'partition' && (shot.layers.length ? shot.layers.includes(l.id) : !!l.visible))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((l) => l.id);
}

/** The export passes that apply to a world: planets have no star passes, star maps no land pass. */
export function passDefsFor(world: World, spaceId: string): ExportPassDef[] {
  const kind = isStarMap(world.get('map_space', spaceId)) ? 'stars' : 'planet';
  return PASS_DEFS.filter((d) => !d.only || d.only === kind);
}

/** Whether a shot's star map shows stars that came from the catalogue of real stars (its exports then credit the catalogue). */
export function showsRealStars(world: World, spaceId: string): boolean {
  return isStarMap(world.get('map_space', spaceId)) && starScene(world, spaceId).hasReal;
}

/** The basemap a shot's world shows (loaded on first use), or null. */
export async function basemapFor(world: World, spaceId: string): Promise<Basemap | null> {
  return basemapSourceOf(world.get('map_space', spaceId)) === 'natural-earth' ? loadBasemap() : null;
}

/** The theme a shot is drawn with when it has one of its own (null: the map's own look). */
export function shotTheme(world: World, shot: ShotSettings): Theme | null {
  const space = world.get('map_space', shot.spaceId);
  if (!shot.look || !isStarMap(space)) return null;
  const theme = findTheme(shot.look, mapLook(space), themeLibrary(world));
  return theme.id === shot.look ? theme : null;
}

/**
 * The layers of a frame that a shot draws, from the ones asked for: the shot's switches leave some
 * out, and a beauty pass or preview with a transparent background has no space or nebula behind it.
 */
export function shotPasses(shot: ShotSettings, wanted: readonly PassName[], clearBehind: boolean): Set<PassName> {
  const hide = new Set(shot.hide ?? []);
  return new Set(wanted.filter((p) => (p !== 'graticule' || shot.graticule) && (p !== 'labels' || shot.labels) && !hide.has(p) && !(clearBehind && p === 'nebula')));
}

/**
 * Everything a frame of a shot is drawn with: its moment of history, its camera, and the options of
 * the renderer (the shot's layers, its look and its cues). The preview on screen and every export use
 * this one function, so what is seen is what is exported.
 */
export function shotFrame(world: World, shot: ShotSettings, frame: number, passes: Set<PassName>, transparent: boolean, basemap: Basemap | null): { t: Instant; camera: Camera; opts: RenderOptions } {
  return {
    t: timeAt(shot, frame),
    camera: cameraAt(shot, frame),
    opts: { passes, transparent, layerIds: visibleLayers(world, shot), basemap, lookTheme: shotTheme(world, shot), lookOver: shot.lookSet ?? null, shot: cuesAt(shot, frame) },
  };
}

/** Draw one frame of one pass with a view (the view may be larger than the canvas: a still is drawn in strips). */
function drawPass(ctx: CanvasRenderingContext2D, renderer: MapRenderer, world: World, engine: Engine, shot: ShotSettings, frame: number, def: ExportPassDef, view: View, basemap: Basemap | null): void {
  const beauty = def.name === 'beauty';
  const transparent = beauty ? shot.transparent : !def.background;
  const passes = shotPasses(shot, def.passes, beauty && shot.transparent);
  const { t, opts } = shotFrame(world, shot, frame, passes, transparent, basemap);
  if (passes.size) renderer.render(ctx, view, world, engine, shot.spaceId, t, def.matte ? { ...opts, matte: def.matte } : opts);
  if (def.overlays) drawOverlays(ctx, view.width, view.height, overlaysAt(shot, frame, t), view.unit, DEFAULT_STYLE.font);
}

/** Render one frame of one pass into a 2D context of the given size. */
export function renderFrame(ctx: CanvasRenderingContext2D, renderer: MapRenderer, world: World, engine: Engine, shot: ShotSettings, frame: number, def: ExportPassDef, width: number, height: number, basemap: Basemap | null = null): void {
  ctx.clearRect(0, 0, width, height);
  drawPass(ctx, renderer, world, engine, shot, frame, def, makeView(cameraAt(shot, frame), width, height), basemap);
}

/** The powers that hold territory in a shot (at its start, middle or end), for one matte each. */
export function mattePowers(world: World, engine: Engine, shot: ShotSettings): Array<{ id: string; name: string }> {
  const ids = new Set<string>();
  const star = isStarMap(world.get('map_space', shot.spaceId));
  for (const layerId of visibleLayers(world, shot)) for (const f of [0, Math.floor((shot.frames - 1) / 2), shot.frames - 1]) {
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

async function creditsFor(world: World, spaceId: string, basemap: Basemap | null): Promise<string[]> {
  const used = [basemap ? 'natural-earth' : '', showsRealStars(world, spaceId) ? 'hyg' : ''].filter((id) => id);
  return used.length ? (await loadDatasetRecords()).filter((d) => used.includes(d.id)).map((d) => `${d.name} ${d.version} (${d.licence}): ${d.credit}`) : [];
}

export interface ExportResult { dir: string; checksums: Record<string, Record<number, string>>; frames: number; seconds: number }

export async function runExport(o: {
  projectId: string; world: World; engine: Engine; shot: ShotSettings; shotName: string; passNames: string[]; scale: number;
  /** Also one matte per power that holds territory in the shot. */
  mattes?: boolean;
  frameRange?: [number, number]; onProgress?: (done: number, total: number) => void; isCancelled?: () => boolean;
}): Promise<ExportResult> {
  const width = Math.max(16, Math.round(o.shot.width * o.scale));
  const height = Math.max(16, Math.round(o.shot.height * o.scale));
  const defs = passDefsFor(o.world, o.shot.spaceId).filter((d) => o.passNames.includes(d.name));
  if (o.mattes) defs.push(...matteDefs(mattePowers(o.world, o.engine, o.shot)));
  if (!defs.length) throw new Error('Choose at least one pass to export.');
  const [f0, f1] = o.frameRange ?? [0, o.shot.frames - 1];
  const started = performance.now();
  // Loaded before the first frame, so every frame is drawn from the same complete data.
  const basemap = await basemapFor(o.world, o.shot.spaceId);
  // The shipped typefaces too: lettering is then the same in every frame and on every computer.
  await ensureFonts();
  // Credit lines for the data drawn in these frames (written into the manifest and the guide).
  const credits = await creditsFor(o.world, o.shot.spaceId, basemap);
  const job = await Api.startExport(o.projectId, {
    credits,
    shotName: o.scale === 1 ? o.shotName : `${o.shotName} (preview)`, width, height, fps: o.shot.fps, frameStart: f0, frameEnd: f1,
    passes: defs.map((d) => ({ name: d.name, label: d.label, blend: d.blend, note: d.note })), transparent: o.shot.transparent,
    historicalRange: [gregorian.format(timeAt(o.shot, f0), 'minute'), gregorian.format(timeAt(o.shot, f1), 'minute')],
  });
  // A fresh renderer per export: no state shared with the interface, so output never depends on it.
  const renderer = new MapRenderer();
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
  const total = (f1 - f0 + 1) * defs.length;
  let done = 0;
  for (let frame = f0; frame <= f1; frame++) {
    for (const def of defs) {
      if (o.isCancelled?.()) throw new Error('Export cancelled.');
      renderFrame(ctx, renderer, o.world, o.engine, o.shot, frame, def, width, height, basemap);
      const data = ctx.getImageData(0, 0, width, height).data;
      await Api.sendFrame(o.projectId, job.jobId, def.name, frame, width, height, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      o.onProgress?.(++done, total);
    }
  }
  const fin = await Api.finishExport(o.projectId, job.jobId);
  return { dir: fin.dir, checksums: fin.checksums, frames: f1 - f0 + 1, seconds: (performance.now() - started) / 1000 };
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
  const basemap = await basemapFor(o.world, o.shot.spaceId);
  await ensureFonts();
  const credits = await creditsFor(o.world, o.shot.spaceId, basemap);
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
  const beauty = PASS_DEFS.find((d) => d.name === 'beauty')!;
  const def: ExportPassDef = { ...beauty, overlays: o.text !== false };
  const total = Math.ceil(height / rowsPer);
  try {
    for (let y0 = 0, done = 0; y0 < height; y0 += rowsPer) {
      if (o.isCancelled?.()) throw new Error('Still cancelled.');
      const rows = Math.min(rowsPer, height - y0);
      const top = Math.max(0, Math.min(y0 - margin, height - canvas.height));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(1, 0, 0, 1, 0, -top);
      drawPass(ctx, renderer, o.world, o.engine, o.shot, o.frame, def, view, basemap);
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
