// (D643, FLAT_MAPS_LATER_PLAN 4a) A flat map's locator: the wider map it is linked on, drawn small round the place the
// flat map sits (a planet map: some 12 times the flat map across, at least 250 km; a wider flat map: all of it, unless
// the flat map is under a fortieth of it), with the flat map's outline on it. Made apart from the drawing and kept
// (render-engine/locator-cache.ts): the sheet draws the one ready. Exports make it first, at their own size.
import type { World } from '../world-model/world.ts';
import { Engine } from '../temporal-engine/engine.ts';
import type { Instant } from '../core-time/index.ts';
import { makeView, metresPerPixel, lonLatToScreen, floorToScreen, type Camera } from '../render-engine/camera.ts';
import { MapRenderer, EXPORT_QUALITY } from '../render-engine/map-renderer.ts';
import { planXform } from '../render-engine/flat-draw.ts';
import { locatorKey, locatorKept, keepLocator } from '../render-engine/locator-cache.ts';
import { flatOf, flatFit, lonLatOfPlan } from '../domain/flat.ts';
import { placeOf, frameRing, toWider } from '../domain/map-place.ts';
import { defaultShot } from './sequence.ts';
import { renderFrame, basemapFor, terrainFor, preloadShot, PASS_DEFS } from './export-driver.ts';

/** A locator's height for its width. */
export const LOCATOR_SHAPE = 0.68;
const engines = new WeakMap<World, Engine>();
const making = new Map<string, Promise<boolean>>();
/** Maps with no place yet (by what their locator would show), and when that was found: not tried again for a while. */
const unplaced = new Map<string, number>();

/** Whether a flat map's sheet shows a locator. */
export function wantsLocator(world: World, spaceId: string): boolean {
  const f = flatOf(world.get('map_space', spaceId));
  return !!f?.sheet.on && !!f.sheet.locator && !!locatorKey(world, spaceId);
}

/**
 * Make a flat map's locator `px` pixels across (kept; one of that size or larger made already for the same place is
 * kept as it is). False: the map is not placed on a planet or flat map.
 */
export function makeLocator(world: World, engine: Engine | null, spaceId: string, t: Instant, px: number): Promise<boolean> {
  const key = locatorKey(world, spaceId), had = locatorKept(spaceId);
  if (!key) return Promise.resolve(false);
  if (had && had.key === key && had.px >= px) return Promise.resolve(true);
  if ((unplaced.get(`${spaceId}|${key}`) ?? -Infinity) > Date.now() - 3000) return Promise.resolve(false);
  const job = `${spaceId}|${key}|${px}`;
  let p = making.get(job);
  if (!p) {
    p = make(world, engine, spaceId, t, Math.round(px), key).finally(() => making.delete(job));
    making.set(job, p);
  }
  return p;
}

async function make(world: World, engine0: Engine | null, spaceId: string, t: Instant, W: number, key: string): Promise<boolean> {
  let engine = engine0;
  if (!engine) { engine = engines.get(world) ?? new Engine(world); engines.set(world, engine); }
  const place = placeOf(world, world.get('map_space', spaceId), engine, t);
  if (!place) { unplaced.set(`${spaceId}|${key}`, Date.now()); return false; }
  const H = Math.round(W * LOCATOR_SHAPE), on = place.on, longer = Math.max(place.w, place.h);
  // The camera: the place in the middle.
  let camera: Camera;
  const fOn = place.flatOn ? flatOf(on) : null;
  if (fOn && longer * 40 >= Math.max(fOn.width, fOn.height)) {
    const fit = flatFit({ ...fOn, sheet: { ...fOn.sheet, on: false } }, place.R, W, H);
    camera = { lon: fit.lon, lat: fit.lat, zoom: fit.zoom, rotation: 0, projection: 'flat' };
  } else {
    // (The middle of its frame, which a change of its size moves, D8064.)
    const c = place.at ? toWider(place, place.at[0], place.at[1]) : place.c, [lon, lat] = place.flatOn ? lonLatOfPlan(c[0], c[1], place.R) : c;
    const at0: Camera = { lon, lat, zoom: 0, rotation: 0, projection: place.flatOn ? 'flat' : 'mercator' };
    const span = place.flatOn ? 12 * longer : Math.max(12 * longer, 250_000);
    const mpp0 = metresPerPixel(makeView(at0, W, H), place.R / 1000);
    camera = { ...at0, zoom: Number.isFinite(mpp0) && mpp0 > 0 ? Math.max(-1, Math.min(22, Math.log2(mpp0 / (span / W)))) : 0 };
  }
  const shot = defaultShot(on.id, camera, t, t, 24, 0);
  shot.width = W; shot.height = H; shot.overlays = []; shot.graticule = false;
  const basemap = await basemapFor(world, on.id);
  const terrain = await terrainFor(world, on.id, shot, 0);
  await preloadShot(world, shot, 0);
  const canvas: HTMLCanvasElement | OffscreenCanvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const renderer = new MapRenderer();
  renderer.quality = { ...EXPORT_QUALITY };
  // (The wider map without its own sheet: a frame round a frame says nothing.)
  const all = PASS_DEFS.find((d) => d.name === 'all')!;
  renderFrame(ctx, renderer, world, engine, shot, 0, { ...all, passes: all.passes.filter((x) => x !== 'flat-sheet') }, W, H, basemap, terrain, null);
  // The flat map's outline in the picture's pixels.
  const view = makeView(camera, W, H), px = place.flatOn ? planXform(view, place.R) : null;
  const ring: number[] = [];
  for (const [a, b] of frameRing(place, 8)) {
    const q = px ? floorToScreen(view, px.e + a * px.a, px.f - b * px.a) : lonLatToScreen(view, a, b);
    if (q) ring.push(q[0], q[1]);
  }
  keepLocator(spaceId, { key, picture: canvas, ring, px: W });
  return true;
}
