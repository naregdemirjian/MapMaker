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
import { DEFAULT_FRAME, frameFrom, type StarMapFrame } from './star-frame.ts';

/** Light-years on the plane for a tangent of 1 (a point 45° from the centre of the kernel's sphere). */
export const LY_PER_UNIT = 1000;
/** How far a new star map reaches from its centre unless told otherwise, in light-years. */
export const STAR_MAP_RADIUS_LY = 50;
/** The smallest and largest a star map can be (its radius in light-years). */
export const STAR_MAP_MIN_RADIUS_LY = 5;
export const STAR_MAP_MAX_RADIUS_LY = 200;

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

export interface StarMapSettings {
  /** How far the map reaches from its centre, in light-years (its grid ends there). */
  radiusLy: number;
  /** The rings and spokes that give the map its scale. */
  grid: boolean;
  /** Names beside the stars. */
  names: boolean;
  /** Each star's height above or below the map's plane, written after its name. */
  heights: boolean;
  /** Stars fainter than this absolute magnitude are hidden (null shows every star). */
  faintest: number | null;
  /** The map's title and the line under it, for its title block (see the look's "Legend and titles"). */
  title: string;
  subtitle: string;
  /** Route types of the map's own, beside the built-in ones (see routes.ts). */
  routeTypes: Array<{ id: string; name: string }>;
  /** A stalk from each star to its real height above or below the plane, at the map's own scale. */
  stalks: boolean;
  /**
   * Which stars get heights and stalks: 'all' of them, 'ranked' (major stars and capitals),
   * 'capitals', 'named' (stars with a name of their own), or only the stars of one group (its id).
   */
  depthFor: string;
  /**
   * The map's layer: the slice of space within `slabReach` light-years above and below the height
   * `slabHeight` (0 is the map itself). `slab` shows only the stars in it ('hide' leaves the others
   * out, 'faint' dims them); `slice` makes the borders count only the stars in it.
   */
  slab: 'off' | 'hide' | 'faint';
  slabHeight: number;
  slabReach: number;
  slice: boolean;
  /** Where the map sits in space: its centre and its directions in galactic coordinates (see star-frame.ts). */
  frame: StarMapFrame;
}

/** The choices of `depthFor` that are not a group. */
export const DEPTH_FOR: Array<[string, string]> = [['all', 'All stars'], ['ranked', 'Major stars and capitals'], ['capitals', 'Capitals only'], ['named', 'Stars with a name of their own']];
/** How thin and how thick the map's layer can be (its reach above and below, in light-years), and how far up or down it can sit. */
export const SLAB_MIN_REACH = 0.5;
export const SLAB_MAX_REACH = 200;
export const SLAB_MAX_HEIGHT = 200;

export const DEFAULT_STAR_MAP: StarMapSettings = {
  radiusLy: STAR_MAP_RADIUS_LY, grid: true, names: true, heights: false, faintest: null,
  title: '', subtitle: '', routeTypes: [], stalks: false, depthFor: 'all',
  slab: 'off', slabHeight: 0, slabReach: 10, slice: false, frame: DEFAULT_FRAME,
};

/** A lane's two stars in stored order (smaller id first). Lanes were kept this way until file format 6 made them routes. */
export function laneKey(a: string, b: string): [string, string] {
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

/**
 * A star map: a plane measured in light-years. Flat maps (D380) are planes too, measured in metres (`unit` null), so
 * the kind alone does not say which (D482).
 */
export function isStarMap(space: { kind: string; unit: string | null } | null | undefined): boolean {
  return !!space && space.kind === 'plane' && space.unit === 'ly';
}

/** A flat map (D380): a plane that is not a star map. Use this, not the kind alone, for what flat maps have (D482). */
export function isFlatMap(space: { kind: string; unit: string | null } | null | undefined): boolean {
  return !!space && space.kind === 'plane' && space.unit !== 'ly';
}

export function clampStarMapRadius(r: unknown): number {
  const n = typeof r === 'number' && Number.isFinite(r) ? r : STAR_MAP_RADIUS_LY;
  return Math.max(STAR_MAP_MIN_RADIUS_LY, Math.min(STAR_MAP_MAX_RADIUS_LY, n));
}

/** The star settings of a star map (defaults filled in, damage ignored), or null for a planet. */
export function starMapSettings(space: Pick<MapSpaceRow, 'kind' | 'unit' | 'settings'> | null | undefined): StarMapSettings | null {
  if (!space || !isStarMap(space)) return null;
  const s = worldSettings(space).stars ?? {};
  const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
  const num = (v: unknown, or: number, lo: number, hi: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or);
  return {
    radiusLy: clampStarMapRadius(s.radiusLy),
    grid: s.grid !== false,
    names: s.names !== false,
    heights: s.heights === true,
    faintest: typeof s.faintest === 'number' && Number.isFinite(s.faintest) ? s.faintest : null,
    title: typeof s.title === 'string' ? s.title.slice(0, 200) : '',
    subtitle: typeof s.subtitle === 'string' ? s.subtitle.slice(0, 300) : '',
    routeTypes: Array.isArray(s.routeTypes) ? s.routeTypes.filter((t): t is { id: string; name: string } => !!t && typeof t === 'object' && text((t as { id?: unknown }).id) && text((t as { name?: unknown }).name)).map((t) => ({ id: t.id, name: t.name })) : [],
    stalks: s.stalks === true,
    depthFor: text(s.depthFor) ? s.depthFor : 'all',
    slab: s.slab === 'hide' || s.slab === 'faint' ? s.slab : 'off',
    slabHeight: num(s.slabHeight, 0, -SLAB_MAX_HEIGHT, SLAB_MAX_HEIGHT),
    slabReach: num(s.slabReach, 10, SLAB_MIN_REACH, SLAB_MAX_REACH),
    slice: s.slice === true,
    frame: frameFrom(s.frame),
  };
}
