// A planet's ground at 5 km (the Planet Studio's overhaul, Stage 2 step 13, first part, D278): its foundation's climate
// brought down to the relief (temperatures by height), each cell's kind of land by the engine's own rules and its
// colour measured from the Earth; bare ground by its slope and rock (D280); and the rain over mountains tried with it
// (Smith and Barstad 2004); the ground at 2.5 km for the High quality (D284).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { T, faceCells, faceDir, cellA, cellB, type V3 } from '../src/planet/detail/cube.ts';
import { groundSourceOf } from '../src/planet/detail/source.ts';
import { groundTile, frozenSea, corridorPatch, steepnessAt, readerOf, readAt, read, type GroundSource } from '../src/planet/detail/ground.ts';
import { CRUST } from '../src/planet/tectonics/plates.ts';
import { coarseRelief, mountainRain } from '../src/planet/detail/mountain-rain.ts';
import { fft2 } from '../src/planet/detail/fft.ts';
import { BIOME_IDS } from '../src/planet/life/biomes.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { slopeFactor, rockGroundColour } from '../src/planet/life/rock-colours.ts';
import { measuredLandColour } from '../src/planet/life/kind.ts';
import { colourInputs, steepGroundColour } from '../src/planet/life/earth-colours.ts';
import { BARE_GROUND } from '../src/planet/life/rock-colours.data.ts';
import { EARTH_COLOURS } from '../src/planet/life/earth-colours.data.ts';
import { WATER } from '../src/planet/water/hydrology.ts';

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
  const level = 1, face = 1, x = 1, y = 1;   // (a tile half land, in low latitudes, on D319's planet)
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
  // (D295: with wide lowlands, where kinds change over short distances, a little less of it than on the higher land before.)
  // (D298: the test planet's land lies in narrower pieces, more of it beside the sea or another kind.)
  assert.ok(same / land > 0.5, `${((100 * same) / land).toFixed(0)} % the nearest foundation cell's kind`);
});

test('temperatures fall with height at the planet\'s lapse rate: high ground is alpine and under snow', async () => {
  const { src, heights } = await planet();
  const level = 1, face = 1, x = 1, y = 1;   // (a tile half land, in low latitudes, on D319's planet)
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
  const level = 1, face = 1, x = 1, y = 1;   // (a tile half land, in low latitudes, on D319's planet)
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

/** A planet of even climate everywhere (level-3 mesh): `temp` °C and `rain` mm in every month. */
function evenSource(temp: number, rain: number): GroundSource {
  const meshLevel = 3, n = meshAt(meshLevel).n, fill = (v: number, k = 1) => new Float32Array(k * n).fill(v);
  return {
    radiusKm: 6371, meshLevel, height: fill(300), frozen: fill(0), iceM: fill(0), temp: fill(temp, 12), precip: fill(rain, 12), sun: fill(400, 12),
    windJan: fill(0, 2), windJul: fill(0, 2), world: { second: true, dry: false, thin: false, life: { vegetation: 'earth' }, bareRock: [118, 106, 96], rules: [] },
    measured: true, lapse: 6.5, monthDays: 30.4, noSea: false,
  };
}
/** A tile half flat (left) and half ridges as steep as `slope` (right: a zigzag rising and falling 8 cells at a time). */
function halfSteep(slope: number, cellM: number) {
  const h = new Float32Array(T * T);
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const t = (i - T / 2) % 16; h[j * T + i] = i < T / 2 ? 300 : 300 + (t < 8 ? t : 16 - t) * cellM * slope; }
  return h;
}
const brightness = (rgb: Uint8Array, k: number) => rgb[3 * k] + rgb[3 * k + 1] + rgb[3 * k + 2];

test('bare ground as measured on the Earth (D280): flat ground paler than the mean, steep rock darker; basalt darker than limestone', () => {
  const flat = slopeFactor(0.0005, [0, 0, 0]), steep = slopeFactor(0.08, [0, 0, 0]);
  assert.ok(flat.every((f) => f > 1.03) && steep.every((f) => f < 0.85), `${flat.map((f) => f.toFixed(2))} ${steep.map((f) => f.toFixed(2))}`);
  // (Between the measured slopes it changes steadily.)
  let last = Infinity;
  for (let s = 0.0005; s < 0.1; s *= 1.5) { const f = slopeFactor(s, [0, 0, 0])[1]; assert.ok(f <= last + 1e-9); last = f; }
  const sum = (c: number[]) => c[0] + c[1] + c[2];
  assert.ok(sum(rockGroundColour('floodBasalt')) < sum(rockGroundColour('limestone')) - 60);
  assert.ok(sum(rockGroundColour('shield')) < sum(rockGroundColour('sandstone')));
  // (Loose cover counts as the mean: a platform's is between its parts.)
  assert.deepEqual(rockGroundColour('none').map(Math.round), [...BARE_GROUND.mean]);
});

test('the ground in a desert: its steep ground darker than its flat ground, which is paler than the mean, crests and valley floors as dark as their slopes; a forest on a slope as steep forest is on the Earth, by no share of its colour', () => {
  const level = 3, cellM = (Math.PI / 2) * 6371e3 / faceCells(level), h = halfSteep(0.08, cellM);
  const desert = evenSource(30, 1), forest = evenSource(24, 200);
  const g = groundTile({ face: 0, x: 0, y: 5, level, src: desert, h, rain: null }, { kinds: true });
  // The flat half, the ridges' slopes, and their crests and troughs.
  const flat: number[] = [], steep: number[] = [], crests: number[] = [];
  for (let j = 8; j < T - 8; j += 4) for (let i = 8; i < T - 8; i++) {
    const k = j * T + i, t = (i - T / 2) % 16;
    if (i < T / 2 - 8) flat.push(k);
    else if (i >= T / 2 + 2 && (t === 3 || t === 4 || t === 11 || t === 12)) steep.push(k);
    else if (i >= T / 2 + 2 && (t === 0 || t === 8)) crests.push(k);
  }
  for (const k of [...flat, ...steep]) assert.equal(BIOME_IDS[g.kind![k]], 'desert');
  const mean = (ks: number[], rgb: Uint8Array) => ks.reduce((a, k) => a + brightness(rgb, k), 0) / ks.length;
  assert.ok(mean(steep, g.rgb) < mean(flat, g.rgb) - 60, `${mean(steep, g.rgb).toFixed(0)} against ${mean(flat, g.rgb).toFixed(0)}`);
  // Steepness as the ground reads it: a ridge's crest and a valley's floor as steep as the slopes between them (so no
  // pale line along them), level ground not at all.
  const steepness = (k: number) => steepnessAt(h, T, k % T, Math.floor(k / T), 2, 2 * cellM, true);
  for (const k of crests) assert.ok(Math.abs(steepness(k) - steepness(steep[0])) < 1e-9, `${steepness(k)} against ${steepness(steep[0])}`);
  assert.ok(steepness(steep[0]) > 0.04 && steepness(flat[0]) === 0);
  // Flat ground in so dry a land is sand, paler than the kind of land's measured colour (the mean bare ground's).
  const measured = measuredLandColour('desert', colourInputs(0, 1, new Float64Array(12).fill(30), new Float64Array(12).fill(1), [0], [2000], [0]), 'earth')!;
  assert.ok(mean(flat, g.rgb) > measured[0] + measured[1] + measured[2], `${mean(flat, g.rgb).toFixed(0)} against ${measured.reduce((a, b) => a + b, 0)}`);
  // The same place on a slope and on level ground at its height: a desert darker on the slope; a forest, whose plants
  // cover the ground, as far towards the Earth's steep forest as its slope takes it (D347), and nothing more.
  const k = steep[Math.floor(steep.length / 2)], level0 = new Float32Array(T * T).fill(h[k]);
  const onSlope = (src: GroundSource) => groundTile({ face: 0, x: 0, y: 5, level, src, h, rain: null }, { kinds: true });
  const onLevel = (src: GroundSource) => groundTile({ face: 0, x: 0, y: 5, level, src, h: level0, rain: null }, { kinds: true });
  assert.ok(brightness(onSlope(desert).rgb, k) < brightness(onLevel(desert).rgb, k) - 40);
  const fs = onSlope(forest), fl = onLevel(forest);
  assert.ok(/forest|Forest|rainforest/.test(BIOME_IDS[fs.kind![k]]), BIOME_IDS[fs.kind![k]]);
  const want = steepGroundColour(BIOME_IDS[fs.kind![k]], [...fl.rgb.subarray(3 * k, 3 * k + 3)], steepness(k), [0, 0, 0]);
  // (Within 4 of 255: near a limit between kinds of forest the place is a mix of them, each with its own steep ground.)
  for (let ch = 0; ch < 3; ch++) assert.ok(Math.abs(fs.rgb[3 * k + ch] - want[ch]) <= 4, `${[...fs.rgb.subarray(3 * k, 3 * k + 3)]} against ${want}`);
  assert.notDeepEqual([...fs.rgb.subarray(3 * k, 3 * k + 3)], [...fl.rgb.subarray(3 * k, 3 * k + 3)]);
});

test('the ground at 2.5 km (D284): the ground at 5 km made finer: on the same heights each 2 × 2 of its cells the 5 km cell\'s kind and colour', async (ctx) => {
  const { src, heights } = await planet();
  // A tile at 5 km with land and sea (in the block the first test's tile at level 1 covers), its land lifted 300 m.
  let face = 0, x3 = 0, y3 = 4, best = -1;
  for (let y = 4; y < 8; y++) for (let x = 0; x < 4; x++) {
    const { h } = smoothTile(src, heights, 3, 0, x, y);
    let land = 0; for (const v of h) if (v >= 0) land++;
    const score = Math.min(land, T * T - land);
    if (score > best) { best = score; x3 = x; y3 = y; }
  }
  assert.ok(best > 3000, `a tile with land and sea (${best})`);
  const coarse = smoothTile(src, heights, 3, face, x3, y3, 300).h;
  const g3 = groundTile({ face, x: x3, y: y3, level: 3, src, h: coarse, rain: null }, { kinds: true });
  let cells = 0, kindSame = 0, diff = 0;
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const x4 = 2 * x3 + a, y4 = 2 * y3 + b, fine = smoothTile(src, heights, 4, face, x4, y4, 300).h;
    const g4 = groundTile({ face, x: x4, y: y4, level: 4, src, h: fine, rain: null }, { kinds: true });
    for (let j = 0; j < T; j += 2) for (let i = 0; i < T; i += 2) {
      // (The 5 km cell these four lie in.)
      const c = ((b * T + j) / 2) * T + (a * T + i) / 2;
      if (coarse[c] < 0) continue;
      const ks = [j * T + i, j * T + i + 1, (j + 1) * T + i, (j + 1) * T + i + 1];
      if (ks.some((k) => fine[k] < 0)) continue;
      cells++;
      if (ks.filter((k) => g4.kind![k] === g3.kind![c]).length >= 2) kindSame++;
      for (let ch = 0; ch < 3; ch++) diff += Math.abs(ks.reduce((s, k) => s + g4.rgb[3 * k + ch], 0) / 4 - g3.rgb[3 * c + ch]);
    }
  }
  ctx.diagnostic(`${cells} land cells: the same kind on ${((100 * kindSame) / cells).toFixed(1)} %, colours ${(diff / (3 * cells)).toFixed(2)} apart on average`);
  assert.ok(cells > 2000, `${cells} land cells compared`);
  assert.ok(kindSame / cells > 0.95, `the same kind of land on ${((100 * kindSame) / cells).toFixed(1)} %`);
  assert.ok(diff / (3 * cells) < 4, `colours ${(diff / (3 * cells)).toFixed(2)} apart on average`);
});

test('nothing drawn in the foundation\'s six-sided cells (D291): the frozen sea\'s edge and bare rock\'s kinds of crust, decided cell by cell, are read widely and end along smooth lines', async () => {
  const { src } = await planet(), mesh = meshAt(src.meshLevel), n = mesh.n;
  // A sea frozen north of 40 degrees, cell by cell: the cells' own outline wanders by a cell (about 4 degrees here).
  const frozen = Float32Array.from({ length: n }, (_, c) => (mesh.xyz[3 * c + 2] > Math.sin((40 * Math.PI) / 180) ? 1 : 0));
  const sea = { meshLevel: src.meshLevel, frozen, height: new Float32Array(n), noSea: false, world: { thin: false } };
  const W = 720, H = 360, ice = frozenSea(sea, W, H);
  assert.equal(ice.data[5 * W + 100], 255, 'frozen by the pole');
  assert.equal(ice.data[(H / 2) * W + 100], 0, 'open at the equator');
  const edge: number[] = [];
  for (let i = 0; i < W; i++) {
    let j = 0;
    while (j < H / 2 && ice.data[j * W + i] >= 128) j++;
    edge.push(90 - (j * 180) / H);
  }
  const mean = edge.reduce((a, b) => a + b, 0) / W, spread = Math.sqrt(edge.reduce((a, b) => a + (b - mean) ** 2, 0) / W);
  let turn = 0;
  for (let i = 0; i < W; i++) turn = Math.max(turn, Math.abs(edge[(i + 1) % W] - edge[i]));
  assert.ok(Math.abs(mean - 40) < 2.5, `the edge lies about where the cells' does: ${mean.toFixed(1)}`);
  assert.ok(spread < 1.2 && turn <= 1.01, `a smooth line: it wanders ${spread.toFixed(2)} degrees, ${turn.toFixed(2)} at most from one half degree of longitude to the next`);
  // (Read of the sea's own cells: land frozen all year beside an open sea does not freeze it.)
  const height = Float32Array.from({ length: n }, (_, c) => (mesh.xyz[3 * c] > 0 ? 500 : 0));
  const beside = frozenSea({ ...sea, frozen: Float32Array.from(height, (h) => (h > 0 ? 1 : 0)), height }, W, H);
  const lonAt = (lon: number) => Math.floor(((lon + 180) / 360) * W);
  assert.equal(beside.data[(H / 2) * W + lonAt(-93)], 0, 'open sea up to the frozen land');
  // No sea: none frozen. Too little air for liquid water: all of it.
  assert.ok(frozenSea({ ...sea, noSea: true }, 64, 32).data.every((v) => v === 0));
  assert.ok(frozenSea({ ...sea, world: { thin: true } }, 64, 32).data.every((v) => v === 255));

  // Bare rock on a world with no water, its crust ocean floor west of a meridian and continent east of it: the two
  // tones meet along a line that moves a cell or two from one row to the next, not in steps of the places read.
  // (The line a little off the meridian: the meridian itself runs along the tiles' sides.)
  const OFF = 0.13, crust = Uint8Array.from({ length: n }, (_, c) => (mesh.xyz[3 * c + 1] > OFF ? CRUST.oceanic : CRUST.continental));
  const dry: GroundSource = { ...src, crust, noSea: true, measured: false, world: { ...src.world, dry: true }, bare: undefined };
  const level = 3, N = faceCells(level), p: V3 = [0, 0, 0];
  let found = false;
  for (let face = 0; face < 6 && !found; face++) for (let y = 0; y < 2 ** level && !found; y++) for (let x = 0; x < 2 ** level && !found; x++) {
    const ys = [0, T - 1].flatMap((j) => [0, T - 1].map((i) => faceDir(face, cellA(x * T + i, N), cellB(y * T + j, N), p)[1] - OFF));
    if (!(ys.every((v) => Math.abs(v) > 0.02) && ys[0] * ys[2] > 0 && ys[1] * ys[3] > 0 && ys[0] * ys[1] < 0)) continue;
    found = true;
    const g = groundTile({ face, x, y, level, src: dry, h: new Float32Array(T * T).fill(100), rain: null });
    const tones = new Set<number>(), at: number[] = [];
    for (let j = 0; j < T; j++) {
      let i = 1;
      while (i < T && g.rgb[3 * (j * T + i)] === g.rgb[3 * (j * T)]) i++;
      at.push(i);
      for (let q = 0; q < T; q += 16) tones.add(g.rgb[3 * (j * T + q)]);
    }
    assert.equal(tones.size, 2, 'the two crusts\' tones');
    let jump = 0;
    for (let j = 1; j < T; j++) jump = Math.max(jump, Math.abs(at[j] - at[j - 1]));
    assert.ok(at.every((i) => i > 8 && i < T - 8) && jump <= 2, `a smooth line across the tile (it moves ${jump} cells at most from row to row)`);
  }
  assert.ok(found, 'a tile across the line');
});

test('green beside rivers (D293): within a river\'s belt dry land takes the colour of land with as much water as could evaporate; wet land is as it was; the belt\'s part over a tile', async () => {
  const { src, heights } = await planet();
  const level = 1, face = 0, x = 0, y = 1, { h } = smoothTile(src, heights, level, face, x, y);
  const W = 360, H = 180, all = { width: W, height: H, data: new Uint8Array(W * H).fill(255) };
  const patch = corridorPatch(all, face, level, x, y)!;
  assert.ok(patch && patch.w <= W && patch.h < H && patch.data.every((v) => v === 255));
  assert.equal(corridorPatch({ width: W, height: H, data: new Uint8Array(W * H) }, face, level, x, y), null, 'none where no river waters the tile');
  // A dry world (a twentieth of its rain): beside a river its ground is greener and darker than away from one.
  const dry: GroundSource = { ...src, precip: src.precip.map((v) => v * 0.05) };
  const bare = groundTile({ face, x, y, level, src: dry, h, rain: null }, { kinds: true }), watered = groundTile({ face, x, y, level, src: dry, h, rain: null, corridor: patch });
  const DESERT = BIOME_IDS.indexOf('desert');
  let n = 0, greener = 0, sumBare = 0, sumWet = 0;
  for (let k = 0; k < T * T; k++) {
    if (bare.kind![k] !== DESERT) continue;
    n++;
    const g0 = bare.rgb[3 * k + 1] - bare.rgb[3 * k], g1 = watered.rgb[3 * k + 1] - watered.rgb[3 * k];
    if (g1 > g0) greener++;
    sumBare += bare.rgb[3 * k] + bare.rgb[3 * k + 1] + bare.rgb[3 * k + 2]; sumWet += watered.rgb[3 * k] + watered.rgb[3 * k + 1] + watered.rgb[3 * k + 2];
  }
  assert.ok(n > 500, `${n} cells of desert`);
  assert.ok(greener > 0.95 * n && sumWet < 0.8 * sumBare, `${greener} of ${n} greener, ${(sumWet / sumBare).toFixed(2)} as bright`);
  // Half the belt: half the change.
  const half = groundTile({ face, x, y, level, src: dry, h, rain: null, corridor: { ...patch, data: patch.data.map(() => 128) } });
  let between = 0;
  for (let k = 0; k < T * T; k++) if (bare.kind![k] === DESERT) { const a = bare.rgb[3 * k], b = watered.rgb[3 * k], c = half.rgb[3 * k]; if (Math.abs(c - (a + b) / 2) <= 2) between++; }
  assert.ok(between > 0.95 * n);
  // A wet world (rain everywhere, more than could evaporate): nothing changes.
  const wet: GroundSource = { ...src, precip: src.precip.map((v) => v * 5 + 400) };
  const w1 = groundTile({ face, x, y, level, src: wet, h, rain: null, corridor: patch }).rgb, w0 = groundTile({ face, x, y, level, src: wet, h, rain: null }).rgb;
  let changed = 0;
  for (let k = 0; k < w0.length; k++) if (w0[k] !== w1[k]) changed++;
  assert.equal(changed, 0);
});

test('no painted edges between kinds of land (D341): where two kinds decided by the rain and the warmth meet, neighbouring cells\' colours differ by a small part of what the two kinds\' own colours differ by', async () => {
  const { src, heights } = await planet();
  const RAIN_DECIDES = new Set(['desert', 'steppe', 'grassland', 'savanna', 'mediterranean', 'temperateForest', 'temperateRainforest', 'tropicalSeasonal', 'rainforest']);
  const own = (id: string) => EARTH_COLOURS.kinds[id].colour.map((c) => 255 * c);
  let pairs = 0, step = 0, apart = 0, most = 0;
  for (const [face, x, y] of [[1, 1, 1], [0, 0, 1], [4, 1, 0]]) {
    const level = 1, { h } = smoothTile(src, heights, level, face, x, y);
    const g = groundTile({ face, x, y, level, src, h, rain: null }, { kinds: true });
    for (let j = 0; j < T; j++) for (let i = 0; i + 1 < T; i++) {
      const a = j * T + i, b = a + 1, ka = BIOME_IDS[g.kind![a]], kb = BIOME_IDS[g.kind![b]];
      if (h[a] < 0 || h[b] < 0 || ka === kb || !RAIN_DECIDES.has(ka) || !RAIN_DECIDES.has(kb)) continue;
      const ca = own(ka), cb = own(kb);
      let d = 0, e = 0;
      for (let ch = 0; ch < 3; ch++) { d += Math.abs(g.rgb[3 * a + ch] - g.rgb[3 * b + ch]); e += Math.abs(ca[ch] - cb[ch]); }
      pairs++; step += d; apart += e; most = Math.max(most, d);
    }
  }
  assert.ok(pairs >= 100, `${pairs} pairs of neighbours of two kinds`);
  // (Measured: a step of 3.7 on average and 25 at most where the kinds' colours are 159 apart; with hard limits 79 and 221.)
  assert.ok(step / pairs < 0.06 * (apart / pairs) && most < 0.3 * (apart / pairs), `a step of ${(step / pairs).toFixed(1)} on average (${most} at most) where the kinds' own colours are ${(apart / pairs).toFixed(1)} apart`);
});

test('(D370) the ground as the map asks for it, its sea\'s cells left out, is the ground with every cell worked out: the same colours and lakes to the last bit (coasts, frozen sea, lakes, rivers\' belts, a world with no sea)', async () => {
  const { src, heights } = await planet();
  const bits = (a: Uint8Array | Float32Array | undefined, b: Uint8Array | Float32Array | undefined) =>
    !a || !b ? a === b : Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0;
  const W = 360, H = 180, belts = { width: W, height: H, data: Uint8Array.from({ length: W * H }, (_, k) => (k * 37) & 255) };
  const SEA_ICE = BIOME_IDS.indexOf('seaIce');
  let sea = 0, land = 0, lakes = 0, iced = 0;
  // (A tile half land in low latitudes, and one by the north pole where the sea lies frozen beside land; their heights
  // speckled by up to 150 m, so their coasts are ragged, with single cells of sea among the land.)
  for (const [face, x, y] of [[1, 1, 1], [4, 0, 1]]) {
    const level = 1, { h } = smoothTile(src, heights, level, face, x, y);
    for (let k = 0; k < T * T; k++) h[k] += 150 * (((Math.imul(k, 2654435761) >>> 0) % 1001) / 500 - 1);
    // (A lake laid over part of the land, a salt lake and a marsh beside it.)
    const kind = new Uint8Array(T * T), surface = new Float32Array(T * T);
    for (let k = 0; k < T * T; k++) if ((k % T) % 64 < 24 && h[k] >= 0) { kind[k] = [WATER.lake, WATER.saltLake, WATER.wetland][(k >> 12) % 3]; surface[k] = h[k] + 30; }
    const job = { face, x, y, level, src, h, rain: null, water: { shift: 0, size: T, kind, surface }, corridor: corridorPatch(belts, face, level, x, y) };
    for (const s of [src, { ...src, noSea: true }]) {
      const quick = groundTile({ ...job, src: s }), full = groundTile({ ...job, src: s }, { kinds: true }), climate = groundTile({ ...job, src: s }, { climate: true });
      assert.ok(bits(quick.rgb, full.rgb) && bits(quick.rgb, climate.rgb), 'the same colours');
      assert.ok(bits(quick.surface, full.surface) && bits(quick.surface, climate.surface), 'the same lakes');
      if (s !== src) continue;
      for (let k = 0; k < T * T; k++) { if (h[k] < 0) sea++; else land++; if (full.kind![k] === SEA_ICE) iced++; }
      lakes += quick.surface ? quick.surface.filter((v) => v === v).length : 0;
    }
  }
  assert.ok(sea > 5000 && land > 5000 && lakes > 1000 && iced > 1000, `${sea} cells of sea (${iced} frozen), ${land} of land, ${lakes} under lakes`);
});
