// A planet's ground at 5 km (the Planet Studio's overhaul, Stage 2 step 13, first part, D278): its foundation's climate
// brought down to the relief (temperatures by height), each cell's kind of land by the engine's own rules and its
// colour measured from the Earth; and the rain over mountains tried with it (Smith and Barstad 2004).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { T, faceCells, faceDir, cellA, cellB, type V3 } from '../src/planet/detail/cube.ts';
import { groundSourceOf } from '../src/planet/detail/source.ts';
import { groundTile, readerOf, readAt, read, type GroundSource } from '../src/planet/detail/ground.ts';
import { coarseRelief, mountainRain } from '../src/planet/detail/mountain-rain.ts';
import { fft2 } from '../src/planet/detail/fft.ts';
import { BIOME_IDS } from '../src/planet/life/biomes.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';

/** An Earth-like planet's foundation (small: level 4), its ground's source and its heights against the sea. */
async function planet(vegetation: 'earth' | 'none' = 'earth') {
  const def = newDefinition('earthlike', 3);
  def.engine = 2; def.life.vegetation = vegetation;
  const params = { level: 4, durationMyr: 100, frameEveryMyr: 25, sea: true };
  const pipe = new Pipeline(new LocalExecutor());
  const src = await groundSourceOf(pipe, def, params);
  const sea = (await pipe.product('sea', def, params)).data, biomes = (await pipe.product('biomes', def, params)).data;
  return { def, src, heights: sea.heights as Int16Array, biome: biomes.biome as Uint8Array };
}
/** A tile's heights as the foundation's read smoothly (its relief with no detail of its own), plus `extra` (m) on land. */
function smoothTile(src: GroundSource, heights: Int16Array, level: number, face: number, x: number, y: number, extra = 0) {
  const N = faceCells(level), r = readerOf(src.meshLevel), p: V3 = [0, 0, 0], h = new Float32Array(T * T), near = new Int32Array(T * T);
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    faceDir(face, cellA(x * T + i, N), cellB(y * T + j, N), p);
    readAt(r, p);
    const v = read(r, heights);
    h[j * T + i] = v >= 0 ? v + extra : v;
    near[j * T + i] = r.hint;
  }
  return { h, near };
}

test('the Fourier transform: forward then back gives what it was; a wave is its one wavenumber', () => {
  const n = 64, re = new Float64Array(n * n), im = new Float64Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) re[j * n + i] = Math.cos((2 * Math.PI * 3 * i) / n);
  const was = Float64Array.from(re);
  fft2(re, im, n);
  // (cos 3x over a row: half its sum at wavenumbers +3 and −3 of the first row of wavenumbers, nothing elsewhere.)
  assert.ok(Math.abs(re[3] - (n * n) / 2) < 1e-6 && Math.abs(re[n - 3] - (n * n) / 2) < 1e-6);
  let other = 0;
  for (let k = 0; k < n * n; k++) if (k !== 3 && k !== n - 3) other = Math.max(other, Math.hypot(re[k], im[k]));
  assert.ok(other < 1e-6, `${other}`);
  fft2(re, im, n, true);
  assert.ok(re.every((v, k) => Math.abs(v - was[k]) < 1e-9) && im.every((v) => Math.abs(v) < 1e-9));
});

test('the ground at the foundation\'s own heights: the foundation\'s kinds of land; colours on land, none on the sea', async () => {
  const { src, heights, biome } = await planet();
  const level = 1, face = 0, x = 0, y = 1;
  const { h, near } = smoothTile(src, heights, level, face, x, y);
  const g = groundTile({ face, x, y, level, src, h, rain: null }, { kinds: true });
  let land = 0, same = 0, coloured = 0, seaBare = 0, sea = 0;
  for (let k = 0; k < T * T; k++) {
    const rgb = g.rgb[3 * k] + g.rgb[3 * k + 1] + g.rgb[3 * k + 2];
    if (h[k] < 0) { sea++; if (rgb === 0) seaBare++; continue; }
    land++;
    if (rgb > 0) coloured++;
    if (g.kind![k] === biome[near[k]]) same++;
  }
  assert.ok(land > 1000 && sea > 1000, `${land} land, ${sea} sea`);
  assert.equal(coloured, land, 'every land cell coloured');
  assert.equal(seaBare, sea, 'the sea left to the map');
  // (Read smoothly, the kinds' edges move a little from the cells' own: most land is the kind its nearest cell is.)
  assert.ok(same / land > 0.8, `${((100 * same) / land).toFixed(0)} % the nearest foundation cell's kind`);
});

test('temperatures fall with height at the planet\'s lapse rate: high ground is alpine and under snow', async () => {
  const { src, heights } = await planet();
  const level = 1, face = 0, x = 0, y = 1;
  const low = smoothTile(src, heights, level, face, x, y), high = smoothTile(src, heights, level, face, x, y, 3000);
  const a = groundTile({ face, x, y, level, src, h: low.h, rain: null }, { kinds: true, climate: true });
  const b = groundTile({ face, x, y, level, src, h: high.h, rain: null }, { kinds: true, climate: true });
  let worst = 0, warmLow = 0, cold = 0, land = 0;
  for (let k = 0; k < T * T; k++) {
    if (low.h[k] < 0) continue;
    land++;
    worst = Math.max(worst, Math.abs(a.warmest![k] - b.warmest![k] - 3 * src.lapse));
    if (a.warmest![k] >= 10) {
      warmLow++;
      const kind = BIOME_IDS[b.kind![k]];
      if (kind === 'alpine' || kind === 'ice' || kind === 'tundra' || kind === 'polarDesert' || kind === 'barren') cold++;
    }
  }
  assert.ok(land > 1000);
  assert.ok(worst < 1e-3, `3 km higher: ${(3 * src.lapse).toFixed(1)} K colder within ${worst.toExponential(1)} K`);
  // (Raised 3 km, land whose warmest month was 10 °C or more has, where it now falls below 10, no trees.)
  assert.ok(warmLow > 100 && cold > 0, `${cold} of ${warmLow} cells above the trees`);
  // Its rain is the foundation's (none moved).
  for (let k = 0; k < T * T; k += 97) if (low.h[k] >= 0) assert.ok(Math.abs(a.rain![k] - b.rain![k]) < 1e-3);
});

test('a planet with no plants: its ground is the kinds plants leave, not the measured green', async () => {
  const { src, heights } = await planet('none');
  assert.equal(src.measured, false);
  const level = 1, face = 0, x = 0, y = 1;
  const { h } = smoothTile(src, heights, level, face, x, y);
  const g = groundTile({ face, x, y, level, src, h, rain: null }, { kinds: true });
  const planted = new Set(['boreal', 'temperateRainforest', 'temperateForest', 'mediterranean', 'grassland', 'savanna', 'tropicalSeasonal', 'rainforest', 'wetland', 'swamp', 'tundra', 'steppe']);
  for (let k = 0; k < T * T; k++) if (h[k] >= 0) assert.ok(!planted.has(BIOME_IDS[g.kind![k]]), BIOME_IDS[g.kind![k]]);
});

test('rain over mountains (tried): wetter on the slope facing the wind, drier in its lee, the rain round about kept', () => {
  // A planet of even climate with the wind from the west, and a ridge from north to south across the middle of face 0.
  const meshLevel = 3, n = meshAt(meshLevel).n, fill = (v: number, k = 1) => new Float32Array(k * n).fill(v);
  const wind = new Float32Array(2 * n);
  for (let c = 0; c < n; c++) wind[2 * c] = 8;
  const src: GroundSource = {
    radiusKm: 6371, meshLevel, height: fill(0), frozen: fill(0), iceM: fill(0), temp: fill(15, 12), precip: fill(80, 12), sun: fill(300, 12),
    windJan: wind, windJul: wind, world: { second: true, dry: false, thin: false, life: { vegetation: 'earth' }, bareRock: [118, 106, 96], rules: [] },
    measured: true, lapse: 6.5, monthDays: 30.4, noSea: false,
  };
  const N = 256, data = new Float32Array(6 * N * N), p: V3 = [0, 0, 0];
  const R = 6371e3, cell = ((Math.PI / 2) * R) / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    faceDir(0, cellA(i, N), cellB(j, N), p);
    const xKm = (Math.atan2(p[1], p[0]) * R) / 1000;
    data[j * N + i] = 2000 * Math.exp(-((xKm / 60) ** 2));
  }
  const rain = mountainRain(src, coarseRelief({ N, data }, 1), 0);
  const row = N / 2, at = (km: number) => { const i = Math.round(N / 2 - 0.5 + (km * 1000) / cell); return rain.jan[row * N + i]; };
  assert.ok(at(-40) > 1.3, `west slope ${at(-40).toFixed(2)}`);
  assert.ok(at(60) < 0.8, `east of the crest ${at(60).toFixed(2)}`);
  // Far from the ridge, as the foundation had it; across it, about the rain round about.
  assert.ok(Math.abs(at(-900) - 1) < 0.05 && Math.abs(at(900) - 1) < 0.05, `${at(-900).toFixed(2)}, ${at(900).toFixed(2)}`);
  let sum = 0, k = 0;
  for (let km = -600; km <= 600; km += cell / 1000) { sum += at(km); k++; }
  assert.ok(Math.abs(sum / k - 1) < 0.1, `mean ${(sum / k).toFixed(2)}`);
});
