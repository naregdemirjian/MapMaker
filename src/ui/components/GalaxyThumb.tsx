// A small picture of a galaxy (step 7b, D913): a starting point, a variation, My galaxies, this project's
// galaxies. Drawn by the graphics card's small lane (`GalaxyVolume.thumb`: small maps of its own, the quick picture,
// the design's one exposure), one picture a frame so the studio stays quick, and kept while the app runs.
import { useEffect, useRef, useState } from 'react';
import { galaxyVolume } from '../../space/galaxy-volume.ts';
import { galaxyShapeKey, appearanceOf } from '../../space/galaxy-look.ts';
import { galaxyModel, type GalaxySettings } from '../../space/galaxy.ts';
import { makeSpaceView, spaceCamera } from '../../space/space-view.ts';
import { galaxyLens } from '../../space/galaxy6-view-on.ts';
import type { Camera } from '../../render-engine/camera.ts';

/** How a small picture sees its galaxy: tilted, as the studio opens; from the side; from above; or (D919) from so many degrees above the plane (the Sombrero's 6°). */
export type ThumbView = 'tilted' | 'side' | 'above' | 'far' | number;
// (D920: 'far', tilted from further off, for its little galaxies round it.)
const cameraOf = (v: ThumbView): Camera => {
  // (A little closer than the studio's own view: the galaxy fills the small frame.)
  const c = { ...spaceCamera(), zoom: 0.35 };
  return typeof v === 'number' ? { ...c, lat: v } : v === 'side' ? { ...c, lat: 0.5 } : v === 'above' ? { ...c, lat: 89.9 } : v === 'far' ? { ...c, zoom: c.zoom - 1.3 } : c;
};

/** The pictures made (kept while the app runs; the oldest go past 120). */
const made = new Map<string, OffscreenCanvas>();
const queue: Array<{ key: string; g: GalaxySettings; view: ThumbView; w: number; h: number; radius?: number; done: (c: OffscreenCanvas | null) => void }> = [];
let running = false;
const keyOf = (g: GalaxySettings, view: ThumbView, w: number, h: number, radius?: number) => `${galaxyShapeKey(g)}|${JSON.stringify(appearanceOf(g.appearance))}|${view}|${w}x${h}|${radius ?? ''}`;

function pump(): void {
  if (running) return;
  running = true;
  const next = async () => {
    const job = queue.shift();
    if (!job) { running = false; return; }
    let c = made.get(job.key) ?? null;
    if (!c) {
      const vol = galaxyVolume();
      try {
        // (D3014: one of look 6 is made first, beside the map's view, in the time that leaves.)
        c = vol ? await vol.thumbSoon(job.g, appearanceOf(job.g.appearance), makeSpaceView(job.radius ? { ...cameraOf(job.view), zoom: 0.1 } : cameraOf(job.view), job.w, job.h, frameOf(job.g, job.radius), false, galaxyLens(job.g))) : null;
      } catch { c = null; }
      if (c) { made.set(job.key, c); if (made.size > 120) made.delete(made.keys().next().value!); }
    }
    job.done(c);
    // (One a frame, with a breath between: the studio's own picture and its dials come first.)
    setTimeout(() => requestAnimationFrame(() => void next()), 30);
  };
  requestAnimationFrame(() => void next());
}

/** The radius a picture is framed for (light-years): its own, or that asked for; (D3026) one much larger than that is still seen whole, filling the frame. */
const frameOf = (g: GalaxySettings, radius?: number): number => { const own = galaxyModel(g).radiusLy; return radius ? Math.max(radius, own / 1.2) : own; };

/** Asks for a picture; `cancel` drops the ask if it is still waiting. */
function ask(g: GalaxySettings, view: ThumbView, w: number, h: number, radius: number | undefined, done: (c: OffscreenCanvas | null) => void): () => void {
  const key = keyOf(g, view, w, h, radius), had = made.get(key);
  if (had) { done(had); return () => undefined; }
  const job = { key, g, view, w, h, radius, done };
  queue.push(job);
  pump();
  return () => { const i = queue.indexOf(job); if (i >= 0) queue.splice(i, 1); };
}

/** (D3029) How long the picture before may stand in a new one's place (ms): it is another galaxy's, and one of the new look takes a second or more, without a graphics card half a minute. */
export const STANDS_MS = 500;
/** Then the place says that one is being drawn. */
export function sayDrawing(el: HTMLCanvasElement | null, w: number, h: number, dpr: number): void {
  if (!el) return;
  el.width = w; el.height = h;
  const k = el.getContext('2d')!;
  k.font = `${11 * dpr}px ${getComputedStyle(el).fontFamily}`; k.fillStyle = '#9c9c9c'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('Drawing…', w / 2, h / 2);
}

/** How many pictures wait to be drawn (for the tests). */
export const thumbsWaiting = (): number => queue.length + (running ? 1 : 0);

/**
 * A galaxy's small picture, `w` × `h` CSS pixels (drawn at the screen's own sharpness); `radius`: framed as a galaxy of
 * this size would be (a variation beside yours: larger or smaller shows, and none is cut off), else framed by its own;
 * (D3026) `picture`: the address of one that comes with the software (`startPicture`), shown at once in place of one made
 * now (made all the same if it cannot be read).
 */
export function GalaxyThumb({ g, view = 'tilted', w, h, radius, picture = null, testId, label }: { g: GalaxySettings; view?: ThumbView; w: number; h: number; radius?: number; picture?: string | null; testId?: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const dpr = Math.min(2, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1), W = Math.round(w * dpr), H = Math.round(h * dpr);
  const key = keyOf(g, view, W, H, radius);
  useEffect(() => {
    setReady(false);
    const late = setTimeout(() => sayDrawing(ref.current, W, H, dpr), STANDS_MS);
    const show = (c: CanvasImageSource | null): void => {
      clearTimeout(late);
      const el = ref.current;
      if (!el) return;
      el.width = W; el.height = H;
      if (!c) return;
      const k = el.getContext('2d')!;
      k.imageSmoothingQuality = 'high'; k.drawImage(c, 0, 0, W, H);
      setReady(true);
    }, make = () => ask(g, view, W, H, radius, show);
    let drop: (() => void) | null = null, gone = false;
    if (picture) {
      const file = new Image();
      file.onload = () => { if (!gone) show(file); };
      file.onerror = () => { if (!gone) drop = make(); };
      file.src = picture;
    } else drop = make();
    return () => { gone = true; clearTimeout(late); drop?.(); };
  }, [key, picture]);
  return <canvas ref={ref} className={`gs-thumb ${ready ? 'ready' : ''}`} style={{ width: w, height: h }} data-testid={testId} data-ready={ready ? '1' : '0'} aria-label={label} role={label ? 'img' : undefined} />;
}
