// Land from the real Earth on a map made by hand (Map Studio, D4040): a quick planet, sculpted or drawn or as it is, whose
// land was asked to be built from pieces of the real Earth. The map keeps what it was before (its settings and strokes);
// beside them it keeps that its land is built, and from which heights. Wherever the map's heights are those (at the moment
// shown), the built land is shown; after a new stroke they no longer are, and the map shows its own land until it is built
// again. Nothing here is found on a map that was never asked.
import { keyOf } from '../planet/state/hash.ts';
import { definitionFromPreset, type PlanetDefinition } from '../planet/model/definition.ts';
import { changesHeights, stampsAt, stampsKey, type TerrainStamp } from '../terrain/sculpt.ts';
import { planetKey, type PlanetParams } from '../terrain/planet.ts';
import { planetOf, sculptOf, worldSettings } from './world-settings.ts';
import type { Instant } from '../core-time/index.ts';
import type { MapSpaceRow } from './schema.ts';

type Space = Pick<MapSpaceRow, 'settings' | 'radius_m' | 'kind'>;
/** How closely the outline drawn is followed (1: a simulated planet's; more: closer). A shape drawn by hand is meant. */
export const HAND_OUTLINE = 3;

/**
 * What a map's heights are made from at a moment: its quick planet and the strokes on it that change them, and a name for
 * both. (The rivers drawn are left out: they run on whatever land there is. So are painted biomes.) Null for any other map.
 */
export function heightsMadeFrom(space: Space | null | undefined, t: Instant): { params: PlanetParams; strokes: TerrainStamp[]; of: string } | null {
  const params = planetOf(space);
  if (!space || !params) return null;
  const strokes = stampsAt(sculptOf(space), t).filter((s) => changesHeights(s) && s.tool !== 'river');
  return { params, strokes, of: keyOf({ heights: stampsKey(planetKey(params), strokes), radius: space.radius_m ?? 0 }) };
}

/** The planet a map's built land is kept and found as: a stand-in of the map's name, size and seed (it has no history), its land named by the heights it was built from. */
export function standIn(space: Pick<MapSpaceRow, 'radius_m'> & { name?: string }, params: PlanetParams, land: { outline: number; of: string }): PlanetDefinition {
  const d = definitionFromPreset('earthlike', params.seed, space.name ?? 'By hand');
  return { ...d, engine: 2, body: { ...d.body, radiusKm: (space.radius_m ?? 6371008.8) / 1000 }, land: { from: 'earth', outline: land.outline, of: land.of } };
}

/** The land built from the real Earth that a map made by hand was given, whatever its heights are now (as a planet it is kept and found by), or null. */
export function handLandKept(space: Space | null | undefined): PlanetDefinition | null {
  // (Asked at every picture: a map that never had one costs a look for the word.)
  if (!space?.settings.includes('"realLand"')) return null;
  const land = worldSettings(space).realLand, params = planetOf(space);
  return params && land?.from === 'earth' && typeof land.of === 'string' ? standIn(space, params, { outline: land.outline ?? HAND_OUTLINE, of: land.of }) : null;
}
/** The same where it is what the map shows at a moment: its heights then are those it was built from. */
export function handLandOf(space: Space | null | undefined, t: Instant): PlanetDefinition | null {
  const def = handLandKept(space);
  return def && heightsMadeFrom(space, t)?.of === def.land!.of ? def : null;
}
