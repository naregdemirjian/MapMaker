// A kept simulated planet in the satellite colours, outside the app and in seconds (Map Studio, D4015): its foundation
// and its land in detail are read from the project's folder (as kit/planet-close.e2e.ts keeps it: KEEP), coloured by the
// app's own rule and shaded about as the terrain view shades. To try a rule; the app is still the judge of the look.
// Closer in than the planet's cells of 5 km its close-ups are made as the app makes them, on four processors: minutes the
// first time, then read from the kept folder's .planet-closeups (the app's own pieces: a run of the app leaves them in
// .tmp/planetclose<seed>-projects/.planet-closeups; copied into the kept folder, the bench and the app both use them).
// `earth` in place of the kept folder: the real Earth's land as if it were a planet's (the engine's own climate over
// it, as scripts/measure-ground.ts does), coloured by the planets' rule: to set beside the Earth's own picture.
//   node --disable-warning=ExperimentalWarning docs/research/map-studio/satellite-colours/kit/planet-bench.ts <kept folder> <out folder> '[["world",0,0,0],["range",-81.5,-22.5,5.3]]' [stats]
// `stats`: the planet's land by its moisture and its kinds of land, and what the rule reads at each view's middle.
// `dump`: also what the rule reads all over the planet, 2,048 x 1,024, as raw numbers (dump.json names them).
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { inflateSync, deflateSync } from 'node:zlib';
import { Worker } from 'node:worker_threads';
import { join } from 'node:path';
import { decodeFoundation, adoptFoundation } from '../../../../../src/planet/foundation.ts';
import { Pipeline } from '../../../../../src/planet/pipeline/scheduler.ts';
import { LocalExecutor, WorkerPool, type WorkerLike } from '../../../../../src/planet/worker/pool.ts';
import { groundSourceOf, reliefSourceOf } from '../../../../../src/planet/detail/source.ts';
import { reliefTop, type ReliefTile, type ReliefTileId } from '../../../../../src/planet/detail/relief.ts';
import { makeCloseUp, encodeCloseTile, decodeCloseTile, type CloseStore } from '../../../../../src/planet/detail/closeup.ts';
import { closeLevelFor, closeUpDetail, tilesOver } from '../../../../../src/planet/detail/closeup-map.ts';
import { decodeRelief, reliefDetail } from '../../../../../src/planet/detail/relief-map.ts';
import { climatePictureOf } from '../../../../../src/ui/mapcolour-source.ts';
import { climatePatch } from '../../../../../src/terrain/mapcolour-climate.ts';
import { gridColours } from '../../../../../src/terrain/mapcolour-close.ts';
import { moistureOf, landFromClimate } from '../../../../../src/terrain/mapcolour.ts';
import { encodePNG } from '../../../../../src/export/png.ts';
import { newDefinition, type PlanetDefinition } from '../../../../../src/planet/model/definition.ts';
import { decodeTerrain } from '../../../../../src/terrain/grid.ts';
import { meshAt } from '../../../../../src/planet/mesh/icosphere.ts';
import { walkNearest } from '../../../../../src/planet/tectonics/plates.ts';
import type { DetailGrid } from '../../../../../src/terrain/detail.ts';

const [KEEP, OUT, VIEWS, ...MORE] = process.argv.slice(2), STATS = MORE.includes('stats'), DUMP = MORE.includes('dump');
mkdirSync(OUT, { recursive: true });
const t0 = performance.now(), say = (s: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(1).padStart(5)} s  ${s}`);
const inflate = async (b: Uint8Array) => new Uint8Array(inflateSync(b));
type Region = { west: number; east: number; north: number; south: number };
interface Planet { src: Awaited<ReturnType<typeof groundSourceOf>>; grid: (r: Region, name: string, max?: number) => DetailGrid; close?: (r: Region, name: string, mpp: number) => Promise<DetailGrid | null> }

/** A planet kept by the app: its foundation and its land in detail, read from its project's folder. */
async function keptPlanet(): Promise<Planet> {
  const project = join(KEEP, readdirSync(KEEP).find((f) => f.endsWith('.mapmaker'))!);
  // (The database is read from a copy: opening it would write beside it.)
  const copy = join(OUT, 'db'); mkdirSync(copy, { recursive: true });
  for (const f of ['project.db', 'project.db-wal']) if (existsSync(join(project, f))) copyFileSync(join(project, f), join(copy, f));
  const db = new DatabaseSync(join(copy, 'project.db'));
  const find = (v: unknown): PlanetDefinition | null => { if (!v || typeof v !== 'object') return null; const o = v as Record<string, unknown>; if (o.engine === 2 && o.body && o.life) return o as unknown as PlanetDefinition; for (const x of Object.values(o)) { const d = find(x); if (d) return d; } return null; };
  const def = db.prepare('select settings from map_space').all().map((r) => find(JSON.parse(String(r.settings ?? '{}')))).find(Boolean)!;
  db.close();
  const file = (dir: string) => new Uint8Array(readFileSync(join(project, dir, readdirSync(join(project, dir)).find((f) => /\.mm[fr]$/.test(f))!)));
  const f = await decodeFoundation(file('foundations'), inflate), relief = (await decodeRelief(file('reliefs'), inflate))!;
  const params = { level: f.level, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
  const p = new Pipeline(new LocalExecutor());
  adoptFoundation(p, def, params, f);
  const src = await groundSourceOf(p, def, params);
  say(`the planet read: level ${f.level}, its land in detail ${relief.N} cells a side, radius ${src.radiusKm} km`);
  // Its close-ups: every tile made is kept as a file, as the app keeps it (server/closeups.ts), and read again.
  const kept = join(KEEP, '.planet-closeups'), key = existsSync(kept) ? readdirSync(kept)[0] : undefined, TILES = join(kept, key ?? 'bench');
  let made: Promise<{ src: Awaited<ReturnType<typeof reliefSourceOf>>; top: ReturnType<typeof reliefTop> }> | null = null;
  const close = async (r: Region, name: string, mpp: number): Promise<DetailGrid | null> => {
    const level = closeLevelFor(relief, mpp);
    if (level === null) return null;
    for (let L = 3; L <= level; L++) mkdirSync(join(TILES, String(L)), { recursive: true });
    const { src: rs, top } = await (made ??= reliefSourceOf(p, def, params).then((q) => ({ src: q, top: reliefTop(q) })));
    const mem = new Map<string, ReliefTile>(), at = (L: number, t: ReliefTileId) => `${L}/${t.face}-${t.x}-${t.y}.mmc`;
    const store: CloseStore = {
      get: (L, t) => mem.get(at(L, t)),
      put: (L, t, tile) => { mem.set(at(L, t), tile); void encodeCloseTile(L, t, tile, deflateSync).then((b) => writeFileSync(join(TILES, at(L, t)), b)); },
      load: async (L, ts) => { for (const t of ts) if (existsSync(join(TILES, at(L, t)))) { const got = await decodeCloseTile(new Uint8Array(readFileSync(join(TILES, at(L, t)))), inflateSync, { level: L, ...t }); if (got) mem.set(at(L, t), got.tile); } },
    };
    const workers = new WorkerPool(() => {
      const w = new Worker(new URL('../../../../../test/fixtures/planet-worker-node.ts', import.meta.url));
      const like: WorkerLike = { postMessage: (m) => w.postMessage(m), terminate: () => void w.terminate(), onmessage: null, onerror: null };
      w.on('message', (data) => like.onmessage?.({ data })); w.on('error', (e) => like.onerror?.(e));
      return like;
    }, 4);
    try {
      const want = tilesOver(r, level, relief.radiusKm), cu = await makeCloseUp(level, want, { src: rs, top, exec: workers, store });
      say(`${name}: its close-up at level ${level}, ${cu.made} pieces made`);
      return closeUpDetail({ level, heights: cu.heights }, relief, r, name);
    } finally { workers.dispose(); }
  };
  return { src, grid: (r, name, max) => reliefDetail(relief, r, name, max), close };
}

/** The real Earth's land (its shipped heights of about 10 km) with the engine's own climate over it. */
async function earthAsPlanet(): Promise<Planet> {
  const g = await decodeTerrain(new Uint8Array(readFileSync(new URL('../../../../../data/terrain/earth-4096.bin', import.meta.url))), inflate), GW = g.width, GH = g.height;
  const level = 5, mesh = meshAt(level), n = mesh.n, all = new Float64Array(n), sum = new Float64Array(n);
  for (let j = 0, start = 0; j < GH; j++) {
    const lat = Math.PI / 2 - ((j + 0.5) / GH) * Math.PI, c = Math.cos(lat), s = Math.sin(lat);
    for (let i = 0, cell = start; i < GW; i++) {
      const lon = ((i + 0.5) / GW) * 2 * Math.PI - Math.PI;
      cell = walkNearest(mesh, c * Math.cos(lon), c * Math.sin(lon), s, cell);
      if (i === 0) start = cell;
      all[cell] += c; sum[cell] += g.data[j * GW + i] * g.step * c;
    }
  }
  const def = newDefinition('earthlike', 1), params = { level, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
  const heights = new Int16Array(n), kinds = new Uint8Array(n);
  for (let c = 0; c < n; c++) { const h = all[c] > 0 ? sum[c] / all[c] : 0; heights[c] = Math.max(-32_000, Math.min(32_000, Math.round(h))); kinds[c] = h > -2000 ? 2 : 1; }
  const p = new Pipeline(new LocalExecutor());
  p.adopt('the Earth', [{ key: p.keyOf('tectonics', def, params), data: { times: Float64Array.of(0), heights, frameSea: Float64Array.of(0), kinds } }]);
  const src = await groundSourceOf(p, def, params, { rocks: false });
  say(`the Earth's land with the engine's climate: ${n} cells`);
  return { src, grid: (r, name, max = 4096) => {
    const d = 360 / GW, w = Math.min(max, Math.round((r.east - r.west) / d)), h = Math.round((w * (r.north - r.south)) / (r.east - r.west)), dLon = (r.east - r.west) / w, dLat = (r.north - r.south) / h, data = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (r.west + (x + 0.5) * dLon + 180) / d - 0.5, v = Math.min(GH - 1, Math.max(0, (90 - r.north + (y + 0.5) * dLat) / d - 0.5)), i = Math.floor(u), j = Math.min(GH - 2, Math.floor(v)), a = u - i, b = v - j;
      const q = (ii: number, jj: number) => g.data[jj * GW + (((ii % GW) + GW) % GW)] * g.step;
      data[y * w + x] = (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
    }
    return { key: name, west: r.west, north: r.north, dLon, dLat, width: w, height: h, data, step: 1, z: 0 } as unknown as DetailGrid;
  } };
}
const { src, grid, close } = KEEP === 'earth' ? await earthAsPlanet() : await keptPlanet(), pic = climatePictureOf(src), WORLD = { west: -180, south: -90, east: 180, north: 90 };

const DEG = Math.PI / 180, W = 958, H = 559;
for (const [name, lon, lat, zoom] of JSON.parse(VIEWS) as Array<[string, number, number, number]>) {
  // (Half the app's size; the app's zoom: the world across 1,840 of its 1,916 pixels at 0, twice as large a step.)
  const perPx = (360 / (1840 / 2)) / 2 ** zoom, cos = zoom < 1 ? 1 : Math.cos(lat * DEG), dLat = perPx, dLon = perPx / cos;
  const west = lon - (W / 2) * dLon, north = lat + (H / 2) * dLat, r = { west, east: west + W * dLon, north: Math.min(90, north), south: Math.max(-90, north - H * dLat) };
  const g: DetailGrid = zoom < 1 ? grid(WORLD, 'whole', 4096) : (await close?.(r, name, perPx * DEG * src.radiusKm * 500)) ?? grid(r, name), rgba = gridColours(g, climatePatch(pic, { west: g.west, north: g.north, east: g.west + g.width * g.dLon, south: g.north - g.height * g.dLat }));
  const w = W, h = H, out = new Uint8Array(4 * w * h), R = src.radiusKm * 1000;
  const cell = Math.max(g.dLat, perPx) * DEG * R, exag = 3.2 * Math.max(1 / 6, Math.sqrt((2 * cell) / 20000)), L = [-0.5, 0.5, Math.SQRT1_2];
  const at = (x: number, y: number) => g.data[Math.min(g.height - 1, Math.max(0, y)) * g.width + Math.min(g.width - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const la = north - (y + 0.5) * dLat, lo = west + (x + 0.5) * dLon, o = 4 * (y * w + x);
    out[o + 3] = 255;
    if (Math.abs(la) > 90 || lo < -180 || lo > 180) { out[o] = out[o + 1] = out[o + 2] = 27; continue; }
    const gx = Math.floor((lo - g.west) / g.dLon), gy = Math.floor((g.north - la) / g.dLat), s = Math.max(1, Math.round(perPx / g.dLat)), z = at(gx, gy);
    const sx = (at(gx + s, gy) - at(gx - s, gy)) / (2 * s * g.dLon * DEG * R * Math.max(0.05, Math.cos(la * DEG))), sy = (at(gx, gy - s) - at(gx, gy + s)) / (2 * s * g.dLat * DEG * R);
    const nx = -sx * exag, ny = -sy * exag, len = Math.hypot(nx, ny, 1), shade = z > 0 ? (nx * L[0] + ny * L[1] + L[2]) / len - L[2] : 0;
    const k = 4 * (Math.min(g.height - 1, Math.max(0, gy)) * g.width + Math.min(g.width - 1, Math.max(0, gx)));
    for (let q = 0; q < 3; q++) { const c = z > 0 ? rgba[k + q] / 255 : [0.1, 0.24, 0.36][q]; out[o + q] = 255 * (shade < 0 ? c * (1 + Math.max(shade, -0.85)) : c + (1 - c) * Math.min(shade * 0.6, 0.6)); }
  }
  writeFileSync(join(OUT, `${name}.png`), await encodePNG(w, h, out));
  say(`${name}: ${g.width} x ${g.height} cells of ${((g.dLat * DEG * R) / 1000).toFixed(2)} km`);
}
if (STATS) {
  const at = (a: Float32Array, lon: number, lat: number) => a[Math.min(pic.height - 1, Math.floor(((90 - lat) / 180) * pic.height)) * pic.width + Math.min(pic.width - 1, Math.floor(((lon + 180) / 360) * pic.width))];
  for (const [name, lon, lat] of JSON.parse(VIEWS) as Array<[string, number, number]>) console.log(`${name.padEnd(12)} sea-level warmth ${at(pic.mean, lon, lat).toFixed(1)} °C, rain ${at(pic.rain, lon, lat).toFixed(0)} mm, snow line ${at(pic.snow, lon, lat).toFixed(0)} m`);
  const g = grid(WORLD, 'stats', 720), bins = new Float64Array(20), kinds: Record<string, number> = {}; let all = 0;
  for (let y = 0; y < g.height; y++) { const lat = g.north - (y + 0.5) * g.dLat, c = Math.cos(lat * DEG); for (let x = 0; x < g.width; x++) {
    const z = g.data[y * g.width + x]; if (z <= 0) continue;
    const lon = g.west + (x + 0.5) * g.dLon, t = at(pic.mean, lon, lat) - (pic.lapse * z) / 1000, m = moistureOf(at(pic.rain, lon, lat), t), l = landFromClimate(t, m, undefined, true);
    all += c; bins[Math.min(19, Math.floor(m * 20))] += c;
    const woods = l.rain + l.mixed + l.conif, kind = t < -9 ? 'cold desert' : woods > 0.5 ? 'woods' : l.plants < 0.12 ? 'desert' : l.shrub > 0.5 ? 'scrub' : l.sav > l.grass ? 'savanna' : 'steppe';
    kinds[kind] = (kinds[kind] ?? 0) + c;
  } }
  console.log('land by moisture (0 to 1 in twentieths), %:', [...bins].map((b) => ((100 * b) / all).toFixed(1)).join(' '));
  console.log('land by kind, %:', Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${((100 * v) / all).toFixed(1)}`).join(', '));
}
if (DUMP) {
  const g = grid(WORLD, 'dump', 2048), w = g.width, h = g.height, layers: Record<string, Float32Array> = { height: Float32Array.from(g.data) };
  for (const k of ['mean', 'grow', 'snow', 'rain', 'ice'] as const) {
    const a = pic[k], out = (layers[k] = new Float32Array(w * h));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) / w) * pic.width - 0.5, v = Math.min(pic.height - 1, Math.max(0, ((y + 0.5) / h) * pic.height - 0.5)), i = Math.floor(u), j = Math.min(pic.height - 2, Math.floor(v)), s = u - i, t = v - j, at = (ii: number, jj: number) => a[jj * pic.width + (((ii % pic.width) + pic.width) % pic.width)];
      out[y * w + x] = (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
    }
  }
  for (const [k, a] of Object.entries(layers)) writeFileSync(join(OUT, `${k}.f32`), Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  writeFileSync(join(OUT, 'dump.json'), JSON.stringify({ width: w, height: h, layers: Object.keys(layers), lapse: pic.lapse }));
  say('the numbers written');
}
