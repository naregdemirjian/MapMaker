// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2, D): the star clusters born in the last 300
// million years, those of an age born in the gas of that age. Everything by lot has a key of its own: a cell of the gas's
// map, the age's group and the how-manieth there. So a dial changed a little moves few clusters: where the gas thickens a
// cluster more is born there, and all the others stay what and where they were. From the study's kit (make7.birth7,
// clusters7; make6.clusters6), whose lots came from one long sequence.
import { between, keptFields, near, quantile, several, soften } from './galaxy6-fields.ts';
import type { Foundation6 } from './galaxy6-foundation.ts';
import { gauss, hsh, poisson, uni } from './galaxy6-lots.ts';
import { RC, SPIN, V0 } from './galaxy6-flow.ts';
import { thinIn } from './galaxy6-light.ts';
import { GREATEST, heartIn } from './galaxy6-rings.ts';
import { EXT, type Make6 } from './galaxy6-settings.ts';

/** The ages at which one group of clusters ends and the next begins (million years). The first is born in the gas as it is; each older group in the gas of its middle age. */
export const AGES = [0, 4, 8, 14, 22, 35, 55, 85, 130, 200, 300] as const;
/** The middle ages of the older groups: the gas of these is made for them. */
export const PAST_AGES: readonly number[] = AGES.slice(1, -1).map((a, i) => (a + AGES[i + 2]) / 2);
/** Under this age (million years) clusters stand in complexes. */
const TOGETHER = 15;
/** So many clusters has the richest complex of the study's pictures: of that one the width is its own whatever `grow` says. */
const USUAL = 17;

export interface Clusters6 {
  n: number; young: number;
  /** Places and heights (units), masses (1: 64 Suns' worth), ages (million years); each one's key, from which its stars follow. The first `young` are those under 30 million years. */
  x: Float32Array; y: Float32Array; z: Float32Array; mass: Float32Array; age: Float32Array; key: Uint32Array;
  /** (D3025) With a ring round the heart: what is added to its clusters' ages as they are kept, by which their stars stay together (`heldBy`; 0: nothing). */
  stray?: Float32Array;
}
/** How a cluster's age is kept where its stars may not stray (galaxy6-glsl.ts, `ageOf`): a thousand million years more for each eighth of a halving of `held` (units), how far they may at most. */
export const heldBy = (held: number): number => 1000 * Math.min(Math.max(Math.round(-8 * Math.log2(held)), 1), 99);
/** What the births need of the foundation, n cells a side: where stars may be born, how unevenly (two slow fields, spread 1, for each group's own mix), how the arms' pattern wanders, the height of the cold gas. */
export interface BirthGround { n: number; may: Float32Array; uneven: (group: number) => Float32Array; wander: (group: number) => Float32Array; height: Float32Array; /** (D3023) How many are born in its rings, by their own amount (`Foundation6.born`). */ ringed?: Float32Array }
/** What of a foundation the births ask for: where stars may be born, and the height of the cold gas. */
export const groundFor = (f: Pick<Foundation6, 'more' | 'sheet' | 'born'>): Pick<BirthGround, 'n' | 'may' | 'height' | 'ringed'> => ({ n: Math.round(Math.sqrt(f.more.length / 4)), may: oneIn(f.more, 2), height: oneIn(f.sheet, 0), ...(f.born ? { ringed: f.born } : {}) });
/** Of a map with four numbers a cell, one of them. */
export function oneIn(map: Float32Array, which: number): Float32Array { const out = new Float32Array(map.length / 4); for (let c = 0; c < out.length; c++) out[c] = map[c * 4 + which]; return out; }
/** The births' ground, from a foundation or what they ask of one. Its slow fields are made when a group asks for them (two groups' at once), no more than those kept. */
export function birthGround(s: Make6, f: Pick<Foundation6, 'more' | 'sheet' | 'born'> | Pick<BirthGround, 'n' | 'may' | 'height' | 'ringed'>): BirthGround {
  const lot = s.lot * 1000, g = 'may' in f ? f : groundFor(f), wave = several([0.45, 0.3], [0.6, 1], [0.66, 3]), slow = near(1);
  const kept = (make: (pair: number) => readonly [Float32Array, Float32Array]) => { let have = -1, two: readonly [Float32Array, Float32Array]; return (group: number): Float32Array => { if (have !== group >> 1) { have = group >> 1; two = make(have); } return two[group & 1]; }; };
  return { ...g, uneven: kept((p) => keptFields(g.n, lot + 2003 + 10 * p, wave, wave)), wander: kept((p) => keptFields(g.n, lot + 2005 + 10 * p, slow, slow)) };
}
/** How many clusters of a group are to be expected in all. (Births in the smallest galaxies, and in a burst, are of late: `quiet`, how much of what is older than some twenty million years was never born, D3022.) */
export const manyIn = (s: Make6, group: number, of = s.births.clusters): number => ((of * (AGES[group + 1] - AGES[group])) / AGES[AGES.length - 1]) * (1 - s.births.quiet * Math.min(Math.max((AGES[group] - 4) / 31, 0), 1));
/** A picture of gas (solar masses a square parsec), n cells a side. */
export interface GasMap { n: number; a: Float32Array }

/** A burst of stars in the middle (the studio's dial, D3020) is just where nothing holds births in: so much more may be born there before it does. */
export const freed = (s: Make6): readonly [number, number] => [300 * s.births.born[0], (1.4 * s.births.core) ** 2];
const freely = (s: Make6, x: number, y: number): number => { const [much, far] = freed(s); return much > 0 ? 1 + much * Math.exp(-(x * x + y * y) / far) : 1; };
/** How much is born where much is born, softened (`few` cells a side): as on the arms, four fifths of the disc having less; where nearly all are born in one place (a burst in the middle), a small part of what is born there. */
export function usually(broad: Float32Array): number {
  const few = Math.round(Math.sqrt(broad.length)), mid: number[] = []; let most = 0;
  for (let j = 0; j < few; j++) for (let i = 0; i < few; i++) { const v = broad[j * few + i], r = Math.hypot(i + 0.5 - few / 2, j + 0.5 - few / 2) * ((2 * EXT) / few); if (r > 5 && r < 12) mid.push(v); if (v > most) most = v; }
  return Math.max(quantile(mid, 0.8), most / 45, 1e-9);
}
/** How many clusters stand on a unit squared where most are: on the ridge of an arm, half way out, in a galaxy of the Milky Way's kind and this one's size (D3023: what a ring and a brush are measured by). */
export const ridgeOf = (s: Make6): number => Math.max(6500 * Math.min(s.unit ** 2, 1.86) * (s.few ?? 1), OWN * s.births.clusters);
/** (D3024) How much fainter what is put in by hand is in the tiniest: only in smooth ones, which are still exposed so long; in any other it was a few dots. */
export const thinnedIn = (s: Make6): number => (s.faded ? thinIn(s.unit) : 1);
/** What the light of a ring and of a brush is measured by (D3023): the same but that they are as bright in the largest galaxies as in any, whose own clusters are held to a number a card can draw. (A ring there has as many as `ridgeOf` says, a long stroke fewer, and as much heavier ones: `gathered`; galaxy6-touches.ts. In the tiniest smooth ones fainter: `thinnedIn`.) */
export const brushOf = (s: Make6): number => thinnedIn(s) * Math.max(6500 * s.unit ** 2 * (s.few ?? 1), OWN * s.births.clusters);
/** (D3024) The light of a ring for all that is said of it: a burst's galaxy shines by what was born all over it of late, more than its clusters of today say, and a ring in it as much more, or it was lost there. */
export const ringOf = (s: Make6): number => brushOf(s) * (s.births.ringLit ?? 1);
/** (Ragged galaxies, bursts and the smallest bear their stars all over, or in one place, more to a unit squared than an arm: there a ring and a stroke are measured by the galaxy's own births, 2.4 times their mean over its disc.) */
const OWN = 2.4 / 707;
/** How many of a ring's clusters of each group are still there, for one just born (D3023): as on the ridge of an arm, which the older have left. All of them kept, a ring was a band of milk, its new stars lost in it. */
export const STAYED = [1, 1, 1, 0.95, 0.75, 0.5, 0.24, 0.15, 0.12, 0.12] as const;
/**
 * How many clusters of a group are to be expected in a galaxy's rings, cell by cell of its gas's map (D3023): as many as
 * the rings' own dials say, wherever they lie; and there where the gas is, as the flows have left it.
 */
export function expectedRinged(s: Make6, g: BirthGround, gas: GasMap, group: number): Float32Array | null {
  const a = g.ringed; if (!a || !s.rings?.length) return null;
  const n = gas.n, few = Math.min(256, g.n), out = new Float32Array(n * n), all = new Float32Array(few * few), laid = new Float32Array(few * few), un = g.uneven(group), at = Int32Array.from({ length: n }, (_, i) => Math.min(Math.floor(((i + 0.5) * g.n) / n), g.n - 1)), on = at.map((v) => Math.floor((v * few) / g.n));
  const each = STAYED[group] * manyIn(s, group, ridgeOf(s)) * ((2 * EXT) / n) ** 2, apart = s.births.uneven * Math.max(1 - (AGES[group] + AGES[group + 1]) / 500, 0.6) * (0.45 + 0.7 * Math.max(...s.rings.map((r) => r.clumps)));
  const heart = s.flow.calm?.[0] ?? 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = at[j] * g.n + at[i], w = a[q]; if (!(w > 0)) continue;
    // (round the heart all is gas, and its place there says little)
    const b = on[j] * few + on[i], near = heart && Math.hypot(((i + 0.5) / n) * 2 * EXT - EXT, ((j + 0.5) / n) * 2 * EXT - EXT) < heart ? 0.35 : 1;
    const v = w * Math.max(gas.a[j * n + i], 0) ** (near * s.births.power) * Math.exp(near * apart * un[q] - 0.5 * (near * apart) ** 2); out[j * n + i] = v; all[b] += w; laid[b] += v;
  }
  // (what is born within some hundred parsecs stays what it is: only where, there, goes by the gas)
  const w = (0.4 * few) / (2 * EXT), whole = soften(all, few, w), have = soften(laid, few, w), k = whole.map((v, c) => (have[c] > 1e-9 * v ? (each * v) / have[c] : 0));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = j * n + i; if (out[c]) out[c] *= between(k, few, ((i + 0.5) / n) * 2 * EXT - EXT, ((j + 0.5) / n) * 2 * EXT - EXT); }
  return out;
}

/**
 * (D3034) Stars too old and faint to be seen one by one have mixed: chance alone heaps up no stretch of their births to
 * more than some seven times the usual. One lucky stretch had a tenth of all that were born 35 to 55 million years ago,
 * eleven times its share: a smooth blue patch with an edge, beside the arm, as if laid on with a brush. (By the logarithm
 * of how much more is born there; the quick picture alike, galaxy6-soft.ts.)
 */
export const mixedIn = (s: Make6, group: number): boolean => s.births.mixed !== undefined && AGES[Math.min(group, AGES.length - 2)] >= s.births.mixed;
const evened = (v: number): number => (v > 1 ? 2 - 1 / v : v);
/**
 * How many clusters of a group are to be expected in each cell of its gas's map: star birth goes a little faster than the
 * gas is dense, and holds itself in: where much is born the gas is blown away, so no stretch of an arm outshines the
 * others by far. And where it goes on is left to chance on three sizes, a complex, a group of them, a stretch of an arm
 * (D3018): some shine, others are quiet; the older the stars, the more they have mixed since.
 */
export function expected(s: Make6, g: BirthGround, gas: GasMap, group: number): Float32Array {
  // (what would be born, broadly: on cells of 160 pc)
  const b = s.births, n = gas.n, k = n / g.n, out = new Float32Array(n * n), few = Math.min(256, g.n), w = new Float32Array(few * few), many_ = (n / few) ** 2, un = g.uneven(group);
  const at = Int32Array.from({ length: n }, (_, i) => Math.min(Math.floor((i + 0.5) / k), g.n - 1)), on = at.map((v) => Math.floor((v * few) / g.n));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = at[j] * g.n + at[i], v = gas.a[j * n + i]; if (!(v > 0) || !(g.may[q] > 0)) continue;
    const p = v ** b.power * g.may[q]; out[j * n + i] = p; w[on[j] * few + on[i]] += p / many_;
  }
  const broad = soften(w, few, (0.45 * few) / (2 * EXT));
  const apart = b.uneven * Math.max(1 - (AGES[group] + AGES[group + 1]) / 500, 0.6), top = b.hold * usually(broad), hold = broad.map((v, c) => 1 / Math.sqrt(1 + (v / (top * freely(s, (((c % few) + 0.5 - few / 2) * 2 * EXT) / few, ((Math.floor(c / few) + 0.5 - few / 2) * 2 * EXT) / few))) ** 2));
  const mixed = mixedIn(s, group); let sum = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = j * n + i; if (!out[c]) continue;
    const x = ((i + 0.5) / n) * 2 * EXT - EXT, y = ((j + 0.5) / n) * 2 * EXT - EXT, chance = apart * un[at[j] * g.n + at[i]];
    sum += out[c] *= between(hold, few, x, y) * Math.exp(mixed ? evened(chance) : chance);
  }
  const many = manyIn(s, group) / (sum || 1);
  for (let c = 0; c < out.length; c++) out[c] *= many;
  return out;
}

/** The clusters of one group: how many, places, heights, masses, ages, keys. */
export type Group6 = Pick<Clusters6, 'n' | 'x' | 'y' | 'z' | 'mass' | 'age' | 'key'>;
const room = (n: number): Group6 => ({ n: 0, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), mass: new Float32Array(n), age: new Float32Array(n), key: new Uint32Array(n) });
const EACH = ['x', 'y', 'z', 'mass', 'age', 'key'] as const;
/** The cells a side by which a group's lots go: those of the finished galaxy's gas. A gas of fewer cells (a draft's) shares each of its cells out among these, so that its clusters are, but for a few, the finished galaxy's own. */
export const LOT_CELLS = (group: number): number => (group ? 1024 : 1536);

/** (D3024) How heavy a group may be, for the heaviest, where so much is born, for what is where most are. */
const lone = (of: number): number => Math.min(Math.max(of ** 1.5, 0.02), 1);
/** (D3030) How far what is born so far out leaves the pattern it was born in: at the ends of a long bar it goes round as fast as the bar. The oldest had drifted there out of the arms' beginnings: a smooth blue stroke beside each end. */
export const leaves = (bound: Make6['births']['bound'], r: number): number => { if (!bound) return 1; const t = Math.min(Math.max((r / bound[0] - 1) / 1.4, 0), 1); return 1 - bound[1] * (1 - t * t * (3 - 2 * t)); };
/** The clusters of one group, born in the gas of its own time (`gas`), then carried since by the turning, and the arms' pattern moved on. */
export function groupBorn(s: Make6, g: BirthGround, gas: GasMap, group: number): Group6 {
  const b = s.births, lot = s.lot * 1000 + 2000, e = expected(s, g, gas, group), ring = expectedRinged(s, g, gas, group), wander = g.wander(group), a0 = AGES[group], a1 = AGES[group + 1], split = Math.max(Math.round(LOT_CELLS(group) / gas.n), 1), side = gas.n * split, cell = (2 * EXT) / side;
  let much = 0; if (ring) for (let c = 0; c < e.length; c++) { much += ring[c]; e[c] += ring[c]; ring[c] /= e[c] || 1; }          // (from here on: which share of a cell's are a ring's)
  // (D3024: in a small galaxy heavy groups are born only where many are: a lone one, spread wide, was a grey ball in the empty sky about it)
  let dense = 0; if (b.regions) { let one = 0, two = 0; for (const v of e) { one += v; two += v * v; } dense = two / Math.max(one, 1e-30); }
  const expect = manyIn(s, group) + much, cap = Math.ceil(expect * 1.06 + 8 * Math.sqrt(expect) + 2000), o = room(cap); let n = 0;
  for (let c = 0; c < e.length; c++) {
    if (e[c] < 1e-7) continue;
    const i0 = (c % gas.n) * split, j0 = Math.floor(c / gas.n) * split, each = e[c] / (split * split), none = each > 60 ? 0 : Math.exp(-each);
    for (let v = 0; v < split; v++) for (let w = 0; w < split; w++) {
      const i = i0 + w, j = j0 + v, chance = uni(i, j, group, lot); if (chance <= none) continue;
      const many = poisson(each, chance);
      for (let q = 0; q < many && n < cap; q++, n++) {
        const k = hsh(i, j, group * 512 + q, lot + 1), u = (m: number): number => uni(k | 0, m, 0, lot + 2), G = (m: number): number => gauss(k | 0, m, 0, lot + 3);
        const x0 = (i + u(0)) * cell - EXT, y0 = (j + u(1)) * cell - EXT, a = Math.max(a0 + (a1 - a0) * u(2), 0.05), r = Math.hypot(x0, y0);
        const turn = V0 / Math.sqrt(r * r + RC * RC), own = Math.min(b.own * a, b.own / (1.414 * turn)), out = own * G(0), r2 = r + out;
        // (a ring's stay in it: it goes round as it is, and no pattern leaves them behind)
        // (D3034: what goes round with a long bar is not drawn apart by the pattern, but by its own orbits, for as long as it is old: all of 300 million years in one place were a smooth blue egg)
        const rings = !!ring && ring[c] > 0 && u(4) < ring[c], free = leaves(b.bound, r), moves = rings ? 0 : free, shear = b.shear * (rings ? 1 : 10 - 9 * free), th = Math.atan2(y0, x0) + moves * ((SPIN * b.cross) / (0.2 * Math.max(r, 2)) + b.pattern * between(wander, g.n, x0, y0) + 0.001 * G(1)) * a + (own * G(2) + ((SPIN * out * V0) / Math.max(r, 1)) * Math.min(a, shear)) / Math.max(r, 1e-6);
        o.x[n] = r2 * Math.cos(th); o.y[n] = r2 * Math.sin(th); o.age[n] = a; o.key[n] = k;
        o.mass[n] = (rings ? -1 : 1) / (1 - u(3) * (1 - 1 / (dense ? 1 + (b.heavy - 1) * lone(e[c] / dense) : b.heavy)));          // (below nothing: a ring's, for `gathered`)
        o.z[n] = between(g.height, g.n, o.x[n], o.y[n]) * Math.exp(-a / 60) + ((b.deeper ?? 1) * (0.012 + 0.0003 * a) + (b.high ? b.high * Math.exp(-((r / (1.6 * b.core)) ** 2)) : 0)) * G(3);
      }
    }
  }
  o.n = n; for (const k of EACH) (o as unknown as Record<string, Float32Array | Uint32Array>)[k] = o[k].slice(0, n);
  return o;
}
/** All the groups' clusters as one list: the young in their complexes, and what the making asks of them all. (D3023: a ring's are as much heavier as the largest galaxies' have to be fewer; in a smooth galaxy with something put in by hand its own are so much lighter, `faded`.) */
export function gathered(s: Make6, groups: readonly Group6[]): Clusters6 {
  const at = groups.reduce<number[]>((a, g) => [...a, a[a.length - 1] + g.n], [0]), all = { ...room(at[at.length - 1]), young: 0 }, b = s.births; all.n = at[at.length - 1];
  groups.forEach((g, i) => { for (const k of EACH) all[k].set(g[k], at[i]); });
  const many = s.rings?.length ? Math.max(b.clusters, all.n) : b.clusters, out = together(s, all, at[3], at[4], Math.ceil(many * 1.06 + 6 * Math.sqrt(many) + 2000));
  if (s.faded || s.rings?.length) { const mine = s.faded ?? 1, ring = -ringOf(s) / ridgeOf(s), heart = heartIn(s); if (heart) out.stray = new Float32Array(out.n); for (let i = 0; i < out.n; i++) { const its = out.mass[i] < 0 && heart?.(out.x[i], out.y[i]); if (its) { out.mass[i] *= its.heavier / (1 - out.mass[i] / GREATEST); out.stray![i] = heldBy(its.stray); } out.mass[i] *= out.mass[i] < 0 ? ring : mine; } } return out;
}
/** The clusters of a galaxy, from the gas as it is (`now`) and the gas of each older group's age (`past`, at PAST_AGES). */
export const birthsOf = (s: Make6, g: BirthGround, now: GasMap, past: readonly GasMap[]): Clusters6 => gathered(s, [now, ...past].map((gas, group) => groupBorn(s, g, gas, group)));

/**
 * Young clusters come in complexes: most of those under 15 million years stand round a few heavy ones, within some
 * hundred parsecs, in a handful of sub-groups strewn along a crooked, drawn-out patch. Each cluster of that age stays
 * where it was born with the share that stands alone; and each, by a weight of its own (few heavy, many light), draws
 * others about it. (The kit gave each a parent out of all; here the parent draws its own by its key, so that a change in
 * one place moves nothing in another.) `grown`: all the clusters under this age instead, in loose groups of one age each,
 * the wider the older: the stars painted with Stars (D3023), which without them were smoke.
 */
export function together(s: Make6, c: Clusters6, from: number, to: number, cap: number, grown = 0): Clusters6 {
  const b = s.births, lot = s.lot * 1000 + 2500, all: number[] = [], Q = 128, h = new Float32Array(Q * Q), cellOf = (v: number): number => Math.min(Math.max(Math.floor(((v + EXT) / (2 * EXT)) * Q), 0), Q - 1);
  // (all of the first three groups, and those of the fourth under 15 million years)
  if (grown) { to = c.n; for (let i = 0; i < to; i++) if (c.age[i] < grown) all.push(i); } else for (let i = 0; i < to; i++) if (i < from || c.age[i] < TOGETHER) all.push(i);
  for (const i of all) h[cellOf(c.y[i]) * Q + cellOf(c.x[i])]++;
  // a complex is as rich as its neighbourhood allows
  const near = soften(h, Q, 1.5), at = all.map((i) => near[cellOf(c.y[i]) * Q + cellOf(c.x[i])]), usual = quantile(at, 0.75) || 1, U = (k: number, m: number): number => uni(k | 0, m, 0, lot), G = (k: number, m: number): number => gauss(k | 0, m, 0, lot + 1);
  const weight = all.map((i, q) => (1 - U(c.key[i], 0) * (1 - b.most ** -0.9)) ** (-1 / 0.9) * Math.min(at[q] / usual, 1.5) ** b.rich), sum = weight.reduce((a, v) => a + v, 0) || 1, share = (b.complexes * all.length) / sum;
  // (a complex is some tens of parsecs deep, as its layer is: all at one height they lay in a row like beads, seen from low down, D3020)
  const deep = 0.05 / s.unit, add: number[][] = [], gone = new Uint8Array(to);
  all.forEach((i, q) => {
    const k = c.key[i], many = poisson(weight[q] * share, U(k, 1)), th = Math.PI * G(k, 0), loose = grown ? 1 + c.age[i] / 60 : 1, long = loose * b.size * Math.exp(0.5 * G(k, 1)) * (Math.max(many, 1) / USUAL) ** b.grow, bend = G(k, 2);
    for (let m = 0; m < many; m++) {
      const me = hsh(k | 0, m, 7, lot + 2), sub = Math.min(Math.ceil(Math.log(U(me, 0)) / Math.log(1 - 0.28)), 9), hs = hsh(k | 0, sub, 8, lot + 3), t0 = G(hs, 0), t1 = G(hs, 1), wide = loose * b.sub * Math.exp(0.4 * G(hs, 2));
      const u = long * t0 + wide * G(me, 1), v = 0.38 * long * t1 + 0.25 * long * (t0 * t0 - 1) * bend + wide * G(me, 2);
      add.push([c.x[i] + u * Math.cos(th) - v * Math.sin(th), c.y[i] + u * Math.sin(th) + v * Math.cos(th), c.z[i] + Math.min(0.35 * long, deep) * G(hs, 3) + 0.7 * Math.min(wide, deep) * G(me, 3), (c.mass[i] < 0 ? -1 : 1) / (1 - U(me, 3) * (1 - 1 / b.heavy)), grown ? c.age[i] * (1 + 0.2 * U(me, 4)) : Math.max(TOGETHER * U(me, 4), 0.05), me]);
    }
    if (U(k, 2) < b.complexes) gone[i] = 1;
  });
  // the young first, then the others: what blows holes and glows is at the list's head
  const n0 = c.n, keep: number[] = [];
  for (let i = 0; i < n0; i++) if (i >= to || !gone[i]) keep.push(i);
  const n = Math.min(keep.length + add.length, cap), out: Clusters6 = { n, young: 0, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), mass: new Float32Array(n), age: new Float32Array(n), key: new Uint32Array(n) };
  let q = 0;
  const put = (v: readonly number[]): void => { if (q >= n) return; out.x[q] = v[0]; out.y[q] = v[1]; out.z[q] = v[2]; out.mass[q] = v[3]; out.age[q] = v[4]; out.key[q] = v[5]; q++; };
  const row = (i: number): number[] => [c.x[i], c.y[i], c.z[i], c.mass[i], c.age[i], c.key[i]];
  for (const v of add) if (!grown || v[4] < 30) put(v);
  for (const i of keep) if (c.age[i] < 30) put(row(i));
  out.young = q; if (grown) for (const v of add) if (v[4] >= 30) put(v);
  for (const i of keep) if (c.age[i] >= 30) put(row(i));
  return out;
}
