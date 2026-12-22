// Satellite colours (Map Studio, D4003): the rule from what the land is to a colour, and its place among the choices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapColour, noLand, groundColour, roughTemp, MAP_COLOURS } from '../src/terrain/mapcolour.ts';
import { PALETTES, terrainLookOf } from '../src/terrain/look.ts';

const at = (over: Partial<ReturnType<typeof noLand>>): number[] => { const out = [0, 0, 0]; mapColour({ ...noLand(), ...over }, out); return out; };
const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const near = (a: number[], b: readonly number[], tol: number) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

test('satellite colours: a new choice beside the others, the first choice untouched', () => {
  assert.equal(PALETTES.mapcolour.cover, true);
  assert.equal(PALETTES.mapcolour.own, true);
  assert.equal(PALETTES.satellite.own, undefined);
  assert.deepEqual(PALETTES.mapcolour.sea, PALETTES.natural.sea, 'the sea stays the terrain view\'s own');
  assert.deepEqual(PALETTES.natural.land[0], [0, '#3c4d3a']);
  assert.equal(terrainLookOf({ palette: 'mapcolour' })?.palette, 'mapcolour');
});

test('satellite colours: each kind of land has its colour where the plants are dense', () => {
  assert.ok(near(at({ plants: 1, rain: 1, temp: 26 }), MAP_COLOURS.rain, 0.03));
  // (D4008: needle woods lean three tenths to the leaf woods' green even where it is cold: one family of green.)
  assert.ok(near(at({ plants: 1, conif: 1, temp: 0 }), MAP_COLOURS.conif.map((v, q) => v + (MAP_COLOURS.mixed[q] - v) * 0.3), 0.03));
  const forest = at({ plants: 1, rain: 1, temp: 26 }), steppe = at({ plants: 0.5, grass: 1, temp: 10 }), sand = at({ plants: 0, temp: 25 });
  assert.ok(lum(forest) < lum(steppe) && lum(steppe) < lum(sand), 'forest darkest, sand lightest');
  assert.ok(forest[1] > forest[0] && forest[1] > forest[2], 'forest is green');
  assert.ok(sand[0] > sand[1] && sand[1] > sand[2], 'sand is warm');
});

test('satellite colours: bare ground keeps its tone inside a band, so the relief reads on it', () => {
  const dark = groundColour(0.1, 0.08, 0.07, 0, [0, 0, 0]).slice(), light = groundColour(0.98, 0.95, 0.9, 0, [0, 0, 0]).slice();
  assert.ok(lum(dark) > 0.25 && lum(light) < 0.75, 'neither black nor white');
  assert.ok(lum(light) > lum(dark), 'its variety kept');
});

test('satellite colours: lasting snow is white, and plants change the colour steadily', () => {
  assert.ok(near(at({ plants: 0.2, snow: 1, temp: -10 }), MAP_COLOURS.snow, 1e-6));
  let last = at({ plants: 0, grass: 1 });
  for (let p = 0.05; p <= 1.001; p += 0.05) {
    const c = at({ plants: p, grass: 1 });
    assert.ok(Math.max(...c.map((v, i) => Math.abs(v - last[i]))) < 0.06, 'no jump');
    last = c;
  }
});

test('satellite colours: the rough warmth falls with latitude and with height', () => {
  assert.ok(roughTemp(0, 0) > roughTemp(45, 0) && roughTemp(45, 0) > roughTemp(45, 3000));
  assert.ok(roughTemp(28, 6000) < 0, 'the high Himalaya is frozen');
});
