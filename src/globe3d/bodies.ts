// The other bodies round the world in view (step 5a, D1110): the stars in its sky, its moons, the planet it goes round
// as a moon, its sister worlds. Numbers only, no drawing: where each is, how much light it gives and gets, which
// shadows fall now, what is worth drawing, and when two of them next stand in line.
//
// Places are km from the middle of the world in view, on the globe's own axes (an invented planet's orbit in the x-y
// plane, its star going round in its year: worlds.ts). Light is on the globe's one scale (light.ts): the Earth's
// sunlight 1. What the project holds of a star system is read by src/ui/globe-bodies.ts and handed in as a `SystemOf`.
import * as A from './astro.ts';
import type { Vec3 } from './astro.ts';
import { SUN_TEFF, massOfLight, starColour, starRadiusKm } from './light.ts';
import type { World } from './worlds.ts';

const { add, sub, scale, dot, cross, len, normalize } = A;
const RAD = Math.PI / 180, DAY = 86_400_000, TWO_PI = 2 * Math.PI;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const asin = (x: number) => Math.asin(clamp(x, -1, 1)), acos = (x: number) => Math.acos(clamp(x, -1, 1));
const luminance = (c: Vec3) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Julian day (UT) of a moment (ms since 1970, UTC). */
const jdOf = (time: number) => time / DAY + 2440587.5;
/** The angle between two directions (radians; exact also where they nearly meet). */
export const apart = (a: Vec3, b: Vec3): number => Math.atan2(len(cross(a, b)), dot(a, b));

// ---------------------------------------------------------------- what there is
/** A star in the world's sky: where, its radius (km), its face (kelvin), its light and mass (the Sun's 1), the lot its face is drawn by, and the light the world gets from it. */
export interface Sun { id: number; name: string; at: Vec3; R: number; teffK: number; lightSun: number; massSun: number; seed: number; S: number }

/**
 * What a body without a picture of its own is to the light: bare rock (seen brightest from right behind the eye, dim
 * at its edge's phase, as the Moon), or a ball with air or clouds over it (soft, as a white globe).
 */
export type Surface = 'rock' | 'soft';

/**
 * A moon, the planet the world goes round, or a sister world. `hue`: its colour, as bright as white; `albedo`: how
 * much light it sends straight back at full (its geometric albedo: the Moon 0.12, the Earth 0.43); `map`: the map
 * linked to it, if any; `around`: what it goes round (0: the middle).
 */
export interface Ball { id: number; name: string; kind: 'planet' | 'moon'; at: Vec3; R: number; hue: Vec3; albedo: number; surface: Surface; map: string | null; around: number; /** (Step 6a) What the light on it is multiplied by, where every world is lit alike. */ glow?: number }

/** All that is round the world at a moment: its stars (the first the one that gives it the most light) and the balls (the nearest first). */
export interface Around { suns: Sun[]; balls: Ball[] }

/** The world itself among them, in the lists of what shades what. */
export const SELF = -1;

// ---------------------------------------------------------------- a star system, as it is handed in
export interface StarOf { id: number; name: string; lightSun: number; teffK: number; massSun?: number; seed: number }
export type BodyOf = Omit<Ball, 'at'>;
/**
 * A star system on axes of its own (km): what is in it, where it all is at a moment (ms since 1970, UTC), and the world
 * in view's part in it: its number, the way its orbit's plane faces, and the stars it goes round (whose light makes its day).
 */
export interface SystemOf {
  stars: StarOf[];
  bodies: BodyOf[];
  places(time: number): Map<number, Vec3>;
  home: number;
  up: Vec3;
  mains: number[];
  /** Its axes are the globe's already (the real planets with their moons): nothing is turned. */
  asItStands?: boolean;
  /** How long a body takes once round what it goes round (days), and how much faster than its mean it moves at its closest: for the finder's steps. */
  pace?(id: number): { days: number; quick: number };
  /** The same system with only these bodies and what they go round (the finder asks for two at a time). */
  only?(ids: number[]): SystemOf;
  /** (D1137) Its stars have no names of the user's (a planet's own second star): none are written over the sky. */
  unnamed?: true;
  /** ...and the world itself in it: its name there, and what it goes round (a moon: its planet). */
  homeName?: string;
  homeAround?: number;
}

/** The world's own star as the globe draws it today: the Sun, or an invented planet's by its description. To the last digit (D1110). */
function ownSun(w: World, jdTT: number): Sun {
  const s = w.star;
  return { id: 0, name: s ? 'Star' : 'Sun', at: w.sun(jdTT), R: s?.R ?? A.R_SUN, teffK: s?.teffK ?? SUN_TEFF, lightSun: s?.lightSun ?? 1, massSun: s?.massSun ?? 1, seed: s?.seed ?? 1, S: w.light(jdTT) };
}

/** Three axes at right angles: `d` first, `up` as near as can be the third. (Where the two are alike: any.) */
function axesOf(d: Vec3, up: Vec3): [Vec3, Vec3, Vec3] {
  const x = normalize(d);
  let z = sub(up, scale(x, dot(up, x)));
  if (len(z) < 1e-9) { const o: Vec3 = Math.abs(x[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; z = sub(o, scale(x, dot(o, x))); }
  z = normalize(z);
  return [x, cross(z, x), z];
}

/** The light the world gets from each star (the Earth's sunlight 1): together `S`, shared by their light and distance. */
export function lightShares(S: number, stars: ReadonlyArray<{ lightSun: number; km: number }>): number[] {
  const raw = stars.map((s) => Math.max(0, s.lightSun) / Math.max(s.km, 1) ** 2), all = raw.reduce((m, v) => m + v, 0);
  return raw.map((v) => (all > 0 ? (S * v) / all : S / Math.max(1, raw.length)));
}

/**
 * What is round a world at a moment (ms since 1970, UTC).
 *
 * Without a system: its star alone, exactly as the globe has it. With one, the whole system is turned as one piece,
 * each moment, so that the light the world goes round (its star; for a pair the middle of their light) stands where
 * the globe has its star, and the world's orbit lies in the globe's x-y plane. So day, night and season stay as its own
 * map and climate have them. Only the direction is the globe's: distances and all angles between bodies are the
 * system's own, so an eclipse on its map is an eclipse here. (On a stretched orbit the whole of it, the stars apart,
 * sways a little through the year against the sky's stars: no one sees it, and nothing is bent.)
 *
 * The light: what the planet's description says, shared among all the stars by their own light and distance.
 */
export function aroundAt(w: World, sys: SystemOf | null, time: number): Around {
  const jdTT = A.moment(new Date(time)).jdTT, own = ownSun(w, jdTT);
  if (!sys) return { suns: [own], balls: [] };
  const at = sys.places(time), home = at.get(sys.home) ?? ([0, 0, 0] as Vec3);
  const rel = (id: number): Vec3 | null => { const p = at.get(id); return p && p.every(Number.isFinite) ? sub(p, home) : null; };
  // The stars that can be in its sky (one that would stand inside the world cannot).
  const stars = sys.stars.flatMap((s) => {
    const p = s.id === sys.home ? null : rel(s.id), R = starRadiusKm(s.lightSun, s.teffK);
    return p && len(p) > R + w.R ? [{ ...s, p, R, km: len(p) }] : [];
  });
  const shares = lightShares(own.S, stars);
  // Where the light it goes round comes from: its stars' directions, each by the light it gives.
  let light: Vec3 = [0, 0, 0];
  stars.forEach((s, i) => { if (sys.mains.includes(s.id)) light = add(light, scale(s.p, shares[i] / s.km)); });
  if (len(light) < 1e-6 * own.S) {
    // (Two alike on either side of it, or none it goes round: the brightest; without any star, the middle of the system.)
    const most = stars.length ? stars[shares.indexOf(Math.max(...shares))].p : scale(home, -1);
    light = len(most) > 0 ? normalize(most) : [1, 0, 0];
  }
  let turn = (v: Vec3): Vec3 => v;
  if (!sys.asItStands) {
    const [a, b, c] = axesOf(light, sys.up), [x, y, z] = axesOf(own.at, [0, 0, 1]);
    turn = (v) => add(scale(x, dot(v, a)), add(scale(y, dot(v, b)), scale(z, dot(v, c))));
  }
  const suns: Sun[] = stars.length
    ? stars.map((s, i) => ({ id: s.id, name: s.name, at: turn(s.p), R: s.R, teffK: s.teffK, lightSun: s.lightSun, massSun: s.massSun ?? massOfLight(s.lightSun), seed: s.seed, S: shares[i] })).sort((a, b) => b.S - a.S)
    // (A system without a star: the planet's description has one, which the globe draws today.)
    : [own];
  const balls = sys.bodies.flatMap((b) => {
    const p = b.id === sys.home ? null : rel(b.id);
    return p && len(p) > b.R + w.R ? [{ ...b, at: turn(p) }] : [];
  }).sort((a, b) => len(a.at) - len(b.at) || a.id - b.id);
  return { suns, balls: apartFrom(balls, suns) };
}

/** Those that stand free: none inside a star, and of two that would stand one inside the other the larger alone. */
function apartFrom(balls: Ball[], suns: Sun[]): Ball[] {
  const free = balls.filter((b) => suns.every((s) => len(sub(b.at, s.at)) > b.R + s.R));
  return free.filter((b) => free.every((o) => o === b || o.R < b.R || (o.R === b.R && o.id > b.id) || len(sub(b.at, o.at)) > b.R + o.R));
}

// ---------------------------------------------------------------- a planet's own second star
/** A small lot: the same numbers for the same seed, always (as light.ts). */
function lot(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * How near a pair of stars a planet's orbit round both can be, as a multiple of the stars' distance from each other:
 * nearer in, the pair throws it out (M. J. Holman and P. A. Wiegert, Astronomical Journal 117, 621, 1999, their
 * equation 3; `e` how stretched the pair's orbit is, `mu` the lighter star's share of their mass). An even pair on
 * circles: 2.39.
 */
export const pairReach = (e: number, mu: number): number =>
  1.6 + 5.1 * e - 2.22 * e * e + 4.12 * mu - 4.27 * e * mu - 5.09 * mu * mu + 4.61 * e * e * mu * mu;
/** The same for a planet round one star of two: how far out it can be, as a share of the stars' distance (their equation 1). */
export const besideReach = (e: number, mu: number): number =>
  0.464 - 0.38 * mu - 0.631 * e + 0.586 * mu * e + 0.15 * e * e - 0.198 * mu * e * e;

/** A planet's own two stars, as its description has them: both in the middle of its orbit, or the second far beside. */
export interface PairSpec {
  arrangement: 'circumbinary' | 'companion';
  stars: [StarOf, StarOf];
  /** The planet's orbit: its mean distance (au), how stretched, its year (days), its radius (km). */
  au: number; e: number; yearDays: number; R: number;
  /** A far star's distance from the planet (au). */
  companionAu?: number;
  seed: number;
}

/**
 * How far apart a pair stands that its planet goes round, where no one says: a share of what the planet's orbit
 * leaves room for (0.35 to 0.8 of the widest that keeps it: `pairReach`, by the planet's own closest approach), by
 * the planet's own lot; never so near that the stars touch.
 */
export function pairApart(p: Pick<PairSpec, 'stars' | 'au' | 'e' | 'seed'>): number {
  const [a, b] = p.stars, ma = a.massSun ?? massOfLight(a.lightSun), mb = b.massSun ?? massOfLight(b.lightSun);
  const widest = (p.au * (1 - p.e) * A.AU_KM) / pairReach(0, Math.min(ma, mb) / (ma + mb));
  const touch = starRadiusKm(a.lightSun, a.teffK) + starRadiusKm(b.lightSun, b.teffK);
  const km = widest * (0.35 + 0.45 * lot(p.seed * 7919 + 17)());
  return Math.max(Math.min(Math.max(km, 3 * touch), widest), 1.1 * touch);
}

/** A planet with a second star of its own, as a star system (its stars on circles in the plane of its orbit). */
export function pairSystem(p: PairSpec): SystemOf {
  const [a, b] = p.stars, ma = a.massSun ?? massOfLight(a.lightSun), mb = b.massSun ?? massOfLight(b.lightSun);
  const l = lot(p.seed * 7919 + 17); l();
  const phase = TWO_PI * l(), close = p.arrangement === 'circumbinary';
  // (A far star's distance is told from the planet. Nearer than a planet's orbit can bear it, it stands where it can.)
  const km = close ? pairApart(p) : Math.max((p.companionAu ?? 100) * A.AU_KM, (p.au * A.AU_KM) / Math.max(0.05, besideReach(0, mb / (ma + mb))));
  const days = 365.25 * Math.sqrt((km / A.AU_KM) ** 3 / (ma + mb));
  const HOME = 0, year = Math.max(0.1, p.yearDays);
  return {
    unnamed: true,
    stars: [a, b], bodies: [], home: HOME, up: [0, 0, 1], mains: close ? [a.id, b.id] : [a.id],
    places: (time) => {
      const d = jdOf(time) - 2451545, th = phase + (TWO_PI * d) / days, u: Vec3 = [Math.cos(th), Math.sin(th), 0], y = (TWO_PI * d) / year;
      const planet: Vec3 = [-p.au * A.AU_KM * Math.cos(y), -p.au * A.AU_KM * Math.sin(y), 0];
      return new Map<number, Vec3>(close
        ? [[HOME, planet], [a.id, scale(u, (-km * mb) / (ma + mb))], [b.id, scale(u, (km * ma) / (ma + mb))]]
        : [[HOME, planet], [a.id, [0, 0, 0]], [b.id, scale(u, km)]]);
    },
    pace: (id) => ({ days: id === HOME ? year : days, quick: 1 }),
  };
}

// ---------------------------------------------------------------- the light a body sends back
/**
 * How bright a ball is at a phase (radians: 0 full, pi new) against full. A soft ball by Lambert's law; bare rock by
 * the Moon's own, measured (K. Krisciunas and B. Schaefer, PASP 103, 1033, 1991): at half phase the Moon gives a
 * twelfth of the full Moon's light, a white ball a third.
 */
export function phaseLight(surface: Surface, alpha: number): number {
  const a = clamp(Math.abs(alpha), 0, Math.PI);
  if (surface === 'soft') return (Math.sin(a) + (Math.PI - a) * Math.cos(a)) / Math.PI;
  const d = a / RAD;
  return Math.pow(10, -0.4 * (0.026 * d + 4e-9 * d ** 4));
}

/** The light (the Earth's sunlight 1) that reaches a place `km` from a ball lit with `S`, seen at a phase. */
export const sentBack = (S: number, albedo: number, surface: Surface, R: number, km: number, alpha: number): number =>
  S * albedo * phaseLight(surface, alpha) * (R / Math.max(km, R)) ** 2;

/** What gives light of its own: where it is and what it sends out (its light at a place: S at the world, by the square of the distance). */
const lightAtPlace = (s: Sun, at: Vec3): number => s.S * (len(s.at) / Math.max(len(sub(s.at, at)), s.R)) ** 2;

/** A neighbour as a lamp: from where, how wide it stands (radians), its light and its colour (as bright as white). */
export interface Lamp { id: number; from: Vec3; wide: number; E: number; hue: Vec3; km: number }

/**
 * A ball's light at a place (km on the globe's axes) by all the stars, in their colours and its own, less what a body
 * between a star and it keeps away.
 */
export function lampOf(b: Pick<Ball, 'id' | 'at' | 'R' | 'hue' | 'albedo' | 'surface' | 'glow'>, suns: readonly Sun[], place: Vec3, blocks: ReadonlyArray<{ at: Vec3; R: number }> = []): Lamp {
  const to = sub(b.at, place), km = len(to);
  let c: Vec3 = [0, 0, 0];
  for (const s of suns) {
    const alpha = apart(sub(s.at, b.at), sub(place, b.at));
    const kept = blocks.reduce((k, o) => k * litOf(b, s, o), 1);
    c = add(c, scale(starColour(s.teffK), sentBack(lightAtPlace(s, b.at), b.albedo, b.surface, b.R, km, alpha) * kept * (b.glow ?? 1)));
  }
  const seen: Vec3 = [c[0] * b.hue[0], c[1] * b.hue[1], c[2] * b.hue[2]], E = luminance(seen);
  return { id: b.id, from: km > 0 ? scale(to, 1 / km) : [0, 0, 1], wide: asin(b.R / km), E, hue: E > 0 ? scale(seen, 1 / E) : b.hue, km };
}

/** (D1135) How much of a ball a star lights with another body before it: by the share of its face in the shadow (a small body's shadow on a giant takes little of the giant's light). */
function litOf(b: { at: Vec3; R: number }, star: { at: Vec3; R: number }, by: { at: Vec3; R: number }): number {
  const s = shadowAt(star, by, b.at);
  if (!s || s.off >= s.half + b.R) return 1;
  // (As a whole the soft edge counts as one at the body's own width; far behind a small body the star's ring is seen round it.)
  const deep = Math.min(1, ((by.R / s.behind) * (len(sub(star.at, b.at)) / star.R)) ** 2), wide = Math.max(by.R, by.R * (1 - deep) + s.half * (1 - Math.sqrt(deep)));
  return 1 - covered(b.R, wide, s.off) * (deep < 1 ? deep : 1);
}

/** The world in view as a ball among the others: what it is to a moon's dark side. */
export const worldBall = (w: Pick<World, 'R' | 'air'>, hue: Vec3 = [0.92, 1, 1.22], albedo = w.air ? 0.434 : 0.13): Ball =>
  ({ id: SELF, name: '', kind: 'planet', at: [0, 0, 0], R: w.R, hue: scale(hue, 1 / luminance(hue)), albedo, surface: w.air ? 'soft' : 'rock', map: null, around: 0 });

/** The neighbours that light the world's night, the strongest first (each at the world's middle). */
export function nightLamps(a: Around, R: number, most = 2, least = 1e-9): Lamp[] {
  const self = { at: [0, 0, 0] as Vec3, R };
  return a.balls.map((b) => lampOf(b, a.suns, [0, 0, 0], [self])).filter((l) => l.E > least * a.suns.reduce((m, s) => m + s.S, 0)).sort((p, q) => q.E - p.E).slice(0, most);
}

// ---------------------------------------------------------------- shadows
/** Share of a disc of angular radius `a` hidden by one of radius `b`, `d` apart (as scene.ts and the shader have it). */
export function covered(a: number, b: number, d: number): number {
  if (d >= a + b) return 0;
  if (d <= Math.abs(b - a)) return b >= a ? 1 : (b * b) / (a * a);
  const a2 = a * a, b2 = b * b, d2 = d * d;
  const x = a2 * acos((d2 + a2 - b2) / (2 * d * a)) + b2 * acos((d2 + b2 - a2) / (2 * d * b)) - 0.5 * Math.sqrt(Math.max(0, (-d + a + b) * (d + a - b) * (d - a + b) * (d + a + b)));
  return clamp(x / (Math.PI * a2), 0, 1);
}

/** How much of a star's light a place keeps with another body in the way (1 all, 0 none): the edge as soft as the star is wide. */
export function keeps(place: Vec3, star: { at: Vec3; R: number }, other: { at: Vec3; R: number }): number {
  const toS = sub(star.at, place), toB = sub(other.at, place), ds = len(toS), db = len(toB);
  if (db >= ds || dot(toS, toB) <= 0) return 1;
  return 1 - covered(asin(star.R / ds), asin(other.R / db), apart(toS, toB));
}

/** What the balls leave of a star's light at the camera, and how much of its corona shows (1: all; hidden whole by a ball less than six times as wide in the sky). */
export function hiddenBy(balls: readonly Ball[], eye: Vec3, s: { at: Vec3; R: number }): { lets: number; corona: number } {
  const wide = (o: { at: Vec3; R: number }) => asin(o.R / len(sub(o.at, eye))), rs = wide(s);
  let lets = 1, small = false;
  for (const b of balls) {
    const k = keeps(eye, s, b);
    if (k === 1) continue;
    lets *= k;
    if (k < 0.03 && wide(b) < 6 * rs) small = true;
  }
  return { lets, corona: small && lets < 0.03 ? 1 - lets / 0.03 : 0 };
}

/** A shadow that can fall now: star `sun` (its place in the list), the body `by` (a ball's place, or SELF) and what it falls `on`. */
export interface Shade { sun: number; by: number; on: number }

/** How a body's shadow lies at another: how far the shadow's middle passes from it, and how wide its half shadow and its full one are there (km; full: below 0, the star's ring is seen round the body). Null: the other is not behind it. */
export function shadowAt(star: { at: Vec3; R: number }, by: { at: Vec3; R: number }, on: Vec3): { off: number; half: number; full: number; behind: number } | null {
  const d = sub(by.at, star.at), km = len(d), u = scale(d, 1 / km), to = sub(on, by.at), behind = dot(to, u);
  if (!(behind > 0)) return null;
  return { off: len(sub(to, scale(u, behind))), half: by.R + (behind * (star.R + by.R)) / km, full: by.R - (behind * (star.R - by.R)) / km, behind };
}

/** Every shadow that touches a body now: those on the world in view (its radius `R`) and on the balls. */
export function shadesNow(a: Around, R: number, stars = a.suns.length): Shade[] {
  const self = { at: [0, 0, 0] as Vec3, R }, of = (i: number) => (i === SELF ? self : a.balls[i]);
  const all = [SELF, ...a.balls.keys()], out: Shade[] = [];
  for (let sun = 0; sun < Math.min(stars, a.suns.length); sun++) for (const by of all) for (const on of all) {
    if (by === on) continue;
    const s = shadowAt(a.suns[sun], of(by), of(on).at);
    if (s && s.off < s.half + of(on).R) out.push({ sun, by, on });
  }
  return out;
}

// ---------------------------------------------------------------- the light of rings
export interface RingOf { inner: number; outer: number; opacity: number; /** What its grains send back (0 to 1), and how dense it is by the way across it (0 the inner edge, 1 the outer). */ albedo: number; dense?(t: number): number }

/**
 * The light a ring throws on the ground under it (the world's sunlight 1), at the place with `up` its way up, the
 * star along `l` (unit), the ring's pole `pole`: summed over the ring as it is drawn (its lit face sends light back,
 * its dark face lets a little through; the planet's own shadow lies on it). It lights the night of a ringed world.
 */
export function ringLight(ring: RingOf, up: Vec3, l: Vec3, pole: Vec3, steps: [number, number] = [6, 36]): number {
  const [nr, na] = steps, z = dot(up, pole), sunSide = Math.sign(dot(l, pole)) || 1, side = Math.sign(z) || 1, mu0 = Math.abs(dot(l, pole));
  const [, e1, e2] = axesOf(pole, l);
  let sum = 0;
  for (let i = 0; i < nr; i++) {
    const t = (i + 0.5) / nr, r = ring.inner + (ring.outer - ring.inner) * t, a = clamp(ring.opacity * (ring.dense ? ring.dense(t) : 0.8), 0, 1);
    const area = (r * (ring.outer - ring.inner)) / nr * (TWO_PI / na);
    for (let j = 0; j < na; j++) {
      const th = ((j + 0.5) / na) * TWO_PI, p = add(scale(e1, r * Math.cos(th)), scale(e2, r * Math.sin(th)));
      // (In the planet's own shadow: behind it, nearer its axis than its radius.)
      const along = dot(p, l);
      if (along < 0 && dot(p, p) - along * along < 1) continue;
      const to = sub(p, up), d = len(to), cosUp = dot(to, up) / d;
      if (cosUp <= 0) continue;                         // (under the horizon)
      const muV = Math.abs(dot(to, pole)) / d, face = side === sunSide ? 1 : 0.8 * (1 - a);
      const back = Math.pow(Math.max(dot(to, l) / d, 0), 6);      // (grains seen against the star are brighter)
      const L = (a * ring.albedo * face * ((2 * mu0) / (mu0 + muV + 1e-3)) * (1 + 1.5 * back)) / Math.PI;
      sum += (L * cosUp * area * muV) / (d * d);
    }
  }
  return sum;
}

// ---------------------------------------------------------------- what is worth drawing
/** The most drawn as balls, and as points of light. */
export const MOST_BALLS = 8, MOST_POINTS = 24;
/** Wider than this (dots of the picture across) a body is a ball, not a point; fainter than this (magnitudes) it is not seen. */
export const BALL_FROM = 1.2, FAINTEST = 6.5;
/**
 * (Step 6a) A body coming nearer. From POINT_HELD dots across its point of light grows no brighter; from BALL_FROM to
 * POINT_UNTIL the point gives way to the ball. That is as bright there as the point was, white at the most, and falls
 * (evenly by the logarithm of its width) to its ground's true light at BALL_TRUE: so it looks as bright all the way.
 */
export const POINT_HELD = 0.4, POINT_UNTIL = 4.5, BALL_TRUE = 16;
/** The Sun's magnitude at the Earth: light E (the Earth's sunlight 1) is of magnitude SUN_MAGNITUDE - 2.5 log10 E. */
export const SUN_MAGNITUDE = -26.74;
export const magnitudeOf = (E: number): number => (E > 0 ? SUN_MAGNITUDE - 2.5 * Math.log10(E) : Infinity);

/** One body as the camera sees it: its place in the list, from the camera (km), how far, how many dots across, the light it sends to the camera (a point's: as much as is drawn of it), its magnitude. */
export interface Seen { index: number; to: Vec3; km: number; dots: number; lamp: Lamp; magnitude: number; /** A point's: how much of it is still there, the ball coming in under it. */ share?: number }

/**
 * What of the balls is worth drawing from `eye` (km on the globe's axes) with a lens of `fov` degrees across `W` dots:
 * as balls those wider than a dot of the picture (the widest first), as points of light those too small but bright
 * enough to be seen (the brightest first); each with a fixed most (`most`: that of the balls). A ball the world hides, or behind the camera, is
 * left out by the caller, who knows the picture (`inPicture`).
 */
export function worthDrawing(a: Around, eye: Vec3, fov: number, W: number, inPicture: (to: Vec3, R: number, id: number) => boolean = () => true, faintest = FAINTEST, most = MOST_BALLS): { balls: Seen[]; points: Seen[] } {
  const dot1 = (2 * Math.tan((fov * RAD) / 2)) / W, balls: Seen[] = [], points: Seen[] = [];
  a.balls.forEach((b, index) => {
    const to = sub(b.at, eye), km = len(to);
    if (!(km > b.R) || !inPicture(to, b.R, b.id)) return;
    const lamp = lampOf(b, a.suns, eye), dots = (2 * asin(b.R / km)) / dot1, magnitude = magnitudeOf(lamp.E);
    if (dots >= BALL_FROM) balls.push({ index, to, km, dots, lamp, magnitude });
    // (Step 6a: a point until its ball is there whole.)
    if (dots < POINT_UNTIL && magnitude <= faintest) points.push({ index, to, km, dots, lamp: { ...lamp, E: lamp.E * Math.min(1, POINT_HELD / dots) ** 2 }, magnitude, share: 1 - smooth(BALL_FROM, POINT_UNTIL, dots) });
  });
  balls.sort((p, q) => q.dots - p.dots); points.sort((p, q) => p.magnitude - q.magnitude);
  // (More balls than are drawn: the smallest of them as points, where they are bright enough.)
  const over = balls.splice(most).filter((s) => s.magnitude <= faintest), gone = new Set(over.map((s) => s.index));
  return { balls, points: [...points.filter((p) => !gone.has(p.index)), ...over.map((s) => ({ ...s, lamp: { ...s.lamp, E: s.lamp.E * Math.min(1, POINT_HELD / s.dots) ** 2 }, share: 1 }))].sort((p, q) => p.magnitude - q.magnitude).slice(0, MOST_POINTS) };
}

// ---------------------------------------------------------------- the finder
/**
 * Two bodies in line. `front` passes before `back` as seen from the world (a moon before the star: an eclipse of the
 * star; a sister world before it: a transit; one moon before another), or the world's own shadow falls on `on` (an
 * eclipse of the moon) by the light of star `of`.
 */
export type Pair = { front: number; back: number } | { on: number; of: number };
/** How: the star (or the body behind) hidden whole somewhere; a ring of it left; only partly; a small body crossing its face; a ball in the world's full, or only its half shadow. */
export type MeetingType = 'total' | 'annular' | 'partial' | 'transit' | 'penumbral';
export interface Meeting {
  pair: Pair; type: MeetingType;
  /** Its greatest moment (ms since 1970, UTC). */
  time: number;
  /** How near: for one before another, how far the line through both passes from the world's middle (its radii: under 1 it meets the ground); for the world's shadow, the share of the ball's width in the full shadow. */
  near: number;
  /** The place on the ground where it is greatest (a way up on the globe's axes): under the line through both, or with the shaded ball overhead. */
  place: Vec3;
}

/** The least of a smooth function over [a, b], by golden sections, to a second (as eclipses.ts). */
function least(f: (t: number) => number, a: number, b: number): number {
  const g = (Math.sqrt(5) - 1) / 2;
  let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
  while (b - a > 1000) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
  }
  return (a + b) / 2;
}

interface Disc { at: Vec3; R: number }
/** What a pair is at a moment: how far apart in the sky (radians), and how near they must come to touch. */
function gap(w: World, a: Around, p: Pair): { d: number; touch: number; f: Disc; b: Disc; star: boolean } | null {
  const of = (id: number): (Disc & { star: boolean }) | null => {
    const s = a.suns.find((x) => x.id === id), b = s ? null : a.balls.find((x) => x.id === id);
    return s ? { at: s.at, R: s.R, star: true } : b ? { at: b.at, R: b.R, star: false } : null;
  };
  if ('on' in p) {
    const s = of(p.of), b = of(p.on);
    if (!s || !b) return null;
    const ds = len(s.at), db = len(b.at);
    // (Danjon's rule, as eclipses.ts and NASA's canon: a world with air throws a shadow a 1/85 larger.)
    const k = w.air ? 1 + 1 / 85 : 1;
    return { d: apart(b.at, scale(s.at, -1)), touch: k * asin(w.R / db) + asin(s.R / ds) + asin(w.R / ds) + asin(b.R / db), f: b, b: s, star: false };
  }
  const f = of(p.front), b = of(p.back);
  if (!f || !b) return null;
  const df = len(f.at), db = len(b.at);
  if (df >= db) return { d: Math.PI, touch: 0, f, b, star: b.star };
  // (Seen from somewhere on the world: its own width counts, by how much nearer the one in front is.)
  return { d: apart(f.at, b.at), touch: asin(f.R / df) + asin(b.R / db) + asin(w.R / df) - asin(w.R / db), f, b, star: b.star };
}

/** How far the line from the one behind through the one in front passes from the world's middle (km), and where. */
function lineBy(f: Disc, b: Disc): { off: number; near: Vec3; along: number; u: Vec3; apartKm: number } {
  const d = sub(f.at, b.at), apartKm = len(d), u = scale(d, 1 / apartKm), along = -dot(f.at, u), near = add(f.at, scale(u, along));
  return { off: len(near), near, along, u, apartKm };
}

/** The meeting at the pair's nearest near `t` (between t0 and t1), if they touch. */
function meetingBetween(w: World, at: (t: number) => Around, p: Pair, t0: number, t1: number): Meeting | null {
  const far = 1e12;
  if ('on' in p) {
    const time = least((t) => gap(w, at(t), p)?.d ?? far, t0, t1), a = at(time), g = gap(w, a, p);
    if (!g || g.d >= g.touch) return null;
    const db = len(g.f.at), ds = len(g.b.at), k = w.air ? 1 + 1 / 85 : 1, mine = asin(g.f.R / db);
    const full = k * asin(w.R / db) - asin(g.b.R / ds) + asin(w.R / ds), near = (full + mine - g.d) / (2 * mine);
    return { pair: p, type: near >= 1 ? 'total' : near > 0 ? 'partial' : 'penumbral', time, near, place: normalize(g.f.at) };
  }
  const time = least((t) => { const g = gap(w, at(t), p); return g && g.d < 1 ? lineBy(g.f, g.b).off : far; }, t0, t1), g = gap(w, at(time), p);
  if (!g || g.d >= 1) return null;
  const { off, near, along, u, apartKm } = lineBy(g.f, g.b), R = w.R;
  if (!(along > 0) || off > R + g.f.R + (along * (g.b.R + g.f.R)) / apartKm) return null;
  let place = off > 1e-6 ? scale(near, 1 / off) : normalize(near), type: MeetingType = 'partial';
  // (A body that takes less than a ninth of the other's face crosses it: a transit.)
  const small = asin(g.f.R / len(g.f.at)) < asin(g.b.R / len(g.b.at)) / 3;
  if (off < R) {
    const back = Math.sqrt(R * R - off * off);
    place = normalize(sub(near, scale(u, back)));
    type = g.f.R - ((along - back) * (g.b.R - g.f.R)) / apartKm > 0 ? 'total' : 'annular';
  }
  return { pair: p, type: small ? 'transit' : type, time, near: off / R, place };
}

/**
 * The next time a pair stands in line as seen from the world, after `from` (before it when `dir` is -1), a minute or
 * more away; null: not within `years`, or never (the two are not both there). It goes from one approach to the next
 * by how fast the two close in on each other, so that it steps wide while they are far apart and never over a meeting.
 */
export function nextMeeting(w: World, sys: SystemOf, pair: Pair, from: number, dir: 1 | -1 = 1, years = 1000): Meeting | null {
  const ids = 'on' in pair ? [pair.on, pair.of] : [pair.front, pair.back], part = sys.only?.([sys.home, ...ids]) ?? sys;
  const at = (t: number) => aroundAt(w, part, t), end = from + dir * years * 365.25 * DAY;
  if (!gap(w, at(from), pair)) return null;
  // The widest step: a small part of the quickest turn among them.
  const turns = [part.home, ...ids].map((id) => part.pace?.(id) ?? { days: 30, quick: 1 }).map((p) => p.days / Math.max(1, p.quick)).filter((d) => Number.isFinite(d) && d > 0);
  if (!turns.length) return null;
  const quickest = Math.min(...turns) * DAY, widest = quickest / 16, finest = quickest / 3000;
  const way = (t: number): { g: NonNullable<ReturnType<typeof gap>>; to: Vec3 } | null => {
    const g = gap(w, at(t), pair);
    return g && { g, to: 'on' in pair ? add(normalize(g.f.at), normalize(g.b.at)) : sub(normalize(g.f.at), normalize(g.b.at)) };
  };
  let t = from, a = way(t), before = Infinity;
  for (let i = 0; i < 400_000 && a; i++) {
    // How fast the two draw across the sky against each other now.
    const h = finest * 0.25 * dir, a2 = way(t + h);
    if (!a2) return null;
    const speed = len(sub(a2.to, a.to)) / Math.abs(h), room = a.g.d - a.g.touch;
    const step = clamp(speed > 0 ? (0.5 * Math.abs(room)) / speed : widest, finest, widest);
    const closing = a2.g.d < a.g.d;
    // At a nearest approach (closing in before, drawing apart now) near enough to touch: look at it closely.
    if (!closing && before < Infinity && a.g.d < 3 * a.g.touch + 0.05) {
      const span = Math.max(4 * finest, before), m = meetingBetween(w, at, pair, ...(dir > 0 ? [t - span, t + span] : [t - span, t + span]) as [number, number]);
      if (m && (dir > 0 ? m.time > from + 60_000 : m.time < from - 60_000)) return m;
    }
    before = closing ? step : Infinity;
    t += dir * step;
    if (dir > 0 ? t > end : t < end) return null;
    a = way(t);
  }
  return null;
}

/** The pairs that can stand in line as seen from the world: each star with every ball and every other star, and the world's shadow on its moons and its planet. */
export function pairsOf(a: Around): Pair[] {
  const out: Pair[] = [];
  for (const s of a.suns) {
    for (const o of a.suns) if (o !== s) out.push({ front: o.id, back: s.id });
    for (const b of a.balls) { out.push({ front: b.id, back: s.id }); out.push({ on: b.id, of: s.id }); }
  }
  return out;
}

/** The soonest of several pairs' next meetings (the latest before, when `dir` is -1). */
export function nextOfAny(w: World, sys: SystemOf, pairs: readonly Pair[], from: number, dir: 1 | -1 = 1, years = 100): Meeting | null {
  let best: Meeting | null = null;
  for (const p of pairs) {
    const left = best ? Math.abs(best.time - from) / (365.25 * DAY) : years, m = nextMeeting(w, sys, p, from, dir, left);
    if (m && (!best || (dir > 0 ? m.time < best.time : m.time > best.time))) best = m;
  }
  return best;
}
