// (D611) First: the kept settings put in place from the desktop app's file before anything reads them.
import { linkMap, linkMapToNew } from '../domain/links.ts';
import { placeMap, placeOf } from '../domain/map-place.ts';
import './kept-settings.ts';
import { makeRegionMap } from './region-maps.ts';
import { createRoot } from 'react-dom/client';
import { moveableWindows } from './window-drag.ts';
import { setGalaxyGL } from '../space/galaxy-gl.ts';
import { forgetBakedGalaxies, galaxyBakeState, galaxyImageNow, MILKY_WAY_FACE } from '../space/galaxy-pictures.ts';
import { mapMoves } from '../space/galaxy-map-view.ts';
import { galaxyVolume, setGalaxyVolume, setDesignDraft, loseCardForTest, shotOf, faceShot } from '../space/galaxy-volume.ts';
import { runGalaxyCardTest } from '../space/galaxy-card-test.ts';
import { galaxyLens, type Look6On, newMilkyWay, setLook6 } from '../space/galaxy6-view-on.ts';
import { layersMade } from '../space/galaxy-map-source.ts';
import { DEFAULT_GALAXY, galaxyModel, galaxyCached, type GalaxySettings } from '../space/galaxy.ts';
import { DEFAULT_APPEARANCE, appearanceOf } from '../space/galaxy-look.ts';
import { makeSpaceView, spaceCamera } from '../space/space-view.ts';
import type { Camera } from '../render-engine/camera.ts';
import { galaxyRenderJob, renderGalaxy, lastGalaxyRender } from './galaxy-render-job.ts';
import { finalTiny } from '../presentation/galaxy-tiles.ts';
import { lastMeter } from '../space/galaxy-content.ts';
import { spaceSettingsOf as galaxySettingsOf } from '../world-model/world-settings.ts';
import { App } from './App.tsx';
import { installNumberScrub } from './number-scrub.ts';
import { installKeepTyped } from './keep-typed.ts';
import { applyUiSize } from './ui-size.ts';
import { windowClosing, WINDOW_ID } from './api.ts';
import { store } from './store.ts';
import { playTransitions } from './border-play.ts';
import { setBorderMoves, oldWorkOf, switchMapOver } from '../domain/border-switches.ts';
import { filmNow, movingFilm } from '../presentation/film-moves.ts';
import { guardWindow, jobsNow, resetJobs } from './jobs.ts';
import { watchHeights } from './components/PrepareHeights.tsx';
import { watchThumbnails, takeThumbnail } from './thumbnail.ts';
import { gregorian, compare } from '../core-time/index.ts';
import { activeSources } from '../domain/fields.ts';
import { lonLatToVec } from '../geo-kernel/vec.ts';
import { makeView, screenToLonLat, lonLatToScreen } from '../render-engine/camera.ts';
import { cameraAt, timeAt, defaultShot, newTextBox } from '../presentation/sequence.ts';
import { currentShot, frameRect, shotOverlayRects, shownMapView, shapeNow, SIDE_GAP } from './components/MapView.tsx';
import { shownSpace } from './components/SpaceView.tsx';
import * as commands from '../domain/commands.ts';
import * as flatCmd from '../domain/flat.ts';
import * as flatGround from '../domain/flat-ground.ts';
import * as flatThings from '../domain/flat-things.ts';
import { runExport, renderFrame, transitionOptions, terrainFor, detailForFrame, PASS_DEFS } from '../presentation/export-driver.ts';
import { PAPERS, posterPlan, makePoster, drawPosterPreview, piecesOf } from '../presentation/poster.ts';
import { setTinyFilms } from '../presentation/galaxy-film.ts';
import { watchGalaxyFilm, galaxyFilmWatched, galaxyFilmState } from './galaxy-film-job.ts';
import { galaxyPosterPlan, makeGalaxyPoster, planShot, setTinyFinals, drawGalaxyPosterPreview } from '../presentation/galaxy-poster.ts';
import { galaxyPicturesDrawn } from '../presentation/galaxy-frames.ts';
import { svgFrame } from '../presentation/svg-frame.ts';
import { decodeCountries, COUNTRY_GROUP_COLORS } from '../domain/countries.ts';
import { MapRenderer, EXPORT_QUALITY } from '../render-engine/map-renderer.ts';
import { labelStats } from '../render-engine/label-place.ts';
import { Engine } from '../temporal-engine/engine.ts';
import { chooseScale } from '../render-engine/basemap.ts';
import { heightAt } from '../terrain/grid.ts';
import { sculpted } from '../terrain/sculpt-cache.ts';
import { planetBench } from './planet-engine.ts';
import { setReliefQuick, keptRelief, lastReliefDetail, reliefKeysKept } from './planet-relief.ts';
import { lastCloseUp } from './planet-closeups.ts';
import * as dock from './shell/dock.ts';
import { defaultDock, historyD674, type Page } from './shell/studios.ts';

/** The lists, in the order the one column of all of them had before they were panels of their own (D199, D234). */
const LISTS = ['maps', 'layers', 'countries', 'places', 'areas', 'story'];
const withAllLists = (n: dock.DockNode): dock.DockNode => n.kind === 'stack'
  ? (n.panels.some((p) => LISTS.includes(p)) ? dock.split('col', LISTS.map((p) => dock.stack([p])), n.size)
    // (In History, the timeline in place of the time bar, D244, as the steps written before it expect.)
    : n.panels.includes('timebar') ? dock.stack(['timeline'], 190) : n)
  // (A column of lists alone, as Map Studio's Maps over Layers (D530), becomes the one column of them all.)
  : n.children.every((c) => c.kind === 'stack' && c.panels.every((p) => LISTS.includes(p))) ? dock.split('col', LISTS.map((p) => dock.stack([p])), n.size)
  // (In the Timeline studio, the small map its fixed height of before D553 over its panels and all the lists, which
  // would not fit under half the column.)
  : n.dir === 'col' && n.children.some((c) => c.kind === 'stack' && c.panels.includes(dock.VIEWER)) && n.children.some((c) => c.kind === 'stack' && c.panels.includes('story'))
    ? { ...n, children: n.children.map((c) => (c.kind === 'stack' && c.panels.includes(dock.VIEWER) ? { ...c, size: 260 } : withAllLists(c))) }
  : { ...n, children: n.children.map(withAllLists) };

/** The working map's view as it is shown (it may hold a meridian while the map moves), or the camera's own for that size. */
function shown(width: number, height: number) {
  // (Two timelines or dates side by side, D150: the map is the left half; the other side shows the same place.)
  if (store.compare.on && store.compare.side && store.mode === 'world') width = Math.max(25, Math.floor((width - SIDE_GAP) / 2));
  const v = shownMapView();
  return v && !v.preview && v.view.width === width && v.view.height === height ? v.view : makeView(store.camera, width, height);
}
import { currentShot as starCurrentShot, frameRect as starFrameRect } from './star/StarMapView.tsx';
import { territoryAt } from '../star-borders/scene.ts';
import { starScene } from '../world-model/stars.ts';
import { spaceMeter, loseSpaceCard, setSpaceCard } from '../render-engine/star-space.ts';
import { outMeter } from '../render-engine/star-space-out.ts';
import { starMapSettings } from '../world-model/star-map.ts';
import { shownStars, starPoint } from '../render-engine/stars.ts';
import { stripLayout } from './star/side-strip.ts';
import { uiFont } from './ui-font.ts';

/** A picture's pixels (red, green, blue), for the tests. */
function rgbOf(c: OffscreenCanvas, w: number, h: number): number[] {
  const o = new OffscreenCanvas(w, h), ctx = o.getContext('2d')!;
  ctx.drawImage(c, 0, 0);
  const px = ctx.getImageData(0, 0, w, h).data, rgb: number[] = new Array(w * h * 3);
  for (let i = 0; i < w * h; i++) { rgb[i * 3] = px[i * 4]; rgb[i * 3 + 1] = px[i * 4 + 1]; rgb[i * 3 + 2] = px[i * 4 + 2]; }
  return rgb;
}

/** (D909) The final picture begun in the background by the tests. */
let finalRun: Promise<{ seconds: number; rgba: string }> | null = null;

// A small read-only window into the live state, used by the automated interface tests.
// It changes nothing; everything the tests do to the project goes through the interface itself.
(window as unknown as { __mapmaker: unknown }).__mapmaker = {
  // (Galaxy pictures, D193: for the tests, drawing without the graphics card, and forgetting what was baked.)
  setGalaxyGL, forgetBakedGalaxies,
  // (The galaxy in three dimensions, D434: for the tests, drawing without it; how it stands; the render being made.)
  setGalaxyVolume,
  /** (D3011) Look 6 of the galaxies on or off, for the tests ('tiny': small galaxies, made in seconds); the map drawn again. */
  setLook6(v: Look6On, quick?: number) { setLook6(v, quick); store.set({}); },
  look6State() { return galaxyVolume()?.look6State ?? null; },
  /** (D3041) The layers of a galaxy's 2D map out of the finished galaxy (none given: the default Milky Way's), for the tests and for the pictures that come with the software (docs/research/galaxy-map-2d/kit/layers.mjs). */
  galaxyMapLayers(g: GalaxySettings = { ...DEFAULT_GALAXY, ...newMilkyWay() }) { return layersMade(g); },
  /** (D502) The long jobs under way and the notes they left, for the tests. */
  jobs() { const j = jobsNow(); return { running: j.running.map((x) => ({ kind: x.kind, key: x.key, name: x.name, share: x.share, step: x.step ?? null })), notes: j.notes.map((n) => ({ kind: n.kind, text: n.text, how: n.how })), question: j.question?.text ?? null }; },
  resetJobs,
  /** The Galaxy Studio's draft for the tests (D491): 'quick', 'low' (the 3D at low detail, as on a graphics card) or null (by the card). */
  setDesignDraft,
  /** (D3056) Whether the borders of a galaxy's 2D map are on their way from one date to another. */
  mapMoves() { return { ...mapMoves }; },
  galaxyVolume() { const v = galaxyVolume(); return v ? { ok: v.ok, meter: { ...lastMeter }, drawn: shownSpace()?.volume ?? null, picture: shownSpace()?.picture ?? false, finalBusy: v.finalBusy } : null; },
  /**
   * A galaxy drawn at once by the graphics card (its `still`, as exports draw it) in a view, `w` by `h`, with the default
   * look: its pixels (red, green, blue), for the fingerprints of today's galaxies (D489). Null where the card cannot.
   */
  galaxyStill(g: GalaxySettings, camera: Camera, w: number, h: number, samples = 24): number[] | null {
    const v = galaxyVolume();
    const c = v?.still(g, DEFAULT_APPEARANCE, makeSpaceView(camera, w, h, galaxyModel(g).radiusLy, false, galaxyLens(g)), 1, false, samples);
    return c ? rgbOf(c, w, h) : null;
  },
  /** (D3023) The same of the galaxy's small picture, waited for: a galaxy of the new look is made first. */
  async galaxySmall(g: GalaxySettings, camera: Camera, w: number, h: number): Promise<number[] | null> {
    const c = await galaxyVolume()?.thumbSoon(g, DEFAULT_APPEARANCE, makeSpaceView(camera, w, h, galaxyModel(g).radiusLy, false, galaxyLens(g)));
    return c ? rgbOf(c, w, h) : null;
  },
  /** (D900) The galaxy's part of the computer test (`quick`: small sizes), and the card lost on purpose, as a reset would. */
  galaxyCardTest(quick = false) { return runGalaxyCardTest({ quick }); },
  loseGalaxyCard: loseCardForTest,
  /** (D6005) Deep space on a star map: what its last frame cost (ms, the quality, its size), for a computer's speed; the card lost or left out on purpose. */
  starSpace() { return { ...spaceMeter, drawn: store.renderer.stars.lastDeepSpace }; },
  loseStarSpaceCard: loseSpaceCard, setStarSpaceCard: setSpaceCard,
  /** (D6016) Deep space in the pictures that leave the screen: what the last one cost, and whether it was made in one go or in tiles. */
  starSpaceOut() { return { ...outMeter }; },
  /** (D900) The slices' times as seen lately (ms, a frame's wait included), and whether the 3D is there now. */
  galaxySlices() { const v = galaxyVolume(); return v ? { ok: v.ok, times: [...v.sliceTimes], ends: [...v.sliceEnds] } : null; },
  /**
   * (D900) A small render made whole, then again with the card lost after its first tile and gone on with once it is
   * back (the tiles made kept): how many tiles each made, and how far the two pictures are apart (levels in 255).
   */
  async galaxyRenderResume(g: GalaxySettings, camera: Camera, w: number, h: number, samples = 4) {
    const shot = shotOf(makeSpaceView(camera, w, h, galaxyModel(g).radiusLy, false, galaxyLens(g)), 1), o = { samples, tile: 128, map: 2048, smallSamples: 4 };
    const pixels = (c: OffscreenCanvas) => c.getContext('2d')!.getImageData(0, 0, w, h).data;
    const whole = await galaxyVolume()!.render(g, DEFAULT_APPEARANCE, shot, o);
    const a = pixels(whole.canvas);
    const made = new Set<string>();
    let into: OffscreenCanvas | undefined, first = 0, second = 0, lostAt = '';
    try {
      await galaxyVolume()!.render(g, DEFAULT_APPEARANCE, shot, { ...o, onCanvas: (c) => { into = c; }, onTile: (x, y) => { made.add(`${x},${y}`); first++; if (first === 1) { lostAt = `${x},${y}`; loseCardForTest(); } } });
    } catch (e) { if ((e as Error).name !== 'CardLost') throw e; }
    let v = galaxyVolume();
    for (let i = 0; i < 60 && !v?.ok; i++) { await new Promise((r) => setTimeout(r, 250)); v = galaxyVolume(); }
    if (!v?.ok) return null;
    const again = await v.render(g, DEFAULT_APPEARANCE, shot, { ...o, done: made, into, onTile: () => { second++; } });
    const b = pixels(again.canvas);
    let most = 0, sum = 0;
    for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); most = Math.max(most, d); sum += d; }
    return { tiles: Math.ceil(w / 128) * Math.ceil(h / 128), first, second, lostAt, kept: again.canvas === into, most, mean: sum / a.length, exposure: [whole.exposure, again.exposure] };
  },
  /**
   * (D909) A galaxy's final picture drawn whole (one tile) and again in tiles of `tile` px: how far apart (levels in
   * 255: on average, at most, and on average within 3 px of the tiles' joins and away from them), the seconds each took,
   * and the tiled picture's pixels (red, green, blue) when `pixels`. The plan's measure "pieces match the whole".
   */
  async galaxyTilesAgainstWhole(g: GalaxySettings, camera: Camera, w: number, h: number, o: { samples?: number; tile?: number; map?: number; smallSamples?: number; pixels?: boolean } = {}) {
    const v = galaxyVolume();
    if (!v) return null;
    const shot = shotOf(makeSpaceView(camera, w, h, galaxyModel(g).radiusLy, false, galaxyLens(g)), 1), T = o.tile ?? 128;
    const base = { samples: o.samples ?? 8, map: o.map ?? 4096, smallSamples: o.smallSamples ?? 8 };
    const px = (c: OffscreenCanvas) => c.getContext('2d')!.getImageData(0, 0, w, h).data;
    let t0 = performance.now();
    const whole = px((await v.render(g, DEFAULT_APPEARANCE, shot, { ...base, tile: Math.max(w, h) })).canvas);
    const wholeS = (performance.now() - t0) / 1000;
    t0 = performance.now();
    const tiled = px((await v.render(g, DEFAULT_APPEARANCE, shot, { ...base, tile: T })).canvas);
    const tiledS = (performance.now() - t0) / 1000;
    let sum = 0, most = 0, nearSum = 0, near = 0, farSum = 0, far = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const d = (Math.abs(whole[i] - tiled[i]) + Math.abs(whole[i + 1] - tiled[i + 1]) + Math.abs(whole[i + 2] - tiled[i + 2])) / 3;
      sum += d; most = Math.max(most, Math.abs(whole[i] - tiled[i]), Math.abs(whole[i + 1] - tiled[i + 1]), Math.abs(whole[i + 2] - tiled[i + 2]));
      const dx = Math.min(x % T, T - 1 - (x % T)), dy = Math.min(y % T, T - 1 - (y % T));
      const atJoin = (x >= T - 3 && x < w - (w % T || T) + 3 && dx < 3) || (y >= T - 3 && y < h - (h % T || T) + 3 && dy < 3);
      if (atJoin) { nearSum += d; near++; } else { farSum += d; far++; }
    }
    const rgb = o.pixels ? Array.from({ length: w * h * 3 }, (_, k) => tiled[Math.floor(k / 3) * 4 + (k % 3)]) : null;
    const wholeRgb = o.pixels ? Array.from({ length: w * h * 3 }, (_, k) => whole[Math.floor(k / 3) * 4 + (k % 3)]) : null;
    return { mean: sum / (w * h), most, joins: near ? nearSum / near : 0, away: far ? farSum / far : 0, wholeS, tiledS, rgb, wholeRgb };
  },
  /** (D909) Final pictures with a few samples and small maps, for the tests (null: as asked). */
  setTinyFinals,
  /** (D922) Tiny films (their size and frames a second), frames of a film watched, and the film under way. */
  setTinyFilms, watchGalaxyFilm, galaxyFilmWatched, galaxyFilmState,
  /**
   * (D913) A sheet of galaxies drawn by the studio's small lane (`thumb`), `cols` a row, each `w` × `h` with its words
   * under it: a sheet of many. A PNG as a data URL; null without a graphics card.
   */
  async galaxySheet(gs: GalaxySettings[], words: string[], cols: number, w: number, h: number): Promise<string | null> {
    const v = galaxyVolume();
    if (!v) return null;
    const rows = Math.ceil(gs.length / cols), lh = 22, sheet = new OffscreenCanvas(cols * w, rows * (h + lh)), ctx = sheet.getContext('2d')!;
    ctx.fillStyle = '#111'; ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.font = uiFont(13); ctx.fillStyle = '#ddd'; ctx.textAlign = 'center';
    gs.forEach((g, i) => {
      const x = (i % cols) * w, y = Math.floor(i / cols) * (h + lh);
      const c = v.thumb(g, appearanceOf(g.appearance), makeSpaceView({ ...spaceCamera(), zoom: 0.35 }, w, h, galaxyModel(g).radiusLy, false, galaxyLens(g)));
      if (c) ctx.drawImage(c, x, y);
      ctx.fillText(words[i] ?? '', x + w / 2, y + h + 15, w - 8);
    });
    const blob = await sheet.convertToBlob({ type: 'image/png' });
    return await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); });
  },
  /** (D910) How many frames' galaxy pictures shots have drawn through the final path since the page opened. */
  galaxyPicturesDrawn,
  /**
   * (D909) A galaxy poster made through the final path (not the window): a size in pixels of a view of `screen`, as a PNG
   * or a zoomable picture, in pieces of `pieceSize`; then the same picture drawn by a render (tiles of 512, on a canvas):
   * the file, its size, how many pieces, the seconds, and the render's pixels (red, green, blue, as base64).
   */
  async galaxyPosterTest(g: GalaxySettings, camera: Camera, screen: [number, number], pixels: number, format: 'png' | 'tiles', o: { samples?: number; pieceSize?: number; smallSamples?: number; map?: number; compare?: boolean } = {}) {
    const projectId = store.projectId;
    if (!projectId || !galaxyVolume()) return null;
    const req = { spaceId: store.spaceId, camera, time: store.time, screen, paper: PAPERS[0], landscape: true, dpi: 300, pixels, format, name: 'Galaxy poster test' };
    const plan = galaxyPosterPlan(req, g, DEFAULT_APPEARANCE, o.samples ?? 2);
    const made = await makeGalaxyPoster({ projectId, plan, pieceSize: o.pieceSize, smallSamples: o.smallSamples ?? 4, map: o.map ?? 2048 });
    if (o.compare === false) return { file: made.file, bytes: made.bytes, pieces: made.pieces, seconds: made.seconds, width: plan.width, height: plan.height, rgb: '' };
    const r = await galaxyVolume()!.render(g, DEFAULT_APPEARANCE, planShot(plan), { samples: plan.samples, tile: 512, smallSamples: o.smallSamples ?? 4, map: o.map ?? 2048, over: false });
    const px = r.canvas.getContext('2d')!.getImageData(0, 0, plan.width, plan.height).data, rgb = new Uint8Array(plan.width * plan.height * 3);
    for (let i = 0; i < plan.width * plan.height; i++) { rgb[i * 3] = px[i * 4]; rgb[i * 3 + 1] = px[i * 4 + 1]; rgb[i * 3 + 2] = px[i * 4 + 2]; }
    let bin = '';
    for (let i = 0; i < rgb.length; i += 0x8000) bin += String.fromCharCode(...rgb.subarray(i, i + 0x8000));
    return { file: made.file, bytes: made.bytes, pieces: made.pieces, seconds: made.seconds, width: plan.width, height: plan.height, rgb: btoa(bin) };
  },
  /**
   * (D909) A piece of a galaxy poster on a paper (`rect`: x, y, w, h of the sheet's pixels), drawn through the final path
   * exactly as the whole poster would draw it there (its small copy, exposure and close maps the whole sheet's): its
   * pixels (red, green, blue, as base64), the sheet's size, the light-years a pixel spans, the seconds.
   */
  async galaxyPosterPiece(g: GalaxySettings, camera: Camera, screen: [number, number], paperId: string, landscape: boolean, dpi: number, rect: [number, number, number, number], samples: number) {
    const v = galaxyVolume();
    if (!v) return null;
    const req = { spaceId: store.spaceId, camera, time: store.time, screen, paper: PAPERS.find((p) => p.id === paperId)!, landscape, dpi, pixels: null, format: 'png' as const, name: 'piece' };
    const plan = galaxyPosterPlan(req, g, DEFAULT_APPEARANCE, samples), t0 = performance.now();
    const pass = await v.finalBegin(g, DEFAULT_APPEARANCE, planShot(plan), { samples });
    const [x, y, w, h] = rect, rgb = new Uint8Array(w * h * 3);
    try {
      for (let ty = Math.floor(y / 512) * 512; ty < y + h; ty += 512) for (let tx = Math.floor(x / 512) * 512; tx < x + w; tx += 512) {
        const x0 = Math.max(x, tx), y0 = Math.max(y, ty), x1 = Math.min(x + w, tx + 512), y1 = Math.min(y + h, ty + 512);
        const px = await v.finalTile(pass, x0, y0, x1 - x0, y1 - y0);
        for (let r = 0; r < y1 - y0; r++) for (let c = 0; c < x1 - x0; c++) { const i = (r * (x1 - x0) + c) * 4, o = ((y0 - y + r) * w + x0 - x + c) * 3; rgb[o] = px[i]; rgb[o + 1] = px[i + 1]; rgb[o + 2] = px[i + 2]; }
      }
    } finally { v.finalEnd(pass); }
    let bin = '';
    for (let i = 0; i < rgb.length; i += 0x8000) bin += String.fromCharCode(...rgb.subarray(i, i + 0x8000));
    return { width: plan.width, height: plan.height, lyPerPixel: plan.lyPerPixel, closeTexel: pass.closeTexel, exposure: pass.exposure, seconds: (performance.now() - t0) / 1000, rgb: btoa(bin) };
  },
  /** (D909) A galaxy poster's sheet drawn small and at once (the window's small picture): its pixels (red, green, blue, as base64). */
  galaxyPosterSheet(g: GalaxySettings, camera: Camera, screen: [number, number], paperId: string, landscape: boolean, dpi: number, width: number) {
    const req = { spaceId: store.spaceId, camera, time: store.time, screen, paper: PAPERS.find((p) => p.id === paperId)!, landscape, dpi, pixels: null, format: 'png' as const, name: 'sheet' };
    const plan = galaxyPosterPlan(req, g, DEFAULT_APPEARANCE, 1), c = new OffscreenCanvas(1, 1);
    if (!drawGalaxyPosterPreview(c, plan, width)) return null;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, rgb = new Uint8Array(c.width * c.height * 3);
    for (let i = 0; i < c.width * c.height; i++) { rgb[i * 3] = d[i * 4]; rgb[i * 3 + 1] = d[i * 4 + 1]; rgb[i * 3 + 2] = d[i * 4 + 2]; }
    let bin = '';
    for (let i = 0; i < rgb.length; i += 0x8000) bin += String.fromCharCode(...rgb.subarray(i, i + 0x8000));
    return { width: c.width, height: c.height, rgb: btoa(bin) };
  },
  /** (D909) A zoomable picture's tile (its bytes as base64) decoded by the browser: its pixels (red, green, blue, as base64), its size. */
  async decodeTile(b64: string) {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes]));
    const c = new OffscreenCanvas(bmp.width, bmp.height), ctx = c.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data, rgb = new Uint8Array(bmp.width * bmp.height * 3);
    for (let i = 0; i < bmp.width * bmp.height; i++) { rgb[i * 3] = d[i * 4]; rgb[i * 3 + 1] = d[i * 4 + 1]; rgb[i * 3 + 2] = d[i * 4 + 2]; }
    let bin = '';
    for (let i = 0; i < rgb.length; i += 0x8000) bin += String.fromCharCode(...rgb.subarray(i, i + 0x8000));
    return { width: bmp.width, height: bmp.height, rgb: btoa(bin) };
  },
  /**
   * (D909) A final picture begun in the background (a render of a galaxy, `w` by `h`, through the final path), for the
   * test of the studio and a big picture sharing the card; `galaxyFinalDone` waits for it: its seconds, its pixels (base64).
   */
  galaxyFinalStart(g: GalaxySettings, camera: Camera, w: number, h: number, samples = 4) {
    const v = galaxyVolume();
    if (!v) return false;
    const t0 = performance.now();
    finalRun = v.render(g, DEFAULT_APPEARANCE, shotOf(makeSpaceView(camera, w, h, galaxyModel(g).radiusLy, false, galaxyLens(g)), 1), { samples, tile: 128, map: 2048, smallSamples: 4 }).then((r) => {
      const px = r.canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
      let bin = '';
      for (let i = 0; i < px.length; i += 0x8000) bin += String.fromCharCode(...px.subarray(i, i + 0x8000));
      return { seconds: (performance.now() - t0) / 1000, rgba: btoa(bin) };
    });
    return true;
  },
  galaxyFinalDone() { return finalRun; },
  galaxyFinalBusy() { return !!galaxyVolume()?.finalBusy; },
  /** (D909) The time the studio's quick picture has taken while final pictures were made (ms). */
  galaxyHeldSpent() { return galaxyVolume()?.heldSpent ?? 0; },
  /**
   * (D901) A galaxy's face-on picture (as kept at Use or Apply, `size` px) beside the 3D's from the same place (straight
   * down, `samples` a pixel, without the far galaxies): both pixels (red, green, blue), and the face's time (ms).
   */
  async galaxyFaceCheck(g: GalaxySettings, size: number, samples = 16) {
    const v = galaxyVolume();
    if (!v) return null;
    const look = { ...DEFAULT_APPEARANCE };
    const t0 = performance.now(), f = v.face(g, look, size), ms = performance.now() - t0;
    if (!f) return null;
    const sharp = await v.render(g, look, faceShot(size, f.extent), { samples, map: 2048, tile: 256, background: false, smallSamples: 8 });
    const rgb = (c: OffscreenCanvas) => { const px = c.getContext('2d')!.getImageData(0, 0, size, size).data, out: number[] = new Array(size * size * 3); for (let i = 0; i < size * size; i++) { out[i * 3] = px[i * 4]; out[i * 3 + 1] = px[i * 4 + 1]; out[i * 3 + 2] = px[i * 4 + 2]; } return out; };
    return { face: rgb(f.canvas), sharp: rgb(sharp.canvas), extent: f.extent, ms };
  },
  /** (D3015) The default Milky Way from straight above, its light as its opacity, `size` px: of it the picture that comes with the software is made (docs/research/galaxy-look/b4/README.md). A PNG, as a data address. */
  async milkyWayFromAbove(size: number) {
    const r = await galaxyVolume()!.render({ ...DEFAULT_GALAXY, ...newMilkyWay() }, DEFAULT_APPEARANCE, faceShot(size, MILKY_WAY_FACE.extent), { samples: 48, alpha: true }), b = await r.canvas.convertToBlob({ type: 'image/png' });
    return new Promise<string>((done) => { const f = new FileReader(); f.onload = () => done(f.result as string); f.readAsDataURL(b); });
  },
  /** (D901) The galaxy map shown: its record (v, design) as kept, and the arms' names its scene draws. */
  galaxyRecord() {
    const sp = store.world?.get('map_space', store.spaceId) ?? null, g = galaxySettingsOf(sp)?.galaxy;
    return g ? { kept: JSON.parse(sp!.settings).space.galaxy, arms: galaxyCached(g).arms.map((a) => a.name) } : null;
  },
  /** The same view as `galaxyStill`, drawn as the Galaxy Studio's quick picture (D491): its pixels (red, green, blue). */
  galaxyQuick(g: GalaxySettings, camera: Camera, w: number, h: number): number[] | null {
    const v = galaxyVolume();
    const c = v?.quick(g, DEFAULT_APPEARANCE, makeSpaceView(camera, w, h, galaxyModel(g).radiusLy, false, galaxyLens(g)), 1);
    if (!c) return null;
    const o = new OffscreenCanvas(w, h), ctx = o.getContext('2d')!;
    ctx.drawImage(c, 0, 0);
    const px = ctx.getImageData(0, 0, w, h).data, rgb: number[] = new Array(w * h * 3);
    for (let i = 0; i < w * h; i++) { rgb[i * 3] = px[i * 4]; rgb[i * 3 + 1] = px[i * 4 + 1]; rgb[i * 3 + 2] = px[i * 4 + 2]; }
    return rgb;
  },
  galaxyRenderJob() { const j = galaxyRenderJob(); return j ? { spaceId: j.spaceId, progress: j.progress, stage: j.stage, width: j.width, height: j.height, paused: j.paused, finalBusy: !!galaxyVolume()?.finalBusy } : null; },
  /**
   * (D911) A render of the map shown, from its camera, w by h px in tiles of `tile`, begun through the map's own render
   * job (its Stop holds it, Resume carries on); not waited for.
   */
  galaxyRenderBegin(w: number, h: number, tile = 128, samples = 48) {
    const sp = store.world?.get('map_space', store.spaceId), g = sp ? galaxySettingsOf(sp)?.galaxy : null;
    if (!sp || !g) return false;
    void renderGalaxy({ spaceId: sp.id, galaxy: g, look: appearanceOf(g.appearance), camera: store.camera, w, h, radius: galaxyModel(g).radiusLy, scale: 1, samples, tile }).catch(() => undefined);
    return true;
  },
  /**
   * (D911) The last render kept against the same picture made at once now (the map's galaxy, `camera`, the tests' tiny
   * finals as set; in tiles of `tile`, else whole): how far apart, levels in 255 (on average, at most, values apart).
   */
  async galaxyRenderAgainstWhole(camera: Camera, w: number, h: number, samples = 48, tile?: number) {
    const sp = store.world?.get('map_space', store.spaceId), g = sp ? galaxySettingsOf(sp)?.galaxy : null, kept = lastGalaxyRender();
    const v = galaxyVolume();
    if (!g || !kept || !v) return null;
    const t = finalTiny();
    const whole = await v.render(g, appearanceOf(g.appearance), shotOf(makeSpaceView({ ...camera, rotation: 0 }, kept.width, kept.height, galaxyModel(g).radiusLy, false, galaxyLens(g)), 1), { samples: t?.samples ?? samples, smallSamples: t?.smallSamples, map: t?.map, tile: tile ?? Math.max(kept.width, kept.height) });
    const a = kept.getContext('2d')!.getImageData(0, 0, kept.width, kept.height).data, b = whole.canvas.getContext('2d')!.getImageData(0, 0, kept.width, kept.height).data;
    let most = 0, sum = 0, off = 0;
    for (let i = 0; i < a.length; i++) { if ((i & 3) === 3) continue; const d = Math.abs(a[i] - b[i]); most = Math.max(most, d); sum += d; if (d) off++; }
    return { mean: sum / (a.length * 0.75), most, off, width: kept.width, height: kept.height };
  },
  /** The picture the galaxy map shown draws now: how large, and whether it is the baked one. */
  galaxyPicture() {
    const g = galaxySettingsOf(store.world?.get('map_space', store.spaceId) ?? null)?.galaxy;
    const im = g ? galaxyImageNow(g) : null;
    return im ? { size: im.size, baked: im.baked, bake: galaxyBakeState(g!) } : null;
  },
  store,
  /** For the interface tests: a ready-made map of a region (D175), no longer offered in the gallery (D354) but kept. */
  makeRegionMap,
  /** For the performance benchmarks (bench/): the commands, dates and the export, to drive large projects directly. */
  /**
   * For the interface tests: everything worked out from what was there before (history followed
   * change by change, states and snapshots made from the ones before) is also worked out afresh,
   * and any difference stops the drawing with an error. Slow; never on in normal use.
   */
  verify(on = true) { Engine.verify = on; store.renderer.verify = on; },
  /** The docking panels (D234): the functions on layouts, and each page's first layout. */
  dock: { ...dock, defaultDock },
  /**
   * For the interface tests written before the lists were panels of their own (D234): in every page on the world, every
   * list open at once, each in a group of its own down the left, where the one column of all the lists was.
   */
  allLists() {
    for (const page of ['map', 'history', 'timeline', 'looks', 'charts'] as Page[]) store.setDock({ root: withAllLists((page === 'history' ? historyD674() : defaultDock(page)).root), floats: [] }, page);
  },
  bench: { flat: { ...flatCmd, ...flatGround, ...flatThings, painter: () => store.renderer.flatPainter }, links: { linkMap, linkMapToNew, placeMap, placeOf }, takeThumbnail, commands, gregorian, lonLatToVec, runExport, renderFrame, terrainFor, detailForFrame, poster: { PAPERS, posterPlan, makePoster, drawPosterPreview, piecesOf }, svgFrame, newTextBox, PASS_DEFS, defaultShot, cameraAt, timeAt, borderPlay: playTransitions, borderMoves: { set: setBorderMoves, old: oldWorkOf, switchOver: switchMapOver, filmNow, movingFilm }, transitionOptions, EXPORT_QUALITY, decodeCountries, COUNTRY_GROUP_COLORS, MapRenderer, makeView, Engine, labelStats, chooseScale, heightAt, sculpted, activeSources, compare, planet: planetBench, relief: { quick: setReliefQuick, kept: keptRelief, keysKept: reliefKeysKept, lastDetail: lastReliefDetail, lastCloseUp } },
  /** A view of the map for a camera and size (for off-screen comparisons in tests). */
  viewOf(camera: Parameters<typeof makeView>[0], width: number, height: number) { return makeView(camera, width, height); },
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
    return screenToLonLat(shown(r.width, r.height), pageX - r.left, pageY - r.top);
  },
  /** The point of the page where a map position is drawn, in world-building mode. */
  lonLatToPage(lon: number, lat: number) {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const p = lonLatToScreen(shown(r.width, r.height), lon, lat);
    return p ? [p[0] + r.left, p[1] + r.top] : null;
  },
  /** The meridian the working map is laid out around while it is being moved, or null (see Camera.meridian). */
  heldMeridian() { return shownMapView()?.view.camera.meridian ?? null; },
  /** Where a map position is on the page in the preview of the current shot (Shots mode), framed as the shot is. */
  shotLonLatToPage(lon: number, lat: number) {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    const shot = starCurrentShot();
    if (!c || !shot) return null;
    const r = c.getBoundingClientRect(), f = starFrameRect(shot, r.width, r.height);
    const p = lonLatToScreen(makeView(store.presentCamera ?? cameraAt(shot, store.shotFrame), f.w, f.h), lon, lat);
    return p ? [p[0] + f.x + r.left, p[1] + f.y + r.top] : null;
  },
  /** Where the star of that name is drawn on the page: its place on the map, or over or under it on a tilted map. */
  starNameToPage(starName: string) {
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
  /** The point of the page where a map position is drawn in the shot preview (presentation mode). */
  previewToPage(lon: number, lat: number) {
    const shot = currentShot();
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    if (!shot || !c) return null;
    const r = c.getBoundingClientRect();
    const fr = frameRect(shot, r.width, r.height);
    const v = shownMapView();
    const p = lonLatToScreen(v && v.preview && v.view.width === fr.w && v.view.height === fr.h ? v.view : makeView(store.presentCamera ?? cameraAt(shot, store.shotFrame), fr.w, fr.h), lon, lat);
    return p ? [p[0] + fr.x + r.left, p[1] + fr.y + r.top] : null;
  },
  /** Where a star of a space map was drawn on the page (D110), or null (not drawn, or not a space map). `seen`: only if it is seen there (D3063: a design of a galaxy's map may leave it for nearer by). */
  starToPage(id: number, seen = false) {
    const v = shownSpace();
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    const st = v?.stars.find((x) => x.id === id);
    if (!v || !c || !st || c.dataset.space !== 'stars' || (seen && st.hidden)) return null;
    const r = c.getBoundingClientRect();
    return [r.left + v.frame.x + st.x, r.top + v.frame.y + st.y];
  },
  /** The precise shape being drawn (D232): its anchors and handles. */
  shapeAnchors() { return shapeNow(); },
  /** How big a star of a space map was drawn (pixels across its radius), or null. */
  starRadius(id: number) { return shownSpace()?.stars.find((x) => x.id === id)?.r ?? null; },
  /** The star names written on the space map (D110). */
  spaceNames() { return shownSpace()?.names ?? []; },
  /** (D917) The arms' names written on a galaxy map's last frame. */
  spaceArmNames() { return shownSpace()?.arms ?? []; },
  /** The middle of the space map's picture on the page (D110), or null. */
  spaceMiddle() {
    const v = shownSpace();
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    if (!v || !c || c.dataset.space !== 'stars') return null;
    const r = c.getBoundingClientRect();
    return [r.left + v.frame.x + v.frame.w / 2, r.top + v.frame.y + v.frame.h / 2];
  },
  /** The shot preview's frame on the page (x, y, w, h), or null. */
  previewFrame() {
    const shot = currentShot();
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    if (!shot || !c) return null;
    const r = c.getBoundingClientRect();
    const fr = frameRect(shot, r.width, r.height);
    return { x: fr.x + r.left, y: fr.y + r.top, w: fr.w, h: fr.h };
  },
  /** Where the shot preview drew its texts and events box, as page rectangles (id, x, y, w, h). */
  previewOverlays() {
    const shot = currentShot();
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement | null;
    if (!shot || !c) return [];
    const r = c.getBoundingClientRect();
    const fr = frameRect(shot, r.width, r.height);
    return shotOverlayRects().map((o) => ({ ...o, x: o.x + fr.x + r.left, y: o.y + fr.y + r.top }));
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

// (A number box or a slider dragged, or stepped with a key held, is saved as one step when let go, D483.)
installNumberScrub(document, { begin: () => store.beginGesture(), end: () => store.endGesture() });
// (D496) What is typed is kept as typing pauses (one stay in a box one step to undo) and when the window closes.
installKeepTyped(document, window, { begin: () => store.beginGesture(), end: () => store.endGesture(), closing: () => { windowClosing(); store.endGesture(true); void store.flush(); } });
// (D496) The service is looked for every 20 seconds, and as the window is come back to: its stopping is said soon.
setInterval(() => { if (document.visibilityState === 'visible') void store.checkService(); }, 20000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void store.checkService(); });
watchThumbnails();
// (D613, continuity-27) This window says every 15 seconds that it has its project open (and hears of others working on
// it), and that it has gone as the page goes.
setInterval(() => store.sayPresence(), 15_000);
window.addEventListener('pagehide', () => {
  // (D620) Where the user was looking kept at once, not half a second later (the page may be gone by then).
  store.saveViewNow();
  const id = store.projectId;
  if (id) navigator.sendBeacon?.(`/api/projects/${encodeURIComponent(id)}/presence?window=${WINDOW_ID}`, new Blob([JSON.stringify({ gone: true })], { type: 'application/json' }));
});
// (D502, continuity-7) Closing the window while long jobs run asks first (the desktop app in its own words).
guardWindow(() => store.appDesktop);
watchHeights();
// (D503) The interface size kept on this computer.
applyUiSize();
moveableWindows();
createRoot(document.getElementById('root')!).render(<App />);
