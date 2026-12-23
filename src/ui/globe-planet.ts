// The project's invented planet on the globe (D447): its heights and its ground's colours as the map's satellite look
// has them (a simulated planet's relief at about 5 km and its ground where made, its history's meanwhile; a generated
// planet's heights and land cover), its sea coloured by its depth as the Earth's photograph has it (SEA_FROM_SPACE),
// frozen sea white; and its size, day, year, tilt and air from its settings. In the app's own bundle: the globe's is
// handed the pictures and the numbers, and knows nothing of planets.
import { store } from './store.ts';
import { simOf, seaLevelPoints, terrainLook } from '../world-model/world-settings.ts';
import { PALETTES } from '../terrain/look.ts';
import { seaLevelAt } from '../terrain/sea-level.ts';
import type { ElevationGrid } from '../terrain/grid.ts';
import type { TerrainCover } from '../terrain/cover.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import type { InventedSpec } from '../globe3d/worlds.ts';
import type { HeatSpec } from '../globe3d/heat.ts';
import { bareGround, isInventedMap, forGlobe, specOf } from './globe-paint.ts';
import { heatFrom, mayGlow } from './globe-heat.ts';
import { planetPipeline, simParams } from './planet-engine.ts';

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
  | { ready: true; key: string; name: string; make: () => Promise<InventedPictures>; heat: () => Promise<HeatSpec | null> }
  | { ready: false; problem: string | null; waiting: string | null };

/** (D1010) Whether the map open is of a planet whose ground could glow, from its settings alone (known at once). */
export function openMayGlow(): boolean { const space = store.world?.get('map_space', store.spaceId), def = space && simOf(space); return !!def && mayGlow(def); }

/** (D1014) The planet of the map open, as its settings have it (its size, star and air): known at once, before its ground. */
export function openSpec(): InventedSpec | null { const space = store.world?.get('map_space', store.spaceId); return space && isInventedMap(space) ? specOf(space) : null; }

/** The map open as a planet for the globe, as far as it is ready (what is not is started, as the map would). */
export function inventedNow(): InventedNow {
  const w = store.world;
  if (!w) return { ready: false, problem: 'Open a project with a map of one of your planets to see it here.', waiting: null };
  const space = w.get('map_space', store.spaceId);
  if (!space || !isInventedMap(space)) return { ready: false, problem: 'The map open is not of an invented planet: open the map of one of yours (Planet Studio makes them) to see it here.', waiting: null };
  const ground = store.terrainOf(space);
  if (!ground) return { ready: false, problem: null, waiting: 'Its heights are being made…' };
  // (A simulated planet's ground at its relief's level once made, D279, with its fine pattern, D352; its history's
  // colours meanwhile.)
  // (Map Studio, D4010) Where the map's terrain view has the satellite colours, the planet in them here too.
  const look = terrainLook(space);
  const cover = store.coverOf(space, ground, true, !!look && !!PALETTES[look.palette].own);
  if (!cover) return { ready: false, problem: null, waiting: 'Its colours are being made…' };
  const sea = seaLevelAt(seaLevelPoints(space), store.time);
  const key = `${store.projectId}|${store.spaceId}|${ground.key}|${cover.key}|${sea}|${space.radius_m}|${space.name}`;
  return { ready: true, key, name: simOf(space)?.name || space.name, make: () => makePictures(space, ground.grid, cover, sea, key), heat: () => heatOf(space) };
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
  return heatFrom(def, params.level, sea?.data ?? null, climate.data, biomes.data);
}

async function coverPixels(c: TerrainCover): Promise<Uint8ClampedArray<ArrayBuffer>> {
  if (c.pixels instanceof Uint8Array) return new Uint8ClampedArray(c.pixels);
  const cv = new OffscreenCanvas(c.width, c.height), ctx = cv.getContext('2d')!;
  ctx.drawImage(c.pixels, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height).data;
}

async function makePictures(space: MapSpaceRow, grid: ElevationGrid, cover: TerrainCover, seaM: number, key: string): Promise<InventedPictures> {
  const pixels = await coverPixels(cover), c = { width: cover.width, height: cover.height, pixels, ice: cover.ice }, spec = specOf(space), bare = bareGround(simOf(space), spec.pressureBar);
  // (A few rows at a time, the app drawing between: a quarter of a million pixels, some 10 ms, each.)
  const rows = Math.max(1, Math.floor(262144 / cover.width));
  let made = forGlobe(grid, c, seaM, undefined, 0, rows, bare);
  for (let y = rows; y < cover.height; y += rows) {
    await new Promise((r) => setTimeout(r, 0));
    made = forGlobe(grid, c, seaM, made, y, y + rows, bare);
  }
  const { water, km } = made;
  return {
    key, spec,
    colour: new ImageData(pixels, cover.width, cover.height), water: new ImageData(water, cover.width, cover.height),
    heights: { width: grid.width, height: grid.height, km },
  };
}
