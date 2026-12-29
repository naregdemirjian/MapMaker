// (D2001) The Earth's land at the map's edges as the local data service has it: the far north and south, the date line's
// lands and the small islands come from Mapterhorn (https://mapterhorn.com: the open heights of many lands' own
// surveys; WebP tiles of 512 pixels, their colours the heights as the Terrain Tiles have them), passed on as they come
// and kept on this computer beside those. It has the land alone: where a tile has none it says so, and that is kept
// too (as an empty file; asked again after a month, should land have come, or the answer been another's).
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeTerrain } from '../terrain/grid.ts';
import { readSeaMends, type SeaMends } from '../terrain/sea-mends.ts';

export const MAPTERHORN = 'https://tiles.mapterhorn.com';
/** The finest zoom asked for: one of its tiles holds four of the app's next finer zoom (12). */
export const EDGE_MAX_ZOOM = 11;
const MONTH_MS = 30 * 86_400_000;
/** In an answer of several: a tile that has nothing (all of it is sea). */
const NOTHING_THERE = 0xffffffff;
const isWebp = (b: Buffer) => b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP';

/**
 * (D2002) A tile asked for at its home: the answer, and its bytes where it is a good one. A connection that breaks within
 * some seconds is tried once more: a view made while one tile was missing keeps that hole until the map is moved.
 */
export async function askTile(url: string): Promise<{ r: Response; bytes: Buffer }> {
  const from = Date.now();
  const ask = async () => {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
    return { r, bytes: r.ok ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0) };
  };
  try { return await ask(); } catch (e) { if (Date.now() - from > 5000) throw e; return ask(); }
}

export class EdgeTiles {
  readonly source: string;
  private readonly dir: string;
  private readonly coming = new Map<string, Promise<Buffer | null>>();

  /** `source`: where they come from ('none': only those kept are served, for the tests). */
  constructor(tileDir: string, source: string) { this.dir = join(tileDir, 'mapterhorn'); this.source = source; }

  private file(z: number, x: number, y: number) { return join(this.dir, String(z), String(x), `${y}.webp`); }
  /** Whether a tile (or that there is none) is kept. */
  has(z: number, x: number, y: number): boolean { return existsSync(this.file(z, x, y)); }
  /** How many are kept of the zooms to `zmax`. */
  kept(zmax: number): number {
    let n = 0;
    for (let z = 0; z <= zmax; z++) {
      const at = join(this.dir, String(z));
      if (existsSync(at)) for (const x of readdirSync(at)) { try { n += readdirSync(join(at, x)).filter((f) => f.endsWith('.webp')).length; } catch { /* not a folder */ } }
    }
    return n;
  }

  /** A tile: the one kept, else downloaded and kept; empty where Mapterhorn has nothing (all sea); null when it cannot be had. */
  tile(z: number, x: number, y: number): Promise<Buffer | null> {
    const file = this.file(z, x, y), here = existsSync(file) ? readFileSync(file) : null;
    if (here && (here.length > 0 || this.source === 'none' || Date.now() - statSync(file).mtimeMs < MONTH_MS)) return Promise.resolve(here);
    if (this.source === 'none') return Promise.resolve(null);
    const key = `${z}/${x}/${y}`;
    let p = this.coming.get(key);
    if (!p) { p = this.download(key, file).then((b) => b ?? here).finally(() => this.coming.delete(key)); this.coming.set(key, p); }
    return p;
  }

  private async download(key: string, file: string): Promise<Buffer | null> {
    try {
      const { r, bytes } = await askTile(`${this.source}/${key}.webp`);
      if (!(r.status === 404 || r.status === 204 || (r.ok && isWebp(bytes)))) return null;
      mkdirSync(dirname(file), { recursive: true });
      const part = `${file}.${process.pid}.part`;
      writeFileSync(part, bytes);
      renameSync(part, file);
      return bytes;
    } catch { return null; }
  }

  /** Several of one zoom in one answer, as the Terrain Tiles are given: each one's length (4 bytes; 0: cannot be had; the largest number: nothing there), then the tiles one after another. */
  async answer(z: number, list: number[][]): Promise<Buffer> {
    const got = await Promise.all(list.map(([x, y]) => this.tile(z, x, y))), head = Buffer.alloc(4 * got.length);
    got.forEach((b, i) => head.writeUInt32LE(b ? b.length || NOTHING_THERE : 0, 4 * i));
    return Buffer.concat([head, ...got.filter((b): b is Buffer => !!b)]);
  }
}

/** The mends the interface ships (they name the small islands); null when they cannot be read. */
export function shippedMends(staticDir: string): () => Promise<SeaMends | null> {
  let read: Promise<SeaMends | null> | null = null;
  return () => (read ??= (async () => {
    const f = join(staticDir, 'data', 'terrain', 'sea-mends.bin');
    try { return existsSync(f) ? readSeaMends(await decodeTerrain(readFileSync(f), (z) => inflateSync(z, { maxOutputLength: 1 << 28 }))) : null; } catch { return null; }
  })());
}
