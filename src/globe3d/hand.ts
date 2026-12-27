// (D1256) The hand on the camera, the same wherever the pointer is: round what is selected (the left button), sideways, up and
// down (the right one), forward and back (the middle one); and with nothing selected, free: it turns on the spot and flies where
// it looks. Pure functions, no drawing. As every view of the globe (camera.ts): on the world's turning axes, in the Earth's units.
import { add, cross, dot, len, normalize, scale, sub, type Vec3 } from './astro.ts';
import { MIN_ALT, orthonormal, rightOf, rotate, type View } from './camera.ts';

const RAD = Math.PI / 180;
/** What the camera goes round: its middle and its radius. */
export interface About { at: Vec3; R: number }
/** No drag turns faster than this (radians, over the picture's whole width): far off, a drag across it is some two thirds of a turn. */
const FASTEST = 4;
/** The camera stays so far from the poles of what it goes round, and its look from straight up and down (radians). */
const POLE = 0.035;

/** How far the look is tilted toward an axis the camera is level to (radians), and that kept from its ends (a look beyond them already comes back, never further). */
const tiltOf = (v: View, axis: Vec3): number => Math.atan2(dot(v.fwd, axis), dot(v.up, axis));
const held = (tilt: number): number => Math.max(POLE - Math.PI / 2, Math.min(Math.PI / 2 - POLE, tilt));

/** How wide a dot of a picture `W` wide is, one unit off. */
const dotAt = (v: View, W: number): number => (2 * Math.tan((v.fov * RAD) / 2)) / W;
/** How far the camera is off the nearest ground, of all that is there. */
export const offGround = (v: View, all: readonly About[]): number => Math.max(MIN_ALT, Math.min(...all.map((b) => len(sub(v.pos, b.at)) - b.R)));

/**
 * The upright axis of a drag round something, chosen as the drag begins and kept to its end: the first of `ways` (the world's own
 * axis, the system's) the camera stands level to, so that north stays up; where it is level to none, the way that is up in
 * the picture.
 */
export function uprightRound(v: View, at: Vec3, ways: readonly Vec3[]): Vec3 {
  const u = normalize(sub(v.pos, at)), right = rightOf(v);
  for (const w of ways) if (Math.abs(dot(right, w)) < 0.03 && len(cross(w, u)) > POLE / 2) return dot(v.up, w) < 0 ? scale(w, -1) : w;
  const r = sub(right, scale(u, dot(right, u)));
  return len(r) < 1e-3 ? v.up : normalize(cross(u, r));
}

/**
 * Round what is selected, by a drag of `dx`, `dy` dots: its near side goes with the hand, wherever the pointer is. What the camera
 * sees of it turns; where it stands in the picture, and how far off it is, stay.
 */
export function round(v: View, W: number, dx: number, dy: number, b: About, axis: Vec3): View {
  const off = sub(v.pos, b.at), d = len(off), u = scale(off, 1 / Math.max(d, 1e-12));
  const a = Math.min((Math.max(d - b.R, MIN_ALT) * dotAt(v, W)) / b.R, FASTEST / W);
  // (Up and down about the picture's own level line, so that the camera stays level to the axis however it was moved aside; never
  // over the axis' end, from where left would be right.)
  const right = rightOf(v), tilt = tiltOf(v, axis), down = held(tilt - dy * a) - tilt, high = len(cross(axis, u));
  // (Near that end the same way along the ground is a longer way round.)
  const turn = (x: Vec3): Vec3 => rotate(rotate(x, right, down), axis, (-dx * a) / Math.max(0.35, high));
  return orthonormal({ pos: add(b.at, turn(off)), fwd: turn(v.fwd), up: turn(v.up), fov: v.fov });
}

/** Sideways, up and down: the picture goes with the hand (things as far off as `off` stay under it). */
export function slide(v: View, W: number, dx: number, dy: number, off: number): View {
  const k = dotAt(v, W) * off;
  return { ...v, pos: add(v.pos, add(scale(rightOf(v), -dx * k), scale(v.up, dy * k))) };
}

/** Forward (the hand up) and back (down), the way the camera looks: by a share of how far off things are, so that no drag runs into them. */
export function ahead(v: View, H: number, dy: number, off: number): View {
  const q = (3 * -dy) / H;
  return { ...v, pos: add(v.pos, scale(v.fwd, off * (1 - Math.exp(-q)))) };
}

/** The upright axis of looking about: low over a world its own up, so that the horizon stays level; else the first of `ways` the camera stands level to, or its own up. */
export function uprightHere(v: View, low: Vec3 | null, ways: readonly Vec3[]): Vec3 {
  const right = rightOf(v), level = (w: Vec3) => Math.abs(dot(right, w)) < 0.03 && Math.abs(dot(v.fwd, w)) < 0.985;
  if (low && level(low)) return low;
  for (const w of ways) if (level(w)) return dot(v.up, w) < 0 ? scale(w, -1) : w;
  return v.up;
}

/** The camera turned where it stands, toward where the hand goes. */
export function lookAbout(v: View, W: number, dx: number, dy: number, axis: Vec3): View {
  const k = ((v.fov * RAD) / W) * 0.9, right = rightOf(v), tilt = tiltOf(v, axis), up = held(tilt - dy * k) - tilt;
  const turn = (x: Vec3): Vec3 => rotate(rotate(x, right, up), axis, -dx * k);
  return orthonormal({ ...v, fwd: turn(v.fwd), up: turn(v.up) });
}

/** Flying free for `dt` seconds: `move` [forward, right, up], the way the camera looks; six tenths of how far off things are a second, `fast` four times it. */
export function flyFree(v: View, move: Vec3, dt: number, off: number, fast = false): View {
  const d = add(add(scale(v.fwd, move[0]), scale(rightOf(v), move[1])), scale(v.up, move[2]));
  return len(d) < 1e-9 ? v : { ...v, pos: add(v.pos, scale(normalize(d), off * 0.6 * (fast ? 4 : 1) * dt)) };
}

/** The wheel round something: `steps` closer to it or (under 0) further off, by a share of how far off it is. */
export function closer(v: View, steps: number, b: About): View {
  const off = sub(v.pos, b.at), d = len(off);
  return { ...v, pos: add(b.at, scale(off, (b.R + Math.max(b.R * 0.02, (d - b.R) * Math.pow(0.85, steps))) / d)) };
}

/** A view moved out of any of these it has come into, and no further from the first than `top` (over its ground). */
export function clearOf(v: View, all: readonly About[], top: number): View {
  let pos = v.pos;
  for (const b of all) { const off = sub(pos, b.at), d = len(off), least = b.R + Math.max(MIN_ALT, b.R * 7e-5); if (d < least) pos = add(b.at, scale(d > 1e-9 ? off : scale(v.fwd, -1), least / Math.max(d, 1e-9))); }
  const b = all[0], d = b ? len(sub(pos, b.at)) : 0;
  if (b && d > b.R + top) pos = add(b.at, scale(sub(pos, b.at), (b.R + top) / d));
  return pos === v.pos ? v : { ...v, pos };
}
