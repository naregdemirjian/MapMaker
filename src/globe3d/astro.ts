// Where the Sun and the Moon are, and how the Earth is turned, at any moment (the globe, D400; from its concept).
// Low-precision but real astronomy, after J. Meeus, Astronomical Algorithms (2nd ed.): the Sun from chapter 25
// (about 0.01°), the Moon from chapter 47 (its 60 + 60 main terms, about 10" in longitude), sidereal time from
// chapter 12. The frame is the Earth's mean equator and equinox of date: x toward the equinox, z toward the
// north pole, kilometres from the Earth's centre. Good enough to put a real eclipse's shadow in the right place.

export type Vec3 = [number, number, number];

const RAD = Math.PI / 180;
export const AU_KM = 149597870.7;
export const R_EARTH = 6371.0, R_MOON = 1737.4, R_SUN = 695700.0;

/** Julian day (UT) of a JavaScript Date. */
export const julianDay = (date: Date): number => date.getTime() / 86400000 + 2440587.5;

/** TT - UT in seconds (Espenak and Meeus' polynomials for 1986-2150; outside them a rough parabola). */
export function deltaT(year: number): number {
  const t = year - 2000;
  if (year >= 1986 && year < 2005) return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
  if (year >= 2005 && year < 2050) return 62.92 + 0.32217 * t + 0.005589 * t * t;
  if (year >= 2050 && year < 2150) return -20 + 32 * ((year - 1820) / 100) ** 2 - 0.5628 * (2150 - year);
  return -20 + 32 * ((year - 1820) / 100) ** 2;
}

const norm360 = (x: number): number => ((x % 360) + 360) % 360;

/** Mean obliquity of the ecliptic (degrees). */
export const obliquity = (T: number): number => 23.4392911 - 0.0130042 * T - 1.64e-7 * T * T + 5.04e-7 * T ** 3;

/** Greenwich mean sidereal time (radians) at Julian day `jdUT`. */
export function gmst(jdUT: number): number {
  const T = (jdUT - 2451545.0) / 36525;
  return norm360(280.46061837 + 360.98564736629 * (jdUT - 2451545.0) + 0.000387933 * T * T - (T ** 3) / 38710000) * RAD;
}

/** Ecliptic longitude and latitude (degrees) and distance (km) to equatorial x, y, z (km). */
function eclToEq(lon: number, lat: number, dist: number, T: number): Vec3 {
  const e = obliquity(T) * RAD, l = lon * RAD, b = lat * RAD;
  const x = Math.cos(b) * Math.cos(l), y = Math.cos(b) * Math.sin(l), z = Math.sin(b);
  return [dist * x, dist * (y * Math.cos(e) - z * Math.sin(e)), dist * (y * Math.sin(e) + z * Math.cos(e))];
}

/** The Sun's geocentric position (km), apparent, at Julian day `jdTT`. */
export function sunPosition(jdTT: number): Vec3 {
  const T = (jdTT - 2451545.0) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M * RAD) + (0.019993 - 0.000101 * T) * Math.sin(2 * M * RAD) + 0.000289 * Math.sin(3 * M * RAD);
  const trueLon = L0 + C, v = M + C;
  const R = (1.000001018 * (1 - e * e)) / (1 + e * Math.cos(v * RAD));
  const omega = 125.04 - 1934.136 * T;
  const lambda = trueLon - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  return eclToEq(norm360(lambda), 0, R * AU_KM, T);
}

// Meeus table 47.A: D, M, M', F, Σl (1e-6 degree), Σr (1e-3 km).
const LR: readonly (readonly number[])[] = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968], [0, 0, 2, 0, 213618, -569925],
  [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149], [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138],
  [2, 0, 1, 0, 53322, -170733], [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0], [0, 0, 1, -2, 10980, 79661],
  [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210], [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208],
  [2, 1, 0, 0, -6766, 30824], [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403], [0, 1, -2, 0, -2689, -7003],
  [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056], [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884],
  [0, 1, 2, 0, -2120, 5751], [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0], [3, 0, -1, 0, -892, 3258],
  [2, 1, 1, 0, -810, 2616], [4, -1, -2, 0, 759, -1897], [0, 2, -1, 0, -713, -2117], [2, 2, -1, 0, -700, 2354],
  [2, 1, -2, 0, 691, 0], [2, -1, 0, -2, 596, 0], [4, 0, 1, 0, 549, -1423], [0, 0, 4, 0, 537, -1117],
  [4, -1, 0, 0, 520, -1571], [1, 0, -2, 0, -487, -1739], [2, 1, 0, -2, -399, 0], [0, 0, 2, -2, -381, -4421],
  [1, 1, 1, 0, 351, 0], [3, 0, -2, 0, -340, 0], [4, 0, -3, 0, 330, 0], [2, -1, 2, 0, 327, 0],
  [0, 2, 1, 0, -323, 1165], [1, 1, -1, 0, 299, 0], [2, 0, 3, 0, 294, 0], [2, 0, -1, -2, 0, 8752],
];
// Meeus table 47.B: D, M, M', F, Σb (1e-6 degree).
const B: readonly (readonly number[])[] = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822],
  [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324], [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463],
  [2, -1, 0, 1, 2211], [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475], [0, 1, 1, -1, -1410],
  [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107], [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833],
  [0, 0, 1, -3, 777], [4, 0, -2, 1, 671], [2, 0, 0, -3, 607], [2, 0, 2, -1, 596], [2, -1, 1, -1, 491],
  [2, 0, -2, 1, -451], [0, 0, 3, -1, 439], [2, 0, 2, 1, 422], [2, 0, -3, -1, 421], [2, 1, -1, 1, -366],
  [2, 1, 0, 1, -351], [4, 0, 0, 1, 331], [2, -1, 1, 1, 315], [2, -2, 0, -1, 302], [0, 0, 1, 3, -283],
  [2, 1, 1, -1, -229], [1, 1, 0, -1, 223], [1, 1, 0, 1, 223], [0, 1, -2, -1, -220], [2, 1, -1, -1, -220],
  [1, 0, 1, 1, -185], [2, -1, -2, -1, 181], [0, 1, 2, 1, -177], [4, 0, -2, -1, 176], [4, -1, -1, -1, 166],
  [1, 0, 1, -1, -164], [4, 0, 1, -1, 132], [1, 0, -1, -1, -119], [4, -1, 0, -1, 115], [2, -2, 0, 1, 107],
];

/** The Moon's geocentric position (km), at Julian day `jdTT`. */
export function moonPosition(jdTT: number): Vec3 {
  const T = (jdTT - 2451545.0) / 36525;
  const Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + T ** 3 / 538841 - T ** 4 / 65194000);
  const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + T ** 3 / 545868 - T ** 4 / 113065000);
  const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + T ** 3 / 24490000);
  const Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + T ** 3 / 69699 - T ** 4 / 14712000);
  const F = norm360(93.272095 + 483202.0175233 * T - 0.0036539 * T * T - T ** 3 / 3526000 + T ** 4 / 863310000);
  const A1 = norm360(119.75 + 131.849 * T), A2 = norm360(53.09 + 479264.29 * T), A3 = norm360(313.45 + 481266.484 * T);
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  let sl = 0, sr = 0, sb = 0;
  for (const [d, m, mp, f, l, r] of LR as number[][]) {
    const arg = (d * D + m * M + mp * Mp + f * F) * RAD, k = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sl += l * k * Math.sin(arg);
    sr += r * k * Math.cos(arg);
  }
  for (const [d, m, mp, f, b] of B as number[][]) {
    const arg = (d * D + m * M + mp * Mp + f * F) * RAD, k = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sb += b * k * Math.sin(arg);
  }
  sl += 3958 * Math.sin(A1 * RAD) + 1962 * Math.sin((Lp - F) * RAD) + 318 * Math.sin(A2 * RAD);
  sb += -2235 * Math.sin(Lp * RAD) + 382 * Math.sin(A3 * RAD) + 175 * Math.sin((A1 - F) * RAD) + 175 * Math.sin((A1 + F) * RAD) + 127 * Math.sin((Lp - Mp) * RAD) - 115 * Math.sin((Lp + Mp) * RAD);
  // (Nutation in longitude, its main term, so the Moon is apparent as the Sun is.)
  const omega = 125.04452 - 1934.136261 * T;
  const dpsi = -0.00478 * Math.sin(omega * RAD);
  return eclToEq(norm360(Lp + sl / 1e6 + dpsi), sb / 1e6, 385000.56 + sr / 1000, T);
}

/** Everything a scene needs about a moment: Sun and Moon (km, equatorial of date) and the Earth's turn (radians). */
export interface Moment { date: Date; jdUT: number; jdTT: number; sun: Vec3; moon: Vec3; gmst: number }

export function moment(date: Date): Moment {
  const jdUT = julianDay(date);
  const year = date.getUTCFullYear() + date.getUTCMonth() / 12;
  const jdTT = jdUT + deltaT(year) / 86400;
  return { date, jdUT, jdTT, sun: sunPosition(jdTT), moon: moonPosition(jdTT), gmst: gmst(jdUT) };
}

/** A place on the Earth (degrees, km above the sphere) as an equatorial position at sidereal time `g`. */
export function earthPoint(lonDeg: number, latDeg: number, altKm: number, g: number): Vec3 {
  const r = R_EARTH + altKm, lon = lonDeg * RAD + g, lat = latDeg * RAD;
  return [r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat)];
}

/** Longitude and latitude (degrees) of an equatorial direction or point on the Earth at sidereal time `g`. */
export function lonLatOf(p: Vec3, g: number): [number, number] {
  const r = Math.hypot(p[0], p[1], p[2]);
  let lon = (Math.atan2(p[1], p[0]) - g) / RAD;
  lon = ((lon + 540) % 360) - 180;
  return [lon, Math.asin(p[2] / r) / RAD];
}

/**
 * Where the Moon's shadow axis meets the Earth's sphere (degrees), or null when it misses: the line from the Sun
 * through the Moon. Used to check the eclipse against NASA's published track.
 */
export function shadowAxisHit(m: Moment): [number, number] | null {
  const s = m.sun, mo = m.moon;
  const d: Vec3 = [mo[0] - s[0], mo[1] - s[1], mo[2] - s[2]], n = Math.hypot(d[0], d[1], d[2]), u: Vec3 = [d[0] / n, d[1] / n, d[2] / n];
  // Ray from the Moon along u against the sphere of the Earth at the origin.
  const b = mo[0] * u[0] + mo[1] * u[1] + mo[2] * u[2];
  const c = mo[0] ** 2 + mo[1] ** 2 + mo[2] ** 2 - R_EARTH ** 2;
  const h = b * b - c;
  if (h < 0) return null;
  const t = -b - Math.sqrt(h);
  const p: Vec3 = [mo[0] + u[0] * t, mo[1] + u[1] * t, mo[2] + u[2] * t];
  return lonLatOf(p, m.gmst);
}

// ---- small vector helpers ----
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const normalize = (a: Vec3): Vec3 => scale(a, 1 / len(a));
