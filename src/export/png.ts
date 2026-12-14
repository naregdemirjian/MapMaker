// Minimal, dependency-free PNG encoder (8-bit RGBA, straight alpha). Pure JavaScript + Node's zlib,
// so exports work identically on Windows, macOS and Linux with no native image library.
import { deflateSync } from 'node:zlib';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(buf: Uint8Array, start = 0, end = buf.length, crc = 0xffffffff): number {
  let c = crc;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return c >>> 0;
}

/** A PNG chunk: its length, type, data and checksum (D360: also a poster's, written as its pieces come). */
export function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, (crc32(out, 4, 8 + data.length) ^ 0xffffffff) >>> 0);
  return out;
}
/** The same, by the name the still writer knows it by (see still.ts). */
export const pngChunk = chunk;

/** Rows of RGBA pixels as a PNG stores them before compression: each row led by its filter ("Sub", excellent for the flat colour areas of maps). */
export function filterRows(width: number, rows: number, rgba: Uint8Array): Uint8Array {
  const stride = width * 4;
  const raw = new Uint8Array((stride + 1) * rows);
  for (let y = 0; y < rows; y++) {
    const o = y * (stride + 1);
    raw[o] = 1;
    const row = y * stride;
    for (let x = 0; x < stride; x++) raw[o + 1 + x] = (rgba[row + x] - (x >= 4 ? rgba[row + x - 4] : 0)) & 0xff;
  }
  return raw;
}

/** The header of an 8-bit RGBA picture. */
export function pngHeader(width: number, height: number): Uint8Array {
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width);
  dv.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  return ihdr;
}

export const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

/** Encode straight-alpha RGBA pixels (row-major, top row first) as a PNG file. */
export function encodePNG(width: number, height: number, rgba: Uint8Array, opts: { level?: number } = {}): Uint8Array {
  if (rgba.length !== width * height * 4) throw new Error(`Expected ${width * height * 4} bytes of RGBA, got ${rgba.length}`);
  const raw = filterRows(width, height, rgba);
  const ihdr = pngHeader(width, height);
  const srgb = new Uint8Array([0]); // perceptual rendering intent: tag the image as sRGB
  const idat = deflateSync(raw, { level: opts.level ?? 6 });
  const parts = [PNG_SIGNATURE, chunk('IHDR', ihdr), chunk('sRGB', srgb), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

/**
 * Tag a PNG file as sRGB if it carries no colour information (the files the browser encodes do
 * not): the sRGB chunk is put in straight after the header. Returns the file unchanged otherwise.
 */
export function tagSRGB(png: Uint8Array): Uint8Array {
  // Signature (8 bytes), then IHDR: length (4), type (4), 13 bytes, checksum (4).
  if (png.length < 33 + 12 || png[0] !== 137 || png[1] !== 80 || png[2] !== 78 || png[3] !== 71) throw new Error('Not a PNG file');
  const next = String.fromCharCode(png[37], png[38], png[39], png[40]);
  if (next === 'sRGB' || next === 'iCCP' || next === 'gAMA' || next === 'cHRM') return png;
  const tag = chunk('sRGB', new Uint8Array([0]));
  const out = new Uint8Array(png.length + tag.length);
  out.set(png.subarray(0, 33), 0);
  out.set(tag, 33);
  out.set(png.subarray(33), 33 + tag.length);
  return out;
}
