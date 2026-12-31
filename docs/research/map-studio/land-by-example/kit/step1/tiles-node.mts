// Step 1's tools (D4040): the Earth map's own finer heights outside the app: the app's local data service started as the app
// starts it (dist/server.mjs, after a build), its tiles asked for by the app's own code (src/terrain/detail-maker.ts), and
// their pictures decoded here (the edges' own, WebP, in the test browser: Node has no decoder for them).
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { chromium, type Browser, type Page } from 'playwright';
import { loadTile, setTileDecoder } from '../../../../../../src/terrain/detail-maker.ts';
import { TILE } from '../../../../../../src/terrain/detail.ts';
import type { ElevationGrid } from '../../../../../../src/terrain/grid.ts';
import { tileRaster, zoomFor, latOf } from '../../../../../../src/planet/real-land/tiles.ts';
import { layHeights, type Cells, type EarthRaster, type Finder } from '../../../../../../src/planet/real-land/lay.ts';

const ROOT = resolve(import.meta.dirname, '../../../../../..');
/** A PNG's bytes (8 bits a colour, not interlaced), row by row. */
function pngPixels(b: Uint8Array): { width: number; height: number; bpp: number; data: Uint8Array } {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), width = v.getUint32(16), height = v.getUint32(20), bpp = ({ 2: 3, 6: 4 } as Record<number, number>)[b[25]];
  if (!bpp || b[24] !== 8 || b[28]) throw new Error('Another kind of PNG');
  const parts: Uint8Array[] = [];
  for (let o = 8; o < b.length;) { const n = v.getUint32(o); if (String.fromCharCode(...b.subarray(o + 4, o + 8)) === 'IDAT') parts.push(b.subarray(o + 8, o + 8 + n)); o += 12 + n; }
  const raw = inflateSync(Buffer.concat(parts)), w = width * bpp, data = new Uint8Array(w * height);
  for (let y = 0, s = 0, o = 0; y < height; y++, o += w) {
    const f = raw[s++];
    for (let i = 0; i < w; i++) {
      const a = i >= bpp ? data[o + i - bpp] : 0, u = y ? data[o + i - w] : 0, c = i >= bpp && y ? data[o + i - w - bpp] : 0;
      let p = 0;
      if (f === 1) p = a; else if (f === 2) p = u; else if (f === 3) p = (a + u) >> 1; else if (f === 4) { const q = a + u - c, x = Math.abs(q - a), z = Math.abs(q - u), t = Math.abs(q - c); p = x <= z && x <= t ? a : z <= t ? u : c; }
      data[o + i] = raw[s++] + p;
    }
  }
  return { width, height, bpp, data };
}

/** Starts the data service, and gives the app's code the Earth's tiles from it; `tiles`: where they are kept. Call `stop` at the end. */
export async function serveTiles(tiles: string, port = 4490): Promise<{ stop: () => Promise<void> }> {
  const projects = join(ROOT, '.tmp', `marks-${port}`);
  rmSync(projects, { recursive: true, force: true });
  mkdirSync(projects, { recursive: true }); mkdirSync(tiles, { recursive: true });
  symlinkSync(resolve(tiles), join(projects, '.terrain-tiles'));
  const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(ROOT, 'dist/server.mjs'), '--port', String(port), '--projects', projects], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  const base = await new Promise<string>((ok, no) => { let out = ''; p.stdout!.on('data', (d) => { out += d; const m = /running at (http:\/\/\S+)/.exec(out); if (m) ok(m[1]); }); p.on('exit', () => no(new Error(`The service did not start: ${out}`))); });
  const real = globalThis.fetch;
  // (Once more after a failure: while a region is chosen the service closes the idle line, and Node, unlike a browser, asks on it still.)
  globalThis.fetch = ((u: string, o?: RequestInit) => { if (!String(u).startsWith('api/')) return real(u, o); const ask = () => real(new URL(String(u), base.endsWith('/') ? base : `${base}/`), o); return ask().catch(ask); }) as typeof fetch;
  let browser: Browser | null = null, page: Promise<Page> | null = null;
  const inPage = () => (page ??= (async () => { browser = await chromium.launch({ headless: true }); return browser.newPage(); })());
  setTileDecoder(async (b) => {
    const { bpp, data } = pngPixels(b), h = new Float32Array(TILE * TILE);
    for (let k = 0, o = 0; k < h.length; k++, o += bpp) h[k] = data[o] * 256 + data[o + 1] + data[o + 2] / 256 - 32768;
    return h;
  }, async (b) => {
    const s = await (await inPage()).evaluate(async (src) => {
      const bytes = Uint8Array.from(atob(src), (c) => c.charCodeAt(0)), bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const g = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
      g.drawImage(bitmap, 0, 0);
      const u = new Uint8Array(g.getImageData(0, 0, bitmap.width, bitmap.height).data.buffer);
      let out = '';
      for (let i = 0; i < u.length; i += 0x8000) out += String.fromCharCode(...u.subarray(i, i + 0x8000));
      return btoa(out);
    }, Buffer.from(b).toString('base64')), d = Buffer.from(s, 'base64'), h = new Float32Array(d.length / 4);
    for (let k = 0, o = 0; k < h.length; k++, o += 4) h[k] = d[o] * 256 + d[o + 1] + d[o + 2] / 256 - 32768;
    return h;
  });
  return { stop: async () => { globalThis.fetch = real; p.kill('SIGTERM'); await browser?.close(); rmSync(projects, { recursive: true, force: true }); } };
}

/** Cells laid from the Earth's tiles by a recipe, as the app's close-ups are (planet/real-land/maker.ts); how many tiles were read. */
export async function layFromTiles(find: Finder, cells: Cells, shipped: ElevationGrid, own: (p: ArrayLike<number>) => number, wish = { alive: true, done: 0, total: 0 }): Promise<{ h: Float32Array; tiles: number; lost: number }> {
  const metres = cells.km * 1000, zoomOf = find.laid.map((l) => zoomFor(metres, latOf(l))), wanted = new Map<string, [number, number, number]>(), had = new Map<string, Int16Array | null>();
  layHeights(find, cells, (p) => tileRaster(zoomOf[p], () => null, null, (x, y) => { const z = zoomOf[p]; wanted.set(`${z}/${x}/${y}`, [z, x, y]); }), new Float32Array(0), { ask: true });
  let lost = 0;
  await Promise.all([...wanted].map(async ([k, t]) => { const got = await loadTile(...t, 0, wish); had.set(k, got ?? null); if (!got) lost++; }));
  const rasters = new Map<number, EarthRaster>(), h = new Float32Array(cells.width * cells.height);
  layHeights(find, cells, (p) => { const z = zoomOf[p]; let r = rasters.get(z); if (!r) rasters.set(z, (r = tileRaster(z, (q, x, y) => had.get(`${q}/${x}/${y}`) ?? null, shipped))); return r; }, h, { own });
  return { h, tiles: wanted.size, lost };
}
