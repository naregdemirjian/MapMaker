// Look 6 in the app's maps (D3011): the switch, the lens every view of a galaxy takes from one place, a kept render's lens.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GALAXY, galaxyModel, type GalaxySettings } from '../src/space/galaxy.ts';
import { newDesign } from '../src/space/galaxy-design.ts';
import { DEFAULT_APPEARANCE, galaxyRenderOf, type GalaxyRender } from '../src/space/galaxy-look.ts';
import { pictureView, pictureCamera } from '../src/space/galaxy-picture-view.ts';
import { DRAFT, draws6, galaxyLens, lensNote, look6, setLook6, TINY, WHOLE } from '../src/space/galaxy6-view-on.ts';
import { FAR_OFF, longLens } from '../src/space/galaxy6-photo.ts';
import { RADIUS } from '../src/space/galaxy6-settings.ts';
import { CAMERA_DISTANCE, makeSpaceView, type Vec3 } from '../src/space/space-view.ts';

const CAM = { lon: -60, lat: 28, zoom: 0, rotation: 0, projection: 'equirectangular' as const };
afterEach(() => setLook6(false));

test('off, nothing is drawn by look 6 and every lens is the one of every map of space', () => {
  assert.equal(look6(), null); assert.equal(draws6(DEFAULT_GALAXY), false); assert.equal(galaxyLens(DEFAULT_GALAXY), CAMERA_DISTANCE); assert.deepEqual(lensNote(DEFAULT_GALAXY), {});
  assert.deepEqual(makeSpaceView(CAM, 1916, 1118, 60000, false, galaxyLens(DEFAULT_GALAXY)).eye, makeSpaceView(CAM, 1916, 1118, 60000).eye);
});

test('on: the Milky Way of every new map and the studio\'s own galaxies, seen by a long lens; not a galaxy of the six settings alone', () => {
  setLook6(true);
  const old: GalaxySettings = { ...DEFAULT_GALAXY, kind: 'invented', seed: 7 }, studio: GalaxySettings = { ...old, v: 2, design: newDesign(old, 5) };
  assert.ok(draws6(DEFAULT_GALAXY)); assert.ok(draws6(studio)); assert.equal(draws6(old), false); assert.equal(draws6(null), false);
  assert.equal(galaxyLens(DEFAULT_GALAXY), FAR_OFF); assert.equal(galaxyLens(old), CAMERA_DISTANCE); assert.equal(galaxyLens(undefined), CAMERA_DISTANCE); assert.deepEqual(lensNote(DEFAULT_GALAXY), { lens: FAR_OFF });
  setLook6('tiny'); assert.equal(look6(), TINY);
});

test('whatever the lens, what the eye circles is as large and as far across the picture', () => {
  const near = makeSpaceView(CAM, 1916, 1118, 60000), far = makeSpaceView(CAM, 1916, 1118, 60000, false, FAR_OFF);
  assert.equal(near.scale, far.scale); assert.deepEqual(near.project([0, 0, 0])!.map(Math.round), far.project([0, 0, 0])!.map(Math.round));
  // (across the line of sight alike; along it the long lens draws far and near nearly alike)
  const side: Vec3 = near.right.map((v) => v * 30000) as Vec3, behind: Vec3 = near.forward.map((v) => v * 30000) as Vec3;
  assert.ok(Math.abs(near.project(side)![0] - far.project(side)![0]) < 1e-6); assert.ok(Math.abs(far.project(behind)![2] - 1) < 0.04 && Math.abs(near.project(behind)![2] - 1) > 0.14);
});

test('the map\'s own view of a galaxy is the photograph\'s: a place lies where its star does', () => {
  setLook6(true);
  const R = galaxyModel(DEFAULT_GALAXY).radiusLy, ly = R / RADIUS, v = makeSpaceView({ ...CAM, lat: 40, lon: 25, zoom: 0.7, target: [5000, -9000, 200] }, 1600, 900, R, false, galaxyLens(DEFAULT_GALAXY)), e = longLens(40, 25, 0.7, 1600, 900, [5000 / ly, -9000 / ly, 200 / ly]);
  for (const p of [[-26670, 0, 0], [12000, 30000, -400], [0, 0, 5000]] as Vec3[]) {
    const q = p.map((c, i) => c / ly - e.target[i]), d = e.distance + q[0] * e.forward[0] + q[1] * e.forward[1] + q[2] * e.forward[2], s = e.focal / d, at = v.project(p)!;
    assert.ok(Math.abs(at[0] - (800 + s * (q[0] * e.right[0] + q[1] * e.right[1] + q[2] * e.right[2]))) < 1e-6); assert.ok(Math.abs(at[1] - (450 - s * (q[0] * e.up[0] + q[1] * e.up[1] + q[2] * e.up[2]))) < 1e-6);
  }
});

test('a kept render notes its lens, and what is drawn over it goes by that; none noted: as before', () => {
  const r: GalaxyRender = { file: 'x.png', width: 800, height: 450, camera: { lon: -60, lat: 28, zoom: 0, rotation: 0 }, shape: 's', appearance: DEFAULT_APPEARANCE, exposure: 1, samples: 4, at: '' };
  assert.equal(galaxyRenderOf(r)!.lens, undefined); assert.ok(!('lens' in galaxyRenderOf(r)!)); assert.equal(galaxyRenderOf({ ...r, lens: 15 })!.lens, 15); assert.equal(galaxyRenderOf({ ...r, lens: 'far' })!.lens, undefined);
  const at = (x: GalaxyRender, p: Vec3): number[] => pictureView(x, pictureCamera(), 800, 450, 60000).project(p)!.map((n) => Math.round(n * 100) / 100), p: Vec3 = [-26670, 8000, 0];
  assert.deepEqual(at(r, p), makeSpaceView(CAM, 800, 450, 60000).project(p)!.map((n) => Math.round(n * 100) / 100)); assert.deepEqual(at({ ...r, lens: 15 }, p), makeSpaceView(CAM, 800, 450, 60000, false, 15).project(p)!.map((n) => Math.round(n * 100) / 100));
});

test('the sizes a galaxy is made in divide one another as its making asks', () => {
  for (const f of [WHOLE, DRAFT, TINY.draft, TINY.whole]) { assert.equal(f.gas % f.warm, 0); assert.equal(f.gas % 768, 0); assert.equal(f.lights % 384, 0); assert.equal(f.warm % 2 + f.past % 2, 0); }
});
