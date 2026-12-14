// Bare ground's colours (D280), measured from the real Earth by scripts/fit-rock-colours.ts: where plants leave the
// ground bare, its colour as photographed by its slope (steep ground is bare rock and dark, flat ground the sand and
// gravel spread over it and pale) and, more gently, by its rock (basalt and granite darker, limestone paler). The
// colours measured for each kind of land (D273) already hold bare ground's mean colour, so a place moves from it as
// much as its ground is bare: as its slope and its rock make it differ from the mean.
import { BARE_GROUND } from './rock-colours.data.ts';
import type { RockId } from '../tectonics/rocks.ts';

/**
 * The measured colours: the mean of bare ground; by steepness (the mean slope to the eight neighbours about 10 km away,
 * rise over run); and by the Global Lithological
 * Map's classes, each its own part beyond its slope's (the mean times its colour against what its slope alone gives
 * where it lies: granite and lava lie mostly on steep ground, darker whatever its rock).
 */
export interface BareGroundColours {
  mean: readonly number[];
  slope: ReadonlyArray<{ slope: number; colour: readonly number[]; share: number }>;
  rock: Readonly<Record<string, readonly number[]>>;
}

/**
 * Each of the planets' kinds of rock as the Earth's classes it is most like (GLiM: su loose sediment, ss sandstone, sm
 * mixed sedimentary, sc carbonate, mt metamorphic, pa, pi, pb acid, intermediate and basic plutonic, va, vi, vb acid,
 * intermediate and basic volcanic, ev evaporite). Loose sediment's colour is its climate's and age's, not a rock's, so
 * it counts as the mean.
 */
export const ROCK_LIKE: Record<RockId, ReadonlyArray<[string, number]>> = {
  none: [],
  oceanFloor: [['vb', 1]],
  floodBasalt: [['vb', 1]],
  arcVolcanic: [['vi', 0.6], ['va', 0.4]],
  hotspotVolcanic: [['vb', 1]],
  impact: [['mt', 0.5], ['vb', 0.5]],
  youngMountains: [['sm', 0.5], ['mt', 0.3], ['ss', 0.2]],
  limestone: [['sc', 1]],
  shale: [['sm', 1]],
  sandstone: [['ss', 1]],
  metamorphic: [['mt', 1]],
  shield: [['pa', 0.5], ['mt', 0.5]],
  platform: [['sm', 0.5], ['su', 0.5]],
};

/** Bare ground's colour on a kind of rock (sRGB, 0-255): its classes' colours mixed in linear light. */
export function rockGroundColour(id: RockId, m: BareGroundColours = BARE_GROUND): [number, number, number] {
  const like = ROCK_LIKE[id];
  if (!like.length) return [m.mean[0], m.mean[1], m.mean[2]];
  const lin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const srgb = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  const out: [number, number, number] = [0, 0, 0];
  for (let ch = 0; ch < 3; ch++) {
    let s = 0, w = 0;
    for (const [g, share] of like) { const c = g === 'su' ? m.mean : m.rock[g] ?? m.mean; s += share * lin(c[ch]); w += share; }
    out[ch] = srgb(s / w);
  }
  return out;
}

/** Bare ground's colour at a slope over its mean colour (per channel, into `out`): interpolated on the log of the slope. */
export function slopeFactor(slope: number, out: number[], m: BareGroundColours = BARE_GROUND): number[] {
  const rows = m.slope, s = Math.max(rows[0].slope, Math.min(rows[rows.length - 1].slope, slope));
  let k = 0;
  while (k + 2 < rows.length && s > rows[k + 1].slope) k++;
  const a = rows[k], b = rows[k + 1], t = Math.max(0, Math.min(1, Math.log(s / a.slope) / Math.log(b.slope / a.slope)));
  for (let ch = 0; ch < 3; ch++) out[ch] = (a.colour[ch] + (b.colour[ch] - a.colour[ch]) * t) / m.mean[ch];
  return out;
}
