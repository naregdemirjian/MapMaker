// (D643) Maps inside maps, from Properties: a linked flat map shown where it sits on the wider map, placed there where
// it has no spot yet (at the middle of the wider map's view), turned by a number, put back at its city.
import { store } from './store.ts';
import { makeView, metresPerPixel, type Camera } from '../render-engine/camera.ts';
import { linkOf, mapSort } from '../domain/links.ts';
import { lonLatOfPlan, planOf, radiusOf } from '../domain/flat.ts';
import { placeOf, placeMap, atFor, toWider, turnedAbout, type Placed } from '../domain/map-place.ts';

/** Where a linked flat map sits now (as the map is drawn at the date viewed). */
export const placeNow = (closerId: string): Placed | null => (store.world ? placeOf(store.world, store.world.get('map_space', closerId), store.engine, store.time) : null);

/** A camera on the wider map with the flat map's middle in the middle, the frame about a third of the view across. */
function cameraOnPlace(p: Placed, cam: Camera): Camera {
  const c = p.at ? toWider(p, p.at[0], p.at[1]) : p.c, [lon, lat] = p.flatOn ? lonLatOfPlan(c[0], c[1], p.R) : c;
  const [W, H] = store.mapSize, at0 = { ...cam, lon, lat, zoom: 0, rotation: cam.rotation ?? 0 };
  const mpp0 = metresPerPixel(makeView(at0, W, H), p.R / 1000), want = (3 * Math.max(p.w, p.h)) / Math.max(100, Math.min(W, H));
  const zoom = Number.isFinite(mpp0) && mpp0 > 0 ? Math.log2(mpp0 / want) : cam.zoom;
  return { ...at0, zoom: Math.max(-1, Math.min(22, zoom)) };
}

/** Open the wider map at the flat map's frame (with the way back down). */
export function showPlaceOf(closerId: string): void {
  const s = store, w = s.world, sp = w?.get('map_space', closerId), l = w && sp ? linkOf(w, sp) : null;
  if (!w || !sp || !l) return;
  const p = placeNow(closerId);
  s.openMap(l.on.id);
  s.set({ linkBack: { to: l.on.id, from: closerId, name: sp.name } });
  s.leaveGlobe();
  if (p) s.setCamera(cameraOnPlace(p, s.camera));
}

/** Place a flat map that has no spot on its wider map: at the middle of that map's view, opened. */
export function placeAtViewOf(closerId: string): void {
  const s = store, w = s.world, sp = w?.get('map_space', closerId), l = w && sp ? linkOf(w, sp) : null;
  if (!w || !sp || !l) return;
  if (s.spaceId !== l.on.id) { s.openMap(l.on.id); s.set({ linkBack: { to: l.on.id, from: closerId, name: sp.name } }); s.leaveGlobe(); }
  const cam = s.camera, flatOn = mapSort(l.on) === 'flat';
  const at = flatOn ? (() => { const [x, y] = planOf(cam.lon, cam.lat, radiusOf(l.on)); return { x, y, turn: 0 }; })() : { lon: cam.lon, lat: cam.lat, turn: 0 };
  if (!s.execute((wd) => placeMap(wd, sp.id, atFor({ flatOn, c: 'x' in at ? [at.x, at.y] : [at.lon, at.lat], turn: 0 }), `Place "${sp.name}" on "${l.on.name}"`))) return;
  const p = placeNow(closerId);
  if (p) s.setCamera(cameraOnPlace(p, s.camera));
  s.result(`“${sp.name}” is placed in the middle of ${l.on.name}. With Select, drag its frame to move it and its round handle to turn it.`, { label: 'Undo', run: () => s.undo() });
}

/** Turn a placed flat map to so many degrees (clockwise), where it is. */
export function turnPlaceTo(closerId: string, turn: number): void {
  const p = placeNow(closerId), sp = store.world?.get('map_space', closerId);
  if (!p || !sp || !Number.isFinite(turn)) return;
  store.execute((wd) => placeMap(wd, closerId, atFor(turnedAbout(p, turn)), `Turn "${sp.name}" to ${Math.round(turn)}°`));
}
