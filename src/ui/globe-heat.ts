// The heat of a project's invented planet for the globe (step 2 of the overhaul, D1008): the Planet Studio's own
// figures for its ground (its months' temperatures by place, its days' highs, where its cover says scorched or
// molten rock, its air as it is) made into what the globe's own bundle draws heat from (src/globe3d/heat.ts: numbers
// and small pictures by place; it knows nothing of planets). The part that needs no store, and so is tested; the
// app asks the planet's products and calls it (globe-planet.ts).
//
// The Planet Studio's files are read only here (Map Studio's): its stages' products and its exported rules.
import type { PlanetDefinition } from '../planet/model/definition.ts';
import { derive, groundAlbedo, opticalDepth, withAirAsItIs } from '../planet/model/physics.ts';
import { cycleAt, dayCycle, dayShare, groundInertia } from '../planet/climate/diurnal.ts';
import { orbitAt, sunlightOf, type Sunlight } from '../planet/climate/insolation.ts';
import { meshAt } from '../planet/mesh/icosphere.ts';
import { rasterize } from '../planet/mesh/transfer.ts';
import { AIRLESS_ROCK, BIOME, BIOME_IDS, bareRockColour, rockColour } from '../planet/life/biomes.ts';
import { CRUST } from '../planet/tectonics/plates.ts';
import { GLOW_FROM, noonK, takenAt, type HeatSpec } from '../globe3d/heat.ts';
import { deckOver } from '../globe3d/air.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { planetOf, simOf } from '../world-model/world-settings.ts';
import { airless, asItIsNow, bareGround, globeLand, specOf } from './globe-paint.ts';
import { hasWeather } from './globe-weather.ts';

/** The size of the heat's pictures by place: the planet's cells are some 2 degrees wide, these 1.4. */
export const HEAT_W = 256, HEAT_H = 128;
/**
 * The Planet Studio paints rock with its own glow from this (degrees C) and wholly from melting, 450 degrees on (its
 * colours' own rule: src/planet/life/kind.ts and biomes.ts ROCK). The globe gives hot ground its true light instead,
 * and the rock under it reflects as the Studio's rock just before its glow shows.
 */
export const PAINT_FROM = 650, PAINT_SPAN = 450;
/**
 * A planet that keeps one face to its star has ground at the edge of its day that the Studio's picture paints as
 * cold grey rock (its star a point: night from 90 degrees on) and the globe's own star, wide in that sky, lights and
 * bakes (a lava world's star is 18 degrees wide: the ground under its setting half is at 700 degrees). Lit by the
 * star's rim it showed as a pale band beside the glowing rock. Such ground reflects as baked rock too, by the
 * temperature the globe gives it: darker from this (degrees C) on, as the Studio's own rock is (biomes.ts ROCK: about
 * half way by 250 degrees, nine tenths by 450), wholly by PAINT_FROM. The same about the poles of one that turns,
 * where its star goes round half under the horizon.
 */
export const BAKED_FROM = 100;
const SUN_KM = 695700, AU_KM = 149597870.7;

const linear = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };

/**
 * Whether a planet's ground could be hot enough to glow, from its settings alone: no stage of the planet's model is
 * asked for one that could not (the Earth-like, the cold, Mercury's kind). Generous: by the ground's balance under
 * its star overhead (with little or no air) and by its mean temperature (under thick air) with a quarter to spare; as the
 * planet is now, its seas gone where they have boiled away (D1017).
 */
export function mayGlow(def: PlanetDefinition): boolean {
  const d = asItIsNow(withAirAsItIs(def)), x = derive(d), p = d.atmosphere.pressureBar;
  const tau = opticalDepth(d, 288), hold = 1 + 0.75 * (tau.co2 + tau.ch4);
  const noon = dayShare(p) > 0 ? noonK({ overheadW: x.insolation * (1 - groundAlbedo(p)), hold }) : 0;
  return Math.max(noon, 1.25 * x.surfaceK) > GLOW_FROM[0];
}

/**
 * (D1013; widened in D1062) Whether an own planet with nothing drawn on it opens as photographed: where the photograph
 * has what its map has not. At first only where its ground may glow or it has no air; with its own weather (step 3:
 * its clouds and their shadows) a planet with air is the richer picture as photographed too: every planet of the
 * Planet Studio's that has weather, and a quick planet but for a kind whose photograph is not its map's equal
 * (`PHOTO_LATER`). A planet without any of the three (its clouds set to none, say) and a map that is no planet
 * open as their map, as before. "Your map" is one choice away, its ground clear of clouds.
 */
export function photoFirst(space: Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind' | 'name'>): boolean {
  const def = simOf(space), noAir = airless(specOf(space).pressureBar) > 0.9;
  // (D1067) But not under a closed cloud deck: the photograph shows none of its map.
  if (def) return !((deckOver(specOf(space))?.cover ?? 0) > 0.9) && (mayGlow(def) || noAir || hasWeather(def));
  const quick = planetOf(space);
  return noAir || (!!quick && !PHOTO_LATER.includes(quick.preset));
}
/**
 * (D1062) Quick planets that open as their map: a kind whose land, photographed, has lost what its map shows. None now:
 * an Ice planet's and a Volcanic one's has its kind's own ice and red ground (D4028; D1068 for a gas giant's bands).
 */
export const PHOTO_LATER: ReadonlyArray<string> = [];

/** A stage's product, as the planet's pipeline gives it. */
type Data = Record<string, unknown>;

/**
 * A planet's heat for the globe from its model's products at mesh level `level`: `sea` (where the sea follows from
 * the planet's water: its air as it is, its crust), `climate` (the months' temperatures by cell, the days' highs)
 * and `biomes` (what its cover says of each cell). Null where nothing of it can glow.
 */
export function heatFrom(def: PlanetDefinition, level: number, sea: Data | null, climate: Data, biomes: Data): HeatSpec | null {
  const steps = heatSteps(def, level, sea, climate, biomes);
  for (;;) { const s = steps.next(); if (s.done) return s.value; }
}

/**
 * The Studio's table of what a day does to the mean temperature of thinly covered ground (diurnal.ts, `dayCycles`: 12
 * months by 19 latitudes; a test holds the two the same), one latitude at a time: in one go it held a flight to a hot
 * world for some 50 ms (D1174).
 */
export function* dayMeans(sun: Sunlight, albedo: number, daySeconds: number, inertia: number, hold: number): Generator<void, { lats: Float64Array; mean: Float32Array }, void> {
  const rows = 19, lats = Float64Array.from({ length: rows }, (_, k) => -Math.PI / 2 + (k * Math.PI) / (rows - 1)), mean = new Float32Array(12 * rows).fill(1);
  for (let m = 0; m < 12; m++) {
    const at = orbitAt((m + 0.5) / 12, sun.eccentricity, sun.perihelionDeg);
    const dec = Math.asin(Math.sin(sun.tilt) * Math.sin(at.lambda)), overhead = (sun.S * (1 - albedo)) / (at.r * at.r);
    for (let k = 0; k < rows; k++) {
      const d = dayCycle(overhead, lats[k], dec, daySeconds, inertia, hold);
      if (d.even > 0) mean[m * rows + k] = Math.max(0.3, Math.min(1, d.mean / d.even));
      yield;
    }
  }
  return { lats, mean };
}

/** `heatFrom` in small steps, the page drawing between them (globe-planet.ts). */
export function* heatSteps(def: PlanetDefinition, level: number, sea: Data | null, climate: Data, biomes: Data): Generator<void, HeatSpec | null, void> {
  const mesh = meshAt(level), n = mesh.n;
  // (Its air as it is, D261: none where the planet could not hold it. The Studio's own word where it gave one.)
  const p = sea && typeof sea.pressureBar === 'number' ? sea.pressureBar : withAirAsItIs(def).atmosphere.pressureBar;
  const d: PlanetDefinition = { ...def, atmosphere: { ...def.atmosphere, pressureBar: p } }, x = derive(d);
  const locked = x.tidallyLocked, turning = !locked && Number.isFinite(x.solarDayHours) && x.solarDayHours > 0;
  // (The ground's own day shows where the Studio reckons one: the second calculation's worlds, by their air.)
  const thin = sea ? dayShare(p) : 0;
  const albedo = groundAlbedo(p), tau = opticalDepth(d, 288), hold = 1 + 0.75 * (tau.co2 + tau.ch4);
  // (The light the globe draws: the planet's mean over its orbit, which the globe keeps to all year.)
  const overheadW = x.insolation * (1 - albedo), inertia = groundInertia(p), daySeconds = turning ? x.solarDayHours * 3600 : 0;
  const monthly = climate.monthly as Float32Array, dayHigh = climate.dayHigh as Float32Array | undefined, biome = biomes.biome as Uint8Array;
  if (!monthly || monthly.length < 12 * n || !biome) return null;
  // The months by place, evened over the day: the Studio's own, without what the mean of the ground's day took from
  // them (stages.ts, temperature: k * (1 + thin * (mean - 1)); for the land's ground: a sea under thin air is cold).
  const table = thin > 0 && turning ? yield* dayMeans(sunlightOf(d, x), albedo, daySeconds, inertia, hold) : null;
  const months: Float32Array[] = [], lambda: number[] = [], cell = new Float32Array(n);
  let hottest = 0, coldest = Infinity;
  for (let m = 0; m < 12; m++) {
    for (let c = 0; c < n; c++) {
      const k = monthly[m * n + c] + 273.15;
      cell[c] = table ? k / (1 + thin * (cycleAt(table.mean, table.lats, m, mesh.lat[c]) - 1)) : k;
      if (cell[c] > hottest) hottest = cell[c];
      if (cell[c] < coldest) coldest = cell[c];
    }
    months.push(rasterize(mesh, cell, HEAT_W, HEAT_H));
    lambda.push(orbitAt((m + 0.5) / 12, d.orbit.eccentricity, d.orbit.perihelionDeg).lambda);
    yield;
  }
  const starK = x.stars[0].teffK, noon = noonK({ overheadW, hold });
  const mostK = Math.min(starK, (1 - thin) * hottest + thin * noon);
  if (!(mostK > GLOW_FROM[0])) return null;
  // Where the picture is painted with the rock's glow, and the shade of the rock under it: as the Studio's colours
  // (kind.ts): by the hotter of the warmest month and the day's high; the crust's shade, lost as the rock melts.
  const lava = BIOME_IDS.indexOf('lava'), scorched = BIOME_IDS.indexOf('scorched'), crust = sea?.crust as Uint8Array | undefined;
  const paint = new Float32Array(n), shade = new Float32Array(n);
  for (let c = 0; c < n; c++) {
    let hot = -Infinity;
    for (let m = 0; m < 12; m++) if (monthly[m * n + c] > hot) hot = monthly[m * n + c];
    if (dayHigh && dayHigh[c] > hot) hot = dayHigh[c];
    const g = biome[c] === lava || biome[c] === scorched ? Math.max(0, Math.min(1, (hot - PAINT_FROM) / PAINT_SPAN)) : 0;
    const tone = !crust ? 1 : crust[c] === CRUST.oceanic ? 0.76 : crust[c] === CRUST.arc ? 0.9 : 1.08;
    paint[c] = g;
    // (The Studio shades the colour's bytes; in light that is about its square.)
    shade[c] = (tone + (1 - tone) * g) ** 2;
  }
  yield;
  // The rock itself: the Studio's rock at the start of its glow, under this air, as the globe paints bare ground
  // (globe-paint.ts: its own hue, not the Earth's soils', which made it olive, sand beside the glowing ground). Without
  // air it is as dark, and grey as that rock is. (So is all the ground of such a planet: `bare`.)
  const at = rockColour(PAINT_FROM), under = sea ? bareRockColour(p) : BIOME.barren.colour;
  const lum = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const painted = globeLand(...(at.map((v, k) => Math.round((v * under[k]) / BIOME.barren.colour[k])) as [number, number, number]), bareGround(def, p)).map(linear);
  const airless = (BIOME.barren.colour[0] - under[0]) / (BIOME.barren.colour[0] - AIRLESS_ROCK[0]), grey = AIRLESS_ROCK.map(linear);
  const rock = painted.map((v, k) => v + ((grey[k] * lum(painted)) / lum(grey) - v) * airless) as [number, number, number];
  const paintBy = rasterize(mesh, paint, HEAT_W, HEAT_H), shadeBy = rasterize(mesh, shade, HEAT_W, HEAT_H);
  yield;
  if (locked || turning) {
    // The hottest the globe itself makes the ground: by place where the planet keeps one face to its star (over
    // longitude 0 on the equator, as the globe draws it: worlds.ts); by latitude, at noon of its midsummer, where it
    // turns: there only about a pole where its star never rises whole. Everywhere else the Studio's figures are the
    // globe's own.
    const rho = Math.asin(Math.min(1, (x.stars[0].radiusSun * SUN_KM) / (d.orbit.semiMajorAu * AU_KM)));
    const lean = Math.asin(Math.abs(Math.sin((def.body.tiltDeg * Math.PI) / 180)));
    const tones = new Float32Array(n);
    for (let c = 0; c < n; c++) tones[c] = !crust ? 1 : crust[c] === CRUST.oceanic ? 0.76 : crust[c] === CRUST.arc ? 0.9 : 1.08;
    const toneBy = rasterize(mesh, tones, HEAT_W, HEAT_H);
    for (let j = 0; j < HEAT_H; j++) {
      const lat = Math.PI / 2 - ((j + 0.5) / HEAT_H) * Math.PI, highest = Math.min(Math.PI / 2, Math.PI / 2 - Math.abs(lat) + lean);
      if (!locked && highest >= rho) continue;
      for (let k = 0, i = j * HEAT_W; k < HEAT_W; k++, i++) {
        const lon = ((k + 0.5) / HEAT_W) * 2 * Math.PI - Math.PI;
        let evened = 0;
        if (thin < 1) for (let m = 0; m < 12; m++) evened = Math.max(evened, months[m][i]);
        const own = noon * takenAt(locked ? Math.asin(Math.cos(lat) * Math.cos(lon)) : highest, rho) ** 0.25;
        const hot = Math.min(starK, (1 - thin) * evened + thin * own) - 273.15;
        // (Up to a tenth of the paint: the scene's program takes the dark rock in over that much.)
        const g = Math.max(Math.max(0, Math.min(1, (hot - PAINT_FROM) / PAINT_SPAN)), 0.1 * Math.sqrt(Math.max(0, Math.min(1, (hot - BAKED_FROM) / (PAINT_FROM - BAKED_FROM)))));
        if (g > paintBy[i]) { paintBy[i] = g; shadeBy[i] = (toneBy[i] + (1 - toneBy[i]) * g) ** 2; }
      }
    }
  }
  return {
    W: HEAT_W, H: HEAT_H, months, lambda, thin, locked, tilt: (def.body.tiltDeg * Math.PI) / 180, starK,
    overheadW, daySeconds, inertia, hold, paint: paintBy, shade: shadeBy,
    rock, bare: airless, mostK, leastK: Math.min(starK, (1 - thin) * coldest),
  };
}
