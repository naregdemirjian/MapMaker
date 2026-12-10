// A planet's land in detail made faster (D345, D370): each faster way gives the same as the slow way it stands for, to
// the last bit. (The erosion's own steps are held by the relief's tests, which pin what they give.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { tileGraph, reliefTile, reliefTop, topGraph, bakeTile, fieldsOf, TRIAL, RELIEF, KEPT, SPREAD, type Cells, type ReliefTile, type ReliefTileId, type ReliefSource, type ReliefTop } from '../src/planet/detail/relief.ts';
import { keepTop, topMade } from '../src/ui/planet-relief.ts';
import { DetailPlanet } from '../src/planet/detail/levels.ts';
import { reliefSourceOf } from '../src/planet/detail/source.ts';
import { heightsPicture, heightsPictureAgain, groundPicture } from '../src/planet/detail/pictures.ts';
import { reliefBase, groundBase, reliefMapOf, reliefArray, canShare, markPicture, pictureReach, type ReliefMap } from '../src/planet/detail/relief-map.ts';
import { makeStandardRelief, waterBaseOf } from '../src/planet/detail/whole.ts';
import { waterHeights } from '../src/planet/detail/water.ts';
import { T, faceCells, faceDir, faceOf, faceAB, cellA, cellB, colOf, rowOf, cellMetres, type V3 } from '../src/planet/detail/cube.ts';
import { LINE, POINT } from '../src/planet/tectonics/features.ts';
import { newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { WorkerPool, LocalExecutor, type WorkerLike, type Executor } from '../src/planet/worker/pool.ts';
import { Lem, type LemInput, type LemParams } from '../src/planet/detail/lem.ts';
import { LEM_KERNEL, LemKernel } from '../src/planet/detail/lem-kernel.ts';

const same = (a: ArrayLike<number>, b: ArrayLike<number>) => { if (a.length !== b.length) return false; for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false; return true; };
const sameBits = (a: ArrayBufferView, b: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
// (An Earth-like planet's relief source, made once for the tests that need one.)
let made: Promise<ReliefSource> | null = null;
const source = () => (made ??= reliefSourceOf(new Pipeline(new LocalExecutor()), newDefinition('earthlike', 4), { level: 4, durationMyr: 200, frameEveryMyr: 25, sea: true }));

test('(D345) a tile\'s graph, each way worked out once: the neighbours, their order, the distances and the areas as when every way was worked out from both ends', () => {
  const W = 37, N = faceCells(RELIEF), R = 6371e3, pos = new Float32Array(3 * W * W), p: [number, number, number] = [0, 0, 0];
  // (Cells by a face's corner, where they are least square.)
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { faceDir(2, cellA(N - 30 + i, N), cellB(N - 30 + j, N), p); pos.set(p, 3 * (j * W + i)); }
  const { graph, area } = tileGraph(pos, W, R);
  const way = (c: number, o: number) => Math.hypot(pos[3 * c] - pos[3 * o], pos[3 * c + 1] - pos[3 * o + 1], pos[3 * c + 2] - pos[3 * o + 2]);
  const nbr: number[] = [], dist: number[] = [], start: number[] = [], areas = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const c = j * W + i;
    start.push(nbr.length);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= W || b >= W) continue;
      nbr.push(b * W + a); dist.push(way(c, b * W + a) * R);
    }
    areas[c] = way(c, c + (i < W - 1 ? 1 : -1)) * way(c, c + (j < W - 1 ? W : -W)) * R * R;
  }
  start.push(nbr.length);
  assert.ok(same(graph.nbrStart, start) && same(graph.nbr, nbr), 'the same neighbours in the same order');
  assert.ok(same(graph.dist, Float32Array.from(dist)), 'the same distances');
  assert.ok(same(area, areas), 'the same areas');
});

test('(D345) a tile wholly under deep sea is not put through the erosion\'s steps: its heights, its water and its ways are what the steps would give', async () => {
  const src = await source();
  const planet = new DetailPlanet(src, { topSteps: 6, steps: 6 });
  planet.ensureTop();
  // (The first tile that lies wholly under deep sea, and one with land for the other way round.)
  const k = 2 ** RELIEF;
  let deep: ReliefTile | null = null, slow: ReliefTile | null = null, tried = 0;
  for (let f = 0; f < 6 && !deep; f++) for (let y = 1; y < k && !deep; y += 3) for (let x = 1; x < k && !deep; x += 3) {
    const job = planet.reliefJobOf({ level: RELIEF, face: f, x, y });
    const r = reliefTile(job);
    tried++;
    let top = -Infinity;
    for (const v of r.h) if (v > top) top = v;
    if (top >= -400) continue;
    TRIAL.shortcut = 0;
    try { slow = reliefTile(job); } finally { TRIAL.shortcut = 1; }
    deep = r;
  }
  assert.ok(deep && slow, `a tile wholly under deep sea among ${tried} tried`);
  assert.equal(deep.Q.length, T * T);
  assert.ok(same(deep.h, slow.h), 'the same heights');
  assert.ok(same(deep.Q, slow.Q), 'the same water');
  assert.ok(same(deep.dir, slow.dir) && deep.dir.every((d) => d === 4), 'the same ways: none');
});

/**
 * W × W cells of a level on a face from column `gi0` and row `gj0` (those beyond the face on its own projection, as a
 * tile's margin), as a tile has them: their places, the cells near a place, and blocks of 16 × 16 with a centre and
 * a reach.
 */
function patchOf(face: number, gi0: number, gj0: number, W: number, L: number, radiusKm: number) {
  const N = faceCells(L), n = W * W, R = radiusKm * 1000, cellM = cellMetres(L, radiusKm), pos = new Float32Array(3 * n), p: V3 = [0, 0, 0];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { faceDir(face, cellA(gi0 + i, N), cellB(gj0 + j, N), p); pos.set(p, 3 * (j * W + i)); }
  const cells: Cells = {
    n, pos, cellM,
    near(q, radius, visit) {
      const [a, b] = faceAB(face, q), ci = colOf(a, N) - gi0, cj = rowOf(b, N) - gj0, reach = Math.ceil(radius / cellM) + 1;
      if (ci < -reach || cj < -reach || ci > W + reach || cj > W + reach) return;
      for (let j = Math.max(0, Math.floor(cj - reach)); j <= Math.min(W - 1, Math.ceil(cj + reach)); j++) for (let i = Math.max(0, Math.floor(ci - reach)); i <= Math.min(W - 1, Math.ceil(ci + reach)); i++) {
        const c = j * W + i, d = Math.acos(Math.max(-1, Math.min(1, q[0] * pos[3 * c] + q[1] * pos[3 * c + 1] + q[2] * pos[3 * c + 2]))) * R;
        if (d < radius) visit(c, d);
      }
    },
  };
  const blocks: Array<{ ids: Int32Array; c: V3; rad: number }> = [];
  for (let bj = 0; bj < W; bj += 16) for (let bi = 0; bi < W; bi += 16) {
    const ids: number[] = [];
    for (let j = bj; j < Math.min(W, bj + 16); j++) for (let i = bi; i < Math.min(W, bi + 16); i++) ids.push(j * W + i);
    let x = 0, y = 0, z = 0, rad = 0;
    for (const c of ids) { x += pos[3 * c]; y += pos[3 * c + 1]; z += pos[3 * c + 2]; }
    const l = Math.hypot(x, y, z), c: V3 = [x / l, y / l, z / l];
    for (const k of ids) rad = Math.max(rad, Math.acos(Math.min(1, c[0] * pos[3 * k] + c[1] * pos[3 * k + 1] + c[2] * pos[3 * k + 2])));
    blocks.push({ ids: Int32Array.from(ids), c, rad });
  }
  return { cells, blocks };
}

test('(D370) what each place is, worked out for its start alone (a finer level\'s window): the start it has with all the rest worked out, to the last bit; by trenches, collision belts and volcanoes, over a corner of the cube, on a world without sea', async (ctx) => {
  const P = { level: 4, durationMyr: 200, frameEveryMyr: 25, sea: true } as const, L = RELIEF, N = faceCells(L), W = 96;
  const bits = (a: Float32Array, b: Float32Array) => a.length === b.length && Buffer.compare(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), new Uint8Array(b.buffer, b.byteOffset, b.byteLength)) === 0;
  for (const id of ['earthlike', 'scorched'] as const) {
    const src = await reliefSourceOf(new Pipeline(new LocalExecutor()), newDefinition(id, 7), P);
    // (Round places where the start is more than the foundation: a trench's first point and a collision belt's, an
    // arc's volcano and a hotspot's; and over a corner of the cube.)
    const at: V3[] = [], lk = Array.from(src.lines.kind), pk = Array.from(src.points.kind);
    for (const kind of [LINE.trench, LINE.collision]) { const l = lk.indexOf(kind); if (l >= 0) { const k = src.lines.start[l]; at.push([src.lines.xyz[3 * k], src.lines.xyz[3 * k + 1], src.lines.xyz[3 * k + 2]]); } }
    for (const kind of [POINT.arc, POINT.hotspot]) { const v = pk.indexOf(kind); if (v >= 0) at.push([src.points.xyz[3 * v], src.points.xyz[3 * v + 1], src.points.xyz[3 * v + 2]]); }
    const patches = at.map((p) => { const f = faceOf(p), [a, b] = faceAB(f, p); return [f, Math.round(colOf(a, N)) - W / 2, Math.round(rowOf(b, N)) - W / 2]; });
    patches.push([2, N - W / 2, N - W / 2]);
    let cells = 0, land = 0, more = 0;
    for (const [f, gi0, gj0] of patches) {
      const { cells: cs, blocks } = patchOf(f, gi0, gj0, W, L, src.radiusKm);
      const whole = fieldsOf(src, cs, blocks), alone = fieldsOf(src, cs, blocks, true);
      assert.ok(bits(alone.start, whole.start), `${id}: the same start on face ${f} from column ${gi0}, row ${gj0}`);
      assert.equal(alone.runoff.length + alone.K.length + alone.belt.length + alone.block.length + alone.spreadW.length, 0, 'nothing else worked out');
      for (let c = 0; c < cs.n; c++) { cells++; if (whole.start[c] > 0) land++; if (Math.abs(whole.start[c] - whole.base[c]) > 50) more++; }
    }
    ctx.diagnostic(`${id}: ${patches.length} places, ${cells} cells, land on ${land}, more than the foundation by 50 m on ${more}`);
    assert.ok(patches.length === 5 && land > 0 && more > 0.05 * cells, `${id}: ${patches.length} places, ${cells} cells, land on ${land}, more than the foundation by 50 m on ${more}`);
    if (id === 'scorched') assert.ok(src.noSea, 'a world without sea');
  }
});

function nodeWorker(): WorkerLike {
  const w = new Worker(new URL('./fixtures/planet-worker-node.ts', import.meta.url));
  const like: WorkerLike = { postMessage: (m) => w.postMessage(m), terminate: () => { void w.terminate(); }, onmessage: null, onerror: null };
  w.on('message', (data) => like.onmessage?.({ data }));
  w.on('error', (e) => like.onerror?.(e));
  return like;
}

test('(D345) a relief\'s whole pictures made in bands by several workers from shared memory are the pictures one worker makes', async () => {
  // A small made-up relief: hills and seas on every face, some land coloured.
  const N = faceCells(0), data = new Int16Array(6 * N * N), ground = new Uint8Array(3 * 6 * N * N);
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = (f * N + j) * N + i;
    data[c] = Math.round(900 * Math.sin(i / 17 + f) * Math.cos(j / 23 - f) + 300 * Math.sin((i + 2 * j) / 5) - 150);
    ground[3 * c] = (i * 7 + f * 31) & 255; ground[3 * c + 1] = (j * 5 + f * 17) & 255; ground[3 * c + 2] = (i + j) & 255;
  }
  const m: ReliefMap = { radiusKm: 6371, N, data }, width = 512, height = 256;
  const frozenSea = { width: 64, height: 32, data: Uint8Array.from({ length: 64 * 32 }, (_, k) => (k * 13) & 255) };
  const pool = new WorkerPool(nodeWorker, 3);
  try {
    const heights = await heightsPicture(pool, m, { width, height });
    assert.ok(same(heights.data as Int16Array, reliefBase(m, width, height).data as Int16Array), 'the same heights');
    assert.equal(heights.height, height);
    const colours = await groundPicture(pool, m, ground, frozenSea, { width, height });
    const one = groundBase({ ...m, ground, frozenSea }, null, width, height);
    assert.ok(same(colours.pixels, one.pixels), 'the same colours');
    assert.ok(colours.pixels.some((v, k) => k % 4 !== 3 && v > 0), 'coloured');
    // (And with no workers at once: as before.)
    const alone = await heightsPicture(new LocalExecutor(), m, { width, height });
    assert.ok(same(alone.data as Int16Array, heights.data as Int16Array));
  } finally { pool.dispose(); }
});

test('(D370) Standard\'s tiles blended at their joins as they come, in whatever order the workers finish them: the relief, its water and its ways as when every tile was blended after the last', async () => {
  // (Made-up tiles: a tile's joins hang on its own heights and those of the tiles round it alone.)
  const k = 2 ** RELIEF, N = faceCells(RELIEF), N0 = faceCells(0), all: ReliefTileId[] = [], key = (t: ReliefTileId) => `${t.face}/${t.x}/${t.y}`;
  for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
  let s = 7;
  const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
  const tiles = new Map(all.map((t) => [key(t), {
    h: Float32Array.from({ length: KEPT * KEPT }, () => 6000 * rnd() - 4000), Q: Float32Array.from({ length: T * T }, () => 1e9 * rnd()), dir: Int8Array.from({ length: T * T }, () => Math.floor(9 * rnd()) - 1),
  }]));
  // The workers' tiles handed back out of turn, now one at a time and now two at once, once all are asked for.
  const order = all.map(key);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const top = { h: new Float32Array(6 * N0 * N0), start: new Float32Array(6 * N0 * N0), Q: new Float32Array(6 * N0 * N0), dir: new Int8Array(6 * N0 * N0) };
  const asked = new Map<string, (r: unknown) => void>(), parts: string[] = [];
  const hand = async () => {
    for (let i = 0; i < order.length; i++) {
      const r = tiles.get(order[i])!;
      asked.get(order[i])!({ h: r.h.slice(), Q: r.Q.slice(), dir: r.dir.slice() });
      if (i % 3 !== 1) await new Promise((next) => setImmediate(next));
    }
  };
  const exec: Executor = {
    size: 3, dispose() {},
    run: (task, args) => (task === 'reliefTop' ? Promise.resolve(top) : new Promise((ok) => { asked.set(key(args as ReliefTileId), ok); if (asked.size === all.length) setImmediate(hand); })),
  };
  const { map, kept } = await makeStandardRelief({ radiusKm: 6371 } as ReliefSource, exec, { onProgress: (part) => { if (parts[parts.length - 1] !== part) parts.push(part); } });
  // The way before: every tile made, then each blended with all the tiles round it.
  const raw = new Map([...tiles].map(([kt, r]) => [kt, r.h]));
  const before = reliefMapOf((f, x, y) => ({ h: bakeTile(f, x, y, (q) => raw.get(key(q))), Q: new Float32Array(0), dir: new Int8Array(0) }), 6371);
  assert.deepEqual(Object.keys(map), Object.keys(before));
  assert.ok(map.radiusKm === 6371 && map.N === N, 'the map\'s size');
  assert.ok(same(map.data, before.data), 'the same heights');
  assert.ok(same(kept.data, before.data) && kept.data.buffer !== map.data.buffer, 'the same heights kept for High, apart from the map\'s');
  const Q = new Float32Array(6 * N * N), dir = new Int8Array(6 * N * N);
  for (const t of all) for (let j = 0; j < T; j++) { const r = tiles.get(key(t))!, row = (t.face * N + t.y * T + j) * N + t.x * T; Q.set(r.Q.subarray(j * T, (j + 1) * T), row); dir.set(r.dir.subarray(j * T, (j + 1) * T), row); }
  assert.ok(same(kept.Q, Q) && same(kept.dir, dir), 'the same water and ways');
  assert.deepEqual(parts, ['top', 'tiles', 'joins'], 'how far along, part by part');
});

test('(D370) a relief and its ground in shared memory from the start: the workers make its whole pictures from them as they are, no copy made; the pictures those of plain arrays; nothing the workers are sent is changed', async () => {
  // (Shared where asked and memory can be shared, as in Node; plain where not asked.)
  assert.ok(canShare());
  const N = faceCells(0), n = 6 * N * N, data = reliefArray(Int16Array, n), ground = reliefArray(Uint8Array, 3 * n);
  assert.ok(data.buffer instanceof SharedArrayBuffer && ground.buffer instanceof SharedArrayBuffer && data.length === n && ground.length === 3 * n);
  assert.ok(data.every((v) => v === 0) && ground.every((v) => v === 0), 'empty, as a new array');
  assert.ok(!(reliefArray(Int16Array, n, false).buffer instanceof SharedArrayBuffer), 'plain where not asked');
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = (f * N + j) * N + i;
    data[c] = Math.round(900 * Math.sin(i / 17 + f) * Math.cos(j / 23 - f) + 300 * Math.sin((i + 2 * j) / 5) - 150);
    ground[3 * c] = (i * 7 + f * 31) & 255; ground[3 * c + 1] = (j * 5 + f * 17) & 255; ground[3 * c + 2] = (i + j) & 255;
  }
  const plain = Int16Array.from(data), plainGround = Uint8Array.from(ground);
  const m: ReliefMap = { radiusKm: 6371, N, data }, width = 512, height = 256;
  const frozenSea = { width: 64, height: 32, data: Uint8Array.from({ length: 64 * 32 }, (_, k) => (k * 13) & 255) };
  const pool = new WorkerPool(nodeWorker, 3), sent: Array<{ task: string; args: { data?: unknown; ground?: unknown } }> = [];
  const exec: Executor = { size: pool.size, run: (task, args, opts) => { sent.push({ task, args: args as { data?: unknown; ground?: unknown } }); return pool.run(task, args, opts); }, dispose: () => pool.dispose() };
  try {
    const heights = await heightsPicture(exec, m, { width, height });
    const colours = await groundPicture(exec, m, ground, frozenSea, { width, height });
    // (Its own arrays sent to the workers, a band each: not copies of them.)
    const bands = sent.filter((s) => s.task === 'reliefBase' || s.task === 'groundBaseRows');
    assert.equal(bands.length, 6);
    assert.ok(bands.every((s) => s.args.data === data && (s.task === 'reliefBase' || s.args.ground === ground)), 'the relief itself sent');
    // (The pictures made from plain arrays by one worker, and in this thread.)
    const plainMap: ReliefMap = { radiusKm: 6371, N, data: plain };
    assert.ok(same(heights.data as Int16Array, (await heightsPicture(new LocalExecutor(), plainMap, { width, height })).data as Int16Array), 'the same heights');
    assert.ok(same(heights.data as Int16Array, reliefBase(plainMap, width, height).data as Int16Array));
    assert.ok(same(colours.pixels, (await groundPicture(new LocalExecutor(), plainMap, plainGround, frozenSea, { width, height })).pixels), 'the same colours');
    assert.ok(same(colours.pixels, groundBase({ ...plainMap, ground: plainGround, frozenSea }, null, width, height).pixels));
    // (The workers read the relief where it is and change none of it.)
    assert.ok(same(data, plain) && same(ground, plainGround), 'the relief as it was');
    assert.ok(!(heights.data.buffer instanceof SharedArrayBuffer) && !(colours.pixels.buffer instanceof SharedArrayBuffer), 'the pictures plain');
  } finally { pool.dispose(); }
});

test('(D370) the heights a High relief\'s water is worked out from, laid in shared memory or not, are those laid before, to the last bit, the extremes included', () => {
  const M = faceCells(RELIEF), data = new Int16Array(6 * M * M);
  let s = 11; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let c = 0; c < data.length; c++) data[c] = c % 977 === 0 ? 32767 : c % 991 === 0 ? -32768 : Math.round(9000 * (rnd() - 0.4) * rnd());
  // (As makeHighRelief laid them before.)
  const was = Int16Array.from(waterHeights(data, RELIEF), (v) => Math.max(-32768, Math.min(32767, Math.round(v))));
  assert.ok(was.includes(-32768) && was.some((v) => v > 0));
  for (const shared of [false, true]) {
    const now = waterBaseOf(data, shared);
    assert.equal(now.buffer instanceof SharedArrayBuffer, shared);
    assert.ok(same(now, was), `the same heights (${shared ? 'shared' : 'plain'})`);
  }
});

test('(D370) a relief\'s whole picture of its heights made again in the pixels its changed cells reach alone is the picture made again whole; every place the picture reads lies in a pixel each cell it reads reaches', async () => {
  // A small made-up relief (as above), some cells raised anywhere, along faces' edges, at their corners and at the poles.
  const N = faceCells(0), data = new Int16Array(6 * N * N), width = 512, height = 256;
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) data[(f * N + j) * N + i] = Math.round(900 * Math.sin(i / 17 + f) * Math.cos(j / 23 - f) + 300 * Math.sin((i + 2 * j) / 5) - 150);
  let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), at = () => Math.floor(rnd() * N), side = () => (rnd() < 0.5 ? 0 : N - 1);
  const pool = new WorkerPool(nodeWorker, 3);
  try {
    for (const noSea of [false, true]) {
      const m: ReliefMap = { radiusKm: 6371, N, data: data.slice(), ...(noSea ? { noSea: true } : {}) };
      const before = await heightsPicture(pool, m, { width, height }), again = new Uint8Array(width * height);
      for (let k = 0; k < 40; k++) {
        const f = Math.floor(rnd() * 6), kind = k % 4, gi = kind === 1 || kind === 2 ? side() : kind === 3 ? N / 2 - (k & 1) : at(), gj = kind === 2 ? side() : kind === 3 ? N / 2 - ((k >> 1) & 1) : at();
        const face = kind === 3 ? 4 + (k & 1) : f, c = (face * N + gj) * N + gi;
        m.data[c] = Math.round(-6000 + 12000 * rnd());
        markPicture(N, face, gi, gj, again, width, height);
      }
      const whole = await heightsPicture(pool, m, { width, height }), part = await heightsPictureAgain(pool, m, before, again);
      assert.ok(same(part.data, whole.data) && part.width === width && part.height === height && !!part.noSea === noSea, 'the same picture');
      assert.ok(again.some((v) => !v) && whole.data.some((v, k) => v !== before.data[k]), 'some pixels changed, not all marked');
      // (With no workers: the whole picture again.)
      assert.ok(same((await heightsPictureAgain(new LocalExecutor(), m, before, again)).data, whole.data));
    }
  } finally { pool.dispose(); }
  // Every place of the picture (as reliefBase reads it): each of the four cells round it reaches its pixel.
  const S = 2, out = new Int32Array(4), p = [0, 0, 0], ab: [number, number] = [0, 0];
  let missed = 0;
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) {
    const lon = (-180 + ((i + (a + 0.5) / S) * 360) / width) * (Math.PI / 180), lat = (90 - ((j + (b + 0.5) / S) * 180) / height) * (Math.PI / 180);
    p[0] = Math.cos(lat) * Math.cos(lon); p[1] = Math.cos(lat) * Math.sin(lon); p[2] = Math.sin(lat);
    const f = faceOf(p);
    faceAB(f, p, ab);
    const x0 = Math.floor(colOf(ab[0], N)), y0 = Math.floor(rowOf(ab[1], N));
    for (let k = 0; k < 4; k++) {
      pictureReach(N, f, Math.max(0, Math.min(N - 1, x0 + (k & 1))), Math.max(0, Math.min(N - 1, y0 + (k >> 1))), width, height, out);
      const span = out[3] - out[2] + 1, off = (((i - out[2]) % width) + width) % width;
      if (j < out[0] || j > out[1] || (span < width && off >= span)) missed++;
    }
  }
  assert.equal(missed, 0, 'a place outside the pixels a cell it reads reaches');
});

// A made-up land for the landscape model: hills of several sizes with hollows, sea along one side, the edge held, two
// groups for isostasy, water coming in at a few cells, the crust rising here and sinking there.
function land(W: number, seed: number): { inp: LemInput; n: number } {
  const n = W * W, dx = 5000;
  let s = seed; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const nbrStart = new Int32Array(n + 1), nbr: number[] = [], dist: number[] = [];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    nbrStart[j * W + i] = nbr.length;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue;
      const x = i + a, y = j + b;
      if (x < 0 || y < 0 || x >= W || y >= W) continue;
      nbr.push(y * W + x); dist.push(dx * Math.hypot(a, b) * (1 + 0.02 * rnd()));
    }
  }
  nbrStart[n] = nbr.length;
  const h = new Float32Array(n), U = new Float32Array(n), K = new Float32Array(n), held = new Uint8Array(n), area = new Float32Array(n), runoff = new Float32Array(n);
  const inject = new Float32Array(n), pick = new Float32Array(n), group = new Int32Array(n), spreadIdx = new Int32Array(2 * n), spreadW = new Float32Array(2 * n);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const c = j * W + i;
    h[c] = i < 8 ? -300 + 20 * rnd() : 400 + 350 * Math.sin(i / 9) * Math.cos(j / 7) + 120 * Math.sin(i / 3 + j / 4) + 30 * rnd();
    U[c] = 4e-4 * Math.sin(i / 11 + j / 13); K[c] = 3e-6 * (0.5 + rnd()); area[c] = dx * dx * (1 + 0.03 * rnd()); runoff[c] = 0.6 * rnd() - 0.05;
    pick[c] = rnd(); group[c] = i < W / 2 ? 0 : 1;
    spreadIdx[2 * c] = group[c]; spreadIdx[2 * c + 1] = 1 - group[c]; spreadW[2 * c] = 0.8; spreadW[2 * c + 1] = c % 5 ? 0.2 : 0;
    if (!i || !j || i === W - 1 || j === W - 1) held[c] = 1;
    if (c % 977 === 0) inject[c] = 5e8 * rnd();
  }
  return { n, inp: { graph: { n, nbrStart, nbr: Int32Array.from(nbr), dist: Float32Array.from(dist) }, h, area, runoff, inject, U, K, held, pick, group, groups: 2, spreadK: 2, spreadIdx, spreadW } };
}

test('(D345) the landscape model as WebAssembly gives what it gives in JavaScript, to the last bit: every step\'s heights, water and ways, with every rule at work; and two models taking turns', () => {
  const p: LemParams = { dt: 2e5, m: 0.5, G: 1, Sc: 0.3, channelCells: 4, D: 0.004, iso: 0.8, iters: 2, seaLevel: 0, basinsFill: true, drownQ: [3e9, 3e10], drownSea: 3 };
  const run = (on: boolean) => {
    LEM_KERNEL.on = on;
    try {
      const a = land(64, 7), b = land(48, 99), la = new Lem(a.inp), lb = new Lem(b.inp), seen: number[][] = [];
      for (let s = 0; s < 12; s++) {
        // (The sea low for the last steps, as a relief's; the uplift changed between steps, as its controllers do; the two models in turn.)
        const q = { ...p, seaLevel: s >= 9 ? -120 : 0 };
        for (let c = 0; c < a.n; c += 3) a.inp.U[c] *= 0.97;
        la.step(q); lb.step({ ...q, noSea: s % 2 === 1 });
        seen.push([...a.inp.h.subarray(0, 4000), ...la.Q.subarray(0, 4000), ...la.receiver.subarray(0, 4000), ...b.inp.h.subarray(0, 2000)]);
      }
      const r = la.flow({ ...p, seaLevel: 0 });
      return { seen, ha: a.inp.h, hb: b.inp.h, Q: Float64Array.from(la.Q), receiver: Int32Array.from(r.receiver), order: Int32Array.from(r.order.subarray(0, r.count)), filled: Float64Array.from(r.filled), rdist: Float32Array.from(r.rdist), count: r.count };
    } finally { LEM_KERNEL.on = true; }
  };
  const js = run(false), wasm = run(true);
  assert.ok(js.count > 2000, `${js.count} cells drain`);
  js.seen.forEach((v, s) => assert.ok(same(v, wasm.seen[s]), `step ${s + 1}`));
  assert.ok(same(js.ha, wasm.ha) && same(js.hb, wasm.hb), 'the same heights');
  assert.ok(same(js.Q, wasm.Q), 'the same water');
  assert.ok(js.count === wasm.count && same(js.receiver, wasm.receiver) && same(js.order, wasm.order), 'the same ways, in the same order');
  // (Where a cell is an outlet its way's length is not used: only cells that drain are held to it.)
  assert.ok(same(js.filled, wasm.filled), 'the same hollows filled');
  for (let c = 0; c < js.rdist.length; c++) if (js.receiver[c] !== c) assert.equal(js.rdist[c], wasm.rdist[c]);
  // (And it was WebAssembly that ran: Node always has it.)
  assert.ok(LemKernel.for(land(8, 1).inp), 'the kernel is there');
});

test('(D370) the whole planet at the coarsest level that a relief\'s making hands to the close-ups is the one they made again, to the last bit', async () => {
  const src = await source(), local = new LocalExecutor();
  // (The tiles at 5 km are no matter here: blank ones.)
  const exec: Executor = { size: 1, dispose: () => undefined, run: (task, args, opts) => (task === 'reliefTile' ? Promise.resolve({ h: new Float32Array(KEPT * KEPT), Q: new Float32Array(T * T), dir: new Int8Array(T * T) }) : local.run(task, args, opts)) };
  const made = await makeStandardRelief(src, exec, { steps: 2 });
  // (As the close-ups made it: ui/planet-closeups.ts.)
  const again = (await local.run('reliefTop', { src, steps: 2 })) as ReliefTop;
  assert.equal(made.top.h.length, 6 * faceCells(0) * faceCells(0));
  for (const k of ['h', 'start', 'Q', 'dir'] as const) assert.ok(sameBits(made.top[k], again[k]), `the same ${k}`);
});

test('(D370) the whole planet at the coarsest level kept from a relief\'s making is given for the same planet made with the same steps only: another planet, the planet changed or other steps get none', () => {
  const top = (v: number): ReliefTop => ({ h: Float32Array.of(v), start: Float32Array.of(v), Q: Float32Array.of(v), dir: Int8Array.of(4) });
  const def = newDefinition('earthlike', 4), mine = top(1);
  keepTop(def, undefined, mine);
  assert.equal(topMade(def, undefined), mine);
  assert.equal(topMade(structuredClone(def), undefined), mine, 'the same planet, defined again');
  assert.equal(topMade({ ...structuredClone(def), name: 'Another name' }, undefined), mine, 'renamed: the same land (as the relief\'s own key)');
  assert.equal(topMade(def, 4), null, 'other steps (the interface tests\' few)');
  assert.equal(topMade(newDefinition('earthlike', 5), undefined), null, 'another planet');
  const longer = structuredClone(def), wetter = structuredClone(def);
  longer.simulation.spanMyr = 400; wetter.water.oceanFraction += 0.01;
  assert.equal(topMade(longer, undefined), null, 'the planet changed: its history');
  assert.equal(topMade(wetter, undefined), null, 'the planet changed: its water');
  keepTop(newDefinition('earthlike', 5), undefined, top(2));
  assert.equal(topMade(def, undefined), null, 'one planet\'s at a time');
  keepTop(def, 4, mine);
  assert.equal(topMade(def, 4), mine, 'kept with the steps it was made with');
  assert.equal(topMade(def, undefined), null);
});

test('(D370) the whole planet at the coarsest level, too large for a worker\'s kernel, runs in a kernel of its own and gives what it gives in JavaScript, to the last bit; as does a model with no cell held on a world without a sea (its one way out its lowest cell, as the whole planet\'s there)', async () => {
  const src = await source();
  const top = (on: boolean) => { LEM_KERNEL.on = on; try { return reliefTop(src, 3); } finally { LEM_KERNEL.on = true; } };
  const js = top(false), wasm = top(true);
  assert.ok(sameBits(js.h, wasm.h) && sameBits(js.start, wasm.start), 'the same heights');
  assert.ok(sameBits(js.Q, wasm.Q), 'the same water');
  assert.ok(sameBits(js.dir, wasm.dir) && js.dir.some((d) => d !== 4), 'the same ways');
  // (And it was WebAssembly that ran: a model of the whole planet has a kernel, of its own.)
  const { graph, area } = topGraph(src.radiusKm), n = graph.n;
  const big: LemInput = { graph, h: new Float32Array(n), area, runoff: new Float32Array(n), U: new Float32Array(n), K: new Float32Array(n), held: new Uint8Array(n), group: new Int32Array(n), groups: 1, spreadK: SPREAD, spreadIdx: new Int32Array(SPREAD * n), spreadW: new Float32Array(SPREAD * n) };
  assert.ok(LemKernel.for(big), 'a kernel for the whole planet');
  // (No cell held and no sea: no way out but the lowest cell, which no tile has.)
  const p: LemParams = { dt: 2e5, m: 0.5, G: 1, Sc: 0.3, channelCells: 4, D: 0.004, iso: 0.8, iters: 2, seaLevel: 0, noSea: true, basinsFill: true };
  const run = (on: boolean) => {
    LEM_KERNEL.on = on;
    try {
      const a = land(40, 3), seen: ArrayBufferView[] = [];
      a.inp.held.fill(0);
      const lem = new Lem(a.inp);
      for (let s = 0; s < 6; s++) { lem.step(p); seen.push(Float32Array.from(a.inp.h), Float64Array.from(lem.Q), Int32Array.from(lem.receiver)); }
      return seen;
    } finally { LEM_KERNEL.on = true; }
  };
  const dryJs = run(false), dryWasm = run(true), ways = dryJs[dryJs.length - 1] as Int32Array;
  assert.equal(ways.filter((r, c) => r === c).length, 1, 'one way out');
  dryJs.forEach((v, k) => assert.ok(sameBits(v, dryWasm[k]), `step ${Math.floor(k / 3) + 1}: the same ${['heights', 'water', 'ways'][k % 3]}`));
});

test('(D370) cells along a face\'s side looked up at a level: the same numbers as 256 times 2 raised to the level, at every level and past the table', () => {
  for (let level = -3; level <= 30; level++) assert.equal(faceCells(level), T * 2 ** level, `level ${level}`);
  for (const level of [0.5, 2.25, -0.5]) assert.equal(faceCells(level), T * 2 ** level, `level ${level}`);
});
