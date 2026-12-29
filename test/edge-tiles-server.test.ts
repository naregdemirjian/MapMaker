// (D2001) The land at the Earth's edges as the local data service passes it on: downloaded once and kept, that a tile has
// nothing kept too (and asked again after a month), what is no tile not kept; no other source than the one given; and
// prepared ahead with the Earth's heights, where they use it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, existsSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from '../src/server/http.ts';
import { encodeTerrarium, tilesOf } from '../src/server/terrain-prepare.ts';
import { trueLand, usesOld } from '../src/terrain/edge-tiles.ts';
import { TILE } from '../src/terrain/detail.ts';

const listen = (s: Server) => new Promise<number>((resolve) => s.listen(0, '127.0.0.1', () => resolve((s.address() as { port: number }).port)));
const close = (s: Server) => new Promise<void>((resolve) => { s.close(() => resolve()); s.closeAllConnections(); });
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPand the rest')]);
const lengths = (b: Buffer, n: number) => Array.from({ length: n }, (_, i) => b.readUInt32LE(4 * i));

test('the edges\' tiles: downloaded once and kept, so also that there is nothing; what is no tile is not; bad requests refused', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-edges-')), asked: string[] = [];
  const upstream = createServer((req, res) => {
    asked.push(req.url ?? '');
    if (req.url === '/6/20/10.webp') { res.writeHead(200, { 'content-type': 'image/webp' }); res.end(webp); }
    else if (req.url === '/6/1/1.webp') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<html>sign in first</html>'); }
    else if (req.url === '/6/2/2.webp') { res.writeHead(500); res.end(); }
    else { res.writeHead(404); res.end('Tile not found'); }
  });
  const upPort = await listen(upstream), cache = join(dir, 'tiles');
  const { server, registry } = createAppServer({ projectsDir: join(dir, 'projects'), staticDir: dir, appVersion: 'test', tileCacheDir: cache, tileSource: 'none', edgeSource: `http://127.0.0.1:${upPort}` });
  const port = await listen(server), get = (path: string) => fetch(`http://127.0.0.1:${port}/api/edge-tiles/${path}`);
  const body = async (path: string) => Buffer.from(await (await get(path)).arrayBuffer());
  try {
    const four = '6?t=20.10,0.0,1.1,2.2', first = await body(four);
    assert.deepEqual(lengths(first, 4), [webp.length, 0xffffffff, 0, 0], 'a tile; nothing there; a page that is no tile; a failure');
    assert.ok(first.subarray(16).equals(webp));
    const kept = (x: number, y: number) => join(cache, 'mapterhorn', '6', String(x), `${y}.webp`);
    assert.ok(statSync(kept(20, 10)).size === webp.length && statSync(kept(0, 0)).size === 0 && !existsSync(kept(1, 1)) && !existsSync(kept(2, 2)));
    const before = asked.length;
    await body(four);
    assert.deepEqual(asked.slice(before).sort(), ['/6/1/1.webp', '/6/2/2.webp'], 'only what is not kept is asked for again');
    // (A month on, whether there is still nothing is asked again; as long as nothing else is heard it stays so.)
    const old = new Date(Date.now() - 40 * 86_400_000);
    utimesSync(kept(0, 0), old, old);
    assert.deepEqual(lengths(await body('6?t=0.0'), 1), [0xffffffff]);
    assert.equal(asked.at(-1), '/6/0/0.webp');
    utimesSync(kept(0, 0), old, old);
    await close(upstream);
    assert.deepEqual(lengths(await body(four), 4), [webp.length, 0xffffffff, 0, 0], 'without the network: what is kept');
    for (const bad of ['6', '6?t=64.0', '12?t=0.0', '6?t=1', 'x?t=1.1', `6?t=${Array(33).fill('1.1').join(',')}`]) assert.equal((await get(bad)).status, 400, bad);
  } finally {
    registry.closeAll();
    await close(server);
    rmSync(dir, { recursive: true, force: true });
  }
});

test('(D2002) both sources: a connection that breaks is tried once more; a page that is no tile is not kept', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-edges-')), asked: string[] = [], cache = join(dir, 'tiles');
  const upstream = createServer((req, res) => {
    const url = req.url ?? '', first = !asked.includes(url);
    asked.push(url);
    if (url.includes('/9/9.')) { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<html>sign in first</html>'); }
    else if (first || url.includes('/7/7.')) req.socket.destroy();
    else { const png = url.endsWith('.png'); res.writeHead(200, { 'content-type': png ? 'image/png' : 'image/webp' }); res.end(png ? 'a png' : webp); }
  });
  const home = `http://127.0.0.1:${await listen(upstream)}`;
  const { server, registry } = createAppServer({ projectsDir: join(dir, 'projects'), staticDir: dir, appVersion: 'test', tileCacheDir: cache, tileSource: home, edgeSource: home });
  const port = await listen(server);
  const answer = async (path: string) => lengths(Buffer.from(await (await fetch(`http://127.0.0.1:${port}/api/${path}?t=20.10,7.7,9.9`)).arrayBuffer()), 3);
  try {
    assert.deepEqual(await answer('edge-tiles/6'), [webp.length, 0, 0]);
    assert.deepEqual(await answer('terrain-tiles/6'), [5, 0, 0]);
    for (const [ext, at] of [['webp', join(cache, 'mapterhorn', '6')], ['png', join(cache, '6')]]) {
      assert.deepEqual([[20, 10], [7, 7], [9, 9]].map(([x, y]) => [asked.filter((u) => u === `/6/${x}/${y}.${ext}`).length, existsSync(join(at, String(x), `${y}.${ext}`))]), [[2, true], [2, false], [1, false]], ext);
    }
  } finally {
    registry.closeAll();
    await close(server);
    await close(upstream);
    rmSync(dir, { recursive: true, force: true });
  }
});

test('where only the heights\' source is given, the edges\' own is not asked for (tests never reach the network)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-edges-'));
  for (const tileSource of ['none', 'http://127.0.0.1:9']) {
    const { server, registry } = createAppServer({ projectsDir: join(dir, 'projects'), staticDir: dir, appVersion: 'test', tileSource });
    const port = await listen(server), was = globalThis.fetch, out: string[] = [];
    globalThis.fetch = ((u: string, ...rest: []) => { if (!String(u).startsWith(`http://127.0.0.1:${port}/`)) out.push(String(u)); return was(u, ...rest); }) as typeof fetch;
    try {
      assert.deepEqual(lengths(Buffer.from(await (await fetch(`http://127.0.0.1:${port}/api/edge-tiles/6?t=20.10`)).arrayBuffer()), 1), [0]);
      assert.deepEqual(out, []);
    } finally { globalThis.fetch = was; registry.closeAll(); await close(server); }
  }
  rmSync(dir, { recursive: true, force: true });
});

test('prepared ahead: an area\'s tiles with the land they have from the edges\' source; none of the old where they are not used', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-edges-')), png = encodeTerrarium(new Float32Array(TILE * TILE).fill(12)), asked: string[] = [];
  const upstream = createServer((req, res) => {
    const edge = req.url!.endsWith('.webp');
    if (req.method === 'HEAD') { res.writeHead(200, { 'content-length': String(edge ? 5000 : 700) }); res.end(); return; }
    asked.push(req.url!);
    if (edge && req.url!.startsWith('/7/')) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': 'image/png' }); res.end(edge ? webp : png);
  });
  const home = `http://127.0.0.1:${await listen(upstream)}`, cache = join(dir, 'tiles');
  const { server, registry } = createAppServer({ projectsDir: join(dir, 'projects'), staticDir: dir, appVersion: 'test', tileCacheDir: cache, tileSource: home, edgeSource: home });
  const port = await listen(server);
  const api = async (path: string, method = 'GET', body?: unknown) => (await fetch(`http://127.0.0.1:${port}/api/terrain-prepare${path}`, { method, body: body ? JSON.stringify(body) : undefined, headers: { 'content-type': 'application/json' } })).json();
  const over = async () => { for (let k = 0; k < 400; k++) { const j = (await api('')).job; if (j?.phase === 'over') return j; await new Promise((r) => setTimeout(r, 25)); } throw new Error('too slow'); };
  try {
    assert.deepEqual((await api('')).edges, { kept: 0, total: 3700 }, 'the whole Earth\'s, down from zoom 6');
    // Oslo's fjord: part of its tiles with land from the edges' source, all with the old tiles.
    const oslo = { west: 9.5, east: 11.5, south: 58.6, north: 60 }, parents = (z: number, a: typeof oslo) => {
      const t = tilesOf(a, z), s = new Set<string>();
      for (let y = t.y0; y <= t.y1; y++) for (let x = t.x0; x <= t.x1; x++) if (trueLand(z, x, y, null)) s.add(`${z - 1}/${x >> 1}/${y >> 1}`);
      return s;
    };
    const est = await api('/estimate', 'POST', { area: oslo, zmax: 9 });
    for (const [i, z] of [7, 8, 9].entries()) {
      const old = tilesOf(oslo, z).count, more = parents(z, oslo).size;
      assert.ok(more > 0, `${more} at zoom ${z}`);
      assert.deepEqual([est.zooms[i].tiles, est.zooms[i].kept, est.zooms[i].bytes], [old + more, 0, old * 700 + more * 5000]);
    }
    await api('', 'POST', { kind: 'area', area: oslo, zmax: 9 });
    const done = await over(), all = est.zooms.reduce((n: number, z: { tiles: number }) => n + z.tiles, 0);
    assert.deepEqual([done.done, done.total, done.failed], [all, all, 0], 'a tile that has nothing is no failure');
    assert.deepEqual(asked.filter((u) => u.endsWith('.webp')).sort(), [7, 8, 9].flatMap((z) => [...parents(z, oslo)].map((k) => `/${k}.webp`)).sort());
    const again = await api('/estimate', 'POST', { area: oslo, zmax: 9 });
    assert.ok(again.zooms.every((z: { tiles: number; kept: number; bytes: number }) => z.kept === z.tiles && z.bytes === 0), 'all here now');
    // Greenland's middle: the old tiles have no say there, and are not fetched.
    asked.length = 0;
    const ice = { west: -42, east: -38, south: 71, north: 73 };
    assert.ok(!usesOld(8, tilesOf(ice, 8).y0));
    await api('', 'POST', { kind: 'area', area: ice, zmax: 8 });
    await over();
    assert.ok(asked.length > 0 && asked.every((u) => u.endsWith('.webp')), asked.join(' '));
    assert.equal(readdirSync(join(cache, '7')).length, tilesOf(oslo, 7).x1 - tilesOf(oslo, 7).x0 + 1);
  } finally {
    registry.closeAll();
    await close(server);
    await close(upstream);
    rmSync(dir, { recursive: true, force: true });
  }
});
