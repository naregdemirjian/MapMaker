// Measures a planet's ground at 5 km (D278) on the real Earth: the engine's second calculation is run over the Earth's
// land on the planets' own mesh (cells of about 223 km), as for any planet. Its ground is then worked out on the
// Earth's real heights, and the colours are compared with the Earth's photograph. The comparison is made on wild land,
// against the colours a planet's map draws today (the foundation's, D273), over the whole Earth and in the reference
// places.
//
//   node --disable-warning=ExperimentalWarning scripts/measure-ground.ts [--level 2] [--variant rain|rocks] [--cache <folder>] [--pictures <folder>]
//
// Reads data/terrain/earth-4096.bin (the Earth's heights, about 10 km) and data/terrain/earth-photo-4096.webp (the Earth
// as photographed: Sentinel-2 cloudless 2016 by EOX IT Services GmbH, CC BY 4.0), and NASA's MODIS land cover of 2016
// (fetched once into the cache, as scripts/fit-planet-colours.ts does) to leave out fields and towns. `--level`: the
// cube level the ground is worked out at (2: cells of about 10 km, the heights' own; 3: about 5 km, as on a planet).
// With `--pictures`, a picture of each reference place: the photograph, today's colours, the ground, and the ground
// with what the variant adds (the rain moved by mountains, or bare ground's colour by the Earth's own rock).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { inflateSync, inflateRawSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeTerrain } from '../src/terrain/grid.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { walkNearest } from '../src/planet/tectonics/plates.ts';
import { newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { encodePNG } from '../src/export/png.ts';
import { T, faceCells, faceDir, cellA, cellB, faceOf, faceAB, colOf, rowOf, lonLatOf, dirOf, type V3 } from '../src/planet/detail/cube.ts';
import { groundSourceOf } from '../src/planet/detail/source.ts';
import { groundTile } from '../src/planet/detail/ground.ts';
import { coarseRelief, mountainRain, rainPatch, RAIN, type MountainRain } from '../src/planet/detail/mountain-rain.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const cache = arg('--cache') ?? join(tmpdir(), 'mapmaker-earth-colours');
const pictures = arg('--pictures');
const LEVEL = Number(arg('--level') ?? 2), MESH = 5;
// (`--variant`: what the second ground tried adds: `rain` moved by mountains (D278, tried), or bare ground's colour by
// its `rocks` (D280: the Earth's own, from the Global Lithological Map, with the colours of scripts/fit-rock-colours.ts).)
const VARIANT = arg('--variant') ?? 'rain';
// (`--rain key=value,...`: the rain model's settings tried other than as set, RAIN in ground.ts.)
for (const kv of (arg('--rain') ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in RAIN)) throw new Error(`No rain setting ${k}`); (RAIN as Record<string, number>)[k] = Number(v); }
mkdirSync(cache, { recursive: true });
if (pictures) mkdirSync(pictures, { recursive: true });
const t0 = performance.now();
const say = (s: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${s}`);

// ------------------------------------------------------------------ the pictures: photograph, land cover

async function fetchOnce(name: string, url: string): Promise<string> {
  const file = join(cache, name);
  if (existsSync(file)) return file;
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${name} could not be had from ${url}: ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}
const coverFile = await fetchOnce('igbp-2016.png', 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&STYLES=&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=2048&HEIGHT=1024&FORMAT=image/png&LAYERS=MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual&TIME=2016-01-01');
const coverTable = readFileSync(await fetchOnce('igbp.xml', 'https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_IGBP_Land_Cover_Type.xml'), 'utf8');
const IGBP = new Map<number, number>();
for (const m of coverTable.matchAll(/<ColorMapEntry([^>]*)\/>/g)) {
  const rgb = /rgb="(\d+),(\d+),(\d+)"/.exec(m[1]), v = /sourceValue="(\d+)"/.exec(m[1]);
  if (rgb && v && !/nodata="true"/.test(m[1])) IGBP.set((+rgb[1] << 16) | (+rgb[2] << 8) | +rgb[3], +v[1]);
}
async function decode(files: string[]): Promise<Array<{ w: number; h: number; rgba: Uint8Array }>> {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const out = [];
    for (const file of files) {
      const type = file.endsWith('.webp') ? 'image/webp' : 'image/png';
      const r = await page.evaluate(async ({ b64, type }) => {
        const bin = atob(b64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const bmp = await createImageBitmap(new Blob([bytes], { type }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
        const c = new OffscreenCanvas(bmp.width, bmp.height), ctx = c.getContext('2d')!;
        ctx.drawImage(bmp, 0, 0);
        const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
        let s = '';
        for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000));
        return { w: bmp.width, h: bmp.height, b64: btoa(s) };
      }, { b64: readFileSync(file).toString('base64'), type });
      out.push({ w: r.w, h: r.h, rgba: new Uint8Array(Buffer.from(r.b64, 'base64')) });
    }
    return out;
  } finally { await browser.close(); }
}
const [photo, cover] = await decode([join(root, 'data/terrain/earth-photo-4096.webp'), coverFile]);
const grid = await decodeTerrain(new Uint8Array(readFileSync(join(root, 'data/terrain/earth-4096.bin'))), (b) => new Uint8Array(inflateSync(b)));
const W = grid.width, H = grid.height;
if (photo.w !== W || photo.h !== H) throw new Error('The photograph and the heights are not laid alike.');
// Wild land: land in the heights, and in NASA's land cover not fields, towns or their mosaics (classes 12 to 14), nor
// water; and north of 60° S (the photograph is not of the land the heights have on some of Antarctica's coasts).
const wild = new Uint8Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const k = j * W + i, lat = 90 - ((j + 0.5) * 180) / H;
  if (grid.data[k] * grid.step <= 0 || lat < -60) continue;
  const q = (j >> 1) * cover.w + (i >> 1), cls = IGBP.get((cover.rgba[4 * q] << 16) | (cover.rgba[4 * q + 1] << 8) | cover.rgba[4 * q + 2]);
  if (cls === undefined || cls < 1 || cls > 16 || cls === 12 || cls === 13 || cls === 14) continue;
  wild[k] = 1;
}
say(`pictures read: ${W} × ${H}`);

/** A file's bytes from a zip archive (its local headers walked; stored or deflated). */
function unzip(buf: Buffer, name: string): Buffer {
  for (let o = 0; o + 30 <= buf.length && buf.readUInt32LE(o) === 0x04034b50;) {
    const method = buf.readUInt16LE(o + 8), size = buf.readUInt32LE(o + 18), nameLen = buf.readUInt16LE(o + 26), extra = buf.readUInt16LE(o + 28);
    const fname = buf.subarray(o + 30, o + 30 + nameLen).toString('utf8'), start = o + 30 + nameLen + extra;
    if (fname === name) { const data = buf.subarray(start, start + size); return method === 8 ? inflateRawSync(data) : Buffer.from(data); }
    o = start + size;
  }
  throw new Error(`${name} is not in the archive`);
}

// ------------------------------------------------------------------ the engine over the Earth's land (as a planet's)

const mesh = meshAt(MESH), n = mesh.n, all = new Float64Array(n), sumH = new Float64Array(n);
let cell = 0, rowStart = 0;
for (let j = 0; j < H; j++) {
  const lat = Math.PI / 2 - ((j + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
  cell = rowStart;
  for (let i = 0; i < W; i++) {
    const lon = ((i + 0.5) / W) * 2 * Math.PI - Math.PI;
    cell = walkNearest(mesh, cl * Math.cos(lon), cl * Math.sin(lon), sl, cell);
    if (i === 0) rowStart = cell;
    all[cell] += cl; sumH[cell] += grid.data[j * W + i] * grid.step * cl;
  }
}
const def = newDefinition('earthlike', 1);
const params = { level: MESH, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const heights = new Int16Array(n), kinds = new Uint8Array(n);
for (let c = 0; c < n; c++) {
  const h = all[c] > 0 ? sumH[c] / all[c] : 0;
  heights[c] = Math.max(-32_000, Math.min(32_000, Math.round(h)));
  kinds[c] = h > -2000 ? 2 : 1;
}
const pipe = new Pipeline(new LocalExecutor());
pipe.adopt('the Earth', [{ key: pipe.keyOf('tectonics', def, params), data: { times: Float64Array.of(0), heights, frameSea: Float64Array.of(0), kinds } }]);
// (No plate history behind the Earth's land, so no rock map of the planets' own: the Earth's own rock below, for `rocks`.)
const src = await groundSourceOf(pipe, def, params, { rocks: false });
if (VARIANT === 'rocks') {
  // The Earth's rock (GLiM, 0.5°) under each of the planets' mesh cells, and the colour of bare ground on each kind of it.
  const measured = JSON.parse(readFileSync(join(cache, 'rock-colours.json'), 'utf8')) as { mean: number[]; table: Record<string, { colour: number[] }> };
  const zip = readFileSync(join(cache, 'glim-0point5deg.zip'));
  const asc = unzip(zip, 'glim_wgs84_0point5deg.txt.asc').toString('latin1').split(/\r?\n/);
  const GW = Number(asc[0].trim().split(/\s+/)[1]), GH = Number(asc[1].trim().split(/\s+/)[1]), names = ['', 'su', 'vb', 'ss', 'pb', 'sm', 'sc', 'va', 'mt', 'pa', 'vi', 'wb', 'py', 'pi', 'ev', 'nd', 'ig'];
  const bare = new Float32Array(3 * n), wsum = new Float64Array(n), p3: V3 = [0, 0, 0];
  let hint = 0;
  for (let j = 0; j < GH; j++) {
    const row = asc[6 + j].trim().split(/\s+/), lat = 90 - (j + 0.5) * (180 / GH), cl = Math.cos((lat * Math.PI) / 180);
    for (let i = 0; i < GW; i++) {
      // (Loose sediment's colour is its climate's and age's, not a rock's: as the mean, D280.)
      const g = names[Number(row[i])] ?? '', c = g === 'su' ? measured.mean : measured.table[g]?.colour;
      if (!c) continue;
      dirOf(-180 + (i + 0.5) * (360 / GW), lat, p3);
      hint = walkNearest(mesh, p3[0], p3[1], p3[2], hint);
      for (let ch = 0; ch < 3; ch++) bare[3 * hint + ch] += c[ch] * cl;
      wsum[hint] += cl;
    }
  }
  for (let c = 0; c < n; c++) for (let ch = 0; ch < 3; ch++) bare[3 * c + ch] = wsum[c] > 0 ? bare[3 * c + ch] / wsum[c] : measured.mean[ch];
  src.bare = bare; src.bareMean = measured.mean;
}
// Today's colours of a planet's map: the cover stage's land colours (D257, D271), at the photograph's size.
const today = (await pipe.product('cover', def, { ...params, width: W, height: H, ice: true })).data.pixels as Uint8Array;
say(`the engine over the Earth's land (level ${MESH}, ${n} cells)`);

// ------------------------------------------------------------------ the Earth's relief on the cube, and its ground

const N = faceCells(LEVEL), relief = new Int16Array(6 * N * N), p: V3 = [0, 0, 0];
for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  faceDir(f, cellA(i, N), cellB(j, N), p);
  const [lon, lat] = lonLatOf(p);
  const x = Math.max(0, Math.min(W - 1.001, ((lon + 180) / 360) * W - 0.5)), y = Math.max(0, Math.min(H - 1.001, ((90 - lat) / 180) * H - 0.5));
  const x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0, k = y0 * W + x0, d = grid.data;
  relief[(f * N + j) * N + i] = Math.round(((d[k] * (1 - tx) + d[k + 1] * tx) * (1 - ty) + (d[k + W] * (1 - tx) + d[k + W + 1] * tx) * ty) * grid.step);
}
const coarse = coarseRelief({ N, data: relief }, Math.max(1, N / 512));
const rain: MountainRain[] = [];
if (VARIANT === 'rain') for (let f = 0; f < 6; f++) rain.push(mountainRain(src, coarse, f));
say(`the rain over the mountains (${coarse.N} cells a face's side)`);
const k = 2 ** LEVEL, dry = new Uint8Array(6 * N * N * 3), wet = new Uint8Array(6 * N * N * 3);
let tiles = 0, slowest = 0;
for (let f = 0; f < 6; f++) for (let ty = 0; ty < k; ty++) for (let tx = 0; tx < k; tx++) {
  const h = new Int16Array(T * T);
  for (let j = 0; j < T; j++) h.set(relief.subarray((f * N + ty * T + j) * N + tx * T, (f * N + ty * T + j) * N + tx * T + T), j * T);
  for (const [out, withRain] of [[dry, false], [wet, true]] as Array<[Uint8Array, boolean]>) {
    const s0 = performance.now();
    const g = groundTile({ face: f, x: tx, y: ty, level: LEVEL, src: withRain && VARIANT === 'rocks' ? src : { ...src, bare: undefined }, h, rain: withRain && VARIANT === 'rain' ? rainPatch(rain[f], LEVEL, tx, ty) : null });
    slowest = Math.max(slowest, performance.now() - s0);
    for (let j = 0; j < T; j++) out.set(g.rgb.subarray(3 * j * T, 3 * (j + 1) * T), 3 * ((f * N + ty * T + j) * N + tx * T));
  }
  tiles++;
}
say(`the ground of ${tiles} tiles, each twice (the slowest ${slowest.toFixed(0)} ms)`);

// ------------------------------------------------------------------ against the photograph

const ab: [number, number] = [0, 0], q: V3 = [0, 0, 0];
/** The ground's colour at the photograph's pixel (its nearest cell). */
function at(g: Uint8Array, i: number, j: number, out: number[]) {
  dirOf(-180 + ((i + 0.5) * 360) / W, 90 - ((j + 0.5) * 180) / H, q);
  const f = faceOf(q);
  faceAB(f, q, ab);
  const x = Math.max(0, Math.min(N - 1, Math.round(colOf(ab[0], N)))), y = Math.max(0, Math.min(N - 1, Math.round(rowOf(ab[1], N)))), o = 3 * ((f * N + y) * N + x);
  out[0] = g[o]; out[1] = g[o + 1]; out[2] = g[o + 2];
}
const PLACES: Array<[string, number, number, number, number]> = [
  ['The whole Earth', -180, -60, 180, 90],
  ['Iran and the Caucasus', 44, 25, 62, 42], ['Armenia', 42, 38, 48, 42], ['The Himalaya and Tibet', 75, 25, 95, 38],
  ['The Alps', 4, 43, 17, 48.5], ['The central Andes', -76, -30, -62, -14], ['Patagonia', -76, -52, -64, -38],
  ['The Sahara', -15, 15, 35, 32], ['Australia', 113, -40, 154, -11], ['The Amazon', -75, -12, -48, 2],
  ['Siberia', 85, 55, 125, 72], ['Norway', 4, 58, 30, 71], ['The Canadian Shield', -100, 48, -60, 62],
  ['The East African Rift', 28, -10, 42, 12], ['Western North America', -125, 34, -110, 50],
];
const c1 = [0, 0, 0], c2 = [0, 0, 0];
const rows: string[] = [];
for (const [name, w0, s0, e0, n0] of PLACES) {
  const i0 = Math.floor(((w0 + 180) / 360) * W), i1 = Math.ceil(((e0 + 180) / 360) * W), j0 = Math.floor(((90 - n0) / 180) * H), j1 = Math.ceil(((90 - s0) / 180) * H);
  const mean = [0, 0, 0];
  let count = 0;
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const kk = j * W + i; if (!wild[kk]) continue; count++; for (let ch = 0; ch < 3; ch++) mean[ch] += photo.rgba[4 * kk + ch]; }
  if (!count) continue;
  for (let ch = 0; ch < 3; ch++) mean[ch] /= count;
  let sst = 0;
  const sse = [0, 0, 0];
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    const kk = j * W + i;
    if (!wild[kk]) continue;
    at(dry, i, j, c1); at(wet, i, j, c2);
    for (let ch = 0; ch < 3; ch++) {
      const v = photo.rgba[4 * kk + ch];
      sst += (v - mean[ch]) ** 2;
      sse[0] += (v - today[4 * kk + ch]) ** 2; sse[1] += (v - c1[ch]) ** 2; sse[2] += (v - c2[ch]) ** 2;
    }
  }
  const r2 = (e: number) => `${(100 * (1 - e / sst)).toFixed(0).padStart(4)} %`, err = (e: number) => Math.sqrt(e / (3 * count)).toFixed(0).padStart(3);
  rows.push(`${name.padEnd(24)} ${String(count).padStart(8)}   ${r2(sse[0])} ${err(sse[0])}   ${r2(sse[1])} ${err(sse[1])}   ${r2(sse[2])} ${err(sse[2])}`);
  if (pictures && name !== 'The whole Earth') {
    // The place in four: the photograph, today's colours, the ground, and the ground with what the variant adds.
    const w = i1 - i0, h = j1 - j0, gap = 6, out = new Uint8Array(4 * (4 * w + 3 * gap) * h).fill(255), WW = 4 * w + 3 * gap;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const kk = (j0 + j) * W + i0 + i, sea = grid.data[kk] <= 0;
      at(dry, i0 + i, j0 + j, c1); at(wet, i0 + i, j0 + j, c2);
      const put = (panel: number, rgb: ArrayLike<number>) => { const o = 4 * (j * WW + panel * (w + gap) + i); out[o] = rgb[0]; out[o + 1] = rgb[1]; out[o + 2] = rgb[2]; out[o + 3] = 255; };
      const seaRgb = [16, 40, 80];
      put(0, photo.rgba.subarray(4 * kk, 4 * kk + 3));
      put(1, sea ? seaRgb : today.subarray(4 * kk, 4 * kk + 3));
      put(2, sea ? seaRgb : c1); put(3, sea ? seaRgb : c2);
    }
    writeFileSync(join(pictures, `${name.toLowerCase().replace(/[^a-z]+/g, '-')}.png`), encodePNG(WW, h, out));
  }
}
console.log(`\nShare of the photograph's colours explained on wild land, and the error (of 255):\n${'place'.padEnd(24)} ${'pixels'.padStart(8)}   today's map    the ground         ${VARIANT === 'rocks' ? 'with bare ground by its rock' : 'with rain moved by mountains'}\n${rows.join('\n')}`);
