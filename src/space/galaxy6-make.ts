// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2): a galaxy made on the graphics card from its
// foundation (galaxy6-foundation.ts), B to E, as a list of jobs that the engine hands out a slice at a time:
//   the fine gas, the diffuse gas; the gas of nine older ages; the clusters born in all these (galaxy6-births.ts, on the
//   processor); their holes and their light on the gas; the gas picture; the smooth lights; the haze.
// What comes out is `Made6`: the contract with the camera.
import { Card6, doJobs, type MakeJob, type MakeKind, type MakePart, type Pic } from './galaxy6-card.ts';
import { pn } from './galaxy6-lots.ts';
import { TABLE_N, TABLE_STEP, flowsOf, warmLaw, type FlowLaw, type Flows } from './galaxy6-flow.ts';
import * as GLSL from './galaxy6-glsl.ts';
import { EXT, type Make6 } from './galaxy6-settings.ts';

/** Cells a side of the pictures (the plan's table). */
export const FINE = 3072, WARM_CELLS = 1536, PAST = 1024, LIGHT = 1536;
/** Parcels a cell, along one side. */
const SUB = 2;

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

/** A picture blurred both ways: `widths` (cells) of the numbers `from`; added up by `sum` into one number, or kept apart. */
export function blurJobs(card: Card6, src: Pic, tmp: Pic, dst: Pic, widths: readonly number[], from: readonly number[] = [0, 1, 2, 3], sum: readonly number[] | null = null): MakeJob[] {
  const { reach, w } = bells(widths), v = { u_reach: reach, u_w: w };
  return [
    card.pass('cells', tmp, GLSL.FULL_VS, GLSL.BLUR_FS, () => ({ ...v, u_src: src, u_dir: [1, 0], u_from: from, u_one: false }), 0.5 + reach / 4),
    card.pass('cells', dst, GLSL.FULL_VS, GLSL.BLUR_FS, () => ({ ...v, u_src: tmp, u_dir: [0, 1], u_from: [0, 1, 2, 3], u_one: !!sum, u_sum: sum ?? [1, 1, 1, 1] }), 0.5 + reach / 4),
  ];
}

/** The flows' tables as a picture. */
export const tablePic = (card: Card6, f: Flows): Pic => card.pic(TABLE_N, f.L.length, card.gl.RGBA32F, false, f.table);

/** Gas carried: its parcels (SUB by SUB a cell) laid, carried by the flows and added up in one of the picture's four numbers. */
export function carryJob(card: Card6, target: Pic, law: FlowLaw, f: Flows, lot: number, pics: { plan: Pic; bends: Pic; table: Pic }, o: { zc?: number; dz?: number; leaves?: number; leaf?: number; soft?: number; clump?: number; number?: number } = {}): MakeJob {
  const n = target.w, d = (2 * EXT) / n, side = n * SUB, zc = o.zc ?? 0, at = o.number ?? 0;
  const R = f.rot.flatMap((m) => [0, 3, 6, 1, 4, 7, 2, 5, 8].map((k) => m[k]));          // (the card's go by columns)
  return card.points('parcels', target, GLSL.PARCEL_VS, GLSL.PARCEL_FS, side * side, () => ({
    u_plan: pics.plan, u_bends: pics.bends, u_tab: pics.table, u_ns: side, u_no: f.L.length, u_laneO: f.lane, u_lane2O: f.lane2, u_nt: TABLE_N, u_l: o.leaf ?? 0,
    u_x0: -EXT, u_y0: -EXT, u_q: d / SUB, u_share: Math.exp(-0.5 * zc * zc) / (SUB * SUB * (o.leaves ?? 1)), u_d: d, u_N: n, u_dr: TABLE_STEP, u_wand: law.wand, u_swirl: law.swirl, u_wid: law.width,
    u_clump: o.clump ?? law.clump, u_clL: law.clumpL, u_lane2: law.lane2, u_zc: zc, u_dz: o.dz ?? 0, u_soft: o.soft ?? 0, u_seed: lot, u_L: f.L, u_zsc: f.zsc, u_R: R, u_off: f.off.flat(), u_mask: [0, 1, 2, 3].map((k) => (k === at ? 1 : 0)),
  }), { on: at > 0, weight: f.L.length + 1.5 });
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

/** What the last two programs share. */
const stackValues = (s: Make6, g: Ground6, a: Gas6, n: number): Record<string, number | readonly number[] | Pic> => ({
  u_gas: a.gas, u_mean: a.mean, u_pmean: a.power, u_warm: a.warm, u_sheet: g.sheet, u_more: g.more, u_block: blockOf(s, (2 * EXT) / n), u_pow: s.sheet.power, u_wave: s.sheet.wave,
  u_share: s.warm.share, u_shareIn: s.warm.inner, u_shareOut: s.warm.outer, u_r0: s.flow.innerR[0], u_rw: s.flow.innerR[1], u_leaf: LEAVES, u_seed: s.lot * 1000, u_lot: s.lot, u_d: (2 * EXT) / n,
});
/** The gas's column alone, before any hole, each cell of `out` the mean of a block of the fine picture's. */
export const columnJob = (card: Card6, s: Make6, g: Ground6, a: Gas6, out: Pic): MakeJob => {
  const n = a.gas.w, k = n / out.w;
  return card.pass('cells', out, GLSL.FULL_VS, GLSL.COLUMN_FS, () => ({ ...stackValues(s, g, a, n), u_n: k }), 4 * k * k);
};
/** The gas picture: the dust's column, its height and depth, the glow's column (lengths times `ly`). `gain` 0: no glow. */
export function gasJob(card: Card6, s: Make6, g: Ground6, a: Gas6, p: { broad: Pic; holes: Pic; light: Pic }, out: Pic, ly: number, gain = s.glow.gain * 60): MakeJob {
  const n = a.gas.w, d = (2 * EXT) / n, h = heights(), rm = 0.82 * 18.396;
  return card.pass('gas', out, GLSL.FULL_VS, GLSL.GAS_FS, () => ({
    ...stackValues(s, g, a, n), u_holes: p.holes, u_broad: p.broad, u_light: p.light, u_zs: h.z, u_ws: h.w, u_deep: threads(s, d).deep, u_hole: s.dust.hole, u_core: s.dust.core, u_coreR: s.dust.coreR, u_zgrad: s.dust.grade,
    u_dustOut: s.dust.out, u_dustFade: s.dust.fade, u_kappa: s.dust.kappa, u_ref: s.glow.ref, u_gain: gain, u_ball: s.glow.ball, u_ballH: s.glow.ballH, u_cap: s.glow.cap, u_rag: s.glow.rag, u_ragL: s.glow.ragL, u_lwarp: s.glow.warp,
    u_disc: [0.9 * s.sheet.warp, 0.55 * rm, 0.8 * rm, 0.6], u_ly: ly,
  }));
}

/** What a slice of the making costs without the engine's own measures. */
export const paintJobs = (jobs: MakeJob[], at: { n: number }, ms: number, unit: (k: MakeKind) => number): MakePart[] => doJobs(jobs, at, ms, unit);

/** The clusters on the card: their list (x, y, height, mass) and a second picture (age, key), `wide` to a row, the young first (`young` of them under 30 million years). */
export interface List6 { list: Pic; keys: Pic; wide: number; n: number; young: number }
/**
 * What the young do to the gas about them: the holes their winds and blasts have blown (a picture's first number), and
 * the light the newborn throw on it (a picture of its own). `norm`: births come in bursts that leave all the light what it is.
 */
export function spotJobs(card: Card6, s: Make6, l: List6, holes: Pic, light: Pic, norm: number): MakeJob[] {
  const v = { u_list: l.list, u_keys: l.keys, u_wide: l.wide, u_seed: s.lot };
  return [
    card.points('spots', holes, GLSL.SPOT_VS, GLSL.SPOT_FS, l.young, () => ({ ...v, u_what: 0, u_N: holes.w, u_size: s.dust.holeR, u_age: s.dust.holeAge, u_least: 0 }), { weight: 1.5 }),
    card.points('spots', light, GLSL.SPOT_VS, GLSL.SPOT_FS, l.young, () => ({ ...v, u_what: 1, u_N: light.w, u_size: s.glow.reach, u_age: s.glow.age, u_least: s.glow.least, u_hollow: s.glow.hollow, u_core: s.glow.core, u_burst: s.births.burst, u_burstL: s.births.burstL, u_norm: norm })),
  ];
}
/** Births come in bursts, stretch by stretch of an arm: how much more or less of the very young is here (the card's SPOT_VS has the same). */
export const burstAt = (s: Make6, x: number, y: number): number =>
  Math.exp(s.births.burst * (0.85 * pn(x / s.births.burstL + 3.3, y / s.births.burstL + 6.1, 0.5, s.lot + 960) + 0.55 * pn(x / (0.4 * s.births.burstL) + 3.3, y / (0.4 * s.births.burstL) + 6.1, 0.5, s.lot + 961)) - 0.5 * s.births.burst ** 2);
/** All the newborns' light on the gas without the bursts over that with them. */
export function burstNorm(s: Make6, n: number, at: (i: number) => { x: number; y: number; mass: number; age: number }): number {
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) { const c = at(i); if (c.age >= s.glow.age || c.mass <= s.glow.least) continue; const p = (1 - c.age / s.glow.age) ** 0.6 * c.mass; a += p; b += p * burstAt(s, c.x, c.y); }
  return b > 0 ? a / b : 1;
}
