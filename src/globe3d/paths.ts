// Camera paths (D405): the camera carried along by the clock or by the seconds of the screen, to watch and to film.
// Each is a pure function of where it began, so that a film's frame is the same however long it takes to draw. Views
// are on the world's own axes in the Earth's units, as every view of the globe (camera.ts); a path's own motion is
// kept among the stars (the world turns under it as the clock runs).
//
//   - Round the world ('orbit'): about the world's axis, one turn in ORBIT_SECONDS of the screen, the camera going
//     west, so that the world is seen turning the way it turns.
//   - The station's orbit ('station'): 420 km up, 51.6° to the equator, going east (as the Space Station), round in
//     the time its world's gravity gives so low an orbit (the Earth's 93 minutes), by the clock; looking as the camera
//     looked, near the ground (ahead or back along the track, as the station's cameras do), else ahead with the horizon
//     high in the picture; looking around (right-drag) turns the look and keeps the orbit.
//   - Over the Moon's shadow ('shadow'): 9,000 km over where the shadow falls in an eclipse of the Sun, by the clock.
//   - Out ('out'): straight back from the world, ten times further every OUT_DECADE seconds of the screen, out to the
//     galaxy; the world is turned to the middle of the picture over the first ten-fold; far out (from a tenth of a
//     light-year) the camera swings round to see the galaxy from above and behind the Sun, and turns to its middle.
import { add, sub, scale, dot, cross, len, normalize, moment, R_EARTH, type Vec3 } from './astro.ts';
import * as C from './camera.ts';
import { toWorld, toOwn, type World } from './worlds.ts';
import type { Mat3 } from './renderer.ts';
import { shadowPlace } from './eclipses.ts';
import { OUT_KM, FAR_KM, LY_KM, GALACTIC, SUN_FROM_CENTRE_LY } from './far.ts';

export { OUT_KM };

const RAD = Math.PI / 180;

export type PathKind = 'still' | 'orbit' | 'station' | 'shadow' | 'out';

/** One turn round the world in this many seconds of the screen. */
export const ORBIT_SECONDS = 48;
/** The station's height (km, in the Earth's units) and its orbit's tilt to the equator (degrees). */
export const STATION_KM = 420, STATION_TILT = 51.6;
/** The height over the Moon's shadow (km). */
export const SHADOW_KM = 9000;
/** Ten times further every this many seconds of the screen, out to OUT_KM. */
export const OUT_DECADE = 2;

/** The clock's speed a path is watched at when the clock is stopped (0: the path moves by itself). */
export const PATH_SPEED: Record<PathKind, number> = { still: 0, orbit: 0, station: 60, shadow: 600, out: 0 };

/**
 * A station's orbit: where it starts and the way it goes (unit vectors on the world's axes at the start), the start's
 * moment and axes, its period (ms); and the way the camera looks on it: forward and up as parts of the station's own
 * directions (ahead along the track, to its right, up), and the camera's field of view.
 */
export interface StationOrbit { p0: Vec3; d0: Vec3; t0: number; f0: Mat3; period: number; look: { fwd: Vec3; up: Vec3; fov: number } }

/** Near the ground (below this height, km) the station keeps the way the camera looks; from further, it looks ahead. */
const NEAR_KM = 2500;

/**
 * The galaxy as seen from a world when a path out begins (directions on the world's own axes then): the way to its
 * middle and its north pole; and the world's size against the Earth's (views are in the Earth's units).
 */
export interface Galaxy { centre: Vec3; pole: Vec3; k: number }

/** Where a path began: its kind, the view and the moment, the world's axes then; for the station its orbit, out the galaxy. */
/** (`topKm`, D399: how far a path out goes, in true km from the ground; the whole way where it is not said.) */
export interface PathStart { kind: PathKind; view: C.View; time: number; f0: Mat3; station?: StationOrbit; galaxy?: Galaxy; topKm?: number }

/** A world's axes at a moment (ms). */
export const axesAt = (w: World, time: number): Mat3 => w.axes(moment(new Date(time)).jdTT).frame;

/** A view on the world's axes at one moment (`f0`) carried to its axes at another (`f`): kept still among the stars. */
export function carry(v: C.View, f0: Mat3, f: Mat3): C.View {
  const m = (x: Vec3) => toOwn(f, toWorld(f0, x));
  return { pos: m(v.pos), fwd: m(v.fwd), up: m(v.up), fov: v.fov };
}

/**
 * A view as the clock moves from `t0` to `t1` (ms): near the world it turns with it, as ever (the world still, the sky
 * going round); past the Moon it stays where it is among the stars and the world turns under it. From there the world
 * is a speck, and the sky, the galaxy too, would otherwise wheel round once a day (D405).
 */
export function amongStars(v: C.View, w: World, t0: number, t1: number): C.View {
  if (t0 === t1 || len(v.pos) * (w.R / R_EARTH) <= FAR_KM) return v;
  return C.orthonormal(carry(v, axesAt(w, t0), axesAt(w, t1)));
}

/** A view turned about the world's axis by `a` radians (its own z). */
function turnZ(v: C.View, a: number): C.View {
  const c = Math.cos(a), s = Math.sin(a), t = (p: Vec3): Vec3 => [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]];
  return C.orthonormal({ pos: t(v.pos), fwd: t(v.fwd), up: t(v.up), fov: v.fov });
}

/** Round the world: the view turned west about its axis, `seconds` into the path. */
export const orbitView = (v: C.View, seconds: number): C.View => turnZ(v, (-2 * Math.PI * seconds) / ORBIT_SECONDS);

/**
 * The station's orbit begun from a view: from the place under the camera (or the orbit's nearest turn, beyond the
 * latitudes it reaches), going east at its tilt, north-east or south-east as the camera looks nearer; its period from
 * the world's size and gravity (a circle: 2π √(r³ / g R²)).
 */
export function stationOrbit(v: C.View, time: number, w: World): StationOrbit {
  const i = STATION_TILT * RAD;
  const p1 = normalize(v.pos);
  const lon = Math.atan2(p1[1], p1[0]), lat = Math.max(-i + 1e-6, Math.min(i - 1e-6, Math.asin(Math.max(-1, Math.min(1, p1[2])))));
  const p0: Vec3 = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  const { east, north } = C.localFrame(p0);
  // The way the camera looks, along the ground (its up when it looks straight down).
  let ahead = sub(v.fwd, scale(p0, dot(v.fwd, p0)));
  if (len(ahead) < 1e-3) ahead = sub(v.up, scale(p0, dot(v.up, p0)));
  const want = Math.atan2(dot(ahead, east), dot(ahead, north));
  // (Its track along the way the camera looks, ahead or back.)
  const a1 = Math.asin(Math.min(1, Math.cos(i) / Math.cos(lat))), a2 = Math.PI - a1;
  const off = (a: number) => { const d = Math.abs(Math.atan2(Math.sin(a - want), Math.cos(a - want))); return Math.min(d, Math.PI - d); };
  const a = off(a1) <= off(a2) ? a1 : a2;
  const d0 = normalize(add(scale(north, Math.cos(a)), scale(east, Math.sin(a))));
  const r = (R_EARTH + STATION_KM) * (w.R / R_EARTH) * 1000, R = w.R * 1000;
  const o: StationOrbit = { p0, d0, t0: time, f0: axesAt(w, time), period: 2 * Math.PI * Math.sqrt((r * r * r) / (Math.max(0.01, w.gravity) * R * R)) * 1000, look: AHEAD };
  return C.altitude(v) < NEAR_KM ? { ...o, look: lookOn(o, v, time, w) } : o;
}

/** Ahead along the track, down past the horizon (its dip from the station's height) by 12°: the ground below, the sky at the picture's top. */
const AHEAD = (() => {
  const p = -(Math.acos(R_EARTH / (R_EARTH + STATION_KM)) + 12 * RAD);
  return { fwd: [Math.cos(p), 0, Math.sin(p)] as Vec3, up: [-Math.sin(p), 0, Math.cos(p)] as Vec3, fov: 74 };
})();

/** The station's own directions at a moment (on the world's axes then): ahead along its track, to its right, up. */
function stationAxes(o: StationOrbit, time: number, w: World): { ahead: Vec3; right: Vec3; up: Vec3 } {
  const th = (2 * Math.PI * (time - o.t0)) / o.period, c = Math.cos(th), s = Math.sin(th);
  // (The orbit stays where it is among the stars; the world turns under it.)
  const f = axesAt(w, time), own = (x: Vec3) => toOwn(f, toWorld(o.f0, x));
  const up = normalize(own(add(scale(o.p0, c), scale(o.d0, s))));
  const ahead = normalize(own(add(scale(o.p0, -s), scale(o.d0, c))));
  return { ahead, right: cross(ahead, up), up };
}

/** The way a view looks, as parts of the station's own directions at a moment: what the station keeps as it flies on. */
export function lookOn(o: StationOrbit, v: C.View, time: number, w: World): StationOrbit['look'] {
  const a = stationAxes(o, time, w), parts = (d: Vec3): Vec3 => [dot(d, a.ahead), dot(d, a.right), dot(d, a.up)];
  return { fwd: parts(v.fwd), up: parts(v.up), fov: v.fov };
}

/** The view from the station at a moment: over its place on the orbit, looking as its look says. */
export function stationView(o: StationOrbit, time: number, w: World): C.View {
  const a = stationAxes(o, time, w), from = (q: Vec3) => add(add(scale(a.ahead, q[0]), scale(a.right, q[1])), scale(a.up, q[2]));
  return C.orthonormal({ pos: scale(a.up, R_EARTH + STATION_KM), fwd: from(o.look.fwd), up: from(o.look.up), fov: o.look.fov });
}

/** Over the Moon's shadow at a moment (the Earth's): looking straight down on it, north up. */
export function shadowView(time: number): C.View {
  const [lon, lat] = shadowPlace(time);
  return C.overPlace(lon, lat, SHADOW_KM, 0, -90, 50);
}

const smooth = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The way between two unit vectors, `t` of the way round. */
function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const om = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
  if (om < 1e-6) return normalize(add(scale(a, 1 - t), scale(b, t)));
  if (Math.PI - om < 1e-6) {
    // (Opposite ways: round by any way at right angles.)
    const side = normalize(cross(a, Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
    return normalize(add(scale(a, Math.cos(t * Math.PI)), scale(side, Math.sin(t * Math.PI))));
  }
  return normalize(add(scale(a, Math.sin((1 - t) * om) / Math.sin(om)), scale(b, Math.sin(t * om) / Math.sin(om))));
}

/** The galaxy seen from a world at a moment: its middle and pole on the world's own axes (`f` its axes then). */
export function galaxyFrom(f: Mat3, w: World): Galaxy {
  return { centre: normalize(toOwn(f, GALACTIC[0])), pole: normalize(toOwn(f, GALACTIC[2])), k: w.R / R_EARTH };
}

/** How far out goes (`km`: no further than that, D399), in the Earth's units of a world `k` times its size. */
export const outTop = (k = 1, km = OUT_KM) => Math.min(km, OUT_KM) / k;

/**
 * Out: `seconds` into the path, the camera straight back from the world's middle, ten times further every `decade`
 * seconds (no further than OUT_KM), turned over the first ten-fold to look at the world's middle. With the galaxy
 * (`g`), far out it swings round to see the galaxy from above and behind the Sun (60° over its plane, on the side away
 * from its middle) between a tenth of a light-year and 10,000, and turns to look at the galaxy's middle, its north up.
 */
export function outView(v: C.View, seconds: number, decade = OUT_DECADE, g?: Galaxy, topKm?: number): C.View {
  const top = outTop(g?.k, topKm);
  const h0 = Math.max(C.altitude(v), C.MIN_ALT), h = Math.min(top, h0 * Math.pow(10, Math.max(0, seconds) / decade));
  const r = normalize(v.pos), down = scale(r, -1);
  const t = Math.min(1, Math.max(0, seconds) / decade), e = t * t * (3 - 2 * t);
  const axis = cross(v.fwd, down), s = len(axis), angle = Math.atan2(s, dot(v.fwd, down)) * e;
  const turned = s > 1e-9 ? { fwd: C.rotate(v.fwd, scale(axis, 1 / s), angle), up: C.rotate(v.up, scale(axis, 1 / s), angle) } : { fwd: v.fwd, up: v.up };
  const near = C.orthonormal({ pos: scale(r, R_EARTH + h), fwd: turned.fwd, up: turned.up, fov: v.fov });
  // (Distances in true km: the swing and the turn happen at the same true distances round any world.)
  const L = Math.log10(Math.max(1, h * (g?.k ?? 1)));
  const a = g ? smooth(L, 12, 17) : 0;
  if (!g || a <= 0) return near;
  const where = slerp(r, normalize(add(scale(g.pole, Math.sin(60 * RAD)), scale(g.centre, -Math.cos(60 * RAD)))), a);
  const pos = scale(where, R_EARTH + h);
  // Looking at the world (and the Sun beside it), then at the galaxy's middle.
  const b = smooth(L, 16.5, 18), at = scale(g.centre, (b * SUN_FROM_CENTRE_LY * LY_KM) / g.k);
  const fwd = normalize(sub(at, pos));
  // (Its up turned from the camera's to the galaxy's north, about the way it looks.)
  const flat = (x: Vec3) => { const y = sub(x, scale(fwd, dot(x, fwd))); return len(y) < 1e-9 ? null : normalize(y); };
  const u0 = flat(near.up) ?? flat(g.pole) ?? near.up, u1 = flat(g.pole) ?? u0;
  return C.orthonormal({ pos, fwd, up: slerp(u0, u1, a), fov: v.fov });
}

/** Whether a path out has come as far as it goes (and stays there). */
export function outDone(p: PathStart, seconds: number, decade = OUT_DECADE): boolean {
  const h0 = Math.max(C.altitude(p.view), C.MIN_ALT);
  return seconds > decade * Math.log10(Math.max(1, outTop(p.galaxy?.k, p.topKm) / h0)) + 0.5;
}

/** A path begun from a view at a moment on a world. */
export function startPath(kind: PathKind, view: C.View, time: number, w: World, topKm?: number): PathStart {
  const f0 = axesAt(w, time);
  return { kind, view, time, f0, station: kind === 'station' ? stationOrbit(view, time, w) : undefined, galaxy: kind === 'out' ? galaxyFrom(f0, w) : undefined, topKm: kind === 'out' ? topKm : undefined };
}

/** The view a path gives at a moment of the clock, `seconds` of the screen after it began. */
export function pathView(p: PathStart, time: number, seconds: number, w: World, decade = OUT_DECADE): C.View {
  switch (p.kind) {
    case 'orbit': return carry(orbitView(p.view, seconds), p.f0, axesAt(w, time));
    case 'station': return stationView(p.station ?? stationOrbit(p.view, p.time, w), time, w);
    case 'shadow': return shadowView(time);
    case 'out': return carry(outView(p.view, seconds, decade, p.galaxy, p.topKm), p.f0, axesAt(w, time));
    // (Still: as the camera is on the screen, past the Moon kept among the stars.)
    default: return amongStars(p.view, w, p.time, time);
  }
}

/** Whether a path moves by itself (with the clock stopped). */
export const movesAlone = (k: PathKind): boolean => k === 'orbit' || k === 'out';
