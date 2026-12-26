// (D1204) Standing on a world (src/globe3d/stand.ts): where one looks on coming there, how the hand and the wheel turn the
// view, and what the day leaves of the stars.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/globe3d/camera.ts';
import * as G from '../src/globe3d/stand.ts';
import { cross, dot, len, normalize, scale, type Vec3 } from '../src/globe3d/astro.ts';
import { EARTH_AIR, air as makeAir } from '../src/globe3d/scene.ts';
import { PLANETS } from '../src/globe3d/worlds.ts';

const RAD = Math.PI / 180, near = (a: number, b: number, by: number, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not ${b} (by ${by})`);
const FAR = 1e8, star = (lon: number, lat: number, R = 7e5): G.Over => ({ at: scale(C.placePoint(lon, lat, 0), FAR / 6371), R, star: true });
const ball = (lon: number, lat: number, away: number, R: number): G.Over => ({ at: scale(C.placePoint(lon, lat, 0), away / 6371), R, star: false });
const NONE = { sky: [] as G.Over[], rings: null, was: 33 }, WIDE = 1.35;

test('where a thing stands over a place: its height, its side of the sky, its width', () => {
  const over = G.standsOver(20, 10, ball(20, 10, 60000, 3000));
  near(over.up, 90, 0.01, 'overhead');
  near(over.wide, 2 * Math.asin(3000 / (60000 - 6371.5)) / RAD, 0.01, 'its width');
  const east = G.standsOver(0, 0, star(60, 0));
  near(east.up, 30, 0.01, 'the sun 60° round the globe'); near(east.toward, 90, 0.01, 'in the east');
  near(G.standsOver(0, 0, star(-60, 0)).toward, 270, 0.01, 'in the west');
  assert.ok(G.standsOver(0, 0, star(120, 0)).up < 0, 'under the horizon');
});

test('on coming to the ground the horizon lies low, and the view goes to the rings', () => {
  for (const [lat, toward] of [[38, 180], [-38, 0]] as const) {
    const v = G.standView(-76, lat, WIDE, { ...NONE, rings: [1.24, 2.27] }), [h, pitch] = C.headingPitch(v);
    near(h, toward, 0.01, `${lat}°: toward the equator`);
    assert.ok(pitch > 10 && pitch < 30, `the horizon under the middle (${pitch})`);
    assert.equal(v.fov, G.LENS.first); near(C.altitude(v), C.MIN_ALT, 1e-6);
  }
  assert.ok(G.ringHeight(-60, 2.27) < 10 && G.ringHeight(-60, 2.27) > 0);
  near(G.ringHeight(0, 2), 90, 1e-6, 'overhead on the equator');
  assert.ok(G.ringHeight(80, 2.27) < 0, 'under the horizon near the pole');
  // Near the equator, where they pass overhead: along them, with the sun behind.
  const am = G.standView(0, 5, WIDE, { ...NONE, rings: [1.24, 2.27], sky: [star(50, 0)] }), pm = G.standView(0, 5, WIDE, { ...NONE, rings: [1.24, 2.27], sky: [star(-50, 0)] });
  near(C.headingPitch(am)[0], 270, 0.01, 'in the morning westward'); near(C.headingPitch(pm)[0], 90, 0.01, 'in the evening eastward');
});

test('without rings the view goes to the widest world over the horizon, then to the sun, else as the camera looked', () => {
  const planet = ball(40, 0, 60000, 6000), moon = ball(-30, 0, 300000, 1700);
  const up = G.standView(0, 0, WIDE, { ...NONE, sky: [moon, star(-50, 0), planet] });
  near(C.headingPitch(up)[0], 90, 0.5, 'to the planet, not its moon'); assert.ok(C.headingPitch(up)[1] > 20, 'looked up to');
  near(C.headingPitch(G.standView(0, 0, WIDE, { ...NONE, sky: [star(-50, 0), ball(180, 0, 60000, 6000)] }))[0], 270, 0.01, 'to the sun: the planet is under the horizon');
  near(C.headingPitch(G.standView(0, 0, WIDE, { ...NONE, sky: [star(180, 0)] }))[0], 33, 0.01, 'by night as before');
});

test('the hand turns the sky with it, the horizon level', () => {
  const W = 1200, H = W / WIDE, v = G.standView(10, 40, WIDE, NONE);
  const way = (u: C.View, x: number, y: number): Vec3 => {
    const t = Math.tan((u.fov * RAD) / 2), right = cross(u.fwd, u.up), a = (2 * x / W - 1) * t, b = (1 - 2 * y / H) * t / WIDE;
    return normalize([0, 1, 2].map((i) => u.fwd[i] + a * right[i] + b * u.up[i]) as Vec3);
  };
  const seen = way(v, W / 2, H / 2), t = G.turned(v, W, 60, 40), off = Math.acos(Math.min(1, dot(seen, way(t, W / 2 + 60, H / 2 + 40)))) / RAD;
  assert.ok(off < 0.25, `the way under the pointer stays under it (${off.toFixed(2)}°)`);
  near(dot(cross(t.fwd, t.up), normalize(t.pos)), 0, 1e-6, 'the horizon');
  near(len(t.pos), len(v.pos), 1e-6, 'where it stands');
});

test('the wheel is the lens: closer to its longest, wider to its widest, then off the ground', () => {
  let v: C.View | null = G.standView(0, 0, WIDE, NONE);
  for (let i = 0; i < 60; i++) v = G.lens(v!, 1);
  assert.equal(v!.fov, G.LENS.long);
  let n = 0; while ((v = G.lens(v!, -1)) && n < 100) { n++; assert.ok(v.fov <= G.LENS.wide); }
  assert.ok(n > 10 && n < 100, 'out in so many steps');
  const narrow = { ...G.standView(0, 0, WIDE, NONE), fov: 1.2 };
  assert.equal(G.lens(narrow, 1)!.fov, 1.2, 'an eclipse\'s own lens is not widened by going closer');
});

test('only a view out from the ground is one of standing there', () => {
  assert.ok(G.looksOut(G.standView(0, 0, WIDE, NONE)));
  assert.ok(!G.looksOut(C.overPlace(0, 0, C.MIN_ALT, 0, -90, 58)), 'scrolled down to the ground, looking at it');
  assert.ok(!G.looksOut(C.overPlace(0, 0, 400, 0, -10, 58)), 'a low orbit');
});

test('by day the air hides the stars from the ground; from space, by night, without air and in a total eclipse it does not', () => {
  const a = EARTH_AIR, at = (h: number): Vec3 => [a.Rg + h, 0, 0], sun = (up: number, shows = 1) => () => [{ way: [Math.sin(up * RAD), Math.cos(up * RAD), 0] as Vec3, shows }];
  assert.ok(G.starsByDay(a, at(0.5), sun(40)) < 0.001, 'noon');
  assert.ok(G.starsByDay(a, at(0.5), sun(0)) < 0.001, 'sunset');
  const dusk = G.starsByDay(a, at(0.5), sun(-5.5)); assert.ok(dusk > 0.2 && dusk < 0.8, `dusk (${dusk})`);
  assert.equal(G.starsByDay(a, at(0.5), sun(-12)), 1, 'night');
  assert.equal(G.starsByDay(a, at(0.5), sun(40, 0)), 1, 'the sun all covered');
  assert.equal(G.starsByDay(a, at(400), sun(40)), 1, 'from an orbit: as it was');
  assert.ok(G.starsByDay(a, at(40), sun(40)) > 0.85, 'over the air they come');
  assert.equal(G.starsByDay({ ...a, on: false }, at(0.5), sun(40)), 1, 'no air');
  // (D1206) Mars' air is thin, but its dust makes a bright sky.
  const mars = PLANETS.find((p) => p.id === 'mars')!, m = makeAir(mars.R, mars.air!);
  assert.ok(G.starsByDay(m, [m.Rg + 0.27, 0, 0], sun(56)) < 0.05, 'Mars by day'); assert.equal(G.starsByDay(m, [m.Rg + 200, 0, 0], sun(56)), 1, 'over Mars');
  assert.equal(G.starsByDay(a, at(0.5), () => []), 1, 'no sun');
});

test('(D1254) day all round a camera on the ground that looks away from its suns; none of it with one in the picture', () => {
  const at = (x: number, y = 0, up = 0.5, S = 1) => ({ at: [x, y] as const, up, S });
  assert.equal(G.awayFromSuns(1, 0.7, [{ at: null, up: 0.5, S: 1 }]), 1, 'the sun behind it');
  assert.equal(G.awayFromSuns(1, 0.7, [at(0.1)]), 0, 'in the picture'); assert.equal(G.awayFromSuns(1, 0.7, [at(-0.5)]), 0, 'at its edge');
  const by = G.awayFromSuns(1, 0.7, [at(0, 0.425)]); near(by, 0.5, 1e-9, 'half a seventh over its upper edge');
  assert.equal(G.awayFromSuns(1, 0.7, [at(0.7)]), 1, 'well beside it');
  assert.equal(G.awayFromSuns(0.4, 0.7, [at(0.7)]), 0.4, 'at dusk as much as the day is');
  assert.equal(G.awayFromSuns(1, 0.7, [at(0.1, 0, -0.1)]), 1, 'under the horizon, behind the ground');
  assert.equal(G.awayFromSuns(1, 0.7, [{ at: null, up: 0.5, S: 1 }, at(0, 0, 0.5, 0.25)]), 0, 'a second sun in it');
  assert.equal(G.awayFromSuns(1, 0.7, [{ at: null, up: 0.5, S: 1 }, at(0, 0, 0.5, 0.001)]), 1, 'a far companion, a bright star of the day');
});
