// The calendar the map being viewed counts its time in (D149): its own, or the Gregorian.
import { store } from './store.ts';
import { calendarOfSpace, isGeologicalMap } from '../world-model/world-settings.ts';
import { gregorian, toApproxYear, PRESENT_YEAR, type Calendar, type Instant } from '../core-time/index.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';

export function calendarNow(): Calendar {
  return calendarOfSpace(store.world?.get('map_space', store.spaceId));
}

/** The Gregorian calendar as deep time reads it: its present (the start of 2000) is 'Today'. */
export const DEEP_CAL: Calendar = Object.assign(Object.create(gregorian) as Calendar, {
  format(t: Instant, unit: Parameters<Calendar['format']>[1]) { return toApproxYear(t) > PRESENT_YEAR - 1 ? 'Today' : gregorian.format(t, unit); },
  parse(text: string) { return /^\s*(today|now)\s*$/i.test(text) ? { instant: gregorian.fromCivil({ year: PRESENT_YEAR }), precision: 'year' as const } : gregorian.parse(text); },
});

/** The calendar a map's dates are written in, as the date viewed is: a planet's deep time says 'Today' at its present (planets-24). */
export const calendarSaid = (space: MapSpaceRow | null | undefined): Calendar => (isGeologicalMap(space) ? DEEP_CAL : calendarOfSpace(space));
