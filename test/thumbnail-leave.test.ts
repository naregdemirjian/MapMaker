// (D612, continuity-28) The picture taken as the window closes: the map's middle, sent by beacon (a POST).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { coverCrop } from '../src/ui/cover-crop.ts';
import { createAppServer } from '../src/server/http.ts';

test('the middle of the map that fills the small picture without stretching', () => {
  assert.deepEqual(coverCrop(1920, 1080, 480, 270), { x: 0, y: 0, w: 1920, h: 1080 });
  assert.deepEqual(coverCrop(2000, 1080, 480, 270), { x: 40, y: 0, w: 1920, h: 1080 });
  assert.deepEqual(coverCrop(1000, 1000, 480, 270), { x: 0, y: 219, w: 1000, h: 563 });
  assert.deepEqual(coverCrop(0, 10, 480, 270).w, 0);
});

test('the service keeps a beacon\'s picture, not over one the user chose, and refuses what is not a JPEG', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-leave-'));
  const { server, registry } = createAppServer({ projectsDir: join(dir, 'p'), staticDir: dir, appVersion: 't' });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/projects`;
  try {
    const { id } = registry.create('Atlas');
    const url = `${base}/${encodeURIComponent(id)}/thumbnail`;
    assert.equal((await fetch(url, { method: 'POST', body: new Uint8Array([1, 2, 3, 4]) })).status, 400);
    assert.equal((await fetch(url, { method: 'POST', body: new Uint8Array([0xff, 0xd8, 0xff, 9]) })).status, 200);
    assert.deepEqual([...registry.thumbnail(id)!], [0xff, 0xd8, 0xff, 9]);
    writeFileSync(join(registry.dirOf(id), 'thumbnail-own.jpg'), new Uint8Array([7]));
    await fetch(url, { method: 'POST', body: new Uint8Array([0xff, 0xd8, 0xff, 1]) });
    assert.deepEqual([...registry.thumbnail(id)!], [7], 'the chosen one is shown, the app\'s own left alone');
  } finally { registry.closeAll(); server.close(); rmSync(dir, { recursive: true, force: true }); }
});
