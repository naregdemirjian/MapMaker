// (D910, the Galaxy Studio's step 6b) A galaxy map's shots through the one final path: the choices (Draft as today;
// Quick, Good, Best as Render… and posters take them), a shot's choice read safely, a frame's picture known by its
// galaxy, look, camera, size and how it is laid (so a still camera draws it once for the whole shot), the frames' tiles
// covering a frame once each, and no galaxy frames where the computer cannot draw in 3D (Node has no graphics card).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GALAXY, galaxyModel, type GalaxySettings } from '../src/space/galaxy.ts';
import { DEFAULT_APPEARANCE } from '../src/space/galaxy-look.ts';
import { makeSpaceView } from '../src/space/space-view.ts';
import { GALAXY_DRAWINGS, galaxyDrawingOf, galaxyFramesFor, needKey, FRAME_TILE, type GalaxyNeed } from '../src/presentation/galaxy-frames.ts';
import { tilesIn } from '../src/presentation/galaxy-tiles.ts';
import { galaxyNeedAt, galaxyFramesOfShot, PASS_DEFS } from '../src/presentation/export-driver.ts';
import { defaultShot } from '../src/presentation/sequence.ts';
import { World } from '../src/world-model/world.ts';
import type { Camera } from '../src/render-engine/camera.ts';
import { instant } from '../src/core-time/index.ts';

const MW: GalaxySettings = { ...DEFAULT_GALAXY, kind: 'milkyway' };
const R = galaxyModel(MW).radiusLy;
const cam = (lat = 30, zoom = 0.4): Camera => ({ lon: -60, lat, zoom, rotation: 0, projection: 'equirectangular' });
const need = (o: Partial<GalaxyNeed> & { c?: Camera; w?: number; h?: number } = {}): GalaxyNeed =>
  ({ galaxy: o.galaxy ?? MW, look: o.look ?? DEFAULT_APPEARANCE, view: o.view ?? makeSpaceView(o.c ?? cam(), o.w ?? 480, o.h ?? 270, R), alpha: o.alpha ?? false });

test('the choices: Draft (as today) first, then Quick, Good and Best with the samples of Render… and posters', () => {
  assert.deepEqual(GALAXY_DRAWINGS.map((d) => d.label), ['Draft (as today)', 'Quick', 'Good', 'Best']);
  assert.deepEqual(GALAXY_DRAWINGS.map((d) => d.samples), [0, 48, 128, 320]);
});

test('a shot\'s choice read safely: absent or unknown, Good (Draft where an older shot\'s camera moves); each choice kept', () => {
  assert.equal(galaxyDrawingOf(undefined), 'good');
  assert.equal(galaxyDrawingOf({}), 'good');
  assert.equal(galaxyDrawingOf({ galaxyDrawing: 'sharpest' }), 'good');
  for (const d of GALAXY_DRAWINGS) assert.equal(galaxyDrawingOf({ galaxyDrawing: d.id }), d.id);
  // (An older shot whose camera moves: Draft, unless chosen: each frame would need a full picture of its own.)
  const still = defaultShot('m', cam(), instant(0), instant(365)), moving = { ...still, camera: [still.camera[0], { ...still.camera[1], camera: cam(50) }] };
  assert.equal(galaxyDrawingOf(still), 'good');
  assert.equal(galaxyDrawingOf(moving), 'draft');
  assert.equal(galaxyDrawingOf({ ...moving, galaxyDrawing: 'quick' }), 'quick');
  // (Draft makes no galaxy frames: each frame's quick picture, as before step 6b.)
  assert.equal(galaxyFramesFor({ galaxyDrawing: 'draft' }), null);
  assert.equal(galaxyFramesFor({})?.samples, 128);
  assert.equal(galaxyFramesFor({ galaxyDrawing: 'best' })?.samples, 320);
});

test('a frame\'s picture by its galaxy, look, camera, size and how it is laid: the same frame again is the same picture', () => {
  const a = needKey(need());
  assert.equal(needKey(need()), a, 'a still camera: one picture for every frame');
  assert.notEqual(needKey(need({ alpha: true })), a, 'see-through, another');
  assert.notEqual(needKey(need({ c: cam(31) })), a, 'the camera moved, another');
  assert.notEqual(needKey(need({ w: 1920, h: 1080 })), a, 'another size, another');
  assert.notEqual(needKey(need({ look: { ...DEFAULT_APPEARANCE, exposure: DEFAULT_APPEARANCE.exposure * 1.5 } })), a, 'another brightness, another');
  assert.notEqual(needKey(need({ galaxy: { ...DEFAULT_GALAXY, kind: 'invented', arms: 3 } })), a, 'another galaxy, another');
  // (The Milky Way's other star systems are not another galaxy: its light is the same.)
  assert.equal(needKey(need({ galaxy: { ...MW, seed: MW.seed + 1 } })), a);
});

test('a frame\'s tiles: the whole frame\'s grid of 256 px, every pixel once', () => {
  for (const [w, h] of [[480, 270], [1920, 1080], [256, 256], [257, 1]]) {
    const seen = new Uint8Array(w * h);
    for (const [x, y, tw, th] of tilesIn(0, 0, w, h, FRAME_TILE)) {
      assert.ok(tw <= FRAME_TILE && th <= FRAME_TILE && x % FRAME_TILE === 0 && y % FRAME_TILE === 0);
      for (let j = y; j < y + th; j++) for (let i = x; i < x + tw; i++) seen[j * w + i]++;
    }
    assert.ok(seen.every((v) => v === 1), `${w} x ${h}: every pixel once`);
  }
});

test('without a graphics card (Node), no galaxy frames: the flat picture as before', () => {
  const w = new World();
  const shot = defaultShot('nowhere', cam(), instant(0), instant(365));
  assert.equal(galaxyFramesOfShot(w, shot), null);
  assert.equal(galaxyNeedAt(w, shot, 0, PASS_DEFS[0], 480, 270), null);
});
