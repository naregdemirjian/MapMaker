// The city lights of a planet of the user's own, as the project keeps them (Map Studio, D4032): with its map, beside its
// look on the globe (`globe.lights` in the map's settings), for nothing of them shows on the flat map: a change of them
// draws no map anew.
//
// One thing is kept: where people live, and how many. The user's own cities say it by themselves; a brush says it for
// whole stretches of land; a place is set by itself at a click. Which spots of that land shine then follows from the
// land (terrain/settle.ts) and is not kept.
import type { World } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { worldSettings } from '../world-model/world-settings.ts';
import { run, type CommandResult } from './commands.ts';

/** A stroke of the brush: its radius (km), how many people it says (0 none: rubbed out, it stays dark there … 1 crowded), where it went (longitude, latitude, longitude, …). */
export interface LightStroke { r: number; v: number; p: readonly number[] }
/** A place set by itself: longitude, latitude, how many people live there. */
export type LightPlace = readonly [number, number, number];
export interface CityLights {
  /** The user's own cities shine by themselves, each by its size. */
  cities: boolean;
  /** How many towns stand round them and along the ways between them (0 none … 1 many). */
  around: number;
  people: readonly LightStroke[];
  places: readonly LightPlace[];
  /** The colour of the lights. */
  colour: string;
  /** How far the land round them is seen by night (0 dark … 1 as by a full moon). */
  land: number;
}
/** Amber, as most of the Earth's street lamps have been; the middles of the towns shine whiter (globe-lights.ts). */
export const LIGHT_COLOUR = '#ffbc65';
export const PLAIN_LIGHTS: Readonly<CityLights> = Object.freeze({ cities: true, around: 0.4, people: [], places: [], colour: LIGHT_COLOUR, land: 0.4 });
/** The brush's radius (km), and how many people a single place may have. */
export const BRUSH_KM = [25, 2000] as const, PLACE_PEOPLE = [500, 40_000_000] as const;

const DEG = Math.PI / 180;
const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const at2 = (x: number) => Math.round(x * 100) / 100;
/** A longitude from -180 to 180 (one that is, as it stands: worked out again it came back a hair beside itself). */
const lonOf = (x: number) => (x >= -180 && x <= 180 ? x : ((((x + 180) % 360) + 360) % 360) - 180);

/** Lights as kept (whatever was stored, made valid and whole). */
export function cleanLights(raw: unknown): CityLights {
  const r = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>, people: LightStroke[] = [], places: LightPlace[] = [];
  for (const s of Array.isArray(r.people) ? r.people : []) {
    if (!s || typeof s !== 'object' || !num(s.r) || !num(s.v) || !Array.isArray(s.p)) continue;
    const p = (s.p as unknown[]).slice(0, 20_000).filter(num), n = p.length & ~1;
    if (n) people.push({ r: clamp(s.r, ...BRUSH_KM), v: clamp(s.v, 0, 1), p: p.slice(0, n).map((x, i) => (i % 2 ? clamp(x, -90, 90) : lonOf(x))) });
  }
  for (const q of Array.isArray(r.places) ? r.places : []) if (Array.isArray(q) && q.length === 3 && q.every(num)) places.push([lonOf(q[0]), clamp(q[1], -90, 90), clamp(q[2], ...PLACE_PEOPLE)]);
  return {
    cities: r.cities !== false, around: num(r.around) ? clamp(r.around, 0, 1) : PLAIN_LIGHTS.around, people, places,
    colour: typeof r.colour === 'string' && /^#[0-9a-f]{6}$/i.test(r.colour) ? r.colour.toLowerCase() : LIGHT_COLOUR,
    land: num(r.land) ? clamp(r.land, 0, 1) : PLAIN_LIGHTS.land,
  };
}
const read = new WeakMap<Pick<MapSpaceRow, 'settings'>, CityLights>();
/** The lights of a map's planet. (Rows are replaced, never changed: what is read of one is kept by it.) */
export function lightsOf(space: Pick<MapSpaceRow, 'settings'> | null | undefined): CityLights {
  if (!space || !space.settings.includes('"lights"')) return PLAIN_LIGHTS;
  let l = read.get(space);
  if (!l) read.set(space, (l = cleanLights((worldSettings(space).globe as { lights?: unknown } | undefined)?.lights)));
  return l;
}
/** Lights as they are written: what differs from the plain ones. */
function kept(l: CityLights): Record<string, unknown> | undefined {
  const o: Record<string, unknown> = {};
  if (!l.cities) o.cities = false;
  if (l.around !== PLAIN_LIGHTS.around) o.around = at2(l.around);
  if (l.colour !== LIGHT_COLOUR) o.colour = l.colour;
  if (l.land !== PLAIN_LIGHTS.land) o.land = at2(l.land);
  if (l.people.length) o.people = l.people.map((s) => ({ r: Math.round(s.r), v: at2(s.v), p: s.p.map(at2) }));
  if (l.places.length) o.places = l.places.map((p) => [at2(p[0]), at2(p[1]), Math.round(p[2])]);
  return Object.keys(o).length ? o : undefined;
}
/** The lights of a map's planet changed: one step of Undo, named `label`. */
export function setLights(world: World, map: string, change: Partial<CityLights>, label = 'Change the city lights'): CommandResult {
  const space = world.get('map_space', map);
  if (!space) throw new Error('That map no longer exists.');
  const all = worldSettings(space) as Record<string, unknown>, { lights: _was, ...globe } = (all.globe && typeof all.globe === 'object' ? all.globe : {}) as Record<string, unknown>;
  const lights = kept(cleanLights({ ...lightsOf(space), ...change }));
  return run(world, label, (tx) => {
    const settings = JSON.stringify({ ...all, globe: { ...globe, ...(lights ? { lights } : {}) } });
    if (settings !== space.settings) tx.update('map_space', { ...space, settings });
  });
}

/** How far apart two places are (km), on a planet of a radius. */
export function apartOn(radiusKm: number, [a, b]: readonly [number, number], [c, d]: readonly [number, number]): number {
  const s = Math.sin(((d - b) * DEG) / 2), t = Math.sin(((c - a) * DEG) / 2);
  return 2 * radiusKm * Math.asin(Math.min(1, Math.sqrt(s * s + Math.cos(b * DEG) * Math.cos(d * DEG) * t * t)));
}
/** Places set by themselves, without those a stroke went over (rubbed out). */
export const withoutUnder = (places: readonly LightPlace[], s: LightStroke, radiusKm: number): LightPlace[] =>
  places.filter(([lon, lat]) => { for (let i = 0; i + 1 < s.p.length; i += 2) if (apartOn(radiusKm, [lon, lat], [s.p[i], s.p[i + 1]]) < s.r) return false; return true; });
/** Places with one more (`near`: how close (km) another is taken for the same one, set anew). */
export const withPlace = (places: readonly LightPlace[], p: LightPlace, near: number, radiusKm: number): LightPlace[] =>
  [...places.filter(([lon, lat]) => apartOn(radiusKm, [lon, lat], [p[0], p[1]]) >= near), p];

/** How many people live in a city of the user's own, by its importance on the map (label-style.ts CITY_RANKS): some 14,000 in a village to 11 million in a country's capital. */
export const peopleOf = (importance: number): number => 10 ** (0.9 * importance + 0.2);

// ---------------------------------------------------------------- the picture of them
/** The picture of the people: so many dots across and down (longitude -180 to 180, rows from the north). */
export const PEOPLE_W = 2048, PEOPLE_H = 1024;
/** The most people a km² it holds: a dot's byte is the root of its share of them. */
export const PEOPLE_MOST = 1600;
const byteOf = (d: number) => Math.round(255 * Math.sqrt(clamp(d / PEOPLE_MOST, 0, 1)));

/** A city of the user's own, or a place set by itself. */
export interface OwnPlace { lon: number; lat: number; people: number }

/**
 * How many people live where on a planet, as a picture of four bytes a dot: painted with the brush; round the user's own
 * cities; how close the nearest of those is (no town of the land's own as great stands there); and how far it was rubbed out
 * (no town stands there, not of those round the user's own cities either).
 */
export class PeoplePicture {
  readonly bytes = new Uint8Array(PEOPLE_W * PEOPLE_H * 4);
  readonly km: number;
  /** Whether anything is painted, and whether anyone lives round the user's own cities. */
  painted = false; round = false;
  /** The stroke being made; the picture before it (painted, rubbed out), how much of it lies on each dot, and the rows it has touched. */
  private on: { r: number; v: number; last: [number, number] | null; p: number[] } | null = null;
  private readonly was = new Uint8Array(PEOPLE_W * PEOPLE_H * 2);
  private readonly w = new Uint8Array(PEOPLE_W * PEOPLE_H);
  private rows: [number, number] = [0, 0];
  constructor(radiusKm: number) { this.km = radiusKm; }

  /** A stroke begun: its radius (km), and how many people it says. */
  begin(r: number, v: number): void {
    const { was, w, bytes, rows: [y0, y1] } = this;
    for (let k = y0 * PEOPLE_W; k < y1 * PEOPLE_W; k++) { was[2 * k] = bytes[4 * k]; was[2 * k + 1] = bytes[4 * k + 3]; w[k] = 0; }
    this.rows = [0, 0];
    this.on = { r: clamp(r, ...BRUSH_KM), v: clamp(v, 0, 1), last: null, p: [] };
  }
  /** ...carried on to a place: the rows of the picture it changed (from, up to), or null. */
  to(lon: number, lat: number): [number, number] | null {
    const s = this.on;
    if (!s) return null;
    // (Places nearer to the last than a sixth of its radius say nothing new.)
    if (s.last && apartOn(this.km, s.last, [lon, lat]) < s.r / 6) return null;
    const rows = this.lay(s.last ?? [lon, lat], [lon, lat]);
    s.last = [lon, lat]; s.p.push(lon, lat);
    if (s.v > 0) this.painted = true;
    return rows;
  }
  /** ...and ended: the stroke as it is kept (null: it touched nothing). */
  end(): LightStroke | null {
    const s = this.on;
    this.on = null;
    return s?.p.length ? { r: s.r, v: s.v, p: s.p } : null;
  }
  /** Kept strokes laid one after the other. */
  replay(strokes: readonly LightStroke[]): void {
    for (const s of strokes) { this.begin(s.r, s.v); for (let i = 0; i + 1 < s.p.length; i += 2) this.lay(i ? [s.p[i - 2], s.p[i - 1]] : [s.p[0], s.p[1]], [s.p[i], s.p[i + 1]]); if (s.v > 0) this.painted = true; }
    this.on = null;
  }
  clear(): void { for (let k = 0; k < this.bytes.length; k += 4) { this.bytes[k] = 0; this.bytes[k + 3] = 0; } this.was.fill(0); this.w.fill(0); this.rows = [0, 0]; this.painted = false; }

  /**
   * A stretch of a stroke: full near its line, softly less farther out (never less wide than a dot: on a large planet the finest brush
   * would fall between them); of a stroke crossing itself the most counts, once. Painted, the people grow fewer over a wide margin, some
   * way past the brush's ring, as settled land ends nowhere at a line; what is rubbed out ends at the ring.
   */
  private lay(a: readonly [number, number], b: readonly [number, number]): [number, number] {
    const { r, v } = this.on!, { was, w } = this, W = PEOPLE_W, H = PEOPLE_H, round = Math.max(r / this.km, 1.3 * Math.PI / H), full = v > 0 ? 0.3 : 0.45, none = v > 0 ? 1.55 : 1, reach = none * round, to = Math.round(255 * v), dark = v > 0 ? 0 : 255, out = this.bytes;
    const dir = ([lo, la]: readonly [number, number]) => { const c = Math.cos(la * DEG); return [c * Math.cos(lo * DEG), c * Math.sin(lo * DEG), Math.sin(la * DEG)]; };
    const A = dir(a), B = dir(b), dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], l2 = dx * dx + dy * dy + dz * dz;
    const top = Math.max(a[1], b[1]) + reach / DEG, low = Math.min(a[1], b[1]) - reach / DEG;
    const y0 = clamp(Math.floor(((90 - top) / 180) * H), 0, H - 1), y1 = clamp(Math.ceil(((90 - low) / 180) * H), 0, H - 1);
    const mid = Math.atan2(A[1] + B[1], A[0] + B[0]), wide = Math.sqrt(l2) / 2 + reach;
    for (let y = y0; y <= y1; y++) {
      const la = (0.5 - (y + 0.5) / H) * Math.PI, c = Math.cos(la), z = Math.sin(la), half = wide >= c * 0.98 ? Math.PI : Math.asin(wide / c) * 1.15;
      const x0 = half >= Math.PI ? 0 : Math.floor(((mid - half) / (2 * Math.PI) + 0.5) * W), x1 = half >= Math.PI ? W - 1 : Math.ceil(((mid + half) / (2 * Math.PI) + 0.5) * W);
      for (let i = x0; i <= x1; i++) {
        const x = ((i % W) + W) % W, lo = ((x + 0.5) / W - 0.5) * 2 * Math.PI, px = c * Math.cos(lo) - A[0], py = c * Math.sin(lo) - A[1], pz = z - A[2];
        const t = l2 ? clamp((px * dx + py * dy + pz * dz) / l2, 0, 1) : 0, d = Math.hypot(px - t * dx, py - t * dy, pz - t * dz) / round;
        if (d >= none) continue;
        const s = Math.min(1, (none - d) / (none - full)), k = y * W + x, m = Math.round(255 * s * s * (3 - 2 * s));
        if (m <= w[k]) continue;
        w[k] = m;
        out[4 * k] = Math.round(was[2 * k] + ((to - was[2 * k]) * m) / 255);
        out[4 * k + 3] = Math.round(was[2 * k + 1] + ((dark - was[2 * k + 1]) * m) / 255);
      }
    }
    this.rows = this.rows[1] > this.rows[0] ? [Math.min(this.rows[0], y0), Math.max(this.rows[1], y1 + 1)] : [y0, y1 + 1];
    return [y0, y1 + 1];
  }

  /**
   * The people round the user's own cities (`around`: how many, 0 none … 1 many), and along the ways between them (each a line
   * of longitudes and latitudes): fewer the farther from it, more and farther round a greater city.
   */
  setRound(cities: readonly OwnPlace[], around: number, ways: ReadonlyArray<readonly number[]> = []): void {
    const W = PEOPLE_W, H = PEOPLE_H, out = this.bytes, some = around > 0 && cities.length > 0;
    for (let k = 0; k < out.length; k += 4) { out[k + 1] = 0; out[k + 2] = 0; }
    this.round = some;
    const lay = (lon: number, lat: number, reach: number, see: (d: number, k: number) => void) => {
      const cl = Math.cos(lat * DEG), X = cl * Math.cos(lon * DEG), Y = cl * Math.sin(lon * DEG), Z = Math.sin(lat * DEG), a = reach / this.km;
      const y0 = clamp(Math.floor(((90 - lat - a / DEG) / 180) * H), 0, H - 1), y1 = clamp(Math.ceil(((90 - lat + a / DEG) / 180) * H), 0, H - 1);
      for (let y = y0; y <= y1; y++) {
        const la = (0.5 - (y + 0.5) / H) * Math.PI, c = Math.cos(la), z = Math.sin(la), half = a >= c * 0.98 ? Math.PI : Math.asin(a / c) * 1.15, mid = lon * DEG;
        const x0 = half >= Math.PI ? 0 : Math.floor(((mid - half) / (2 * Math.PI) + 0.5) * W), x1 = half >= Math.PI ? W - 1 : Math.ceil(((mid + half) / (2 * Math.PI) + 0.5) * W);
        for (let i = x0; i <= x1; i++) { const x = ((i % W) + W) % W, lo = ((x + 0.5) / W - 0.5) * 2 * Math.PI, d = Math.hypot(c * Math.cos(lo) - X, c * Math.sin(lo) - Y, z - Z) * this.km; if (d < reach) see(d, 4 * (y * W + x)); }
      }
    };
    for (const p of cities) {
      const size = p.people / 100_000, near = 30 * size ** 0.2;
      lay(p.lon, p.lat, 3 * near, (d, k) => { out[k + 2] = Math.max(out[k + 2], Math.round(255 * Math.exp(-((d / near) ** 2) * 0.6))); });
      if (!some) continue;
      const far = 24 * size ** 0.22 * (0.7 + 0.75 * around), most = 300 * size ** 0.22 * (around / 0.4) ** 1.2;
      lay(p.lon, p.lat, 6 * far, (d, k) => { const D = most * Math.exp(-d / far) * Math.min(1, (6 * far - d) / (2 * far)); out[k + 1] = Math.max(out[k + 1], byteOf(D)); });
    }
    if (some) for (const way of ways) for (let i = 0; i + 1 < way.length; i += 2) lay(way[i], way[i + 1], 26, (d, k) => { out[k + 1] = Math.max(out[k + 1], byteOf(55 * (around / 0.4) * Math.min(1, (26 - d) / 14))); });
  }
}
