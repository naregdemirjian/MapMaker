// The desktop app's window (D397): small at the start, with the projects alone in it, and made full once a project is
// open. The interface asks the local service; the desktop app answers with its hook; the browser version has none
// and the call does nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from '../src/server/http.ts';

const listen = (s: Server) => new Promise<number>((resolve) => s.listen(0, '127.0.0.1', () => resolve((s.address() as { port: number }).port)));
const close = (s: Server) => new Promise<void>((resolve) => s.close(() => resolve()));

test('the window is made full when the interface says a project is open; without a window the call does nothing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-window-'));
  try {
    let asked = 0;
    for (const windowFull of [() => { asked++; }, undefined]) {
      const { server, registry } = createAppServer({ projectsDir: join(dir, 'projects'), staticDir: dir, appVersion: 'test', tileSource: 'none', photoSource: 'none', windowFull });
      const port = await listen(server);
      try {
        const r = await fetch(`http://127.0.0.1:${port}/api/window`, { method: 'POST' });
        assert.equal(r.status, 200);
        assert.deepEqual(await r.json(), { ok: true });
        assert.equal((await fetch(`http://127.0.0.1:${port}/api/window`)).status >= 400, true, 'asked by POST alone');
      } finally { registry.closeAll(); await close(server); }
    }
    assert.equal(asked, 1, 'the hook called once, for the one call that had it');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
