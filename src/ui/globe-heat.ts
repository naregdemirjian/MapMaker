// The heat of a project's invented planet for the globe (step 2 of the overhaul, D1008): the Planet Studio's own
// figures for its ground (its months' temperatures by place, its days' highs, where its cover says scorched or
// molten rock, its air as it is) made into what the globe's own bundle draws heat from (src/globe3d/heat.ts: numbers
// and small pictures by place; it knows nothing of planets). The part that needs no store, and so is tested; the
// app asks the planet's products and calls it (globe-planet.ts).
//
// The Planet Studio's files are read only here (Map Studio's): its stages' products and its exported rules.
import type { PlanetDefinition } from '../planet/model/definition.ts';
import { derive, groundAlbedo, opticalDepth, withAirAsItIs } from '../planet/model/physics.ts';
import { cycleAt, dayCycles, dayShare, groundInertia } from '../planet/climate/diurnal.ts';
import { orbitAt, sunlightOf } from '../planet/climate/insolation.ts';
import { meshAt } from '../planet/mesh/icosphere.ts';
import { rasterize } from '../planet/mesh/transfer.ts';
import { BIOME, BIOME_IDS, bareRockColour, rockColour } from '../planet/life/biomes.ts';
import { CRUST } from '../planet/tectonics/plates.ts';
import { GLOW_FROM, noonK, takenAt, type HeatSpec } from '../globe3d/heat.ts';
import { globeLand } from './globe-paint.ts';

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
 * half way by 250 degrees, nine tenths by 450), wholly by PAINT_FROM.
 */
export const BAKED_FROM = 100;
const SUN_KM = 695700, AU_KM = 149597870.7;

const linear = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };

/**
 * Whether a planet's ground could be hot enough to glow, from its settings alone: no stage of the planet's model is
 * asked for one that could not (the Earth-like, the cold, Mercury's kind). Generous: by the ground's balance under
 * its star overhead (with little or no air) and by its mean temperature (under thick air) with a quarter to spare.
 */
export function mayGlow(def: PlanetDefinition): boolean {
  const d = withAirAsItIs(def), x = derive(d), p = d.atmosphere.pressureBar;
  const tau = opticalDepth(d, 288), hold = 1 + 0.75 * (tau.co2 + tau.ch4);
  const noon = dayShare(p) > 0 ? noonK({ overheadW: x.insolation * (1 - groundAlbedo(p)), hold }) : 0;
  return Math.max(noon, 1.25 * x.surfaceK) > GLOW_FROM[0];
}

/** A stage's product, as the planet's pipeline gives it. */
type Data = Record<string, unknown>;

/**
 * A planet's heat for the globe from its model's products at mesh level `level`: `sea` (where the sea follows from
 * the planet's water: its air as it is, its crust), `climate` (the months' temperatures by cell, the days' highs)
 * and `biomes` (what its cover says of each cell). Null where nothing of it can glow.
 */
export function heatFrom(def: PlanetDefinition, level: number, sea: Data | null, climate: Data, biomes: Data): HeatSpec | null {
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
  const table = thin > 0 && turning ? dayCycles(sunlightOf(d, x), albedo, daySeconds, inertia, hold) : null;
  const months: Float32Array[] = [], lambda: number[] = [], cell = new Float32Array(n);
  let hottest = 0;
  for (let m = 0; m < 12; m++) {
    for (let c = 0; c < n; c++) {
      const k = monthly[m * n + c] + 273.15;
      cell[c] = table ? k / (1 + thin * (cycleAt(table.mean, table.lats, m, mesh.lat[c]) - 1)) : k;
      if (cell[c] > hottest) hottest = cell[c];
    }
    months.push(rasterize(mesh, cell, HEAT_W, HEAT_H));
    lambda.push(orbitAt((m + 0.5) / 12, d.orbit.eccentricity, d.orbit.perihelionDeg).lambda);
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
  // The rock itself: the Studio's rock at the start of its glow, as dark as its bare rock under this air, made the
  // globe's as the rest of the planet's land is (globe-paint.ts).
  const at = rockColour(PAINT_FROM), bare = sea ? bareRockColour(p) : BIOME.barren.colour;
  const bytes = globeLand(...(at.map((v, k) => Math.round((v * bare[k]) / BIOME.barren.colour[k])) as [number, number, number]));
  const paintBy = rasterize(mesh, paint, HEAT_W, HEAT_H), shadeBy = rasterize(mesh, shade, HEAT_W, HEAT_H);
  if (locked) {
    // (One face to its star: the ground's temperature on the globe never changes by place. Its star over longitude
    // 0 on the equator, as the globe draws it: worlds.ts.)
    const rho = Math.asin(Math.min(1, (x.stars[0].radiusSun * SUN_KM) / (d.orbit.semiMajorAu * AU_KM)));
    const tones = new Float32Array(n);
    for (let c = 0; c < n; c++) tones[c] = !crust ? 1 : crust[c] === CRUST.oceanic ? 0.76 : crust[c] === CRUST.arc ? 0.9 : 1.08;
    const toneBy = rasterize(mesh, tones, HEAT_W, HEAT_H);
    for (let j = 0, i = 0; j < HEAT_H; j++) {
      const lat = Math.PI / 2 - ((j + 0.5) / HEAT_H) * Math.PI;
      for (let k = 0; k < HEAT_W; k++, i++) {
        const lon = ((k + 0.5) / HEAT_W) * 2 * Math.PI - Math.PI;
        let evened = 0;
        if (thin < 1) for (let m = 0; m < 12; m++) evened = Math.max(evened, months[m][i]);
        const own = noon * takenAt(Math.asin(Math.cos(lat) * Math.cos(lon)), rho) ** 0.25;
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
    rock: [linear(bytes[0]), linear(bytes[1]), linear(bytes[2])], mostK,
  };
}
