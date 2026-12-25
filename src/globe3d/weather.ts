// Weather (step 3 of the overhaul, D1060): an invented planet's clouds, from causes. Numbers only, no drawing: what
// the app tells of a planet's climate (WeatherSpec: src/ui/globe-weather.ts makes it from the Planet Studio's own
// figures), and what follows from it for the picture of its clouds, which the card then draws (weather-gl.ts):
//
//   how much cloud, where    the cover's rule (fitted to the Earth's measured cloud cover on the app's own climate of
//                            the Earth: BRIEF.md of step 3, section 3), as much of it as the planet's own cloud
//                            setting asks: coverByMonth;
//   its storms               by its turning and size: where its storm belts lie (between its cells of circulation),
//                            how large its storms are (the Rossby radius: by its day, its gravity and its air's
//                            height) and so how many go round a belt; none on a slow turner; on a world that keeps one
//                            face to its star, air drawn to the point under the star: circulationOf, stormsOf;
//   the weather of a moment  the winds with those storms in them, the air over each place traced back two days
//                            (air that came from nearer the equator rose: cloud; from nearer the pole it sank: clear;
//                            drawn together from far apart: a front), and what kinds of cloud belong where (towers
//                            where it is warm and rains, decks over cool seas under sinking air, heaps over the trade
//                            seas, sheets and bands in the storm belts): weatherFields.
//
// By lot (knowingly, as the star's spots: no one knows a made-up planet's weather of the day): which storms stand
// where, and the fine shapes. Everything else from the planet's own numbers.
import { monthsAt } from './heat.ts';

/** What the app tells of a planet for its clouds: its climate by place and month, and its own numbers. */
export interface WeatherSpec {
  /** The grid of the climate's pictures: W by H, longitude -180 to 180 across, rows from the north. */
  W: number; H: number;
  /** For each of the year's months, by place: the air's temperature at the ground (°C), the rain and snow (mm in the month). */
  temp: Float32Array[]; rain: Float32Array[];
  /** Where on its orbit the planet is in each month (the star's longitude, radians from the northern spring: as the heat's). */
  lambda: number[];
  /** A month's length in the Earth's days (the rain is told by the planet's own month). */
  monthDays: number;
  /** By place: the sea's share (0 land, 1 sea), the ground's height (km above the sea, 0 at sea), the sea's currents (K warmer or cooler). */
  sea: Float32Array; heightKm: Float32Array; currents: Float32Array;
  /** The planet: its radius (km), its turning (radians a second, never negative), whether it turns the other way, whether one face stays toward its star. */
  radiusKm: number; omega: number; retrograde: boolean; locked: boolean;
  /** Its circulation, as the Planet Studio reckons it: the edge of its tropical cells (degrees), its cells in a hemisphere. */
  hadleyDeg: number; cells: number;
  /** Its gravity (the Earth's 1) and its air's scale height (km): with its turning, the size of its storms. */
  gravity: number; scaleHeightKm: number;
  /** Its own cloud setting: how much of its sky clouds cover on average (0 to 1), and how bright they are (the Earth's 0.45). */
  clouds: number; cloudAlbedo: number;
  /** Its air's pressure at the ground (bar; the Earth's 1 where none is given): thin air holds thin cloud. */
  pressureBar?: number;
  /** The lot its storms and fine shapes are drawn by. */
  seed: number;
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const DEG = Math.PI / 180;

/**
 * How thick a planet's thickest cloud can be, against the Earth's: thin air holds little water or ice above a place,
 * so its clouds are veils one sees the ground through (Mars's, at 6 thousandths of the Earth's air). By the square
 * root of the pressure; from half a bar up, as the Earth's.
 */
export function thinAir(pressureBar: number): number { return clamp(Math.sqrt(Math.max(pressureBar, 0) / 0.5), 0.12, 1); }

/** A small lot: the same numbers for the same seed, always (as light.ts's). */
export function lot(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- how much cloud, where
/**
 * The cover's rule (percent): fitted to the Earth's cloud cover as satellites measured it (ISCCP, 2003 to 2007), from
 * the app's own climate of the Earth (r 0.69 over place and month, error 12.7 points). `rain`: by the rain's turnover
 * f = 1 - exp(-rain / hold / 2), `hold` the water the air can hold above the place; `sea`; `coolSea`: over a sea
 * cooler than 26 °C, wholly from 6 °C; `upwelling`: a cold current under sinking air; `wetSea`: sea times f; `cold`:
 * air colder than -15 °C. Then stretched about its mean (`stretch`: the rule is flatter than the measured cover).
 */
export const COVER = { base: 34, rain: 36, sea: 13, coolSea: 23, upwelling: 2, wetSea: -19, cold: -2, stretch: 1.35 };
/**
 * A world with one face to its star (points of cover; not from the Earth: no such world is measured). Its air rises
 * about the point under the star all the time and sinks everywhere else: a thick shield of cloud there, some 40
 * degrees out (`up`), clearer skies from the day's edge over the night side (`down`, wholly from 110 degrees). As
 * such worlds' climate models have it (the cloud under the star is what keeps them from overheating).
 */
export const ONE_FACE = { up: 38, out: 40, down: 26, from: 55, to: 110 };
/** The Earth's own edge of the tropical cells as the Planet Studio reckons it (degrees): the rule's latitudes are the Earth's, moved by a planet's own. */
export const EARTH_HADLEY = 35.1;
/** The water the air can hold above a place at a temperature (mm; as the Planet Studio's rain model). */
export const holdMm = (tC: number): number => 48 * Math.exp(0.066 * (Math.min(tC, 30) - 27));
/** The rain's turnover at a place (0 dry, toward 1 where the month's rain is many times what the air holds): rain in mm in 30.4 days. */
export const turnover = (rainMm: number, tC: number): number => 1 - Math.exp(-Math.max(0, rainMm) / holdMm(tC) / 2);

/** The latitude (degrees) of row j of a grid of H rows, from the north. */
export const latOfRow = (j: number, H: number): number => 90 - ((j + 0.5) * 180) / H;

/** The share of the sky that the planet's setting asks for (the Earth's 0.5: two thirds, as measured). */
export const coverAsked = (setting: number): number => 1 - Math.pow(1 - clamp(setting, 0, 1), 1.5);

/**
 * The cloud cover by place for each month (0 to 1): the rule on the planet's own climate, and as much of it as the
 * planet's own setting asks (one power on the clear share of every place and month, so that the mean over the planet
 * and the year is what is asked: where the climate has more cloud there is more, whatever the amount).
 */
export function coverByMonth(s: WeatherSpec): Cover { return whole(coverSteps(s)); }
interface Cover { cover: Float32Array[]; asked: number; rule: number; power: number }
/** (D1171) Work in steps, done at once. */
const whole = <T>(steps: Generator<void, T, void>): T => { for (;;) { const r = steps.next(); if (r.done) return r.value; } };
/** (D1171) The same in steps, a month each. */
function* coverSteps(s: WeatherSpec): Generator<void, Cover, void> {
  const n = s.W * s.H, M = s.temp.length, raw: Float32Array[] = [];
  const w = new Float64Array(s.H);
  for (let j = 0; j < s.H; j++) w[j] = Math.cos(latOfRow(j, s.H) * DEG);
  const sinkAt = 22 * (s.hadleyDeg / EARTH_HADLEY), perMonth = 30.4 / Math.max(s.monthDays, 1e-6);
  let sum = 0, weight = 0;
  for (let m = 0; m < M; m++) {
    const c = new Float32Array(n), T = s.temp[m], P = s.rain[m];
    for (let j = 0; j < s.H; j++) {
      const al = Math.abs(latOfRow(j, s.H)), sink = Math.exp(-(((al - sinkAt) / 10) ** 2));
      for (let i = 0; i < s.W; i++) {
        const k = j * s.W + i, t = T[k], sea = s.sea[k], f = turnover(P[k] * perMonth, t);
        const cool = clamp((26 - t) / 20, 0, 1), cold = clamp((-15 - t) / 20, 0, 1), up = clamp(-s.currents[k] / 4, 0, 1);
        c[k] = COVER.base + COVER.rain * f + COVER.sea * sea + COVER.coolSea * sea * cool + COVER.upwelling * sea * up * sink + COVER.wetSea * sea * f + COVER.cold * cold;
        if (s.locked) {
          // (The star stands over 0 degrees north, 0 degrees east: the angle from there.)
          const far = Math.acos(clamp(Math.cos(latOfRow(j, s.H) * DEG) * Math.cos((-180 + ((i + 0.5) * 360) / s.W) * DEG), -1, 1)) / DEG;
          c[k] += ONE_FACE.up * Math.exp(-((far / ONE_FACE.out) ** 2)) - ONE_FACE.down * smooth(ONE_FACE.from, ONE_FACE.to, far);
        }
        sum += c[k] * w[j]; weight += w[j];
      }
    }
    raw.push(c);
    yield;
  }
  const mean = sum / Math.max(weight, 1e-9);
  for (const c of raw) for (let k = 0; k < n; k++) c[k] = clamp(mean + (c[k] - mean) * COVER.stretch, 0, 99) / 100;
  // (The mean under a power: from the clear shares counted in 1,024 steps, by area.)
  const BINS = 1024, clear = new Float64Array(BINS);
  for (const c of raw) for (let j = 0; j < s.H; j++) { const wj = w[j] / Math.max(weight, 1e-9); for (let i = 0; i < s.W; i++) clear[Math.min(BINS - 1, Math.floor((1 - c[j * s.W + i]) * BINS))] += wj; }
  yield;
  const meanOf = (g: number) => { let a = 0; for (let b = 0; b < BINS; b++) if (clear[b] > 0) a += clear[b] * (1 - Math.pow((b + 0.5) / BINS, g)); return a; };
  const asked = coverAsked(s.clouds), rule = meanOf(1);
  let lo = 0.02, hi = 30;
  for (let it = 0; it < 40; it++) { const g = Math.sqrt(lo * hi); if (meanOf(g) < asked) lo = g; else hi = g; }
  const power = asked <= 0 ? 0 : Math.sqrt(lo * hi);
  for (const c of raw) { yield; for (let k = 0; k < n; k++) c[k] = power <= 0 ? 0 : 1 - Math.pow(1 - c[k], power); }
  return { cover: raw, asked, rule, power };
}

// ---------------------------------------------------------------- its storms, by its turning and size
/** The Earth's own numbers the storms' sizes are counted from: its turning (radians a second), its air's scale height (km). */
export const EARTH_OMEGA = 7.292e-5, EARTH_SCALE_KM = 8.5, EARTH_RADIUS_KM = 6371;

/** A planet's circulation, as far as its clouds go by it. */
export interface Circulation {
  /** 1: turning as the Earth does; -1: the other way round (its storms turn the other way, its winds blow the other way). */
  spin: 1 | -1;
  /** One face toward its star: no belts; air drawn along the ground to the point under the star (longitude 0 on the equator). */
  locked: boolean;
  /** The edge of the tropical cells (degrees) and the width of a belt beyond it (degrees; 0 where one cell reaches the pole). */
  hadley: number; width: number;
  /** The storm belts of a hemisphere: the latitudes (degrees from the equator) of the middles of its belts of west wind. */
  belts: number[];
  /** The storms' size against the Earth's (the Rossby radius: 1,000 km at the Earth's storm belt), and how many lows go round each belt. */
  size: number; round: number[];
  /** How long the air is traced back (hours): two days on the Earth, by the storms' size (a larger storm turns more slowly). */
  hours: number;
  /** How many small eddies there are against the Earth's (by the planet's area against theirs). */
  eddies: number;
}

/**
 * The circulation the clouds go by. Storm belts: in the belts of west wind between the cells (the Planet Studio's own
 * winds: beltWind), the first just beyond the tropical cell's edge. A storm's size: the Rossby radius, by the speed of
 * waves in the air (the root of gravity times the air's scale height) over the planet's turning at the belt; as many
 * storms as go round the belt at 3.2 radii apart (the Earth: 8). One cell to the pole (a slow turner): no belts, no
 * storms; its clouds follow its rain alone, drawn out by its winds.
 */
export function circulationOf(s: Pick<WeatherSpec, 'radiusKm' | 'omega' | 'retrograde' | 'locked' | 'hadleyDeg' | 'cells' | 'gravity' | 'scaleHeightKm'>): Circulation {
  const spin = s.retrograde ? -1 : 1, hadley = clamp(s.hadleyDeg, 5, 90);
  const none: Circulation = { spin, locked: s.locked, hadley, width: 0, belts: [], size: 1, round: [], hours: 48, eddies: clamp((s.radiusKm / EARTH_RADIUS_KM) ** 2, 0.15, 4) };
  if (s.locked || s.cells < 2 || hadley >= 80) return none;
  const width = (90 - hadley) / (s.cells - 1), belts: number[] = [];
  for (let k = 0; k < s.cells - 1; k += 2) belts.push(hadley + (k + 0.5) * width);
  const wave = Math.sqrt(Math.max(s.gravity * s.scaleHeightKm, 1e-6) / EARTH_SCALE_KM);
  const at = (lat: number) => wave * (EARTH_OMEGA * Math.sin((EARTH_HADLEY + 13.7) * DEG)) / Math.max(s.omega * Math.sin(lat * DEG), 1e-9);
  // (No storm wider than a third of the planet's radius: beyond that the belt holds one or two waves, not storms.)
  const size = clamp(at(belts[0]), 0.2, (0.33 * s.radiusKm) / 1000);
  const round = belts.map((lat) => Math.max(2, Math.round((2 * Math.PI * s.radiusKm * Math.cos(lat * DEG)) / (3200 * clamp(at(lat), 0.2, (0.33 * s.radiusKm) / 1000)))));
  return { spin, locked: false, hadley, width, belts, size, round, hours: clamp(48 * size, 18, 96), eddies: clamp((s.radiusKm / EARTH_RADIUS_KM) ** 2 / (size * size), 0.15, 4) };
}

/**
 * A storm, as its wind: a whirl about a point that drifts. `lat`, `lon` (degrees) where it stands at the middle of its
 * life; `r` its radius (km: its wind is strongest there); `v` that wind (m/s); `turn` 1 turning left as seen from above
 * (a low of the northern Earth), -1 right; `east`, `north` its drift (m/s); `life` how long it lasts (hours; 0: always
 * there) and `born` when in that span it stands at its strongest (0 to 1).
 */
export interface Storm { lat: number; lon: number; r: number; v: number; turn: number; east: number; north: number; life: number; born: number }

/**
 * The planet's storms, by lot: round each storm belt a low, a high, a low ... (the lows on the belt's far side, the
 * highs toward the equator: the Earth's subtropical highs), carried east by the belt's wind and, the lows, toward the
 * pole as they age; small whirls in the tropics, carried west, and small eddies everywhere else. Sizes and numbers by
 * the planet's circulation (the Earth's: 8 lows of 580 to 1,100 km in each belt, 26 and 60 small ones).
 */
export function stormsOf(c: Circulation, seed: number): Storm[] {
  const r = lot(seed * 7919 + 17), u = (a: number, b: number) => a + (b - a) * r();
  const normal = () => Math.sqrt(-2 * Math.log(Math.max(r(), 1e-12))) * Math.cos(2 * Math.PI * r());
  const out: Storm[] = [], k = c.width / 27.45 || 1;
  if (c.locked) {
    // (Whirls drawn in with the air, a few large ones on the night side's edge: the gyres such a world's turning makes.)
    for (let i = 0; i < 40; i++) out.push({ lat: Math.asin(u(-1, 1)) / DEG, lon: u(-180, 180), r: u(300, 800), v: u(3, 8), turn: r() < 0.5 ? -1 : 1, east: 0, north: 0, life: 0, born: 0 });
    return out;
  }
  for (const hem of [1, -1]) c.belts.forEach((belt, b) => {
    const n = c.round[b];
    for (let i = 0; i < n; i++) {
      const lon0 = (360 * (i + u(-0.28, 0.28))) / n;
      out.push({ lat: hem * clamp(belt + (4 + 5 * normal()) * k, c.hadley + 2, 86), lon: lon0, r: 1.12 * u(520, 980) * c.size * Math.exp(0.25 * normal()), v: 14 + 0.85 * u(0, 13), turn: hem * c.spin, east: c.spin * u(8, 13), north: hem * u(1, 4), life: 150 * c.size, born: u(0.25, 0.75) });
      out.push({ lat: hem * clamp(belt - u(3, 11) * k, 8, 84), lon: lon0 + 180 / n + 5 * normal(), r: u(1000, 1500) * c.size, v: u(8, 14), turn: -hem * c.spin, east: c.spin * u(7, 11), north: 0, life: 0, born: 0 });
    }
  });
  const tropics = c.belts.length ? 22 * (c.hadley / EARTH_HADLEY) : 60;
  for (let i = 0, n = Math.round(26 * c.eddies * (c.belts.length ? 1 : 2.5)); i < n; i++) out.push({ lat: u(-tropics, tropics), lon: u(0, 360), r: u(250, 600) * c.size, v: u(3, 8), turn: r() < 0.5 ? -1 : 1, east: -6 * c.spin, north: 0, life: 0, born: 0 });
  if (c.belts.length) for (let i = 0, n = Math.round(60 * c.eddies); i < n; i++) out.push({ lat: (r() < 0.5 ? -1 : 1) * u(tropics, 80), lon: u(0, 360), r: u(180, 420) * c.size, v: 0.5 * u(4, 10), turn: r() < 0.5 ? -1 : 1, east: 8 * c.spin, north: 0, life: 0, born: 0 });
  return out;
}

// ---------------------------------------------------------------- the weather of a moment
/** The grid the weather is worked out on: 512 by 256 (0.7 degrees: a storm is some ten places across), longitude -180 to 180, rows from the north. */
export const FIELD_W = 512, FIELD_H = 256;
/** The grid its winds are worked out on: half as fine (the smallest whirl is three places across; the air's paths are traced between them). */
export const WIND_W = 256, WIND_H = 128;
/** How far back the air is traced, in steps: 16 (of three hours each on the Earth). */
export const TRACE_STEPS = 16;

/** The mean wind toward the east at a latitude (m/s): west winds in the storm belts, east winds in the tropics; a slow turner's all one way. */
export function meanWind(c: Circulation, latDeg: number): number {
  const al = Math.abs(latDeg);
  if (c.locked) return 0;
  if (!c.belts.length) return c.spin * 9 * Math.sqrt(Math.max(Math.cos(latDeg * DEG), 0));
  let v = -6 * Math.exp(-((latDeg / (0.43 * c.hadley)) ** 2));
  for (const b of c.belts) v += 13 * Math.exp(-(((al - b) / (0.5 * c.width)) ** 2));
  return c.spin * v;
}

/**
 * The wind at every place of the winds' grid at a moment (hours from now; the past is negative), as vectors on the
 * planet's own axes (m/s; three numbers a place): the mean wind by latitude and every storm's whirl, each where it
 * stands at that moment and as strong as it then is.
 */
export function windField(c: Circulation, storms: readonly Storm[], radiusKm: number, hours: number, out: Float32Array = new Float32Array(3 * WIND_W * WIND_H)): Float32Array {
  const W = WIND_W, H = WIND_H, R = radiusKm;
  const cosLon = new Float64Array(W), sinLon = new Float64Array(W);
  for (let i = 0; i < W; i++) { const lo = (-180 + ((i + 0.5) * 360) / W) * DEG; cosLon[i] = Math.cos(lo); sinLon[i] = Math.sin(lo); }
  for (let j = 0; j < H; j++) {
    const lat = latOfRow(j, H), u = meanWind(c, lat), cl = Math.cos(lat * DEG);
    for (let i = 0; i < W; i++) {
      const k = 3 * (j * W + i);
      if (c.locked) {
        // (Toward the point under the star, strongest a quarter of the way round from it: the Planet Studio's own.)
        const x = cl * cosLon[i], y = cl * sinLon[i], z = Math.sin(lat * DEG), tx = 1 - x * x, ty = -x * y, tz = -x * z, l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1, sp = 8 * Math.sqrt(Math.max(0, 1 - x * x));
        out[k] = (sp * tx) / l; out[k + 1] = (sp * ty) / l; out[k + 2] = (sp * tz) / l;
      } else { out[k] = -u * sinLon[i]; out[k + 1] = u * cosLon[i]; out[k + 2] = 0; }
    }
  }
  for (const s of storms) {
    // Where it stands at this moment, and how strong it is.
    let strength = 1, age = 0;
    if (s.life > 0) { const t = hours / s.life + s.born; age = (t - Math.floor(t) - 0.5) * s.life; strength = Math.exp(-((age / 62) ** 2)); }
    const la = clamp(s.lat + (s.north * age * 3.6) / 111, -88, 88) * DEG;
    const lo = s.lon * DEG + (s.east * hours * 3.6) / (R * Math.max(0.2, Math.cos(la)));
    const cx = Math.cos(la) * Math.cos(lo), cy = Math.cos(la) * Math.sin(lo), cz = Math.sin(la);
    const reach = Math.min(Math.PI, (3.2 * s.r) / R), j0 = Math.max(0, Math.floor(((90 - (la + reach) / DEG) / 180) * H)), j1 = Math.min(H - 1, Math.ceil(((90 - (la - reach) / DEG) / 180) * H));
    const cosReach = Math.cos(reach), k0 = s.turn * s.v * strength;
    for (let j = j0; j <= j1; j++) {
      const lat = latOfRow(j, H) * DEG, cl = Math.cos(lat), sl = Math.sin(lat);
      // (The columns within its reach in this row: all of them near a pole.)
      const span = cl * Math.cos(la) > 1e-6 ? (cosReach - sl * Math.sin(la)) / (cl * Math.cos(la)) : -2;
      const half = span <= -1 ? W / 2 : span >= 1 ? 0 : Math.ceil((Math.acos(span) / (2 * Math.PI)) * W) + 1;
      const mid = Math.floor(((lo / (2 * Math.PI) + 0.5) % 1 + 1) % 1 * W);
      for (let d = -half; d <= half && d < W - half; d++) {
        const i = (((mid + d) % W) + W) % W, px = cl * cosLon[i], py = cl * sinLon[i], pz = sl;
        const crx = cy * pz - cz * py, cry = cz * px - cx * pz, crz = cx * py - cy * px, q = Math.sqrt(crx * crx + cry * cry + crz * crz);
        if (q < 1e-9) continue;
        const x = (Math.atan2(q, cx * px + cy * py + cz * pz) * R) / s.r;
        if (x > 3.2) continue;
        const a = (k0 * x * Math.exp(0.5 - (x * x) / 2)) / q, k = 3 * (j * W + i);
        out[k] += crx * a; out[k + 1] += cry * a; out[k + 2] += crz * a;
      }
    }
  }
  return out;
}

/**
 * (D1081) The winds' lines in the clouds' picture: where a place lies across them is kept as a share of a round, and
 * one round is this many dots of the picture across the wind at 1 m/s (at 50 m/s still nine dots: enough to read
 * between). The card's two programs both know it (weather-gl.ts writes the rounds, shaders.ts reads them).
 */
export const FLOW_ROUND = 480;

/**
 * (D1081) The winds' lines at a moment, on the weather's grid: for every place two numbers. The first is the winds'
 * stream function (m/s times km): it is the same all along a line the wind blows along, and across the wind it
 * changes by the wind's speed for every km, so rows of cloud drawn along its levels lie along the wind (cloud
 * streets, the fibres of high cloud), bend round every storm with it, and nowhere break. The second is the wind's
 * speed there (m/s), from the same function. From the mean wind by latitude and every storm's whirl, as windField.
 * A world with one face to its star has none (its air flows toward a point: no such lines): all zero.
 */
export function flowField(c: Circulation, storms: readonly Storm[], radiusKm: number, hours: number): Float32Array { return whole(flowSteps(c, storms, radiusKm, hours)); }
/** (D1171) The same in steps, a storm each. */
function* flowSteps(c: Circulation, storms: readonly Storm[], radiusKm: number, hours: number): Generator<void, Float32Array, void> {
  const W = FIELD_W, H = FIELD_H, R = radiusKm, psi = new Float64Array(W * H), out = new Float32Array(2 * W * H);
  if (c.locked) return out;
  // (The mean wind toward the east: the function falls toward the pole on the left of the wind, by its speed.)
  const dy = (Math.PI / H) * R;
  let sum = 0;
  for (let j = H - 1; j >= 0; j--) {
    sum -= meanWind(c, latOfRow(j, H)) * dy * 0.5;
    for (let i = 0; i < W; i++) psi[j * W + i] = sum;
    sum -= meanWind(c, latOfRow(j, H)) * dy * 0.5;
  }
  const cosLon = new Float64Array(W), sinLon = new Float64Array(W);
  for (let i = 0; i < W; i++) { const lo = (-180 + ((i + 0.5) * 360) / W) * DEG; cosLon[i] = Math.cos(lo); sinLon[i] = Math.sin(lo); }
  for (const s of storms) {
    yield;
    let strength = 1, age = 0;
    if (s.life > 0) { const t = hours / s.life + s.born; age = (t - Math.floor(t) - 0.5) * s.life; strength = Math.exp(-((age / 62) ** 2)); }
    const la = clamp(s.lat + (s.north * age * 3.6) / 111, -88, 88) * DEG;
    const lo = s.lon * DEG + (s.east * hours * 3.6) / (R * Math.max(0.2, Math.cos(la)));
    const cx = Math.cos(la) * Math.cos(lo), cy = Math.cos(la) * Math.sin(lo), cz = Math.sin(la);
    const reach = Math.min(Math.PI, (3.2 * s.r) / R), j0 = Math.max(0, Math.floor(((90 - (la + reach) / DEG) / 180) * H)), j1 = Math.min(H - 1, Math.ceil(((90 - (la - reach) / DEG) / 180) * H));
    const cosReach = Math.cos(reach), k0 = s.turn * s.v * strength * s.r;
    for (let j = j0; j <= j1; j++) {
      const lat = latOfRow(j, H) * DEG, cl = Math.cos(lat), sl = Math.sin(lat);
      const span = cl * Math.cos(la) > 1e-6 ? (cosReach - sl * Math.sin(la)) / (cl * Math.cos(la)) : -2;
      const half = span <= -1 ? W / 2 : span >= 1 ? 0 : Math.ceil((Math.acos(span) / (2 * Math.PI)) * W) + 1;
      const mid = Math.floor(((lo / (2 * Math.PI) + 0.5) % 1 + 1) % 1 * W);
      for (let d = -half; d <= half && d < W - half; d++) {
        const i = (((mid + d) % W) + W) % W, x = (Math.acos(clamp(cx * cl * cosLon[i] + cy * cl * sinLon[i] + cz * sl, -1, 1)) * R) / s.r;
        // (A whirl's wind round its middle is k x exp(1/2 - x x / 2): the function that has it as its slope, less the
        // little left at its reach, so that it ends without a step.)
        if (x <= 3.2) psi[j * W + i] -= k0 * (Math.exp(0.5 - (x * x) / 2) - 0.00985);
      }
    }
  }
  yield;
  for (let j = 0; j < H; j++) {
    const cl = Math.max(0.05, Math.cos(latOfRow(j, H) * DEG)), dx = ((2 * Math.PI) / W) * R * cl, n = Math.max(0, j - 1), q = Math.min(H - 1, j + 1);
    for (let i = 0; i < W; i++) {
      const p = j * W + i, gx = (psi[j * W + ((i + 1) % W)] - psi[j * W + ((i - 1 + W) % W)]) / (2 * dx), gy = (psi[n * W + i] - psi[q * W + i]) / ((q - n) * dy);
      out[2 * p] = psi[p]; out[2 * p + 1] = Math.hypot(gx, gy);
    }
  }
  return out;
}

/**
 * (D1081) A field of four numbers a place evened: each number asked for, four times over the five places about it
 * each way (weights 1, 4, 6, 4, 1; round the planet east and west, to the last row north and south): about two
 * places' spread in all, and round, where a single place's value would else stand out as a square.
 */
export function evened(src: Float32Array, W: number, H: number, which: boolean[]): Float32Array { return whole(evenedSteps(src, W, H, which)); }
/** (D1171) The same in steps: one number, once over one way, each. */
function* evenedSteps(src: Float32Array, W: number, H: number, which: boolean[]): Generator<void, Float32Array, void> {
  const out = src.slice(), line = new Float32Array(Math.max(W, H));
  for (let c = 0; c < 4; c++) {
    if (!which[c]) continue;
    for (let pass = 0; pass < 4; pass++) {
      yield;
      for (let j = 0; j < H; j++) {
        for (let i = 0; i < W; i++) line[i] = out[4 * (j * W + i) + c];
        for (let i = 0; i < W; i++) out[4 * (j * W + i) + c] = (line[(i + W - 2) % W] + 4 * line[(i + W - 1) % W] + 6 * line[i] + 4 * line[(i + 1) % W] + line[(i + 2) % W]) / 16;
      }
      yield;
      for (let i = 0; i < W; i++) {
        for (let j = 0; j < H; j++) line[j] = out[4 * (j * W + i) + c];
        for (let j = 0; j < H; j++) out[4 * (j * W + i) + c] = (line[Math.max(0, j - 2)] + 4 * line[Math.max(0, j - 1)] + 6 * line[j] + 4 * line[Math.min(H - 1, j + 1)] + line[Math.min(H - 1, j + 2)]) / 16;
      }
    }
  }
  return out;
}

/** What the card makes the cloud picture from: the weather of a moment, on the weather's grid. */
export interface WeatherFields {
  W: number; H: number;
  /**
   * Where the air over each place was, step by step back in time (TRACE_STEPS + 1 layers, the first now): four numbers
   * a place, the first three how far it has come since (on the planet's own axes, its radius 1: the place less this,
   * made a unit vector again, is where it was), the fourth nothing.
   */
  paths: Float32Array; steps: number;
  /** One step's length (hours). */
  stepHours: number;
  /**
   * By place, four numbers each. `a`: whether the air rose (toward 1: it came from nearer the equator) or sank (toward
   * -1), how strongly air from far apart is drawn together there (0 to 1: a front), the cloud cover asked (0 to 1),
   * the sea's share. `b`: how far the place lies in a storm belt (0 to 1), how far towers stand there (warm, and it
   * rains), how far a deck lies there (a cool sea under sinking air), how near the rain's line (0 to 1). `c`: the
   * ground's height (km), the rain's turnover (0 to 1), the air's temperature (°C / 50), how cold (0: none of the
   * cold kinds; 1: polar air over ice or frozen ground).
   */
  a: Float32Array; b: Float32Array; c: Float32Array;
  /** (D1081) `a`, `b` and `c` evened where they come from the climate's coarser grid (evened): for clouds with height. */
  soft: { a: Float32Array; b: Float32Array; c: Float32Array };
  /** (D1081) The winds' lines and speed (flowField: two numbers a place). */
  flow: Float32Array;
  /** The planet's own numbers the card needs: its radius (km), the lot, the storms' size against the Earth's, how bright its clouds are against the Earth's. */
  radiusKm: number; seed: number; size: number; bright: number;
  /** The mean cover asked (0 to 1). */
  cover: number;
}

/** A planet's weather made ready: all that does not change from moment to moment. */
export interface Weather { spec: WeatherSpec; cover: Float32Array[]; asked: number; circulation: Circulation; storms: Storm[] }

/** A planet's weather made ready from what the app tells: its cover by month, its circulation, its storms. */
export function prepareWeather(spec: WeatherSpec): Weather { return whole(prepareSteps(spec)); }
/** (D1170) The same in steps, the page answering between them. */
export function* prepareSteps(spec: WeatherSpec): Generator<void, Weather, void> {
  const c = yield* coverSteps(spec);
  yield;
  const circulation = circulationOf(spec);
  yield;
  return { spec, cover: c.cover, asked: c.asked, circulation, storms: stormsOf(circulation, spec.seed) };
}

/** A picture of the climate's grid read at a place of the weather's grid (between its places; all the way round). */
function resample(src: ArrayLike<number>, W: number, H: number, out: Float32Array): Float32Array {
  for (let j = 0; j < FIELD_H; j++) {
    const fy = ((j + 0.5) * H) / FIELD_H - 0.5, y0 = Math.floor(fy), ty = fy - y0, r0 = clamp(y0, 0, H - 1) * W, r1 = clamp(y0 + 1, 0, H - 1) * W;
    for (let i = 0; i < FIELD_W; i++) {
      const fx = ((i + 0.5) * W) / FIELD_W - 0.5, x0 = Math.floor(fx), tx = fx - x0, a = ((x0 % W) + W) % W, b = (a + 1) % W;
      out[j * FIELD_W + i] = (src[r0 + a] * (1 - tx) + src[r0 + b] * tx) * (1 - ty) + (src[r1 + a] * (1 - tx) + src[r1 + b] * tx) * ty;
    }
  }
  return out;
}

/** The angle of a point about the axis, quickly (within a hundredth of a degree: the winds' places are 1.4 degrees apart). */
function angle(y: number, x: number): number {
  const ax = Math.abs(x), ay = Math.abs(y), a = Math.min(ax, ay) / (Math.max(ax, ay) + 1e-30), q = a * a;
  let r = ((-0.0464964749 * q + 0.15931422) * q - 0.327622764) * q * a + a;
  if (ay > ax) r = 1.57079637 - r;
  if (x < 0) r = 3.14159274 - r;
  return y < 0 ? -r : r;
}
/** A field of vectors (three numbers a place) read at a unit vector, between its places. */
function readWind(v: Float32Array, x: number, y: number, z: number, out: Float64Array): void {
  const W = WIND_W, H = WIND_H;
  const fx = (angle(y, x) / (2 * Math.PI) + 0.5) * W - 0.5, fy = (0.5 - angle(z, Math.sqrt(Math.max(0, 1 - z * z))) / Math.PI) * H - 0.5;
  const i0 = Math.floor(fx), j0 = Math.floor(fy), tx = fx - i0, ty = fy - j0;
  const a = ((i0 % W) + W) % W, b = (a + 1) % W, r0 = clamp(j0, 0, H - 1) * W, r1 = clamp(j0 + 1, 0, H - 1) * W;
  for (let k = 0; k < 3; k++) out[k] = (v[3 * (r0 + a) + k] * (1 - tx) + v[3 * (r0 + b) + k] * tx) * (1 - ty) + (v[3 * (r1 + a) + k] * (1 - tx) + v[3 * (r1 + b) + k] * tx) * ty;
}

/**
 * The weather of a moment, for the card: `at` where on its orbit the planet is (the star's longitude, radians: the
 * season), `hours` the moment (the storms move and age with it; 0 the first). A fifth of a second of reckoning.
 */
export function weatherFields(w: Weather, at: number, hours = 0): WeatherFields {
  return whole(weatherSteps(w, at, hours));
}

/**
 * The same in steps (the app takes one between two of its pictures, so that the globe does not halt): each the air
 * traced one step further back; the last returns the fields.
 */
export function* weatherSteps(w: Weather, at: number, hours = 0): Generator<void, WeatherFields, void> {
  const s = w.spec, c = w.circulation, W = FIELD_W, H = FIELD_H, n = W * H, R = s.radiusKm;
  // ---- the air traced back (the midpoint rule; the winds as they were at each step's ends, between them their mean)
  const steps = TRACE_STEPS, stepHours = c.hours / steps, dt = (stepHours * 3.6) / R;      // (m/s times dt: radians)
  const paths = new Float32Array(4 * n * (steps + 1)), pos = new Float32Array(3 * n), v = new Float64Array(3), v2 = new Float64Array(3);
  let wind: Float32Array = windField(c, w.storms, R, hours), next: Float32Array = new Float32Array(wind.length);
  for (let j = 0; j < H; j++) { if (j % 64 === 0) yield; const la = latOfRow(j, H) * DEG; for (let i = 0; i < W; i++) { const lo = (-180 + ((i + 0.5) * 360) / W) * DEG, k = 3 * (j * W + i); pos[k] = Math.cos(la) * Math.cos(lo); pos[k + 1] = Math.cos(la) * Math.sin(lo); pos[k + 2] = Math.sin(la); } }
  const start = pos.slice();
  const mean = new Float32Array(wind.length);
  for (let step = 0; step < steps; step++) {
    yield;
    windField(c, w.storms, R, hours - (step + 1) * stepHours, next);
    for (let k = 0; k < mean.length; k++) mean[k] = 0.5 * (wind[k] + next[k]);
    for (let part = 0; part < 8; part++) {
      yield;
      for (let k = 3 * part * (n >> 3), end = k + 3 * (n >> 3); k < end; k += 3) {
        const x = pos[k], y = pos[k + 1], z = pos[k + 2];
        readWind(wind, x, y, z, v);
        let mx = x - v[0] * dt * 0.5, my = y - v[1] * dt * 0.5, mz = z - v[2] * dt * 0.5, l = Math.sqrt(mx * mx + my * my + mz * mz); mx /= l; my /= l; mz /= l;
        readWind(mean, mx, my, mz, v2);
        const qx = x - v2[0] * dt, qy = y - v2[1] * dt, qz = z - v2[2] * dt; l = Math.sqrt(qx * qx + qy * qy + qz * qz);
        pos[k] = qx / l; pos[k + 1] = qy / l; pos[k + 2] = qz / l;
      }
    }
    yield;
    const layer = 4 * n * (step + 1);
    for (let p = 0; p < n; p++) { paths[layer + 4 * p] = start[3 * p] - pos[3 * p]; paths[layer + 4 * p + 1] = start[3 * p + 1] - pos[3 * p + 1]; paths[layer + 4 * p + 2] = start[3 * p + 2] - pos[3 * p + 2]; }
    const t = wind; wind = next; next = t;
  }
  yield;
  // ---- rising and sinking air, and fronts: by where the air was seven eighths of the way back
  const back = Math.round(steps * 0.875), was = new Float32Array(n), layer = 4 * n * back;
  for (let p = 0; p < n; p++) {
    const x = start[3 * p] - paths[layer + 4 * p], y = start[3 * p + 1] - paths[layer + 4 * p + 1], z = start[3 * p + 2] - paths[layer + 4 * p + 2];
    was[p] = c.locked ? Math.acos(clamp(x / Math.sqrt(x * x + y * y + z * z), -1, 1)) / DEG : Math.abs(Math.asin(clamp(z / Math.sqrt(x * x + y * y + z * z), -1, 1))) / DEG;
  }
  // ---- the climate of the moment, at the weather's places
  const { a: m0, b: m1, t: mt } = monthsAt(s.lambda, at), blend = (f: Float32Array[]) => { const o = new Float32Array(s.W * s.H), A0 = f[m0], B0 = f[m1]; for (let k = 0; k < o.length; k++) o[k] = A0[k] + (B0[k] - A0[k]) * mt; return o; };
  const at6: Float32Array[] = [];
  for (const f of [() => blend(s.temp), () => blend(s.rain), () => blend(w.cover), () => s.sea, () => s.heightKm, () => s.currents]) { yield; at6.push(resample(f(), s.W, s.H, new Float32Array(n))); }
  const [T, P, cover, sea, height, current] = at6;
  yield;
  const perMonth = 30.4 / Math.max(s.monthDays, 1e-6), wet = new Float32Array(n);
  for (let p = 0; p < n; p++) wet[p] = turnover(P[p] * perMonth, T[p]);
  yield;
  // The rain's line: in each column of longitude the latitude of the tropics' most rain, evened along the line.
  const tropics = c.belts.length ? c.hadley * 0.8 : 50, lineLat = new Float32Array(W), lineWet = new Float32Array(W);
  for (let i = 0; i < W; i++) {
    let best = -1, sum = 0, weight = 0;
    for (let j = 0; j < H; j++) { const la = latOfRow(j, H); if (Math.abs(la) > tropics) continue; const f = wet[j * W + i] * smooth(12, 22, T[j * W + i]); if (f > best) best = f; }
    for (let j = 0; j < H; j++) { const la = latOfRow(j, H); if (Math.abs(la) > tropics) continue; const f = wet[j * W + i] * smooth(12, 22, T[j * W + i]), q = Math.max(0, f - 0.8 * best) + 1e-6; sum += q * la; weight += q; }
    lineLat[i] = sum / weight; lineWet[i] = Math.max(0, best);
  }
  const even = (f: Float32Array, reach: number) => { const o = new Float32Array(W); for (let i = 0; i < W; i++) { let sum = 0; for (let d = -reach; d <= reach; d++) sum += f[(((i + d) % W) + W) % W]; o[i] = sum / (2 * reach + 1); } return o; };
  const line = even(even(lineLat, 6), 6), lineHow = even(lineWet, 6);
  // ---- the three pictures
  const A0 = new Float32Array(4 * n), B0 = new Float32Array(4 * n), C0 = new Float32Array(4 * n);
  yield;
  const far = 7.5 * (c.width ? c.width / 27.45 : 1), sinkAt = 22 * (c.hadley / EARTH_HADLEY);
  for (let j = 0; j < H; j++) {
    if (j % 16 === 15) yield;
    const lat = latOfRow(j, H), al = Math.abs(lat), cl = Math.max(0.15, Math.cos(lat * DEG));
    let belt = 0;
    for (const b of c.belts) belt = Math.max(belt, Math.exp(-((Math.max(0, Math.abs(al - b) - 0.29 * c.width) / (0.47 * c.width)) ** 2)));
    // (Beyond the last belt, toward the pole: its storms' sheets reach there, thinner.)
    const polar = c.belts.length ? smooth(c.belts[c.belts.length - 1], 88, al) : 0;
    for (let i = 0; i < W; i++) {
      const p = j * W + i, here = c.locked ? Math.acos(clamp(start[3 * p], -1, 1)) / DEG : al;
      // (Where the air came from, against where it is: on a one-faced world, from nearer the point under the star.)
      const rise = Math.tanh(((c.locked ? was[p] - here : here - was[p]) as number) / far);
      const e = (((i + 1) % W) + j * W), wst = (((i - 1 + W) % W) + j * W), nn = Math.max(0, j - 1) * W + i, ss = Math.min(H - 1, j + 1) * W + i;
      const gy = ((was[ss] - was[nn]) / 2) * (H / 180), gx = (((was[e] - was[wst]) / 2) * (W / 360)) / cl;
      const front = clamp(Math.log(Math.max(Math.sqrt(gx * gx + gy * gy), 1e-3)) / 2.2, 0, 1);
      const t = T[p], f = wet[p], warm = smooth(14, 24, t), towers = smooth(0.3, 0.75, f) * warm;
      const cool = clamp((16 - t) / 10, 0, 1) * clamp((t + 2) / 6, 0, 1), up = clamp(-current[p] / 3, 0, 1) * Math.exp(-(((al - sinkAt) / 11) ** 2));
      const deck = sea[p] * Math.max(up, 0.6 * cool) * (1 - towers);
      // (A world with one face to its star: its air rises about the point under the star, all the time. There its
      // thick cloud stands, as the storm belts' on a turning world, and its towers in the middle of it.)
      const under = c.locked ? Math.exp(-((here / 38) ** 2)) : 0;
      const near = c.locked ? Math.exp(-((here / 16) ** 2)) * warm : Math.exp(-(((lat - line[i]) / 4) ** 2)) * smooth(0.25, 0.6, lineHow[i]) * warm;
      A0[4 * p] = rise; A0[4 * p + 1] = front; A0[4 * p + 2] = cover[p]; A0[4 * p + 3] = sea[p];
      B0[4 * p] = c.locked ? under : Math.max(belt, 0.55 * polar); B0[4 * p + 1] = towers; B0[4 * p + 2] = deck; B0[4 * p + 3] = near;
      C0[4 * p] = height[p]; C0[4 * p + 1] = f; C0[4 * p + 2] = t / 50; C0[4 * p + 3] = Math.max(polar, clamp((-8 - t) / 12, 0, 1));
    }
  }
  let sum = 0, weight = 0;
  for (let j = 0; j < H; j++) { const cw = Math.cos(latOfRow(j, H) * DEG); for (let i = 0; i < W; i++) { sum += cover[j * W + i] * cw; weight += cw; } }
  yield;
  const flow = yield* flowSteps(c, w.storms, R, hours);
  yield;
  // (D1081) The same, evened over some two places each way where the numbers come from the climate's own coarser
  // grid (a single wet square of it would else show as a square of cloud): all but the air's rise and its fronts.
  const soft = { a: yield* evenedSteps(A0, W, H, [false, false, true, true]), b: yield* evenedSteps(B0, W, H, [true, true, true, true]), c: yield* evenedSteps(C0, W, H, [true, true, true, true]) };
  return { W, H, paths, steps, stepHours, a: A0, b: B0, c: C0, soft, flow, radiusKm: R, seed: s.seed, size: c.size, bright: clamp(s.cloudAlbedo / 0.45, 0.5, 1.6) * thinAir(s.pressureBar ?? 1), cover: sum / weight };
}
