// Star maps (plane map spaces in light-years).
//
// A star map is a flat plane, but its territories live in the same parcel map as a planet's. The
// plane is the tangent plane of the kernel's sphere at longitude 0, latitude 0, seen through the
// gnomonic projection: there every straight line on the plane is exactly a great-circle arc on the
// sphere, so the kernel's edges are straight lines on the map and nothing in the kernel needs to know
// it is serving a plane. The whole map covers only a few degrees of that sphere, so distances, areas
// and expanding fronts measured on the sphere match the plane to within about a third of a percent
// out to 50 light-years.
import type { MapSpaceRow } from './schema.ts';
import { worldSettings } from './world-settings.ts';

/** Light-years on the plane for a tangent of 1 (a point 45° from the centre of the kernel's sphere). */
export const LY_PER_UNIT = 1000;
/** How far the nearby-stars catalogue reaches (approved decision: about 50 light-years). */
export const STAR_MAP_RADIUS_LY = 50;

const RAD = Math.PI / 180;

/** Plane position (light-years; x to the right, y up) to the kernel's longitude and latitude in degrees. */
export function planeToLonLat(x: number, y: number): [number, number] {
  const X = x / LY_PER_UNIT, Y = y / LY_PER_UNIT;
  return [Math.atan(X) / RAD, Math.atan2(Y, Math.sqrt(1 + X * X)) / RAD];
}

/** The kernel's longitude and latitude (degrees) to the plane position in light-years. */
export function lonLatToPlane(lon: number, lat: number): [number, number] {
  const l = lon * RAD;
  return [Math.tan(l) * LY_PER_UNIT, (Math.tan(lat * RAD) / Math.cos(l)) * LY_PER_UNIT];
}

/** Square light-years for an area on the kernel's sphere (steradians) near the centre of the map. */
export function steradiansToSquareLy(sr: number): number {
  return sr * LY_PER_UNIT * LY_PER_UNIT;
}

/**
 * Where a star at galactic position (x towards the galactic centre, y towards longitude 90°, z north)
 * sits on the map: seen from above the galactic plane with the galactic centre at the top, so galactic
 * longitude runs anticlockwise. The third value is the height above (+) or below (−) the plane.
 */
export function galacticToMap(gx: number, gy: number, gz: number): [number, number, number] {
  return [gy === 0 ? 0 : -gy, gx, gz];
}

export type StarCatalogueId = 'hyg' | 'none';
export interface StarMapSettings {
  /** The real stars shown: the HYG catalogue, or none for a wholly invented neighbourhood. */
  catalogue: StarCatalogueId;
  /** Names beside the stars. */
  names: boolean;
  /** Each star's height above or below the map's plane, written after its name. */
  heights: boolean;
  /** Stars fainter than this absolute magnitude are hidden (null shows every star). */
  faintest: number | null;
  /** Lanes between pairs of stars (catalogue ids, the smaller id first), in the order they were made. */
  lanes: Array<[number, number]>;
  /** Stars picked out by the user (catalogue ids): ringed, always named, and the ones depth can be limited to. */
  featured: number[];
  /**
   * Lanes drawn as arcs that show depth: a lane between stars at the same height is a straight line,
   * and the further apart in height its ends are, the taller its arc. Off: every lane is straight.
   */
  laneArcs: boolean;
  /** The real distance in light-years (in space, not on the map) written on each lane. */
  laneDistances: boolean;
  /** A stalk from each star to its real height above or below the plane, at the map's own scale. */
  stalks: boolean;
  /** Which stars get heights and stalks: all of them, or only the featured ones. */
  depthFor: 'all' | 'featured';
}

export const DEFAULT_STAR_MAP: StarMapSettings = {
  catalogue: 'hyg', names: true, heights: false, faintest: null,
  lanes: [], featured: [], laneArcs: true, laneDistances: true, stalks: false, depthFor: 'all',
};

/** A lane's two stars in stored order (smaller id first). */
export function laneKey(a: number, b: number): [number, number] {
  return a <= b ? [a, b] : [b, a];
}

/**
 * How a lane between two stars is drawn so that it shows depth. `chord` is the distance between the
 * stars on the map and `dz` the difference of their heights, both in light-years. The lane rises to
 * `apex` light-years off the straight line at its middle, chosen so that the arc (a parabola over the
 * chord) is exactly as long as the real distance between the stars. A lane can therefore be read
 * literally at the map's own scale: the longer the line, the further the journey. Stars at the same
 * height get a straight line; two stars at the same spot on the map get a spike half their distance tall.
 */
export function laneArc(chord: number, dz: number): { apex: number; distance: number } {
  const distance = Math.hypot(chord, dz);
  if (Math.abs(dz) < 1e-9) return { apex: 0, distance };
  if (chord < 1e-9) return { apex: distance / 2, distance };
  // Length of a parabola of height h over a chord c; it grows with h, so bisect for the wanted length.
  const length = (h: number) => 0.5 * Math.sqrt(chord * chord + 16 * h * h) + (chord * chord) / (8 * h) * Math.asinh((4 * h) / chord);
  let lo = 0, hi = distance / 2;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (length(mid) < distance) lo = mid; else hi = mid; }
  return { apex: (lo + hi) / 2, distance };
}

/** Whether a star gets its height written and its stalk drawn, by the map's depth setting. */
export function showsDepth(cfg: Pick<StarMapSettings, 'depthFor' | 'featured'>, starId: number): boolean {
  return cfg.depthFor === 'all' || cfg.featured.includes(starId);
}

export function isStarMap(space: Pick<MapSpaceRow, 'kind'> | null | undefined): boolean {
  return !!space && space.kind === 'plane';
}

/** The star settings of a star map (defaults filled in), or null for a planet. */
export function starMapSettings(space: Pick<MapSpaceRow, 'kind' | 'settings'> | null | undefined): StarMapSettings | null {
  if (!space || !isStarMap(space)) return null;
  const s = worldSettings(space).stars ?? {};
  return {
    catalogue: s.catalogue === 'none' ? 'none' : 'hyg',
    names: s.names !== false,
    heights: s.heights === true,
    faintest: typeof s.faintest === 'number' && Number.isFinite(s.faintest) ? s.faintest : null,
    lanes: Array.isArray(s.lanes) ? s.lanes.filter((l): l is [number, number] => Array.isArray(l) && l.length === 2 && Number.isInteger(l[0]) && Number.isInteger(l[1]) && l[0] !== l[1]) : [],
    featured: Array.isArray(s.featured) ? s.featured.filter((n): n is number => Number.isInteger(n)) : [],
    laneArcs: s.laneArcs !== false,
    laneDistances: s.laneDistances !== false,
    stalks: s.stalks === true,
    depthFor: s.depthFor === 'featured' ? 'featured' : 'all',
  };
}
