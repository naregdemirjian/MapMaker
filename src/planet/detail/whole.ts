// A planet's whole relief made through an executor (the background workers, or the calling thread): at about 5 km
// (D276), and refined from that to about 2.5 km (D283). The same steps whoever asks: the map (ui/planet-relief.ts)
// and the tests.
//
// (D345) The relief at 5 km is made with the water through each cell and its ways, and they are kept with its heights
// as it was made (`ReliefKept`): the finer relief is refined from exactly these, so making it finer after the relief
// at 5 km no longer makes that again (a quarter of High's time).
import { T, faceCells } from './cube.ts';
import { RELIEF, HIGH, KEPT, topWindowOf, bakeTile, type ReliefJob, type ReliefSource, type ReliefTile, type ReliefTop } from './relief.ts';
import { refineRelief, type ReliefFlow } from './refine.ts';
import { reliefMapOf, type ReliefMap } from './relief-map.ts';
import { waterHeights } from './water.ts';
import type { Executor } from '../worker/pool.ts';

/** What a finer relief is refined from: the relief at 5 km as it was made (before any lake is laid into it), the water through each cell and its way. */
export interface ReliefKept extends ReliefFlow { radiusKm: number; N: number; data: Int16Array; noSea?: boolean }

export interface WholeOptions {
  signal?: AbortSignal;
  /** Fewer steps of erosion (the tests). */
  steps?: number;
  /** How far along: the part being made and the share of it done. */
  onProgress?: (part: 'top' | 'tiles' | 'joins' | 'finer', share: number) => void;
  /** Told of each tile made: its level and how long it took the worker that made it (s). */
  onTile?: (level: number, seconds: number) => void;
  /** Called now and then while this thread works at length, so that a window can stay responsive. */
  breathe?: () => Promise<void>;
}

/** The relief at about 5 km: the whole planet at the coarsest level, then its 384 tiles, their joins blended; and what a finer relief needs of it. */
export async function makeStandardRelief(src: ReliefSource, exec: Executor, opts: WholeOptions = {}): Promise<{ map: ReliefMap; kept: ReliefKept }> {
  const { signal, steps } = opts, more = steps !== undefined ? { steps } : {};
  const top = (await exec.run('reliefTop', { src, ...more }, { signal })) as ReliefTop;
  opts.onProgress?.('top', 1);
  const k = 2 ** RELIEF, N = faceCells(RELIEF), raw = new Map<string, Float32Array>(), all: Array<{ face: number; x: number; y: number }> = [];
  for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
  const Q = new Float32Array(6 * N * N), dir = new Int8Array(6 * N * N);
  let done = 0;
  await Promise.all(all.map(async (t) => {
    const job: ReliefJob = { ...t, src, window: topWindowOf(top, t.face, t.x, t.y), ...more };
    const r = (await exec.run('reliefTile', job, { signal })) as ReliefTile & { seconds?: number };
    if (r.h.length !== KEPT * KEPT || r.Q.length !== T * T || r.dir.length !== T * T) throw new Error('A tile of the relief came back damaged');
    opts.onTile?.(RELIEF, r.seconds ?? 0);
    raw.set(`${t.face}/${t.x}/${t.y}`, r.h);
    for (let j = 0; j < T; j++) { const row = (t.face * N + t.y * T + j) * N + t.x * T; Q.set(r.Q.subarray(j * T, (j + 1) * T), row); dir.set(r.dir.subarray(j * T, (j + 1) * T), row); }
    opts.onProgress?.('tiles', ++done / all.length);
  }));
  // Their joins blended, into the map's relief.
  const baked = new Map<string, Float32Array>();
  for (let i = 0; i < all.length; i++) {
    const t = all[i];
    baked.set(`${t.face}/${t.x}/${t.y}`, bakeTile(t.face, t.x, t.y, (q) => raw.get(`${q.face}/${q.x}/${q.y}`)));
    if (i % 16 === 15) { opts.onProgress?.('joins', (i + 1) / all.length); await opts.breathe?.(); if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); }
  }
  raw.clear();
  const map = reliefMapOf((f, x, y) => ({ h: baked.get(`${f}/${x}/${y}`)!, Q: new Float32Array(0), dir: new Int8Array(0) }), src.radiusKm, src.noSea);
  baked.clear();
  return { map, kept: { radiusKm: map.radiusKm, N: map.N, data: map.data.slice(), Q, dir, ...(map.noSea ? { noSea: true } : {}) } };
}

/** The relief at about 2.5 km, refined from the relief at 5 km as it was made (D283); (D284) its water is to be worked out from the relief at 5 km's heights. */
export async function makeHighRelief(kept: ReliefKept, src: ReliefSource, exec: Executor, opts: WholeOptions = {}): Promise<ReliefMap> {
  const coarse: ReliefMap = { radiusKm: kept.radiusKm, N: kept.N, data: kept.data, ...(kept.noSea ? { noSea: true } : {}) };
  const waterBase = Int16Array.from(waterHeights(kept.data, RELIEF), (v) => Math.max(-32768, Math.min(32767, Math.round(v))));
  const { map } = await refineRelief(coarse, src, { Q: kept.Q, dir: kept.dir }, exec, { onProgress: (s) => opts.onProgress?.('finer', s), ...(opts.onTile ? { onTile: (seconds: number) => opts.onTile!(HIGH, seconds) } : {}), signal: opts.signal, ...(opts.steps !== undefined ? { steps: opts.steps } : {}) });
  map.waterBase = waterBase;
  return map;
}
