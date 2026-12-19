// (D571, dialogs-28) Today's countries chosen by place: which country lies at a point of a small world map, and how the
// map's view is laid (the world from 180° W to 180° E and 84° N to 70° S, zoomed and moved). Pure.
import type { CountryShape } from '../domain/countries.ts';

/** The latitudes the map shows at first: the inhabited world, with a strip of Antarctica. */
export const MAP_NORTH = 84, MAP_SOUTH = -70;

type Box = [number, number, number, number];
const boxes = new WeakMap<CountryShape, Box>();
/** A country's box in degrees (west, south, east, north). */
function boxOf(c: CountryShape): Box {
  let b = boxes.get(c);
  if (!b) {
    b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const poly of c.polygons) for (const [lon, lat] of poly[0] ?? []) { b[0] = Math.min(b[0], lon); b[1] = Math.min(b[1], lat); b[2] = Math.max(b[2], lon); b[3] = Math.max(b[3], lat); }
    boxes.set(c, b);
  }
  return b;
}

/** Whether a point is inside a ring (crossings counted). */
function inRing(ring: Array<[number, number]>, lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The country at a place (in its outline and not in one of its holes), if any. */
export function countryAt(shapes: readonly CountryShape[], lon: number, lat: number): CountryShape | null {
  for (const c of shapes) {
    const b = boxOf(c);
    if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
    for (const poly of c.polygons) if (poly[0] && inRing(poly[0], lon, lat) && !poly.slice(1).some((h) => inRing(h, lon, lat))) return c;
  }
  return null;
}

/**
 * What a click on a country ticks: the country, if it is listed; a territory listed with its nation ticks the nation
 * ("With their nation"); one left out ticks nothing.
 */
export function pickedName(hit: CountryShape | null, listed: ReadonlySet<string>): string | null {
  if (!hit) return null;
  if (listed.has(hit.name)) return hit.name;
  return hit.of && listed.has(hit.of) ? hit.of : null;
}

/** The map's view: `k` times as large as the whole, its middle at (`lon`, `lat`). */
export interface MapView { k: number; lon: number; lat: number }
export const WHOLE: MapView = { k: 1, lon: 0, lat: (MAP_NORTH + MAP_SOUTH) / 2 };

/** Pixels a degree, for a map `w` wide at zoom `k`. */
const ppd = (w: number, k: number) => (w / 360) * k;
/** Where a place is drawn on a map `w` by `h`. */
export function toPx(v: MapView, w: number, h: number, lon: number, lat: number): [number, number] {
  const p = ppd(w, v.k);
  return [w / 2 + (lon - v.lon) * p, h / 2 - (lat - v.lat) * p];
}
/** The place under a pixel. */
export function toLonLat(v: MapView, w: number, h: number, x: number, y: number): [number, number] {
  const p = ppd(w, v.k);
  return [v.lon + (x - w / 2) / p, v.lat - (y - h / 2) / p];
}
/** The view kept on the world: never smaller than the whole, never moved past its edges. */
export function keepIn(v: MapView, w: number, h: number): MapView {
  const k = Math.max(1, Math.min(16, v.k)), p = ppd(w, k);
  const halfLon = w / 2 / p, halfLat = h / 2 / p;
  const lon = Math.max(-180 + halfLon, Math.min(180 - halfLon, v.lon));
  const lat = halfLat * 2 >= MAP_NORTH - MAP_SOUTH ? (MAP_NORTH + MAP_SOUTH) / 2 : Math.max(MAP_SOUTH + halfLat, Math.min(MAP_NORTH - halfLat, v.lat));
  return { k, lon, lat };
}
/** Zoomed by `f` about a pixel, which keeps its place. */
export function zoomAt(v: MapView, w: number, h: number, x: number, y: number, f: number): MapView {
  const [lon, lat] = toLonLat(v, w, h, x, y);
  const k = Math.max(1, Math.min(16, v.k * f)), p = ppd(w, k);
  return keepIn({ k, lon: lon - (x - w / 2) / p, lat: lat + (y - h / 2) / p }, w, h);
}
