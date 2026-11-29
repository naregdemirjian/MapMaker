// The kind of land a place is and its colour seen from space: the rules the biomes stage applies to each cell of a
// planet's foundation (D160; the second calculation's D258 to D268), and the measured colours of the palette stage
// (D273), as functions of one place. The planet's ground at 5 km (D278) applies the same to each cell of its relief, so
// both say the same of the same climate.
import { BIOME, SEA_ICE_FROM, biomeColour, biomeOf, customBiomeOf, hotSurface, rockColour, vegetationColour, withoutPlants, type BiomeId, type Place } from './biomes.ts';
import { measuredColour } from './earth-colours.ts';
import { CRUST } from '../tectonics/plates.ts';
import { WATER } from '../water/hydrology.ts';
import type { CustomBiome, LifeSpec } from '../model/definition.ts';

/** The least snow in a year (mm of water) for frozen ground to lie under it (D261): with less it sublimes away, as in Antarctica's dry valleys. */
export const DRY_SNOW_MM = 5;

/** What the rules need of the planet as a whole. */
export interface KindWorld {
  /** A planet of the second calculation (D257); a world with no water (D258); too little air for liquid water (D261). */
  second: boolean;
  dry: boolean;
  thin: boolean;
  /** Plants as its star's light colours them, or none (D267). */
  life: Pick<LifeSpec, 'vegetation'>;
  /** Bare rock's colour by the air over it (D268; the second calculation's). */
  bareRock: readonly number[] | null;
  /** The planet's own biomes, by priority (none: the Earth's rules alone). */
  rules: CustomBiome[];
}

/** What the rules need of a place beyond its year (Place). */
export interface KindPlace {
  /** The share of the year water standing here lies frozen (the climate's `ice`). */
  frozenYear: number;
  /** A cap of ice where the planet's vapour froze out (D261). */
  caps: boolean;
  /** The days' high where the ground has a day of its own (D262; −Infinity where it has none). */
  dayHigh: number;
  /** The crust under it (tectonics/plates.ts CRUST), where bare rock is coloured by it (D259; −1: not). */
  crust: number;
}

/** The kind of land a place is (a biome), its colour, and which of the planet's own biomes it is (−1 none). */
export interface Kind { biome: BiomeId; rgb: [number, number, number]; custom: number }

/**
 * The kind of land `place` is and its colour, by the Earth's rules or the planet's own (D160); on a planet of the
 * second calculation with heat, air and water deciding first (D258 to D268).
 */
export function kindOf(place: Place, w: KindWorld, at: KindPlace): Kind {
  const T = place.temp, P = place.precip;
  // (A world with no water, D258: bare rock everywhere. Where the sea follows from the water, D259, heat alone
  // decides first: molten rock, rock scorched dry, bare ground too hot for anything to grow.)
  let hot = -Infinity;
  for (let m = 0; m < T.length; m++) if (T[m] > hot) hot = T[m];
  // (With little or no air the ground is as hot as its days make it, D262: its days' high decides with it.)
  const warmest = hot;
  if (at.dayHigh > hot) hot = at.dayHigh;
  // (Too little air for liquid water, D261: nothing rains or snows, so the land is bare rock; the seas, ice. A cap of
  // ice where the planet's vapour froze out. And on a planet with air, D261: ground whose warmest month is below
  // freezing is under ice only where some snow falls; where next to none does, it is bare.)
  let wet = 0;
  for (let m = 0; m < P.length; m++) wet += P[m];
  const told: BiomeId = w.dry ? (at.caps ? 'ice' : 'barren') : biomeOf(place, w.second);
  const first: BiomeId = !w.second || w.dry ? told
    : w.thin ? (told === 'sea' ? 'seaIce' : 'barren')
      : told === 'ice' && place.ice <= 50 && place.water !== WATER.ice && wet < DRY_SNOW_MM ? 'barren' : told;
  const heat = w.second && first !== 'sea' && first !== 'lake' ? hotSurface(warmest, at.dayHigh) : null;
  // (The sea frozen over for most of the year, D260: still sea, drawn as ice. And a lake frozen for most of the year: ice.)
  const iced: BiomeId = heat ?? (w.second && at.frozenYear >= SEA_ICE_FROM ? (first === 'sea' ? 'seaIce' : first === 'lake' ? 'ice' : first) : first);
  // (D267) A planet with no plants has none of the kinds of land plants make: its dry land is desert, the rest bare
  // ground, coloured by what the climate would have grown there (the wetter, the more weathered).
  const b: BiomeId = w.second && w.life.vegetation === 'none' ? withoutPlants(iced) : iced;
  const own = w.rules.length && b !== 'sea' && b !== 'seaIce' && b !== 'lake' && !heat ? customBiomeOf(place, w.rules) : null;
  // (Bare rock by the air over it, D268: dark grey under none.)
  let rgb: [number, number, number] = own ? [own.color[0], own.color[1], own.color[2]]
    : b === 'scorched' || b === 'lava' ? rockColour(hot) : w.second && iced === 'barren' ? [w.bareRock![0], w.bareRock![1], w.bareRock![2]] : biomeColour(iced, w.life);
  if (at.crust >= 0 && !own && b === iced && (b === 'barren' || b === 'scorched' || b === 'lava')) {
    // Bare rock by its crust (D259): the dark basalt of an ocean's floor, the paler rock of continents, as the Moon's
    // dark plains lie among its bright highlands; lost in the rock's own glow as it nears melting.
    const tone = at.crust === CRUST.oceanic ? 0.76 : at.crust === CRUST.arc ? 0.9 : 1.08, glow = Math.max(0, Math.min(1, (hot - 650) / 450));
    const f = tone + (1 - tone) * glow;
    // (Scorched rock under no air is as dark as its bare rock, D268, until its own glow shows.)
    const dark = b === 'barren' || !w.bareRock ? [1, 1, 1] : [0, 1, 2].map((k) => { const d = w.bareRock![k] / BIOME.barren.colour[k]; return d + (1 - d) * glow; });
    rgb = [Math.min(255, Math.round(rgb[0] * f * dark[0])), Math.min(255, Math.round(rgb[1] * f * dark[1])), Math.min(255, Math.round(rgb[2] * f * dark[2]))];
  }
  return { biome: b, rgb, custom: own ? w.rules.indexOf(own) : -1 };
}

/**
 * The colour the real Earth has for a kind of land under the climate read of a place (`x`, earth-colours.ts
 * colourInputs; D273), its plants recoloured after the star's light as much as plants cover that kind of land (D160);
 * null for a kind not measured.
 */
export function measuredLandColour(id: BiomeId, x: ArrayLike<number>, vegetation: LifeSpec['vegetation']): [number, number, number] | null {
  const rgb = measuredColour(id, x);
  if (!rgb) return null;
  const t = vegetation === 'earth' ? 0 : BIOME[id].plants, v = t ? vegetationColour(rgb, vegetation) : rgb;
  return [Math.round(rgb[0] + (v[0] - rgb[0]) * t), Math.round(rgb[1] + (v[1] - rgb[1]) * t), Math.round(rgb[2] + (v[2] - rgb[2]) * t)];
}
