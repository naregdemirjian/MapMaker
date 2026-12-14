// Measures a planet's ground at 5 km (D278) on the real Earth: the engine's second calculation is run over the Earth's
// land on the planets' own mesh (cells of about 223 km), as for any planet. Its ground is then worked out on the
// Earth's real heights, and the colours are compared with the Earth's photograph. The comparison is made on wild land,
// against the colours a planet's map draws today (the foundation's, D273), over the whole Earth and in the reference
// places.
//
//   node --disable-warning=ExperimentalWarning scripts/measure-ground.ts [--level 2] [--variant rain|rocks|water|rivers] [--cache <folder>] [--pictures <folder>]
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
import { BIOME_IDS } from '../src/planet/life/biomes.ts';
import { COLOUR_INPUT_COUNT } from '../src/planet/life/earth-colours.ts';
import { coarseRelief, mountainRain, rainPatch, RAIN, type MountainRain } from '../src/planet/detail/mountain-rain.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const cache = arg('--cache') ?? join(tmpdir(), 'mapmaker-earth-colours');
const pictures = arg('--pictures');
// (`--dump <folder>`, D347: what the ground has at each of the photograph's pixels, as raw files for other tools:
// its colour, its kind of land, its warmest month and year's rain, and which pixels are wild land.)
const dump = arg('--dump'), IN = COLOUR_INPUT_COUNT + 1;
const LEVEL = Number(arg('--level') ?? 2), MESH = 5;
// (`--variant`: what the second ground tried adds: `rain` moved by mountains (D278, tried), bare ground's colour by its
// `rocks` (D280: the Earth's own, from the Global Lithological Map, with the colours of scripts/fit-rock-colours.ts), or
// the relief's `water` (D281: lakes, salt lakes and salt flats; both grounds then with the Earth's rock), or the land
// the `rivers` water (D293: both grounds with the Earth's rock and the relief's water, the second green beside rivers).)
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
  const rgb = /rgb="(\d+),(\d+),(\d+)"/.exec(m[1]), v = /sourceValue="(\d+)(?:,(\d+))?"/.exec(m[1]);
  // (Water is listed as "0,17": class 17.)
  if (rgb && v && !/nodata="true"/.test(m[1])) IGBP.set((+rgb[1] << 16) | (+rgb[2] << 8) | +rgb[3], +(v[2] ?? v[1]));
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
if (VARIANT === 'rocks' || VARIANT === 'water' || VARIANT === 'rivers') {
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
// (`water`, D281) The relief's water on the Earth's heights: lakes, salt lakes and salt flats by the engine's own water.
const { reliefWater, waterHeights, waterPatch, WATER_LEVEL } = await import('../src/planet/detail/water.ts');
let water: ReturnType<typeof reliefWater> | null = null;
// (`rivers`, D293) The share of each of the photograph's pixels within a river's belt.
let corridor: { width: number; height: number; data: Uint8Array } | null = null;
if (VARIANT === 'water' || VARIANT === 'rivers') {
  const t = performance.now();
  // (`--water how,notch,carve`: the heights' aggregation, lowest or mean; whether outlets are notched as D166; whether
  // the Earth's rivers are carved in.)
  const [how, notch, carve] = (arg('--water') ?? 'lowest,0,1').split(',');
  // The Earth's heights here are means over about 10 km, which dam every valley narrower than that, where a planet's
  // relief is drained by its own rivers (D276). So for the water the Earth's own rivers (Natural Earth 1:10m) are
  // carved into a copy of them: along each, from its higher end, no cell higher than the one before it.
  const forWater = Int16Array.from(relief);
  if (carve !== '0') {
    const { decodeRivers } = await import('../src/render-engine/basemap.ts');
    const rivers = decodeRivers(JSON.parse(readFileSync(join(root, 'data/natural-earth/rivers-10m.json'), 'utf8')));
    const p3: V3 = [0, 0, 0], ab2: [number, number] = [0, 0], step = 90 / N / 4;
    const cellOf = (lon: number, lat: number) => {
      dirOf(lon, lat, p3);
      const fc = faceOf(p3);
      faceAB(fc, p3, ab2);
      return (fc * N + Math.max(0, Math.min(N - 1, Math.round(rowOf(ab2[1], N))))) * N + Math.max(0, Math.min(N - 1, Math.round(colOf(ab2[0], N))));
    };
    let carved = 0, lowered = 0;
    for (const line of rivers.lines.coordinates) {
      const cells: number[] = [];
      for (let k = 0; k + 1 < line.length; k++) {
        const [lon0, lat0] = line[k], [lon1, lat1] = line[k + 1];
        if (Math.abs(lon1 - lon0) > 180) continue;
        const n = Math.max(1, Math.ceil(Math.hypot((lon1 - lon0) * Math.cos((lat0 * Math.PI) / 180), lat1 - lat0) / step));
        for (let t = 0; t <= n; t++) {
          const c = cellOf(lon0 + ((lon1 - lon0) * t) / n, lat0 + ((lat1 - lat0) * t) / n);
          if (c !== cells[cells.length - 1]) cells.push(c);
        }
      }
      if (cells.length < 2) continue;
      if (forWater[cells[0]] < forWater[cells[cells.length - 1]]) cells.reverse();
      let low = Infinity;
      for (const c of cells) { if (forWater[c] > low) { forWater[c] = low; lowered++; } else low = forWater[c]; }
      carved++;
    }
    say(`the Earth's rivers carved in for the water: ${carved} rivers, ${lowered} cells lowered`);
  }
  water = reliefWater(src, waterHeights(forWater, LEVEL, undefined, how as 'lowest' | 'mean'), undefined, { notch: notch === '1' });
  // (What the foundation's own water, at its 223 km cells, has at a few places: its kind of water there.)
  {
    const fw = (await pipe.product('water', def, params)).data.kind as Uint8Array, p4: V3 = [0, 0, 0];
    let hint4 = 0;
    const at4 = (name: string, lon: number, lat: number) => { dirOf(lon, lat, p4); hint4 = walkNearest(mesh, p4[0], p4[1], p4[2], hint4); return `${name} ${fw[hint4]}`; };
    say(`the foundation's water (2 lake, 3 salt lake, 4 salt flat, 7 wetland): ${[at4('Lake Chad', 14.5, 13.5), at4('Bodele', 17.5, 17), at4('Victoria', 33, -1), at4('Aral', 60, 45), at4('Balkhash', 75, 46.5), at4('Eyre', 137.5, -28.5), at4('Uyuni', -67.5, -20.3), at4('Great Salt Lake', -112.5, 41.2), at4('Caspian', 51, 42)].join(', ')}`);
  }
  {
    const p5: V3 = [0, 0, 0], ab5: [number, number] = [0, 0], N1 = faceCells(WATER_LEVEL);
    const at5 = (name: string, lon: number, lat: number) => { dirOf(lon, lat, p5); const fc = faceOf(p5); faceAB(fc, p5, ab5); const c = (fc * N1 + Math.max(0, Math.min(N1 - 1, Math.round(rowOf(ab5[1], N1))))) * N1 + Math.max(0, Math.min(N1 - 1, Math.round(colOf(ab5[0], N1)))); return `${name} ${water!.kind[c]}`; };
    say(`the relief's water there: ${[at5('Lake Chad', 14.5, 13.5), at5('Bodele', 17.5, 17), at5('Victoria', 33, -1), at5('Aral', 60, 45), at5('Balkhash', 75, 46.5), at5('Eyre', 137.5, -28.5), at5('Uyuni', -67.5, -20.3), at5('Great Salt Lake', -112.5, 41.2), at5('Caspian', 51, 42)].join(', ')}`);
  }
  if (VARIANT === 'rivers') {
    // The Earth's own rivers (Natural Earth 1:10m), each point with the water the relief's water has running through
    // its cell there (the engine's own rain and evaporation, routed down the Earth's heights with those rivers carved in).
    const { decodeRivers } = await import('../src/render-engine/basemap.ts');
    const { riverCorridor, RIVER_MIN_FLOW } = await import('../src/terrain/rivers.ts');
    const ne = decodeRivers(JSON.parse(readFileSync(join(root, 'data/natural-earth/rivers-10m.json'), 'utf8')));
    const p6: V3 = [0, 0, 0], ab6: [number, number] = [0, 0], N1 = faceCells(WATER_LEVEL);
    const flowAt = (lon: number, lat: number) => { dirOf(lon, lat, p6); const fc = faceOf(p6); faceAB(fc, p6, ab6); return water!.flow[(fc * N1 + Math.max(0, Math.min(N1 - 1, Math.round(rowOf(ab6[1], N1))))) * N1 + Math.max(0, Math.min(N1 - 1, Math.round(colOf(ab6[0], N1))))]; };
    const flows = ne.lines.coordinates.map((line) => line.map(([lon, lat]) => { const q = flowAt(lon, lat); return q >= RIVER_MIN_FLOW ? q : 0; }));
    corridor = { width: W, height: H, data: riverCorridor(grid, { lines: ne.lines, flows }, 6371) };
    const named = (name: string, lon: number, lat: number) => `${name} ${flowAt(lon, lat).toFixed(0)}`;
    say(`the water running in the relief's water (m³/s): ${[named('Nile at Luxor', 32.6, 25.7), named('Nile at Khartoum', 32.5, 15.6), named('Indus at Sukkur', 68.9, 27.7), named('Niger at Timbuktu', -3, 16.7), named('Amazon at Manaus', -60, -3.1), named('Tigris at Baghdad', 44.4, 33.3), named('Colorado at Yuma', -114.6, 32.7), named('Amu Darya', 62, 39.5)].join(', ')}`);
    let n6 = 0; for (const v of corridor.data) if (v) n6++;
    say(`pixels within a river's belt: ${n6}`);
  }
  const counts = new Map<number, number>();
  for (const kd of water.kind) counts.set(kd, (counts.get(kd) ?? 0) + 1);
  say(`the water at level ${WATER_LEVEL} in ${((performance.now() - t) / 1000).toFixed(1)} s: cells by kind ${[...counts].sort((a, b) => a[0] - b[0]).map(([kd, c]) => `${kd}: ${c}`).join(', ')}`);
}
const k = 2 ** LEVEL, dry = new Uint8Array(6 * N * N * 3), wet = new Uint8Array(6 * N * N * 3);
// (`water`) Where the ground lays water: 1 a lake (fresh or salt), 2 a salt flat.
const laid = new Uint8Array(water ? 6 * N * N : 0), LAKE_KIND = BIOME_IDS.indexOf('lake'), SALT_KIND = BIOME_IDS.indexOf('saltFlat');
const { corridorPatch } = await import('../src/planet/detail/ground.ts');
// (`rivers`) Each cell's kind of land without the rivers' water.
const kindDry = new Uint8Array(corridor ? 6 * N * N : 0);
const kindAll = new Uint8Array(dump ? 6 * N * N : 0), warmAll = new Float32Array(dump ? 6 * N * N : 0), rainAll = new Float32Array(dump ? 6 * N * N : 0), inAll = new Float32Array(dump ? IN * 6 * N * N : 0);
let tiles = 0, slowest = 0;
for (let f = 0; f < 6; f++) for (let ty = 0; ty < k; ty++) for (let tx = 0; tx < k; tx++) {
  const h = new Int16Array(T * T);
  for (let j = 0; j < T; j++) h.set(relief.subarray((f * N + ty * T + j) * N + tx * T, (f * N + ty * T + j) * N + tx * T + T), j * T);
  for (const [out, withRain] of [[dry, false], [wet, true]] as Array<[Uint8Array, boolean]>) {
    const s0 = performance.now();
    const g = groundTile({
      face: f, x: tx, y: ty, level: LEVEL, src: (withRain && VARIANT === 'rocks') || VARIANT === 'water' ? src : { ...src, bare: undefined }, h,
      rain: withRain && VARIANT === 'rain' ? rainPatch(rain[f], LEVEL, tx, ty) : null, water: (withRain || corridor) && water ? waterPatch(water, f, LEVEL, tx, ty) : null,
      corridor: withRain && corridor ? corridorPatch(corridor, f, LEVEL, tx, ty) : null,
    }, { kinds: (withRain && !!water) || !!corridor || !!dump, climate: withRain && !!dump });
    if (dump && withRain && g.kind && g.warmest && g.rain) for (let j = 0; j < T; j++) { const o = (f * N + ty * T + j) * N + tx * T; kindAll.set(g.kind.subarray(j * T, (j + 1) * T), o); warmAll.set(g.warmest.subarray(j * T, (j + 1) * T), o); rainAll.set(g.rain.subarray(j * T, (j + 1) * T), o); if (g.inputs) inAll.set(g.inputs.subarray(IN * j * T, IN * (j + 1) * T), IN * o); }
    if (g.kind && corridor && !withRain) for (let j = 0; j < T; j++) kindDry.set(g.kind.subarray(j * T, (j + 1) * T), (f * N + ty * T + j) * N + tx * T);
    if (g.kind && withRain) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const kd = g.kind[j * T + i];
      laid[(f * N + ty * T + j) * N + tx * T + i] = kd === LAKE_KIND ? 1 : kd === SALT_KIND ? 2 : 0;
    }
    slowest = Math.max(slowest, performance.now() - s0);
    for (let j = 0; j < T; j++) out.set(g.rgb.subarray(3 * j * T, 3 * (j + 1) * T), 3 * ((f * N + ty * T + j) * N + tx * T));
  }
  tiles++;
}
say(`the ground of ${tiles} tiles, each twice (the slowest ${slowest.toFixed(0)} ms)`);

// ------------------------------------------------------------------ against the photograph

const ab: [number, number] = [0, 0], q: V3 = [0, 0, 0];
/** The cube's cell nearest the photograph's pixel. */
function cellOfPixel(i: number, j: number): number {
  dirOf(-180 + ((i + 0.5) * 360) / W, 90 - ((j + 0.5) * 180) / H, q);
  const f = faceOf(q);
  faceAB(f, q, ab);
  return (f * N + Math.max(0, Math.min(N - 1, Math.round(rowOf(ab[1], N))))) * N + Math.max(0, Math.min(N - 1, Math.round(colOf(ab[0], N))));
}
/** The ground's colour at the photograph's pixel (its nearest cell). */
function at(g: Uint8Array, i: number, j: number, out: number[]) {
  const o = 3 * cellOfPixel(i, j);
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
if (dump) {
  mkdirSync(dump, { recursive: true });
  const rgb = new Uint8Array(3 * W * H), kd = new Uint8Array(W * H), warm = new Float32Array(W * H), wetY = new Float32Array(W * H), ins = new Float32Array(IN * W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const c = cellOfPixel(i, j), kk = j * W + i; rgb[3 * kk] = wet[3 * c]; rgb[3 * kk + 1] = wet[3 * c + 1]; rgb[3 * kk + 2] = wet[3 * c + 2]; kd[kk] = kindAll[c]; warm[kk] = warmAll[c]; wetY[kk] = rainAll[c]; ins.set(inAll.subarray(IN * c, IN * c + IN), IN * kk); }
  const raw = (a: { buffer: ArrayBufferLike; byteOffset: number; byteLength: number }) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  writeFileSync(join(dump, 'ground.rgb'), rgb); writeFileSync(join(dump, 'kind.u8'), kd); writeFileSync(join(dump, 'warmest.f32'), raw(warm)); writeFileSync(join(dump, 'rain.f32'), raw(wetY)); writeFileSync(join(dump, 'wild.u8'), wild); writeFileSync(join(dump, 'inputs.f32'), raw(ins));
  writeFileSync(join(dump, 'kinds.json'), JSON.stringify(BIOME_IDS));
  // (D352) The photograph itself as the other tools read it (red, green, blue): for scripts/build-earth-pattern.ts.
  { const ph = new Uint8Array(3 * W * H); for (let k = 0; k < W * H; k++) { ph[3 * k] = photo.rgba[4 * k]; ph[3 * k + 1] = photo.rgba[4 * k + 1]; ph[3 * k + 2] = photo.rgba[4 * k + 2]; } writeFileSync(join(dump, 'photo.rgb'), ph); }
  // (The foundation's winds at its cells: each cell's longitude and latitude (radians) and its winds of the first and
  // seventh months, east and north (m/s).)
  writeFileSync(join(dump, 'winds.f32'), raw(Float32Array.from({ length: 6 * mesh.n }, (_, k) => { const c = Math.floor(k / 6), q = k % 6; return q === 0 ? mesh.lon[c] : q === 1 ? mesh.lat[c] : q < 4 ? src.windJan[2 * c + q - 2] : src.windJul[2 * c + q - 4]; })));
  // (The relief's water at each pixel, where the variant runs it: its kind (water/hydrology.ts WATER), the flow through
  // its cell (m³/s) and its surface (m; not a number where no water lies).)
  if (water) {
    const N1 = faceCells(water.level), shift = Math.round(Math.log2(N / N1)), wk = new Uint8Array(W * H), wf = new Float32Array(W * H), ws = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const c = cellOfPixel(i, j), f = Math.floor(c / (N * N)), r = Math.floor(c / N) % N, col = c % N, c1 = (f * N1 + (r >> shift)) * N1 + (col >> shift), kk = j * W + i;
      wk[kk] = water.kind[c1]; wf[kk] = water.flow[c1]; ws[kk] = water.surface[c1];
    }
    writeFileSync(join(dump, 'water-kind.u8'), wk); writeFileSync(join(dump, 'water-flow.f32'), raw(wf)); writeFileSync(join(dump, 'water-surface.f32'), raw(ws));
  }
  // (D368) The land the Earth's rivers water (the share of each pixel within a river's belt, 0 to 255), as the
  // planets' fine pattern reads theirs: for scripts/build-earth-pattern.ts.
  if (corridor) writeFileSync(join(dump, 'corridor.u8'), corridor.data);
}
console.log(`\nShare of the photograph's colours explained on wild land, and the error (of 255):\n${'place'.padEnd(24)} ${'pixels'.padStart(8)}   today's map    the ground         ${VARIANT === 'rocks' ? 'with bare ground by its rock' : VARIANT === 'rivers' ? 'green beside rivers' : VARIANT === 'water' ? 'with the relief\'s water' : 'with rain moved by mountains'}\n${rows.join('\n')}`);
if (corridor) {
  // Within the rivers' belts (a third of the pixel or more), whatever grows there now (fields too: most of the Earth's
  // watered valleys are farmed): the photograph against the ground without and with the rivers' water, by the kind of
  // land the place is without it.
  const groups: Array<[string, string[]]> = [['desert', ['desert', 'polarDesert']], ['steppe', ['steppe']], ['savanna and grassland', ['savanna', 'grassland', 'mediterranean']], ['forest', ['boreal', 'temperateForest', 'temperateRainforest', 'tropicalSeasonal', 'rainforest']]];
  console.log(`\nWithin the rivers' belts (all land there, farmed or not): the photograph, the ground without the rivers' water and with it, and each ground's error (of 255):`);
  for (const [name, ids] of groups) {
    const set = new Set(ids.map((b) => BIOME_IDS.indexOf(b as never)));
    const ph = [0, 0, 0], g1 = [0, 0, 0], g2 = [0, 0, 0];
    let cnt = 0, e1 = 0, e2 = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const kk = j * W + i;
      if (corridor.data[kk] < 85 || grid.data[kk] * grid.step <= 0 || !set.has(kindDry[cellOfPixel(i, j)])) continue;
      at(dry, i, j, c1); at(wet, i, j, c2);
      cnt++;
      for (let ch = 0; ch < 3; ch++) { const v = photo.rgba[4 * kk + ch]; ph[ch] += v; g1[ch] += c1[ch]; g2[ch] += c2[ch]; e1 += (v - c1[ch]) ** 2; e2 += (v - c2[ch]) ** 2; }
    }
    const m = (a: number[]) => a.map((v) => Math.round(v / Math.max(1, cnt))).join(', ');
    console.log(`${name.padEnd(24)} ${String(cnt).padStart(7)} pixels   photograph ${m(ph)}   without ${m(g1)} (error ${Math.sqrt(e1 / Math.max(1, 3 * cnt)).toFixed(0)})   with ${m(g2)} (error ${Math.sqrt(e2 / Math.max(1, 3 * cnt)).toFixed(0)})`);
  }
}
if (water && VARIANT === 'water') {
  // Inland water as NASA's land cover has it (class 17 on land in the heights, north of 60° S), against the lakes the
  // ground lays; and the photograph where it lays salt flats.
  let modis = 0, found = 0, laidLake = 0, right = 0, laidSalt = 0;
  const salt = [0, 0, 0], all = [0, 0, 0], inland = [0, 0, 0];
  let allN = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const kk = j * W + i, lat = 90 - ((j + 0.5) * 180) / H;
    if (grid.data[kk] * grid.step <= 0 || lat < -60) continue;
    const qq = (j >> 1) * cover.w + (i >> 1), cls = IGBP.get((cover.rgba[4 * qq] << 16) | (cover.rgba[4 * qq + 1] << 8) | cover.rgba[4 * qq + 2]);
    const here = laid[cellOfPixel(i, j)];
    if (cls === 17) { modis++; if (here === 1) found++; for (let ch = 0; ch < 3; ch++) inland[ch] += photo.rgba[4 * kk + ch]; }
    if (here === 1) { laidLake++; if (cls === 17) right++; }
    if (here === 2) { laidSalt++; for (let ch = 0; ch < 3; ch++) salt[ch] += photo.rgba[4 * kk + ch]; }
    if (wild[kk]) { allN++; for (let ch = 0; ch < 3; ch++) all[ch] += photo.rgba[4 * kk + ch]; }
  }
  if (pictures) {
    // A map of the water at half the photograph's size: land grey, the sea dark, NASA's inland water blue, the ground's
    // lakes red, both green, the ground's salt flats white.
    const w2 = W >> 1, h2 = H >> 1, out = new Uint8Array(4 * w2 * h2);
    for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) {
      const kk = (2 * j) * W + 2 * i, o = 4 * (j * w2 + i), qq = j * cover.w + i;
      const cls = IGBP.get((cover.rgba[4 * qq] << 16) | (cover.rgba[4 * qq + 1] << 8) | cover.rgba[4 * qq + 2]);
      const here = laid[cellOfPixel(2 * i, 2 * j)], land = grid.data[kk] * grid.step > 0;
      const rgb = !land ? [20, 30, 50] : here === 2 ? [255, 255, 255] : here === 1 && cls === 17 ? [40, 200, 60] : here === 1 ? [230, 40, 40] : cls === 17 ? [60, 120, 255] : [120, 120, 120];
      out[o] = rgb[0]; out[o + 1] = rgb[1]; out[o + 2] = rgb[2]; out[o + 3] = 255;
    }
    writeFileSync(join(pictures, 'water-check.png'), encodePNG(w2, h2, out));
  }
  console.log(`\nInland water (NASA's land cover): ${modis} pixels, ${modis ? ((100 * found) / modis).toFixed(0) : '-'} % of them under the ground's lakes; the ground's lakes: ${laidLake} pixels, ${laidLake ? ((100 * right) / laidLake).toFixed(0) : '-'} % of them water there`);
  console.log(`Inland water as photographed: ${inland.map((v) => Math.round(v / Math.max(1, modis))).join(', ')}`);
  console.log(`Salt flats laid: ${laidSalt} pixels, the photograph there ${laidSalt ? salt.map((v) => Math.round(v / laidSalt)).join(', ') : '-'} (wild land's mean ${all.map((v) => Math.round(v / Math.max(1, allN))).join(', ')})`);
  // The Earth's salt flats and dry lake beds (Natural Earth's playas, 1:10m, public domain): the photograph over them, and
  // the relief's water's salt flats (its dry closed basins' floors) against them.
  const pl = JSON.parse(readFileSync(await fetchOnce('ne_10m_playas.geojson', 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_playas.geojson'), 'utf8')) as { features: Array<{ geometry: { type: string; coordinates: number[][][] | number[][][][] } }> };
  const playa = new Uint8Array(W * H);
  const inside = (rings: number[][][], x: number, y: number) => {
    let c = false;
    for (const r of rings) for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
      if ((r[a][1] > y) !== (r[b][1] > y) && x < ((r[b][0] - r[a][0]) * (y - r[a][1])) / (r[b][1] - r[a][1]) + r[a][0]) c = !c;
    }
    return c;
  };
  for (const f of pl.features) {
    const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
    for (const rings of polys) {
      let w0 = 180, e0 = -180, s0 = 90, n0 = -90;
      for (const [lon, lat] of rings[0]) { w0 = Math.min(w0, lon); e0 = Math.max(e0, lon); s0 = Math.min(s0, lat); n0 = Math.max(n0, lat); }
      for (let j = Math.max(0, Math.floor(((90 - n0) / 180) * H)); j <= Math.min(H - 1, Math.ceil(((90 - s0) / 180) * H)); j++) {
        for (let i = Math.max(0, Math.floor(((w0 + 180) / 360) * W)); i <= Math.min(W - 1, Math.ceil(((e0 + 180) / 360) * W)); i++) {
          if (inside(rings, -180 + ((i + 0.5) * 360) / W, 90 - ((j + 0.5) * 180) / H)) playa[j * W + i] = 1;
        }
      }
    }
  }
  const N1 = faceCells(water.level), flatAt = (i: number, j: number) => {
    const c2 = cellOfPixel(i, j), fc = Math.floor(c2 / (N * N)), y = Math.floor((c2 % (N * N)) / N), x = c2 % N, k = N / N1;
    return water!.kind[(fc * N1 + Math.floor(y / k)) * N1 + Math.floor(x / k)] === 4;
  };
  if (dump) writeFileSync(join(dump, 'playa.u8'), playa);
  let playas = 0, flats = 0, both = 0;
  const onPlaya = [0, 0, 0];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const kk = j * W + i;
    if (grid.data[kk] * grid.step <= 0) continue;
    const isFlat = flatAt(i, j);
    if (playa[kk]) { playas++; for (let ch = 0; ch < 3; ch++) onPlaya[ch] += photo.rgba[4 * kk + ch]; if (isFlat) both++; }
    if (isFlat) flats++;
  }
  console.log(`Natural Earth's playas: ${playas} pixels, photographed ${onPlaya.map((v) => Math.round(v / Math.max(1, playas))).join(', ')}, ${playas ? ((100 * both) / playas).toFixed(0) : '-'} % of them under the relief's salt flats; its salt flats: ${flats} pixels, ${flats ? ((100 * both) / flats).toFixed(0) : '-'} % of them on playas`);
  // Wetlands: NASA's permanent wetlands (class 11) against the relief's water's (its wetness rule, D159, and its
  // shallow full hollows), north of 60° S.
  const kindAt = (i: number, j: number) => {
    const c2 = cellOfPixel(i, j), fc = Math.floor(c2 / (N * N)), y = Math.floor((c2 % (N * N)) / N), x = c2 % N, k = N / N1;
    return water!.kind[(fc * N1 + Math.floor(y / k)) * N1 + Math.floor(x / k)];
  };
  let wet11 = 0, wetLaid = 0, wetBoth = 0;
  for (let j = 0; j < H; j++) {
    if (90 - ((j + 0.5) * 180) / H < -60) continue;
    for (let i = 0; i < W; i++) {
      const kk = j * W + i;
      if (grid.data[kk] * grid.step <= 0) continue;
      const qq = (j >> 1) * cover.w + (i >> 1), cls = IGBP.get((cover.rgba[4 * qq] << 16) | (cover.rgba[4 * qq + 1] << 8) | cover.rgba[4 * qq + 2]);
      const w = kindAt(i, j) === 7;
      if (cls === 11) { wet11++; if (w) wetBoth++; }
      if (w) wetLaid++;
    }
  }
  console.log(`Wetlands (NASA's land cover): ${wet11} pixels, ${wet11 ? ((100 * wetBoth) / wet11).toFixed(0) : '-'} % of them the relief's wetlands; its wetlands: ${wetLaid} pixels, ${wetLaid ? ((100 * wetBoth) / wetLaid).toFixed(0) : '-'} % of them wetland there`);
}
