// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2): a galaxy made on the graphics card from its
// foundation (galaxy6-foundation.ts), B to E, as a list of jobs that the engine hands out a slice at a time:
//   the fine gas, the diffuse gas; the gas of nine older ages; the clusters born in all these (galaxy6-births.ts, on the
//   processor); their holes and their light on the gas; the gas picture; the smooth lights; the haze.
// What comes out is `Made6`: the contract with the camera.
import { ringOf, type Clusters6 } from './galaxy6-births.ts';
import { Card6, doJobs, type MakeJob, type MakeKind, type MakePart, type Pic, type Value } from './galaxy6-card.ts';
import { quantile, soften } from './galaxy6-fields.ts';
import { AGES_LIT, LINE, lineSeen, LINE_THIN, looseUnit, slight, small6, strewn, SUNS, thinFar, THIN_FULL, clusterLight, gamma } from './galaxy6-light.ts';
import { pn } from './galaxy6-lots.ts';
import { TABLE_N, TABLE_STEP, flowsOf, warmLaw, type FlowLaw, type Flows } from './galaxy6-flow.ts';
import * as GLSL from './galaxy6-glsl.ts';
import { ringBirths } from './galaxy6-rings.ts';
import { EXT, RADIUS, type Make6 } from './galaxy6-settings.ts';

/** Cells a side of the pictures (the plan's table). */
export const FINE = 3072, WARM_CELLS = 1536, PAST = 1024, LIGHT = 1536;
/** Parcels a cell, along one side. */
export const SUB = 2;
/**
 * How finely a galaxy is made: cells a side of its foundation, of its gas, of the diffuse gas, of the gas of older ages, of
 * its lights, of the gas lifted above it (and how many slices of that). `lights` a multiple of WEIGH; `gas` one of `warm`
 * and of 768; `warm`, `past` even. `clusters`: only this share of the clusters (tests).
 */
export interface Fine6 { ground: number; gas: number; warm: number; past: number; lights: number; clusters?: number; /** How many finer pieces are kept close in (galaxy6-near.ts; none: 0). */ pieces?: number; /** Whole views are drawn from pieces too (some 50 MB more); without it from the whole galaxy's own cells. */ wides?: boolean }
/** The finished galaxy. */
export const WHOLE: Fine6 = { ground: 1024, gas: FINE, warm: WARM_CELLS, past: PAST, lights: LIGHT, pieces: 32, wides: true };

/** The heights gas is added up at, and how thick each is: thin in the sheet's middle, wider and wider outward (units; the kit's `slices`). */
export function heights(n = GLSL.HEIGHTS): { z: number[]; w: number[] } {
  const A = 0.006, T = 0.4, a = Math.asinh(T / A), at = (x: number): number => A * Math.sinh(x * a);
  return { z: Array.from({ length: n }, (_, i) => at((i + 0.5 - n / 2) / (n / 2))), w: Array.from({ length: n }, (_, i) => at(-1 + (2 * (i + 1)) / n) - at(-1 + (2 * i) / n)) };
}

/** Blurs of up to four widths (cells; 0: none) as the card's program wants them: each one's shares sum to 1. */
export function bells(widths: readonly number[]): { reach: number; w: Float32Array } {
  const w = new Float32Array((GLSL.MOST_REACH + 1) * 4), far = widths.map((s) => Math.min(Math.trunc(4 * s + 0.5), GLSL.MOST_REACH));
  widths.forEach((s, c) => {
    let sum = 0;
    for (let k = 0; k <= far[c]; k++) sum += (w[k * 4 + c] = s > 0 ? Math.exp((-0.5 * k * k) / (s * s)) : k ? 0 : 1) * (k ? 2 : 1);
    for (let k = 0; k <= far[c]; k++) w[k * 4 + c] /= sum;
  });
  return { reach: Math.max(...far), w };
}

/** A picture blurred both ways: `widths` (cells) of the numbers `from`; added up by `sum` into one number, or kept apart. `step`: only every so-manieth cell is read (of a picture already smooth), the widths in these. */
export function blurJobs(card: Card6, src: Pic, tmp: Pic, dst: Pic, widths: readonly number[], from: readonly number[] = [0, 1, 2, 3], sum: readonly number[] | null = null, step = 1, times = 1): MakeJob[] {
  const { reach, w } = bells(widths), v = { u_reach: reach, u_w: w }, last = times === 1 ? w : w.map((x) => x * times);
  return [
    card.pass('cells', tmp, GLSL.FULL_VS, GLSL.BLUR_FS, () => ({ ...v, u_src: src, u_dir: [step, 0], u_from: from, u_one: false }), 0.5 + reach / 4),
    card.pass('cells', dst, GLSL.FULL_VS, GLSL.BLUR_FS, () => ({ ...v, u_w: last, u_src: tmp, u_dir: [0, step], u_from: [0, 1, 2, 3], u_one: !!sum, u_sum: sum ?? [1, 1, 1, 1] }), 0.5 + reach / 4),
  ];
}

/** The flows' tables as a picture. */
export const tablePic = (card: Card6, f: Flows): Pic => card.pic(TABLE_N, f.L.length, card.gl.RGBA32F, false, f.table);

/** What the parcels' way asks (the programs' CARRY), in cells `d` units wide. */
interface Carry6 { zc?: number; dz?: number; leaves?: number; leaf?: number; soft?: number; clump?: number; /** Parcels a cell along one side, where not SUB. */ sub?: number }
export function carryValues(law: FlowLaw, f: Flows, lot: number, pics: { plan: Pic; bends: Pic; table: Pic }, d: number, o: Carry6 = {}): Record<string, Value> {
  const zc = o.zc ?? 0, sub = o.sub ?? SUB, R = f.rot.flatMap((m) => [0, 3, 6, 1, 4, 7, 2, 5, 8].map((k) => m[k]));          // (the card's go by columns)
  return {
    u_plan: pics.plan, u_bends: pics.bends, u_tab: pics.table, u_no: f.L.length, u_laneO: f.lane, u_lane2O: f.lane2, u_nt: TABLE_N, u_l: o.leaf ?? 0,
    u_x0: -EXT, u_y0: -EXT, u_q: d / sub, u_share: Math.exp(-0.5 * zc * zc) / (sub * sub * (o.leaves ?? 1)), u_d: d, u_dr: TABLE_STEP, u_wand: law.wand, u_swirl: law.swirl, u_wid: law.width,
    u_clump: o.clump ?? law.clump, u_clL: law.clumpL, u_lane2: law.lane2, u_zc: zc, u_dz: o.dz ?? 0, u_soft: o.soft ?? 0, u_seed: lot, u_L: f.L, u_zsc: f.zsc, u_R: R, u_off: f.off.flat(),
  };
}
/** Gas carried: its parcels (SUB by SUB a cell) laid, carried by the flows and added up in one of the picture's four numbers. */
export function carryJob(card: Card6, target: Pic, law: FlowLaw, f: Flows, lot: number, pics: { plan: Pic; bends: Pic; table: Pic }, o: Carry6 & { number?: number } = {}): MakeJob {
  const n = target.w, side = n * (o.sub ?? SUB), at = o.number ?? 0;
  return card.points('parcels', target, GLSL.PARCEL_VS, GLSL.PARCEL_FS, side * side, () => ({ ...carryValues(law, f, lot, pics, (2 * EXT) / n, o), u_ns: side, u_N: n, u_land: [-EXT, -EXT], u_mask: [0, 1, 2, 3].map((k) => (k === at ? 1 : 0)) }), { on: at > 0, weight: f.L.length + 1.5 });
}

/** The three leaves of the diffuse gas (their heights, over its depth). */
export const LEAVES = [-1.05, 0, 1.05] as const;

/** The depth of a thread, and the shares of the three blurs that give it soft edges and thin wings (a cloud is as soft at its edge as it is deep). */
export function threads(s: Make6, d: number): { deep: number; widths: number[]; shares: number[] } {
  const deep = Math.max(0.0015, s.sheet.cloud * d), i = Math.log2((s.sheet.soft * deep) / (0.5 * deep)), f = Math.min(Math.max(i, 0), 1), [q, wide] = s.sheet.wing;
  return { deep: deep * s.sheet.tall, widths: [(0.5 * deep) / d, deep / d, wide / d, 0], shares: [(1 - q) * (1 - f), (1 - q) * f, q, 0] };
}

/** Cells of the fine picture in a block of the smooth one the gas's contrast is measured against. */
const blockOf = (s: Make6, d: number): number => Math.max(Math.trunc((0.25 * s.sheet.over) / d), 1);

/** The foundation's maps on the card: gas, stir and the arms' pull; the sheets' heights and depths; the ragged radius and where the gas is cold; the bends. */
export interface Ground6 { plan: Pic; sheet: Pic; more: Pic; bends: Pic }
/** The gas carried, and what the last two programs measure it against. */
export interface Gas6 { gas: Pic; mean: Pic; power: Pic; warm: Pic }

/** The gas's threads given their soft edges, and the smooth pictures its contrast is measured against. `cold` is let go of after. */
export function threadJobs(card: Card6, s: Make6, cold: Pic, wide: Pic, out: Gas6): MakeJob[] {
  const n = cold.w, d = (2 * EXT) / n, k = blockOf(s, d), t = threads(s, d), gl = card.gl, m = out.mean.w, tmp = card.pic(m, m, gl.R16F, false), raw = card.pic(m, m, gl.R16F, false), w = s.sheet.over / d / k;
  return [
    ...blurJobs(card, cold, wide, out.gas, t.widths, [0, 0, 0, 0], t.shares),
    card.pass('cells', raw, GLSL.FULL_VS, GLSL.BLOCK_FS, () => ({ u_src: out.gas, u_mean: out.gas, u_n: k, u_pow: 0 }), k * k),
    ...blurJobs(card, raw, tmp, out.mean, [w, 0, 0, 0]),
    card.pass('cells', raw, GLSL.FULL_VS, GLSL.BLOCK_FS, () => ({ u_src: out.gas, u_mean: out.mean, u_n: k, u_pow: s.sheet.power }), k * k * 2),
    ...blurJobs(card, raw, tmp, out.power, [w, 0, 0, 0]),
    card.once(() => card.free(tmp, raw)),
  ];
}
/** The pictures `threadJobs` fills, for a fine picture of n cells. */
export function gasPics(card: Card6, s: Make6, n: number, warm: Pic): Gas6 {
  const m = Math.ceil(n / blockOf(s, (2 * EXT) / n)), gl = card.gl;
  return { gas: card.pic(n, n, gl.R16F, false), mean: card.pic(m, m, gl.R16F, true), power: card.pic(m, m, gl.R16F, true), warm };
}

/** Where the gas of a place stands, and what becomes of it (the programs' LAID and TOLD): the same for the whole galaxy and its close pieces. */
export const laidValues = (s: Make6, g: Pick<Ground6, 'sheet' | 'more'>): Record<string, Value> => ({ u_sheet: g.sheet, u_more: g.more, u_wave: s.sheet.wave, u_share: s.warm.share, u_shareIn: s.warm.inner, u_shareOut: s.warm.outer, u_r0: s.flow.innerR[0], u_rw: s.flow.innerR[1], u_seed: s.lot * 1000, u_lot: s.lot });
/** How much of what the young blow away in the middle comes back as fast, and how far out (squared): a burst's (D3022), a ring's round the heart (D3023). */
const fedIn = (s: Make6): [number, number] => { const burst = Math.min((0.9 + 0.3 * (s.gas.blaze ?? 0)) * s.births.born[0], 1), ring = s.flow.calm ? 0.6 : 0; return burst >= ring ? [burst, (2 * s.births.core) ** 2] : [ring, (1.15 * s.flow.calm![0]) ** 2]; };
export const toldValues = (s: Make6, ly: number): Record<string, Value> => ({
  u_hole: s.dust.hole, u_fed: fedIn(s), u_core: s.dust.core, u_coreR: s.dust.coreR, u_zgrad: s.dust.grade, u_dustOut: s.dust.out, u_dustFade: s.dust.fade, u_kappa: s.dust.kappa, u_clear: s.dust.clear,
  u_ref: s.glow.ref, u_gain: s.glow.gain * 60, u_ball: s.glow.ball, u_ballH: s.glow.ballH, u_cap: s.glow.cap, u_rag: s.glow.rag, u_ragL: s.glow.ragL, u_lwarp: s.glow.warp, u_leak: s.glow.leak, u_disc: discWarp(s), u_ly: ly,
});
/** How much of the smooth pictures the map takes: their blocks go a little over its edge. */
export const meanBy = (s: Make6, n: number): number => { const k = blockOf(s, (2 * EXT) / n); return n / (k * Math.ceil(n / k)); };
/** What the last two programs share. */
const stackValues = (s: Make6, g: Ground6, a: Gas6, n: number): Record<string, Value> => ({ ...laidValues(s, g), u_gas: a.gas, u_mean: a.mean, u_pmean: a.power, u_warm: a.warm, u_block: blockOf(s, (2 * EXT) / n), u_pow: s.sheet.power, u_leaf: LEAVES, u_d: (2 * EXT) / n });
/** The gas's column alone, before any hole, each cell of `out` the mean of a block of the fine picture's. */
export const columnJob = (card: Card6, s: Make6, g: Ground6, a: Gas6, out: Pic): MakeJob => {
  const n = a.gas.w, k = n / out.w;
  return card.pass('cells', out, GLSL.FULL_VS, GLSL.COLUMN_FS, () => ({ ...stackValues(s, g, a, n), u_n: k }), 4 * k * k);
};
/** The disc's slow warp, which stars and gas share: how far (units), from what radius, over what breadth, turned how: far * smooth((r - from) / breadth)^2 * sin(angle - turned). */
export const discWarp = (s: Make6): [number, number, number, number] => { const rm = 0.82 * RADIUS; return [0.9 * s.sheet.warp, 0.55 * rm, 0.8 * rm, 0.6]; };
/** The gas picture: the dust's column (cleared where gas glows), its height and depth, the glow's column (lengths times `ly`). `diffuse`: the diffuse gas alone, its column before any hole in the glow's place: close in it is a sheet of its own. */
export function gasJob(card: Card6, s: Make6, g: Ground6, a: Gas6, p: { broad: Pic; holes: Pic; light: Pic }, out: Pic, ly: number, diffuse = false): MakeJob {
  const n = a.gas.w, d = (2 * EXT) / n, h = heights();
  return card.pass('gas', out, GLSL.FULL_VS, GLSL.GAS_FS, () => ({ ...stackValues(s, g, a, n), ...toldValues(s, ly), u_holes: p.holes, u_broad: p.broad, u_light: p.light, u_zs: h.z, u_ws: h.w, u_deep: threads(s, d).deep, u_size: [out.w, out.h], u_only: diffuse ? [0, 1, 1, 1] : [1, 1, 1, 1] }));
}

/** How wide the broad part of the dust is told from its threads: as wide as its sheet is deep (units; 37 parsecs in the Milky Way). */
export const broadly = (s: Make6): number => 2.1 * s.sheet.cold;
/**
 * How calm the sheets lie close in: their height is the whole galaxy's, blurred by so much (units), without the small waves. A
 * sheet that heaves within a few hundred parsecs folds over itself where it is seen aslant: the thin one in thin dark strokes
 * that lie level and repeat one small arch, the broad one in smooth bars, as if sprayed; and from above there is nothing. The
 * broad part's waves are in its depth instead, and it is made of wisps (galaxy6-wisps.ts).
 */
export const CALM = 0.35;
/** The broad part of the dust and of the glow as a sheet of their own, for close in (D3016): the gas picture blurred so wide, its height calm. */
export function broadJobs(card: Card6, s: Make6, gas: Pic, out: Pic, ly: number): MakeJob[] {
  const n = out.w, pic = (): Pic => card.pic(n, n, card.gl.RGBA16F, false), small = pic(), tmp = pic(), last = pic(), w = (broadly(s) * n) / (2 * EXT), c = (CALM * n) / (2 * EXT);
  const calmer = (from: Pic, to: Pic, back: boolean): MakeJob => card.pass('cells', to, GLSL.FULL_VS, GLSL.CALMER_FS, () => ({ u_src: from, u_size: [n, n], u_disc: discWarp(s), u_ly: ly, u_back: back }));
  return [calmer(gas, small, false), ...blurJobs(card, small, tmp, last, [w, c, c, w]), calmer(last, out, true), card.once(() => card.free(small, tmp, last))];
}

/** What a slice of the making costs without the engine's own measures. */
export const paintJobs = (jobs: MakeJob[], at: { n: number }, ms: number, unit: (k: MakeKind) => number): MakePart[] => doJobs(jobs, at, ms, unit);

/** The clusters on the card: their list (x, y, height, mass) and a second picture (age, key), `wide` to a row, the young first (`young` of them under 30 million years). */
export interface List6 { list: Pic; keys: Pic; wide: number; n: number; young: number; /** (D3023) What share of the newborn is painted by hand. */ hand?: number }
/**
 * What the young do to the gas about them: the holes their winds and blasts have blown (a picture's first number), and
 * the light the newborn throw on it (a picture of its own). `norm`: births come in bursts that leave all the light what it is.
 */
export function spotJobs(card: Card6, s: Make6, l: List6, holes: Pic, light: Pic, norm: number): MakeJob[] {
  const v = { u_corner: [-EXT, -EXT], u_px: holes.w / (2 * EXT), u_N: holes.w, u_mask: [1, 0, 0, 1] };
  return [
    card.points('spots', holes, GLSL.SPOT_VS, GLSL.SPOT_FS, l.young, () => ({ ...spotValues(s, l, 'holes', norm), ...v }), { weight: 1.5 }),
    card.points('spots', light, GLSL.SPOT_VS, GLSL.SPOT_FS, l.young, () => ({ ...spotValues(s, l, 'light', norm), ...v })),
  ];
}
/** The laws of the spots. */
export const spotValues = (s: Make6, l: Pick<List6, 'list' | 'keys' | 'wide'>, what: 'holes' | 'light', norm: number): Record<string, Value> => ({
  u_list: l.list, u_keys: l.keys, u_wide: l.wide, u_seed: s.lot, u_between: [0, 1e9],
  ...(what === 'holes' ? { u_what: 0, u_size: s.dust.holeR, u_age: s.dust.holeAge, u_least: 0 }
    : { u_what: 1, u_fades: s.births.lightOut, u_size: s.glow.reach, u_age: s.glow.age, u_least: s.glow.least, u_steep: s.glow.steep, u_hollow: s.glow.hollow, u_core: s.glow.core, u_burst: s.births.burst, u_burstL: s.births.burstL, u_norm: norm }),
});
/** Clusters as plain lists: places (units), masses, ages (million years); each one's key. */
export interface Listed6 { n: number; x: ArrayLike<number>; y: ArrayLike<number>; z: ArrayLike<number>; mass: ArrayLike<number>; age: ArrayLike<number>; key: ArrayLike<number>; /** (D3023) Painted ones: what is added to their age as it is kept, which says how far their stars may stray (galaxy6-births.ts, `heldBy`). */ held?: ArrayLike<number>; /** (D3025) The same of the galaxy's own. */ stray?: ArrayLike<number> }
/** Births come in bursts, stretch by stretch of an arm: how much more or less of the very young is here (the card's SPOT_VS has the same). */
export const burstAt = (s: Make6, x: number, y: number): number =>
  Math.exp(s.births.burst * (0.85 * pn(x / s.births.burstL + 3.3, y / s.births.burstL + 6.1, 0.5, s.lot + 960) + 0.55 * pn(x / (0.4 * s.births.burstL) + 3.3, y / (0.4 * s.births.burstL) + 6.1, 0.5, s.lot + 961)) - 0.5 * s.births.burst ** 2);
/** All the newborns' light on the gas without the bursts over that with them. */
export function burstNorm(s: Make6, c: Listed6, n = c.n): number {
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) { if (c.age[i] >= s.glow.age || c.mass[i] <= s.glow.least) continue; const p = (1 - c.age[i] / s.glow.age) ** 0.6 * c.mass[i] ** s.glow.steep; a += p; b += p * burstAt(s, c.x[i], c.y[i]); }
  return b > 0 ? a / b : 1;
}

/**
 * All the clusters as the card takes them (`wide` to a row: places, height and mass; age and key), and what the making asks
 * of them: Suns born a year, `burstNorm`, the masses of those of 3 to 60 million years (WEIGH cells a side).
 */
export interface Born6 { n: number; young: number; list: Float32Array; keys: Uint32Array; born: number; norm: number; recent: Float32Array; /** (D3023) Where some are painted: how many of the young, the first of them, and of all are the galaxy's own; `recent` and `born` of its own alone. */ mine?: { young: number; n: number; recent: Float32Array; born: number } }
/** Clusters to a row of their list. */
export const WIDE = 1024;
export function packed(s: Make6, c: Listed6 & { young: number; /** So many of the young, the first of them, and of all are the galaxy's own (the others painted). */ mine?: { young: number; n: number } }): Born6 {
  const high = Math.max(Math.ceil(c.n / WIDE), 1), list = new Float32Array(WIDE * high * 4), keys = new Uint32Array(WIDE * high * 2), age = new Float32Array(keys.buffer), k = WEIGH / (2 * EXT), recent = new Float32Array(WEIGH * WEIGH), own = c.mine === undefined ? null : new Float32Array(WEIGH * WEIGH);
  for (let i = 0; i < c.n; i++) {
    list[i * 4] = c.x[i]; list[i * 4 + 1] = c.y[i]; list[i * 4 + 2] = c.z[i]; list[i * 4 + 3] = c.mass[i]; age[i * 2] = c.age[i] + (c.held?.[i] || (c.stray?.[i] ?? 0)); keys[i * 2 + 1] = c.key[i];
    if (c.age[i] <= 3 || c.age[i] >= 60) continue;
    const u = Math.floor((c.x[i] + EXT) * k), v = Math.floor((c.y[i] + EXT) * k); if (u >= 0 && v >= 0 && u < WEIGH && v < WEIGH) { recent[v * WEIGH + u] += c.mass[i]; if (own && !c.held?.[i]) own[v * WEIGH + u] += c.mass[i]; }
  }
  return { n: c.n, young: c.young, list, keys, born: bornAYear(s, c), norm: burstNorm(s, c, c.mine?.young ?? c.young), recent, ...(own ? { mine: { ...c.mine!, recent: own, born: bornAYear(s, c, true) } } : {}) };
}
/** (D3023) The galaxy's own clusters of such a list, as they were before any were painted beside them. */
export function unpacked(b: Born6): Clusters6 {
  const { young, n } = b.mine ?? b, out: Clusters6 = { n, young, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), mass: new Float32Array(n), age: new Float32Array(n), key: new Uint32Array(n) }, age = new Float32Array(b.keys.buffer, b.keys.byteOffset);
  for (let i = 0; i < n; i++) { const c = i < young ? i : i - young + b.young; out.x[i] = b.list[c * 4]; out.y[i] = b.list[c * 4 + 1]; out.z[i] = b.list[c * 4 + 2]; out.mass[i] = b.list[c * 4 + 3]; out.age[i] = age[c * 2]; out.key[i] = b.keys[c * 2 + 1]; if (out.age[i] >= 1000) { out.stray ??= new Float32Array(n); out.stray[i] = 1000 * Math.floor(out.age[i] / 1000); out.age[i] -= out.stray[i]; } }
  return out;
}
/** The clusters on the card. */
export function listPics(card: Card6, c: Born6): List6 {
  const high = c.keys.length / 2 / WIDE;
  return { list: card.pic(WIDE, high, card.gl.RGBA32F, false, c.list), keys: card.pic(WIDE, high, card.gl.RG32UI, false, c.keys), wide: WIDE, n: c.n, young: c.young, ...(c.mine && c.born > 0 ? { hand: 1 - c.mine.born / c.born } : {}) };
}
/** (D3023) What share of a galaxy's newborn is put in by hand: in its rings, and of all that so much (`painted`) in strokes. */
export function handIn(s: Make6, painted = 0): number { const ring = ringBirths(s) * ringOf(s), r = ring / (ring + s.births.clusters * (s.faded ?? 1)); return painted ? 1 - (1 - r) * (1 - painted) : r; }

/** Parsecs a unit of the plan. */
const PC = (s: Make6): number => 1000 * s.unit;
/** The smooth lights: `plan` holds the arms' weak wave in the old stars, how unevenly far the rim reaches, the mottling of the stars of middle age (galaxy6-foundation.ts). */
export function lightJob(card: Card6, s: Make6, plan: Pic, out: Pic, ly: number): MakeJob {
  const l = s.light, on = s.bar.on ? 1 : 0, B = l.barLong * s.bar.half, h = l.length * s.scale, with_ = (k: number): number => 1 + (k - 1) * on;
  // the round body: rising steeply to a bright point (Sersic's law), so much light in all, half of it within `half`
  const n = l.ballN, b = 2 * n - 1 / 3 + 0.009876 / n, half = 2.03 * l.ballR, ball = ((l.ball / 1e6) * l.bulge * b ** (2 * n)) / (2 * Math.PI * n * half ** 2 * gamma(2 * n));
  return card.pass('gas', out, GLSL.FULL_VS, s.rings?.length ? GLSL.RINGED_LIGHT_FS : GLSL.LIGHT_FS, () => ({
    u_plan: plan, u_d: (2 * EXT) / out.w, u_ly: ly, u_scale: s.scale, u_on: on, u_sun: l.sun, u_h: h, u_rb: l.breakAt * 0.82 * RADIUS, u_ho: l.out * h, u_rag: l.rag, u_dip: l.dip, u_dipR: l.dipR,
    u_dipQ: l.dipQ, u_bar: l.bar, u_barW: l.barW, u_barH: l.barH, u_taper: l.taper, u_turn: l.turn, u_box: l.box * l.bulge * with_(l.boxBar), u_boxH: l.boxH, u_boxWaist: l.boxWaist, u_boxAt: l.boxAt, u_boxR: on ? [l.boxA * B, l.boxB * B] : [1.6 * l.bulgeR, 1.6 * l.bulgeR],
    u_wing: l.wing * l.bulge * with_(l.wingBar), u_wingR: l.wingR, u_wingH: l.wingH, u_ball: ball * with_(l.ballBar), u_ballR: half, u_ballQ: l.ballQ, u_ballN: n, u_ballB: b,
    u_mid: l.mid, u_mottle: l.mottle, u_mottleIn: l.mottleIn, u_soft: l.barSoft, u_off: l.off, u_at: l.at, u_oval: [l.oval, l.boxOval], u_cut: l.cut, u_barAt: [B, Math.cos(s.bar.angle), Math.sin(s.bar.angle)],
  }), 0.2);
}

/** How much a cluster's stars count, by its distance from the middle: they thin out toward the map's end. */
export const countsAt = (s: Make6, r: number): number => { const t = Math.min(Math.max((s.births.lightOut[0] - r) / s.births.lightOut[1], 0), 1); return s.births.light * t * t * (3 - 2 * t); };
/** How near the map's end a painted cluster is, or past it (the card's is the same). */
const pastMap = (x: number, y: number): number => { const [a, b] = GLSL.PAST_MAP, t = Math.min(Math.max((Math.max(Math.abs(x), Math.abs(y)) - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
/** Suns born a year, as the clusters under ten million years tell (`own`: those painted by hand left out). */
export function bornAYear(s: Make6, c: Listed6, own = false): number {
  let m = 0;
  for (let i = 0; i < c.n; i++) if (c.age[i] < 10 && !(own && c.held?.[i])) m += c.mass[i] * (c.held?.[i] ? s.births.light * (1 - pastMap(c.x[i], c.y[i])) : countsAt(s, Math.hypot(c.x[i], c.y[i])));
  return (m * SUNS) / 1e7;
}

/** Cells a side of the small picture in which a whole galaxy's glow and thrown light are weighed. */
export const WEIGH = 384;
/** Where nearly all of a galaxy's stars are born in one place, its thin glow is measured by that place's light, so much of it. */
export const CROWDED = 0.06;
/** The thin glow's share of all: in a burst less light escapes the clouds. (D3024: out of a small galaxy's half.) */
export const looseIn = (s: Make6): number => { const v = LINE_THIN * (1 - Math.max(0.6 * s.births.born[0], 0.85 * small6(s.unit))); return v + (0.25 + 0.35 * small6(s.unit) * (1 - 0.6 * strewn(s.unit, s.gas.blaze)) - v) * slight(s.unit); };
/** What was weighed: the picture's Suns a square parsec for a glow of 1; the dust's column (WEIGH cells a side). */
export interface Weighed { glow: number; dust: Float32Array }
/** What tells how rich in dust the gas is. */
const richly = (s: Make6, more: Pic, gas: Pic, ly: number): Record<string, Value> => ({ u_zgrad: s.dust.grade, u_dustOut: s.dust.out, u_dustFade: s.dust.fade, u_kappa: s.dust.kappa, u_clear: s.dust.clear, u_ly: ly, u_more: more, u_gas: gas });
/** The dust's column of a gas picture alone, as it is weighed (`Weighed`; `like`: a picture as large as the haze's). */
export function dustJobs(card: Card6, s: Make6, more: Pic, gas: Pic, like: Pic, ly: number, then: (dust: Float32Array) => void): MakeJob[] {
  const small = card.pic(WEIGH, WEIGH, card.gl.RGBA32F, false), k = like.w / WEIGH;
  return [card.pass('cells', small, GLSL.FULL_VS, GLSL.GLEAN_FS, () => ({ ...richly(s, more, gas, ly), u_soft: like, u_glow: like, u_n: k, u_what: 0 }), 3 * k * k), ...card.back(small, (a) => { card.free(small); then(Float32Array.from({ length: a.length / 4 }, (_, i) => a[4 * i + 3])); })];
}
/** What the haze's gas tells where its light is weighed (`hazeJobs`): the light of the stars drawn; where the light about a place, that from afar and the gas are strong; how much of the thin glow is left for the light put in by hand; how much of it lies there; the light from the knots about a place, two ways; the dust. */
export interface Gleaned { drawn: number; half: number; full: number; half2: number; left: number; thin: number; two: Float32Array; dust: Float32Array }
export function gleanedIn(s: Make6, hand: number, a: Float32Array): Gleaned {
  const few = slight(s.unit), mean = (c: number): number => { let t = 0; for (let i = c; i < a.length; i += 4) t += a[i]; return t / (a.length / 4); }, pick = (c: number): Float32Array => Float32Array.from({ length: a.length / 4 }, (_, i) => a[i * 4 + c]);
  // (the mean of a map weighed by itself: what most of its light has about it)
  const whole = (v: Float32Array): number => { let one = 0, two = 0; for (const x of v) { one += x; two += x * x; } return two / Math.max(one, 1e-30); };
  const over = (of: Float32Array, by: Float32Array, q: number, mid = 0.5): number => { const t = quantile(by, q), v: number[] = []; by.forEach((x, i) => { if (x > t) v.push(of[i]); }); return quantile(v, mid); };
  // the light that reaches a place from the knots about it; where that and the gas are strong
  const g = pick(2), [g1, g2] = thinFar(s.unit).map((f) => soften(g, WEIGH, f * (WEIGH / (2 * EXT)))), dust = pick(3), two = new Float32Array(WEIGH * WEIGH * 4), q = g1.map((x, i) => 0.5 * (x + g2[i])); let left = 1;
  const drawn = mean(0), half = over(pick(1), pick(0), 0.8) * s.thrown.ref, full = THIN_FULL * Math.max(over(q, q, 0.85), CROWDED * whole(q)), half2 = over(dust, q, 0.85, 0.5 + 0.35 * few);          // (a small galaxy's gas lies in threads, with little between them)
  // (arms lie close, and their light reaches all the gas between them; a ring's does not fill the wide disc it goes round, nor a stroke's what lies beside it: where only light from afar comes, the gas does not shine)
  if (hand > 0) {
    let had = 0, has = 0; const lit = (x: number, i: number): number => { const was = (x / (x + full + 1e-12)) * (dust[i] / (dust[i] + half2 + 1e-9)); if (!(few > 0)) return was; const u = x / (full + 1e-12), n = (dust[i] / (half2 + 1e-9)) ** 2; return was + ((u * n) / (u + n + 1e-9) - was) * few; };
    for (let i = 0; i < g.length; i++) { const near = Math.min((2 * g1[i]) / (g1[i] + g2[i] + 1e-12), 1), f = 1 - hand * (1 - near * near * (3 - 2 * near)); had += lit(q[i], i); g1[i] *= f; g2[i] *= f; has += lit(q[i] * f, i); }
    left = has / Math.max(had, 1e-30);
  }
  for (let i = 0; i < g.length; i++) { two[i * 4] = g1[i]; two[i * 4 + 1] = g2[i]; }
  return { drawn, half, full, half2, left, thin: mean(2) * g.length, two, dust };
}
/** (D3030) What the processor works out between two of the card's pictures: in the app beside the page (galaxy6-view-work.ts), which stood still for it for some tenths of a second; else at once. */
export interface Beside6 { haze(s: Make6, hand: number, a: Float32Array): Gleaned | Promise<Gleaned>; clouds(s: Make6, glow: Float32Array, n: number): Float32Array | Promise<Float32Array> }
export const HERE: Beside6 = { haze: gleanedIn, clouds: (s, glow, n) => cloudWidths(s, glow, n) };
/**
 * The haze: each cluster's light but for the stars brighter than `faintest`, which are drawn; what the dust throws about
 * of those stars' light; hydrogen's thin glow (its amount by law from `born`, the Suns born a year). Anew for each
 * nearness, for with it the faintest star that is drawn. `kept`: the map of what is less of
 * the last two where dust is painted (galaxy6-touches-glsl.ts, KEPT_FS); `lain`: how much gas Star birth's strokes have
 * laid (galaxy6-touches-make.ts, `lainMap`), by which the last two alone are told there, and the galaxy's gas before that: the
 * rest of the galaxy keeps its.
 * `alone`: of its own clusters alone, those painted by hand left out (so many of the young, the first of them, and of all).
 */
export function hazeJobs(card: Card6, s: Make6, more: Pic, gas: Pic, l: List6, born: number, faintest: number, out: Pic, ly: number, then: (w: Weighed) => void, kept?: Pic, lain?: { laid: Pic; own: Pic }, alone?: { young: number; n: number }, beside: Beside6 = HERE): MakeJob[] {
  const gl = card.gl, n = out.w, d = (2 * EXT) / n, k = n / WEIGH, cell = (PC(s) * 2 * EXT) / n, coarse = ((PC(s) * 2 * EXT) / WEIGH) ** 2, light = clusterLight(faintest), sum = LINE * lineSeen(s.unit) * born, loose = looseIn(s);
  const raw = card.pic(n, n, gl.RGBA16F, false), tmp = card.pic(n, n, gl.RGBA16F, false), soft = card.pic(n, n, gl.RGBA16F, false), small = card.pic(WEIGH, WEIGH, gl.RGBA32F, false);
  const [near, far] = s.thrown.far.map((v) => Math.hypot(v, 0.025) / d), first = Math.min(far, 12), near0 = Math.min(near, 12), step = 3, wide = Math.hypot(0.02 + 0.3 * Math.max(2 * small6(s.unit) * (1 - slight(s.unit)), slight(s.unit)), 0.025) / d, wide0 = Math.min(wide, 12), less = Math.min((cell / 12) ** 2, 1);          // (`less`: a small galaxy's cells are so small that a cluster's light in one is more than the picture holds)
  const few = slight(s.unit), rich = { ...richly(s, more, gas, ly), u_soft: soft, ...(kept ? { u_kept: kept } : {}), ...(few > 0 ? { u_slight: few, u_thread: 0.3 / (2 * EXT) } : {}) }, [GLEAN_FS, HAZE_FS] = (kept ? [GLSL.KEPT_GLEAN_FS, lain ? GLSL.KEPT_LAIN_HAZE_FS : GLSL.KEPT_HAZE_FS] : [GLSL.GLEAN_FS, lain ? GLSL.LAIN_HAZE_FS : GLSL.HAZE_FS]).map((fs) => (few > 0 ? GLSL.slightly(fs) : fs));
  const v = { u_over: Math.min(Math.max(0.8 * (1 - 1.7 * s.unit), 0), 0.6), u_half: 1, u_full: 1, u_half2: 1, u_thrown: 0, u_thin: 0 };
  // (D3023: what share of the newborn is put in by hand, and how much of the thin glow is left for that: see below)
  const hand = handIn(s, alone ? 0 : l.hand), mean = (a: Float32Array, c: number): number => { let t = 0; for (let i = c; i < a.length; i += 4) t += a[i]; return t / (a.length / 4); }; let left = 1;
  let glow: Pic | null = null, drawn = 0, weighed: Weighed = { glow: 0, dust: new Float32Array(0) }, gleaned: Float32Array | null = null;
  // (how much of the light not drawn as stars is kept, in small galaxies: see below)
  const undrawn = (1 - 0.6 * small6(s.unit) * (1 - slight(s.unit))) * (1 + 2 * slight(s.unit) * (s.gas.blaze ?? 0)) * (1 - 0.6 * strewn(s.unit, s.gas.blaze));
  const strew = (many: number, first = 0): MakeJob => card.points('strew', raw, GLSL.STREW_VS, GLSL.STREW_FS, many, () => ({
    u_list: l.list, u_keys: l.keys, u_wide: l.wide, u_N: n, u_ages: AGES_LIT, u_total: light.total, u_drawn: light.drawn, u_unit: looseUnit(s.unit), u_gain: less / (cell * cell), u_apart: (1 - 0.6 * small6(s.unit)) / undrawn, u_young: [...s.births.lightOut, s.births.light],
  }), { each: GLSL.STREW, first, on: first > 0 });
  return [
    ...(alone ? [strew(alone.young), strew(alone.n - alone.young, l.young)] : [strew(l.n)]),
    // (the undrawn light as wide as its stars are strewn: in a small galaxy, where a group is wide, its few parcels would show as dots; the drawn stars' as far as the dust throws it, two ways)
    ...blurJobs(card, raw, tmp, soft, [wide0, near0, first, 0], [0, 1, 1, 1], null, 1, undrawn / less),          // (in small galaxies it was held back: spread so wide it was a fog, D3022; their births lie together now, and it is what burns white in their midst; about a burst also stars somewhat older, which `quiet` leaves out, D3024)
    ...(far > first || wide > wide0 ? blurJobs(card, soft, tmp, soft, [Math.sqrt(wide * wide - wide0 * wide0) / step, Math.sqrt(near * near - near0 * near0) / step, Math.sqrt(far * far - first * first) / step, 0], [0, 1, 2, 3], null, step) : []),
    card.once(() => card.free(raw, tmp)),
    card.pass('cells', small, GLSL.FULL_VS, GLEAN_FS, () => ({ ...rich, ...v, u_glow: soft, u_n: k, u_what: 0 }), 3 * k * k),
    ...card.back(small, (a) => { gleaned = a; }),
    ...card.meanwhile(() => { const a = gleaned; gleaned = null; return beside.haze(s, hand, a!); }, (g) => {
      ({ drawn, left } = g); v.u_half = g.half; v.u_full = g.full; v.u_half2 = g.half2;
      glow = card.pic(WEIGH, WEIGH, gl.RGBA16F, true, g.two);
      weighed = { glow: ((1 - loose) * sum) / Math.max(g.thin * coarse, 1e-30), dust: g.dust };
    }),
    card.pass('cells', small, GLSL.FULL_VS, GLEAN_FS, () => ({ ...rich, ...v, u_glow: glow!, u_n: k, u_what: 1 }), 3 * k * k),
    ...card.back(small, (a) => {
      v.u_thrown = (s.thrown.share * drawn) / Math.max(mean(a, 0), 1e-30); v.u_thin = (left * loose * sum) / Math.max(mean(a, 1) * WEIGH * WEIGH * coarse, 1e-30);
    }),
    card.pass('cells', out, GLSL.FULL_VS, HAZE_FS, () => ({ ...rich, ...v, u_glow: glow!, ...(lain ? { u_lain: lain.laid, u_own: lain.own } : {}) }), 3),
    card.once(() => { card.free(soft, small, glow); then(weighed); }),
  ];
}

/** Brings a picture of one number back to the processor (its cells a side even), four cells packed in one. */
export function broughtBack(card: Card6, p: Pic, then: (a: Float32Array) => void): MakeJob[] {
  const m = p.w / 2, small = card.pic(m, m, card.gl.RGBA16F, false);
  return [
    card.pass('cells', small, GLSL.FULL_VS, GLSL.PACK_FS, () => ({ u_src: p })),
    ...card.back(small, (a) => {
      const n = p.w, out = new Float32Array(n * n);
      for (let j = 0, c = 0; j < m; j++) for (let i = 0; i < m; i++, c += 4) { const o = 2 * j * n + 2 * i; out[o] = a[c]; out[o + 1] = a[c + 1]; out[o + n] = a[c + 2]; out[o + n + 1] = a[c + 3]; }
      card.free(small); then(out);
    }),
  ];
}
/** One number of a picture, in blocks of its cells. */
export const meanJob = (card: Card6, src: Pic, number: number, out: Pic): MakeJob => { const k = src.w / out.w; return card.pass('cells', out, GLSL.FULL_VS, GLSL.MEAN_FS, () => ({ u_src: src, u_n: k, u_of: number }), k * k); };

/**
 * How wide the cloud is in which a place glows (its half-width, units), from the glow's own column, n cells a side: how
 * much of the glow is left when it is blurred wider and wider tells it (the kit's `flat8.widths`). A slow map, kept coarse.
 */
export function cloudWidths(s: Make6, glow: Float32Array, n: number): Float32Array {
  const d = (2 * EXT) / n, wide = [0.04, 0.08, 0.16, 0.32].map((v) => v / s.unit), b = wide.map((w) => soften(glow, n, w / d)), most = 0.16 / s.unit, out = new Float32Array(n * n);
  // (the faint skirts left out: under the value above which 97 hundredths of the glow lie)
  const v = Float32Array.from(glow).sort(); let all = 0, t = 0, i = v.length; for (const x of v) all += x; while (i > 0 && t < 0.97 * all) t += v[--i];
  for (let c = 0; c < out.length; c++) {
    const r = b.map((m) => Math.min(Math.max(m[c] / Math.max(b[0][c], 1e-9), 0), 1)); let R = wide[0];
    for (let k = 0; k < 3; k++) R += 0.5 * (r[k] + r[k + 1]) * (wide[k + 1] - wide[k]);
    out[c] = (Math.min(0.8 * R, most) * b[0][c]) / (b[0][c] + 0.3 * v[i] + 1e-30);
  }
  return soften(out, n, 0.03 / s.unit / d);
}

/** The programs of the making, to be begun before they are asked for. */
export const makePrograms = (): Array<readonly [string, string]> => [
  [GLSL.PARCEL_VS, GLSL.PARCEL_FS], [GLSL.SPOT_VS, GLSL.SPOT_FS], [GLSL.STREW_VS, GLSL.STREW_FS],
  ...[GLSL.BLUR_FS, GLSL.BLOCK_FS, GLSL.COLUMN_FS, GLSL.PACK_FS, GLSL.LIGHT_FS, GLSL.GAS_FS, GLSL.GLEAN_FS, GLSL.HAZE_FS, GLSL.MEAN_FS, GLSL.COARSE_FS].map((fs) => [GLSL.FULL_VS, fs] as const),
];
/** Those a small galaxy has for itself (D3024). */
export const slightPrograms = (): Array<readonly [string, string]> => [GLSL.GLEAN_FS, GLSL.HAZE_FS].map((fs) => [GLSL.FULL_VS, GLSL.slightly(fs)] as const);
