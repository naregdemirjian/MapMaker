// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2): the numbers a galaxy is made by, worked out
// from its design. One rule for every kind of galaxy, none set for one alone (the study's kinds8.settings, with the
// numbers its trials settled on: docs/research/galaxy-look/LOG.md). The plan is drawn in units of the galaxy's own size
// (RADIUS units to its radius, 20 to the map's edge); what has a size of its own in space (clusters, glowing clouds,
// sheets of gas) is as much larger against a small galaxy as the galaxy is smaller: `unit` says how many true
// kiloparsecs a unit is. Ages are in million years, gas in Suns a square parsec.
import type { FlowLaw } from './galaxy6-flow.ts';
import { uni } from './galaxy6-lots.ts';
import { type Print6, printOf } from './galaxy6-print.ts';

/** Half the map's width, and a galaxy's radius, in units of the plan. */
export const EXT = 20, RADIUS = 18.396;
/** A light-year in kiloparsecs. */
export const KPC_A_LY = 0.000306601;

/** What of a design the making reads now. The other dials get their places here in the plan's step 6. */
export interface Design6 {
  /** The kind as a number along the row of kinds: −5 round, −2 lens-shaped, 0 to 7 spirals Sa to Sd, 10 ragged. */
  kind: number;
  /** Whether it has a bar; how many arms; its radius (light-years); its lot; how fleecy its arms are (0 to 1); how many stars are born (the Milky Way's kind: 1; not set: by the kind). */
  bar: boolean; arms: number; size: number; lot: number; fleece?: number; birth?: number;
  /** Which way the gas leans, and which way the old disc's rim reaches farthest (radians; by lot if not given). */
  leans?: readonly [number, number];
}

export interface Make6 {
  lot: number; unit: number;
  /** The disc's scale of length; the bar's half length and angle, whether there is one. */
  scale: number; bar: { on: boolean; half: number; angle: number };
  /** The arms by rule: where they begin and end, their pitch (degrees), how many; how far each sways off its spiral (a share of the radius); short pieces, spurs and bits by lot. */
  arms: { n: number; from: number; to: number; pitch: number; sway: number; fleece: number; spurs: number; pieces: number; bits: number; bitR: readonly [number, number]; bitLength: readonly [number, number]; bitPitch: readonly [number, number]; bitWide: number };
  /** The gas before any flow. */
  gas: {
    wander: number; armFrom: number; armRise: number; strongFrom: number; strongRise: number; vary: number; patch: number; gap: number;
    laneOff: number; laneIn: number; laneShare: number; laneFall: number; lop: number; lopAt: number; rimRag: number; lumps: number; cloud: number; reach: number;
    floor: number; bay: number; gain: number; atSun: number; swirl: number; swirls: number; swirlPitch: readonly [number, number]; swirlWide: readonly [number, number];
    ring: number; ringR: number; ringW: number; heart: number; heartPitch: number; heartR: number;
    barGas: number; barWide: number; barPull: number; barSweep: number; barClear: number; barClearW: number; barLane: number; barLaneW: number; barBow: number; barReach: number; barTurn: number; bayThreads: number; bayGas: number; bayWide: number;
    laneC: readonly [number, number]; laneW: readonly [number, number]; stir: number; stirArm: number; stirWander: number;
  };
  /** Where stars may be born: outer edge, its fade, inner edge, its width, how ragged that is; the clusters. (`most`: how rich the richest complex is, `grow`: how a complex's width grows with its number, a power. The study's pictures had 0, and a `most` of 120: D3013. `strays`: how many young stars strayed from their groups, for one of the middle-aged stars' light, the Milky Way's 1: D3017.) */
  births: {
    out: number; fade: number; from: number; fromW: number; rag: number;
    clusters: number; power: number; uneven: number; hold: number; pattern: number; own: number; cross: number; shear: number;
    complexes: number; most: number; rich: number; grow: number; size: number; sub: number; lightOut: readonly [number, number]; light: number; burst: number; burstL: number; strays: number;
  };
  /** How the two kinds of gas are carried. */
  flow: FlowLaw; bend: number; warm: { share: number; inner: number; outer: number; zL: number; least: number; cell: number; blur: number; soft: number; coldAt: readonly [number, number] };
  /** The sheet the gas lies in: how far it heaves, how deep each kind of gas is, how much more at the rim; the clouds. */
  sheet: { heave: number; cold: number; warm: number; flare: number; vary: number; warp: number; wave: readonly [number, number, number]; cloud: number; soft: number; wing: readonly [number, number]; tall: number; power: number; over: number };
  /** What the gas dims, and where it is gone; how much of it the glow clears. */
  dust: { kappa: number; grade: number; out: number; fade: number; core: number; coreR: number; hole: number; holeAge: number; holeR: number; clear: number };
  /** The glow about the newborn (`steep`: how strongly a cluster lights its gas, a power of its mass: the study's pictures had 1; 0.16 is hydrogen's law; half way chosen by eye, D3013). */
  glow: { age: number; least: number; steep: number; reach: number; hollow: number; core: number; cap: number; ball: number; ballH: number; rag: number; ragL: number; warp: number; ref: number; gain: number };
  /** The smooth lights (Suns a square parsec). (`barSoft`: how far the bar reaches along, how clear its end is, how softly it falls across; `taper`: how much narrower it is at its end; `turn`: how far its ends lean over into the arms; `dip`: how few stars are left beside it, `dipQ`: how round that oval is, how uneven its rim, how much of it holds for the stars of middle age; `younger`: how much younger than all old its old stars are, 0 to 1.) */
  light: {
    sun: number; length: number; breakAt: number; out: number; arm: number; rag: number; ragAt: number; armOut: readonly [number, number]; dip: number; dipR: number; dipQ: readonly [number, number, number]; depth: number; younger: number; barLong: number; taper: number; turn: number;
    bar: number; barW: number; barSoft: readonly [number, number, number]; barH: number; box: number; boxA: number; boxB: number; boxH: number; boxWaist: number; boxAt: number; boxBar: number;
    wing: number; wingR: number; wingH: number; wingBar: number; ball: number; ballR: number; ballQ: number; ballN: number; ballBar: number; bulge: number; bulgeR: number; heart: number; heartR: number; off: readonly [number, number];
    mid: number; mottle: number; mottleIn: number; mottleOwn: number; mottleSoft: number; midArm: number; midLength: number;
  };
  /** Light thrown about by the dust near the young; how much of it, how far; the gas that throws half of what it could. */
  thrown: { share: number; far: readonly [number, number]; ref: number };
  /** Gas lifted above the layer (galaxy6-lifted.ts): as a share of the layer's dust, how high (units: it thins out by that), how unevenly from place to place. */
  lifted: { share: number; high: number; patch: number };
  /** How its photographs are taken and printed. */
  print: Print6;
}

const clamp = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);
const smooth = (x: number): number => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const along = (t: number, p: ReadonlyArray<readonly [number, number]>, log = false): number => {
  const f = (v: number): number => (log ? Math.log(v) : v), g = (v: number): number => (log ? Math.exp(v) : v);
  if (t <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (t <= p[i][0]) { const u = (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return g(f(p[i - 1][1]) * (1 - u) + f(p[i][1]) * u); }
  return p[p.length - 1][1];
};
/** The middle's part of all the light, by the kind (as galaxy-links.ts). */
const middleOf = (t: number): number => along(t, [[-5, 0.58], [-2, 0.45], [0, 0.33], [1, 0.25], [2, 0.2], [3, 0.15], [4, 0.11], [5, 0.07], [6, 0.05], [7, 0.03], [9, 0.024], [10, 0.021]], true);
/** How dense the glow of the median newborn cluster is, against the 60 its laws were found with: the study measured it on each made galaxy; it falls steadily along the row of kinds, so it goes by the kind here (what is measured on one galaxy changes with every dial). */
const glowOf = (t: number): number => along(t, [[-2, 0.8258], [3.25, 0.3276], [4, 0.2675], [5, 0.2403], [10, 0.1579]], true);
/** How many stars are born, by the kind; the Milky Way's kind 1. */
export const birthOf = (t: number): number => along(t, [[-5, 0.01], [-2, 0.04], [1, 0.12], [2, 0.3], [3, 0.65], [4, 1], [5, 1.25], [6, 1.35], [7, 1.45], [9, 1.7], [10, 1.85]]) / 0.7375;

/** The default Milky Way's design: its plan is drawn at 1 kpc a unit, but its sizes in space go by this one (as the study's accepted pictures were made). */
export const MILKY_WAY_6: Design6 = { kind: 3.25, bar: true, arms: 4, size: 50000, lot: 20, leans: [0.25763, 5.76089] };

export function settings6(d: Design6): Make6 {
  const t = d.kind, u = (d.size * KPC_A_LY) / RADIUS, f = d.fleece ?? 0, bar = d.bar, ragged = smooth((t - 7) / 3) > 0.5, old = t < -0.5, churned = bar && !old && !ragged;          // (`churned`: a bar stirs the gas about it, and that goes round with it, hardly wound: threads as torn there as in the arms, D3019)
  const m = middleOf(t) / middleOf(3.25), b = d.birth ?? birthOf(t), mid = clamp(b ** 0.6, 0.1, 1.6), w = Math.max(4, 1 + 4 * t), q = Math.min(1 / u, 2.2), from = bar ? 5 : 0.4 + 2.76 * Math.sqrt(m);
  const s: Make6 = {
    lot: d.lot, unit: u, scale: 3.3, bar: { on: bar, half: bar ? 4.5 : 0.8 * from, angle: Math.PI - (27 * Math.PI) / 180 },
    arms: { n: old || ragged ? 0 : d.arms, from, to: 19, pitch: 0.8 * w, sway: 0.045, fleece: f, spurs: f > 0.5 || old || ragged ? 0 : 16, pieces: Math.trunc(14 + 20 * f), bits: Math.trunc(46 + 230 * f), bitR: [Math.min(5, from), 17], bitLength: [1, 4.5 - 1.2 * f], bitPitch: [0.5 * w, 0.19 * w], bitWide: 1 },
    gas: {
      wander: 0.16, armFrom: 3.7, armRise: 1, strongFrom: 3.4, strongRise: 1, vary: 0.6, patch: 0.9, gap: 0.3, laneOff: 0.35, laneIn: 0.15, laneShare: 0.35, laneFall: 1.1, lop: 0.12, lopAt: d.leans?.[0] ?? 2 * Math.PI * uni(0, 0, 0, d.lot * 1000 + 90), rimRag: 0.1, lumps: 0.25, cloud: 0.25, reach: 2.5,
      floor: 0.75 + 0.1 * f, bay: 0.88, gain: 5 * (1 + 0.4 * f), atSun: 8 * b ** 0.3, swirl: 6 + 8 * f, swirls: 40, swirlPitch: [8, 1.8], swirlWide: [0.14, 0.34], ring: 0, ringR: 0.38, ringW: 0.1, heart: 0.3, heartPitch: 14, heartR: 2.6,
      barGas: 30, barWide: 0.13, barPull: 0.6, barSweep: 0.35, barClear: 0.95, barClearW: 0.3, barLane: 0.2, barLaneW: 0.26, barBow: 0.13, barReach: 1.5, barTurn: 24, bayThreads: 34, bayGas: 14 * Math.min(b ** 0.3, 1), bayWide: 0.036,
      laneC: [0.92, 0.65], laneW: [0.32, 0.3], stir: 0.6, stirArm: 0.6, stirWander: 0.35,
    },
    births: {
      out: 20, fade: 8, from: 3.5, fromW: 2.5, rag: 0.5, clusters: Math.trunc(Math.min(1.4e6 * u * u * b, 2.6e6)), power: 1.15, uneven: 2 * (1 - 0.55 * f), hold: 1.5, pattern: 0.0035, own: 0.007 / u, cross: 0.014, shear: 20,
      complexes: 0.8 * (1 - 0.45 * f), most: Math.max(4800 * Math.min(1, Math.sqrt(u * u * b)), 480), rich: 1, grow: 1 / 3, size: 0.07 / u, sub: 0.013 / u, lightOut: [19.5, 8], light: 2.2, burst: 0.4, burstL: 1.3, strays: b / mid,
    },
    flow: { max: 1.6, ratio: 1.45, cells: 2.5, amp: 0.42, slope: 0, most: 0.9, wand: 1.3, swirl: 0.8, width: 0.02, z: 1, zL: 0.5, life: 10, lifePow: 1, strain: 5, wind: churned ? 2.5 : 3, windFrom: churned ? 3.2 : 1, windIn: churned ? 0.2 : 0, inner: churned ? 0.25 : 0.6, innerL: 0.1, innerR: [4, 4], laneAt: 0.25, lane2: 1.3, lane2At: 0.15, clump: 0.1, clumpL: 0.13 },
    bend: 0.06, warm: { share: 0.15, inner: churned ? 0.15 : 0.4, outer: 0.2, zL: 0.2, least: 0.12, cell: 0.02, blur: 0.025, soft: 0.03, coldAt: [0.7, 1.4] },
    // (a small galaxy's gas is deeper for its size, not steeper)
    sheet: { heave: 0.03 * Math.min(q, 1.2), cold: 0.018 * Math.min(q, 1.2), warm: 0.045 * Math.min(q, 1.8), flare: 0.8, vary: 0.3, warp: 0.35, wave: [0.5, 0.12, 0.04], cloud: 1.3, soft: 0.7, wing: [0.3, 0.02], tall: 2 * Math.min(q / 1.2, 1.3), power: 0.6, over: 0.3 },
    dust: { kappa: 0.15, grade: 0.035, out: 19, fade: 5, core: 0.9, coreR: 0.35, hole: 0.15, holeAge: 30, holeR: 0.012 / u, clear: 0.75 },
    glow: { age: 8, least: 0.4, steep: 0.45, reach: 0.006 / u, hollow: 0.8, core: 1, cap: 3, ball: 0.3, ballH: 0.016 / u, rag: 0.6, ragL: 0.14 / u, warp: 0.05 / u, ref: 60 * glowOf(t), gain: 0.18 * glowOf(t) },
    light: {
      sun: 14, length: 1.05, breakAt: 0.9, out: 0.45, arm: 0.7 * (1 - 0.8 * f), rag: 0.5, ragAt: d.leans?.[1] ?? 2 * Math.PI * uni(0, 0, 1, d.lot * 1000 + 90), armOut: [19, 8], dip: 0.95, dipR: 1, dipQ: [0.9, 0.2, 0.8], depth: 0.3, younger: along(t, [[-2, 0], [0, 0.35], [3.25, 1]]), barLong: 1.25, taper: 0.25, turn: -0.4, bar: 380, barW: 0.132, barSoft: [0.65, 2.6, 1.7], barH: 0.18,
      box: 150, boxA: 0.28, boxB: 0.15, boxH: 0.8, boxWaist: 0.3, boxAt: 0.24, boxBar: 2.5, wing: 60, wingR: 1.8, wingH: 1, wingBar: 0.25, ball: 3e9, ballR: 0.55, ballQ: 0.85, ballBar: 0.2,
      ballN: along(t, [[-5, 4], [-2, 3.5], [0, 3], [2, 2.5], [3.25, 2], [5, 1.4], [7, 1], [10, 1]]), bulge: m, bulgeR: 0.25, heart: 6e7, heartR: 0.08 / u, off: [0, 0],
      mid, mottle: 1.1 + 0.5 * f, mottleIn: 0.2, mottleOwn: 0.45, mottleSoft: 0.07, midArm: 0.8, midLength: 1.7,
    },
    thrown: { share: 0.5, far: [0.03 / u, 0.11 / u], ref: 1 },
    lifted: { share: 0.65, high: 0.16 * Math.min(q / 1.2, 1.5), patch: 1 }, print: printOf(d.lot),
  };
  // without a bar the arms and their births begin just outside the middle
  if (!bar) {
    Object.assign(s.gas, { barGas: 0, barPull: 0, barClear: 0, bay: 0, armFrom: 0.6 * from, armRise: 0.5 * from, strongFrom: 0.6 * from, strongRise: 0.5 * from });
    Object.assign(s.births, { from: 0.9 * from, fromW: 0.8 * from });
    s.flow.innerR = [0.8 * from, from]; s.light.bar = 0;
  }
  if (old) {          // lens-shaped: old stars; its little gas has settled into a ring, torn into arcs of unequal breadth, tightly wound; nothing stirs it anew
    Object.assign(s.arms, { bits: 0, pieces: 0 });
    Object.assign(s.gas, { swirl: 4, swirlPitch: [3, 1.2], swirlWide: [0.05, 0.4], floor: 0.12, atSun: 0.25, ring: 11, ringR: 5, ringW: 1.05, heart: 0, stir: 0.45, stirArm: 0, stirWander: 0.2, cloud: 0 });
    Object.assign(s.flow, { strain: 2.5, wind: 2, life: 150, max: 1.6 }); Object.assign(s.warm, { share: 0.35, inner: 0.35 });
    Object.assign(s.sheet, { heave: 0.01 * q, cold: 0.006 * q, warm: 0.015 * q, warp: 0.1 });
    Object.assign(s.light, { sun: 20, rag: 0.1, arm: 0 }); Object.assign(s.births, { from: 2, fromW: 1 }); s.lifted.share = 0.13;
  }
  if (ragged) {       // no arms, little turning to draw things out, the bar off its middle, births in clumps anywhere, little dust (few metals)
    Object.assign(s.arms, { bits: 44, bitR: [0.5, 13], bitLength: [1.5, 7], bitPitch: [5, 9], bitWide: 2.2, pieces: 0 });
    Object.assign(s.gas, { swirl: 0, lop: 0.35, rimRag: 0.45, bay: 0, barClear: 0, barGas: 0.6, bayThreads: 0 }); Object.assign(s.births, { from: -4, uneven: 2.1, out: 17 });
    s.flow.strain = 0.3; s.flow.innerR = [1, 1]; s.dust.kappa = 0.15 * u ** 0.6; s.lifted.share = 0.9;
    Object.assign(s.light, { rag: 1, sun: 8, bar: bar ? 45 : 0, barW: 0.22, barSoft: [0.65, 1.8, 1.5], turn: 0, dip: 0.3, dipQ: [1, 0, 1], off: [1.6, -0.9], heart: 2e6 / s.light.bulge, heartR: 0.012 / u });
  }
  return s;
}
