// A planet's relief refined a level (the Planet Studio's overhaul, Stage 2 step 14, D283): the High quality's relief at
// about 2.5 km, made from the relief at about 5 km as that is made from the coarsest level (relief.ts), in the
// background workers.
//
// Its 1,536 tiles are made as many at once as there are workers, each one's window of the coarser relief (its heights,
// blended at its joins; the water through it and its ways) made only as the tile is sent. A tile is blended at its
// joins as soon as the tiles round it are made, and let go once no tile still to be blended needs it, so that only a
// few hundred are in hand at once (the face's edges wait for the next faces).
import { T, faceCells } from './cube.ts';
import { HIGH, KEPT, bakeTile, parentWindowOf, reliefNeighbours, type ReliefJob, type ReliefSource, type ReliefTile, type ReliefTileId } from './relief.ts';
import { reliefArray, type ReliefMap } from './relief-map.ts';
import type { Executor } from '../worker/pool.ts';

/** What a refinement needs of the coarser relief besides its heights: the water through each cell (m³ a year) and its way (D276's `dir`), whole faces. */
export interface ReliefFlow { Q: Float32Array; dir: Int8Array }

export interface RefineOptions {
  onProgress?: (share: number) => void;
  signal?: AbortSignal;
  /** Told how long each tile took the worker that made it (s). */
  onTile?: (seconds: number) => void;
  /** Fewer steps of erosion (the tests). */
  steps?: number;
  /** Only these tiles (the tests): each blended with those of them round it. */
  tiles?: ReliefTileId[];
  /** How many tiles are sent at once (twice the workers if not given). */
  inFlight?: number;
  /** (D389) Its heights in memory shared with the workers where it can be (the app's: relief-map.ts reliefArray). */
  shared?: boolean;
}

/**
 * The relief at High's level (D283), refined from the relief at the relief's level (`coarse`) and the water through
 * it; and the most tiles held at once while it was made.
 */
export async function refineRelief(coarse: ReliefMap, src: ReliefSource, flow: ReliefFlow, exec: Executor, opts: RefineOptions = {}): Promise<{ map: ReliefMap; held: number }> {
  const L = HIGH, k = 2 ** L, N = faceCells(L), Np = coarse.N, data = reliefArray(Int16Array, 6 * N * N, !!opts.shared), signal = opts.signal;
  if (Np !== faceCells(L - 1)) throw new Error('A High relief is refined from the relief at 5 km');
  const key = (t: ReliefTileId) => `${t.face}/${t.x}/${t.y}`;
  const all: ReliefTileId[] = opts.tiles ?? [];
  if (!opts.tiles) for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
  const wanted = new Set(all.map(key));
  // (The tiles each tile's joins need; the tiles needing each; how many of those are still to be blended.)
  const near = new Map<string, string[]>(), needers = new Map<string, string[]>(), left = new Map<string, number>();
  for (const t of all) {
    const ns = reliefNeighbours(t.face, t.x, t.y, L).map(key).filter((q) => wanted.has(q));
    near.set(key(t), ns);
    for (const q of ns) { let list = needers.get(q); if (!list) needers.set(q, (list = [])); list.push(key(t)); left.set(q, (left.get(q) ?? 0) + 1); }
  }
  const raw = new Map<string, Float32Array>(), baked = new Set<string>();
  let held = 0;
  const bake = (kt: string) => {
    const [f, x, y] = kt.split('/').map(Number), h = bakeTile(f, x, y, (q) => raw.get(key(q)), L);
    for (let j = 0; j < T; j++) {
      const row = (f * N + y * T + j) * N + x * T;
      for (let i = 0; i < T; i++) data[row + i] = Math.max(-32768, Math.min(32767, Math.round(h[j * T + i])));
    }
    baked.add(kt);
    for (const q of near.get(kt)!) { const n = left.get(q)! - 1; left.set(q, n); if (!n) raw.delete(q); }
  };
  let next = 0, done = 0, failed = false;
  const run = async () => {
    try {
      while (next < all.length && !failed) {
        const t = all[next++];
        const window = parentWindowOf(L, t.face, t.x, t.y, (w, q) => { const c = (w.f[q] * Np + w.gj[q]) * Np + w.gi[q]; w.h[q] = coarse.data[c]; w.Q[q] = flow.Q[c]; w.dir[q] = flow.dir[c]; });
        const job: ReliefJob = { ...t, src, window, level: L, heightsOnly: true, ...(opts.steps !== undefined ? { steps: opts.steps } : {}) };
        const r = (await exec.run('reliefTile', job, { signal })) as ReliefTile & { seconds?: number };
        if (r.h.length !== KEPT * KEPT) throw new Error('A tile of the relief came back damaged');
        opts.onTile?.(r.seconds ?? 0);
        raw.set(key(t), r.h);
        held = Math.max(held, raw.size);
        // (Those now ready: waiting on this one, every tile they need made.)
        for (const kn of needers.get(key(t)) ?? []) if (!baked.has(kn) && near.get(kn)!.every((q) => raw.has(q))) bake(kn);
        opts.onProgress?.(++done / all.length);
      }
    } catch (e) { failed = true; throw e; }
  };
  await Promise.all(Array.from({ length: Math.max(1, opts.inFlight ?? 2 * exec.size) }, run));
  if (baked.size !== all.length || raw.size) throw new Error('The relief\'s finer tiles were not all blended');
  return { map: { radiusKm: coarse.radiusKm, N, data, ...(coarse.noSea ? { noSea: true } : {}) }, held };
}
