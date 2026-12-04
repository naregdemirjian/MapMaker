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
 * (D341) How far either way a place's rain is taken (as a factor: e to the power of this), and its temperatures (°C),
 * in reading which kinds of land colour it. The kinds' limits are lines, but land near a limit is a mosaic of both
 * kinds (the ground's water and warmth differ from patch to patch: soils, slopes facing the sun or away, hollows that
 * gather water and cold air), and from space it is seen as their mix: on the Earth as photographed the land's colour
 * changes with how dry it is over a wide span (in the temperate lands from rain of 0.4 to 1.4 of what could
 * evaporate), with no step at any limit.
 */
export const SOFT_RAIN = 0.5;
export const SOFT_TEMP = 1.5;

/** The kinds of land that colour a place and each one's share (kindsNear): `count` of them, the place's own first. */
export interface KindShares { count: number; kinds: Kind[]; share: number[] }

const SOFT_AT = [-1, -0.5, 0, 0.5, 1];
const softRain = new Float64Array(12), softTemp = new Float64Array(12);
const softPlace: Place = { temp: softTemp, precip: softRain, pet: 0, height: 0, water: 0, ice: 0 };
const sameKind = (a: Kind, b: Kind) => a.biome === b.biome && a.custom === b.custom;
function addKind(out: KindShares, k: Kind, share: number): void {
  for (let i = 0; i < out.count; i++) if (sameKind(out.kinds[i], k)) { out.share[i] += share; return; }
  out.kinds[out.count] = k; out.share[out.count] = share; out.count++;
}
/** What is asked of one place (kindsNear), for its helpers. */
interface Soft { place: Place; w: KindWorld; at: KindPlace; own: Kind; spread: number; warm: number }
const soft: Soft = { place: softPlace, w: null as unknown as KindWorld, at: null as unknown as KindPlace, own: null as unknown as Kind, spread: 0, warm: 0 };
/** The place's kind with its rain e^(s·spread) times what it is and its months `tau`·warm degrees warmer. */
function kindAt(s: number, tau: number): Kind {
  if (s === 0 && tau === 0) return soft.own;
  const P = soft.place.precip, M = soft.place.temp, f = Math.exp(s * soft.spread), d = tau * soft.warm;
  for (let m = 0; m < 12; m++) { softRain[m] = P[m] * f; softTemp[m] = M[m] + d; }
  return kindOf(softPlace, soft.w, soft.at);
}
/** Adds to `out`, `weight` in all, the kinds along the rain's span at temperature `tau`, given its two ends and middle. */
function addSpan(out: KindShares, weight: number, tau: number, low: Kind, mid: Kind, high: Kind): void {
  // (Most places are far from every limit: the same kind with the least rain and the most.)
  if (sameKind(low, mid) && sameKind(high, mid)) { addKind(out, mid, weight); return; }
  let k0 = low, s0 = -1;
  for (let i = 1; i < SOFT_AT.length; i++) {
    const s1 = SOFT_AT[i], k1 = s1 === 0 ? mid : s1 === 1 ? high : kindAt(s1, tau);
    if (sameKind(k0, k1)) addKind(out, k0, (weight * (s1 - s0)) / 2);
    else {
      let a = s0, b = s1;
      for (let it = 0; it < 5; it++) { const m = (a + b) / 2; if (sameKind(kindAt(m, tau), k0)) a = m; else b = m; }
      const cross = (a + b) / 2;
      addKind(out, k0, (weight * (cross - s0)) / 2);
      addKind(out, k1, (weight * (s1 - cross)) / 2);
    }
    k0 = k1; s0 = s1;
  }
}

/**
 * (D341) The kinds of land `place` would be with its rain from e^−spread to e^+spread times what it is and its months
 * from `warm` degrees colder to as much warmer, and the share of that span each kind takes (even in the rain's
 * logarithm and in the temperature; each limit found within it to a sixtieth of the span): one kind with all of it
 * for a place far from every limit. `own` is the place's kind as it is (kindOf).
 */
export function kindsNear(place: Place, w: KindWorld, at: KindPlace, own: Kind, out: KindShares, spread = SOFT_RAIN, warm = SOFT_TEMP): KindShares {
  softPlace.pet = place.pet; softPlace.height = place.height; softPlace.water = place.water; softPlace.ice = place.ice;
  soft.place = place; soft.w = w; soft.at = at; soft.own = own; soft.spread = spread; soft.warm = warm;
  out.count = 0;
  addKind(out, own, 0);
  // The rain's span as it is, colder and warmer: where all three are alike no limit of temperature is near.
  const l0 = kindAt(-1, 0), h0 = kindAt(1, 0);
  const lc = kindAt(-1, -1), mc = kindAt(0, -1), hc = kindAt(1, -1), lw = kindAt(-1, 1), mw = kindAt(0, 1), hw = kindAt(1, 1);
  const colder = !(sameKind(lc, l0) && sameKind(mc, own) && sameKind(hc, h0)), warmer = !(sameKind(lw, l0) && sameKind(mw, own) && sameKind(hw, h0));
  let a = -1, b = 1;
  if (colder) {
    // (Where the span's kinds change between the colder end and the place's own months.)
    let lo = -1, hi = 0;
    for (let it = 0; it < 5; it++) { const m = (lo + hi) / 2; if (sameKind(kindAt(-1, m), lc) && sameKind(kindAt(0, m), mc) && sameKind(kindAt(1, m), hc)) lo = m; else hi = m; }
    a = (lo + hi) / 2;
    addSpan(out, (a + 1) / 2, -1, lc, mc, hc);
  }
  if (warmer) {
    let lo = 0, hi = 1;
    for (let it = 0; it < 5; it++) { const m = (lo + hi) / 2; if (sameKind(kindAt(-1, m), l0) && sameKind(kindAt(0, m), own) && sameKind(kindAt(1, m), h0)) lo = m; else hi = m; }
    b = (lo + hi) / 2;
    addSpan(out, (1 - b) / 2, 1, lw, mw, hw);
  }
  addSpan(out, (b - a) / 2, 0, l0, own, h0);
  return out;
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
