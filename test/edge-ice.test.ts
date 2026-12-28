// The Earth's mapped ice in the looks that colour the land by its height (D2001): a finer grid's ice alone, its parts
// put together for a region, and which looks and exports have it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gridColours, type LandPatch } from '../src/terrain/mapcolour-close.ts';
import { closeColoursNow, closeIceNow, setMapColourTiles } from '../src/terrain/mapcolour-tiles.ts';
import { iceTone, ICE_PARTS } from '../src/terrain/ice.ts';
import { PALETTES } from '../src/terrain/look.ts';
import type { DetailGrid } from '../src/terrain/detail.ts';

const NO = () => new Uint8Array(0), T = 1024;
const flat = (h: number, more: Partial<DetailGrid> = {}): DetailGrid => { const g = { width: 160, height: 60, step: 1, west: 7.5, north: 46.5, dLon: 0.005, dLat: 0.005, z: 9, key: 'test', ...more }; return { ...g, data: new Int16Array(g.width * g.height).fill(h) } as unknown as DetailGrid; };
/** The ice alone over 7° to 9° E, 45° to 47° N: its share by a place's column and row there (0 to 1). */
function alone(share: (u: number, v: number) => number, bare = 0): LandPatch {
  const d = 0.05, n = 40, w = 2 * n, h = 4 * n, s = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s[y * w + x] = Math.round(255 * share((x + 0.5) / w, (y + 0.5) / h));
  return { west: 7, north: 47, d, width: n, height: n, open: NO(), woods: NO(), share: NO(), ice: NO(), plants: NO(), snowLine: NO(), glaciers: { d, width: n, height: n, share: s, bare: new Uint8Array(2 * n * n).fill(Math.round(255 * bare)) }, alone: true };
}
const at = (out: Uint8Array, g: DetailGrid, x: number, y = Math.floor(g.height / 2)) => Array.from(out.subarray(4 * (y * g.width + x), 4 * (y * g.width + x) + 4));

test('the ice alone: its tone everywhere, how far each cell is ice in the alpha; walls shed it, the water beside a cliff does not', () => {
  const g = flat(300, { west: 7, dLon: 0.0125 }), out = gridColours(g, alone((u) => (u < 0.5 ? 0 : 1)));
  assert.equal(at(out, g, 20)[3], 0); assert.equal(at(out, g, 140)[3], 255);
  for (const x of [20, 78, 80, 82, 140]) assert.deepEqual(at(out, g, x).slice(0, 3), [0xec, 0xef, 0xf3], `snow at cell ${x}, ice or not: nothing dark to blend in along its edge`);
  const tone = iceTone(0.4, [0, 0, 0]).map((v) => Math.round(255 * v));
  assert.ok(at(gridColours(g, alone(() => 1, 0.4)), g, 80).slice(0, 3).every((v, k) => Math.abs(v - tone[k]) <= 1), 'a glacier\'s bare grey ice');
  // A slope of 60 degrees; and an ice cliff 45 m over deep water known as such.
  const wall = flat(0, { dLon: 0.0001, dLat: 0.0001 }), cliff = flat(0, { dLon: 0.0001, dLat: 0.0001 }), dx = 11.132 * Math.cos((46.497 * Math.PI) / 180);
  for (let k = 0; k < wall.data.length; k++) { (wall.data as Int16Array)[k] = 100 + (k % 160) * dx * Math.tan(Math.PI / 3); (cliff.data as Int16Array)[k] = k % 160 < 80 ? -301 : 45; }
  assert.ok(at(gridColours(wall, alone(() => 1), 1, false), wall, 80)[3] < 0.2 * 255);
  const c = gridColours(cliff, alone(() => 1), 1, false);
  assert.ok([78, 79, 80, 81].every((x) => at(c, cliff, x)[3] === 255));
});

test('the ice alone: the same in one go and in bands, on every cell and on every second one; none where there is none', () => {
  const g = flat(0, { height: 400, dLat: 0.002 });
  for (let k = 0; k < g.data.length; k++) (g.data as Int16Array)[k] = Math.round(700 * Math.sin(k * 0.013) + (k % 160) * 9);
  const p = alone((u, v) => 0.5 + 0.5 * Math.sin(9 * u) * Math.cos(23 * v), 0.3);
  for (const half of [false, true]) assert.deepEqual(gridColours(g, p, 5, half), gridColours(g, p, 1, half));
  const none = gridColours(g, { ...p, glaciers: undefined });
  for (let i = 3; i < none.length; i += 4) assert.ok(none[i] === 0 && none[i - 1] === 0xf3);
});

test('a region\'s ice from its parts: across the date line, from the parts that hold ice alone, asked for once', async () => {
  const asked: string[] = [];
  const part = (east: number) => ({ share: new Uint8Array(8 * T * T).fill(east), bare: new Uint8Array(2 * T * T) });
  setMapColourTiles(async () => null, async (x, y) => { asked.push(`${x}-${y}`); return part(x === 0 ? 255 : 0); });
  // From 179° E to 179° W, 70° N: ice east of the line, none west of it.
  const g = flat(100, { west: 179, north: 70, dLon: 0.0125, dLat: 0.005 }), out = await closeIceNow(g);
  assert.ok(out && at(out, g, 60)[3] === 0 && at(out, g, 100)[3] === 255);
  assert.deepEqual(asked.sort(), ['0-0', '7-0']);
  assert.equal(await closeIceNow(g), out);
  assert.equal(asked.length, 2);
  // Africa: no part, nothing asked for. And the satellite colours' own parts are never needed for it.
  assert.ok(!ICE_PARTS[2].includes('5'));
  assert.equal(await closeIceNow(flat(100, { west: 60, north: -10 })), null);
  assert.equal(asked.length, 2);
  assert.equal(await closeColoursNow(g), null);
});

test('the mapped ice lies on the Earth in Natural and Atlas alone, and its sources are credited', async () => {
  assert.deepEqual(Object.entries(PALETTES).filter(([, p]) => p.glaciers).map(([k]) => k), ['natural', 'atlas']);
  const { creditIdsFor } = await import('../src/presentation/export-driver.ts');
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { defaultShot } = await import('../src/presentation/sequence.ts');
  const { gregorian } = await import('../src/core-time/index.ts');
  const { EARTH_TERRAIN_KEY } = await import('../src/terrain/grid.ts');
  const world = new World();
  const space = cmd.seedProject(world, 'Credits').result.spaceId, t = gregorian.fromCivil({ year: 2000 });
  const shot = defaultShot(space, { lon: 0, lat: -80, zoom: 3, rotation: 0, projection: 'equirectangular' }, t, t, 25, 4);
  const ground = { grid: { width: 2, height: 1, data: new Int16Array(2) }, key: EARTH_TERRAIN_KEY } as never, map = { scales: [] } as never;
  const ids = (palette: string, detail = true) => { cmd.setWorldTerrain(world, space, { palette, detail } as never); cmd.setWorldShow(world, space, { export: { terrain: true } }); return creditIdsFor(world, shot, ground, map); };
  for (const p of ['natural', 'atlas', 'mapcolour', 'satellite']) for (const id of ['earth-coast', 'earth-ice', 'pole-heights', 'mapterhorn', 'sea-mends']) assert.ok(ids(p).has(id), `${p}: ${id}`);
  assert.ok(!ids('desert').has('earth-ice') && ids('desert').has('pole-heights'));
  assert.ok(!ids('natural', false).has('mapterhorn') && !ids('natural', false).has('sea-mends'));
  // The plain map: its coastline alone.
  assert.deepEqual([...creditIdsFor(world, shot, null, map)], ['natural-earth', 'earth-coast']);
});

test('a poster\'s corner names the surveys of the lands it shows, not those of all the lands under the picture (D2002)', async () => {
  const { creditLine } = await import('../src/presentation/poster.ts');
  const real = globalThis.fetch; globalThis.fetch = (async () => new Response(readFileSync('data/datasets.json'))) as typeof fetch;
  try {
    const line = (west: number, south: number, east: number, north: number) => creditLine(new Set(['mapterhorn']), { west, south, east, north });
    const greenland = await line(-60, 62, -30, 80), everywhere = await line(-180, -90, 180, 90), fiji = await line(176, -19, 184, -15);
    assert.match(greenland, /mapterhorn\.com\/attribution\): Copernicus GLO-30 .*all rights reserved; © Klimadatastyrelsen \(Greenland\)/);
    assert.ok(greenland.length < 480 && !/Denmark|Japan|IGN|Finland/.test(greenland), greenland);
    assert.ok(/Copernicus/.test(fiji) && !/Zealand|Klimadatastyrelsen|IGN/.test(fiji), fiji);
    assert.match(await line(-179, -45, -175, -43), /Toitū/); assert.match(await line(55, -21.4, 56, -20.8), /IGN \(France\)/); assert.match(await line(-6, 57, -4, 58), /Scottish Government/);
    // Every survey in the record stands in the list with its area, but the two that are always named.
    assert.equal(everywhere, await creditLine(new Set(['mapterhorn'])));
    const parts = (await line(-130, -60, -129, -59)).replace(/^Map data: /, '').split('; '); assert.equal(parts.length, 3, parts.join(' | ')); assert.match(parts[2], /^U\.S\. Geological Survey/);
  } finally { globalThis.fetch = real; }
});
