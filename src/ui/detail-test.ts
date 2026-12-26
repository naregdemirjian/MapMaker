// The test of what this computer can do for a planet's detailed map (Stage 2 of the Planet Studio's overhaul, step 9,
// D272). On one test planet (the Earth-like preset, seed 4, the same on every computer): how long its foundation
// takes, a fast setting changed, the whole planet at the detailed map's coarsest level, and tiles of every level,
// made by the app's own background workers as many at once as there are; and pictures of three of its regions at four
// zooms, drawn by the map's own renderer, to judge the look. From these, what the whole planet at about 5 km and a
// close-up filling the screen would take, and how much memory and disk they need. Nothing is kept: the test planet is
// made apart from every project. (D900) Then the galaxy's part: the graphics card timed for the Galaxy Studio.
import { Api } from './api.ts';
import { runGalaxyCardTest, timeNewGalaxy, galaxyCardText, type GalaxyCardResult } from '../space/galaxy-card-test.ts';
import { galaxyVolume } from '../space/galaxy-volume.ts';
import { learnPace } from './jobs.ts';
import { newWorker, defaultWorkers, simParams, SIM_WIDTH, SIM_HEIGHT } from './planet-engine.ts';
import { WorkerPool } from '../planet/worker/pool.ts';
import { Pipeline } from '../planet/pipeline/scheduler.ts';
import { newDefinition, type PlanetDefinition } from '../planet/model/definition.ts';
import { meshAt } from '../planet/mesh/icosphere.ts';
import { DetailPlanet, FINEST, WHOLE, type TileData } from '../planet/detail/levels.ts';
import { reliefSourceOf } from '../planet/detail/source.ts';
import { levelFor, tilesFor, detailGridOf } from '../planet/detail/views.ts';
import { T, cellMetres } from '../planet/detail/cube.ts';
import { World } from '../world-model/world.ts';
import { Engine } from '../temporal-engine/engine.ts';
import * as cmd from '../domain/commands.ts';
import { MapRenderer } from '../render-engine/map-renderer.ts';
import { makeView, metresPerPixel, viewBounds, type Camera } from '../render-engine/camera.ts';
import { defaultShot } from '../presentation/sequence.ts';
import { PASS_DEFS, renderFrame } from '../presentation/export-driver.ts';
import { gregorian } from '../core-time/index.ts';
import type { ElevationGrid } from '../terrain/grid.ts';

/** The zooms the pictures are drawn at (metres a pixel at their middle). */
export const TEST_ZOOMS = [4900, 1220, 305, 153];
export const TEST_ZOOM_NAMES = ['about 5 km a pixel', 'about 1.2 km a pixel', 'about 300 m a pixel', 'about 150 m a pixel'];

export interface TestPicture { region: string; zoom: string; level: number; seconds: number; tiles: number; url: string }
export interface DetailTestResult {
  machine: { cpu: string; threads: number; memoryGb: number; platform: string; workers: number };
  /** Seconds. */
  foundation: number;
  fastSetting: number;
  level0: number;
  /** Seconds a tile took on one worker, by level (the mean of those made). */
  perTile: Record<number, number>;
  /** Estimates, from the tiles' times and the workers: the whole planet at level WHOLE, and a close-up filling a 1920 × 1080 screen at the finest level. */
  wholePlanet: { seconds: number; tiles: number; memoryMb: number; diskMb: number };
  closeUp: { seconds: number; tiles: number; diskMb: number };
  pictures: TestPicture[];
  /** (D900) The galaxy's part: the graphics card timed for the Galaxy Studio (absent in results kept before it). */
  galaxy?: GalaxyCardResult;
  text: string;
}

export interface TestOptions {
  onStep?: (what: string, share: number) => void;
  signal?: AbortSignal;
  /** For the interface's own tests: one region, the two coarsest zooms, few steps of erosion. */
  quick?: boolean;
  /** The pictures' size in pixels. */
  width?: number;
  height?: number;
}

const since = (t0: number) => (performance.now() - t0) / 1000;
export const say = (s: number) => (s >= 90 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : s >= 10 ? `${Math.round(s)} s` : `${s.toFixed(1)} s`);

/**
 * The three regions of the test planet shown: rainy mountains below their snow (the highest land with plenty of rain
 * and no ice round it), the coast where most water reaches the sea, and a warm desert (the most rugged land with next
 * to no rain, no ice and its warmest month above 20 °C).
 */
export function testRegions(mesh: ReturnType<typeof meshAt>, heights: ArrayLike<number>, runoffMm: ArrayLike<number>, ice: ArrayLike<number>, discharge: ArrayLike<number>, warmestC: ArrayLike<number>): Array<{ name: string; lon: number; lat: number }> {
  const n = mesh.n, deg = 180 / Math.PI;
  const near = (c: number, f: (j: number) => boolean) => { for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (f(mesh.nbr[e])) return true; return false; };
  let wet = -1, mouth = -1, dry = -1, dryRelief = -1;
  for (let c = 0; c < n; c++) {
    if (heights[c] < 0 || ice[c] > 1 || Math.abs(mesh.lat[c]) * deg > 60) continue;
    if (runoffMm[c] > 300 && !near(c, (j) => ice[j] > 1) && (wet < 0 || heights[c] > heights[wet])) wet = c;
    if (near(c, (j) => heights[j] < 0) && (mouth < 0 || discharge[c] > discharge[mouth])) mouth = c;
    if (runoffMm[c] < 20 && warmestC[c] > 20 && heights[c] > 100) {
      let r = 0;
      for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) r = Math.max(r, Math.abs(heights[mesh.nbr[e]] - heights[c]));
      if (r > dryRelief) { dryRelief = r; dry = c; }
    }
  }
  const at = (name: string, c: number) => ({ name, lon: mesh.lon[c] * deg, lat: mesh.lat[c] * deg });
  const out = [];
  if (wet >= 0) out.push(at('Rainy mountains', wet));
  if (mouth >= 0) out.push(at('A river mouth', mouth));
  if (dry >= 0) out.push(at('A warm desert', dry));
  return out;
}

/** The camera that shows a place at a scale (metres a pixel at its middle), on a planet of `radiusKm`. */
function cameraFor(lon: number, lat: number, mpp: number, width: number, height: number, radiusKm: number): Camera {
  const cam: Camera = { lon, lat, zoom: 0, rotation: 0, projection: 'mercator' };
  const m0 = metresPerPixel(makeView(cam, width, height), radiusKm);
  return { ...cam, zoom: Math.log2(m0 / mpp) };
}

export async function runDetailTest(opts: TestOptions = {}): Promise<DetailTestResult> {
  const step = (what: string, share: number) => { if (opts.signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); opts.onStep?.(what, share); };
  const width = opts.width ?? 560, height = opts.height ?? 360;
  step('Reading this computer', 0);
  const sys = await Api.system().catch(() => ({ cpu: '', threads: navigator.hardwareConcurrency || 0, memoryGb: 0, platform: '', arch: '' }));
  const workers = defaultWorkers(), pool = new WorkerPool(newWorker, workers);
  try {
    const p = new Pipeline(pool);
    const def: PlanetDefinition = newDefinition('earthlike', 4), params = simParams(def);
    // The foundation: a new planet's land, climate and surface, as the Studio's picture needs them.
    step('Making the test planet (its land, climate and surface; about half a minute)', 0.02);
    let t0 = performance.now();
    const cover = await p.product('cover', def, { ...params, width: SIM_WIDTH, height: SIM_HEIGHT, ice: true }, { signal: opts.signal });
    const base = await p.product('raster', def, { ...params, width: SIM_WIDTH, height: SIM_HEIGHT, layer: 'elevation', shore: true }, { signal: opts.signal });
    const foundation = since(t0);
    // A fast setting: the tilt, on the same land.
    step('Changing the tilt', 0.12);
    const tilted: PlanetDefinition = { ...def, body: { ...def.body, tiltDeg: 30 } };
    t0 = performance.now();
    await p.product('cover', tilted, { ...params, width: SIM_WIDTH, height: SIM_HEIGHT, ice: true }, { signal: opts.signal });
    const fastSetting = since(t0);
    // What the relief reads of the planet (D276: its foundation, rock, crust, today's plates and volcanoes, water, ice).
    const sea = (await p.product('sea', def, params)).data, water = (await p.product('water', def, params)).data;
    const src = await reliefSourceOf(p, def, params, { signal: opts.signal });
    const dp = new DetailPlanet(src, opts.quick ? { topSteps: 4, steps: 3 } : {});
    step('Drawing the whole planet roughly', 0.16);
    t0 = performance.now();
    const top = (await pool.run('reliefTop', { src, ...(opts.quick ? { steps: 4 } : {}) }, { signal: opts.signal })) as TileData & { start: Float32Array; seconds: number };
    dp.top = { h: top.h, Q: top.Q, dir: top.dir, start: top.start } as TileData;
    const level0 = since(t0);
    // The pictures: each region at each zoom, its tiles made first.
    const mesh = meshAt(params.level);
    const monthly = (await p.product('climate', def, params)).data.monthly as Float32Array, warmest = new Float32Array(mesh.n).fill(-Infinity);
    for (let m = 0; m < 12; m++) for (let c = 0; c < mesh.n; c++) warmest[c] = Math.max(warmest[c], monthly[m * mesh.n + c]);
    let regions = testRegions(mesh, sea.heights as Int16Array, water.runoff as Float32Array, water.ice as Float32Array, water.discharge as Float32Array, warmest);
    const zooms = opts.quick ? TEST_ZOOMS.slice(0, 2) : TEST_ZOOMS;
    if (opts.quick) regions = regions.slice(0, 1);
    // (The map they are drawn on: the test planet's, made apart from every project.)
    const world = new World();
    cmd.seedProject(world, 'Detail test');
    const spaceId = cmd.createSimPlanet(world, 'Test planet', def).result;
    const engine = new Engine(world);
    const grid: ElevationGrid = { width: SIM_WIDTH, height: SIM_HEIGHT, step: 1, data: Int16Array.from(base.data.raster as Float32Array, (v) => Math.max(-32000, Math.min(32000, Math.round(v)))) };
    const ground = { grid, key: `detail-test:${base.key}`, cover: { width: SIM_WIDTH, height: SIM_HEIGHT, pixels: cover.data.pixels as Uint8Array, key: `detail-test:${cover.key}`, ice: true } };
    const renderer = new MapRenderer(), t = gregorian.fromCivil({ year: 2000 }), all = PASS_DEFS.find((d) => d.name === 'all')!;
    const pictures: TestPicture[] = [];
    // (D3029: how much of the test the land is: without a graphics card the galaxies take as long as all of it, and the bar said "less than a minute left" for three.)
    const land = galaxyVolume()?.soft ? 0.5 : 0.9;
    const total = regions.length * zooms.length;
    for (const [ri, r] of regions.entries()) {
      for (const [zi, mpp] of zooms.entries()) {
        step(`${r.name}, ${TEST_ZOOM_NAMES[zi]}`, 0.2 + ((land - 0.2) * (ri * zooms.length + zi)) / total);
        const cam = cameraFor(r.lon, r.lat, mpp, width, height, src.radiusKm), view = makeView(cam, width, height);
        const bounds = viewBounds(view, 0.05)!;
        const level = levelFor(mpp, src.radiusKm, FINEST);
        const before = dp.tiles.size;
        t0 = performance.now();
        await dp.ensureAll(pool, tilesFor(level, bounds, src.radiusKm), { signal: opts.signal });
        const seconds = since(t0), made = dp.tiles.size - before;
        const detail = detailGridOf(dp, level, bounds, `${ri}:${zi}`, 1600);
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        const shot = defaultShot(spaceId, cam, t, t, 24, 0.5);
        shot.width = width; shot.height = height; shot.overlays = []; shot.graticule = false; shot.labels = false;
        renderFrame(ctx, renderer, world, engine, shot, 0, all, width, height, null, ground, { heights: detail, photo: null });
        pictures.push({ region: r.name, zoom: TEST_ZOOM_NAMES[zi], level, seconds, tiles: made, url: canvas.toDataURL('image/jpeg', 0.9) });
      }
    }
    // Estimates from the tiles' own times.
    const perTile: Record<number, number> = {};
    for (const [lv, ts] of Object.entries(dp.timing)) if (Number(lv) > 0 && ts.length) perTile[Number(lv)] = ts.reduce((a, b) => a + b, 0) / ts.length;
    const known = Object.values(perTile), anyTile = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1;
    const tileTime = (lv: number) => perTile[lv] ?? anyTile;
    // (The whole planet's relief at level WHOLE, D276: its tiles, from level 0 alone.)
    const wholeTiles = 6 * 4 ** WHOLE, wholeSeconds = level0 + (wholeTiles * tileTime(WHOLE)) / workers;
    // (A screen of 1920 × 1080 at the finest level, and the levels above it under it.)
    let closeTiles = 0, closeSeconds = 0;
    for (let lv = FINEST, w = 1920, h = 1080; lv > WHOLE; lv--, w /= 2, h /= 2) {
      const k = (Math.ceil(w / T) + 1) * (Math.ceil(h / T) + 1);
      closeTiles += k; closeSeconds += (k * tileTime(lv)) / workers;
    }
    // Memory as kept (heights, water and its way: 9 bytes a cell); on disk the heights to the metre, about half that packed.
    const tileMb = (T * T * 9) / 2 ** 20, diskTileMb = (T * T * 2 * 0.55) / 2 ** 20;
    const result: DetailTestResult = {
      machine: { cpu: sys.cpu, threads: sys.threads, memoryGb: sys.memoryGb, platform: sys.platform, workers },
      foundation, fastSetting, level0, perTile,
      wholePlanet: { seconds: wholeSeconds, tiles: wholeTiles, memoryMb: wholeTiles * tileMb, diskMb: wholeTiles * diskTileMb },
      closeUp: { seconds: closeSeconds, tiles: closeTiles, diskMb: closeTiles * diskTileMb },
      pictures, text: '',
    };
    // (D900) The galaxy's part, on the graphics card; a failure says why and the rest stands.
    step('Timing the graphics card for galaxies', land);
    try { result.galaxy = runGalaxyCardTest({ quick: opts.quick }); } catch (e) { result.galaxy = { ok: false, why: (e as Error).message }; }
    // (D3029) And a new galaxy made, to its finished picture.
    if (result.galaxy.ok) { step('Making a galaxy on the graphics card (two minutes at most)', land + (1 - land) * 0.3); result.galaxy.finished = await timeNewGalaxy({ quick: opts.quick, signal: opts.signal }); }
    // (A render's time guessed from it until renders are timed here: million pixels times samples a pixel.)
    if (!opts.quick && result.galaxy.ok && result.galaxy.renderPace) learnPace('render', 1000, result.galaxy.renderPace * 1000);
    result.text = reportText(result, src.radiusKm);
    step('Done', 1);
    return result;
  } finally {
    pool.dispose();
  }
}

/** The results as plain text, to copy and send. */
export function reportText(r: DetailTestResult, radiusKm = 6371): string {
  const lines = [
    'Map Maker: test of this computer for detailed planet maps (step 12)',
    `Computer: ${r.machine.cpu || 'unknown processor'}, ${r.machine.threads} threads, ${r.machine.memoryGb || '?'} GB, ${r.machine.platform}; ${r.machine.workers} background workers`,
    `A new planet's land, climate and surface: ${say(r.foundation)}`,
    `A fast setting changed (the tilt): ${say(r.fastSetting)}`,
    `The whole planet at about ${Math.round(cellMetres(0, radiusKm) / 1000)} km (level 0): ${say(r.level0)}`,
    `One tile (${T} x ${T} cells) on one worker, by level: ${Object.entries(r.perTile).map(([l, s]) => `${l}: ${s.toFixed(2)} s (${Math.round(cellMetres(Number(l), radiusKm))} m cells)`).join('; ')}`,
    `Estimated, the whole planet at about ${Math.round(cellMetres(WHOLE, radiusKm) / 100) / 10} km: ${say(r.wholePlanet.seconds)} (${r.wholePlanet.tiles} tiles; ${Math.round(r.wholePlanet.memoryMb)} MB of memory while kept, about ${Math.round(r.wholePlanet.diskMb)} MB on disk)`,
    `Estimated, a close-up filling a 1920 x 1080 screen at about ${Math.round(cellMetres(FINEST, radiusKm))} m: ${say(r.closeUp.seconds)} the first time (${r.closeUp.tiles} tiles, about ${Math.round(r.closeUp.diskMb)} MB on disk)`,
    'Pictures (time to make their tiles):',
    ...r.pictures.map((p) => `  ${p.region}, ${p.zoom}: ${say(p.seconds)} (${p.tiles} tiles made, down to level ${p.level})`),
    ...(r.galaxy ? galaxyCardText(r.galaxy) : []),
  ];
  return lines.join('\n');
}
