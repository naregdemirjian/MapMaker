// A note's small picture of its map (D668): the place where something is planned, as the map itself shows it, without names;
// (D671) of a shot, the whole of its picture; of the stars and of space, what was in view as it was planned.
//
// Drawn by a small renderer of its own, one picture at a time, while the hands rest, and only where it is in sight. It
// stays as long as the note's map, the project and the look of the map stay as they are.
import { instant, type Instant } from '../../core-time/index.ts';
import { noteOf, type PlanMap, type PlanNote, type Spot } from '../../domain/plan.ts';
import { basemapFor, drawSpaceFrame, frameSetup, galaxySmallReady, passDefsFor, preloadShot, renderFrame, shotFrame, shotPasses, terrainFor, type ExportPassDef } from '../../presentation/export-driver.ts';
import { defaultShot, type ShotSettings } from '../../presentation/sequence.ts';
import { shotLooksAt } from '../../presentation/shot-looks.ts';
import { cameraOver, lonLatToScreen, makeView, widerView, type Camera, type View } from '../../render-engine/camera.ts';
import { FLAT_PASSES } from '../../render-engine/flat-draw.ts';
import { EXPORT_QUALITY, MapRenderer, type PassName } from '../../render-engine/map-renderer.ts';
import { isPictureCamera } from '../../space/galaxy-picture-view.ts';
import { spaceReach, spaceScene } from '../../space/scene.ts';
import { facingPoint, makeSpaceView } from '../../space/space-view.ts';
import { galaxyLens } from '../../space/galaxy6-view-on.ts';
import { isStarMap } from '../../world-model/star-map.ts';
import type { MapSpaceRow } from '../../world-model/schema.ts';
import { globeOpensOver } from '../globe-state.ts';
import { filmOf } from '../shot-actions.ts';
import { store } from '../store.ts';
import { viewOf } from './ground.ts';
import { bowOn, frameNow } from './map-hand.ts';
import { arrow, INK, UNDER } from './paint.ts';
import { mapPicture, shotPicture, spacePicture, type Picture } from './picture.ts';
import { leadingTo, planNow } from './plan.ts';
import { onTurn, planning } from './turn.ts';

export const SMALL_W = 284, SMALL_H = 100;
/** A shot's picture is seen whole, no higher than this. */
const SMALL_SHOT = 160;
const shotOf = (m: PlanMap): ShotSettings | null => (m.shot ? filmOf(store.world?.get('sequence', m.shot.id)) : null);
/** How large a map's small picture is. */
export function smallSize(m: PlanMap): [number, number] {
  const st = shotOf(m), k = st ? Math.min(SMALL_W / st.width, SMALL_SHOT / st.height) : 0;
  return st ? [Math.round(st.width * k), Math.round(st.height * k)] : [SMALL_W, SMALL_H];
}
/** No picture is begun until the hands have rested this long (milliseconds). */
const REST = 300;

/** The places of a map where something is planned: its words, its arrows, the land that changed hands. */
export function plannedAt(m: PlanMap): Spot[] {
  return [...m.words.map((w) => w.at), ...m.arrows.flatMap((a) => [a.from, a.bend, a.to]), ...(m.lands.length ? viewOf(m)?.changedAt() ?? [] : [])];
}
const flatSpots = (l: readonly Spot[]): Array<[number, number]> => l.map((p) => [p[0], p[1]]);

/** What Plan shows of the map through a camera: more than Work, whose lists are gone. (Not on the globe, nor of space.) */
function viewThrough(cam: Camera): View {
  const [w, h] = store.mapSize, v = makeView(cam, w, h), f = frameNow()?.view;
  return f ? widerView(v, { left: f.own.x, top: f.own.y, right: f.width - f.own.x - f.own.w, bottom: f.height - f.own.y - f.own.h }) : v;
}
const inside = (p: readonly [number, number] | null, w: number, h: number): boolean => !!p && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h;
// A note gone to: the map moves only where something planned is not in view (of the note in hand already: nothing of it is).
let framed = '';
leadingTo((n, same, came) => {
  const before = framed, m = n.map;
  framed = `${store.projectId}|${store.spaceId}`;
  if (!m || !came) return;
  const places = plannedAt(m), cam = store.camera, back = n.place?.camera, [w, h] = store.mapSize, space = store.world!.get('map_space', m.space)!;
  const enough = (now: number): boolean => (same ? now > 0 || !places.length : now === places.length);
  // (As it was seen when it was planned; as the map stands now, if it was another one a moment ago.)
  const was: Camera | null = back ? { ...cam, tilt: undefined, eye: undefined, height: undefined, ...back, rotation: back.rotation ?? (cam.projection === 'starPlane' || space.kind === 'space' ? 0 : cam.rotation), meridian: undefined } : null;
  const pic = frameNow()?.pic, now = pic ? places.filter((p) => inside(pic.on(p), pic.width, pic.height)).length : 0;
  if (space.kind === 'space' && !store.globeShown()) { if (was && !(before === framed && enough(now))) store.setCamera(was); return; }
  if (store.globeShown()) {
    const to = before === framed && enough(now) ? null : cameraOver(flatSpots(places), { ...cam, projection: 'equirectangular' }, w, h, back?.zoom ?? 3);
    if (to) globeOpensOver(to.lon, to.lat, to.zoom);
    return;
  }
  const seen = (c: Camera): number => { const v = viewThrough(c); return places.filter((p) => inside(lonLatToScreen(v, p[0], p[1]), v.width, v.height)).length; };
  if (enough(seen(cam))) return;
  const to = was && seen(was) === places.length ? was : cameraOver(flatSpots(places), cam, w, h, was?.zoom ?? cam.zoom);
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

/** The canvas of a note, ready to be drawn on in the page's own pixels, `w` by `h`; and how many of its own one of them has. */
function sheet(c: HTMLCanvasElement, w: number, h: number): [CanvasRenderingContext2D, number] {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(w * dpr), H = Math.round(h * dpr), g = c.getContext('2d')!;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.setLineDash([]); g.globalAlpha = 1; g.clearRect(0, 0, w, h);
  return [g, dpr];
}
/** What is planned on it: its arrows, and its words, too small to read: a line in a box, where they stand. */
function mark(g: CanvasRenderingContext2D, m: PlanMap, pic: Picture): void {
  g.lineJoin = g.lineCap = 'round';
  for (const a of m.arrows) { const bow = bowOn(pic, a); if (bow) arrow(g, bow, false, 0.7); }
  for (const x of m.words) {
    const p = pic.on(x.at), long = Math.min(40, 6 + 1.4 * x.text.length);
    if (!p) continue;
    g.fillStyle = UNDER; g.beginPath(); g.roundRect(p[0] - 1, p[1] - 3.5, long, 7, 1.5); g.fill();
    g.fillStyle = INK; g.fillRect(p[0] + 2, p[1] - 0.75, long - 6, 1.5);
  }
}
/** Stars and lines on so small a picture, against a frame as wide as it: of a star map; of space, whose planets would hide each other. */
const LARGER = 2.7, LARGER3 = 1.7;
/** The camera of a map of space over some places, as it was turned; no closer than a quarter of what was in view. */
function spaceOver(places: readonly Spot[], cam: Camera, st: ReturnType<typeof store.seenSpace>, t: Instant, w: number, h: number): Camera {
  const scene = spaceScene(st, t), v = makeSpaceView(cam, w, h, spaceReach(scene, w, h, cam.rotation), !!st?.look?.chart || !!scene.row, galaxyLens(scene.galaxy));
  const on = isPictureCamera(cam) ? [] : places.map((p) => v.project([p[0], p[1], p[2] ?? 0])).filter((q): q is [number, number, number] => !!q);
  if (!on.length) return cam;
  const xs = on.map((q) => q[0]), ys = on.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), target = facingPoint(v, (x0 + x1) / 2, (y0 + y1) / 2);
  return target ? { ...cam, target, zoom: cam.zoom + Math.min(2, -Math.log2(1.4 * Math.max((x1 - x0) / w, (y1 - y0) / h, 1e-9))) } : cam;
}

/** A shot's picture, a star map or a map of space, drawn as the exports draw them. */
async function drawSeen(w: Wanted, set: ShotSettings | null, space: MapSpaceRow, place: PlanNote['place']): Promise<boolean> {
  const world0 = store.world!, m = w.map, t = instant(m.day, m.ms), [sw, sh] = smallSize(m), three = space.kind === 'space', seen = three ? seenSo(space, m.as ?? '') : null;
  const cam: Camera = { lon: 0, lat: 0, zoom: 0, rotation: 0, projection: three ? 'equirectangular' : 'starPlane', ...place?.camera };
  const shot: ShotSettings = set ?? { ...defaultShot(m.space, seen ? spaceOver(plannedAt(m), cam, seen, t, sw, sh) : cam, t, t, 24, 0), overlays: [], branch: m.branch || store.branch, labels: false, graticule: false, ...(seen ? { spaceSeen: seen } : {}) };
  const frame = set && m.shot ? Math.min(m.shot.frame, set.frames - 1) : 0, basemap = await basemapFor(world0, shot.spaceId), ground = await terrainFor(world0, shot.spaceId, shot, frame);
  await preloadShot(world0, shot, frame);
  if (three) { const dpr = Math.min(2, window.devicePixelRatio || 1); await galaxySmallReady(shotLooksAt(world0, shot, frame), shot, frame, Math.round(sw * dpr), Math.round(sh * dpr)); }
  if (store.world !== world0 || wanted.get(w.el) !== w || !planning()) return true;
  const [g, k] = sheet(w.el, sw, sh), engine = store.engineFor(shot.branch ?? store.branch), def = { ...passDefsFor(world0, shot).find((d) => d.name === 'all')!, overlays: !!set };
  const r = (renderer ??= new MapRenderer());
  r.quality = { ...EXPORT_QUALITY }; r.caching = 'off'; r.flatPainter.sketch = true;
  let pic: Picture = shotPicture({ x: 0, y: 0, w: sw, h: sh }, m.shot?.id ?? '');
  // (In the canvas's own pixels, as an exported frame is; then what is planned over it.)
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (three) {
    const v = drawSpaceFrame(g, shotLooksAt(world0, shot, frame), engine, shot, frame, def, w.el.width, w.el.height, true, null, false, set ? 1 : LARGER3);
    if (!set) pic = { ...spacePicture(v, '', () => null, null), on: (p) => { const q = v.project([p[0], p[1], p[2] ?? 0]); return q && [q[0] / k, q[1] / k]; } };
  } else if (set) renderFrame(g, r, world0, engine, shot, frame, def, w.el.width, w.el.height, basemap, ground, null);
  else {
    const plan = viewOf(m), places = plannedAt(m), base = shot.camera[0].camera, v = makeView(cameraOver(flatSpots(places), base, sw, sh, base.zoom + 2) ?? base, sw, sh);
    v.unit *= LARGER; v.key += '|small';
    g.setTransform(k, 0, 0, k, 0, 0);
    r.render(g, v, plan?.world ?? world0, plan?.engine ?? engine, m.space, t, { ...shotFrame(world0, shot, 0, shotPasses(shot, def.passes.filter((x) => x !== 'starNames'), false), false).opts, plan: plan && { layer: m.layer, borders: plan.borders() } });
    pic = mapPicture(v);
  }
  g.setTransform(k, 0, 0, k, 0, 0);
  mark(g, m, pic);
  return !!r.flatPainter.lastCity.pending && !three && w.again++ < 12;
}
/** A map of space as a note's places were seen on it. */
function seenSo(space: MapSpaceRow, as: string): ReturnType<typeof store.seenSpace> {
  const st = store.seenSpace(space);
  return st?.catalogue !== 'solar' ? st : { ...st, layout: as === 'row' ? 'side-by-side' : undefined, scale: as === 'true' ? 'true' : 'compressed' };
}

/** Drawn into the note. True: not all of it was there yet (a city's houses). */
async function draw(w: Wanted): Promise<boolean> {
  const world = store.world!, m = w.map, space = world.get('map_space', m.space), n = noteOf(planNow().book, w.id), set = shotOf(m);
  // (A shot removed since has no picture, nor has a planet of a solar system seen as a globe.)
  w.el.hidden = !space || (!!m.shot && !set) || !!m.as?.startsWith('globe/');
  if (!space || !n || w.el.hidden) return false;
  if (set || space.kind === 'space' || isStarMap(space)) return drawSeen(w, set, space, n.place);
  const t = instant(m.day, m.ms), cam = n.place?.camera, flat = space.kind === 'plane', here = m.space === store.spaceId ? store.camera.projection : 'globe';
  const base: Camera = { lon: cam?.lon ?? 0, lat: cam?.lat ?? 0, zoom: cam?.zoom ?? 1, rotation: 0, projection: flat ? 'flat' : here === 'globe' ? 'equirectangular' : here };
  // (No closer than a quarter of what was in view as it was planned: the land round it says where it is. Most of the world
  // needed, all of it is shown, filling the picture, with the middle it was planned on.)
  const over = cameraOver(flatSpots(plannedAt(m)), base, SMALL_W, SMALL_H, base.zoom + 2) ?? base, camera = flat || over.zoom >= 0.45 ? over : { ...over, lon: base.lon, zoom: 0.06 };
  const shot = { ...defaultShot(m.space, camera, t, t, 24, 0), width: SMALL_W, height: SMALL_H, overlays: [], branch: m.branch || store.branch, labels: false, cities: false, characters: false, graticule: false };
  const basemap = await basemapFor(world, m.space), ground = await terrainFor(world, m.space, shot, 0);
  await preloadShot(world, shot, 0);
  if (store.world !== world || wanted.get(w.el) !== w || !planning()) return true;
  const plain = store.flatView(m.space, false) === 'map', plan = viewOf(m), engine = plan?.engine ?? store.engineFor(m.branch || store.branch);
  const passes: PassName[] = ['background', 'land', 'fills', 'borders', ...(plain ? [] : ['terrain' as const]), ...(flat ? FLAT_PASSES : [])] as PassName[];
  const def: ExportPassDef = { name: 'small', label: '', blend: 'Normal', passes, overlays: false, background: true };
  const { view, options } = frameSetup(plan?.world ?? world, shot, 0, def, SMALL_W, SMALL_H, basemap, ground, null, engine);
  view.unit = 0.4; view.key += '|small';
  if (plain && options.terrain) options.terrain = { ...options.terrain, look: null };
  const r = (renderer ??= new MapRenderer()), [g] = sheet(w.el, SMALL_W, SMALL_H);
  r.quality = { ...EXPORT_QUALITY }; r.caching = 'off'; r.flatPainter.sketch = true;
  r.render(g, view, plan?.world ?? world, engine, m.space, t, { ...options, moving: false, holdNames: false, fillAround: false, plan: plan && { layer: m.layer, borders: plan.borders() } });
  mark(g, m, mapPicture(view));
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
