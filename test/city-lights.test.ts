// The city lights of a planet of the user's own (Map Studio, D4032 to D4034): kept with its map as one step of Undo and leaving the
// map itself as it is; painted, rubbed out and set at a click; where towns would stand on a planet's land, the same always.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { copyMap } from '../src/domain/map-ops.ts';
import { contentRevision, settingsButLook } from '../src/domain/globe-look.ts';
import { worldSettings } from '../src/world-model/world-settings.ts';
import { invertDiffs, type MapSpaceRow } from '../src/world-model/schema.ts';
import {
  apartOn, BRUSH_KM, cleanLights, LIGHT_COLOUR, lightsOf, PEOPLE_H, PEOPLE_W, peopleOf, PeoplePicture, PLAIN_LIGHTS, setLights, withoutUnder, withPlace, type LightPlace,
} from '../src/domain/city-lights.ts';
import { settle, SETTLE_KM, waysBetween, type SettleLand } from '../src/terrain/settle.ts';

const R = 6371;
const row = (w: World, id: string): MapSpaceRow => w.get('map_space', id)!;
/** The dot of the people's picture a place lies in, and what it holds: painted, round own cities, how near one is, rubbed out. */
const dot = (p: PeoplePicture, lon: number, lat: number): number[] => {
  const x = Math.floor(((lon + 180) / 360) * PEOPLE_W) % PEOPLE_W, y = Math.min(PEOPLE_H - 1, Math.floor(((90 - lat) / 180) * PEOPLE_H));
  return [...p.bytes.subarray(4 * (y * PEOPLE_W + x), 4 * (y * PEOPLE_W + x) + 4)];
};

// ---------------------------------------------------------------- as the project keeps them
test('whatever was stored is made valid: a map from before has its cities lit and nothing painted', () => {
  assert.deepEqual(cleanLights(undefined), PLAIN_LIGHTS);
  assert.deepEqual(cleanLights({ around: 'many', people: 7, places: [[1, 2]], colour: 'amber' }), PLAIN_LIGHTS);
  const l = cleanLights({ cities: false, around: 9, people: [{ r: 1, v: 4, p: [190, 95, 3] }, { r: 90, v: 0.5, p: [] }, null], places: [[-190, 10, 1], [5, 6, 7e9]], colour: '#ABCDEF', land: -2 });
  assert.deepEqual(l, { cities: false, around: 1, people: [{ r: BRUSH_KM[0], v: 1, p: [-170, 90] }], places: [[170, 10, 500], [5, 6, 40_000_000]], colour: '#abcdef', land: 0 });
});

test('a change of the lights is one step of Undo, is written short, leaves the map as it is, and goes with a copy of it', () => {
  const w = new World(), id = cmd.seedProject(w, 'Earth').result.spaceId, before = row(w, id).settings, drawn = contentRevision(w), but = settingsButLook(row(w, id));
  const r = setLights(w, id, { people: [{ r: 251.4, v: 0.456, p: [10.12345, 20.98765] }], places: [[1.23456, 2.34567, 100_000.4]] }, 'Paint city lights');
  assert.deepEqual((worldSettings(row(w, id)).globe as { lights: unknown }).lights, { people: [{ r: 251, v: 0.46, p: [10.12, 20.99] }], places: [[1.23, 2.35, 100_000]] });
  assert.equal(contentRevision(w), drawn);
  assert.equal(settingsButLook(row(w, id)), but);
  const twin = copyMap(w, id).result;
  assert.deepEqual(lightsOf(row(w, twin)).places, [[1.23, 2.35, 100_000]]);
  // (As they were before: nothing is written of what is plain.)
  setLights(w, id, { people: [], places: [], colour: LIGHT_COLOUR });
  assert.ok(!row(w, id).settings.includes('"lights"'));
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(row(w, id).settings, before);
});

// ---------------------------------------------------------------- the brush
test('painted: full along the stroke, fewer and fewer some way past its ring, none farther out; rubbed out it stays dark, up to the ring; painted over, it is lit again', () => {
  const p = new PeoplePicture(R);
  p.replay([{ r: 300, v: 0.6, p: [10, 20, 20, 20] }]);
  assert.equal(dot(p, 15, 20)[0], Math.round(255 * 0.6));
  const off = [150, 300, 400].map((km) => dot(p, 15, 20 + km / 111.2)[0] / (255 * 0.6));
  assert.ok(off[0] > 0.8 && off[1] > 0.3 && off[1] < 0.5 && off[2] > 0 && off[2] < 0.15, `${off} of it at 150, 300 and 400 km`);
  assert.equal(dot(p, 15, 20 + 480 / 111.2)[0], 0);
  // (A stroke that crosses itself lays its people once.)
  const twice = new PeoplePicture(R);
  twice.replay([{ r: 300, v: 0.6, p: [10, 20, 20, 20, 10, 20] }]);
  assert.deepEqual(twice.bytes, p.bytes);
  p.replay([{ r: 200, v: 0, p: [15, 20] }]);
  assert.deepEqual([dot(p, 15, 20)[0], dot(p, 15, 20)[3]], [0, 255]);
  assert.equal(dot(p, 15, 20 + 215 / 111.2)[3], 0);
  assert.equal(dot(p, 10, 20)[0], Math.round(255 * 0.6));
  p.replay([{ r: 200, v: 0.3, p: [15, 20] }]);
  assert.deepEqual([dot(p, 15, 20)[0], dot(p, 15, 20)[3]], [Math.round(255 * 0.3), 0]);
});

test('a stroke as it is made is the stroke as it is kept, laid again: over the date line and by a pole too', () => {
  for (const way of [[[170, 10], [176, 12], [182, 14], [-172, 15]], [[0, 86], [90, 88], [170, 89]], [[25.64, 63.44], [25.7, 63.44], [29, 62]]] as const) {
    const live = new PeoplePicture(R);
    live.replay([{ r: 500, v: 0.4, p: [0, 0] }]);
    live.begin(260, 0.7);
    let low = PEOPLE_H, top = 0;
    for (const [lon, lat] of way) { const rows = live.to(lon, lat); if (rows) { low = Math.min(low, rows[0]); top = Math.max(top, rows[1]); } }
    const s = live.end()!, again = new PeoplePicture(R);
    again.replay([{ r: 500, v: 0.4, p: [0, 0] }, s]);
    assert.deepEqual(live.bytes, again.bytes);
    // (Only the rows it says it changed did.)
    const other = new PeoplePicture(R);
    other.replay([{ r: 500, v: 0.4, p: [0, 0] }]);
    for (let y = 0; y < PEOPLE_H; y++) if (y < low || y >= top) for (let k = 4 * y * PEOPLE_W; k < 4 * (y + 1) * PEOPLE_W; k++) if (live.bytes[k] !== other.bytes[k]) assert.fail(`row ${y} is changed, and it was not said`);
  }
});

test('the finest brush always says something, on a planet of any size', () => {
  for (const km of [1700, R, 2 * R]) for (let i = 0; i < 40; i++) {
    const p = new PeoplePicture(km), lon = -180 + i * 9.013, lat = -80 + i * 4.017;
    p.replay([{ r: BRUSH_KM[0], v: 1, p: [lon, lat] }]);
    let most = 0;
    for (let k = 0; k < p.bytes.length; k += 4) most = Math.max(most, p.bytes[k]);
    assert.ok(most > 200, `${most} at ${lon}, ${lat} on ${km} km`);
  }
});

test('single towns: one more, the same one set anew, and those rubbed out', () => {
  const one = withPlace([], [179.9, 0, 5000], 20, R);
  assert.deepEqual(withPlace(one, [-179.98, 0.05, 90_000], 20, R), [[-179.98, 0.05, 90_000]]);
  const two = withPlace(one, [178, 0, 90_000], 20, R);
  assert.equal(two.length, 2);
  assert.deepEqual(withoutUnder(two, { r: 60, v: 0, p: [170, 0, -179.9, 0] }, R), [[178, 0, 90_000]] satisfies LightPlace[]);
  assert.ok(Math.abs(apartOn(R, [0, 0], [0, 90]) - (Math.PI / 2) * R) < 1);
});

test('round the user\'s own cities live the more people the greater they are, and none where that is turned off', () => {
  const p = new PeoplePicture(R), town = { lon: -60, lat: 10, people: peopleOf(4.4) }, capital = { lon: 40, lat: -10, people: peopleOf(7) };
  p.setRound([town, capital], 0.4);
  const by = (c: { lon: number; lat: number }, km: number) => dot(p, c.lon + km / (111.2 * Math.cos((c.lat * Math.PI) / 180)), c.lat)[1];
  assert.ok(by(capital, 60) > by(town, 60) && by(town, 60) > by(town, 160));
  assert.equal(by(town, 2000), 0);
  assert.ok(dot(p, 40, -10)[2] > 240);
  p.setRound([town, capital], 0);
  assert.equal(by(capital, 60), 0);
  assert.ok(!p.round && dot(p, 40, -10)[2] > 240);
});

// ---------------------------------------------------------------- where people would live
/** Two lands in a sea: one round (0, 10), a chain of heights along its middle and a river down its south; one small round (120, -40). */
function island(): SettleLand {
  const width = 720, height = 360, km = new Float32Array(width * height), water = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const lon = (x + 0.5) / 2 - 180, lat = 90 - (y + 0.5) / 2, a = 1 - Math.hypot(lon / 26, (lat - 10) / 18), b = 1 - Math.hypot((lon - 120) / 9, (lat + 40) / 7), h = Math.max(a, b);
    km[y * width + x] = h > 0 ? 0.6 * h + (a > 0 ? 3.4 * Math.exp(-(((lat - 14) / 2.5) ** 2)) * Math.min(1, 3 * a) : 0) : 4 * h;
    water[y * width + x] = h > 0 ? 0 : 255;
  }
  return { radiusKm: R, width, height, km, coverW: width, coverH: height, water, rivers: { lines: [[[2, 12], [3, 6], [4, 0], [4, -7]]], ranks: [0] } };
}
const RAD = 180 / Math.PI;
const place = (at: Float32Array, k: number): [number, number] => [Math.atan2(at[3 * k + 1], at[3 * k]) * RAD, Math.asin(at[3 * k + 2]) * RAD];

test('towns stand on the land alone, low and by the water more than high up, and the same land has the same towns', () => {
  const land = island(), s = settle(land), again = settle(island());
  assert.deepEqual(s, again);
  assert.ok(s.n > 1000, `${s.n} towns`);
  assert.equal(s.from.length, SETTLE_KM.length + 1);
  let sea = 0, low = 0, high = 0;
  for (let k = 0; k < s.n; k++) {
    const [lon, lat] = place(s.at, k), x = Math.min(719, Math.floor((lon + 180) * 2)), y = Math.floor((90 - lat) * 2), i = y * 720 + x;
    if (land.water[i]) sea++;
    if (Math.abs(lon) < 15 && Math.abs(lat - 14) < 1.5) high += s.mass[k]; else if (Math.abs(lon) < 15 && Math.abs(lat - 3) < 1.5) low += s.mass[k];
  }
  assert.ok(sea < 0.01 * s.n, `${sea} of ${s.n} in the sea`);
  assert.ok(low > 3 * high, `${low} on the plain, ${high} in the heights`);
  // (Each road joins two towns.)
  assert.ok(s.roads > 500 && s.ends.length === 2 * s.roads);
  for (const e of s.ends) assert.ok(e < s.n);
});

test('the ways between the user\'s own cities go over land by towns, and none crosses the sea', () => {
  const s = settle(island()), dir = (lon: number, lat: number) => [Math.cos(lat / RAD) * Math.cos(lon / RAD), Math.cos(lat / RAD) * Math.sin(lon / RAD), Math.sin(lat / RAD)];
  const ways = waysBetween(s, Float32Array.from([...dir(-4, 3), ...dir(4, 4), ...dir(120, -40)]));
  assert.equal(ways.length, 1);
  for (const way of ways) for (let i = 0; i + 1 < way.length; i += 2) assert.ok(Math.abs(way[i]) < 27 && Math.abs(way[i + 1] - 10) < 19, `${way[i]}, ${way[i + 1]}`);
});
