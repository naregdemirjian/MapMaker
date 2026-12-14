// (D358) The Earth's heights prepared ahead: our own tiles' format, averaging down, an area's size worked out and
// downloaded (kept, then counted as here), one job at a time, stopped on asking; our own coarser zooms served once made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, existsSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from '../src/server/http.ts';
import { decodeTerrarium, encodeTerrarium, averageDown, tilesOf } from '../src/server/terrain-prepare.ts';
import { detailNeed, coarserNeed, ownTiles, TILE } from '../src/terrain/detail.ts';

const listen = (s: Server) => new Promise<number>((resolve) => s.listen(0, '127.0.0.1', () => resolve((s.address() as { port: number }).port)));
const close = (s: Server) => new Promise<void>((resolve) => s.close(() => resolve()));
const flat = (h: number) => new Float32Array(TILE * TILE).fill(h);

test('our own tiles: terrarium PNGs read back to the 256th of a metre; four averaged into one, a missing one filled from the others', () => {
  const h = new Float32Array(TILE * TILE);
  for (let k = 0; k < h.length; k++) h[k] = -11000 + ((k * 37) % 20000) + (k % 256) / 256;
  const back = decodeTerrarium(encodeTerrarium(h))!;
  assert.ok(back.every((v, k) => Math.abs(v - h[k]) < 1e-3), 'the same heights');
  assert.ok(decodeTerrarium(encodeTerrarium(h, true))!.every((v, k) => v === Math.round(h[k])), 'or to whole metres (our own overview)');
  assert.equal(decodeTerrarium(Buffer.from('not a png')), null);
  // Four tiles (north-west 100 m, north-east 200, south-west 300, south-east 400): each quarter of the one above.
  const one = averageDown([flat(100), flat(200), flat(300), flat(400)], 6, 10, 20)!;
  assert.deepEqual([one[0], one[TILE - 1], one[(TILE - 1) * TILE], one[TILE * TILE - 1]], [100, 200, 300, 400]);
  // A checkerboard of 0 and 10 m averages to 5 m.
  const board = new Float32Array(TILE * TILE).map((_, k) => ((k % TILE) + Math.floor(k / TILE)) % 2 ? 10 : 0);
  assert.ok(averageDown([board, board, board, board], 6, 10, 20)!.every((v) => v === 5));
  const holed = averageDown([flat(100), null, flat(300), flat(400)], 6, 10, 20)!;
  assert.ok(holed.every((v) => v === v), 'no hole');
  assert.equal(averageDown([null, null, null, null], 6, 10, 20), null);
});

test('the Caspian Sea: where some of four have its surface and others its floor, its floor (D355\'s squares not made again)', () => {
  // Zoom 6, the tile over the middle Caspian (about 50° E, 42° N): its four zoom-7 tiles.
  const [x, y] = [40, 23];
  const surface = flat(-29), floor = flat(-400);
  const mixed = new Float32Array(TILE * TILE).map((_, k) => (k % 2 ? -29 : -400));
  const out = averageDown([mixed, surface, floor, floor], 6, x, y)!;
  // In the north-west quarter (part of it over the sea's box) the surface is left out: the floor.
  const lonOf = (i: number) => -180 + ((x + (i + 0.5) / TILE) / 64) * 360;
  const i = Array.from({ length: TILE / 2 }, (_, k) => k).find((k) => lonOf(k) >= 46.6)!;
  assert.equal(out[60 * TILE + i], -400);
  // Where all four are its surface, the surface (drawn as the bundled grid's floor, as before).
  assert.equal(out[60 * TILE + TILE / 2 + 10], -29);
});

test('the views\' needs with our own zooms: zooms 6 and coarser our own, down to zoom 2; keys of their own; wide views the bundled grid still', () => {
  const world = { west: -180, east: 180, south: -85, north: 85 };
  assert.equal(detailNeed(world, 21000, 400, null, true), null, 'the whole Earth: the bundled grid (our overview reads paler there with today\'s light)');
  const n = detailNeed({ west: 30, east: 60, south: 30, north: 50 }, 2500, 400, null, true)!;
  assert.ok(n.z <= 6 && ownTiles(n) && n.key.startsWith('o'), JSON.stringify(n));
  assert.ok(!detailNeed({ west: 30, east: 60, south: 30, north: 50 }, 2500)!.key.startsWith('o'), 'not prepared: the tiles\' own');
  const close = detailNeed({ west: 40, east: 46, south: 38, north: 42 }, 500, 400, null, true)!;
  assert.ok(close.z >= 7 && !ownTiles(close) && !close.key.startsWith('o'), 'close in: the tiles themselves');
  const quick = coarserNeed(detailNeed({ west: 40, east: 46, south: 38, north: 42 }, 2000, 400, null, true)!)!;
  assert.ok(quick.z <= 6 && ownTiles(quick), 'the quick coarser heights: our own');
  assert.ok(coarserNeed(n, 9)!.z === 2, 'no coarser than zoom 2');
});

test('an area prepared: its size first, then its tiles downloaded and kept (counted as here after); one job at a time; stopped on asking; our own zooms served once made', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-prepare-'));
  const png = encodeTerrarium(flat(1234));
  let asked = 0, slow = false;
  const upstream = createServer((req, res) => {
    if (req.method === 'HEAD') { res.writeHead(200, { 'content-length': String(png.length) }); res.end(); return; }
    asked++;
    setTimeout(() => { res.writeHead(200, { 'content-type': 'image/png' }); res.end(png); }, slow ? 200 : 0);
  });
  const upPort = await listen(upstream);
  const cache = join(dir, 'tiles');
  const { server, registry } = createAppServer({ projectsDir: join(dir, 'projects'), staticDir: dir, appVersion: 'test', tileCacheDir: cache, tileSource: `http://127.0.0.1:${upPort}` });
  const port = await listen(server);
  const api = (path: string, method = 'GET', body?: unknown) => fetch(`http://127.0.0.1:${port}/api/terrain-prepare${path}`, { method, body: body ? JSON.stringify(body) : undefined, headers: body ? { 'content-type': 'application/json' } : undefined });
  const until = async (f: () => Promise<boolean>) => { for (let k = 0; k < 400; k++) { if (await f()) return; await new Promise((r) => setTimeout(r, 25)); } throw new Error('too slow'); };
  try {
    const first = await (await api('')).json();
    assert.deepEqual([first.job, first.overview, first.kept, first.total], [null, false, 0, 16384]);
    const area = { west: 44, east: 45, south: 40, north: 41 };
    const est = await (await api('/estimate', 'POST', { area, zmax: 9 })).json();
    assert.deepEqual(est.zooms.map((z: { z: number }) => z.z), [7, 8, 9]);
    const tiles = est.zooms.map((z: { tiles: number }) => z.tiles);
    assert.deepEqual(tiles, [7, 8, 9].map((z) => tilesOf(area, z).count));
    assert.equal(est.zooms[0].bytes, tiles[0] * png.length, 'sized by asking for a few of its tiles\' sizes');
    // Downloaded.
    assert.equal((await api('', 'POST', { kind: 'area', area, zmax: 9 })).status, 200);
    assert.equal((await api('', 'POST', { kind: 'world' })).status, 400, 'one job at a time');
    await until(async () => (await (await api('')).json()).job.phase === 'over');
    const done = (await (await api('')).json()).job;
    assert.deepEqual([done.done, done.total, done.failed, done.stopped], [tiles[0] + tiles[1] + tiles[2], tiles[0] + tiles[1] + tiles[2], 0, false]);
    const t = tilesOf(area, 9);
    assert.ok(existsSync(join(cache, '9', String(t.x0), `${t.y0}.png`)), 'kept where the service keeps its tiles');
    const again = await (await api('/estimate', 'POST', { area, zmax: 9 })).json();
    assert.deepEqual(again.zooms.map((z: { kept: number; bytes: number }) => [z.kept, z.bytes]), tiles.map((n: number) => [n, 0]), 'all here now');
    // Prepared again: nothing fetched.
    const before = asked;
    await api('', 'POST', { kind: 'area', area, zmax: 9 });
    await until(async () => (await (await api('')).json()).job.phase === 'over');
    assert.equal(asked, before);
    // The whole Earth, stopped on asking: what is in is kept, nothing made.
    slow = true;
    await api('', 'POST', { kind: 'world' });
    await new Promise((r) => setTimeout(r, 300));
    await api('', 'DELETE');
    await until(async () => (await (await api('')).json()).job.phase === 'over');
    const stopped = await (await api('')).json();
    assert.ok(stopped.job.stopped && stopped.job.done < 200 && stopped.kept > 0 && !stopped.overview, JSON.stringify(stopped.job));
    // Bad requests.
    for (const bad of [{ kind: 'area', area: { west: 5, east: 4, south: 0, north: 1 }, zmax: 9 }, { kind: 'area', area, zmax: 14 }, { kind: 'moon' }]) assert.equal((await api('', 'POST', bad)).status, 400, JSON.stringify(bad));
    // Our own zooms: served only once made (here, one put by hand), for `own=1`.
    const tilesOfZ = (q: string) => fetch(`http://127.0.0.1:${port}/api/terrain-tiles/5?t=19.11${q}`).then(async (r) => Buffer.from(await r.arrayBuffer()).readUInt32LE(0));
    assert.equal(await tilesOfZ('&own=1'), 0, 'not made');
    mkdirSync(join(cache, 'own', '5', '19'), { recursive: true });
    writeFileSync(join(cache, 'own', '5', '19', '11.png'), png);
    assert.equal(await tilesOfZ('&own=1'), png.length);
  } finally {
    registry.closeAll();
    await close(server);
    await close(upstream);
    rmSync(dir, { recursive: true, force: true });
  }
});
