// Camera and projections. The map is always flat; the camera chooses the projection, the centre,
// the zoom and a 2D rotation. Layouts are defined for a 1920-pixel-wide design frame and scale with
// the output size, so a preview and an 8K export show exactly the same picture.
import { geoEquirectangular, geoEqualEarth, geoMercator, geoNaturalEarth1, geoGnomonic, geoOrthographic, type GeoProjection } from 'd3-geo';
import { LY_PER_UNIT } from '../world-model/star-map.ts';

/**
 * Projections for round maps; 'flat' is the plan view of a flat map (a city, a region); 'globe' is the
 * planet seen as a ball from afar (orthographic, D127): drawn from a flat picture of the part in view;
 * 'starPlane' is the flat plane of a star map (see world-model/star-map.ts).
 */
export type ProjectionName = 'equirectangular' | 'equalEarth' | 'naturalEarth' | 'mercator' | 'flat' | 'globe' | 'starPlane';
export interface Camera {
  lon: number; lat: number; zoom: number; rotation: number; projection: ProjectionName;
  /**
   * The meridian a round map is laid out around, when it is not the camera's own longitude. Equal
   * Earth and Natural Earth change the shape of everything with their middle meridian, so the
   * working view keeps the meridian it had while the map is being moved (the picture then only
   * shifts, and can be carried along) and takes the camera's again once the map rests (see MapView).
   * Never stored: shots, exports and a view at rest are laid out around the camera.
   */
  meridian?: number;
  /** Space maps (D110): the point the camera circles, in light-years (the Sun when absent). */
  target?: [number, number, number];
  /**
   * Star maps only (degrees): lays the map back like a table top. 0 looks straight down, and each star
   * then stands above or below the table at its true height. Absent means 0.
   */
  tilt?: number;
}

/** Does the shape of the map depend on its middle meridian (so that moving east or west is more than a shift)? */
export const shapedByMeridian = (kind: ProjectionName): boolean => kind === 'equalEarth' || kind === 'naturalEarth';
/** The meridian a camera's map is laid out around: its own longitude, or the one it holds (only maps shaped by it hold one). */
export const meridianOf = (cam: Camera): number => (cam.meridian !== undefined && shapedByMeridian(cam.projection) ? cam.meridian : cam.lon);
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
  { id: 'globe', name: 'Globe (the planet as a ball, turning)' },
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

const factories = { equirectangular: geoEquirectangular, equalEarth: geoEqualEarth, naturalEarth: geoNaturalEarth1, mercator: geoMercator, flat: geoGnomonic };

/**
 * A flat map is a small part of a large sphere: a square FLAT_EXTENT_DEG either side of (0, 0), drawn
 * with the gnomonic projection, which shows every border as a straight line. Within 5 degrees the
 * plan is true to scale to within 1%, and positions keep their fixed-point precision (about a
 * millimetre on a city map). The geometry kernel is the same: flat maps cost nothing extra.
 */
export const FLAT_EXTENT_DEG = 5;

/** The radius of the sphere a flat map of this width (km) lies on. */
export function flatRadiusKm(widthKm: number): number {
  return widthKm / 2 / ((FLAT_EXTENT_DEG * Math.PI) / 180);
}

export const flatCamera = (): Camera => ({ lon: 0, lat: 0, zoom: 0, rotation: 0, projection: 'flat' });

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
  /** The middle of the camera's own frame, which the map turns about: the view's middle, unless it shows more on one side (see `widerView`). */
  cx: number;
  cy: number;
  /** The camera's own frame in the view: all of it, unless it shows more. */
  own: { x: number; y: number; w: number; h: number };
}

/** What a view shows beyond the camera's own frame: pixels on each side (less than none: the frame reaches past the view). */
export interface Room { left: number; top: number; right: number; bottom: number }
export const NO_ROOM: Room = { left: 0, top: 0, right: 0, bottom: 0 };

/**
 * (D666) The same view with room round it: the camera, the scale, the sizes of the letters and every place on the map stay
 * exactly as they are, and more of the map shows on the sides given. (The map in Plan, which reaches under Work's lists.)
 * The view given is used up: its own projection is moved.
 */
export function widerView(v: View, room: Room): View {
  const { left, top, right, bottom } = room;
  if (!left && !top && !right && !bottom) return v;
  const [tx, ty] = v.projection.translate();
  v.projection.translate([tx + left, ty + top]);
  return { ...v, width: v.width + left + right, height: v.height + top + bottom, cx: v.cx + left, cy: v.cy + top, own: { ...v.own, x: v.own.x + left, y: v.own.y + top }, key: `${v.key}|+${left},${top},${right},${bottom}` };
}

/** What a view is of: the camera (without a held meridian) and the size of the frame. */
export const cameraKey = (cam: Camera, width: number, height: number): string => `${cam.projection}|${cam.lon}|${cam.lat}|${cam.zoom}|${cam.rotation}|${width}x${height}`;

/** The globe's radius (pixels) at zoom 0: it fills most of the frame's height. */
export const GLOBE_FILL = 0.46;

/**
 * A projection that gives no point for places on the far side of the globe (d3's orthographic
 * projection gives one for every place; its clipping applies to shapes only).
 */
function nearSideOnly(p: GeoProjection, lon0: number, lat0: number): GeoProjection {
  const r = Math.PI / 180, c0 = Math.cos(lat0 * r), s0 = Math.sin(lat0 * r);
  const f = ((pt: [number, number]) => {
    const la = pt[1] * r, dl = (pt[0] - lon0) * r;
    if (s0 * Math.sin(la) + c0 * Math.cos(la) * Math.cos(dl) < 0) return null;
    return p(pt);
  }) as unknown as GeoProjection;
  Object.assign(f, p);
  return f;
}

/**
 * (timeline-94) A round map's camera closed in just enough that the world fills a frame of this size from top to
 * bottom (the Earth is twice as wide as it is tall: in a squarish panel its whole view left dark bands above and below;
 * east and west it carries on round), and kept from showing past a pole. Other cameras as they are.
 */
export function fillingCamera(cam: Camera, width: number, height: number): Camera {
  return onMap(cam, width, height, true);
}
/** (D665) A camera at the zoom it has, moved north or south only as far as leaves no empty band over a pole (a map less tall than the frame: as it is). */
export function keptOnMap(cam: Camera, width: number, height: number): Camera {
  return onMap(cam, width, height, false);
}
function onMap(cam: Camera, width: number, height: number, fill: boolean): Camera {
  if (!(width > 0 && height > 0) || (cam.projection !== 'equirectangular' && cam.projection !== 'equalEarth' && cam.projection !== 'naturalEarth')) return cam;
  const mid = meridianOf(cam);
  const p = factories[cam.projection]().rotate([-mid, 0]).scale(1).translate([0, 0]);
  const a = p([mid - 179.999, 0]), b = p([mid + 179.999, 0]), top = p([mid, 90]), bottom = p([mid, -90]);
  if (!a || !b || !top || !bottom) return cam;
  const worldW = Math.abs(b[0] - a[0]), worldH = Math.abs(bottom[1] - top[1]);
  const base = (width * 0.96) / worldW;
  const fills = Math.log2(height / (base * worldH));
  if (!fill && cam.zoom < fills) return cam;
  const zoom = Math.max(cam.zoom, fills);
  // (Then no further north or south than leaves the frame on the map.)
  const half = height / 2 / (base * Math.pow(2, zoom));
  const yc = p([mid, Math.max(-89.9, Math.min(89.9, cam.lat))])?.[1] ?? 0;
  const y = Math.min(bottom[1] - half, Math.max(top[1] + half, yc));
  const lat = y === yc ? cam.lat : p.invert?.([0, y])?.[1] ?? cam.lat;
  return zoom === cam.zoom && lat === cam.lat ? cam : { ...cam, zoom, lat };
}

export function makeView(cam: Camera, width: number, height: number): View {
  if (cam.projection === 'starPlane') return makeStarView(cam, width, height);
  if (cam.projection === 'globe') {
    const lat = Math.max(-89.9, Math.min(89.9, cam.lat));
    const R = GLOBE_FILL * Math.min(width, height) * Math.pow(2, cam.zoom);
    const p = geoOrthographic().rotate([-cam.lon, -lat, 0]).clipAngle(90).precision(0.25).scale(R).translate([width / 2, height / 2]);
    return { projection: nearSideOnly(p, cam.lon, lat), width, height, rotation: cam.rotation, tilt: 0, squash: 1, rise: 0, unit: width / DESIGN_WIDTH, camera: cam, key: cameraKey(cam, width, height), cx: width / 2, cy: height / 2, own: { x: 0, y: 0, w: width, h: height } };
  }
  const flat = cam.projection === 'flat';
  // A flat map's plan is centred on (0, 0) and never turned; round maps turn to the camera's
  // longitude (or to the meridian it holds, see Camera.meridian).
  const mid = flat ? 0 : meridianOf(cam);
  const p = (factories[cam.projection] ?? geoEquirectangular)().precision(flat ? 0.05 : 0.25).rotate([-mid, 0]).scale(1).translate([0, 0]);
  if (cam.projection === 'mercator') p.clipExtent(null);
  let worldWidthAtUnit: number;
  if (flat) worldWidthAtUnit = 2 * Math.tan((FLAT_EXTENT_DEG * Math.PI) / 180);
  else {
    const a = p([mid - 179.999, 0]), b = p([mid + 179.999, 0]);
    worldWidthAtUnit = Math.abs((b?.[0] ?? 3.14) - (a?.[0] ?? -3.14));
  }
  const base = (width * 0.96) / worldWidthAtUnit;
  const scale = base * Math.pow(2, cam.zoom);
  p.scale(scale).translate([width / 2, height / 2]);
  const c = p([cam.lon, Math.max(-89.9, Math.min(89.9, cam.lat))]) ?? [width / 2, height / 2];
  p.translate([width / 2 + (width / 2 - c[0]), height / 2 + (height / 2 - c[1])]);
  const unit = width / DESIGN_WIDTH;
  return { projection: p, width, height, rotation: cam.rotation, tilt: 0, squash: 1, rise: 0, unit, camera: cam, key: cameraKey(cam, width, height) + (!flat && mid !== cam.lon ? `|m${mid}` : ''), cx: width / 2, cy: height / 2, own: { x: 0, y: 0, w: width, h: height } };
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
    cx: width / 2, cy: height / 2, own: { x: 0, y: 0, w: width, h: height },
  };
}

/**
 * A point of the flat picture (as the view's projection gives it) to where it is on screen: turned
 * about the middle of the frame, then, on a tilted star map, laid back towards the frame's middle line.
 */
export function floorToScreen(v: View, x: number, y: number): [number, number] {
  const p = rotatePoint(x, y, v.cx, v.cy, v.rotation);
  if (v.tilt) p[1] = v.cy + (p[1] - v.cy) * v.squash;
  return p;
}

/** The point of the flat picture that lies on the map under a screen point (the other way round). */
export function screenToFloor(v: View, x: number, y: number): [number, number] {
  return rotatePoint(x, v.tilt ? v.cy + (y - v.cy) / v.squash : y, v.cx, v.cy, -v.rotation);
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
  ctx.translate(v.cx, v.cy);
  if (v.tilt) ctx.scale(1, v.squash);
  if (v.rotation) ctx.rotate((v.rotation * Math.PI) / 180);
  ctx.translate(-v.cx, -v.cy);
}

/** How far from the middle of the frame the flat picture can show, in its own pixels (further on a tilted map). */
export function floorReach(v: View): number {
  return cornerReach(v) / v.squash;
}
/** How far the view's farthest corner is from the point the map turns about (pixels). */
export const cornerReach = (v: View): number => Math.hypot(Math.max(v.cx, v.width - v.cx), Math.max(v.cy, v.height - v.cy));

/** Light-years covered by one screen pixel of a star map (at the centre of the map). */
export function lightYearsPerPixel(v: View): number {
  return LY_PER_UNIT / v.projection.scale();
}

/**
 * (D668) The camera of a frame that shows all of some places (longitudes and latitudes) with some room round them, turned as
 * `cam` is and in its projection; no closer than `closest`. Null: there are none, or it is a view of the stars.
 */
export function cameraOver(places: ReadonlyArray<readonly [number, number]>, cam: Camera, w: number, h: number, closest: number, room = 1.25): Camera | null {
  if (!places.length || cam.projection === 'starPlane' || cam.target) return null;
  const flat = cam.projection === 'flat', rad = Math.PI / 180;
  // (Round the planet the way that is shorter.)
  const lons = places.map((p) => (((p[0] % 360) + 360) % 360)).sort((a, b) => a - b), n = lons.length;
  let from = lons[0], gap = lons[0] + 360 - lons[n - 1];
  for (let i = 1; i < n; i++) if (lons[i] - lons[i - 1] > gap) { gap = lons[i] - lons[i - 1]; from = lons[i]; }
  const mid = ((from + (360 - gap) / 2 + 540) % 360) - 180, over: Camera = { ...cam, lon: flat ? 0 : mid, lat: 0, zoom: 0, meridian: undefined };
  if (cam.projection === 'globe') {
    const lats = places.map((p) => p[1]), lat = (Math.min(...lats) + Math.max(...lats)) / 2;
    const far = Math.min(...places.map(([x, y]) => Math.sin(lat * rad) * Math.sin(y * rad) + Math.cos(lat * rad) * Math.cos(y * rad) * Math.cos((x - mid) * rad)));
    return { ...over, lat, zoom: Math.max(0, Math.min(closest, Math.log2(0.5 / GLOBE_FILL / room / Math.sqrt(1 - Math.max(0, far) ** 2 || 1e-12)))) };
  }
  const v = makeView(over, w, h);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [lon, lat] of places) {
    const p = lonLatToScreen(v, lon, lat);
    if (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  }
  const at = x1 >= x0 ? screenToLonLat(v, (x0 + x1) / 2, (y0 + y1) / 2) : null;
  return at && keptOnMap({ ...over, lon: at[0], lat: at[1], zoom: Math.min(closest, -Math.log2(room * Math.max((x1 - x0) / w, (y1 - y0) / h, 1e-9))) }, w, h);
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

/**
 * The longitudes and latitudes a view shows, with `margin` of its size around it on each side: read
 * at points across it (longitudes run on from the camera's, so `east` may pass 180). Null when none
 * of it is on the planet.
 */
export function viewBounds(v: View, margin = 0): { west: number; south: number; east: number; north: number } | null {
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  const N = 10, lon0 = v.camera.lon;
  for (let a = 0; a <= N; a++) for (let b = 0; b <= N; b++) {
    const x = (a / N - 0.5) * v.width * (1 + 2 * margin) + v.width / 2, y = (b / N - 0.5) * v.height * (1 + 2 * margin) + v.height / 2;
    const ll = screenToLonLat(v, x, y);
    if (!ll) continue;
    const lon = lon0 + ((((ll[0] - lon0 + 180) % 360) + 360) % 360) - 180;
    west = Math.min(west, lon); east = Math.max(east, lon); south = Math.min(south, ll[1]); north = Math.max(north, ll[1]);
  }
  return west <= east ? { west, south, east, north } : null;
}

/**
 * (D360) The bounds of a part of a view ([x, y, width, height] in its pixels), as viewBounds gives a whole view's:
 * the part of a poster drawn as one piece.
 */
export function partBounds(v: View, part: readonly [number, number, number, number], margin = 0): { west: number; south: number; east: number; north: number } | null {
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  const N = 10, lon0 = v.camera.lon, [px, py, pw, ph] = part;
  for (let a = 0; a <= N; a++) for (let b = 0; b <= N; b++) {
    const x = px + pw / 2 + (a / N - 0.5) * pw * (1 + 2 * margin), y = py + ph / 2 + (b / N - 0.5) * ph * (1 + 2 * margin);
    const ll = screenToLonLat(v, x, y);
    if (!ll) continue;
    const lon = lon0 + ((((ll[0] - lon0 + 180) % 360) + 360) % 360) - 180;
    west = Math.min(west, lon); east = Math.max(east, lon); south = Math.min(south, ll[1]); north = Math.max(north, ll[1]);
  }
  return west <= east ? { west, south, east, north } : null;
}

/** Metres on the ground a pixel covers at the middle of a view (on a planet of `radiusKm`). */
export function metresPerPixel(v: View, radiusKm: number): number {
  const a = screenToLonLat(v, v.cx - 5, v.cy), b = screenToLonLat(v, v.cx + 5, v.cy);
  if (!a || !b) return Infinity;
  const r = Math.PI / 180, dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return (2 * radiusKm * 1000 * Math.asin(Math.min(1, Math.sqrt(h)))) / 10;
}

export function panCamera(cam: Camera, v: View, dx: number, dy: number): Camera {
  // A map shaped by its middle meridian is not moved by so many degrees a pixel: the place that
  // comes to the middle of the view is read off the map as it is shown (which, while the view
  // holds its meridian, moves the picture by exactly the pixels asked for).
  if (shapedByMeridian(cam.projection)) {
    const ll = screenToLonLat(v, v.cx - dx, v.cy - dy);
    if (ll) return { ...cam, lon: ((ll[0] + 540) % 360) - 180, lat: Math.max(-85, Math.min(85, ll[1])) };
  }
  if (cam.projection === 'starPlane') {
    // Exact on the plane: the new centre is the point now dx, dy away from the middle of the screen.
    const c = screenToLonLat(v, v.cx - dx, v.cy - dy);
    if (!c) return cam;
    const far = Math.hypot(c[0], c[1]) / (STAR_CLIP_DEGREES - 2);
    return { ...cam, lon: far > 1 ? c[0] / far : c[0], lat: far > 1 ? c[1] / far : c[1] };
  }
  const [ux, uy] = rotatePoint(dx, dy, 0, 0, -cam.rotation);
  const degPerPx = (180 / Math.PI) / v.projection.scale();
  // A globe turns under the pointer: east and west by the degrees of longitude the move spans at the
  // middle's latitude; it can be turned to look straight down on a pole.
  if (cam.projection === 'globe') {
    const lat = Math.max(-89, Math.min(89, cam.lat + uy * degPerPx));
    const lon = cam.lon - (ux * degPerPx) / Math.max(0.15, Math.cos((cam.lat * Math.PI) / 180));
    return { ...cam, lon: ((lon + 540) % 360) - 180, lat };
  }
  let lon = cam.lon - ux * degPerPx;
  lon = ((lon + 540) % 360) - 180;
  const lat = Math.max(-85, Math.min(85, cam.lat + uy * degPerPx));
  // A flat map's plan does not go on round the sphere.
  if (cam.projection === 'flat') { const m = FLAT_EXTENT_DEG * 1.6; return { ...cam, lon: Math.max(-m, Math.min(m, lon)), lat: Math.max(-m, Math.min(m, lat)) }; }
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
  // A space map's camera circles a point (D180: kept between keys, moving in a straight line from one to the next;
  // a key without one circles the map's middle).
  const target: Camera['target'] = a.target || b.target
    ? [0, 1, 2].map((i) => (a.target?.[i] ?? 0) + ((b.target?.[i] ?? 0) - (a.target?.[i] ?? 0)) * f) as [number, number, number]
    : undefined;
  const ta = tiltOf(a), tb = tiltOf(b);
  return {
    lon,
    lat: a.lat + (b.lat - a.lat) * f,
    zoom: a.zoom + (b.zoom - a.zoom) * f, // zoom is already logarithmic
    rotation: a.rotation + (b.rotation - a.rotation) * f,
    projection: f < 0.5 ? a.projection : b.projection,
    ...(target ? { target } : {}),
    ...(ta || tb ? { tilt: ta + (tb - ta) * f } : {}),
  };
}
