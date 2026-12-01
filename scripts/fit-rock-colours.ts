// Measures the colours of bare ground by its rock from the real Earth (D280): where the Earth's land is bare (NASA's
// MODIS land cover of 2016, class 16), the mean colour of its photograph (Sentinel-2 cloudless 2016 by EOX, CC BY 4.0)
// for each kind of rock at the surface in the Global Lithological Map (GLiM; Hartmann and Moosdorf 2012, gridded to
// 0.5°, CC BY 3.0); the mean of all bare ground; and, much the larger difference, bare ground's colour by its slope
// (steep ground is bare rock, flat ground the sand and gravel spread over it). Each rock's colour is then kept as its
// own part beyond its slope's. Writes src/planet/life/rock-colours.data.ts.
//
//   node --disable-warning=ExperimentalWarning scripts/fit-rock-colours.ts [--cache <folder>]
//
// The land cover and the lithological map are fetched once into the cache folder (in the system's temporary folder
// unless given); the pictures are decoded by the browser the interface tests use.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const cache = arg('--cache') ?? join(tmpdir(), 'mapmaker-earth-colours');
mkdirSync(cache, { recursive: true });
const say = (s: string) => console.log(s);

async function fetchOnce(name: string, url: string): Promise<string> {
  const file = join(cache, name);
  if (existsSync(file)) return file;
  const res = await fetch(url, { signal: AbortSignal.timeout(180_000) });
  if (!res.ok) throw new Error(`${name} could not be had from ${url}: ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

// ------------------------------------------------------------------ the land cover and the photograph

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

// ------------------------------------------------------------------ the lithological map (a zip of an ASCII grid)

/** GLiM's classes, by their number in the grid. */
export const GLIM = ['', 'su', 'vb', 'ss', 'pb', 'sm', 'sc', 'va', 'mt', 'pa', 'vi', 'wb', 'py', 'pi', 'ev', 'nd', 'ig'] as const;
const zip = readFileSync(await fetchOnce('glim-0point5deg.zip', 'https://hdl.handle.net/10013/epic.39939.d001'));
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
const asc = unzip(zip, 'glim_wgs84_0point5deg.txt.asc').toString('latin1').split(/\r?\n/);
const head: Record<string, number> = {};
for (let k = 0; k < 6; k++) { const [key, v] = asc[k].trim().split(/\s+/); head[key.toLowerCase()] = Number(v); }
const GW = head.ncols, GH = head.nrows, glim = new Int16Array(GW * GH);
for (let j = 0; j < GH; j++) { const row = asc[6 + j].trim().split(/\s+/); for (let i = 0; i < GW; i++) glim[j * GW + i] = Number(row[i]); }
say(`pictures read: the photograph ${photo.w} × ${photo.h}, the land cover ${cover.w} × ${cover.h}, the rocks ${GW} × ${GH}`);

// ------------------------------------------------------------------ bare ground's colour by its rock

// Colours averaged in linear light (as light mixes), reported as a picture's (sRGB) colours.
const fromSrgb = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toSrgb = (v: number) => { const c = Math.max(0, Math.min(1, v)); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const LIN = Float64Array.from({ length: 256 }, (_, v) => fromSrgb(v / 255));
const W = photo.w, H = photo.h, sum = new Float64Array(17 * 3), wsum = new Float64Array(17), all = [0, 0, 0];
let allW = 0;
for (let j = 0; j < H; j++) {
  const lat = 90 - ((j + 0.5) * 180) / H, cl = Math.cos((lat * Math.PI) / 180);
  if (lat < -60) continue;
  for (let i = 0; i < W; i++) {
    const q = Math.floor((j * cover.h) / H) * cover.w + Math.floor((i * cover.w) / W);
    if (IGBP.get((cover.rgba[4 * q] << 16) | (cover.rgba[4 * q + 1] << 8) | cover.rgba[4 * q + 2]) !== 16) continue;
    const g = glim[Math.min(GH - 1, Math.floor(((90 - lat) / 180) * GH)) * GW + Math.min(GW - 1, Math.floor((((i + 0.5) / W) * 360) / 0.5))];
    if (!(g >= 1 && g <= 16) || g === 11 || g === 15 || g === 16) continue;
    const k = 4 * (j * W + i);
    for (let ch = 0; ch < 3; ch++) { const v = LIN[photo.rgba[k + ch]] * cl; sum[3 * g + ch] += v; all[ch] += v; }
    wsum[g] += cl; allW += cl;
  }
}
const colourOf = (s: ArrayLike<number>, w: number) => [0, 1, 2].map((ch) => Math.round(255 * toSrgb(s[ch] / w)));
const rows: string[] = [], table: Record<string, { colour: number[]; share: number }> = {};
for (let g = 1; g <= 16; g++) {
  if (!(wsum[g] > 0)) continue;
  const c = colourOf(sum.subarray(3 * g, 3 * g + 3), wsum[g]);
  table[GLIM[g]] = { colour: c, share: wsum[g] / allW };
  rows.push(`${GLIM[g].padEnd(3)} ${String(Math.round((1000 * wsum[g]) / allW) / 10).padStart(5)} %  ${c.join(', ')}`);
}
const mean = colourOf(all, allW);
say(`Bare ground (MODIS class 16) by its rock (GLiM), its share and its colour as photographed:\n${rows.join('\n')}\nall bare ground: ${mean.join(', ')}`);

// ------------------------------------------------------------------ bare ground by its slope and its height above the ground round about

// (The Earth's heights at the photograph's size, about 10 km: its slope, and its height above the mean within about 100 km.)
const { decodeTerrain } = await import('../src/terrain/grid.ts');
const { inflateSync } = await import('node:zlib');
const grid = await decodeTerrain(new Uint8Array(readFileSync(join(root, 'data/terrain/earth-4096.bin'))), (b) => new Uint8Array(inflateSync(b)));
const hAt = (i: number, j: number) => grid.data[Math.max(0, Math.min(H - 1, j)) * W + ((i % W) + W) % W] * grid.step;
// Steepness as the planets' ground has it (detail/ground.ts): the mean slope to the eight neighbours, the sea at its level.
const groundAt = (i: number, j: number) => Math.max(0, hAt(i, j));
function steepness(i: number, j: number, dx: number, dy: number): number {
  const h0 = groundAt(i, j);
  let sum = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (di || dj) sum += Math.abs(groundAt(i + di, j + dj) - h0) / Math.hypot(di * dx, dj * dy);
  return sum / 8;
}
// Box means of the heights over 21 × 21 pixels (about 200 km at the equator), by running sums along rows then columns.
const R = 10, rowSum = new Float64Array(W * H), box = new Float64Array(W * H);
for (let j = 0; j < H; j++) { let s = 0; for (let i = -R; i <= R; i++) s += hAt(i, j); for (let i = 0; i < W; i++) { rowSum[j * W + i] = s; s += hAt(i + R + 1, j) - hAt(i - R, j); } }
for (let i = 0; i < W; i++) { let s = 0; for (let j = -R; j <= R; j++) s += rowSum[Math.max(0, Math.min(H - 1, j)) * W + i]; for (let j = 0; j < H; j++) { box[j * W + i] = s / ((2 * R + 1) ** 2); s += rowSum[Math.min(H - 1, j + R + 1) * W + i] - rowSum[Math.max(0, j - R) * W + i]; } }
const SLOPES = [0, 0.002, 0.005, 0.01, 0.02, 0.04, Infinity], RELS = [-Infinity, -300, -100, 100, 300, 800, Infinity];
const bins = new Float64Array(SLOPES.length * RELS.length * 4);
for (let j = 1; j < H - 1; j++) {
  const lat = 90 - ((j + 0.5) * 180) / H, cl = Math.cos((lat * Math.PI) / 180);
  if (lat < -60 || lat > 60) continue;
  const dx = (2 * Math.PI * 6371e3 * cl) / W, dy = (Math.PI * 6371e3) / H;
  for (let i = 0; i < W; i++) {
    const q = Math.floor((j * cover.h) / H) * cover.w + Math.floor((i * cover.w) / W);
    if (IGBP.get((cover.rgba[4 * q] << 16) | (cover.rgba[4 * q + 1] << 8) | cover.rgba[4 * q + 2]) !== 16) continue;
    const h = hAt(i, j);
    if (h <= 0) continue;
    const slope = steepness(i, j, dx, dy), rel = h - box[j * W + i];
    const a = SLOPES.findIndex((s, k) => slope >= s && slope < SLOPES[k + 1]), b = RELS.findIndex((r, k) => rel >= r && rel < RELS[k + 1]), o = 4 * (a * RELS.length + b), k = 4 * (j * W + i);
    for (let ch = 0; ch < 3; ch++) bins[o + ch] += LIN[photo.rgba[k + ch]] * cl;
    bins[o + 3] += cl;
  }
}
say('\nBare ground by its slope (rows) and its height above the ground within about 100 km (columns): its colour as photographed, and its share');
say(`${'slope'.padEnd(14)}${RELS.slice(0, -1).map((r, k) => `${Number.isFinite(r) ? r : '…'} to ${Number.isFinite(RELS[k + 1]) ? RELS[k + 1] : '…'} m`.padStart(20)).join('')}`);
const total = bins.reduce((s, v, k) => (k % 4 === 3 ? s + v : s), 0);
for (let a = 0; a + 1 < SLOPES.length; a++) {
  let line = `${SLOPES[a]} to ${Number.isFinite(SLOPES[a + 1]) ? SLOPES[a + 1] : '…'}`.padEnd(14);
  for (let b = 0; b + 1 < RELS.length; b++) {
    const o = 4 * (a * RELS.length + b), w = bins[o + 3];
    line += (w > 0 ? `${colourOf(bins.subarray(o, o + 3), w).join(',')} ${((100 * w) / total).toFixed(1)}%` : '-').padStart(20);
  }
  say(line);
}

// ------------------------------------------------------------------ the numbers, for the planets' ground

/** Bare ground's colour at each slope (all heights above the ground round about together), from its rows of bins. */
const bySlope: Array<{ slope: number; colour: number[]; share: number }> = [];
for (let a = 0; a + 1 < SLOPES.length; a++) {
  const s3 = [0, 0, 0];
  let w = 0;
  for (let b = 0; b + 1 < RELS.length; b++) { const o = 4 * (a * RELS.length + b); for (let ch = 0; ch < 3; ch++) s3[ch] += bins[o + ch]; w += bins[o + 3]; }
  // (Each row at its slopes' middle on a log scale: the first from a tenth of its top, the last twice its bottom.)
  const lo = SLOPES[a] || SLOPES[a + 1] / 10, hi = Number.isFinite(SLOPES[a + 1]) ? SLOPES[a + 1] : 2 * SLOPES[a];
  bySlope.push({ slope: Math.sqrt(lo * hi), colour: colourOf(s3, w), share: w / total });
}
// Each rock's own part, beyond its slope. Rocks lie on ground of their own steepness (granite and lava in mountains,
// loose sediment in basins) and steep ground is darker whatever its rock, so a rock's colour as measured above holds
// some of its slope's. The part kept for a rock is its colour against what bare ground's slope alone gives where it
// lies (the planets' ground applies the slope's part already): the mean colour of bare ground times that ratio.
const { slopeFactor } = await import('../src/planet/life/rock-colours.ts');
const measuredSlope = { mean, slope: bySlope, rock: {} }, obs = new Float64Array(17 * 3), exp = new Float64Array(17 * 3), sf = [0, 0, 0];
for (let j = 1; j < H - 1; j++) {
  const lat = 90 - ((j + 0.5) * 180) / H, cl = Math.cos((lat * Math.PI) / 180);
  if (lat < -60) continue;
  const dx = (2 * Math.PI * 6371e3 * cl) / W, dy = (Math.PI * 6371e3) / H;
  for (let i = 0; i < W; i++) {
    const q = Math.floor((j * cover.h) / H) * cover.w + Math.floor((i * cover.w) / W);
    if (IGBP.get((cover.rgba[4 * q] << 16) | (cover.rgba[4 * q + 1] << 8) | cover.rgba[4 * q + 2]) !== 16 || hAt(i, j) <= 0) continue;
    const g = glim[Math.min(GH - 1, Math.floor(((90 - lat) / 180) * GH)) * GW + Math.min(GW - 1, Math.floor((((i + 0.5) / W) * 360) / 0.5))];
    if (!(g >= 1 && g <= 16) || g === 11 || g === 15 || g === 16) continue;
    slopeFactor(steepness(i, j, dx, dy), sf, measuredSlope);
    const k = 4 * (j * W + i);
    for (let ch = 0; ch < 3; ch++) { obs[3 * g + ch] += LIN[photo.rgba[k + ch]] * cl; exp[3 * g + ch] += fromSrgb(Math.min(1, (mean[ch] * sf[ch]) / 255)) * cl; }
  }
}
// (D281) Inland water as photographed: where NASA's land cover says water, on land in the Earth's heights (lakes and
// rivers wide enough to show at 500 m, not the sea), away from its shores (the cover's cells round about water too),
// north of 60° S.
const water = [0, 0, 0], classAt = (i: number, j: number) => {
  const q = Math.max(0, Math.min(cover.h - 1, Math.floor((j * cover.h) / H))) * cover.w + ((Math.floor((i * cover.w) / W) % cover.w) + cover.w) % cover.w;
  return IGBP.get((cover.rgba[4 * q] << 16) | (cover.rgba[4 * q + 1] << 8) | cover.rgba[4 * q + 2]);
};
let waterW = 0;
for (let j = 2; j < H - 2; j++) {
  const lat = 90 - ((j + 0.5) * 180) / H, cl = Math.cos((lat * Math.PI) / 180);
  if (lat < -60) continue;
  for (let i = 0; i < W; i++) {
    if (classAt(i, j) !== 17 || hAt(i, j) <= 0) continue;
    let shore = false;
    for (let dj = -2; dj <= 2 && !shore; dj += 2) for (let di = -2; di <= 2; di += 2) if (classAt(i + di, j + dj) !== 17) { shore = true; break; }
    if (shore) continue;
    const k = 4 * (j * W + i);
    for (let ch = 0; ch < 3; ch++) water[ch] += LIN[photo.rgba[k + ch]] * cl;
    waterW += cl;
  }
}
const inland = colourOf(water, waterW);
say(`\nInland water as photographed: ${inland.join(', ')}`);
const rockTable: Record<string, number[]> = {}, beyond: string[] = [];
for (let g = 1; g <= 16; g++) {
  if (!table[GLIM[g]] || !(exp[3 * g] > 0)) continue;
  rockTable[GLIM[g]] = [0, 1, 2].map((ch) => Math.round(255 * toSrgb((fromSrgb(mean[ch] / 255) * obs[3 * g + ch]) / exp[3 * g + ch])));
  beyond.push(`${GLIM[g].padEnd(3)} ${table[GLIM[g]].colour.join(', ').padEnd(14)} ${rockTable[GLIM[g]].join(', ')}`);
}
say(`\nEach rock's colour as measured, and its own part beyond its slope's (as the planets' ground uses it):\n${beyond.join('\n')}`);
writeFileSync(join(cache, 'rock-colours.json'), JSON.stringify({ mean, table: Object.fromEntries(Object.entries(rockTable).map(([k, c]) => [k, { colour: c, share: table[k].share, measured: table[k].colour }])) }, null, 1));
writeFileSync(join(root, 'src/planet/life/rock-colours.data.ts'), `// Bare ground's colours, measured from the real Earth (D280): written by scripts/fit-rock-colours.ts from the Earth's
// photograph (Sentinel-2 cloudless 2016 by EOX, CC BY 4.0) where NASA's MODIS land cover of 2016 says the land is bare,
// with the Global Lithological Map (Hartmann and Moosdorf 2012, CC BY 3.0) for its rock; and inland water where it says
// water (D281). Picture colours (sRGB, 0-255).
import type { BareGroundColours } from './rock-colours.ts';

export const BARE_GROUND: BareGroundColours = {
  mean: [${mean.join(', ')}],
  slope: [
${bySlope.map((r) => `    { slope: ${Number(r.slope.toPrecision(3))}, colour: [${r.colour.join(', ')}], share: ${Number(r.share.toFixed(3))} },`).join('\n')}
  ],
  rock: {
${Object.entries(rockTable).map(([k, c]) => `    ${k}: [${c.join(', ')}],`).join('\n')}
  },
};

/** (D281) Open inland water as photographed: where NASA's land cover says water on land (lakes, wide rivers), away from its shores. */
export const INLAND_WATER: readonly number[] = [${inland.join(', ')}];
`);
say(`\nWritten: src/planet/life/rock-colours.data.ts (${bySlope.map((r) => `${r.slope.toPrecision(2)}: ${r.colour.join(',')}`).join('; ')})`);
