// (D6000) The star map with borders seen in 3D: the camera, and what is under a point of the picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeView as makeStarView, floorToScreen, screenToFloor, standPoint, screenToLonLat, lonLatToScreen, interpolateCamera, orbit3D, move3D, circling, tiltOf, in3D, deepPoint, zoomCameraAt, panCamera, eyeFor, type Camera } from '../src/render-engine/camera.ts';
import { planeToLonLat, lonLatToPlane } from '../src/world-model/star-map.ts';
import { opensIn3D, keepSeen } from '../src/ui/star/depth-view.ts';

const W = 1600, H = 900;
const [lon, lat] = planeToLonLat(12, -7);
const flat: Camera = { projection: 'starPlane', lon, lat, zoom: 1, rotation: 25 };
const near = (a: readonly number[] | null, b: readonly number[] | null, e = 1e-6) => { assert.ok(a && b); a!.forEach((x, i) => assert.ok(Math.abs(x - b![i]) < e, `${a} is not ${b}`)); };

test('a flat camera is not in 3D, and keeps the bounds of its tilt', () => {
  assert.equal(in3D(flat), false);
  assert.equal(makeStarView(flat, W, H).deep, undefined);
  assert.equal(tiltOf({ ...flat, tilt: 120 }), 75);
  assert.equal(tiltOf({ ...flat, tilt: 120, eye: 150 }), 120);
});

test('from very far away the 3D view is the view laid back without perspective', () => {
  for (const tilt of [0, 30, 60]) {
    const a = makeStarView({ ...flat, tilt }, W, H), b = makeStarView({ ...flat, tilt, eye: 1e9 }, W, H);
    for (const [x, y, z] of [[12, -7, 0], [30, 5, 0], [-20, -30, 8], [0, 0, -12]]) {
      const at = planeToLonLat(x, y);
      near(standPoint(a, ...at, z), standPoint(b, ...at, z), 1e-3);
    }
  }
});

test('what is drawn at a place is picked at that place, from above and from below', () => {
  for (const tilt of [0.1, 40, 88, 130, 179]) {
    const v = makeStarView({ ...flat, tilt, eye: 150, height: 6 }, W, H);
    for (const [x, y] of [[12, -7], [30, 5], [-20, -30], [40, 40]]) {
      const at = planeToLonLat(x, y), on = lonLatToScreen(v, ...at);
      if (!on) continue;
      near(screenToLonLat(v, on[0], on[1]), at, 1e-6);
      const p = v.projection(at)!;
      near(floorToScreen(v, p[0], p[1]), on, 1e-6);
      near(screenToFloor(v, on[0], on[1]), p, 1e-4);
    }
  }
});

test('the point circled stays in the middle, and what is nearer looks larger', () => {
  const v = makeStarView({ ...flat, tilt: 60, eye: 90, height: 5 }, W, H);
  near(standPoint(v, lon, lat, 5), [W / 2, H / 2]);
  const front = deepPoint(v, 12, -27, 5)!, back = deepPoint(v, 12, 13, 5)!;
  // (Turned by 25 degrees: the lower edge of the map is still the nearer one.)
  assert.ok(front[2] > 1 && back[2] < 1);
  assert.ok(front[1] > back[1]);
});

test('the sky has no place on the map under it', () => {
  const v = makeStarView({ ...flat, rotation: 0, tilt: 85, eye: 90 }, W, H);
  assert.equal(screenToLonLat(v, W / 2, 0), null);
  assert.ok(screenToLonLat(v, W / 2, H - 1));
});

test('turning goes all the way over and under; moving takes the picture along; zooming keeps the middle', () => {
  let c: Camera = { ...flat, tilt: 55, eye: 150 };
  for (let i = 0; i < 40; i++) c = orbit3D(c, 30, -30);
  assert.ok(tiltOf(c) > 179 && tiltOf(c) < 180);
  assert.ok(c.rotation > -180.01 && c.rotation < 180.01);
  c = { ...flat, tilt: 55, eye: 150 };
  const v = makeStarView(c, W, H), moved = panCamera(c, v, 100, 40), w = makeStarView(moved, W, H);
  near(standPoint(w, lon, lat, 0), [W / 2 + 100, H / 2 + 40], 1e-6);
  const into = move3D(c, v, 0, 0, 20);
  assert.ok((into.height ?? 0) < 0, 'forward, looking down, goes below the map');
  const z = zoomCameraAt(c, W, H, 10, 10, 1);
  assert.equal(z.lon, c.lon); assert.equal(z.zoom, 2); assert.equal(z.eye, 150);
  near(lonLatToPlane(circling(c, [3, 4, 5]).lon, circling(c, [3, 4, 5]).lat), [3, 4], 1e-9);
});

test('flat grows into 3D without a jump', () => {
  const deep: Camera = { ...flat, rotation: 60, tilt: 55, eye: eyeFor(50), height: 4 };
  assert.equal(in3D(interpolateCamera(flat, deep, 0)), false);
  near([interpolateCamera(flat, deep, 1).eye!, interpolateCamera(flat, deep, 1).height!], [150, 4]);
  let was = makeStarView(flat, W, H);
  const at = planeToLonLat(30, 10);
  for (let f = 0.01; f <= 1.0001; f += 0.01) {
    const v = makeStarView(interpolateCamera(flat, deep, Math.min(1, f)), W, H), a = lonLatToScreen(was, ...at)!, b = lonLatToScreen(v, ...at)!;
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 12);
    was = v;
  }
});

test('a map opens in 3D until the flat map is chosen for it, and then as it was last seen (D6001)', () => {
  const kept = new Map<string, string>(), had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } });
  try {
    assert.equal(opensIn3D('a'), true, 'nothing chosen yet');
    keepSeen('a', false);
    assert.equal(opensIn3D('a'), false);
    assert.equal(opensIn3D('b'), true, 'each map by itself');
    keepSeen('a', true);
    assert.equal(opensIn3D('a'), true);
    keepSeen('a', false);
    for (let i = 0; i < 900; i++) keepSeen(`other${i}`, i % 2 === 0);
    assert.equal(opensIn3D('a'), false, 'remembered among many');
    kept.set('mapmaker.starViews', 'not JSON');
    assert.equal(opensIn3D('a'), true, 'a spoilt memory is no choice');
  } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete (globalThis as { localStorage?: unknown }).localStorage; }
});
