// (D645) Picture sequences for Premiere and Resolve: names that end in a number, the same count and size, see-through
// pixels truly see-through when the files are read back, and the plain note beside them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { startJob, writeFrame, finishJob } from '../src/export/writer.ts';

/** A small PNG reader (8-bit RGBA, all five row filters). */
function readPng(b: Uint8Array): { w: number; h: number; type: number; rgba: Uint8Array } {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const w = dv.getUint32(16), h = dv.getUint32(20), depth = b[24], type = b[25];
  const idat: Buffer[] = [];
  for (let o = 8; o < b.length;) { const n = dv.getUint32(o), t = String.fromCharCode(...b.subarray(o + 4, o + 8)); if (t === 'IDAT') idat.push(Buffer.from(b.subarray(o + 8, o + 8 + n))); o += 12 + n; }
  assert.equal(depth, 8);
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 4, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x], a = x >= 4 ? out[y * stride + x - 4] : 0, up = y ? out[(y - 1) * stride + x] : 0, c = x >= 4 && y ? out[(y - 1) * stride + x - 4] : 0;
      const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
      out[y * stride + x] = (v + (f === 0 ? 0 : f === 1 ? a : f === 2 ? up : f === 3 ? (a + up) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? up : c)) & 255;
    }
  }
  return { w, h, type, rgba: out };
}

test('a shot written as picture sequences: numbered names, every frame, see-through kept, a note for both programs', () => {
  const root = mkdtempSync(join(tmpdir(), 'seq-'));
  try {
    const W = 6, H = 4, frames = 5;
    const passes = [{ name: 'terrain', label: 'Terrain', blend: 'Normal' }, { name: 'labels', label: 'Labels', blend: 'Normal' }];
    const job = startJob(join(root, 'P.mapmaker'), { shotName: 'Voyage 1', width: W, height: H, fps: 24, frameStart: 0, frameEnd: frames - 1, passes, transparent: true, projectHead: 1, appVersion: 'test' });
    for (const p of passes) for (let f = 0; f < frames; f++) {
      const px = new Uint8Array(W * H * 4); // all see-through, except the first pixel: opaque red
      px.set([255, 0, 0, 255], 0); px.set([10, 200, 30, 128], 4);
      writeFrame(job, p.name, f, W, H, px);
    }
    finishJob(job);
    for (const p of passes) {
      const files = readdirSync(join(job.dir, p.name)).sort();
      assert.equal(files.length, frames);
      assert.deepEqual(files, Array.from({ length: frames }, (_, i) => `Voyage_1_${p.name}_${String(i).padStart(6, '0')}.png`));
      for (const f of files) assert.match(f, /^[^.]*_\d{6}\.png$/, 'ends in a number, one dot');
      const png = readPng(readFileSync(join(job.dir, p.name, files[2])));
      assert.deepEqual([png.w, png.h, png.type], [W, H, 6], 'size, and a colour type with an alpha channel');
      assert.deepEqual([...png.rgba.subarray(0, 4)], [255, 0, 0, 255]);
      assert.equal(png.rgba[4 + 3], 128, 'half see-through kept');
      for (let i = 2; i < W * H; i++) assert.equal(png.rgba[i * 4 + 3], 0, `pixel ${i} is truly see-through`);
    }
    const note = readFileSync(join(job.dir, 'READ ME - Premiere and Resolve.txt'), 'utf8');
    assert.match(note, /Voyage_1_terrain_000000\.png/);
    assert.match(note, /Voyage_1_terrain_000004\.png/);
    assert.match(note, /5 PNG pictures, 6 x 4 pixels, for 24 frames/);
    assert.match(note, /Image Sequence/);
    assert.match(note, /Alpha Mode > Straight/);
    assert.ok(existsSync(join(job.dir, 'COMPOSITING_GUIDE.txt')) && existsSync(join(job.dir, 'manifest.json')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
