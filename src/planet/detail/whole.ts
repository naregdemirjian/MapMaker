// A planet's whole relief made through an executor (the background workers, or the calling thread): at about 5 km
// (D276), and refined from that to about 2.5 km (D283). The same steps whoever asks: the map (ui/planet-relief.ts)
// and the tests.
//
// (D345) The relief at 5 km is made with the water through each cell and its ways, and they are kept with its heights
// as it was made (`ReliefKept`): the finer relief is refined from exactly these, so making it finer after the relief
// at 5 km no longer makes that again (a quarter of High's time).
//
// (D370) Its tiles are blended at their joins as they come, as High's are (refine.ts): each as soon as it and the tiles
// round it are made, while the workers make the rest, and each let go once no tile still to be blended needs it: the
// same relief to the last bit, without the 7 s the joins took after the last tile, and at most some 230 MB held on
// this thread, not 350.
import { T, faceCells } from './cube.ts';
import { RELIEF, HIGH, KEPT, topWindowOf, bakeTile, reliefNeighbours, type ReliefJob, type ReliefSource, type ReliefTile, type ReliefTileId, type ReliefTop } from './relief.ts';
import { refineRelief, type ReliefFlow } from './refine.ts';
import { reliefArray, type ReliefMap } from './relief-map.ts';
import { waterHeights } from './water.ts';
import type { Executor } from '../worker/pool.ts';

/** What a finer relief is refined from: the relief at 5 km as it was made (before any lake is laid into it), the water through each cell and its way. */
export interface ReliefKept extends ReliefFlow { radiusKm: number; N: number; data: Int16Array; noSea?: boolean }

export interface WholeOptions {
  signal?: AbortSignal;
  /** Fewer steps of erosion (the tests). */
  steps?: number;
  /** How far along: the part being made and the share of it done (the joins, blended as the tiles come, told once done: D370). */
  onProgress?: (part: 'top' | 'tiles' | 'joins' | 'finer', share: number) => void;
  /** Told of each tile made: its level and how long it took the worker that made it (s). */
  onTile?: (level: number, seconds: number) => void;
  /**
   * (D370) Its heights (High's, and those its water is worked out from) in memory shared with the workers where it
   * can be (the app's: relief-map.ts reliefArray): its whole pictures and its lakes are made from them, not from copies.
   */
  shared?: boolean;
}

/**
 * The relief at about 5 km: the whole planet at the coarsest level, then its 384 tiles, their joins blended as they
 * come (D370); and what a finer relief needs of it. (D370) And that whole planet at the coarsest level (`top`), as it
 * was made: the planet's close-ups start from it too (ui/planet-closeups.ts), which no longer make it again.
 */
export async function makeStandardRelief(src: ReliefSource, exec: Executor, opts: WholeOptions = {}): Promise<{ map: ReliefMap; kept: ReliefKept; top: ReliefTop }> {
  const { signal, steps } = opts, more = steps !== undefined ? { steps } : {};
  const top = (await exec.run('reliefTop', { src, ...more }, { signal })) as ReliefTop;
  opts.onProgress?.('top', 1);
  const k = 2 ** RELIEF, N = faceCells(RELIEF), key = (t: ReliefTileId) => `${t.face}/${t.x}/${t.y}`, all: ReliefTileId[] = [];
  for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
  // (The tiles each tile's joins need, itself first; the tiles needing each; how many of those are still to be blended.)
  const near = new Map<string, string[]>(), needers = new Map<string, ReliefTileId[]>(), left = new Map<string, number>();
  for (const t of all) {
    const ns = reliefNeighbours(t.face, t.x, t.y).map(key);
    near.set(key(t), ns);
    for (const q of ns) { let list = needers.get(q); if (!list) needers.set(q, (list = [])); list.push(t); left.set(q, (left.get(q) ?? 0) + 1); }
  }
  const raw = new Map<string, Float32Array>(), baked = new Set<string>();
  const data = reliefArray(Int16Array, 6 * N * N, !!opts.shared), Q = new Float32Array(6 * N * N), dir = new Int8Array(6 * N * N);
  // (A tile's joins blended, into the map's relief in whole metres as `reliefMapOf` has them; then each tile it needed let go once no tile still to be blended needs it.)
  const bake = (t: ReliefTileId) => {
    const kt = key(t), h = bakeTile(t.face, t.x, t.y, (q) => raw.get(key(q)));
    for (let j = 0; j < T; j++) {
      const row = (t.face * N + t.y * T + j) * N + t.x * T;
      for (let i = 0; i < T; i++) data[row + i] = Math.max(-32768, Math.min(32767, Math.round(h[j * T + i])));
    }
    baked.add(kt);
    for (const q of near.get(kt)!) { const n = left.get(q)! - 1; left.set(q, n); if (!n) raw.delete(q); }
  };
  let done = 0, failed = false;
  await Promise.all(all.map(async (t) => {
    try {
      const job: ReliefJob = { ...t, src, window: topWindowOf(top, t.face, t.x, t.y), ...more };
      const r = (await exec.run('reliefTile', job, { signal })) as ReliefTile & { seconds?: number };
      if (r.h.length !== KEPT * KEPT || r.Q.length !== T * T || r.dir.length !== T * T) throw new Error('A tile of the relief came back damaged');
      // (Once one has failed, those still coming are not blended for nothing.)
      if (failed) return;
      opts.onTile?.(RELIEF, r.seconds ?? 0);
      raw.set(key(t), r.h);
      for (let j = 0; j < T; j++) { const row = (t.face * N + t.y * T + j) * N + t.x * T; Q.set(r.Q.subarray(j * T, (j + 1) * T), row); dir.set(r.dir.subarray(j * T, (j + 1) * T), row); }
      // (Those now ready: waiting on this one, every tile they need made.)
      for (const n of needers.get(key(t))!) if (!baked.has(key(n)) && near.get(key(n))!.every((q) => raw.has(q))) bake(n);
      opts.onProgress?.('tiles', ++done / all.length);
    } catch (e) { failed = true; throw e; }
  }));
  if (baked.size !== all.length || raw.size) throw new Error('The relief\'s tiles were not all blended');
  opts.onProgress?.('joins', 1);
  const map: ReliefMap = { radiusKm: src.radiusKm, N, data, ...(src.noSea ? { noSea: true } : {}) };
  return { map, kept: { radiusKm: map.radiusKm, N: map.N, data: map.data.slice(), Q, dir, ...(map.noSea ? { noSea: true } : {}) }, top };
}

/** The relief at about 2.5 km, refined from the relief at 5 km as it was made (D283); (D284) its water is to be worked out from the relief at 5 km's heights. */
export async function makeHighRelief(kept: ReliefKept, src: ReliefSource, exec: Executor, opts: WholeOptions = {}): Promise<ReliefMap> {
  const coarse: ReliefMap = { radiusKm: kept.radiusKm, N: kept.N, data: kept.data, ...(kept.noSea ? { noSea: true } : {}) };
  const waterBase = waterBaseOf(kept.data, !!opts.shared);
  const { map } = await refineRelief(coarse, src, { Q: kept.Q, dir: kept.dir }, exec, { onProgress: (s) => opts.onProgress?.('finer', s), ...(opts.onTile ? { onTile: (seconds: number) => opts.onTile!(HIGH, seconds) } : {}), signal: opts.signal, ...(opts.steps !== undefined ? { steps: opts.steps } : {}), ...(opts.shared ? { shared: true } : {}) });
  map.waterBase = waterBase;
  return map;
}

/**
 * (D284) The heights a High relief's water is worked out from (kept with its relief): the relief at 5 km's (`data`)
 * at the water's level, in whole metres. (D370) The same numbers as that relief's own water is worked out from, so
 * the same water; `shared`, in memory shared with the workers where it can be.
 */
export function waterBaseOf(data: Int16Array, shared = false): Int16Array {
  const h = waterHeights(data, RELIEF), out = reliefArray(Int16Array, h.length, shared);
  for (let k = 0; k < h.length; k++) out[k] = Math.max(-32768, Math.min(32767, Math.round(h[k])));
  return out;
}
