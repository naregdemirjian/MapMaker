// Stills: one picture of a shot at poster size, written by the data service as it arrives. A poster
// is far too big to hold in memory at once, so the map engine draws it in strips from the top and
// sends each strip's rows here; they are compressed straight into the file as they come. The file is
// an ordinary PNG, tagged with its print resolution and the credits for the data drawn in it.
import { openSync, writeSync, closeSync, existsSync, mkdirSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { join } from 'node:path';
import { createDeflate, type Deflate } from 'node:zlib';
import { pngChunk, pngHeader, filterRows, PNG_SIGNATURE } from './png.ts';

export interface StillSettings {
  name: string;
  width: number;
  height: number;
  /** The print resolution written into the file (pixels per inch). */
  dpi: number;
  /** The moment of history shown, in words. */
  at?: string;
  credits?: string[];
  appVersion?: string;
  projectHead?: number;
}

export interface StillJob {
  id: string;
  file: string;
  settings: StillSettings;
  rows: number;
  fd: number;
  deflate: Deflate;
  failed: Error | null;
}

const safe = (s: string) => s.replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '') || 'still';
/** Text a PNG text chunk can hold (Latin-1); anything else becomes a question mark. */
const latin1 = (s: string): Uint8Array => Uint8Array.from(s, (c) => { const n = c.charCodeAt(0); return n < 256 ? n : 63; });
function textChunk(key: string, value: string): Uint8Array {
  const k = latin1(key), v = latin1(value), data = new Uint8Array(k.length + 1 + v.length);
  data.set(k, 0); data.set(v, k.length + 1);
  return pngChunk('tEXt', data);
}

export function startStill(projectDir: string, settings: StillSettings): StillJob {
  const { width, height } = settings;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 65535 || height > 65535) throw new Error(`A still cannot be ${width} x ${height}`);
  const dir = join(projectDir, 'exports', 'stills');
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  let id = `${safe(settings.name)}_${width}x${height}_${stamp}`;
  for (let n = 2; existsSync(join(dir, `${id}.png`)); n++) id = `${safe(settings.name)}_${width}x${height}_${stamp}_${n}`;
  const file = join(dir, `${id}.png`);
  const fd = openSync(file, 'w');
  const ppm = Math.round(Math.max(1, settings.dpi) / 0.0254);
  const phys = new Uint8Array(9);
  const dv = new DataView(phys.buffer);
  dv.setUint32(0, ppm); dv.setUint32(4, ppm); phys[8] = 1; // pixels per metre
  writeSync(fd, PNG_SIGNATURE);
  writeSync(fd, pngChunk('IHDR', pngHeader(width, height)));
  writeSync(fd, pngChunk('sRGB', new Uint8Array([0])));
  writeSync(fd, pngChunk('pHYs', phys));
  writeSync(fd, textChunk('Title', settings.name));
  writeSync(fd, textChunk('Software', `Map Maker ${settings.appVersion ?? ''}`.trim()));
  if (settings.at) writeSync(fd, textChunk('Comment', `History shown: ${settings.at}`));
  if (settings.credits?.length) writeSync(fd, textChunk('Source', settings.credits.join('; ')));
  const deflate = createDeflate({ level: 6 });
  const job: StillJob = { id, file, settings, rows: 0, fd, deflate, failed: null };
  // Compressed data is written as it comes, each piece as a chunk of the picture's data.
  deflate.on('data', (c: Buffer) => { try { writeSync(fd, pngChunk('IDAT', c)); } catch (e) { job.failed = e as Error; } });
  deflate.on('error', (e) => { job.failed = e; });
  return job;
}

/** The next rows of the picture, top first. Rows must arrive in order. */
export async function writeStillRows(job: StillJob, y: number, rows: number, width: number, rgba: Uint8Array): Promise<{ rows: number }> {
  if (job.failed) throw job.failed;
  if (width !== job.settings.width) throw new Error(`Rows are ${width} wide but the still is ${job.settings.width}`);
  if (y !== job.rows) throw new Error(`Expected row ${job.rows}, got ${y}`);
  if (rows < 1 || y + rows > job.settings.height) throw new Error(`Rows ${y}-${y + rows} are outside the still`);
  if (rgba.length !== width * rows * 4) throw new Error(`Got ${rgba.length} bytes for ${rows} rows`);
  const raw = filterRows(width, rows, rgba);
  await new Promise<void>((resolve, reject) => job.deflate.write(raw, (e) => (e ? reject(e) : resolve())));
  job.rows += rows;
  return { rows: job.rows };
}

export async function finishStill(job: StillJob): Promise<{ file: string; bytes: number; width: number; height: number; dpi: number }> {
  if (job.rows !== job.settings.height) throw new Error(`The still has ${job.rows} of ${job.settings.height} rows`);
  const ended = once(job.deflate, 'end');
  job.deflate.end();
  await ended;
  if (job.failed) throw job.failed;
  writeSync(job.fd, pngChunk('IEND', new Uint8Array(0)));
  closeSync(job.fd);
  const s = job.settings;
  if (s.credits?.length) {
    writeFileSync(job.file.replace(/\.png$/, '_credits.txt'), [`${s.name}`, `${s.width} x ${s.height} pixels at ${s.dpi} pixels per inch`, '', 'Map data (credit it where the licence asks for it):', ...s.credits.map((c) => `  ${c}`), ''].join('\r\n'));
  }
  return { file: job.file, bytes: statSync(job.file).size, width: s.width, height: s.height, dpi: s.dpi };
}

/** Gives up on a still: the half-written file is removed. */
export function abortStill(job: StillJob): void {
  job.deflate.destroy();
  try { closeSync(job.fd); } catch { /* already closed */ }
  rmSync(job.file, { force: true });
}
