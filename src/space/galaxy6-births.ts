// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2, D): the star clusters born in the last 300
// million years, those of an age born in the gas of that age. Everything by lot has a key of its own: a cell of the gas's
// map, the age's group and the how-manieth there. So a dial changed a little moves few clusters: where the gas thickens a
// cluster more is born there, and all the others stay what and where they were. From the study's kit (make7.birth7,
// clusters7; make6.clusters6), whose lots came from one long sequence.
import { gauss, hsh, poisson, uni } from './galaxy6-lots.ts';
import { RC, SPIN, V0 } from './galaxy6-flow.ts';
import { EXT, type Make6 } from './galaxy6-settings.ts';

/** The ages at which one group of clusters ends and the next begins (million years). The first is born in the gas as it is; each older group in the gas of its middle age. */
export const AGES = [0, 4, 8, 14, 22, 35, 55, 85, 130, 200, 300] as const;
/** The middle ages of the older groups: the gas of these is made for them. */
export const PAST_AGES: readonly number[] = AGES.slice(1, -1).map((a, i) => (a + AGES[i + 2]) / 2);
/** Under this age (million years) clusters stand in complexes. */
const TOGETHER = 15;

export interface Clusters6 {
  n: number; young: number;
  /** Places and heights (units), masses (1: 64 Suns' worth), ages (million years); each one's key, from which its stars follow. The first `young` are those under 30 million years. */
  x: Float32Array; y: Float32Array; z: Float32Array; mass: Float32Array; age: Float32Array; key: Uint32Array;
}
/** What the births need of the foundation, n cells a side: where stars may be born, how unevenly (two slow fields, spread 1, for each group's own mix), how the arms' pattern wanders, the height of the cold gas. */
export interface BirthGround { n: number; may: Float32Array; uneven: (group: number) => Float32Array; wander: (group: number) => Float32Array; height: Float32Array }
/** A picture of gas (solar masses a square parsec), n cells a side. */
export interface GasMap { n: number; a: Float32Array }

/** A map blurred by a bell `w` cells wide (three running means each way). */
export function soften(a: Float32Array, n: number, w: number): Float32Array {
  // (three box means whose spreads add up to w²: widths by the usual rule)
  const ideal = Math.sqrt((12 * w * w) / 3 + 1), lo = Math.max(1, Math.floor(ideal) - (Math.floor(ideal) % 2 ? 0 : 1)), few = Math.round((12 * w * w - 3 * lo * lo - 12 * lo - 9) / (-4 * lo - 4));
  let src = Float32Array.from(a), dst = new Float32Array(n * n);
  for (let k = 0; k < 3; k++) {
    const r = ((k < few ? lo : lo + 2) - 1) / 2, m = 1 / (2 * r + 1);
    for (const across of [true, false]) {
      const s = across ? 1 : n, l = across ? n : 1;
      for (let j = 0; j < n; j++) {
        const o = j * l;
        let t = src[o] * (r + 1);
        for (let i = 0; i < r; i++) t += src[o + Math.min(i, n - 1) * s];
        for (let i = 0; i < n; i++) { t += src[o + Math.min(i + r, n - 1) * s] - (i > r ? src[o + (i - r - 1) * s] : i ? src[o] : src[o]); dst[o + i * s] = t * m; }
      }
      [src, dst] = [dst, src];
    }
  }
  return src;
}
/** The value under which a share `q` of the numbers lies. */
export function quantile(v: Float32Array | number[], q: number): number {
  const s = Float64Array.from(v).sort(), t = q * (s.length - 1), i = Math.floor(t);
  return s.length ? s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (t - i) : 0;
}

/** Reads a map between its cells. */
function between(a: Float32Array, n: number, x: number, y: number): number {
  const u = Math.min(Math.max(((x + EXT) / (2 * EXT)) * n - 0.5, 0), n - 1.001), v = Math.min(Math.max(((y + EXT) / (2 * EXT)) * n - 0.5, 0), n - 1.001), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * n + i;
  return (a[k] * (1 - fu) + a[k + 1] * fu) * (1 - fv) + (a[k + n] * (1 - fu) + a[k + n + 1] * fu) * fv;
}

/**
 * How many clusters of a group are to be expected in each cell of its gas's map: star birth goes a little faster than the
 * gas is dense, and holds itself in: where much is born the gas is blown away, so no stretch of an arm outshines the
 * others by far.
 */
export function expected(s: Make6, g: BirthGround, gas: GasMap, group: number): Float32Array {
  const b = s.births, n = gas.n, k = n / g.n, out = new Float32Array(n * n), few = g.n / 4, w = new Float32Array(few * few), un = g.uneven(group);
  const at = (i: number): number => Math.min(Math.floor((i + 0.5) / k), g.n - 1);
  // (what would be born, broadly: on cells of 160 pc)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = at(j) * g.n + at(i), v = gas.a[j * n + i]; if (!(v > 0) || !(g.may[q] > 0)) continue;
    const p = v ** b.power * g.may[q]; out[j * n + i] = p; w[(at(j) >> 2) * few + (at(i) >> 2)] += p / (16 * k * k);
  }
  const broad = soften(w, few, (0.45 * few) / (2 * EXT)), mid: number[] = [];
  for (let j = 0; j < few; j++) for (let i = 0; i < few; i++) { const r = Math.hypot(i + 0.5 - few / 2, j + 0.5 - few / 2) * ((2 * EXT) / few); if (r > 5 && r < 12) mid.push(broad[j * few + i]); }
  const top = b.hold * quantile(mid, 0.8), hold = broad.map((v) => 1 / Math.sqrt(1 + (v / top) ** 2));
  let sum = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = j * n + i; if (!out[c]) continue;
    const x = ((i + 0.5) / n) * 2 * EXT - EXT, y = ((j + 0.5) / n) * 2 * EXT - EXT;
    sum += out[c] *= between(hold, few, x, y) * Math.exp(b.uneven * un[at(j) * g.n + at(i)]);
  }
  const many = (b.clusters * (AGES[group + 1] - AGES[group])) / AGES[AGES.length - 1] / (sum || 1);
  for (let c = 0; c < out.length; c++) out[c] *= many;
  return out;
}

/** The clusters of a galaxy, from the gas as it is (`now`) and the gas of each older group's age (`past`, at PAST_AGES). */
export function birthsOf(s: Make6, g: BirthGround, now: GasMap, past: readonly GasMap[]): Clusters6 {
  const b = s.births, lot = s.lot * 1000 + 2000, cap = Math.ceil(b.clusters * 1.06 + 6 * Math.sqrt(b.clusters) + 2000);
  const x = new Float32Array(cap), y = new Float32Array(cap), z = new Float32Array(cap), mass = new Float32Array(cap), age = new Float32Array(cap), key = new Uint32Array(cap);
  let n = 0;
  // Each group in the gas of its own time, then carried since by the turning, and the arms' pattern moved on.
  const groups = [now, ...past].map((gas, group) => {
    const e = expected(s, g, gas, group), wander = g.wander(group), a0 = AGES[group], a1 = AGES[group + 1], cell = (2 * EXT) / gas.n, from = n;
    for (let c = 0; c < e.length; c++) {
      if (e[c] < 1e-7) continue;
      const i = c % gas.n, j = (c - i) / gas.n, many = poisson(e[c], uni(i, j, group, lot));
      for (let q = 0; q < many && n < cap; q++, n++) {
        const k = hsh(i, j, group * 512 + q, lot + 1), u = (m: number): number => uni(k | 0, m, 0, lot + 2), G = (m: number): number => gauss(k | 0, m, 0, lot + 3);
        const x0 = (i + u(0)) * cell - EXT, y0 = (j + u(1)) * cell - EXT, a = Math.max(a0 + (a1 - a0) * u(2), 0.05), r = Math.hypot(x0, y0);
        const turn = V0 / Math.sqrt(r * r + RC * RC), own = Math.min(b.own * a, b.own / (1.414 * turn)), out = own * G(0), r2 = r + out;
        const th = Math.atan2(y0, x0) + ((SPIN * b.cross) / (0.2 * Math.max(r, 2)) + b.pattern * between(wander, g.n, x0, y0) + 0.001 * G(1)) * a + (own * G(2) + ((SPIN * out * V0) / Math.max(r, 1)) * Math.min(a, b.shear)) / Math.max(r, 1e-6);
        x[n] = r2 * Math.cos(th); y[n] = r2 * Math.sin(th); age[n] = a; key[n] = k;
        mass[n] = 1 / (1 - u(3) * (1 - 1 / 300));
        z[n] = between(g.height, g.n, x[n], y[n]) * Math.exp(-a / 60) + (0.012 + 0.0003 * a) * G(3);
      }
    }
    return [from, n] as const;
  });
  return together(s, { n, young: 0, x, y, z, mass, age, key }, groups[3][0], groups[3][1], cap);
}

/**
 * Young clusters come in complexes: most of those under 15 million years stand round a few heavy ones, within some
 * hundred parsecs, in a handful of sub-groups strewn along a crooked, drawn-out patch. Each cluster of that age stays
 * where it was born with the share that stands alone; and each, by a weight of its own (few heavy, many light), draws
 * others about it. (The kit gave each a parent out of all; here the parent draws its own by its key, so that a change in
 * one place moves nothing in another.)
 */
function together(s: Make6, c: Clusters6, from: number, to: number, cap: number): Clusters6 {
  const b = s.births, lot = s.lot * 1000 + 2500, all: number[] = [], Q = 128, h = new Float32Array(Q * Q), cellOf = (v: number): number => Math.min(Math.max(Math.floor(((v + EXT) / (2 * EXT)) * Q), 0), Q - 1);
  // (all of the first three groups, and those of the fourth under 15 million years)
  for (let i = 0; i < to; i++) if (i < from || c.age[i] < TOGETHER) all.push(i);
  for (const i of all) h[cellOf(c.y[i]) * Q + cellOf(c.x[i])]++;
  // a complex is as rich as its neighbourhood allows
  const near = soften(h, Q, 1.5), at = all.map((i) => near[cellOf(c.y[i]) * Q + cellOf(c.x[i])]), usual = quantile(at, 0.75) || 1, U = (k: number, m: number): number => uni(k | 0, m, 0, lot), G = (k: number, m: number): number => gauss(k | 0, m, 0, lot + 1);
  const weight = all.map((i, q) => (1 - U(c.key[i], 0) * (1 - b.most ** -0.9)) ** (-1 / 0.9) * Math.min(at[q] / usual, 1.5) ** b.rich), sum = weight.reduce((a, v) => a + v, 0) || 1, share = (b.complexes * all.length) / sum;
  const add: number[][] = [], gone = new Uint8Array(to);
  all.forEach((i, q) => {
    const k = c.key[i], many = poisson(weight[q] * share, U(k, 1)), th = Math.PI * G(k, 0), long = b.size * Math.exp(0.5 * G(k, 1)), bend = G(k, 2);
    for (let m = 0; m < many; m++) {
      const me = hsh(k | 0, m, 7, lot + 2), sub = Math.min(Math.ceil(Math.log(U(me, 0)) / Math.log(1 - 0.28)), 9), hs = hsh(k | 0, sub, 8, lot + 3), t0 = G(hs, 0), t1 = G(hs, 1), wide = b.sub * Math.exp(0.4 * G(hs, 2));
      const u = long * t0 + wide * G(me, 1), v = 0.38 * long * t1 + 0.25 * long * (t0 * t0 - 1) * bend + wide * G(me, 2);
      add.push([c.x[i] + u * Math.cos(th) - v * Math.sin(th), c.y[i] + u * Math.sin(th) + v * Math.cos(th), c.z[i], 1 / (1 - U(me, 3) * (1 - 1 / 300)), Math.max(TOGETHER * U(me, 4), 0.05), me]);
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
  add.forEach(put);
  for (const i of keep) if (c.age[i] < 30) put(row(i));
  out.young = q;
  for (const i of keep) if (c.age[i] >= 30) put(row(i));
  return out;
}
