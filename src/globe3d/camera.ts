// The globe's free camera (D444): kept on the Earth's own axes (it stays over the same land as time runs; the Sun
// moves), so every view is a place, a height and a way of looking. Pure functions, no drawing.
//
//   - drag: the ground under the pointer follows it (at any height: from far, the whole globe turns like a ball);
//   - right-drag (or Shift): look around from where the camera is;
//   - scroll: come closer or go back, by a share of the height (smooth from the ground to beyond the Moon);
//   - keys: fly (W/S ahead and back, A/D to the sides, R/F up and down; Shift faster), at a speed set by the height.
import { add, sub, scale, dot, cross, len, normalize, moment, R_EARTH, R_MOON, type Vec3 } from './astro.ts';

const RAD = Math.PI / 180;

/** Where the camera is and how it looks, on the Earth's own axes (km): position, forward and up (unit, at right angles). */
export interface View { pos: Vec3; fwd: Vec3; up: Vec3; fov: number }

/** The lowest and highest the camera goes (km above the ground). */
export const MIN_ALT = 0.5, MAX_ALT = 1.5e6;

/** A place's point on the Earth's own axes (km). */
export function placePoint(lonDeg: number, latDeg: number, altKm: number): Vec3 {
  const lo = lonDeg * RAD, la = latDeg * RAD, r = R_EARTH + altKm;
  return [r * Math.cos(la) * Math.cos(lo), r * Math.cos(la) * Math.sin(lo), r * Math.sin(la)];
}

/** East, north and up at a point. */
export function localFrame(p: Vec3): { east: Vec3; north: Vec3; up: Vec3 } {
  const up = normalize(p);
  let east = cross([0, 0, 1], up);
  east = len(east) < 1e-9 ? [0, 1, 0] : normalize(east);
  return { east, north: cross(up, east), up };
}

/** A view `altKm` over a place, looking along a heading (degrees from north) and pitch (degrees; down is negative). */
export function overPlace(lonDeg: number, latDeg: number, altKm: number, heading: number, pitch: number, fov = 58): View {
  const pos = placePoint(lonDeg, latDeg, altKm);
  const { east, north, up } = localFrame(pos);
  const h = heading * RAD, p = pitch * RAD;
  const ahead = add(scale(north, Math.cos(h)), scale(east, Math.sin(h)));
  const fwd = normalize(add(scale(ahead, Math.cos(p)), scale(up, Math.sin(p))));
  return orthonormal({ pos, fwd, up: add(scale(ahead, -Math.sin(p)), scale(up, Math.cos(p))), fov });
}

/** (D1209) How far off rings are whole in a picture (`aspect` times as wide as high), seen from about 21° over their plane: in radii of their outer edge. */
export const ringsFit = (fov: number, aspect: number): number => { const t = 0.9 * Math.tan((fov * RAD) / 2), c = Math.cos(21 * RAD); return Math.max(Math.hypot(c, 1 / t), c + (Math.sin(21 * RAD) * aspect) / t); };
/**
 * (D1209) Rings just given to the world the camera is at (`inner`, `outer`: their edges in its radii), and where it goes for them to be
 * seen, in a picture `aspect` times as wide as high. Null where they are: a quarter of them or more in the picture, and not from their
 * edge. Else over the same meridian, on the side their star lights (`lit`: of their plane, 1 the north, -1 the south, 0 not known), and
 * so far off that they are all in the picture.
 */
export function toSeeRings(v: View, inner: number, outer: number, aspect: number, lit = 0): View | null {
  const [lon, lat] = under(v), right = rightOf(v), wide = Math.tan((v.fov * RAD) / 2), mid = ((inner + outer) / 2) * R_EARTH;
  let seen = 0;
  for (let i = 0; i < 48; i++) {
    const a = (i / 24) * Math.PI, to = sub([mid * Math.cos(a), mid * Math.sin(a), 0], v.pos), ahead = dot(to, v.fwd);
    if (ahead <= 0 || Math.abs(dot(to, right)) > ahead * wide || Math.abs(dot(to, v.up)) > (ahead * wide) / aspect) continue;
    // (Nor behind the world.)
    const near = -dot(v.pos, normalize(to));
    if (near < 0 || near > len(to) || dot(v.pos, v.pos) - near * near > R_EARTH * R_EARTH) seen++;
  }
  if (seen >= 12 && Math.abs(lat) >= 5) return null;
  const side = lit || Math.sign(lat) || 1, fov = Math.min(70, Math.max(40, v.fov)), far = Math.max(outer * ringsFit(fov, aspect), aspect / (0.8 * Math.tan((fov * RAD) / 2)));
  const over = lat * side >= 12 && lat * side <= 24 ? lat : 21 * side;
  return overPlace(lon, over, (Math.min(3 * far, Math.max(far, len(v.pos) / R_EARTH)) - 1) * R_EARTH, 0, -90, fov);
}

/** The place reached from a place by going `dist` degrees along the globe on a bearing (degrees from north). */
export function travel(lonDeg: number, latDeg: number, bearing: number, dist: number): [number, number] {
  const p1 = latDeg * RAD, l1 = lonDeg * RAD, th = bearing * RAD, d = dist * RAD;
  const p2 = Math.asin(Math.max(-1, Math.min(1, Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(th))));
  const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [((((l2 / RAD) % 360) + 540) % 360) - 180, p2 / RAD];
}

/** The bearing (degrees from north, clockwise) from one place toward another. */
export function bearingTo(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const p1 = lat1 * RAD, p2 = lat2 * RAD, dl = (lon2 - lon1) * RAD;
  const y = Math.sin(dl) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) / RAD) + 360) % 360;
}

/** Makes forward and up unit and at right angles (forward kept). */
export function orthonormal(v: View): View {
  const fwd = normalize(v.fwd);
  let right = cross(fwd, v.up);
  if (len(right) < 1e-9) right = cross(fwd, Math.abs(fwd[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
  right = normalize(right);
  return { pos: v.pos, fwd, up: cross(right, fwd), fov: v.fov };
}

export const rightOf = (v: View): Vec3 => normalize(cross(v.fwd, v.up));
export const altitude = (v: View): number => len(v.pos) - R_EARTH;
/** Longitude and latitude (degrees) under the camera. */
export function under(v: View): [number, number] {
  const p = normalize(v.pos);
  return [Math.atan2(p[1], p[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD];
}
/** The heading (degrees from north, clockwise) and pitch (degrees, down negative) of the view where it is. */
export function headingPitch(v: View): [number, number] {
  const { east, north, up } = localFrame(v.pos);
  const pitch = Math.asin(Math.max(-1, Math.min(1, dot(v.fwd, up)))) / RAD;
  // (Straight down, the heading is the way the top of the picture points.)
  const d = Math.abs(pitch) > 89 ? v.up : v.fwd;
  return [((Math.atan2(dot(d, east), dot(d, north)) / RAD) + 360) % 360, pitch];
}

/** Rotates a vector about a unit axis by an angle (radians). */
export function rotate(v: Vec3, axis: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return add(add(scale(v, c), scale(cross(axis, v), s)), scale(axis, dot(axis, v) * (1 - c)));
}
const rotateView = (v: View, axis: Vec3, a: number): View =>
  orthonormal({ pos: rotate(v.pos, axis, a), fwd: rotate(v.fwd, axis, a), up: rotate(v.up, axis, a), fov: v.fov });

/** The ray through a screen point (pixels from the top left), as the shader makes it (horizontal field of view). */
export function rayThrough(v: View, W: number, H: number, x: number, y: number): Vec3 {
  const t = Math.tan((v.fov * RAD) / 2);
  const nx = (x - W / 2) / (W / 2), ny = (H / 2 - y) / (W / 2);
  return normalize(add(v.fwd, add(scale(rightOf(v), nx * t), scale(v.up, ny * t))));
}

/**
 * Where places are on a picture of a view `W` by `H` (rayThrough's inverse, D445): for a place (degrees, km above the
 * ground) its point (pixels from the top left) and how squarely the ground there faces the camera (1 straight on, 0
 * edge-on, below 0 turned away: on the far side of the sphere), or null when it is behind the camera. `on` says
 * whether a point of the picture shows the globe (rather than the sky).
 */
export type Projector = ((lonDeg: number, latDeg: number, altKm?: number) => [number, number, number] | null) & {
  on: (x: number, y: number) => boolean;
  /** (D671) The place under a point (degrees; null: the sky; `near`: the place of the rim nearest to it instead). */
  under: (x: number, y: number, near?: boolean) => [number, number] | null;
  /** (D671) Another one for another picture. */
  key: string;
};
export function projector(v: View, W: number, H: number): Projector {
  const right = rightOf(v), t = Math.tan((v.fov * RAD) / 2), half = W / 2;
  const at = ((lonDeg: number, latDeg: number, altKm = 0) => {
    const p = placePoint(lonDeg, latDeg, altKm);
    const d = sub(p, v.pos);
    const z = dot(d, v.fwd);
    if (z <= 1e-6) return null;
    const x = half + (dot(d, right) / z / t) * half, y = H / 2 - (dot(d, v.up) / z / t) * half;
    return [x, y, -dot(normalize(p), d) / len(d)];
  }) as Projector;
  const c = dot(v.pos, v.pos) - R_EARTH * R_EARTH;
  at.on = (x, y) => {
    const d = rayThrough(v, W, H, x, y), b = dot(v.pos, d);
    return b < 0 && b * b - c >= 0;
  };
  at.under = (x, y, near = false) => {
    const on = at.on(x, y);
    if (!on && !near) return null;
    // (Of the rim, a little within it: what is there is seen.)
    const p = grabPoint(v.pos, rayThrough(v, W, H, x, y)), q = on ? p : normalize(add(p, scale(normalize(v.pos), 0.02)));
    return [Math.atan2(q[1], q[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, q[2]))) / RAD];
  };
  at.key = [v.pos, v.fwd, v.up, v.fov, W, H].join();
  return at;
}

/** What a view shows of the Earth (D445): see `footprint`. */
export interface Footprint {
  /** Degrees: west may be below -180 and east above 180 (longitudes run on round the camera's). */
  west: number; east: number; south: number; north: number;
  /** All the way round (a pole in view, or more than a turn): west -180, east 180. */
  round: boolean;
  /** The most pixels a radian of the ground takes on the picture (where the ground is nearest, as if faced). */
  perRad: number;
}

/**
 * What a view `W` by `H` shows of the Earth (D445), for drawing the map's sharper picture of it: the box of longitudes
 * and latitudes in view, read where rays across the picture meet the ground (with all that faces the camera where the
 * rim is in view), and how many pixels a radian of the ground takes there at most. Null when the Earth is not in view.
 */
export function footprint(v: View, W: number, H: number, n = 12): Footprint | null {
  const f = W / 2 / Math.tan((v.fov * RAD) / 2), R = R_EARTH, d = len(v.pos);
  const [lon0, lat0] = under(v);
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity, perRad = 0, misses = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    const dir = rayThrough(v, W, H, (i / n) * W, (j / n) * H);
    const b = dot(v.pos, dir), disc = b * b - (d * d - R * R), t = -b - Math.sqrt(Math.max(0, disc));
    if (disc < 0 || t <= 0) { misses++; continue; }
    const p = add(v.pos, scale(dir, t));
    const lon = Math.atan2(p[1], p[0]) / RAD, lat = Math.asin(Math.max(-1, Math.min(1, p[2] / R))) / RAD;
    const ul = lon0 + ((((lon - lon0 + 540) % 360) + 360) % 360) - 180;
    west = Math.min(west, ul); east = Math.max(east, ul); south = Math.min(south, lat); north = Math.max(north, lat);
    perRad = Math.max(perRad, (R * f) / t);
  }
  if (misses > (n + 1) * (n + 1) - 1 && !Number.isFinite(west)) {
    // (No ray met the ground: the Earth may still be in view, small, between them.)
    const p = projector(v, W, H)(lon0, lat0);
    if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) return null;
    west = east = lon0; south = north = lat0;
    perRad = (R * f) / Math.max(1, d - R);
  }
  let round = false;
  if (misses) {
    // The rim is in view: the cap of all that faces the camera may be.
    const cap = Math.acos(Math.min(1, R / d)) / RAD;
    south = Math.max(-90, Math.min(south, lat0 - cap)); north = Math.min(90, Math.max(north, lat0 + cap));
    if (lat0 + cap >= 89.999 || lat0 - cap <= -89.999) round = true;
    else {
      const half = Math.asin(Math.min(1, Math.sin(cap * RAD) / Math.cos(lat0 * RAD))) / RAD;
      west = Math.min(west, lon0 - half); east = Math.max(east, lon0 + half);
    }
  }
  // (A pole in view: all the way round.)
  const at = projector(v, W, H);
  for (const lat of [90, -90]) {
    const p = at(0, lat);
    if (p && p[2] > 0 && p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H) { round = true; if (lat > 0) north = 90; else south = -90; }
  }
  if (round || east - west >= 360) return { west: -180, east: 180, south, north, round: true, perRad };
  return { west, east, south, north, round: false, perRad };
}

/**
 * Where a ray meets the Earth's sphere (radius R), as a unit vector from the centre; where it misses, the point on
 * the globe's rim nearest to it (so that dragging past the edge still turns the globe).
 */
export function grabPoint(pos: Vec3, dir: Vec3, R = R_EARTH): Vec3 {
  const b = dot(pos, dir), c = dot(pos, pos) - R * R, disc = b * b - c;
  if (disc >= 0 && -b - Math.sqrt(disc) > 0) return normalize(add(pos, scale(dir, -b - Math.sqrt(disc))));
  return normalize(add(pos, scale(dir, Math.max(-b, 0))));
}

/**
 * A drag from one screen point to another: the camera turns about the Earth's centre so that the ground first under
 * the pointer is under it again.
 */
export function drag(v: View, W: number, H: number, x0: number, y0: number, x1: number, y1: number): View {
  const a = grabPoint(v.pos, rayThrough(v, W, H, x0, y0));
  const b = grabPoint(v.pos, rayThrough(v, W, H, x1, y1));
  const axis = cross(b, a), s = len(axis);
  if (s < 1e-12) return v;
  return rotateView(v, scale(axis, 1 / s), Math.atan2(s, dot(a, b)));
}

/** Looking around from where the camera is: `dx`, `dy` in pixels (right-drag). */
export function look(v: View, W: number, dx: number, dy: number): View {
  const k = ((v.fov * RAD) / W) * 0.9;
  const up = normalize(v.pos);
  let out = orthonormal({ ...v, fwd: rotate(v.fwd, up, -dx * k), up: rotate(v.up, up, -dx * k) });
  const r = rightOf(out);
  const tilted = orthonormal({ ...out, fwd: rotate(out.fwd, r, -dy * k), up: rotate(out.up, r, -dy * k) });
  // (Not over the top: the view stays between straight down and straight up.)
  if (dot(tilted.up, up) > 0.02) out = tilted;
  return out;
}

/**
 * Closer or further, by a share of the height (`steps` > 0 closer; a wheel notch is about 1). Moves along the line
 * from the Earth's centre, so the view's direction is kept. (D448) No further than `top` (km): beyond the Moon's
 * distance (MAX_ALT), out to the galaxy where the world allows, nearly twice as far a notch.
 */
export function zoom(v: View, steps: number, top = MAX_ALT): View {
  const alt = altitude(v);
  const next = Math.max(MIN_ALT, Math.min(Math.max(top, MIN_ALT), alt * Math.pow(alt >= MAX_ALT * 0.999 ? 0.55 : 0.85, steps)));
  return { ...v, pos: scale(normalize(v.pos), R_EARTH + next) };
}

/**
 * Flying for `dt` seconds with keys held: `move` [ahead, right, up], each -1, 0 or 1. The speed is a share of the
 * height a second (so a flight feels the same over the rooftops and beyond the Moon); `fast` four times it.
 */
export function fly(v: View, move: Vec3, dt: number, fast = false): View {
  const alt = Math.max(altitude(v), MIN_ALT);
  const speed = alt * 0.6 * (fast ? 4 : 1);
  const up = normalize(v.pos), right = rightOf(v);
  // (Ahead keeps its height: the forward direction along the ground, unless looking straight down.)
  let ahead = sub(v.fwd, scale(up, dot(v.fwd, up)));
  ahead = len(ahead) < 1e-6 ? v.up : normalize(ahead);
  const d = add(add(scale(ahead, move[0]), scale(right, move[1])), scale(up, move[2]));
  if (len(d) < 1e-9) return v;
  let pos = add(v.pos, scale(normalize(d), speed * dt));
  const r = len(pos);
  // (No further out than the Moon's distance, or than it is when the wheel took it further, D448.)
  pos = scale(pos, Math.max(R_EARTH + MIN_ALT, Math.min(R_EARTH + Math.max(MAX_ALT, alt), r)) / r);
  // (The view turns with the ground under it, so that flying round the Earth keeps the horizon level.)
  const axis = cross(normalize(v.pos), normalize(pos)), s = len(axis);
  const turned = s > 1e-12 ? rotateView({ ...v, pos: v.pos }, scale(axis, 1 / s), Math.asin(Math.min(1, s))) : v;
  return { ...turned, pos };
}

/** Eases from one view to another (t 0 to 1): along the globe at a height that rises and falls, the look turned. */
export function between(a: View, b: View, t: number): View {
  const e = t * t * (3 - 2 * t);
  const pa = normalize(a.pos), pb = normalize(b.pos);
  const ha = altitude(a), hb = altitude(b);
  const arc = Math.acos(Math.max(-1, Math.min(1, dot(pa, pb))));
  // (A long way round climbs, so the globe is seen turning rather than the ground rushing by.)
  // (No higher than the Moon's distance: from far out, D448, the height falls smoothly as it is.)
  const lift = Math.min(1, arc / 1.2) * Math.min(MAX_ALT, Math.max(ha, hb, 4000)) * 0.8 * Math.sin(Math.PI * e);
  const h = Math.exp(Math.log(Math.max(ha, MIN_ALT)) * (1 - e) + Math.log(Math.max(hb, MIN_ALT)) * e) + lift;
  const slerp = (u: Vec3, w: Vec3) => {
    const om = Math.acos(Math.max(-1, Math.min(1, dot(u, w))));
    if (om < 1e-6) return normalize(add(scale(u, 1 - e), scale(w, e)));
    return normalize(add(scale(u, Math.sin((1 - e) * om) / Math.sin(om)), scale(w, Math.sin(e * om) / Math.sin(om))));
  };
  const pos = scale(slerp(pa, pb), R_EARTH + h);
  // (The way of looking is turned in the ground's own terms (east, north, up) where the camera is, so that a move to a
  // place far round the globe does not look away into space on the way.)
  const toLocal = (p: Vec3, d: Vec3): Vec3 => { const f = localFrame(p); return [dot(d, f.east), dot(d, f.north), dot(d, f.up)]; };
  const fromLocal = (p: Vec3, l: Vec3): Vec3 => { const f = localFrame(p); return add(add(scale(f.east, l[0]), scale(f.north, l[1])), scale(f.up, l[2])); };
  const fwd = fromLocal(pos, slerp(toLocal(a.pos, a.fwd), toLocal(b.pos, b.fwd)));
  const up = fromLocal(pos, slerp(toLocal(a.pos, a.up), toLocal(b.pos, b.up)));
  if (t >= 1) return b;
  return orthonormal({ pos, fwd, up, fov: a.fov + (b.fov - a.fov) * e });
}

/** Whether a view is sound (finite, its vectors unit), for views read back from storage. */
export function sound(v: unknown): v is View {
  const ok = (x: unknown) => Array.isArray(x) && x.length === 3 && x.every((n) => Number.isFinite(n));
  const o = v as View;
  return !!o && ok(o.pos) && ok(o.fwd) && ok(o.up) && Number.isFinite(o.fov) && o.fov >= 1 && o.fov < 150
    && len(o.pos) > R_EARTH && Math.abs(len(o.fwd) - 1) < 1e-3 && Math.abs(len(o.up) - 1) < 1e-3;
}

// ---------------------------------------------------------------- views of the Sun and the Moon (D446)
/** A position or direction on the sky's axes (equatorial, km) in the Earth's own axes, at sidereal time `g`. */
export const onEarthAxes = (v: Vec3, g: number): Vec3 => { const c = Math.cos(g), s = Math.sin(g); return [c * v[0] + s * v[1], -s * v[0] + c * v[1], v[2]]; };

/** The Sun and the Moon on the Earth's own axes at a moment (km from the Earth's centre). */
export function skyAt(time: number): { sun: Vec3; moon: Vec3 } {
  const m = moment(new Date(time));
  return { sun: onEarthAxes(m.sun, m.gmst), moon: onEarthAxes(m.moon, m.gmst) };
}

/** A view from `pos` looking at `target`, with `across` lying left to right on the picture where it can (else north up). */
export function viewAt(pos: Vec3, target: Vec3, fov: number, across?: Vec3): View {
  const fwd = normalize(sub(target, pos));
  let right: Vec3 | null = across ? sub(across, scale(fwd, dot(across, fwd))) : null;
  if (!right || len(right) < 1e-9) right = cross(fwd, [0, 0, 1]);
  if (len(right) < 1e-9) right = cross(fwd, [1, 0, 0]);
  right = normalize(right);
  return orthonormal({ pos, fwd, up: cross(right, fwd), fov });
}

/**
 * The Earth and the Moon side by side, lit as they are at that moment: seen from the line through them, beyond the
 * one nearer the Sun (so the Sun is behind the camera and both show their day sides), a little off the line toward it;
 * far enough that the Moon looks smaller than the Earth (from 300,000 km beyond the Moon, or 400,000 beyond the Earth).
 */
export function moonView(time: number): View {
  const { sun, moon } = skyAt(time);
  const e = normalize(moon), s = normalize(sun);
  let w = sub(s, scale(e, dot(s, e)));
  w = len(w) < 1e-6 ? normalize(cross([0, 0, 1], e)) : normalize(w);
  const off = (g: number, along: Vec3) => normalize(add(scale(along, Math.cos(g * RAD)), scale(w, Math.sin(g * RAD))));
  // (Beyond the Moon: the Moon near, the Earth past it. Beyond the Earth: the Earth near, the Moon small beyond.)
  const pos = dot(e, s) > 0 ? add(moon, scale(off(6.5, e), 300000)) : scale(off(5, scale(e, -1)), 400000);
  const toE = normalize(scale(pos, -1)), toM = normalize(sub(moon, pos));
  const rE = Math.asin(Math.min(1, R_EARTH / len(pos))), rM = Math.asin(Math.min(1, R_MOON / len(sub(moon, pos))));
  const sep = Math.acos(Math.max(-1, Math.min(1, dot(toE, toM))));
  const fov = Math.max(6, Math.min(90, ((sep + 2 * Math.max(rE, rM)) * 1.3) / RAD));
  return viewAt(pos, add(pos, normalize(add(toE, toM))), fov, sub(toM, toE));
}

/**
 * (D1250) The moment within the 24 hours from `from` when a sun whose height over a place is `high` (degrees) stands some 40 degrees
 * up there and rises; or (`dark`) is well down after setting. Null: at `now` it is day (night) there already, or never in that time.
 */
export function hourBy(high: (t: number) => number, now: number, from: number, dark = false): number | null {
  const fits = (h: number) => (dark ? h < -8 : h > 6), goal = dark ? -32 : 40;
  if (fits(high(now))) return null;
  let best: number | null = null, off = Infinity;
  for (let i = 0; i < 144; i++) {
    const t = from + i * 600_000, h = high(t), o = Math.abs(h - goal) + (high(t + 60_000) < h === dark ? 0 : 5);
    if (fits(h) && o < off) { best = t; off = o; }
  }
  return best;
}
/** A sunrise from the Space Station's height: over the night side, the Sun just over the Earth's rim, ahead. */
export function sunriseView(time: number): View {
  const { sun } = skyAt(time);
  const s = normalize(sun);
  return sunriseOver(Math.atan2(s[1], s[0]) / RAD, Math.asin(s[2]) / RAD);
}

/** (D447) A sunrise over any world's rim, given where its Sun stands overhead (the camera in the Earth's units). */
export function sunriseOver(sLon: number, sLat: number): View {
  const alt = 420, dip = Math.acos(R_EARTH / (R_EARTH + alt)) / RAD;
  // (West of the place under the Sun lies the morning: there the Sun is about to rise. It stands 0.6° over the rim.)
  const [lon, lat] = travel(sLon, sLat, 270, 90 + dip - 0.6);
  return overPlace(lon, lat, alt, bearingTo(lon, lat, sLon, sLat), -(dip - 0.6) - 8, 74);
}

/** An eclipse as the globe finds it (eclipses.ts): which, when, where it is greatest. */
export interface EclipseAt { kind: 'solar' | 'lunar'; time: number; lon: number; lat: number }

/**
 * An eclipse seen from space (the Sun's: the Moon's shadow on the day side, from above where it is greatest; the
 * Moon's: the Moon in the Earth's shadow, from near it) or from the ground (where it is greatest: the Sun hidden by the
 * Moon, its corona round it; the Moon overhead, red: through a long lens, the Sun or the Moon a fifth of the picture across).
 */
export function eclipseView(e: EclipseAt, from: 'space' | 'ground'): View {
  const { sun, moon } = skyAt(e.time);
  if (e.kind === 'solar') {
    if (from === 'space') return overPlace(e.lon, e.lat, 12000, 0, -90, 50);
    const pos = placePoint(e.lon, e.lat, 1);
    const toSun = normalize(sub(sun, pos));
    return viewAt(pos, sun, 3, cross(toSun, normalize(pos)));
  }
  if (from === 'space') return viewAt(sub(moon, scale(normalize(moon), 40000)), moon, 10);
  const pos = placePoint(e.lon, e.lat, 1);
  return viewAt(pos, moon, 2.5, cross(normalize(sub(moon, pos)), [0, 0, 1]));
}
