// Eclipses of the Sun and of the Moon (the globe, step 3, D403): found from the Sun's and the Moon's places, as NASA
// finds them. The Moon is new (or full) once a lunation; an eclipse happens at those that fall near the Moon's nodes.
// Its greatest moment is when the shadow's axis passes nearest the Earth's centre (the Sun's), or the Moon passes
// nearest the axis of the Earth's shadow (the Moon's); its kind follows from the shadows' sizes then.
import { moment, obliquity, lonLatOf, R_EARTH, R_MOON, R_SUN, type Vec3 } from './astro.ts';

const RAD = Math.PI / 180, DAY = 86400000;

export type EclipseKind = 'solar' | 'lunar';
export type EclipseType = 'total' | 'annular' | 'partial' | 'penumbral';

export interface Eclipse {
  kind: EclipseKind;
  type: EclipseType;
  /** Its greatest moment (milliseconds since 1970, UTC). */
  time: number;
  /**
   * Where it is greatest (degrees): the Sun's, the place under the shadow's axis (when the axis misses the Earth, the
   * place nearest it); the Moon's, the place with the Moon overhead.
   */
  lon: number; lat: number;
  /**
   * The Sun's: gamma, the axis's least distance from the Earth's centre in Earth radii (below about 1, the shadow's
   * middle crosses the Earth). The Moon's: the share of its diameter in the umbra (from 1, total; penumbral: below 0).
   */
  magnitude: number;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
const angle = (a: Vec3, b: Vec3): number => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b)))));

/** The Moon's ecliptic longitude less the Sun's (degrees, -180 to 180): 0 at new Moon, ±180 at full. */
function elongation(t: number): number {
  const m = moment(new Date(t));
  const e = obliquity((m.jdTT - 2451545) / 36525) * RAD, c = Math.cos(e), s = Math.sin(e);
  const lon = (p: Vec3) => Math.atan2(p[1] * c + p[2] * s, p[0]);
  const d = (lon(m.moon) - lon(m.sun)) / RAD;
  return ((((d + 180) % 360) + 360) % 360) - 180;
}

/**
 * The next new Moon (`full` false) or full Moon after `t` (before it when `dir` is -1), to the second: where the
 * elongation less its aim crosses zero going up (the Moon overtakes about 12° a day).
 */
export function syzygy(t: number, full: boolean, dir: 1 | -1 = 1): number {
  const aim = full ? 180 : 0;
  const f = (x: number) => { const d = elongation(x) - aim; return ((((d + 180) % 360) + 360) % 360) - 180; };
  const step = 0.5 * DAY;
  let a = t, fa = f(a);
  for (let i = 0; i < 80; i++) {
    const b = a + dir * step, fb = f(b);
    // (Going forward, from below zero to above; going back, from above to below. A jump of nearly 360° is the turn
    // round, half a lunation away: not a crossing.)
    const [lo, flo, hi, fhi] = dir > 0 ? [a, fa, b, fb] : [b, fb, a, fa];
    if (flo <= 0 && fhi > 0 && fhi - flo < 90) {
      let x0 = lo, x1 = hi;
      while (x1 - x0 > 1000) { const xm = (x0 + x1) / 2; if (f(xm) <= 0) x0 = xm; else x1 = xm; }
      return (x0 + x1) / 2;
    }
    a = b; fa = fb;
  }
  return NaN;
}

/** The least of a smooth function over [a, b], by golden sections, to a second. */
function least(f: (t: number) => number, a: number, b: number): number {
  const g = (Math.sqrt(5) - 1) / 2;
  let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
  while (b - a > 1000) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
  }
  return (a + b) / 2;
}

/** The Moon's shadow's axis at a moment: its direction, its point nearest the Earth's centre, and that distance (km). */
function axis(t: number): { u: Vec3; near: Vec3; gamma: number; along: number; dSM: number; m: ReturnType<typeof moment> } {
  const m = moment(new Date(t));
  const d = sub(m.moon, m.sun), dSM = len(d), u: Vec3 = [d[0] / dSM, d[1] / dSM, d[2] / dSM];
  const k = -dot(m.moon, u);
  const near: Vec3 = [m.moon[0] + u[0] * k, m.moon[1] + u[1] * k, m.moon[2] + u[2] * k];
  return { u, near, gamma: len(near), along: k, dSM, m };
}

/**
 * (D405) Where the Moon's shadow falls at a moment (longitude, latitude): where its axis meets the Earth, or, while the
 * axis passes beside it, the place nearest the axis (the edge of the day side the shadow grazes).
 */
export function shadowPlace(t: number): [number, number] {
  const { u, near, gamma, m } = axis(t);
  let at: Vec3 = gamma > 1e-6 ? [near[0] * R_EARTH / gamma, near[1] * R_EARTH / gamma, near[2] * R_EARTH / gamma] : near;
  if (gamma < R_EARTH) {
    const back = Math.sqrt(R_EARTH * R_EARTH - gamma * gamma);
    at = [near[0] - u[0] * back, near[1] - u[1] * back, near[2] - u[2] * back];
  }
  return lonLatOf(at, m.gmst);
}

/** The eclipse of the Sun at the new Moon near `t`, if there is one. */
export function solarEclipseAt(newMoon: number): Eclipse | null {
  const time = least((t) => axis(t).gamma, newMoon - 0.3 * DAY, newMoon + 0.3 * DAY);
  const { u, near, gamma, along, dSM, m } = axis(time);
  // The shadows' radii where the axis passes the Earth (km): the penumbra's, and the umbra's (below 0: the antumbra's).
  const rPen = R_MOON + (along * (R_SUN + R_MOON)) / dSM;
  if (gamma > R_EARTH + rPen) return null;
  let type: EclipseType = 'partial';
  let at: Vec3 = [near[0] * R_EARTH / gamma, near[1] * R_EARTH / gamma, near[2] * R_EARTH / gamma];
  if (gamma < R_EARTH) {
    // Central: where the axis meets the ground, the umbra's radius says total, or annular if it no longer reaches.
    const back = Math.sqrt(R_EARTH * R_EARTH - gamma * gamma);
    at = [near[0] - u[0] * back, near[1] - u[1] * back, near[2] - u[2] * back];
    type = R_MOON - ((along - back) * (R_SUN - R_MOON)) / dSM > 0 ? 'total' : 'annular';
  }
  const [lon, lat] = lonLatOf(at, m.gmst);
  return { kind: 'solar', type, time, lon, lat, magnitude: gamma / R_EARTH };
}

/** The Earth's shadow at the Moon (radians, seen from the Earth's centre): umbra, penumbra, the Moon's own radius. */
function shadowAtMoon(m: ReturnType<typeof moment>): { delta: number; umbra: number; penumbra: number; moonR: number } {
  const dM = len(m.moon), dS = len(m.sun);
  const parM = Math.asin(R_EARTH / dM), parS = Math.asin(R_EARTH / dS), sunR = Math.asin(R_SUN / dS);
  // (Danjon's rule, as NASA's canon: the Earth's radius made a 1/85 larger for its air.)
  const k = 1 + 1 / 85;
  return {
    delta: angle(m.moon, [-m.sun[0], -m.sun[1], -m.sun[2]]),
    umbra: k * parM - sunR + parS, penumbra: k * parM + sunR + parS, moonR: Math.asin(R_MOON / dM),
  };
}

/** The eclipse of the Moon at the full Moon near `t`, if there is one (penumbral ones too). */
export function lunarEclipseAt(fullMoon: number): Eclipse | null {
  const time = least((t) => shadowAtMoon(moment(new Date(t))).delta, fullMoon - 0.3 * DAY, fullMoon + 0.3 * DAY);
  const m = moment(new Date(time));
  const s = shadowAtMoon(m);
  if (s.delta > s.penumbra + s.moonR) return null;
  const magnitude = (s.umbra + s.moonR - s.delta) / (2 * s.moonR);
  const type: EclipseType = magnitude >= 1 ? 'total' : magnitude > 0 ? 'partial' : 'penumbral';
  const [lon, lat] = lonLatOf(m.moon, m.gmst);
  return { kind: 'lunar', type, time, lon, lat, magnitude };
}

/**
 * The next eclipse of the Sun or of the Moon after the moment `from` (before it when `dir` is -1), a minute or more
 * away from it; the Moon's penumbral ones (hardly seen) left out unless asked for. Null if none in five years.
 */
export function findEclipse(kind: EclipseKind, from: number, dir: 1 | -1 = 1, penumbral = false): Eclipse | null {
  let t = from;
  for (let i = 0; i < 64; i++) {
    const s = syzygy(t, kind === 'lunar', dir);
    if (!Number.isFinite(s)) return null;
    const e = kind === 'solar' ? solarEclipseAt(s) : lunarEclipseAt(s);
    if (e && (penumbral || e.type !== 'penumbral') && (dir > 0 ? e.time > from + 60000 : e.time < from - 60000)) return e;
    t = s + dir * 2 * DAY;
  }
  return null;
}
