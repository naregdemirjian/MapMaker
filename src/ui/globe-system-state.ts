// (D1170) A solar system of the user's own on the globe, the app's side of it: which system the map open stands in, as the
// globe is told it (globe-system.ts); the list of its worlds; and their faces, a small picture of each world's map for
// its ball, kept on this computer so that a world never opened this time is seen as itself from afar. What the globe does with it
// all is globe-state.ts's; the camera and the drawing are the globe's own (src/globe3d/).
import { store } from './store.ts';
import { FACE_H, FACE_W, faceSoon, listedOf, spaceOf, systemHere, type Face, type Sizes } from './globe-system.ts';
import { isEarthMap, isInventedMap } from './globe-paint.ts';
import { outwardOf, type Outward } from './globe-outward.ts';
import { holdingsAt, lanesFor, warsAmong } from '../space/realms.ts';
import type { OutMap } from './globe-space.ts';
import { inventedNow, type InventedPictures } from './globe-planet.ts';
import { planetOf } from '../world-model/world-settings.ts';
import { settingsButLook } from '../domain/globe-look.ts';
import { dyes } from '../globe3d/world-look.ts';
import { dressOfRow } from './globe-looks.ts';
import { worldList, opensOn, type Row } from '../globe3d/system-view.ts';
import { OUTSIDE } from '../globe3d/settings.ts';
import type { GlobeView } from '../globe3d/view.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';

export { OUTSIDE };
export type Told = NonNullable<Parameters<GlobeView['setOwnSystem']>[0]>;
/** The system round the map open: its own map, its worlds, the one whose map is open (null: the system's own map), (D1185) the maps further out that it is linked to, and what the globe is told. */
export interface SystemNow { on: MapSpaceRow; rows: Row[]; home: number | null; lent: boolean; outward: Outward; out: OutRow[]; then: { id: string; from: string; name: string } | null; told: Told }
/** (D1185) A map further out in the list of what the globe goes to: its number as the camera's place, which map, its name, and what it is. */
export interface OutRow { id: number; map: string; name: string; kind: 'stars' | 'galaxy' }

let last: { at: string; now: SystemNow | null } = { at: '', now: null };
/** (D1185) Called when the list of the nearby stars, which a system stands among, has been read. */
let starsRead: () => void = () => undefined;
export const onStarsRead = (f: () => void): void => { starsRead = f; };
/** The solar system of the user's own that the map open stands in: its own map, or that of a planet or moon of it the globe can wear. Read again only where the project has changed. */
export function systemNow(sizes: Sizes): SystemNow | null {
  const w = store.world, space = w?.get('map_space', store.spaceId);
  if (!w || !space) return null;
  const at = `${store.projectId}|${w.revision}|${space.id}|${sizes}`;
  if (last.at !== at) last = { at, now: read(space, sizes) };
  return last.now;
}
function read(space: MapSpaceRow, sizes: Sizes): SystemNow | null {
  const w = store.world!, here = systemHere(w, space);
  if (!here || (here.home !== null && !isInventedMap(space))) return null;
  const outward = outwardOf(w, here.on, () => { last = { at: '', now: null }; starsRead(); });
  // (D1200: with sizes enlarged the moons of a ringed planet stand clear of its rings.)
  const listed = listedOf(w, here.on), rings = new Map(sizes === 'enlarged' ? listed.flatMap((b) => { const l = dressOfRow(here.on.id, b)?.look; return l?.rings ? [[b.id, l.ringOuter] as const] : []; }) : []);
  const own = spaceOf(w, here.on, sizes, undefined, rings)!, maps = new Map(listed.filter((b) => b.worn).map((b) => [b.id, w.get('map_space', b.map!)!]));
  // (Of several maps of one body, the open one is the one it wears.)
  const key = JSON.stringify([store.projectId, here.on.id, sizes, here.sys, [...maps].map(([id, m]) => [id, m.id, m.radius_m, settingsButLook(m)]), here.on.name, outward.maps.map((m) => [m.map.id, m.level]), ...(rings.size ? [[...rings]] : [])]);
  return {
    on: here.on, rows: worldList(listed), home: here.home, lent: !!own.lent, outward,
    out: outward.maps.map((m) => ({ id: m.level.id, map: m.map.id, name: m.map.name, kind: m.level.kind })),
    then: outward.then && { id: outward.then.map.id, from: outward.then.from, name: outward.then.map.name },
    told: { key, name: here.on.name, beyond: outward.maps.map((m) => m.level), space: own.space, seat: own.seat, lines: own.lines, mark: (id) => { const m = maps.get(id); return m ? `${store.projectId}|${m.id}|` : null; } },
  };
}

/** (D1185) The maps further out as they are now: each with its own look, at History's date, its stars with those who hold them. */
export function outwardMaps(sizes: Sizes): OutMap[] {
  const now = systemNow(sizes), w = store.world, e = store.engine, t = store.time;
  if (!now || !w) return [];
  const at = `${last.at}|${t.day}|${t.ms}`;
  if (held.at !== at) held = { at, of: now.outward.maps.map((m) => (e ? { holdings: holdingsAt(w, e, m.map.id, t), lanes: lanesFor(w, e, m.map.id, t), wars: warsAmong(w, e, t) } : {})) };
  return now.outward.maps.map((m, i) => ({ settings: store.seenSpace(m.map)!, time: t, here: m.here, body: m.body, at: m.level.at, R: m.level.R, held: held.of[i] }));
}
let held: { at: string; of: OutMap['held'][] } = { at: '', of: [] };

/** The rows of the list one after the other, moons after their planet. */
export const eachRow = (rows: readonly Row[]): Row[] => rows.flatMap((r) => [r, ...r.moons]);
/** A body's row in it. */
export const rowOf = (rows: readonly Row[], id: number | null): Row | null => eachRow(rows).find((r) => r.id === id) ?? null;
/** (D1187) Whether a map of the project is of the real Earth: its pictures are the globe's own, there from the start. */
export const earthMap = (map: string | null): boolean => !!map && isEarthMap(store.world?.get('map_space', map));
/** The map of a body's planet that the globe wears (null: none). */
export const wornMap = (s: Pick<SystemNow, 'rows'>, id: number | null): string | null => { const r = rowOf(s.rows, id); return r?.worn ? r.map : null; };
/** Where the globe of a system's own map opens: at the world looked at there last, else as `opensOn` says, else outside. */
export const opensAt = (s: SystemNow, was: number | undefined): number => (was !== undefined && was <= OUTSIDE && s.rows.length ? OUTSIDE : opensOn(s.rows, was ?? null) ?? OUTSIDE);

/** The systems' worlds looked at last, by the system's map, as kept on this computer: made valid, the newest of them. */
export function cleanPlaces(raw: unknown): Record<string, number> {
  return Object.fromEntries(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).filter((e): e is [string, number] => Number.isSafeInteger(e[1])).slice(-100));
}

// ---------------------------------------------------------------- the worlds' faces
/** The faces known this time, by the state of the map each is of. */
const faces = new Map<string, Face>();
/** What a map's face goes by: all that its planet is made from (its own settings but for its look, its size, the version of what is kept). */
function faceKey(map: MapSpaceRow): string {
  let h = 0x811c9dc5, g = 0;
  const s = `${map.radius_m}|${settingsButLook(map)}`;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); g = (Math.imul(g, 31) + s.charCodeAt(i)) | 0; }
  return `v1|${map.id}|${(h >>> 0).toString(36)}${(g >>> 0).toString(36)}`;
}

/** The faces that are known of a system's worlds given to the globe; those kept on this computer are read, and given as they come. */
export function giveFaces(v: GlobeView, s: SystemNow): void {
  for (const r of eachRow(s.rows)) {
    const map = r.worn ? store.world!.get('map_space', r.map!) : undefined, key = map && faceKey(map);
    if (!key || v.hasFace(r.id)) continue;
    const have = faces.get(key);
    if (have) { v.setFace(r.id, have); continue; }
    if (asked.has(key)) continue;
    asked.add(key);
    // (D1187: the real Earth's comes with the app.)
    void (isEarthMap(map) ? earthFace() : keptFace(key)).then((f) => { if (f) { faces.set(key, f); giveIt(v, r.map!, key, f); } });
  }
}
/** (D1187) The real Earth's face, its clouds over it (docs/research/globe/overhaul/kit/system/earth-face.py made it): read once. (D1207) `sea`: with its sea known apart, for a look that colours it. */
const earths = new Map<boolean, Promise<Face | null>>();
const earthFace = (sea = false): Promise<Face | null> => earths.get(sea) ?? earths.set(sea, (async () => {
  const read = async (name: string, as?: ImageBitmapOptions) => {
    const img = await createImageBitmap(await (await fetch(`data/globe/${name}`)).blob(), as), c = new OffscreenCanvas(img.width, img.height).getContext('2d', { willReadFrequently: true })!;
    c.drawImage(img, 0, 0);
    return c.getImageData(0, 0, img.width, img.height);
  };
  try { return { ...await faceSoon(await read('earth-face.webp'), 6, sea ? await read('earth-water-4k.png', { resizeWidth: 2 * FACE_W, resizeHeight: 2 * FACE_H, resizeQuality: 'high' }) : undefined), clouded: true }; } catch (e) { console.error(e); return null; }
})()).get(sea)!;
/** The faces asked for of this computer's store (each once a visit). */
const asked = new Set<string>();
function giveIt(v: GlobeView, map: string, key: string, f: Face): void {
  const now = last.now, row = now && eachRow(now.rows).find((r) => r.worn && r.map === map), space = store.world?.get('map_space', map);
  if (row && space && faceKey(space) === key) v.setFace(row.id, f);
}
/** The face of a world whose pictures were just made: a little at a time, given to the globe, and kept. */
export async function faceMade(v: GlobeView, map: string, p: InventedPictures): Promise<void> {
  const space = store.world?.get('map_space', map);
  if (!space) return;
  const key = faceKey(space), f = await faceSoon(p.colour, 6, p.water);
  faces.set(key, f);
  giveIt(v, map, key, f);
  await keepFace(key, f);
}

let making = false;
/**
 * The next world whose face no one knows has it made, while the globe stands still (`free`): its pictures are made, as when it is
 * flown to, and only its face is kept. Quick planets alone: a simulated one takes minutes, and is seen as it is once it was
 * opened. True while there is more to do.
 */
export async function makeAFace(v: GlobeView, s: SystemNow, free: () => boolean): Promise<boolean> {
  if (making) return true;
  // (D1200: or whose face was kept before its sea was known apart, where its look colours sea or land.)
  const wants = (r: Row) => !v.hasFace(r.id) || (!v.hasFace(r.id, true) && dyes(dressOfRow(s.on.id, r)!.look));
  const next = eachRow(s.rows).find((r) => r.worn && wants(r) && !none.has(r.map!) && (earthMap(r.map) ? v.hasFace(r.id) : !!planetOf(store.world!.get('map_space', r.map!)!)));
  if (!next) return false;
  making = true;
  try {
    const map = next.map!, from = performance.now();
    if (earthMap(map)) { const key = faceKey(store.world!.get('map_space', map)!), f = await earthFace(true); if (f) { faces.set(key, f); giveIt(v, map, key, f); } if (!f || !v.hasFace(next.id, true)) none.add(map); return true; }
    let now = inventedNow(map);
    for (; !now.ready && !now.problem && free() && performance.now() - from < 60000; now = inventedNow(map)) await new Promise((r) => setTimeout(r, 120));
    if (now.ready && free()) await faceMade(v, map, await now.make());
    else if (!now.ready && (now.problem || performance.now() - from >= 60000)) none.add(map);
  } catch (e) { console.error(e); none.add(next.map!); } finally { making = false; }
  return true;
}
/** The maps whose faces could not be made. */
const none = new Set<string>();

// Kept on this computer, each as a picture without loss, with its mean light.
const DB = 'mapmaker-faces', STORE = 'faces', KEPT = 200;
function db(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
async function keptFace(key: string): Promise<Face | null> {
  const d = await db();
  if (!d) return null;
  const got = await new Promise<{ png?: Blob; mean?: Face['mean']; sea?: Blob } | null>((resolve) => {
    try { const r = d.transaction(STORE, 'readonly').objectStore(STORE).get(key); r.onsuccess = () => resolve(r.result ?? null); r.onerror = () => resolve(null); } catch { resolve(null); }
  });
  d.close();
  if (!(got?.png instanceof Blob) || !Array.isArray(got.mean) || got.mean.length !== 3 || !got.mean.every(Number.isFinite)) return null;
  try {
    const read = async (png: Blob) => {
      const bmp = await createImageBitmap(png, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), cv = new OffscreenCanvas(bmp.width, bmp.height), ctx = cv.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(bmp, 0, 0);
      return ctx.getImageData(0, 0, bmp.width, bmp.height);
    };
    const p = await read(got.png), sea = got.sea instanceof Blob ? (await read(got.sea)).data.filter((_, i) => i % 4 === 0) : undefined;
    return { width: p.width, height: p.height, data: p.data, mean: got.mean, ...(sea?.length === p.width * p.height ? { sea } : {}) };
  } catch { return null; }
}
async function keepFace(key: string, f: Face): Promise<void> {
  const write = (data: Uint8ClampedArray<ArrayBuffer>) => { const cv = new OffscreenCanvas(f.width, f.height); cv.getContext('2d')!.putImageData(new ImageData(data, f.width, f.height), 0, 0); return cv.convertToBlob({ type: 'image/png' }); };
  const png = await write(f.data), sea = f.sea && await write(Uint8ClampedArray.from({ length: 4 * f.sea.length }, (_, i) => (i % 4 === 3 ? 255 : f.sea![i >> 2]))), d = await db();
  if (!d) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = d.transaction(STORE, 'readwrite'), s = tx.objectStore(STORE), map = key.split('|').slice(0, 2).join('|'), keys = s.getAllKeys();
      // (The same map's older faces go, and the store never grows without end.)
      keys.onsuccess = () => { const all = keys.result as string[], old = all.filter((k) => k !== key && k.startsWith(`${map}|`)), rest = all.filter((k) => k !== key && !old.includes(k)); for (const k of [...old, ...rest.slice(0, Math.max(0, rest.length - KEPT))]) s.delete(k); s.put({ png, mean: f.mean, ...(sea ? { sea } : {}) }, key); };
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    } catch { resolve(); }
  });
  d.close();
}
