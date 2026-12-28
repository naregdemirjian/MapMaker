// What a planet's sea would look like as land (Map Studio, D4036): a map draws in the cover's colour whatever stands above
// the sea, and where the user has sculpted an island far from any shore, or let the sea fall, the cover knew only the sea's
// blue. The climate is known over the sea too (its months' warmth and rain, what could evaporate), so each cell of sea is
// asked what it would be were it low land, by the rules the planet's own land goes by (kind.ts), and coloured alike.
import { bareRockColour, type Place } from './biomes.ts';
import { COLOUR_INPUT_COUNT, MEASURED_KINDS, colourInputs } from './earth-colours.ts';
import { kindOf, kindsNear, measuredLandColour, type KindPlace, type KindShares, type KindWorld } from './kind.ts';
import { CRUST } from '../tectonics/plates.ts';
import type { LifeSpec } from '../model/definition.ts';
import type { ProductData } from '../pipeline/stages.ts';

const measured = (id: string) => (MEASURED_KINDS as readonly string[]).includes(id);

/** The colours of a planet's cells (three bytes each) with those of its sea, `wet`, as low land there would have them. */
export function raisedColours(colour: Uint8Array, wet: (c: number) => boolean, deps: { sea: ProductData; climate: ProductData; water: ProductData }, life: LifeSpec): Uint8Array {
  const n = colour.length / 3, out = Uint8Array.from(colour), { sea, climate, water } = deps;
  const temp = climate.monthly as Float32Array, precip = climate.precipMonthly as Float32Array, frozen = climate.ice as Float32Array;
  const pet = water.pet as Float32Array, noIce = new Float32Array(n), dayHigh = climate.dayHigh as Float32Array | undefined;
  const thin = sea.fate === 'frozen', dry = !!sea.dry, T = new Float64Array(12), P = new Float64Array(12), x = new Float64Array(COLOUR_INPUT_COUNT);
  const world: KindWorld = {
    second: true, dry, thin, life, bareRock: bareRockColour(sea.pressureBar as number),
    rules: life.biomeSet === 'custom' ? [...life.customBiomes].sort((a, b) => a.priority - b.priority) : [],
  };
  // (Bare rock as pale as the planet's lands', D259, not as dark as the sea's floor: the two meet at a shore.)
  const place: Place = { temp: T, precip: P, pet: 0, height: 0, water: 0, ice: 0 }, at: KindPlace = { frozenYear: 0, caps: false, dayHigh: -Infinity, crust: sea.crust ? CRUST.continental : -1 };
  const near: KindShares = { count: 0, kinds: [], share: [] };
  // (As the palette stage has it, D273: the Earth's measured colours where there is life under some air, else the kinds' own.)
  const asMeasured = !dry && !thin && life.vegetation !== 'none';
  for (let c = 0; c < n; c++) {
    if (!wet(c)) continue;
    for (let m = 0; m < 12; m++) { T[m] = temp[m * n + c]; P[m] = precip[m * n + c]; }
    place.pet = pet[c]; at.frozenYear = frozen[c]; at.dayHigh = dayHigh ? dayHigh[c] : -Infinity;
    const own = kindOf(place, world, at);
    let rgb: number[] = own.rgb;
    if (asMeasured && own.custom < 0 && measured(own.biome)) {
      colourInputs(c, n, temp, precip, frozen, pet, noIce, x);
      kindsNear(place, world, at, own, near);
      rgb = [0, 0, 0];
      for (let q = 0; q < near.count; q++) {
        const k = near.kinds[q], col = k.custom < 0 ? measuredLandColour(k.biome, x, life.vegetation) ?? k.rgb : k.rgb;
        for (let ch = 0; ch < 3; ch++) rgb[ch] += near.share[q] * col[ch];
      }
    }
    for (let ch = 0; ch < 3; ch++) out[3 * c + ch] = Math.round(rgb[ch]);
  }
  return out;
}
