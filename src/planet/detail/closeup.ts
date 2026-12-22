// A planet's close-ups (the Planet Studio's overhaul, Stage 2 step 15, D286): its relief made finer only where it is
// viewed, a level at a time from the relief at about 5 km (level 3) down to about 150 m (level 8). Each level's tiles
// are made from the level above's as High's are from the relief's (relief.ts reliefTile: the level above's heights
// blended at its joins, the water through it and its ways), each with its own water and ways for the level below.
//
// To have a close-up's tiles blended at their joins, the tiles round them are made too; and a tile's window reaches a
// little beyond its quarter of the tile above it, so the tiles of the level above under those windows are needed,
// blended where the windows read them (with the tiles whose bands reach those cells made: a cell far inside its tile
// needs none), and so on up to level 3, whose tiles are made from the coarsest level (the whole planet at once,
// `top`). Tiles already in hand (`store`) are not made again: a tile is a pure function of its place and the levels
// above, the same whoever makes it and whenever.
import { T, faceCells, faceDir, cellA, cellB, type V3 } from './cube.ts';
import { RELIEF, KEPT, BAND, bakeTile, bandWeight, parentWindowOf, topWindowOf, reliefNeighbours, type ReliefJob, type ReliefSource, type ReliefTile, type ReliefTileId, type ReliefTop, type TopWindow } from './relief.ts';
import type { Executor } from '../worker/pool.ts';

/**
 * Where a close-up's tiles are kept (D286: in memory; D287: on disk too), each level's by its tile's face, column and
 * row. `load` brings those of `tiles` kept elsewhere (on disk) into hand before any is made.
 */
export interface CloseStore {
  get(level: number, t: ReliefTileId): ReliefTile | undefined;
  put(level: number, t: ReliefTileId, tile: ReliefTile): void;
  load?(level: number, tiles: ReliefTileId[], signal?: AbortSignal): Promise<void>;
}

const keyOf = (t: ReliefTileId) => `${t.face}/${t.x}/${t.y}`;

/** A store in memory, holding at most `max` tiles (those used longest ago let go first). */
export function memoryStore(max = 600): CloseStore & { size(): number } {
  const tiles = new Map<string, ReliefTile>();
  return {
    get(level, t) {
      const k = `${level}/${keyOf(t)}`, v = tiles.get(k);
      if (v) { tiles.delete(k); tiles.set(k, v); }
      return v;
    },
    put(level, t, tile) {
      const k = `${level}/${keyOf(t)}`;
      tiles.delete(k); tiles.set(k, tile);
      while (tiles.size > max) tiles.delete(tiles.keys().next().value!);
    },
    size: () => tiles.size,
  };
}

/**
 * What a close-up at `level` needs: at each level from 3 down to it, the tiles to make and the tiles to blend (the
 * close-up's own, whole; above it, the tiles under the windows of the level below, where those read them).
 */
export interface CloseUpPlan { level: number; make: Map<number, ReliefTileId[]>; blend: Map<number, ReliefTileId[]> }

/** The tiles a close-up of `want` (tiles at `level`, blended at their joins) needs made and blended at each level. */
export function closeUpPlan(level: number, want: ReliefTileId[]): CloseUpPlan {
  if (level < RELIEF) throw new Error('A close-up is at the relief\'s level or finer');
  const make = new Map<number, ReliefTileId[]>(), blend = new Map<number, ReliefTileId[]>();
  blend.set(level, unique(want));
  make.set(level, unique(want.flatMap((t) => reliefNeighbours(t.face, t.x, t.y, level))));
  const p: V3 = [0, 0, 0];
  for (let L = level; L > RELIEF; L--) {
    // (The tiles of the level above under each made tile's window; and, for a cell of a window within a band of its
    // tile's edge, the tiles whose bands reach it.)
    const P = L - 1, N = faceCells(P), owners = new Map<string, ReliefTileId>(), needed = new Map<string, ReliefTileId>(), nearOf = new Map<string, ReliefTileId[]>();
    for (const t of make.get(L)!) parentWindowOf(L, t.face, t.x, t.y, (w, k) => {
      const f = w.f[k], gi = w.gi[k], gj = w.gj[k], q = { face: f, x: gi >> 8, y: gj >> 8 }, kq = keyOf(q);
      if (!owners.has(kq)) { owners.set(kq, q); needed.set(kq, q); }
      const i = gi & 255, j = gj & 255;
      if (i >= BAND && j >= BAND && i < T - BAND && j < T - BAND) return;
      let near = nearOf.get(kq);
      if (!near) nearOf.set(kq, (near = reliefNeighbours(f, q.x, q.y, P).slice(1)));
      faceDir(f, cellA(gi, N), cellB(gj, N), p);
      for (const o of near) if (bandWeight(o.face, o.x, o.y, p, P) > 0) needed.set(keyOf(o), o);
    });
    blend.set(P, unique([...owners.values()]));
    make.set(P, unique([...needed.values()]));
  }
  return { level, make, blend };
}
function unique(ts: ReliefTileId[]): ReliefTileId[] {
  const m = new Map<string, ReliefTileId>();
  for (const t of ts) m.set(keyOf(t), t);
  return [...m.values()].sort((a, b) => a.face - b.face || a.y - b.y || a.x - b.x);
}

export interface CloseUpOptions {
  onProgress?: (share: number) => void;
  signal?: AbortSignal;
  /** Fewer steps of erosion at every level (the tests). */
  steps?: number;
  /** How many tiles are sent at once (twice the workers if not given). */
  inFlight?: number;
  /**
   * (D433) Once raised, no more tiles are sent: those being made are let finish (and kept), then the close-up is given
   * up (unlike `signal`, which stops them where they are).
   */
  stop?: AbortSignal;
  /**
   * (D433) Each level above the close-up's once its tiles are blended at their joins (`heights`, by face/x/y): the
   * tiles the level below reads, which reach well around the close-up's own. Levels whose tiles were all in hand are
   * blended for it too where they are among `levels`.
   */
  onLevel?: (level: number, heights: Map<string, Float32Array>) => void;
  levels?: number[];
}

/** A close-up: its tiles' heights blended at their joins (T × T each, by face/x/y), and how many tiles were made for it. */
export interface CloseUp { level: number; heights: Map<string, Float32Array>; made: number }

/** (Map Studio, D4014) How many tiles are read from what is kept at a time: fewer than any store keeps in memory. */
const LOADED = 64;

/**
 * Makes the close-up of `want` (tiles at `level`) in the background workers: every tile it needs that `store` does not
 * hold, level by level from the relief's (from `top`, the coarsest level), each kept in `store`; and the wanted tiles'
 * heights blended at their joins.
 */
export async function makeCloseUp(level: number, want: ReliefTileId[], ctx: { src: ReliefSource; top: ReliefTop; exec: Executor; store: CloseStore }, opts: CloseUpOptions = {}): Promise<CloseUp> {
  const { src, top, exec, store } = ctx, signal = opts.signal, plan = closeUpPlan(level, want);
  // (From the close-up's level up, the tiles not in hand (those kept on disk read first); where a level has them all,
  // the levels above are not needed.)
  const missing = new Map<number, ReliefTileId[]>();
  // (Map Studio, D4014) The tiles this close-up needs are held here until the level below is made of them: the store
  // lets go of those used longest ago, and a large picture (a poster) needs more at once than it keeps.
  const held = new Map<string, ReliefTile>(), id = (L: number, t: ReliefTileId) => `${L}/${keyOf(t)}`;
  const hold = (L: number, t: ReliefTileId) => { const r = held.get(id(L, t)) ?? store.get(L, t); if (r) held.set(id(L, t), r); return r; };
  const load = async (L: number) => {
    const ts = plan.make.get(L)!;
    for (let k = 0; k < ts.length; k += LOADED) { const part = ts.slice(k, k + LOADED); await store.load!(L, part, signal); for (const t of part) hold(L, t); }
  };
  let from = level;
  for (; from >= RELIEF; from--) {
    if (store.load) await load(from);
    const m = plan.make.get(from)!.filter((t) => !hold(from, t));
    missing.set(from, m);
    if (!m.length) break;
  }
  from = Math.max(RELIEF, from);
  // (D433) The levels above asked for, all in hand: blended too.
  if (opts.onLevel) for (const L of [...(opts.levels ?? [])].sort((a, b) => b - a)) {
    if (L !== from - 1 || L < RELIEF) continue;
    if (store.load) await load(L);
    if (plan.make.get(L)!.some((t) => !hold(L, t))) break;
    missing.set(L, []);
    from = L;
  }
  let total = 0, done = 0, made = 0;
  for (const m of missing.values()) total += m.length;
  let above = new Map<string, Float32Array>();
  for (let L = from; L <= level; L++) {
    const todo = missing.get(L)!, heightsAbove = above;
    const read = (w: TopWindow, k: number) => {
      const q = { face: w.f[k], x: w.gi[k] >> 8, y: w.gj[k] >> 8 }, h = heightsAbove.get(keyOf(q)), r = held.get(id(L - 1, q));
      if (!h || !r) throw new Error('A close-up\'s level above is missing a tile');
      const c = (w.gj[k] & 255) * T + (w.gi[k] & 255);
      w.h[k] = h[c]; w.Q[k] = r.Q[c]; w.dir[k] = r.dir[c];
    };
    await inTurn(todo, Math.max(1, opts.inFlight ?? 2 * exec.size), async (t) => {
      if (opts.stop?.aborted) throw new DOMException('Cancelled', 'AbortError');
      const window = L === RELIEF ? topWindowOf(top, t.face, t.x, t.y) : parentWindowOf(L, t.face, t.x, t.y, read);
      const job: ReliefJob = { ...t, src, window, level: L, ...(opts.steps !== undefined ? { steps: opts.steps } : {}) };
      const r = (await exec.run('reliefTile', job, { signal })) as ReliefTile;
      if (r.h.length !== KEPT * KEPT || r.Q.length !== T * T) throw new Error('A close-up\'s tile came back damaged');
      // (Its heights in whole metres, as kept on disk: the same tile in hand as read back, D287.)
      for (let k = 0; k < r.h.length; k++) r.h[k] = Math.max(-32768, Math.min(32767, Math.round(r.h[k])));
      store.put(L, t, r); held.set(id(L, t), r); made++;
      opts.onProgress?.(++done / Math.max(1, total));
    });
    // (This level's tiles blended at their joins: those the level below reads, or the close-up's own.)
    const blended = new Map<string, Float32Array>();
    for (const t of plan.blend.get(L)!) blended.set(keyOf(t), bakeTile(t.face, t.x, t.y, (q) => held.get(id(L, q))?.h, L));
    above = blended;
    for (const t of plan.make.get(L - 1) ?? []) held.delete(id(L - 1, t));
    if (signal?.aborted || opts.stop?.aborted) throw new DOMException('Cancelled', 'AbortError');
    if (L < level) opts.onLevel?.(L, blended);
  }
  return { level, heights: above, made };
}

/** Runs `work` on each item, at most `limit` at once; the first failure stops the rest. */
async function inTurn<I>(items: I[], limit: number, work: (item: I) => Promise<void>): Promise<void> {
  let next = 0, failed = false;
  const run = async () => {
    try { while (next < items.length && !failed) await work(items[next++]); } catch (e) { failed = true; throw e; }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, run));
}

// ---------------------------------------------------------------------------------------------------------------
// A tile's file (D287).

/** The layout of a close-up tile's file: a change makes tiles kept before unreadable (made again). */
export const CLOSE_FILE_VERSION = 1;
type Zip = (bytes: Uint8Array) => Uint8Array | Promise<Uint8Array>;
const HEAD = 16;

/**
 * A close-up tile's file: "MMC1", its layout's version, level, face, column and row (16 bytes), then its heights (whole
 * metres, KEPT × KEPT), water (m³ a year) and ways (T × T each), byte by byte in planes (the low bytes of all, then the
 * next...), deflated.
 */
export async function encodeCloseTile(level: number, t: ReliefTileId, tile: ReliefTile, deflate: Zip): Promise<Uint8Array> {
  const nh = KEPT * KEPT, nq = T * T, raw = new Uint8Array(2 * nh + 4 * nq + nq);
  const h = new Uint8Array(Int16Array.from(tile.h).buffer), q = new Uint8Array(Float32Array.from(tile.Q).buffer);
  for (let k = 0; k < nh; k++) { raw[k] = h[2 * k]; raw[nh + k] = h[2 * k + 1]; }
  for (let b = 0; b < 4; b++) for (let k = 0; k < nq; k++) raw[2 * nh + b * nq + k] = q[4 * k + b];
  raw.set(new Uint8Array(tile.dir.buffer, tile.dir.byteOffset, nq), 2 * nh + 4 * nq);
  const z = await deflate(raw), out = new Uint8Array(HEAD + z.length), view = new DataView(out.buffer);
  out.set([77, 77, 67, 49]);
  view.setUint16(4, CLOSE_FILE_VERSION, true); out[6] = level; out[7] = t.face; view.setUint16(8, t.x, true); view.setUint16(10, t.y, true);
  out.set(z, HEAD);
  return out;
}

/** Reads a close-up tile's file: its level, place and tile (null for a file of another layout, or not of this tile). */
export async function decodeCloseTile(bytes: Uint8Array, inflate: Zip, want?: { level: number } & ReliefTileId): Promise<{ level: number; t: ReliefTileId; tile: ReliefTile } | null> {
  if (bytes.length < HEAD || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== 'MMC1') return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(4, true) !== CLOSE_FILE_VERSION) return null;
  const level = bytes[6], t = { face: bytes[7], x: view.getUint16(8, true), y: view.getUint16(10, true) };
  if (want && (want.level !== level || want.face !== t.face || want.x !== t.x || want.y !== t.y)) return null;
  const raw = await inflate(bytes.subarray(HEAD)), nh = KEPT * KEPT, nq = T * T;
  if (raw.length !== 2 * nh + 5 * nq) return null;
  const hb = new Uint8Array(2 * nh), qb = new Uint8Array(4 * nq);
  for (let k = 0; k < nh; k++) { hb[2 * k] = raw[k]; hb[2 * k + 1] = raw[nh + k]; }
  for (let b = 0; b < 4; b++) for (let k = 0; k < nq; k++) qb[4 * k + b] = raw[2 * nh + b * nq + k];
  const tile: ReliefTile = { h: Float32Array.from(new Int16Array(hb.buffer)), Q: new Float32Array(qb.buffer), dir: new Int8Array(raw.subarray(2 * nh + 4 * nq, 2 * nh + 5 * nq)) };
  return { level, t, tile };
}
