// (D643, FLAT_MAPS_LATER_PLAN 4a) Maps inside maps: where a linked flat map sits on the wider map, and how it is turned.
// The link (D441, D450) says what the flat map is there (a city, a country, an area, a place of its own); this adds a
// place and a turn, kept in the link as `at`: on a planet map its middle in degrees, on a wider flat map in that map's
// plan metres. A link without `at` (every link made before) sits at its city, or at its area's middle, unturned, and
// follows that place; a country or a place of its own has no spot until the user places it. Plan metres of the flat
// map go onto a planet by the gnomonic projection about its middle (as a flat map's own hidden sphere does, D381), so
// the frame drawn there, the locator on the sheet and the real coordinates of GIS exports all agree.
import type { World } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import type { Engine } from '../temporal-engine/engine.ts';
import type { Instant } from '../core-time/index.ts';
import type { MapLink } from '../world-model/world-settings.ts';
import { linkOf, mapSort, mapsOn, writeLink } from './links.ts';
import { flatOf, frameOf, planOf, lonLatOfPlan, radiusOf } from './flat.ts';
import { run, type CommandResult } from './commands.ts';

const RAD = Math.PI / 180;
/** The Earth's mean radius, metres: a planet map without one of its own. */
export const EARTH_RADIUS_M = 6_371_008.8;

/** Where a flat map sits on the wider map: its middle (degrees on a planet, plan metres on a flat map) and its turn. */
export type MapAt = { lon: number; lat: number; turn: number } | { x: number; y: number; turn: number };

/** A linked flat map placed on the wider map. */
export interface Placed {
  /** The wider map. */
  on: MapSpaceRow;
  /** Whether the wider map is a flat map (`c` in its plan metres) rather than a planet map (`c` in degrees). */
  flatOn: boolean;
  /** The middle: [lon, lat] on a planet map, [x, y] on a flat map. (D8064: where the flat map's plan has its 0, 0: its middle as it was made.) */
  c: [number, number];
  /** Degrees clockwise: where the flat map's north points on the wider map. */
  turn: number;
  /** The flat map's size, metres. */
  w: number; h: number;
  /** (D8064) The middle of its frame in its own plan metres, where its size was changed (absent: 0, 0). */
  at?: [number, number];
  /** The planet's radius (metres), or the wider flat map's hidden sphere's. */
  R: number;
  /** Whether the user placed it (kept in the link); else it stands at its city or area. */
  kept: boolean;
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const wrapLon = (l: number) => (l >= -180 && l <= 180 ? l : ((l % 360) + 540) % 360 - 180);
const wrapTurn = (t: number) => { if (t > -180 && t <= 180) return t; const v = ((t % 360) + 540) % 360 - 180; return Math.abs(v) < 1e-9 ? 0 : v; };

/** The kept place of a link, cleaned (null: none, or not of the wider map's sort). */
export function atOf(link: MapLink | null | undefined, flatOn: boolean): MapAt | null {
  const a = (link as { at?: unknown } | null | undefined)?.at as Record<string, unknown> | undefined;
  if (!a || typeof a !== 'object') return null;
  const turn = num(a.turn) ? wrapTurn(a.turn) : 0;
  if (flatOn) return num(a.x) && num(a.y) ? { x: a.x, y: a.y, turn } : null;
  return num(a.lon) && num(a.lat) && Math.abs(a.lat) <= 90 ? { lon: wrapLon(a.lon), lat: a.lat, turn } : null;
}

/** Whether a map can be placed on its wider map: a flat map linked on a planet map or another flat map. */
export function canPlace(world: World, sp: MapSpaceRow | null | undefined): boolean {
  const l = sp ? linkOf(world, sp) : null;
  if (!sp || !l || !flatOf(sp)) return false;
  const sort = mapSort(l.on);
  return sort === 'planet' || (sort === 'flat' && !!flatOf(l.on));
}

/**
 * The spot a link stands at when the user has not placed it: its city where the city is at `t`, or its area's middle;
 * degrees on the wider map's sphere (a flat map's hidden one). Null: none (a country, a place of its own, a city not
 * placed on that map).
 */
export function thingSpot(world: World, engine: Engine | null, link: MapLink, onId: string, t: Instant | null): [number, number] | null {
  if (!engine || !t) return null;
  if (link.kind === 'city' && link.entity) {
    const c = engine.charactersAt(onId, t).find((x) => x.entity === link.entity);
    return c ? [c.lon, c.lat] : null;
  }
  if (link.kind === 'area' && link.feature) {
    const f = world.get('feature', link.feature);
    const at = f ? engine.featuresAt(f.layer_id, t).find((x) => x.feature === f.id) : undefined;
    if (!at) return null;
    // (The middle of its outline's corners: an area is drawn round a place.)
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const p of at.parts) for (let i = 0; i + 1 < p.length; i += 2) {
      const lo = p[i] * RAD, la = p[i + 1] * RAD;
      sx += Math.cos(la) * Math.cos(lo); sy += Math.cos(la) * Math.sin(lo); sz += Math.sin(la); n++;
    }
    if (!n) return null;
    return [Math.atan2(sy, sx) / RAD, Math.atan2(sz, Math.hypot(sx, sy)) / RAD];
  }
  return null;
}

/**
 * Where a linked flat map sits on its wider map (null: it is not linked on a planet or a flat map, or it has no spot
 * yet). `spot` stands in for the engine when known already (the place in degrees on the wider map's sphere).
 */
export function placeOf(world: World, sp: MapSpaceRow | null | undefined, engine: Engine | null = null, t: Instant | null = null, spot?: [number, number] | null): Placed | null {
  if (!sp || !canPlace(world, sp)) return null;
  const l = linkOf(world, sp)!, f = flatOf(sp)!, flatOn = mapSort(l.on) === 'flat';
  const R = flatOn ? radiusOf(l.on) : l.on.radius_m && l.on.radius_m > 0 ? l.on.radius_m : EARTH_RADIUS_M;
  const base = { on: l.on, flatOn, w: f.width, h: f.height, ...(f.at ? { at: f.at } : {}), R };
  const at = atOf(l.link, flatOn);
  if (at) return { ...base, c: 'x' in at ? [at.x, at.y] : [at.lon, at.lat], turn: at.turn, kept: true };
  const ll = spot !== undefined ? spot : thingSpot(world, engine, l.link, l.on.id, t);
  if (!ll) return null;
  return { ...base, c: flatOn ? planOf(ll[0], ll[1], R) : [ll[0], ll[1]], turn: 0, kept: false };
}

/** The flat map's plan metres turned by `turn` (degrees clockwise): metres east and north on the wider map. */
export function turned(x: number, y: number, turn: number): [number, number] {
  const t = turn * RAD, c = Math.cos(t), s = Math.sin(t);
  return [x * c + y * s, -x * s + y * c];
}
/** Back: metres east and north on the wider map to the flat map's own. */
export function unturned(e: number, n: number, turn: number): [number, number] {
  const t = turn * RAD, c = Math.cos(t), s = Math.sin(t);
  return [e * c - n * s, e * s + n * c];
}

/** Metres east and north of a middle (lon0, lat0) on a sphere of radius R to degrees (the gnomonic projection's inverse). */
export function gnomonicInverse(e: number, n: number, lon0: number, lat0: number, R: number): [number, number] {
  const x = e / R, y = n / R, rho = Math.hypot(x, y);
  if (rho < 1e-15) return [lon0, lat0];
  const c = Math.atan(rho), sc = Math.sin(c), cc = Math.cos(c), p0 = lat0 * RAD, sp0 = Math.sin(p0), cp0 = Math.cos(p0);
  const lat = Math.asin(Math.max(-1, Math.min(1, cc * sp0 + (y * sc * cp0) / rho)));
  const lon = lon0 * RAD + Math.atan2(x * sc, rho * cp0 * cc - y * sp0 * sc);
  return [wrapLon(lon / RAD), lat / RAD];
}
/** Degrees to metres east and north of a middle (the gnomonic projection). Null: on the far half of the sphere. */
export function gnomonic(lon: number, lat: number, lon0: number, lat0: number, R: number): [number, number] | null {
  const p = lat * RAD, p0 = lat0 * RAD, dl = (lon - lon0) * RAD;
  const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(dl);
  if (cosc <= 1e-9) return null;
  return [(R * Math.cos(p) * Math.sin(dl)) / cosc, (R * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(dl))) / cosc];
}

/** A point of the flat map (its plan metres) on the wider map: degrees on a planet map, plan metres on a flat map. */
export function toWider(p: Pick<Placed, 'flatOn' | 'c' | 'turn' | 'R'>, x: number, y: number): [number, number] {
  const [e, n] = turned(x, y, p.turn);
  return p.flatOn ? [p.c[0] + e, p.c[1] + n] : gnomonicInverse(e, n, p.c[0], p.c[1], p.R);
}
/** A point of the wider map (degrees, or its plan metres) in the flat map's plan metres. Null: far round the planet. */
export function fromWider(p: Pick<Placed, 'flatOn' | 'c' | 'turn' | 'R'>, a: number, b: number): [number, number] | null {
  const en = p.flatOn ? [a - p.c[0], b - p.c[1]] as [number, number] : gnomonic(a, b, p.c[0], p.c[1], p.R);
  return en ? unturned(en[0], en[1], p.turn) : null;
}

/** The flat map's outline on the wider map, `per` points a side (corners first: top left, clockwise), wider coordinates. */
export function frameRing(p: Placed, per = 12): Array<[number, number]> {
  const [w, s, e, n] = frameOf({ width: p.w, height: p.h, at: p.at }), corners: Array<[number, number]> = [[w, n], [e, n], [e, s], [w, s]], out: Array<[number, number]> = [];
  for (let k = 0; k < 4; k++) {
    const a = corners[k], b = corners[(k + 1) % 4];
    for (let i = 0; i < per; i++) { const f = i / per; out.push(toWider(p, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)); }
  }
  return out;
}

/** (D8064) A placed map turned to so many degrees about the middle of its frame (its plan's 0, 0 swings round it where the size was changed). */
export function turnedAbout(p: Placed, turn: number): Placed {
  if (!p.at) return { ...p, turn };
  const mid = toWider(p, p.at[0], p.at[1]);
  return { ...p, turn, c: toWider({ ...p, c: mid, turn }, -p.at[0], -p.at[1]) };
}

/** The kept place of a placed map, as written in its link. */
export function atFor(p: Pick<Placed, 'flatOn' | 'c' | 'turn'>): MapAt {
  const turn = Math.round(wrapTurn(p.turn) * 100) / 100;
  return p.flatOn ? { x: Math.round(p.c[0] * 100) / 100, y: Math.round(p.c[1] * 100) / 100, turn } : { lon: Math.round(p.c[0] * 1e7) / 1e7, lat: Math.round(Math.max(-89.9, Math.min(89.9, p.c[1])) * 1e7) / 1e7, turn };
}

/** The bearing (degrees clockwise from north) from a planet's point a to b. */
export function bearing(a: readonly [number, number], b: readonly [number, number]): number {
  const p1 = a[1] * RAD, p2 = b[1] * RAD, dl = (b[0] - a[0]) * RAD;
  return Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / RAD;
}

/**
 * Place a linked flat map on its wider map (or, with null, put it back at its city or area): one undo step. The link
 * itself (what the map is there) stays as it was.
 */
export function placeMap(world: World, spaceId: string, at: MapAt | null, label?: string): CommandResult<true> {
  const sp = world.get('map_space', spaceId);
  if (!sp) throw new Error('That map no longer exists.');
  const l = linkOf(world, sp);
  if (!l || !canPlace(world, sp)) throw new Error(`“${sp.name}” is not linked on a planet map or a flat map.`);
  const flatOn = mapSort(l.on) === 'flat';
  const clean = at ? atOf({ ...l.link, at } as MapLink, flatOn) : null;
  if (at && !clean) throw new Error('That is not a place on that map.');
  const { at: _old, ...rest } = l.link as MapLink & { at?: unknown };
  void _old;
  const link: MapLink = clean ? { ...rest, at: clean } : rest;
  return run(world, label ?? (clean ? `Place "${sp.name}" on "${l.on.name}"` : `Put "${sp.name}" back at its place on "${l.on.name}"`), (tx) => { writeLink(tx, sp.id, l.on.id, link); return true as const; });
}

/** The flat maps placed on a map (those with a spot there), each with its place. */
export function placedOn(world: World, spaceId: string, engine: Engine | null, t: Instant | null): Array<{ space: MapSpaceRow; place: Placed }> {
  const out: Array<{ space: MapSpaceRow; place: Placed }> = [];
  for (const sp of mapsOn(world, spaceId)) { const p = placeOf(world, sp, engine, t); if (p) out.push({ space: sp, place: p }); }
  return out;
}

/**
 * Real coordinates for a flat map (D643): its plan metres as degrees on the planet map it sits on, through any flat maps
 * between (a quarter on a city on the Earth). Null: no planet map at the top of its placed links.
 */
export function realPlace(world: World, sp: MapSpaceRow | null | undefined, engine: Engine | null = null, t: Instant | null = null): { planet: MapSpaceRow; toLonLat: (x: number, y: number) => [number, number]; centre: [number, number]; turn: number } | null {
  const steps: Placed[] = [];
  let at = sp;
  for (let n = 0; at && n < 12; n++) {
    const p = placeOf(world, at, engine, t);
    if (!p) return null;
    steps.push(p);
    if (!p.flatOn) {
      const toLonLat = (x: number, y: number): [number, number] => { let q: [number, number] = [x, y]; for (const s of steps) q = toWider(s, q[0], q[1]); return q; };
      // (The turn on the planet: of the flat map's north, through each step.)
      const turn = wrapTurn(steps.reduce((s, x) => s + x.turn, 0));
      return { planet: p.on, toLonLat, centre: toLonLat(0, 0), turn };
    }
    at = p.on;
  }
  return null;
}

/** A place in degrees in words: "48.8566° N, 2.3522° E". */
export function lonLatText(lon: number, lat: number, digits = 4): string {
  return `${Math.abs(lat).toFixed(digits)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(digits)}° ${lon < 0 ? 'W' : 'E'}`;
}

/** (For the hidden sphere of a wider flat map) its plan metres to the degrees its view is drawn in. */
export const planToLonLat = (x: number, y: number, R: number) => lonLatOfPlan(x, y, R);
