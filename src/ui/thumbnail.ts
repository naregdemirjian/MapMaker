// A project's small picture for the projects page (D364): the working view, taken a little after the project opens,
// every ten minutes while it is open, and as it is closed. Kept in the project's folder; never part of its history.
import { store } from './store.ts';
import { shownMapView } from './components/MapView.tsx';
import { drawThumbnail } from '../presentation/poster.ts';
import { Api } from './api.ts';

const W = 384, H = 216;

/** The open project's picture (a view that is not a map, or a fault, leaves the one kept before). */
export async function takeThumbnail(): Promise<void> {
  const s = store, id = s.projectId, world = s.world, engine = s.engine;
  const shown = shownMapView()?.view;
  if (!id || !world || !engine || !shown || !world.get('map_space', s.spaceId)) return;
  const dpr = window.devicePixelRatio || 1;
  const req = { spaceId: s.spaceId, camera: s.camera, time: s.time, branch: s.branch, screen: [Math.round(shown.width * dpr), Math.round(shown.height * dpr)] as [number, number] };
  try {
    const canvas = document.createElement('canvas');
    await drawThumbnail(canvas, world, engine, req, W, H);
    const jpeg = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    if (!jpeg) return;
    await Api.saveThumbnail(id, jpeg);
    store.set({ thumbsAt: Date.now() });
  } catch { /* none taken this time */ }
}

export function watchThumbnails(): void {
  let open: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  store.subscribe(() => {
    if (store.projectId === open) return;
    open = store.projectId;
    clearTimeout(timer);
    if (open) timer = setTimeout(function again() { void takeThumbnail(); timer = setTimeout(again, 10 * 60_000); }, 20_000);
  });
  store.beforeClose = () => { void takeThumbnail(); };
}
