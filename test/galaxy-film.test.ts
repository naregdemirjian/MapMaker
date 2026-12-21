// (D922, the Galaxy Studio's step 17b) Simple films: the camera's two moves and the film's frames.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filmCamera, filmTimes, filmPlanned, setTinyFilms, THROUGH, FILM_FPS } from '../src/presentation/galaxy-film.ts';
import { makeSpaceView, spaceCamera, CAMERA_DISTANCE } from '../src/space/space-view.ts';

const R = 50000;

test('round the galaxy: once round at the view\'s tilt, distance, zoom and middle; the film loops (D922)', () => {
  const start = { ...spaceCamera(), lon: 30, lat: 35, zoom: 0.4, target: [1000, -2000, 0] as [number, number, number] };
  const ts = filmTimes('round', 48);
  assert.equal(ts.length, 48);
  assert.equal(ts[0], 0);
  assert.ok(ts[47] < 1, 'the last frame one step short of the first');
  for (const t of ts) {
    const c = filmCamera('round', start, t, R);
    assert.equal(c.lat, 35); assert.equal(c.zoom, 0.4); assert.deepEqual(c.target, start.target);
    assert.ok(c.lon >= -180 && c.lon < 180);
  }
  // (Even steps round: every frame turns as far.)
  const lon = (t: number) => filmCamera('round', start, t, R).lon;
  const step = (i: number) => ((lon(ts[i + 1]) - lon(ts[i]) + 540) % 360) - 180;
  for (let i = 0; i < 47; i++) assert.ok(Math.abs(step(i) - 7.5) < 1e-9);
  assert.ok(Math.abs(filmCamera('round', start, 0, R).lon - 30) < 1e-9);
});

test('through the galaxy: low over the disc from beyond its edge, past the middle aside, easing in and out (D922)', () => {
  const start = { ...spaceCamera(), lon: -60, lat: 40, zoom: 1 };
  const ts = filmTimes('through', 100);
  assert.equal(ts[0], 0); assert.equal(ts[99], 1);
  const eyes = ts.map((t) => makeSpaceView(filmCamera('through', start, t, R), 640, 360, R).eye!);
  // (The eye at its height all the way, and never nearer the middle than the film's aside.)
  for (const e of eyes) {
    assert.ok(Math.abs(e[2] - THROUGH.height * R) < 1, `height ${e[2]}`);
    assert.ok(Math.hypot(e[0], e[1]) >= THROUGH.aside * R - 1);
  }
  const d = (a: number[]) => Math.hypot(a[0], a[1]);
  assert.ok(d(eyes[0]) > 2 * R, 'it starts beyond the disc\'s edge');
  assert.ok(d(eyes[99]) < R, 'it ends over the disc');
  // (Gently: the first and last steps much shorter than the middle's.)
  const stepAt = (i: number) => Math.hypot(eyes[i + 1][0] - eyes[i][0], eyes[i + 1][1] - eyes[i][1]);
  assert.ok(stepAt(0) < stepAt(49) / 20 && stepAt(98) < stepAt(49) / 20);
  // (It looks the way the view looked, level, a little down.)
  const v = makeSpaceView(filmCamera('through', start, 0.5, R), 640, 360, R);
  const yaw = (-60 * Math.PI) / 180;
  assert.ok(Math.abs(v.forward[0] / Math.hypot(v.forward[0], v.forward[1]) + Math.cos(yaw)) < 1e-9);
  assert.ok(v.forward[2] < 0);
  assert.ok(Math.abs(Math.hypot(v.eye![0] - v.target[0], v.eye![1] - v.target[1], v.eye![2] - v.target[2]) - CAMERA_DISTANCE * R) < 1e-6);
  // (Far off, the middle in the middle of the picture; near, looking THROUGH.lat down.)
  const v0 = makeSpaceView(filmCamera('through', start, 0, R), 640, 360, R), m = v0.project([0, 0, 0])!;
  assert.ok(Math.abs(m[1] - 180) < 36, `the middle near the picture's middle (${m[1].toFixed(0)})`);
  assert.ok(Math.abs(filmCamera('through', start, 0.75, R).lat - THROUGH.lat) < 1e-9);
});

test('a film\'s frames: 24 a second, tiny for the tests (D922)', () => {
  assert.deepEqual(filmPlanned([1280, 720], 10, 48), { width: 1280, height: 720, frames: 10 * FILM_FPS, fps: FILM_FPS, units: 1280 * 720 / 1e6 * 48 * 240 });
  setTinyFilms({ width: 96, height: 54, fps: 2 });
  try { assert.equal(filmPlanned([1280, 720], 5, 48).frames, 10); } finally { setTinyFilms(null); }
});
