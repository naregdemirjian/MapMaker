// Satellite colours on invented planets (Map Studio, D4005): the land from a climate, a quick planet's picture, a
// simulated planet's from its climate model's pictures, and land painted by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landFromClimate, climateMapColour, mapColour, moistureOf, snowCover, MAP_COLOURS } from '../src/terrain/mapcolour.ts';
import { planetMapColours, climateMapColours, tableColour, MAP_BIOMES } from '../src/terrain/mapcolour-planet.ts';
import type { ClimatePicture } from '../src/terrain/mapcolour-climate.ts';
import { biomeColours, climateOf, BIOMES } from '../src/terrain/biomes.ts';
import { paintedCover, coverNow, coverMade } from '../src/terrain/cover.ts';
import { generatePlanet, type PlanetParams } from '../src/terrain/planet.ts';

const lum = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const near = (a: readonly number[], b: readonly number[], tol: number) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

test('satellite colours, planets: a climate gives its kind of land, one kind giving way to the next by degrees', () => {
  const rain = landFromClimate(26, 0.9), desert = landFromClimate(25, 0.05), boreal = landFromClimate(0, 0.7), ice = landFromClimate(-25, 0.5);
  assert.ok(rain.rain > 0.8 && rain.plants > 0.9);
  assert.ok(desert.plants < 0.05 && desert.rain + desert.mixed + desert.conif < 0.01);
  assert.ok(boreal.conif > 0.8);
  assert.equal(ice.snow, 1);
  assert.ok(near(climateMapColour(-25, 0.5), MAP_COLOURS.snow.map((v) => v * 255), 1));
  assert.ok(lum(climateMapColour(26, 0.9)) < lum(climateMapColour(25, 0.45)) && lum(climateMapColour(25, 0.45)) < lum(climateMapColour(25, 0.05)), 'rainforest darker than savanna, savanna darker than desert');
  let worst = 0;
  for (let w = -30; w <= 30; w += 2) for (let m = 0; m < 1; m += 0.02) { const a = climateMapColour(w, m), b = climateMapColour(w, m + 0.02), c = climateMapColour(w + 0.5, m); worst = Math.max(worst, ...a.map((v, q) => Math.max(Math.abs(v - b[q]), Math.abs(v - c[q])))); }
  assert.ok(worst < 40, `no hard edge between kinds of land (largest step ${worst})`);
  assert.ok(moistureOf(2500, 26) > 0.7 && moistureOf(150, 26) < 0.15 && moistureOf(400, 10) > 0.3 && moistureOf(400, 10) < 0.5);
});

test('satellite colours, planets: a quick planet is coloured by its own climate; a world without life keeps its bare ground', () => {
  const params: PlanetParams = { seed: 7, preset: 'earthlike', sea: 0.68, continents: 5, mountains: 1, roughness: 0.5, ice: 0.15 };
  const grid = generatePlanet(params, 256);
  const own = planetMapColours(grid, 6371, climateOf(params)), was = biomeColours(grid, 6371, climateOf(params));
  assert.equal(own.length, was.length);
  let differ = 0, white = 0, green = 0;
  for (let k = 0; k < own.length; k += 4) {
    if (grid.data[k / 4] * grid.step <= 0) continue;
    if (Math.abs(own[k] - was[k]) + Math.abs(own[k + 1] - was[k + 1]) + Math.abs(own[k + 2] - was[k + 2]) > 12) differ++;
    if (own[k] > 220 && own[k + 2] > 220) white++;
    if (own[k + 1] > own[k] + 10 && own[k + 1] > own[k + 2] + 10) green++;
  }
  assert.ok(differ > 1000, 'its own colours, not the present look\'s');
  assert.ok(white > 50 && green > 500, 'ice caps and green land');
  const moon: PlanetParams = { ...params, preset: 'moon' };
  assert.deepEqual(planetMapColours(grid, 1737, climateOf(moon)), biomeColours(grid, 1737, climateOf(moon)));
  // Through the cover: a kept key of its own, and painted land in this look's colours.
  const a = coverNow(grid, 'g', 6371, climateOf(params)), b = coverNow(grid, 'g', 6371, climateOf(params), true);
  assert.notEqual(a.key, b.key);
  // (D4018: each found again where made; what is not made is not started.)
  assert.equal(coverMade('g', 6371, climateOf(params)), a);
  assert.equal(coverMade('g', 6371, climateOf(params), true), b);
  assert.equal(coverMade('another', 6371, climateOf(params), true), null);
  assert.deepEqual(b.pixels, own);
  assert.ok(near(MAP_BIOMES.rainforest, [0x20, 0x4b, 0x23], 6) && !near(MAP_BIOMES.desert, BIOMES.desert, 10));
  assert.equal(paintedCover(b, [], 6371, true), b);
});

test('satellite colours, planets: a simulated planet from its climate model\'s pictures, its frozen seas kept', () => {
  const n = 4, pixels = new Uint8Array(4 * n).fill(7);
  pixels[3] = 255; pixels[7] = 0; pixels[11] = 128; pixels[15] = 9;
  const out = climateMapColours(pixels, Float32Array.of(26, 25, 0, 5), Float32Array.of(2600, 80, 500, 600), Float32Array.of(0, 0, 0.2, 0.99));
  assert.deepEqual([out[3], out[7], out[11], out[15]], [255, 0, 128, 9], 'the alpha (where the sea lies frozen) is the planet\'s own');
  assert.ok(near([...out.slice(0, 3)], MAP_COLOURS.rain.map((v) => v * 255), 12), 'hot and wet: rainforest');
  assert.ok(out[4] > out[6] + 40 && lum([...out.slice(4, 7)]) > 120, 'hot and dry: sand');
  assert.ok(out[10] > out[8] - 5 && lum([...out.slice(8, 11)]) < 90, 'cold and wet: needle forest');
  assert.ok(near([...out.slice(12, 15)], MAP_COLOURS.snow.map((v) => v * 255), 3), 'ice nearly all year: white');
});

test('satellite colours, planets: (D4022) from afar the planet\'s own rock under its snow: a dry world\'s old sea floors, ground scorched dry', () => {
  const pixels = new Uint8Array(4 * 4).fill(255), temp = Float32Array.of(25, 25, 25, 25), rain = Float32Array.of(0, 0, 0, 0), ice = Float32Array.of(0, 0, 0, 0.99);
  const plain = climateMapColours(pixels, temp, rain, ice, false);
  const picture = { width: 4, height: 1, tone: Float32Array.of(0.76, 1.08, 1, 0.76), baked: Float32Array.of(0, 0, 0, 0, 0, 0, 0, 0, 0.3, 0.2, 0.1, 1, 0, 0, 0, 0) } as unknown as ClimatePicture;
  const out = climateMapColours(pixels, temp, rain, ice, false, 0, { width: 4, picture });
  for (let q = 0; q < 3; q++) {
    assert.ok(Math.abs(out[q] - 0.76 * plain[q]) <= 1, 'an old sea floor: darker by its basalt');
    assert.ok(Math.abs(out[4 + q] - Math.min(255, 1.08 * plain[4 + q])) <= 1, 'an old continent: a little paler');
    assert.ok(Math.abs(out[8 + q] - [0.3, 0.2, 0.1][q] * 255) <= 1, 'scorched dry: its rock\'s own colour');
    assert.ok(Math.abs(out[12 + q] - plain[12 + q]) <= 2, 'under lasting ice: white as before');
  }
  assert.deepEqual(climateMapColours(pixels, temp, rain, ice, false, 0, { width: 4, picture: { width: 4, height: 1 } as unknown as ClimatePicture }), plain);
});

test('satellite colours, planets: (D4015) the pictures read from a table have the rule\'s own colours to one step', () => {
  // Every climate from a frozen world to a hot one, dry to wet, past the table's ends; with plants and without.
  const temp: number[] = [], rain: number[] = [];
  for (let t = -70; t <= 60; t += 0.37) for (const r of [0, 3, 7, 12, 40, 110, 190, 270, 350, 480, 640, 900, 1400, 2600, 9000]) { temp.push(t); rain.push(r); }
  const n = temp.length, c = [0, 0, 0];
  for (const plants of [true, false]) {
    const out = climateMapColours(new Uint8Array(4 * n), Float32Array.from(temp), Float32Array.from(rain), null, plants);
    for (let k = 0; k < n; k++) {
      const t = Math.fround(temp[k]), l = landFromClimate(t, moistureOf(rain[k], t), undefined, true);
      if (!plants) { l.plants = 0; l.rain = 0; l.mixed = 0; l.conif = 0; }
      l.snow *= snowCover(rain[k]);
      mapColour(l, c);
      assert.ok(near([...out.slice(4 * k, 4 * k + 3)], c.map((v) => v * 255), 1.5), `${temp[k].toFixed(2)} °C, ${rain[k]} mm, plants ${plants}: ${out.slice(4 * k, 4 * k + 3)} for ${c.map((v) => (v * 255).toFixed(1))}`);
    }
  }
  // A quick planet's low ground, by its own rule.
  for (let t = -12; t <= 40; t += 0.37) for (let m = 0; m <= 1; m += 0.0131) {
    mapColour(landFromClimate(t, m), c);
    assert.ok(near(tableColour('quick', t, m), c.map((v) => v * 255), 1.5), `${t.toFixed(2)} °C, moisture ${m.toFixed(3)}: ${tableColour('quick', t, m)} for ${c.map((v) => (v * 255).toFixed(1))}`);
  }
});
