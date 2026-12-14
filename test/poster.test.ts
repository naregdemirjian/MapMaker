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
import { mostDpi, clampDpi, dpiForAcross, PAPERS, posterPixels, piecesOf, posterCamera, lookPxOf, sheetMm, alignedPieces, bandRows, requestPixels, widthFor, clampWidth, pixelHeight, packTiles, zoomLevels, PIECE } from '../src/presentation/poster.ts';
import { POSTER_MOST_PIXELS, POSTER_MOST_SIDE } from '../src/export/poster-size.ts';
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

test('(D375) a size in pixels: the screen\'s shape, 1,000 pixels across at least, never past 10,000 million pixels or 400,000 a side', () => {
  const screen: [number, number] = [1916, 1118];
  const w = widthFor(1000, screen), h = pixelHeight(w, screen);
  assert.ok(Math.abs(w * h - 1e9) < 0.002e9 && Math.abs(w / h - 1916 / 1118) < 1e-3, `${w} × ${h}`);
  assert.deepEqual(requestPixels({ paper: paper('a4'), landscape: false, dpi: 150, pixels: 4000, screen }), [4000, Math.round((4000 * 1118) / 1916)]);
  assert.deepEqual(requestPixels({ paper: paper('a4'), landscape: false, dpi: 150, pixels: null, screen }), [1240, 1754]);
  assert.equal(clampWidth(12, screen), 1000);
  for (const sc of [screen, [4000, 100], [100, 4000]] as Array<[number, number]>) {
    const most = clampWidth(1e9, sc), mh = pixelHeight(most, sc);
    assert.ok(most * mh <= POSTER_MOST_PIXELS && most <= POSTER_MOST_SIDE && mh <= POSTER_MOST_SIDE, `${sc}: ${most} × ${mh}`);
  }
  // A zoomable picture's scales: down to one pixel.
  assert.equal(zoomLevels(1, 1), 1); assert.equal(zoomLevels(256, 100), 9); assert.equal(zoomLevels(257, 100), 10);
});

test('(D375) a zoomable picture\'s pieces fall on whole tiles; a wide PNG\'s bands lower (256 rows at least), so the data service holds about a quarter of a gigabyte at most', () => {
  for (const [w, h] of [[9000, 5000], [2048, 2048], [100, 3000]]) {
    const pieces = alignedPieces(w, h);
    const seen = new Uint8Array(w * h);
    for (const [x, y, pw, ph] of pieces) {
      assert.ok(x % PIECE === 0 && y % PIECE === 0 && pw <= PIECE && ph <= PIECE);
      for (let r = y; r < y + ph; r++) seen.fill(seen[r * w + x] + 1, r * w + x, r * w + x + pw);
    }
    assert.ok(seen.every((n) => n === 1), `${w} × ${h}`);
  }
  assert.equal(bandRows(5000), PIECE);
  assert.equal(bandRows(100000), 853);
  assert.equal(bandRows(400000), 256, "never lower than 256 rows");
  const pieces = piecesOf(100000, 3000, PIECE, bandRows(100000));
  assert.ok(pieces.every((p) => p[3] <= 853 && p[2] <= PIECE));
});

test('(D375) any sharpness on a paper, or pixels across typed instead: A4 at 2,480 across is 300 dots an inch; never past the largest picture', () => {
  assert.ok(Math.abs(dpiForAcross(2480, paper('a4'), false) - 300) < 0.1);
  assert.deepEqual(posterPixels(paper('a4'), false, dpiForAcross(2480, paper('a4'), false)), [2480, 3507]);
  assert.equal(clampDpi(1, paper('a0'), true), 10);
  for (const id of ['a4', 'a0', '24x36']) {
    const [w, h] = posterPixels(paper(id), true, mostDpi(paper(id), true));
    assert.ok(w * h <= POSTER_MOST_PIXELS && w <= POSTER_MOST_SIDE, `${id}: ${w} × ${h}`);
  }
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
    for (const bad of [{ width: 5, height: 5 }, { width: 120000, height: 100000 }, { width: 500000, height: 20 }, { width: 100, height: 100, format: 'gif' }]) assert.equal((await api('', 'POST', { name: 'x', format: 'png', dpi: 150, paper: 'A4', paperMm: [210, 297], ...bad })).status, 400, JSON.stringify(bad));
  } finally {
    registry.closeAll();
    await close(server);
    rmSync(dir, { recursive: true, force: true });
  }
});

test('(D375) a picture of pixels alone: a PNG with no print size; a zoomable picture: its tiles at every scale written as they come, a page and its Deep Zoom description; incomplete refused; stopped, nothing left', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-zoom-'));
  const { server, registry } = createAppServer({ projectsDir: join(dir, 'projects'), staticDir: dir, appVersion: 'test' });
  const port = await listen(server);
  const base = `http://127.0.0.1:${port}/api`;
  try {
    const project = await (await fetch(`${base}/projects`, { method: 'POST', body: JSON.stringify({ name: 'Zoom' }), headers: { 'content-type': 'application/json' } })).json() as { id: string };
    const api = (path: string, method = 'GET', body?: unknown) => fetch(`${base}/projects/${encodeURIComponent(project.id)}/posters${path}`, { method, body: body instanceof Uint8Array ? (body as unknown as BodyInit) : body ? JSON.stringify(body) : undefined, headers: body instanceof Uint8Array ? { 'content-type': 'application/octet-stream' } : body ? { 'content-type': 'application/json' } : undefined });
    // A PNG of a size in pixels: named for it, no print size.
    const p = await (await api('', 'POST', { name: 'World', width: 20, height: 16, format: 'png', dpi: null, paper: null, paperMm: null })).json() as { jobId: string; file: string };
    assert.match(p.file, /World_20x16px_.*\.png$/);
    assert.equal((await api(`/${p.jobId}/pieces?x=0&y=0&w=20&h=16`, 'POST', new Uint8Array(20 * 16 * 4).fill(200))).status, 200);
    const pf = await (await api(`/${p.jobId}/finish`, 'POST')).json() as { file: string };
    assert.equal(readFileSync(pf.file).indexOf('pHYs', 0, 'latin1'), -1);
    // A zoomable picture 600 × 300: scales 0 to 10; the top one 3 × 2 tiles.
    const [W, H] = [600, 300], levels = zoomLevels(W, H);
    assert.equal(levels, 11);
    const start = await (await api('', 'POST', { name: 'The World', width: W, height: H, format: 'tiles', tileType: 'webp', credits: ['Natural Earth: public domain'] })).json() as { jobId: string; file: string };
    assert.match(start.file, /The_World_600x300px_[^\\/]*[\\/]The_World\.html$/);
    const folder = join(start.file, '..');
    const tile = (level: number, col: number, row: number) => ({ level, col, row, data: new TextEncoder().encode(`${level}/${col}/${row}`) });
    // A tile outside the picture: refused (and nothing written).
    assert.equal((await api(`/${start.jobId}/pieces?x=0&y=0&w=0&h=0`, 'POST', packTiles([tile(10, 3, 0)]))).status, 400);
    // The top scale's tiles in two pieces; finishing before the smaller scales have come: refused.
    assert.equal((await api(`/${start.jobId}/pieces?x=0&y=0&w=512&h=300`, 'POST', packTiles([0, 1].flatMap((c) => [tile(10, c, 0), tile(10, c, 1)])))).status, 200);
    assert.equal((await api(`/${start.jobId}/finish`, 'POST')).status, 409);
    assert.ok(!existsSync(folder), 'refused: taken away');
    const again = await (await api('', 'POST', { name: 'The World', width: W, height: H, format: 'tiles', tileType: 'webp', credits: ['Natural Earth: public domain'] })).json() as { jobId: string; file: string };
    const f2 = join(again.file, '..');
    assert.equal((await api(`/${again.jobId}/pieces?x=0&y=0&w=512&h=300`, 'POST', packTiles([0, 1].flatMap((c) => [tile(10, c, 0), tile(10, c, 1)])))).status, 200);
    assert.equal((await api(`/${again.jobId}/pieces?x=512&y=0&w=88&h=300`, 'POST', packTiles([tile(10, 2, 0), tile(10, 2, 1)]))).status, 200);
    const small: ReturnType<typeof tile>[] = [];
    for (let l = 9; l >= 0; l--) { const k = 2 ** (10 - l); for (let r = 0; r * 256 < Math.ceil(H / k); r++) for (let c = 0; c * 256 < Math.ceil(W / k); c++) small.push(tile(l, c, r)); }
    assert.equal((await api(`/${again.jobId}/pieces?x=0&y=0&w=0&h=0`, 'POST', packTiles(small))).status, 200);
    const fin = await (await api(`/${again.jobId}/finish`, 'POST')).json() as { file: string; bytes: number; credits: string };
    assert.equal(fin.file, again.file);
    assert.equal(readFileSync(join(f2, 'map_files', '10', '2_1.webp'), 'utf8'), '10/2/1');
    assert.equal(readFileSync(join(f2, 'map_files', '9', '1_0.webp'), 'utf8'), '9/1/0');
    assert.equal(readdirSync(join(f2, 'map_files')).length, 11);
    assert.match(readFileSync(join(f2, 'map.dzi'), 'utf8'), /TileSize="256" Overlap="0" Format="webp"><Size Width="600" Height="300"/);
    const page = readFileSync(fin.file, 'utf8');
    assert.ok(page.includes('<title>The World</title>') && page.includes('"levels":11') && !/<script[^>]+src=/.test(page), 'a page of its own, nothing from elsewhere');
    assert.match(readFileSync(fin.credits, 'utf8'), /Natural Earth/);
    // Stopped: the folder taken away.
    const s = await (await api('', 'POST', { name: 'Stopped', width: W, height: H, format: 'tiles', tileType: 'jpg' })).json() as { jobId: string; file: string };
    assert.equal((await api(`/${s.jobId}/pieces?x=0&y=0&w=256&h=256`, 'POST', packTiles([tile(10, 0, 0)]))).status, 200);
    assert.equal((await api(`/${s.jobId}`, 'DELETE')).status, 200);
    assert.ok(!existsSync(join(s.file, '..')));
  } finally {
    registry.closeAll();
    await close(server);
    rmSync(dir, { recursive: true, force: true });
  }
});
