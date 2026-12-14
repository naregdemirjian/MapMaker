// Camera and projections. The map is always flat; the camera chooses the projection, the centre,
// the zoom and a 2D rotation. Layouts are defined for a 1920-pixel-wide design frame and scale with
// the output size, so a preview and an 8K export show exactly the same picture.
import { geoEquirectangular, geoEqualEarth, geoMercator, geoNaturalEarth1, geoGnomonic, type GeoProjection } from 'd3-geo';
import { LY_PER_UNIT } from '../world-model/star-map.ts';

/** 'starPlane' is the flat plane of a star map (see world-model/star-map.ts); the others are for planets. */
export type ProjectionName = 'equirectangular' | 'equalEarth' | 'naturalEarth' | 'mercator' | 'starPlane';
/**
 * `tilt` (star maps only, degrees) lays the map back like a table top: 0 looks straight down, and
 * each star then stands above or below the table at its true height. Absent means 0.
 */
export interface Camera { lon: number; lat: number; zoom: number; rotation: number; projection: ProjectionName; tilt?: number }
/** How far a star map can be laid back. Past this the table is too thin to read. */
export const MAX_TILT = 75;
/** The tilt a camera asks for, in degrees: 0 on a planet, and never past the limit. */
export function tiltOf(cam: Pick<Camera, 'tilt' | 'projection'>): number {
  const t = cam.projection === 'starPlane' && typeof cam.tilt === 'number' && Number.isFinite(cam.tilt) ? cam.tilt : 0;
  return Math.max(0, Math.min(MAX_TILT, t));
}

export const DESIGN_WIDTH = 1920;
/** The projections offered for planets. */
export const PROJECTIONS: Array<{ id: ProjectionName; name: string }> = [
  { id: 'equirectangular', name: 'Equirectangular (whole planet, poles included)' },
  { id: 'equalEarth', name: 'Equal Earth (world overview)' },
  { id: 'naturalEarth', name: 'Natural Earth (world overview)' },
  { id: 'mercator', name: 'Mercator (regional shapes; poles cut off)' },
];

export const defaultCamera = (): Camera => ({ lon: 0, lat: 0, zoom: 0, rotation: 0, projection: 'equirectangular' });
/** The whole of a star map that reaches `radiusLy` light-years from its centre, with the centre in the middle. */
export const defaultStarCamera = (radiusLy = 50): Camera => ({ lon: 0, lat: 0, zoom: Math.max(STAR_MIN_ZOOM, Math.log2(50 / Math.max(1, radiusLy))), rotation: 0, projection: 'starPlane' });

/** Light-years across the frame of a star map at zoom 0 (the 50 light-year neighbourhood fits a 16:9 frame). */
export const STAR_VIEW_WIDTH_LY = 200;
/** Star maps can be drawn on out to this angle of the kernel's sphere (about 360 light-years). */
const STAR_CLIP_DEGREES = 20;
const STAR_MAX_ZOOM = 12;
/** Far enough out to see the largest star map (200 light-years from its centre) whole. */
const STAR_MIN_ZOOM = -2.5;
/**
 * A star-map view that shows the whole map (reaching `radiusLy`) in a frame of the given size,
 * with a little room round it. (The default view suits a wide film frame; a squarer panel can show more.)
 */
export function fitStarCamera(radiusLy: number, width: number, height: number): Camera {
  const cam = defaultStarCamera(radiusLy);
  if (!(width > 50 && height > 50)) return cam;
  const zoom = Math.log2((0.9 * Math.min(width, height) * STAR_VIEW_WIDTH_LY) / (2 * Math.max(1, radiusLy) * 0.96 * width));
  return { ...cam, zoom: Math.max(STAR_MIN_ZOOM, Math.min(STAR_MAX_ZOOM, zoom)) };
}

const factories = { equirectangular: geoEquirectangular, equalEarth: geoEqualEarth, naturalEarth: geoNaturalEarth1, mercator: geoMercator };

export interface View {
  projection: GeoProjection;
  width: number;
  height: number;
  rotation: number; // degrees, applied around the centre on the canvas
  /**
   * Star maps: how far the map is laid back, in degrees (0: seen from straight above). There is no
   * perspective: the map is only squashed towards the middle line of the frame by `squash`, and a
   * star stands `rise` pixels above its place on the map for each light-year of its height.
   */
  tilt: number;
  squash: number;
  rise: number;
  /** Pixels per design pixel (1 at 1920 wide). */
  unit: number;
  camera: Camera;
  key: string;
}

export function makeView(cam: Camera, width: number, height: number): View {
  if (cam.projection === 'starPlane') return makeStarView(cam, width, height);
  const p = factories[cam.projection]().precision(0.25).rotate([-cam.lon, 0]).scale(1).translate([0, 0]);
  if (cam.projection === 'mercator') p.clipExtent(null);
  const a = p([cam.lon - 179.999, 0]), b = p([cam.lon + 179.999, 0]);
  const worldWidthAtUnit = Math.abs((b?.[0] ?? 3.14) - (a?.[0] ?? -3.14));
  const base = (width * 0.96) / worldWidthAtUnit;
  const scale = base * Math.pow(2, cam.zoom);
  p.scale(scale).translate([width / 2, height / 2]);
  const c = p([cam.lon, Math.max(-89.9, Math.min(89.9, cam.lat))]) ?? [width / 2, height / 2];
  p.translate([width / 2 + (width / 2 - c[0]), height / 2 + (height / 2 - c[1])]);
  const unit = width / DESIGN_WIDTH;
  return { projection: p, width, height, rotation: cam.rotation, tilt: 0, squash: 1, rise: 0, unit, camera: cam, key: `${cam.projection}|${cam.lon}|${cam.lat}|${cam.zoom}|${cam.rotation}|${width}x${height}` };
}

/**
 * The view of a star map. The projection stays centred on the map's origin, so the plane never
 * shifts under its parcels; the camera only slides and scales it.
 */
function makeStarView(cam: Camera, width: number, height: number): View {
  const scale = ((width * 0.96) / (STAR_VIEW_WIDTH_LY / LY_PER_UNIT)) * Math.pow(2, cam.zoom);
  const p = geoGnomonic().precision(0.25).clipAngle(STAR_CLIP_DEGREES).rotate([0, 0]).scale(scale).translate([0, 0]);
  const c = p([cam.lon, cam.lat]) ?? [0, 0];
  p.translate([width / 2 - c[0], height / 2 - c[1]]);
  const tilt = tiltOf(cam), rad = (tilt * Math.PI) / 180;
  return {
    projection: p, width, height, rotation: cam.rotation, tilt, squash: tilt ? Math.cos(rad) : 1, rise: tilt ? (Math.sin(rad) * scale) / LY_PER_UNIT : 0,
    unit: width / DESIGN_WIDTH, camera: cam, key: `starPlane|${cam.lon}|${cam.lat}|${cam.zoom}|${cam.rotation}|${tilt}|${width}x${height}`,
  };
}

/**
 * A point of the flat picture (as the view's projection gives it) to where it is on screen: turned
 * about the middle of the frame, then, on a tilted star map, laid back towards the frame's middle line.
 */
export function floorToScreen(v: View, x: number, y: number): [number, number] {
  const p = rotatePoint(x, y, v.width / 2, v.height / 2, v.rotation);
  if (v.tilt) p[1] = v.height / 2 + (p[1] - v.height / 2) * v.squash;
  return p;
}

/** The point of the flat picture that lies on the map under a screen point (the other way round). */
export function screenToFloor(v: View, x: number, y: number): [number, number] {
  return rotatePoint(x, v.tilt ? v.height / 2 + (y - v.height / 2) / v.squash : y, v.width / 2, v.height / 2, -v.rotation);
}

/**
 * Where something `heightLy` light-years above (+) or below (−) a place on a star map is on screen.
 * Seen from straight above that is the place itself; on a tilted map it stands over or under it.
 */
export function standPoint(v: View, lon: number, lat: number, heightLy = 0): [number, number] | null {
  const p = v.projection([lon, lat]);
  if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
  const q = floorToScreen(v, p[0], p[1]);
  if (v.rise) q[1] -= heightLy * v.rise;
  return q;
}

/**
 * Sets a canvas to draw the flat picture where it lies on screen (turned, and laid back on a tilted
 * star map). Everything that lies on the map itself is drawn through this; what stands upright
 * (stars, their names, routes between them) is placed with standPoint instead.
 */
export function applyFloor(ctx: { translate(x: number, y: number): void; rotate(a: number): void; scale(x: number, y: number): void }, v: View): void {
  if (!v.rotation && !v.tilt) return;
  ctx.translate(v.width / 2, v.height / 2);
  if (v.tilt) ctx.scale(1, v.squash);
  if (v.rotation) ctx.rotate((v.rotation * Math.PI) / 180);
  ctx.translate(-v.width / 2, -v.height / 2);
}

/** How far from the middle of the frame the flat picture can show, in its own pixels (further on a tilted map). */
export function floorReach(v: View): number {
  return Math.hypot(v.width, v.height) / 2 / v.squash;
}

/** Light-years covered by one screen pixel of a star map (at the centre of the map). */
export function lightYearsPerPixel(v: View): number {
  return LY_PER_UNIT / v.projection.scale();
}

/** Screen pixel -> [lon, lat] (or null when outside the map). */
export function screenToLonLat(v: View, x: number, y: number): [number, number] | null {
  const [ux, uy] = screenToFloor(v, x, y);
  const r = v.projection.invert?.([ux, uy]);
  if (!r || !Number.isFinite(r[0]) || !Number.isFinite(r[1]) || Math.abs(r[1]) > 90.0001) return null;
  if (v.camera.projection === 'starPlane') {
    // A star map ends where it stops being drawn; the plane itself has no curved edge to check.
    const cosc = Math.cos((r[0] * Math.PI) / 180) * Math.cos((r[1] * Math.PI) / 180);
    return cosc < Math.cos(((STAR_CLIP_DEGREES - 0.5) * Math.PI) / 180) ? null : [r[0], r[1]];
  }
  // reject points outside the projected sphere (pseudo-cylindrical projections have curved edges)
  const back = v.projection(r);
  if (!back || Math.hypot(back[0] - ux, back[1] - uy) > 1) return null;
  return [r[0], r[1]];
}

export function lonLatToScreen(v: View, lon: number, lat: number): [number, number] | null {
  const p = v.projection([lon, lat]);
  if (!p) return null;
  return floorToScreen(v, p[0], p[1]);
}

export function rotatePoint(x: number, y: number, cx: number, cy: number, deg: number): [number, number] {
  if (!deg) return [x, y];
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r), s = Math.sin(r);
  const dx = x - cx, dy = y - cy;
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
}

/** Radians on the sphere covered by one screen pixel near the centre (for snapping tolerances). */
export function radiansPerPixel(v: View): number {
  return 1 / v.projection.scale();
}

export function panCamera(cam: Camera, v: View, dx: number, dy: number): Camera {
  if (cam.projection === 'starPlane') {
    // Exact on the plane: the new centre is the point now dx, dy away from the middle of the screen.
    const c = screenToLonLat(v, v.width / 2 - dx, v.height / 2 - dy);
    if (!c) return cam;
    const far = Math.hypot(c[0], c[1]) / (STAR_CLIP_DEGREES - 2);
    return { ...cam, lon: far > 1 ? c[0] / far : c[0], lat: far > 1 ? c[1] / far : c[1] };
  }
  const [ux, uy] = rotatePoint(dx, dy, 0, 0, -cam.rotation);
  const degPerPx = (180 / Math.PI) / v.projection.scale();
  let lon = cam.lon - ux * degPerPx;
  lon = ((lon + 540) % 360) - 180;
  const lat = Math.max(-85, Math.min(85, cam.lat + uy * degPerPx));
  return { ...cam, lon, lat };
}

/** Zoom by `delta` (in powers of two) keeping the point under the cursor fixed. */
export function zoomCameraAt(cam: Camera, width: number, height: number, x: number, y: number, delta: number): Camera {
  const v0 = makeView(cam, width, height);
  const anchor = screenToLonLat(v0, x, y);
  const star = cam.projection === 'starPlane';
  const next: Camera = { ...cam, zoom: Math.max(star ? STAR_MIN_ZOOM : -1, Math.min(star ? STAR_MAX_ZOOM : 22, cam.zoom + delta)) };
  if (!anchor) return next;
  // Move the map so the point that was under the cursor is under it again. Panning is linear in
  // degrees, which is exact for the equirectangular projection and close for the others, so the
  // correction is repeated until the point is within a hundredth of a pixel.
  let cam2 = next;
  for (let i = 0; i < 6; i++) {
    const v1 = makeView(cam2, width, height);
    const p = lonLatToScreen(v1, anchor[0], anchor[1]);
    if (!p) break;
    if (Math.hypot(p[0] - x, p[1] - y) < 0.01) break;
    cam2 = panCamera(cam2, v1, x - p[0], y - p[1]);
  }
  return cam2;
}

export function interpolateCamera(a: Camera, b: Camera, f: number): Camera {
  let dl = b.lon - a.lon;
  if (dl > 180) dl -= 360;
  if (dl < -180) dl += 360;
  let lon = a.lon + dl * f;
  lon = ((lon + 540) % 360) - 180;
  const ta = tiltOf(a), tb = tiltOf(b);
  return {
    lon,
    lat: a.lat + (b.lat - a.lat) * f,
    zoom: a.zoom + (b.zoom - a.zoom) * f, // zoom is already logarithmic
    rotation: a.rotation + (b.rotation - a.rotation) * f,
    projection: f < 0.5 ? a.projection : b.projection,
    ...(ta || tb ? { tilt: ta + (tb - ta) * f } : {}),
  };
}
