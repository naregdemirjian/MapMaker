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
import { makeSpaceView } from '../space/space-view.ts';
import { writePicture, pictureStart, requestPixels, fullPixels, type PieceDrawn, type PosterRequest, type PosterResult } from './poster.ts';

/** The final path's tiles (px a side): the whole picture's grid, whatever pieces its file is cut into. */
export const FINAL_TILE = 512;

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
  const view = makeSpaceView(camera, width, height, galaxyModel(galaxy).radiusLy, chart);
  return { request: r, galaxy, look, width, height, samples, camera, chart, lyPerPixel: 1 / view.scale };
}

/** A plan's shot: the whole picture as the graphics card takes it. */
export const planShot = (plan: Pick<GalaxyPosterPlan, 'galaxy' | 'camera' | 'chart' | 'width' | 'height'>): GalaxyShot =>
  shotOf(makeSpaceView(plan.camera, plan.width, plan.height, galaxyModel(plan.galaxy).radiusLy, plan.chart), 1);

/** The final path's tiles within a piece of the picture (x, y, w by h px): the whole picture's grid of `T`, cut by the piece. */
export function tilesIn(x: number, y: number, w: number, h: number, T = FINAL_TILE): Array<[number, number, number, number]> {
  const out: Array<[number, number, number, number]> = [];
  for (let ty = Math.floor(y / T) * T; ty < y + h; ty += T) for (let tx = Math.floor(x / T) * T; tx < x + w; tx += T) {
    const x0 = Math.max(x, tx), y0 = Math.max(y, ty), x1 = Math.min(x + w, tx + T), y1 = Math.min(y + h, ty + T);
    if (x1 > x0 && y1 > y0) out.push([x0, y0, x1 - x0, y1 - y0]);
  }
  return out;
}

/** A small picture of a galaxy poster (`width` px across), drawn at once as the Galaxy Studio's quick picture, onto `canvas`. False where the card cannot. */
export function drawGalaxyPosterPreview(canvas: HTMLCanvasElement | OffscreenCanvas, plan: GalaxyPosterPlan, width: number): boolean {
  const height = Math.max(1, Math.round((width * plan.height) / plan.width));
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, width, height);
  const v = galaxyVolume();
  const c = v?.quick(plan.galaxy, plan.look, makeSpaceView(galaxyPosterCamera(plan.camera, [plan.width, plan.height], [width, height]), width, height, galaxyModel(plan.galaxy).radiusLy, plan.chart), 1);
  if (!c) return false;
  ctx.drawImage(c, 0, 0, width, height);
  return true;
}

/**
 * The pieces of a final picture, drawn: its pass begun (and begun again on a card come back after a reset: the piece
 * under way drawn again, D900), each piece made of the whole picture's tiles. `onTile` after each tile, with the
 * pixels drawn so far. Call `end` when done (made, stopped or failed).
 */
export function finalPieces(o: { galaxy: GalaxySettings; look: GalaxyAppearance; shot: GalaxyShot; samples: number; signal?: AbortSignal; pause?: () => Promise<void>; onTile?: (pixels: number) => void; smallSamples?: number; map?: number }) {
  let vol: GalaxyVolume | null = null, pass: FinalPass | null = null, canvas: OffscreenCanvas | null = null;
  const begin = async (): Promise<FinalPass> => {
    vol = galaxyVolume();
    if (!vol) throw new Error('This computer cannot draw the galaxy in 3D.');
    pass = await vol.finalBegin(o.galaxy, o.look, o.shot, { samples: o.samples, signal: o.signal, pause: o.pause, smallSamples: o.smallSamples, map: o.map });
    return pass;
  };
  /** The piece at x, y of w by h px, drawn: on a canvas of its own, from its corner. */
  const draw = async (x: number, y: number, w: number, h: number): Promise<PieceDrawn> => {
    if (!canvas || canvas.width < w || canvas.height < h) canvas = new OffscreenCanvas(Math.max(w, canvas?.width ?? 0), Math.max(h, canvas?.height ?? 0));
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    for (let lost = 0; ;) {
      try {
        const p = pass ?? await begin();
        for (const [tx, ty, tw, th] of tilesIn(x, y, w, h)) {
          ctx.putImageData(new ImageData(await vol!.finalTile(p, tx, ty, tw, th), tw, th), tx - x, ty - y);
          o.onTile?.(tw * th);
        }
        return { canvas, sx: 0, sy: 0 };
      } catch (e) {
        if ((e as Error).name !== 'CardLost' || ++lost > 3) throw e;
        if (vol && pass) (vol as GalaxyVolume).finalEnd(pass);
        pass = null;
        await cardBack(o.signal);
      }
    }
  };
  const end = (): void => { if (vol && pass) (vol as GalaxyVolume).finalEnd(pass); pass = null; };
  return { begin, draw, end };
}

/** (D909) For the tests: final pictures with a few samples and small maps (the plan's "hook for tiny renders"); null as asked. */
let tiny: { samples: number; smallSamples: number; map: number } | null = null;
export function setTinyFinals(t: { samples: number; smallSamples: number; map: number } | null): void { tiny = t; }

/**
 * A galaxy poster or zoomable picture drawn through the final path and written to its file. `onProgress` as the tiles
 * are drawn (pixels done of all); stopped on `isCancelled` (the unfinished file taken away).
 */
export async function makeGalaxyPoster(o: {
  projectId: string; plan: GalaxyPosterPlan; onProgress?: (done: number, total: number) => void; isCancelled?: () => boolean;
  pieceSize?: number; smallSamples?: number; map?: number;
}): Promise<PosterResult> {
  const started = performance.now(), { plan } = o, total = plan.width * plan.height;
  const stopper = new AbortController();
  // (Stop is looked at between the card's slices, so that a piece under way stops too.)
  const pause = (): Promise<void> => { if (o.isCancelled?.()) stopper.abort(); return new Promise<void>((r) => setTimeout(r, 0)); };
  let done = 0;
  const t = tiny;
  const pieces = finalPieces({ galaxy: plan.galaxy, look: plan.look, shot: planShot(plan), samples: t?.samples ?? plan.samples, signal: stopper.signal, pause, smallSamples: o.smallSamples ?? t?.smallSamples, map: o.map ?? t?.map, onTile: (n) => { done += n; o.onProgress?.(done, total); } });
  try {
    await pieces.begin();
    const fin = await writePicture({
      projectId: o.projectId, width: plan.width, height: plan.height, format: plan.request.format, start: pictureStart(plan.request, []),
      pieceSize: o.pieceSize, isCancelled: o.isCancelled, drawPiece: pieces.draw,
    });
    return { ...fin, seconds: (performance.now() - started) / 1000 };
  } catch (e) {
    if (stopper.signal.aborted) throw new Error('Poster stopped.');
    throw e;
  } finally {
    pieces.end();
  }
}
