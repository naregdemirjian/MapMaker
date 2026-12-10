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
import { T, faceCells, faceDir, cellA, cellB, cellMetres, type V3 } from './cube.ts';
import { meshAt, type Mesh } from '../mesh/icosphere.ts';
import { walkNearest, CRUST } from '../tectonics/plates.ts';
import { ringsOf, SPREAD } from './relief.ts';
import type { RainPatch } from './mountain-rain.ts';
import type { WaterPatch } from './water.ts';
import { BIOME, BIOME_IDS, SEA_ICE_FROM, type Place } from '../life/biomes.ts';
import { colourInputs, steepGroundColour, COLOUR_INPUT_COUNT, MEASURED_KINDS } from '../life/earth-colours.ts';
import { kindOf, kindsNear, measuredLandColour, type Kind, type KindPlace, type KindShares, type KindWorld } from '../life/kind.ts';
import { slopeFactor } from '../life/rock-colours.ts';
import { INLAND_WATER } from '../life/rock-colours.data.ts';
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
  /**
   * (D280) Bare ground's colour by the rock at the surface, per foundation cell (RGB at [3c], 0 to 255), and the mean
   * colour of the Earth's bare ground the measured colours already hold: where plants leave the ground bare, a place's
   * colour moves by its rock's difference from that mean.
   */
  bare?: Float32Array;
  bareMean?: readonly number[];
}

// ---------------------------------------------------------------- the foundation read smoothly

/** How the foundation is read at a place: its nearest cell and the two rings round it, by Gaussian weights (as relief.ts). */
export interface Reader { mesh: Mesh; rs: Int32Array; rl: Int32Array; inv: number; hint: number; idx: Int32Array; w: Float64Array; count: number }
/**
 * (`spread`: how widely, in cells; 0.6 holds each cell's own value over its middle. D291: `WIDE` where a value decided
 * cell by cell is read, so its edge on the map is a smooth line and not the cells' six sides.)
 */
export const WIDE = 1;
export function readerOf(meshLevel: number, spread = 0.6): Reader {
  const mesh = meshAt(meshLevel), { start, list } = ringsOf(mesh), sigma = spread * Math.sqrt((4 * Math.PI) / mesh.n);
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

// ---------------------------------------------------------------- the frozen sea

/** (D291) How much of the sea lies frozen, as a picture in longitude and latitude (0 to 255; the ice's edge at 128). */
export interface FrozenSea { width: number; height: number; data: Uint8Array }
/** How sharply the ice ends: the picture goes from open water to ice over this much of the share of the year frozen. */
const ICE_EDGE = 0.1;
/**
 * (D291) Where the sea lies frozen, for the map's pictures of the ground: the share of the year water lies frozen read
 * widely between the foundation's cells, so the ice's edge is a smooth line where that share crosses the one from
 * which a sea is drawn as ice (life/kind.ts), not the outline of the foundation's cells. Under too little air for
 * liquid water every sea is ice (D261).
 */
export function frozenSea(src: Pick<GroundSource, 'meshLevel' | 'frozen' | 'height' | 'noSea'> & { world: Pick<KindWorld, 'thin'> }, width = 1024, height = 512): FrozenSea {
  const data = new Uint8Array(width * height);
  if (src.noSea) return { width, height, data };
  if (src.world.thin) return { width, height, data: data.fill(255) };
  const reader = readerOf(src.meshLevel, WIDE), p: V3 = [0, 0, 0];
  for (let j = 0; j < height; j++) {
    const lat = ((90 - ((j + 0.5) * 180) / height) * Math.PI) / 180, c = Math.cos(lat);
    p[2] = Math.sin(lat);
    for (let i = 0; i < width; i++) {
      const lon = ((-180 + ((i + 0.5) * 360) / width) * Math.PI) / 180;
      p[0] = c * Math.cos(lon); p[1] = c * Math.sin(lon);
      readAt(reader, p);
      // (Of the foundation's sea alone where any is in reach: land freezes for more of the year than the sea beside it.)
      let sw = 0, sf = 0;
      for (let k = 0; k < reader.count; k++) { const m = reader.idx[k]; if (src.height[m] <= 0) { sw += reader.w[k]; sf += reader.w[k] * src.frozen[m]; } }
      const share = sw > 1e-3 ? sf / sw : read(reader, src.frozen);
      data[j * width + i] = Math.round(255 * Math.max(0, Math.min(1, 0.5 + (share - SEA_ICE_FROM) / ICE_EDGE)));
    }
  }
  return { width, height, data };
}

// ---------------------------------------------------------------- the ground of a tile

/**
 * A relief tile to give its ground: its place (at the relief's `level`), its heights (T × T), its share of the rain, and
 * (D281) the relief's water over it.
 */
export interface GroundJob { face: number; x: number; y: number; level: number; src: GroundSource; h: ArrayLike<number>; rain: RainPatch | null; water?: WaterPatch | null; corridor?: CorridorPatch | null }

/**
 * (D293) The land rivers water over a tile: a part (`w` × `h` from column `x0`, row `y0`; columns go on round the
 * planet) of a picture in longitude and latitude (`width` × `height`) of the share of each place within a river's belt
 * (0 to 255; terrain/rivers.ts riverCorridor).
 */
export interface CorridorPatch { width: number; height: number; x0: number; y0: number; w: number; h: number; data: Uint8Array }
/** (D293) The rain, as a share of what could evaporate, from which a river's water changes nothing to see. */
const CORRIDOR_DRY = 0.65;
/** The part of such a picture over a tile (null where no river waters any of it). */
export function corridorPatch(c: { width: number; height: number; data: Uint8Array }, face: number, level: number, x: number, y: number): CorridorPatch | null {
  const N = faceCells(level), W = c.width, H = c.height, p: V3 = [0, 0, 0];
  let j0 = H, j1 = -1, lo = Infinity, hi = -Infinity, ref = NaN;
  for (let b = 0; b <= 8; b++) for (let a = 0; a <= 8; a++) {
    faceDir(face, cellA(x * T + (a * (T - 1)) / 8, N), cellB(y * T + (b * (T - 1)) / 8, N), p);
    const lat = (Math.asin(Math.max(-1, Math.min(1, p[2]))) * 180) / Math.PI;
    let lon = (Math.atan2(p[1], p[0]) * 180) / Math.PI;
    if (ref !== ref) ref = lon;
    while (lon - ref > 180) lon -= 360;
    while (lon - ref < -180) lon += 360;
    const j = ((90 - lat) / 180) * H - 0.5;
    j0 = Math.min(j0, Math.floor(j)); j1 = Math.max(j1, Math.ceil(j)); lo = Math.min(lo, lon); hi = Math.max(hi, lon);
  }
  j0 = Math.max(0, j0 - 1); j1 = Math.min(H - 1, j1 + 1);
  // (A tile over a pole, or reaching round more than a third of the planet near one: every column.)
  const all = hi - lo > 120 || j0 <= 1 || j1 >= H - 2;
  const i0 = all ? 0 : Math.floor(((lo + 180) / 360) * W - 0.5) - 1, w = all ? W : Math.min(W, Math.ceil(((hi + 180) / 360) * W - 0.5) + 1 - i0 + 1), h = j1 - j0 + 1;
  const data = new Uint8Array(w * h);
  let any = false;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = c.data[(j0 + j) * W + (((i0 + i) % W) + W) % W]; data[j * w + i] = v; if (v) any = true; }
  return any ? { width: W, height: H, x0: i0, y0: j0, w, h, data } : null;
}
/** The share (0 to 1) at a direction (bilinear between the picture's cells; none beyond the part). */
function corridorAt(c: CorridorPatch, p: ArrayLike<number>): number {
  const fy = ((90 - (Math.asin(Math.max(-1, Math.min(1, p[2]))) * 180) / Math.PI) / 180) * c.height - 0.5 - c.y0;
  let fx = (((Math.atan2(p[1], p[0]) * 180) / Math.PI + 180) / 360) * c.width - 0.5 - c.x0;
  fx = ((fx % c.width) + c.width) % c.width;
  const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
  const at = (a: number, b: number) => (a < 0 || b < 0 || a >= c.w || b >= c.h ? 0 : c.data[b * c.w + a]);
  return ((at(i, j) * (1 - tx) + at(i + 1, j) * tx) * (1 - ty) + (at(i, j + 1) * (1 - tx) + at(i + 1, j + 1) * tx) * ty) / 255;
}
/**
 * A tile's ground: per cell its colour (RGB; the sea's none) and, if asked for, its kind of land (BIOME_IDS index) and
 * its warmest month's temperature (°C) and year's rain (mm). Where it lays water (D281), the water's surface there (m;
 * NaN elsewhere), the map's ground in place of the lake's bed.
 */
export interface GroundTile { rgb: Uint8Array; kind?: Uint8Array; warmest?: Float32Array; rain?: Float32Array; inputs?: Float32Array; surface?: Float32Array }

/** Cells between the places the foundation is read at for a tile (linear between). */
const SUB = 8;
/**
 * Values read at each of those places: temperature, rain and sunlight of each month, height, frozen share, ice sheet,
 * days' high, bare ground's colour; and (D291, read widely) the shares of caps of ice, ocean floor and arcs' crust.
 */
const READ = 46;
const MEASURED = new Set<string>(MEASURED_KINDS);
const LATENT = 2.45e6;
/** (D281) The share of the year a lake lies frozen from which it is drawn as ice (eleven months of twelve: all year round). */
export const LAKE_ICE_FROM = 11 / 12;

/**
 * A place's steepness (rise over run): its mean slope to its eight neighbours `reach` cells away, `step` metres off
 * (diagonals √2 times that), within a square of `size` × `size` heights; with a sea, the sea counted at its level.
 * A ridge's crest and a valley's floor are as steep as their sides by it, where a plane's slope through them would
 * call them flat (and draw pale lines along them). Bare ground's colours were measured by it (D280).
 */
export function steepnessAt(h: ArrayLike<number>, size: number, i: number, j: number, reach: number, step: number, sea: boolean): number {
  const at = (k: number) => (sea ? Math.max(0, h[k]) : h[k]), h0 = at(j * size + i);
  let sum = 0, n = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const ii = i + di * reach, jj = j + dj * reach;
    if ((!di && !dj) || ii < 0 || jj < 0 || ii >= size || jj >= size) continue;
    sum += Math.abs(at(jj * size + ii) - h0) / (step * (di && dj ? Math.SQRT2 : 1));
    n++;
  }
  return n ? sum / n : 0;
}

/** What covers each cell of a relief tile and its colour (see the file's head). */
export function groundTile(job: GroundJob, opts: { kinds?: boolean; climate?: boolean } = {}): GroundTile {
  const { face, x, y, level, src } = job, N = faceCells(level), S = T / SUB + 1, n = meshAt(src.meshLevel).n, water = job.water ?? null;
  const reader = readerOf(src.meshLevel), at = new Float64Array(S * S * READ), p: V3 = [0, 0, 0];
  // (D291) What the foundation decides cell by cell (a cap of ice, the kind of crust) is read widely as shares, and
  // each place takes the larger share: their edges are smooth lines, not the cells' six sides.
  const wide = src.caps || src.crust ? readerOf(src.meshLevel, WIDE) : null;
  for (let sj = 0; sj < S; sj++) for (let si = 0; si < S; si++) {
    faceDir(face, cellA(x * T + si * SUB, N), cellB(y * T + sj * SUB, N), p);
    readAt(reader, p);
    const o = (sj * S + si) * READ;
    for (let m = 0; m < 12; m++) { at[o + m] = read(reader, src.temp, m, n); at[o + 12 + m] = read(reader, src.precip, m, n); at[o + 24 + m] = read(reader, src.sun, m, n); }
    at[o + 36] = read(reader, src.height); at[o + 37] = read(reader, src.frozen); at[o + 38] = read(reader, src.iceM);
    at[o + 39] = src.dayHigh ? read(reader, src.dayHigh) : 0;
    if (src.bare) for (let ch = 0; ch < 3; ch++) { let b = 0; for (let k = 0; k < reader.count; k++) b += reader.w[k] * src.bare[3 * reader.idx[k] + ch]; at[o + 40 + ch] = b; }
    if (wide) {
      readAt(wide, p);
      let cap = 0, ocean = 0, arc = 0;
      for (let k = 0; k < wide.count; k++) {
        const m = wide.idx[k], w = wide.w[k], cr = src.crust ? src.crust[m] : CRUST.continental;
        if (src.caps?.[m]) cap += w;
        if (cr === CRUST.oceanic) ocean += w; else if (cr === CRUST.arc) arc += w;
      }
      at[o + 43] = cap; at[o + 44] = ocean; at[o + 45] = arc;
    }
  }
  const rgb = new Uint8Array(3 * T * T), kinds = opts.kinds ? new Uint8Array(T * T) : null;
  let surface: Float32Array | null = null;
  const warmest = opts.climate ? new Float32Array(T * T) : null, yearRain = opts.climate ? new Float32Array(T * T) : null;
  // (D389) A cell of the sea has no colour here (the map draws the sea from its own pictures): unless its kind or its
  // climate is asked for, nothing is worked out for it. (Nothing a cell works out is carried to the next: every other
  // cell comes out the same.)
  const skipSea = !kinds && !warmest;
  const inputs = opts.climate ? new Float32Array((COLOUR_INPUT_COUNT + 1) * T * T).fill(NaN) : null;
  const temp = new Float64Array(12), precip = new Float64Array(12), v = new Float64Array(READ), x7 = new Float64Array(COLOUR_INPUT_COUNT);
  const frozenA = new Float64Array(1), petA = new Float64Array(1), iceA = new Float64Array(1), shifted = [0, 0, 0], wetted = [0, 0, 0];
  const place: Place = { temp, precip, pet: 0, height: 0, water: 0, ice: 0 };
  // (D293) Beside a river: the year as it is for ground that has the river's water.
  const corridor = job.corridor ?? null, petM = new Float64Array(12), watered = new Float64Array(12), dir: V3 = [0, 0, 0];
  const place2: Place = { temp, precip: watered, pet: 0, height: 0, water: WATER.land, ice: 0 };
  const kp: KindPlace = { frozenYear: 0, caps: false, dayHigh: -Infinity, crust: -1 };
  const lapse = src.lapse / 1000, root12 = Math.sqrt(12), rain = job.rain, factor = rain ? N / rain.N : 1;
  const seasonOf = Float64Array.from({ length: 12 }, (_, m) => (1 - Math.cos((2 * Math.PI * m) / 12)) / 2);
  // (D280) Each cell's steepness as bare ground's colours were measured: to its neighbours about 10 km away.
  const reach = Math.max(1, Math.round(2 ** (level - 2))), step = reach * cellMetres(level, src.radiusKm), sf = [1, 1, 1];
  const slopeAt = (i: number, j: number) => steepnessAt(job.h, T, i, j, reach, step, !src.noSea);
  // (D341) The colour of one kind of land at the cell in hand (`ci`, `cj`; its year read into `x7`): as the Earth has
  // that kind under this climate; (D347) on steep ground towards the colour that kind's steep ground has on the Earth
  // (bare rock, scree and shadow, much the same under any climate); and (D280) where plants leave the ground bare,
  // paler where it is flat in the driest lands (sand and gravel), and by the rock itself.
  let ci = 0, cj = 0, slopeRead = false, slope = 0;
  const near: KindShares = { count: 0, kinds: [], share: [] }, one = [0, 0, 0], mixed = [0, 0, 0], steep = [0, 0, 0];
  const colourOf = (k: Kind, out: number[]): readonly number[] => {
    if (k.custom >= 0 || !MEASURED.has(k.biome)) return k.rgb;
    if (!slopeRead) {
      slopeRead = true;
      slope = slopeAt(ci, cj);
      slopeFactor(slope, sf);
      // (Flat ground is pale where it is sand, in the driest lands only: rain under about a tenth of what could
      // evaporate. Elsewhere it is soil, whose colour the kind of land's measured colour already holds. Steep
      // ground's part is the kind's own, above: a share of the colour, as D280 had it, made dark land darker still.)
      let year = 0;
      for (let m = 0; m < 12; m++) year += precip[m];
      const sandy = Math.max(0, Math.min(1, (0.12 - year / Math.max(1, place.pet)) / 0.08));
      for (let ch = 0; ch < 3; ch++) sf[ch] = sf[ch] > 1 ? 1 + (sf[ch] - 1) * sandy : 1;
    }
    const col = steepGroundColour(k.biome, measuredLandColour(k.biome, x7, src.world.life.vegetation) ?? k.rgb, slope, steep);
    const open = k.biome === 'ice' ? 0 : 1 - BIOME[k.biome].plants;
    if (open <= 0) return col;
    for (let ch = 0; ch < 3; ch++) {
      const rock = src.bare && src.bareMean ? v[40 + ch] / src.bareMean[ch] : 1;
      out[ch] = Math.max(0, Math.min(255, col[ch] * (1 + open * (sf[ch] - 1)) * (1 + open * (rock - 1))));
    }
    return out;
  };
  for (let j = 0; j < T; j++) {
    const fy = j / SUB, j0 = Math.min(S - 2, Math.floor(fy)), ty = fy - j0;
    // (This row's share of the rain: its place among the coarse cells.)
    const ry = rain ? Math.max(0, Math.min(rain.h - 1, ((y * T + j + 0.5) / factor - 0.5) - rain.y0)) : 0;
    const rj0 = rain ? Math.min(rain.h - 2 < 0 ? 0 : rain.h - 2, Math.floor(ry)) : 0, rty = rain ? Math.min(1, ry - rj0) : 0;
    for (let i = 0; i < T; i++) {
      const cell = j * T + i, h = job.h[cell];
      const wet = !src.noSea && h < 0;
      if (wet && skipSea) continue;
      const fx = i / SUB, i0 = Math.min(S - 2, Math.floor(fx)), tx = fx - i0;
      const a = (j0 * S + i0) * READ, b = a + READ, c = a + S * READ, e = c + READ;
      const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
      for (let k = 0; k < READ; k++) v[k] = at[a + k] * w00 + at[b + k] * w10 + at[c + k] * w01 + at[e + k] * w11;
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
        petM[m] = 0.0023 * ((Math.max(0, v[24 + m]) * 86_400) / LATENT) * Math.max(0, t + 17.8) * root12 * src.monthDays;
        pet += petM[m];
      }
      if (warmest && yearRain) { let hot = -Infinity, year = 0; for (let m = 0; m < 12; m++) { hot = Math.max(hot, temp[m]); year += precip[m]; } warmest[cell] = hot; yearRain[cell] = year; }
      const ice = Math.max(0, v[38]);
      place.pet = pet; place.height = h; place.ice = ice;
      place.water = wet ? WATER.sea : ice > 50 ? WATER.ice : WATER.land;
      // (D281) The relief's water: a lake (fresh or salt) or a marsh where the cell lies more than a metre under its
      // surface (ground at a full lake's brim is its shore, not under it). Not yet the dry basins' salt flats: those the
      // water finds on the Earth are mostly not its salt flats (D281).
      if (water && place.water === WATER.land) {
        const q = (j >> water.shift) * water.size + (i >> water.shift), wk = water.kind[q];
        if ((wk === WATER.lake || wk === WATER.saltLake || wk === WATER.wetland) && h < water.surface[q] - 1) {
          place.water = wk;
          (surface ??= new Float32Array(T * T).fill(NaN))[cell] = water.surface[q];
        }
      }
      // (D281) A lake is drawn as it lies in summer, as the Earth's photograph shows lakes: open water, unless it lies
      // frozen all year round.
      const lake = place.water === WATER.lake || place.water === WATER.saltLake;
      kp.frozenYear = wet ? v[37] : lake && frozen < LAKE_ICE_FROM ? 0 : frozen;
      kp.caps = v[43] >= 0.5;
      kp.dayHigh = src.dayHigh ? v[39] - drop : -Infinity;
      kp.crust = !src.crust ? -1 : v[44] >= v[45] && v[44] >= 1 - v[44] - v[45] ? CRUST.oceanic : v[45] > 1 - v[44] - v[45] ? CRUST.arc : CRUST.continental;
      const k = kindOf(place, src.world, kp);
      if (kinds) kinds[cell] = BIOME_IDS.indexOf(k.biome);
      if (wet || k.biome === 'sea' || k.biome === 'seaIce') continue;
      let col: readonly number[] = k.rgb;
      // (D281) A lake (fresh or salt) as the Earth's inland water is photographed.
      if (src.measured && k.biome === 'lake') col = INLAND_WATER;
      if (src.measured && k.custom < 0 && MEASURED.has(k.biome)) {
        frozenA[0] = frozen; petA[0] = pet; iceA[0] = ice;
        colourInputs(0, 1, temp, precip, frozenA, petA, iceA, x7);
        ci = i; cj = j; slopeRead = false;
        if (inputs) { inputs.set(x7, (COLOUR_INPUT_COUNT + 1) * cell); inputs[(COLOUR_INPUT_COUNT + 1) * cell + COLOUR_INPUT_COUNT] = slopeAt(i, j); }
        // (D341) Near a limit between kinds of land the ground is a mosaic of both, seen from space as their mix: each
        // kind the place would be with somewhat less or more rain, as much as it takes of that span.
        kindsNear(place, src.world, kp, k, near);
        if (near.count === 1) col = colourOf(k, shifted);
        else {
          mixed[0] = 0; mixed[1] = 0; mixed[2] = 0;
          for (let q = 0; q < near.count; q++) {
            const c = colourOf(near.kinds[q], one), w = near.share[q];
            mixed[0] += w * c[0]; mixed[1] += w * c[1]; mixed[2] += w * c[2];
          }
          shifted[0] = mixed[0]; shifted[1] = mixed[1]; shifted[2] = mixed[2];
          col = shifted;
        }
        // (D293) Within a river's belt the ground has the river's water: as much of it as lies in the belt is the kind
        // of land, and has the colour, of a place where as much rain falls each month as could evaporate. In wet lands
        // that changes nothing; through dry ones it is a green corridor.
        let share = corridor && place.water === WATER.land && k.biome !== 'ice' ? corridorAt(corridor, faceDir(face, cellA(x * T + i, N), cellB(y * T + j, N), dir)) : 0;
        if (share > 0.01) {
          // (As much as the land is dry: where the rain is two thirds of what could evaporate or more, the river's water
          // adds nothing to see. Measured on the Earth: in its savannas and grasslands the full change made the belts
          // darker than they are photographed.)
          let rainYear = 0;
          for (let m = 0; m < 12; m++) rainYear += precip[m];
          share *= Math.max(0, Math.min(1, (CORRIDOR_DRY - rainYear / Math.max(1, pet)) / 0.45));
        }
        if (share > 0.01) {
          for (let m = 0; m < 12; m++) watered[m] = Math.max(precip[m], petM[m]);
          place2.pet = pet; place2.height = h; place2.ice = ice;
          const k2 = kindOf(place2, src.world, kp);
          const col2 = k2.custom < 0 && MEASURED.has(k2.biome) ? measuredLandColour(k2.biome, colourInputs(0, 1, temp, watered, frozenA, petA, iceA, x7), src.world.life.vegetation) : null;
          if (col2) {
            for (let ch = 0; ch < 3; ch++) wetted[ch] = col[ch] + (col2[ch] - col[ch]) * share;
            col = wetted;
          }
        }
      }
      rgb[3 * cell] = Math.round(col[0]); rgb[3 * cell + 1] = Math.round(col[1]); rgb[3 * cell + 2] = Math.round(col[2]);
    }
  }
  return { rgb, ...(kinds ? { kind: kinds } : {}), ...(warmest && yearRain ? { warmest, rain: yearRain } : {}), ...(inputs ? { inputs } : {}), ...(surface ? { surface } : {}) };
}
