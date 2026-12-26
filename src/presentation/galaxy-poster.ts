// (D909, the Galaxy Studio's step 6a) A galaxy map's posters and zoomable pictures: the galaxy as seen now, on a chosen
// paper or at a size in pixels, through the one final path (galaxy-volume.ts: `finalBegin`, `finalTile`), which the
// map's Render… takes too. The picture is drawn in tiles of the whole picture's own grid, each in the whole picture's
// coordinates, so they meet without a seam however the file's pieces are cut; the pieces go to the data service's
// writers as the map's posters' do (poster.ts: `writePicture`), so nothing holds the whole picture. One exposure for the
// whole picture, metered once; the glow from its one small copy. The picture alone: the galaxy, without the map's
// marks. Older pictures already kept stay as they are: only new ones are made this way.
import type { Camera } from '../render-engine/camera.ts';
import { galaxyModel, type GalaxySettings } from '../space/galaxy.ts';
import type { GalaxyAppearance } from '../space/galaxy-look.ts';
import { galaxyVolume, cardBack, shotOf, type FinalPass, type GalaxyShot, type GalaxyVolume } from '../space/galaxy-volume.ts';
import { makeSpaceView, type SpaceView } from '../space/space-view.ts';
import { draws6, galaxyLens } from '../space/galaxy6-view-on.ts';
import { tilesIn, finalTiny } from './galaxy-tiles.ts';
export { FINAL_TILE, tilesIn, setTinyFinals } from './galaxy-tiles.ts';
import { writePicture, pictureStart, requestPixels, fullPixels, type PieceDrawn, type PosterRequest, type PosterResult } from './poster.ts';

/** The camera of a picture of `poster` pixels of a galaxy map's view of `screen` pixels: all of the view on it, centred (another shape shows more round it). */
export function galaxyPosterCamera(camera: Camera, screen: readonly [number, number], poster: readonly [number, number]): Camera {
  const [ws, hs] = screen, [wp, hp] = poster;
  // (A space view's scale follows its shorter side: the screen's view fits the sheet both ways.)
  const k = (Math.min(ws, hs) * Math.min(wp / ws, hp / hs)) / Math.min(wp, hp);
  return { ...camera, zoom: camera.zoom + Math.log2(k) };
}

/** What a galaxy poster is drawn with: its request, the galaxy and its look, its size, its quality, its shot. */
export interface GalaxyPosterPlan {
  request: PosterRequest;
  galaxy: GalaxySettings;
  look: GalaxyAppearance;
  /** Pixels across and down; samples a pixel. */
  width: number; height: number; samples: number;
  /** The camera as framed on the sheet, and whether it is seen as a flat chart (as the map shows it). */
  camera: Camera; chart: boolean;
  /** Light-years a pixel spans at the picture's middle. */
  lyPerPixel: number;
}

/**
 * A galaxy poster's plan from its request (the paper and sharpness, or the pixels; the screen's view), the galaxy, its
 * look and its samples a pixel. With bleed (D637: a PDF for a print shop) the picture runs past the paper's edges, at the
 * paper's scale.
 */
export function galaxyPosterPlan(r: PosterRequest, galaxy: GalaxySettings, look: GalaxyAppearance, samples: number, chart = false): GalaxyPosterPlan {
  const [tw, th] = requestPixels(r), [width, height] = fullPixels(r);
  let camera = galaxyPosterCamera(r.camera, r.screen, [tw, th]);
  // (A space view's scale follows its shorter side: kept on the larger picture.)
  if (width !== tw || height !== th) camera = { ...camera, zoom: camera.zoom + Math.log2(Math.min(tw, th) / Math.min(width, height)) };
  const view = makeSpaceView(camera, width, height, galaxyModel(galaxy).radiusLy, chart, galaxyLens(galaxy));
  return { request: r, galaxy, look, width, height, samples, camera, chart, lyPerPixel: 1 / view.scale };
}

/** A plan's shot: the whole picture as the graphics card takes it. */
export const planShot = (plan: Pick<GalaxyPosterPlan, 'galaxy' | 'camera' | 'chart' | 'width' | 'height'>): GalaxyShot =>
  shotOf(makeSpaceView(plan.camera, plan.width, plan.height, galaxyModel(plan.galaxy).radiusLy, plan.chart, galaxyLens(plan.galaxy)), 1);

/** A poster's view on a small picture of it. */
const previewView = (plan: GalaxyPosterPlan, width: number, height: number): SpaceView =>
  makeSpaceView(galaxyPosterCamera(plan.camera, [plan.width, plan.height], [width, height]), width, height, galaxyModel(plan.galaxy).radiusLy, plan.chart, galaxyLens(plan.galaxy));
const previewHeight = (plan: GalaxyPosterPlan, width: number): number => Math.max(1, Math.round((width * plan.height) / plan.width));
/** (D3014) That picture made, where it takes a moment (a galaxy of look 6), before it is drawn. */
export async function galaxyPosterPreviewReady(plan: GalaxyPosterPlan, width: number): Promise<void> {
  if (draws6(plan.galaxy)) await galaxyVolume()?.thumbSoon(plan.galaxy, plan.look, previewView(plan, width, previewHeight(plan, width)));
}
/** A small picture of a galaxy poster (`width` px across), drawn at once as the Galaxy Studio's quick picture, onto `canvas`. False where the card cannot. */
export function drawGalaxyPosterPreview(canvas: HTMLCanvasElement | OffscreenCanvas, plan: GalaxyPosterPlan, width: number): boolean {
  const height = previewHeight(plan, width);
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, width, height);
  const v = galaxyVolume(), view = previewView(plan, width, height);
  const c = draws6(plan.galaxy) ? v?.thumb(plan.galaxy, plan.look, view) : v?.quick(plan.galaxy, plan.look, view, 1);
  if (!c) return false;
  ctx.drawImage(c, 0, 0, width, height);
  return true;
}

/**
 * The pieces of a final picture, drawn: its pass begun (and begun again on a card come back after a reset: the piece
 * under way drawn again, D900), each piece made of the whole picture's tiles. `onTile` after each tile, with the
 * pixels drawn so far. Call `end` when done (made, stopped or failed).
 */
export function finalPieces(o: {
  galaxy: GalaxySettings; look: GalaxyAppearance; shot: GalaxyShot; samples: number; signal?: AbortSignal | (() => AbortSignal); pause?: () => Promise<void>; onTile?: (pixels: number) => void; onReady?: (share: number) => void; smallSamples?: number; map?: number;
  /**
   * (D911) After the card's work was stopped (an AbortError): the wait while it is held (the pass let go meanwhile, so
   * the views go on; begun again after, the tile under way drawn again), or null when it was stopped for good.
   */
  held?: () => Promise<void> | null;
}) {
  let vol: GalaxyVolume | null = null, pass: FinalPass | null = null, canvas: OffscreenCanvas | null = null;
  const signal = (): AbortSignal | undefined => (typeof o.signal === 'function' ? o.signal() : o.signal);
  const begin = async (): Promise<FinalPass> => {
    vol = galaxyVolume();
    if (!vol) throw new Error('This computer cannot draw the galaxy in 3D.');
    pass = await vol.finalBegin(o.galaxy, o.look, o.shot, { samples: o.samples, signal: signal(), pause: o.pause, smallSamples: o.smallSamples, map: o.map, onReady: o.onReady });
    return pass;
  };
  /** The piece at x, y of w by h px, drawn: on a canvas of its own, from its corner. */
  const draw = async (x: number, y: number, w: number, h: number): Promise<PieceDrawn> => {
    if (!canvas || canvas.width < w || canvas.height < h) canvas = new OffscreenCanvas(Math.max(w, canvas?.width ?? 0), Math.max(h, canvas?.height ?? 0));
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const tiles = tilesIn(x, y, w, h);
    for (let lost = 0, i = 0; ;) {
      try {
        const p = pass ?? await begin();
        for (; i < tiles.length; i++) {
          const [tx, ty, tw, th] = tiles[i];
          ctx.putImageData(new ImageData(await vol!.finalTile(p, tx, ty, tw, th), tw, th), tx - x, ty - y);
          o.onTile?.(tw * th);
        }
        return { canvas, sx: 0, sy: 0 };
      } catch (e) {
        const wait = (e as Error).name === 'AbortError' ? o.held?.() ?? null : null;
        if (!wait && ((e as Error).name !== 'CardLost' || ++lost > 3)) throw e;
        if (vol && pass) (vol as GalaxyVolume).finalEnd(pass);
        pass = null;
        // (D911) Held: the tiles drawn stay; the one under way is drawn again once it goes on.
        if (wait) await wait; else await cardBack(signal());
      }
    }
  };
  const end = (): void => { if (vol && pass) (vol as GalaxyVolume).finalEnd(pass); pass = null; };
  return { begin, draw, end };
}

/** (D3029) A zoomable picture of look 6 is single stars and a photograph's grain to the pixel: with its tiles compressed as a map's are, it lay 2.4 levels from its render, and the faint stars were smudges. */
const STAR_TILES = 0.97;
/**
 * A galaxy poster or zoomable picture drawn through the final path and written to its file. `onProgress` as the tiles
 * are drawn (pixels done of all); stopped on `isCancelled` (the unfinished file taken away).
 */
export async function makeGalaxyPoster(o: {
  projectId: string; plan: GalaxyPosterPlan; onProgress?: (done: number, total: number) => void; /** (D3014) How far getting the galaxy ready is (of 1), before the first tile. */ onReady?: (share: number) => void; isCancelled?: () => boolean;
  pieceSize?: number; smallSamples?: number; map?: number;
  /**
   * (D911) Held by its Stop: the card's work stops at its next slice and lets go of the card (the views go on); the
   * file stays open with the pieces sent; `whenGoOn` resolves once Resume is pressed (or the poster is thrown away:
   * `isCancelled`), and the drawing carries on from the tile under way.
   */
  isHeld?: () => boolean; whenGoOn?: () => Promise<void>;
  /** (D911) "Also give the map this photograph": a copy at most `photoMost` px a side, gathered as the pieces are drawn. */
  photoMost?: number;
}): Promise<PosterResult & { photo?: { canvas: OffscreenCanvas; exposure: number } }> {
  const started = performance.now(), { plan } = o, total = plan.width * plan.height;
  let stopper = new AbortController();
  // (Stop is looked at between the card's slices, so that a piece under way stops too.)
  const pause = (): Promise<void> => { if (o.isCancelled?.() || o.isHeld?.()) stopper.abort(); return new Promise<void>((r) => setTimeout(r, 0)); };
  // (D911) While held, the time does not count.
  let heldFor = 0;
  const held = (): Promise<void> | null => {
    if (o.isCancelled?.() || !o.isHeld?.()) return null;
    const from = performance.now();
    return (o.whenGoOn?.() ?? Promise.resolve()).then(() => {
      heldFor += performance.now() - from;
      if (o.isCancelled?.()) throw new Error('Poster stopped.');
      stopper = new AbortController();
    });
  };
  let done = 0;
  const t = finalTiny();
  const pieces = finalPieces({ galaxy: plan.galaxy, look: plan.look, shot: planShot(plan), samples: t?.samples ?? plan.samples, signal: () => stopper.signal, pause, held, smallSamples: o.smallSamples ?? t?.smallSamples, map: o.map ?? t?.map, onReady: (share) => { if (!done) o.onReady?.(share); }, onTile: (n) => { done += n; o.onProgress?.(done, total); } });
  const photo = o.photoMost ? photoGatherer(plan.width, plan.height, o.photoMost) : null;
  let exposure = 0;
  try {
    for (;;) {
      try { exposure = (await pieces.begin()).exposure; break; } catch (e) {
        const wait = (e as Error).name === 'AbortError' ? held() : null;
        if (!wait) throw e;
        pieces.end();
        await wait;
      }
    }
    const fin = await writePicture({
      projectId: o.projectId, width: plan.width, height: plan.height, format: plan.request.format, start: pictureStart(plan.request, []),
      pieceSize: o.pieceSize, isCancelled: o.isCancelled, ...(draws6(plan.galaxy) ? { tileQuality: STAR_TILES } : {}),
      drawPiece: async (x, y, w, h) => { const d = await pieces.draw(x, y, w, h); photo?.add(d.canvas, d.sx, d.sy, x, y, w, h); return d; },
    });
    return { ...fin, seconds: (performance.now() - started - heldFor) / 1000, ...(photo ? { photo: { canvas: photo.canvas, exposure } } : {}) };
  } catch (e) {
    if (stopper.signal.aborted || o.isCancelled?.()) throw new Error('Poster stopped.');
    throw e;
  } finally {
    pieces.end();
  }
}

/**
 * (D911) A picture's copy at most `most` px a side (the map's own render's limit), gathered piece by piece: the size
 * divided by a whole number, each piece laid on whole pixels (rounded), so the pieces meet without a seam.
 */
export function photoGatherer(width: number, height: number, most: number) {
  const k = Math.max(1, Math.ceil(Math.max(width, height) / most));
  const W = Math.max(1, Math.round(width / k)), H = Math.max(1, Math.round(height / k));
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  return {
    canvas, k,
    add(src: OffscreenCanvas | HTMLCanvasElement, sx: number, sy: number, x: number, y: number, w: number, h: number): void {
      const x0 = Math.round(x / k), y0 = Math.round(y / k), x1 = Math.round((x + w) / k), y1 = Math.round((y + h) / k);
      if (x1 > x0 && y1 > y0) ctx.drawImage(src, sx, sy, w, h, x0, y0, x1 - x0, y1 - y0);
    },
  };
}
