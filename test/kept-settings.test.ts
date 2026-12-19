// (D611, continuity-11) The interface's settings kept in a file of the desktop app as well, so that they do not depend
// on the address the app runs at.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { readKept, changeKept } from '../src/server/kept-settings.ts';
import { startMerge } from '../src/ui/kept-settings.ts';
import { createAppServer } from '../src/server/http.ts';

test('the file keeps only the interface\'s keys, and changes are merged into it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-kept-'));
  try {
    const f = join(dir, 'sub', 'kept.json');
    assert.deepEqual(readKept(f), {});
    changeKept(f, { 'mapmaker.docks': '{"a":1}', other: 'x', 'mapmaker.n': 5 as unknown as string });
    assert.deepEqual(readKept(f), { 'mapmaker.docks': '{"a":1}' });
    changeKept(f, { 'mapmaker.view.p': '[1]' }, ['mapmaker.docks']);
    assert.deepEqual(readKept(f), { 'mapmaker.view.p': '[1]' });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('at start the file wins; the browser\'s own keys it lacks are sent to it', () => {
  const r = startMerge({ 'mapmaker.docks': 'new', 'mapmaker.same': 's' }, [['mapmaker.docks', 'old'], ['mapmaker.same', 's'], ['mapmaker.only', 'here'], ['else', 'x']]);
  assert.deepEqual(r.apply, [['mapmaker.docks', 'new']]);
  assert.deepEqual(r.push, { 'mapmaker.only': 'here' });
  // A fresh address (nothing in the browser): everything comes from the file.
  assert.deepEqual(startMerge({ 'mapmaker.docks': 'd' }, []).apply, [['mapmaker.docks', 'd']]);
});

test('the service offers the file only where the app keeps one', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-kept-'));
  const file = join(dir, 'kept.json');
  const run = async (settingsFile?: string) => {
    const { server, registry } = createAppServer({ projectsDir: join(dir, 'p'), staticDir: dir, appVersion: 't', settingsFile });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/kept-settings`;
    try {
      await fetch(base, { method: 'POST', body: JSON.stringify({ set: { 'mapmaker.uiSize': '1.2' } }) });
      return await (await fetch(base)).json() as { values: Record<string, string> | null };
    } finally { registry.closeAll(); server.close(); }
  };
  try {
    assert.deepEqual(await run(), { values: null }, 'the browser version: none');
    assert.deepEqual(await run(file), { values: { 'mapmaker.uiSize': '1.2' } });
    assert.match(readFileSync(file, 'utf8'), /uiSize/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
