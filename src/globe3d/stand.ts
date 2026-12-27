// (D1204) Standing on a world: the view from a place of its ground, which way it looks on coming there, how the hand and the
// wheel turn it, and how many of the stars the day there leaves. Pure functions, no drawing. As every view of the globe
// (camera.ts): on the world's own turning axes, in the Earth's units.
import { dot, len, sub, normalize, type Vec3 } from './astro.ts';
import * as C from './camera.ts';
import type { AirColumn } from './light.ts';

const RAD = Math.PI / 180;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** The camera stands on the ground while it is no higher than this (km; camera.ts MIN_ALT is as low as it comes). */
export const STANDS_KM = 3;
/** The lens (degrees across the picture): on coming to the ground, and the widest and the longest the wheel sets. */
export const LENS = { first: 84, wide: 100, long: 2.5 };
/** The horizon's place on coming there: this share of half the picture's height under its middle. */
const HORIZON = 0.62;

/** A thing in the sky: where it is from the world's middle, how large (its radius), whether it is a star. */
export interface Over { at: Vec3; R: number; star: boolean }

/** Where a thing stands over a place: how high over the horizon, toward where (from north, clockwise), and how wide it is (degrees). */
export function standsOver(lon: number, lat: number, o: Pick<Over, 'at' | 'R'>): { up: number; toward: number; wide: number } {
  const p = C.placePoint(lon, lat, C.MIN_ALT), f = C.localFrame(p), to = sub(o.at, p), way = normalize(to);
  return {
    up: Math.asin(clamp(dot(way, f.up), -1, 1)) / RAD,
    toward: ((Math.atan2(dot(way, f.east), dot(way, f.north)) / RAD) + 360) % 360,
    wide: (2 * Math.asin(Math.min(1, o.R / Math.max(len(to), 1e-9)))) / RAD,
  };
}

/** How high over the horizon (degrees) a ring `r` radii out stands on the equator's side, seen from a latitude: where it is highest. */
export function ringHeight(lat: number, r: number): number {
  const c = Math.cos(lat * RAD);
  return Math.asin(clamp((r * c - 1) / Math.sqrt(r * r + 1 - 2 * r * c), -1, 1)) / RAD;
}

/**
 * The view on coming to a place of the ground, for a picture `aspect` times as wide as high: the horizon low in it, and toward
 * what there is to see. The world's rings (`rings`: their edges in its radii): their whole arc on the equator's side, or, near
 * the equator, where they pass overhead, along them, away from the sun. Else the widest world in its sky (a moon's
 * planet, looked up to). Else the sun, where it is up. Else the way the camera looked (`was`: from north, clockwise).
 */
export function standView(lon: number, lat: number, aspect: number, o: { sky: readonly Over[]; rings: readonly [number, number] | null; was: number }): C.View {
  const tall = Math.atan(Math.tan((LENS.first / 2) * RAD) / aspect) / RAD, low = HORIZON * tall;
  const up = o.sky.map((x) => ({ star: x.star, ...standsOver(lon, lat, x) })).filter((x) => x.up > -x.wide / 2).sort((a, b) => b.wide - a.wide);
  const sun = up.find((x) => x.star), world = up.find((x) => !x.star && x.wide > 1);
  let toward = o.was, pitch = low;
  if (o.rings && ringHeight(lat, o.rings[1]) > 4) {
    toward = ringHeight(lat, (o.rings[0] + o.rings[1]) / 2) < low + tall ? (lat < 0 ? 0 : 180) : sun && sun.toward < 180 ? 270 : 90;
  } else if (world) { toward = world.toward; pitch = clamp(world.up - 0.45 * tall, low, 80); }
  else if (sun) toward = sun.toward;
  return C.overPlace(lon, lat, C.MIN_ALT, toward, pitch, LENS.first);
}

/** Whether a view is one from the ground: as low as the camera comes, and not down at it. */
export const looksOut = (v: C.View): boolean => C.altitude(v) <= STANDS_KM && C.headingPitch(v)[1] > -15;

/** The hand on the ground: the sky under the pointer follows it (`dx`, `dy`: dots of a picture `W` wide), the horizon level. */
export function turned(v: C.View, W: number, dx: number, dy: number): C.View {
  // (camera.ts look turns nine tenths of the lens across the picture; here the middle's dots follow the pointer's.)
  const k = (2 * Math.tan((v.fov * RAD) / 2)) / (0.9 * v.fov * RAD), up = normalize(v.pos), level = Math.sqrt(Math.max(0, 1 - dot(v.fwd, up) ** 2));
  return C.look(v, W, (-dx * k) / Math.max(0.3, level), -dy * k);
}

/** The wheel on the ground, `steps` closer: a longer lens; further off, a wider one. Null: it was the widest already. */
export function lens(v: C.View, steps: number): C.View | null {
  if (steps < 0 && v.fov >= LENS.wide - 1e-6) return null;
  return { ...v, fov: clamp(v.fov * Math.pow(0.88, steps), Math.min(LENS.long, v.fov), Math.max(LENS.wide, v.fov)) };
}

/**
 * How much of the sky's stars the day leaves to a camera low in a world's air (1: all): none from a little after its sun has set
 * (2° under the horizon) backwards, all once it is 9° under; less hidden the thinner the air over the camera is; all in a
 * total eclipse. (From space the stars are drawn as a camera set for them would have them, whatever the day under them: that is
 * the look's; from the ground in broad daylight they were a fault.) `suns`: the way to each from the camera, and how much of
 * its disc shows.
 */
export function starsByDay(a: AirColumn, eye: Vec3, suns: () => ReadonlyArray<{ way: Vec3; shows: number }>): number {
  const h = len(eye) - a.Rg, deep = a.on ? a.rayleigh[1] * a.rayleighH * Math.exp(-h / a.rayleighH) + a.mieScat[1] * a.mieH * Math.exp(-h / a.mieH) : 0;
  // (So little air over the camera, from 65 km up on the Earth, dims none that one could see: just as it was. (D1206) All of
  // them under the thin, dusty air of Mars too.)
  const hides = 1 - Math.exp(-((350 * deep) ** 1.5)), up = normalize(eye);
  if (hides < 0.004) return 1;
  let day = 0;
  for (const s of suns()) day = Math.max(day, smooth(-9, -2, Math.asin(clamp(dot(normalize(s.way), up), -1, 1)) / RAD) * smooth(0, 0.03, s.shows));
  return 1 - day * hides;
}

/**
 * (D1254) How far day stands over a camera on the ground that looks away from its suns: all of `day` (what the stars lose to it), none
 * with a sun in the picture, which sets the camera itself, as in a photograph into the sun; evenly between, up to a seventh of
 * the picture's width beyond its edge. `suns`: where each is from the picture's middle, in the picture's widths (null: behind the
 * camera), how high it stands (the sine), and its light against the brightest's. `tall`: the picture's height in its widths.
 */
export function awayFromSuns(day: number, tall: number, suns: ReadonlyArray<{ at: readonly [number, number] | null; up: number; S: number }>): number {
  for (const s of suns) if (s.at) day *= 1 - smooth(-0.05, 0, s.up) * smooth(0.003, 0.03, s.S) * (1 - smooth(0, 0.15, Math.max(Math.abs(s.at[0]) - 0.5, Math.abs(s.at[1]) - tall / 2)));
  return day;
}
