// A quick planet made in pieces (D1165): its heights and both its looks from space are the same to the last byte as
// before they were cut into steps, made at once or in pieces, alone or beside another planet; whoever asks for the same
// planet meanwhile gets the same one; and every part of the work rests, so that the page is never held.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { terrainFor } from '../src/presentation/export-driver.ts';
import { generatePlanet, generatePlanetAsync, planetKey, planetParamsOf, type PlanetParams } from '../src/terrain/planet.ts';
import { planetTerrain } from '../src/terrain/planet-cache.ts';
import { biomeColours, biomeSteps, climateOf } from '../src/terrain/biomes.ts';
import { planetMapColours, planetMapSteps } from '../src/terrain/mapcolour-planet.ts';
import { coverMade, coverNow, coverReady, coverSoon } from '../src/terrain/cover.ts';
import { inPieces, whole, type Steps } from '../src/terrain/pieces.ts';

type Pin = [preset: string, seed: number, across: number, down: number, radiusKm: number, settings: Record<string, number>, heights: string, look: string, colours: string];
/** Sums made with the code as it was before (commit c8ed3fe4): never made again to suit a change. */
const PINS: Pin[] = [
  ['earthlike', 7, 512, 256, 6371, {}, 'ba7aca474dc0195fda49', '8267b264338c25337592', 'd1c2a252770fe4a717d0'],
  ['earthlike', 1234, 333, 151, 2500, { sea: 0.3, ice: 0.6, continents: 12 }, 'e4629a483e8f59b48067', 'dcd9be9f64f6f57141be', 'b70c3f8289227383c19b'],
  ['earthlike', 2147483646, 256, 128, 20000, { sea: 0, mountains: 2, roughness: 1 }, 'f16e0d281a748596dc5f', '8b5d95bc6bdf7da9be1d', 'b804aa41917c6359aa56'],
  ['desert', 31, 512, 256, 3390, {}, 'b6abfc2d511909458cd0', '551be8a80a51aed4aa6f', '47a5206808b4e29c6ff0'],
  ['desert', 5, 256, 128, 6371, { sea: 0.98, continents: 1 }, 'b39642349904ff295511', 'a7f53884672fcbeff862', '3b904b9a6e99b21a0962'],
  ['ocean', 11, 512, 256, 6371, {}, 'b1f63445383609db2830', '1722a68a65b7b0451a9d', 'e8aab17141e59ac88bdb'],
  ['ocean', 902, 128, 64, 9000, { mountains: 0, roughness: 0 }, 'dc70cdceaaa99944ba64', '47861a4fa000d4944930', 'c0e2b768ef155fbf23ba'],
  ['ice', 21, 512, 256, 1560, {}, '56c7459979c9c232e9bd', '9124e954c1b06ec99599', 'edbab6bb72de5ea08019'],
  ['ice', 4, 300, 150, 6371, { ice: 1, sea: 0.1 }, 'fd61200e30f1b302fdf9', '1c089ff84fb6013d0faf', '4add103fe5fc10e7a55a'],
  ['volcanic', 77, 512, 256, 1821, {}, '77b6d0d59c36b6572f23', '4b5095d714b2db3d7400', '4b5095d714b2db3d7400'],
  ['volcanic', 6, 200, 100, 6371, { ice: 0.4, continents: 3 }, '5d9e6f07070c1fa3062a', '4e584855a2107fcc42a7', '4e584855a2107fcc42a7'],
  ['moon', 3, 512, 256, 1737, {}, 'dda9575cd9391ca5822b', 'e394de26c4709c266605', 'e394de26c4709c266605'],
  ['moon', 99, 400, 200, 800, { roughness: 1, sea: 0.2, ice: 0.3 }, 'fbbbad973c333ddbd00b', 'bac96af79e13230471ab', 'bac96af79e13230471ab'],
  ['gas', 9, 512, 256, 69911, {}, 'bd783c92cd552811a4f8', '58177e7884756eb7202a', '58177e7884756eb7202a'],
  ['gas', 40, 256, 128, 25000, { roughness: 0, sea: 0.5 }, '66d8ea4c898cb5e6c954', '9d9697ca384effe57cfc', '9d9697ca384effe57cfc'],
];
/** The size the app makes. */
const FULL: Pin[] = [
  ['earthlike', 7, 2048, 1024, 6371, {}, '8ec2c57e19165c23eb03', 'bc4da3599ae1a6eb6a3c', '4fa470f74bf2bffc4966'],
  ['moon', 12, 2048, 1024, 1737, {}, 'f698e82ee5e401b5e637', '7731993c935e2fa4b3bc', '7731993c935e2fa4b3bc'],
];
const sum = (a: ArrayBufferView) => createHash('sha256').update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest('hex').slice(0, 20);
const paramsOf = ([preset, seed, , , , settings]: Pin): PlanetParams => planetParamsOf({ seed, preset, ...settings })!;
const nameOf = ([preset, seed, across, down]: Pin) => `${preset} ${seed}, ${across} x ${down}`;

test('quick planets, made at once: heights and both looks as before the change, to the last byte', () => {
  for (const pin of PINS) {
    const [, , across, down, km, , heights, look, colours] = pin, p = paramsOf(pin), g = generatePlanet(p, across, down), c = climateOf(p);
    assert.deepEqual([sum(g.data), sum(biomeColours(g, km, c)), sum(planetMapColours(g, km, c))], [heights, look, colours], nameOf(pin));
  }
});

test('quick planets, made in pieces, all beside one another: the same, to the last byte', async () => {
  await Promise.all(PINS.map(async (pin) => {
    const [, , across, down, km, , heights, look, colours] = pin, p = paramsOf(pin), g = await generatePlanetAsync(p, across, down), c = climateOf(p);
    const both = await Promise.all([inPieces(biomeSteps(g, km, c)), inPieces(planetMapSteps(g, km, c))]);
    assert.deepEqual([sum(g.data), ...both.map(sum)], [heights, look, colours], nameOf(pin));
  }));
});

test('quick planets at the size of the app: two askers get one planet, another asked half way changes neither', async () => {
  const [earthlike, moon] = FULL, told: number[] = [];
  const first = planetTerrain(paramsOf(earthlike), (done) => { told.push(done); if (told.length === 5) other = planetTerrain(paramsOf(moon)); });
  let other: Promise<{ data: Int16Array }> | null = null;
  assert.equal(planetTerrain(paramsOf(earthlike)), first, 'the one being made');
  const g = await first;
  assert.equal(sum(g.data), earthlike[6]);
  // (Told at every 48th row, as before.)
  assert.deepEqual(told, Array.from({ length: 21 }, (_, i) => (48 * i + 47) / 1024));
  const c = climateOf(paramsOf(earthlike)), key = 'full', km = earthlike[4];
  const [look, colours] = await Promise.all([coverReady(g, key, km, c), coverReady(g, key, km, c, true)]);
  assert.deepEqual([sum(look.pixels as Uint8Array), sum(colours.pixels as Uint8Array)], [earthlike[7], earthlike[8]]);
  assert.equal(sum((await other!).data), moon[6]);
  // A picture or an export of its map waits for the colours too: its frame, which asks for them at once, finds them made.
  const world = new World(), p = paramsOf(earthlike), id = cmd.createPlanet(world, 'Tirra', km, p).result;
  assert.equal(coverMade(planetKey(p), km, c), null);
  assert.equal(sum((await terrainFor(world, id))!.grid.data), earthlike[6]);
  assert.equal(sum(coverMade(planetKey(p), km, c)!.pixels as Uint8Array), earthlike[7]);
  cmd.setWorldTerrain(world, id, { palette: 'mapcolour' });
  await terrainFor(world, id);
  assert.equal(sum(coverMade(planetKey(p), km, c, true)!.pixels as Uint8Array), earthlike[8]);
});

test("a planet's colours: whoever asks while they are made gets the same ones; asked for at once, they are there at once", async () => {
  const pin = PINS[0], [, , across, down, km, , , look, colours] = pin, p = paramsOf(pin), g = generatePlanet(p, across, down), c = climateOf(p);
  let told = 0;
  const ready = new Promise<void>((done) => { assert.equal(coverSoon(g, 'a', km, c, () => { told++; done(); }), null); });
  assert.equal(coverSoon(g, 'a', km, c, () => { told += 100; }), null, 'still being made');
  assert.equal(coverMade('a', km, c), null);
  const one = coverReady(g, 'a', km, c), two = coverReady(g, 'a', km, c);
  assert.equal(one, two);
  await ready;
  const made = coverSoon(g, 'a', km, c, () => { told += 100; })!;
  assert.equal(sum(made.pixels as Uint8Array), look);
  assert.ok(await one === made && coverNow(g, 'a', km, c) === made && coverMade('a', km, c) === made);
  assert.equal(told, 1, 'told once');
  // Asked for at once half way through: made there and then, and it stays once the pieces are done.
  const later = coverReady(g, 'b', km, c, true);
  await new Promise((r) => setImmediate(r));
  const now = coverNow(g, 'b', km, c, true);
  assert.equal(sum(now.pixels as Uint8Array), colours);
  assert.ok(await later === now && coverMade('b', km, c, true) === now);
});

test('pieces: each ends with the first step past 8 ms, or where a rest is asked, and works take turns', async (t) => {
  let clock = 0;
  t.mock.method(performance, 'now', () => clock);
  const order: string[] = [];
  function* work(name: string, restAt = -1): Steps<string> {
    for (let i = 0; i < 6; i++) { order.push(name + i); clock += 3; if (i === restAt) yield 'rest'; else yield; }
    return name;
  }
  assert.deepEqual(await Promise.all([inPieces(work('a')), inPieces(work('b', 0))]), ['a', 'b']);
  assert.equal(order.join(' '), 'a0 a1 a2 b0 a3 a4 a5 b1 b2 b3 b4 b5');
  assert.equal(whole(work('c', 2)), 'c');
  await assert.rejects(inPieces((function* (): Steps<void> { yield; throw new Error('out of memory'); })()), /out of memory/);
});

test('every part of a quick planet is in steps of a row at most: none is one long piece', async (t) => {
  // (A clock by which every step is a piece's worth: beside the planet, another work counts the turns.)
  let clock = 0;
  t.mock.method(performance, 'now', () => (clock += 8));
  const W = 128, H = 64, km = 6371;
  for (const preset of ['earthlike', 'moon'] as const) {
    const p = planetParamsOf({ seed: 7, preset })!;
    let turns = 0, done = false;
    function* counting(): Steps<void> { while (!done) { turns++; yield; } }
    const count = inPieces(counting()), g = await generatePlanetAsync(p, W, H);
    done = true;
    await count;
    // The rows, then three times over them all for the sea and the heights; a moon's craters besides (500 and more).
    assert.ok(turns >= 4 * H + (preset === 'moon' ? 500 : 0), `${preset}: ${turns} turns`);
    // The colours: over the rows three times for the sea's distance, once each for the air and the colours, twice to blend.
    if (preset === 'earthlike') for (const steps of [biomeSteps, planetMapSteps]) {
      let n = 0;
      for (const _ of steps(g, km, climateOf(p))) n++;
      assert.ok(n >= 7 * H, `${steps.name}: ${n} steps`);
    }
  }
});
