// The project's invented planet's pictures for the globe (D447), the part that needs no store (and so is tested):
// whether a map is of an invented planet, its size, day, year, tilt and air from its settings, and its sea painted in
// by depth as the Earth's photograph has it (SEA_FROM_SPACE), frozen sea white.
import { terrainSourceOf, simOf, planetOf, terrainLook } from '../world-model/world-settings.ts';
import { noSeaAt, type ElevationGrid } from '../terrain/grid.ts';
import { SEA_FROM_SPACE, terrainLookOf, type Stop } from '../terrain/look.ts';
import { PLANET_PRESETS } from '../terrain/planet.ts';
import { mapTouched, type PlanNote } from '../domain/plan.ts';
import type { World } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { asItIsNow, derive } from '../planet/model/physics.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import type { InventedSpec } from '../globe3d/worlds.ts';
import { ownRock } from './mapcolour-source.ts';

/** Whether a map is of an invented planet (a simulated one, D156, or a generated one, D97). */
export const isInventedMap = (space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): boolean => {
  const s = space ? terrainSourceOf(space) : null;
  return !!space && space.kind === 'sphere' && (s === 'sim' || s === 'planet');
};

/**
 * (D1013) Whether an own planet's map is still as it was made: nothing drawn on it, at no date, in no storyline and not
 * in the plan's notes, and coloured as it came, not as an old chart, say, the user made of it. (Its ground and the
 * level of its sea may have been changed: the photograph shows them.)
 */
export function bareMap(w: World, spaceId: string, notes: ReadonlyArray<Pick<PlanNote, 'map'>> = []): boolean {
  const layers = new Set(w.all('layer').filter((l) => l.space_id === spaceId).map((l) => l.id));
  return !w.all('effect').some((e) => e.space_id === spaceId || (!!e.layer_id && layers.has(e.layer_id))) && !w.all('feature').some((f) => layers.has(f.layer_id))
    && !notes.some((n) => n.map?.space === spaceId && mapTouched(n.map)) && colouredAsMade(w.get('map_space', spaceId));
}
/** Coloured as the app gave it when it was made (createPlanet, createSimPlanet), or as from space, as the photograph is; its terrain hidden: no colours of its own. */
function colouredAsMade(space: MapSpaceRow | undefined): boolean {
  const look = terrainLook(space);
  if (!look) return true;
  const sim = simOf(space), kind = PLANET_PRESETS[planetOf(space)?.preset ?? 'earthlike'], came = sim ? (sim.engine === 2 ? 'satellite' : 'natural') : kind.palette;
  const plain = terrainLookOf({ palette: look.palette === 'satellite' ? 'satellite' : came, relief: sim ? true : kind.relief })!;
  return (['palette', 'colours', 'relief', 'strength', 'seaFloor', 'climate', 'lightFrom'] as const).every((k) => look[k] === plain[k]);
}

/** (D1187) Whether a map is of the real Earth: a sphere that shows the Earth's own land (the globe of a solar system of the user's own wears it as the Earth). */
export const isEarthMap = (space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'> | null | undefined): boolean => !!space && space.kind === 'sphere' && terrainSourceOf(space) === 'earth';
/** (D1017) A planet's settings as it is now: its place is beside the model's own rules since D4019. */
export { asItIsNow };

/** (Map Studio, D4034) Whether a map's planet has ground under its air (a gas giant's map is its cloud tops). */
export const hasGround = (space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'>): boolean => planetOf(space)?.preset !== 'gas';

/** The planet's size, day, year, tilt, air and star from its settings; a generated planet (which has only a size) the Earth's. */
export function specOf(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind' | 'name'>): InventedSpec {
  const def = simOf(space);
  const R = def?.body.radiusKm ?? (space.radius_m ?? 6371008.8) / 1000;
  // (D1001) Its star: a generated planet's as the Sun; a simulated one's main star (a second star's light is counted in
  // what the planet gets, but one star is drawn), its face's fine shapes by the planet's own seed.
  // (D1015: but a barren moon has no air.)
  // (D1068) A gas giant has no ground under its air: its map is its cloud tops.
  if (!def) return { name: space.name, R, tiltDeg: 23.44, dayHours: 23.934, yearDays: 365.25, au: 1, locked: false, pressureBar: planetOf(space)?.preset === 'moon' ? 0 : 1.013, gravityEarth: 1, scaleHeightKm: 8.5, star: { lightSun: 1, teffK: 5772, S: 1, seed: 1 }, ...(planetOf(space)?.preset === 'gas' ? { giant: true } : {}) };
  const d = derive(def), main = d.stars[0];
  // (D1008) Its air as it is (D261: none where the planet cannot hold it, for the planets whose model reckons so, the
  // second calculation's): the Planet Studio says of such a planet that its air has leaked away, its ground's heat
  // is reckoned without air, and the globe drew a sky over it.
  // (D1017) And as deep as it is by the heat of the planet as it is now, its seas gone where they have boiled away.
  const now = asItIsNow(def), x = now === def ? d : derive(now), air = x.air, a = now.atmosphere;
  return {
    // (D1065, D1067) What its air is made of, and for its cloud deck its ground's warmth, how its air cools upward and the cloud its settings give it.
    gases: { co2: a.co2, ch4: a.ch4, o2: a.o2, ar: a.ar }, surfaceK: x.surfaceK, lapseKkm: air.lapse, clouds: a.clouds,
    name: def.name || space.name, R, tiltDeg: def.body.tiltDeg, dayHours: def.body.dayHours, yearDays: d.yearDays, au: def.orbit.semiMajorAu,
    locked: d.tidallyLocked, pressureBar: now.atmosphere.pressureBar, gravityEarth: d.gravityEarth, scaleHeightKm: air.scaleHeightKm, o2Bar: now.atmosphere.pressureBar * now.atmosphere.o2,
    star: { lightSun: main.luminositySun, teffK: main.teffK, S: d.insolationEarth, seed: def.seed, massSun: main.massSun },
  };
}

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
/** A colour along stops of depth (metres; sRGB bytes, straight between stops, as the map's ramps). */
export function rampAt(stops: Stop[], m: number): [number, number, number] {
  if (m <= stops[0][0]) return hex(stops[0][1]);
  for (let i = 1; i < stops.length; i++) {
    if (m <= stops[i][0]) {
      const [m0, c0] = stops[i - 1], [m1, c1] = stops[i], t = (m - m0) / (m1 - m0), a = hex(c0), b = hex(c1);
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
  }
  return hex(stops[stops.length - 1][1]);
}

/** The sea ice's colour from space (as the map's satellite look, terrain-gl.ts), sRGB bytes. */
const ICE: [number, number, number] = [224, 233, 240];

/**
 * (D447) The map's colours as the globe's photograph has them. A planet's land is coloured as the Earth's is in
 * Sentinel-2 cloudless (D273), the photograph of the map's satellite look; the globe's light is set by NASA's Blue
 * Marble, darker and less blue (the land 0.55 times as bright, the sea a sixth). Fitted on the Earth's land below 62°
 * (scripts in D447), channel by channel in linear light: a·c^g (the bytes' error 12, 13, 29 → 10, 8, 11); snow and
 * ice, the brightest, as they are. The sea scaled as the two photographs' deep seas are (their colours alike).
 */
export const LAND_FIT: ReadonlyArray<readonly [number, number]> = [[0.4079, 0.7812], [0.4019, 0.8039], [0.3975, 1.1092]];
export const SEA_FIT: readonly [number, number, number] = [0.186, 0.147, 0.236];
const linear = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const srgb = (x: number) => { const v = Math.max(0, Math.min(1, x)); return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055); };
const LIN = Float64Array.from({ length: 256 }, (_, v) => linear(v));
const FIT = LAND_FIT.map(([a, g]) => Float64Array.from({ length: 256 }, (_, v) => a * LIN[v] ** g));
/** (Linear light to sRGB bytes, by the square root of the light: fine where it is dark.) */
const SRGB = Uint8Array.from({ length: 4096 }, (_, i) => Math.round(srgb((i / 4095) ** 2)));
const toByte = (x: number) => SRGB[Math.round(Math.sqrt(Math.max(0, Math.min(1, x))) * 4095)];
/** (The same as bytes, for the most of the land, which is darker than snow.) */
const FIT_BYTES = FIT.map((f) => Uint8Array.from(f, (x) => toByte(x)));
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/**
 * A land colour (sRGB bytes at `o` in `px`) made as the globe's photograph would have it, in place. `bare`, 0 to 1 (D1015):
 * ground of rock and dust, not the Earth's soils and plants the fit is made on (grey came out olive): as bright as the
 * fit has it, in its own hue.
 */
function landInPlace(px: Uint8ClampedArray, o: number, bare = 0): void {
  const r = px[o], g = px[o + 1], b = px[o + 2], l = lum(LIN[r], LIN[g], LIN[b]);
  if (bare > 0 && l > 0) {
    landInPlace(px, o);
    const R = LIN[px[o]], G = LIN[px[o + 1]], B = LIN[px[o + 2]], as = lum(R, G, B) / l;
    px[o] = toByte(R + (LIN[r] * as - R) * bare);
    px[o + 1] = toByte(G + (LIN[g] * as - G) * bare);
    px[o + 2] = toByte(B + (LIN[b] * as - B) * bare);
    return;
  }
  if (l <= 0.45) { px[o] = FIT_BYTES[0][r]; px[o + 1] = FIT_BYTES[1][g]; px[o + 2] = FIT_BYTES[2][b]; return; }
  // (D1025) ...the brightest that is white, that is: bright sand has a colour, and is ground like any other (kept as it
  // was drawn it was brighter than snow, and lemon yellow on the globe).
  const top = Math.max(LIN[r], LIN[g], LIN[b]), tint = (top - Math.min(LIN[r], LIN[g], LIN[b])) / top, t = Math.max(0, Math.min(1, (tint - 0.15) / 0.25));
  const keep = (l >= 0.7 ? 1 : ((l - 0.45) / 0.25) ** 2 * (3 - (2 * (l - 0.45)) / 0.25)) * (1 - t * t * (3 - 2 * t));
  px[o] = toByte(FIT[0][r] + (LIN[r] - FIT[0][r]) * keep);
  px[o + 1] = toByte(FIT[1][g] + (LIN[g] - FIT[1][g]) * keep);
  px[o + 2] = toByte(FIT[2][b] + (LIN[b] - FIT[2][b]) * keep);
}
/** (D1013) How far a planet is without air: wholly under none, not at all from Mars's on (as bareRockColour has its rock's colour). */
export const airless = (pressureBar: number): number => 1 - Math.max(0, Math.min(1, pressureBar / 0.006));
/**
 * (D1015) How far a planet's ground is bare rock and dust, which keeps its own hue on the globe: wholly where no climate has
 * made soil of it (`ownRock`, D4016: too little air for water, or baked dry; the second calculation's worlds, the first
 * having Earth-like ground whatever its heat) and under air as thin as Mars's; under more, by degrees less, to none at a
 * tenth of the Earth's.
 */
export const bareGround = (def: PlanetDefinition | null, pressureBar: number): number =>
  def?.engine === 2 && ownRock(asItIsNow(def)) ? 1 : 1 - Math.max(0, Math.min(1, Math.log(Math.max(1e-9, pressureBar) / 0.006) / Math.log(0.1 / 0.006)));
/**
 * (D1066) A planet's bare dry ground, read from its own picture as the globe has it (`px`, with where water stands):
 * the share of its face that is land neither green with plants nor white with snow or ice, and that ground's mean
 * colour (linear light). Its air's dust is of it (the globe's `dustOf`). By the picture's colours alone: a guess
 * where plants are brown or ground is green.
 */
export function dryGround(px: Uint8ClampedArray, water: Uint8ClampedArray, W: number, H: number): { dry: number; colour: [number, number, number] } {
  const step = Math.max(1, Math.floor(W / 512));
  let all = 0, dry = 0; const sum = [0, 0, 0];
  for (let y = Math.floor(step / 2); y < H; y += step) {
    const w = Math.cos(((y + 0.5) / H - 0.5) * Math.PI);
    for (let x = Math.floor(step / 2); x < W; x += step) {
      const o = 4 * (y * W + x); all += w;
      if (water[o] > 127) continue;
      const r = LIN[px[o]], g = LIN[px[o + 1]], b = LIN[px[o + 2]], top = Math.max(r, g, b);
      if (g > 1.03 * r || (lum(r, g, b) > 0.45 && top - Math.min(r, g, b) < 0.2 * top)) continue;
      dry += w; sum[0] += w * r; sum[1] += w * g; sum[2] += w * b;
    }
  }
  return { dry: all > 0 ? dry / all : 0, colour: dry > 0 ? [sum[0] / dry, sum[1] / dry, sum[2] / dry] : [0.2, 0.2, 0.2] };
}
/** A land colour (sRGB bytes) as the globe's photograph would have it (`bare`: as above). */
export function globeLand(r: number, g: number, b: number, bare = 0): [number, number, number] {
  const px = Uint8ClampedArray.of(r, g, b, 255);
  landInPlace(px, 0, bare);
  return [px[0], px[1], px[2]];
}
/** The sea's colour at a depth (metres below its surface) as the globe's photograph would have it (sRGB bytes). */
export function globeSea(m: number): [number, number, number] {
  const c = rampAt(SEA_FROM_SPACE, m);
  return [0, 1, 2].map((k) => Math.round(srgb(linear(c[k]) * SEA_FIT[k]))) as [number, number, number];
}

/**
 * The colours made the globe's (above), with the sea painted in by its depth, frozen sea white; where water stands;
 * and the heights (km above the sea): pure, for the tests. Rows `y0` to `y1` of the colours only, when given (the
 * heights and the water's picture are made whole; the app does the rows a few at a time, between frames). `bare`: how far
 * its ground is bare rock (`bareGround`); under 0: no ground at all, a gas giant, its colours kept as they are drawn.
 */
export function forGlobe(grid: ElevationGrid, cover: { width: number; height: number; pixels: Uint8ClampedArray<ArrayBuffer>; ice?: boolean }, seaM: number,
  made?: { water: Uint8ClampedArray<ArrayBuffer>; km: Float32Array }, y0 = 0, y1 = cover.height, bare = 0): { water: Uint8ClampedArray<ArrayBuffer>; km: Float32Array } {
  const gw = grid.width, gh = grid.height, step = grid.step, dry = noSeaAt(grid, seaM);
  const W = cover.width, H = cover.height, px = cover.pixels;
  let km = made?.km, water = made?.water;
  if (!km || !water) { km = new Float32Array(gw * gh); water = new Uint8ClampedArray(W * H * 4); }
  // (The heights of these rows, and of the one more they may read.)
  for (let i = Math.floor((y0 * gh) / H) * gw, end = y1 >= H ? km.length : Math.min(gh, Math.floor((y1 * gh) / H) + 1) * gw; i < end; i++) km[i] = (grid.data[i] * step - seaM) / 1000;
  const table = seaTable(), gx = Int32Array.from({ length: W }, (_, x) => Math.min(gw - 1, Math.floor(((x + 0.5) * gw) / W)));
  for (let y = y0; y < Math.min(H, y1); y++) {
    const gy = Math.min(gh - 1, Math.floor(((y + 0.5) * gh) / H)) * gw;
    for (let x = 0; x < W; x++) {
      const i = y * W + x, o = 4 * i, h = km[gy + gx[x]] * 1000;
      water[o + 3] = 255;
      // (D1068: `bare` under 0, a gas giant: its map is its cloud tops, kept as drawn, and it has no sea.)
      if (dry || h >= 0 || bare < 0) { if (bare >= 0) landInPlace(px, o, bare); px[o + 3] = 255; continue; }
      const t = 3 * Math.min(1100, Math.round(-h / 10));
      // (Frozen where the cover's alpha says so, D271: white, and no water's shine.)
      const a = cover.ice ? px[o + 3] / 255 : 0;
      if (a <= 0.35) { px[o] = table[t]; px[o + 1] = table[t + 1]; px[o + 2] = table[t + 2]; px[o + 3] = 255; water[o] = 255; continue; }
      const ice = a >= 0.65 ? 1 : ((a - 0.35) / 0.3) ** 2 * (3 - (2 * (a - 0.35)) / 0.3);
      for (let k = 0; k < 3; k++) px[o + k] = Math.round(table[t + k] + (ICE[k] - table[t + k]) * ice);
      px[o + 3] = 255;
      water[o] = ice < 0.5 ? 255 : 0;
    }
  }
  return { water, km };
}

/** (The sea's colours every 10 m down to 11 km, three bytes each.) */
let SEA_TABLE: Uint8Array | null = null;
const seaTable = (): Uint8Array => (SEA_TABLE ??= Uint8Array.from({ length: 1101 * 3 }, (_, j) => globeSea(-10 * Math.floor(j / 3))[j % 3]));
