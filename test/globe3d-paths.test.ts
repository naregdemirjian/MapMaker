// The globe's camera paths (D405): round the world, the station's orbit, over the Moon's shadow and out to the galaxy;
// each a function of where it began, kept among the stars as the world turns under it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startPath, pathView, stationOrbit, stationView, lookOn, orbitView, outView, carry, ORBIT_SECONDS, STATION_KM, STATION_TILT, SHADOW_KM, OUT_DECADE, OUT_KM, PATH_SPEED, movesAlone } from '../src/globe3d/paths.ts';
import { EARTH, worldOf, toWorld } from '../src/globe3d/worlds.ts';
import { moment, normalize, dot, len, sub, R_EARTH, type Vec3 } from '../src/globe3d/astro.ts';
import * as C from '../src/globe3d/camera.ts';

const RAD = Math.PI / 180;
const T0 = Date.parse('2026-06-21T12:00:00Z');
const MIN = 60000;
const wrap = (d: number) => ((d + 540) % 360) - 180;
const near = (a: Vec3, b: Vec3, tol: number) => len(sub(a, b)) < tol;
/** A view's position among the stars (the world's axes), at a moment. */
const inSpace = (v: C.View, time: number) => toWorld(EARTH.axes(moment(new Date(time)).jdTT).frame, v.pos);

test('round the world: a quarter turn west in a quarter of its time, height and look kept; kept among the stars as the clock runs', () => {
  const v = C.overPlace(10, 20, 9000, 30, -60, 58);
  const q = orbitView(v, ORBIT_SECONDS / 4);
  const [lon0, lat0] = C.under(v), [lon1, lat1] = C.under(q);
  assert.ok(Math.abs(wrap(lon1 - lon0) + 90) < 1e-6, `${lon1 - lon0}`);
  assert.ok(Math.abs(lat1 - lat0) < 1e-6);
  assert.ok(Math.abs(C.altitude(q) - 9000) < 1e-6);
  const [h0, p0] = C.headingPitch(v), [h1, p1] = C.headingPitch(q);
  assert.ok(Math.abs(wrap(h1 - h0)) < 1e-6 && Math.abs(p1 - p0) < 1e-6);
  const back = orbitView(v, ORBIT_SECONDS);
  assert.ok(near(back.pos, v.pos, 1e-6) && near(back.fwd, v.fwd, 1e-9));
  // With the clock six hours on and no seconds of the screen gone, the camera stays where it was among the stars: the
  // ground has turned some 90° east under it.
  const p = startPath('orbit', v, T0, EARTH);
  const later = pathView(p, T0 + 6 * 60 * MIN, 0, EARTH);
  assert.ok(near(inSpace(later, T0 + 6 * 60 * MIN), inSpace(v, T0), 1e-3));
  assert.ok(Math.abs(wrap(C.under(later)[0] - lon0) + 90.25) < 0.1, `${C.under(later)[0] - lon0}`);
});

test("the station's orbit: 420 km up, round in 93 minutes, never past 51.6°, going east; the ground 23° further west each time round; its look kept", () => {
  const v = C.overPlace(-40, 10, 420, 80, -10, 74);
  const o = stationOrbit(v, T0, EARTH);
  assert.ok(Math.abs(o.period / MIN - 92.9) < 0.2, `${o.period / MIN} minutes`);
  let most = 0;
  for (let m = 0; m <= 93; m += 1) {
    const s = stationView(o, T0 + m * MIN, EARTH);
    assert.ok(Math.abs(C.altitude(s) - STATION_KM) < 1e-6);
    most = Math.max(most, Math.abs(C.under(s)[1]));
  }
  assert.ok(most <= STATION_TILT + 1e-6 && most > STATION_TILT - 1, `${most}`);
  // It starts over the camera's place, going east (north-east here, as the camera looks).
  const s0 = stationView(o, T0, EARTH), s1 = stationView(o, T0 + MIN, EARTH);
  assert.ok(Math.abs(wrap(C.under(s0)[0] + 40)) < 1e-6 && Math.abs(C.under(s0)[1] - 10) < 1e-6);
  assert.ok(wrap(C.under(s1)[0] - C.under(s0)[0]) > 2 && C.under(s1)[1] > 10);
  // Once round, over the same latitude, the ground turned east under it by the Earth's turn in that time.
  const s2 = stationView(o, T0 + o.period, EARTH);
  assert.ok(Math.abs(C.under(s2)[1] - 10) < 1e-6);
  assert.ok(Math.abs(wrap(C.under(s2)[0] - C.under(s0)[0]) + (360 * o.period) / (86164.1 * 1000)) < 0.05, `${wrap(C.under(s2)[0] - C.under(s0)[0])}`);
  // Near the ground it looks as the camera looked (here 10° down, a little north of east), and keeps that look as it
  // flies on; looking around turns the look (lookOn) and keeps the orbit.
  assert.ok(near(s0.fwd, v.fwd, 1e-9) && near(s0.up, v.up, 1e-9));
  const pitchOf = (s: C.View) => Math.asin(dot(s.fwd, normalize(s.pos)));
  const s40 = stationView(o, T0 + 40 * MIN, EARTH);
  assert.ok(Math.abs(pitchOf(s40) - pitchOf(s0)) < 1e-9 && Math.abs(pitchOf(s0) + 10 * RAD) < 1e-9);
  const turned = C.overPlace(-40, 10, 420, 200, -30, 60);
  const o2 = { ...o, look: lookOn(o, turned, T0, EARTH) }, t0 = stationView(o2, T0, EARTH);
  assert.ok(near(t0.fwd, turned.fwd, 1e-9) && t0.fov === 60 && near(t0.pos, s0.pos, 1e-6));
  // Looking back along the track, it still goes east, the ground going away from the camera.
  const back = stationOrbit(C.overPlace(-40, 10, 420, 250, -20, 74), T0, EARTH);
  const b0 = stationView(back, T0, EARTH), b1 = stationView(back, T0 + MIN, EARTH);
  assert.ok(wrap(C.under(b1)[0] - C.under(b0)[0]) > 2 && dot(b0.fwd, normalize(sub(b1.pos, b0.pos))) < -0.5);
  // From further out, it looks ahead along the track and down: the horizon above the picture's middle, the sky at its top.
  const ahead = stationOrbit(C.overPlace(-40, 10, 9000, 80, -60, 50), T0, EARTH);
  const a0 = stationView(ahead, T0, EARTH), a1 = stationView(ahead, T0 + MIN, EARTH);
  const dip = Math.acos(R_EARTH / (R_EARTH + STATION_KM));
  assert.ok(pitchOf(a0) < -dip && pitchOf(a0) > -dip - 20 * RAD, `${pitchOf(a0) / RAD}`);
  assert.ok(dot(a0.fwd, normalize(sub(a1.pos, a0.pos))) > 0.8 && a0.fov === 74);
  // Beyond its latitudes, it starts at its nearest turn; a world's gravity sets its time round (Mars: some 110 minutes).
  const far = stationOrbit(C.overPlace(0, 80, 420, 0, -90), T0, EARTH);
  assert.ok(Math.abs(Math.asin(far.p0[2]) / RAD - STATION_TILT) < 1e-3);
  const mars = stationOrbit(v, T0, worldOf('mars'));
  assert.ok(Math.abs(mars.period / MIN - 110) < 3, `${mars.period / MIN}`);
});

test("over the Moon's shadow: on 8 April 2024 at the greatest eclipse, over NASA's point, and with the shadow as it moves on", () => {
  const t = Date.parse('2024-04-08T18:17:16Z');
  const p = startPath('shadow', C.overPlace(0, 0, 20000, 0, -90), t, EARTH);
  const v = pathView(p, t, 0, EARTH);
  const [lon, lat] = C.under(v);
  // (NASA: greatest eclipse at 25.29° N, 104.14° W.)
  assert.ok(Math.abs(lat - 25.29) < 0.3 && Math.abs(wrap(lon + 104.14)) < 0.3, `${lon}, ${lat}`);
  assert.ok(Math.abs(C.altitude(v) - SHADOW_KM) < 1e-6);
  assert.ok(dot(v.fwd, normalize(v.pos)) < -0.9999);
  // Half an hour on, the shadow is over the United States, north-east of there.
  const [lon2, lat2] = C.under(pathView(p, t + 30 * MIN, 0, EARTH));
  assert.ok(lon2 > lon + 5 && lat2 > lat + 5, `${lon2}, ${lat2}`);
});

test('out: ten times further every few seconds, turned to the world, no further than the galaxy; still and paths that move alone', () => {
  const v = C.overPlace(30, 10, 420, 60, -20, 74);
  const a = outView(v, 2 * OUT_DECADE);
  assert.ok(Math.abs(C.altitude(a) / 42000 - 1) < 1e-9, `${C.altitude(a)}`);
  assert.ok(dot(a.fwd, normalize(a.pos)) < -0.999999);
  assert.ok(Math.abs(C.altitude(outView(v, 0)) - 420) < 1e-6 && near(outView(v, 0).fwd, v.fwd, 1e-9));
  const end = outView(v, 100 * OUT_DECADE);
  assert.ok(C.altitude(end) <= OUT_KM * 1.0001 && C.altitude(end) > OUT_KM * 0.99);
  // A path begun is carried among the stars: out with the clock running stays on the same line of sight.
  const p = startPath('out', v, T0, EARTH);
  const x = pathView(p, T0 + 3 * 60 * MIN, OUT_DECADE, EARTH), y = pathView(p, T0, OUT_DECADE, EARTH);
  const f = (q: C.View, t: number) => toWorld(EARTH.axes(moment(new Date(t)).jdTT).frame, q.fwd);
  assert.ok(near(f(x, T0 + 3 * 60 * MIN), f(y, T0), 1e-9));
  assert.equal(pathView(startPath('still', v, T0, EARTH), T0 + 5 * MIN, 9, EARTH), v);
  assert.ok(near(carry(v, p.f0, p.f0).pos, v.pos, 1e-6));
  assert.ok(movesAlone('orbit') && movesAlone('out') && !movesAlone('station') && !movesAlone('shadow'));
  assert.ok(PATH_SPEED.station > 0 && PATH_SPEED.shadow > PATH_SPEED.station && PATH_SPEED.orbit === 0);
});
