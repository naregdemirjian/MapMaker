// Close-ups (the Planet Studio's overhaul, Stage 2 step 15, D286): the relief made finer where it is viewed, a level
// at a time from the relief at 5 km to about 150 m, each level's tiles from the level above's (blended at its joins,
// its water and ways); the tiles each needs at every level; made once (kept), the same whoever makes them; as the level
// above on average and finer; the level above smoothed once before it is read, so that its one-cell diagonal valleys
// are not read as rows of pits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync, inflateSync } from 'node:zlib';
import { closeUpPlan, makeCloseUp, memoryStore, encodeCloseTile, decodeCloseTile, type CloseStore } from '../src/planet/detail/closeup.ts';
import { reliefTop, parentWindowOf, reliefNeighbours, bakeTile, smoothedOnce, RELIEF, CLOSE, CLOSEST, KEPT, SETTINGS, type ReliefSource, type ReliefTileId } from '../src/planet/detail/relief.ts';
import { reliefSourceOf } from '../src/planet/detail/source.ts';
import { T, faceCells, cellMetres } from '../src/planet/detail/cube.ts';
import { newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';

const P = { level: 4, durationMyr: 200, frameEveryMyr: 25, sea: true } as const;
const key = (t: ReliefTileId) => `${t.face}/${t.x}/${t.y}`;

/** A store in memory, writing each tile's file to `disk` as it is made and reading from it (D287's, without the service). */
function diskStore(disk: Map<string, Uint8Array>, max?: number): CloseStore {
  const mem = memoryStore(max), writing: Array<Promise<unknown>> = [];
  return {
    get: (L, t) => mem.get(L, t),
    put(L, t, tile) { mem.put(L, t, tile); writing.push(encodeCloseTile(L, t, tile, deflateSync).then((b) => disk.set(`${L}/${key(t)}`, b))); },
    async load(L, ts) {
      await Promise.all(writing);
      for (const t of ts) {
        const b = disk.get(`${L}/${key(t)}`);
        if (!b || mem.get(L, t)) continue;
        const got = await decodeCloseTile(b, inflateSync, { level: L, ...t });
        if (got) mem.put(L, t, got.tile);
      }
    },
  };
}

test('the level above smoothed once: a valley one cell wide running diagonally reads as a valley, not as a row of pits', () => {
  const pw = 12, h = new Float32Array(pw * pw);
  for (let j = 0; j < pw; j++) for (let i = 0; i < pw; i++) h[j * pw + i] = i === j ? 0 : 100;
  // (Read between four cells, two on the valley and two beside it: as deep as the valley's own cells, or a pit's rim.)
  const rim = (a: Float32Array, i: number) => (a[i * pw + i] + a[(i + 1) * pw + i + 1] + a[i * pw + i + 1] + a[(i + 1) * pw + i]) / 4 - a[i * pw + i];
  const s = smoothedOnce(h, pw), before = rim(h, 5), after = rim(s, 5);
  assert.equal(before, 50);
  assert.ok(after < before / 3, `the rim between the valley's cells ${after.toFixed(1)} m (${before} m before)`);
  // (The valley still a valley: its cells lower than the ground beside it; a plane given back as it is.)
  assert.ok(s[5 * pw + 5] < s[5 * pw + 7] - 30);
  const plane = Float32Array.from({ length: pw * pw }, (_, k) => 3 * (k % pw) + 2 * Math.floor(k / pw)), sp = smoothedOnce(plane, pw);
  for (let j = 1; j < pw - 1; j++) for (let i = 1; i < pw - 1; i++) assert.ok(Math.abs(sp[j * pw + i] - plane[j * pw + i]) < 1e-4);
});

test('each close-up level\'s settings: valleys of their own from about ten cells\' drainage, from 1.2 km to 150 m', () => {
  for (let L = CLOSE; L <= CLOSEST; L++) {
    const s = SETTINGS[L], cells = s.channelArea! / cellMetres(L, 6371) ** 2;
    assert.ok(s && s.steps >= 10 && cells > 8 && cells < 12, `level ${L}: ${cells.toFixed(1)} cells`);
  }
});

test('a close-up\'s plan: its own tiles blended with every tile round them; above, every cell a window reads blended as with every tile round it made', () => {
  const want: ReliefTileId[] = [{ face: 2, x: 40, y: 21 }, { face: 2, x: 41, y: 21 }], plan = closeUpPlan(6, want);
  assert.deepEqual([...plan.make.keys()], [6, 5, 4, 3]);
  assert.deepEqual(plan.blend.get(6)!.map(key), want.map(key));
  const made6 = new Set(plan.make.get(6)!.map(key));
  for (const t of want) for (const q of reliefNeighbours(t.face, t.x, t.y, 6)) assert.ok(made6.has(key(q)), `${key(q)} made`);
  // (Two tiles side by side at 600 m: 12 made round them; above, the 9 under their windows.)
  assert.equal(plan.make.get(6)!.length, 12);
  for (const L of [5, 4, 3]) assert.ok(plan.make.get(L)!.length <= 12, `level ${L}: ${plan.make.get(L)!.length} tiles`);
  // Every cell the windows read, blended from the tiles made, as blended with every tile round them (made up heights,
  // the same for a tile whoever asks).
  const fake = (L: number, t: ReliefTileId) => Float32Array.from({ length: KEPT * KEPT }, (_, k) => ((Math.imul(k + 1, 2654435761) ^ Math.imul(t.x * 7 + t.y * 131 + t.face * 977 + L, 40503)) >>> 0) % 1000);
  for (let L = 6; L > RELIEF; L--) {
    const made = new Set(plan.make.get(L - 1)!.map(key)), all = new Map<string, Float32Array>(), part = new Map<string, Float32Array>();
    for (const t of plan.blend.get(L - 1)!) for (const q of reliefNeighbours(t.face, t.x, t.y, L - 1)) { const h = fake(L - 1, q); all.set(key(q), h); if (made.has(key(q))) part.set(key(q), h); }
    const blendWith = (from: Map<string, Float32Array>) => new Map(plan.blend.get(L - 1)!.map((t) => [key(t), bakeTile(t.face, t.x, t.y, (q) => from.get(key(q)), L - 1)] as const));
    const full = blendWith(all), some = blendWith(part);
    let read = 0;
    for (const t of plan.make.get(L)!) parentWindowOf(L, t.face, t.x, t.y, (w, k) => {
      const kq = `${w.f[k]}/${w.gi[k] >> 8}/${w.gj[k] >> 8}`, c = (w.gj[k] & 255) * T + (w.gi[k] & 255);
      assert.ok(full.has(kq), `level ${L - 1}: ${kq} blended`);
      assert.equal(some.get(kq)![c], full.get(kq)![c]);
      read++;
    });
    assert.ok(read > 0);
  }
});

/** The test planet's relief source, its coarsest level, and a place with coast and hills: made once for the tests below. */
let placed: Promise<{ src: ReliefSource; top: ReturnType<typeof reliefTop>; want: ReliefTileId }> | null = null;
const place = () => (placed ??= (async () => {
  const src: ReliefSource = await reliefSourceOf(new Pipeline(new LocalExecutor()), newDefinition('earthlike', 4), P), top = reliefTop(src, 6), N0 = faceCells(0);
  // A place with coast and hills (by the coarsest level: land on near half of a tile at 1.2 km, the highest over 500 m).
  let f = 0, tx = 0, ty = 0, best = Infinity;
  for (let ff = 0; ff < 6; ff++) for (let y = 4; y < 28; y += 2) for (let x = 4; x < 28; x += 2) {
    let landN = 0, hi = -Infinity;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const v = top.h[(ff * N0 + y * 8 + j) * N0 + x * 8 + i]; if (v > 0) landN++; hi = Math.max(hi, v); }
    const score = Math.abs(landN / 64 - 0.5);
    if (hi > 500 && score < best) { best = score; f = ff; tx = x; ty = y; }
  }
  return { src, top, want: { face: f, x: tx, y: ty } };
})());

test('a close-up at 1.2 km: made level by level from the relief\'s tiles, kept and not made again (in hand or read back from disk), the same whoever makes it; as the level above on average, and finer', async (ctx) => {
  const { src, top, want } = await place(), f = want.face;
  const disk = new Map<string, Uint8Array>(), store = diskStore(disk), exec = new LocalExecutor(), t0 = performance.now();
  const a = await makeCloseUp(CLOSE, [want], { src, top, exec, store }, { steps: 3 });
  const seconds = (performance.now() - t0) / 1000;
  const plan = closeUpPlan(CLOSE, [want]), planned = [...plan.make.values()].reduce((s, m) => s + m.length, 0);
  ctx.diagnostic(`${a.made} tiles made (levels 3 to 5) in ${seconds.toFixed(1)} s`);
  assert.equal(a.made, planned);
  const h = a.heights.get(key(want))!;
  assert.equal(h.length, T * T);
  // Kept: asked again, nothing made, the same heights; made again in a store of its own, the same.
  const again = await makeCloseUp(CLOSE, [want], { src, top, exec, store }, { steps: 3 });
  assert.equal(again.made, 0);
  assert.ok(again.heights.get(key(want))!.every((v, k) => v === h[k]), 'the same heights from the kept tiles');
  const fresh = await makeCloseUp(CLOSE, [want], { src, top, exec, store: memoryStore() }, { steps: 3 });
  assert.ok(fresh.heights.get(key(want))!.every((v, k) => v === h[k]), 'the same heights made again');
  // Read back from disk into a store of its own (D287): nothing made, the same heights (kept in whole metres).
  const fromDisk = await makeCloseUp(CLOSE, [want], { src, top, exec, store: diskStore(disk) }, { steps: 3 });
  assert.equal(fromDisk.made, 0, 'every tile read back');
  assert.ok(fromDisk.heights.get(key(want))!.every((v, k) => v === h[k]), 'the same heights read back');
  // As the level above on average: each 2 × 2 of its cells against the cell above (blended), land and sea the same, heights within some tens of metres.
  const upper = await makeCloseUp(CLOSE - 1, [{ face: f, x: want.x >> 1, y: want.y >> 1 }], { src, top, exec, store }, { steps: 3 });
  assert.equal(upper.made, 0, 'the level above already in hand');
  const hu = upper.heights.get(`${f}/${want.x >> 1}/${want.y >> 1}`)!, ox = (want.x & 1) * (T / 2), oy = (want.y & 1) * (T / 2);
  let cells = 0, agree = 0, land = 0, diff = 0;
  for (let j = 0; j < T; j += 2) for (let i = 0; i < T; i += 2) {
    const m = (h[j * T + i] + h[j * T + i + 1] + h[(j + 1) * T + i] + h[(j + 1) * T + i + 1]) / 4, v = hu[(oy + j / 2) * T + ox + i / 2];
    cells++; if ((m > 0) === (v > 0)) agree++;
    if (v > 0) { land++; diff += Math.abs(m - v); }
  }
  ctx.diagnostic(`land and sea the same on ${(100 * agree / cells).toFixed(1)} %; ${land} land cells within ${(diff / Math.max(1, land)).toFixed(1)} m`);
  assert.ok(agree / cells > 0.95, `land and sea the same on ${(100 * agree / cells).toFixed(1)} %`);
  assert.ok(land > 1000 && diff / land < 80, `${land} land cells within ${(diff / Math.max(1, land)).toFixed(1)} m`);
  // Finer: its land rougher from cell to cell (each cell against the four beside it) than the level above read smoothly
  // at its cells. (Not steeper everywhere: D296's ridges rise from the sea as steeply at either level.)
  const steep = (at: (i: number, j: number) => number) => { let s = 0, n = 0; for (let j = 2; j < T - 2; j++) for (let i = 2; i < T - 2; i++) { if (!(at(i, j) > 0)) continue; s += Math.abs(at(i + 1, j) + at(i - 1, j) + at(i, j + 1) + at(i, j - 1) - 4 * at(i, j)); n++; } return s / Math.max(1, n); };
  const fine = steep((i, j) => h[j * T + i]);
  const coarse = steep((i, j) => {
    const x = Math.min(T - 2, Math.max(0, ox + (i + 0.5) / 2 - 0.5)), y = Math.min(T - 2, Math.max(0, oy + (j + 0.5) / 2 - 0.5)), x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0;
    return (hu[y0 * T + x0] * (1 - u) + hu[y0 * T + x0 + 1] * u) * (1 - v) + (hu[(y0 + 1) * T + x0] * (1 - u) + hu[(y0 + 1) * T + x0 + 1] * u) * v;
  });
  ctx.diagnostic(`a cell ${fine.toFixed(1)} m off the four beside it at 1.2 km, ${coarse.toFixed(1)} m read smoothly from 2.5 km`);
  assert.ok(fine > 1.05 * coarse, `a cell ${fine.toFixed(1)} m off the four beside it at 1.2 km, ${coarse.toFixed(1)} m read smoothly from 2.5 km`);
});

test('(Map Studio, D4014) a close-up of more tiles than its store keeps in memory (a poster): made all the same, the same heights; those kept on disk read, not made again', async () => {
  const { src, top, want } = await place(), exec = new LocalExecutor(), up = { face: want.face, x: want.x >> 1, y: want.y >> 1 };
  const plan = closeUpPlan(CLOSE - 1, [up]), planned = [...plan.make.values()].reduce((s, m) => s + m.length, 0);
  const own = (await makeCloseUp(CLOSE - 1, [up], { src, top, exec, store: memoryStore() }, { steps: 3 })).heights.get(key(up))!;
  const disk = new Map<string, Uint8Array>(), few = 3;
  assert.ok(planned > 3 * few, `${planned} tiles against the ${few} kept`);
  const a = await makeCloseUp(CLOSE - 1, [up], { src, top, exec, store: diskStore(disk, few) }, { steps: 3 });
  assert.equal(a.made, planned);
  assert.ok(a.heights.get(key(up))!.every((v, k) => v === own[k]), 'the same heights with few tiles kept');
  const again = await makeCloseUp(CLOSE - 1, [up], { src, top, exec, store: diskStore(disk, planned) }, { steps: 3 });
  assert.equal(again.made, 0, 'every tile read back');
  assert.ok(again.heights.get(key(up))!.every((v, k) => v === own[k]), 'the same heights read back');
});

test('(D433) a close-up hands over the levels above as it blends them, each tile as its own close-up has it; from tiles in hand too; stopped, it is given up and the tiles made are kept', async () => {
  const { src, top, want } = await place(), exec = new LocalExecutor(), store = memoryStore();
  const got = new Map<number, Map<string, Float32Array>>();
  const a = await makeCloseUp(CLOSE, [want], { src, top, exec, store }, { steps: 3, levels: [CLOSE - 1, CLOSE - 2], onLevel: (L, h) => got.set(L, h) });
  // (Every level above made for it handed over, the close-up's own not: it is what is given back.)
  assert.deepEqual([...got.keys()], Array.from({ length: CLOSE - RELIEF }, (_, i) => RELIEF + i));
  // The tile above the close-up's, as its own close-up (a level coarser) has it, to the last bit.
  const up: ReliefTileId = { face: want.face, x: want.x >> 1, y: want.y >> 1 }, k = key(up);
  const own = await makeCloseUp(CLOSE - 1, [up], { src, top, exec, store: memoryStore() }, { steps: 3 });
  assert.ok(got.get(CLOSE - 1)!.get(k)!.every((v, i) => v === own.heights.get(k)![i]), 'the level above handed over as its own close-up');
  // Asked again with all in hand: nothing made, the levels asked for blended from the tiles in hand, the same.
  const again = new Map<number, Map<string, Float32Array>>();
  const b = await makeCloseUp(CLOSE, [want], { src, top, exec, store }, { steps: 3, levels: [CLOSE - 1, CLOSE - 2], onLevel: (L, h) => again.set(L, h) });
  assert.equal(b.made, 0);
  assert.deepEqual([...again.keys()], [CLOSE - 2, CLOSE - 1]);
  assert.ok(again.get(CLOSE - 1)!.get(k)!.every((v, i) => v === own.heights.get(k)![i]), 'the same from the tiles in hand');
  assert.ok(b.heights.get(key(want))!.every((v, i) => v === a.heights.get(key(want))![i]));
  // Stopped once two tiles are made: given up, those made kept; asked again, the rest made, the same heights.
  const fresh = memoryStore(), stop = new AbortController();
  let made = 0;
  await assert.rejects(makeCloseUp(CLOSE, [want], { src, top, exec, store: fresh }, { steps: 3, stop: stop.signal, onProgress: () => { if (++made === 2) stop.abort(); } }), (e: Error) => e.name === 'AbortError');
  assert.ok(made >= 2 && made <= 3, `${made} tiles made before it was given up`);
  const c = await makeCloseUp(CLOSE, [want], { src, top, exec, store: fresh }, { steps: 3 });
  assert.equal(c.made + made, a.made);
  assert.ok(c.heights.get(key(want))!.every((v, i) => v === a.heights.get(key(want))![i]));
});
