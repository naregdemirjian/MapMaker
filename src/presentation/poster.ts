// (D360) A poster: the working view printed on a chosen paper, at any size. The view as framed is all on the sheet (a
// sheet of another shape shows more around it), at the date shown, with what the map shows when exported. It is drawn
// in pieces of about 2,000 pixels (each with its own heights, as sharp as the sheet's pixels), each piece drawn with
// some of the map around it so that blurs and shadows meet without a seam, and sent to the data service, which writes
// the file band by band. So neither side holds the whole picture: an A0 sheet at 300 dpi is 140 million pixels.
// The relief is lit as the screen lit the same view (its larger shapes as bold), with the finer detail the sheet's
// pixels hold besides (`lookPx`).
import { Api } from '../ui/api.ts';
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import type { Instant } from '../core-time/index.ts';
import { MapRenderer, EXPORT_QUALITY } from '../render-engine/map-renderer.ts';
import { makeView, viewBounds, metresPerPixel, DESIGN_WIDTH, type Camera } from '../render-engine/camera.ts';
import { defaultShot, wrapText, DEFAULT_TEXT_BOX, type ShotSettings, type Overlay } from './sequence.ts';
import { PASS_DEFS, basemapFor, terrainFor, detailForFrame, renderFrame, creditsFor, creditIdsFor, preloadShot } from './export-driver.ts';
import { prepareVideos } from '../render-engine/assets.ts';
import { loadDatasetRecords, type Basemap } from '../render-engine/basemap.ts';
import type { Ground } from './export-driver.ts';
import { detailNeed } from '../terrain/detail.ts';
import { EARTH_TERRAIN_KEY } from '../terrain/grid.ts';
import { terrainLook } from '../world-model/world-settings.ts';

export interface Paper { id: string; name: string; /** Millimetres across and down, upright. */ mm: [number, number] }

/** The papers offered: the A sizes, and the American ones. */
export const PAPERS: Paper[] = [
  { id: 'a4', name: 'A4', mm: [210, 297] },
  { id: 'a3', name: 'A3', mm: [297, 420] },
  { id: 'a2', name: 'A2', mm: [420, 594] },
  { id: 'a1', name: 'A1', mm: [594, 841] },
  { id: 'a0', name: 'A0', mm: [841, 1189] },
  { id: 'letter', name: 'US Letter', mm: [215.9, 279.4] },
  { id: 'tabloid', name: 'Tabloid (11 × 17 in)', mm: [279.4, 431.8] },
  { id: '18x24', name: '18 × 24 in', mm: [457.2, 609.6] },
  { id: '24x36', name: '24 × 36 in', mm: [609.6, 914.4] },
];

/** The print's sharpness: 300 dots an inch for prints looked at closely, 150 for large ones seen from further. */
export const PRINT_DPI = [150, 300] as const;

export type PosterFormat = 'png' | 'pdf';

/** A sheet's size in millimetres, turned to lie across (`landscape`) or stand. */
export const sheetMm = (paper: Paper, landscape: boolean): [number, number] => {
  const [a, b] = paper.mm;
  return landscape ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
};

/** A sheet's pixels at a sharpness. */
export function posterPixels(paper: Paper, landscape: boolean, dpi: number): [number, number] {
  const [w, h] = sheetMm(paper, landscape);
  return [Math.round((w / 25.4) * dpi), Math.round((h / 25.4) * dpi)];
}

/**
 * The camera of a poster of `poster` pixels of a view of `screen` pixels: the whole of the view on the sheet, centred
 * (a sheet of another shape shows more around it, above and below or on either side).
 */
export function posterCamera(camera: Camera, screen: readonly [number, number], poster: readonly [number, number]): Camera {
  const [ws, hs] = screen, [wp, hp] = poster;
  // A round globe's size follows the shorter side of its frame; a flat map's, the width.
  const k = camera.projection === 'globe'
    ? (Math.min(ws, hs) * Math.min(wp / ws, hp / hs)) / Math.min(wp, hp)
    : Math.min(1, (hp * ws) / (wp * hs));
  const { meridian: _held, ...rest } = camera;
  return { ...rest, zoom: camera.zoom + Math.log2(k) };
}

/** A poster's pixels to one of the screen's: the sheet's scale over the screen's, for the same ground. */
export const lookPxOf = (screen: readonly [number, number], poster: readonly [number, number]): number => Math.max(1, Math.min(poster[0] / screen[0], poster[1] / screen[1]));

/** The pieces a poster is drawn in ([x, y, width, height]), band by band from the top, each band left to right. */
export function piecesOf(width: number, height: number, size = PIECE): Array<[number, number, number, number]> {
  const cols = Math.ceil(width / size), rows = Math.ceil(height / size);
  const out: Array<[number, number, number, number]> = [];
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round((r * height) / rows), y1 = Math.round(((r + 1) * height) / rows);
    for (let c = 0; c < cols; c++) {
      const x0 = Math.round((c * width) / cols), x1 = Math.round(((c + 1) * width) / cols);
      out.push([x0, y0, x1 - x0, y1 - y0]);
    }
  }
  return out;
}

/** The most pixels a piece is across (its heights are then a few hundred tiles at most). */
export const PIECE = 2048;

/** The pixels of the map drawn round a piece, and not kept (blurs, shadows, the relief's reach meet without a seam). */
export const pieceMargin = (lookPx: number) => Math.min(256, Math.ceil(Math.max(48, 12 * lookPx)));

/** The order the credits are written in, the heights' own close-up sources standing for the coarser ones. */
const CREDIT_ORDER = ['natural-earth', 'terrain-tiles', 'terrain-tiles-close', 'copernicus-dem', 's2cloudless', 'blue-marble-ng', 'paleomap', 'paleomap-plates'];

type Box = { west: number; south: number; east: number; north: number };

/**
 * The close-up heights' sources with credits of their own, each with the area it covers ([west, south, east, north]): a
 * sheet names those of the areas it shows (the global ones always).
 */
const HEIGHT_SOURCES: Array<[string, [number, number, number, number]]> = [
  ['ArcticDEM', [-180, 60, 180, 90]], ['Australia', [112, -44, 154, -10]], ['Austria', [9.5, 46.3, 17.2, 49.1]],
  ['Canada', [-141, 41.6, -52, 84]], ['Europe', [-32, 27, 45, 72]], ['Mexico', [-118.5, 14.5, -86.5, 32.8]],
  ['New Zealand', [166, -48, 179, -34]], ['Norway', [4, 57.9, 31.5, 71.5]], ['United Kingdom', [-6.5, 49.8, 1.8, 55.9]],
];
const overlaps = (b: Box, [w, s, e, n]: [number, number, number, number]) =>
  b.south <= n && b.north >= s && (b.east - b.west >= 360 || [-360, 0, 360].some((k) => b.west + k <= e && b.east + k >= w));

/** The credits for a poster's corner: each dataset drawn, its own credit (the close-up heights' sources of the area shown). */
export async function creditLine(ids: Set<string>, shows: Box | null = null): Promise<string> {
  const records = await loadDatasetRecords();
  const parts = CREDIT_ORDER.filter((id) => ids.has(id) && !(id === 'terrain-tiles' && ids.has('terrain-tiles-close'))).map((id) => {
    const d = records.find((r) => r.id === id);
    if (!d) return '';
    if (id === 'natural-earth') return 'Made with Natural Earth';
    if (id === 'copernicus-dem') return `Copernicus DEM GLO-90 ${d.credit}`;
    if (id === 'terrain-tiles-close' && shows) return d.credit.replace(/\.$/, '').split('; ').filter((part) => { const src = HEIGHT_SOURCES.find(([name]) => part.startsWith(name)); return !src || overlaps(shows, src[1]); }).join('; ');
    return d.credit;
  }).filter(Boolean);
  return parts.length ? `Map data: ${parts.join(' · ')}` : '';
}

export interface PosterRequest {
  spaceId: string;
  camera: Camera;
  time: Instant;
  branch?: string | null;
  /** The working view's size in the screen's own pixels (the device's). */
  screen: [number, number];
  paper: Paper;
  landscape: boolean;
  dpi: number;
  format: PosterFormat;
  /** A title across the top (empty: none), and whether the credits are written in the bottom corner. */
  title: string;
  credits: boolean;
  /** The file's name (the map's). */
  name: string;
}

export interface PosterPlan {
  request: PosterRequest;
  shot: ShotSettings;
  width: number;
  height: number;
  lookPx: number;
  /** Every dataset's full credit (the file's own information and the text file beside it), and the corner's line. */
  credits: string[];
  line: string;
  basemap: Basemap | null;
  terrain: Ground | null;
  /** The zoom of the Earth's heights its pieces are drawn with (null: none fetched). */
  heightsZoom: number | null;
  /** The area the sheet shows. */
  bounds: { west: number; south: number; east: number; north: number } | null;
}

/** A small point of a sheet in its pixels. */
const ptPx = (dpi: number) => dpi / 72;

/** The shot a poster is drawn as: one moment, the camera as framed, its title and the credits as texts on it. */
function posterShot(r: PosterRequest, width: number, height: number, line: string): ShotSettings {
  const shot = defaultShot(r.spaceId, posterCamera(r.camera, r.screen, [width, height]), r.time, r.time, 24, 0);
  shot.width = width; shot.height = height; shot.overlays = [];
  if (r.branch) shot.branch = r.branch;
  const unit = width / DESIGN_WIDTH, short = Math.min(width, height);
  const overlays: Overlay[] = [];
  const base = { inFrame: 0, outFrame: shot.frames - 1, fade: 0, datePrecision: 'day' as const };
  if (r.title.trim()) {
    const px = 0.035 * short, top = 0.03 * short;
    overlays.push({ ...base, id: 'poster-title', kind: 'text', text: r.title.trim(), x: 0.5, y: (top + px * 0.75) / height, size: px / unit, color: '#f4efe6', background: 'rgba(8,14,22,0.55)', align: 'center' });
  }
  if (r.credits && line) {
    // Six points high, in lines as wide as seven tenths of the sheet at most, four millimetres in from its corner.
    const px = 6 * ptPx(r.dpi), pad = px * 0.5, edge = (4 / 25.4) * r.dpi, wrap = 0.7 * width - 2 * pad;
    const font = `400 ${px}px "Segoe UI", Arial, sans-serif`;
    const measure = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1).getContext('2d') : null;
    if (measure) measure.font = font;
    const lines = measure ? wrapText(line, wrap, (s) => measure.measureText(s).width).length : Math.ceil((line.length * px * 0.5) / wrap);
    const h = lines * px * 1.25;
    overlays.push({
      ...base, id: 'poster-credits', kind: 'text', text: line, x: (width - edge - pad) / width, y: (height - edge - pad - h / 2) / height, size: px / unit,
      color: '#2b2b2b', background: 'rgba(255,255,255,0.72)', align: 'right',
      box: { ...DEFAULT_TEXT_BOX, font: 'Segoe UI', weight: 400, wrap: wrap / unit, padding: pad / unit, radius: (px * 0.3) / unit, seconds: 0, enter: 'none', exit: 'none' },
    });
  }
  shot.overlays = overlays;
  return shot;
}

/** What a poster of a request is drawn with: its shot, size, credits and the map's data (loaded). */
export async function posterPlan(world: World, r: PosterRequest): Promise<PosterPlan> {
  const [width, height] = posterPixels(r.paper, r.landscape, r.dpi);
  const bare = posterShot({ ...r, title: '', credits: false }, width, height, '');
  const basemap = await basemapFor(world, r.spaceId);
  const terrain = await terrainFor(world, r.spaceId, bare);
  const credits = await creditsFor(world, bare, terrain, basemap);
  const view = makeView(bare.camera[0].camera, width, height);
  const bounds = viewBounds(view, 0.05);
  const line = await creditLine(creditIdsFor(world, bare, terrain, basemap), bounds);
  const shot = posterShot(r, width, height, line);
  // The Earth's heights the pieces will want (for the size to download).
  const space = world.get('map_space', r.spaceId);
  const earthDetail = !!terrain?.key.startsWith(EARTH_TERRAIN_KEY) && !!terrainLook(space)?.detail;
  const need = earthDetail && bounds ? detailNeed(bounds, metresPerPixel(view, (space?.radius_m ?? 6371008.8) / 1000), Number.MAX_SAFE_INTEGER, null, true) : null;
  return { request: r, shot, width, height, lookPx: lookPxOf(r.screen, [width, height]), credits, line, basemap, terrain, heightsZoom: need?.z ?? null, bounds };
}

/**
 * A project's small picture for the projects page (D372): the working view as it is, `width` × `height` pixels, without
 * the close-up heights (none fetched) and without texts on it.
 */
export async function drawThumbnail(canvas: HTMLCanvasElement | OffscreenCanvas, world: World, engine: Engine, r: { spaceId: string; camera: Camera; time: Instant; branch?: string | null; screen: [number, number] }, width: number, height: number): Promise<void> {
  // A flat map fills the picture (its sides cut off if the view is wider); a globe is seen whole.
  const [ws, hs] = r.screen, { meridian: _held, ...rest } = r.camera;
  const camera = r.camera.projection === 'globe' ? posterCamera(r.camera, r.screen, [width, height]) : { ...rest, zoom: r.camera.zoom + Math.log2(Math.max(1, (height * ws) / (width * hs))) };
  const shot = defaultShot(r.spaceId, camera, r.time, r.time, 24, 0);
  shot.width = width; shot.height = height; shot.overlays = [];
  if (r.branch) shot.branch = r.branch;
  const basemap = await basemapFor(world, r.spaceId);
  const terrain = await terrainFor(world, r.spaceId, shot);
  await preloadShot(world, shot, 0);
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const renderer = new MapRenderer();
  renderer.quality = { ...EXPORT_QUALITY };
  renderFrame(ctx, renderer, world, engine, shot, 0, PASS_DEFS.find((d) => d.name === 'all')!, width, height, basemap, terrain, null);
}

/** A small picture of a poster (`width` pixels across), drawn as the sheet will be, onto `canvas`. */
export async function drawPosterPreview(canvas: HTMLCanvasElement | OffscreenCanvas, world: World, engine: Engine, plan: PosterPlan, width: number): Promise<void> {
  const height = Math.max(1, Math.round((width * plan.height) / plan.width));
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const renderer = new MapRenderer();
  renderer.quality = { ...EXPORT_QUALITY };
  await preloadShot(world, plan.shot, 0);
  const detail = await detailForFrame(world, plan.shot, 0, width, height, plan.terrain);
  renderFrame(ctx, renderer, world, engine, plan.shot, 0, PASS_DEFS.find((d) => d.name === 'all')!, width, height, plan.basemap, plan.terrain, detail);
}

export interface PosterResult { file: string; bytes: number; credits: string | null; seconds: number; pieces: number }

/** A poster drawn in pieces and written to its file; `onProgress` after each piece. Stopped on `isCancelled` (the unfinished file taken away). */
export async function makePoster(o: {
  projectId: string; world: World; engine: Engine; plan: PosterPlan;
  onProgress?: (done: number, total: number) => void; isCancelled?: () => boolean; pieceSize?: number;
}): Promise<PosterResult> {
  const started = performance.now();
  const { plan, world, engine } = o, { width, height, shot, lookPx } = plan;
  const all = PASS_DEFS.find((d) => d.name === 'all')!;
  const videoFills = await preloadShot(world, shot, 0);
  const job = await Api.startPoster(o.projectId, {
    name: plan.request.name, width, height, format: plan.request.format, dpi: plan.request.dpi, paper: plan.request.paper.name,
    paperMm: sheetMm(plan.request.paper, plan.request.landscape), credits: plan.credits,
  });
  // A fresh renderer, at the exports' own finest quality, as for any export.
  const renderer = new MapRenderer();
  renderer.quality = { ...EXPORT_QUALITY };
  renderer.caching = 'always';
  const size = o.pieceSize ?? PIECE, margin = pieceMargin(lookPx);
  const pieces = piecesOf(width, height, size);
  const canvas = new OffscreenCanvas(Math.max(...pieces.map((p) => p[2])) + 2 * margin, Math.max(...pieces.map((p) => p[3])) + 2 * margin);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
  let sending: Promise<unknown> = Promise.resolve();
  try {
    for (let i = 0; i < pieces.length; i++) {
      if (o.isCancelled?.()) throw new Error('Poster stopped.');
      const [x, y, w, h] = pieces[i];
      const part = [x - margin, y - margin, w + 2 * margin, h + 2 * margin] as const;
      const detail = await detailForFrame(world, shot, 0, width, height, plan.terrain, part);
      if (videoFills.length) await prepareVideos(videoFills, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(1, 0, 0, 1, -part[0], -part[1]);
      renderFrame(ctx, renderer, world, engine, shot, 0, all, width, height, plan.basemap, plan.terrain, detail, lookPx);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const pixels = ctx.getImageData(margin, margin, w, h).data;
      // (One piece on its way while the next is drawn; the file takes them in order.)
      await sending;
      sending = Api.sendPosterPiece(o.projectId, job.jobId, x, y, w, h, new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength)).then(() => o.onProgress?.(i + 1, pieces.length));
    }
    await sending;
    const fin = await Api.finishPoster(o.projectId, job.jobId);
    return { ...fin, seconds: (performance.now() - started) / 1000, pieces: pieces.length };
  } catch (e) {
    await sending.catch(() => undefined);
    await Api.stopPoster(o.projectId, job.jobId).catch(() => undefined);
    throw e;
  }
}
