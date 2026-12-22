// A note's small picture of its map (D668): the place where something is planned, as the map itself shows it, without names.
//
// Drawn by a small renderer of its own, one picture at a time, while the hands rest, and only where it is in sight. It
// stays as long as the note's map, the project and the look of the map stay as they are.
import { instant } from '../../core-time/index.ts';
import { noteOf, type PlanMap, type PlanNote } from '../../domain/plan.ts';
import { basemapFor, frameSetup, preloadShot, terrainFor, type ExportPassDef } from '../../presentation/export-driver.ts';
import { defaultShot } from '../../presentation/sequence.ts';
import { cameraOver, lonLatToScreen, makeView, widerView, type Camera, type View } from '../../render-engine/camera.ts';
import { FLAT_PASSES } from '../../render-engine/flat-draw.ts';
import { EXPORT_QUALITY, MapRenderer, type PassName } from '../../render-engine/map-renderer.ts';
import { store } from '../store.ts';
import { viewOf } from './ground.ts';
import { bowOn, frameNow } from './map-hand.ts';
import { arrow, INK, UNDER } from './paint.ts';
import { leadingTo, planNow } from './plan.ts';
import { onTurn, planning } from './turn.ts';

export const SMALL_W = 284, SMALL_H = 100;
/** No picture is begun until the hands have rested this long (milliseconds). */
const REST = 300;

/** The places of a map where something is planned: its words, its arrows, the land that changed hands. */
export function plannedAt(m: PlanMap): Array<[number, number]> {
  return [...m.words.map((w) => w.at), ...m.arrows.flatMap((a) => [a.from, a.bend, a.to]), ...(m.lands.length ? viewOf(m)?.changedAt() ?? [] : [])];
}

/** What Plan shows of the map through a camera: more than Work, whose lists are gone. */
function viewThrough(cam: Camera): View {
  const [w, h] = store.mapSize, v = makeView(cam, w, h), f = frameNow()?.view;
  return f ? widerView(v, { left: f.own.x, top: f.own.y, right: f.width - f.own.x - f.own.w, bottom: f.height - f.own.y - f.own.h }) : v;
}
// A note gone to: the map moves only where something planned is not in view (of the note in hand already: nothing of it is).
leadingTo((n, same) => {
  if (!n.map) return;
  const places = plannedAt(n.map), cam = store.camera, back = n.place?.camera;
  const seen = (c: Camera): number => { const v = viewThrough(c); return places.filter(([lon, lat]) => { const p = lonLatToScreen(v, lon, lat); return !!p && p[0] >= 0 && p[0] <= v.width && p[1] >= 0 && p[1] <= v.height; }).length; };
  const now = seen(cam);
  if (same ? now > 0 || !places.length : now === places.length) return;
  const was: Camera | null = back ? { ...cam, lon: back.lon, lat: back.lat, zoom: back.zoom, meridian: undefined } : null, [w, h] = store.mapSize;
  // (As it was seen when it was planned, if that shows all of it.)
  const to = was && seen(was) === places.length ? was : cameraOver(places, cam, w, h, was?.zoom ?? cam.zoom);
  if (to) store.setCamera(to);
});

interface Wanted { el: HTMLCanvasElement; id: string; map: PlanMap; seen: boolean; drawn: string | null; again: number }
const wanted = new Map<HTMLCanvasElement, Wanted>();
let renderer: MapRenderer | null = null, timer = 0, busy = false, touched = -Infinity, watching: IntersectionObserver | null = null;

/** What a map's pictures hang on beside the notes (its look is the one it is worked on in): where it is another, they are drawn anew. */
const looksNow = (space: string): string => `${store.projectId}|${store.world?.revision}|${store.flatView(space, false)}|${window.devicePixelRatio}`;

function soon(ms = 0): void { if (!timer && !busy && wanted.size && planning()) timer = window.setTimeout(next, ms); }
async function next(): Promise<void> {
  timer = 0;
  if (!planning() || !store.world) return;
  const rested = performance.now() - touched, at = planNow().at;
  if (rested < REST) { soon(REST - rested); return; }
  const due = [...wanted.values()].filter((w) => w.seen && w.drawn !== looksNow(w.map.space)), w = due.find((x) => x.id === at) ?? due[0];
  if (!w) return;
  busy = true;
  w.drawn = looksNow(w.map.space);
  // (One that cannot be drawn leaves its place empty; the note's words say it.)
  try { if (await draw(w)) w.drawn = null; } catch (e) { console.error(e); } finally { busy = false; }
  soon(w.drawn === null ? 400 : 16);
}

/** Drawn into the note. True: not all of it was there yet (a city's houses). */
async function draw(w: Wanted): Promise<boolean> {
  const world = store.world!, m = w.map, space = world.get('map_space', m.space), n = noteOf(planNow().book, w.id);
  w.el.hidden = !space;
  if (!space || !n) return false;
  const t = instant(m.day, m.ms), cam = n.place?.camera, flat = space.kind === 'plane', here = m.space === store.spaceId ? store.camera.projection : 'globe';
  const base: Camera = { lon: cam?.lon ?? 0, lat: cam?.lat ?? 0, zoom: cam?.zoom ?? 1, rotation: 0, projection: flat ? 'flat' : here === 'globe' ? 'equirectangular' : here };
  // (No closer than a quarter of what was in view as it was planned: the land round it says where it is. Most of the world
  // needed, all of it is shown, filling the picture, with the middle it was planned on.)
  const over = cameraOver(plannedAt(m), base, SMALL_W, SMALL_H, base.zoom + 2) ?? base, camera = flat || over.zoom >= 0.45 ? over : { ...over, lon: base.lon, zoom: 0.06 };
  const shot = { ...defaultShot(m.space, camera, t, t, 24, 0), width: SMALL_W, height: SMALL_H, overlays: [], branch: m.branch || store.branch, labels: false, cities: false, characters: false, graticule: false };
  const basemap = await basemapFor(world, m.space), ground = await terrainFor(world, m.space, shot);
  await preloadShot(world, shot, 0);
  if (store.world !== world || wanted.get(w.el) !== w || !planning()) return true;
  const plain = store.flatView(m.space, false) === 'map', plan = viewOf(m), engine = plan?.engine ?? store.engineFor(m.branch || store.branch);
  const passes: PassName[] = ['background', 'land', 'fills', 'borders', ...(plain ? [] : ['terrain' as const]), ...(flat ? FLAT_PASSES : [])] as PassName[];
  const def: ExportPassDef = { name: 'small', label: '', blend: 'Normal', passes, overlays: false, background: true };
  const { view, options } = frameSetup(plan?.world ?? world, shot, 0, def, SMALL_W, SMALL_H, basemap, ground, null, engine);
  view.unit = 0.4; view.key += '|small';
  if (plain && options.terrain) options.terrain = { ...options.terrain, look: null };
  const r = (renderer ??= new MapRenderer()), dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(SMALL_W * dpr), H = Math.round(SMALL_H * dpr);
  r.quality = { ...EXPORT_QUALITY }; r.caching = 'off'; r.flatPainter.sketch = true;
  const c = w.el, g = c.getContext('2d')!;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.setLineDash([]); g.clearRect(0, 0, SMALL_W, SMALL_H);
  r.render(g, view, plan?.world ?? world, engine, m.space, t, { ...options, moving: false, holdNames: false, fillAround: false, plan: plan && { layer: m.layer, borders: plan.borders() } });
  g.lineJoin = g.lineCap = 'round';
  for (const a of m.arrows) { const b = bowOn(view, a); if (b) arrow(g, b.bow, false, 0.7); }
  // (Words too small to read: a line in a box, where they stand.)
  for (const x of m.words) {
    const p = lonLatToScreen(view, x.at[0], x.at[1]), long = Math.min(40, 6 + 1.4 * x.text.length);
    if (!p) continue;
    g.fillStyle = UNDER; g.beginPath(); g.roundRect(p[0] - 1, p[1] - 3.5, long, 7, 1.5); g.fill();
    g.fillStyle = INK; g.fillRect(p[0] + 2, p[1] - 0.75, long - 6, 1.5);
  }
  return flat && !!r.flatPainter.lastCity.pending && w.again++ < 12;
}

/** A note's picture asked for, or its map changed. */
export function smallMap(el: HTMLCanvasElement, n: PlanNote): void {
  if (!wanted.size) listen();
  const was = wanted.get(el);
  if (was?.map === n.map && was?.id === n.id) return;
  wanted.set(el, { el, id: n.id, map: n.map!, seen: was?.seen ?? false, drawn: null, again: 0 });
  if (!was) (watching ??= new IntersectionObserver((l) => { for (const e of l) { const w = wanted.get(e.target as HTMLCanvasElement); if (w) w.seen = e.isIntersecting; } soon(); }, { rootMargin: '400px 0px' })).observe(el);
  soon();
}
export function noSmallMap(el: HTMLCanvasElement): void { wanted.delete(el); watching?.unobserve(el); }

let listening = false;
function listen(): void {
  if (listening) return;
  listening = true;
  const hands = (e: Event) => { if (e.type !== 'pointermove' || (e as PointerEvent).buttons) touched = performance.now(); };
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'keydown', 'wheel']) window.addEventListener(type, hands, { capture: true, passive: true });
  let looks = '';
  store.subscribe(() => { if (!planning() || !wanted.size) return; const now = looksNow(store.spaceId); if (now !== looks) { looks = now; soon(); } });
  onTurn((on) => { if (on) soon(REST); });
}
