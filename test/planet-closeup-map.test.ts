// Close-ups on the map (the Planet Studio's overhaul, step 15, D288): the level that fits a view, the tiles over a
// region, and the close-up read as the map's close-up heights: its own heights, colours and lakes where it has tiles,
// the planet's relief elsewhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closeLevelFor, tilesOver, closeUpDetail, closeUpDetailGently, closeGroundAt, type CloseTiles } from '../src/planet/detail/closeup-map.ts';
import { reliefAt, type ReliefMap, type CoverPicture } from '../src/planet/detail/relief-map.ts';
import { CLOSEST } from '../src/planet/detail/relief.ts';
import { T, faceCells, faceDir, cellA, cellB, tileAt, dirOf, lonLatOf } from '../src/planet/detail/cube.ts';

test('the close-up level for a view: the coarsest no more than twice as coarse as a pixel; none where the relief is that fine; at most about 150 m', () => {
  const standard = { radiusKm: 6371, N: faceCells(3), data: new Int16Array(1) } as ReliefMap, high = { ...standard, N: faceCells(4) };
  assert.equal(closeLevelFor(standard, 3000), null);
  assert.equal(closeLevelFor(standard, 2000), 4);
  assert.equal(closeLevelFor(high, 2000), null);
  assert.equal(closeLevelFor(high, 1000), 5);
  assert.equal(closeLevelFor(high, 400), 6);
  assert.equal(closeLevelFor(high, 200), 7);
  assert.equal(closeLevelFor(high, 100), 8);
  assert.equal(closeLevelFor(high, 20), CLOSEST);
});

test('the tiles over a region: every place in it is in one of them', () => {
  const r = { west: 10.3, south: 44.1, east: 14.9, north: 47.2 }, level = 6, tiles = new Set(tilesOver(r, level, 6371).map((t) => `${t.face}/${t.x}/${t.y}`));
  assert.ok(tiles.size >= 4 && tiles.size < 60, `${tiles.size} tiles`);
  for (let k = 0; k < 400; k++) {
    const lon = r.west + ((k * 0.618) % 1) * (r.east - r.west), lat = r.south + ((k * 0.414) % 1) * (r.north - r.south), t = tileAt(level, dirOf(lon, lat));
    assert.ok(tiles.has(`${t.face}/${t.x}/${t.y}`), `${lon.toFixed(2)}, ${lat.toFixed(2)}`);
  }
});

test('a close-up read as the map\'s close-up heights: its own heights, colours and lakes where it has tiles, the relief elsewhere; (D433) laid out a little at a time, the same, and given up when asked', async () => {
  // A relief at level 1 rising to the east; a close-up of one tile at level 2 a hundred metres above it, coloured, a
  // lake laid over its western quarter, its north-west corner under the sea.
  const N1 = faceCells(1), relief: ReliefMap = { radiusKm: 6371, N: N1, data: new Int16Array(6 * N1 * N1), ground: new Uint8Array(3 * 6 * N1 * N1).fill(100) };
  const p: [number, number, number] = [0, 0, 0];
  for (let f = 0; f < 6; f++) for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) relief.data[(f * N1 + j) * N1 + i] = 200 + i;
  const level = 2, N2 = faceCells(level), f = 2, x = 1, y = 1, h = new Float32Array(T * T), rgb = new Uint8Array(3 * T * T), surface = new Float32Array(T * T).fill(NaN);
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const gi = x * T + i, k = j * T + i;
    faceDir(f, cellA(gi, N2), cellB(y * T + j, N2), p);
    h[k] = i < 30 && j < 30 ? -50 : reliefAt(relief, p) + 100;
    rgb.set([10, 200, 30], 3 * k);
    if (i >= 64 && i < 128) surface[k] = h[k] + 25;
  }
  const close: CloseTiles = { level, heights: new Map([[`${f}/${x}/${y}`, h]]), rgb: new Map([[`${f}/${x}/${y}`, rgb]]), surface: new Map([[`${f}/${x}/${y}`, surface]]) };
  const at = (i: number, j: number) => { faceDir(f, cellA(x * T + i, N2), cellB(y * T + j, N2), p); return lonLatOf(p); };
  const [lon0, lat0] = at(0, 0), [lon1, lat1] = at(T - 1, T - 1);
  const r = { west: Math.min(lon0, lon1) - 3, east: Math.max(lon0, lon1) + 3, south: Math.min(lat0, lat1) - 3, north: Math.max(lat0, lat1) + 3 };
  const cover: CoverPicture = { width: 4, height: 2, pixels: new Uint8Array(4 * 4 * 2).fill(7) };
  const g = closeUpDetail(close, relief, r, 'test', 2048, cover);
  assert.ok(g.key.startsWith('closeup:test:2:ground:') && g.colour);
  const cell = (lon: number, lat: number) => { const i = Math.floor((lon - g.west) / g.dLon), j = Math.floor((g.north - lat) / g.dLat); return j * g.width + i; };
  // Inside the tile: its own heights (a hundred metres above the relief), its colour, its lake's flat surface.
  const [lonA, latA] = at(200, 140), kA = cell(lonA, latA);
  assert.ok(Math.abs(g.data[kA] - (reliefAt(relief, dirOf(lonA, latA)) + 100)) < 3, `${g.data[kA]}`);
  assert.deepEqual([...g.colour!.subarray(4 * kA, 4 * kA + 3)], [10, 200, 30]);
  const [lonL, latL] = at(96, 140), kL = cell(lonL, latL);
  assert.ok(Math.abs(g.data[kL] - (reliefAt(relief, dirOf(lonL, latL)) + 125)) < 3, `the lake's surface: ${g.data[kL]}`);
  // Its sea: (D291) by a shore the nearest land's colour (the tile's own beside it), the cover's alpha; (D4036) from 20 km
  // out more and more the cover's, the colour its climate would give land there (15 cells of 10 km from any shore: nearly all).
  const [lonS, latS] = at(28, 28), kS = cell(lonS, latS), [lonF, latF] = at(15, 15), far = g.colour!.subarray(4 * cell(lonF, latF), 4 * cell(lonF, latF) + 4);
  assert.ok(g.data[cell(lonF, latF)] < 0 && Math.abs(far[1] - 7) < 20 && far[1] < 100 && far[3] === 7, `far out: ${far}`);
  assert.ok(g.data[kS] < 0);
  assert.deepEqual([...g.colour!.subarray(4 * kS, 4 * kS + 4)], [10, 200, 30, 7]);
  assert.equal(closeGroundAt(close, dirOf(lonS, latS), [0, 0, 0]), 0);
  // Beyond it: the relief, in the relief's ground's colours.
  const lonO = r.west + 1, latO = r.north - 1, kO = cell(lonO, latO);
  assert.ok(Math.abs(g.data[kO] - reliefAt(relief, dirOf(lonO, latO))) < 2);
  assert.deepEqual([...g.colour!.subarray(4 * kO, 4 * kO + 3)], [100, 100, 100]);
  assert.equal(closeGroundAt(close, dirOf(lonO, latO), [0, 0, 0]), -1);
  // As fine as the close-up's level (about 2.5 km at level 2... here 9.8 km), square on the ground.
  assert.ok(Math.abs(g.dLat * (Math.PI / 180) * 6371e3 - (Math.PI / 2) * 6371e3 / N2) < 1);
  // (D433) A little at a time (here a step at a time): the same picture to the bit; asked to stop, given up.
  assert.deepEqual(await closeUpDetailGently(close, relief, r, 'test', 2048, cover, true, 0), g);
  const stop = new AbortController(), given = closeUpDetailGently(close, relief, r, 'test', 2048, cover, true, 0, undefined, stop.signal);
  stop.abort();
  await assert.rejects(given, { name: 'AbortError' });
});
