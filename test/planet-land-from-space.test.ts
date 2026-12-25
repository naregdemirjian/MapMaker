// (Map Studio, D4028) A quick Ice and a quick Volcanic planet's land seen from space: ice throughout, and red ground,
// as on their maps; every other kind of quick planet as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { biomeColours, climateOf, landClimateOf } from '../src/terrain/biomes.ts';
import { planetMapColours } from '../src/terrain/mapcolour-planet.ts';
import { coverNow, coverMade } from '../src/terrain/cover.ts';
import { generatePlanet, planetParamsOf, PLANET_PRESETS } from '../src/terrain/planet.ts';
import { globeLand } from '../src/ui/globe-paint.ts';

const of = (preset: string, more = {}) => planetParamsOf({ seed: 11, preset, ...more })!;
const lum = (c: ArrayLike<number>) => { const l = Array.from(c, (v) => (v / 255) ** 2.2); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };

test('quick planets seen from space: every kind but Ice and Volcanic coloured by its climate alone, as before', () => {
  const kinds = Object.keys(PLANET_PRESETS);
  assert.ok(kinds.includes('ice') && kinds.includes('volcanic') && kinds.length >= 7);
  for (const k of kinds) {
    const c = landClimateOf(of(k));
    if (k === 'ice' || k === 'volcanic') assert.deepEqual(c, { ...climateOf(of(k)), ground: k });
    else assert.deepEqual(c, climateOf(of(k)), k); // (The same climate: the same picture, to the last byte, and the same name for it.)
  }
});

test('an Ice planet: all its land under ice in both looks from space, also round its middle, whatever its ice caps', () => {
  for (const ice of [0, 0.85]) {
    const p = of('ice', { ice }), g = generatePlanet(p, 256, 128), looks = [biomeColours(g, 6371, landClimateOf(p)), planetMapColours(g, 6371, landClimateOf(p))];
    assert.deepEqual(looks[0], looks[1]);
    let land = 0, middle = 0, green = 0;
    const was = biomeColours(g, 6371, climateOf(p));
    for (let k = 0; k < g.data.length; k++) {
      const c = looks[0].subarray(4 * k, 4 * k + 3);
      assert.ok(Math.min(...c) >= 200 && c[2] >= c[0], `white or bluish white (${c.join()})`); // (Under the sea too: a shore has no other fringe, a lower sea bares ice.)
      if (g.data[k] <= 0) continue;
      land++;
      if (Math.abs(90 - ((Math.floor(k / 256) + 0.5) / 128) * 180) < 25) { middle++; if (Math.min(...was.subarray(4 * k, 4 * k + 3)) < 130) green++; }
    }
    assert.ok(land > 5000 && middle > 1000 && green > 0.9 * middle, `the band that was dark land (${green} of ${middle})`);
  }
});

test('a Volcanic planet: red ground, dark low down, lighter than its map, still red as the globe photographs it', () => {
  const p = of('volcanic'), g = generatePlanet(p, 256, 128), now = planetMapColours(g, 6371, landClimateOf(p)), was = planetMapColours(g, 6371, climateOf(p));
  assert.deepEqual(biomeColours(g, 6371, landClimateOf(p)), now);
  const mean = (px: Uint8Array, seen = (c: number[]) => c) => { const s = [0, 0, 0]; let n = 0; for (let k = 0; k < g.data.length; k++) if (g.data[k] > 0) { const c = seen([px[4 * k], px[4 * k + 1], px[4 * k + 2]]); for (let q = 0; q < 3; q++) s[q] += c[q]; n++; } return s.map((v) => v / n); };
  const a = mean(now), b = mean(was), globe = mean(now, ([r, gr, bl]) => globeLand(r, gr, bl));
  assert.ok(a[0] > 1.45 * a[1] && a[1] > a[2], `red (${a.map(Math.round).join()})`);
  assert.ok(lum(a) > 2.5 * lum(b), 'light enough to be seen through air');
  assert.ok(globe[0] > 1.35 * globe[1] && globe[0] > 90, `red on the globe (${globe.map(Math.round).join()})`);
  // Low ground is darker than high ground, up to where the peaks redden.
  const at = (m: number) => { const flat = { ...g, data: new Int16Array(8).fill(Math.round(m / g.step)), width: 4, height: 2 }; return lum(biomeColours(flat, 6371, landClimateOf(p)).subarray(0, 3)); };
  assert.ok(at(50) < 0.25 * at(1500) && at(500) < at(1500) && at(1500) < at(3000));
});

test('the new land has a name of its own among the covers kept', () => {
  const p = of('ice'), g = generatePlanet(p, 64, 32), a = coverNow(g, 'ground', 6371, climateOf(p)), b = coverNow(g, 'ground', 6371, landClimateOf(p));
  assert.notEqual(a.key, b.key);
  assert.equal(coverMade('ground', 6371, landClimateOf(p)), b);
});
