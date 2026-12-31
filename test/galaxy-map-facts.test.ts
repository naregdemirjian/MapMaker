// What is measured of a galaxy for its 2D map (D3063), on one whose light is known: a round disc that falls off evenly; and where
// lines of bearing, rings and distances meet a sheet's edge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atRing, factsOf, PARSEC, round3, saysSuns } from '../src/space/galaxy-map-facts.ts';
import { bearingOf, bearingsOn, degreeStep, leastDegree, nearestWay, ringsOn, saysLevel, stepsOn, wayOut } from '../src/space/galaxy-map-frame.ts';
import { type MapLayers, measured, toByte } from '../src/space/galaxy-map-layers.ts';
import { lightRound } from '../src/space/galaxy-map-luminous.ts';
import type { GalaxySettings } from '../src/space/galaxy.ts';

const near = (a: number, b: number, by: number, what = ''): void => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);
const n = 768, half = 65000, radius = 60000, MIDDLE = 900, FALLS = 8000, settings = { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true, layout: 2 } as unknown as GalaxySettings;
/** A disc of old light, 900 Suns a square parsec in the middle, a third of it (e) every 8,000 light-years on; young light on its right half alone, if told so. */
function disc(young = 0): MapLayers {
  const cells = new Uint8Array(4 * n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * 2 * half, y = (0.5 - (j + 0.5) / n) * 2 * half, r = Math.hypot(x, y); cells.set([toByte('old', MIDDLE * Math.exp(-r / FALLS)), toByte('young', x > 0 && r < 50000 ? young : 0), 0, 0], 4 * (j * n + i)); }
  return { key: `disc ${young}`, n, half, cells, radius, ...measured(cells, n, half, radius) };
}

test('what is measured of a galaxy is what it was made with: its light, how far out half of it lies, how fast it falls, the lines of equal light', () => {
  const f = factsOf(disc(), settings, [])!; assert.ok(f); const all = 2 * Math.PI * MIDDLE * (FALLS / PARSEC) ** 2;
  near(f.light / all, 1, 0.03, 'its light'); near(f.falls! / FALLS, 1, 0.03, 'its fall'); near(f.half / (1.678 * FALLS), 1, 0.03, 'half its light'); near(f.rim / (FALLS * Math.log(MIDDLE)), 1, 0.03, 'its rim');
  for (const r of [5000, 20000, 40000]) near(atRing(f, 'old', r) / (MIDDLE * Math.exp(-r / FALLS)), 1, 0.05, `at ${r}`); near(f.at(0, -15000)[0] / (MIDDLE * Math.exp(-15 / 8)), 1, 0.05, 'at a place');
  // (each line of equal light is a circle where there is so much, and each 2.512 times the one before)
  assert.ok(f.levels.length >= 7); f.levels.forEach(({ value, rings }, i) => { if (i) near(value / f.levels[i - 1].value, 2.512, 0.001); assert.equal(rings.length, 1); if (value > 400) return; const want = FALLS * Math.log(MIDDLE / value); for (let q = 0; q < rings[0].length; q += 2) near(Math.hypot(rings[0][q], rings[0][q + 1]), want, 0.02 * want + 150, `the line of ${value}`); });
  assert.deepEqual([...f.has], ['old'], 'no dust, no gas, no young stars: a map says none');
});

test('how much light lies which way: the same all round for a round disc; more to the side where the young stars are', () => {
  const even = lightRound(factsOf(disc(), settings, [])!, radius), more = lightRound(factsOf(disc(20), settings, [])!, radius); near(Math.max(...even.old), 1, 1e-9); for (const v of even.old) near(v, 1, 0.03); assert.ok(even.young.every((v) => v < 0.02));
  // (0° is to the right, and they count round to the left)
  const count = more.young.length, sum = (from: number, to: number): number => { let s = 0; for (let d = from; d < to; d++) s += more.young[(((Math.round((d * count) / 360) % count) + count) % count)]; return s; }; assert.ok(sum(-80, 80) > 50 * Math.max(1e-9, sum(100, 260))); near(Math.max(...more.old.map((v, i) => v + more.young[i])), 1, 1e-9);
});

test('a number is said as it is told: Suns, distances, light', () => {
  assert.deepEqual([21.3e9, 4.26e9, 1.2e12, 3e6, 950].map(saysSuns), ['21 billion', '4.3 billion', '1.2 trillion', '3.0 million', '950']); assert.deepEqual([20183, 149700, 87, 6.4].map(round3), ['20,200', '150,000', '87', '6']); assert.deepEqual([1, 2.512, 15.85, 630.9].map(saysLevel), ['1', '2.5', '16', '630']);
  assert.deepEqual([[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, y]) => bearingOf(x, y)), [0, 90, 180, 270], 'to the right, up, to the left, down');
});

test('lines of bearing, rings and steps of distance meet the edge where they do, however the map lies', () => {
  const e = [20, 30, 1880, 1090] as const, on = (x: number, y: number, side: number): void => { near(side % 2 ? x : y, [e[1], e[2], e[3], e[0]][side], 1e-6, 'on its side'); assert.ok(x >= e[0] - 1e-6 && x <= e[2] + 1e-6 && y >= e[1] - 1e-6 && y <= e[3] + 1e-6); };
  for (const middle of [[950, 560], [300, 1500], [-4000, 200]] as const) for (const turn of [0, 0.7, -2]) {
    const o = { middle, turn }; for (const c of bearingsOn(o, e, 5)) { on(c.x, c.y, c.side); const d = ((turn - Math.atan2(c.y - middle[1], c.x - middle[0])) * 180) / Math.PI - c.at; near(Math.abs(Math.sin((d * Math.PI) / 360)), 0, 1e-6, 'its bearing'); }
    for (const c of ringsOn(o, e, 130, 1000)) { on(c.x, c.y, c.side); near(Math.hypot(c.x - middle[0], c.y - middle[1]), 130 * c.at, 1e-6, 'its ring'); } for (const c of stepsOn(o, e, 85)) { on(c.x, c.y, c.side); near(c.side % 2 ? middle[1] - c.y : c.x - middle[0], 85 * c.at, 1e-6, 'its step'); }
  }
  assert.equal(bearingsOn({ middle: [950, 560], turn: 0 }, e, 5).length, 72, 'from within, each bearing once'); assert.equal(wayOut(e, 900, 500), null); const out = wayOut(e, 5000, 560)!; assert.equal(out.side, 1); near(out.x, e[2], 1e-6); near(out.y, 560, 1e-6);
  // (steps of degrees stand no closer than asked for)
  const least = leastDegree({ middle: [950, 560], turn: 0 }, e); assert.ok(degreeStep(least, 40) * least >= 40); assert.ok(degreeStep(1000, 40) <= 0.05);
});

test('(D3075) the place of a value on its line of equal light: the point in sight that lies nearest to a bearing, as a search through all of them finds it', () => {
  let seed = 7; const lot = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647; let found = 0, none = 0;
  for (let k = 0; k < 40; k++) {
    // (a ring that goes in and out, begun anywhere and running either way)
    const m = 3 * (20 + Math.floor(300 * lot())), from = 7 * lot(), way = lot() < 0.5 ? 1 : -1, ring = new Float32Array(2 * m); for (let i = 0; i < m; i++) { const a = from + (way * 2 * Math.PI * (i + 0.4 * lot())) / m, r = 20000 * (1 + 0.3 * Math.sin(3 * a)); ring[2 * i] = r * Math.cos(a); ring[2 * i + 1] = r * Math.sin(a); }
    const edge = 26000 * (2 * lot() - 1), good = (i: number): boolean => k % 4 === 0 || ring[2 * i] > edge;
    for (let q = 0; q < 30; q++) {
      const want = 20 * (lot() - 0.5), off = (i: number): number => { const d = Math.atan2(ring[2 * i + 1], ring[2 * i]) - want; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }; let best = -1; for (let i = 0; i < m; i += 3) if (good(i) && (best < 0 || off(i) < off(best))) best = i;
      const i = nearestWay(ring, want, 0.2, good); if (best < 0 || off(best) > 0.2) { assert.equal(i, null); none++; } else { assert.ok(i !== null && good(i) && i % 3 === 0); near(off(i), off(best), 1e-9); found++; }
    }
  } assert.ok(found > 500 && none > 100, `${found} found, ${none} not`); assert.equal(nearestWay([], 0, 0.2, () => true), null);
});
