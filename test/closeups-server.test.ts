// Planets' close-ups kept on this computer (the Planet Studio's overhaul, step 15, D287): the local service keeps each
// tile under the planet's key, reads it back, lets those used longest ago go beyond its cap, says how much it holds,
// lets them all go, and refuses tiles that do not exist; a tile's file reads back as the tile it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Server } from 'node:http';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';
import { createAppServer } from '../src/server/http.ts';
import { encodeCloseTile, decodeCloseTile, CLOSE_FILE_VERSION } from '../src/planet/detail/closeup.ts';
import { KEPT, type ReliefTile } from '../src/planet/detail/relief.ts';
import { T } from '../src/planet/detail/cube.ts';

const listen = (s: Server) => new Promise<number>((resolve) => s.listen(0, '127.0.0.1', () => resolve((s.address() as { port: number }).port)));
const close = (s: Server) => new Promise<void>((resolve) => s.close(() => resolve()));
const KEY = '0123456789abcdef0123456789abcdef';

/** A made-up tile: heights in whole metres, water and ways, the same for a seed. */
function tile(seed: number): ReliefTile {
  const h = Float32Array.from({ length: KEPT * KEPT }, (_, k) => ((Math.imul(k + seed, 2654435761) >>> 0) % 9000) - 3000);
  const Q = Float32Array.from({ length: T * T }, (_, k) => ((Math.imul(k + 7 * seed, 40503) >>> 0) % 100000) * 1.37e3);
  const dir = Int8Array.from({ length: T * T }, (_, k) => (k + seed) % 9);
  return { h, Q, dir };
}

test('a close-up tile\'s file reads back as the tile it was; a file of another tile or layout is not read', async () => {
  const t = tile(3), bytes = await encodeCloseTile(6, { face: 4, x: 37, y: 12 }, t, deflateSync);
  assert.equal(String.fromCharCode(...bytes.subarray(0, 4)), 'MMC1');
  assert.ok(bytes.length < 0.8 * (2 * KEPT * KEPT + 5 * T * T), `${bytes.length} bytes`);
  const got = await decodeCloseTile(bytes, inflateSync, { level: 6, face: 4, x: 37, y: 12 });
  assert.ok(got);
  assert.deepEqual(got.t, { face: 4, x: 37, y: 12 });
  assert.equal(got.level, 6);
  assert.ok(got.tile.h.every((v, k) => v === t.h[k]), 'heights');
  assert.ok(got.tile.Q.every((v, k) => v === t.Q[k]), 'water');
  assert.ok(got.tile.dir.every((v, k) => v === t.dir[k]), 'ways');
  assert.equal(await decodeCloseTile(bytes, inflateSync, { level: 6, face: 4, x: 38, y: 12 }), null, 'not this tile');
  const other = Uint8Array.from(bytes); other[4] = CLOSE_FILE_VERSION + 1;
  assert.equal(await decodeCloseTile(other, inflateSync), null, 'another layout');
});

test('close-ups kept by the service: kept and read back by the planet\'s key; those used longest ago let go beyond the cap; how much is kept; all let go; bad requests refused', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-closeups-'));
  try {
    const files = await Promise.all([1, 2, 3, 4, 5].map((s) => encodeCloseTile(5, { face: 2, x: s, y: 9 }, tile(s), deflateSync)));
    const each = Math.max(...files.map((f) => f.length)), cap = Math.floor(3.5 * each), root = join(dir, 'closeups');
    const { server, registry } = createAppServer({ projectsDir: join(dir, 'projects'), staticDir: dir, appVersion: 'test', closeupDir: root, closeupCap: cap });
    const port = await listen(server);
    const url = (path: string) => `http://127.0.0.1:${port}${path}`;
    const put = (x: number, bytes: Uint8Array) => fetch(url(`/api/closeups/${KEY}/5/2/${x}/9`), { method: 'PUT', body: Buffer.from(bytes) });
    try {
      // None kept yet.
      assert.equal((await fetch(url(`/api/closeups/${KEY}/5/2/1/9`))).status, 204);
      // Kept and read back as written.
      assert.equal((await put(1, files[0])).status, 200);
      const back = await fetch(url(`/api/closeups/${KEY}/5/2/1/9`));
      assert.equal(back.status, 200);
      assert.deepEqual(new Uint8Array(await back.arrayBuffer()), files[0]);
      assert.ok(existsSync(join(root, KEY, '5', '2-1-9.mmc')));
      // Three more, the first read again after the second is kept: the one used longest ago (the second) let go once
      // they take more than the cap.
      const pause = () => new Promise((r) => setTimeout(r, 15));
      await pause(); assert.equal((await put(2, files[1])).status, 200);
      await pause(); assert.equal((await fetch(url(`/api/closeups/${KEY}/5/2/1/9`))).status, 200);
      for (const x of [3, 4]) { await pause(); assert.equal((await put(x, files[x - 1])).status, 200); }
      const usage = await (await fetch(url('/api/closeups'))).json() as { bytes: number; tiles: number; cap: number };
      assert.equal(usage.cap, cap);
      assert.ok(usage.bytes <= cap, `${usage.bytes} bytes kept, cap ${cap}`);
      assert.equal((await fetch(url(`/api/closeups/${KEY}/5/2/2/9`))).status, 204, 'the one used longest ago let go');
      for (const x of [1, 4]) assert.equal((await fetch(url(`/api/closeups/${KEY}/5/2/${x}/9`))).status, 200, `tile ${x} kept`);
      // Refused: a tile that does not exist, a bad key, a file that is not a tile.
      for (const bad of [`/api/closeups/${KEY}/9/2/1/9`, `/api/closeups/${KEY}/5/6/1/9`, `/api/closeups/${KEY}/5/2/32/9`, `/api/closeups/${KEY}/5/2/x/9`, '/api/closeups/not-a-key/5/2/1/9', `/api/closeups/${KEY}/5/2/1/..%2F..`]) assert.equal((await fetch(url(bad))).status, 400, bad);
      assert.equal((await put(5, new TextEncoder().encode('not a tile at all, really'))).status, 400);
      // All let go.
      const cleared = await (await fetch(url('/api/closeups'), { method: 'DELETE' })).json() as { bytes: number; tiles: number };
      assert.deepEqual([cleared.bytes, cleared.tiles], [0, 0]);
      assert.equal((await fetch(url(`/api/closeups/${KEY}/5/2/1/9`))).status, 204);
    } finally {
      registry.closeAll();
      await close(server);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
