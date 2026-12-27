// (D1256) The hand on the globe's camera: round what is selected, sideways, forward; free with nothing selected.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/globe3d/camera.ts';
import * as H from '../src/globe3d/hand.ts';
import { add, dot, len, normalize, sub, R_EARTH, type Vec3 } from '../src/globe3d/astro.ts';

const W = 1916, HI = 1118, Z: Vec3 = [0, 0, 1], own: H.About = { at: [0, 0, 0], R: R_EARTH };
const near = (a: number, b: number, e: number, what: string) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a} against ${b}`);
const where = (v: C.View, b: H.About) => { const d = normalize(sub(b.at, v.pos)); return [dot(d, C.rightOf(v)), dot(d, v.up), dot(d, v.fwd), len(sub(v.pos, b.at))]; };

test('round a thing: it stays where it stands in the picture and as far off, also moved aside, and north stays up', () => {
  for (const start of [C.overPlace(20, 10, 2.6 * R_EARTH, 0, -90, 58), H.slide(C.overPlace(20, 10, 2.6 * R_EARTH, 0, -90, 58), W, 300, -120, 2.6 * R_EARTH)]) {
    const axis = H.uprightRound(start, own.at, [Z]);
    assert.deepEqual(axis, Z);
    let v = start;
    for (let i = 0; i < 40; i++) v = H.round(v, W, 13, 7, own, axis);
    where(v, own).forEach((x, i) => near(x, where(start, own)[i], i === 3 ? 0.01 : 1e-6, `part ${i}`));
    near(dot(C.rightOf(v), Z), 0, 1e-6, 'level');
  }
});

test('its near side goes with the hand: the place in the middle by as many dots, near and at the size of a globe', () => {
  for (const alt of [5, 400, 6000]) for (const [dx, dy] of [[4, 0], [0, 4]]) {
    const v = C.overPlace(20, 0, alt, 0, -90, 58), to = H.round(v, W, dx, dy, own, H.uprightRound(v, own.at, [Z]));
    const p = C.projector(to, W, HI)(20, 0)!;
    near(p[0] - W / 2, dx, 0.05, `${alt} km up, across`); near(p[1] - HI / 2, dy, 0.05, `${alt} km up, down`);
  }
});

test('the drag goes no further than the poles, and turns no faster than two thirds of a turn across the picture', () => {
  let v = C.overPlace(0, 60, 20000, 0, -90, 58);
  const axis = H.uprightRound(v, own.at, [Z]);
  for (let i = 0; i < 500; i++) v = H.round(v, W, 0, 20, own, axis);
  near(C.under(v)[1], 88, 0.1, 'latitude');
  const far = C.overPlace(0, 0, 1e6, 0, -90, 58);
  near(Math.abs(C.under(H.round(far, W, W / 4, 0, own, Z))[0]), 180 / Math.PI, 0.5, 'a quarter of the picture');
});

test('a camera level to no axis goes round by its own up: the ground follows the hand there too', () => {
  const v = C.overPlace(20, 10, 3000, 70, -90, 58), axis = H.uprightRound(v, own.at, [Z]);
  near(dot(axis, C.rightOf(v)), 0, 1e-9, 'level to it');
  const p = C.projector(H.round(v, W, 5, 3, own, axis), W, HI)(20, 10)!;
  near(p[0] - W / 2, 5, 0.05, 'across'); near(p[1] - HI / 2, 3, 0.05, 'down');
});

test('round a moon off the middle of the world, the camera keeps its distance to that', () => {
  const moon: H.About = { at: [380000, 40000, 9000], R: 1737 };
  let v = C.viewAt(add(moon.at, [-9000, 0, 0]), moon.at, 50);
  const axis = H.uprightRound(v, moon.at, [Z]);
  for (let i = 0; i < 30; i++) v = H.round(v, W, 21, -6, moon, axis);
  near(len(sub(v.pos, moon.at)), 9000, 0.01, 'distance'); near(where(v, moon)[2], 1, 1e-6, 'in the middle');
});

test('sideways and forward: the picture goes with the hand, and no drag runs into what is before the camera', () => {
  const v = C.overPlace(20, 0, 400, 0, -90, 58), p = C.projector(H.slide(v, W, 10, 6, 400), W, HI)(20, 0)!;
  near(p[0] - W / 2, 10, 0.1, 'across'); near(p[1] - HI / 2, 6, 0.1, 'down');
  let c = v;
  for (let i = 0; i < 200; i++) c = H.clearOf(H.ahead(c, HI, -50, H.offGround(c, [own])), [own], 1e6);
  assert.ok(C.altitude(c) > 0 && C.altitude(c) < 1);
  assert.ok(C.altitude(H.ahead(v, HI, 50, 400)) > 400);
});

test('free: the camera turns where it stands, level, past straight ahead; and flies where it looks', () => {
  const v = C.overPlace(0, 0, 20000, 0, -90, 58), axis = H.uprightHere(v, null, [Z]), a = H.lookAbout(v, W, 400, 0, axis), b = H.lookAbout(v, W, 0, -400, axis);
  assert.deepEqual(a.pos, v.pos);
  assert.ok(dot(a.fwd, C.rightOf(v)) > 0.1 && dot(b.fwd, v.up) > 0.1 && dot(H.lookAbout(v, W, 0, 400, axis).fwd, v.up) < -0.1);
  near(dot(C.rightOf(a), Z), 0, 1e-9, 'level');
  const f = H.flyFree(a, [1, 0, 0], 1, 1000);
  near(dot(normalize(sub(f.pos, a.pos)), a.fwd), 1, 1e-6, 'ahead'); near(len(sub(f.pos, a.pos)), 600, 1e-3, 'as fast');
});

test('low over a world the horizon stays level while looking about', () => {
  let v = C.overPlace(30, 45, 300, 40, -20, 58);
  const up = normalize(v.pos), axis = H.uprightHere(v, up, [Z]);
  assert.deepEqual(axis, up);
  for (let i = 0; i < 50; i++) v = H.lookAbout(v, W, 30, i % 2 ? 9 : -9, axis);
  near(dot(C.rightOf(v), up), 0, 1e-6, 'level');
});

test('never inside a world, nor further than allowed', () => {
  const v = { ...C.overPlace(0, 0, 100, 0, -90, 58), pos: [1000, 0, 0] as Vec3 };
  assert.ok(len(H.clearOf(v, [own], 1e6).pos) > R_EARTH);
  near(len(H.clearOf({ ...v, pos: [9e6, 0, 0] }, [own], 1e6).pos), R_EARTH + 1e6, 1, 'top');
});

test('(D1257) what is shown: all on at first; names switched off before the cities had their own switch leave the cities off too', async () => {
  const { DEFAULT_SETTINGS, SHOWN_KEYS, cleanSettings } = await import('../src/globe3d/settings.ts');
  assert.ok(SHOWN_KEYS.every((k) => DEFAULT_SETTINGS[k] === true));
  assert.equal(cleanSettings({ names: false }, 0).cities, false);
  assert.equal(cleanSettings({ names: true, borders: false }, 0).cities, true);
  assert.equal(cleanSettings({ names: true, borders: false }, 0).borders, false);
  assert.equal(cleanSettings({ names: false, cities: true }, 0).cities, true);
});
