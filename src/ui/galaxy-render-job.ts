// Rendering a galaxy map (D434): the working view's galaxy taken again at full detail, larger and with many samples a
// pixel, tile by tile on the graphics card, until it looks like a photograph; then kept with the project as a picture
// (one of its files) and made the map's render, which the map then shows flat. One render at a time; it can be
// stopped, and nothing is kept until it is done.
import { Api } from './api.ts';
import { store } from './store.ts';
import * as cmd from '../domain/commands.ts';
import type { Camera } from '../render-engine/camera.ts';
import type { GalaxySettings } from '../space/galaxy.ts';
import { galaxyShapeKey, type GalaxyAppearance } from '../space/galaxy-look.ts';
import { galaxyVolume, shotOf } from '../space/galaxy-volume.ts';
import { makeSpaceView } from '../space/space-view.ts';
import { startJob, guessSeconds, learnPace } from './jobs.ts';

/** How large a render is (times the working view's pixels each way) and how many samples a pixel it takes. */
export const RENDER_SIZES = [{ key: 1, label: 'As large as the view' }, { key: 2, label: 'Twice as large' }, { key: 3, label: 'Three times as large' }, { key: 4, label: 'Four times as large' }] as const;
export const RENDER_QUALITIES = [{ key: 48, label: 'Quick' }, { key: 128, label: 'Good' }, { key: 320, label: 'Best' }] as const;
/** (D502) A render's size for its pace: million pixels times samples a pixel. */
export const renderUnits = (w: number, h: number, samples: number): number => ((w * h) / 1e6) * samples;
/** The largest side a render may have (px). */
export const RENDER_MOST = 12000;

export interface RenderJob {
  spaceId: string;
  /** 0 to 1. */
  progress: number;
  /** The picture so far (tiles done), as large as the render, and its size. */
  canvas: OffscreenCanvas | null;
  width: number; height: number;
  /** The working view it was taken from (its size, px): the picture so far is shown over it. */
  view: { w: number; h: number };
  stage: 'preparing' | 'rendering' | 'saving';
  started: number;
}

let job: RenderJob | null = null;
let stopper: AbortController | null = null;
const listeners = new Set<() => void>();
const tell = (): void => { for (const f of [...listeners]) f(); };
/** The render being made, if any. */
export const galaxyRenderJob = (): RenderJob | null => job;
/** Told whenever the render moves on (to draw again). Returns how to stop listening. */
export function onGalaxyRender(f: () => void): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
/** Stops the render being made (nothing is kept). */
export function stopGalaxyRender(): void { stopper?.abort(); }

/** The galaxy's 3D once the graphics card is back after a reset (D900): asked again every half second, for up to 20 s. */
async function cardBack(signal: AbortSignal): Promise<NonNullable<ReturnType<typeof galaxyVolume>>> {
  for (let i = 0; i < 40; i++) {
    if (signal.aborted) throw new DOMException('The render was stopped', 'AbortError');
    await new Promise((r) => setTimeout(r, 500));
    const v = galaxyVolume();
    if (v?.ok) return v;
  }
  throw new Error('the graphics card did not come back after it was reset');
}

/**
 * Renders a galaxy map's galaxy as seen from `camera` in a view of w by h, `scale` times as large each way, with
 * `samples` samples a pixel; then keeps it with the project and shows it. Resolves once kept (or stopped: false).
 */
export async function renderGalaxy(o: { spaceId: string; galaxy: GalaxySettings; look: GalaxyAppearance; camera: Camera; w: number; h: number; radius: number; scale: number; samples: number }): Promise<boolean> {
  if (job) throw new Error('A render is already being made.');
  const vol = galaxyVolume();
  if (!vol) throw new Error('This computer’s graphics card cannot draw the galaxy in three dimensions, so it cannot be rendered.');
  const projectId = store.projectId;
  if (!projectId) throw new Error('No project is open.');
  // (The same framing as the view, larger: the camera's projection scales with the picture's size.)
  const f = Math.max(0.25, Math.min(o.scale, RENDER_MOST / Math.max(o.w, o.h)));
  const W = Math.max(16, Math.round(o.w * f)), H = Math.max(16, Math.round(o.h * f));
  const cam: Camera = { ...o.camera, rotation: 0 };
  const shot = shotOf(makeSpaceView(cam, W, H, o.radius), 1);
  const controller = new AbortController();
  stopper = controller;
  job = { spaceId: o.spaceId, progress: 0, canvas: null, width: W, height: H, view: { w: o.w, h: o.h }, stage: 'preparing', started: performance.now() };
  tell();
  // (D502) A long job: in the status bar (a click goes to its map), Stop asks past a minute; opening another project
  // asks first (longwork-30) instead of throwing it away when it ends.
  const mapName = store.world?.get('map_space', o.spaceId)?.name ?? 'the galaxy';
  const units = renderUnits(W, H, o.samples);
  const handle = startJob({
    kind: 'render', key: o.spaceId, name: `Render of ${mapName}`, share: 0, step: 'Getting the galaxy ready', guess: guessSeconds('render', units), projectId,
    stop: () => controller.abort(), losesWork: true,
    open: () => { if (store.projectId === projectId) store.openMap(o.spaceId); },
    here: () => store.projectId === projectId && store.spaceId === o.spaceId,
  });
  let ok = false;
  try {
    // (D900) If the graphics card resets meanwhile, the render waits for it to come back and goes on: the tiles made
    // stand, only the rest are made (a few times at most).
    const made = new Set<string>();
    let into: OffscreenCanvas | undefined, r: { canvas: OffscreenCanvas; exposure: number } | null = null;
    for (let lost = 0; !r;) {
      const v = lost ? await cardBack(controller.signal) : vol;
      try {
        r = await v.render(o.galaxy, o.look, shot, {
          samples: o.samples, signal: controller.signal, done: made, into,
          onTile: (x, y, _img, progress) => {
            made.add(`${x},${y}`);
            if (!job) return;
            job.stage = 'rendering';
            job.progress = progress * 0.97;
            handle.update({ share: job.progress, step: 'Rendering' });
            tell();
          },
          onCanvas: (c) => { into = c; if (job) { job.canvas = c; job.stage = 'rendering'; tell(); } },
        });
      } catch (e) {
        if ((e as Error).name !== 'CardLost' || ++lost > 3) throw e;
        handle.update({ step: 'The graphics card was reset: waiting for it' });
      }
    }
    const { canvas, exposure } = r;
    if (!job) return false;
    job.stage = 'saving';
    job.progress = 0.98;
    tell();
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const up = await Api.uploadAsset(projectId, new File([blob], 'galaxy-render.png', { type: 'image/png' }));
    if (store.projectId !== projectId) return false;
    store.execute((w) => cmd.setGalaxyRender(w, o.spaceId, {
      file: up.file, width: W, height: H,
      camera: { lon: cam.lon, lat: cam.lat, zoom: cam.zoom, rotation: 0, ...(cam.target ? { target: [cam.target[0], cam.target[1], cam.target[2]] as [number, number, number] } : {}) },
      shape: galaxyShapeKey(o.galaxy), appearance: o.look, exposure, samples: o.samples, at: new Date().toISOString(),
    }));
    store.setGalaxyMode(o.spaceId, 'picture', true);
    learnPace('render', units, (performance.now() - (job?.started ?? performance.now())) / 1000);
    ok = true;
    handle.done(`The render of ${mapName} is ready.`, { label: 'Go to it', run: () => { if (store.projectId === projectId) store.openMap(o.spaceId); } });
    return true;
  } catch (e) {
    if ((e as Error).name === 'AbortError') { handle.stopped(`The render of ${mapName} was stopped: nothing was kept.`); return false; }
    handle.failed(`The render of ${mapName} could not be made: ${(e as Error).message}`);
    throw e;
  } finally {
    if (!ok && handle.live) handle.stopped(`The render of ${mapName} was not kept.`);
    job = null;
    stopper = null;
    tell();
  }
}
