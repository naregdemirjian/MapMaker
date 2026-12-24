// Many strikes at once as one thing (D13002, the overhaul's step 2). A brush scatters hundreds or thousands of nuclear
// strikes along a stroke (D233, `scatter.ts`): what is kept is the recipe, not each strike. Since step 2 such a set
// carries a disaster's tag as a single strike does, so it is found again, pressed as one, given a look as one and
// taken away as one: "an attack of 1,000". Here: the set as part of a thing; its strikes laid out as plain rows of
// numbers (place, yield, moment, and the number each draws its lot from), the same whenever asked; which of them lies
// under a place; and the screen's seconds of each in a film, worked out for the whole set from a few askings.
import { scatterItems, scatterOut, sizeAtStep, type Scatter } from './scatter.ts';
import { seedNumber } from './fields.ts';

/** What makes a thing a set: its recipe (that of its first condition: where and when each strike falls) and its yields from the least to the most. */
export interface DisasterSet { scatter: Scatter; count: number; least: number; most: number }

/** The yields a set kept before step 2 was brushed with, read back from its first condition (the blast: 0.9 km for a kiloton, by the cube root). */
export function setYields(blastKm: number, reach: [number, number]): [number, number] {
  const kt = (f: number) => Number((((blastKm * f) / 0.9) ** 3).toPrecision(3));
  return [kt(Math.min(reach[0], reach[1])), kt(Math.max(reach[0], reach[1]))];
}

/** A set's name as its event is named ("1,000 × nuclear strike (100 kt to 5 Mt)"), and in words ("An attack of 1,000 nuclear strikes"). */
export const setWords = (count: number) => `An attack of ${count.toLocaleString('en')} nuclear strike${count === 1 ? '' : 's'}`;

/**
 * The strikes of a thing as rows of numbers: where (degrees), how large (kilotons), when (days after the thing
 * strikes) and the number its lot is drawn from. A single strike is one row; a set, one for each of its strikes, laid
 * out by its recipe. `box`: west, south, east, north of them all; `span`: the last one's delay.
 */
export interface Strikes { n: number; lon: Float64Array; lat: Float64Array; kt: Float32Array; delay: Float64Array; seed: Int32Array; box: [number, number, number, number]; span: number; /** (D13009) Where some were taken out of a set: each one's number in the set's layout (absent: its row's own). */ was?: Int32Array }

/** The number a set's strike `j` draws its lot from: its own, from the set's seed. */
export const strikeSeed = (setSeed: number, j: number) => ((Math.imul(setSeed | 0, 9973) + Math.imul(j + 1, 104729)) >>> 0) % 16777216;

const keptSets = new Map<string, Strikes>();
/** A set's strikes (kept while the recipe stays; the same from the same recipe on every computer). */
export function setStrikes(set: DisasterSet): Strikes {
  const sc = set.scatter, key = `${sc.seed}|${sc.count}|${sc.widthKm}|${sc.spreadDays}|${set.least}|${set.most}|${sc.path.length}|${sc.path.map((p) => `${p[0]},${p[1]}`).join(';')}${sc.out?.length ? `|out ${sc.out.join(',')}` : ''}`;
  const kept = keptSets.get(key);
  if (kept) return kept;
  // (D13009: those taken out are passed over; each of the rest keeps the lot of its number in the layout.)
  const items = scatterItems(sc), gone = scatterOut(sc), n = items.length - (gone?.size ?? 0);
  const s: Strikes = { n, lon: new Float64Array(n), lat: new Float64Array(n), kt: new Float32Array(n), delay: new Float64Array(n), seed: new Int32Array(n), box: [Infinity, Infinity, -Infinity, -Infinity], span: 0, ...(gone ? { was: new Int32Array(n) } : {}) };
  for (let k = 0, j = 0; k < items.length; k++) {
    const it = items[k];
    // (The span is the whole layout's: the rest play over the same seconds as before.)
    if (it.delay > s.span) s.span = it.delay;
    if (gone?.has(k)) continue;
    s.lon[j] = it.lon; s.lat[j] = it.lat; s.kt[j] = sizeAtStep(set.least, set.most, it.size); s.delay[j] = it.delay; s.seed[j] = strikeSeed(sc.seed, k);
    if (s.was) s.was[j] = k;
    if (it.lon < s.box[0]) s.box[0] = it.lon; if (it.lon > s.box[2]) s.box[2] = it.lon; if (it.lat < s.box[1]) s.box[1] = it.lat; if (it.lat > s.box[3]) s.box[3] = it.lat;
    j++;
  }
  if (keptSets.size > 400) keptSets.delete(keptSets.keys().next().value!);
  keptSets.set(key, s);
  return s;
}

/** One strike as a row. */
export function oneStrike(at: [number, number], kt: number, seed: number): Strikes {
  return { n: 1, lon: Float64Array.of(at[0]), lat: Float64Array.of(at[1]), kt: Float32Array.of(kt), delay: Float64Array.of(0), seed: Int32Array.of(Math.abs(Math.round(seed)) % 16777216), box: [at[0], at[1], at[0], at[1]], span: 0 };
}

/**
 * Each strike's lot as rows (as `strikeLot` of `disaster-looks.ts` gives it for one, number for number): how it is
 * turned, which cloud and burn, how large, at what pace, how far its cloud spreads, its tone and stretch, how many
 * fires, when its sign flickers. Worked out once for a set.
 */
export interface Lots { turn: Float32Array; cloud: Uint8Array; burn: Uint8Array; scale: Float32Array; pace: Float32Array; reach: Float32Array; tone: Float32Array; stretch: Float32Array; fires: Uint8Array; flicker: Float32Array }
const keptLots = new WeakMap<Strikes, Lots>();
export function lotsOf(s: Strikes): Lots {
  let l = keptLots.get(s);
  if (l) return l;
  const n = s.n;
  l = { turn: new Float32Array(n), cloud: new Uint8Array(n), burn: new Uint8Array(n), scale: new Float32Array(n), pace: new Float32Array(n), reach: new Float32Array(n), tone: new Float32Array(n), stretch: new Float32Array(n), fires: new Uint8Array(n), flicker: new Float32Array(n) };
  for (let j = 0; j < n; j++) {
    const seed = s.seed[j], h = (k: number) => seedNumber(seed, 100 + k);
    l.turn[j] = h(1) * 2 * Math.PI; l.cloud[j] = Math.floor(h(2) * 8) % 8; l.burn[j] = Math.floor(h(5) * 4) % 4; l.scale[j] = 0.88 + 0.26 * h(3); l.pace[j] = 0.8 + 0.4 * h(4);
    l.reach[j] = 4.2 + 2 * h(8); l.tone[j] = h(9); l.stretch[j] = h(10); l.fires[j] = 10 + Math.floor(14 * h(7)); l.flicker[j] = h(11);
  }
  keptLots.set(s, l);
  return l;
}

const R_EARTH = 6371.0088, RAD = Math.PI / 180;
/**
 * The strike of a set nearest a place among those within their own reach of it: `reachKm(j)` says how far strike `j` is
 * pressed from (its sign, its burnt ground, its outer ring), `struck(j)` whether it has struck by the date viewed.
 * Returns its number and distance, or null. (Looked at only when the map is pressed: every strike, a plain sum each.)
 */
export function strikeAt(s: Strikes, lon: number, lat: number, reachKm: (j: number) => number, struck: (j: number) => boolean, radiusKm = R_EARTH): { j: number; km: number } | null {
  let best = -1, bestD = Infinity;
  const cosLat = Math.cos(lat * RAD), perDeg = radiusKm * RAD;
  for (let j = 0; j < s.n; j++) {
    const dy = (s.lat[j] - lat) * perDeg;
    if (dy > 2500 || dy < -2500) continue;
    let dl = s.lon[j] - lon; dl -= 360 * Math.round(dl / 360);
    const dx = dl * perDeg * cosLat;
    if (dx > 2500 || dx < -2500) continue;
    // (Near enough for a flat sum: a strike is pressed from a few hundred kilometres at most.)
    const d = Math.hypot(dx, dy);
    if (d < bestD && d <= reachKm(j) && struck(j)) { best = j; bestD = d; }
  }
  return best < 0 ? null : { j: best, km: bestD };
}

/**
 * The screen's seconds of every strike of a set in a film, from the film's own clock (`secondsSince` of a moment: a
 * search each time it is asked): asked at a few dozen moments over the set's span, straight between them, so a set of
 * thousands costs a few dozen askings a frame. The same whenever made: nothing but the film's clock goes in. Returns
 * the seconds of a strike falling `delay` days after the set's start.
 */
export function setSeconds(span: number, since: (delayDays: number) => number, steps = 48): (delay: number) => number {
  if (!(span > 0)) { const v = since(0); return () => v; }
  const at: number[] = [];
  for (let i = 0; i <= steps; i++) at.push(since((span * i) / steps));
  return (delay) => {
    const x = Math.max(0, Math.min(1, delay / span)) * steps, i = Math.min(steps - 1, Math.floor(x)), a = at[i], b = at[i + 1];
    // (Where the film starts or ends inside a step, one end is not a number of seconds: asked exactly there.)
    if (!Number.isFinite(a) || !Number.isFinite(b)) return since(delay);
    return a + (b - a) * (x - i);
  };
}
