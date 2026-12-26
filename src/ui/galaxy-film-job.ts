// (D922, the Galaxy Studio's step 17b) A galaxy's film under way: one at a time, a long job in the status bar and in the
// studio's header (its name, how far, Stop, Resume, ×), going on if the studio is closed. Saved as a video file in the
// project's exports (or handed to the browser with no project open). Stop holds it: the card let go at once (the 3D
// views go on), the frames made kept while Map Maker runs, Resume carrying on; × throws it away (asked past a minute).
import { useSyncExternalStore } from 'react';
import { store } from './store.ts';
import type { Camera } from '../render-engine/camera.ts';
import type { GalaxySettings } from '../space/galaxy.ts';
import type { GalaxyAppearance } from '../space/galaxy-look.ts';
import { makeGalaxyFilm, filmPlanned, type FilmMove } from '../presentation/galaxy-film.ts';
import { planVideo, type VideoPlan } from '../presentation/video-encoder.ts';
import type { VideoFormat } from '../export/video-codecs.ts';
import { startJob, guessSeconds, learnPace, jobFor } from './jobs.ts';
import { saveToExports } from './save-export.ts';
import { galaxyRenderJob, renderPace, renderUnits } from './galaxy-render-job.ts';

/** What a film is asked to be. */
export interface GalaxyFilmAsk {
  galaxy: GalaxySettings; look: GalaxyAppearance; camera: Camera; radius: number; name: string;
  move: FilmMove; seconds: number; size: [number, number]; samples: number; format: VideoFormat;
}
/** The film being made (or the last one's words). */
export interface GalaxyFilmState { running: boolean; done: number; frames: number; paused: boolean; note: string | null }

let state: GalaxyFilmState = { running: false, done: 0, frames: 0, paused: false, note: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<GalaxyFilmState>): void => { state = { ...state, ...patch }; for (const f of [...listeners]) f(); };
export const galaxyFilmState = (): GalaxyFilmState => state;
export function useGalaxyFilm(): GalaxyFilmState {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => state);
}
/**
 * (For the tests) Frames watched while a film is made: those asked for kept as PNGs (data URLs), and every frame's mean
 * level and the film's exposure (what would flicker shows in them).
 */
let watch: { keep: number[]; frames: Record<number, string>; means: number[]; exposure: number } | null = null;
export function watchGalaxyFilm(keep: number[] | null): void { watch = keep ? { keep, frames: {}, means: [], exposure: 0 } : null; }
export const galaxyFilmWatched = () => watch;
async function watched(i: number, c: OffscreenCanvas): Promise<void> {
  const w = watch;
  if (!w) return;
  const px = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  let sum = 0;
  for (let k = 0; k < px.length; k += 4) sum += px[k] + px[k + 1] + px[k + 2];
  w.means[i] = sum / ((px.length / 4) * 3);
  if (w.keep.includes(i)) {
    const blob = await c.convertToBlob({ type: 'image/png' });
    w.frames[i] = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); });
  }
}

/** The job's key in the status bar's place (the studio's header finds it by this). */
export const FILM_JOB_KEY = 'galaxy-film';

/** Why no film can be begun now, if none can: one big picture of a galaxy at a time. */
export function filmBlocked(): string | null {
  if (state.running) return 'A film is being made: one at a time.';
  if (galaxyRenderJob()) return 'A render is being made: the film can be begun once it is done or thrown away.';
  if (jobFor('poster', 'poster')) return 'A poster is being made: the film can be begun once it is done or thrown away.';
  return null;
}

/** A film's size for its pace: its frames' together, each counted as a render is (D502). */
const filmUnits = (g: GalaxySettings, p: { width: number; height: number; frames: number }, samples: number): number => p.frames * renderUnits(g, p.width, p.height, samples);
/** About how long a film takes here (s), once a render or film has been timed on this computer. */
export const filmGuess = (g: GalaxySettings, p: { width: number; height: number; frames: number }, samples: number): number | null => guessSeconds(renderPace(g), filmUnits(g, p, samples));

/**
 * Makes a film as asked: the encoder planned (the other format where the one asked for cannot be made), the frames
 * drawn, the file saved. Resolves once saved, stopped or failed (its words in the state's note).
 */
export async function makeFilmOf(a: GalaxyFilmAsk): Promise<void> {
  const why = filmBlocked();
  if (why) { set({ note: why }); return; }
  const p = filmPlanned(a.size, a.seconds);
  let plan = await planVideo(a.format, p.width, p.height, p.fps, 'good');
  let said = '';
  if ('error' in plan) {
    const other: VideoFormat = a.format === 'mp4' ? 'webm' : 'mp4', alt = await planVideo(other, p.width, p.height, p.fps, 'good');
    if ('error' in alt) { set({ note: plan.error }); return; }
    said = `${a.format === 'mp4' ? 'MP4' : 'WebM'} cannot be made on this computer: the film was made as ${other === 'mp4' ? 'MP4' : 'WebM'}. `;
    plan = alt;
  }
  const vp = plan as VideoPlan;
  let held = false, thrown = false, goOn: (() => void) | null = null;
  const hold = {
    pause: () => { if (held || !state.running) return; held = true; set({ paused: true }); handle.update({ paused: true, step: 'Stopped: Resume carries on' }); },
    resume: () => { if (!held) return; held = false; set({ paused: false }); handle.update({ paused: false, step: 'Drawing the frames' }); goOn?.(); },
  };
  const projectId = store.projectId;
  const handle = startJob({
    kind: 'film', key: FILM_JOB_KEY, name: `Film of ${a.name}`, share: 0, step: 'Getting the galaxy ready', guess: filmGuess(a.galaxy, p, a.samples), projectId,
    stop: () => { thrown = true; goOn?.(); }, losesWork: true, hold,
  });
  set({ running: true, done: 0, frames: p.frames, paused: false, note: null });
  try {
    const out = await makeGalaxyFilm({
      galaxy: a.galaxy, look: a.look, camera: a.camera, radius: a.radius, move: a.move, frames: p.frames, samples: a.samples, plan: vp,
      onProgress: (d) => { set({ done: d }); if (!held) handle.update({ share: d / p.frames, step: `Frame ${Math.min(p.frames, Math.floor(d) + 1).toLocaleString('en-GB')} of ${p.frames.toLocaleString('en-GB')}` }); },
      onReady: (share) => { if (!held) handle.update({ step: `Getting the galaxy ready: ${Math.round(100 * share)} %` }); },
      isCancelled: () => thrown, isHeld: () => held, whenGoOn: () => new Promise<void>((r) => { goOn = r; }),
      onFrame: watch ? (i, c) => watched(i, c) : undefined,
    });
    if (watch) watch.exposure = out.exposure;
    learnPace(renderPace(a.galaxy), filmUnits(a.galaxy, p, a.samples), out.seconds);
    handle.update({ share: 1, step: 'Saving the film' });
    const stem = (a.name || 'galaxy').replace(/[\\/:*?"<>|]/g, '').trim() || 'galaxy';
    const saved = await saveToExports('Galaxy film', `${stem} film.${vp.format}`, out.blob);
    const mb = out.blob.size / 1048576;
    set({ running: false, paused: false, note: !saved ? 'The film could not be saved.' : `${said}${projectId ? 'Saved' : 'Handed to the browser to save'}: ${a.seconds} seconds, ${vp.width.toLocaleString('en-GB')} × ${vp.height.toLocaleString('en-GB')}, ${mb.toFixed(mb < 10 ? 1 : 0)} MB.` });
    handle.gone();
  } catch (e) {
    const msg = thrown ? 'Thrown away: no film was saved.' : (e as Error).message;
    set({ running: false, paused: false, note: msg });
    if (thrown) handle.stopped('The film was thrown away: nothing was kept.'); else handle.failed(`The film could not be made: ${msg}`);
  }
}
