// Satellite colours close in (Map Studio, D4004): the shipped parts of the rule for the Earth
// (data/terrain/mapcolour/<x>-<y>.webp, 32 tiles of 1,024 x 1,024 cells of 4.9 km; made by
// docs/research/map-studio/satellite-colours/kit/pack_tiles.py), read as needed and kept a while; and the colours of
// a finer grid of heights made from them, a slice at a time so that the map stays smooth. Nothing is downloaded.
import type { DetailGrid } from './detail.ts';
import { bandColours, bandsOf, finerFor, finerPatch, gridColourer, gridColours, type BandJob, type LandPatch } from './mapcolour-close.ts';

const T = 1024, COLS = 8, ROWS = 4, CELL = 360 / (T * COLS);
/** (D4007: `fine`, the woods' share on cells half the size, 2,048 x 2,048, from woods-<x>-<y>.webp; null where that picture is missing.) */
interface Tile { open: Uint8Array; woods: Uint8Array; share: Uint8Array; ice: Uint8Array; plants: Uint8Array; snowLine: Uint8Array; fine?: Uint8Array | null }
const F = 2;
const tiles = new Map<string, Tile | Promise<Tile | null>>();
const KEEP = 12;

/** A tile's picture as its parts (six, one under the other: two in colour, four in grey). */
export function tileParts(rgba: Uint8Array | Uint8ClampedArray): Tile {
  const n = T * T, rgb = (k: number) => { const o = new Uint8Array(3 * n); for (let i = 0, j = 4 * k * n; i < 3 * n; i += 3, j += 4) { o[i] = rgba[j]; o[i + 1] = rgba[j + 1]; o[i + 2] = rgba[j + 2]; } return o; };
  const grey = (k: number) => { const o = new Uint8Array(n); for (let i = 0, j = 4 * k * n + 1; i < n; i++, j += 4) o[i] = rgba[j]; return o; };
  return { open: rgb(0), woods: rgb(1), share: grey(2), ice: grey(3), plants: grey(4), snowLine: grey(5) };
}

let decode: (x: number, y: number) => Promise<Tile | null> = async (x, y) => {
  const res = await fetch(`data/terrain/mapcolour/${x}-${y}.webp`);
  if (!res.ok) return null;
  const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(T, 6 * T), ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const tile = tileParts(ctx.getImageData(0, 0, T, 6 * T).data);
  tile.fine = await (async () => {
    const r = await fetch(`data/terrain/mapcolour/woods-${x}-${y}.webp`);
    if (!r.ok) return null;
    const bm = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const c = new OffscreenCanvas(F * T, F * T), cx = c.getContext('2d', { willReadFrequently: true })!;
    cx.drawImage(bm, 0, 0);
    bm.close();
    const d = cx.getImageData(0, 0, F * T, F * T).data, out = new Uint8Array(F * T * F * T);
    for (let i = 0, j = 1; i < out.length; i++, j += 4) out[i] = d[j];
    return out;
  })().catch(() => null);
  return tile;
};
/** (For tests, and wherever pictures are decoded another way.) */
export function setMapColourTiles(f: typeof decode): void { decode = f; tiles.clear(); }

function tileSoon(x: number, y: number, onReady: () => void): Tile | null {
  const key = `${x}-${y}`, have = tiles.get(key);
  if (have && !(have instanceof Promise)) { tiles.delete(key); tiles.set(key, have); return have; }
  if (!have) {
    const p = decode(x, y).catch(() => null);
    tiles.set(key, p);
    void p.then((t) => {
      if (t) tiles.set(key, t); else tiles.delete(key);
      for (const k of [...tiles.keys()]) { if (tiles.size <= KEEP) break; if (!(tiles.get(k) instanceof Promise)) tiles.delete(k); }
      if (t) onReady();
    });
  }
  return null;
}
async function tileNow(x: number, y: number): Promise<Tile | null> {
  const have = tiles.get(`${x}-${y}`);
  if (have) return have;
  tileSoon(x, y, () => {});
  return (await tiles.get(`${x}-${y}`)) ?? null;
}

interface Box { x0: number; y0: number; w: number; h: number }
/** The shipped cells a region needs (two more all round; round the planet if it must), and their tiles. */
function boxOf(west: number, south: number, east: number, north: number): Box {
  const x0 = Math.floor((west + 180) / CELL) - 2, x1 = Math.ceil((east + 180) / CELL) + 2;
  const y0 = Math.max(0, Math.floor((90 - north) / CELL) - 2), y1 = Math.min(T * ROWS, Math.ceil((90 - south) / CELL) + 2);
  return { x0, y0, w: Math.min(T * COLS, x1 - x0), h: Math.max(1, y1 - y0) };
}
const tilesOf = (b: Box): Array<[number, number]> => {
  const out: Array<[number, number]> = [];
  for (let ty = Math.floor(b.y0 / T); ty <= Math.floor((b.y0 + b.h - 1) / T); ty++) for (let k = Math.floor(b.x0 / T); k <= Math.floor((b.x0 + b.w - 1) / T); k++) out.push([((k % COLS) + COLS) % COLS, ty]);
  return out;
};
function patchOf(b: Box, tile: (x: number, y: number) => Tile): LandPatch {
  const n = b.w * b.h, p: LandPatch = { west: b.x0 * CELL - 180, north: 90 - b.y0 * CELL, d: CELL, width: b.w, height: b.h, open: new Uint8Array(3 * n), woods: new Uint8Array(3 * n), share: new Uint8Array(n), ice: new Uint8Array(n), plants: new Uint8Array(n), snowLine: new Uint8Array(n) };
  for (let y = 0; y < b.h; y++) {
    const gy = b.y0 + y, ty = Math.floor(gy / T), ry = gy - ty * T;
    for (let x = 0; x < b.w;) {
      const gx = (((b.x0 + x) % (T * COLS)) + T * COLS) % (T * COLS), tx = Math.floor(gx / T), rx = gx - tx * T, run = Math.min(T - rx, b.w - x);
      const t = tile(tx, ty), from = ry * T + rx, to = y * b.w + x;
      p.open.set(t.open.subarray(3 * from, 3 * (from + run)), 3 * to); p.woods.set(t.woods.subarray(3 * from, 3 * (from + run)), 3 * to);
      p.share.set(t.share.subarray(from, from + run), to); p.ice.set(t.ice.subarray(from, from + run), to);
      p.plants.set(t.plants.subarray(from, from + run), to); p.snowLine.set(t.snowLine.subarray(from, from + run), to);
      x += run;
    }
  }
  // (D4007) The finer woods, where every tile has them.
  const tl = tilesOf(b).map(([x, y]) => tile(x, y));
  if (tl.every((t) => t.fine)) {
    const fw = b.w * F, fh = b.h * F, data = new Uint8Array(fw * fh), FT = F * T;
    for (let y = 0; y < fh; y++) {
      const gy = b.y0 * F + y, ty = Math.floor(gy / FT), ry = gy - ty * FT;
      for (let x = 0; x < fw;) {
        const gx = (((b.x0 * F + x) % (FT * COLS)) + FT * COLS) % (FT * COLS), tx = Math.floor(gx / FT), rx = gx - tx * FT, run = Math.min(FT - rx, fw - x);
        data.set(tile(tx, ty).fine!.subarray(ry * FT + rx, ry * FT + rx + run), y * fw + x);
        x += run;
      }
    }
    p.fine = { d: CELL / F, width: fw, height: fh, data };
  }
  return p;
}
const regionOf = (g: DetailGrid): [number, number, number, number] => [g.west, g.north - g.height * g.dLat, g.west + g.width * g.dLon, g.north];

const done = new WeakMap<DetailGrid, Uint8Array>();
let working: DetailGrid | null = null;
const SLICE_MS = 7;

// The workers the bands are shared among (made when first needed; none where they cannot be had: then in slices here).
let pool: Worker[] | null | undefined, nextId = 1;
const waiting = new Map<number, (out: Uint8Array | null) => void>();
function workers(): Worker[] | null {
  if (pool !== undefined) return pool;
  try {
    const n = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));
    pool = Array.from({ length: n }, () => {
      const w = new Worker(new URL('mapcolour-worker.js', document.baseURI), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ id: number; out: Uint8Array }>) => { const f = waiting.get(e.data.id); waiting.delete(e.data.id); f?.(e.data.out); };
      w.onerror = () => { for (const [id, f] of [...waiting]) { waiting.delete(id); f(null); } pool = null; };
      return w;
    });
  } catch { pool = null; }
  return pool;
}
const inWorker = (w: Worker, job: BandJob): Promise<Uint8Array | null> => new Promise((resolve) => {
  const id = nextId++;
  waiting.set(id, resolve);
  const p = job.patch;
  // (D4009: a planet's patch hands over its climate's cells alone; its other parts are empty and shared.)
  w.postMessage({ id, job }, p.climate ? [job.data.buffer as ArrayBuffer, p.climate.data.buffer as ArrayBuffer] : [job.data.buffer as ArrayBuffer, p.open.buffer as ArrayBuffer, p.woods.buffer as ArrayBuffer, p.share.buffer as ArrayBuffer, p.ice.buffer as ArrayBuffer, p.plants.buffer as ArrayBuffer, p.snowLine.buffer as ArrayBuffer, ...(p.fine ? [p.fine.data.buffer as ArrayBuffer] : [])]);
});

/**
 * (D4009) A grid's colours by the rule from a patch, off the interface's thread: its bands shared among the workers
 * (or, where there are none, here in slices of a few milliseconds). Null if a worker failed. `half`: as bandsOf.
 */
export function coloursInWorkers(g: DetailGrid, patch: LandPatch, half?: boolean): Promise<Uint8Array | null> {
  const ws = workers(), jobs = bandsOf(g, patch, ws ? ws.length : 1, half);
  if (ws) {
    const out = new Uint8Array(4 * g.width * g.height);
    return Promise.all(jobs.map((j, i) => { const y0 = j.y0; return inWorker(ws[i % ws.length], j).then((band) => { if (band) out.set(band, 4 * g.width * y0); return !!band; }); })).then((ok) => (ok.every(Boolean) ? out : null));
  }
  return new Promise((resolve) => {
    const out = new Uint8Array(4 * g.width * g.height);
    let i = 0;
    const step = () => {
      const t0 = performance.now();
      while (i < jobs.length && performance.now() - t0 < SLICE_MS) { out.set(bandColours(jobs[i]), 4 * g.width * jobs[i].y0); i++; }
      if (i < jobs.length) setTimeout(step, 0); else resolve(out);
    };
    step();
  });
}

/**
 * A finer grid's land in the satellite colours (RGBA for its cells), if made; otherwise null, and `onReady` is called
 * once it is (one grid at a time; its bands shared among the workers, or without them in slices of a few milliseconds).
 */
export function closeColours(g: DetailGrid, onReady: () => void): Uint8Array | null {
  const have = done.get(g);
  if (have) return have;
  if (working) return null;
  const box = boxOf(...regionOf(g)), need = tilesOf(box);
  const got = need.map(([x, y]) => tileSoon(x, y, onReady));
  if (got.some((t) => !t)) return null;
  working = g;
  // (Started a moment later: the picture in hand is drawn first.)
  setTimeout(() => {
    const patch = patchOf(box, (x, y) => got[need.findIndex((n) => n[0] === x && n[1] === y)]!), ws = workers();
    const finish = (out: Uint8Array) => { done.set(g, out); working = null; onReady(); };
    const jobs = bandsOf(g, patch, ws ? ws.length : 1);
    if (ws) {
      const out = new Uint8Array(4 * g.width * g.height);
      void Promise.all(jobs.map((j, i) => { const y0 = j.y0; return inWorker(ws[i % ws.length], j).then((band) => { if (band) out.set(band, 4 * g.width * y0); return !!band; }); })).then((ok) => {
        if (ok.every(Boolean)) finish(out); else { working = null; onReady(); }
      });
      return;
    }
    // (No workers: the whole grid here, a few rows at a time.)
    const col = gridColourer(g, finerPatch(patch, finerFor(patch, g)));
    let y = 0;
    const step = () => {
      const t0 = performance.now();
      while (y < g.height && performance.now() - t0 < SLICE_MS) { col.rows(y, y + 8); y += 8; }
      if (y < g.height) { setTimeout(step, 0); return; }
      finish(col.out);
    };
    step();
  }, 0);
  return null;
}

/** The same, waited for (exports and posters). */
export async function closeColoursNow(g: DetailGrid): Promise<Uint8Array | null> {
  const have = done.get(g);
  if (have) return have;
  const box = boxOf(...regionOf(g)), need = tilesOf(box), got = await Promise.all(need.map(([x, y]) => tileNow(x, y)));
  if (got.some((t) => !t)) return null;
  const out = gridColours(g, patchOf(box, (x, y) => got[need.findIndex((n) => n[0] === x && n[1] === y)]!));
  done.set(g, out);
  return out;
}
