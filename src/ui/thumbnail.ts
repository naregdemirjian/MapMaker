// A project's small picture for the projects page (D372): the working view, taken a little after the project opens (once
// the hands rest), every ten minutes while it is open and nothing is being done, as it is closed, and as the window closes
// (D612). Kept in the project's folder; never part of its history. None is taken while the user's own picture is the
// project's (D373).
import { store } from './store.ts';
import { shownMapView } from './components/MapView.tsx';
import { shownSpace } from './components/SpaceView.tsx';
import { ownFrame } from '../space/space-view.ts';
import { spaceSettingsOf } from '../world-model/world-settings.ts';
import { drawThumbnail } from '../presentation/poster.ts';
import { Api } from './api.ts';
import { coverCrop } from './cover-crop.ts';

const W = 640, H = 360;

/** The largest map on screen: the working one, not the Timeline page's small one. */
const mapOnScreen = (): HTMLCanvasElement | undefined => [...document.querySelectorAll<HTMLCanvasElement>('canvas.map-canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
/** The middle of a map as it is on screen, as a picture `w` × `h` (null: there is none). */
function screenPicture(w: number, h: number): HTMLCanvasElement | null {
  const map = mapOnScreen();
  if (!map || !map.width || !map.height) return null;
  const c = coverCrop(map.width, map.height, w, h), canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.imageSmoothingQuality = 'high'; g.drawImage(map, c.x, c.y, c.w, c.h, 0, 0, w, h);
  return canvas;
}

/** The open project's picture (a view that is not a map, or a fault, leaves the one kept before). */
export async function takeThumbnail(): Promise<void> {
  const s = store, id = s.projectId, world = s.world, engine = s.engine;
  // (D3029) A galaxy as it is on screen, once it is there: its project had no picture but the one taken as the window closes.
  if (id && spaceSettingsOf(world?.get('map_space', s.spaceId))?.catalogue === 'galaxy') {
    if (s.projects.find((p) => p.id === id)?.ownThumb || shownSpace()?.volume?.ready === false) return;
    return keep(id, screenPicture(W, H));
  }
  // (D5000) A solar system as it is seen here: its orbits or side by side, with that view's own place and zoom.
  const seen = s.seenSpace(world?.get('map_space', s.spaceId)), solar = seen?.catalogue === 'solar' ? shownSpace()?.view : undefined, own = solar && ownFrame(solar);
  const shown = own ? { width: own.w, height: own.h } : shownMapView()?.view;
  if (!id || !world || !engine || !shown || !world.get('map_space', s.spaceId)) return;
  if (s.projects.find((p) => p.id === id)?.ownThumb) return;
  const dpr = window.devicePixelRatio || 1;
  const req = { spaceId: s.spaceId, camera: s.camera, time: s.time, branch: s.branch, screen: [Math.round(shown.width * dpr), Math.round(shown.height * dpr)] as [number, number], ...(own ? { seen: seen! } : {}) };
  try {
    const canvas = document.createElement('canvas');
    await drawThumbnail(canvas, world, engine, req, W, H);
    await keep(id, canvas);
  } catch { /* none taken this time */ }
}
/** Kept as the project's picture. */
async function keep(id: string, canvas: HTMLCanvasElement | null): Promise<void> {
  const jpeg = canvas && await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  if (!jpeg) return;
  try { await Api.saveThumbnail(id, jpeg); store.set({ thumbsAt: Date.now() }); } catch { /* none taken this time */ }
}

let lastTouch = 0;

/** (D612) A beacon carries at most 64 KB: the picture is made smaller in quality until it fits. */
export const BEACON_LIMIT = 60_000;

/**
 * (D612, continuity-28) The picture as the window closes or reloads: drawn at once from the map as it is on screen (a
 * picture made the usual way takes a second, longer than a closing page has), and sent by the beacon the browser sends
 * even as the page goes. Only when the map has been on screen for a few seconds (else the one kept before stays).
 */
export function thumbnailOnLeave(openedAt: number, now = performance.now()): void {
  const s = store, id = s.projectId;
  if (!id || now - openedAt < 3000 || s.projects.find((p) => p.id === id)?.ownThumb) return;
  const canvas = screenPicture(480, 270);
  if (!canvas) return;
  for (const q of [0.75, 0.55, 0.35]) {
    const url = canvas.toDataURL('image/jpeg', q);
    const bin = atob(url.slice(url.indexOf(',') + 1));
    if (bin.length > BEACON_LIMIT) continue;
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    try { navigator.sendBeacon?.(`/api/projects/${encodeURIComponent(id)}/thumbnail`, new Blob([bytes], { type: 'image/jpeg' })); } catch { /* the one before stays */ }
    return;
  }
}

export function watchThumbnails(): void {
  for (const ev of ['pointerdown', 'pointerup', 'keydown', 'wheel']) window.addEventListener(ev, () => { lastTouch = performance.now(); }, { capture: true, passive: true });
  window.addEventListener('pointermove', (e) => { if (e.buttons) lastTouch = performance.now(); }, { capture: true, passive: true });
  let open: string | null = null;
  let openedAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener('pagehide', () => thumbnailOnLeave(openedAt));
  store.subscribe(() => {
    if (store.projectId === open) return;
    open = store.projectId;
    openedAt = performance.now();
    clearTimeout(timer);
    // (Only while nothing is being done: a picture can take a second or two to draw. The first waits for two seconds'
    // rest, D693: it used to come twenty seconds after the opening, also in the middle of a drag.)
    if (open) timer = setTimeout(function again(first = true) {
      const rested = performance.now() - lastTouch > (first ? 2000 : 30_000);
      if (rested) void takeThumbnail();
      timer = setTimeout(() => again(first && !rested), rested ? 10 * 60_000 : first ? 1000 : 60_000);
    }, 20_000);
  });
  store.beforeClose = () => { void takeThumbnail(); };
  store.freshPicture = takeThumbnail;
}
