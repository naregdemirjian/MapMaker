// The user's own solar system on the globe (step 6, D1150): every star, planet and moon in one space. Numbers only, no
// drawing, and nothing of the project: how one world's globe is turned against another's, so that nothing in the sky
// moves when the world drawn in full changes; the flight from any body to any other; which world is drawn in full; the
// system seen from outside; which names are shown and which parts of the orbits' lines; the list of its worlds.
//
// Places are km from the system's middle, on its own axes (its orbits' plane x-y), as its map has them. A world's globe
// has axes of its own, its star where its year has it (worlds.ts), and bodies.ts turns the whole system onto them. So
// the camera is kept on the system's axes (`Cam`), the one space all worlds share, and is handed to the globe as a view
// of whichever world is drawn (`viewOf`). What the project holds is read by src/ui/globe-system.ts.
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import { ringsFit, type View } from './camera.ts';
import type { Mat3 } from './renderer.ts';
import { aroundAt, lightShares, type Around, type Ball, type BodyOf, type Sun, type SystemOf } from './bodies.ts';
import { lightAt, massOfLight, starRadiusKm } from './light.ts';
import { air as makeAir } from './scene.ts';
import { inventedWorld, toOwn, toWorld, type World } from './worlds.ts';

const { add, sub, scale, dot, cross, len, normalize } = A;
const RAD = Math.PI / 180;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** From 0 to 1 with no jolt at either end (Perlin's: speed and its change both nought there). */
export const ease = (t: number): number => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const NORTH: Vec3 = [0, 0, 1], SAME: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** Some way at right angles to a unit vector, as near `to` as can be. */
function aside(d: Vec3, to: Vec3 = NORTH): Vec3 {
  let s = sub(to, scale(d, dot(to, d)));
  if (len(s) < 1e-6 * len(to)) { const o: Vec3 = Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; s = sub(o, scale(d, dot(o, d))); }
  return normalize(s);
}
/** The angle between two ways (radians; exact also where they nearly meet). */
const apart = (a: Vec3, b: Vec3): number => Math.atan2(len(cross(a, b)), dot(a, b));
/** Two turnings one after the other: `b` first, then `a` (rows as in worlds.ts: toOwn applies one, toWorld undoes it). */
export const after = (a: Mat3, b: Mat3): Mat3 => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j]));
/** A turning undone. */
export const back = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

// ---------------------------------------------------------------- one space, and its worlds' globes
/** A system as a whole: what is in it and where it all is at a moment (as bodies.ts has it, no world in view). */
export type Space = Pick<SystemOf, 'stars' | 'bodies' | 'places'> & {
  /** A star's radius in this space where it is not its own (sizes enlarged; km). */
  starR?(id: number): number | undefined;
  /** (D1209) A body's own radius, where this space shows it larger (sizes enlarged; km). */
  ownR?(id: number): number | undefined;
  /** Every world as well lit as the Earth, wherever it stands: with sizes enlarged the distances are drawn together, so their light would be no truth either, and the far worlds would lie in the dark beside the near ones. For the same reason no world then lights another or throws a shadow on it (the drawing leaves both out). */
  even?: boolean;
  /** Nothing is in it yet: then nor is the light lent to it seen. */
  empty?: boolean;
};
/** One body of a space for what goes by size and place alone: a star, or a ball. */
export interface Disc { id: number; at: Vec3; R: number; star: boolean }

/** Everything in a space at a moment that has a place (a body without one, or with a broken one, is left out). */
export function discsOf(sp: Space, time: number): Disc[] {
  const at = sp.places(time), out: Disc[] = [];
  const put = (id: number, R: number, star: boolean) => { const p = at.get(id); if (p && p.every(Number.isFinite) && R > 0) out.push({ id, at: p, R, star }); };
  for (const s of sp.stars) put(s.id, sp.starR?.(s.id) ?? starRadiusKm(s.lightSun, s.teffK), true);
  for (const b of sp.bodies) put(b.id, b.R, false);
  return out;
}

/** The light a place of the space gets from all its stars (the Earth's sunlight 1), by their own light and distance. */
export function lightIn(sp: Space, place: Vec3, time: number): number {
  const at = sp.places(time);
  if (sp.even) return sp.stars.some((s) => at.has(s.id)) ? 1 : 0;
  return sp.stars.reduce((m, s) => { const p = at.get(s.id); return p ? m + lightAt(s.lightSun, Math.max(len(sub(p, place)), starRadiusKm(s.lightSun, s.teffK))) : m; }, 0);
}

/** From outside the eye is set for so many times the light that falls where it is: the star's glare then leaves the near orbits clear. */
export const OUTSIDE_EYE = 4;
/** The light the eye is set for: at a world (`at`: its place) its day's; outside, by where the camera is. */
export const eyeLight = (sp: Space, at: Vec3, time: number, outside: boolean): number => lightIn(sp, at, time) * (outside && !sp.even ? OUTSIDE_EYE : 1);

/**
 * How far the eye has closed for a star's own face (0 to 1): at a star itself wholly, or it would be a plate of white;
 * over the last part of the way there, and given up again as a flight leaves it.
 */
export const closedFor = (focus: { from: number; to: number; share: number }, star: (id: number) => boolean): number =>
  Math.max(star(focus.to) ? smooth(0.6, 0.92, focus.share) : 0, star(focus.from) ? 1 - smooth(0.05, 0.35, focus.share) : 0);

/** A world of a system as the globe draws it in full: its globe, and the system as it stands round it (`sys.home`: its number there). */
export interface Seat { world: World; sys: SystemOf }

/**
 * How a world stands in the space at a moment: its place, its radius there, and two turnings from the system's axes:
 * to its globe's (`globe`), and on to its own turning ones (`own`), on which the globe keeps its views.
 */
export interface Stand { id: number; at: Vec3; R: number; globe: Mat3; own: Mat3 }

/** Marks far out along the system's three axes: where bodies.ts puts them on a globe tells how it turned the system. */
const MARKS = [-101, -102, -103], FAR_OUT = 1e15;
/**
 * The turning from the system's axes to a world's globe's at a moment: that of `aroundAt` itself, read from where it
 * puts three marks. (So the two can never differ; `aroundAt` could as well hand it out.)
 */
export function turning(s: Seat, time: number): Mat3 {
  const marks: BodyOf[] = MARKS.map((id) => ({ id, name: '', kind: 'planet', R: 0, hue: [1, 1, 1], albedo: 0, surface: 'rock', map: null, around: 0 }));
  const { balls } = aroundAt(s.world, {
    ...s.sys, bodies: marks,
    places: (t) => { const p = new Map(s.sys.places(t)), h = p.get(s.sys.home) ?? [0, 0, 0]; MARKS.forEach((id, i) => { const q: Vec3 = [...h]; q[i] += FAR_OUT; p.set(id, q); }); return p; },
  }, time);
  const [x, y, z] = MARKS.map((id) => normalize(balls.find((b) => b.id === id)!.at));
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

/** How a world stands in a space at a moment. */
export function standOf(sp: Space, s: Seat, time: number): Stand {
  const id = s.sys.home, globe = turning(s, time), f = s.world.axes(A.moment(new Date(time)).jdTT).frame;
  return { id, at: sp.places(time).get(id) ?? [0, 0, 0], R: sp.bodies.find((b) => b.id === id)?.R ?? s.world.R, globe, own: after(f, globe) };
}
/** The same for a body without a globe of its own (a star, a planet without a map): it keeps to the system's axes. */
export const plainStand = (d: Pick<Disc, 'id' | 'at' | 'R'>): Stand => ({ id: d.id, at: d.at, R: d.R, globe: SAME, own: SAME });

/** The camera in the space: where it is (km from the system's middle), how it looks, its lens (degrees across). */
export interface Cam { eye: Vec3; fwd: Vec3; up: Vec3; fov: number }
/** A view of a world's globe (on its own turning axes, in the Earth's units: camera.ts) as the camera in the space. */
export function camOf(st: Stand, v: View): Cam {
  return { eye: add(st.at, scale(toWorld(st.own, v.pos), st.R / A.R_EARTH)), fwd: toWorld(st.own, v.fwd), up: toWorld(st.own, v.up), fov: v.fov };
}
/** The camera in the space as a view of a world's globe. */
export function viewOf(st: Stand, c: Cam): View {
  return { pos: scale(toOwn(st.own, sub(c.eye, st.at)), A.R_EARTH / st.R), fwd: toOwn(st.own, c.fwd), up: toOwn(st.own, c.up), fov: c.fov };
}
/**
 * How the sky's stars stand on a world's globe (the frame's `celestial`: from the globe's axes to the star map's). The
 * star map is laid on the system's own axes, so there is one sky for the whole system: whichever world is drawn, at any
 * moment, every star stays where it is. (A world alone keeps its globe's axes, as today.)
 */
export const skyOf = (st: Stand): Mat3 => back(st.globe);

/** A neighbour of the world in view; `glow`: what the light on it is multiplied by where every world is lit alike (`Space.even`). */
export type Lit = Ball & { glow?: number };
/**
 * What stands round a world, for the drawing (as `aroundAt` hands it out), straight from the space: every star and body but
 * the world itself (`st.id`) where the space has it, turned as the world stands. The light is the space's own, by each
 * star's light and distance, and not what the world's map says of it: else every other body would grow brighter or darker
 * at the change of the world. The whole space is measured in the world's own km (a map may be of another size than the body
 * it is linked to, and sizes may be enlarged: the picture is the same). (A body inside a star, or the smaller of two that
 * stand one in the other, is left out.)
 */
export function roundAbout(sp: Space, w: World, st: Stand, time: number): { world: World; around: { suns: Sun[]; balls: Lit[] }; k: number } {
  const k = w.R / st.R, at = sp.places(time), all = discsOf(sp, time), S = lightIn(sp, st.at, time);
  const put = (p: Vec3): Vec3 => toOwn(st.globe, scale(sub(p, st.at), k));
  const lamps = sp.stars.flatMap((x) => { const d = all.find((o) => o.id === x.id); return d ? [{ x, d, km: Math.max(len(sub(d.at, st.at)), d.R) }] : []; });
  // (D1248) With sizes enlarged each star shines as large as it is shown, its surface as bright as its own: by its own light
  // over its enlarged disc a star like the Sun beside a red giant was a dull grey ball, and its planets were lit by the other.
  const shares = lightShares(S, lamps.map((l) => ({ lightSun: l.x.lightSun * (sp.starR ? (l.d.R / starRadiusKm(l.x.lightSun, l.x.teffK)) ** 2 : 1), km: l.km })));
  const suns: Sun[] = lamps.map(({ x, d }, i) => ({ id: x.id, name: x.name, at: put(d.at), R: d.R * k, teffK: x.teffK, lightSun: x.lightSun, massSun: x.massSun ?? massOfLight(x.lightSun), seed: x.seed, S: shares[i] })).sort((a, b) => b.S - a.S);
  const free = (d: Disc) => all.every((o) => o === d || len(sub(o.at, d.at)) >= o.R + d.R || (!o.star && (o.R < d.R || (o.R === d.R && o.id > d.id))));
  const glow = (p: Vec3): number => 1 / suns.reduce((m, s) => m + s.S * (Math.max(len(s.at), s.R) / Math.max(len(sub(s.at, p)), s.R)) ** 2, 0);
  const balls: Lit[] = sp.bodies.flatMap((b) => { const d = all.find((o) => o.id === b.id); return d && b.id !== st.id && at.has(b.id) && free(d) ? [{ ...b, R: d.R * k, at: put(d.at), ...(sp.even && suns.length ? { glow: glow(put(d.at)) } : {}) }] : []; }).sort((a, b) => len(a.at) - len(b.at) || a.id - b.id);
  return { world: suns.length ? { ...w, light: () => S } : w, around: { suns, balls }, k };
}

/** A speck without ground or air, for the drawing where no world is drawn in full: its axes are the system's, always. */
export const SPECK: World = { ...inventedWorld({ name: '', R: 1, tiltDeg: 0, dayHours: 24, yearDays: 365, au: 1, locked: false, pressureBar: 0, gravityEarth: 1, scaleHeightKm: 8, star: { lightSun: 1, teffK: 5772, S: 1, seed: 1 } }), axes: () => ({ frame: SAME, pole: NORTH }) };
/**
 * Open space: a speck a little behind the camera, never in the picture, about which everything in the space stands as a
 * star or a ball. So no world, no star in particular and no planet at all need be there: between two worlds, before a body
 * without a map, and outside.
 */
export const openSpace = (c: Cam): { world: World; stand: Stand } => ({ world: SPECK, stand: { id: -1, at: sub(c.eye, scale(c.fwd, 1000)), R: 1, globe: SAME, own: SAME } });

// ---------------------------------------------------------------- a world as a ball, before its pictures are there
/** What a world's air takes from light that falls straight through it (each colour; without air 0): its ball is drawn under that. */
export function airDepth(w: Pick<World, 'R' | 'air'>): Vec3 {
  const a = w.air && makeAir(w.R, w.air);
  return a ? (a.rayleigh.map((v, i) => v * a.rayleighH + 0.1 * a.mieScat[i] * a.mieH) as Vec3) : [0, 0, 0];
}
/** A world's colour (as bright as white) and brightness from afar, from its map and not from the colour its list has: its face's mean light under its air, as the middle of its lit ball is drawn. */
export function afar(mean: Vec3, depth: Vec3): { hue: Vec3; albedo: number } {
  const m = 0.7, sent = mean.map((g, i) => { const t = Math.exp(-depth[i] / m); return g * 0.25 * (1 + t) ** 2 + (Math.PI / m) * (3 / (16 * Math.PI)) * 2 * 0.5 * (1 - t * t) * (1 + 1.6 * depth[i]); }) as Vec3;
  const albedo = Math.max(1e-4, 0.2126 * sent[0] + 0.7152 * sent[1] + 0.0722 * sent[2]);
  return { hue: scale(sent, 1 / albedo), albedo: Math.min(1, albedo) };
}

// ---------------------------------------------------------------- which world is drawn in full
/** A body's radius on the picture (dots) from a camera with a lens of `fov` degrees across `W` dots. */
export const dotsOf = (eye: Vec3, d: Pick<Disc, 'at' | 'R'>, fov: number, W: number): number => {
  const km = len(sub(d.at, eye));
  return km > d.R ? ((d.R / Math.sqrt(km * km - d.R * d.R)) * W) / 2 / Math.tan((fov * RAD) / 2) : Infinity;
};
/** Whether any of a body can be in the picture (its air with it): only such a one is drawn in full or by its own small picture. */
export function inView(c: Cam, aspect: number, d: Pick<Disc, 'at' | 'R'>): boolean {
  const to = sub(d.at, c.eye), km = len(to);
  return km <= d.R * 1.05 || apart(to, c.fwd) < Math.atan(Math.tan((c.fov * RAD) / 2) * Math.hypot(1, 1 / aspect)) + Math.asin((d.R * 1.05) / km);
}
/** A world is drawn in full from this radius on the picture (dots); under it its own small picture is all that is seen of it (and a last glow of the point of light it was). */
export const FULL_FROM = 8;
/** How the worlds whose pictures are on the card are drawn: one in full (null: none, open space), the others small, by themselves, each laid in its ball's place. */
export interface Stage { full: number | null; small: number[] }
/**
 * Which world is drawn in full: the one that looks the largest, the one the camera is at counting double (`focus`: on a
 * flight its weight goes over to the other). Every other world that is `ready` is drawn in full too, but by itself into a
 * picture of a few dozen dots that its ball wears (`most` of them, the largest). So the two look alike where one takes the
 * other's place, and the rule needs no memory: it goes by where the camera is alone, on a flight turned about too.
 * (D1240) `laid`: whether its own ground is on the card. One that is still awaited (a system opened at it, D1014) can be drawn in full as the plain
 * ball it is, but has no picture for its ball: from another world it is seen as from afar.
 */
export function stageOf(dots: ReadonlyMap<number, number>, ready: (id: number) => boolean, focus: { from: number; to: number; share: number }, most = 2, laid: (id: number) => boolean = ready): Stage {
  const e = focus.from === focus.to ? 1 : ease(focus.share), weight = (id: number) => 1 + (id === focus.from ? 1 - e : 0) + (id === focus.to ? e : 0);
  const there = [...dots].filter(([id, r]) => r >= 1 && ready(id)).map(([id, r]) => ({ id, r, w: r * weight(id) })).sort((a, b) => (a.w === b.w ? a.id - b.id : a.w > b.w ? -1 : 1));
  const full = there.length && there[0].r >= FULL_FROM ? there[0].id : null;
  return { full, small: there.map((x) => x.id).filter((id) => id !== full && laid(id)).slice(0, most) };
}

// ---------------------------------------------------------------- the flight
/** How large a world stands in the picture where a flight ends: its height against the picture's. */
export const FILLS = 0.56;
/** How long a flight takes (seconds), however far. */
export const FLIGHT_SECONDS: [number, number] = [4, 6];
/** A flight's lens at its end (degrees across the picture), where none is told. */
export const FLIGHT_FOV = 58;
/**
 * The clock runs no faster than time itself during a flight, and takes up its speed again at the end. (Tried to 600 times
 * as fast: worlds turn under the camera that leaves them, and one flight in sixty met a moon that swept into its way.)
 */
export const FLIGHT_CLOCK = 1;
/** How long a flight still runs on its old way when it is turned to another body (seconds). */
export const TURN_SECONDS = 0.8;

/** How far from its middle a body of radius `R` fills `share` of the picture's height (`aspect`: width over height). */
export const fillsAt = (R: number, fov: number, aspect: number, share = FILLS): number => R / Math.sin(Math.atan((share * Math.tan((fov * RAD) / 2)) / aspect));

/** (D1185) A flight among the maps further out than the system (outward.ts): how much is to be seen at a place on its way; its pace goes by that. */
export interface Deep { sights(eye: Vec3): number }
/** ...and how long it takes at most (seconds): many times as far as between two worlds, and each map to be seen as it goes by. */
export const DEEP_SECONDS = 9;

interface Way {
  /** About what it winds: both ends ('two': out of the one and into the other), or one of them; (D1185) or the system's middle, where neither is a body and it is far out. */
  about: 'two' | 'from' | 'to' | 'middle';
  /** How far it bows out of the straight way (radians), and to which side (0: north). */
  bow: number; side: number;
  /** It turns out of the one body's neighbourhood and into the other's close by them (a moon near its planet, that planet in the way). */
  tight?: boolean;
}
/** A flight: worked out at the click (`planFlight`), read at each frame (`flightAt`). All of it plain numbers. */
export interface Flight {
  /** What it leaves (0: open space, or the system seen from outside) and what it comes to (0: the system from outside). */
  from: number; to: number;
  /** How long it takes on the screen (seconds). */
  seconds: number;
  /** The camera's place at both ends: from the body's middle, on its own turning axes (km); from the system's middle where there is no body. */
  off0: Vec3; off1: Vec3;
  /** How the camera looks at even steps of its time, its lens at both ends, and which way is up at the end. */
  looks: Quat[]; fov0: number; fov1: number; up1: Vec3;
  /** Between which shares of its time the look goes over from what it leaves to what it comes to, and how much wider the lens is then (1: not). */
  over: [number, number]; wide: number;
  /** What it looks at as it comes in, where that is no body: a place (km, the system's axes). */
  aim: Vec3;
  way: Way;
  /** How far along its way it is by the share of its whole length (each step as long, measured in the distance to whatever is nearest). */
  along: number[];
  /** (D1174) How far along its own time it is at even steps of the time it takes: held back where a star or a world goes by. Null: evenly. */
  pace: number[] | null;
  /** Its length by that measure, and how near it comes to each star and body (their radii; the ends' own not counted). */
  length: number; clear: number;
  /** The flight it was turned out of, and how far that had come (0 to 1). */
  before: { flight: Flight; at: number } | null;
  /** (D1185) It goes among the maps further out. */
  deep?: Deep;
}

type Quat = [number, number, number, number];
/** A look (forward, up) as one turn from the axes, and back. */
function quatOf(fwd: Vec3, up: Vec3): Quat {
  const f = normalize(fwd), r = normalize(cross(f, up)), u = cross(r, f), b = scale(f, -1);
  const m = [r[0], u[0], b[0], r[1], u[1], b[1], r[2], u[2], b[2]], t = m[0] + m[4] + m[8];
  let q: Quat;
  if (t > 0) { const s = 2 * Math.sqrt(t + 1); q = [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); q = [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
  else if (m[4] > m[8]) { const s = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); q = [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
  else { const s = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s]; }
  const n = Math.hypot(...q);
  return q.map((v) => v / n) as Quat;
}
const lookOf = ([x, y, z, w]: Quat): { fwd: Vec3; up: Vec3 } => ({
  fwd: [-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))], up: [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
});
const qmul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
/** A look between those of a list (each at an even step), smoothly. */
function lookAt(l: readonly Quat[], x: number): Quat {
  const n = l.length - 1, p = clamp(x, 0, 1) * n, i = Math.min(n - 1, Math.floor(p)), t = p - i, a = l[Math.max(0, i - 1)], b = l[i], c = l[i + 1], d = l[Math.min(n, i + 2)];
  const r = b.map((v, k) => { const s0 = (c[k] - a[k]) / 2, s1 = (d[k] - v) / 2, m = c[k] - v; return v + t * (s0 + t * (3 * m - 2 * s0 - s1 + t * (s0 + s1 - 2 * m))); }), w = Math.hypot(...r) || 1;
  return r.map((v) => v / w) as Quat;
}
const qdot = (a: Quat, b: Quat) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const facing = (q: Quat, to: Quat): Quat => (qdot(q, to) < 0 ? (q.map((v) => -v) as Quat) : q);
function qslerp(a: Quat, b: Quat, t: number): Quat {
  const om = Math.acos(clamp(qdot(a, b), -1, 1)), s = Math.sin(om);
  const [p, q] = s < 1e-6 ? [1 - t, t] : [Math.sin((1 - t) * om) / s, Math.sin(t * om) / s], r = a.map((v, i) => v * p + b[i] * q), n = Math.hypot(...r) || 1;
  return r.map((v) => v / n) as Quat;
}
/** The way between two unit vectors, `t` of the way round (opposite ones: round by the north). */
function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const om = apart(a, b);
  if (om < 1e-7) return normalize(add(scale(a, 1 - t), scale(b, t)));
  const c = Math.PI - om < 1e-6 ? aside(a) : normalize(sub(b, scale(a, dot(a, b))));
  return add(scale(a, Math.cos(om * t)), scale(c, Math.sin(om * t)));
}

/**
 * The space between two bodies unrolled: for a place `e` from A (in units of how far B is; `d` the way from B to A), the
 * vector whose length is how much nearer A it is than B, and whose direction stays the same along each circle through
 * both. (An inversion about B; it undoes itself.) A straight line in it, its length growing evenly by its logarithm,
 * winds out of A and into B: near each it goes as slow as it is close.
 */
const unroll = (e: Vec3, d: Vec3): Vec3 => { const q = dot(e, e) + 2 * dot(e, d), f = add(e, d); return scale(sub(e, scale(d, q)), 1 / dot(f, f)); };

interface Ends { A: Vec3 | null; B: Vec3 | null; p0: Vec3; p1: Vec3 }
/** What a flight reads of the space: what is in it at a moment, and how a body stands there (a world with its globe's turning; a star, or a body without a map, on the system's axes). */
export interface Course {
  space: Space;
  discs(time: number): Disc[];
  stand(id: number, time: number): Stand | null;
  /** (D1200) How far out a body's rings reach (its radii; 0 or left out: it has none). */
  ring?(id: number): number;
}
/** A space with its worlds' globes (`seat`: a body's, null where it has none), each moment worked out once however often it is asked for. */
export function courseOf(space: Space, seat: (id: number) => Seat | null): Course {
  const keep = <T>(make: (time: number) => T, most = 256) => {
    const had = new Map<number, T>();
    return (time: number): T => { let v = had.get(time); if (v === undefined) { v = make(time); if (had.size >= most) had.delete(had.keys().next().value!); had.set(time, v); } return v; };
  };
  const places = keep((t) => space.places(t)), sp: Space = { ...space, places }, discs = keep((t) => discsOf(sp, t)), stands = new Map<number, (t: number) => Stand | null>();
  return {
    space: sp, discs,
    stand: (id, time) => {
      let f = stands.get(id);
      if (!f) { const s = seat(id); f = keep((t) => { const d = discs(t).find((x) => x.id === id); return !d ? null : s ? standOf(sp, { ...s, sys: { ...s.sys, places } }, t) : plainStand(d); }); stands.set(id, f); }
      return f(time);
    },
  };
}
/** A flight's two ends as they stand at a moment (each keeps its place over its body's ground). */
function endsOf(f: Pick<Flight, 'from' | 'to' | 'off0' | 'off1'>, c: Course, time: number): Ends {
  const at = (id: number, off: Vec3): [Vec3 | null, Vec3] => { const s = id ? c.stand(id, time) : null; return s ? [s.at, add(s.at, toWorld(s.own, off))] : [null, off]; };
  const [A0, p0] = at(f.from, f.off0), [B0, p1] = at(f.to, f.off1);
  return { A: A0, B: B0, p0, p1 };
}

const MIDDLE: Vec3 = [0, 0, 0];
/** A place on the way, `u` of it along (0 to 1), between the two ends as they stand now. */
function placeOn(w: Way, e: Ends, u: number): Vec3 {
  if (u <= 0) return e.p0;
  if (u >= 1) return e.p1;
  const two = w.about === 'two' && e.A && e.B, c = two ? null : w.about === 'middle' ? MIDDLE : w.about === 'from' ? e.A ?? e.B : e.B ?? e.A;
  if (!two && !c) return add(scale(e.p0, 1 - ease(u)), scale(e.p1, ease(u)));
  let a: Vec3, b: Vec3, D = 1, d: Vec3 = [1, 0, 0];
  if (two) { const v = sub(e.A!, e.B!); D = len(v); d = scale(v, 1 / D); a = unroll(scale(sub(e.p0, e.A!), 1 / D), d); b = unroll(scale(sub(e.p1, e.A!), 1 / D), d); }
  else { a = sub(e.p0, c!); b = sub(e.p1, c!); }
  const la = Math.log(len(a)), lb = Math.log(len(b)), da = normalize(a), db = normalize(b);
  // The way it bows: out of the straight line between the two; about one body, out of the shortest way round it.
  const mid = two ? d : slerp(da, db, 0.5), n = aside(mid), s = cross(mid, n);
  const m = w.bow ? add(scale(mid, Math.cos(w.bow)), scale(add(scale(n, Math.cos(w.side)), scale(s, Math.sin(w.side))), Math.sin(w.bow))) : mid;
  let dir: Vec3;
  if (two) {
    // (Turned out of the first body's neighbourhood, along one circle, and round into the second's.)
    const by = clamp(2 / (lb - la), 0.08, 0.5), ua = w.tight ? by : clamp((-1.2 - la) / (lb - la), 0.3, 0.5), ub = w.tight ? 1 - by : clamp((1.2 - la) / (lb - la), 0.5, 0.7);
    dir = u < 0.5 ? slerp(da, m, smooth(0, ua, u)) : slerp(m, db, smooth(ub, 1, u));
  } else dir = w.bow ? slerp(slerp(da, m, u), slerp(m, db, u), u) : slerp(da, db, u);
  const y = scale(dir, Math.exp(la + (lb - la) * u));
  if (!two) return add(c!, y);
  // (Near the second body its own distance is reckoned, near the first that one's: no digits are lost.)
  if (la + (lb - la) * u < 0) return add(e.A!, scale(unroll(y, d), D));
  const f = add(y, d);
  return add(e.B!, scale(f, D / dot(f, f)));
}

/** How far it is from a place to a body's ground, with a little to it (so that a flight can start from the ground). */
const gap = (p: Vec3, d: Disc): number => Math.max(len(sub(p, d.at)) - d.R, 0) + 0.02 * d.R;
/** How near a straight piece from `p` to `q` passes to the origin. */
const passes = (p: Vec3, q: Vec3): number => { const v = sub(q, p), l = dot(v, v), t = l > 0 ? clamp(-dot(p, v) / l, 0, 1) : 0; return len(add(p, scale(v, t))); };

/** How near the camera may come to a star on its way: where its light is this many times what the brighter of the two ends gets. */
export const STAR_LIGHT = 8;
/** How near to a body it passes by, and to a star at the very least (their radii). */
const PASS = 1.8, PASS_STAR = 2.2;

/** How large a body looks (dots across half of it) from a place through a lens, in a picture as wide as the user's map: whether its turning by is noticed. */
const dotsFrom = (p: Vec3, d: Pick<Disc, 'at' | 'R'>, fov: number): number => { const km = len(sub(p, d.at)); return ((d.R / Math.max(km, 1.001 * d.R)) * 958) / Math.tan((fov * RAD) / 2); };
/** The camera's turning after what it looks at counts as way: so many degrees as much as coming as near again to it by its own distance. */
const TURN_LENGTH = 11;
/** (D1169) Where nothing on the way is larger than a few dots across its half (`POINTS`: from, to), a step of the way counts for so much only: that stretch, half of the way between two planets, goes by in under a second. */
const POINTS: [number, number] = [3, 16], QUICK = 0.3;

/**
 * (D1169) The look goes over from the one end to the other where both look as large, or the one no more than a point. How far apart they stand there (degrees):
 * under the first they are in one picture, past the second there would be only sky for a while; what that weighs in the choice
 * of a way, unless both are still large there (dots across half of them).
 */
const TOGETHER = [72, 150], EMPTY = 20, STILL_LARGE = [40, 160];

/** The steps a way is looked at in: closer together at its ends, where it winds. */
const finer = (x: number): number => 0.4 * x + 0.6 * x * x * (3 - 2 * x);
/**
 * What a way comes to: its length by the distance to whatever is nearest and by how the camera turns after what it looks
 * at (what it leaves, then what it comes to, `aim`), where that is more than a dot; told at each of its parts; and how clear it is of everything (1 and more: as it
 * should be; `bare`: under 1 it goes through something).
 */
function walk(way: Way, e: Ends, ids: readonly number[], discs: readonly Disc[], parts: number, need: ReadonlyMap<number, number>, aim: Pick<Disc, 'at' | 'R'>, fov: number, deep?: Deep): { length: number; at: number[]; clear: number; bare: number; empty: number } {
  const left = e.A && e.B ? discs.find((d) => d.id === ids[0]) : undefined;
  let length = 0, clear = Infinity, bare = Infinity, empty = 0, over = !left, was = e.p0;
  const at = [0];
  for (let i = 1; i <= parts; i++) {
    const p = placeOn(way, e, finer(i / parts)), mid = scale(add(p, was), 0.5);
    let near = Infinity, large = 0;
    for (const d of discs) {
      const r = passes(sub(was, d.at), sub(p, d.at)) / d.R, k = need.get(d.id)!;
      near = Math.min(near, gap(mid, d));
      if (!d.star || ids.includes(d.id)) large = Math.max(large, dotsFrom(mid, d, fov));
      clear = Math.min(clear, r / k);
      bare = Math.min(bare, ids.includes(d.id) ? r / k : r);
    }
    // (What it looks at: the one it leaves, until the look has gone over.)
    const on = over || !left ? aim : left, seen = Math.min(1, dotsFrom(mid, on, fov) / 12), turned = apart(sub(on.at, was), sub(on.at, p));
    const step = Math.hypot(len(sub(p, was)) / near, (seen * turned) / (TURN_LENGTH * RAD));
    const much = QUICK + (1 - QUICK) * smooth(POINTS[0], POINTS[1], large);
    length += step * (deep ? Math.max(deep.sights(mid), much) : much);
    if (!over && left) { const dots = dotsFrom(mid, aim, fov); const had = dotsFrom(mid, left, fov); if (dots >= had || had < 10) { over = true; empty = smooth(TOGETHER[0] * RAD, TOGETHER[1] * RAD, apart(sub(left.at, mid), sub(aim.at, mid))) * (1 - smooth(STILL_LARGE[0], STILL_LARGE[1], dots)); } }
    at.push(length);
    was = p;
  }
  return { length, at, clear, bare, empty };
}

/** Reads a rising list at a place between its entries, smoothly (Fritsch and Carlson's cubics: it never turns back). */
function readSmooth(v: readonly number[], x: number): number {
  const n = v.length - 1, p = clamp(x, 0, 1) * n, i = Math.min(n - 1, Math.floor(p)), t = p - i;
  const step = (k: number) => (k < 0 || k >= n ? 0 : v[k + 1] - v[k]), slope = (k: number) => { const a = step(k - 1), b = step(k); return a > 0 && b > 0 ? (2 * a * b) / (a + b) : 0; };
  const s0 = i === 0 ? step(0) : slope(i), s1 = i === n - 1 ? step(n - 1) : slope(i + 1), d = step(i);
  return v[i] + t * (s0 + t * (3 * d - 2 * s0 - s1 + t * (s0 + s1 - 2 * d)));
}

/** Where a flight ends: over the day side of what it comes to, that filling a little over half of the picture's height. */
export interface Goal {
  /** The body (0: outside, the whole system). */
  id: number;
  /** The camera from its middle, or from the system's (km, the system's axes), which way is up there, its lens. */
  off: Vec3; up: Vec3; fov: number;
  /** Outside: what it looks at (km; the system's middle where none is told). */
  aim?: Vec3;
}
/**
 * (D1169) How a flight between two worlds far from each other climbs out of the one and comes down to the other: over the
 * north, leaning to the side their star lights, so far (`CLIMB`, degrees) that from the middle of it the two stand no farther
 * apart than one picture shows. Null: they are near each other, or one of them is none.
 */
export function climbOf(c: Course, from: number, to: number, time: number): { bow: number; side: number; come: Vec3 } | null {
  const a = from ? c.stand(from, time) : null, b = to ? c.stand(to, time) : null, v = a && b && sub(a.at, b.at), D = v ? len(v) : 0;
  if (!a || !b || !v || D < FAR_APART[c.space.even ? 1 : 0] * Math.max(a.R, b.R)) return null;
  const d = scale(v, 1 / D), n = aside(d), s = cross(d, n), at = c.space.places(time);
  let sun: Vec3 | null = null, most = 0;
  for (const x of c.space.stars) { const p = x.id !== to && at.get(x.id), w = p && sub(p, b.at), l = w ? x.lightSun / dot(w, w) : 0; if (w && l > most) { most = l; sun = w; } }
  const side = sun ? clamp(Math.atan2(dot(sun, s), dot(sun, n)), -LEAN * RAD, LEAN * RAD) : 0, bow = CLIMB * RAD;
  return { bow, side, come: add(scale(d, Math.cos(bow)), scale(add(scale(n, Math.cos(side)), scale(s, Math.sin(side))), Math.sin(bow))) };
}
/** (`FAR_APART`: from so many radii of the larger on, at true sizes and enlarged. D1173: 300 before, and between enlarged worlds, some 20 to 200 of their radii apart, there was up to 0.9 s of nothing but sky.) */
const CLIMB = 100, LEAN = 55, FAR_APART = [25, 12], MID_FOV = 84;
/** From where the camera comes in to a body, for the place over it a flight ends at (`goalAt`'s `eye`). */
export function comesFrom(c: Course, from: number, to: number, eye: Vec3, time: number): Vec3 {
  const up = climbOf(c, from, to, time), b = up && c.stand(to, time);
  return up && b ? add(b.at, scale(up.come, 1000 * b.R)) : eye;
}

/** The view from outside (`outsideCam`) as a flight's end; (D1185) or that of all of a map about another `middle` than the system's. */
export const outsideGoal = (c: Cam, middle: Vec3 = [0, 0, 0]): Goal => { const off = sub(c.eye, middle); return { id: 0, off: c.eye, up: c.up, fov: c.fov, aim: add(c.eye, scale(c.fwd, Math.max(-dot(off, c.fwd), 0.1 * len(off)))) }; };

/**
 * The place over a body a flight comes to: the day's edge a little in sight, so that it looks round; not far from where
 * the camera comes from; near its equator's height, north up; nothing before it, and the planet of a moon beside it
 * in the picture where that can be.
 */
export function goalAt(c: Course, id: number, eye: Vec3, time: number, aspect: number, fov = FLIGHT_FOV, share = FILLS): Goal | null {
  const discs = c.discs(time), me = discs.find((d) => d.id === id), st = me && c.stand(id, time);
  if (!me || !st) return null;
  // (D1200) With rings: far enough for all of them to be in the picture, off their plane, on the side their star lights.
  const ring = c.ring?.(id) ?? 0, pole = normalize(toWorld(st.own, NORTH)), close = Math.max(fillsAt(me.R, fov, aspect, share), ring * me.R * ringsFit(fov, aspect)), others = discs.filter((d) => d.id !== id);
  // (The star that gives it the most light; none, or a star itself: the way the camera comes from.)
  const come = len(sub(eye, me.at)) > 0 ? normalize(sub(eye, me.at)) : ([1, 0, 0] as Vec3), at = c.space.places(time);
  let sun: Vec3 | null = null, most = 0;
  if (!me.star) for (const s of c.space.stars) { const p = at.get(s.id), v = p && sub(p, me.at), l = v ? s.lightSun / dot(v, v) : 0; if (v && l > most) { most = l; sun = normalize(v); } }
  const parent = others.find((d) => d.id === c.space.bodies.find((b) => b.id === id)?.around && !d.star);
  const half = Math.atan(Math.tan((fov * RAD) / 2) / aspect), axis = sun ?? come, e1 = aside(axis, pole), e2 = cross(axis, e1);
  let best: { way: Vec3; far: number } | null = null, least = Infinity;
  // (Farther off only where no place so near is free: a moon that skims its planet; a star within another is seen from outside that one.)
  for (const far of [...[1, 1.6, 2.6, 5, 12].map((k) => k * close), ...others.filter((o) => len(sub(o.at, me.at)) < 2 * o.R).map((o) => 5 * o.R)]) {
    const mine = Math.asin(me.R / far);
    for (let i = 0; i <= 12; i++) for (let j = 0; j < (i ? 24 : 1); j++) {
      const a = i * 5 * RAD, b = (j / 24) * 2 * Math.PI, way = add(scale(axis, Math.cos(a)), scale(add(scale(e1, Math.cos(b)), scale(e2, Math.sin(b))), Math.sin(a))), p = add(me.at, scale(way, far));
      // (Inside another body, or right over its ground: no place for a camera. One that stands before it, or over it.)
      let cost = 0;
      for (const o of others) {
        const to = sub(o.at, p), km = len(to), wide = Math.asin(clamp(o.R / km, 0, 1)), off = apart(to, scale(way, -1));
        if (km < 1.15 * o.R) { cost += 1e3 * (2 - km / o.R); continue; }
        if (km < far && off < wide + mine) cost += 8;
        if (o.star && off < half * aspect + wide) cost += 3;
        // (Its planet beside it: whole or in part in the picture, not behind it.)
        if (o === parent && km > far && wide > 0.012 && off + wide > mine * 1.15 && off - wide < half * aspect * 0.8) cost -= 1.2 * Math.min(1, wide / 0.05) * smooth(mine * 0.9, mine * 1.3, off);
      }
      const phase = sun ? a / RAD : 0, lat = Math.asin(clamp(dot(way, pole), -1, 1)) / RAD, turn = apart(way, come) / RAD;
      cost += ((phase - (sun ? 36 : 0)) / 30) ** 2 + (Math.max(0, Math.abs(lat) - 18) / 25) ** 2 + (turn / 110) ** 2;
      if (ring) cost += ((Math.abs(lat) - 21) / 9) ** 2 + (sun && lat * dot(sun, pole) < 0 ? 4 : 0);
      if (cost < least) { least = cost; best = { way, far }; }
    }
    if (least < 500) break;
  }
  const { way, far } = best!, tilted = len(cross(pole, way)) > 0.3;
  return { id, off: scale(way, far), up: aside(scale(way, -1), tilted ? pole : NORTH), fov };
}

/**
 * A flight from where the camera is to a body, or to a place outside from which the whole system is seen (`goal.id` 0).
 * `from`: the body the camera is at (0: none). The way is the shortest, by the distance to whatever is nearest, that keeps
 * clear of every body and out of the stars' light. (D1169) Between two worlds it climbs to the north, so far that from the
 * middle of it both are in the picture, with the orbits and their star under it: there is never only sky before the camera.
 */
export function planFlight(c: Course, cam: Cam, from: number, goal: Goal, time: number, before: Flight['before'] = null, deep?: Deep): Flight {
  const home = from ? c.stand(from, time) : null, B = goal.id ? c.stand(goal.id, time) : null, same = from === goal.id;
  const f: Flight = {
    from: home ? from : 0, to: B ? goal.id : 0, seconds: FLIGHT_SECONDS[1],
    off0: home ? toOwn(home.own, sub(cam.eye, home.at)) : cam.eye, off1: B ? toOwn(B.own, goal.off) : goal.off,
    looks: [quatOf(cam.fwd, cam.up)], fov0: cam.fov, fov1: goal.fov, up1: goal.up, over: [0, TURNED], wide: 1, aim: goal.aim ?? [0, 0, 0],
    way: { about: 'to', bow: 0, side: 0 }, along: [0, 1], pace: null, length: 0, clear: 0, before, ...(deep ? { deep } : {}),
  };
  const e = endsOf(f, c, time), ids = [f.from, f.to], discs = c.discs(time), aim = discs.find((d) => d.id === f.to) ?? { at: f.aim, R: 0 };
  // How near it may come (radii): to a body, its radius and most of another; to a star, not into its light. Nearer only
  // where the ends themselves are nearer.
  const need = new Map(discs.map((d) => {
    const ends = Math.min(len(sub(e.p0, d.at)), len(sub(e.p1, d.at))) / d.R, want = d.star && !ids.includes(d.id) ? Math.max(PASS_STAR, ends / Math.sqrt(STAR_LIGHT)) : PASS;
    return [d.id, Math.min(Math.max(Math.min(want, 0.97 * ends), 1.0001), ends)];
  }));
  const best = (ways: Way[], parts: number) => ways.map((way) => {
    const got = walk(way, e, ids, discs, parts, need, aim, goal.fov, deep), north = way.about === 'two' ? 1.6 * Math.sin(Math.min(way.bow, 0.5 * Math.PI)) * Math.cos(way.side) : 0;
    return { way, got, cost: got.length + 0.35 * way.bow * way.bow + EMPTY * got.empty - north + (got.clear < 1 ? 40 + 60 * (1 - got.clear) : 0) + (got.bare < 1.02 ? 1e4 * (2 - got.bare) : 0) };
  }).reduce((a, b) => (b.cost < a.cost ? b : a));
  // (Two that stand close together, against how near the camera is to the other of them: round one of them alone, too.)
  const D = home && B ? len(sub(home.at, B.at)) : 0, near0 = D < 40 * len(f.off0), near1 = D < 40 * len(goal.off);
  const about: Way['about'][] = home && B && !same ? ['two', ...(near0 ? ['to' as const] : []), ...(near1 ? ['from' as const] : [])] : B ? ['to'] : deep && !home ? ['middle'] : ['from'];
  const ways = (bows: number[], sides: number): Way[] => about.flatMap((a) => bows.flatMap((b) => (b ? Array.from({ length: sides }, (_, i): Way => ({ about: a, bow: b * RAD, side: (i / sides) * 2 * Math.PI })) : [{ about: a, bow: 0, side: 0 }])));
  const up = climbOf(c, f.from, f.to, time);
  let got = best([...ways([0, 25, 60, 100], 8), ...(up ? [{ about: 'two' as const, bow: up.bow, side: up.side }] : [])], 44);
  if (got.got.clear < 1) { const more = ways([12, 40, 80, 115, 126, 145], 12); got = best([got.way, ...more, ...more.filter((w) => w.about === 'two').map((w) => ({ ...w, tight: true }))], 64); }
  const { length, at, clear } = walk(got.way, e, ids, discs, deep ? 384 : 96, need, aim, goal.fov, deep);
  Object.assign(f, { way: got.way, length, clear, wide: clamp(MID_FOV / Math.max(cam.fov, goal.fov), 1, 1.6), seconds: clamp(2.9 + 0.17 * length, FLIGHT_SECONDS[0], deep ? DEEP_SECONDS : FLIGHT_SECONDS[1]) });
  // The way by its length: how far along it is at each of 64 even steps of that.
  const evenly = deep ? 256 : 64;
  f.along = Array.from({ length: evenly + 1 }, (_, i) => {
    const l = (i / evenly) * length;
    let j = 1;
    while (j < at.length - 1 && at[j] < l) j++;
    return i === evenly ? 1 : finer((j - 1 + (at[j] > at[j - 1] ? clamp((l - at[j - 1]) / (at[j] - at[j - 1]), 0, 1) : 0)) / (at.length - 1));
  });
  // (D1169) The looks: held on what it leaves as that grows small (from where the camera looked at the start), then over to what it
  // comes to, and held on that; out of open space, turned to that at once. The way it looks goes round by the shortest arc, or by
  // the star where the two stand nearly opposite each other; its head is carried along, and what it is then aslant of the end's
  // is taken out in rolling, most of it while both are only small.
  // (D1185: far out, on the way to a map's middle, so much of the way toward that as the camera has gone: the system then stays
  // where it will stand in the picture at the end, and the maps close in round it.)
  const places = Array.from({ length: LOOKS + 1 }, (_, i) => placeAt(f, c, i / LOOKS, time)), goalAim = aimOf(f, c, time), out = deep && !B ? len(places[LOOKS]) : 0;
  const to = places.map((p) => normalize(sub(out ? scale(goalAim, Math.min(1, len(p) / out)) : goalAim, p))), last = to[LOOKS], look0 = f.looks[0], none: Quat = [0, 0, 0, 1];
  let m = TURNED / 2;
  if (home && B && !same) {
    // (Round where the two look as large, or soon after the one has shrunk to a small ball; as long as a head takes for so much of a turn.)
    const small = places.findIndex((p) => dotsFrom(p, home, goal.fov) < 26), even = places.findIndex((p) => dotsFrom(p, aim, goal.fov) >= dotsFrom(p, home, goal.fov));
    m = clamp(Math.min(even / LOOKS, small < 0 ? 1 : small / LOOKS + 0.13), 0.34, 0.5);
    const p = places[Math.round(m * LOOKS)], w = clamp((0.8 * apart(sub(home.at, p), sub(goalAim, p))) / RAD / TURN_FASTEST / f.seconds, 0.13, 0.32);
    f.over = [m - w, m + w];
  } else if (home) { f.over = [0.55, 1]; m = 0.77; } else f.over = [0, TURNED];
  const turned = (i: number) => (home ? smooth(f.over[0], f.over[1], i / LOOKS) : ease(i / LOOKS / TURNED));
  let leaves = places.map(() => lookOf(look0).fwd);
  if (home) {
    const back = places.map((p) => normalize(sub(home.at, p)));
    let on = quatOf(back[0], cam.up);
    const aslant = qmul(look0, [-on[0], -on[1], -on[2], on[3]]);
    leaves = back.map((b, i) => { if (i) on = qmul(turnOf(back[i - 1], b), on); return lookOf(qmul(qslerp(facing(aslant, none), none, ease(i / LOOKS / 0.3)), on)).fwd; });
  }
  const j = Math.round(m * LOOKS), wide = apart(leaves[j], to[j]) / RAD;
  // (D1173) The wider lens on every flight whose look has far to turn, not only on those that climb.
  if (!up) f.wide = 1 + (f.wide - 1) * (home ? smooth(45, 80, wide) : 0);
  let via = slerp(leaves[j], to[j], 0.5);
  if (wide > 110) {
    let sun: Vec3 | null = null, most = 0;
    for (const d of discs) if (d.star && !ids.includes(d.id)) { const v = sub(d.at, places[j]), l = (d.R / len(v)) ** 2; if (l > most) { most = l; sun = normalize(v); } }
    if (sun) via = normalize(add(via, scale(sun, smooth(110, 170, wide))));
  }
  const aims = places.map((_, i) => { const t = turned(i); return t <= 0 ? leaves[i] : t >= 1 ? to[i] : slerp(slerp(leaves[i], via, t), slerp(via, to[i], t), t); }), raw: Quat[] = [look0];
  for (let i = 1; i <= LOOKS; i++) raw.push(qmul(turnOf(aims[i - 1], aims[i]), raw[i - 1]));
  const head = lookOf(raw[LOOKS]).up, want = lookOf(quatOf(last, goal.up)).up, roll = Math.atan2(dot(cross(head, want), last), dot(head, want)), r0 = Math.max(0, f.over[0] - 0.05), r1 = Math.min(1, f.over[1] + 0.2);
  for (let i = 1; i <= LOOKS; i++) { const h = (roll * smooth(r0, r1, i / LOOKS)) / 2, x = scale(aims[i], Math.sin(h)); raw[i] = facing(qmul([x[0], x[1], x[2], Math.cos(h)], raw[i]), raw[i - 1]); }
  // (While both are no more than dots the turning is evened out: neither need be in the very middle of the picture, and following
  // them there would whip the camera round where two bodies' neighbourhoods meet.)
  const dots = (d: Pick<Disc, 'at' | 'R'>) => places.map((p) => (dotsFrom(p, d, goal.fov) / 16) ** 2), near = f.to ? dots(aim) : null, gone = home ? dots(home) : null;
  const hold = raw.map((_, i) => { const s = i / LOOKS, w = turned(i); return 1e-4 + (near ? near[i] * w * smooth(0.3, 0.6, s) : 0) + (gone ? gone[i] * (1 - w) : 0); });
  const most = (q: Quat[]) => q.reduce((m, x, i) => (i ? Math.max(m, 2 * Math.acos(clamp(Math.abs(qdot(x, q[i - 1])), 0, 1))) : m), 0) * (LOOKS / f.seconds) / RAD;
  f.looks = raw;
  for (let even = 0.01; even < 1e4 && most(f.looks) > TURN_FASTEST; even *= 8) f.looks = evened(raw, hold, even);
  return paced(f, c, time);
}
/**
 * (D1174) A star or a world that is neither end crosses the picture at no more than `GOES_BY` (widths of it a second): over the
 * middle of a system a flight hurries (`QUICK`), and its star with all the orbits was gone in a tenth of a second, a flash. The
 * pace changes as a car's before a bend, no faster than `BRAKES` (its whole speed in a third of a second); the flight takes that much longer,
 * as far as `FLIGHT_SECONDS` let it.
 */
const GOES_BY = 1.5, BRAKES = 3, PACES = 320;
function paced(f: Flight, c: Course, time: number): Flight {
  const others = c.discs(time).filter((d) => d.id !== f.from && d.id !== f.to), one = { ...f, before: null }, was = new Map<number, [number, number]>(), dt = f.seconds / PACES;
  const v2 = new Array<number>(PACES + 1).fill(1);
  let slow = false;
  for (let i = 0; i <= PACES; i++) {
    const cam = flightAt(one, c, i / PACES, time);
    for (const d of others) {
      const p = d.star || dotsOf(cam.eye, d, cam.fov, 1916) > 6 ? onPicture(cam, 1, 1, d.at) : null, w = was.get(d.id);
      if (!p) { was.delete(d.id); continue; }
      was.set(d.id, [p[0], p[1]]);
      if (!w || ![0, 0.25, 0.5, 0.75, 1].some((t) => Math.abs(w[0] + (p[0] - w[0]) * t - 0.5) < 0.52 && Math.abs(w[1] + (p[1] - w[1]) * t - 0.5) < 0.32)) continue;
      const most = ((GOES_BY * dt) / Math.max(1e-9, Math.hypot(p[0] - w[0], p[1] - w[1]))) ** 2;
      if (most < 1) { slow = true; v2[i - 1] = Math.min(v2[i - 1], most); v2[i] = Math.min(v2[i], most); }
    }
  }
  if (!slow) return f;
  for (let i = 1; i <= PACES; i++) v2[i] = Math.min(v2[i], v2[i - 1] + 2 * BRAKES * dt);
  for (let i = PACES - 1; i >= 0; i--) v2[i] = Math.min(v2[i], v2[i + 1] + 2 * BRAKES * dt);
  const at = [0];
  for (let i = 1; i <= PACES; i++) at.push(at[i - 1] + 2 / (Math.sqrt(v2[i - 1]) + Math.sqrt(v2[i])));
  let j = 1;
  f.pace = Array.from({ length: LOOKS + 1 }, (_, i) => { const t = (i / LOOKS) * at[PACES]; while (j < PACES && at[j] < t) j++; return i === LOOKS ? 1 : (j - 1 + (t - at[j - 1]) / (at[j] - at[j - 1])) / PACES; });
  f.seconds = Math.min(f.deep ? DEEP_SECONDS : FLIGHT_SECONDS[1], (f.seconds * at[PACES]) / PACES);
  return f;
}
const pacedAt = (f: Flight, share: number): number => (f.pace ? clamp(readSmooth(f.pace, share), 0, 1) : share);
/** How many steps of its time a flight's looks are kept at, and how fast it should turn at most (degrees a second: as a head does). */
const LOOKS = 96, TURN_FASTEST = 110;
/** The shortest turn from one direction to another. */
function turnOf(a: Vec3, b: Vec3): Quat { const x = cross(a, b), q = [x[0], x[1], x[2], 1 + dot(a, b)], n = Math.hypot(...q) || 1; return q.map((v) => v / n) as Quat; }

/**
 * Looks one after another evened out: each near its own as `hold` says, the turning changing as little as can be from
 * one step to the next (`even`: how much that counts); both ends stay, at rest. (Least squares: five numbers a row.)
 */
function evened(raw: readonly Quat[], hold: readonly number[], even: number): Quat[] {
  const n = raw.length, d = new Float64Array(n), e = new Float64Array(n), g = new Float64Array(n), b = raw.map((q, i) => q.map((v) => v * hold[i])), fixed = 1e9;
  for (let i = 0; i < n; i++) d[i] = hold[i];
  for (let i = 1; i < n - 1; i++) { d[i - 1] += even; d[i] += 4 * even; d[i + 1] += even; e[i - 1] -= 2 * even; e[i] -= 2 * even; g[i - 1] += even; }
  for (const [i, q] of [[0, raw[0]], [1, raw[0]], [n - 2, raw[n - 1]], [n - 1, raw[n - 1]]] as Array<[number, Quat]>) { d[i] += fixed; b[i] = b[i].map((v, k) => v + fixed * q[k]); }
  for (let i = 0; i < n; i++) {
    if (i + 1 < n) { const m = e[i] / d[i]; d[i + 1] -= m * e[i]; if (i + 2 < n) e[i + 1] -= m * g[i]; b[i + 1] = b[i + 1].map((v, k) => v - m * b[i][k]); }
    if (i + 2 < n) { const m = g[i] / d[i]; d[i + 2] -= m * g[i]; b[i + 2] = b[i + 2].map((v, k) => v - m * b[i][k]); }
  }
  for (let i = n - 1; i >= 0; i--) b[i] = b[i].map((v, k) => (v - (i + 1 < n ? e[i] * b[i + 1][k] : 0) - (i + 2 < n ? g[i] * b[i + 2][k] : 0)) / d[i]);
  return b.map((q, i) => { const l = Math.hypot(...q) || 1; return i === 0 || i === n - 1 ? raw[i] : q.map((v) => v / l) as Quat; });
}

/** How far along its length a flight is at a share of its time. */
const goneAt = (f: Flight, share: number): number => readSmooth(f.along, ease(share));
/** Where a flight's camera is, without the flight it was turned out of. */
const placeAt = (f: Flight, c: Course, share: number, time: number): Vec3 => placeOn(f.way, endsOf(f, c, time), goneAt(f, pacedAt(f, share)));
/** What a flight comes to, for its look: the body's middle; outside, the place looked at from there. */
const aimOf = (f: Flight, c: Course, time: number): Vec3 => (f.to ? c.stand(f.to, time)?.at ?? f.aim : f.aim);

/** By when a flight out of open space has turned to what it comes to (a share of its time). */
const TURNED = 0.4;

/**
 * The camera of a flight at a share of its time (0 to 1) and a moment of the clock. A flight turned out of another keeps
 * that one's motion as it dies away (`TURN_SECONDS`), so that nothing jolts.
 */
export function flightAt(f: Flight, c: Course, share: number, time: number): Cam {
  const s0 = clamp(share, 0, 1), s = pacedAt(f, s0), eye = placeAt(f, c, s0, time);
  // (What it comes to has moved a little since the flight was worked out: the looks turned with it, wholly so at the end.)
  const last = f.looks[f.looks.length - 1], end = facing(quatOf(sub(aimOf(f, c, time), placeAt(f, c, 1, time)), f.up1), last);
  let q = qmul(qslerp([0, 0, 0, 1], facing(qmul(end, [-last[0], -last[1], -last[2], last[3]]), [0, 0, 0, 1]), s), lookAt(f.looks, s)), at = eye;
  // (Far out between two worlds the lens is wider: more of the system in the picture, and both of them.)
  const fov = f.fov0 * Math.pow(f.fov1 / f.fov0, smooth(0.1, 0.8, s)) * (1 + (f.wide - 1) * smooth(f.over[0] - 0.06, f.over[0] + 0.14, s) * (1 - smooth(Math.min(f.over[1] - 0.1, 0.78), Math.min(f.over[1] + 0.12, 1), s)));
  const b = f.before, t = s0 * f.seconds;
  if (b && t < TURN_SECONDS) {
    const on = (x: number) => Math.min(1, b.at + brake(x) / b.flight.seconds), old = flightAt({ ...b.flight, before: null }, c, on(t), time), rest = placeAt(b.flight, c, on(TURN_SECONDS), time);
    // (D1185: far out the old way's last part of a second may cross a thousand times its distance: taken as so much of the distance, and so much round.)
    if (f.deep) {
      const m = f.to ? c.stand(f.to, time)?.at ?? MIDDLE : MIDDLE, o = sub(old.eye, m), r = sub(rest, m), v = sub(eye, m), turn = turnOf(normalize(r), normalize(o));
      at = add(m, scale(lookOf(qmul(turn, quatOf(v, aside(normalize(v))))).fwd, (len(v) * len(o)) / len(r)));
    } else at = add(eye, sub(old.eye, rest));
    q = qslerp(quatOf(old.fwd, old.up), facing(q, quatOf(old.fwd, old.up)), ease(t / TURN_SECONDS));
  }
  const l = lookOf(q);
  return { eye: outOf(at, c, time), fwd: l.fwd, up: l.up, fov };
}
/** How many seconds of its way an interrupted flight still goes in `t` seconds, its speed falling to nought in TURN_SECONDS. */
const brake = (t: number): number => { const x = clamp(t / TURN_SECONDS, 0, 1); return TURN_SECONDS * (x - x * x * x + (x * x * x * x) / 2); };

/** A place moved out of any body it would lie in: whatever has moved since a flight was planned, never inside one. */
export function outOf(p: Vec3, c: Course, time: number): Vec3 {
  for (const d of c.discs(time)) { const v = sub(p, d.at), r = len(v); if (r < 1.00005 * d.R) return add(d.at, scale(r > 0 ? scale(v, 1 / r) : NORTH, 1.00005 * d.R)); }
  return p;
}

/**
 * A second click on the way: the flight turned to another body. It starts where the old one would come to rest within
 * `TURN_SECONDS`, and that one's motion is added until it has died away.
 */
export function turnFlight(f: Flight, share: number, c: Course, goal: (eye: Vec3) => Goal | null, time: number, deep?: Deep): Flight | null {
  const cam = flightAt(f, c, share, time), rest = placeAt(f, c, Math.min(1, share + brake(TURN_SECONDS) / f.seconds), time), g = goal(rest);
  if (!g) return null;
  // (What it is at now: the end it has come nearer to, if it is near it.)
  const near = [f.from, f.to].filter(Boolean).map((id) => c.stand(id, time)).filter((s): s is Stand => !!s).sort((a, b) => len(sub(rest, a.at)) / a.R - len(sub(rest, b.at)) / b.R)[0];
  const D = near ? len(sub(near.at, add(g.off, g.id ? c.stand(g.id, time)?.at ?? [0, 0, 0] : [0, 0, 0]))) : 0;
  const at = near && len(sub(rest, near.at)) < 0.3 * D ? near.id : 0;
  return planFlight(c, { ...cam, eye: rest }, at, g, time, { flight: { ...f, before: null }, at: share }, deep);
}

// ---------------------------------------------------------------- the system seen from outside
/**
 * The camera outside, the whole of the given lines (the orbits, km) in the picture with a margin, as near as they let it
 * and in the picture's middle: looking down on the system from `high` degrees over its plane, `round` degrees round it.
 */
export function outsideCam(lines: ReadonlyArray<readonly Vec3[]>, aspect: number, fov = FLIGHT_FOV, high = 32, round = -90, margin = 0.9): Cam {
  const a = high * RAD, b = round * RAD, way: Vec3 = [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)], fwd = scale(way, -1), right = normalize(cross(fwd, NORTH)), up = cross(right, fwd);
  const tx = Math.tan((fov * RAD) / 2) * margin, ty = tx / aspect;
  // (How far back each of the picture's four sides asks the camera to stand; it stands off the middle until two that face each other ask the same.)
  const ask = [0, 0, 0, 0];
  for (const l of lines) for (const p of l) { const w = dot(p, way), x = dot(p, right) / tx, y = dot(p, up) / ty; [w + x, w - x, w + y, w - y].forEach((v, i) => { ask[i] = Math.max(ask[i], v); }); }
  const far = Math.max(ask[0] + ask[1], ask[2] + ask[3]) / 2;
  if (!far) return { eye: scale(way, A.AU_KM), fwd, up, fov };
  // (D1170: from there, with as much room over it as under it, and left as right.)
  const middle = (to: Vec3, t: number, i: number): number => {
    let v = (t * (ask[i] - ask[i + 1])) / 2, room = t * far;
    for (let k = 0; k < 24; k++) {
      let more = -Infinity, less = -Infinity; room /= 2;
      for (const l of lines) for (const p of l) { const x = (dot(p, to) - v) / (far - dot(p, way)); more = Math.max(more, x); less = Math.max(less, -x); }
      v += more > less ? room : -room;
    }
    return v;
  };
  return { eye: add(scale(way, far), add(scale(right, middle(right, tx, 0)), scale(up, middle(up, ty, 2)))), fwd, up, fov };
}

// ---------------------------------------------------------------- on the picture: places, names, lines
/** Where a place of the space is on the picture (dots from the top left), and how far before the camera (km); null: behind it. */
export function onPicture(c: Cam, W: number, H: number, p: Vec3): [number, number, number] | null {
  const v = sub(p, c.eye), z = dot(v, c.fwd);
  if (!(z > 0)) return null;
  const t = Math.tan((c.fov * RAD) / 2), r = normalize(cross(c.fwd, c.up));
  return [W / 2 + ((dot(v, r) / z / t) * W) / 2, H / 2 - ((dot(v, cross(r, c.fwd)) / z / t) * W) / 2, z];
}
/**
 * A body's disc on the picture (dots): its middle, half its width on the line from the picture's middle outward (`out`) and
 * across that (`across`), and which way outward is (radians, down the picture). A lens draws a ball near the picture's edge
 * out into an oval. Null: behind the camera, or so near that it has no edge in the picture.
 */
export function discOn(c: Cam, W: number, H: number, d: Pick<Disc, 'at' | 'R'>): { x: number; y: number; out: number; across: number; turn: number } | null {
  const to = sub(d.at, c.eye), km = len(to), z = dot(to, c.fwd) / km, s = d.R / km, left = z * z - s * s;
  if (!(km > d.R) || !(z > 0) || !(left > 0)) return null;
  const f = W / 2 / Math.tan((c.fov * RAD) / 2), r = normalize(cross(c.fwd, c.up)), x = dot(to, r) / km, y = -dot(to, cross(r, c.fwd)) / km, k = (f * z) / left;
  return { x: W / 2 + x * k, y: H / 2 + y * k, out: (f * s * Math.sqrt(1 - s * s)) / left, across: (f * s) / Math.sqrt(left), turn: Math.atan2(y, x) };
}
/** The body at a place of the picture (dots): the nearest to the camera of those whose disc is there; else, of those too small to hit, the nearest to the place within `reach`, not one hidden by another. Null: none. */
export function pressedOn(c: Cam, W: number, H: number, discs: readonly Disc[], x: number, y: number, reach: number): number | null {
  let hit: { id: number; km: number } | null = null, by: { id: number; off: number } | null = null;
  for (const d of discs) {
    const o = discOn(c, W, H, d), km = len(sub(d.at, c.eye));
    if (!o) continue;
    const u = (x - o.x) * Math.cos(o.turn) + (y - o.y) * Math.sin(o.turn), v = (y - o.y) * Math.cos(o.turn) - (x - o.x) * Math.sin(o.turn);
    if ((u / o.out) ** 2 + (v / o.across) ** 2 <= 1) { if (!hit || km < hit.km) hit = { id: d.id, km }; continue; }
    const off = Math.hypot(x - o.x, y - o.y);
    if (o.out < reach && off <= reach && (!by || off < by.off) && !hidden(c.eye, d.at, discs, d)) by = { id: d.id, off };
  }
  // (A moon before or beside its planet's disc is meant when the pointer is on it, small as it is.)
  return by?.id ?? hit?.id ?? null;
}
/**
 * Whether a body stands before a place as the camera sees it. (From afar its outermost fiftieth hides nothing: a world whose middle is
 * just behind the edge is half seen still. (D1254) From near its ground so much less: from the ground, worlds up to 11° under
 * the horizon had their names written on the land.)
 */
export function hidden(eye: Vec3, p: Vec3, discs: readonly Pick<Disc, 'at' | 'R'>[], but?: Pick<Disc, 'at' | 'R'>): boolean {
  const v = sub(p, eye), l = len(v), u = scale(v, 1 / l);
  return discs.some((d) => { if (d === but) return false; const w = sub(d.at, eye), b = dot(w, u); return b > 0 && b < l && len(sub(w, scale(u, b))) < d.R - 0.02 * Math.min(d.R, Math.max(0, len(w) - d.R)) && len(sub(p, d.at)) > d.R; });
}

/** A body that would have its name on the picture: where it is, half its disc's width and height, the name's size (dots), and how much it counts (the less the sooner). */
export interface Named { id: number; x: number; y: number; rx: number; ry: number; w: number; h: number; rank: number }
export interface NameAt { id: number; x: number; y: number }
/** How far from its middle a star's glare is white (dots): its name stands outside (its `rx` and `ry` at least so much), and no line is drawn in it. `light`: the star's where the camera is, against what the eye is set for. */
export const glareWhite = (light: number, W: number): number => W * Math.min(0.15, 0.03 * Math.sqrt(light));
/**
 * Which names are shown, and where (their top left corners): each beside its body, right, left, under or over it, where it
 * covers no name before it and no disc; the ones that count most first. A name shown before keeps its place among its
 * equals, so that none flickers as the bodies move (`was`). None stands on what already lies over the picture (`keepOut`).
 */
export function namesShown(all: readonly Named[], W: number, H: number, was: readonly NameAt[] = [], keepOut: ReadonlyArray<readonly [number, number, number, number]> = []): NameAt[] {
  const had = new Map(was.map((n) => [n.id, n])), out: NameAt[] = [], boxes: Array<[number, number, number, number]> = [];
  const meets = (a: readonly [number, number, number, number], b: readonly [number, number, number, number], m: number) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
  const list = all.filter((n) => n.x > -n.rx && n.x < W + n.rx && n.y > -n.ry && n.y < H + n.ry).sort((a, b) => a.rank - b.rank || Number(had.has(b.id)) - Number(had.has(a.id)) || b.rx - a.rx || a.id - b.id);
  for (const n of list) {
    const most = Math.min(W, H) / 3, g = Math.min(n.rx, most) + 7, v = Math.min(n.ry, most) + 7, spots: Array<[number, number]> = [[n.x + g, n.y - n.h / 2], [n.x - g - n.w, n.y - n.h / 2], [n.x - n.w / 2, n.y + v], [n.x - n.w / 2, n.y - v - n.h]];
    // (Where it was against its body, first.)
    const h = had.get(n.id);
    if (h) spots.sort((a, b) => Math.hypot(a[0] - h.x, a[1] - h.y) - Math.hypot(b[0] - h.x, b[1] - h.y));
    for (const [x, y] of spots) {
      const box: [number, number, number, number] = [x, y, x + n.w, y + n.h];
      if (x < 2 || y < 2 || x + n.w > W - 2 || y + n.h > H - 2 || boxes.some((b) => meets(box, b, 3)) || keepOut.some((b) => meets(box, b, 0))) continue;
      if (list.some((o) => o !== n && o.rx > 2 && Math.hypot(Math.max(x - o.x, 0, o.x - box[2]) / (o.rx + 6), Math.max(y - o.y, 0, o.y - box[3]) / (o.ry + 6)) < 1)) continue;
      out.push({ id: n.id, x, y }); boxes.push(box);
      break;
    }
  }
  return out;
}

/** The parts of a line in the space (an orbit) that the picture shows: cut before the camera, and where a body stands before it. */
export function lineShown(c: Cam, W: number, H: number, line: readonly Vec3[], discs: readonly Pick<Disc, 'at' | 'R'>[]): Array<Array<[number, number]>> {
  const out: Array<Array<[number, number]>> = [], near = 1e-6, depth = (p: Vec3) => dot(sub(p, c.eye), c.fwd);
  let run: Array<[number, number]> = [];
  const end = () => { if (run.length > 1) out.push(run); run = []; };
  // (Only bodies more than a dot across can hide any of it.)
  const wide = discs.filter((d) => dotsOf(c.eye, d, c.fov, W) > 1).map((d) => ({ d, on: discOn(c, W, H, d) }));
  for (let i = 1; i < line.length; i++) {
    let a = line[i - 1], b = line[i], za = depth(a), zb = depth(b);
    const least = near * Math.max(Math.abs(za), Math.abs(zb));
    if (za <= least && zb <= least) { end(); continue; }
    if (za <= least) { a = add(a, scale(sub(b, a), (least - za) / (zb - za))); za = least; run = []; }
    const cut = zb <= least;
    if (cut) { b = add(a, scale(sub(b, a), (za - least) / (za - zb))); zb = least; }
    const pa = onPicture(c, W, H, a), pb = onPicture(c, W, H, b);
    if (!pa || !pb) { end(); continue; }
    // What each body that stands on or by it in the picture hides of it.
    const gone: Array<[number, number]> = [], x = pb[0] - pa[0], y = pb[1] - pa[1], l = x * x + y * y;
    for (const { d, on } of wide) {
      const s = on && l > 0 ? clamp(((on.x - pa[0]) * x + (on.y - pa[1]) * y) / l, 0, 1) : 0.5;
      if (on && Math.hypot(pa[0] + s * x - on.x, pa[1] + s * y - on.y) > on.out + 1) continue;
      const h = hides(c.eye, a, b, d, (s * za) / ((1 - s) * zb + s * za));
      if (h) gone.push(h);
    }
    const at = (t: number): [number, number] => { if (t <= 0 || t >= 1) return t <= 0 ? [pa[0], pa[1]] : [pb[0], pb[1]]; const q = onPicture(c, W, H, add(a, scale(sub(b, a), t)))!; return [q[0], q[1]]; };
    let from = 0;
    for (const [t0, t1] of [...gone.sort((p, q) => p[0] - q[0]), [1, 1]]) {
      if (t0 > from) { if (!run.length) run.push(at(from)); run.push(at(t0)); }
      if (t1 > t0) end();
      from = Math.max(from, t1);
    }
    if (cut) end();
  }
  end();
  return out;
}
/** Which part of a straight piece a body hides from the camera (0 to 1 along it; it is one part, or none); `mid`: where it passes the body's middle in the picture. */
function hides(eye: Vec3, a: Vec3, b: Vec3, d: Pick<Disc, 'at' | 'R'>, mid: number): [number, number] | null {
  // (Behind it, or within it.)
  const e = sub(eye, d.at), is = (t: number) => passes(e, sub(t <= 0 ? a : t >= 1 ? b : add(a, scale(sub(b, a), t)), d.at)) < d.R, some = [mid, 0, 1, 0.25, 0.5, 0.75].find(is);
  if (some === undefined) return null;
  const edge = (open: number): number => { if (is(open)) return open; let x = some, y = open; for (let i = 0; i < 40; i++) { const m = (x + y) / 2; if (is(m)) x = m; else y = m; } return y; };
  return [edge(0), edge(1)];
}

// ---------------------------------------------------------------- the list of its worlds
/** A body as the list has it: what it goes round, how far (au), the map linked to it, and whether the globe can wear that (an invented planet's). */
export interface Listed { id: number; name: string; kind: 'star' | 'planet' | 'moon'; around: number; au: number; map: string | null; worn: boolean }
export interface Row extends Listed { moons: Row[] }
/** The worlds of a system as they are listed: the stars, then the planets from the middle outward, each with its moons under it. */
export function worldList(all: readonly Listed[]): Row[] {
  const row = (b: Listed): Row => ({ ...b, moons: all.filter((m) => m.kind === 'moon' && m.around === b.id).sort((p, q) => p.au - q.au || p.id - q.id).map((m) => ({ ...m, moons: [] })) });
  const from = (b: Listed): number => { const s = all.find((x) => x.kind === 'star' && x.id === b.around); return b.au + (s ? s.au * 1e-6 : 0); };
  const of = (kind: Listed['kind']) => all.filter((b) => b.kind === kind).sort((p, q) => from(p) - from(q) || p.id - q.id).map(row);
  return [...of('star'), ...of('planet')];
}
/**
 * The world a system opens on: the one looked at there last, if it is still there; else the first planet whose map the globe
 * can wear (then such a moon); else the first planet; else the star, from outside. Null: there is nothing in it.
 */
export function opensOn(rows: readonly Row[], last: number | null = null): number | null {
  const flat = rows.flatMap((r) => [r, ...r.moons]), planets = rows.filter((r) => r.kind === 'planet');
  return (flat.find((r) => r.id === last) ?? planets.find((r) => r.worn) ?? flat.find((r) => r.worn) ?? planets[0] ?? flat[0])?.id ?? null;
}
