// (journeys-17) The choice kept when another map of the project is viewed.
import type { World } from '../world-model/world.ts';
import type { Selection } from './store.ts';

/**
 * (journeys-17) What stays chosen when another map of the project is viewed: a country, person or city, an event, a
 * group of countries, a chapter (they belong to the whole project), while they still exist; anything of one map's own is dropped.
 */
export function keptAcrossMaps(w: Pick<World, 'get'> | null | undefined, sel: Selection | null): Selection | null {
  if (!w || !sel) return null;
  if (sel.kind === 'entity') return w.get('entity', sel.id) ? sel : null;
  if (sel.kind === 'event') return w.get('event', sel.id) ? sel : null;
  if (sel.kind === 'group') return w.get('entity_group', sel.id) ? sel : null;
  if (sel.kind === 'chapter') return w.get('event_group', sel.id) ? sel : null;
  return null;
}
