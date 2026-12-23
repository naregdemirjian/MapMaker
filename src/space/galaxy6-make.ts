// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2): a galaxy made on the graphics card from its
// foundation (galaxy6-foundation.ts), B to E, as a list of jobs that the engine hands out a slice at a time:
//   the fine gas, the diffuse gas; the gas of nine older ages; the clusters born in all these (galaxy6-births.ts, on the
//   processor); their holes and their light on the gas; the gas picture; the smooth lights; the haze.
// What comes out is `Made6`: the contract with the camera.
import { Card6, doJobs, type MakeJob, type MakeKind, type MakePart, type Pic } from './galaxy6-card.ts';
import { quantile, soften } from './galaxy6-fields.ts';
import { AGES_LIT, LINE, LINE_SEEN, LINE_THIN, SUNS, THIN_FAR, THIN_FULL, clusterLight, gamma } from './galaxy6-light.ts';
import { pn } from './galaxy6-lots.ts';
import { TABLE_N, TABLE_STEP, flowsOf, warmLaw, type FlowLaw, type Flows } from './galaxy6-flow.ts';
import * as GLSL from './galaxy6-glsl.ts';
import { EXT, RADIUS, type Make6 } from './galaxy6-settings.ts';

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

/** A picture blurred both ways: `widths` (cells) of the numbers `from`; added up by `sum` into one number, or kept apart. `step`: only every so-manieth cell is read (of a picture already smooth), the widths in these. */
export function blurJobs(card: Card6, src: Pic, tmp: Pic, dst: Pic, widths: readonly number[], from: readonly number[] = [0, 1, 2, 3], sum: readonly number[] | null = null, step = 1): MakeJob[] {
  const { reach, w } = bells(widths), v = { u_reach: reach, u_w: w };
  return [
    card.pass('cells', tmp, GLSL.FULL_VS, GLSL.BLUR_FS, () => ({ ...v, u_src: src, u_dir: [step, 0], u_from: from, u_one: false }), 0.5 + reach / 4),
    card.pass('cells', dst, GLSL.FULL_VS, GLSL.BLUR_FS, () => ({ ...v, u_src: tmp, u_dir: [0, step], u_from: [0, 1, 2, 3], u_one: !!sum, u_sum: sum ?? [1, 1, 1, 1] }), 0.5 + reach / 4),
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
  const n = a.gas.w, d = (2 * EXT) / n, h = heights(), rm = 0.82 * RADIUS;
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

/** Parsecs a unit of the plan. */
const PC = (s: Make6): number => 1000 * s.unit;
/** The smooth lights: `plan` holds the arms' weak wave in the old stars, how unevenly far the rim reaches, the mottling of the stars of middle age (galaxy6-foundation.ts). */
export function lightJob(card: Card6, s: Make6, plan: Pic, out: Pic, ly: number): MakeJob {
  const l = s.light, on = s.bar.on ? 1 : 0, B = s.gas.barReach * s.bar.half, h = l.length * s.scale, with_ = (k: number): number => 1 + (k - 1) * on;
  // the round body: rising steeply to a bright point (Sersic's law), so much light in all, half of it within `half`
  const n = l.ballN, b = 2 * n - 1 / 3 + 0.009876 / n, half = 2.03 * l.ballR, ball = ((l.ball / 1e6) * l.bulge * b ** (2 * n)) / (2 * Math.PI * n * half ** 2 * gamma(2 * n));
  return card.pass('gas', out, GLSL.FULL_VS, GLSL.LIGHT_FS, () => ({
    u_plan: plan, u_d: (2 * EXT) / out.w, u_ly: ly, u_scale: s.scale, u_on: on, u_sun: l.sun, u_h: h, u_rb: l.breakAt * 0.82 * RADIUS, u_ho: l.out * h, u_rag: l.rag, u_dip: l.dip, u_dipR: l.dipR,
    u_bar: l.bar, u_barW: l.barW, u_barH: l.barH, u_box: l.box * l.bulge * with_(l.boxBar), u_boxH: l.boxH, u_boxWaist: l.boxWaist, u_boxAt: l.boxAt, u_boxR: on ? [l.boxA * B, l.boxB * B] : [1.6 * l.bulgeR, 1.6 * l.bulgeR],
    u_wing: l.wing * l.bulge * with_(l.wingBar), u_wingR: l.wingR, u_wingH: l.wingH, u_ball: ball * with_(l.ballBar), u_ballR: half, u_ballQ: l.ballQ, u_ballN: n, u_ballB: b,
    u_mid: l.mid, u_mottle: l.mottle, u_mottleIn: l.mottleIn, u_soft: l.barSoft, u_off: l.off, u_barAt: [B, Math.cos(s.bar.angle), Math.sin(s.bar.angle)],
  }), 0.2);
}

/** How much a cluster's stars count, by its distance from the middle: they thin out toward the map's end. */
export const countsAt = (s: Make6, r: number): number => { const t = Math.min(Math.max((s.births.lightOut[0] - r) / s.births.lightOut[1], 0), 1); return s.births.light * t * t * (3 - 2 * t); };
/** Suns born a year, as the clusters under ten million years tell. */
export function bornAYear(s: Make6, n: number, at: (i: number) => { x: number; y: number; mass: number; age: number }): number {
  let m = 0;
  for (let i = 0; i < n; i++) { const c = at(i); if (c.age < 10) m += c.mass * countsAt(s, Math.hypot(c.x, c.y)); }
  return (m * SUNS) / 1e7;
}

/** Cells a side of the small picture in which a whole galaxy's glow and thrown light are weighed. */
export const WEIGH = 384;
/** What was weighed: the picture's Suns a square parsec for a glow of 1; the dust's column (WEIGH cells a side). */
export interface Weighed { glow: number; dust: Float32Array }
/**
 * The haze: each cluster's light but for the stars brighter than `faintest`, which are drawn; what the dust throws about
 * of those stars' light; hydrogen's thin glow (its amount by law from `born`, the Suns born a year). Anew for each
 * nearness, for with it the faintest star that is drawn.
 */
export function hazeJobs(card: Card6, s: Make6, more: Pic, gas: Pic, l: List6, born: number, faintest: number, out: Pic, then: (w: Weighed) => void): MakeJob[] {
  const gl = card.gl, n = out.w, d = (2 * EXT) / n, k = n / WEIGH, cell = (PC(s) * 2 * EXT) / n, coarse = ((PC(s) * 2 * EXT) / WEIGH) ** 2, light = clusterLight(faintest), sum = LINE * LINE_SEEN * born;
  const raw = card.pic(n, n, gl.RGBA16F, false), tmp = card.pic(n, n, gl.RGBA16F, false), soft = card.pic(n, n, gl.RGBA16F, false), small = card.pic(WEIGH, WEIGH, gl.RGBA32F, false);
  const [near, far] = s.thrown.far.map((v) => Math.hypot(v, 0.025) / d), first = Math.min(far, 12), step = 3;
  const rich = { u_zgrad: s.dust.grade, u_dustOut: s.dust.out, u_dustFade: s.dust.fade, u_kappa: s.dust.kappa, u_more: more, u_gas: gas, u_soft: soft };
  const v = { u_half: 1, u_full: 1, u_half2: 1, u_thrown: 0, u_thin: 0 };
  let glow: Pic | null = null, drawn = 0, weighed: Weighed = { glow: 0, dust: new Float32Array(0) };
  const mean = (a: Float32Array, c: number): number => { let t = 0; for (let i = c; i < a.length; i += 4) t += a[i]; return t / (a.length / 4); };
  const pick = (a: Float32Array, c: number): Float32Array => Float32Array.from({ length: a.length / 4 }, (_, i) => a[i * 4 + c]);
  const over = (of: Float32Array, by: Float32Array, q: number): number => { const t = quantile(by, q), a: number[] = []; by.forEach((x, i) => { if (x > t) a.push(of[i]); }); return quantile(a, 0.5); };
  return [
    card.points('strew', raw, GLSL.STREW_VS, GLSL.STREW_FS, l.n, () => ({
      u_list: l.list, u_keys: l.keys, u_wide: l.wide, u_N: n, u_ages: AGES_LIT, u_total: light.total, u_drawn: light.drawn, u_unit: s.unit, u_gain: 1 / (cell * cell), u_young: [...s.births.lightOut, s.births.light],
    }), { each: GLSL.STREW }),
    // (the undrawn light as wide as its stars are strewn; the drawn stars' as far as the dust throws it, two ways)
    ...blurJobs(card, raw, tmp, soft, [Math.hypot(0.02, 0.025) / d, near, first, 0], [0, 1, 1, 1]),
    ...(far > first ? blurJobs(card, soft, tmp, soft, [0, 0, Math.sqrt(far * far - first * first) / step, 0], [0, 1, 2, 3], null, step) : []),
    card.once(() => card.free(raw, tmp)),
    card.pass('cells', small, GLSL.FULL_VS, GLSL.GLEAN_FS, () => ({ ...rich, ...v, u_glow: soft, u_n: k, u_what: 0 }), 3 * k * k),
    ...card.back(small, (a) => {
      // the light that reaches a place from the knots about it; where that and the gas are strong
      const g = pick(a, 2), [g1, g2] = THIN_FAR.map((f) => soften(g, WEIGH, (f / s.unit) * (WEIGH / (2 * EXT)))), dust = pick(a, 3), two = new Float32Array(WEIGH * WEIGH * 4), q = g1.map((x, i) => 0.5 * (x + g2[i]));
      for (let i = 0; i < g.length; i++) { two[i * 4] = g1[i]; two[i * 4 + 1] = g2[i]; }
      glow = card.pic(WEIGH, WEIGH, gl.RGBA16F, true, two);
      drawn = mean(a, 0); v.u_half = over(pick(a, 1), pick(a, 0), 0.8) * s.thrown.ref; v.u_full = THIN_FULL * over(q, q, 0.85); v.u_half2 = over(dust, q, 0.85);
      weighed = { glow: ((1 - LINE_THIN) * sum) / Math.max(mean(a, 2) * g.length * coarse, 1e-30), dust };
    }),
    card.pass('cells', small, GLSL.FULL_VS, GLSL.GLEAN_FS, () => ({ ...rich, ...v, u_glow: glow!, u_n: k, u_what: 1 }), 3 * k * k),
    ...card.back(small, (a) => {
      v.u_thrown = (s.thrown.share * drawn) / Math.max(mean(a, 0), 1e-30); v.u_thin = (LINE_THIN * sum) / Math.max(mean(a, 1) * WEIGH * WEIGH * coarse, 1e-30);
    }),
    card.pass('cells', out, GLSL.FULL_VS, GLSL.HAZE_FS, () => ({ ...rich, ...v, u_glow: glow! }), 3),
    card.once(() => { card.free(soft, small, glow); then(weighed); }),
  ];
}
