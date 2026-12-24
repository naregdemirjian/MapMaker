// An invented planet's weather for the globe's clouds (step 3 of the overhaul, D1060): how much cloud its own
// setting asks and where its climate puts it; its storm belts and its storms' size by its turning, size and air; the
// storms by lot, the same for the same planet; and the pictures by place the card makes its clouds from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  coverAsked, coverByMonth, circulationOf, stormsOf, prepareWeather, weatherFields, weatherSteps, meanWind, windField, latOfRow, turnover, holdMm,
  EARTH_OMEGA, FIELD_W, FIELD_H, WIND_W, WIND_H, TRACE_STEPS, type WeatherSpec,
} from '../src/globe3d/weather.ts';

const W = 64, H = 32, DEG = Math.PI / 180;
/**
 * A small planet's climate by place: sea but for a continent between 60°W and 60°E; warm at the equator and cold at
 * the poles; rain along the equator and in two belts of middle latitude, little under 25° and over the land.
 */
function spec(more: Partial<WeatherSpec> = {}): WeatherSpec {
  const n = W * H, sea = new Float32Array(n), heightKm = new Float32Array(n), currents = new Float32Array(n), temp: Float32Array[] = [], rain: Float32Array[] = [], lambda: number[] = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const lon = -180 + ((i + 0.5) * 360) / W, land = Math.abs(lon) < 60 && Math.abs(latOfRow(j, H)) < 70; sea[j * W + i] = land ? 0 : 1; heightKm[j * W + i] = land ? 0.6 : 0; }
  for (let m = 0; m < 12; m++) {
    const t = new Float32Array(n), p = new Float32Array(n), season = Math.cos(((m - 6.5) / 12) * 2 * Math.PI);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const lat = latOfRow(j, H), k = j * W + i;
      t[k] = 28 - 50 * Math.sin(lat * DEG) ** 2 + 6 * season * Math.sin(lat * DEG);
      p[k] = (220 * Math.exp(-((lat / 7) ** 2)) + 90 * Math.exp(-(((Math.abs(lat) - 48) / 12) ** 2)) + 8) * (sea[k] ? 1 : 0.6);
    }
    temp.push(t); rain.push(p); lambda.push(((m + 0.5) / 12) * 2 * Math.PI);
  }
  return {
    W, H, temp, rain, lambda, monthDays: 30.4, sea, heightKm, currents,
    radiusKm: 6371, omega: EARTH_OMEGA, retrograde: false, locked: false, hadleyDeg: 35.1, cells: 3, gravity: 1, scaleHeightKm: 8.5,
    clouds: 0.5, cloudAlbedo: 0.45, seed: 7, ...more,
  };
}
/** The mean of a picture by place, by area. */
function mean(c: ArrayLike<number>, w = W, h = H, k = 1, at = 0): number {
  let s = 0, a = 0;
  for (let j = 0; j < h; j++) { const wj = Math.cos(latOfRow(j, h) * DEG); for (let i = 0; i < w; i++) { s += c[k * (j * w + i) + at] * wj; a += wj; } }
  return s / a;
}

test('how much cloud: what the planet\'s own setting asks, over the planet and the year; none at nought, all at one', () => {
  assert.equal(coverAsked(0), 0);
  assert.equal(coverAsked(1), 1);
  // (The Earth's setting, a half: some two thirds of the sky, as the Earth has.)
  assert.ok(Math.abs(coverAsked(0.5) - 0.646) < 0.001);
  for (let s = 0.05; s < 1; s += 0.05) assert.ok(coverAsked(s) > coverAsked(s - 0.05));
  for (const clouds of [0.1, 0.25, 0.5, 0.8]) {
    const c = coverByMonth(spec({ clouds }));
    assert.equal(c.cover.length, 12);
    const year = c.cover.reduce((s, m) => s + mean(m) / 12, 0);
    assert.ok(Math.abs(year - coverAsked(clouds)) < 0.004, `a setting of ${clouds}: ${year.toFixed(3)} for ${coverAsked(clouds).toFixed(3)}`);
    for (const m of c.cover) for (const v of m) assert.ok(v >= 0 && v <= 1);
  }
  const none = coverByMonth(spec({ clouds: 0 }));
  assert.ok(none.cover.every((m) => m.every((v) => v === 0)));
});

test('where the cloud is: more where the planet\'s rain falls and over its cool seas, less over its dry land', () => {
  const s = spec(), c = coverByMonth(s).cover[3];
  const at = (lat: number, lon: number) => c[Math.round((90 - lat) / (180 / H) - 0.5) * W + Math.round((lon + 180) / (360 / W) - 0.5)];
  // (The wet equator against the dry belt beside it, over the sea and over the land.)
  assert.ok(at(1, 150) > at(22, 150) + 0.05, 'the rain belt over the sea');
  assert.ok(at(1, 0) > at(22, 0) + 0.05, 'the rain belt over the land');
  // (The storm belt's sea against the dry subtropical land.)
  assert.ok(at(48, 150) > at(22, 0) + 0.2);
  // (Sea against land at the same latitude: the sea has more.)
  assert.ok(at(22, 150) > at(22, 0) + 0.05);
  // (The air's turnover: nought without rain, toward one in a downpour, and warm air holds more water.)
  assert.equal(turnover(0, 20), 0);
  assert.ok(turnover(300, 27) > 0.9 && turnover(30, 27) < turnover(30, 5));
  assert.ok(holdMm(27) === 48 && holdMm(40) === holdMm(30) && holdMm(0) < holdMm(20));
});

test('the storm belts and the storms\' size by the planet: the Earth\'s one belt of eight lows; more belts and smaller storms on a fast turner; none on a slow one', () => {
  const earth = circulationOf(spec());
  assert.deepEqual(earth.belts.map((b) => Math.round(b * 10) / 10), [48.8]);
  assert.ok(Math.abs(earth.size - 1) < 0.001 && earth.spin === 1 && !earth.locked);
  assert.deepEqual(earth.round, [8]);
  assert.ok(Math.abs(earth.hours - 48) < 0.1);
  assert.ok(Math.abs(earth.eddies - 1) < 0.001);
  // A planet turning three times as fast, with five cells: two belts of west wind, storms a third the size, more of them.
  const fast = circulationOf(spec({ omega: 3 * EARTH_OMEGA, hadleyDeg: 20, cells: 5 }));
  assert.equal(fast.belts.length, 2);
  assert.ok(fast.belts[0] > 20 && fast.belts[0] < fast.belts[1] && fast.belts[1] < 90);
  assert.ok(fast.size < 0.6 && fast.round[0] > 12);
  assert.ok(fast.hours < earth.hours && fast.eddies > earth.eddies);
  // A larger planet with the Earth's day: the same storms, more of them round its belt.
  const large = circulationOf(spec({ radiusKm: 2 * 6371 }));
  assert.ok(Math.abs(large.size - 1) < 0.001 && large.round[0] === 16);
  // Deeper air (a larger scale height), weaker gravity: larger storms.
  assert.ok(circulationOf(spec({ scaleHeightKm: 17 })).size > 1.3);
  // A small world: no storm wider than a third of its radius.
  assert.ok(circulationOf(spec({ radiusKm: 1500 })).size <= 0.33 * 1.5 + 1e-9);
  // A slow turner (one cell to the pole): no belts, no storms of that kind.
  const slow = circulationOf(spec({ omega: EARTH_OMEGA / 240, hadleyDeg: 90, cells: 1 }));
  assert.deepEqual(slow.belts, []);
  assert.deepEqual(slow.round, []);
  // One turning the other way: its winds and storms the other way round.
  assert.equal(circulationOf(spec({ retrograde: true })).spin, -1);
  // One face to its star: no belts; the air drawn to the point under the star.
  const locked = circulationOf(spec({ locked: true, hadleyDeg: 90, cells: 1 }));
  assert.ok(locked.locked && locked.belts.length === 0);
});

test('the storms by lot: the same for the same planet, others for another; lows in the belts turning as the hemisphere and the spin say', () => {
  const c = circulationOf(spec()), a = stormsOf(c, 7), b = stormsOf(c, 7), other = stormsOf(c, 8);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, other);
  // (Sixteen lows that live and die: eight in each hemisphere's belt, turning left in the north and right in the south.)
  const lows = a.filter((s) => s.life > 0 && s.r > 500);
  assert.equal(lows.length, 16);
  for (const s of lows) { assert.ok(Math.abs(s.lat) > 37 && Math.abs(s.lat) < 86); assert.equal(s.turn, Math.sign(s.lat)); assert.ok(s.east > 0); assert.ok(s.r > 400 && s.r < 2400); }
  const back = stormsOf(circulationOf(spec({ retrograde: true })), 7).filter((s) => s.life > 0 && s.r > 500);
  for (const s of back) { assert.equal(s.turn, -Math.sign(s.lat)); assert.ok(s.east < 0); }
  // A slow turner has none of them, only small whirls; a world with one face to its star, whirls that stay.
  assert.ok(stormsOf(circulationOf(spec({ hadleyDeg: 90, cells: 1 })), 7).every((s) => s.r <= 600));
  const still = stormsOf(circulationOf(spec({ locked: true })), 7);
  assert.ok(still.length === 40 && still.every((s) => s.life === 0 && s.east === 0));
});

test('the winds: west winds in the storm belt, east winds in the tropics, the other way on a world turning the other way; toward the star\'s point on a locked one', () => {
  const c = circulationOf(spec());
  assert.ok(meanWind(c, 48) > 5 && meanWind(c, -48) > 5);
  assert.ok(meanWind(c, 10) < 0 && meanWind(c, -10) < 0);
  const back = circulationOf(spec({ retrograde: true }));
  assert.ok(meanWind(back, 48) < -5 && meanWind(back, 10) > 0);
  const f = windField(c, stormsOf(c, 7), 6371, 0);
  assert.equal(f.length, 3 * WIND_W * WIND_H);
  for (const v of f) assert.ok(Number.isFinite(v) && Math.abs(v) < 120);
  // (A wind is along the ground: at right angles to the place's own direction.)
  for (const [i, j] of [[10, 20], [100, 64], [200, 100]]) {
    const lat = latOfRow(j, WIND_H) * DEG, lon = (-180 + ((i + 0.5) * 360) / WIND_W) * DEG, k = 3 * (j * WIND_W + i);
    const up = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
    const along = f[k] * up[0] + f[k + 1] * up[1] + f[k + 2] * up[2];
    assert.ok(Math.abs(along) < 0.05 * (Math.hypot(f[k], f[k + 1], f[k + 2]) + 1), `along the ground at ${i}, ${j}`);
  }
  // One face to its star: on the ring a quarter round from the star's point, the air moves toward that point.
  const lc = circulationOf(spec({ locked: true })), lf = windField(lc, [], 6371, 0);
  const j = WIND_H / 2, i = Math.round(((90 + 180) / 360) * WIND_W), k = 3 * (j * WIND_W + i);
  assert.ok(lf[k] > 1, 'toward the point under the star (longitude 0, on the equator)');
});

test('the weather of a moment for the card: pictures by place, within their ranges; the same for the same planet and moment; in steps as in one go', () => {
  const s = spec(), w = prepareWeather(s), f = weatherFields(w, s.lambda[3]);
  assert.equal(f.W, FIELD_W); assert.equal(f.H, FIELD_H);
  assert.equal(f.steps, TRACE_STEPS);
  assert.equal(f.paths.length, 4 * FIELD_W * FIELD_H * (TRACE_STEPS + 1));
  for (const p of [f.a, f.b, f.c]) { assert.equal(p.length, 4 * FIELD_W * FIELD_H); for (const v of p) assert.ok(Number.isFinite(v)); }
  // (The cover asked is the month's of the climate: its mean over the planet near what the setting asks.)
  const cover = mean(f.a, FIELD_W, FIELD_H, 4, 2);
  assert.ok(Math.abs(cover - f.cover) < 0.01 && Math.abs(cover - coverAsked(0.5)) < 0.08, `cover ${cover.toFixed(3)}`);
  // (Sea and land as told; the storm belt's share high in its belt and nought at the equator.)
  const at = (p: Float32Array, lat: number, lon: number, ch: number) => p[4 * (Math.round((90 - lat) / (180 / FIELD_H) - 0.5) * FIELD_W + Math.round((lon + 180) / (360 / FIELD_W) - 0.5)) + ch];
  assert.ok(at(f.a, 0, 150, 3) > 0.9 && at(f.a, 0, 0, 3) < 0.1);
  assert.ok(at(f.b, 50, 150, 0) > 0.6 && at(f.b, 0, 150, 0) < 0.05);
  assert.ok(at(f.c, 0, 0, 0) > 0.4 && at(f.c, 0, 150, 0) < 0.05);
  // (The air's paths: no step longer than a storm's wind can carry it.)
  let far = 0;
  for (let k = 0; k < f.paths.length; k += 4) far = Math.max(far, Math.hypot(f.paths[k], f.paths[k + 1], f.paths[k + 2]));
  assert.ok(far > 0.01 && far < 1.2, `the farthest the air came: ${far.toFixed(3)} of the planet's radius`);
  // The same again: the same numbers. Another month: another cover. Another seed: other storms, other paths.
  const again = weatherFields(prepareWeather(spec()), s.lambda[3]);
  assert.deepEqual(again.a, f.a); assert.deepEqual(again.paths, f.paths);
  assert.notDeepEqual(weatherFields(w, s.lambda[9]).a, f.a);
  assert.notDeepEqual(weatherFields(prepareWeather(spec({ seed: 8 })), s.lambda[3]).paths, f.paths);
  // In steps (as the app takes them, between two of its pictures): the same result, in more than a few steps.
  const steps = weatherSteps(w, s.lambda[3]);
  let n = 0, r = steps.next();
  while (!r.done) { n++; r = steps.next(); }
  assert.ok(n >= TRACE_STEPS);
  assert.deepEqual(r.value.a, f.a); assert.deepEqual(r.value.paths, f.paths);
});

test('by kind of world: a slow turner and a world with one face to its star have weather without storm belts; a brighter cloud where the planet\'s clouds are brighter', () => {
  for (const more of [{ hadleyDeg: 90, cells: 1, omega: EARTH_OMEGA / 240 }, { locked: true, hadleyDeg: 90, cells: 1 }] as Partial<WeatherSpec>[]) {
    const s = spec(more), f = weatherFields(prepareWeather(s), s.lambda[0]);
    let belt = 0;
    for (let k = 0; k < f.b.length; k += 4) belt = Math.max(belt, f.b[k]);
    assert.equal(belt, 0);
    for (const v of f.a) assert.ok(Number.isFinite(v));
  }
  assert.ok(weatherFields(prepareWeather(spec({ cloudAlbedo: 0.7 })), 0).bright > weatherFields(prepareWeather(spec()), 0).bright);
});
