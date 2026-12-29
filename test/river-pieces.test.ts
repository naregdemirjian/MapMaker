// A planet's rivers made in pieces (D1166): their lines are the same to the last byte as before they were cut into steps,
// made at once or in pieces; whoever asks for the same ones meanwhile gets the same ones; one planet's are made after
// another's, and of a date moving on only the last ones asked for wait; and a frame of a film, a poster or a small
// picture finds its rivers made, whatever land it shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { newDefinition } from '../src/planet/model/definition.ts';
import { defaultShot, type ShotSettings } from '../src/presentation/sequence.ts';
import { frameSetup, PASS_DEFS, riversFor, terrainFor, type Ground } from '../src/presentation/export-driver.ts';
import { decodeTerrain, type ElevationGrid } from '../src/terrain/grid.ts';
import { instantOfAge, type PaleoSet } from '../src/terrain/paleo.ts';
import { generatePlanet, planetParamsOf } from '../src/terrain/planet.ts';
import { bendSteps } from '../src/terrain/river-bends.ts';
import { riversNow, riversReady, riversSoon } from '../src/terrain/river-cache.ts';
import { riversOf, riverSteps, type RiverLines, type RiverRain } from '../src/terrain/rivers.ts';

type Pin = [preset: string, seed: number, across: number, down: number, settings: Record<string, number>, rainKm: number | null, plain: string, drawn: string];
/** Sums made with the code as it was before (commit 37783f9d): never made again to suit a change. (`plain`: through the cells' middles; `drawn`: as a map has them.) */
const PINS: Pin[] = [
  ['earthlike', 7, 2048, 1024, {}, null, 'b54284bddfae4100db08', '9ebed31689dca721a077'],
  ['desert', 31, 2048, 1024, {}, null, '678eda81bdea1c833035', 'ccf54cf9eed4fed61641'],
  ['earthlike', 1234, 333, 151, { sea: 0.3, ice: 0.6, continents: 12 }, null, '10de75960aaaa4bec016', 'b3da8b325a85bfe71e7e'],
  ['earthlike', 99, 512, 256, {}, 2500, 'ab2bbce456f3976691fe', 'ef953fc3413367859ba4'],
  ['desert', 5, 512, 256, {}, null, '86b03a03b9a211311391', 'db826b6455169222f9bf'],
  ['desert', 8, 700, 350, {}, 3390, 'b9a3526f4ce5e8ff7a96', '765c6c39405bdb975a48'],
  ['ocean', 5, 512, 256, {}, null, '20de842f8f426dff2a23', '3e6095c3c0bb97515e27'],
  ['ocean', 40, 1024, 512, {}, 6371, '3a6dc8795aaedb3a3954', '68f00bad9db72e008d98'],
  ['ice', 21, 512, 256, {}, null, '6125c96a0b5691b349f6', '50f3cdccbfe84675b1cf'],
  ['ice', 3, 640, 320, {}, 9000, '1744a4782d4d7e57ddc2', '73000f8041c6f3c59467'],
];
/**
 * The real Earth, as fine as a simulated planet's land today (every cell) or coarser: every so many cells, the rain's radius.
 * (Its heights at both ends, and 1,801 cells of its sea floor, are others since D2000: these three sums are of the new heights, made with that same old code, which
 * gives the sums that stood here before from the heights before.)
 */
const EARTH: Array<[every: number, rainKm: number | null, plain: string, drawn: string]> = [
  [4, null, 'eaf2c94ce538a238b2c2', '1e39d73d50a302512a82'],
  [4, 6371, '4e368150290e3c2add8b', 'a151fa65e04bc2a889e4'],
  [1, 6371, '17d443f4d23ff3b0dfae', 'b2db46f65f6198e6b47c'],
];
const sum = (r: RiverLines) => {
  const h = createHash('sha256'), put = (a: Iterable<number>) => { const f = Float64Array.from(a); h.update(new Uint8Array(f.buffer)); };
  put([r.lines.coordinates.length, r.ranks.length, r.flows ? r.flows.length : -1]);
  r.lines.coordinates.forEach((l, n) => { put([l.length, r.ranks[n]]); put(l.flat()); if (r.flows) put(r.flows[n]); });
  return h.digest('hex').slice(0, 20);
};
/** Water that runs off the land (made up; in places none). */
function rainOf(km: number, key = `rain ${km}`): RiverRain {
  const width = 512, height = 256, data = new Float32Array(width * height);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) data[j * width + i] = Math.round(900 * Math.abs(j / height - 0.5) + (i % 97)) - 100;
  return { width, height, data, radiusKm: km, yearSeconds: 31_557_600, key };
}
const planet = (preset: string, seed: number, across: number, down: number, settings: Record<string, number> = {}): ElevationGrid => generatePlanet({ ...planetParamsOf({ preset, seed })!, ...settings }, across, down);
const earth = await decodeTerrain(new Uint8Array(readFileSync(new URL('../data/terrain/earth-4096.bin', import.meta.url))), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
function everyCell(of: ElevationGrid, n: number): ElevationGrid {
  const width = of.width / n, height = of.height / n, data = new Int16Array(width * height);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) data[j * width + i] = of.data[j * n * of.width + i * n];
  return { width, height, step: of.step, data };
}
/** Each pinned land with its rain and its sums. */
const LANDS: Array<[name: string, grid: ElevationGrid, rain: RiverRain | null, plain: string, drawn: string]> = [
  ...PINS.map(([preset, seed, across, down, settings, km, plain, drawn]): (typeof LANDS)[number] => [`${preset} ${seed}, ${across} x ${down}`, planet(preset, seed, across, down, settings), km === null ? null : rainOf(km), plain, drawn]),
  ...EARTH.map(([n, km, plain, drawn]): (typeof LANDS)[number] => [`the Earth, every ${n}, rain ${km}`, n === 1 ? earth : everyCell(earth, n), km === null ? null : rainOf(km), plain, drawn]),
];

test('rivers made at once: through the cells and as a map draws them as before the change, to the last byte', () => {
  // (The largest are made in pieces alone, below: the steps are the same ones.)
  for (const [name, grid, rain, plain, drawn] of LANDS) if (grid.width < 2048) assert.deepEqual([sum(riversOf(grid, undefined, rain)), sum(riversNow(grid, `now ${name}`, rain))], [plain, drawn], name);
});

test('rivers made in pieces, all asked for together: the same, to the last byte', async () => {
  await Promise.all(LANDS.map(async ([name, grid, rain, , drawn]) => assert.equal(sum(await riversReady(grid, `ready ${name}`, rain)), drawn, name)));
});

test('whoever asks while they are made gets the same ones; asked for at once, they are there at once and stay', async () => {
  const g = planet('desert', 5, 1024, 512);
  let told = 0;
  const one = riversReady(g, 'a');
  assert.equal(riversReady(g, 'a'), one, 'the ones being made');
  await new Promise<void>((done) => { assert.equal(riversSoon(g, 'a', () => { told++; done(); }), null); assert.equal(riversSoon(g, 'a', () => { told += 100; }), null, 'still being made'); });
  const made = await one;
  assert.equal(riversSoon(g, 'a', () => { told += 100; }), made);
  assert.ok(riversNow(g, 'a') === made && (await riversReady(g, 'a')) === made);
  assert.equal(told, 1, 'told once');
  assert.notEqual(await riversReady(g, 'a', rainOf(6371)), made, 'other rain, other rivers');
  // Asked for at once half way through: the rest is made there and then, nothing of it twice, and it stays.
  let begun = 0;
  const counted: ElevationGrid = { ...g, get data() { begun++; return g.data; } }, later = riversReady(counted, 'b');
  while (!begun) await new Promise((r) => setImmediate(r));
  const now = riversNow(counted, 'b');
  assert.equal(sum(now), sum(made));
  assert.ok(await later === now && riversNow(counted, 'b') === now);
  assert.equal(begun, 1, 'begun once');
  // Asked for at once while it waits behind another's: made there and then; also where so many come after it that it is no longer kept.
  const other = riversReady(g, 'c'), waits = riversReady(g, 'd'), first = riversNow(g, 'd');
  const small = planet('ocean', 5, 64, 32);
  for (let k = 0; k < 4; k++) riversNow(small, `after ${k}`);
  assert.ok(await waits === first && sum(await other) === sum(first));
});

test("one planet's after another's; one that fails is asked for again and holds none of the others up", async (t) => {
  const told: string[] = [], seen = (name: string, g: ElevationGrid): ElevationGrid => ({ ...g, get data() { told.push(`${name} begun`); return g.data; } });
  const small = planet('earthlike', 7, 256, 128), bad = { ...small, get data(): Int16Array { throw new Error('out of memory'); } };
  const all = [riversReady(seen('first', small), 'first'), riversReady(bad, 'bad'), riversReady(seen('last', small), 'last')];
  all[0].then(() => told.push('first made'));
  await assert.rejects(all[1], /out of memory/);
  await all[2];
  assert.deepEqual(told, ['first begun', 'first made', 'last begun']);
  assert.equal(sum(await riversReady(small, 'bad')), sum(await all[0]));
  // (Asked for by a map: said in the console; and not taken for being made for ever after.)
  const said = t.mock.method(console, 'error', () => {});
  assert.equal(riversSoon(bad, 'worse', () => assert.fail('never made')), null);
  await assert.rejects(riversReady(bad, 'worse'), /out of memory/);
  assert.match(String(said.mock.calls[0]?.arguments[0]), /out of memory/);
  await new Promise<void>((done) => { assert.equal(riversSoon(small, 'worse', done), null); });
  assert.ok(riversSoon(small, 'worse', () => {}));
});

test('a date moving on: the ones being made and the last asked for are made, none in between; those left out are made when asked for again', async () => {
  const g = planet('ocean', 5, 256, 128), told: string[] = [];
  const ask = (key: string) => new Promise<void>((done) => { assert.equal(riversSoon(g, key, () => { told.push(key); done(); }), null, key); });
  const first = ask('1 million');
  void ask('2 million'); void ask('3 million');
  const last = ask('4 million');
  await first;
  await last;
  assert.deepEqual(told, ['1 million', '4 million']);
  assert.ok(riversSoon(g, '4 million', () => {}));
  await ask('2 million');
  assert.deepEqual(told, ['1 million', '4 million', '2 million']);
  // (An export's or a small picture's, made meanwhile, come first; the map's own follow.)
  const picture = riversReady(g, 'a picture').then(() => { told.push('a picture'); });
  await Promise.all([picture, ask('5 million')]);
  assert.deepEqual(told.slice(3), ['a picture', '5 million']);
});

const SMALL = [256, 128] as const, ALL = PASS_DEFS.find((d) => d.name === 'all')!;
/** What a frame draws of the rivers; and what was waited for before it. */
const drawnIn = (world: World, shot: ShotSettings, frame: number, ground: Ground) => frameSetup(world, shot, frame, ALL, 64, 32, null, ground).options.terrain!.rivers;
/** A film of so many frames from one age (million years ago) to another. */
const shotOf = (id: string, from: number, to: number, frames: number) => defaultShot(id, { lon: 0, lat: 0, zoom: 0, rotation: 0, projection: 'equirectangular' }, instantOfAge(from), instantOfAge(to), 24, frames / 24);

test("every frame finds the rivers of its own moment made: a quick planet's, sculpted from a date on, a history's with its rain, today's land in detail", async () => {
  const world = new World(), params = planetParamsOf({ preset: 'earthlike', seed: 7 })!, quick = cmd.createPlanet(world, 'Tirra', 6371, params).result;
  const ground: Ground = { grid: planet('earthlike', 7, ...SMALL), key: 'tirra' };
  cmd.addTerrainStamp(world, quick, { tool: 'raise', path: [[0, 0], [20, 10]], radiusKm: 900, strength: 3000, seed: 1, from: instantOfAge(5) });
  const film = shotOf(quick, 10, 0, 3), found = new Set<RiverLines>();
  for (let f = 0; f < 3; f++) {
    const made = await riversFor(world, film, f, ground);
    assert.ok(made!.lines.coordinates.length > 0 && drawnIn(world, film, f, ground) === made, `quick, frame ${f}`);
    found.add(made!);
  }
  assert.equal(found.size, 2, 'before the stroke and after it');
  // A simulated planet: its history's maps, blended between them, each with the water that ran off its land then; today its land in detail.
  const sim = cmd.createSimPlanet(world, 'Mira', newDefinition('earthlike', 4)).result, maps = [7, 99, 1234].map((seed) => planet('earthlike', seed, ...SMALL));
  const paleo: PaleoSet = { ages: [0, 10, 20], labels: ['Today', 'Then', 'Before'], grids: maps };
  const mira: Ground = { grid: maps[0], key: 'sim:mira:paleo:0.0000', paleo, sim: 'mira', runoffs: [rainOf(6371, 'a'), rainOf(5000, 'b'), rainOf(4000, 'c')] };
  const relief = { base: planet('ocean', 40, ...SMALL) } as unknown as NonNullable<Ground['relief']>;
  for (const [name, g] of [['history', mira], ['no rain known', { ...mira, runoffs: undefined }], ['relief', { ...mira, relief, reliefKey: 'r' }], ['relief and lakes', { ...mira, relief: { ...relief, lakes: true } as unknown as typeof relief, reliefKey: 'r' }]] as Array<[string, Ground]>) {
    const past = shotOf(sim, 20, 0, 5), kinds = new Set<string>();
    for (let f = 0; f < 5; f++) {
      const made = await riversFor(world, past, f, g);
      assert.ok(made && drawnIn(world, past, f, g) === made, `${name}, frame ${f}`);
      kinds.add(sum(made));
    }
    assert.equal(kinds.size, 5, `${name}: every moment its own`);
  }
  // None where none are drawn: switched off for exports, or a world without water.
  cmd.setWorldShow(world, quick, { export: { rivers: false } });
  assert.deepEqual([await riversFor(world, film, 0, ground), drawnIn(world, film, 0, ground)], [null, null]);
  const moon = cmd.createPlanet(world, 'Luna', 1737, planetParamsOf({ preset: 'moon', seed: 3 })!).result, still = shotOf(moon, 0, 0, 2), rock: Ground = { grid: planet('moon', 3, ...SMALL), key: 'luna' };
  assert.deepEqual([await riversFor(world, still, 0, rock), drawnIn(world, still, 0, rock)], [null, null]);
  assert.equal(await riversFor(world, still, 0, null), null);
});

/** Whether it was there already: answered before the page's next turn. */
async function there(p: Promise<unknown>): Promise<boolean> {
  let turned = false;
  setImmediate(() => { turned = true; });
  await p;
  return !turned;
}

test("a picture's land comes with the rivers of its frame; without a frame named (the globe's map) it does not wait for them", async () => {
  const world = new World(), id = cmd.createPlanet(world, 'Tirra', 6371, planetParamsOf({ preset: 'earthlike', seed: 7 })!).result;
  cmd.addTerrainStamp(world, id, { tool: 'raise', path: [[0, 0]], radiusKm: 900, strength: 3000, seed: 1, from: instantOfAge(5) });
  const film = shotOf(id, 10, 0, 3);
  assert.ok(!await there(riversFor(world, film, 0, await terrainFor(world, id, film))), 'not waited for');
  assert.ok(await there(terrainFor(world, id, film, 0)), 'all of it kept');
  const later = await terrainFor(world, id, film, 2);
  assert.ok(await there(riversFor(world, film, 2, later)) && drawnIn(world, film, 2, later!) !== drawnIn(world, film, 0, later!), 'after the stroke');
});

test('every part of the work is in small steps: none is one long piece', () => {
  const g = planet('earthlike', 7, 512, 256), cells = 512 * 256;
  let land = 0, steps = 0;
  for (const h of g.data) if (h * g.step > 0) land++;
  function* all(rain: RiverRain | null) { return yield* bendSteps(yield* riverSteps(g, undefined, rain, true)); }
  for (const rain of [null, rainOf(6371)]) {
    steps = 0;
    const work = all(rain);
    let r = work.next();
    for (; !r.done; r = work.next()) steps++;
    const drawn = r.value.lines.coordinates.reduce((n, l) => n + l.length, 0);
    // (Over the cells four times and more by 4,096, once by 1,024; the land's flood by 256; the lines' points by 64.)
    assert.ok(steps >= (4 * cells) / 4096 + cells / 1024 + land / 256 + drawn / 64, `${steps} steps for ${cells} cells, ${land} of land, ${drawn} points`);
  }
});
