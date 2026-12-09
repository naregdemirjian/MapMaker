// (D360) Posters: a paper's pixels, the pieces a sheet is drawn in, the view as framed all on the sheet, and the file
// written by the data service as the pieces come (a PNG with its print size, a PDF of exactly the paper's size; the
// pixels back as sent, on white paper where not opaque); pieces out of order refused; a stopped poster leaves nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Server } from 'node:http';
import { mkdtempSync, existsSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { createAppServer } from '../src/server/http.ts';
import { PAPERS, posterPixels, piecesOf, posterCamera, lookPxOf, sheetMm } from '../src/presentation/poster.ts';
import { makeView, screenToLonLat, type Camera } from '../src/render-engine/camera.ts';

const listen = (s: Server) => new Promise<number>((resolve) => s.listen(0, '127.0.0.1', () => resolve((s.address() as { port: number }).port)));
const close = (s: Server) => new Promise<void>((resolve) => s.close(() => resolve()));
const paper = (id: string) => PAPERS.find((p) => p.id === id)!;

test('a paper\'s pixels: A0 at 300 dots an inch is 9,933 × 14,043, lying across the other way round; A4 at 150 is 1,240 × 1,754', () => {
  assert.deepEqual(posterPixels(paper('a0'), false, 300), [9933, 14043]);
  assert.deepEqual(posterPixels(paper('a0'), true, 300), [14043, 9933]);
  assert.deepEqual(posterPixels(paper('a4'), false, 150), [1240, 1754]);
  assert.deepEqual(sheetMm(paper('letter'), true), [279.4, 215.9]);
  assert.deepEqual(posterPixels(paper('24x36'), false, 150), [3600, 5400]);
});

test('the pieces: every pixel once, band by band from the top, each band left to right, none larger than asked', () => {
  for (const [w, h, size] of [[9933, 14043, 2048], [1240, 1754, 700], [100, 50, 2048], [4097, 4096, 2048]]) {
    const pieces = piecesOf(w, h, size);
    const seen = new Uint8Array(w * h);
    let top = 0, across = 0;
    for (const [x, y, pw, ph] of pieces) {
      assert.ok(pw <= size && ph <= size && pw > 0 && ph > 0);
      if (x === 0) { top = y; across = 0; }
      assert.equal(y, top); assert.equal(x, across);
      across += pw;
      for (let r = y; r < y + ph; r++) for (let c = x; c < x + pw; c++) seen[r * w + c]++;
    }
    assert.ok(seen.every((n) => n === 1), `${w} × ${h}`);
  }
});

test('the view as framed is all on the sheet: a sheet wider than the screen shows more on either side, a taller one more above and below; a globe likewise', () => {
  const screen: [number, number] = [1916, 1118];
  const corners = (cam: Camera, w: number, h: number) => { const v = makeView(cam, w, h); return [screenToLonLat(v, 0, h / 2)!, screenToLonLat(v, w, h / 2)!, screenToLonLat(v, w / 2, 0)!, screenToLonLat(v, w / 2, h)!]; };
  const cam: Camera = { lon: 10, lat: 46, zoom: 3, rotation: 0, projection: 'equirectangular' };
  const [sw, se, sn, ss] = corners(cam, ...screen);
  for (const [w, h] of [[14043, 9933], [9933, 14043], [6000, 1000]] as Array<[number, number]>) {
    const pc = posterCamera(cam, screen, [w, h]);
    const [pw, pe, pn, ps] = corners(pc, w, h);
    assert.ok(pw[0] <= sw[0] + 1e-6 && pe[0] >= se[0] - 1e-6 && pn[1] >= sn[1] - 1e-6 && ps[1] <= ss[1] + 1e-6, `${w} × ${h}`);
    // (and no more than needed: one side just as on the screen)
    assert.ok(Math.abs(pe[0] - se[0]) < 0.01 || Math.abs(pn[1] - sn[1]) < 0.01, `${w} × ${h}: fits one way`);
  }
  // The camera's held meridian (the working view's, while moved) is never a poster's.
  assert.equal(posterCamera({ ...cam, meridian: 3 }, screen, [100, 100]).meridian, undefined);
  const globe: Camera = { lon: 10, lat: 46, zoom: 0, rotation: 0, projection: 'globe' };
  for (const [w, h] of [[9933, 14043], [14043, 9933]] as Array<[number, number]>) {
    const g = posterCamera(globe, screen, [w, h]), r = (c: Camera, a: number, b: number) => makeView(c, a, b).projection.scale();
    // The globe's size to the sheet's as to the screen's, at most (all of the screen's view on it).
    assert.ok(r(g, w, h) / Math.min(w, h) <= r(globe, ...screen) / Math.min(...screen) + 1e-9 || r(g, w, h) <= Math.min(w / screen[0], h / screen[1]) * r(globe, ...screen) + 1e-6);
    assert.ok(Math.abs(r(g, w, h) - Math.min(w / screen[0], h / screen[1]) * r(globe, ...screen)) < 1e-6 * r(g, w, h));
  }
  // A sheet's pixels to the screen's: its scale over the screen's, never below one.
  assert.equal(lookPxOf(screen, [9933, 14043]), 9933 / 1916);
  assert.equal(lookPxOf(screen, [1240, 1754]), 1);
});

test('the poster\'s file: written as the pieces come, a PNG with its print size and a PDF of the paper\'s size, the pixels as sent; out of order refused; stopped, nothing left', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-poster-'));
  const { server, registry } = createAppServer({ projectsDir: join(dir, 'projects'), staticDir: dir, appVersion: 'test' });
  const port = await listen(server);
  const base = `http://127.0.0.1:${port}/api`;
  try {
    const project = await (await fetch(`${base}/projects`, { method: 'POST', body: JSON.stringify({ name: 'Posters' }), headers: { 'content-type': 'application/json' } })).json() as { id: string };
    const api = (path: string, method = 'GET', body?: unknown) => fetch(`${base}/projects/${encodeURIComponent(project.id)}/posters${path}`, { method, body: body instanceof Uint8Array ? (body as unknown as BodyInit) : body ? JSON.stringify(body) : undefined, headers: body instanceof Uint8Array ? { 'content-type': 'application/octet-stream' } : body ? { 'content-type': 'application/json' } : undefined });
    const [W, H] = [301, 157];
    // A picture of gradients, its left part half see-through (on white paper: lighter).
    const px = (x: number, y: number) => [(x * 7 + y) & 255, (y * 3) & 255, (x ^ y) & 255, x < 40 ? 128 : 255];
    const expected = (x: number, y: number) => { const [r, g, b, a] = px(x, y); return [r, g, b].map((c) => (a === 255 ? c : Math.floor((c * a + 255 * (255 - a) + 127) / 255))); };
    const pieceOf = (x: number, y: number, w: number, h: number) => { const out = new Uint8Array(w * h * 4); for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) out.set(px(x + c, y + r), (r * w + c) * 4); return out; };
    for (const format of ['png', 'pdf'] as const) {
      const start = await (await api('', 'POST', { name: 'The Alps', width: W, height: H, format, dpi: 300, paper: 'A4', paperMm: [210, 297], credits: ['Natural Earth: public domain', 'Copernicus DEM: © DLR e.V.'] })).json() as { jobId: string; file: string };
      assert.ok(start.file.endsWith(`.${format}`) && start.file.includes('The_Alps_A4_300dpi'), start.file);
      const pieces = piecesOf(W, H, 100);
      // Out of order: refused, and the poster stopped (its file taken away).
      if (format === 'pdf') {
        const [x, y, w, h] = pieces[1];
        assert.equal((await api(`/${start.jobId}/pieces?x=${x}&y=${y}&w=${w}&h=${h}`, 'POST', pieceOf(x, y, w, h))).status, 409);
        assert.ok(!existsSync(start.file));
        const again = await (await api('', 'POST', { name: 'The Alps', width: W, height: H, format, dpi: 300, paper: 'A4', paperMm: [210, 297] })).json() as { jobId: string; file: string };
        Object.assign(start, again);
      }
      for (const [x, y, w, h] of pieces) {
        const r = await api(`/${start.jobId}/pieces?x=${x}&y=${y}&w=${w}&h=${h}`, 'POST', pieceOf(x, y, w, h));
        assert.equal(r.status, 200, await r.text());
      }
      const fin = await (await api(`/${start.jobId}/finish`, 'POST')).json() as { file: string; bytes: number; credits: string | null };
      const bytes = readFileSync(fin.file);
      assert.equal(bytes.length, fin.bytes);
      let rows: Buffer;
      if (format === 'png') {
        // Its chunks: the header (RGB), sRGB, its print size, its texts, the pictures' data, the end.
        const chunks: Array<{ type: string; data: Buffer }> = [];
        for (let at = 8; at < bytes.length;) { const n = bytes.readUInt32BE(at), type = bytes.toString('latin1', at + 4, at + 8); chunks.push({ type, data: bytes.subarray(at + 8, at + 8 + n) }); at += 12 + n; }
        const ihdr = chunks[0].data;
        assert.deepEqual([chunks[0].type, ihdr.readUInt32BE(0), ihdr.readUInt32BE(4), ihdr[8], ihdr[9]], ['IHDR', W, H, 8, 2]);
        const phys = chunks.find((c) => c.type === 'pHYs')!.data;
        assert.equal(phys.readUInt32BE(0), Math.round(300 / 0.0254));
        assert.ok(chunks.some((c) => c.type === 'tEXt' && c.data.toString('latin1').startsWith('Source\0Natural Earth')));
        assert.equal(chunks[chunks.length - 1].type, 'IEND');
        rows = inflateSync(Buffer.concat(chunks.filter((c) => c.type === 'IDAT').map((c) => c.data)));
        assert.ok(fin.credits && readFileSync(fin.credits, 'utf8').includes('Copernicus DEM: © DLR e.V.'));
      } else {
        const text = bytes.toString('latin1');
        assert.ok(text.startsWith('%PDF-1.4') && text.trimEnd().endsWith('%%EOF'));
        assert.ok(text.includes('/MediaBox [0 0 595.28 841.89]'), 'the page: A4 in points');
        // The cross-reference table points at each object.
        const xref = Number(/startxref\n(\d+)/.exec(text)![1]);
        const offsets = text.slice(xref).split('\n').slice(3, 10).map((l) => Number(l.slice(0, 10)));
        offsets.forEach((o, k) => assert.ok(text.startsWith(`${k + 1} 0 obj`, o), `object ${k + 1}`));
        const length = Number(/6 0 obj\n(\d+)/.exec(text)![1]);
        const at = text.indexOf('stream\n', text.indexOf('4 0 obj')) + 7;
        rows = inflateSync(bytes.subarray(at, at + length));
      }
      // Each row's filter undone (Paeth): the pixels as sent.
      const stride = 1 + W * 3, out = Buffer.alloc(W * 3 * H);
      for (let y = 0; y < H; y++) {
        assert.equal(rows[y * stride], 4);
        for (let k = 0; k < W * 3; k++) {
          const a = k >= 3 ? out[y * W * 3 + k - 3] : 0, b = y ? out[(y - 1) * W * 3 + k] : 0, c = y && k >= 3 ? out[(y - 1) * W * 3 + k - 3] : 0;
          const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          out[y * W * 3 + k] = (rows[y * stride + 1 + k] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
        }
      }
      for (const [x, y] of [[0, 0], [39, 10], [40, 10], [300, 156], [150, 99], [150, 100]]) assert.deepEqual([...out.subarray((y * W + x) * 3, (y * W + x) * 3 + 3)], expected(x, y), `${format} at ${x}, ${y}`);
    }
    // Stopped: its file taken away; finished before its last row: refused.
    const s = await (await api('', 'POST', { name: 'Stopped', width: W, height: H, format: 'png', dpi: 150, paper: 'A4', paperMm: [210, 297] })).json() as { jobId: string; file: string };
    assert.ok(existsSync(s.file));
    assert.equal((await api(`/${s.jobId}/finish`, 'POST')).status, 409);
    assert.ok(!existsSync(s.file));
    const s2 = await (await api('', 'POST', { name: 'Stopped', width: W, height: H, format: 'png', dpi: 150, paper: 'A4', paperMm: [210, 297] })).json() as { jobId: string; file: string };
    assert.equal((await api(`/${s2.jobId}`, 'DELETE')).status, 200);
    assert.ok(!existsSync(s2.file) && !readdirSync(join(s2.file, '..')).some((f) => f.startsWith('Stopped')));
    // Sizes that cannot be made.
    for (const bad of [{ width: 5, height: 5 }, { width: 30000, height: 30000 }, { width: 100, height: 100, format: 'gif' }]) assert.equal((await api('', 'POST', { name: 'x', format: 'png', dpi: 150, paper: 'A4', paperMm: [210, 297], ...bad })).status, 400, JSON.stringify(bad));
  } finally {
    registry.closeAll();
    await close(server);
    rmSync(dir, { recursive: true, force: true });
  }
});
