// Rendering a galaxy map (D434): the working view's galaxy taken again at full detail, larger and with many samples a
// pixel, tile by tile on the graphics card, until it looks like a photograph; then kept with the project as a picture
// (one of its files) and made the map's render, which the map then shows flat. One render at a time. (D911, the
// Galaxy Studio's step 6d) Its Stop holds it: the tiles made are kept while Map Maker runs and Resume carries on from
// them (the same picture as one made whole); the 3D views go on meanwhile. Thrown away (its × once held, or closing the
// project), nothing is kept.
import { Api } from './api.ts';
import { store } from './store.ts';
import * as cmd from '../domain/commands.ts';
import type { Camera } from '../render-engine/camera.ts';
import type { GalaxySettings } from '../space/galaxy.ts';
import { galaxyShapeKey, type GalaxyAppearance } from '../space/galaxy-look.ts';
import { galaxyVolume, shotOf, cardBack, raysOf } from '../space/galaxy-volume.ts';
import { makeSpaceView } from '../space/space-view.ts';
import { draws6, galaxyLens, lensNote } from '../space/galaxy6-view-on.ts';
import { startJob, guessSeconds, learnPace } from './jobs.ts';
import { finalTiny } from '../presentation/galaxy-tiles.ts';

/** How large a render is (times the working view's pixels each way) and how many samples a pixel it takes. */
export const RENDER_SIZES = [{ key: 1, label: 'As large as the view' }, { key: 2, label: 'Twice the screen' }, { key: 3, label: 'Three times the screen' }, { key: 4, label: 'Four times the screen' }] as const;
export const RENDER_QUALITIES = [{ key: 48, label: 'Quick' }, { key: 128, label: 'Good' }, { key: 320, label: 'Best' }] as const;
/** (D502) A render's size for its pace: million pixels times samples a pixel (D3029: times the rays, of a galaxy with the new look). */
export const renderUnits = (g: GalaxySettings, w: number, h: number, samples: number): number => ((w * h) / 1e6) * (draws6(g) ? raysOf(samples) : samples);
/** (D3029) Whose pace a galaxy's big pictures are guessed by: the new look's take another time than those of the look before it. */
export const renderPace = (g: GalaxySettings): string => (draws6(g) ? 'render6' : 'render');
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
  /** (D3014) How far getting ready is (of 1), where it takes a while. */
  ready?: number;
  started: number;
  /** (D911) Held by its Stop: the tiles made are kept, and Resume carries on. */
  paused: boolean;
}

let job: RenderJob | null = null;
let stopper: AbortController | null = null;
/** (D911) Holding, going on again, throwing away: set while a render is made. */
let holder: { pause: () => void; resume: () => void; drop: () => void } | null = null;
const listeners = new Set<() => void>();
const tell = (): void => { for (const f of [...listeners]) f(); };
/** (For the tests) The last render's picture, as kept. */
let lastKept: OffscreenCanvas | null = null;
export const lastGalaxyRender = (): OffscreenCanvas | null => lastKept;
/** The render being made, if any. */
export const galaxyRenderJob = (): RenderJob | null => job;
/** Told whenever the render moves on (to draw again). Returns how to stop listening. */
export function onGalaxyRender(f: () => void): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
/** Throws away the render being made, held or not (nothing is kept). */
export function stopGalaxyRender(): void { holder?.drop(); }
/** (D911) Holds the render being made (its tiles kept), or takes it up again. */
export function holdGalaxyRender(hold: boolean): void { if (hold) holder?.pause(); else holder?.resume(); }

/**
 * Renders a galaxy map's galaxy as seen from `camera` in a view of w by h, `scale` times as large each way, with
 * `samples` samples a pixel; then keeps it with the project and shows it. Resolves once kept (or stopped: false).
 */
export async function renderGalaxy(o: { spaceId: string; galaxy: GalaxySettings; look: GalaxyAppearance; camera: Camera; w: number; h: number; radius: number; scale: number; samples: number; tile?: number }): Promise<boolean> {
  if (job) throw new Error('A render is already being made.');
  const vol = galaxyVolume();
  if (!vol) throw new Error('This graphics card cannot render the galaxy.');
  const projectId = store.projectId;
  if (!projectId) throw new Error('No project is open.');
  // (The same framing as the view, larger: the camera's projection scales with the picture's size.)
  const f = Math.max(0.25, Math.min(o.scale, RENDER_MOST / Math.max(o.w, o.h)));
  const W = Math.max(16, Math.round(o.w * f)), H = Math.max(16, Math.round(o.h * f));
  const cam: Camera = { ...o.camera, rotation: 0 };
  const shot = shotOf(makeSpaceView(cam, W, H, o.radius, false, galaxyLens(o.galaxy)), 1);
  let controller = new AbortController();
  stopper = controller;
  job = { spaceId: o.spaceId, progress: 0, canvas: null, width: W, height: H, view: { w: o.w, h: o.h }, stage: 'preparing', started: performance.now(), paused: false };
  tell();
  // (D911) Held: the card's work stops at its next slice (the tiles made stay); going on waits for Resume.
  let dropped = false, goOn: (() => void) | null = null;
  holder = {
    pause: () => { if (!job || job.paused || job.stage === 'saving') return; job.paused = true; handle.update({ paused: true, step: 'Stopped: Resume carries on' }); controller.abort(); tell(); },
    resume: () => { if (!job?.paused) return; job.paused = false; handle.update({ paused: false, step: 'Rendering' }); tell(); goOn?.(); },
    drop: () => { dropped = true; controller.abort(); goOn?.(); },
  };
  // (D502) A long job: in the status bar (a click goes to its map), Stop asks past a minute; opening another project
  // asks first (longwork-30) instead of throwing it away when it ends.
  const mapName = store.world?.get('map_space', o.spaceId)?.name ?? 'the galaxy';
  const units = renderUnits(o.galaxy, W, H, o.samples);
  const handle = startJob({
    kind: 'render', key: o.spaceId, name: `Render of ${mapName}`, share: 0, step: 'Getting the galaxy ready', guess: guessSeconds(renderPace(o.galaxy), units), projectId,
    stop: () => holder?.drop(), losesWork: true, hold: { pause: () => holder?.pause(), resume: () => holder?.resume() },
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
      // (D911) Held: wait for Resume (or for it to be thrown away), then a new start on the tiles made.
      if (job?.paused && !dropped) await new Promise<void>((res) => { goOn = res; });
      goOn = null;
      if (dropped) throw new DOMException('The render was stopped', 'AbortError');
      if (controller.signal.aborted) { controller = new AbortController(); stopper = controller; }
      const v = lost ? await cardBack(controller.signal) : galaxyVolume() ?? vol;
      try {
        // (The tests' tiny final pictures, D909, where asked: a few samples and small maps.)
        const t = finalTiny();
        r = await v.render(o.galaxy, o.look, shot, {
          samples: t?.samples ?? o.samples, smallSamples: t?.smallSamples, map: t?.map, tile: o.tile, signal: controller.signal, done: made, into,
          onReady: (share) => { if (!job || made.size) return; job.ready = share; handle.update({ step: `Getting the galaxy ready: ${Math.round(100 * share)} %` }); tell(); },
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
        if ((e as Error).name === 'AbortError' && job?.paused && !dropped) continue;
        if ((e as Error).name !== 'CardLost' || ++lost > 3) throw e;
        handle.update({ step: 'The graphics card was reset: waiting for it' });
      }
    }
    const { canvas, exposure } = r;
    lastKept = canvas;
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
      shape: galaxyShapeKey(o.galaxy), appearance: o.look, exposure, samples: o.samples, ...lensNote(o.galaxy), at: new Date().toISOString(),
    }));
    store.setGalaxyMode(o.spaceId, 'picture', true);
    learnPace(renderPace(o.galaxy), units, (performance.now() - (job?.started ?? performance.now())) / 1000);
    ok = true;
    handle.done(`The render of ${mapName} is ready.`, { label: 'Go to it', run: () => { if (store.projectId === projectId) store.openMap(o.spaceId); } });
    return true;
  } catch (e) {
    if ((e as Error).name === 'AbortError') { handle.stopped(`The render of ${mapName} was thrown away: nothing was kept.`); return false; }
    handle.failed(`The render of ${mapName} could not be made: ${(e as Error).message}`);
    throw e;
  } finally {
    if (!ok && handle.live) handle.stopped(`The render of ${mapName} was not kept.`);
    job = null;
    stopper = null;
    holder = null;
    tell();
  }
}
