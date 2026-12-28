// From afar the parts of a city are told apart (D8089): each way of building has a quiet tone of its own, laid on the
// tint that says how built up a place is (towers greyer, courtyard blocks brown, row houses redder, gardens greener).
// It says what the plan says a part is; what no plan covers keeps the even tint. Maps begun with version 2 of the town
// drawing have it, those before stay as they were (`FlatSettings.town`). Pure.
import type { World } from '../world-model/world.ts';
import { partedOf, townsOf, wishNow, type Town } from './flat-town-plan.ts';
import { ringsBox, type Rings } from './flat-town-parts.ts';
import { APP_WAYS, type Way } from './flat-town-ways.ts';

/** From which version of the town drawing on a map has them. */
export const TONES_FROM = 2;
/** How far a way's tone lies from the even tint: red, green, blue. */
export type Tone = readonly [number, number, number];
const TONES: Record<string, Tone> = {
  towers: [-4, 1, 9], courts: [9, 3, -4], rows: [13, -2, -3], lots: [-5, 6, -4], closes: [-1, 5, -4],
  lanes: [12, 5, -7], slabs: [-8, 2, 8], old: [9, -7, -9], walled: [9, -7, -9],
};
/** The app's way a way of the user's own is most like: how its houses stand, how high and how wide they are, how large the blocks. */
function like(way: Way): string {
  const far = (a: number, b: number) => Math.abs(Math.log2(Math.max(a, 0.1) / Math.max(b, 0.1))), high = (w: Way) => (w.numbers.floors[0] + w.numbers.floors[1]) / 2;
  let best = '', least = Infinity;
  for (const w of APP_WAYS) {
    const d = (w.recipe.stand === way.recipe.stand ? 0 : 2) + (w.numbers.pattern === way.numbers.pattern ? 0 : 0.4) + far(high(w), high(way)) + 0.5 * far(w.recipe.width, way.recipe.width) + 0.5 * far(w.recipe.short * w.recipe.long, way.recipe.short * way.recipe.long);
    if (d < least) { least = d; best = w.id; }
  }
  return best;
}
/** A way's tone; one of the user's own has that of the app's way it is most like. */
export const toneOf = (way: Way | null): Tone | null => (way ? TONES[way.mine ? like(way) : way.id] ?? null : null);

export interface TonedPart { tone: Tone; rings: Rings; box: readonly [number, number, number, number] }
const kept = new WeakMap<Town, { kinds: number; parts: TonedPart[]; key: string }>();
function ofTown(world: World, t: Town): { parts: TonedPart[]; key: string } {
  const kinds = world.tableRevision('flat_kind'), had = kept.get(t);
  if (had?.kinds === kinds) return had;
  const parts: TonedPart[] = [];
  let key = '';
  for (const [id, p] of partedOf(t).parts) {
    const tone = p.area > 400 && p.rings.length ? toneOf(wishNow(world, t, id).way) : null;
    if (!tone) continue;
    const box = ringsBox(p.rings);
    parts.push({ tone, rings: p.rings, box }); key += `${tone.join()} ${Math.round(p.area)} ${box.map(Math.round).join()};`;
  }
  const now = { kinds, parts, key };
  kept.set(t, now);
  return now;
}
/** The parts of a map's cities, each with its tone. */
export const tonedParts = (world: World, spaceId: string): TonedPart[] => townsOf(world, spaceId).flatMap((t) => ofTown(world, t).parts);
/** All of them as one word: another when one of them changes its ground or its way. */
export const tonesKey = (world: World, spaceId: string): string => townsOf(world, spaceId).map((t) => ofTown(world, t).key).join('|');
