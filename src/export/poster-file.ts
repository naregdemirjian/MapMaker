// (D360) A poster's file, written by the data service as its pieces come from the map engine: one band of pieces at a
// time (left to right, bands top to bottom), each band's rows compressed into the file at once, so neither side ever
// holds the whole picture (an A0 sheet at 300 dpi is 140 million pixels). A PNG (with its print size), or a PDF of
// exactly the paper's size with the picture filling it (the same compressed rows: PDF reads PNG's row filters).
import { createDeflate, type Deflate } from 'node:zlib';
import { openSync, writeSync, closeSync, rmSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chunk } from './png.ts';
import { exportRoot } from './writer.ts';

export type PosterFormat = 'png' | 'pdf';

export interface PosterSettings {
  /** The map's name (the file is named for it, with the paper and the print's sharpness). */
  name: string;
  /** Pixels across and down. */
  width: number;
  height: number;
  format: PosterFormat;
  /** Dots per inch, and the paper's name and size in millimetres (the PDF's page; the PNG's print size). */
  dpi: number;
  paper: string;
  paperMm: [number, number];
  /** Credit lines for the data drawn: in the file's own information, and in a text file beside it. */
  credits?: string[];
  appVersion?: string;
  /** Folder to write into (absolute path); empty or absent: the project's own exports folder. */
  exportDir?: string | null;
}

/** The most pixels a poster may have (an A0 sheet at 600 dpi is 560 million). */
export const POSTER_MOST_PIXELS = 600e6;

const safe = (s: string) => s.replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '') || 'map';
const fail = (message: string, status = 400) => Object.assign(new Error(message), { status });

/** A PDF string of any text (UTF-16, as hexadecimal). */
const pdfText = (s: string) => `<FEFF${[...s].map((c) => { const n = c.codePointAt(0)!; return n > 0xffff ? String.fromCharCode(0xd800 + ((n - 0x10000) >> 10), 0xdc00 + ((n - 0x10000) & 0x3ff)) : c; }).join('').split('').map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase()}>`;
/** Text as PNG's tEXt chunks keep it (Latin-1). */
const latin1 = (s: string) => Buffer.from(s.replace(/[^\x20-\x7e\xa0-\xff\n]/g, '?'), 'latin1');

export class PosterFile {
  readonly file: string;
  readonly creditsFile: string | null;
  readonly settings: PosterSettings;
  private fd: number;
  private written = 0;
  private z: Deflate;
  private ended: Promise<void>;
  private failure: Error | null = null;
  /** The band being filled: its top row, its height, how far across it is filled, its rows (filter byte, then RGB). */
  private top = 0;
  private bandH = 0;
  private across = 0;
  private band: Buffer | null = null;
  /** The last row of the band before (unfiltered), for the rows' filter. */
  private above: Buffer;
  /** Where things are in a PDF (byte offsets): its objects, and where the picture's stream starts. */
  private offsets: number[] = [];
  private streamAt = 0;
  private closed = false;

  constructor(projectDir: string, settings: PosterSettings) {
    const { width, height, format, dpi, paperMm } = settings;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width * height > POSTER_MOST_PIXELS) throw fail('A poster of that size cannot be made.');
    if (format !== 'png' && format !== 'pdf') throw fail('A poster is a PNG or a PDF file.');
    if (!(dpi > 0) || !(paperMm?.[0] > 0) || !(paperMm?.[1] > 0)) throw fail('Choose the paper and the print\'s sharpness.');
    this.settings = settings;
    const root = exportRoot(projectDir, settings.exportDir);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const base = `${safe(settings.name)}_${safe(settings.paper)}_${Math.round(dpi)}dpi_${stamp}`;
    let name = base;
    for (let n = 2; existsSync(join(root, `${name}.${format}`)); n++) name = `${base}_${n}`;
    this.file = join(root, `${name}.${format}`);
    const credits = settings.credits ?? [];
    this.creditsFile = credits.length ? join(root, `${name}_credits.txt`) : null;
    try {
      mkdirSync(root, { recursive: true });
      this.fd = openSync(this.file, 'w');
      if (this.creditsFile) writeFileSync(this.creditsFile, `${settings.name}: a poster made with Map Maker. The data drawn in it:\n\n${credits.map((c) => `- ${c}`).join('\n')}\n`, 'utf8');
    } catch (e) {
      throw fail(`Map Maker cannot write to ${root} (${(e as Error).message.split(':')[0]}). Choose another folder.`);
    }
    this.above = Buffer.alloc(width * 3);
    this.head();
    this.z = createDeflate({ level: 6, memLevel: 9 });
    this.z.on('data', (c: Buffer) => {
      if (this.closed) return;
      if (format === 'png') this.write(chunk('IDAT', c)); else this.write(c);
    });
    this.ended = new Promise<void>((resolve, reject) => {
      this.z.on('end', resolve);
      this.z.on('error', (e) => { this.failure = e; reject(e); });
    });
    this.ended.catch(() => undefined);
  }

  private write(bytes: Uint8Array | string): void {
    const b = typeof bytes === 'string' ? Buffer.from(bytes, 'latin1') : bytes;
    let off = 0;
    while (off < b.length) off += writeSync(this.fd, b, off, b.length - off);
    this.written += b.length;
  }

  /** The file's beginning: a PNG's header and information, or a PDF's page, up to where the picture's rows begin. */
  private head(): void {
    const { width, height, dpi, name, credits = [], appVersion } = this.settings;
    if (this.settings.format === 'png') {
      this.write(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
      const ihdr = Buffer.alloc(13);
      ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
      ihdr[8] = 8; ihdr[9] = 2; // 8 bits, RGB
      this.write(chunk('IHDR', ihdr));
      this.write(chunk('sRGB', new Uint8Array([0])));
      // Its print size: pixels to the metre.
      const phys = Buffer.alloc(9);
      const perMetre = Math.round(dpi / 0.0254);
      phys.writeUInt32BE(perMetre, 0); phys.writeUInt32BE(perMetre, 4); phys[8] = 1;
      this.write(chunk('pHYs', phys));
      const text = (key: string, value: string) => this.write(chunk('tEXt', Buffer.concat([Buffer.from(key, 'latin1'), Buffer.from([0]), latin1(value)])));
      text('Title', name);
      text('Software', `Map Maker${appVersion ? ` ${appVersion}` : ''}`);
      if (credits.length) text('Source', credits.join('\n'));
      return;
    }
    const [wMm, hMm] = this.settings.paperMm;
    const pt = (mm: number) => ((mm / 25.4) * 72).toFixed(2);
    this.write('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    const obj = (n: number, body: string) => { this.offsets[n] = this.written; this.write(`${n} 0 obj\n${body}\nendobj\n`); };
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(wMm)} ${pt(hMm)}] /Resources << /XObject << /Map 4 0 R >> >> /Contents 5 0 R >>`);
    this.offsets[4] = this.written;
    this.write(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns ${width} >> /Length 6 0 R >>\nstream\n`);
    this.streamAt = this.written;
  }

  /** How far the picture has come: rows written of all. */
  get rows(): number { return this.top; }

  /**
   * A piece of the picture: `w` × `h` pixels (RGBA, top row first) at (x, y). The pieces of a band come left to right,
   * all as tall as each other, the bands top to bottom; a band's rows go into the file once it is full.
   */
  async addPiece(x: number, y: number, w: number, h: number, rgba: Uint8Array): Promise<void> {
    if (this.closed) throw fail('This poster is no longer being made.', 409);
    if (this.failure) throw this.failure;
    const { width, height } = this.settings;
    if (!(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(w) && Number.isInteger(h)) || w < 1 || h < 1 || x + w > width || y + h > height) throw fail('A piece outside the poster.');
    if (rgba.length !== w * h * 4) throw fail(`Expected ${w * h * 4} bytes of a piece's pixels, got ${rgba.length}.`);
    if (y !== this.top || x !== this.across || (x > 0 && h !== this.bandH)) throw fail('The poster\'s pieces came out of order.', 409);
    if (x === 0) { this.bandH = h; this.band = Buffer.alloc(h * (1 + width * 3)); }
    const band = this.band!, stride = 1 + width * 3;
    // The pixels, as on white paper where they are not opaque.
    for (let r = 0; r < h; r++) {
      let o = r * stride + 1 + x * 3, i = r * w * 4;
      for (let c = 0; c < w; c++, i += 4, o += 3) {
        const a = rgba[i + 3];
        if (a === 255) { band[o] = rgba[i]; band[o + 1] = rgba[i + 1]; band[o + 2] = rgba[i + 2]; }
        else { const k = 255 - a; band[o] = (rgba[i] * a + 255 * k + 127) / 255; band[o + 1] = (rgba[i + 1] * a + 255 * k + 127) / 255; band[o + 2] = (rgba[i + 2] * a + 255 * k + 127) / 255; }
      }
    }
    this.across += w;
    if (this.across < width) return;
    // The band is full: each row filtered (Paeth, against the row above), then compressed into the file.
    const above = Buffer.alloc(width * 3), cur = Buffer.alloc(width * 3);
    for (let r = 0; r < h; r++) {
      const o = r * stride;
      band.copy(cur, 0, o + 1, o + stride);
      const up = r === 0 ? this.above : above;
      band[o] = 4;
      for (let k = 0; k < width * 3; k++) {
        const a = k >= 3 ? cur[k - 3] : 0, b = up[k], c = k >= 3 ? up[k - 3] : 0;
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        band[o + 1 + k] = (cur[k] - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 0xff;
      }
      cur.copy(above);
    }
    above.copy(this.above);
    this.band = null;
    this.top += h;
    this.across = 0;
    await new Promise<void>((resolve, reject) => this.z.write(band, (e) => (e ? reject(e) : resolve())));
  }

  /** The file finished once every row is in: its size in bytes. */
  async finish(): Promise<{ file: string; bytes: number; credits: string | null }> {
    if (this.closed) throw fail('This poster is no longer being made.', 409);
    if (this.top !== this.settings.height) throw fail(`The poster is not complete (${this.top} of ${this.settings.height} rows).`, 409);
    this.z.end();
    await this.ended;
    if (this.settings.format === 'png') this.write(chunk('IEND', new Uint8Array(0)));
    else {
      const length = this.written - this.streamAt;
      this.write('\nendstream\nendobj\n');
      const { name, credits = [], appVersion, paperMm } = this.settings;
      const pt = (mm: number) => ((mm / 25.4) * 72).toFixed(2);
      const obj = (n: number, body: string) => { this.offsets[n] = this.written; this.write(`${n} 0 obj\n${body}\nendobj\n`); };
      const draw = `q ${pt(paperMm[0])} 0 0 ${pt(paperMm[1])} 0 0 cm /Map Do Q`;
      obj(5, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
      obj(6, String(length));
      obj(7, `<< /Title ${pdfText(name)} /Creator ${pdfText(`Map Maker${appVersion ? ` ${appVersion}` : ''}`)} /Producer ${pdfText('Map Maker')}${credits.length ? ` /Subject ${pdfText(credits.join('\n'))}` : ''} >>`);
      const xref = this.written;
      this.write(`xref\n0 8\n0000000000 65535 f\r\n${this.offsets.slice(1, 8).map((o) => `${String(o).padStart(10, '0')} 00000 n\r\n`).join('')}`);
      this.write(`trailer\n<< /Size 8 /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    }
    this.closed = true;
    closeSync(this.fd);
    return { file: this.file, bytes: this.written, credits: this.creditsFile };
  }

  /** Stopped: the unfinished file taken away. */
  cancel(): void {
    if (this.closed) return;
    this.closed = true;
    this.z.destroy();
    try { closeSync(this.fd); } catch { /* closed */ }
    rmSync(this.file, { force: true });
    if (this.creditsFile) rmSync(this.creditsFile, { force: true });
  }
}
