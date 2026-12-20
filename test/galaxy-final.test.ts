// (D909, the Galaxy Studio's step 6a) The one final path: a final picture's close maps on one grid of texels for the
// whole picture (so two tiles' close maps give the same light where they meet), what a tile wants of them, the whole
// picture's tiles within the file's pieces, and a galaxy poster's framing (the view as seen all on the sheet).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GALAXY, galaxyModel, type GalaxySettings } from '../src/space/galaxy.ts';
import { DEFAULT_APPEARANCE } from '../src/space/galaxy-look.ts';
import { volumeParams } from '../src/space/galaxy-content.ts';
import { makeSpaceView } from '../src/space/space-view.ts';
import { shotOf, rayAt, finalCloseTexel, closeNeed, latticeRect, CLOSE_GRID, FINAL_GUARD, DETAIL } from '../src/space/galaxy-volume.ts';
import { galaxyPosterCamera, galaxyPosterPlan, planShot, tilesIn, FINAL_TILE } from '../src/presentation/galaxy-poster.ts';
import { PAPERS, piecesOf, alignedPieces, type PosterRequest } from '../src/presentation/poster.ts';
import type { Camera } from '../src/render-engine/camera.ts';

const MW: GalaxySettings = { ...DEFAULT_GALAXY, kind: 'milkyway' };
const model = galaxyModel(MW), q = volumeParams(model, DEFAULT_APPEARANCE, 1), whole = (2 * q.E) / DETAIL.render.map;
const cam = (zoom: number, lat = 89.9, target: [number, number, number] = [-12000, 9000, 0]): Camera => ({ lon: -60, lat, zoom, rotation: 0, projection: 'equirectangular', target });
const shot = (c: Camera, w = 1916, h = 1118) => shotOf(makeSpaceView(c, w, h, model.radiusLy), 1);

test('a final picture\'s close maps: none where the whole map is as fine (the galaxy whole); close in, one texel for the whole picture, a halving of the whole map\'s', () => {
  assert.equal(finalCloseTexel(shot(cam(0, 89.9, [0, 0, 0])), q, whole), 0);
  for (const z of [4.6, 6, 8]) {
    const t = finalCloseTexel(shot(cam(z)), q, whole);
    assert.ok(t > 0, `zoom ${z}: close maps`);
    const n = Math.log2(whole / t);
    assert.ok(Math.abs(n - Math.round(n)) < 1e-9 && n >= 1 && n <= 6, `zoom ${z}: the whole map's texel over ${2 ** n}`);
  }
  // (Closer in, finer.)
  assert.ok(finalCloseTexel(shot(cam(8)), q, whole) < finalCloseTexel(shot(cam(4.6)), q, whole));
});

test('a tile\'s close map: on the grid of 128 texels, no more than 2,048 across, its part of the disc inside where the volume fades it in (6 % of its side)', () => {
  const s = shot(cam(6)), t = finalCloseTexel(s, q, whole);
  for (const [x0, y0] of [[0, 0], [512, 0], [1024, 512], [1408, 606]]) {
    const need = closeNeed(s, x0 - FINAL_GUARD, y0 - FINAL_GUARD, 512 + 2 * FINAL_GUARD, 512 + 2 * FINAL_GUARD, q, whole);
    assert.ok(need, `tile ${x0},${y0} wants a close map`);
    const at = latticeRect(need, t);
    assert.ok(at, `tile ${x0},${y0}: one close map holds it`);
    const [x, y, side] = at.rect, cell = CLOSE_GRID * t;
    for (const v of [x / cell, y / cell, side / cell]) assert.ok(Math.abs(v - Math.round(v)) < 1e-6, 'on the grid');
    assert.ok(at.size % CLOSE_GRID === 0 && at.size <= 2048 && Math.abs(at.size * t - side) < 1e-6 * side);
    const inset = side * 0.06;
    assert.ok(x + inset <= need.x && y + inset <= need.y && x + side - inset >= need.x + need.side && y + side - inset >= need.y + need.side, 'inside the fade');
    // (Every ray of the tile crosses the disc inside it.)
    for (const [px, py] of [[x0, y0], [x0 + 511, y0], [x0, y0 + 511], [x0 + 511, y0 + 511]]) {
      const { ro, rd } = rayAt(s, px, py);
      if (Math.abs(rd[2]) < 1e-9) continue;
      const k = -ro[2] / rd[2], cx = ro[0] + rd[0] * k, cy = ro[1] + rd[1] * k;
      assert.ok(cx >= need.x && cx <= need.x + need.side && cy >= need.y && cy <= need.y + need.side, 'the ray in the part wanted');
    }
  }
  // (A part too large for one: none, and the tile is drawn in quarters.)
  assert.equal(latticeRect({ x: 0, y: 0, side: 2100 * t }, t), null);
});

test('two tiles\' close maps lie on one grid of texels: their corners a whole number of texels apart, so they give the same light where both reach', () => {
  const s = shot(cam(6)), t = finalCloseTexel(s, q, whole);
  const rects = [[0, 0], [512, 0], [0, 512], [512, 512]].map(([x0, y0]) => latticeRect(closeNeed(s, x0 - FINAL_GUARD, y0 - FINAL_GUARD, 512 + 2 * FINAL_GUARD, 512 + 2 * FINAL_GUARD, q, whole)!, t)!.rect);
  for (const a of rects) for (const b of rects) for (const k of [0, 1]) {
    const d = (a[k] - b[k]) / t;
    assert.ok(Math.abs(d - Math.round(d)) < 1e-6 && Math.round(d) % CLOSE_GRID === 0);
  }
  // The whole picture drawn as one tile would take a close map on the same grid too (at this size it holds it).
  const one = latticeRect(closeNeed(shot(cam(6), 640, 384), -FINAL_GUARD, -FINAL_GUARD, 640 + 2 * FINAL_GUARD, 384 + 2 * FINAL_GUARD, q, whole)!, finalCloseTexel(shot(cam(6), 640, 384), q, whole));
  assert.ok(one && one.size <= 2048);
});

test('what a tile wants: nothing where a pixel spans 1.45 of the whole map\'s texels or more (a flat chart far out; the far part of a slanted view)', () => {
  const far = shotOf(makeSpaceView(cam(0, 89.9, [0, 0, 0]), 1916, 1118, model.radiusLy, true), 1);
  assert.equal(closeNeed(far, 0, 0, 512, 512, q, whole), null);
  const near = shotOf(makeSpaceView(cam(6), 1916, 1118, model.radiusLy, true), 1);
  assert.ok(closeNeed(near, 0, 0, 512, 512, q, whole));
  // Slanted: the part wanted ends where a pixel grows past 1.45 texels.
  const s = shot(cam(4.5, 25)), need = closeNeed(s, 0, 0, 1916, 1118, q, whole);
  if (need) assert.ok(need.side < 2 * model.radiusLy);
});

test('the whole picture\'s tiles within the file\'s pieces: each pixel once, each tile a part of one tile of the whole picture\'s grid, whatever the pieces', () => {
  const W = 5000, H = 3000;
  for (const pieces of [piecesOf(W, H, 2048, 853), alignedPieces(W, H), piecesOf(W, H, 1000, 700)]) {
    const seen = new Uint8Array(W * H);
    for (const [x, y, w, h] of pieces) for (const [tx, ty, tw, th] of tilesIn(x, y, w, h)) {
      assert.equal(Math.floor(tx / FINAL_TILE), Math.floor((tx + tw - 1) / FINAL_TILE));
      assert.equal(Math.floor(ty / FINAL_TILE), Math.floor((ty + th - 1) / FINAL_TILE));
      for (let j = Math.ceil(ty / 37) * 37; j < ty + th; j += 37) for (let i = Math.ceil(tx / 37) * 37; i < tx + tw; i += 37) seen[j * W + i]++;
    }
    for (let j = 0; j < H; j += 37) for (let i = 0; i < W; i += 37) assert.equal(seen[j * W + i], 1);
  }
});

test('a galaxy poster\'s framing: the view as seen all on the sheet, centred (an upright sheet of a wide view shows more above and below); the same shape, the same view', () => {
  const screen: [number, number] = [1916, 1118], c = cam(1.2, 40, [0, 0, 0]);
  const v = makeSpaceView(c, screen[0], screen[1], model.radiusLy);
  for (const poster of [[4961, 7016], [7016, 4961], [3832, 2236]] as Array<[number, number]>) {
    const pc = galaxyPosterCamera(c, screen, poster), pv = makeSpaceView(pc, poster[0], poster[1], model.radiusLy);
    // Points at the screen's corners land within the sheet, at the same share of it from the middle.
    const k = pv.scale / v.scale;
    assert.ok(screen[0] * k <= poster[0] + 1e-6 && screen[1] * k <= poster[1] + 1e-6);
    assert.ok(Math.abs(screen[0] * k - poster[0]) < 1e-6 || Math.abs(screen[1] * k - poster[1]) < 1e-6, 'the view fills the sheet one way');
  }
  assert.ok(Math.abs(galaxyPosterCamera(c, screen, [3832, 2236]).zoom - c.zoom) < 1e-3);
});

test('a galaxy poster\'s plan: the paper\'s pixels, the light-years a pixel spans at the middle, the shot of the whole picture', () => {
  const r: PosterRequest = { spaceId: 'm', camera: cam(0, 89.9, [0, 0, 0]), time: { jd: 0 } as never, screen: [1916, 1118], paper: PAPERS.find((p) => p.id === 'a2')!, landscape: false, dpi: 300, pixels: null, format: 'png', name: 'Milky Way' };
  const plan = galaxyPosterPlan(r, MW, DEFAULT_APPEARANCE, 48);
  assert.deepEqual([plan.width, plan.height], [4961, 7016]);
  const s = planShot(plan);
  assert.deepEqual([s.width, s.height], [4961, 7016]);
  // (The screen's view across the sheet's width: its scale times 4,961 over 1,916.)
  const screenScale = (1118 * 0.46) / model.radiusLy;
  assert.ok(Math.abs(plan.lyPerPixel - 1 / (screenScale * (4961 / 1916))) < 1e-6, String(plan.lyPerPixel));
});
