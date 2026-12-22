// (D671) Where a place is on the picture of any kind of map, and what place is under a point of it: there and back again on
// a flat map, a star map leant back, the stars, a chart, a solar system, a galaxy's own picture, the globe, a shot
// (src/ui/plan/picture.ts, space/space-view.ts, globe3d/camera.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { between, globePicture, kept, mapPicture, shotPicture, spacePicture, type Picture } from '../src/ui/plan/picture.ts';
import { cameraOver, defaultStarCamera, lonLatToScreen, makeView, type Camera } from '../src/render-engine/camera.ts';
import { to3D } from '../src/ui/star/depth-view.ts';
import { makeSpaceView, spaceCamera, widerSpace, type Vec3 } from '../src/space/space-view.ts';
import { pictureView } from '../src/space/galaxy-picture-view.ts';
import { overPlace, projector } from '../src/globe3d/camera.ts';
import type { Spot } from '../src/domain/plan.ts';

const POINTS: Array<[number, number]> = [[500, 300], [320, 210], [700, 420], [505, 333]];
/** Every point's place lies at the point again, as it is kept. */
function thereAndBack(p: Picture, points = POINTS, near = 0.6): Spot[] {
  return points.map(([x, y]) => {
    const at = p.at(x, y);
    assert.ok(at, `a place under ${x}, ${y}`);
    const q = p.on(kept(at!));
    assert.ok(q && Math.hypot(q[0] - x, q[1] - y) < near, `${x}, ${y} came back as ${q}`);
    return at!;
  });
}
const cam = (o: Partial<Camera>): Camera => ({ lon: 20, lat: 10, zoom: 1, rotation: 0, projection: 'equalEarth', ...o });

test('a flat map, turned; a star map from above and leant back', () => {
  thereAndBack(mapPicture(makeView(cam({ rotation: 20 }), 1000, 600)));
  thereAndBack(mapPicture(makeView(defaultStarCamera(50), 1000, 600)));
  thereAndBack(mapPicture(makeView(to3D({ ...defaultStarCamera(50), rotation: 30 }, 50), 1000, 600)), [[500, 400], [420, 380]]);
});

test('the picture of a shot: shares of it, whatever its size; nothing beside it but the end of an arrow', () => {
  const a = shotPicture({ x: 100, y: 50, w: 800, h: 450 }, 's'), at = a.at(500, 275)!;
  assert.deepEqual(at, [0.5, 0.5]);
  assert.deepEqual(shotPicture({ x: 0, y: 0, w: 284, h: 160 }, 's').on(at), [142, 80]);
  assert.equal(a.at(50, 275), null);
  assert.deepEqual(a.at(20, 275, at), [-0.1, 0.5]);
});

test('the stars: as far in as the star beside, else as what is looked at; the same on a chart and with more room round it', () => {
  const c = { ...spaceCamera(), target: [3, -2, 1] as Vec3 }, v = makeSpaceView(c, 1000, 600, 50);
  const none = () => null, star: Vec3 = [8, 5, -6], s = v.project(star)!;
  for (const view of [v, widerSpace(v, { left: 70, top: 30, right: 90, bottom: 40 }), makeSpaceView(c, 1000, 600, 50, true)]) thereAndBack(spacePicture(view, 'a', none, null));
  const p = spacePicture(v, 'a', () => star, null), at = p.at(s[0] + 12, s[1] - 7)! as Vec3;
  // (On the star's own plane before the camera, so that the words stay by it as the view turns.)
  const toStar = at.map((x, i) => x - star[i]) as Vec3, along = toStar.reduce((n, x, i) => n + x * v.forward[i], 0);
  assert.ok(Math.abs(along) < 1e-9 && Math.hypot(...toStar) > 0);
  const turned = makeSpaceView({ ...c, lon: c.lon + 60 }, 1000, 600, 50), a = turned.project(at)!, b = turned.project(star)!;
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 20);
  assert.ok(p.on(at)![0] - (s[0] + 12) < 1e-6);
});

test('a solar system and a galaxy: a place is on the disc where the disc is under it', () => {
  const v = makeSpaceView(spaceCamera(), 1000, 600, 50), p = spacePicture(v, 'a', () => null, 80);
  for (const at of thereAndBack(p, [[500, 300], [420, 330], [600, 280]])) assert.ok(Math.abs(at[2]!) < 1e-9 * 50, `${at}`);
  // (The sky above it: as far in as what is looked at.)
  assert.ok(p.at(500, 2));
  const flat = makeSpaceView({ ...spaceCamera(), lat: 0 }, 1000, 600, 50);
  thereAndBack(spacePicture(flat, 'a', () => null, 80));
});

test('a galaxy seen as its own picture: the same places as in three dimensions', () => {
  const render = { file: 'g', width: 1600, height: 900, camera: { ...spaceCamera() }, shape: '', appearance: undefined, exposure: 1 } as unknown as Parameters<typeof pictureView>[0];
  const p = spacePicture(pictureView(render, { lon: 0, lat: 0, zoom: 0, rotation: 25, projection: 'equirectangular', target: [0.5, 0.5, 0] } as Camera, 1000, 600, 50), 'a', () => null, 80);
  const places = thereAndBack(p, [[500, 300], [450, 340]]);
  const three = spacePicture(makeSpaceView(spaceCamera(), 1600, 900, 50), 'b', () => null, 80);
  for (const at of places) assert.ok(three.on(at));
});

test('the globe: the places of the flat map; the sky has none, but the end of an arrow is at the rim nearest to it', () => {
  const v = overPlace(20, 40, 9000, 0, -90), g = globePicture(projector(v, 2000, 1200), 2000, 1200, 2, 'a');
  const [mid] = thereAndBack(g, [[500, 300], [560, 260], [430, 380]]);
  assert.ok(Math.abs(mid[0] - 20) < 0.01 && Math.abs(mid[1] - 40) < 0.01);
  assert.equal(g.on([-160, -40]), null, 'behind the globe');
  assert.equal(g.at(20, 20), null, 'the sky');
  const rim = g.at(990, 300, mid)!, q = g.on(kept(rim));
  assert.ok(q && q[0] > 600, 'seen, and toward the hand');
});

test('what is planned on a star map is brought into view from above', () => {
  const c = to3D(defaultStarCamera(50), 50), places: Array<[number, number]> = [[0.01, 0.02], [0.3, 0.1], [0.2, -0.2]];
  const over = cameraOver(places, c, 1000, 600, 6)!, v = makeView(over, 1000, 600);
  assert.equal(over.tilt, undefined);
  for (const p of places) { const q = lonLatToScreen(v, p[0], p[1])!; assert.ok(q[0] > 0 && q[0] < 1000 && q[1] > 0 && q[1] < 600); }
  assert.equal(cameraOver(places, spaceCamera(), 1000, 600, 6) === null || !spaceCamera().target, true);
});

test('kept: a metre of the ground, a share of a pixel in space; half way', () => {
  assert.deepEqual(kept([12.3456789, -1.000001]), [12.34568, -1]);
  assert.deepEqual(kept([1.23456789012, 1e-7 / 3, 0]), [1.2345679, 3.3333333e-8, 0]);
  assert.deepEqual(between([0, 0, 4], [2, 4, 0]), [1, 2, 2]);
});
