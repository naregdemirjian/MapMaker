// The Earth's finer heights in the working view (D356): tiles asked for many at once, the most wanted first; what is no
// longer wanted dropped; the finest grid kept that covers the view drawn, never a coarser one after it; the whole view
// covered by coarser heights first; a grid with a tile missing made again later. (D357) Drawn nested: what was sharp
// stays where it reaches, and a grid that comes in fades in over what was drawn before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detailSoon, detailStack, FADE_MS, detailLoading, detailNow, detailIdle, forgetDetail, setTileDecoder } from '../src/terrain/detail-cache.ts';
import { detailNeed, covers, TILE, type DetailGrid } from '../src/terrain/detail.ts';
import { heightLevels } from '../src/terrain/detail-maker.ts';
import type { ElevationGrid } from '../src/terrain/grid.ts';

const W = 720, H = 360;
const base = { grid: { width: W, height: H, step: 1, data: new Int16Array(W * H) } as ElevationGrid, key: 'b' };
// A tile's "PNG": its zoom, column and row; its heights: 100 × its zoom everywhere.
setTileDecoder(async (png) => new Int16Array(TILE * TILE).fill(100 * png[0]));
type Ask = { z: number; tiles: string[]; answer: () => void };
let asked: Ask[] = [], missing = new Set<string>();
const realFetch = globalThis.fetch;
const realNow = Date.now;
const fake = (async (url: string) => {
  // (D358: our own zooms, `own=1`, answered with heights of their own: 100 × (zoom + 100).)
  const own = String(url).endsWith('&own=1'), m = /terrain-tiles\/(\d+)\?t=([^&]*)/.exec(String(url));
  if (!m) throw new Error(`unexpected ${url}`);
  const z = Number(m[1]), list = m[2].split(',');
  return new Promise((resolve) => {
    asked.push({ z, tiles: list, answer: () => {
      const head = Buffer.alloc(4 * list.length), body: Buffer[] = [];
      list.forEach((t, i) => { if (missing.has(`${z}/${t}`)) return; head.writeUInt32LE(1, 4 * i); body.push(Buffer.from([own ? z + 100 : z])); });
      resolve(new Response(Buffer.concat([head, ...body])));
    } });
  });
}) as typeof fetch;
globalThis.fetch = fake;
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
  const meanwhile = detailStack(far, farNeed, base, () => ready++, true, 4096, () => [], 0)!;
  assert.ok(meanwhile.grids.includes(g1) || covers(meanwhile.grids[0], far), 'meanwhile, the grid drawn last (or one kept that covers the view)');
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
  assert.ok(back === g1, 'the finest kept that covers the view');
  for (let k = 0; k < 3; k++) { await answerAll(); assert.ok(detailSoon(close, closeNeed, base, () => ready++) === g1); }
});

test('the working view is drawn nested (D357): what was sharp stays, laid over what covers the view; a grid that comes in fades in over what was drawn before, then is drawn alone', async () => {
  forgetDetail(); asked = [];
  const stackOf = (v: ReturnType<typeof viewOf>, need: ReturnType<typeof needFor>, now: number) => detailStack(v, need, base, () => undefined, true, 4096, () => [], now);
  const close = viewOf(44, 42, 600), closeNeed = needFor(close, 400);
  assert.equal(stackOf(close, closeNeed, 0), null, 'nothing yet');
  await answerAll();
  // The close view's grid comes into the picture: fading in over the bundled heights, then all there.
  const first = stackOf(close, closeNeed, 1000)!;
  const g1 = first.grids[0];
  assert.equal(g1.z, closeNeed.z);
  assert.equal(first.fades[0], 0, 'at first not in the picture');
  assert.ok(first.settling, 'to be drawn again at once');
  const half = stackOf(close, closeNeed, 1000 + FADE_MS / 2)!;
  assert.ok(half.grids[0] === g1 && Math.abs(half.fades[0] - 0.5) < 1e-9 && half.settling, 'half in, half way');
  const there = stackOf(close, closeNeed, 1000 + FADE_MS)!;
  assert.deepEqual([there.grids.length, there.fades[0], there.settling], [1, 1, false], 'then all in, drawn alone, at rest');
  // Out a long way: nothing covers the view yet; the close grid is drawn where it reaches (its edge soft, in the picture).
  const far = viewOf(44, 42, 5000), farNeed = needFor(far, 2700);
  const meanwhile = stackOf(far, farNeed, 5000)!;
  assert.ok(meanwhile.grids[0] === g1 && !covers(g1, far), 'what was sharp stays');
  assert.equal(meanwhile.fades[0], 1, 'and does not fade in again');
  assert.equal(meanwhile.grids.length, 1, 'the same region\'s coarser heights add nothing under it');
  await answerAll();
  // The far view's own heights: over the close grid while they fade in, then alone.
  const coming = stackOf(far, farNeed, 9000)!;
  assert.ok(covers(coming.grids[0], far) && coming.grids[0].z === farNeed.z, 'the view\'s own heights on top');
  assert.equal(coming.fades[0], 0);
  assert.ok(coming.grids.includes(g1) && coming.fades[coming.grids.indexOf(g1)] === 1, 'what was drawn before under them, as it was');
  assert.ok(coming.grids.length <= 3);
  const done = stackOf(far, farNeed, 9000 + FADE_MS)!;
  assert.deepEqual([done.grids.length, done.fades[0], done.settling], [1, 1, false], 'then alone');
  assert.ok(done.grids[0] === coming.grids[0]);
  // Back in close: the close grid, kept, is as fine as the view wants and covers it: over the far one while it fades in.
  const back = stackOf(close, closeNeed, 20000)!;
  assert.ok(back.grids[0] === g1 && back.fades[0] === 0 && back.grids[1] === done.grids[0] && back.fades[1] === 1);
  assert.deepEqual(stackOf(close, closeNeed, 20000 + FADE_MS)!.grids.map((g) => g.key), [g1.key]);
});

test('(D2001) zoomed out from closer in: under a finer grid that only just covers the view the view\'s own, for its soft edge would show the far heights', async () => {
  forgetDetail(); asked = [];
  const stackOf = (v: ReturnType<typeof viewOf>, need: ReturnType<typeof needFor>, now: number) => detailStack(v, need, base, () => undefined, true, 4096, () => [], now)!;
  const close = viewOf(44, 42, 600), closeNeed = needFor(close, 400);
  stackOf(close, closeNeed, 0);
  await answerAll();
  const g1 = stackOf(close, closeNeed, 1000).grids[0], w = g1.width * g1.dLon, h = g1.height * g1.dLat;
  // A view that ends a fiftieth of the close grid's region inside it, on every side.
  const wide = { west: g1.west + w / 50, east: g1.west + w * 0.98, south: g1.north - h * 0.98, north: g1.north - h / 50 }, wideNeed = needFor(wide, 800);
  assert.ok(covers(g1, wide) && wideNeed.z < closeNeed.z);
  const meanwhile = stackOf(wide, wideNeed, 5000);
  assert.ok(meanwhile.grids[0] === g1 && meanwhile.grids[1].z < wideNeed.z, 'at once a coarser one kept, till the view\'s own is made');
  await answerAll();
  const coming = stackOf(wide, wideNeed, 9000), done = stackOf(wide, wideNeed, 9000 + FADE_MS);
  assert.ok(coming.grids[0] === g1 && coming.fades[0] === 1 && coming.grids[1].z === wideNeed.z && coming.fades[1] === 0, 'the sharper stays on top; the view\'s own fades in under it');
  assert.ok(done.grids.length === 2 && done.grids[0] === g1 && done.grids[1].z === wideNeed.z && covers(done.grids[1], wide) && !done.settling);
  // Back in the close view, which it covers with room to spare: alone again.
  assert.deepEqual(stackOf(close, closeNeed, 20000).grids.map((g) => g.key), [g1.key]);
});

test('a texture\'s heights made beforehand (D357): metres as floats, halved down to one cell', () => {
  const grid = { width: 5, height: 2, step: 2, data: Int16Array.from([1, 3, 5, 7, 9, 11, 13, 15, 17, 19]) } as ElevationGrid;
  const levels = heightLevels(grid);
  assert.deepEqual(levels.map((l) => l.length), [10, 2, 1]);
  assert.deepEqual([...levels[0]], [2, 6, 10, 14, 18, 22, 26, 30, 34, 38]);
  assert.deepEqual([...levels[1]], [14, 22], 'each the mean of the four under it');
  assert.deepEqual([...levels[2]], [18]);
  // (D2001) Of the Earth's grids close in, the finest heights alone say besides how near a shore is.
  const shore = { width: 5, height: 1, step: 1, dLat: 0.001, shores: true, data: Int16Array.from([4, -11, -31, -31, -31]) } as unknown as ElevationGrid;
  const [top, half] = heightLevels(shore);
  assert.ok(top[0] === 4 && [...top].slice(1).every((h, i) => h > shore.data[i + 1] && Math.floor(h) === shore.data[i + 1]), `${top}`);
  assert.deepEqual([...half], [-3.5, -31]);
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
  assert.ok(detailSoon(v, need, base, () => undefined) === g, 'within the minute: as it was');
  const t = realNow() + 61_000;
  Date.now = () => t;
  try {
    detailSoon(v, need, base, () => undefined);
    await answerAll();
    const again = detailSoon(v, need, base, () => undefined)!;
    assert.ok(again !== g);
    assert.equal(again.whole, true, 'the missing tile had');
  } finally { Date.now = realNow; }
});

test('(D2002) without its own tiles a view gets a coarser grid once, not over and over; it asks anew by itself after a minute, three times at most', async () => {
  forgetDetail(); asked = [];
  const v = viewOf(10, 46, 500), need = needFor(v, 300), realSet = globalThis.setTimeout;
  let later: (() => void) | null = null, drawn = 0, grid: DetailGrid | null = null, clock = realNow();
  // (As the app does: drawn anew whenever something is ready. The wait of a minute is kept here, to be called.)
  const draw = () => { drawn++; grid = detailSoon(v, need, base, () => { realSet(draw, 0); }); };
  globalThis.setTimeout = ((f: () => void, ms?: number, ...rest: []) => { if ((ms ?? 0) < 60_000) return realSet(f, ms, ...rest); later = f; return 0; }) as typeof setTimeout;
  Date.now = () => clock;
  const minute = () => { const f = later!; later = null; clock += 61_000; f(); return answerAll().then(settle).then(settle); };
  try {
    for (let x = need.x0; x <= need.x1; x++) for (let y = need.y0; y <= need.y1; y++) missing.add(`${need.z}/${x}.${y}`);
    draw();
    await answerAll(); await settle(); await settle();
    assert.ok(grid!.z < need.z && drawn <= 4 && detailIdle(), `a coarser grid, and then at rest (drawn ${drawn} times)`);
    assert.equal(await detailNow(v, need, base, 4096), grid, 'an export within the minute: the same');
    assert.equal(asked.length, 0);
    // One tile still lacking: its own grid, with a hole; asked for anew all the same.
    missing = new Set([`${need.z}/${need.x0}.${need.y0}`]);
    await minute();
    assert.ok(grid!.z === need.z && grid!.whole === false && later);
    await minute();
    await minute();
    assert.ok(grid!.whole === false && !later, 'three times in vain: it stays as it is');
    // Another view, and back: anew, and with all of it there no more.
    missing.clear();
    clock += 61_000; draw();
    await answerAll(); await settle(); await settle();
    assert.equal(grid!.whole, true);
    assert.equal(later, null);
  } finally { globalThis.setTimeout = realSet; Date.now = realNow; missing = new Set(); }
});

test('an export waits for its frame\'s heights, and uses a kept grid as fine', async () => {
  forgetDetail(); asked = [];
  const v = viewOf(10, 46, 500), need = needFor(v, 300);
  const p = detailNow(v, need, base);
  await answerAll();
  const g = (await p)!;
  assert.ok(g && covers(g, v));
  asked = [];
  assert.ok((await detailNow(v, need, base)) === (g as DetailGrid));
  assert.equal(asked.length, 0);
  globalThis.fetch = realFetch;
});

test('(D358) once our own overview is made: a grid of the tiles\' own zoom 6 kept is drawn while ours is made, then ours', async () => {
  forgetDetail(); asked = []; globalThis.fetch = fake;
  const v = viewOf(44, 42, 3000), dx = (v.east - v.west) / 2, dy = (v.north - v.south) / 2;
  const around = { west: v.west - dx, east: v.east + dx, south: v.south - dy, north: v.north + dy };
  const theirs = detailNeed(around, 1800)!, ours = detailNeed(around, 1800, 400, null, true)!;
  assert.ok(theirs.z === 6 && ours.z === 6 && ours.key === `o${theirs.key}`, `${theirs.key} ${ours.key}`);
  detailSoon(v, theirs, base, () => {});
  await answerAll();
  const before = detailSoon(v, theirs, base, () => {})!;
  assert.ok(before.key.startsWith('detail:6/') && before.data[0] === 600);
  assert.equal(detailSoon(v, ours, base, () => {}), before, 'theirs meanwhile');
  await answerAll();
  const after = detailSoon(v, ours, base, () => {})!;
  assert.ok(after.key.startsWith('detail:o6/') && after.data[Math.floor(after.data.length / 2)] === 10600, after.key);
  assert.ok((await detailNow(v, ours, base, 4096)) === after, 'exports too');
  globalThis.fetch = realFetch;
});
