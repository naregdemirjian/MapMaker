// The planet's ground at 5 km (the Planet Studio's overhaul, Stage 2 step 13, first part, D278): what covers each cell
// of its relief and its colour seen from space, from its foundation's climate brought down to the relief.
//
// - The foundation's climate is read smoothly between its cells (as the relief reads its heights, D276). Then the
//   temperature falls with height above the foundation's ground at the planet's lapse rate, as its climate lowers the
//   relief above a cell's ground (climate/ebm.ts); and the share of the year that water lies frozen and the evaporation
//   that could happen are worked out again as the climate and the water stage work them out (ebm.ts,
//   water/hydrology.ts).
// - Each cell is then given its kind of land by the engine's own rules, and its colour as the real Earth has that kind
//   under that climate (life/kind.ts). So the foundation's kinds hold at the foundation's own scale, while snow lines,
//   tree lines and the belts of mountains follow the relief.
// - Rain may be moved by the mountains (a tile's share of mountain-rain.ts's factors). Tried on the Earth with the
//   climate's monthly winds, it made the colours worse (D278), so the map does not use it yet.
import { T, faceCells, faceDir, cellA, cellB, type V3 } from './cube.ts';
import { meshAt, type Mesh } from '../mesh/icosphere.ts';
import { walkNearest } from '../tectonics/plates.ts';
import { ringsOf, SPREAD } from './relief.ts';
import type { RainPatch } from './mountain-rain.ts';
import { BIOME_IDS, type Place } from '../life/biomes.ts';
import { colourInputs, COLOUR_INPUT_COUNT, MEASURED_KINDS } from '../life/earth-colours.ts';
import { kindOf, measuredLandColour, type KindPlace, type KindWorld } from '../life/kind.ts';
import { WATER } from '../water/hydrology.ts';

/** What the ground reads of a planet: its foundation's climate and the rules for its land, cell by cell. */
export interface GroundSource {
  radiusKm: number;
  /** The foundation's mesh level. */
  meshLevel: number;
  /** Per foundation cell: its land's height (m; the sea's 0), the share of the year water lies frozen there, its ice sheet (m). */
  height: Float32Array;
  frozen: Float32Array;
  iceM: Float32Array;
  /** Per cell where the ground has a day of its own (D262): its days' high (°C); a cap of ice (D261); its crust (bare rock's colour, D259). */
  dayHigh?: Float32Array;
  caps?: Uint8Array;
  crust?: Uint8Array;
  /** Month m of cell c at [m·n + c]: temperature (°C), rain and snow (mm), sunlight at the top of the air (W/m²). */
  temp: Float32Array;
  precip: Float32Array;
  sun: Float32Array;
  /** The winds of the first and seventh months, east and north (m/s), cell c at [2c] and [2c + 1]. */
  windJan: Float32Array;
  windJul: Float32Array;
  /** The rules for each place (life/kind.ts), and whether the colours measured from the Earth colour its land (D273). */
  world: KindWorld;
  measured: boolean;
  /** The planet's lapse rate (K/km) and the days in each of its months. */
  lapse: number;
  monthDays: number;
  /** A world with no sea (its heights against its lowest ground). */
  noSea: boolean;
}

// ---------------------------------------------------------------- the foundation read smoothly

/** How the foundation is read at a place: its nearest cell and the two rings round it, by Gaussian weights (as relief.ts). */
export interface Reader { mesh: Mesh; rs: Int32Array; rl: Int32Array; inv: number; hint: number; idx: Int32Array; w: Float64Array; count: number }
export function readerOf(meshLevel: number): Reader {
  const mesh = meshAt(meshLevel), { start, list } = ringsOf(mesh), sigma = 0.6 * Math.sqrt((4 * Math.PI) / mesh.n);
  return { mesh, rs: start, rl: list, inv: 1 / (sigma * sigma), hint: 0, idx: new Int32Array(SPREAD), w: new Float64Array(SPREAD), count: 0 };
}
export function readAt(r: Reader, p: ArrayLike<number>): void {
  const x = p[0], y = p[1], z = p[2], xyz = r.mesh.xyz;
  r.hint = walkNearest(r.mesh, x, y, z, r.hint);
  let q = 0, sw = 0;
  for (let e = r.rs[r.hint]; e < r.rs[r.hint + 1]; e++, q++) {
    const m = r.rl[e], d = Math.acos(Math.max(-1, Math.min(1, x * xyz[3 * m] + y * xyz[3 * m + 1] + z * xyz[3 * m + 2])));
    const w = Math.exp(-d * d * r.inv);
    r.idx[q] = m; r.w[q] = w; sw += w;
  }
  for (let k = 0; k < q; k++) r.w[k] /= sw;
  r.count = q;
}
/** The value read of a field (stride 1, or month `m` of `n` cells). */
export function read(r: Reader, f: ArrayLike<number>, m = 0, n = 0): number {
  let s = 0;
  const o = m * n;
  for (let k = 0; k < r.count; k++) s += r.w[k] * f[o + r.idx[k]];
  return s;
}

// ---------------------------------------------------------------- the ground of a tile

/** A relief tile to give its ground: its place (at the relief's `level`), its heights (T × T), its share of the rain. */
export interface GroundJob { face: number; x: number; y: number; level: number; src: GroundSource; h: ArrayLike<number>; rain: RainPatch | null }
/**
 * A tile's ground: per cell its colour (RGB; the sea's none) and, if asked for, its kind of land (BIOME_IDS index) and
 * its warmest month's temperature (°C) and year's rain (mm).
 */
export interface GroundTile { rgb: Uint8Array; kind?: Uint8Array; warmest?: Float32Array; rain?: Float32Array }

/** Cells between the places the foundation is read at for a tile (linear between). */
const SUB = 8;
/** Values read at each of those places: temperature, rain and sunlight of each month, height, frozen share, ice sheet, days' high. */
const READ = 40;
const MEASURED = new Set<string>(MEASURED_KINDS);
const LATENT = 2.45e6;

/** What covers each cell of a relief tile and its colour (see the file's head). */
export function groundTile(job: GroundJob, opts: { kinds?: boolean; climate?: boolean } = {}): GroundTile {
  const { face, x, y, level, src } = job, N = faceCells(level), S = T / SUB + 1, n = meshAt(src.meshLevel).n;
  const reader = readerOf(src.meshLevel), at = new Float64Array(S * S * READ), p: V3 = [0, 0, 0];
  const nearest = new Int32Array(S * S);
  for (let sj = 0; sj < S; sj++) for (let si = 0; si < S; si++) {
    faceDir(face, cellA(x * T + si * SUB, N), cellB(y * T + sj * SUB, N), p);
    readAt(reader, p);
    const o = (sj * S + si) * READ;
    for (let m = 0; m < 12; m++) { at[o + m] = read(reader, src.temp, m, n); at[o + 12 + m] = read(reader, src.precip, m, n); at[o + 24 + m] = read(reader, src.sun, m, n); }
    at[o + 36] = read(reader, src.height); at[o + 37] = read(reader, src.frozen); at[o + 38] = read(reader, src.iceM);
    at[o + 39] = src.dayHigh ? read(reader, src.dayHigh) : 0;
    nearest[sj * S + si] = reader.hint;
  }
  const rgb = new Uint8Array(3 * T * T), kinds = opts.kinds ? new Uint8Array(T * T) : null;
  const warmest = opts.climate ? new Float32Array(T * T) : null, yearRain = opts.climate ? new Float32Array(T * T) : null;
  const temp = new Float64Array(12), precip = new Float64Array(12), v = new Float64Array(READ), x7 = new Float64Array(COLOUR_INPUT_COUNT);
  const frozenA = new Float64Array(1), petA = new Float64Array(1), iceA = new Float64Array(1);
  const place: Place = { temp, precip, pet: 0, height: 0, water: 0, ice: 0 };
  const kp: KindPlace = { frozenYear: 0, caps: false, dayHigh: -Infinity, crust: -1 };
  const lapse = src.lapse / 1000, root12 = Math.sqrt(12), rain = job.rain, factor = rain ? N / rain.N : 1;
  const seasonOf = Float64Array.from({ length: 12 }, (_, m) => (1 - Math.cos((2 * Math.PI * m) / 12)) / 2);
  for (let j = 0; j < T; j++) {
    const fy = j / SUB, j0 = Math.min(S - 2, Math.floor(fy)), ty = fy - j0;
    // (This row's share of the rain: its place among the coarse cells.)
    const ry = rain ? Math.max(0, Math.min(rain.h - 1, ((y * T + j + 0.5) / factor - 0.5) - rain.y0)) : 0;
    const rj0 = rain ? Math.min(rain.h - 2 < 0 ? 0 : rain.h - 2, Math.floor(ry)) : 0, rty = rain ? Math.min(1, ry - rj0) : 0;
    for (let i = 0; i < T; i++) {
      const fx = i / SUB, i0 = Math.min(S - 2, Math.floor(fx)), tx = fx - i0;
      const a = (j0 * S + i0) * READ, b = a + READ, c = a + S * READ, e = c + READ;
      const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
      for (let k = 0; k < READ; k++) v[k] = at[a + k] * w00 + at[b + k] * w10 + at[c + k] * w01 + at[e + k] * w11;
      const cell = j * T + i, h = job.h[cell];
      const wet = !src.noSea && h < 0;
      // The year here: the foundation's, cooler with height above its ground (warmer below it); its rain the
      // foundation's, or moved by the mountains where their share is given.
      const drop = wet ? 0 : lapse * (h - v[36]);
      let rj = 1, rl = 1;
      if (rain) {
        const rx = Math.max(0, Math.min(rain.w - 1, ((x * T + i + 0.5) / factor - 0.5) - rain.x0));
        const ri0 = Math.min(rain.w - 2 < 0 ? 0 : rain.w - 2, Math.floor(rx)), rtx = Math.min(1, rx - ri0), q = rj0 * rain.w + ri0;
        const q1 = rain.w > 1 ? 1 : 0, qw = rain.h > 1 ? rain.w : 0;
        rj = (rain.jan[q] * (1 - rtx) + rain.jan[q + q1] * rtx) * (1 - rty) + (rain.jan[q + qw] * (1 - rtx) + rain.jan[q + qw + q1] * rtx) * rty;
        rl = (rain.jul[q] * (1 - rtx) + rain.jul[q + q1] * rtx) * (1 - rty) + (rain.jul[q + qw] * (1 - rtx) + rain.jul[q + qw + q1] * rtx) * rty;
      }
      let frozen = 0, pet = 0;
      for (let m = 0; m < 12; m++) {
        const t = v[m] - drop;
        temp[m] = t;
        precip[m] = Math.max(0, v[12 + m]) * (rj + (rl - rj) * seasonOf[m]);
        frozen += Math.max(0, Math.min(1, -t / 10)) / 12;
        // (Hargreaves and Samani 1985, as the water stage: water/hydrology.ts waterBalance.)
        pet += 0.0023 * ((Math.max(0, v[24 + m]) * 86_400) / LATENT) * Math.max(0, t + 17.8) * root12 * src.monthDays;
      }
      if (warmest && yearRain) { let hot = -Infinity, year = 0; for (let m = 0; m < 12; m++) { hot = Math.max(hot, temp[m]); year += precip[m]; } warmest[cell] = hot; yearRain[cell] = year; }
      const ice = Math.max(0, v[38]);
      place.pet = pet; place.height = h; place.ice = ice;
      place.water = wet ? WATER.sea : ice > 50 ? WATER.ice : WATER.land;
      const near = nearest[Math.round(fy) * S + Math.round(fx)];
      kp.frozenYear = wet ? v[37] : frozen;
      kp.caps = !!src.caps?.[near];
      kp.dayHigh = src.dayHigh ? v[39] - drop : -Infinity;
      kp.crust = src.crust ? src.crust[near] : -1;
      const k = kindOf(place, src.world, kp);
      if (kinds) kinds[cell] = BIOME_IDS.indexOf(k.biome);
      if (wet || k.biome === 'sea' || k.biome === 'seaIce') continue;
      let col: readonly number[] = k.rgb;
      if (src.measured && k.custom < 0 && MEASURED.has(k.biome)) {
        frozenA[0] = frozen; petA[0] = pet; iceA[0] = ice;
        col = measuredLandColour(k.biome, colourInputs(0, 1, temp, precip, frozenA, petA, iceA, x7), src.world.life.vegetation) ?? k.rgb;
      }
      rgb[3 * cell] = col[0]; rgb[3 * cell + 1] = col[1]; rgb[3 * cell + 2] = col[2];
    }
  }
  return { rgb, ...(kinds ? { kind: kinds } : {}), ...(warmest && yearRain ? { warmest, rain: yearRain } : {}) };
}
