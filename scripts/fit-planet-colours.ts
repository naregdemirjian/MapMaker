// Measures the colours of planets' land from the real Earth (D273): for each kind of land plants, snow and ice make or
// leave, the colour the Earth has where the engine's own climate makes that kind of land and the land truly is of that
// kind, and how it changes with the climate among such places. Writes src/planet/life/earth-colours.data.ts (the
// colours) and test/fixtures/earth-colours-check.json (places the fit never saw, for the tests).
//
//   node --disable-warning=ExperimentalWarning scripts/fit-planet-colours.ts [--cache <folder>] [--pictures <folder>]
//
// Reads data/terrain/earth-4096.bin (the Earth's heights) and data/terrain/earth-photo-4096.webp (the Earth as
// photographed: Sentinel-2 cloudless 2016 by EOX IT Services GmbH, CC BY 4.0). Downloads once, into the cache folder
// (in the system's temporary folder unless given), NASA's MODIS land cover of 2016 from its Global Imagery Browse
// Services (GIBS; NASA's data are open, with no restrictions on their use) with the colour table its picture is drawn
// in, from which the picture's colours are read back as kinds of land cover (IGBP's classes). The pictures are decoded
// by the browser the interface tests use.
//
// How:
//  1. The Earth's land on the engine's mesh (level 7, cells of about 55 km): each cell's mean height; from the
//     photograph the mean colour of its land (in linear light, then as a picture's colour); from NASA's land cover how
//     much of it is fields and towns (croplands and towns whole, their mosaics with natural plants half), and how much
//     of it each kind of natural land cover.
//  2. The engine's second calculation over that land, as for a planet whose history ended in the Earth's land: a
//     history of one picture is given to the pipeline, which works out the sea's level, the climate, the water and
//     the kinds of land (biomes) from it as from any planet's.
//  3. The cells that are land to both and wild (under a third fields and towns): what the model reads of each
//     (colourInputs) and its colour; and whether NASA's land cover agrees with the engine's kind of land there (most of
//     the cell's land of the covers that kind of land is: forests for a forest, snow and ice for ice, bare ground or
//     open shrubs for a desert...). Where the engine's coarse climate puts a kind of land the Earth does not have there
//     (a rainforest where north-east Brazil and the Horn of Africa are dry), the photograph shows another kind's
//     colours; and where the photograph is not of the land the heights have (some of Antarctica's coasts), its colours
//     are not of the land at all. Measured where they agree, each kind of land is coloured as it truly looks.
//  4. For each kind of land with fifty such cells or more: its mean colour, how the colour changes with what is read
//     among its cells (a linear fit, held back towards the mean the more the fewer its cells: ridge regression), and
//     the range its colours keep to (5th to 95th percentile). Fitted on the cells outside one block in five of 12° by
//     12° (about 1,300 km); the blocks left out measure it against the biomes' colours as they were: where NASA's land
//     cover agrees with the engine (the colours' own measure), and on all the wild land (with the engine's climate's
//     own errors). Then each of six places is left out in turn and fitted without, to see how it does on land it never
//     saw.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeTerrain } from '../src/terrain/grid.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { rasterize } from '../src/planet/mesh/transfer.ts';
import { walkNearest } from '../src/planet/tectonics/plates.ts';
import { newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { BIOME_IDS } from '../src/planet/life/biomes.ts';
import { encodePNG } from '../src/export/png.ts';
import { colourInputs, measuredColour, steepGroundColour, STEEP_SLOPE, STEEP_MEASURED, COLOUR_INPUT_COUNT, MEASURED_KINDS, type ColourModel, type KindColours } from '../src/planet/life/earth-colours.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const cache = arg('--cache') ?? join(tmpdir(), 'mapmaker-earth-colours');
const pictures = arg('--pictures');
mkdirSync(cache, { recursive: true });
if (pictures) mkdirSync(pictures, { recursive: true });
/** The mesh level measured at; the fewest cells a kind of land is measured from; how strongly its fit is held back. */
const LEVEL = 7, LEAST_CELLS = 50, RIDGE = 10;
const t0 = performance.now();
const say = (s: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${s}`);
const toSrgb = (v: number) => { const c = Math.max(0, Math.min(1, v)); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const fromSrgb = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

// ------------------------------------------------------------------ 1. NASA's land cover of 2016

async function fetchOnce(name: string, url: string): Promise<string> {
  const file = join(cache, name);
  if (existsSync(file)) return file;
  for (let tries = 0; ; tries++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`${res.status}`);
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      return file;
    } catch (e) {
      if (tries >= 3) throw new Error(`${name} could not be had from ${url}: ${e}`);
      await new Promise((ok) => setTimeout(ok, 2000 * 2 ** tries));
    }
  }
}
const coverFile = await fetchOnce('igbp-2016.png', 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&STYLES=&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=2048&HEIGHT=1024&FORMAT=image/png&LAYERS=MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual&TIME=2016-01-01');
const coverTable = readFileSync(await fetchOnce('igbp.xml', 'https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_IGBP_Land_Cover_Type.xml'), 'utf8');
/** The table's colours to its kinds of land cover. */
const IGBP = new Map<number, number>();
for (const m of coverTable.matchAll(/<ColorMapEntry([^>]*)\/>/g)) {
  const rgb = /rgb="(\d+),(\d+),(\d+)"/.exec(m[1]), v = /sourceValue="(\d+)"/.exec(m[1]);
  if (rgb && v && !/nodata="true"/.test(m[1])) IGBP.set((+rgb[1] << 16) | (+rgb[2] << 8) | +rgb[3], +v[1]);
}

// The pictures decoded by the tests' browser (RGBA, as stored).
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
say(`pictures decoded: the photograph ${photo.w} × ${photo.h}, NASA's land cover ${cover.w} × ${cover.h} (${IGBP.size} kinds)`);
// The land cover at each place of NASA's picture (IGBP's class, 1 to 16; 0 for water or nothing read: the table gives
// water as "0,17", read as no class) and its fields and towns (NaN where there is no land cover).
const NW = cover.w, NH = cover.h, fields = new Float32Array(NW * NH).fill(NaN), landCover = new Uint8Array(NW * NH);
for (let k = 0; k < NW * NH; k++) {
  const cls = IGBP.get((cover.rgba[4 * k] << 16) | (cover.rgba[4 * k + 1] << 8) | cover.rgba[4 * k + 2]);
  // (Croplands 12 and urban 13; the mosaic of crops and natural plants, 14, as half; water 0 and 17 not land.)
  if (cls === undefined || cls < 1 || cls > 16) continue;
  landCover[k] = cls;
  fields[k] = cls === 12 || cls === 13 ? 1 : cls === 14 ? 0.5 : 0;
}
/**
 * The kinds of NASA's land cover (IGBP's classes) each kind of land is: 1 evergreen needleleaf forest, 2 evergreen
 * broadleaf forest, 3 deciduous needleleaf forest, 4 deciduous broadleaf forest, 5 mixed forest, 6 closed shrubs,
 * 7 open shrubs, 8 woody savanna, 9 savanna, 10 grassland, 11 permanent wetland, 15 snow and ice, 16 bare ground.
 * (Where the boreal forest thins, NASA's land cover calls it savanna; tundra is open shrubs, grass and bare ground.)
 */
const AGREES: Record<(typeof MEASURED_KINDS)[number], readonly number[]> = {
  ice: [15], polarDesert: [16, 7, 10], tundra: [7, 10, 16, 11, 9], alpine: [10, 16, 7, 6], boreal: [1, 3, 5, 8, 9],
  temperateRainforest: [1, 2, 5], temperateForest: [1, 2, 4, 5, 8], mediterranean: [6, 7, 8, 9], grassland: [10, 9],
  steppe: [10, 7, 16], desert: [16, 7], savanna: [8, 9, 10], tropicalSeasonal: [2, 4, 8], rainforest: [2],
  wetland: [11, 1, 3, 5, 8], swamp: [11, 2],
};

// ------------------------------------------------------------------ 2. The Earth's land on the mesh

const grid = await decodeTerrain(new Uint8Array(readFileSync(join(root, 'data/terrain/earth-4096.bin'))), (b) => new Uint8Array(inflateSync(b)));
if (grid.width !== photo.w || grid.height !== photo.h) throw new Error('The photograph and the heights are not laid alike.');
const mesh = meshAt(LEVEL), n = mesh.n, W = grid.width, H = grid.height;
const all = new Float64Array(n), sumH = new Float64Array(n), land = new Float64Array(n), lin = new Float64Array(3 * n);
const fieldW = new Float64Array(n), fieldSum = new Float64Array(n), coverShare = new Float64Array(17 * n);
// (D347) Each land pixel's cell, and its steepness as the planets' ground has it (detail/ground.ts): the mean slope to
// its eight neighbours (about 10 km away), the sea at its level.
const cellOfPixel = new Int32Array(W * H).fill(-1), slopeOfPixel = new Float32Array(W * H);
const groundAt = (i: number, j: number) => Math.max(0, grid.data[Math.max(0, Math.min(H - 1, j)) * W + ((i % W) + W) % W] * grid.step);
function steepness(i: number, j: number, dx: number, dy: number): number {
  const h0 = groundAt(i, j);
  let sum = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (di || dj) sum += Math.abs(groundAt(i + di, j + dj) - h0) / Math.hypot(di * dx, dj * dy);
  return sum / 8;
}
const PIXEL_M = (Math.PI * 6_371_000) / H;
const SRGB = Float64Array.from({ length: 256 }, (_, v) => fromSrgb(v / 255));
let cell = 0, rowStart = 0;
for (let j = 0; j < H; j++) {
  const lat = Math.PI / 2 - ((j + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
  cell = rowStart;
  for (let i = 0; i < W; i++) {
    const lon = ((i + 0.5) / W) * 2 * Math.PI - Math.PI;
    cell = walkNearest(mesh, cl * Math.cos(lon), cl * Math.sin(lon), sl, cell);
    if (i === 0) rowStart = cell;
    const k = j * W + i, h = grid.data[k] * grid.step;
    all[cell] += cl; sumH[cell] += h * cl;
    if (h <= 0) continue;
    land[cell] += cl;
    cellOfPixel[k] = cell; slopeOfPixel[k] = steepness(i, j, PIXEL_M * Math.max(0.05, cl), PIXEL_M);
    for (let ch = 0; ch < 3; ch++) lin[3 * cell + ch] += SRGB[photo.rgba[4 * k + ch]] * cl;
    const q = (j >> 1) * NW + (i >> 1);
    if (landCover[q]) { fieldW[cell] += cl; fieldSum[cell] += fields[q] * cl; coverShare[17 * cell + landCover[q]] += cl; }
  }
}
say(`the Earth's land on the mesh (level ${LEVEL}, ${n} cells)`);

// ------------------------------------------------------------------ 3. The engine over the Earth's land

const def = newDefinition('earthlike', 1);
const params = { level: LEVEL, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const heights = new Int16Array(n), kinds = new Uint8Array(n);
for (let c = 0; c < n; c++) {
  const h = all[c] > 0 ? sumH[c] / all[c] : 0;
  heights[c] = Math.max(-32_000, Math.min(32_000, Math.round(h)));
  kinds[c] = h > -2000 ? 2 : 1;
}
const pipe = new Pipeline(new LocalExecutor());
pipe.adopt('the Earth', [{ key: pipe.keyOf('tectonics', def, params), data: { times: Float64Array.of(0), heights, frameSea: Float64Array.of(0), kinds } }]);
const sea = (await pipe.product('sea', def, params)).data;
const climate = (await pipe.product('climate', def, params)).data, water = (await pipe.product('water', def, params)).data;
const biomes = (await pipe.product('biomes', def, params)).data;
{
  let t = 0, a = 0;
  for (let c = 0; c < n; c++) { t += (climate.annual as Float32Array)[c] * mesh.area[c]; a += mesh.area[c]; }
  say(`the engine over the Earth's land: its sea at ${Math.round(sea.level as number)} m on the heights given, over ${Math.round(100 * (sea.share as number))} % of it; ${(t / a).toFixed(1)} °C on average`);
}

// ------------------------------------------------------------------ 4. The cells measured

const biome = biomes.biome as Uint8Array, today = biomes.colour as Uint8Array;
const measured = new Set(MEASURED_KINDS.map((k) => BIOME_IDS.indexOf(k)));
const cells: number[] = [];
for (let c = 0; c < n; c++) {
  if (all[c] <= 0 || land[c] / all[c] < 0.85 || !measured.has(biome[c])) continue;
  if (fieldW[c] > 0 && fieldSum[c] / fieldW[c] >= 1 / 3) continue;
  cells.push(c);
}
const N = cells.length, D = COLOUR_INPUT_COUNT;
const X = new Float64Array(N * D), Y = new Float64Array(N * 3), K = new Int32Array(N), lonOf = new Float64Array(N), latOf = new Float64Array(N);
/** Whether NASA's land cover agrees with the engine's kind of land in the sample's cell (most of its land of those covers). */
const agrees = new Uint8Array(N);
const xs = new Float64Array(D);
for (let s = 0; s < N; s++) {
  const c = cells[s];
  colourInputs(c, n, climate.monthly as Float32Array, climate.precipMonthly as Float32Array, climate.ice as Float32Array, water.pet as Float32Array, water.ice as Float32Array, xs);
  X.set(xs, s * D);
  for (let ch = 0; ch < 3; ch++) Y[3 * s + ch] = toSrgb(lin[3 * c + ch] / land[c]);
  K[s] = biome[c];
  lonOf[s] = (mesh.lon[c] * 180) / Math.PI; latOf[s] = (mesh.lat[c] * 180) / Math.PI;
  let share = 0;
  for (const cls of AGREES[BIOME_IDS[biome[c]] as (typeof MEASURED_KINDS)[number]]) share += coverShare[17 * c + cls];
  agrees[s] = fieldW[c] > 0 && share / fieldW[c] >= 0.5 ? 1 : 0;
}
const blockOf = (s: number) => Math.floor((lonOf[s] + 180) / 12) + 30 * Math.floor((latOf[s] + 90) / 12);
const heldOut = (s: number) => ((Math.imul(blockOf(s) + 1, 2654435761) >>> 0) % 5) === 0;
const train: number[] = [], check: number[] = [];
for (let s = 0; s < N; s++) (heldOut(s) ? check : train).push(s);
const trainAgreeing = train.filter((s) => agrees[s]), checkAgreeing = check.filter((s) => agrees[s]);
say(`${N} wild land cells of the kinds measured (${check.length} in the blocks left out); NASA's land cover agrees with the engine's kind of land in ${trainAgreeing.length + checkAgreeing.length} (${checkAgreeing.length} left out)`);

// ------------------------------------------------------------------ 5. The fit

/** Solves A x = b (A m × m by row; symmetric, positive definite). */
function solve(A: number[], b: number[], m: number): number[] {
  const a = A.slice(), x = b.slice();
  for (let i = 0; i < m; i++) {
    for (let r = i + 1; r < m; r++) {
      const f = a[r * m + i] / a[i * m + i];
      for (let c = i; c < m; c++) a[r * m + c] -= f * a[i * m + c];
      x[r] -= f * x[i];
    }
  }
  for (let i = m - 1; i >= 0; i--) { let v = x[i]; for (let c = i + 1; c < m; c++) v -= a[i * m + c] * x[c]; x[i] = v / a[i * m + i]; }
  return x;
}
const r6 = (v: number) => +v.toPrecision(6);
function fit(samples: number[]): ColourModel {
  const mean = Array.from({ length: D }, (_, d) => samples.reduce((t, s) => t + X[s * D + d], 0) / samples.length);
  const spread = mean.map((mu, d) => Math.sqrt(samples.reduce((t, s) => t + (X[s * D + d] - mu) ** 2, 0) / samples.length) || 1);
  const z = (s: number, d: number) => (X[s * D + d] - mean[d]) / spread[d];
  const out: Record<string, KindColours> = {};
  for (const b of measured) {
    const here = samples.filter((s) => K[s] === b), m = here.length;
    if (m < LEAST_CELLS) continue;
    const at = Array.from({ length: D }, (_, d) => here.reduce((t, s) => t + z(s, d), 0) / m);
    const colour = [0, 1, 2].map((ch) => here.reduce((t, s) => t + Y[3 * s + ch], 0) / m);
    const lam = RIDGE * (1 + 2000 / m), A = new Array(D * D).fill(0);
    for (const s of here) for (let i = 0; i < D; i++) for (let j = 0; j < D; j++) A[i * D + j] += (z(s, i) - at[i]) * (z(s, j) - at[j]);
    for (let i = 0; i < D; i++) A[i * D + i] += lam;
    const change = new Array(3 * D).fill(0);
    for (let ch = 0; ch < 3; ch++) {
      const w = solve(A, Array.from({ length: D }, (_, i) => here.reduce((t, s) => t + (z(s, i) - at[i]) * (Y[3 * s + ch] - colour[ch]), 0)), D);
      for (let d = 0; d < D; d++) change[3 * d + ch] = w[d];
    }
    const pct = (ch: number, q: number) => { const v = here.map((s) => Y[3 * s + ch]).sort((x, y) => x - y); return v[Math.min(m - 1, Math.max(0, Math.round(q * (m - 1))))]; };
    out[BIOME_IDS[b]] = { cells: m, colour: colour.map(r6), at: at.map(r6), change: change.map(r6), lo: [0, 1, 2].map((ch) => r6(pct(ch, 0.05))), hi: [0, 1, 2].map((ch) => r6(pct(ch, 0.95))) };
  }
  return { mean: mean.map(r6), spread: spread.map(r6), kinds: out };
}
/** Through the app's own code: the colours (0 to 1) the measured colours give the samples, or the biomes' colours where a kind is not measured. */
function seen(model: ColourModel, samples: number[]): Float64Array {
  const rgb = new Float64Array(3 * samples.length);
  samples.forEach((s, i) => { const c = measuredColour(BIOME_IDS[K[s]], X.subarray(s * D, s * D + D), model); for (let ch = 0; ch < 3; ch++) rgb[3 * i + ch] = (c ? c[ch] : today[3 * cells[s] + ch]) / 255; });
  return rgb;
}
/** How much of the colours' variety a guess explains, and its error (of 255). */
function score(rgb: Float64Array, samples: number[]): { explained: number; error: number } {
  const mean = [0, 0, 0];
  samples.forEach((s) => { for (let ch = 0; ch < 3; ch++) mean[ch] += Y[3 * s + ch] / samples.length; });
  let err = 0, vari = 0;
  samples.forEach((s, i) => { for (let ch = 0; ch < 3; ch++) { err += (rgb[3 * i + ch] - Y[3 * s + ch]) ** 2; vari += (Y[3 * s + ch] - mean[ch]) ** 2; } });
  return { explained: +(1 - err / vari).toFixed(3), error: +(255 * Math.sqrt(err / (3 * samples.length))).toFixed(1) };
}
const todays = (samples: number[]) => Float64Array.from({ length: 3 * samples.length }, (_, k) => today[3 * cells[samples[Math.floor(k / 3)]] + (k % 3)] / 255);
const mean255 = (rgb: Float64Array) => [0, 1, 2].map((ch) => { let t = 0; for (let i = ch; i < rgb.length; i += 3) t += rgb[i]; return Math.round((255 * t) / (rgb.length / 3)); });
const photoOf = (samples: number[]) => Float64Array.from(samples.flatMap((s) => [Y[3 * s], Y[3 * s + 1], Y[3 * s + 2]]));

const model = fit(trainAgreeing);

// ------------------------------------------------------------------ 5b. Steep ground (D347)
//
// Within a kind of land the colour changes with the ground's steepness too, at the photograph's own pixels (about
// 10 km): steep ground is bare rock, scree and shadow. Measured at the wild pixels of the cells above: each kind's
// steep ground's mean colour, and how far the kind's ground goes from its colour by the climate to that colour as it
// steepens (the least squares share, its slope over STEEP_SLOPE). Judged at the pixels of the blocks left out.
// (On all the wild land of a kind by the engine's climate, whatever NASA's land cover has there: mountains in dry
// lands have rain of their own, which the engine's climate has not, and what grows by it is part of how the Earth's
// steep ground looks under that climate. With the cells where the land cover agrees alone, steep desert came out
// pale, 183, 159, 118, and the Earth test's hot desert mountains worse than before, error 90 against 80; so, 64.)
const sampleOf = new Int32Array(n).fill(-1);
for (let s = 0; s < N; s++) sampleOf[cells[s]] = s;
const given = new Float32Array(3 * N);
for (let s = 0; s < N; s++) { const c = measuredColour(BIOME_IDS[K[s]], X.subarray(s * D, s * D + D), model); if (c) given.set(c, 3 * s); }
const LEAST_STEEP = 300, NB = BIOME_IDS.length;
const steepSum = new Float64Array(3 * NB), steepW = new Float64Array(NB), steepN = new Int32Array(NB);
/** Calls `f` for each wild pixel of the cells measured: its sample, pixel, weight and slope. */
function wildPixels(f: (s: number, k: number, w: number, slope: number) => void): void {
  for (let j = 0; j < H; j++) {
    const w = Math.cos(Math.PI / 2 - ((j + 0.5) / H) * Math.PI);
    for (let i = 0; i < W; i++) {
      const k = j * W + i, c = cellOfPixel[k], q = (j >> 1) * NW + (i >> 1);
      if (c < 0 || !landCover[q] || fields[q] !== 0) continue;
      const s = sampleOf[c];
      if (s >= 0) f(s, k, w, slopeOfPixel[k]);
    }
  }
}
wildPixels((s, k, w, slope) => {
  if (heldOut(s) || slope < STEEP_MEASURED) return;
  const b = K[s];
  steepN[b]++; steepW[b] += w;
  for (let ch = 0; ch < 3; ch++) steepSum[3 * b + ch] += w * photo.rgba[4 * k + ch];
});
const num = new Float64Array(NB), den = new Float64Array(NB);
wildPixels((s, k, w, slope) => {
  const b = K[s];
  if (heldOut(s) || steepN[b] < LEAST_STEEP) return;
  const t = Math.min(1, slope / STEEP_SLOPE);
  for (let ch = 0; ch < 3; ch++) {
    const d = t * (steepSum[3 * b + ch] / steepW[b] - given[3 * s + ch]);
    num[b] += w * d * (photo.rgba[4 * k + ch] - given[3 * s + ch]); den[b] += w * d * d;
  }
});
for (const b of measured) {
  const kind = model.kinds[BIOME_IDS[b]] as (KindColours & { steep?: number[]; steepShare?: number }) | undefined;
  if (!kind || steepN[b] < LEAST_STEEP) continue;
  const share = +Math.max(0, Math.min(1, num[b] / den[b])).toFixed(2), steep = [0, 1, 2].map((ch) => steepSum[3 * b + ch] / steepW[b]);
  say(`  steep ground of ${BIOME_IDS[b].padEnd(20)} ${String(steepN[b]).padStart(6)} pixels: ${steep.map(Math.round).join(', ')}; its ground goes ${Math.round(100 * share)} % of the way there`);
  if (share >= 0.1) { kind.steep = steep.map((v) => r6(v / 255)); kind.steepShare = share; }
}
const steepCheck = { n: 0, w: 0, before: 0, after: 0 }, allCheck = { n: 0, w: 0, before: 0, after: 0 }, mixedTo = [0, 0, 0];
wildPixels((s, k, w, slope) => {
  if (!heldOut(s)) return;
  const base = [given[3 * s], given[3 * s + 1], given[3 * s + 2]], got = steepGroundColour(BIOME_IDS[K[s]], base, slope, mixedTo, model);
  let e0 = 0, e1 = 0;
  for (let ch = 0; ch < 3; ch++) { e0 += (base[ch] - photo.rgba[4 * k + ch]) ** 2; e1 += (got[ch] - photo.rgba[4 * k + ch]) ** 2; }
  for (const t of slope >= 0.012 ? [steepCheck, allCheck] : [allCheck]) { t.n++; t.w += 3 * w; t.before += w * e0; t.after += w * e1; }
});
const rms = (t: { w: number; before: number; after: number }) => [+Math.sqrt(t.before / t.w).toFixed(1), +Math.sqrt(t.after / t.w).toFixed(1)];
say(`steep ground at the pixels of the blocks left out (slopes of 0.012 and more, ${steepCheck.n} pixels): error ${rms(steepCheck)[0]} by the climate alone, ${rms(steepCheck)[1]} with steep ground's colours; all ${allCheck.n} pixels: ${rms(allCheck)[0]} and ${rms(allCheck)[1]}`);
const result = score(seen(model, checkAgreeing), checkAgreeing), before = score(todays(checkAgreeing), checkAgreeing);
const whole = score(seen(model, check), check), wholeBefore = score(todays(check), check);
say(`on the blocks left out, where NASA's land cover agrees: ${Math.round(100 * result.explained)} % of the colours' variety explained (error ${result.error}); the biomes' colours ${Math.round(100 * before.explained)} % (error ${before.error})`);
say(`on all their wild land: ${Math.round(100 * whole.explained)} % (error ${whole.error}); the biomes' colours ${Math.round(100 * wholeBefore.explained)} % (error ${wholeBefore.error})`);
for (const [kind, k] of Object.entries(model.kinds)) say(`  ${kind.padEnd(20)} ${String(k.cells).padStart(5)} cells: ${k.colour.map((v) => Math.round(255 * v)).join(', ')} (from ${k.lo.map((v) => Math.round(255 * v)).join(', ')} to ${k.hi.map((v) => Math.round(255 * v)).join(', ')})`);

// Places as the colours kept give them, and places left out of the fit in turn.
const box = (x0: number, x1: number, y0: number, y1: number) => (s: number) => lonOf[s] >= x0 && lonOf[s] <= x1 && latOf[s] >= y0 && latOf[s] <= y1;
const REGIONS: Array<[string, number, number, number, number]> = [
  ['the Amazon', -75, -50, -12, 4], ['the Congo', 12, 28, -5, 5], ['Siberia', 60, 140, 52, 70], ['Canada', -125, -60, 50, 65],
  ['the Sahara', -10, 30, 18, 30], ['Australia', 120, 150, -32, -18], ['Iran', 48, 62, 27, 37], ['the Caucasus', 38, 50, 38, 44], ['Tibet', 78, 100, 29, 36],
];
for (const [name, x0, x1, y0, y1] of REGIONS) {
  const here = [...Array(N).keys()].filter(box(x0, x1, y0, y1));
  if (here.length) say(`${name} (${here.length} cells): photographed ${mean255(photoOf(here))}, given ${mean255(seen(model, here))}, the biomes' colours ${mean255(todays(here))}`);
}
const PLACES: Array<[string, number, number, number, number]> = [
  ['Australia', 110, 155, -45, -10], ['the Sahara', -18, 35, 15, 35], ['Iran', 44, 64, 25, 40],
  ['Siberia', 60, 140, 50, 75], ['the Amazon', -80, -45, -15, 8], ['Armenia and the Caucasus', 38, 50, 37, 44],
];
const leftOut: Record<string, { error: number; real: number[]; given: number[]; biomes: number[] }> = {};
for (const [name, x0, x1, y0, y1] of PLACES) {
  const inside = box(x0, x1, y0, y1), here = [...Array(N).keys()].filter(inside);
  const got = seen(fit(trainAgreeing.filter((s) => !inside(s))), here);
  leftOut[name] = { error: score(got, here).error, real: mean255(photoOf(here)), given: mean255(got), biomes: mean255(todays(here)) };
  say(`${name} left out: its mean colour ${leftOut[name].real} given as ${leftOut[name].given} (the biomes' colours: ${leftOut[name].biomes}); error ${leftOut[name].error} (the biomes' ${score(todays(here), here).error})`);
}

// ------------------------------------------------------------------ 6. What is written

const date = new Date().toISOString().slice(0, 10);
const kindsText = Object.entries(model.kinds).map(([kind, k]) => `    ${kind}: ${JSON.stringify(k)},`).join('\n');
writeFileSync(join(root, 'src/planet/life/earth-colours.data.ts'), `// The colours of planets' land, measured from the real Earth (D273): written by scripts/fit-planet-colours.ts on
// ${date}; not to be edited by hand. Measured on the Earth as photographed (Sentinel-2 cloudless 2016 by EOX IT
// Services GmbH, CC BY 4.0), on wild land whose cover (NASA's MODIS land cover of 2016) is of the kind of land the
// engine's own climate over the Earth's land makes there (level ${LEVEL}, ${trainAgreeing.length} cells). On such land in the blocks left out of
// the fit they explain ${Math.round(100 * result.explained)} % of the colours' variety (error ${result.error} of 255), where the biomes' colours before them
// explained ${Math.round(100 * before.explained)} % (error ${before.error}); on all the wild land there, with the engine's climate's own errors, ${Math.round(100 * whole.explained)} % (error ${whole.error})
// against ${Math.round(100 * wholeBefore.explained)} % (error ${wholeBefore.error}). (D347) Each kind's steep ground: its colour at the photograph's pixels (about
// 10 km) of slopes of ${STEEP_MEASURED} and more, and how far its ground goes there as it steepens; at the pixels left out, on slopes
// of 0.012 and more, the error is ${rms(steepCheck)[1]} with them and ${rms(steepCheck)[0]} by the climate alone.
import type { ColourModel } from './earth-colours.ts';

export const EARTH_COLOURS: ColourModel = {
  mean: ${JSON.stringify(model.mean)},
  spread: ${JSON.stringify(model.spread)},
  kinds: {
${kindsText}
  },
};
`);
// Places for the tests: up to 1,500 of the cells left out, their kind, what the model reads of each and how each looks.
const pick = check.filter((_, i) => i % Math.max(1, Math.floor(check.length / 1500)) === 0).slice(0, 1500);
mkdirSync(join(root, 'test/fixtures'), { recursive: true });
writeFileSync(join(root, 'test/fixtures/earth-colours-check.json'), JSON.stringify({
  about: `Wild land cells of the Earth (level ${LEVEL}) the fit of ${date} never saw: their kind of land by the engine's climate over the Earth, whether NASA's land cover agrees with it, what the model reads of each (colourInputs), its colour as photographed (Sentinel-2 cloudless 2016 by EOX, CC BY 4.0) and in the biomes' colours before (scripts/fit-planet-colours.ts).`,
  kinds: pick.map((s) => BIOME_IDS[K[s]]),
  agrees: pick.map((s) => agrees[s]),
  inputs: pick.map((s) => Array.from(X.subarray(s * D, s * D + D), (v) => +v.toPrecision(5))),
  photo: pick.map((s) => [0, 1, 2].map((ch) => Math.round(255 * Y[3 * s + ch]))),
  biomes: pick.map((s) => [0, 1, 2].map((ch) => today[3 * cells[s] + ch])),
  fit: {
    explained: result.explained, error: result.error, biomesExplained: before.explained, biomesError: before.error,
    all: { explained: whole.explained, error: whole.error, biomesExplained: wholeBefore.explained, biomesError: wholeBefore.error }, leftOut,
  },
}));
say(`written: the colours, and ${pick.length} places for the tests`);

// Pictures (to look at): the Earth's land as photographed, as measured, as the biomes' colours were.
if (pictures) {
  const PW = 1024, PH = 512, x = new Float64Array(D);
  const draw = (colour: (c: number) => readonly number[] | null, file: string) => {
    const chans = [0, 1, 2].map((ch) => rasterize(mesh, Float32Array.from({ length: n }, (_, c) => (colour(c) ?? [10, 30, 60])[ch]), PW, PH));
    const rgba = new Uint8Array(4 * PW * PH);
    for (let k = 0; k < PW * PH; k++) { for (let ch = 0; ch < 3; ch++) rgba[4 * k + ch] = Math.max(0, Math.min(255, Math.round(chans[ch][k]))); rgba[4 * k + 3] = 255; }
    writeFileSync(join(pictures, file), encodePNG(PW, PH, rgba));
  };
  const landCell = (c: number) => all[c] > 0 && land[c] / all[c] >= 0.5;
  draw((c) => (landCell(c) ? [0, 1, 2].map((ch) => 255 * toSrgb(lin[3 * c + ch] / land[c])) : null), 'earth-photographed.png');
  draw((c) => {
    if (!landCell(c)) return null;
    colourInputs(c, n, climate.monthly as Float32Array, climate.precipMonthly as Float32Array, climate.ice as Float32Array, water.pet as Float32Array, water.ice as Float32Array, x);
    return measuredColour(BIOME_IDS[biome[c]], x, model) ?? [today[3 * c], today[3 * c + 1], today[3 * c + 2]];
  }, 'earth-measured.png');
  draw((c) => (landCell(c) ? [today[3 * c], today[3 * c + 1], today[3 * c + 2]] : null), 'earth-biomes.png');
  say(`pictures in ${pictures}`);
}
