// The three ready films of a solar system of the user's own (D1253): past its worlds, a year of one of them seen from
// outside, an eclipse from the ground. What each shows at each second of the film, going by the film's time alone: the
// same film however long it takes to draw. (What is seen in them, and when it has come, is the view's and the app's.)
import * as A from './astro.ts';
import { sub, len, dot, normalize, type Vec3 } from './astro.ts';
import { orthonormal, rotate, type View } from './camera.ts';
import { toOwn, toWorld } from './worlds.ts';
import type { Mat3 } from './renderer.ts';
import * as V from './system-view.ts';
import { OUTSIDE } from './settings.ts';
import type { SystemCamera } from './system-flight.ts';
import type { Around, Meeting } from './bodies.ts';

export type ReadyFilm = 'past' | 'year' | 'eclipse';
/** What a film shows so many seconds after its part began. */
export type Shot = (seconds: number) => { view: View; time: number };
/** Where the camera stands: at which body, where home is from there, its view. */
export interface FilmAt { at: number; left: number; view: View }

const DAY = 86_400_000, RAD = Math.PI / 180;
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- past its worlds
/** A world of such a film: when its part begins, how long the flight there and the stay take (seconds). */
export interface Leg { id: number; from: number; fly: number; stay: number }
/** The longest flight from world to world (seconds): a long film stays longer at each. */
const LONGEST = 8;
/** How fast the camera goes round a world it stays at (degrees a second), at first and at last not at all. */
const DRIFT = 3;

/** The worlds in the film's order: the one the camera is at first, so that no way is flown twice. */
export const filmOrder = (ids: readonly number[], at: number): number[] => (ids.includes(at) ? [at, ...ids.filter((x) => x !== at)] : [...ids]);
/** The film's parts: each world's as long as the others', three fifths of it the flight there (none to the world the camera is at). */
export function filmLegs(ids: readonly number[], seconds: number, at: number): Leg[] {
  const there = ids[0] === at, one = seconds / (5 * ids.length - (there ? 3 : 0));
  let from = 0;
  return ids.map((id, i) => {
    const part = (there && i === 0 ? 2 : 5) * one, fly = there && i === 0 ? 0 : Math.min(LONGEST, 3 * one), leg = { id, from, fly, stay: part - fly };
    from += part;
    return leg;
  });
}
/** Whether a view of a world is one of the world: from off its ground, its middle in the picture. (Else a film that begins there begins as a flight there ends.) */
function seen(sys: SystemCamera, id: number, view: View, time: number, aspect: number): boolean {
  const cam = sys.cam(view, time), d = sys.stand(time, id);
  return len(sub(cam.eye, d.at)) > 1.05 * d.R && V.inView(cam, aspect, { ...d, R: 0 });
}
/** One of them: the flight from where the camera was left, then slowly round the world. `clock`: the film's, by its seconds. */
export function legShot(sys: SystemCamera, leg: Leg, was: FilmAt, clock: (s: number) => number, aspect: number): Shot {
  const t1 = clock(leg.from + leg.fly);
  sys.stands(was.at, was.left);
  let there: View | null = leg.fly > 0 && sys.fly(leg.id, was.view, clock(leg.from), aspect) ? null : seen(sys, leg.id, was.view, t1, aspect) ? was.view : sys.arrival(leg.id, was.view, t1, aspect);
  return (s) => {
    const time = clock(leg.from + s);
    if (!there && s < leg.fly) return { view: sys.at1(s / leg.fly, time), time };
    if (!there) { there = sys.at1(1, t1); sys.stands(leg.id, sys.left); }
    const round = -DRIFT * RAD * leg.stay * smooth((s - leg.fly) / Math.max(1e-6, leg.stay)), v = sys.carried(there, t1, time), z: Vec3 = [0, 0, 1];
    return { view: sys.clear(orthonormal({ pos: rotate(v.pos, z, round), fwd: rotate(v.fwd, z, round), up: rotate(v.up, z, round), fov: v.fov }), time), time };
  };
}

// ---------------------------------------------------------------- a year seen from outside
/** Orbits up to so many times as wide as the world's own are in the picture too. */
const NEIGHBOURS = 2.2;
/** How far round the system the camera swings while the year goes by (degrees). */
const SWING = 40;

/** The orbit whose year is filmed: a planet's own, a moon's planet's, a star's first planet's; null: nothing goes round. */
export function yearOf(sys: SystemCamera, id: number): number | null {
  const lines = sys.sys.lines(0), of = (x: number) => lines.find((l) => l.id === x), wide = (l: { around: number; points: readonly Vec3[] }) => { const c = sys.stand(0, l.around).at; return Math.max(...l.points.map((p) => len(sub(p, c)))); };
  // (A planet goes round a star, or round the system's middle: 0.)
  const central = (x: number) => x === 0 || sys.isStar(x);
  let l = of(id);
  while (l && !central(l.around) && of(l.around)) l = of(l.around);
  if (l && !sys.isStar(l.id) && central(l.around)) return l.id;
  // (At a star, or outside: the planet nearest its star of the ones that go round it, else of any.)
  const planets = lines.filter((x) => central(x.around) && !sys.isStar(x.id)).sort((a, b) => wide(a) - wide(b));
  return (planets.find((x) => x.around === id) ?? planets[0])?.id ?? null;
}
/** Over the orbits, that of the world and of those not much further out in the picture, while one year of it goes by. */
export function yearShot(sys: SystemCamera, id: number, seconds: number, time0: number, yearDays: number, aspect: number): Shot {
  const lines = sys.sys.lines(time0), own = lines.find((l) => l.id === id)!, star = sys.stand(time0, own.around).at;
  const wide = (l: { points: readonly Vec3[] }) => Math.max(...l.points.map((p) => len(sub(p, star))));
  const seen = lines.filter((l) => l.around === own.around && !sys.isStar(l.id) && wide(l) <= NEIGHBOURS * wide(own)).map((l) => l.points.map((p) => sub(p, star)));
  const cam = V.outsideCam(seen, aspect, V.FLIGHT_FOV, 32, -90, 0.86), z: Vec3 = [0, 0, 1];
  sys.stands(OUTSIDE, sys.left);
  return (s) => {
    const share = s / seconds, time = time0 + share * yearDays * DAY, a = SWING * RAD * (share - 0.5), at = sys.stand(time, own.around).at;
    return { view: sys.view({ eye: A.add(at, rotate(cam.eye, z, a)), fwd: rotate(cam.fwd, z, a), up: rotate(cam.up, z, a), fov: cam.fov }, time), time };
  };
}

// ---------------------------------------------------------------- an eclipse from the ground
/** The star and what hides it, as they stand to the place on the ground (km, on the world's own axes there). */
export interface Pass { star: { at: Vec3; R: number }; ball: { at: Vec3; R: number } }
/** How far the two discs are from touching (radians; under 0 they overlap), and from the one lying wholly in the other. */
export function gaps({ star, ball }: Pass): { touch: number; inner: number } {
  const a = Math.asin(Math.min(1, star.R / len(star.at))), b = Math.asin(Math.min(1, ball.R / len(ball.at)));
  const d = Math.acos(Math.max(-1, Math.min(1, dot(normalize(star.at), normalize(ball.at)))));
  return { touch: d - (a + b), inner: d - Math.abs(a - b) };
}
/** So high the star stands (degrees) over a place where an eclipse is filmed, or at least. */
const HIGH = 12, LEAST = 5;
/**
 * An eclipse of a star as its film from the ground needs it. Where only a part of the star is hidden, the place where most is has it on
 * the horizon: another some way toward the star, if it is hidden in part there too. Null: it is none to film.
 */
export function filmable(m: Meeting, a: Around, R: number): Meeting | null {
  if (!('front' in m.pair) || m.type === 'transit') return null;
  const { front, back } = m.pair, star = a.suns.find((s) => s.id === back), ball = a.suns.find((s) => s.id === front) ?? a.balls.find((b) => b.id === front);
  if (!star || !ball) return null;
  const to = normalize(star.at), up = normalize(m.place), high = Math.asin(Math.max(-1, Math.min(1, dot(to, up)))) / RAD;
  if (high >= (m.type === 'partial' ? HIGH : LEAST)) return m;
  if (m.type !== 'partial') return null;
  const place = rotate(up, normalize(A.cross(up, to)), (HIGH - high) * RAD), pos = A.scale(place, R), seen = gaps({ star: { at: sub(star.at, pos), R: star.R }, ball: { at: sub(ball.at, pos), R: ball.R } });
  return seen.touch < -0.3 * Math.asin(Math.min(1, star.R / len(star.at))) ? { ...m, place } : null;
}
/** The longest side of an eclipse that is filmed (ms). */
const MOST = 12 * 3_600_000;
/** How long after `mid` (before it: `dir` -1) `f` first is over 0 (ms). */
function until(f: (t: number) => number, mid: number, dir: 1 | -1): number {
  if (f(mid) >= 0) return 0;
  let a = 0, b = 60_000;
  while (b < MOST && f(mid + dir * b) < 0) { a = b; b *= 1.5; }
  if (b >= MOST) return MOST;
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (f(mid + dir * m) < 0) a = m; else b = m; }
  return b;
}
/** Of the film so much is the star wholly hidden, or a ring. */
const MIDDLE = 0.25;
/**
 * The film's clock: from the first touch to the last (or from the star's rise, to its setting: `high`, over 0 while it is up), the
 * greatest moment in the film's middle. Quick while the disc is eaten away, slow while the star is hidden or a ring: some minutes of
 * hours, and what the film is made for.
 */
export function eclipseClock(at: (t: number) => Pass, high: (t: number) => number, mid: number, seconds: number): { clock: (s: number) => number; before: number; after: number; whole: number } {
  const out = (t: number) => Math.max(gaps(at(t)).touch, -high(t)), inner = (t: number) => gaps(at(t)).inner;
  const room = 1.04, before = room * until(out, mid, -1) || 1_800_000, after = room * until(out, mid, 1) || 1_800_000, whole = Math.min(until(inner, mid, -1), until(inner, mid, 1));
  // (Even in the middle, then ever quicker: at MIDDLE of the way as long gone as the star is hidden.)
  const side = (L: number) => { const r = whole > 0 ? Math.max(0.003, whole / L) : 1, a = r < MIDDLE ? r / (2 * MIDDLE) : 1, p = a < 1 ? Math.log(r / 2 / (1 - a)) / Math.log(MIDDLE) : 1; return (u: number) => L * (a * u + (1 - a) * u ** p); };
  const [b, a] = [side(before), side(after)];
  return { clock: (s) => { const u = Math.max(-1, Math.min(1, (2 * s) / seconds - 1)); return mid + (u < 0 ? -b(-u) : a(u)); }, before, after, whole };
}
/** The eclipse seen from the ground: the star kept in the picture's middle, as a camera that follows the sky. `f`: the world's axes at a moment, `mid` that of the first view. */
export function eclipseShot(first: View, mid: number, at: (t: number) => Pass, f: (t: number) => Mat3, clock: (s: number) => number): Shot {
  const f0 = f(mid);
  return (s) => { const time = clock(s); return { view: orthonormal({ pos: first.pos, fwd: normalize(at(time).star.at), up: toOwn(f(time), toWorld(f0, first.up)), fov: first.fov }), time }; };
}
