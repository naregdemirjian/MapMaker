// (D6012) A small picture of the star map as it stands, drawn in a look: the gallery's pictures of the themes and the
// moods' pictures on the look's first page. A look in Deep space gets a true small picture of it (dust, light and
// all), drawn flat over what the map shows; every other look is drawn as the gallery always drew it. One renderer
// and one queue for all of them: the pictures come one after another, so that whatever opens them opens at once.
// (For the builders of L5: this is what the gallery and a projects' list need of Deep space in small.)
import { store } from '../store.ts';
import { MapRenderer, type PassName } from '../../render-engine/map-renderer.ts';
import { makeView, fitStarCamera, type Camera } from '../../render-engine/camera.ts';
import { starMapSettings } from '../../world-model/star-map.ts';
import { mapLook, findTheme, themeLibrary, type Theme } from '../../star-look/look.ts';
import type { LookValues } from '../../star-look/fields.ts';
import { toFlat } from './depth-view.ts';
import { spaceMeter } from '../../render-engine/star-space.ts';

const renderer = new MapRenderer();
const queue: Array<() => void> = [];
let pumping = false;
function pump(): void {
  const job = queue.shift();
  if (!job) { pumping = false; return; }
  job();
  setTimeout(pump, 0);
}
/** A picture to draw when its turn comes. */
export function queuePicture(job: () => void): void {
  queue.push(job);
  if (!pumping) { pumping = true; setTimeout(pump, 0); }
}

/** What the gallery's pictures have always shown. */
const PLAIN: PassName[] = ['background', 'graticule', 'regions', 'fills', 'borders', 'routes', 'stars', 'places', 'starNames', 'labels', 'legend'];
/** Deep space needs its dust (the pass `nebula`) and the stars' halos (`starGlow`) as well. */
const DEEP: PassName[] = ['background', 'nebula', 'graticule', 'regions', 'fills', 'borderGlow', 'borders', 'routes', 'starGlow', 'stars', 'places', 'starNames', 'labels', 'legend'];
/** A mood's picture is of space and light: no names, which would be too small to read. */
const BARE: PassName[] = ['background', 'nebula', 'regions', 'fills', 'borderGlow', 'borders', 'routes', 'starGlow', 'stars'];

export interface SmallPicture {
  width: number; height: number;
  /** Draw with this theme instead of the map's own (the gallery). */
  theme?: Theme | null;
  /** Values laid over the look (a mood's). */
  over?: LookValues | null;
  /** The whole map, whatever the map's view shows now; without names. */
  whole?: boolean;
}

/** Draws the map of the star screen into a canvas, small. Says whether it could. */
export function drawSmallPicture(c: HTMLCanvasElement, p: SmallPicture): boolean {
  const w = store.world, e = store.engine;
  if (!w || !e) return false;
  const space = w.get('map_space', store.spaceId), cfg = starMapSettings(space);
  if (!space || !cfg) return false;
  c.width = p.width; c.height = p.height;
  const ctx = c.getContext('2d')!;
  const look = mapLook(space), values = { ...(p.theme ?? findTheme(look.theme, look, themeLibrary(w))).values, ...(p.theme ? {} : look.set), ...(p.over ?? {}) };
  const deep = values['space.kind'] === 'deep' || values['stars.kind'] === 'lights';
  // Deep space is drawn on the flat map (until it is built in 3D): the same part of the map, seen from above.
  const cam: Camera = p.whole ? fitStarCamera(cfg.radiusLy, p.width, p.height) : deep ? toFlat(store.camera, store.camera.rotation) : store.camera;
  const layers = w.all('layer').filter((l) => l.space_id === store.spaceId && l.kind === 'partition' && l.visible).sort((a, b) => a.sort_order - b.sort_order).map((l) => l.id);
  // (The meter of Deep space is the map's: a small picture leaves it as it was.)
  const meter = { ...spaceMeter };
  try {
    renderer.render(ctx, makeView(cam, p.width, p.height), w, e, store.spaceId, store.time, {
      passes: new Set<PassName>(p.whole ? BARE : deep ? DEEP : PLAIN), transparent: false, layerIds: layers, lookTheme: p.theme ?? undefined, borderStill: true,
      // (A small picture is quick at any quality: it is always worked out finely, unless the look has Deep space switched off.)
      lookOver: deep && values['space.quality'] !== 'off' ? { ...(p.over ?? {}), 'space.quality': 'fine' } : p.over ?? undefined,
      ...(deep ? { deepSpace: { moving: false } } : {}),
    });
    return true;
  } catch { return false; /* a picture that cannot be drawn stays empty; what it stands for can still be chosen */ }
  finally { Object.assign(spaceMeter, meter); }
}
