// The globe's camera, its settings as kept, its views to go to, and its pictures read back (D444).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync, inflateSync } from 'node:zlib';
import * as C from '../src/globe3d/camera.ts';
import { R_EARTH, dot, normalize, len } from '../src/globe3d/astro.ts';
import { cleanSettings, DEFAULT_SETTINGS, PRESETS } from '../src/globe3d/settings.ts';
import { presetView } from '../src/globe3d/view.ts';
import { subSolar } from '../src/globe3d/scene.ts';
import { decodeMoonHeights, decodeStarPoints, starLight } from '../src/globe3d/assets.ts';

const RAD = Math.PI / 180;
const arc = (a: [number, number], b: [number, number]) =>
  Math.acos(Math.min(1, dot(normalize(C.placePoint(a[0], a[1], 0)), normalize(C.placePoint(b[0], b[1], 0))))) / RAD;

test('places: going a distance on a bearing, and the bearing back', () => {
  const close = (a: [number, number], b: [number, number]) => arc(a, b) < 1e-4;
  assert.ok(close(C.travel(0, 0, 90, 90), [90, 0]), 'a quarter of the way round, east along the equator');
  assert.ok(close(C.travel(0, 0, 0, 45), [0, 45]), 'north');
  assert.ok(close(C.travel(170, 10, 90, 30), C.travel(-190, 10, 90, 30)), 'the same place either side of the date line');
  assert.ok(Math.abs(C.bearingTo(0, 0, 90, 0) - 90) < 1e-9 && Math.abs(C.bearingTo(0, 0, 0, 10)) < 1e-9);
  // There and back: the bearing toward a place, gone along for the distance, arrives there.
  for (const [p, q] of [[[12, 40], [-70, -20]], [[150, -35], [-120, 60]], [[0, 80], [100, 75]]] as Array<[[number, number], [number, number]]>) {
    const there = C.travel(p[0], p[1], C.bearingTo(p[0], p[1], q[0], q[1]), arc(p, q));
    assert.ok(arc(there, q) < 1e-4, `${p} to ${q}`);
  }
});

test('a view over a place reads back its place, height, heading and pitch', () => {
  const v = C.overPlace(30, 40, 420, 120, -15, 74);
  const [lon, lat] = C.under(v);
  assert.ok(Math.abs(lon - 30) < 1e-9 && Math.abs(lat - 40) < 1e-9);
  assert.ok(Math.abs(C.altitude(v) - 420) < 1e-6);
  const [h, p] = C.headingPitch(v);
  assert.ok(Math.abs(h - 120) < 1e-6 && Math.abs(p + 15) < 1e-6);
  assert.ok(Math.abs(dot(v.fwd, v.up)) < 1e-12 && Math.abs(len(v.fwd) - 1) < 1e-12 && Math.abs(len(v.up) - 1) < 1e-12);
});

test('a drag keeps the ground grabbed under the pointer', () => {
  const W = 1200, H = 700;
  for (const v of [C.overPlace(10, 20, 9000, 0, -90, 58), C.overPlace(-60, 35, 420, 200, -30, 74)]) {
    const grabbed = C.grabPoint(v.pos, C.rayThrough(v, W, H, 600, 350));
    const moved = C.drag(v, W, H, 600, 350, 700, 380);
    const now = C.grabPoint(moved.pos, C.rayThrough(moved, W, H, 700, 380));
    assert.ok(Math.acos(Math.min(1, dot(grabbed, now))) / RAD < 0.01, 'the same ground under the pointer');
    assert.ok(Math.abs(C.altitude(moved) - C.altitude(v)) < 1e-6, 'at the same height');
  }
});

test('zooming goes by a share of the height, never into the ground nor beyond the Moon’s distance by much', () => {
  const v = C.overPlace(0, 0, 1000, 0, -90);
  assert.ok(Math.abs(C.altitude(C.zoom(v, 1)) - 850) < 1e-6);
  assert.ok(Math.abs(C.altitude(C.zoom(C.zoom(v, 1), -1)) - 1000) < 1e-6);
  assert.equal(Math.round(C.altitude(C.zoom(v, 400)) * 1000) / 1000, C.MIN_ALT);
  assert.equal(Math.round(C.altitude(C.zoom(v, -400))), C.MAX_ALT);
  // Flying ahead keeps the height, near enough, and the horizon level.
  const f = C.fly(C.overPlace(0, 0, 420, 90, -10, 74), [1, 0, 0], 0.1);
  assert.ok(Math.abs(C.altitude(f) - 420) < 5);
  assert.ok(Math.abs(C.headingPitch(f)[1] + 10) < 1);
});

test('a move between two views starts at the first, ends at the second, and looks at the Earth on the way', () => {
  const a = C.overPlace(0, 0, 16000, 0, -90, 58), b = C.overPlace(120, 30, 420, 260, -10, 74);
  const start = C.between(a, b, 0);
  assert.ok(len([start.pos[0] - a.pos[0], start.pos[1] - a.pos[1], start.pos[2] - a.pos[2]]) < 1e-6);
  assert.deepEqual(C.between(a, b, 1), b);
  for (let t = 0.1; t < 1; t += 0.1) {
    const v = C.between(a, b, t);
    assert.ok(C.sound(v), `t ${t.toFixed(1)}`);
    // (Looking down at least a little: the Earth is in view all the way.)
    assert.ok(C.headingPitch(v)[1] < -5, `t ${t.toFixed(1)}: pitch ${C.headingPitch(v)[1].toFixed(1)}`);
  }
});

test('views read back from storage are checked', () => {
  assert.ok(C.sound(C.overPlace(5, 5, 500, 0, -90)));
  assert.ok(!C.sound(null) && !C.sound({}) && !C.sound({ pos: [1, 2, 3], fwd: [1, 0, 0], up: [0, 0, 1], fov: 60 }), 'inside the Earth');
  assert.ok(!C.sound({ pos: [R_EARTH + 100, 0, 0], fwd: [2, 0, 0], up: [0, 0, 1], fov: 60 }), 'not unit');
  assert.ok(!C.sound({ pos: [NaN, 0, 0], fwd: [1, 0, 0], up: [0, 0, 1], fov: 60 }));
});

test('settings as kept: anything unreadable becomes the defaults; out of range, the nearest allowed; the time is never kept', () => {
  const now = Date.UTC(2026, 11, 10, 12);
  assert.deepEqual(cleanSettings('nonsense', now), { ...DEFAULT_SETTINGS, time: now });
  const c = cleanSettings({ time: 0, speed: 3600, clouds: false, lights: 99, exposure: -10, quality: 'sharp', haze: 'thick', stars: 0.5 }, now);
  assert.equal(c.time, now);
  assert.equal(c.speed, 0, 'the clock does not start by itself');
  assert.equal(c.clouds, false);
  assert.equal(c.lights, 3);
  assert.equal(c.exposure, -3);
  assert.equal(c.quality, 'sharp');
  assert.equal(c.haze, DEFAULT_SETTINGS.haze);
  assert.equal(c.stars, 0.5);
  assert.equal(cleanSettings({ quality: 'ultra' }, now).quality, 'auto');
});

test('every view to go to is well lit; from the station the Sun stands in the picture, over the horizon', () => {
  // (The Earth and Moon and the sunrise views, D446, are tested with the eclipses.)
  assert.deepEqual(PRESETS.map((p) => p.id), ['photo', 'station', 'down', 'night', 'moon', 'sun']);
  const times = [Date.UTC(2026, 11, 10, 6), Date.UTC(2026, 5, 21, 17, 30), Date.UTC(2027, 2, 20, 0, 10), Date.UTC(2026, 8, 1, 12)];
  for (const t of times) {
    const sun = normalize(C.placePoint(...subSolar(new Date(t)), 0));
    const lit = (v: C.View) => dot(normalize(v.pos), sun);
    assert.ok(lit(presetView('photo', t)) > 0.3, 'the whole Earth: mostly day');
    assert.ok(lit(presetView('down', t)) > 0.7, 'looking down: the afternoon, the Sun high');
    assert.ok(lit(presetView('night', t)) < -0.5, 'the night side');
    const v = presetView('station', t);
    const elevation = Math.asin(lit(v)) / RAD;
    assert.ok(elevation > 3 && elevation < 9, `the Sun low over the horizon (${elevation.toFixed(1)}°)`);
    // In the picture (16:9, the field of view across): right and up as shares of the half-width.
    const k = Math.tan((v.fov * RAD) / 2), ahead = dot(sun, v.fwd);
    const x = dot(sun, C.rightOf(v)) / ahead / k, y = dot(sun, v.up) / ahead / k;
    assert.ok(ahead > 0 && x > -0.8 && x < -0.1 && y > 0 && y < 0.5, `the Sun in the picture's upper left (${x.toFixed(2)}, ${y.toFixed(2)})`);
  }
});

test("the Moon's heights and the star map are read back as they were packed", async () => {
  // Heights in steps of 2 m, each row as differences along it.
  const rows = [[0, 2, -4], [10, 10, 12]];
  const deltas = new Int16Array(rows.flatMap((r) => r.map((v, i) => v - (i ? r[i - 1] : 0))));
  const head = Buffer.alloc(12);
  head.write('MHT1', 0, 'latin1'); head.writeInt32LE(3, 4); head.writeInt32LE(2, 8);
  const moon = await decodeMoonHeights(new Uint8Array(Buffer.concat([head, deflateSync(Buffer.from(deltas.buffer))])), (z) => new Uint8Array(inflateSync(z)));
  assert.deepEqual([moon.w, moon.h], [3, 2]);
  assert.deepEqual([...moon.km].map((v) => Math.round(v * 1e6) / 1e6), rows.flat().map((v) => v * 0.002));
  // Stars: the gaps between the texels they stand in, where in each (sixteenths across, then down), three bytes of light.
  const at = [5, 9, 100], sub = [0x00, 0xf8, 0x4c], light = [1, 2, 3, 4, 5, 6, 255, 8, 9];
  const gaps = new Uint32Array(at.map((v, i) => v - (i ? at[i - 1] : 0)));
  const sh = Buffer.alloc(16);
  sh.write('STP2', 0, 'latin1'); sh.writeInt32LE(3, 4); sh.writeInt32LE(64, 8); sh.writeInt32LE(32, 12);
  const stars = await decodeStarPoints(new Uint8Array(Buffer.concat([sh, deflateSync(Buffer.concat([Buffer.from(gaps.buffer), Buffer.from(sub), Buffer.from(light)]))])), (z) => new Uint8Array(inflateSync(z)));
  assert.deepEqual([stars.w, stars.h, [...stars.light]], [64, 32, light]);
  // (Texel 100 of a map 64 wide: column 36, row 1; 4/16 across and 12/16 down, at the middle of its sixteenth.)
  assert.deepEqual([...stars.x], [5 + 0.5 / 16, 9 + 15.5 / 16, 36 + 4.5 / 16]);
  assert.deepEqual([...stars.y], [0.5 / 16, 8.5 / 16, 1 + 12.5 / 16]);
  assert.equal(starLight(0), 2 ** -16);
  assert.equal(starLight(255), 2 ** 10);
  await assert.rejects(decodeMoonHeights(new Uint8Array(16), (z) => z), /not in the expected form/);
});

test('rings just given to a world are brought into view where they cannot be seen, whole and from the side their star lights; where they are seen the camera stays (D1209)', () => {
  const edge = (v: C.View, outer: number, aspect: number) => {
    // (The outer edge all round: how far out it lies in the picture, 1 its side or its top.)
    const right = C.rightOf(v), t = Math.tan((v.fov * Math.PI) / 360); let most = 0;
    for (let i = 0; i < 72; i++) {
      const a = (i / 36) * Math.PI, to = [outer * 6371 * Math.cos(a) - v.pos[0], outer * 6371 * Math.sin(a) - v.pos[1], -v.pos[2]] as [number, number, number], ahead = dot(to, v.fwd);
      assert.ok(ahead > 0); most = Math.max(most, Math.abs(dot(to, right)) / (ahead * t), (aspect * Math.abs(dot(to, v.up))) / (ahead * t));
    }
    return most;
  };
  for (const aspect of [0.7, 1, 2]) for (const [inner, outer] of [[1.4, 2.3], [1.35, 1.6], [2, 4]]) for (const lon of [-170, 0, 77]) for (const lit of [1, -1, 0]) {
    // From their very edge; from low over the ground, down at it; from far off, in their plane.
    for (const from of [C.overPlace(lon, 0, 3.7 * 6371, 0, -90, 58), C.overPlace(lon, 3, 3.7 * 6371, 0, -90, 58), C.overPlace(lon, 48, 900, 30, -80, 74), C.overPlace(lon, -2, 60 * 6371, 0, -90, 58)]) {
      const to = C.toSeeRings(from, inner, outer, aspect, lit)!;
      assert.ok(to, 'it moves');
      const [lo, la] = C.under(to), was = C.under(from)[1];
      assert.ok(Math.abs(lo - lon) < 1e-6, 'over the same meridian'); assert.ok(Math.abs(la) >= 12 && Math.abs(la) <= 40);
      assert.equal(Math.sign(la), lit || Math.sign(Math.round(was)) || 1, 'on the side that is lit');
      const out = edge(to, outer, aspect); assert.ok(out < 1 && out > 0.15, `whole in the picture: ${out}`);
      assert.equal(C.toSeeRings(to, inner, outer, aspect, lit), null, 'and there it stays');
    }
  }
  // The planet as it opens, from the south, looked past, or with a wide lens: they are seen, nothing moves.
  for (const v of [C.overPlace(20, 21, 2.6 * 6371, 0, -90, 58), C.overPlace(20, -30, 4 * 6371, 0, -90, 58), C.overPlace(20, 12, 5 * 6371, 0, -80, 58), C.overPlace(-60, 60, 2 * 6371, 0, -90, 84)]) assert.equal(C.toSeeRings(v, 1.4, 2.3, 1.2, 1), null);
});

test('(D1250) the hour a look of the star’s light is given: the place’s morning, for its night lines the evening; on the same day; none where it is so already or never is', () => {
  const day = Date.UTC(2000, 0, 1), min = 60_000, over = (lon: number, lat: number) => (t: number) => 90 - arc(subSolar(new Date(t)), [lon, lat]);
  for (let lon = -180; lon < 180; lon += 24) for (const lat of [-35, 0, 45]) {
    const h = over(lon, lat), night = [0, 6, 12, 18].map((x) => day + x * 60 * min).find((t) => h(t) < -10)!, noon = [0, 4, 8, 12, 16, 20].map((x) => day + x * 60 * min).find((t) => h(t) > 10)!;
    const t = C.hourBy(h, night, day)!, d = C.hourBy(h, noon, day, true)!;
    assert.ok(t >= day && t < day + 86_400_000 && d >= day && d < day + 86_400_000, 'the same day');
    assert.ok(h(t) > (lat > 40 ? 15 : 35) && h(t) < 45 && h(t + 5 * min) >= h(t) - 0.05, `morning at ${lon}, ${lat}: ${h(t).toFixed(1)}`);
    assert.ok(h(d) < -25 && h(d) > -40 && h(d + 5 * min) < h(d) + 0.1, `evening at ${lon}, ${lat}: ${h(d).toFixed(1)}`);
    assert.equal(C.hourBy(h, noon, day), null, 'by day already'); assert.equal(C.hourBy(h, night, day, true), null, 'night already');
  }
  assert.equal(C.hourBy(over(20, 80), day + 43_200_000, day), null, 'a night of months'); assert.equal(C.hourBy(over(20, -80), day, day, true), null, 'a day of months');
});
