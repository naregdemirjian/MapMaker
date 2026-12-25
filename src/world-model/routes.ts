// Routes, places and regions of a star map (file format 6).
//
// A route joins stops in order. A stop is a star or a bare place in space, and a route travels between
// its stops in one of three ways: from stop to stop in a line ('hops', as the old lanes did), along a
// free curving path ('free'), or by jumping with nothing between ('jump', a wormhole or a gate). Every
// route has a type (a trade lane, a patrol line, one of the map's own types…), and the type decides
// how it looks unless the route says otherwise. A route can open and close on dates, and can carry a
// traveller who moves along it between two dates.
//
// A place is a marker at a star or in open space (a station, a battle, a fleet, an anomaly, a symbol of
// one's own), a piece of free text, or a ring round a star showing everything within one jump.
// A region is a named area nobody owns (a nebula, a hazard, a rift, a zone), drawn by hand or wrapped
// round chosen stars. Places and regions can appear and vanish on dates too.
//
// None of these are part of the history of borders: they are rows of their own, each with its dates.
import type { World } from './world.ts';
import type { StarRouteRow, StarPlaceRow, StarRegionRow } from './schema.ts';
import { compare, fromStore, toStore, diffMs, MS_PER_DAY, type Instant } from '../core-time/index.ts';
import { starDistance, type Star } from './stars.ts';

export const DAYS_PER_YEAR = 365.25;

// ---------------------------------------------------------------- kinds

export type RoutePath = 'hops' | 'free' | 'jump';
export const ROUTE_PATHS: Array<[RoutePath, string, string]> = [
  ['hops', 'From stop to stop', 'A line from each stop to the next (between stars it can arc to show depth)'],
  ['free', 'A free path', 'A smooth curve through the stops, wherever they are'],
  ['jump', 'Jumps', 'From stop to stop with nothing between, like a wormhole or a gate'],
];

export interface RouteType {
  id: string; name: string; builtin: boolean;
  /** How a new route of this type travels, and whether it starts with a traveller. */
  path: RoutePath; travel: boolean;
}

/** The route types every star map has. A map can add its own (kept in its settings). */
export const BUILTIN_ROUTE_TYPES: RouteType[] = [
  { id: 'lane', name: 'Lane', builtin: true, path: 'hops', travel: false },
  { id: 'trade', name: 'Trade lane', builtin: true, path: 'hops', travel: false },
  { id: 'jump', name: 'Jump route', builtin: true, path: 'jump', travel: false },
  { id: 'patrol', name: 'Patrol line', builtin: true, path: 'hops', travel: false },
  { id: 'frontier', name: 'Frontier road', builtin: true, path: 'hops', travel: false },
  { id: 'journey', name: 'Journey', builtin: true, path: 'free', travel: true },
];
export const BUILTIN_ROUTE_TYPE_IDS = new Set(BUILTIN_ROUTE_TYPES.map((t) => t.id));

export type PlaceKind = 'station' | 'battle' | 'fleet' | 'anomaly' | 'marker' | 'text' | 'range';
export const PLACE_KINDS: Array<[PlaceKind, string]> = [
  ['station', 'Station'], ['battle', 'Battle'], ['fleet', 'Fleet'], ['anomaly', 'Anomaly'], ['marker', 'Marker'], ['text', 'Text'], ['range', 'Range ring'],
];
export const PLACE_KIND_IDS = new Set(PLACE_KINDS.map((k) => k[0]));
/** The symbols a marker can have. */
export const PLACE_SYMBOLS: Array<[string, string]> = [
  ['dot', 'Dot'], ['ring', 'Ring'], ['diamond', 'Diamond'], ['square', 'Square'], ['triangle', 'Triangle'], ['star', 'Star'], ['cross', 'Cross'], ['flag', 'Flag'],
];

export type RegionKind = 'nebula' | 'dust' | 'hazard' | 'rift' | 'zone';
export const REGION_KINDS: Array<[RegionKind, string, string]> = [
  ['nebula', 'Nebula', 'A soft cloud of colour with no hard edge'],
  // (D6020) Dust placed by hand: in Deep space real dust, bright only where stars light it; in every other look a dull soft cloud.
  ['dust', 'Dust cloud', 'A dull cloud of dust with no hard edge: in Deep space, bright only where stars light it'],
  ['hazard', 'Hazard', 'Striped, with a broken edge: somewhere to keep away from'],
  ['rift', 'Rift', 'A dark void with a ragged edge'],
  ['zone', 'Zone', 'A tinted area with a plain outline'],
];
export const REGION_KIND_IDS = new Set(REGION_KINDS.map((k) => k[0]));

// ---------------------------------------------------------------- decoded forms

export type RouteStop = { star: string } | { x: number; y: number };
export interface Traveller { who: string; from: Instant; to: Instant }

export interface Route {
  id: string; name: string; type: string; path: RoutePath; stops: RouteStop[];
  opens: Instant | null; closes: Instant | null; travel: Traveller | null;
  /** Light-years a year, for travel times (0: not given). */
  speed: number; notes: string; visible: boolean; order: number;
}

export interface Place {
  id: string; name: string; kind: PlaceKind;
  /** The star it sits at ('' for a place in open space, which then sits at x, y). */
  starId: string; x: number; y: number;
  /** A marker's symbol; the words of a text; its size (1 normal), its turn in degrees and its bend (−1 to 1); a range ring's radius in light-years. */
  symbol: string; text: string; size: number; angle: number; bend: number; radius: number;
  opens: Instant | null; closes: Instant | null; notes: string; visible: boolean; order: number;
}

export interface Region {
  id: string; name: string; kind: RegionKind;
  /** Drawn by hand (points in light-years), or wrapped round stars with a margin in light-years. */
  points: Array<[number, number]> | null; stars: string[] | null; margin: number;
  opens: Instant | null; closes: Instant | null; notes: string; visible: boolean; order: number;
}

function parse<T>(text: string, fallback: T): T {
  try { const v = JSON.parse(text) as T | null; return v ?? fallback; } catch { return fallback; }
}
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** A stored date ([day, ms]) as an instant, or null when there is none. */
export function storedDate(text: string): Instant | null {
  const v = parse<unknown>(text, null);
  return Array.isArray(v) && v.length === 2 && finite(v[0]) && finite(v[1]) ? fromStore(v[0], v[1]) : null;
}
/** An instant (or none) as it is stored. */
export function dateText(t: Instant | null): string {
  return t ? JSON.stringify(toStore(t)) : 'null';
}

export function decodeStops(text: string): RouteStop[] {
  const raw = parse<unknown>(text, []);
  if (!Array.isArray(raw)) return [];
  const out: RouteStop[] = [];
  for (const s of raw) {
    if (!s || typeof s !== 'object') continue;
    const o = s as Record<string, unknown>;
    if (typeof o.star === 'string' && o.star) out.push({ star: o.star });
    else if (finite(o.x) && finite(o.y)) out.push({ x: o.x, y: o.y });
  }
  return out;
}

export function decodeRoute(r: StarRouteRow): Route {
  const t = parse<Record<string, unknown> | null>(r.travel, null);
  let travel: Traveller | null = null;
  if (t && typeof t === 'object') {
    const from = storedDate(JSON.stringify(t.from ?? null)), to = storedDate(JSON.stringify(t.to ?? null));
    if (from && to && compare(from, to) < 0) travel = { who: typeof t.who === 'string' ? t.who : '', from, to };
  }
  const path: RoutePath = r.path === 'free' || r.path === 'jump' ? r.path : 'hops';
  return {
    id: r.id, name: r.name, type: r.type || 'lane', path, stops: decodeStops(r.stops),
    opens: storedDate(r.opens), closes: storedDate(r.closes), travel,
    speed: finite(r.speed) && r.speed > 0 ? r.speed : 0, notes: r.notes, visible: r.visible !== 0, order: r.created_seq,
  };
}

export function decodePlace(r: StarPlaceRow): Place {
  const d = parse<Record<string, unknown>>(r.data, {});
  const kind = (PLACE_KIND_IDS.has(r.kind as PlaceKind) ? r.kind : 'marker') as PlaceKind;
  return {
    id: r.id, name: r.name, kind, starId: r.star_id, x: finite(r.x) ? r.x : 0, y: finite(r.y) ? r.y : 0,
    symbol: typeof d.symbol === 'string' && PLACE_SYMBOLS.some((s) => s[0] === d.symbol) ? d.symbol : 'diamond',
    text: typeof d.text === 'string' ? d.text : '',
    size: finite(d.size) ? Math.max(0.3, Math.min(6, d.size)) : 1,
    angle: finite(d.angle) ? d.angle : 0,
    bend: finite(d.bend) ? Math.max(-1, Math.min(1, d.bend)) : 0,
    radius: finite(d.radius) && d.radius > 0 ? d.radius : 5,
    opens: storedDate(r.opens), closes: storedDate(r.closes), notes: r.notes, visible: r.visible !== 0, order: r.created_seq,
  };
}

export function decodeRegion(r: StarRegionRow): Region {
  const s = parse<Record<string, unknown>>(r.shape, {});
  const kind = (REGION_KIND_IDS.has(r.kind as RegionKind) ? r.kind : 'zone') as RegionKind;
  let points: Array<[number, number]> | null = null, stars: string[] | null = null;
  if (Array.isArray(s.points)) points = s.points.filter((p): p is [number, number] => Array.isArray(p) && p.length === 2 && finite(p[0]) && finite(p[1]));
  else if (Array.isArray(s.stars)) stars = s.stars.filter((id): id is string => typeof id === 'string' && !!id);
  return {
    id: r.id, name: r.name, kind, points, stars, margin: finite(s.margin) && s.margin > 0 ? s.margin : 2.5,
    opens: storedDate(r.opens), closes: storedDate(r.closes), notes: r.notes, visible: r.visible !== 0, order: r.created_seq,
  };
}

// ---------------------------------------------------------------- a map's routes, places and regions

export interface RouteScene {
  routes: Route[]; routeById: Map<string, Route>;
  places: Place[]; placeById: Map<string, Place>;
  regions: Region[]; regionById: Map<string, Region>;
}

export const EMPTY_ROUTES: RouteScene = { routes: [], routeById: new Map(), places: [], placeById: new Map(), regions: [], regionById: new Map() };

const cache = new WeakMap<World, { revision: number; scenes: Map<string, RouteScene> }>();

/** Every route, place and region of a star map, in the order they were made (kept until the world changes). */
export function routeScene(world: World, spaceId: string): RouteScene {
  let c = cache.get(world);
  if (!c || c.revision !== world.revision) cache.set(world, (c = { revision: world.revision, scenes: new Map() }));
  let scene = c.scenes.get(spaceId);
  if (scene) return scene;
  const mine = <T extends { space_id: string; created_seq: number; id: string }>(rows: T[]): T[] => rows.filter((r) => r.space_id === spaceId).sort((a, b) => a.created_seq - b.created_seq || (a.id < b.id ? -1 : 1));
  const routes = mine(world.all('star_route')).map(decodeRoute);
  const places = mine(world.all('star_place')).map(decodePlace);
  const regions = mine(world.all('star_region')).map(decodeRegion);
  scene = { routes, routeById: new Map(routes.map((r) => [r.id, r])), places, placeById: new Map(places.map((p) => [p.id, p])), regions, regionById: new Map(regions.map((r) => [r.id, r])) };
  c.scenes.set(spaceId, scene);
  return scene;
}

/** Whether something with dates is there at a moment: from its opening (always, if none) until its closing (for ever, if none). */
export function openAt(item: { opens: Instant | null; closes: Instant | null }, t: Instant): boolean {
  if (item.opens && compare(t, item.opens) < 0) return false;
  if (item.closes && compare(t, item.closes) >= 0) return false;
  return true;
}

// ---------------------------------------------------------------- geometry

export interface StopPoint { x: number; y: number; height: number; star: Star | null }

/** Where a route's stops are (a stop at a star that no longer exists, or is not given, is left out). */
export function stopPoints(route: Pick<Route, 'stops'>, byId: Map<string, Star>): StopPoint[] {
  const out: StopPoint[] = [];
  for (const s of route.stops) {
    if ('star' in s) { const st = byId.get(s.star); if (st) out.push({ x: st.x, y: st.y, height: st.height, star: st }); }
    else out.push({ x: s.x, y: s.y, height: 0, star: null });
  }
  return out;
}

/** The real distance of each leg of a route (in space, height counted), in light-years. */
export function legDistances(points: StopPoint[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < points.length; i++) out.push(starDistance(points[i - 1], points[i]));
  return out;
}

/** The real length of a route in light-years: the sum of its legs (a jump route still spans the distance it skips). */
export function routeLength(points: StopPoint[]): number {
  return legDistances(points).reduce((a, b) => a + b, 0);
}

/** How long a route takes at its speed, in years (null when it has no speed; 0 for a jump route, which takes no time). */
export function travelYears(route: Pick<Route, 'path' | 'speed' | 'travel'>, length: number): number | null {
  if (route.path === 'jump') return 0;
  if (route.speed > 0) return length / route.speed;
  if (route.travel) return diffMs(route.travel.from, route.travel.to) / MS_PER_DAY / DAYS_PER_YEAR;
  return null;
}

/** A length of time in years, in words ("3 years 2 months", "11 days"). */
export function yearsText(years: number): string {
  if (years <= 0) return 'at once';
  const days = years * DAYS_PER_YEAR;
  if (days < 1) return `${Math.max(1, Math.round(days * 24))} h`;
  if (days < 60) return `${Math.round(days)} d`;
  if (years < 2) return `${Math.round(years * 12)} mo`;
  const whole = Math.floor(years), months = Math.round((years - whole) * 12);
  return months && whole < 20 ? `${whole} y ${months} mo` : `${Math.round(years)} y`;
}

/**
 * How far a route's traveller has come at a moment, from 0 (setting off) to 1 (arrived). Null when
 * the route has no traveller; below 0 before it sets off and above 1 after it arrives.
 */
export function travelFraction(route: Pick<Route, 'travel'>, t: Instant): number | null {
  if (!route.travel) return null;
  const whole = diffMs(route.travel.from, route.travel.to);
  return whole > 0 ? diffMs(route.travel.from, t) / whole : 1;
}

/** Where a place is on the map (light-years), with its height (0 in open space); null when its star no longer exists. */
export function placePoint(place: Pick<Place, 'starId' | 'x' | 'y'>, byId: Map<string, Star>): StopPoint | null {
  if (!place.starId) return { x: place.x, y: place.y, height: 0, star: null };
  const s = byId.get(place.starId);
  return s ? { x: s.x, y: s.y, height: s.height, star: s } : null;
}

/** The stars really within a range ring (in space, not on the map), nearest first, the centre left out. */
export function withinRange(centre: Pick<Star, 'x' | 'y' | 'height'>, radius: number, stars: Star[], except = ''): Star[] {
  return stars.filter((s) => s.id !== except && starDistance(centre, s) <= radius + 1e-9).sort((a, b) => starDistance(centre, a) - starDistance(centre, b));
}

/** The smallest convex outline round some points (anticlockwise, no point repeated). */
export function convexHull(points: Array<[number, number]>): Array<[number, number]> {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [], upper: Array<[number, number]> = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/**
 * A region's outline on the map in light-years. Drawn by hand: its points. Wrapped round stars: the
 * smallest convex outline that keeps `margin` light-years clear round every one of them (a circle
 * round a single star). Empty when nothing is left to wrap.
 */
export function regionOutline(region: Pick<Region, 'points' | 'stars' | 'margin'>, byId: Map<string, Star>): Array<[number, number]> {
  if (region.points) return region.points.length >= 3 ? region.points : [];
  const around: Array<[number, number]> = [];
  const n = 24;
  for (const id of region.stars ?? []) {
    const s = byId.get(id);
    if (!s) continue;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; around.push([s.x + Math.cos(a) * region.margin, s.y + Math.sin(a) * region.margin]); }
  }
  return around.length ? convexHull(around) : [];
}

/** Whether a point lies inside an outline (even-odd rule). */
export function insideOutline(x: number, y: number, ring: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The area of an outline in square light-years. */
export function outlineArea(ring: Array<[number, number]>): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return Math.abs(a) / 2;
}

/** The middle of an outline's area (for its name). */
export function outlineCentre(ring: Array<[number, number]>): [number, number] {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    a += f; cx += (ring[j][0] + ring[i][0]) * f; cy += (ring[j][1] + ring[i][1]) * f;
  }
  if (Math.abs(a) < 1e-12) {
    const n = Math.max(1, ring.length);
    return [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

/** How far a point is from a route on the map (light-years), measured to the straight lines between its stops. */
export function distanceToRoute(x: number, y: number, points: StopPoint[]): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
    const t = L > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L)) : 0;
    best = Math.min(best, Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)));
  }
  if (points.length === 1) best = Math.hypot(x - points[0].x, y - points[0].y);
  return best;
}

// ---------------------------------------------------------------- networks

export type NetworkHow = { kind: 'within'; distance: number } | { kind: 'web' } | { kind: 'nearest'; count: number };

/**
 * The pairs of stars a network joins, each with its real distance:
 * 'within' every pair less than `distance` light-years apart (in space); 'web' the shortest web that
 * joins them all (a minimum spanning tree by real distance); 'nearest' each star to its `count`
 * nearest neighbours. Pairs are given once, nearest first.
 */
export function networkPairs(stars: Star[], how: NetworkHow): Array<{ a: Star; b: Star; distance: number }> {
  const out: Array<{ a: Star; b: Star; distance: number }> = [];
  const n = stars.length;
  if (n < 2) return out;
  if (how.kind === 'within') {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const d = starDistance(stars[i], stars[j]);
      if (d <= how.distance + 1e-9) out.push({ a: stars[i], b: stars[j], distance: d });
    }
  } else if (how.kind === 'nearest') {
    const seen = new Set<string>();
    for (let i = 0; i < n; i++) {
      const near = stars.map((s, j) => ({ j, d: j === i ? Infinity : starDistance(stars[i], s) })).sort((p, q) => p.d - q.d).slice(0, Math.max(1, how.count));
      for (const { j, d } of near) {
        if (!Number.isFinite(d)) continue;
        const key = i < j ? `${i}|${j}` : `${j}|${i}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ a: stars[Math.min(i, j)], b: stars[Math.max(i, j)], distance: d });
      }
    }
  } else {
    // Prim's method: grow the web from the first star, always adding the nearest star not yet joined.
    const joined = new Array<boolean>(n).fill(false);
    const best = new Array<number>(n).fill(Infinity), from = new Array<number>(n).fill(-1);
    best[0] = 0;
    for (let k = 0; k < n; k++) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!joined[i] && (u < 0 || best[i] < best[u])) u = i;
      joined[u] = true;
      if (from[u] >= 0) out.push({ a: stars[from[u]], b: stars[u], distance: best[u] });
      for (let v = 0; v < n; v++) {
        if (joined[v]) continue;
        const d = starDistance(stars[u], stars[v]);
        if (d < best[v]) { best[v] = d; from[v] = u; }
      }
    }
  }
  return out.sort((p, q) => p.distance - q.distance);
}

/** The key of a pair of stars, whichever way round they are given. */
export function pairOf(a: string, b: string): string {
  return a <= b ? `${a}|${b}` : `${b}|${a}`;
}

/** Every pair of stars that follow one another on a route of a map (used to travel "along routes"). */
export function routeLinks(routes: Route[], t: Instant | null = null): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const seen = new Set<string>();
  for (const r of routes) {
    if (t && !openAt(r, t)) continue;
    const ids = r.stops.map((s) => ('star' in s ? s.star : null));
    for (let i = 1; i < ids.length; i++) {
      const a = ids[i - 1], b = ids[i];
      if (!a || !b || a === b) continue;
      const k = pairOf(a, b);
      if (!seen.has(k)) { seen.add(k); out.push([a, b]); }
    }
  }
  return out;
}

// ---------------------------------------------------------------- route types of a map

/** The route types a map offers: the built-in ones, then its own (as kept in its settings). */
export function routeTypesOf(own: Array<{ id: string; name: string }>): RouteType[] {
  return [...BUILTIN_ROUTE_TYPES, ...own.map((t) => ({ id: t.id, name: t.name, builtin: false, path: 'hops' as RoutePath, travel: false }))];
}

export function routeTypeName(types: RouteType[], id: string): string {
  return types.find((t) => t.id === id)?.name ?? 'Route';
}

/** A route's name as it is listed: its own, or what it joins ("Sol – Vega"). */
export function routeTitle(route: Pick<Route, 'name' | 'stops'>, byId: Map<string, Star>): string {
  if (route.name.trim()) return route.name.trim();
  const ends = [route.stops[0], route.stops[route.stops.length - 1]].filter(Boolean).map((s) => ('star' in s! ? byId.get(s!.star)?.name ?? '?' : 'open space'));
  return ends.length === 2 ? `${ends[0]} – ${ends[1]}` : ends[0] ?? 'Route';
}
