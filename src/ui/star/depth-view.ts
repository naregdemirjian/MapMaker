// (D6000) The two ways a star map with borders is seen: the flat Map, and 3D, where the stars stand in the space
// round it. Which one a map is seen in is kept on this computer, map by map, as every map's view is: it is no
// step of Undo and changes nothing of the map. A map opens in 3D until the flat map is chosen for it (D6001).
import { depthPart, eyeFor, in3D, interpolateCamera, tiltOf, nearnessOf, type Camera } from '../../render-engine/camera.ts';

/** The angle a map opens at in 3D unless its look says otherwise, in degrees from straight above. */
export const DEPTH_ANGLE = 55;
/** Leaning a flat map back by hand brings in the depth of 3D over this many degrees, so that nothing jumps. */
const EASE_IN = 12;

/** A camera in 3D, seeing what this one sees. */
export function to3D(cam: Camera, radiusLy: number, tilt = DEPTH_ANGLE): Camera {
  return in3D(cam) ? cam : { ...cam, tilt: Math.max(tiltOf(cam), tilt), eye: eyeFor(radiusLy) };
}
/** The flat camera over what this one sees, with its top at `rotation`. */
export function toFlat(cam: Camera, rotation = 0): Camera {
  const { tilt: _t, eye: _e, height: _h, ...rest } = cam;
  return { ...rest, rotation };
}

/** A map leant to a tilt by hand (from the flat map: into 3D) and turned to a rotation. */
export function leant(cam: Camera, radiusLy: number, tilt: number, rotation = cam.rotation): Camera {
  const full = 1 / eyeFor(radiusLy), near = nearnessOf(cam), t = Math.max(0, Math.min(180, tilt));
  // Fully in 3D: only turned. (A camera may stand elsewhere than usual; it keeps its place.)
  if (near >= full * 0.999) return { ...cam, rotation, tilt: Math.max(0.1, Math.min(179.9, t)) };
  if (t <= 0) return toFlat(cam, rotation);
  return { ...toFlat(cam, rotation), tilt: t, ...depthPart(Math.max(near, full * Math.min(1, t / EASE_IN)), cam.height ?? 0) };
}

const KEY = 'mapmaker.starViews';
/** How each map was last seen here: 1 in 3D, 0 flat. */
function read(): Record<string, number> {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown; return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, number> : {}; } catch { return {}; }
}
/** (D6001) Whether a map opens in 3D: as it was last seen here, and in 3D when nothing was chosen for it yet (the user's wish). */
export const opensIn3D = (spaceId: string): boolean => read()[spaceId] !== 0;
export function keepSeen(spaceId: string, deep: boolean): void {
  try {
    const { [spaceId]: was, ...rest } = read(), now = deep ? 1 : 0;
    if (was === now) return;
    // (The last thousand maps are remembered.)
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...Object.entries(rest).slice(-999), [spaceId, now]])));
  } catch { /* storage may be unavailable */ }
}

let running: { frame: number; end: () => void } | null = null;
/** Brings a camera on its way to where it was going (the user took hold of the map). Says whether there was one. */
export function endGlide(): boolean {
  const was = running;
  if (!was) return false;
  cancelAnimationFrame(was.frame);
  running = null;
  was.end();
  return true;
}
/** Moves a camera to another in a little over half a second (at once where the computer is set to show less movement). */
export function glide(from: Camera, to: Camera, set: (c: Camera) => void, done: () => void = () => undefined): void {
  endGlide();
  const end = (): void => { set(to); done(); };
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) { end(); return; }
  const start = performance.now(), turn = ((((to.rotation - from.rotation) % 360) + 540) % 360) - 180, now: { frame: number; end: () => void } = { frame: 0, end };
  running = now;
  const step = (at: number): void => {
    if (running !== now) return;
    const x = Math.min(1, Math.max(0, at - start) / 650), f = x * x * (3 - 2 * x);
    if (x >= 1) { endGlide(); return; }
    set(interpolateCamera(from, { ...to, rotation: from.rotation + turn }, f));
    now.frame = requestAnimationFrame(step);
  };
  now.frame = requestAnimationFrame(step);
}
