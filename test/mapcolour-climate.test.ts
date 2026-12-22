// Satellite colours on an invented planet close in (Map Studio, D4009): the rule fed from the planet's own climate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { climateCells, climatePatch, growingWarmth, landTable, snowLineOf, CLIMATE_N, SNOW_FLOOR, SNOW_NONE, TREE_WARMTH, type ClimatePicture } from '../src/terrain/mapcolour-climate.ts';
import { bandsOf, bandColours, gridColourer, gridColours } from '../src/terrain/mapcolour-close.ts';
import { landFromClimate, moistureOf, wetAir, LEAST_SNOW, MAP_COLOURS } from '../src/terrain/mapcolour.ts';
import { climateMapColours } from '../src/terrain/mapcolour-planet.ts';
import { DRY_SNOW_MM } from '../src/planet/life/kind.ts';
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

test('(D4015) a planet\'s snow line in dry lands: as on the Earth\'s dry mountains; a desert\'s heights catch some snow, its lowland none', () => {
  // The months of a place: the year's rain, `summer` of it swinging with the warmth (1: all in summer, -1: all in winter).
  const fall = (year: number, summer: number) => months(0, 1).map((v) => (year / 12) * (1 + summer * v));
  const at = (sea: number, season: number, year: number, summer: number) => snowLineOf(months(sea, season), fall(year, summer), 6.5);
  // (Their warmth brought to sea level, half the year's swing, and the fall on their glaciers; the lines as published, within some 350 m.)
  for (const [place, line, real] of [['inner Tibet', at(26.5, 11, 300, 0.9), 5900], ['Quelccaya, Peru', at(32.5, 1.5, 850, 0.7), 5300], ['the Khumbu', at(30.4, 7, 700, 0.9), 5600], ['the Alps', at(14, 8, 1700, 0), 2950]] as const)
    assert.ok(Math.abs(line - real) < 350, `${place}: ${Math.round(line)} m beside ${real}`);
  // The highest ranges keep their snow however dry the climate's own cells are (8,000 m peaks); a cold dry plain is not snowed over.
  for (const rain of [20, 60, 120]) { const l = at(31, 9, rain, 0.5); assert.ok(l > 5900 && l < 7300, `${rain} mm: ${Math.round(l)} m`); }
  // Near the poles land whose warmest month stays below freezing keeps its snow however little falls; warmer, it is bare.
  assert.ok(at(-25, 18, 36, 0.3) < -500 && at(-20, 18, 100, 0.3) < -200);
  assert.ok(at(-14, 18, 36, 0.3) > 200 && at(-4, 14, 60, 0.3) > 300, 'a polar desert with a summer bare');
  // More rain, a lower line, all the way.
  let last = Infinity;
  for (const rain of [20, 80, 200, 400, 800, 1600, 3000]) { const l = at(26, 6, rain, 0); assert.ok(l <= last + 1, `${rain} mm`); last = l; }
});

test('(D4015) a planet\'s bare ground as measured on the Earth: flat pale and steep dark, grey in the cold, dark and red at the desert\'s edge; dry snow thin at its line', () => {
  const tone = (mean: number, rain: number, top: number, m: number) => { const g = slope(top), o = gridColours(g, climatePatch(climate(mean, 6, rain), REGION)); return at(o, g, m, top); };
  const flat = tone(25, 60, 20, 10), steep = tone(25, 60, 6000, 300), cold = tone(4, 25, 20, 10), rim = tone(25, 340, 20, 10);
  assert.ok(lum(flat) > lum(steep) + 12, `flat ${flat} paler than steep ${steep}`);
  assert.ok(cold[0] - cold[2] < 0.75 * (flat[0] - flat[2]), `cold ground greyer: ${cold} beside ${flat}`);
  assert.ok(lum(rim) < lum(flat) - 8 && rim[0] / rim[2] > 1.05 * (flat[0] / flat[2]), `the edge darker and redder: ${rim} beside ${flat}`);
  // High in a desert the snow begins thin and thickens with height; in a wet land it is white at once.
  const g = slope(9000), dry = climate(27, 6, 150), wet = climate(12, 9, 900), od = gridColours(g, climatePatch(dry, REGION)), ow = gridColours(g, climatePatch(wet, REGION));
  const low = lum(at(od, g, dry.snow[0] + 260, 9000)), high = lum(at(od, g, dry.snow[0] + 1000, 9000)), below = lum(at(od, g, dry.snow[0] - 260, 9000));
  assert.ok(low > below + 25 && low < high - 15, `dry snow: ${Math.round(below)}, ${Math.round(low)}, ${Math.round(high)}`);
  assert.ok(isSnow(at(ow, g, wet.snow[0] + 260, 9000)));
  // No halo round it: under the snow the desert's ground changes only with its warmth.
  const a = at(od, g, dry.snow[0] - 300, 9000), b = at(od, g, dry.snow[0] - 900, 9000);
  assert.ok(Math.abs(lum(a) - lum(b)) < 8, `the ground under the snow even: ${a}, ${b}`);
});

test('(D4015) a planet\'s snow has soft shadow in its hollows, as the Earth\'s has from its richer relief; its ridges stay white; the same in bands', () => {
  // Ridges and valleys running north to south, 1,000 m from top to bottom, all of it above the snow line; a wet cold land.
  const g = slope(0, 240, 64), wide = 40, pic = climate(2, 8, 1200);
  const heights = g.data as unknown as Float32Array;
  for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) heights[y * g.width + x] = 4500 + 500 * Math.cos((2 * Math.PI * x) / wide);
  const patch = climatePatch(pic, REGION), whole = gridColours(g, patch), px = (x: number) => { const o = 4 * (32 * g.width + x); return [whole[o], whole[o + 1], whole[o + 2]]; };
  assert.ok(pic.snow[0] < 3800, `snow line ${Math.round(pic.snow[0])}`);
  const ridge = px(3 * wide), hollow = px(3 * wide + wide / 2);
  assert.ok(isSnow(ridge), `the ridge white: ${ridge}`);
  assert.ok(lum(hollow) < lum(ridge) - 15 && lum(hollow) > 0.6 * lum(ridge), `the hollow in soft shadow: ${hollow} beside ${ridge}`);
  const out = new Uint8Array(whole.length);
  for (const j of bandsOf(g, patch, 4)) out.set(bandColours(j), 4 * j.y0 * g.width);
  assert.deepEqual(out, whole);
});

test('(D4015) a cold world where next to nothing falls is bare, not white, as the planet\'s own kinds of land have it', () => {
  assert.equal(LEAST_SNOW, DRY_SNOW_MM);
  const g = slope(3000);
  for (const [mean, season, rain] of [[-60, 25, 0], [-60, 5, 0], [-60, 5, 3], [-25, 12, 2]] as const) {
    const out = gridColours(g, climatePatch(climate(mean, season, rain, { plants: false }), REGION));
    for (const m of [100, 1500, 2900]) assert.ok(lum(at(out, g, m, 3000)) < 170, `${mean} °C, ${rain} mm at ${m} m: ${at(out, g, m, 3000)}`);
  }
  // Where some snow falls the same cold land lies under it, thinly where little does; an ice sheet is white whatever falls.
  const cold = (rain: number, ice = 0) => { const pic = climate(-60, 5, rain, { plants: false }); pic.ice.fill(ice); return at(gridColours(g, climatePatch(pic, REGION)), g, 1500, 3000); };
  assert.ok(isSnow(cold(40)) && isSnow(cold(0, 1)), `${cold(40)}, ice ${cold(0, 1)}`);
  assert.ok(lum(cold(10)) > lum(cold(3)) + 25 && lum(cold(10)) < lum(cold(40)) - 25, `thin snow: ${cold(3)}, ${cold(10)}, ${cold(40)}`);
  // From afar the same.
  const far = (rain: number) => [...climateMapColours(new Uint8Array(4), Float32Array.of(-60), Float32Array.of(rain), null, false)].slice(0, 3);
  assert.ok(lum(far(0)) < 170 && lum(far(3)) < 170 && isSnow(far(40)), `from afar ${far(0)}, ${far(3)}, ${far(40)}`);
});

test('(D4017) a pole that never thaws is white on a world with open sea, however little falls there; bare on a world without', () => {
  // The whole planets' falls as the engine has them: all sea frozen 7 mm, a world lit on one side alone 45, the driest other 760.
  const even1 = (mm: number) => new Float32Array(64 * 32).fill(mm);
  assert.deepEqual([0, 7, 45, 760].map((mm) => wetAir(even1(mm), 64, 32)), [0, 0, 1, 1]);
  // (By area: the same fall on the rows by the poles alone counts for little, on the equator's for much.)
  const rows = (from: number, to: number) => even1(0).map((_, k) => (Math.floor(k / 64) >= from && Math.floor(k / 64) < to ? 200 : 0));
  assert.ok(wetAir(rows(0, 4), 64, 32) < 0.05 && wetAir(rows(14, 18), 64, 32) > 0.5);
  // Planet 11's pole: 28 °C below freezing in the year's mean, 5 below in its warmest month, 3 to 9 mm a year.
  const g = slope(600), pole = (mean: number, season: number, rain: number, elsewhere: number) => {
    const pic = climate(mean, season, rain, { plants: true });
    // (The rows of the region keep their own fall; the rest of the planet has `elsewhere`.)
    for (let k = 0; k < pic.rain.length; k++) if (Math.abs(Math.floor(k / 64) - 12) > 4) pic.rain[k] = elsewhere;
    return at(gridColours(g, climatePatch(pic, REGION)), g, 300, 600);
  };
  for (const rain of [0.5, 3, 6, 9]) {
    assert.ok(isSnow(pole(-28, 23, rain, 1000)), `${rain} mm on a world with open sea: ${pole(-28, 23, rain, 1000)}`);
    if (rain < 5) assert.ok(lum(pole(-28, 23, rain, 0)) < 170, `${rain} mm on a world without: ${pole(-28, 23, rain, 0)}`);
    // Land that thaws in summer stays bare there.
    assert.ok(lum(pole(-12, 20, rain, 1000)) < 170, `${rain} mm where it thaws: ${pole(-12, 20, rain, 1000)}`);
  }
  // From afar the same.
  const far = (t: number, rain: number, wet: number) => [...climateMapColours(new Uint8Array(4), Float32Array.of(t), Float32Array.of(rain), null, true, wet)].slice(0, 3);
  assert.ok(isSnow(far(-28, 3, 1)) && lum(far(-28, 3, 0)) < 170 && lum(far(-8, 3, 1)) < 170, `from afar ${far(-28, 3, 1)}, ${far(-28, 3, 0)}, ${far(-8, 3, 1)}`);
});

test('(D4015) the wind bares the ridges of a dry land, seen from afar too; a wet range keeps the snow on its crests', () => {
  // Ridges 1,000 m high and 20 km apart in cells of 1 km, their crests 350 m over the snow line.
  const wide = 20, region = { west: 10, south: 19, east: 12, north: 20.1 };
  const crest = (pic: ClimatePicture) => {
    const g = { ...slope(0, 160, 64), dLon: 0.01, dLat: 0.01 }, line = climateCells(pic)[9];
    for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) g.data[y * g.width + x] = line - 150 + 500 * Math.cos((2 * Math.PI * x) / wide);
    const o = gridColours(g, climatePatch(pic, region)), i = 4 * (32 * g.width + 4 * wide);
    return lum([o[i], o[i + 1], o[i + 2]]);
  };
  const wet = crest(climate(12, 9, 1100)), dry = crest(climate(27, 6, 150));
  assert.ok(wet > 225 && dry < wet - 60, `a wet crest ${Math.round(wet)}, a dry one ${Math.round(dry)}`);
});

test('(D4015) a simulated planet\'s belts between desert and forest: steppe where the Earth has it, forest where the Earth has it; quick planets as before', () => {
  const woods = (temp: number, rain: number) => { const l = landFromClimate(temp, moistureOf(rain, temp), undefined, true); return l.rain + l.mixed + l.conif; };
  // (Year's mean and rain: the steppe and savanna of Volgograd, Denver, Regina, Kano, N'Djamena; the forests of Moscow, Hamburg, Manaus, Hangzhou.)
  for (const [n, t, r] of [['Volgograd', 8.2, 350], ['Denver', 10, 370], ['Kano', 26, 870], ["N'Djamena", 28, 510]] as const) assert.ok(woods(t, r) < 0.2, `${n}: ${woods(t, r).toFixed(2)}`);
  for (const [n, t, r] of [['Moscow', 5.8, 700], ['Hamburg', 9.5, 740], ['Manaus', 27, 2300], ['Hangzhou', 17, 1440]] as const) assert.ok(woods(t, r) > 0.8, `${n}: ${woods(t, r).toFixed(2)}`);
  assert.ok(woods(3, 390) < 0.6, `Regina: ${woods(3, 390).toFixed(2)}`);
  // A quick planet's rule, its moisture on its own scale, is the one it had.
  const l = landFromClimate(10, 0.46);
  assert.ok(l.mixed + l.conif > 0.5, `${(l.mixed + l.conif).toFixed(2)}`);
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
    const far = climateMapColours(new Uint8Array(4), Float32Array.of(mean), Float32Array.of(rain), null);
    // (Beyond the tree line, the cold plain, the rule's meadow lies on the tundra: a little greener than from afar. And
    // the far picture knows no slopes: its bare ground has the mean slope's tone, a little darker than flat ground's, D4015.)
    assert.ok(near.slice(0, 3).every((v, q) => Math.abs(v - far[q]) <= (mean < 0 ? 14 : rain < 200 ? 11 : 3)), `${mean} °C, ${rain} mm: near ${near.slice(0, 3)}, far ${far.slice(0, 3)}`);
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
  let worst = 0, edge = 0;
  const y = 32, line = climate(12, 9, 900).snow[0], jump = (x: number) => Math.max(...[0, 1, 2].map((q) => Math.abs(whole[4 * (y * g.width + x) + q] - whole[4 * (y * g.width + x - 1) + q])));
  // (D4015: the snow ends at a line as sharp as the cells, two to six of them; all else goes smoothly.)
  for (let x = 1; x < g.width; x++) { const m = (5000 * x) / (g.width - 1); if (Math.abs(m - line) > 250) worst = Math.max(worst, jump(x)); else if (jump(x) > 12) edge++; }
  assert.ok(worst < 40, `no jump along the slope (${worst})`);
  assert.ok(edge >= 2 && edge <= 6, `the snow's edge ${edge} cells wide`);
  const col = gridColourer(g, patch);
  col.rows(0, 10); col.rows(10, g.height);
  assert.deepEqual(col.out, whole);
  const t = landTable();
  assert.equal(t.data.length, 8 * t.nw * t.nm);
  assert.equal(patch.climate!.data.length, CLIMATE_N * patch.width * patch.height);
});
