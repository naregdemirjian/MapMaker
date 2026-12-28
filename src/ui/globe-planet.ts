// The project's invented planet on the globe (D447): its heights and its ground's colours as the map's satellite look
// has them (a simulated planet's relief at about 5 km and its ground where made, its history's meanwhile; a generated
// planet's heights and land cover), its sea coloured by its depth as the Earth's photograph has it (SEA_FROM_SPACE),
// frozen sea white; and its size, day, year, tilt and air from its settings. In the app's own bundle: the globe's is
// handed the pictures and the numbers, and knows nothing of planets.
import { store } from './store.ts';
import { simOf, planetOf, sculptOf, seaLevelPoints, terrainLook } from '../world-model/world-settings.ts';
import { PALETTES } from '../terrain/look.ts';
import { seaLevelAt } from '../terrain/sea-level.ts';
import type { ElevationGrid } from '../terrain/grid.ts';
import { paintedCover, type TerrainCover } from '../terrain/cover.ts';
import { stampsAt } from '../terrain/sculpt.ts';
import { sculpted } from '../terrain/sculpt-cache.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import type { InventedSpec } from '../globe3d/worlds.ts';
import type { HeatSpec } from '../globe3d/heat.ts';
import type { WeatherSpec } from '../globe3d/weather.ts';
import { climateOf } from '../terrain/biomes.ts';
import { meshAt } from '../planet/mesh/icosphere.ts';
import { sampleGrid } from '../planet/mesh/transfer.ts';
import { bareGround, dryGround, isInventedMap, forGlobe, specOf } from './globe-paint.ts';
import { heatSteps, mayGlow } from './globe-heat.ts';
import { generatedWeather, hasWeather, ownClouds, weatherFrom } from './globe-weather.ts';
import { systemOfMap } from './globe-bodies.ts';
import type { SystemOf } from '../globe3d/bodies.ts';
import { planetPipeline, simParams, QUICK_LEVEL } from './planet-engine.ts';

export { isInventedMap };

/** An invented planet's pictures for the globe. */
export interface InventedPictures {
  key: string;
  spec: InventedSpec;
  /** Its ground's colours (sRGB; longitude -180 to 180 across, rows from the north), its sea by its depth. */
  colour: ImageData;
  /** Where water stands (red 255), as large as the colours. */
  water: ImageData;
  /** Its heights (km above its sea; rows from the north), as the map has them. */
  heights: { width: number; height: number; km: Float32Array };
}

/** Whether the map open can be shown as a planet now: its pictures' key and their maker, or why not, or what it waits for. */
export type InventedNow =
  | { ready: true; key: string; name: string; /** (D1170) These are the colours it stays with: not the first ones of a quick planet whose climate's are being made. */ last: boolean; make: () => Promise<InventedPictures>; heat: () => Promise<HeatSpec | null>; weather: () => Promise<{ spec: WeatherSpec; key: string } | null> }
  | { ready: false; problem: string | null; waiting: string | null };

// (D1167) Each of these is asked of the map open, or of any other of the project (the worlds of a solar system flown through).
/** (D1010) Whether a map is of a planet whose ground could glow, from its settings alone (known at once). */
export function openMayGlow(spaceId = store.spaceId): boolean { const space = store.world?.get('map_space', spaceId), def = space && simOf(space); return !!def && mayGlow(def); }

/** (D1014) The planet of a map, as its settings have it (its size, star and air): known at once, before its ground. */
export function openSpec(spaceId = store.spaceId): InventedSpec | null { const space = store.world?.get('map_space', spaceId); return space && isInventedMap(space) ? specOf(space) : null; }

/** (D1120) The star system round the planet of a map: its own second star, or the solar system it is linked to (null: its one star). */
export function openSystem(spaceId = store.spaceId): SystemOf | null { const w = store.world, space = w?.get('map_space', spaceId); return w && space && isInventedMap(space) ? systemOfMap(w, space) : null; }

/**
 * (Map Studio, D4035) A planet's ground as the map has it: sculpted and with the user's own rivers, at the date viewed
 * (`before`: as it was made; `strokes`: all of them, painted biomes too). Null while its heights are being made.
 */
export function groundOf(space: MapSpaceRow) {
  const before = store.terrainOf(space), strokes = stampsAt(sculptOf(space), store.time);
  return before && { ...sculpted(before.grid, before.key, strokes, (space.radius_m ?? 6371008.8) / 1000), before, strokes };
}

/** A map as a planet for the globe, as far as it is ready (what is not is started, as the map would). */
export function inventedNow(spaceId = store.spaceId): InventedNow {
  const w = store.world;
  if (!w) return { ready: false, problem: 'Open a project with a map of one of your planets to see it here.', waiting: null };
  const space = w.get('map_space', spaceId);
  if (!space || !isInventedMap(space)) return { ready: false, problem: 'The map open is not of an invented planet: open the map of one of yours (Planet Studio makes them) to see it here.', waiting: null };
  const ground = groundOf(space);
  if (!ground) return { ready: false, problem: null, waiting: 'Its heights are being made…' };
  // (A simulated planet's ground at its relief's level once made, D279, with its fine pattern, D352; its history's
  // colours meanwhile.)
  // (Map Studio, D4010) Where the map's terrain view has the satellite colours, the planet in them here too.
  const look = terrainLook(space), own = !!look && !!PALETTES[look.palette].own, bare = store.coverOf(space, ground, true, own);
  if (!bare) return { ready: false, problem: null, waiting: 'Its colours are being made…' };
  const cover = paintedCover(bare, ground.strokes, (space.radius_m ?? 6371008.8) / 1000, own);
  const sea = seaLevelAt(seaLevelPoints(space), store.time);
  const key = `${store.projectId}|${spaceId}|${ground.key}|${cover.key}|${sea}|${space.radius_m}|${space.name}`;
  const last = !planetOf(space) || !look?.climate || own || cover.key.startsWith('quick-cover:');
  return { ready: true, key, last, name: simOf(space)?.name || space.name, make: () => makePictures(space, ground.grid, cover, sea, key), heat: () => heatOf(space), weather: () => weatherOf(space, ground.before.grid, `${store.projectId}|${spaceId}|${ground.before.key}`) };
}

/**
 * (D1008) The planet's heat for the globe's glow (globe-heat.ts): from its own model's products, which its map's
 * colours were made from (so they are there already). Null for a planet whose ground cannot glow (no stage is asked
 * then) and for a generated planet, which has no model.
 */
async function heatOf(space: MapSpaceRow): Promise<HeatSpec | null> {
  const def = simOf(space);
  if (!def || !mayGlow(def)) return null;
  const p = planetPipeline(), params = simParams(def);
  const [sea, climate, biomes] = await Promise.all([params.sea ? p.product('sea', def, params) : null, p.product('climate', def, params), p.product('biomes', def, params)]);
  // (D1174) A little at a time, the app drawing between, as its pictures: some 60 ms in all, on the way to it.
  const steps = heatSteps(def, params.level, sea?.data ?? null, climate.data, biomes.data);
  for (let t = performance.now(); ;) {
    const s = steps.next();
    if (s.done) return s.value;
    if (performance.now() - t > 8) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); }
  }
}

/**
 * (D1060) The planet's weather for the globe's clouds (globe-weather.ts): from its own model's products, which its
 * map's colours were made from (so they are there already); a generated planet's from the same models on its own
 * heights, as its colours are (D169). Null for a planet without weather (no air, no clouds asked, too hot, a gas
 * giant), and while invented planets' clouds are switched off.
 */
async function weatherOf(space: MapSpaceRow, grid: ElevationGrid, key: string): Promise<{ spec: WeatherSpec; key: string } | null> {
  if (!ownClouds()) return null;
  const def = simOf(space), p = planetPipeline();
  if (def) {
    if (!hasWeather(def)) return null;
    const params = simParams(def);
    const [temperature, climate] = await Promise.all([p.product('temperature', def, params), p.product('climate', def, params)]);
    const spec = weatherFrom(def, params.level, temperature.data, climate.data);
    return spec && { spec, key };
  }
  const planet = planetOf(space);
  if (!planet) return null;
  const mesh = meshAt(QUICK_LEVEL), h = sampleGrid(mesh, grid.data, grid.width, grid.height, grid.step), heights = new Int16Array(mesh.n);
  let sea = 0;
  for (let c = 0; c < mesh.n; c++) { heights[c] = Math.max(-32_000, Math.min(32_000, Math.round(h[c]))); if (heights[c] < 0) sea += mesh.area[c]; }
  const g = generatedWeather(planet, (space.radius_m ?? 6371008.8) / 1000, sea / (4 * Math.PI), climateOf(planet).warmth);
  if (!g) return null;
  const params = { level: QUICK_LEVEL, heights };
  const [temperature, climate] = await Promise.all([p.product('temperature', g.def, params), p.product('climate', g.def, params)]);
  const spec = weatherFrom(g.def, QUICK_LEVEL, temperature.data, climate.data, g.clouds);
  return spec && { spec, key };
}

async function coverPixels(c: TerrainCover): Promise<Uint8ClampedArray<ArrayBuffer>> {
  if (c.pixels instanceof Uint8Array) return new Uint8ClampedArray(c.pixels);
  const cv = new OffscreenCanvas(c.width, c.height), ctx = cv.getContext('2d')!;
  ctx.drawImage(c.pixels, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height).data;
}

async function makePictures(space: MapSpaceRow, grid: ElevationGrid, cover: TerrainCover, seaM: number, key: string): Promise<InventedPictures> {
  // (D1068) A gas giant's bands are its own colours, not ground under the Earth's plants and soils.
  const pixels = await coverPixels(cover), c = { width: cover.width, height: cover.height, pixels, ice: cover.ice }, spec = specOf(space), bare = spec.giant ? -1 : bareGround(simOf(space), spec.pressureBar);
  // (A few rows at a time, the app drawing between: D1170, by the time they take, 8 ms.)
  const rows = Math.max(1, Math.floor(65536 / cover.width));
  await new Promise((r) => setTimeout(r, 0));
  let t = performance.now(), made = forGlobe(grid, c, seaM, undefined, 0, rows, bare);
  for (let y = rows; y < cover.height; y += rows) {
    if (performance.now() - t > 8) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); }
    made = forGlobe(grid, c, seaM, made, y, y + rows, bare);
  }
  const { water, km } = made;
  // (D1066) Its bare dry ground, for its air's dust: read from the picture just made.
  if (!spec.giant) spec.ground = dryGround(pixels, water, cover.width, cover.height);
  // (D1068) And a gas giant's map has no heights that could cast shade: its cloud tops lie level.
  else km.fill(0);
  return {
    key, spec,
    colour: new ImageData(pixels, cover.width, cover.height), water: new ImageData(water, cover.width, cover.height),
    heights: { width: grid.width, height: grid.height, km },
  };
}
