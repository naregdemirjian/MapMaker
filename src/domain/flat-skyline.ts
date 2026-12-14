// Skyline (D419): heights for the buildings round peaks the user places. A peak is a place, how high the city
// stands there and how far the heights fall away. Each building inside gets its height from the nearest peaks, its
// footprint and a draw by lot, with three numbers of the user's: how many stay as they are, how much the larger
// buildings rise above the smaller, and whether heights set by hand are kept. Nothing is made: buildings only get a
// height (whole metres, so a city's packed store stays light), marked `sky` so that a later skyline may change it
// and a height typed by hand is told from it.
//
// How heights fall away is from real skylines (docs/research/city-maps/real/): round a tower of 200 m nine
// buildings in ten stand under 136 m within 150 m, under 50 m at 300 to 600 m, under 26 m at 1 to 2 km, and more
// than half of the buildings beside a tower are low all the same.
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { thingsIn, type Thing } from './flat.ts';
import { heightOf, useKinds } from './flat-kinds.ts';
import { changePacked, isPackedId } from './flat-chunks.ts';

/** A peak: where, how high the tallest building there stands (m), and how far the heights fall away (m). */
export interface Peak { x: number; y: number; height: number; reach: number }
/** The user's three numbers, and the draw. */
export interface SkylineAsk {
  /** How many of the buildings stay as they are, per cent. */
  low: number;
  /** How much the larger buildings rise above the smaller, per cent (0: by lot alone; 100: by footprint alone). */
  rise: number;
  /** Heights set by hand are kept. */
  keepHand: boolean;
  seed: number;
}
export const SKYLINE_ASK: SkylineAsk = { low: 50, rise: 60, keepHand: true, seed: 1 };
/** How many buildings one skyline may reach. */
export const SKYLINE_MOST = 400_000;

/** How high the highest stand at a share of the reach from a peak, as a share of the peak (real skylines, above). */
const FALL: ReadonlyArray<readonly [number, number]> = [[0, 1], [0.075, 1], [0.225, 0.32], [0.75, 0.19], [1, 0.04]];
/** How the heights of those that rise are spread under the highest (1: evenly; more: few high, many lower). */
const SPREAD = 1.5;
/** Where a building of no known height starts from, m. */
const START = 6;

/** The share of a peak's height the highest buildings reach at a share `u` of its reach (0 beyond it). */
export function fallAt(u: number): number {
  if (!(u >= 0) || u > 1) return 0;
  for (let k = 1; k < FALL.length; k++) if (u <= FALL[k][0]) { const a = FALL[k - 1], b = FALL[k]; return a[1] + (b[1] - a[1]) * ((u - a[0]) / (b[0] - a[0])); }
  return 0;
}
/** How high the highest may stand at a place: the most of what each peak allows there; 0 outside every reach. */
export function skyAt(peaks: readonly Peak[], x: number, y: number): number {
  let e = 0;
  for (const p of peaks) { if (!(p.reach > 0)) continue; const d = Math.hypot(x - p.x, y - p.y); if (d <= p.reach) e = Math.max(e, p.height * fallAt(d / p.reach)); }
  return e;
}

/** The steps heights are coloured by, m: a building under the first is drawn as ever, each step above it stronger. */
export const HEIGHT_STEPS: readonly number[] = [8, 12, 18, 26, 38, 55, 80, 115, 165, 235];
export function heightStep(h: number | null): number {
  if (h === null || !(h > 0)) return 0;
  let k = 0;
  while (k < HEIGHT_STEPS.length && h >= HEIGHT_STEPS[k]) k++;
  return k;
}
/**
 * The sun at an hour of the day (a spring day in the middle latitudes; a guess of the app's, to pick shadows by):
 * the way a shadow falls on the plan (east, north; for a height of 1), 0 length when the sun is down.
 */
export function shadowOf(hour: number): [number, number] {
  const H = (hour - 12) * 15 * Math.PI / 180, lat = 45 * Math.PI / 180;
  const sinAlt = Math.cos(lat) * Math.cos(H);
  if (sinAlt <= 0.02) return [0, 0];
  const alt = Math.max(Math.asin(sinAlt), 8 * Math.PI / 180), A = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat)), len = 1 / Math.tan(alt);
  return [Math.sin(A) * len, Math.cos(A) * len];
}

/**
 * The map tilted (D421): where a height of 1 is drawn from its foot, on the plan (east, north): half its length up the
 * picture and a little to the right, so that two walls of a building show (a choice of the app's).
 */
export const TILT: readonly [number, number] = [0.5 * Math.sin(22 * Math.PI / 180), 0.5 * Math.cos(22 * Math.PI / 180)];
/** Where the light comes from for the walls of the tilted map (east, north; a length of 1): the sun's side at an hour, or the south-west. */
export function lightOf(hour: number | null): [number, number] {
  const s = hour === null ? [0, 0] : shadowOf(hour), l = Math.hypot(s[0], s[1]);
  return l > 0 ? [-s[0] / l, -s[1] / l] : [-0.6, -0.8];
}
/** A draw by lot that is a building's own: from where it stands, so the same skyline gives the same heights again. */
function hash(id: string, seed: number): number {
  let h = (2166136261 ^ Math.imul(seed | 0, 2654435761)) >>> 0;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489917) >>> 0; h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const areaOf = (g: readonly number[]) => { let a = 0; for (let i = 0, n = g.length; i < n; i += 2) { const j = (i + 2) % n; a += g[i] * g[j + 1] - g[j] * g[i + 1]; } return Math.abs(a) / 2; };
const middleOf = (g: readonly number[]): [number, number] => { let x = 0, y = 0; for (let i = 0; i < g.length; i += 2) { x += g[i]; y += g[i + 1]; } const n = g.length / 2 || 1; return [x / n, y / n]; };
/** Each one's place in the order of `key`, 0 to 1 (the least just above 0, the most 1). */
function ranks(key: Float64Array): Float64Array {
  const n = key.length, order = new Uint32Array(n), out = new Float64Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  order.sort((a, b) => key[a] - key[b] || a - b);
  for (let k = 0; k < n; k++) out[order[k]] = (k + 1) / n;
  return out;
}

export interface SkylineMade {
  /** Buildings within the peaks' reach. */
  inside: number;
  /** Of them: set by hand and kept; locked (they stay). */
  kept: number; locked: number;
  /** Those that get a height (each with it, for showing), and those that go back to their kind's. */
  rises: Array<{ t: Thing; h: number }>;
  back: Thing[];
  /** After it, of the buildings inside whose height is known: the tallest, the middle one, nine in ten under. */
  tallest: number; half: number; nine: number;
}

/** What a skyline would give the buildings of a map: nothing is changed. */
export function skylineOf(world: World, spaceId: string, peaks: readonly Peak[], ask: SkylineAsk): SkylineMade {
  useKinds(world);
  const made: SkylineMade = { inside: 0, kept: 0, locked: 0, rises: [], back: [], tallest: 0, half: 0, nine: 0 };
  const good = peaks.filter((p) => p.reach > 0 && p.height > 0);
  if (!good.length) return made;
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of good) { box[0] = Math.min(box[0], p.x - p.reach); box[1] = Math.min(box[1], p.y - p.reach); box[2] = Math.max(box[2], p.x + p.reach); box[3] = Math.max(box[3], p.y + p.reach); }
  const all: Thing[] = [], sky: number[] = [], mids: number[] = [], after: number[] = [];
  const own = (t: Thing) => (typeof t.props.height === 'number' ? t.props.height : null);
  for (const t of thingsIn(world, spaceId, box)) {
    if (t.kind !== 'building' || t.geom.length < 6) continue;
    const m = middleOf(t.geom), e = skyAt(good, m[0], m[1]);
    if (!(e > 0)) continue;
    made.inside++;
    if (made.inside > SKYLINE_MOST) throw new Error(`That reaches more than ${SKYLINE_MOST.toLocaleString('en')} buildings: make the peaks' reach smaller.`);
    const hand = t.props.sky !== 1 && (typeof t.props.height === 'number' || typeof t.props.floors === 'number');
    if (t.props.locked === true || (hand && ask.keepHand)) {
      if (t.props.locked === true) made.locked++; else made.kept++;
      const h = heightOf(t);
      if (h !== null) after.push(h);
      continue;
    }
    all.push(t); sky.push(e); mids.push(m[0], m[1]);
  }
  const n = all.length;
  if (n) {
    const size = new Float64Array(n), score = new Float64Array(n);
    for (let i = 0; i < n; i++) size[i] = areaOf(all[i].geom);
    const big = ranks(size), w = Math.max(0, Math.min(1, ask.rise / 100));
    for (let i = 0; i < n; i++) score[i] = w * big[i] + (1 - w) * hash(`${Math.round(mids[2 * i] * 10)},${Math.round(mids[2 * i + 1] * 10)}`, ask.seed);
    const v = ranks(score), S = Math.max(0, Math.min(1, ask.low / 100));
    // The building at each peak stands as high as the peak says: the largest close by, else the nearest.
    const top = new Map<number, number>();
    for (const p of good) {
      let best = -1, bestKey = -Infinity;
      const close = Math.max(40, 0.04 * p.reach);
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(mids[2 * i] - p.x, mids[2 * i + 1] - p.y);
        if (d > p.reach) continue;
        const key = d <= close ? 1e12 + size[i] : -d;
        if (key > bestKey) { bestKey = key; best = i; }
      }
      if (best >= 0) top.set(best, Math.max(top.get(best) ?? 0, p.height));
    }
    for (let i = 0; i < n; i++) {
      const t = all[i], was = own(t), mine = t.props.sky === 1;
      // (What it stands at without a skyline: its kind's height, or one typed by hand.)
      const base = mine ? heightOf({ kind: t.kind, props: { ...t.props, height: undefined } }) : heightOf(t);
      let h: number | null = null;
      if (top.has(i)) h = Math.round(top.get(i)!);
      else if (v[i] > S && S < 1) {
        const from = base ?? START, to = sky[i];
        if (to > from) { const r = Math.round(from + (to - from) * ((v[i] - S) / (1 - S)) ** SPREAD); if (r > from + 0.5) h = r; }
      }
      if (h !== null && h > 0) { if (!(mine && was === h)) made.rises.push({ t, h }); after.push(h); continue; }
      if (mine) made.back.push(t);
      if (base !== null) after.push(base);
    }
  }
  after.sort((a, b) => a - b);
  if (after.length) { made.tallest = after[after.length - 1]; made.half = after[Math.floor((after.length - 1) / 2)]; made.nine = after[Math.floor((after.length - 1) * 0.9)]; }
  return made;
}

/** Give the buildings the heights of a skyline tried (`skylineOf`), in one step. */
export function skylineOnMap(world: World, made: SkylineMade, label?: string): CommandResult<number> {
  const n = made.rises.length + made.back.length;
  if (!n) throw new Error('No building here would change: place a peak on buildings, or let fewer stay as they are.');
  return run(world, label ?? `Skyline: ${made.rises.length.toLocaleString('en')} building${made.rises.length === 1 ? '' : 's'} given a height`, (tx) => {
    const packed = new Map<string, Partial<Pick<Thing, 'props'>>>();
    const put = (t: Thing, props: Record<string, unknown>) => {
      if (isPackedId(t.id)) packed.set(t.id, { props });
      else { const row = tx.world.get('flat_thing', t.id); if (row) tx.update('flat_thing', { ...row, props: JSON.stringify(props) }); }
    };
    for (const { t, h } of made.rises) put(t, { ...t.props, height: h, sky: 1 });
    for (const t of made.back) { const { height: _h, sky: _s, ...rest } = t.props; void _h; void _s; put(t, rest); }
    if (packed.size) changePacked(tx, packed);
    return n;
  });
}
