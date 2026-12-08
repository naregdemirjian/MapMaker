// The Earth's finer heights in the working view (D356): tiles asked for many at once, the most wanted first; what is no
// longer wanted dropped; the finest grid kept that covers the view drawn, never a coarser one after it; the whole view
// covered by coarser heights first; a grid with a tile missing made again later.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detailSoon, detailLoading, detailNow, detailIdle, forgetDetail, setTileDecoder } from '../src/terrain/detail-cache.ts';
import { detailNeed, covers, TILE, type DetailGrid } from '../src/terrain/detail.ts';
import type { ElevationGrid } from '../src/terrain/grid.ts';

const W = 720, H = 360;
const base = { grid: { width: W, height: H, step: 1, data: new Int16Array(W * H) } as ElevationGrid, key: 'b' };
// A tile's "PNG": its zoom, column and row; its heights: 100 × its zoom everywhere.
setTileDecoder(async (png) => new Int16Array(TILE * TILE).fill(100 * png[0]));
type Ask = { z: number; tiles: string[]; answer: () => void };
let asked: Ask[] = [], missing = new Set<string>();
const realFetch = globalThis.fetch;
const realNow = Date.now;
globalThis.fetch = (async (url: string) => {
  const m = /terrain-tiles\/(\d+)\?t=(.*)$/.exec(String(url));
  if (!m) throw new Error(`unexpected ${url}`);
  const z = Number(m[1]), list = m[2].split(',');
  return new Promise((resolve) => {
    asked.push({ z, tiles: list, answer: () => {
      const head = Buffer.alloc(4 * list.length), body: Buffer[] = [];
      list.forEach((t, i) => { if (missing.has(`${z}/${t}`)) return; head.writeUInt32LE(1, 4 * i); body.push(Buffer.from([z])); });
      resolve(new Response(Buffer.concat([head, ...body])));
    } });
  });
}) as typeof fetch;
const settle = () => new Promise((r) => setTimeout(r, 5));
/** Answers every request, as they come, until nothing is being fetched or made. */
async function answerAll(): Promise<void> {
  for (let k = 0; k < 2000; k++) {
    await settle();
    const a = asked.shift();
    if (a) a.answer();
    else if (detailIdle()) return;
  }
  throw new Error('still busy');
}
const viewOf = (lon: number, lat: number, km: number) => ({ west: lon - km / 170, east: lon + km / 170, south: lat - km / 300, north: lat + km / 300 });
const needFor = (v: ReturnType<typeof viewOf>, mpp: number) => {
  const dx = (v.east - v.west) / 2, dy = (v.north - v.south) / 2;
  return detailNeed({ west: v.west - dx, east: v.east + dx, south: v.south - dy, north: v.north + dy }, mpp, 400, { west: v.west - dx / 2, east: v.east + dx / 2, south: v.south - dy / 2, north: v.north + dy / 2 })!;
};

test('the working view: the most wanted tiles first, many to a request; what is no longer wanted is dropped; the finest covering grid drawn', async () => {
  forgetDetail(); asked = [];
  let ready = 0;
  const close = viewOf(44, 42, 600), closeNeed = needFor(close, 400);
  assert.equal(detailSoon(close, closeNeed, base, () => ready++), null, 'nothing yet');
  await settle();
  assert.ok(asked.length > 0 && asked.length <= 6, `at most six requests at once (${asked.length})`);
  assert.ok(asked.every((a) => a.tiles.length <= 16));
  assert.ok(asked[0].z < closeNeed.z, `the coarser heights asked for first (zoom ${asked[0].z}, the view's ${closeNeed.z})`);
  assert.ok(detailLoading()!.total > 0, 'how far along');
  await answerAll();
  const g1 = detailSoon(close, closeNeed, base, () => ready++)!;
  assert.equal(g1.z, closeNeed.z, 'the view\'s own heights');
  assert.ok(covers(g1, close) && ready >= 1);
  assert.equal(detailLoading(), null);
  // Out a long way: the close grid no longer covers the view; it is drawn until the wider one's coarser heights come.
  const far = viewOf(44, 42, 2400), farNeed = needFor(far, 1500);
  assert.equal(detailSoon(far, farNeed, base, () => ready++), g1, 'meanwhile, the grid drawn last');
  await settle();
  const before = asked.length;
  // And out further before any of it came: what was asked for the first is dropped, not fetched.
  const farther = viewOf(44, 42, 5000), fartherNeed = needFor(farther, 2700);
  detailSoon(farther, fartherNeed, base, () => ready++);
  await answerAll();
  const zooms = new Set(asked.slice(before).map((a) => a.z));
  const g2 = detailSoon(farther, fartherNeed, base, () => ready++)!;
  assert.ok(covers(g2, farther), 'the whole view covered');
  assert.ok(!zooms.has(farNeed.z) || farNeed.z === fartherNeed.z, 'the tiles of the view left were not fetched');
  // Back in close: the close grid, kept, at once; never a coarser one after it.
  const back = detailSoon(close, closeNeed, base, () => ready++);
  assert.equal(back, g1, 'the finest kept that covers the view');
  for (let k = 0; k < 3; k++) { await answerAll(); assert.equal(detailSoon(close, closeNeed, base, () => ready++), g1); }
});

test('a grid made with a tile missing is made again a minute later; one with every tile is kept as it is', async () => {
  forgetDetail(); asked = [];
  const v = viewOf(10, 46, 500), need = needFor(v, 300);
  missing = new Set([`${need.z}/${need.x0}.${need.y0}`]);
  detailSoon(v, need, base, () => undefined);
  await answerAll();
  const g = detailSoon(v, need, base, () => undefined)!;
  assert.equal(g.z, need.z);
  assert.equal(g.whole, false);
  missing = new Set();
  detailSoon(v, need, base, () => undefined);
  await answerAll();
  assert.equal(detailSoon(v, need, base, () => undefined), g, 'within the minute: as it was');
  const t = realNow() + 61_000;
  Date.now = () => t;
  try {
    detailSoon(v, need, base, () => undefined);
    await answerAll();
    const again = detailSoon(v, need, base, () => undefined)!;
    assert.notEqual(again, g);
    assert.equal(again.whole, true, 'the missing tile had');
  } finally { Date.now = realNow; }
});

test('an export waits for its frame\'s heights, and uses a kept grid as fine', async () => {
  forgetDetail(); asked = [];
  const v = viewOf(10, 46, 500), need = needFor(v, 300);
  const p = detailNow(v, need, base);
  await answerAll();
  const g = (await p)!;
  assert.ok(g && covers(g, v));
  asked = [];
  assert.equal(await detailNow(v, need, base), g as DetailGrid);
  assert.equal(asked.length, 0);
  globalThis.fetch = realFetch;
});
