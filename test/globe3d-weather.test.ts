// An invented planet's weather for the globe's clouds (step 3 of the overhaul, D1060): how much cloud its own
// setting asks and where its climate puts it; its storm belts and its storms' size by its turning, size and air; the
// storms by lot, the same for the same planet; and the pictures by place the card makes its clouds from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  coverAsked, coverByMonth, circulationOf, stormsOf, prepareWeather, prepareSteps, weatherFields, weatherSteps, meanWind, windField, latOfRow, turnover, holdMm,
  EARTH_OMEGA, FIELD_W, FIELD_H, WIND_W, WIND_H, TRACE_STEPS, type WeatherSpec, thinAir, flowField, evened, FLOW_ROUND,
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
  // (D1171: small ones, so that none holds the page: hundreds of them, and a planet's weather made ready in more than two a month.)
  assert.ok(n > 20 * TRACE_STEPS, `${n} steps`);
  let ready = 0;
  for (const g = prepareSteps(spec()); !g.next().done;) ready++;
  assert.ok(ready > 24, `${ready} steps to make it ready`);
  assert.deepEqual(r.value.a, f.a); assert.deepEqual(r.value.paths, f.paths);
});

test('by kind of world: a slow turner has weather without storm belts, a world with one face to its star its thick cloud under the star; a brighter cloud where the planet\'s clouds are brighter', () => {
  for (const more of [{ hadleyDeg: 90, cells: 1, omega: EARTH_OMEGA / 240 }, { locked: true, hadleyDeg: 90, cells: 1 }] as Partial<WeatherSpec>[]) {
    const s = spec(more), f = weatherFields(prepareWeather(s), s.lambda[0]);
    let most = 0, least = 1, over = 0, towers = 0;
    for (let k = 0; k < f.b.length; k += 4) { most = Math.max(most, f.b[k]); least = Math.min(least, f.b[k]); if (f.b[k] > 0.5) over++; towers = Math.max(towers, f.b[k + 3]); }
    // (A slow turner: no belt anywhere. One face to its star: the rising air about the point under the star stands
    // in the belts' place, a round field some 40 degrees wide and nowhere else, its towers in the middle.)
    const share = over / (f.b.length / 4);
    if (more.locked) { assert.ok(most > 0.95 && least < 1e-3 && share > 0.02 && share < 0.25, `${most} ${least} ${share}`); assert.ok(towers > 0.5, `${towers}`); }
    else assert.equal(most, 0);
    for (const v of f.a) assert.ok(Number.isFinite(v));
  }
  assert.ok(weatherFields(prepareWeather(spec({ cloudAlbedo: 0.7 })), 0).bright > weatherFields(prepareWeather(spec()), 0).bright);
  // (One face to its star: far more of the sky covered under the star than at the day's edge or over the night
  // side, and as much in all as the planet's setting asks.)
  {
    const s = spec({ locked: true, hadleyDeg: 90, cells: 1 }), by = coverByMonth(s), c = by.cover[0], at = (lat: number, lon: number) => c[Math.floor(((90 - lat) / 180) * s.H) * s.W + Math.floor(((lon + 180) / 360) * s.W)];
    assert.ok(at(0, 0) > at(0, 90) + 0.25 && at(0, 0) > at(0, 179) + 0.25 && at(30, 20) > at(30, -120), `${at(0, 0)} ${at(0, 90)} ${at(0, 179)}`);
    let sum = 0, weight = 0;
    for (const m of by.cover) for (let j = 0; j < s.H; j++) { const w = Math.cos(latOfRow(j, s.H) * Math.PI / 180); for (let i = 0; i < s.W; i++) { sum += m[j * s.W + i] * w; weight += w; } }
    assert.ok(Math.abs(sum / weight - by.asked) < 0.01, `${sum / weight} ${by.asked}`);
  }
  // (Thin air holds thin cloud: veils at Mars's pressure, the Earth's own from half a bar up.)
  assert.equal(thinAir(1), 1); assert.equal(thinAir(0.5), 1); assert.ok(thinAir(0.006) < 0.15 && thinAir(0.006) >= 0.1); assert.ok(thinAir(0.1) > thinAir(0.02));
  assert.ok(weatherFields(prepareWeather(spec({ pressureBar: 0.006 })), 0).bright < 0.2 * weatherFields(prepareWeather(spec()), 0).bright);
});

// ---- The app's side (src/ui/globe-weather.ts): which planets have weather, and what it is made from.
import { hasWeather, weatherFrom, generatedWeather, ownClouds, cloudWidthAsked, OWN_CLOUDS_DEFAULT, WEATHER_W, WEATHER_H } from '../src/ui/globe-weather.ts';
import { newDefinition, PRESETS, type PresetId } from '../src/planet/model/definition.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { cleanLooks, cleanSettings, planetLookOf, DEFAULT_SETTINGS, PLANET_LOOK_KEYS } from '../src/globe3d/settings.ts';
import { PLANET_PRESETS, type PlanetParams } from '../src/terrain/planet.ts';

/** A planet's model results made up by cell: sea in the west, land in the east rising to 3 km; warm, wetter at the equator. */
function products(level: number) {
  const mesh = meshAt(level), n = mesh.n, heights = new Float32Array(n), monthly = new Float32Array(12 * n), precipMonthly = new Float32Array(12 * n), currents = new Float32Array(n);
  for (let c = 0; c < n; c++) {
    const x = mesh.xyz[3 * c], y = mesh.xyz[3 * c + 1], z = mesh.xyz[3 * c + 2], lon = Math.atan2(y, x), lat = Math.asin(Math.max(-1, Math.min(1, z)));
    heights[c] = lon < 0 ? -3000 : 3000 * Math.cos(lat);
    for (let m = 0; m < 12; m++) { monthly[m * n + c] = 27 - 45 * Math.sin(lat) ** 2; precipMonthly[m * n + c] = 20 + 180 * Math.exp(-((lat / 0.15) ** 2)); }
  }
  return { temperature: { heights }, climate: { monthly, precipMonthly, currents } };
}

test("(D1081) the winds' lines for rows of cloud: the same all along the wind, changing across it by its speed; round a storm closed; none on a world with one face to its star; the weather's numbers evened", () => {
  const c = circulationOf(spec()), R = 6371, dy = (Math.PI / FIELD_H) * R;
  // (No storms: the lines lie along the latitudes, and from row to row the function changes by the mean wind's speed times the way.)
  const calm = flowField(c, [], R, 0);
  assert.equal(calm.length, 2 * FIELD_W * FIELD_H);
  for (const lat of [-52, -35, -12, 8, 30, 47]) {
    const j = Math.round((90 - lat) / 180 * FIELD_H - 0.5), p = j * FIELD_W + 100, q = (j + 1) * FIELD_W + 100, u = meanWind(c, latOfRow(j, FIELD_H)), v = meanWind(c, latOfRow(j + 1, FIELD_H));
    assert.equal(calm[2 * p], calm[2 * (p + 37)]);
    assert.ok(Math.abs((calm[2 * p] - calm[2 * q]) / dy - -(u + v) / 2) < 1e-3 * (1 + Math.abs(u)), `the step at ${lat}`);
    assert.ok(Math.abs(calm[2 * p + 1] - Math.abs(u)) < 0.6, `the speed at ${lat}: ${calm[2 * p + 1]} against ${u}`);
  }
  // (With its storms: about a storm's middle the wind is the storm's own, some of its v; everything stays finite and the same for the same moment.)
  const w = prepareWeather(spec()), stormy = flowField(w.circulation, w.storms, R, 6), again = flowField(w.circulation, w.storms, R, 6);
  assert.deepEqual(stormy, again);
  let most = 0; for (let p = 0; p < FIELD_W * FIELD_H; p++) { assert.ok(Number.isFinite(stormy[2 * p]) && stormy[2 * p + 1] >= 0); most = Math.max(most, stormy[2 * p + 1]); }
  assert.ok(w.storms.length > 0 && most > 15 && most < 90, `the strongest wind ${most}`);
  // (A round of the lines' count is FLOW_ROUND dots at 1 m/s: at the strongest wind still some dots.)
  assert.ok(FLOW_ROUND / most > 5);
  assert.ok(flowField({ ...c, locked: true }, w.storms, R, 0).every((v) => v === 0));
  // (The weather of a moment carries them, and its numbers evened: a single place's value spread round, the whole kept, what is not asked untouched.)
  const f = weatherFields(w, spec().lambda[3], 6);
  assert.equal(f.flow.length, 2 * FIELD_W * FIELD_H); assert.equal(f.soft.b.length, f.b.length);
  for (let p = 0; p < FIELD_W * FIELD_H; p += 97) { assert.equal(f.soft.a[4 * p], f.a[4 * p]); assert.equal(f.soft.a[4 * p + 1], f.a[4 * p + 1]); }
  const one = new Float32Array(4 * 32 * 40); one[4 * (20 * 32 + 5) + 2] = 1; one[4 * (20 * 32 + 5)] = 1;
  const e = evened(one, 32, 40, [false, false, true, false]);
  let sum = 0; for (let p = 0; p < 32 * 40; p++) sum += e[4 * p + 2];
  assert.ok(Math.abs(sum - 1) < 1e-5 && e[4 * (20 * 32 + 5) + 2] < 0.05 && e[4 * (20 * 32 + 5)] === 1, `the whole ${sum}, the middle ${e[4 * (20 * 32 + 5) + 2]}`);
  // (Round: as much three places east as three places south, and nearly as much on the slant at the same distance.)
  assert.ok(Math.abs(e[4 * (20 * 32 + 8) + 2] - e[4 * (23 * 32 + 5) + 2]) < 1e-7 && e[4 * (22 * 32 + 7) + 2] > 0.9 * e[4 * (20 * 32 + 8) + 2]);
});

test('which planets have weather the globe makes clouds from: those with air, clouds asked for, and ground not too hot for water clouds', () => {
  const without = (Object.keys(PRESETS) as PresetId[]).filter((k) => !hasWeather(newDefinition(k, 5))).sort();
  // (A hothouse's deck, and a scorched world's steam, are another thing: not made here.)
  assert.deepEqual(without, ['airless', 'hothouse', 'lava', 'scorched'], 'of the Planet Studio\'s kinds, all but these');
  for (const k of ['earthlike', 'ocean', 'desert', 'frozen', 'tidally-locked', 'inactive'] as PresetId[]) assert.ok(hasWeather(newDefinition(k, 5)), k);
  const none = newDefinition('earthlike', 5); none.atmosphere.clouds = 0;
  assert.ok(!hasWeather(none), 'no clouds asked for: none made');
  const thin = newDefinition('earthlike', 5); thin.atmosphere.pressureBar = 0.0002;
  assert.ok(!hasWeather(thin), 'hardly any air: none');
});

test("a planet's weather from its model's results: its months by place, its sea and heights, its turning, its cloud setting", () => {
  const def = newDefinition('earthlike', 5), level = 3, p = products(level);
  const w = weatherFrom(def, level, p.temperature, p.climate)!;
  assert.ok(w, 'an Earth-like planet has weather');
  assert.equal(w.W, WEATHER_W); assert.equal(w.H, WEATHER_H);
  assert.equal(w.temp.length, 12); assert.equal(w.rain.length, 12); assert.equal(w.lambda.length, 12);
  assert.equal(w.temp[0].length, WEATHER_W * WEATHER_H);
  const at = (a: Float32Array, lon: number, lat: number) => a[Math.floor(((90 - lat) / 180) * WEATHER_H) * WEATHER_W + Math.floor(((lon + 180) / 360) * WEATHER_W)];
  assert.ok(at(w.sea, -90, 0) > 0.9 && at(w.sea, 90, 0) < 0.1, 'sea where its heights lie under the sea');
  assert.ok(Math.abs(at(w.heightKm, 90, 0) - 3) < 0.3 && at(w.heightKm, -90, 0) === 0, 'heights in km, none under the sea');
  assert.ok(at(w.temp[3], 90, 0) > at(w.temp[3], 90, 70) + 20, 'its months\' temperatures by place');
  assert.ok(at(w.rain[3], -90, 0) > 4 * at(w.rain[3], -90, 40), 'and its rain');
  assert.equal(w.radiusKm, def.body.radiusKm); assert.equal(w.clouds, def.atmosphere.clouds); assert.equal(w.seed, def.seed);
  assert.ok(w.omega > 6e-5 && w.omega < 8e-5 && !w.retrograde && !w.locked, 'its turning: the Earth\'s day');
  assert.ok(w.monthDays > 29 && w.monthDays < 32, 'a twelfth of its year');
  const back = newDefinition('earthlike', 5); back.body.tiltDeg = 170;
  assert.ok(weatherFrom(back, level, p.temperature, p.climate)!.retrograde, 'tilted over: turning the other way');
  assert.equal(weatherFrom(def, level, p.temperature, p.climate, 0.2)!.clouds, 0.2, 'another cloud setting where one is meant');
  assert.equal(weatherFrom(def, level, p.temperature, { monthly: p.climate.monthly }), null, 'no rain known: none');
  assert.equal(weatherFrom(def, level, p.temperature, p.climate, 0), null, 'no clouds meant: none');
  assert.equal(weatherFrom(newDefinition('airless', 5), level, p.temperature, p.climate), null, 'no air: none');
});

test('a generated planet\'s weather by its kind: none for a barren moon or a gas giant; fewer clouds on a hot desert', () => {
  const of = (preset: string, radiusKm = 6371, sea = 0.6, warmth = 0) => generatedWeather({ ...PLANET_PRESETS.earthlike.params, preset, seed: 9 } as PlanetParams, radiusKm, sea, warmth);
  assert.equal(of('moon'), null); assert.equal(of('gas'), null);
  assert.equal(of('earthlike')!.clouds, 0.5); assert.equal(of('desert')!.clouds, 0.2); assert.equal(of('ice')!.clouds, 0.4);
  const small = of('earthlike', 2000, 0.3)!;
  assert.equal(small.def.body.radiusKm, 2000); assert.equal(small.def.water.oceanFraction, 0.3); assert.equal(small.def.seed, 9);
  assert.ok(of('earthlike', 6371, 0.6, 3)!.def.atmosphere.co2 > 1.9 * of('earthlike')!.def.atmosphere.co2, 'warmer by more of the gas that warms');
  assert.ok(hasWeather(small.def));
});

test('the switch and the kept looks: clouds as the app is built; a look kept before planets had clouds stays without them', () => {
  assert.equal(ownClouds(), OWN_CLOUDS_DEFAULT, 'nothing kept on this computer: as built');
  assert.equal(cloudWidthAsked(), null, 'the picture as wide as the card can');
  for (const k of ['clouds', 'cloudAmount', 'cloudShadows']) assert.ok((PLANET_LOOK_KEYS as readonly string[]).includes(k), `a kept look holds ${k}`);
  const { clouds: _c, cloudAmount: _a, cloudShadows: _s, ...before } = planetLookOf(DEFAULT_SETTINGS);
  const looks = cleanLooks([{ name: 'Old', look: before }, { name: 'New', look: { ...before, clouds: true, cloudAmount: 0.6, cloudShadows: false } }]);
  assert.equal(looks[0].look.clouds, false, 'kept before: its ground clear, as it was');
  assert.deepEqual([looks[1].look.clouds, looks[1].look.cloudAmount, looks[1].look.cloudShadows], [true, 0.6, false], 'kept since: as chosen');
  assert.equal(cleanSettings({}, 0).clouds, true, 'a globe not yet opened: clouds on');
});
