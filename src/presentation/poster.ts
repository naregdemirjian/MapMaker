// (D360) A poster: the working view printed on a chosen paper, at any size. The view as framed is all on the sheet (a
// sheet of another shape shows more around it), at the date shown, with what the map shows when exported. It is drawn
// in pieces of about 2,000 pixels (each with its own heights, as sharp as the sheet's pixels), each piece drawn with
// some of the map around it so that blurs and shadows meet without a seam, and sent to the data service, which writes
// the file band by band. So neither side holds the whole picture: an A0 sheet at 300 dpi is 140 million pixels.
// The relief is lit as the screen lit the same view (its larger shapes as bold), with the finer detail the sheet's
// pixels hold besides (`lookPx`).
// (D375) The picture alone: no title, no credits on it (they are in the file's information and a text file beside
// it). Or of a size in pixels, the screen's shape, up to 10,000 million pixels; and as a zoomable picture: the pieces'
// tiles at every scale, shrunk and encoded here, a folder that any web browser shows.
import { Api } from '../ui/api.ts';
import type { World } from '../world-model/world.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import type { Instant } from '../core-time/index.ts';
import { MapRenderer, EXPORT_QUALITY } from '../render-engine/map-renderer.ts';
import { makeView, viewBounds, metresPerPixel, DESIGN_WIDTH, FLAT_EXTENT_DEG, type Camera } from '../render-engine/camera.ts';
import { flatOf, flatFit, sheetBox, planOf, radiusOf } from '../domain/flat.ts';
import { defaultShot, type ShotSettings } from './sequence.ts';
import { PASS_DEFS, basemapFor, terrainFor, detailForFrame, renderFrame, creditsFor, creditIdsFor, preloadShot } from './export-driver.ts';
import { prepareVideos } from '../render-engine/assets.ts';
import { loadDatasetRecords, type Basemap } from '../render-engine/basemap.ts';
import type { Ground } from './export-driver.ts';
import { detailNeed } from '../terrain/detail.ts';
import { EARTH_TERRAIN_KEY } from '../terrain/grid.ts';
import { terrainLook } from '../world-model/world-settings.ts';
import { POSTER_MOST_PIXELS, POSTER_MOST_SIDE, ZOOM_TILE, type PosterFormat } from '../export/poster-size.ts';

export { POSTER_MOST_PIXELS, type PosterFormat };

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

/** (D375) Any sharpness may be typed: from 10 dots an inch to what the largest picture allows on the paper. */
export const LEAST_DPI = 10;
export function mostDpi(paper: Paper, landscape: boolean): number {
  const [w, h] = sheetMm(paper, landscape).map((mm) => mm / 25.4);
  return Math.floor(Math.min(POSTER_MOST_SIDE / Math.max(w, h), Math.sqrt(POSTER_MOST_PIXELS / (w * h))) * 10) / 10;
}
export const clampDpi = (dpi: number, paper: Paper, landscape: boolean) => Math.min(mostDpi(paper, landscape), Math.max(LEAST_DPI, dpi));

/** (D375) The sharpness that makes a sheet `across` pixels wide (pixels across typed instead of dots an inch). */
export const dpiForAcross = (across: number, paper: Paper, landscape: boolean) => clampDpi((across * 25.4) / sheetMm(paper, landscape)[0], paper, landscape);

/** A sheet's size in millimetres, turned to lie across (`landscape`) or stand. */
export const sheetMm = (paper: Paper, landscape: boolean): [number, number] => {
  const [a, b] = paper.mm;
  return landscape ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
};

/** (D375) Sizes in millions of pixels offered for a picture of a size in pixels (any width can be typed besides). */
export const PIXEL_SIZES = [25, 100, 250, 500, 1000, 2000, 5000, 10000] as const;

/** (D375) A picture `width` pixels across of a view of `screen`'s shape: its height (the screen's shape kept). */
export const pixelHeight = (width: number, screen: readonly [number, number]) => Math.max(16, Math.round((width * screen[1]) / screen[0]));

/** (D375) The width of a picture of about `megapixels` million pixels of the screen's shape (within what may be made). */
export function widthFor(megapixels: number, screen: readonly [number, number]): number {
  const w = Math.round(Math.sqrt((megapixels * 1e6 * screen[0]) / screen[1]));
  return clampWidth(w, screen);
}

/** (D375) A width kept within what may be made: 1,000 pixels at least; no side or area beyond the most. */
export function clampWidth(width: number, screen: readonly [number, number]): number {
  let w = Math.max(1000, Math.round(width) || 1000);
  w = Math.min(w, POSTER_MOST_SIDE, Math.floor((POSTER_MOST_SIDE * screen[0]) / screen[1]));
  while (w * pixelHeight(w, screen) > POSTER_MOST_PIXELS) w--;
  return w;
}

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
export function piecesOf(width: number, height: number, size = PIECE, sizeDown = size): Array<[number, number, number, number]> {
  const cols = Math.ceil(width / size), rows = Math.ceil(height / sizeDown);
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

/**
 * (D375) A PNG's bands no larger than this many bytes in the data service (a band is held until its last piece has
 * come): a picture 100,000 pixels across is drawn in bands of 853 rows.
 */
export const BAND_BYTES = 256e6;
export const bandRows = (width: number) => Math.max(256, Math.min(PIECE, Math.floor(BAND_BYTES / (3 * width))));

/**
 * (D375) A zoomable picture's pieces: 2,048 pixels a side from the top left corner (the last of a row or column what is
 * left), so that each piece's tiles, and their halves to a sixteenth, fall on whole tiles.
 */
export function alignedPieces(width: number, height: number, size = PIECE): Array<[number, number, number, number]> {
  const out: Array<[number, number, number, number]> = [];
  for (let y = 0; y < height; y += size) for (let x = 0; x < width; x += size) out.push([x, y, Math.min(size, width - x), Math.min(size, height - y)]);
  return out;
}

/** The pixels of the map drawn round a piece, and not kept (blurs, shadows, the relief's reach meet without a seam). */
export const pieceMargin = (lookPx: number) => Math.min(256, Math.ceil(Math.max(48, 12 * lookPx)));

/** The order the credits are written in, the heights' own close-up sources standing for the coarser ones. */
const CREDIT_ORDER = ['natural-earth', 'earth-coast', 'terrain-tiles', 'terrain-tiles-close', 'mapterhorn', 'copernicus-dem', 'pole-heights', 'sea-mends', 'earth-ice', 's2cloudless', 'blue-marble-ng', 'paleomap', 'paleomap-plates'];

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
/** The same for the lands' own surveys joined in Mapterhorn (Copernicus's heights and the United States' survey are named always). */
const LAND_SOURCES: typeof HEIGHT_SOURCES = [
  ['© Klimadatastyrelsen (Greenland)', [-74, 59, -10, 84]], ['© Norwegian Polar', [-10, 70.5, 36, 81.5]], ['© Kartverket', [4, 57.9, 31.5, 71.5]],
  ['National Land Survey of Finland', [19, 59.5, 31.7, 70.2]], ['Lantmäteriet', [10.5, 55, 24.5, 69.2]], ['Natural Science Institute', [-25, 63, -13, 67]],
  ['The Faroese', [-8, 61, -6, 62.7]], ['contains information', [-141, 41.6, -52, 84]], ['Toitū', [165, -53, 185, -29]], ['Geoscience Australia', [112, -55, 160, -9]],
  ['the LIST', [143, -55, 160, -39]], ['© Klimadatastyrelsen (Denmark)', [8, 54.5, 15.3, 57.9]], ['contains public', [-8.7, 49.8, 1.9, 60.9]],
  ['IGN', [-5.3, 41.3, 9.7, 51.2]], ['IGN', [-63.2, 14.3, -60.7, 18.2]], ['IGN', [45, -21.5, 55.9, -12.5]], ['IGN', [-56.5, 46.7, -56, 47.2]], ['IGN', [-54.7, 2, -51.5, 6]],
  ['INGV', [6.6, 35.4, 18.6, 47.1]], ['scne.es', [-18.3, 27.5, 4.5, 43.9]], ['Direção', [-31.5, 30, -6.1, 42.2]], ['© GeoBasis', [5.8, 51.2, 14.5, 55.1]],
  ['AHN', [3.3, 50.7, 7.3, 53.6]], ['AHN', [-68.5, 12, -62.9, 17.7]], ['GUGiK', [14, 49, 24.2, 55]], ['Latvijas', [20.9, 55.6, 28.3, 58.1]],
  ['Republic of Estonia', [21.7, 57.5, 28.3, 59.8]], ['Department of Lands and Surveys', [32.2, 34.5, 34.7, 35.8]], ['Geospatial Information', [122.8, 20.2, 154.1, 45.7]],
  ['Department of Land Administration', [118, 21.8, 122.1, 26.4]],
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
    const areas = id === 'terrain-tiles-close' ? HEIGHT_SOURCES : id === 'mapterhorn' ? LAND_SOURCES : null;
    if (areas && shows) return d.credit.replace(/\.$/, '').split('; ').filter((part) => { const src = areas.filter(([name]) => part.startsWith(name)); return !src.length || src.some((q) => overlaps(shows, q[1])); }).join('; ');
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
  /** (D375) A picture this many pixels across, the screen's shape (null: the paper's size at its sharpness). */
  pixels?: number | null;
  format: PosterFormat;
  /** The file's name (the map's). */
  name: string;
  /** (D637) A PDF of a paper with bleed and crop marks: this many millimetres of picture beyond each edge of the paper. */
  bleedMm?: number | null;
}

export interface PosterPlan {
  request: PosterRequest;
  shot: ShotSettings;
  width: number;
  height: number;
  lookPx: number;
  /** Every dataset's full credit (the file's own information and the text file beside it), and in one line. */
  credits: string[];
  line: string;
  /** (D375) Metres of ground a pixel at the picture's middle shows (null: not known, a globe's edge). */
  metresPerPixel: number | null;
  basemap: Basemap | null;
  terrain: Ground | null;
  /** The zoom of the Earth's heights its pieces are drawn with (null: none fetched). */
  heightsZoom: number | null;
  /** The area the sheet shows. */
  bounds: { west: number; south: number; east: number; north: number } | null;
}

/** The shot a poster is drawn as: one moment, the camera as framed; nothing on it but the map (D375). */
/**
 * A flat map seen whole on the screen (its "Whole map" view) is seen whole on the poster, its sheet filling the
 * paper (D386); null for any other view, which the poster shows as the screen does.
 */
export function flatWholeCamera(world: World, r: Pick<PosterRequest, 'spaceId' | 'camera' | 'screen'>, poster: readonly [number, number]): Camera | null {
  const sp = world.get('map_space', r.spaceId), f = flatOf(sp);
  if (!sp || !f || r.camera.projection !== 'flat' || r.camera.rotation) return null;
  const R = radiusOf(sp), fit = flatFit(f, R, r.screen[0], r.screen[1]);
  const [cx, cy] = planOf(r.camera.lon, r.camera.lat, R), [fx, fy] = planOf(fit.lon, fit.lat, R), long = Math.max(f.width, f.height);
  if (Math.abs(r.camera.zoom - fit.zoom) > 0.05 || Math.hypot(cx - fx, cy - fy) > long * 0.01) return null;
  const box = sheetBox(f), [wp, hp] = poster;
  const base = (wp * 0.96) / (2 * Math.tan((FLAT_EXTENT_DEG * Math.PI) / 180));
  // (A hair of paper round the sheet: 1.5 % at its tighter side.)
  const a = 0.985 * Math.min(wp / (box[2] - box[0]), hp / (box[3] - box[1]));
  const { meridian: _held, ...rest } = r.camera;
  return { ...rest, lon: fit.lon, lat: fit.lat, zoom: Math.log2((a * R) / base) };
}

function posterShot(world: World, r: PosterRequest, width: number, height: number): ShotSettings {
  // (D637) With bleed the picture is larger than the paper: the camera is the paper's, its scale kept on the larger picture.
  const [tw, th] = requestPixels(r);
  let camera = flatWholeCamera(world, r, [tw, th]) ?? posterCamera(r.camera, r.screen, [tw, th]);
  if (width !== tw) camera = { ...camera, zoom: camera.zoom + Math.log2(camera.projection === 'globe' ? Math.min(tw, th) / Math.min(width, height) : tw / width) };
  const shot = defaultShot(r.spaceId, camera, r.time, r.time, 24, 0);
  shot.width = width; shot.height = height; shot.overlays = [];
  if (r.branch) shot.branch = r.branch;
  return shot;
}

/** (D375) A request's pixels: the paper's at its sharpness, or the width asked and the screen's shape. */
export const requestPixels = (r: Pick<PosterRequest, 'paper' | 'landscape' | 'dpi' | 'pixels' | 'screen'>): [number, number] =>
  r.pixels ? [r.pixels, pixelHeight(r.pixels, r.screen)] : posterPixels(r.paper, r.landscape, r.dpi);

/** (D637) The pixels of bleed beyond each edge of the paper (0 unless a PDF of a paper with bleed is asked for). */
export const bleedPixels = (r: Pick<PosterRequest, 'bleedMm' | 'dpi' | 'pixels' | 'format'>): number =>
  r.bleedMm && r.bleedMm > 0 && !r.pixels && r.format === 'pdf' ? Math.round((r.bleedMm / 25.4) * r.dpi) : 0;
/** (D637) The picture drawn: the paper's pixels and the bleed round them. */
export const fullPixels = (r: Pick<PosterRequest, 'paper' | 'landscape' | 'dpi' | 'pixels' | 'screen' | 'bleedMm' | 'format'>): [number, number] => {
  const [w, h] = requestPixels(r), b = bleedPixels(r);
  return [w + 2 * b, h + 2 * b];
};

/** What a poster of a request is drawn with: its shot, size, credits and the map's data (loaded). */
export async function posterPlan(world: World, r: PosterRequest): Promise<PosterPlan> {
  const [width, height] = fullPixels(r);
  const shot = posterShot(world, r, width, height), bare = shot;
  const basemap = await basemapFor(world, r.spaceId);
  const terrain = await terrainFor(world, r.spaceId, bare, 0);
  const credits = await creditsFor(world, bare, terrain, basemap);
  const view = makeView(bare.camera[0].camera, width, height);
  const bounds = viewBounds(view, 0.05);
  const line = await creditLine(creditIdsFor(world, bare, terrain, basemap), bounds);
  // The Earth's heights the pieces will want (for the size to download).
  const space = world.get('map_space', r.spaceId);
  const earthDetail = !!terrain?.key.startsWith(EARTH_TERRAIN_KEY) && !!terrainLook(space)?.detail;
  const mpp = metresPerPixel(view, (space?.radius_m ?? 6371008.8) / 1000);
  const need = earthDetail && bounds ? detailNeed(bounds, mpp, Number.MAX_SAFE_INTEGER, null, true) : null;
  return { request: r, shot, width, height, lookPx: lookPxOf(r.screen, requestPixels(r)), credits, line, metresPerPixel: Number.isFinite(mpp) && mpp > 0 ? mpp : null, basemap, terrain, heightsZoom: need?.z ?? null, bounds };
}

/**
 * A project's small picture for the projects page (D372): the working view as it is, `width` × `height` pixels, without
 * the close-up heights (none fetched) and without texts on it.
 */
export async function drawThumbnail(canvas: HTMLCanvasElement | OffscreenCanvas, world: World, engine: Engine, r: { spaceId: string; camera: Camera; time: Instant; branch?: string | null; screen: [number, number]; seen?: ShotSettings['spaceSeen'] }, width: number, height: number): Promise<void> {
  // A flat map fills the picture (its sides cut off if the view is wider); a globe is seen whole.
  const [ws, hs] = r.screen, { meridian: _held, ...rest } = r.camera;
  const camera = r.camera.projection === 'globe' ? posterCamera(r.camera, r.screen, [width, height]) : { ...rest, zoom: r.camera.zoom + (r.seen?.layout === 'side-by-side' ? 0 : Math.log2(Math.max(1, (height * ws) / (width * hs)))) };
  const shot = defaultShot(r.spaceId, camera, r.time, r.time, 24, 0);
  shot.width = width; shot.height = height; shot.overlays = [];
  // (A solar system as it is seen, D5000: its row fits a picture of any shape.)
  if (r.seen) shot.spaceSeen = r.seen;
  if (r.branch) shot.branch = r.branch;
  const basemap = await basemapFor(world, r.spaceId);
  const terrain = await terrainFor(world, r.spaceId, shot, 0);
  await preloadShot(world, shot, 0);
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const renderer = new MapRenderer();
  renderer.quality = { ...EXPORT_QUALITY };
  // (D429) A great city would hold the app up for seconds if all its buildings were drawn at once: its far pictures
  // are made a few at a time instead, and the picture drawn again when they are there.
  const flat = renderer.flatPainter;
  flat.sketch = true;
  const draw = () => renderFrame(ctx, renderer, world, engine, shot, 0, PASS_DEFS.find((d) => d.name === 'all')!, width, height, basemap, terrain, null);
  draw();
  for (let round = 0; round < 3 && flat.lastCity.pending; round++) {
    const until = performance.now() + 20_000;
    while (flat.lastCity.pending && performance.now() < until) await new Promise((done) => setTimeout(done, 40));
    draw();
  }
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

/** (D375) What a zoomable picture's tiles are written as: WebP where the browser can write it (smaller, as sharp), else JPEG. */
async function tileType(): Promise<'webp' | 'jpg'> {
  const c = new OffscreenCanvas(2, 2);
  c.getContext('2d')!.fillRect(0, 0, 2, 2);
  const probe = await c.convertToBlob({ type: 'image/webp', quality: TILE_QUALITY });
  return probe.type === 'image/webp' ? 'webp' : 'jpg';
}
const TILE_QUALITY = 0.92;

/** (D375) A zoomable picture's scales (level 0 one pixel, the last the picture's own). */
export const zoomLevels = (width: number, height: number) => Math.ceil(Math.log2(Math.max(width, height))) + 1;

/**
 * (D375) Tiles packed for the data service: their count, then each one's level, column, row, length and picture (see
 * `TileSetFile.addPiece`).
 */
export function packTiles(tiles: Array<{ level: number; col: number; row: number; data: Uint8Array }>): Uint8Array {
  const out = new Uint8Array(4 + tiles.reduce((n, t) => n + 13 + t.data.length, 0));
  const dv = new DataView(out.buffer);
  dv.setUint32(0, tiles.length, true);
  let at = 4;
  for (const t of tiles) {
    dv.setUint8(at, t.level); dv.setUint32(at + 1, t.col, true); dv.setUint32(at + 5, t.row, true); dv.setUint32(at + 9, t.data.length, true);
    out.set(t.data, at + 13);
    at += 13 + t.data.length;
  }
  return out;
}

/** (D375) A picture cut into tiles of a level whose top left pixel is (`x0`, `y0`) of that level (multiples of the tile). */
async function tilesOf(src: OffscreenCanvas, level: number, x0: number, y0: number, type: 'webp' | 'jpg', quality = TILE_QUALITY): Promise<Array<{ level: number; col: number; row: number; data: Uint8Array }>> {
  const jobs: Array<Promise<{ level: number; col: number; row: number; data: Uint8Array }>> = [];
  for (let ty = 0; ty < src.height; ty += ZOOM_TILE) for (let tx = 0; tx < src.width; tx += ZOOM_TILE) {
    const w = Math.min(ZOOM_TILE, src.width - tx), h = Math.min(ZOOM_TILE, src.height - ty);
    const c = new OffscreenCanvas(w, h);
    c.getContext('2d')!.drawImage(src, tx, ty, w, h, 0, 0, w, h);
    const col = (x0 + tx) / ZOOM_TILE, row = (y0 + ty) / ZOOM_TILE;
    jobs.push(c.convertToBlob({ type: type === 'webp' ? 'image/webp' : 'image/jpeg', quality }).then(async (b) => ({ level, col, row, data: new Uint8Array(await b.arrayBuffer()) })));
  }
  return Promise.all(jobs);
}

/** (D375) A picture halved (its odd last row or column a half pixel), smoothly. */
function halve(src: OffscreenCanvas, w = Math.ceil(src.width / 2), h = Math.ceil(src.height / 2)): OffscreenCanvas {
  const c = new OffscreenCanvas(Math.max(1, w), Math.max(1, h));
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, src.width, src.height, 0, 0, c.width, c.height);
  return c;
}

/** (D375) Of a zoomable picture, the pieces' halves down to a sixteenth are cut into tiles; the sixteenths gathered whole. */
const GATHERED = 4;

/**
 * (D909) Where a piece's pixels are once drawn: a canvas, and the piece's top left corner in it (the map draws some of
 * itself round each piece, D360; a galaxy's final path none).
 */
export interface PieceDrawn { canvas: OffscreenCanvas; sx: number; sy: number }

/** (D909) What a picture's file is started with (the data service's settings, but for the tiles' kind, chosen here). */
export interface PictureStart { name: string; credits: string[]; dpi: number | null; paper: string | null; paperMm: [number, number] | null; bleedMm?: number | null }

/**
 * (D909) A picture written to its file in pieces, whatever draws them (the map's renderer, D360; a galaxy's final path,
 * D909): a PNG or PDF band by band, the pieces of a band left to right; or a zoomable picture (D375), its pieces on
 * whole tiles, each cut into tiles and halved to a sixteenth, the sixteenths gathered and the smaller scales made from
 * them. One piece on its way while the next is drawn. Stopped on `isCancelled` (the unfinished file taken away).
 */
export async function writePicture(o: {
  projectId: string; width: number; height: number; format: PosterFormat; start: PictureStart;
  /** Draws the piece at x, y of w by h pixels (on a canvas at least `room` larger each way: the largest piece plus that). */
  drawPiece: (x: number, y: number, w: number, h: number) => Promise<PieceDrawn>;
  pieceSize?: number; onProgress?: (done: number, total: number) => void; isCancelled?: () => boolean;
  /** (D3029) How closely a zoomable picture's tiles keep to it as compressed (0 to 1; TILE_QUALITY if not said). */
  tileQuality?: number;
}): Promise<{ file: string; bytes: number; credits: string | null; pieces: number }> {
  const { width, height, format } = o, zoomable = format === 'tiles';
  const type = zoomable ? await tileType() : undefined;
  const job = await Api.startPoster(o.projectId, { ...o.start, width, height, format, tileType: type });
  const size = o.pieceSize ?? PIECE;
  // (A zoomable picture's pieces on whole tiles; a wide PNG's bands lower, the data service holding a band at a time.)
  const pieces = zoomable ? alignedPieces(width, height, size) : piecesOf(width, height, size, Math.min(size, bandRows(width)));
  // A zoomable picture's scales: the top one the picture's own; its sixteenths gathered whole (at 10,000 million pixels, 39 million).
  const top = zoomable ? zoomLevels(width, height) - 1 : 0, k16 = 2 ** GATHERED;
  const gathered = zoomable ? new OffscreenCanvas(Math.ceil(width / k16), Math.ceil(height / k16)) : null;
  let sending: Promise<unknown> = Promise.resolve();
  try {
    for (let i = 0; i < pieces.length; i++) {
      if (o.isCancelled?.()) throw new Error('Poster stopped.');
      const [x, y, w, h] = pieces[i];
      const { canvas, sx, sy } = await o.drawPiece(x, y, w, h);
      if (o.isCancelled?.()) throw new Error('Poster stopped.');
      let body: Uint8Array;
      if (zoomable) {
        // The piece on an opaque ground (as the PNG's white paper), its tiles, and its halves' to an eighth.
        let level = new OffscreenCanvas(w, h);
        const g = level.getContext('2d')!;
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
        g.drawImage(canvas, sx, sy, w, h, 0, 0, w, h);
        const tiles: Awaited<ReturnType<typeof tilesOf>> = [];
        for (let k = 0; ; k++) {
          if (k === GATHERED) { gathered!.getContext('2d')!.drawImage(level, x / k16, y / k16); break; }
          tiles.push(...await tilesOf(level, top - k, x / 2 ** k, y / 2 ** k, type!, o.tileQuality));
          const f = 2 ** (k + 1);
          level = halve(level, Math.ceil((x + w) / f) - x / f, Math.ceil((y + h) / f) - y / f);
        }
        body = packTiles(tiles);
      } else {
        const ctx = canvas.getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
        const pixels = ctx.getImageData(sx, sy, w, h).data;
        body = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
      }
      // (One piece on its way while the next is drawn; the file takes them in order.)
      await sending;
      sending = Api.sendPosterPiece(o.projectId, job.jobId, x, y, w, h, body).then(() => o.onProgress?.(i + 1, pieces.length));
    }
    await sending;
    if (gathered) {
      // The smaller scales, from the gathered sixteenths down to one pixel, sent a few hundred tiles at a time.
      let level = gathered, batch: Awaited<ReturnType<typeof tilesOf>> = [];
      for (let l = top - GATHERED; l >= 0; l--) {
        if (o.isCancelled?.()) throw new Error('Poster stopped.');
        batch.push(...await tilesOf(level, l, 0, 0, type!, o.tileQuality));
        if (batch.length >= 256 || l === 0) { await Api.sendPosterPiece(o.projectId, job.jobId, 0, 0, 0, 0, packTiles(batch)); batch = []; }
        if (l > 0) level = halve(level);
      }
    }
    const fin = await Api.finishPoster(o.projectId, job.jobId);
    return { ...fin, pieces: pieces.length };
  } catch (e) {
    await sending.catch(() => undefined);
    await Api.stopPoster(o.projectId, job.jobId).catch(() => undefined);
    throw e;
  }
}

/** (D909) What a poster's file is started with, from its request: the paper's size and sharpness, or none (a size in pixels). */
export const pictureStart = (r: Pick<PosterRequest, 'name' | 'pixels' | 'dpi' | 'paper' | 'landscape' | 'bleedMm' | 'format'>, credits: string[]): PictureStart =>
  r.pixels ? { name: r.name, credits, dpi: null, paper: null, paperMm: null } : { name: r.name, credits, dpi: r.dpi, paper: r.paper.name, paperMm: sheetMm(r.paper, r.landscape), bleedMm: bleedPixels(r) ? r.bleedMm : null };

/** A poster drawn in pieces and written to its file; `onProgress` after each piece. Stopped on `isCancelled` (the unfinished file taken away). */
export async function makePoster(o: {
  projectId: string; world: World; engine: Engine; plan: PosterPlan;
  onProgress?: (done: number, total: number) => void; isCancelled?: () => boolean; pieceSize?: number;
}): Promise<PosterResult> {
  const started = performance.now();
  const { plan, world, engine } = o, { width, height, shot, lookPx } = plan;
  const r = plan.request, zoomable = r.format === 'tiles';
  const all = PASS_DEFS.find((d) => d.name === 'all')!;
  const videoFills = await preloadShot(world, shot, 0);
  // A fresh renderer, at the exports' own finest quality, as for any export.
  const renderer = new MapRenderer();
  renderer.quality = { ...EXPORT_QUALITY };
  renderer.caching = 'always';
  const size = o.pieceSize ?? PIECE, margin = pieceMargin(lookPx);
  // (The canvas the pieces are drawn on: the largest piece and the map round it.)
  const pieces = zoomable ? alignedPieces(width, height, size) : piecesOf(width, height, size, Math.min(size, bandRows(width)));
  const canvas = new OffscreenCanvas(Math.max(...pieces.map((p) => p[2])) + 2 * margin, Math.max(...pieces.map((p) => p[3])) + 2 * margin);
  const ctx = canvas.getContext('2d', { willReadFrequently: !zoomable }) as unknown as CanvasRenderingContext2D;
  const fin = await writePicture({
    projectId: o.projectId, width, height, format: r.format, start: pictureStart(r, plan.credits), pieceSize: size, onProgress: o.onProgress, isCancelled: o.isCancelled,
    drawPiece: async (x, y, w, h) => {
      const part = [x - margin, y - margin, w + 2 * margin, h + 2 * margin] as const;
      const detail = await detailForFrame(world, shot, 0, width, height, plan.terrain, part);
      if (videoFills.length) await prepareVideos(videoFills, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(1, 0, 0, 1, -part[0], -part[1]);
      renderFrame(ctx, renderer, world, engine, shot, 0, all, width, height, plan.basemap, plan.terrain, detail, lookPx);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      return { canvas, sx: margin, sy: margin };
    },
  });
  return { ...fin, seconds: (performance.now() - started) / 1000 };
}
