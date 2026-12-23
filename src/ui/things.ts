// The things of a project as they are named and opened from anywhere (D678): what one is called, its page beside the map, and
// "What happened here?" for a place.
import type { Instant } from '../core-time/index.ts';
import { lonLatToVec } from '../geo-kernel/vec.ts';
import { period, periodName } from '../domain/periods.ts';
import { eventSpots } from '../domain/thing-history.ts';
import { calendarNow } from './calendar-now.ts';
import { landNow } from './land.ts';
import { store, type Selection } from './store.ts';
import { citiesNear } from './page-facts.ts';

/** What something opened is called ("Hungary", "The fall of Kiev", "the place near Kiev"). */
export function nameOfThing(sel: Selection | null): string {
  const w = store.world;
  if (!w || !sel) return '';
  switch (sel.kind) {
    case 'entity': return w.get('entity', sel.id)?.name ?? '';
    case 'event': return w.get('event', sel.id)?.name ?? '';
    case 'chapter': return w.get('event_group', sel.id)?.name ?? '';
    case 'period': { const p = period(w, sel.id); return p ? periodName(p, calendarNow()) : ''; }
    case 'group': return w.get('entity_group', sel.id)?.name ?? '';
    case 'feature': return w.get('feature', sel.id)?.name || 'an area';
    case 'layer': return w.get('layer', sel.id)?.name ?? '';
    case 'change': return 'the change';
    case 'point': { const near = citiesNear(lonLatToVec(sel.lon, sel.lat))[0]; return near ? `the place near ${w.get('entity', near.id)?.name}` : 'the place'; }
    default: return '';
  }
}

/** A thing's page, beside the map, whatever room one is in (and the date brought to it, where one is given). */
export function openThing(sel: Selection, time?: Instant | null): void {
  store.follow(sel, time);
  store.openPanel('properties');
}

/** Whether the map viewed has a history to ask a place for: land held, or something an event put on it. */
export const historyToAsk = (): boolean => !!landNow()?.changes.length || (!!store.world && !!store.engine && store.world.get('layer', store.layerId ?? '')?.kind === 'partition' && eventSpots(store.world, store.engine, store.spaceId).length > 0);
/** Who held a place, when, and which events changed it. */
export const whatHappenedHere = (lon: number, lat: number): void => openThing({ kind: 'point', lon, lat });
