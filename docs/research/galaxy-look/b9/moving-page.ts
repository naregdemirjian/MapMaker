// (D3031) The page of moving.ts: the map's own view of a galaxy (View6) played frame by frame by a clock of ours, on a card of a speed of ours, so that a
// drag looks here, where there is no graphics card, as it does on one. Each frame can be kept, and the finished picture of that very camera taken after.
import { DEFAULT_GALAXY, galaxyModel } from '../../../../src/space/galaxy.ts';
import { summaryOf } from '../../../../src/space/galaxy-design.ts';
import { DEFAULT_APPEARANCE } from '../../../../src/space/galaxy-look.ts';
import { Card6 } from '../../../../src/space/galaxy6-card.ts';
import { guessPhotoCosts } from '../../../../src/space/galaxy6-photo.ts';
import type { Kind6 } from '../../../../src/space/galaxy6-ready.ts';
import { View6 } from '../../../../src/space/galaxy6-view.ts';
import { finesOf, galaxyLens, newMilkyWay, plan6Key, plan6Of, setLook6 } from '../../../../src/space/galaxy6-view-on.ts';
import { makeSpaceView, spaceCamera } from '../../../../src/space/space-view.ts';
import { trialDesign, type Trial } from '../b4/trial.ts';

const w = window as any;
/** A camera: latitude, longitude, zoom, what it looks at (light-years), its turn. */
export type Cam = readonly [number, number, number, number?, number?, number?, number?];
/** The clock the view sees: it stands still but for `tick`. */
let clock = 0; const real = performance.now.bind(performance); performance.now = () => clock;
/** A card so many times as fast as the first guess for one (galaxy6-photo.ts), whose slices are done by the next frame; 0: as many as asked for, at once. */
let speed = 1; const guess = guessPhotoCosts(false) as Record<string, number>, spent: Record<string, number> = {};
const unit = (k: Kind6): number => (guess[k] ?? 1e-6) / speed;
let given = 0;
const settings = (o: Trial | null): any => { if (!o) return { ...DEFAULT_GALAXY, ...newMilkyWay() }; const d = trialDesign(o); return { ...summaryOf(d), kind: 'invented', v: 2, design: d }; };
let view: View6, canvas: OffscreenCanvas, gl: WebGL2RenderingContext, g: any, W = 0, H = 0, at: Cam = [50, -60, 0], pumps: Array<() => void> = [], free = false;
const spaceOf = (c: Cam): any => makeSpaceView({ ...spaceCamera(c[2]), lat: c[0], lon: c[1], rotation: c[6] ?? 0, target: [c[3] ?? 0, c[4] ?? 0, c[5] ?? 0] } as any, W, H, galaxyModel(g).radiusLy, false, galaxyLens(g));
/** (The far sky slides past and is dimmed while the view turns: left out, unless it is asked for, so that the galaxy alone is compared.) */
let look = { ...DEFAULT_APPEARANCE, background: 0 };
const seen = (): any => view.view(plan6Key(g), () => plan6Of(g), finesOf(g), look, spaceOf(at), 1, false, clock, false);
const text = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const taken = (c: OffscreenCanvas): string => { const d = new OffscreenCanvas(W, H), t = d.getContext('2d')!; t.drawImage(c, 0, 0); const a = t.getImageData(0, 0, W, H).data, b = new Uint8Array(3 * W * H); for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) b[3 * i + k] = a[4 * i + k]; return text(b); };
/** The card done with all it was given. */
const wait = async (): Promise<void> => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!; gl.flush(); while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise((r) => setTimeout(r, 1)); gl.deleteSync(f); };

/** A galaxy (none: the Milky Way of new maps), `size` true: as the app makes it. `card`: the way of making a moving view's pictures (galaxy6-view-on.ts, `quick`). */
w.begin = async (o: Trial | null, size: boolean | 'tiny', width: number, height: number, quick?: number, sky = false, stars = true): Promise<void> => {
  look = { ...DEFAULT_APPEARANCE, ...(sky ? {} : { background: 0 }), ...(stars ? {} : { stars: 0 }) }; setLook6(size, quick); W = width; H = height; g = settings(o); canvas = new OffscreenCanvas(1, 1); gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext;
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  // (as if on a card: `soft` false, or the pictures at rest would come beside the page, by buffers, by the real clock)
  view = new View6(new Card6(gl), canvas, { allow: () => (free ? 1e4 : given), sent: (parts) => { for (const p of parts) { given = Math.max(given - p.est, 0); spent[p.kind] = (spent[p.kind] ?? 0) + p.units; } }, pump: (f) => { pumps.push(f); }, unit }, false);
};
/** The camera at rest there until the finished picture is seen. */
w.rest = async (c: Cam): Promise<{ rgb: string; ms: number }> => {
  const t0 = real(); at = c; free = true; let r: any = null;
  for (let n = 0; ; n++) { clock += 50; pumps = []; r = seen(); if (r?.done) break; const s = view.state; if (s?.error) throw new Error(s.error); for (const f of pumps) f(); await wait(); await new Promise((q) => setTimeout(q, r ? 0 : 20)); if (real() - t0 > 1.5e6) throw new Error(`not done: ${JSON.stringify(view.state)}`); }
  free = false; return { rgb: taken(canvas), ms: real() - t0 };
};
/** One frame after another, a 60th of a second apart: the camera of each; the pictures of those named are kept, with what the card was given since the last. */
w.frames = async (cams: Cam[], keep: number[], fast: number, step = 1000 / 60): Promise<Array<{ n: number; rgb: string; of: string }>> => {
  speed = fast; const out: Array<{ n: number; rgb: string; of: string }> = []; for (const k of Object.keys(spent)) spent[k] = 0;
  for (let n = 0; n < cams.length; n++) {
    clock += step; at = cams[n]; pumps = []; given = 40; seen(); const s = view.state; if (s?.error) throw new Error(s.error);
    await wait(); if (keep.includes(n)) out.push({ n, rgb: taken(canvas), of: JSON.stringify({ pictures: s?.pictures, spent }) });
  }
  return out;
};
/** The finished galaxy is laid away in the browser, for the next run (no longer than a minute is waited for that). */
w.laid = async (): Promise<boolean> => { free = true; for (const t0 = real(); real() - t0 < 6e4 && !view.state!.kept;) { clock += 50; pumps = []; seen(); for (const f of pumps) f(); await wait(); await new Promise((q) => setTimeout(q, 10)); } free = false; return view.state!.kept; };
/** How many stars the pictures of the view last seen have: at rest, and while it moves. */
w.many = (): unknown => { const r = (view as any).galaxy.now, e = (view as any).wish.eye; return { rest: r.resting.stars.many, moving: r.moving.stars.many, deep: r.resting.deep, few: r.moving.deep, px: e.distance / e.focal }; };
w.now = () => ({ clock, state: view.state });
