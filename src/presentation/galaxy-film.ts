// (D922, the Galaxy Studio's step 17b) Simple films of a galaxy: the camera circles round it or moves through it, and
// the frames are drawn one after another through the one final path (galaxy-volume.ts: `finalBegin`, `finalAim`,
// `finalTile`), as renders, posters and shots are: the maps at full detail painted once for the whole film, each frame
// in tiles of its own grid. One exposure (the first frame's, held for every frame after it) and one grain for the
// whole film, so that nothing flickers. Encoded by the computer's own video encoder (the shots' and the globe's, D121,
// D448) into an MP4 or WebM file. Stop holds it (the card let go; the frames made and the tiles of the frame under
// way kept while Map Maker runs); Resume carries on from them.
import type { Camera } from '../render-engine/camera.ts';
import type { GalaxySettings } from '../space/galaxy.ts';
import type { GalaxyAppearance } from '../space/galaxy-look.ts';
import { galaxyVolume, cardBack, shotOf, shotKey, shotsAbout, type FinalPass, type GalaxyVolume } from '../space/galaxy-volume.ts';
import { grainSeedOf } from '../space/galaxy-camera.ts';
import { makeSpaceView, CAMERA_DISTANCE } from '../space/space-view.ts';
import { draws6, galaxyLens } from '../space/galaxy6-view-on.ts';
import { tilesIn, finalTiny } from './galaxy-tiles.ts';
import { VideoFileEncoder, type VideoPlan } from './video-encoder.ts';
import { MemoryFile } from '../export/memory-file.ts';

/** How the camera moves in a film. */
export type FilmMove = 'round' | 'through';
export const FILM_MOVES: ReadonlyArray<{ id: FilmMove; name: string; tip: string }> = [
  { id: 'round', name: 'Round the galaxy', tip: 'Once round the galaxy, as you see it now: the same tilt, distance and middle' },
  { id: 'through', name: 'Through the galaxy', tip: 'From beyond its edge, low over the disc, past the middle and on over the far side' },
];
/** The film's frames a second: 24, as in a cinema (fewer frames to draw than 30 or 60, and smooth enough). */
export const FILM_FPS = 24;
export const FILM_LENGTHS = [5, 10, 20] as const;
export const FILM_SIZES: ReadonlyArray<{ id: string; name: string; size: [number, number] }> = [
  { id: '360', name: '640 × 360 (small, quick to make)', size: [640, 360] },
  { id: '720', name: '1,280 × 720', size: [1280, 720] },
  { id: '1080', name: '1,920 × 1,080', size: [1920, 1080] },
];

/** (For the tests) Tiny films: their size and frames a second in place of the ones asked for; null as asked. */
let tiny: { width: number; height: number; fps: number } | null = null;
export function setTinyFilms(t: { width: number; height: number; fps: number } | null): void { tiny = t; }
export const filmTiny = (): { width: number; height: number; fps: number } | null => tiny;

/** How far the film's frames run: a circle's last frame is one step short of its first (the film loops). */
export const filmTimes = (move: FilmMove, frames: number): number[] =>
  Array.from({ length: frames }, (_, i) => (move === 'round' ? i / frames : frames > 1 ? i / (frames - 1) : 0));

/** Eases in and out (0 to 1): the camera sets off and comes to rest gently. */
const ease = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));

/** Through the galaxy: how far down the camera looks once near (degrees), how high it flies and how far aside the middle (radii). */
export const THROUGH = { lat: 18, height: 0.2, aside: 0.18, from: 2.4, to: 0.15, zoom: 0.3 } as const;

/**
 * A film's camera at `t` (0 to 1) from the view it starts from (`start`), for a galaxy of `radius` light-years.
 * Round: once round its middle at the same tilt, distance and zoom (constant speed: the film loops). Through: heading
 * as the view does, low over the disc from beyond its edge, past the middle a little aside and on over the far side,
 * easing in and out, looking at the middle while far off and tilting down as it nears; the camera's eye where the film
 * puts it (the point it circles carried ahead of it).
 */
export function filmCamera(move: FilmMove, start: Camera, t: number, radius: number): Camera {
  if (move === 'round') return { ...start, rotation: 0, lon: ((((start.lon + 360 * t) % 360) + 540) % 360) - 180 };
  const yaw = (start.lon * Math.PI) / 180;
  // (Ahead: the way the camera looks, level with the plane; aside: to its right.)
  const ahead = [-Math.cos(yaw), -Math.sin(yaw)], aside = [-Math.sin(yaw), Math.cos(yaw)];
  const along = (-THROUGH.from + (THROUGH.from + THROUGH.to) * ease(t)) * radius;
  // (It looks at the middle while far off, and down at THROUGH.lat once nearer: the galaxy in the middle of the picture.)
  const height = THROUGH.height * radius, pitch = Math.atan2(height, Math.max(height / Math.tan((THROUGH.lat * Math.PI) / 180), -along));
  const eye = [ahead[0] * along + aside[0] * THROUGH.aside * radius, ahead[1] * along + aside[1] * THROUGH.aside * radius, height];
  // (The eye stands CAMERA_DISTANCE radii back from the point it circles, towards itself: that point is ahead of it.)
  const toCam = [Math.cos(pitch) * Math.cos(yaw), Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch)], D = CAMERA_DISTANCE * radius;
  return { ...start, rotation: 0, lat: (pitch * 180) / Math.PI, zoom: THROUGH.zoom, target: [eye[0] - toCam[0] * D, eye[1] - toCam[1] * D, eye[2] - toCam[2] * D] };
}

/** A film's size, frames and their units of work (million pixels times samples, as a render's pace is kept: D502). */
export function filmPlanned(size: readonly [number, number], seconds: number, samples: number): { width: number; height: number; frames: number; fps: number; units: number } {
  const t = filmTiny(), width = t?.width ?? size[0], height = t?.height ?? size[1], fps = t?.fps ?? FILM_FPS;
  const frames = Math.max(2, Math.round(seconds * fps));
  return { width, height, frames, fps, units: ((width * height) / 1e6) * samples * frames };
}

/** The tiles of a film's frames (px a side): the whole frame's grid. */
export const FILM_TILE = 256;

/**
 * A film of a galaxy (its settings and look), from `camera`, drawn through the final path frame by frame and encoded by
 * `plan` (its size and frames a second the film's). `onProgress` after each tile with the frames done (a fraction
 * within the one under way). Stopped on `isCancelled` (nothing kept); held while `isHeld` (the card let go at its next
 * slice, the views going on; `whenGoOn` resolves on Resume, and the frame under way carries on from its tiles drawn).
 * Resolves to the file and its exposure.
 */
export async function makeGalaxyFilm(o: {
  galaxy: GalaxySettings; look: GalaxyAppearance; camera: Camera; radius: number; move: FilmMove; frames: number; samples: number; plan: VideoPlan;
  onProgress?: (framesDone: number) => void; /** (D3014) How far getting the galaxy ready is (of 1), before the first frame. */ onReady?: (share: number) => void; isCancelled?: () => boolean; isHeld?: () => boolean; whenGoOn?: () => Promise<void>;
  /** (For the tests) Each frame as drawn, before it is encoded. */
  onFrame?: (i: number, frame: OffscreenCanvas) => void | Promise<void>;
}): Promise<{ blob: Blob; exposure: number; seconds: number; frames: number }> {
  const t0 = performance.now(), W = o.plan.width, H = o.plan.height;
  const tiny = finalTiny(), samples = tiny?.samples ?? o.samples;
  const times = filmTimes(o.move, o.frames);
  const cameras = times.map((t) => filmCamera(o.move, o.camera, t, o.radius));
  // (Round it: the galaxy's own lens; through it, the eye keeps where `filmCamera` puts it: D3011.)
  const lens = o.move === 'round' ? galaxyLens(o.galaxy) : CAMERA_DISTANCE;
  const shotAt = (i: number) => shotOf(makeSpaceView(cameras[i], W, H, o.radius, false, lens), 1);
  // (One grain for the whole film: the first frame's own, so that a still of it is the film's first frame.)
  const grainSeed = grainSeedOf(shotKey(shotAt(0)));
  const file = new MemoryFile(), encoder = new VideoFileEncoder(o.plan, file.write);
  const frame = new OffscreenCanvas(W, H), ctx = frame.getContext('2d')!;
  const tiles = tilesIn(0, 0, W, H, FILM_TILE);
  let stopper = new AbortController(), vol: GalaxyVolume | null = null, pass: FinalPass | null = null, exposure: number | undefined;
  const pause = (): Promise<void> => { if (o.isCancelled?.() || o.isHeld?.()) stopper.abort(); return new Promise<void>((r) => setTimeout(r, 0)); };
  let heldFor = 0;
  const end = (): void => { if (vol && pass) vol.finalEnd(pass); pass = null; };
  try {
    for (let i = 0; i < o.frames; i++) {
      const shot = shotAt(i), done = new Set<number>(), about = draws6(o.galaxy) ? shotsAbout(shotAt, i, o.frames, o.plan.fps, o.move === 'round') : undefined;
      for (let lost = 0; done.size < tiles.length;) {
        try {
          if (o.isCancelled?.()) throw new Error('Stopped: no film was saved.');
          if (!pass) {
            vol = galaxyVolume();
            if (!vol) throw new Error('This computer cannot draw the galaxy in 3D.');
            pass = await vol.finalBegin(o.galaxy, o.look, shot, { samples, signal: stopper.signal, pause, smallSamples: tiny?.smallSamples, map: tiny?.map, exposure, grainSeed, about, onReady: (share) => { if (!i && !done.size) o.onReady?.(share); } });
          } else pass = await vol!.finalAim(pass, shot, { exposure, about });
          exposure ??= pass.exposure;
          for (let k = 0; k < tiles.length; k++) {
            if (done.has(k)) continue;
            const [x, y, w, h] = tiles[k];
            ctx.putImageData(new ImageData(await vol!.finalTile(pass, x, y, w, h), w, h), x, y);
            done.add(k);
            o.onProgress?.(i + done.size / tiles.length);
          }
        } catch (e) {
          if (o.isCancelled?.()) throw new Error('Stopped: no film was saved.');
          const name = (e as Error).name;
          if (name === 'AbortError' && o.isHeld?.()) {
            // (Held: the card let go, the views go on; the tiles of this frame drawn stay, the rest drawn on Resume.)
            end();
            const from = performance.now();
            await (o.whenGoOn?.() ?? Promise.resolve());
            heldFor += performance.now() - from;
            if (o.isCancelled?.()) throw new Error('Stopped: no film was saved.');
            stopper = new AbortController();
            continue;
          }
          if (name !== 'CardLost' || ++lost > 3) throw e;
          end();
          vol = await cardBack(stopper.signal);
        }
      }
      await o.onFrame?.(i, frame);
      await encoder.add(frame);
    }
    await encoder.finish();
    return { blob: file.blob(o.plan.format === 'mp4' ? 'video/mp4' : 'video/webm'), exposure: exposure ?? 1, seconds: (performance.now() - t0 - heldFor) / 1000, frames: o.frames };
  } catch (e) {
    encoder.close();
    throw e;
  } finally {
    end();
  }
}
