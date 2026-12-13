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
}

export const DEFAULT_STAR_MAP: StarMapSettings = { catalogue: 'hyg', names: true, heights: false, faintest: null };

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
  };
}
