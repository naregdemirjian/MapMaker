// (D676) Small pictures of the maps, for the lists and the pages: a map as it was last seen, a shot half way through it,
// and any map at any date through any camera.
//
// Drawn by a small renderer of its own, one at a time, while the hands rest, and only where one is in sight. Each is kept
// on this computer, so that it is there at once the next time; when the project has changed since, it stays as it is until
// the hands have rested longer, and is then drawn anew. (A note's picture of its map is Plan's own: plan/small.ts.)
import { useEffect, useRef } from 'react';
import type { Instant } from '../core-time/index.ts';
import { basemapFor, drawSpaceFrame, frameSetup, galaxySmallReady, passDefsFor, preloadShot, shotFrame, shotPasses, terrainFor, type ExportPassDef } from '../presentation/export-driver.ts';
import { draws6 } from '../space/galaxy6-view-on.ts';
import { galaxyVolume } from '../space/galaxy-volume.ts';
import { posterCamera } from '../presentation/poster.ts';
import { defaultShot, type ShotSettings } from '../presentation/sequence.ts';
import { shotLooksAt, shotWorld } from '../presentation/shot-looks.ts';
import { lonLatToScreen, makeView, type Camera } from '../render-engine/camera.ts';
import { lookedEntity } from '../domain/group-looks.ts';
import { outlineOf } from '../domain/land-shape.ts';
import { landOfEvent } from '../domain/thing-history.ts';
import type { World } from '../world-model/world.ts';
import { landNow } from './land.ts';
import { finishLook } from '../presentation/looks.ts';
import { MapRenderer, type PassName } from '../render-engine/map-renderer.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { isStarMap } from '../world-model/star-map.ts';
import { isPaleoEarth, isSpaceMap, planetOf, simOf, spaceSettingsOf } from '../world-model/world-settings.ts';
import { loadNearbyStars } from '../space/catalogue.ts';
import { DEFAULT_SKY } from '../space/sky-look.ts';
import { settingsOf } from './shot-actions.ts';
import { store } from './store.ts';

/** What a small picture shows. */
export type PictureOf = { shot: string } | { space: string; t: Instant; branch: string; camera: Camera; /** The camera is made for the picture's own shape, not for the map's in the window (D678). */ fit?: boolean; plain?: Plain; /** (D682) Seen as the Map or the Terrain, whatever is on now; and the size of the map its camera was for. */ seen?: string; size?: [number, number] };
/** (D678) Drawn as a diagram of the land, on the plain ground: with the others than `who` grey, or the land an event changed outlined. */
export interface Plain { who?: string; changed?: string }

interface Want { el: HTMLCanvasElement; key: string; of: PictureOf; w: number; h: number; seen: boolean; again: number }
interface Kept { pic: HTMLCanvasElement; stamp: string }
/** How long the hands must have rested before a picture not there yet is drawn, and one out of date (milliseconds). */
const REST = 250, REST_ANEW = 2500;
/** As many as this are kept at hand, and on this computer. */
const AT_HAND = 300, ON_DISK = 1500;

const wants = new Map<HTMLCanvasElement, Want>(), kept = new Map<string, Kept>(), looked = new Set<string>();
let renderer: MapRenderer | null = null, timer = 0, busy = false, touched = -Infinity, watching: IntersectionObserver | null = null;

/** Raised when small pictures come to be drawn in another way: those kept from before are then made again. */
const DRAWN = 2;
/** What a picture hangs on beside what it is of: the project as it was last changed, and how the map is seen. */
function stampOf(of: PictureOf): string {
  const base = `${DRAWN}:${store.journal.head}`;
  // (D3029: one of a map of space is drawn without its names and rings.)
  if ('shot' in of) return isSpaceMap(store.world?.get('map_space', settingsOf(store.world.get('sequence', of.shot) ?? null)?.spaceId ?? '')) ? `${base}:bare` : base;
  // (D3015: a galaxy's by the look that draws it.)
  const map = store.world?.get('map_space', of.space), head = isSpaceMap(map) && draws6(spaceSettingsOf(map)?.galaxy) ? `${base}:6` : base;
  const c = of.camera, r = (n: number | undefined) => (n === undefined ? '' : Math.round(n * 1000));
  return [head, of.fit ? 'fit' : '', of.plain ? `plain ${of.plain.who ?? ''} ${of.plain.changed ?? ''}` : '', of.space, of.branch, of.t.day, of.t.ms, of.seen ?? store.flatView(of.space, false), c.projection, r(c.lon), r(c.lat), r(c.zoom), r(c.rotation), r(c.tilt), c.target?.map(r).join(':') ?? ''].join('|');
}
const scale = (): number => Math.min(2, window.devicePixelRatio || 1);

// ---- kept on this computer
const DB = 'mapmaker-pictures', STORE = 'small';
let opened: Promise<IDBDatabase | null> | null = null;
const db = (): Promise<IDBDatabase | null> => (opened ??= new Promise((done) => {
  try {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
    r.onerror = () => done(null);
    r.onsuccess = () => {
      const d = r.result;
      // (Too many: all of them go. Each is made again where it is wanted.)
      try { const s = d.transaction(STORE, 'readwrite').objectStore(STORE), n = s.count(); n.onsuccess = () => { if (n.result > ON_DISK) s.clear(); }; } catch { /* (as they are) */ }
      done(d);
    };
  } catch { done(null); }
}));
async function look(key: string): Promise<void> {
  const d = await db(), got = d && await new Promise<{ blob: Blob; stamp: string } | null>((done) => {
    try { const r = d.transaction(STORE, 'readonly').objectStore(STORE).get(key); r.onsuccess = () => done(r.result ?? null); r.onerror = () => done(null); } catch { done(null); }
  });
  if (got && !kept.has(key)) {
    try {
      const b = await createImageBitmap(got.blob), pic = document.createElement('canvas');
      pic.width = b.width; pic.height = b.height; pic.getContext('2d')!.drawImage(b, 0, 0); b.close();
      put(key, { pic, stamp: got.stamp });
    } catch { /* (made again) */ }
  }
  looked.add(key);
  soon();
}
async function keep(key: string, k: Kept): Promise<void> {
  const blob = await new Promise<Blob | null>((done) => k.pic.toBlob(done, 'image/webp', 0.85)), d = blob && await db();
  if (d) try { d.transaction(STORE, 'readwrite').objectStore(STORE).put({ blob, stamp: k.stamp }, key); } catch { /* (not kept) */ }
}

function put(key: string, k: Kept): void {
  kept.delete(key); kept.set(key, k);
  if (kept.size > AT_HAND) kept.delete(kept.keys().next().value!);
  for (const w of wants.values()) if (w.key === key) show(w.el, k);
}
function show(el: HTMLCanvasElement, k: Kept): void {
  if (el.width !== k.pic.width || el.height !== k.pic.height) { el.width = k.pic.width; el.height = k.pic.height; }
  const g = el.getContext('2d')!;
  g.clearRect(0, 0, el.width, el.height); g.drawImage(k.pic, 0, 0);
  el.dataset.drawn = '';
}

// ---- one after another
function soon(ms = 0): void { if (!timer && !busy && wants.size) timer = window.setTimeout(next, ms); }
async function next(): Promise<void> {
  timer = 0;
  if (!store.world) return;
  // (While history or a shot plays, nothing else is drawn.)
  if (document.hidden || store.playing || store.historyPlay.on) { soon(1000); return; }
  const due = [...wants.values()].filter((w) => w.seen && looked.has(w.key) && kept.get(w.key)?.stamp !== stampOf(w.of) && !waits(w)), fresh = due.find((w) => !kept.has(w.key)), w = fresh ?? due[0];
  if (!w) { if ([...wants.values()].some((q) => q.seen && comes(q.of))) soon(1000); return; }
  const rested = performance.now() - touched, rest = fresh ? REST : REST_ANEW;
  if (rested < rest) { soon(rest - rested); return; }
  busy = true;
  const stamp = stampOf(w.of), project = store.projectId;
  let left = false;
  try {
    const made = await draw(w, stamp);
    left = made === 'more' && w.again++ < 12;
    if (made && made !== 'more' && project === store.projectId) { const k = { pic: made, stamp }; put(w.key, k); void keep(w.key, k); }
    else if (!made && project === store.projectId) no.set(w.key, stamp);
  } catch (e) { console.error(e); no.set(w.key, stamp); } finally { busy = false; }
  soon(left ? 400 : 30);
}
/** Those that could not be drawn as the project stands (its place stays empty, or as it was). */
const no = new Map<string, string>();
const waits = (w: Want): boolean => no.get(w.key) === stampOf(w.of) || unopened(w.of) || comes(w.of);
/** (D3030) Whether a picture shows the galaxy that the map in front is still making: it is drawn once that is finished, and taken from it (a second galaxy was made for it, a tenth of all the work). */
function comes(of: PictureOf): boolean { const id = 'space' in of ? of.space : null, space = id && id === store.spaceId ? store.world?.get('map_space', id) : null; return !!space && isSpaceMap(space) && !!galaxyVolume()?.comes6(spaceSettingsOf(space)?.galaxy); }

/** The maps whose ground takes long to make (a planet's, the Earth's past): drawn only once they have been open here. */
const wasOpen = new Set<string>();
const slow = (space: MapSpaceRow): boolean => !!planetOf(space) || !!simOf(space) || isPaleoEarth(space);
/** (Map Studio, D4031) Whether a picture is of such a map not open yet: it waits, and is drawn once its map has been opened. (It was struck off as one that cannot be drawn, and stayed empty with its map open.) */
function unopened(of: PictureOf): boolean {
  const world = store.world, id = 'shot' in of ? settingsOf(world?.get('sequence', of.shot) ?? null)?.spaceId : of.space, space = id ? world?.get('map_space', id) : null;
  return !!space && slow(space) && store.spaceId !== space.id && !wasOpen.has(space.id);
}
/** (D4031) What a picture is drawn from, come only after the wait for it was over: kept until it is drawn, or nobody looks for it any more. */
const late = new Map<string, Drawable>();
interface Drawable { stamp: string; basemap: Awaited<ReturnType<typeof basemapFor>>; ground: Awaited<ReturnType<typeof terrainFor>> }
const wanted = (key: string): boolean => [...wants.values()].some((w) => w.key === key);
/** Lines and stars on so small a picture, against a frame as wide as it. */
const LINES = 0.34, LARGER = 2.7, LARGER3 = 1.7;
const WORDS = new Set<PassName>(['labels', 'cities', 'characters', 'graticule', 'starNames', 'legend', 'callouts', 'flat-names', 'flat-sheet']);

/** A picture (null: it cannot be drawn; 'more': not all of it was there yet). */
async function draw(w: Want, stamp: string): Promise<HTMLCanvasElement | 'more' | null> {
  const world = store.world!, of = w.of, row = 'shot' in of ? world.get('sequence', of.shot) : null, set = settingsOf(row);
  const id = 'shot' in of ? set?.spaceId : of.space, space = id ? world.get('map_space', id) : null;
  if (!id || !space) return null;
  if (slow(space) && store.spaceId === id) wasOpen.add(id);
  const three = space.kind === 'space', star = isStarMap(space), flat = space.kind === 'plane', k = scale();
  // (A shot in its own shape, the whole of it.)
  const s = set ? Math.min(w.w / set.width, w.h / set.height) : 0, sw = set ? Math.max(4, Math.round(set.width * s)) : w.w, sh = set ? Math.max(4, Math.round(set.height * s)) : w.h, W = Math.round(sw * k), H = Math.round(sh * k);
  const shot: ShotSettings = set ?? mapShot(of as Exclude<PictureOf, { shot: string }>, space, sw, sh), frame = set ? Math.floor((set.frames - 1) / 2) : 0;
  let got = late.get(w.key) ?? null;
  late.delete(w.key);
  if (got?.stamp !== stamp) {
    // (D693: and the stars round the Sun, which are read when first wanted: without them the picture stayed black.)
    const ready = Promise.all([basemapFor(world, id), terrainFor(world, id, shot, frame), preloadShot(world, shot, frame), three && spaceSettingsOf(space)?.catalogue === 'nearby' ? loadNearbyStars() : null]).then(([basemap, ground]): Drawable => ({ stamp, basemap, ground }));
    // (A planet still being made is waited for no longer than this: the others come first.)
    got = await Promise.race([ready, new Promise<null>((done) => { setTimeout(done, slow(space) ? 3000 : 20_000, null); })]);
    if (store.world !== world) return null;
    // (D1165, D4031: it is drawn once its ground has come after all, from what came, so that nothing is made or waited for twice.)
    if (!got) { ready.then((come) => window.setTimeout(() => { no.delete(w.key); if (store.world === world && wanted(w.key)) late.set(w.key, come); soon(); }, 0), () => {}); return null; }
  }
  const { basemap, ground } = got, engine = store.engineFor(shot.branch ?? store.branch), pic = document.createElement('canvas'), g = pic.getContext('2d')!, r = (renderer ??= new MapRenderer());
  pic.width = W; pic.height = H;
  r.quality = { tolerance: 0.5, margin: 0 }; r.caching = 'off'; r.flatPainter.sketch = true;
  // (Drawn as the map itself or the shot is seen, but no names, marks or texts: they are too small to read.)
  const diagram = 'shot' in of ? undefined : of.plain, looked = set ? shotLooksAt(world, shot, frame) : diagram?.who ? othersGrey(world, diagram.who) : world, all = passDefsFor(world, shot).find((d) => d.name === 'all')!, def: ExportPassDef = { ...all, passes: all.passes.filter((x) => !WORDS.has(x)), overlays: false };
  if (three) { await galaxySmallReady(looked, shot, frame, W, H); if (store.world !== world) return null; }
  // (D3029: a shot's own names and rings lay over it, each as large as on the map, and hid what it shows.)
  if (three) { drawSpaceFrame(g, looked, engine, { ...shot, labels: false, graticule: false }, frame, def, W, H, true, null, false, LARGER3); return pic; }
  g.setTransform(k, 0, 0, k, 0, 0);
  if (star) {
    const f = shotFrame(looked, shot, frame, shotPasses(shot, def.passes, false), false), v = makeView(f.camera, sw, sh);
    v.unit *= LARGER; v.key += '|small';
    r.render(g, v, looked, engine, id, f.t, f.opts);
    return pic;
  }
  const plain = !!diagram || (!set && (('seen' in of && of.seen) || store.flatView(id, false)) === 'map'), { view, options, t, ls } = frameSetup(looked, shot, frame, plain ? { ...def, passes: def.passes.filter((x) => x !== 'terrain' && !(diagram?.who && x === 'features')) } : def, sw, sh, basemap, ground, null, engine);
  view.unit = LINES; view.key += '|small';
  if (plain && options.terrain) options.terrain = { ...options.terrain, look: null };
  r.render(g, view, looked, engine, id, t, { ...options, transparent: false, moving: false, holdNames: false, fillAround: false });
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (ls?.finish && !diagram) finishLook(g, 0, 0, W, H, ls.look, W / 1920);
  if (diagram?.changed && id === store.spaceId && world.arrangements.has(id)) {
    g.setTransform(k, 0, 0, k, 0, 0);
    g.beginPath();
    for (const line of outlineOf(world.arrangement(id), landOfEvent(landNow(), diagram.changed).flatMap((c) => c.moves.flatMap((m) => m.faces)))) {
      let on = false;
      for (const p of line) { const q = lonLatToScreen(view, p[0], p[1]); if (q) { if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); } on = !!q; }
    }
    g.strokeStyle = '#ffd166'; g.lineWidth = 1.25; g.lineJoin = 'round'; g.stroke();
  }
  return flat && r.flatPainter.lastCity.pending && w.again < 12 ? 'more' : pic;
}
/** The world with every country but one in grey, none of them with a picture or a group's look. */
function othersGrey(world: World, who: string): World {
  const entity: Record<string, { color?: string; style?: string }> = {}, entity_group: Record<string, { style?: string }> = {};
  for (const e of world.rows('entity')) if (e.type_id === 'polity' || e.type_id === 'faction') entity[e.id] = e.id === who ? { color: lookedEntity(world, e).color, style: '{}' } : { color: OTHERS, style: '{}' };
  for (const x of world.rows('entity_group')) entity_group[x.id] = { style: '{}' };
  return shotWorld(world, { entity, entity_group });
}
const OTHERS = '#6e7177';
/** A map through a camera, filling a picture `w` by `h`. */
function mapShot(of: Exclude<PictureOf, { shot: string }>, space: MapSpaceRow, w: number, h: number): ShotSettings {
  const [ws, hs] = of.size ?? store.mapSize, now = store.seenSpace(space), { meridian: _held, ...cam } = of.camera;
  // (D3041: a galaxy's 2D map is told by the galaxy from straight above, at the same place.)
  const seen = now && of.seen && space.kind === 'space' ? { ...now, layout: of.seen === 'row' ? 'side-by-side' as const : 'orbits' as const, look: { ...(now.look ?? DEFAULT_SKY), chart: of.seen === 'chart' || of.seen === 'map' } } : now;
  const camera = of.fit ? cam : cam.projection === 'globe' ? posterCamera(cam, [ws, hs], [w, h]) : { ...cam, zoom: cam.zoom + (seen?.layout === 'side-by-side' ? 0 : Math.log2(Math.max(1, (h * ws) / (w * hs)))) };
  return { ...defaultShot(of.space, camera, of.t, of.t, 24, 0), width: w, height: h, overlays: [], branch: of.branch, labels: false, cities: false, characters: false, graticule: false, ...(space.kind === 'space' && seen ? { spaceSeen: seen } : {}) };
}

// ---- asked for
function ask(el: HTMLCanvasElement, id: string, of: PictureOf, w: number, h: number): void {
  if (!wants.size) listen();
  const was = wants.get(el), key = `${store.projectId}/${id}/${w}x${h}@${scale()}`;
  wants.set(el, { el, key, of, w, h, seen: was?.seen ?? false, again: 0 });
  const k = kept.get(key);
  if (k) { if (was?.key !== key) show(el, k); looked.add(key); } else if (!looked.has(key)) void look(key);
  if (!was) (watching ??= new IntersectionObserver((l) => { for (const e of l) { const x = wants.get(e.target as HTMLCanvasElement); if (x) x.seen = e.isIntersecting; } soon(); }, { rootMargin: '200px 0px' })).observe(el);
  soon();
}
function leave(el: HTMLCanvasElement): void { const key = wants.get(el)?.key; wants.delete(el); watching?.unobserve(el); if (key && !wanted(key)) late.delete(key); }

let listening = false;
function listen(): void {
  if (listening) return;
  listening = true;
  const hands = (e: Event) => { if (e.type !== 'pointermove' || (e as PointerEvent).buttons) touched = performance.now(); };
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'keydown', 'wheel']) window.addEventListener(type, hands, { capture: true, passive: true });
  // (The shots' pictures as they were kept before D676.)
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('mapmaker.shotPics.')) localStorage.removeItem(k); } catch { /* (none) */ }
  let head = store.journal.head, here = '';
  store.subscribe(() => {
    // (D1165: a map left while its planet was in the making has been open too: its picture comes with it. D4031: every slow map's, asked for as it opens.)
    if (store.spaceId !== here) { here = store.spaceId; const map = store.world?.get('map_space', here); if (map && slow(map)) { wasOpen.add(here); soon(); } }
    if (wants.size && store.journal.head !== head) { head = store.journal.head; soon(); }
  });
}

/**
 * A small picture, `w` by `h` of the page's pixels (a shot of another shape stands whole in it). `id`: what it is the
 * picture of, whatever it shows now ("shot:…", "map:…"): the one kept is shown until a new one is drawn.
 */
export function MapPicture({ id, of, w, h, className = '' }: { id: string; of: PictureOf; w: number; h: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), what = JSON.stringify(of);
  useEffect(() => { const el = ref.current!; return () => leave(el); }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => ask(ref.current!, id, of, w, h), [id, what, w, h]);
  return <canvas ref={ref} className={`map-picture ${className}`.trim()} aria-hidden="true" />;
}
/** The size of the pictures in the lists. */
export const ROW_W = 80, ROW_H = 45;
/** A shot, half way through it. */
export const ShotPicture = ({ id, className }: { id: string; className?: string }) => <MapPicture id={`shot:${id}`} of={{ shot: id }} w={ROW_W} h={ROW_H} className={className} />;
/** A map as it was last seen, at the date viewed. */
export function MapAsSeen({ id, className }: { id: string; className?: string }) {
  const s = store;
  return <MapPicture id={`map:${id}`} of={{ space: id, t: s.time, branch: s.branch, camera: s.seenCamera(id) }} w={ROW_W} h={ROW_H} className={className} />;
}
