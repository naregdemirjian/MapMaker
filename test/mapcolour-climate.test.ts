// Satellite colours on an invented planet close in (Map Studio, D4009): the rule fed from the planet's own climate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { climateCells, climatePatch, growingWarmth, landTable, snowLineOf, CLIMATE_N, SNOW_FLOOR, SNOW_NONE, TREE_WARMTH, type ClimatePicture } from '../src/terrain/mapcolour-climate.ts';
import { bandsOf, bandColours, gridColourer, gridColours } from '../src/terrain/mapcolour-close.ts';
import { climateMapColour, moistureOf, MAP_COLOURS } from '../src/terrain/mapcolour.ts';
import type { DetailGrid } from '../src/terrain/detail.ts';

/** Twelve months round a mean, the warmest `season` above it. */
const months = (mean: number, season: number): number[] => Array.from({ length: 12 }, (_, m) => mean + season * Math.cos((2 * Math.PI * (m - 6.5)) / 12));
const even = (year: number): number[] => Array(12).fill(year / 12);

/** One climate everywhere: the year's mean at sea level, the warmest month this much above it, the year's rain. */
function climate(mean: number, season: number, rain: number, more: Partial<ClimatePicture> = {}): ClimatePicture {
  const W = 64, H = 32, f = (v: number) => new Float32Array(W * H).fill(v);
  return { width: W, height: H, mean: f(mean), grow: f(growingWarmth(mean, mean + season)), snow: f(snowLineOf(months(mean, season), even(rain), 6.5)), rain: f(rain), ice: f(0), lapse: 6.5, radiusKm: 6371, plants: true, frozen: null, ...more };
}
/** A mountain side: heights rising evenly from the sea's level in the west to `top` in the east. */
function slope(top: number, width = 240, height = 16): DetailGrid {
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = (top * x) / (width - 1);
  return { width, height, step: 1, data, west: 10, north: 20.04, dLon: 0.005, dLat: 0.005, z: 9, key: 'test' } as unknown as DetailGrid;
}
const REGION = { west: 10, south: 19.9, east: 11.3, north: 20.1 };
const at = (out: Uint8Array, g: DetailGrid, m: number, top: number): number[] => { const i = 4 * (Math.floor(g.height / 2) * g.width + Math.round((m / top) * (g.width - 1))); return [out[i], out[i + 1], out[i + 2], out[i + 3]]; };
const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const isSnow = (c: number[]) => c.slice(0, 3).every((v, q) => Math.abs(v - MAP_COLOURS.snow[q] * 255) < 8);

test('a planet\'s snow line: the Earth\'s glaciers\' line where seasons are, the freezing level where none, none without snow', () => {
  // Ohmura, Kasser and Funk 1992, of 70 glaciers: P = 645 + 296 T + 9 T², T the summer's mean at the line.
  const ohmura = (p: number) => (-296 + Math.sqrt(64396 + 36 * p)) / 18;
  for (const season of [8, 10, 14]) for (const rain of [600, 1000, 1500]) {
    const t = months(10, season), h = snowLineOf(t, even(rain), 6.5), summer = (t[5] + t[6] + t[7]) / 3 - (6.5 * h) / 1000;
    assert.ok(Math.abs(summer - ohmura(rain)) < 1.3, `season ${season}, ${rain} mm: the summer at the line ${summer.toFixed(1)} beside ${ohmura(rain).toFixed(1)}`);
  }
  // More snow, a lower line; a steeper fall of warmth with height, a lower line.
  assert.ok(snowLineOf(months(10, 10), even(2500), 6.5) < snowLineOf(months(10, 10), even(300), 6.5) - 500);
  assert.ok(snowLineOf(months(10, 10), even(1000), 8) < snowLineOf(months(10, 10), even(1000), 5) - 500);
  // No cold season (the wet tropics): near the year's freezing level.
  const tropics = snowLineOf(months(27, 1), even(2500), 6.5);
  assert.ok(Math.abs(tropics - 27000 / 6.5) < 300, `the wet tropics' line ${Math.round(tropics)} m`);
  // Nothing falls: no snow below the highest ground a planet has; a frozen world: snow at any height.
  assert.ok(snowLineOf(months(20, 5), even(0), 6.5) > 8500);
  assert.equal(snowLineOf(months(-40, 5), even(300), 6.5), SNOW_FLOOR);
  assert.ok(snowLineOf(months(20, 5), even(0), 6.5) <= SNOW_NONE);
});

test('a planet close in: woods climb to its own tree line, meadow and rock above, snow above its own snow line', () => {
  const top = 6000, g = slope(top), pic = climate(12, 9, 900), out = gridColours(g, climatePatch(pic, REGION));
  const treeLine = ((pic.grow[0] - TREE_WARMTH) / 6.5) * 1000, snowLine = pic.snow[0];
  assert.ok(treeLine > 1500 && treeLine < 2300 && snowLine > treeLine + 600 && snowLine < 3400, `tree line ${Math.round(treeLine)}, snow line ${Math.round(snowLine)}`);
  const woods = at(out, g, treeLine - 800, top), meadow = at(out, g, treeLine + 350, top), snow = at(out, g, snowLine + 500, top), under = at(out, g, snowLine - 400, top);
  assert.ok(lum(woods) < 95 && woods[1] > woods[0] && woods[1] > woods[2], `woods dark and green: ${woods}`);
  assert.ok(lum(meadow) > lum(woods) + 12, `above the tree line the woods are gone: ${meadow} over ${woods}`);
  assert.ok(isSnow(snow), `lasting snow above the snow line: ${snow}`);
  assert.ok(!isSnow(under), `none under it: ${under}`);
  // A warmer planet: both lines higher. A drier one of the same warmth: the snow line higher.
  const warm = climate(22, 5, 900), dry = climate(12, 9, 150);
  assert.ok(warm.snow[0] > snowLine + 1000 && warm.grow[0] > pic.grow[0] + 5);
  assert.ok(dry.snow[0] > snowLine + 400);
  assert.ok(!isSnow(at(gridColours(g, climatePatch(warm, REGION)), g, snowLine + 500, top)), 'no snow there on the warmer planet');
});

test('a planet close in: flat land as from afar; a desert stays a desert, also high up; ice caps stay', () => {
  const flat = slope(0);
  for (const [mean, season, rain] of [[26, 2, 2400], [24, 6, 120], [11, 9, 800], [-6, 14, 400]] as const) {
    const out = gridColours(flat, climatePatch(climate(mean, season, rain), REGION)), near = at(out, flat, 0, 1);
    const far = climateMapColour(mean, moistureOf(rain, mean));
    // (Beyond the tree line, the cold plain, the rule's meadow lies on the tundra: a little greener than from afar.)
    assert.ok(near.slice(0, 3).every((v, q) => Math.abs(v - far[q]) <= (mean < 0 ? 14 : 3)), `${mean} °C, ${rain} mm: near ${near.slice(0, 3)}, far ${far}`);
  }
  const g = slope(3000), desert = gridColours(g, climatePatch(climate(24, 6, 60), REGION));
  for (const m of [200, 1500, 2800]) { const v = at(desert, g, m, 3000); assert.ok(v[0] > v[1] && v[1] > v[2] && lum(v) > 110, `bare and sandy at ${m} m: ${v}`); }
  const ice = climate(-12, 10, 300), n = ice.width * ice.height;
  ice.ice = new Float32Array(n).fill(1);
  const cap = gridColours(g, climatePatch(ice, REGION));
  for (const m of [100, 1500]) assert.ok(isSnow(at(cap, g, m, 3000)), `under lasting ice white at ${m} m`);
  assert.equal(climateCells(ice)[9], SNOW_FLOOR);
});

test('a planet close in: nothing grows on a lifeless one; the rock\'s tone shows in its bare ground; frozen sea in the alpha', () => {
  const g = slope(2500), live = gridColours(g, climatePatch(climate(15, 8, 1200), REGION)), dead = gridColours(g, climatePatch(climate(15, 8, 1200, { plants: false }), REGION));
  const a = at(live, g, 300, 2500), b = at(dead, g, 300, 2500);
  assert.ok(a[1] > a[0] + 15, `green with life: ${a}`);
  assert.ok(b[0] >= b[1] && b[1] >= b[2], `bare without: ${b}`);
  const n = 64 * 32, red = new Float32Array(3 * n);
  for (let k = 0; k < n; k++) red.set([1.15, 0.9, 0.75], 3 * k);
  const plain = at(gridColours(g, climatePatch(climate(24, 6, 60), REGION)), g, 300, 2500), toned = at(gridColours(g, climatePatch(climate(24, 6, 60, { rock: red }), REGION)), g, 300, 2500);
  assert.ok(toned[0] - toned[2] > plain[0] - plain[2] + 15, `red rock, redder ground: ${toned} beside ${plain}`);
  // The land's alpha tells the map where the sea lies frozen (the far picture's own way): none here, all there.
  assert.equal(a[3], 0);
  const frozen = { width: 8, height: 4, data: new Uint8Array(32).fill(255) };
  assert.equal(at(gridColours(g, climatePatch(climate(15, 8, 1200, { frozen }), REGION)), g, 300, 2500)[3], 255);
});

test('a planet close in: the same in bands as at once, smooth along a steady slope, and its table as the far rule', () => {
  const g = slope(5000, 240, 64), patch = climatePatch(climate(12, 9, 900), REGION), whole = gridColours(g, patch);
  const out = new Uint8Array(whole.length);
  for (const j of bandsOf(g, patch, 4)) out.set(bandColours(j), 4 * j.y0 * g.width);
  assert.deepEqual(out, whole);
  let worst = 0;
  const y = 32;
  for (let x = 1; x < g.width; x++) for (let q = 0; q < 3; q++) worst = Math.max(worst, Math.abs(whole[4 * (y * g.width + x) + q] - whole[4 * (y * g.width + x - 1) + q]));
  assert.ok(worst < 40, `no jump along the slope (${worst})`);
  const col = gridColourer(g, patch);
  col.rows(0, 10); col.rows(10, g.height);
  assert.deepEqual(col.out, whole);
  const t = landTable();
  assert.equal(t.data.length, 8 * t.nw * t.nm);
  assert.equal(patch.climate!.data.length, CLIMATE_N * patch.width * patch.height);
});
