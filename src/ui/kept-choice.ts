// (journeys-17) The choice kept when another map of the project is viewed.
import { periodThere } from '../domain/periods.ts';
import type { World } from '../world-model/world.ts';
import type { Selection } from './store.ts';

/**
 * (journeys-17) What stays chosen when another map of the project is viewed: a country, person or city, an event, a
 * group of countries, a chapter, a period (they belong to the whole project), while they still exist; anything of one map's own is dropped.
 */
export function keptAcrossMaps(w: Pick<World, 'get'> | null | undefined, sel: Selection | null): Selection | null {
  if (!w || !sel || !['entity', 'event', 'group', 'chapter', 'period'].includes(sel.kind)) return null;
  return opened(w, sel);
}

/**
 * (D678) What is chosen as a thing that was opened: one with a page, that is still there (a place on the map always is); null
 * for the others (a star, a stroke, a road of a town), which the way back does not go through.
 */
export function opened(w: Pick<World, 'get'>, sel: Selection | null): Selection | null {
  if (!sel) return null;
  switch (sel.kind) {
    case 'entity': return w.get('entity', sel.id) ? sel : null;
    case 'event': return w.get('event', sel.id) ? sel : null;
    case 'group': return w.get('entity_group', sel.id) ? sel : null;
    case 'chapter': return w.get('event_group', sel.id) ? sel : null;
    case 'period': return periodThere(w, sel.id) ? sel : null;
    case 'feature': return w.get('feature', sel.id) ? sel : null;
    case 'layer': return w.get('layer', sel.id) ? sel : null;
    case 'change': return w.get('effect', sel.id) ? sel : null;
    case 'point': return sel;
    default: return null;
  }
}
