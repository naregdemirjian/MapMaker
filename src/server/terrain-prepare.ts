// (D358) The Earth's heights prepared ahead, on the user's asking: the whole Earth at zoom 7 (0.7 GB), from which
// our own coarser zooms (6 down to 2; 0.3 GB) are made by averaging, so that wide views are as true as close ones (the
// tiles' own zooms 6 and coarser are smoothed by their maker, D355); or an area at every zoom down to a chosen one.
// The tiles are kept where the local data service keeps those it downloads (nothing is ever let go), so a view of
// what was prepared is drawn at once, and offline. One job at a time; it goes on while the map is used, and can be
// stopped (what is in is kept).
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, readdirSync, statfsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { inflateSync, deflateSync } from 'node:zlib';
import { tileXY, tileLonLat, TILE } from '../terrain/detail.ts';

/** The zoom the whole Earth is prepared at (true heights, D358: the next coarser is smoothed), and our own zooms made from it. */
export const OVERVIEW_ZOOM = 7, OWN_MIN_ZOOM = 2;
/** The mean size of a tile at each zoom (60 tiles at random between 70° S and 75° N, 8 December 2026; zoom 7 the whole Earth's), when no better is had. */
export const MEAN_BYTES: Record<number, number> = { 6: 68200, 7: 42200, 8: 107400, 9: 100700, 10: 86900, 11: 30100, 12: 33000 };
/** The finest zoom an area is prepared to, and the most one job may take. */
export const AREA_MAX_ZOOM = 12, MOST_BYTES = 20e9;
/** Our own tiles of the whole Earth, zooms 6 down to 2. */
const OWN_TILES = [6, 5, 4, 3, 2].reduce((n, z) => n + 4 ** z, 0);

type Region = { west: number; south: number; east: number; north: number };
export interface PrepareRequest { kind: 'world' | 'area'; area?: Region; zmax?: number }
export interface PrepareJob {
  kind: 'world' | 'area'; area?: Region; zmax?: number;
  /** Downloading; making our own zooms (the whole Earth's); over (done, stopped). */
  phase: 'download' | 'overview' | 'over';
  done: number; total: number; failed: number; bytes: number;
  made: number; toMake: number; stopped: boolean; started: number; ended?: number;
}
export interface PrepareStatus {
  job: PrepareJob | null;
  /** Our own zooms made from the whole Earth's zoom 7: ready to be drawn. */
  overview: boolean;
  /** The whole Earth's zoom 7: how many tiles kept, of how many. */
  kept: number; total: number;
  /** Free space where the tiles are kept (bytes; null when not known). */
  free: number | null;
}
export interface ZoomEstimate { z: number; tiles: number; kept: number; bytes: number }

// ---- Terrarium PNGs ----

/** Heights (metres) from a Terrain Tile (8-bit RGB or RGBA PNG, "terrarium": red × 256 + green + blue / 256 − 32,768); null if it is not one. */
export function decodeTerrarium(png: Buffer): Float32Array | null {
  try {
    if (png.length < 8 || png.readUInt32BE(0) !== 0x89504e47) return null;
    let pos = 8, w = 0, h = 0, type = -1, depth = 0, interlace = 0;
    const idat: Buffer[] = [];
    while (pos + 8 <= png.length) {
      const len = png.readUInt32BE(pos), kind = png.toString('latin1', pos + 4, pos + 8), data = png.subarray(pos + 8, pos + 8 + len);
      if (kind === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; interlace = data[12]; }
      else if (kind === 'IDAT') idat.push(data);
      else if (kind === 'IEND') break;
      pos += 12 + len;
    }
    if (w !== TILE || h !== TILE || depth !== 8 || interlace !== 0 || (type !== 2 && type !== 6)) return null;
    const bpp = type === 6 ? 4 : 3, stride = w * bpp, raw = inflateSync(Buffer.concat(idat)), px = Buffer.alloc(h * stride);
    for (let y = 0; y < h; y++) {
      const f = raw[y * (stride + 1)], s = y * (stride + 1) + 1, o = y * stride;
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? px[o + i - bpp] : 0, b = y ? px[o - stride + i] : 0, c = i >= bpp && y ? px[o - stride + i - bpp] : 0;
        let v = raw[s + i];
        if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
        else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        px[o + i] = v & 255;
      }
    }
    const out = new Float32Array(w * h);
    for (let k = 0; k < out.length; k++) out[k] = px[k * bpp] * 256 + px[k * bpp + 1] + px[k * bpp + 2] / 256 - 32768;
    return out;
  } catch { return null; }
}

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b: Buffer) => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (kind: string, data: Buffer) => {
  const head = Buffer.alloc(8), tail = Buffer.alloc(4), body = Buffer.concat([Buffer.from(kind, 'latin1'), data]);
  head.writeUInt32BE(data.length, 0); head.write(kind, 4, 'latin1'); tail.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([head, data, tail]);
};

/**
 * A Terrain Tile (RGB PNG, "terrarium") of heights in metres: to a 256th of a metre, as the tiles have them, or
 * rounded to whole metres (`whole`), which packs our own overview to two thirds of the size (D358).
 */
export function encodeTerrarium(h: Float32Array, whole = false): Buffer {
  const stride = TILE * 3, raw = Buffer.alloc(TILE * (stride + 1)), px = Buffer.alloc(stride), prev = Buffer.alloc(stride), cand = Buffer.alloc(stride);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const v = whole ? Math.round(h[y * TILE + x]) : h[y * TILE + x];
      const u = Math.max(0, Math.min(65535.996, v + 32768)), m = Math.floor(u);
      px[x * 3] = m >> 8; px[x * 3 + 1] = m & 255; px[x * 3 + 2] = Math.min(255, Math.round((u - m) * 256));
    }
    // Each row by whichever of the five filters leaves the smallest differences (the usual rule): packs best.
    const o = y * (stride + 1);
    let least = Infinity;
    for (let f = 0; f < 5; f++) {
      let sum = 0;
      for (let i = 0; i < stride; i++) {
        const a = i >= 3 ? px[i - 3] : 0, b = y ? prev[i] : 0, c = i >= 3 && y ? prev[i - 3] : 0;
        let q = 0;
        if (f === 1) q = a; else if (f === 2) q = b; else if (f === 3) q = (a + b) >> 1;
        else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); q = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        const d = (px[i] - q) & 255;
        cand[i] = d; sum += d < 128 ? d : 256 - d;
      }
      if (sum < least) { least = sum; raw[o] = f; cand.copy(raw, o + 1); }
    }
    px.copy(prev);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(TILE, 0); ihdr.writeUInt32BE(TILE, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// ---- Our own coarser zooms ----

/** (D355) The Caspian Sea, where the finer zooms have its surface (−29 m) in patches over its floor. */
const flatWater = (h: number) => h >= -30 && h <= -27.5;
const CASPIAN = { west: 46.5, east: 55, south: 36.4, north: 47.3 };

/**
 * A tile one zoom coarser from its four (north-west, north-east, south-west, south-east; null where one could not be
 * had): each pixel the mean of the four under it. In the Caspian Sea a pixel of its surface is left out where others
 * have its floor (D355: the patches would show as squares). Null when none of the four was had.
 */
export function averageDown(kids: Array<Float32Array | null>, z: number, x: number, y: number): Float32Array | null {
  if (!kids.some(Boolean)) return null;
  const out = new Float32Array(TILE * TILE);
  const [w, n] = tileLonLat(x, y, z), [e, s] = tileLonLat(x + 1, y + 1, z);
  const caspian = e > CASPIAN.west && w < CASPIAN.east && n > CASPIAN.south && s < CASPIAN.north;
  for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
    const kid = kids[(j >= TILE / 2 ? 2 : 0) + (i >= TILE / 2 ? 1 : 0)];
    if (!kid) { out[j * TILE + i] = NaN; continue; }
    const ci = (2 * i) % TILE, cj = (2 * j) % TILE;
    const v = [kid[cj * TILE + ci], kid[cj * TILE + ci + 1], kid[(cj + 1) * TILE + ci], kid[(cj + 1) * TILE + ci + 1]];
    let sum = 0, k = 0;
    if (caspian) {
      const lon = w + ((i + 0.5) / TILE) * (e - w), lat = tileLonLat(x, y + (j + 0.5) / TILE, z)[1];
      if (lon >= CASPIAN.west && lon <= CASPIAN.east && lat >= CASPIAN.south && lat <= CASPIAN.north && !v.every(flatWater)) {
        for (const h of v) if (!flatWater(h)) { sum += h; k++; }
        out[j * TILE + i] = sum / k;
        continue;
      }
    }
    out[j * TILE + i] = (v[0] + v[1] + v[2] + v[3]) / 4;
  }
  // (Where one of the four was missing: its neighbours' heights, so no hole is drawn.)
  if (kids.some((kid) => !kid)) {
    let some = 0;
    for (let k = 0; k < out.length; k++) if (out[k] === out[k]) { some = out[k]; break; }
    for (let k = 0; k < out.length; k++) if (out[k] !== out[k]) out[k] = some;
  }
  return out;
}

// ---- The jobs ----

/** The tiles of a region at a zoom: columns (running on past the last, round the planet) and rows. */
export function tilesOf(r: Region, z: number): { x0: number; x1: number; y0: number; y1: number; count: number } {
  const n = 2 ** z;
  const [ax, ay] = tileXY(r.west, Math.min(85.05, r.north), z), [bx, by] = tileXY(r.east, Math.max(-85.05, r.south), z);
  const x0 = Math.floor(ax), x1 = Math.min(x0 + n - 1, Math.floor(bx - 1e-9)), y0 = Math.max(0, Math.floor(ay)), y1 = Math.min(n - 1, Math.floor(by - 1e-9));
  return { x0, x1, y0, y1, count: Math.max(0, x1 - x0 + 1) * Math.max(0, y1 - y0 + 1) };
}

export class TerrainPreparer {
  private job: PrepareJob | null = null;
  private keptCount: { at: number; n: number } | null = null;
  private readonly ownDir: string;
  private readonly tileDir: string;
  private readonly tile: (z: number, x: number, y: number) => Promise<Buffer | null>;
  private readonly source: string;

  constructor(tileDir: string, tile: (z: number, x: number, y: number) => Promise<Buffer | null>, source: string) {
    this.tileDir = tileDir; this.tile = tile; this.source = source;
    this.ownDir = join(tileDir, 'own');
  }

  private file(z: number, x: number, y: number) { return join(this.tileDir, String(z), String(x), `${y}.png`); }
  private ownFile(z: number, x: number, y: number) { return join(this.ownDir, String(z), String(x), `${y}.png`); }
  private get marker() { return join(this.ownDir, 'overview.json'); }

  /** Whether our own coarser zooms are made (the whole Earth's). */
  get overview(): boolean { return existsSync(this.marker); }

  /** One of our own coarser zooms' tiles (zooms 2 to 6), once made; null otherwise. */
  ownTile(z: number, x: number, y: number): Buffer | null {
    const f = this.ownFile(z, x, y);
    return existsSync(f) ? readFileSync(f) : null;
  }

  /** How many of the whole Earth's zoom-7 tiles are kept (counted again at most every few seconds). */
  private kept(): number {
    if (this.keptCount && Date.now() - this.keptCount.at < 3000) return this.keptCount.n;
    let n = 0;
    const dir = join(this.tileDir, String(OVERVIEW_ZOOM));
    if (existsSync(dir)) for (const x of readdirSync(dir)) { try { n += readdirSync(join(dir, x)).filter((f) => f.endsWith('.png')).length; } catch { /* not a folder */ } }
    this.keptCount = { at: Date.now(), n };
    return n;
  }

  private free(): number | null {
    try { mkdirSync(this.tileDir, { recursive: true }); const s = statfsSync(this.tileDir); return Number(s.bavail) * Number(s.bsize); } catch { return null; }
  }

  status(): PrepareStatus {
    return { job: this.job, overview: this.overview, kept: this.kept(), total: 4 ** OVERVIEW_ZOOM, free: this.free() };
  }

  /**
   * What preparing an area to each zoom would take: its tiles at each zoom from 7 to `zmax`, how many are kept, and
   * about how many bytes the rest are (the mean of a few of its tiles, asked of their home without fetching them).
   */
  async estimate(area: Region, zmax = AREA_MAX_ZOOM): Promise<{ zooms: ZoomEstimate[]; free: number | null }> {
    const zooms: ZoomEstimate[] = [];
    for (let z = OVERVIEW_ZOOM; z <= zmax; z++) {
      const t = tilesOf(area, z), n = 2 ** z;
      // (Counted where that is quick; a larger area is far beyond what may be prepared anyway.)
      let kept = 0;
      if (t.count <= 300_000) for (let y = t.y0; y <= t.y1; y++) for (let x = t.x0; x <= t.x1; x++) if (existsSync(this.file(z, ((x % n) + n) % n, y))) kept++;
      zooms.push({ z, tiles: t.count, kept, bytes: (t.count - kept) * (await this.meanBytes(area, z)) });
    }
    return { zooms, free: this.free() };
  }

  /** The mean size of an area's tiles at a zoom: of up to 12 spread over it, asked of their home; else the measured mean. */
  private async meanBytes(area: Region, z: number): Promise<number> {
    if (this.source === 'none') return MEAN_BYTES[z] ?? 60000;
    const t = tilesOf(area, z), n = 2 ** z, k = Math.min(4, t.x1 - t.x0 + 1), m = Math.min(3, t.y1 - t.y0 + 1), asks: Array<Promise<number | null>> = [];
    for (let j = 0; j < m; j++) for (let i = 0; i < k; i++) {
      const x = ((t.x0 + Math.floor(((i + 0.5) / k) * (t.x1 - t.x0 + 1))) % n + n) % n, y = t.y0 + Math.floor(((j + 0.5) / m) * (t.y1 - t.y0 + 1));
      asks.push(fetch(`${this.source}/${z}/${x}/${y}.png`, { method: 'HEAD', signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? Number(r.headers.get('content-length')) || null : null), () => null));
    }
    const sizes = (await Promise.all(asks)).filter((v): v is number => v !== null);
    return sizes.length ? sizes.reduce((a, b) => a + b, 0) / sizes.length : MEAN_BYTES[z] ?? 60000;
  }

  /** Starts a job (one at a time: refused while another runs). */
  start(req: PrepareRequest): PrepareJob {
    if (this.job && this.job.phase !== 'over') throw new Error('Heights are being prepared already.');
    if (req.kind === 'area') {
      const a = req.area, zmax = req.zmax ?? 0;
      if (!a || ![a.west, a.south, a.east, a.north].every(Number.isFinite) || a.east <= a.west || a.north <= a.south || a.east - a.west > 360 || !(zmax >= OVERVIEW_ZOOM && zmax <= AREA_MAX_ZOOM)) throw new Error('No such area.');
    } else if (req.kind !== 'world') throw new Error('No such job.');
    const job: PrepareJob = { kind: req.kind, ...(req.kind === 'area' ? { area: req.area, zmax: req.zmax } : {}), phase: 'download', done: 0, total: 0, failed: 0, bytes: 0, made: 0, toMake: req.kind === 'world' ? OWN_TILES : 0, stopped: false, started: Date.now() };
    this.job = job;
    void this.run(job).catch((e) => { console.error(e); }).finally(() => { job.phase = 'over'; job.ended = Date.now(); this.keptCount = null; });
    return job;
  }

  /** Stops the job running (what is in is kept). */
  stop(): void { if (this.job && this.job.phase !== 'over') this.job.stopped = true; }

  private async run(job: PrepareJob): Promise<void> {
    // The tiles, the coarser zooms first (each zoom is of use as soon as it is in).
    const lists: Array<{ z: number; x0: number; x1: number; y0: number; y1: number }> = [];
    if (job.kind === 'world') lists.push({ z: OVERVIEW_ZOOM, x0: 0, x1: 127, y0: 0, y1: 127 });
    else for (let z = OVERVIEW_ZOOM; z <= job.zmax!; z++) lists.push({ z, ...tilesOf(job.area!, z) });
    job.total = lists.reduce((n, l) => n + (l.x1 - l.x0 + 1) * (l.y1 - l.y0 + 1), 0);
    for (const l of lists) {
      const n = 2 ** l.z, w = l.x1 - l.x0 + 1, count = w * (l.y1 - l.y0 + 1);
      let next = 0;
      const one = async () => {
        while (!job.stopped && next < count) {
          const k = next++, x = (((l.x0 + (k % w)) % n) + n) % n, y = l.y0 + Math.floor(k / w);
          if (existsSync(this.file(l.z, x, y))) { job.done++; continue; }
          const png = await this.tile(l.z, x, y);
          if (png) job.bytes += png.length; else job.failed++;
          job.done++;
        }
      };
      await Promise.all(Array.from({ length: 8 }, one));
      if (job.stopped) return;
    }
    if (job.kind === 'world') {
      job.phase = 'overview';
      await this.makeOverview(job);
      if (!job.stopped && job.failed === 0) writeFileSync(this.marker, JSON.stringify({ made: new Date().toISOString(), from: OVERVIEW_ZOOM }));
    }
  }

  private write(z: number, x: number, y: number, h: Float32Array): void {
    const f = this.ownFile(z, x, y);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(`${f}.part`, encodeTerrarium(h, true));
    renameSync(`${f}.part`, f);
  }

  /**
   * Our own zooms 6 to 2 from the whole Earth's zoom 7: a block of zoom-7 tiles under each zoom-3 tile at a time (256 of
   * them), averaged down zoom by zoom; then zoom 2 from zoom 3. A pause after each tile read, so the service answers
   * the map meanwhile.
   */
  private async makeOverview(job: PrepareJob): Promise<void> {
    const z3: Array<Float32Array | null> = new Array(64).fill(null);
    for (let by = 0; by < 8; by++) for (let bx = 0; bx < 8; bx++) {
      // Zoom 7 under this zoom-3 tile: 16 × 16.
      let level: Array<Float32Array | null> = [];
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
        if (job.stopped) return;
        const f = this.file(OVERVIEW_ZOOM, bx * 16 + i, by * 16 + j);
        level.push(existsSync(f) ? decodeTerrarium(readFileSync(f)) : null);
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
      for (let z = 6, size = 8; z >= 3; z--, size /= 2) {
        const up: Array<Float32Array | null> = [];
        for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
          const kid = (di: number, dj: number) => level[(2 * j + dj) * (2 * size) + 2 * i + di];
          const x = bx * size + i, y = by * size + j, h = averageDown([kid(0, 0), kid(1, 0), kid(0, 1), kid(1, 1)], z, x, y);
          if (h) this.write(z, x, y, h);
          up.push(h);
          job.made++;
          // (A tile at a time, so the service answers the map meanwhile.)
          await new Promise<void>((resolve) => setImmediate(resolve));
        }
        level = up;
      }
      z3[by * 8 + bx] = level[0];
    }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const h = averageDown([z3[2 * y * 8 + 2 * x], z3[2 * y * 8 + 2 * x + 1], z3[(2 * y + 1) * 8 + 2 * x], z3[(2 * y + 1) * 8 + 2 * x + 1]], 2, x, y);
      if (h) this.write(2, x, y, h);
      job.made++;
    }
  }
}
