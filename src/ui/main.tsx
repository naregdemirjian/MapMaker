import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { store } from './store.ts';
import { gregorian } from '../core-time/index.ts';
import { lonLatToVec } from '../geo-kernel/vec.ts';
import { makeView, screenToLonLat, lonLatToScreen } from '../render-engine/camera.ts';
import { cameraAt, timeAt } from '../presentation/sequence.ts';
import { currentShot, frameRect } from './components/MapView.tsx';
import { territoryAt } from '../star-borders/scene.ts';
import { starScene } from '../world-model/stars.ts';
import { starMapSettings } from '../world-model/star-map.ts';
import { shownStars, starPoint } from '../render-engine/stars.ts';
import { stripLayout } from './star/side-strip.ts';

// A small read-only window into the live state, used by the automated interface tests.
// It changes nothing; everything the tests do to the project goes through the interface itself.
(window as unknown as { __mapmaker: unknown }).__mapmaker = {
  store,
  /** Who owns the place at (lon, lat) on the date written in `date`, on the layer being drawn on. */
  ownerAt(lon: number, lat: number, date: string) {
    const s = store;
    const t = gregorian.parse(date)?.instant;
    if (!s.engine || !t) return undefined;
    const id = s.engine.valueAtPoint(s.spaceId, s.layerId, lonLatToVec(lon, lat), t);
    return id ? s.world!.get('entity', id)?.name ?? id : null;
  },
  /** On a star map: who holds, occupies and disputes the star of that name on a date, and whose sphere it is in (names). */
  claimOf(starName: string, date: string) {
    const s = store;
    const t = gregorian.parse(date)?.instant;
    const star = s.world ? starScene(s.world, s.spaceId).stars.find((x) => x.name === starName) : null;
    if (!s.engine || !t || !star) return undefined;
    const c = s.engine.claimOf(s.layerId, star.id, t);
    const name = (id: string | null) => (id ? s.world!.get('entity', id)?.name ?? id : null);
    return { owner: name(c.owner), occupier: name(c.occupier), rival: name(c.rival), sphere: name(c.sphere) };
  },
  /** On a star map: whose generated territory the place (x, y light-years on the map's plane) is in on a date (undefined: borders are off). */
  territoryAt(x: number, y: number, date: string) {
    const s = store;
    const t = gregorian.parse(date)?.instant;
    if (!s.world || !s.engine || !t) return undefined;
    const id = territoryAt(s.world, s.engine, s.spaceId, s.layerId, x, y, t);
    return id ? s.world.get('entity', id)?.name ?? id : id;
  },
  /** The map position under a point of the page, in world-building mode. */
  pageToLonLat(pageX: number, pageY: number) {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return screenToLonLat(makeView(store.camera, r.width, r.height), pageX - r.left, pageY - r.top);
  },
  /** The point of the page where a map position is drawn, in world-building mode. */
  lonLatToPage(lon: number, lat: number) {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const p = lonLatToScreen(makeView(store.camera, r.width, r.height), lon, lat);
    return p ? [p[0] + r.left, p[1] + r.top] : null;
  },
  /** Where a map position is on the page in the preview of the current shot (Shots mode), framed as the shot is. */
  shotLonLatToPage(lon: number, lat: number) {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    const shot = currentShot();
    if (!c || !shot) return null;
    const r = c.getBoundingClientRect(), f = frameRect(shot, r.width, r.height);
    const p = lonLatToScreen(makeView(store.presentCamera ?? cameraAt(shot, store.shotFrame), f.w, f.h), lon, lat);
    return p ? [p[0] + f.x + r.left, p[1] + f.y + r.top] : null;
  },
  /** Where the star of that name is drawn on the page: its place on the map, or over or under it on a tilted map. */
  starToPage(starName: string) {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    const star = store.world ? starScene(store.world, store.spaceId).stars.find((x) => x.name === starName) : null;
    if (!c || !star) return null;
    const r = c.getBoundingClientRect();
    const p = starPoint(makeView(store.camera, r.width, r.height), star);
    return p ? [p[0] + r.left, p[1] + r.top] : null;
  },
  /** Where each star is drawn in the side strip under a star map, on the page (empty when the strip is not shown). */
  sideStripDots() {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    const strip = document.querySelector('[data-testid=side-strip-canvas]') as HTMLCanvasElement | null;
    const cfg = starMapSettings(store.world?.get('map_space', store.spaceId));
    if (!c || !strip || !cfg || !store.world) return [];
    const r = c.getBoundingClientRect(), sr = strip.getBoundingClientRect();
    const stars = shownStars(starScene(store.world, store.spaceId), cfg, store.starMode === 'stars' && store.showHiddenStars);
    return stripLayout(makeView(store.camera, r.width, r.height), sr.width, sr.height, stars, cfg).dots.map((d) => ({ name: d.s.name, x: d.x + sr.left, y: d.y + sr.top }));
  },
  /** The historical instant shown by a frame of the current shot. */
  shotInstantAt(frame: number) {
    const shot = currentShot();
    return shot ? timeAt(shot, frame) : null;
  },
  /** The current world-building camera framed for an output of the given size (for benchmarks). */
  viewFor(width: number, height: number) {
    return makeView(store.camera, width, height);
  },
  /** Where a map position lands in an exported frame of the current shot (scale 1 = full size). */
  exportPixel(lon: number, lat: number, frame: number, scale: number) {
    const shot = currentShot();
    if (!shot) return null;
    const w = Math.max(16, Math.round(shot.width * scale)), h = Math.max(16, Math.round(shot.height * scale));
    return lonLatToScreen(makeView(cameraAt(shot, frame), w, h), lon, lat);
  },
  /** Where the star of that name is drawn in an exported frame of the current shot, and the tilt of that frame. */
  exportStarPixel(starName: string, frame: number, scale: number) {
    const shot = currentShot();
    const star = store.world ? starScene(store.world, store.spaceId).stars.find((x) => x.name === starName) : null;
    if (!shot || !star) return null;
    const w = Math.max(16, Math.round(shot.width * scale)), h = Math.max(16, Math.round(shot.height * scale));
    const view = makeView(cameraAt(shot, frame), w, h), p = starPoint(view, star);
    return p ? { x: p[0], y: p[1], tilt: view.tilt } : null;
  },
};

createRoot(document.getElementById('root')!).render(<App />);
