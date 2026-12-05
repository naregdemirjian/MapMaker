// A planet's land in detail made faster (D345): each faster way gives the same as the slow way it stands for, to the
// last bit. (The erosion's own steps are held by the relief's tests, which pin what they give.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { tileGraph, reliefTile, TRIAL, RELIEF, type ReliefTile } from '../src/planet/detail/relief.ts';
import { DetailPlanet } from '../src/planet/detail/levels.ts';
import { reliefSourceOf } from '../src/planet/detail/source.ts';
import { heightsPicture, groundPicture } from '../src/planet/detail/pictures.ts';
import { reliefBase, groundBase, type ReliefMap } from '../src/planet/detail/relief-map.ts';
import { T, faceCells, faceDir, cellA, cellB } from '../src/planet/detail/cube.ts';
import { newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { WorkerPool, LocalExecutor, type WorkerLike } from '../src/planet/worker/pool.ts';
import { Lem, type LemInput, type LemParams } from '../src/planet/detail/lem.ts';
import { LEM_KERNEL, LemKernel } from '../src/planet/detail/lem-kernel.ts';

const same = (a: ArrayLike<number>, b: ArrayLike<number>) => { if (a.length !== b.length) return false; for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false; return true; };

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
  const P = { level: 4, durationMyr: 200, frameEveryMyr: 25, sea: true } as const;
  const src = await reliefSourceOf(new Pipeline(new LocalExecutor()), newDefinition('earthlike', 4), P);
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
