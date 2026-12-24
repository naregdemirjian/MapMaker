// Satellite colours on simulated planets close in (Map Studio, D4009): the planet's climate as a picture for the
// close-in rule (terrain/mapcolour-climate.ts), read smoothly of its foundation as its ground reads it
// (planet/detail/ground.ts): each month's temperature brought to sea level by the planet's own lapse rate, the year's
// rain, where its ice lasts, and the tone of the rock at its surface. Plain arithmetic on what the planet's own
// calculation left: nothing of the planet is changed or kept.
import { readerOf, readAt, read, WIDE, type GroundSource } from '../planet/detail/ground.ts';
import { growingWarmth, snowLineOf, type ClimatePicture } from '../terrain/mapcolour-climate.ts';
import { asItIsNow, derive, waterState, withAirAsItIs, WATER_TRIPLE_BAR } from '../planet/model/physics.ts';
import { SCORCHED_FROM, rockColour } from '../planet/life/biomes.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import type { TerrainPalette } from '../terrain/look.ts';

/**
 * (D4019) The year's mean (°C) from which a world without seas is baked rock: from there on most of its ground is past
 * SCORCHED_FROM in its warmest month, which is what the planet's own kinds of land go by (D259). Measured on twelve dry
 * worlds: at the Earth's tilt half of the ground is from 67 on, dry land swinging some 30 °C over the year (with no tilt
 * from about 88, at 45 degrees from about 50).
 */
const BAKED_FROM = SCORCHED_FROM - 30;
/**
 * (D4019) A planet as it is now, its year's mean (°C), and whether its rock is baked dry at that. With the seas it once
 * had, a desert world of 17 °C came out at 1,461.
 */
function nowOf(def: PlanetDefinition): { d: PlanetDefinition; warmth: number; baked: boolean } {
  const d = asItIsNow(withAirAsItIs(def)), warmth = derive(d).surfaceK - 273.15;
  return { d, warmth, baked: warmth >= (d.water.oceanFraction > 0 ? SCORCHED_FROM : BAKED_FROM) };
}

/** (D4022) Whether a planet has no seas now: its water lost, or never there. */
export function withoutSeas(def: PlanetDefinition): boolean {
  const { d } = nowOf(def), fate = waterState(d, d.water.oceanFraction).fate;
  return fate !== 'liquid' && fate !== 'frozen';
}

const rocks = new WeakMap<PlanetDefinition, boolean>();
/**
 * (D4015) Whether a planet is bare rock no climate has coloured: too little air for liquid water (D261), or so hot that
 * its rock is baked dry (D259). Nothing on the Earth looks like it, so with the satellite colours too it keeps its own
 * rock's: the dark plains of an airless world, a lava world's molten face (as a quick planet without life keeps its own).
 */
export function ownRock(def: PlanetDefinition): boolean {
  const have = rocks.get(def);
  if (have !== undefined) return have;
  const { d, baked } = nowOf(def), rock = d.atmosphere.pressureBar < WATER_TRIPLE_BAR || baked;
  rocks.set(def, rock);
  return rock;
}

const tints = new WeakMap<PlanetDefinition, TerrainPalette | null>();
/**
 * (D4018) The palette a simulated planet's land is tinted by while its colours are worked out (some seconds after its
 * map is opened), where nothing on it is green: rock baked dry, a world frozen over, dead ground with seas or without.
 * Null: the chosen look's own tints, an Earth-like world's. (D4019: without seas no rain falls and nothing grows, whatever
 * life its settings have.)
 */
export function tintsMeanwhile(def: PlanetDefinition): TerrainPalette | null {
  const have = tints.get(def);
  if (have !== undefined) return have;
  const { d, warmth, baked } = nowOf(def), fate = waterState(d, d.water.oceanFraction).fate, seas = fate === 'liquid' || fate === 'frozen';
  const p = baked ? 'volcanic' : seas && warmth < -25 ? 'ice' : def.life.vegetation !== 'none' && d.water.oceanFraction > 0 && fate !== 'sublimed' ? null : seas ? 'desert' : 'moon';
  tints.set(def, p);
  return p;
}

/** What the picture reads of a planet's ground source. */
export type ClimateSource = Pick<GroundSource, 'meshLevel' | 'radiusKm' | 'height' | 'iceM' | 'caps' | 'temp' | 'precip' | 'lapse' | 'bare' | 'bareMean'> & Partial<Pick<GroundSource, 'noSea' | 'crust'>> & { world: { thin: boolean; life: { vegetation: string } } };

/**
 * (D4022) Bare rock's lightness by its crust, as the planet's own look draws it (planet/life/kind.ts, D259; test): the
 * dark basalt of an ocean's floor, an island arc's, the paler rock of continents (by CRUST's numbers; none as continents).
 */
export const CRUST_TONE: readonly number[] = [1.08, 0.76, 1.08, 0.9];
/**
 * (D4022) Ground counts as scorched dry from SCORCHED_FROM in its warmest month (the planet's own kinds of land,
 * D259); here over this many degrees either way of it, as every border between kinds of land is soft in these colours
 * (by eye: no measure of it).
 */
const SCORCH_SOFT = 10;
const ss = (x: number, lo: number, hi: number): number => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

/** How much of the rock's own tone the bare ground takes (1: all of its difference from the mean bare ground, as measured on the Earth: D280; D4015, 0.7 before). */
const ROCK_TONE = 1;

/**
 * A planet's climate as the satellite colours' picture (`width` × `height`, longitude and latitude): read widely
 * between its foundation's cells, so that nothing of their six sides shows. `frozen`: where its sea lies frozen.
 */
export function climatePictureOf(src: ClimateSource, frozen: ClimatePicture['frozen'] = null, width = 512, height = 256): ClimatePicture {
  const m = climatePictureMaker(src, frozen, width, height);
  m.rows(0, height);
  return m.picture;
}

/** The same in slices: the picture, and what fills its rows `j0` to `j1` (all of them must be filled; a quarter of a second in all). */
export function climatePictureMaker(src: ClimateSource, frozen: ClimatePicture['frozen'] = null, width = 512, height = 256): { picture: ClimatePicture; rows: (j0: number, j1: number) => void } {
  const n = src.height.length, lapse = src.lapse, f = { mean: new Float32Array(n), grow: new Float32Array(n), snow: new Float32Array(n), rain: new Float32Array(n), ice: new Float32Array(n) };
  const warmth = new Float64Array(12), fall = new Float64Array(12);
  const rockOf = src.bare && src.bareMean ? new Float32Array(3 * n) : null;
  // (D4022) The planet's own rock: its crust's tone on a world without seas; where a month is hot enough, its scorched rock.
  const toneOf = src.noSea && src.crust ? Float32Array.from(src.crust, (c) => CRUST_TONE[c] ?? CRUST_TONE[0]) : null, bakedOf = new Float32Array(4 * n);
  let anyBaked = false;
  for (let c = 0; c < n; c++) {
    // (Brought to sea level: warmer by the planet's lapse rate for the height of the foundation's ground.)
    const up = (lapse * Math.max(0, src.height[c])) / 1000;
    let sum = 0, hot = -Infinity, year = 0;
    for (let m = 0; m < 12; m++) {
      const t = src.temp[m * n + c];
      sum += t; hot = Math.max(hot, t); year += fall[m] = Math.max(0, src.precip[m * n + c]);
      warmth[m] = t + up;
    }
    const mean = sum / 12;
    f.mean[c] = mean + up; f.grow[c] = growingWarmth(mean, hot) + up; f.snow[c] = snowLineOf(warmth, fall, lapse); f.rain[c] = year;
    f.ice[c] = src.iceM[c] > 50 || src.caps?.[c] ? 1 : 0;
    if (rockOf) for (let q = 0; q < 3; q++) rockOf[3 * c + q] = (src.bare![3 * c + q] / src.bareMean![q]) ** ROCK_TONE;
    const scorched = ss(hot, SCORCHED_FROM - SCORCH_SOFT, SCORCHED_FROM + SCORCH_SOFT);
    if (scorched > 0) {
      // (As kindOf colours it: the rock's colour by its heat, toned by its crust until its own glow shows.)
      const rgb = rockColour(Math.max(hot, SCORCHED_FROM)), tone = src.crust ? (CRUST_TONE[src.crust[c]] ?? CRUST_TONE[0]) : 1, glow = Math.max(0, Math.min(1, (hot - 650) / 450)), by = tone + (1 - tone) * glow;
      for (let q = 0; q < 3; q++) bakedOf[4 * c + q] = scorched * Math.min(1, (rgb[q] * by) / 255);
      bakedOf[4 * c + 3] = scorched; anyBaked = true;
    }
  }
  const size = width * height, out: ClimatePicture = {
    width, height, mean: new Float32Array(size), grow: new Float32Array(size), snow: new Float32Array(size), rain: new Float32Array(size), ice: new Float32Array(size),
    ...(rockOf ? { rock: new Float32Array(3 * size) } : {}), ...(toneOf ? { tone: new Float32Array(size) } : {}), ...(anyBaked ? { baked: new Float32Array(4 * size) } : {}), lapse, radiusKm: src.radiusKm, plants: src.world.life.vegetation !== 'none' && !src.world.thin, frozen,
  };
  const reader = readerOf(src.meshLevel, WIDE), p = [0, 0, 0];
  const rows = (j0: number, j1: number): void => {
    for (let j = Math.max(0, j0); j < Math.min(height, j1); j++) {
      const lat = ((90 - ((j + 0.5) * 180) / height) * Math.PI) / 180, cos = Math.cos(lat);
      p[2] = Math.sin(lat);
      for (let i = 0; i < width; i++) {
        const lon = ((-180 + ((i + 0.5) * 360) / width) * Math.PI) / 180, k = j * width + i;
        p[0] = cos * Math.cos(lon); p[1] = cos * Math.sin(lon);
        readAt(reader, p);
        out.mean[k] = read(reader, f.mean); out.grow[k] = read(reader, f.grow); out.snow[k] = read(reader, f.snow); out.rain[k] = read(reader, f.rain); out.ice[k] = read(reader, f.ice);
        if (rockOf) for (let q = 0; q < 3; q++) { let v = 0; for (let e = 0; e < reader.count; e++) v += reader.w[e] * rockOf[3 * reader.idx[e] + q]; out.rock![3 * k + q] = v; }
        if (toneOf) out.tone![k] = read(reader, toneOf);
        if (anyBaked) for (let q = 0; q < 4; q++) { let v = 0; for (let e = 0; e < reader.count; e++) v += reader.w[e] * bakedOf[4 * reader.idx[e] + q]; out.baked![4 * k + q] = v; }
      }
    }
  };
  return { picture: out, rows };
}
