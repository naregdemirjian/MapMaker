// (D1185) Outward from a solar system of the user's own, read from the project: the links the user made lead from its map to
// the star map its star is on, and from that (or straight from the system) to a galaxy. Which of these maps the globe goes
// out to, where the system stands on each, and where the links lead on to that it cannot show. Reads only, changes nothing,
// and knows nothing of the open map or the store: every map of the project alike. (With the open map: globe-system-state.ts;
// the drawing: globe-space.ts; the way out itself: src/globe3d/outward.ts.)
import type { World } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { instant } from '../core-time/index.ts';
import { spaceSettingsOf } from '../world-model/world-settings.ts';
import { linkOf, mapSort } from '../domain/links.ts';
import { spaceScene, type SpaceScene } from '../space/scene.ts';
import { placeOf } from '../space/space-view.ts';
import type { StarCatalogue } from '../space/catalogue.ts';
import { LY_KM, type Vec3 } from '../globe3d/far.ts';
import { fromGalactic, levelId, type Level } from '../globe3d/outward.ts';

/** A map further out: which, as the camera's place; the number there of the star, or star system, that the maps nearer in are; where the solar system is on it (light-years, on its own axes), (D1186) where that star is, and all it holds. */
export interface Further { map: MapSpaceRow; level: Level; body: number; here: Vec3; star: Vec3; cat: StarCatalogue }
export interface Outward {
  /** The maps the globe goes out to, the nearest first. */
  maps: Further[];
  /** The map the links lead on to that the globe does not show, and the map that is linked to it (null: they end there). */
  then: { map: MapSpaceRow; from: string } | null;
}
export const NOTHING: Outward = { maps: [], then: null };

/** The most maps the globe goes out through: a star map, a wider one, a galaxy. */
const MOST = 3;
/**
 * The way out of the solar system on a map (`on`). A map is gone out to where the link says which star of a star map, or
 * which star system of a galaxy, the map before it is: then the one stands in the other at a place. A place "of its own"
 * is tied to no star, a flat star map with borders has none in space, and nothing holds a galaxy: those are opened, not
 * flown to. `onLoad`: the nearby stars are not read yet; called when they are.
 */
export function outwardOf(world: World, on: MapSpaceRow, onLoad?: () => void): Outward {
  const maps: Further[] = [];
  let from = on, here: Vec3 = [0, 0, 0];
  for (let l = linkOf(world, from); l; l = linkOf(world, from)) {
    const sort = mapSort(l.on), scene = maps.length < MOST && ((l.link.kind === 'star' && sort === 'stars') || (l.link.kind === 'system' && sort === 'galaxy')) ? sceneOf(l.on, onLoad) : null;
    if (scene && !scene.cat) return { maps, then: null };
    const star = scene?.cat?.byId.get(l.link.body ?? NaN), before = maps[maps.length - 1];
    if (!scene || !star || (before && scene.radius < 1.5 * (before.level.R / LY_KM))) return { maps, then: { map: l.on, from: from.id } };
    // (What stands at that star stands round it: the middle of a star map linked as one star system of a galaxy is at that.)
    const p = placeOf(star);
    here = [here[0] + p[0], here[1] + p[1], here[2] + p[2]];
    const kind = sort as Level['kind'];
    maps.push({ map: l.on, body: star.id, here, star: [p[0], p[1], p[2]], cat: scene.cat!, level: { id: levelId(maps.length), kind, at: fromGalactic(here.map((v) => (v ? -v * LY_KM : 0)) as Vec3), R: scene.radius * LY_KM } });
    if (kind === 'galaxy') { const more = linkOf(world, l.on); return { maps, then: more && { map: more.on, from: l.on.id } }; }
    from = l.on;
  }
  return { maps, then: null };
}
/** What a star map or a galaxy holds (its stars stand still: at any moment). */
function sceneOf(map: MapSpaceRow, onLoad?: () => void): SpaceScene | null {
  const s = spaceSettingsOf(map);
  return s && (s.catalogue === 'nearby' || (s.catalogue === 'invented' ? !!s.invented : s.catalogue === 'galaxy' && !!s.galaxy)) ? spaceScene(s, instant(0, 0), onLoad) : null;
}
