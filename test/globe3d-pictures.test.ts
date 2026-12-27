// The globe's pictures: which are brought for which world, and what is drawn until they have come (D1222).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEarth, loadMoon, loadSky } from '../src/globe3d/assets.ts';
import { GlobeView } from '../src/globe3d/view.ts';
import { EARTH } from '../src/globe3d/worlds.ts';
import type { GlobeRenderer } from '../src/globe3d/renderer.ts';

/** The three loaders over files as they are in the project, and a card that only writes down what it is given. */
async function brought(load: typeof loadSky | typeof loadEarth | typeof loadMoon): Promise<{ asked: string[]; there: string[]; steps: number; told: unknown }> {
  const asked: string[] = [], there: string[] = [], was = { fetch: globalThis.fetch, bitmap: globalThis.createImageBitmap };
  const on = (name: string) => { there.push(name); return {} as WebGLTexture; };
  const card = {
    uploadSlices: (name: string) => { let slices = 0; return async () => { if (++slices < 3) return false; on(name); return true; }; },
    imageTexture: on, starField: on, heightNormals: on, heights: (name: string, _w: number, _h: number, km: Float32Array) => { on(name); let top = 0; for (const v of km) top = Math.max(top, v); return top; },
    drop: (name: string) => { there.splice(there.indexOf(name), 1); },
  } as unknown as GlobeRenderer;
  globalThis.fetch = (async (url: string) => { asked.push(url.split('/').pop()!); return new Response(new Uint8Array(readFileSync(url))); }) as unknown as typeof fetch;
  globalThis.createImageBitmap = (async () => ({ width: 4, height: 2, close() {} })) as unknown as typeof createImageBitmap;
  let steps = 0;
  try { return { told: await load(card, async () => {}, () => { steps++; }), asked, there, steps }; } finally { globalThis.fetch = was.fetch; globalThis.createImageBitmap = was.bitmap; }
}

test("every globe is brought the stars, the Sun and a small Earth alone; the real Earth's own pictures and its Moon's come by themselves (D1222)", async () => {
  const sky = await brought(loadSky), earth = await brought(loadEarth), moon = await brought(loadMoon);
  assert.deepEqual([sky.there, sky.steps], [['stars', 'sun', 'earth:small'], 2]);
  assert.ok(!sky.asked.some((f) => /^earth-(day|night|clouds|water|4096)|^moon/.test(f)), `asked for: ${sky.asked.join(', ')}`);
  assert.deepEqual([earth.there, earth.steps], [['day', 'nrm', 'high', 'clouds', 'night'], 4]);
  // (How high its highest land is, for the shadows: D1220. Its heights are means over some 10 km.)
  const { rows, top } = earth.told as { rows: number; top: number };
  assert.ok(rows === 2048 && top > 6 && top < 8.9, `${rows} rows, ${top} km`);
  assert.deepEqual([moon.there, moon.steps], [['moon', 'moonNrm'], 2]);
});

test('until its pictures have come the Earth is drawn small, its clouds in it, and nothing else of it is read; a still waits for them (D1222)', async () => {
  const tex = Object.fromEntries(['day', 'nrm', 'clouds', 'night', 'moon', 'moonNrm', 'sun', 'earth:small'].map((k) => [k, k])) as unknown as Record<string, WebGLTexture>;
  const globe = (here: Record<string, unknown>) => ({
    renderer: { tex }, glow: 'stars', world: () => EARTH, look: () => 'photo', dressed: () => ({ clouds: true }), mine: (k: string) => k, ringed: () => false, worn: {}, maps: { base: { kind: null }, detail: { kind: null } },
    settings: { world: 'earth' }, sys: null, earthHigh: null, moonThere: false, ...here,
  });
  const its = GlobeView.prototype as unknown as { textures: () => Record<string, string>; earthWaits: () => boolean; earthHere: () => Promise<void> };
  const small = globe({}), whole = globe({ earthHigh: { rows: 2048, top: 7 }, moonThere: true });
  assert.deepEqual(its.textures.call(small as never), { u_stars: 'stars', u_sunTex: 'sun', u_day: 'earth:small' });
  assert.deepEqual(its.textures.call(whole as never), { u_stars: 'stars', u_sunTex: 'sun', u_day: 'day', u_nrm: 'nrm', u_clouds: 'clouds', u_night: 'night', u_moonCol: 'moon', u_moonNrm: 'moonNrm' });
  assert.deepEqual([small, whole, globe({ settings: { world: 'mars' } }), globe({ settings: { world: 'invented' } })].map((g) => its.earthWaits.call(g as never)), [true, false, false, false]);
  // In a system of one's own only a world that wears the real Earth waits for it, and it needs no Moon.
  const system = (wears: boolean, here = {}) => globe({ settings: { world: 'invented' }, sys: { at: 5, sys: { seat: (id: number) => (id === 5 ? { world: { wears } } : null) } }, ...here });
  assert.deepEqual([system(true), system(false), system(true, { earthHigh: { rows: 2048, top: 7 } })].map((g) => its.earthWaits.call(g as never)), [true, false, false]);
  const asked: boolean[] = [];
  for (const g of [small, whole, system(true)]) await its.earthHere.call({ ...g, earthWaits: its.earthWaits, bringEarth: async (moon: boolean) => { asked.push(moon); } } as never);
  assert.deepEqual(asked, [true, false], 'the Earth with its Moon, a world that wears it without');
});
