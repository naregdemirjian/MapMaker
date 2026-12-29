// The browser's store for galaxies (D3041, src/space/galaxy-store.ts): whichever part of it was there before, all of its places are
// there afterwards, with what lay in them; and nobody opens it besides.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** A browser's store, as little of one as this needs: databases by name, each with a version and its places. */
function browser(had: Record<string, Map<string, unknown>> | null, version: number): { open: (name: string, v: number) => unknown; places: Map<string, Map<string, unknown>> } {
  const places = new Map(Object.entries(had ?? {})); let at = had ? version : 0;
  const later = (f: () => void): void => { setTimeout(f, 0); };
  const db = {
    objectStoreNames: { contains: (p: string) => places.has(p) }, close() {},
    createObjectStore: (p: string) => { if (places.has(p)) throw new Error(`${p} is there already`); places.set(p, new Map()); },
    transaction: (p: string) => {
      if (!places.has(p)) throw new Error(`no place called ${p}`); const s = places.get(p)!, t: { oncomplete?: () => void; objectStore: () => unknown } = {
        objectStore: () => ({ get: (k: string) => { later(() => t.oncomplete?.()); return { result: s.get(k) }; }, put: (v: unknown, k: string) => { s.set(k, v); later(() => t.oncomplete?.()); return { result: k }; } }),
      }; return t;
    },
  };
  return { places, open: (_name, v) => { const r: Record<string, unknown> & { result: unknown; onupgradeneeded?: () => void; onsuccess?: () => void; onerror?: () => void } = { result: db }; later(() => { if (v < at) { r.error = new Error('an older version'); r.onerror?.(); return; } if (v > at) { at = v; r.onupgradeneeded?.(); } r.onsuccess?.(); }); return r; } };
}

test('all its places are there, whichever of them was made first, and what lay in them still does', async () => {
  const had: Array<Record<string, Map<string, unknown>> | null> = [null, { pictures: new Map([['a', 1]]) }, { parts: new Map([['a', 1]]) }];
  for (const [i, h] of had.entries()) {
    const b = browser(h, 1); (globalThis as { indexedDB?: unknown }).indexedDB = b;
    const { inStore } = await import(`../src/space/galaxy-store.ts?${i}`) as typeof import('../src/space/galaxy-store.ts');
    for (const place of ['pictures', 'parts', 'maps'] as const) { await inStore(place, 'readwrite', (s) => s.put(place, 'new')); assert.equal(await inStore(place, 'readonly', (s) => s.get('new')), place); }
    for (const p of Object.keys(h ?? {})) assert.equal(await inStore(p as 'parts', 'readonly', (s) => s.get('a')), 1, 'what lay there');
    assert.deepEqual([...b.places.keys()].sort(), ['maps', 'parts', 'pictures']);
  }
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
});

test('it is opened in one place alone', () => {
  const dir = join(import.meta.dirname, '..', 'src', 'space'), opens = readdirSync(dir).filter((f) => /^galaxy.*\.ts$/.test(f) && /indexedDB\s*\.\s*open/.test(readFileSync(join(dir, f), 'utf8')));
  assert.deepEqual(opens, ['galaxy-store.ts']);
});
