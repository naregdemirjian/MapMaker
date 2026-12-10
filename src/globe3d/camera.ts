// The globe's free camera (D401): kept on the Earth's own axes (it stays over the same land as time runs; the Sun
// moves), so every view is a place, a height and a way of looking. Pure functions, no drawing.
//
//   - drag: the ground under the pointer follows it (at any height: from far, the whole globe turns like a ball);
//   - right-drag (or Shift): look around from where the camera is;
//   - scroll: come closer or go back, by a share of the height (smooth from the ground to beyond the Moon);
//   - keys: fly (W/S ahead and back, A/D to the sides, R/F up and down; Shift faster), at a speed set by the height.
import { add, sub, scale, dot, cross, len, normalize, R_EARTH, type Vec3 } from './astro.ts';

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
 * from the Earth's centre, so the view's direction is kept.
 */
export function zoom(v: View, steps: number): View {
  const alt = altitude(v);
  const next = Math.max(MIN_ALT, Math.min(MAX_ALT, alt * Math.pow(0.85, steps)));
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
  pos = scale(pos, Math.max(R_EARTH + MIN_ALT, Math.min(R_EARTH + MAX_ALT, r)) / r);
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
  const lift = Math.min(1, arc / 1.2) * Math.max(ha, hb, 4000) * 0.8 * Math.sin(Math.PI * e);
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
  return !!o && ok(o.pos) && ok(o.fwd) && ok(o.up) && Number.isFinite(o.fov) && o.fov > 5 && o.fov < 150
    && len(o.pos) > R_EARTH && Math.abs(len(o.fwd) - 1) < 1e-3 && Math.abs(len(o.up) - 1) < 1e-3;
}
