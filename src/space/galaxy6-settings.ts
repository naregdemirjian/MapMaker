// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2): the numbers a galaxy is made by, worked out
// from its design. One rule for every kind of galaxy, none set for one alone (the study's kinds8.settings, with the
// numbers its trials settled on: docs/research/galaxy-look/LOG.md). The plan is drawn in units of the galaxy's own size
// (RADIUS units to its radius, 20 to the map's edge); what has a size of its own in space (clusters, glowing clouds,
// sheets of gas) is as much larger against a small galaxy as the galaxy is smaller: `unit` says how many true
// kiloparsecs a unit is. Ages are in million years, gas in Suns a square parsec.
import { BAR_HALF } from './galaxy-rings.ts';
import { PEANUT_SHARE } from './galaxy-side.ts';
import { kindFades } from './galaxy-smooth.ts';
import type { Body6 } from './galaxy6-body.ts';
import type { FlowLaw } from './galaxy6-flow.ts';
import { slight, small6, strewn, takenIn, thickIn } from './galaxy6-light.ts';
import { uni } from './galaxy6-lots.ts';
import type { Own6 } from './galaxy6-own.ts';
import { type Print6, printOf } from './galaxy6-print.ts';
import type { Ring6 } from './galaxy6-rings.ts';
import type { Strokes6 } from './galaxy6-touches.ts';

/** Half the map's width, and a galaxy's radius, in units of the plan. */
export const EXT = 20, RADIUS = 18.396;
/** A light-year in kiloparsecs. */
export const KPC_A_LY = 0.000306601;

/**
 * What a studio galaxy's shape says of itself (D3020; galaxy-shape.ts, on which its star systems ride), in units of the
 * plan and radians in its plane: what the picture shows lies there. The default Milky Way has none: its numbers are its own.
 */
export interface Shape6 {
  /** The bar's half length and which way it lies (without one: the way the middle is drawn out); where the arms begin; how open they are (degrees). */
  half: number; angle: number; from: number; winding: number;
  /** The middle's light against the default kind's; how wide it is for its length; how peaked (Sérsic's number, and that number against the kind's own). */
  middle: number; oval: number; sersic: number; peaked: number;
  /** The shares of the young born in the middle, scattered over the disc, on the arms; how far a burst in the middle reaches. */
  born: readonly [number, number, number]; burst: number;
  /** How far the old disc, and the gas with the young, lie off the middle; the scattered young's long way, how wide they lie for it. */
  old: readonly [number, number]; young: readonly [number, number]; axis: readonly [number, number];
  /** (D3021) The middle as a body in three dimensions, by the app's own numbers (galaxy-smooth.ts): there below the spirals, and where Roundness or Middle's light is set by hand. */
  body?: Pick<Body6, 'axes' | 'size' | 'beta' | 'nu' | 'core'>;
  /** Boxy from the side: how much of the round body's light stands in the flat-topped middle (0 to 1). */
  boxy?: number;
  /** (D3029) Its dial says one arm (not: the others have faded, past Sd). */
  lone?: boolean;
}
/** What of a design the making reads. */
export interface Design6 {
  /** The kind as a number along the row of kinds: −5 round, −2 lens-shaped, 0 to 7 spirals Sa to Sd, 10 ragged. */
  kind: number;
  /** Whether it has a bar; how many arms; its radius (light-years); its lot; how fleecy its arms are (0 to 1); how many stars are born (the Milky Way's kind: 1; not set: by the kind). */
  bar: boolean; arms: number; size: number; lot: number; fleece?: number; birth?: number;
  /** Which way the gas leans, and which way the old disc's rim reaches farthest (radians; by lot if not given). */
  leans?: readonly [number, number];
  shape?: Shape6;
  /** The lot of its photographs' print, if it is not the galaxy's. */
  print?: number;
}

export interface Make6 {
  lot: number; unit: number;
  /** The disc's scale of length; the bar's half length and angle, whether there is one. */
  scale: number; bar: { on: boolean; half: number; angle: number };
  /** The arms by rule: where they begin and end, their pitch (degrees), how many; how far each sways off its spiral (a share of the radius); short pieces, spurs and bits by lot. */
  arms: { n: number; from: number; to: number; pitch: number; sway: number; fleece: number; spurs: number; pieces: number; bits: number; bitR: readonly [number, number]; bitLength: readonly [number, number]; bitPitch: readonly [number, number]; bitWide: number; pieceOpen: number; /** (D3022) How much gas the short pieces, spurs and bits beside the arms carry, for the Milky Way's 1. */ beside: number };
  /** The gas before any flow. */
  gas: {
    wander: number; armFrom: number; armRise: number; strongFrom: number; strongRise: number; vary: number; patch: number; gap: number;
    laneOff: number; laneIn: number; laneShare: number; laneFall: number; lop: number; lopAt: number; rimRag: number; lumps: number; cloud: number; reach: number;
    floor: number; bay: number; gain: number; atSun: number; swirl: number; swirls: number; swirlPitch: readonly [number, number]; swirlWide: readonly [number, number];
    ring: number; ringR: number; ringW: number; /** Great shells blown into the gas by the young: how strongly. */ shells: number; /** (D3022) How much of the gas a burst in the middle has drawn together there. */ blaze?: number; /** (D3024) How far the burst has taken hold of all the galaxy (`takenIn`). */ taken?: number; heart: number; heartPitch: number; heartR: number;
    barGas: number; barWide: number; barPull: number; barSweep: number; barClear: number; barClearW: number; barLane: number; barLaneW: number; barBow: number; barReach: number; barTurn: number; bayThreads: number; bayGas: number; bayWide: number;
    laneC: readonly [number, number]; laneW: readonly [number, number]; stir: number; stirArm: number; stirWander: number;
    /** Where the gas's disc has its middle; from where on the inner disc's gas is no longer all cold, over what distance. */
    at: readonly [number, number]; inner: readonly [number, number];
    /** Where the gas ends, over what distance it thins out before; and once more, for its ragged rim. */
    rim: readonly [number, number]; edge: readonly [number, number];
  };
  /** Where stars may be born: outer edge, its fade, inner edge, its width, how ragged that is; the clusters. (`most`: how rich the richest complex is, `grow`: how a complex's width grows with its number, a power. The study's pictures had 0, and a `most` of 120: D3013. `strays`: how many young stars strayed from their groups, for one of the middle-aged stars' light, the Milky Way's 1: D3017.) */
  births: {
    out: number; fade: number; from: number; fromW: number; rag: number;
    clusters: number; power: number; uneven: number; hold: number; pattern: number; own: number; cross: number; shear: number; /** (D3030) With a bar longer than usual: its half length, and how firmly what is born at its ends goes round with it (0 to 1). */ bound?: readonly [number, number];
    complexes: number; most: number; rich: number; grow: number; size: number; sub: number; lightOut: readonly [number, number]; light: number; burst: number; burstL: number; strays: number; /** (D3024) How much brighter a ring is than what is born in the galaxy today says (`ringOf`). */ ringLit?: number; /** (D3022) How many stars are born away from every arm, for the most on one; how much gas on an arm gives half of that. */ apart: readonly [number, number]; /** How much of what is older than some twenty million years was never born; the heaviest cluster (1: 64 Suns). */ quiet: number; heavy: number;
    /** (D3024, small galaxies) How far its births lie in a few very unequal regions (galaxy6-regions.ts). */ regions?: number;
    /** (D3034, studio galaxies) From this age on (million years) stars have mixed so far that no stretch of their births stands out by much (`mixedIn`). */ mixed?: number;
    /** (D3024) How deep a burst in the middle stands (units); how much deeper than usual the clusters lie. */ high?: number; deeper?: number;
    /** (Studio galaxies) The shares born in the middle, scattered, on the arms; how far the middle's reach; the scattered ones' long way and how wide they lie for it, how far. */
    born: readonly [number, number, number]; core: number; axis: readonly [number, number]; far: number;
  };
  /** How the two kinds of gas are carried. */
  flow: FlowLaw; bend: number; warm: { share: number; inner: number; outer: number; zL: number; least: number; cell: number; blur: number; soft: number; coldAt: readonly [number, number] };
  /** The sheet the gas lies in: how far it heaves, how deep each kind of gas is, how much more at the rim; the clouds. */
  sheet: { heave: number; cold: number; warm: number; flare: number; vary: number; warp: number; wave: readonly [number, number, number]; cloud: number; soft: number; wing: readonly [number, number]; tall: number; power: number; over: number; /** (D3025) How far it rises and sinks from place to place, seen from the side, for a spiral's 1 (not given: 1). */ rise?: number; /** (D3025) How far its patches are torn, seen nearly edge on, 0 to 1 (none: not given). */ sway?: number };
  /** What the gas dims, and where it is gone; how much of it the glow clears. */
  dust: { kappa: number; grade: number; out: number; fade: number; core: number; coreR: number; hole: number; holeAge: number; holeR: number; clear: number };
  /** The glow about the newborn (`steep`: how strongly a cluster lights its gas, a power of its mass: the study's pictures had 1; 0.16 is hydrogen's law; half way chosen by eye, D3013). */
  glow: { age: number; least: number; steep: number; reach: number; hollow: number; core: number; cap: number; ball: number; ballH: number; rag: number; ragL: number; warp: number; /** (D3022) How much of that wandering: where it is as large as the glows, a glow is pulled out into a stroke. */ leak: number; ref: number; gain: number };
  /** The smooth lights (Suns a square parsec). (`barSoft`: how far the bar reaches along, how clear its end is, how softly it falls across; `taper`: how much narrower it is at its end; `turn`: how far its ends lean over into the arms; `dip`: how few stars are left beside it, `dipQ`: how round that oval is, how uneven its rim, how much of it holds for the stars of middle age; `younger`: how much younger than all old its old stars are, 0 to 1.) */
  light: {
    sun: number; length: number; breakAt: number; out: number; arm: number; rag: number; ragAt: number; armOut: readonly [number, number]; dip: number; dipR: number; dipQ: readonly [number, number, number]; depth: number; younger: number; barLong: number; taper: number; turn: number;
    bar: number; barW: number; barSoft: readonly [number, number, number]; barH: number; box: number; boxA: number; boxB: number; boxH: number; boxWaist: number; boxAt: number; boxBar: number;
    wing: number; wingR: number; wingH: number; wingBar: number; ball: number; ballR: number; ballQ: number; ballN: number; ballBar: number; bulge: number; bulgeR: number; heart: number; heartR: number; off: readonly [number, number];
    /** How wide the middle is for its length, and its box against the one it was found with; how far out it is cut; where the old disc has its middle. */
    oval: number; boxOval: number; cut: number; at: readonly [number, number];
    /** (D3024) How deep the stars of middle age lie, if not as usual (units), and the young too faint to part. */ midDeep?: number; youngDeep?: number;
    mid: number; mottle: number; mottleIn: number; mottleOwn: number; mottleSoft: number; midArm: number; midLength: number;
  };
  /** Light thrown about by the dust near the young; how much of it, how far; the gas that throws half of what it could. */
  thrown: { share: number; far: readonly [number, number]; ref: number };
  /** Gas lifted above the layer (galaxy6-lifted.ts): as a share of the layer's dust, how high (units: it thins out by that), how unevenly from place to place. */
  lifted: { share: number; high: number; patch: number; /** (D3025) How much of it a great burst's wind drives out from the middle, in torn lanes, 0 to 1 (none: not given). */ blown?: number; /** (D3025) How far what is thrown up is one torn layer over all the disc, no tuft over each place, 0 to 1 (none: not given). */ web?: number };
  /** How its photographs are taken and printed. */
  print: Print6;
  /** (D3021) What a studio galaxy has beside a plain spiral's: its middle a body in three dimensions, a glow round it, how faint it is, how it stands from the side. All of it light, laid when a photograph is taken. */
  own?: Own6; body?: Body6;
  /** (D3023) Its rings: gas gathered round the heart, round the bar or far out (none: not there). */
  rings?: Ring6[];
  /** (D3023) What the user has painted by hand (nothing: not there): the brushes of gas and stars; Old light and the tints, which change light alone. */
  strokes?: Strokes6; older?: Strokes6; tints?: Strokes6;
  /** (Tests) The share of all clusters that is made. */
  few?: number;
  /** (D3023) Below the lens-shaped, where the user has put something in by hand: how much of its own gas and births it has for one of these (`byHand`). */
  faded?: number;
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

/** Two galaxies' numbers mixed (`f`: how much of the second); what is counted stays whole. */
function mixed<T>(a: T, b: T, f: number): T {
  if (typeof a === 'number') { const v = a + ((b as number) - a) * f; return (Number.isInteger(a) && Number.isInteger(b) && Math.max(Math.abs(a), Math.abs(b as number)) > 11 ? Math.round(v) : v) as T; }
  if (Array.isArray(a)) return a.map((v, i) => mixed(v, (b as unknown[])[i], f)) as T;
  if (a && typeof a === 'object') return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, mixed(v, (b as Record<string, unknown>)[k], f)])) as T;
  return a;
}
/**
 * The numbers of a galaxy. Lens-shaped ones (up to -1), spirals (1 to 7) and ragged ones (10) each have their own laws;
 * between them the ones pass into the others, so that the dial of the kind never jumps (D3020).
 */
export function settings6(d: Design6): Make6 {
  const lens = 1 - smooth((d.kind + 1) / 2), ragged = smooth((d.kind - 7) / 3), spiral = kindOf6(d, lens >= 1 ? 'lens' : ragged >= 1 ? 'ragged' : 'spiral');
  const s = lens > 0 && lens < 1 ? mixed(spiral, kindOf6(d, 'lens'), lens) : ragged > 0 && ragged < 1 ? mixed(spiral, kindOf6(d, 'ragged'), ragged) : spiral;
  // (D3022: and its old stars lie thinner)
  const faint = 1 - 0.92 * small6(s.unit); if (faint < 1) for (const k of ['sun', 'mid', 'bar'] as const) s.light[k] *= faint;
  if (d.shape) shapedBy(s, d.shape, d.kind, d.birth ?? birthOf(d.kind)); return s;
}
/** (D3021) How much of a middle's light is that of a body in three dimensions: all of it below the spirals (it comes in between Sa and S0), and where its light is made to fall off otherwise than a spiral's. */
export const bodied = (kind: number, peaked: number): number => 1 - smooth((kind + 1) / 2) * (1 - turnedBy(peaked));
const turnedBy = (peaked: number): number => smooth(Math.abs(Math.log(peaked)) / Math.log(3));
function kindOf6(d: Design6, laws: 'lens' | 'spiral' | 'ragged'): Make6 {
  const t = d.kind, u = (d.size * KPC_A_LY) / RADIUS, f = d.fleece ?? 0, bar = d.bar, ragged = laws === 'ragged', old = laws === 'lens', churned = bar && !old && !ragged;          // (`churned`: a bar stirs the gas about it, and that goes round with it, hardly wound: threads as torn there as in the arms, D3019)
  const m = middleOf(t) / middleOf(3.25), b = d.birth ?? birthOf(t), mid = clamp(b ** 0.6, 0.1, 1.6), w = d.shape?.winding ?? Math.max(4, 1 + 4 * t), q = Math.min(1 / u, 2.2), from = d.shape ? (bar ? 1.11 * d.shape.half : d.shape.from) : bar ? 5 : 0.4 + 2.76 * Math.sqrt(m);
  // (D3025: galaxies much larger than most turn the more slowly, the larger they are: what was born has hardly left its place. As far from it as in others, each cloud of stars was drawn out to a line)
  const slow = Math.min((1.42 / u) ** 1.4, 1);
  const s: Make6 = {
    lot: d.lot, unit: u, scale: 3.3, bar: { on: bar, half: bar ? 4.5 : 0.8 * from, angle: Math.PI - (27 * Math.PI) / 180 },
    arms: { n: old || ragged ? 0 : d.arms, from, to: 19, pitch: 0.8 * w, sway: 0.045, fleece: f, spurs: old || ragged ? 0 : Math.round(16 * clamp((0.85 - f) / 0.35, 0, 1)), pieces: Math.trunc(14 + 20 * f), bits: Math.trunc(46 + 230 * f), bitR: [Math.min(5, from), 17], bitLength: [1, 4.5 - 1.2 * f], bitPitch: [0.5 * w, 0.19 * w], bitWide: 1, pieceOpen: d.shape ? w / 14 : 1, beside: 1 },
    gas: {
      wander: 0.16, armFrom: 3.7, armRise: 1, strongFrom: 3.4, strongRise: 1, vary: 0.6, patch: 0.9, gap: 0.3, laneOff: 0.35, laneIn: 0.15, laneShare: 0.35, laneFall: 1.1, lop: 0.12, lopAt: d.leans?.[0] ?? 2 * Math.PI * uni(0, 0, 0, d.lot * 1000 + 90), rimRag: 0.1, lumps: 0.25, cloud: 0.25, reach: 2.5,
      floor: 0.75 + 0.1 * f, bay: 0.88, gain: 5 * (1 + 0.4 * f), atSun: 8 * b ** 0.3, swirl: 6 + 8 * f, swirls: 40, swirlPitch: [8, 1.8], swirlWide: [0.14, 0.34], ring: 0, ringR: 0.38, ringW: 0.1, shells: 0, heart: 0.3, heartPitch: 14, heartR: 2.6,
      barGas: 30, barWide: 0.13, barPull: 0.6, barSweep: 0.35, barClear: 0.95, barClearW: 0.3, barLane: 0.2, barLaneW: 0.26, barBow: 0.13, barReach: 1.5, barTurn: 24, bayThreads: 34, bayGas: 14 * Math.min(b ** 0.3, 1), bayWide: 0.036,
      laneC: [0.92, 0.65], laneW: [0.32, 0.3], stir: 0.6, stirArm: 0.6, stirWander: 0.35, at: [0, 0], inner: [3.5, 2.5], rim: [18.5, 7], edge: [1.3 * 0.82 * RADIUS, 0.45 * 0.82 * RADIUS],
    },
    births: {
      out: 20, fade: 8, from: 3.5, fromW: 2.5, rag: 0.5, clusters: Math.trunc(Math.min(1.4e6 * u * u * b, 2.6e6)), power: 1.15, uneven: 2 * (1 - 0.55 * f), hold: 1.5, pattern: 0.0035 * slow, own: 0.007 / u, cross: 0.014 * slow, shear: 20,
      complexes: 0.8 * (1 - 0.45 * f), most: Math.max(4800 * Math.min(1, Math.sqrt(u * u * b)), 480), rich: 1, grow: 1 / 3, size: 0.07 / u, sub: 0.013 / u, lightOut: [19.5, 8], light: 2.2, burst: 0.4, burstL: 1.3, strays: b / mid, apart: [0.15, 0.3], quiet: 0, heavy: 300, born: [0, 0, 1], core: 1, axis: [0, 1], far: 7,
    },
    flow: { max: 1.6, ratio: 1.45, cells: 2.5, amp: 0.42, slope: 0, most: 0.9, wand: 1.3, swirl: 0.8, width: 0.02, z: 1, zL: 0.5, life: 10, lifePow: 1, strain: 5, wind: churned ? 2.5 : 3, windFrom: churned ? 3.2 : 1, windIn: churned ? 0.2 : 0, unlike: churned ? 0 : 0.8, inner: churned ? 0.25 : 0.6, innerL: 0.1, innerR: [4, 4], laneAt: 0.25, lane2: 1.3, lane2At: 0.15, clump: 0.1, clumpL: 0.13 },
    bend: 0.06, warm: { share: 0.15, inner: churned ? 0.15 : 0.4, outer: 0.2, zL: 0.2, least: 0.12, cell: 0.02, blur: 0.025, soft: 0.03, coldAt: [0.7, 1.4] },
    // (a small galaxy's gas is deeper for its size, not steeper)
    sheet: { heave: 0.03 * Math.min(q, 1.2), cold: 0.018 * Math.min(q, 1.2), warm: 0.045 * Math.min(q, 1.8), flare: 0.8, vary: 0.3, warp: 0.35, wave: [0.5, 0.12, 0.04], cloud: 1.3, soft: 0.7, wing: [0.3, 0.02], tall: 2 * Math.min(q / 1.2, 1.3), power: 0.6, over: 0.3 },
    dust: { kappa: HIDES, grade: 0.035, out: 19, fade: 5, core: 0.9, coreR: 0.35, hole: 0.15, holeAge: 30, holeR: 0.012 / u, clear: 0.75 },
    glow: { age: 8, least: 0.4, steep: 0.45, reach: 0.006 / u, hollow: 0.8, core: 1, cap: 3, ball: 0.3, ballH: 0.016 / u, rag: 0.6, ragL: 0.14 / u, warp: 0.05 / u, leak: 1, ref: 60 * glowOf(t), gain: 0.18 * glowOf(t) },
    light: {
      sun: 14, length: 1.05, breakAt: 0.9, out: 0.45, arm: 0.7 * (1 - 0.8 * f), rag: 0.5, ragAt: d.leans?.[1] ?? 2 * Math.PI * uni(0, 0, 1, d.lot * 1000 + 90), armOut: [19, 8], dip: 0.95, dipR: 1, dipQ: [0.9, 0.2, 0.8], depth: 0.3, younger: along(t, [[-2, 0], [0, 0.35], [3.25, 1]]), barLong: 1.25, taper: 0.25, turn: -0.4, bar: 380, barW: 0.132, barSoft: [0.65, 2.6, 1.7], barH: 0.18,
      box: 150, boxA: 0.28, boxB: 0.15, boxH: 0.8, boxWaist: 0.3, boxAt: 0.24, boxBar: 2.5, wing: 60, wingR: 1.8, wingH: 1, wingBar: 0.25, ball: 3e9, ballR: 0.55, ballQ: 0.85, ballBar: 0.2,
      ballN: along(t, [[-5, 4], [-2, 3.5], [0, 3], [2, 2.5], [3.25, 2], [5, 1.4], [7, 1], [10, 1]]), bulge: m, bulgeR: 0.25, heart: 6e7, heartR: 0.08 / u, off: [0, 0], oval: 1, boxOval: 1, cut: 7.9, at: [0, 0],
      mid, mottle: 1.1 + 0.5 * f, mottleIn: 0.2, mottleOwn: 0.45, mottleSoft: 0.07, midArm: 0.8, midLength: 1.7,
    },
    thrown: { share: 0.5, far: [0.03 / u, 0.11 / u], ref: 1 },
    lifted: { share: 0.65, high: 0.16 * Math.min(q / 1.2, 1.5), patch: 1 }, print: printOf(d.print ?? d.lot),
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
  // (D3022) a small galaxy has few clusters in all, and one or two great complexes hold much of its young light, with wide gaps between
  const small = small6(u), young = 0.05 * s.births.clusters; if (small > 0) Object.assign(s.births, { most: s.births.most + (Math.max((0.1 + 0.4 * small) * young, s.births.most) - s.births.most) * small, complexes: s.births.complexes + (0.96 - s.births.complexes) * small, strays: s.births.strays * (1 - 0.7 * small), quiet: 0.95 * small, size: s.births.size * (1 - 0.7 * small), sub: s.births.sub * (1 - 0.6 * small), own: s.births.own * (1 - 0.88 * small) });
  if (small > 0) { Object.assign(s.dust, { hole: s.dust.hole * (1 + 5 * small), holeR: s.dust.holeR * (1 + 0.8 * small) }); s.glow.cap *= 1 - 0.5 * small; s.glow.ball *= 1 - 0.85 * small; s.glow.leak = 1 - 0.75 * small; }
  // (D3024) and those few regions, very unequal, hold all its ages: nothing carries the older ones round, they only drift apart; it has hardly any dust to throw light about
  const few = slight(u); if (few > 0) { const b = s.births; Object.assign(b, { regions: few, cross: b.cross * (1 - 0.92 * few), pattern: b.pattern * (1 - 0.6 * few), own: b.own * (1 + 0.6 * few), hold: b.hold * 25 ** few }); s.thrown.share *= 1 - 0.85 * few - 0.1 * small; }
  if (few > 0) { const [old, young] = thickIn(few); Object.assign(s.light, { depth: s.light.depth * old, midDeep: MID_DEEP * young, youngDeep: YOUNG_DEEP * young }); s.births.deeper = young; s.births.heavy *= 1 + few; s.glow.steep += 0.5 * few; s.glow.gain *= 1 + 1.6 * few * (1 - small);
    // (D3030) and one that turns so slowly has no settled lane: its dust lies about as deep as its young stars, in loose clouds. From the side it had a great spiral's dark, even, straight line
    const loose = laws === 'lens' ? 0 : clamp((few - 0.3) / 0.7, 0, 1); s.sheet.cold *= (1 + 2 * few) * 3.1 ** loose; s.sheet.warm *= (1 + 2 * few) * 2.07 ** loose; s.sheet.heave *= 11.7 ** loose; }
  // (its great holes are its shells: galaxy6-foundation.ts)
  if (few > 0) Object.assign(s.dust, { hole: s.dust.hole * (1 - 0.65 * few), holeR: s.dust.holeR * (1 - 0.35 * small * few) });
  if (ragged) {       // no arms, little turning to draw things out, the bar off its middle, births in clumps anywhere, little dust (few metals)
    Object.assign(s.arms, { bits: 44, bitR: [0.5, 13], bitLength: [1.5, 7], bitPitch: [5, 9], bitWide: 2.2, pieces: 0 });
    Object.assign(s.gas, { shells: 1, swirl: 0, lop: 0.35, rimRag: 0.13, bay: 0, barClear: 0, barGas: 0.6, bayThreads: 0 }); Object.assign(s.births, { from: -4, uneven: (2.1 + 0.9 * small) * (1 - 0.5 * few), out: 17 });
    s.flow.strain = 0.3; s.glow.leak = Math.min(s.glow.leak, 0.45); s.flow.innerR = [1, 1]; s.dust.kappa = 0.15 * Math.min(u, 0.4) ** 0.6 * (1 - 0.85 * small) * (1 + 0.7 * few * (1 - small)); s.lifted.share = 0.9;
    // (its dust: few metals, wide soft wisps)
    Object.assign(s.sheet, { cloud: 1.8, wing: [0.7, 0.11], power: 0.32 });
    // (its old stars: a bright body like a bar, off the middle, that melts into the sky)
    Object.assign(s.dust, { out: 14, fade: 8 });
    Object.assign(s.light, { rag: 1, sun: 3.2, length: 0.76, mid: 0.5 * s.light.mid, bar: bar ? 120 : 0, barW: 0.3, barSoft: [0.6, 1.5, 1.3], turn: 0, dip: 0, dipQ: [1, 0, 1], off: [1.6, -0.9], heart: 2e6 / s.light.bulge, heartR: 0.012 / u });
    // (D3024: long and broad, half of what is seen of a small one)
    if (few > 0) { const l = s.light, much = few * (1 - small); Object.assign(l, { sun: l.sun * (1 + 1.4 * much), length: l.length * (1 + 0.25 * few), bar: l.bar * (1 + 0.15 * much), barW: l.barW * (1 + 0.35 * few), barLong: l.barLong * (1 + 0.6 * few) }); }
  }
  return s;
}

/** How deep the stars of middle age lie, and the young too faint to part (units). */
export const MID_DEEP = 0.09, YOUNG_DEEP = 0.035;
/** How wide a barred middle is for its length unless its dial says otherwise (galaxy-smooth.ts, OLD_ROUND). */
const OVAL = 1 - 3.0435 / 10;
/** Half the length of every bar that a start gave no length of its own (units). */
const USUAL_HALF = (BAR_HALF * RADIUS) / 1.2;
/** How much wider the disc of a studio galaxy is, for its map, than the Milky Way's: its size is half its width as it is seen. */
const WIDER = 1.22;
/** (D3021) How much of its disc, and with it of its gas, dust and births, a galaxy below the lens-shaped still has, for one of these (1: all; never quite nothing). */
export const discLeft = (kind: number): number => (kind < -2 ? Math.min(Math.max(kindFades(kind).disc / kindFades(-2).disc, LEAST_LEFT), 1) : 1);
const LEAST_LEFT = 1e-3;
/**
 * (D3023) A smooth galaxy's own gas and births are all but gone (`shapedBy`, below), what the user puts in by hand is not: it
 * is weighed as in a lens-shaped one, and only what the galaxy has of its own is as much less (`faded`: its gas, in the
 * foundation; its clusters' masses, in galaxy6-births.ts: they stay the same ones).
 */
export function byHand(s: Make6, kind: number): void {
  const own = discLeft(kind); if (own >= 1) return;
  s.faded = own; s.dust.kappa /= own; s.glow.gain /= own; s.births.light /= own;
}
/** How much a Sun's worth of gas a square parsec hides, but where there are few metals (`dust.kappa`). */
export const HIDES = 0.15;
/** (D3025; D3026: the Milky Way's of new maps too) Seen from the side, tufts that rise each over its own place were a hedge: gas is thrown up from so many places that it is one torn layer, and the layer's own patches are torn with it. A small galaxy's comes from few. */
export function torn(s: Make6): void { const web = 1 - small6(s.unit); if (web > 0) { s.lifted.web = web; s.sheet.sway = web; } }
/** Everything laid where the shape says. */
function shapedBy(s: Make6, h: Shape6, kind: number, birth: number): void {
  const g = s.gas, b = s.births, l = s.light;
  if (s.bar.on) {
    // (what lies about a bar goes by its length: the numbers were found with one of 4.5 units)
    const k = h.half / 4.5, by = (v: readonly [number, number]): readonly [number, number] => [v[0] * k, v[1] * k], thin = Math.sqrt(k);
    Object.assign(s.bar, { half: h.half, angle: h.angle });
    Object.assign(g, { armFrom: g.armFrom * k, armRise: g.armRise * k, strongFrom: g.strongFrom * k, strongRise: g.strongRise * k, heartR: g.heartR * k, barWide: g.barWide * thin, barSweep: g.barSweep * thin, barLaneW: g.barLaneW * thin, barTurn: clamp(1.7 * h.winding, 8, 55), inner: by(g.inner) });
    Object.assign(b, { from: b.from * k, fromW: b.fromW * k }); s.flow.innerR = by(s.flow.innerR); s.flow.windFrom *= k; s.flow.wind *= Math.max(k, 0.6);
    // (D3025: one longer than usual reaches where the shades between the arms lie, and has swept them up: hardly any gas is left beside it)
    const long = smooth((h.half / USUAL_HALF - 1) / 1.7); g.swirl *= 1 - long; g.bayGas *= 1 - 0.7 * long;
    // (its arms begin where the stars go round as fast as it does: what was born on them is still there, and no pale fan of it fills the bays, cut off where births end)
    b.pattern *= 1 - 0.88 * long; b.cross *= 1 - 0.88 * long; if (long > 0) b.bound = [h.half, long];
    // (and its middle is no larger for it: a slim bar, dark bays)
    if (long > 0) Object.assign(l, { barW: l.barW * (1 - 0.2 * long), boxA: l.boxA * (1 - 0.4 * long), boxB: l.boxB * (1 - 0.35 * long) });
  } else s.bar.angle = h.angle;
  // the middle: the more light, the larger and the brighter; drawn out along the bar's line; the more peaked, the more of its light in the round body, whose law is Sérsic's
  const wide = h.middle ** 0.3, turned = turnedBy(h.peaked), on = s.bar.on, B = l.barLong * s.bar.half, part = (v: number): number => (on ? v : 1);
  const boxed = (on ? l.boxA * l.boxB * B * B : (1.6 * l.bulgeR) ** 2) * l.box * part(l.boxBar), winged = l.wing * part(l.wingBar) * l.wingR ** 2, round = (l.ball / 1e6) * part(l.ballBar), more = 1 + (turned * 2 * Math.PI * (boxed + winged)) / round;
  Object.assign(l, { bulge: h.middle ** 0.4, boxA: l.boxA * wide, boxB: l.boxB * wide, bulgeR: l.bulgeR * wide, wingR: l.wingR * wide, ballR: l.ballR * wide * (1 + 0.5 * turned), ball: l.ball * more * wide ** 2, box: l.box * (1 - turned), wing: l.wing * (1 - turned), ballN: clamp(l.ballN * (1 - turned) + h.sersic * turned, 0.4, 10), dip: l.dip * (0.55 + 0.45 * Math.min(h.middle ** 0.4, 1)), oval: h.oval, boxOval: on ? h.oval / OVAL : h.oval, cut: 7.9 * Math.max(wide, 1) * (1 + 0.5 * turned), off: [0, 0], at: h.old });
  // the disc reaches as far as the shape says a galaxy of this size does (the Milky Way's own is a little smaller than its map)
  s.scale *= WIDER; Object.assign(g, { rim: [19.6, 5], edge: [20.5, 5.5], floor: g.floor * 0.75, gain: g.gain * 1.4 }); Object.assign(b, { fade: 6, lightOut: [19.8, 5], mixed: 35 }); Object.assign(l, { breakAt: l.breakAt * 1.12, armOut: [19.8, 5] }); Object.assign(s.dust, { out: 19.8, fade: 4 });
  // (D3022) tidy arms are plain to see: little gas, few births and little blue light between them; the more pieces, the less so
  const tidy = s.arms.n > 0 ? (1 - s.arms.fleece) ** 1.5 : 0;
  if (tidy > 0) {
    // (many arms lie close together, and a bar sweeps the bays beside it: there it takes more; two arms by themselves stand out as it is)
    const more = tidy * Math.max(smooth((s.arms.n - 1.5) / 2.5), s.bar.on ? 0.8 : 0.3);
    s.arms.beside = 1 - 0.75 * more; g.floor *= 1 - 0.75 * more; b.apart = [0.15 - 0.13 * more, 0.3 + 0.9 * more]; b.strays *= 1 - 0.6 * more;
    l.midArm *= 1 + 3 * more; l.mottleOwn *= 1 + 0.7 * more; l.arm *= 1 + 0.8 * more; l.mid *= 1 - 0.3 * more;
  }
  // (D3029) one arm alone: what a second would hold is not there. As many births as for two went to the short pieces all round, and one arm looked like more
  if (h.lone && tidy > 0) { s.arms.beside *= 1 - 0.6 * tidy; g.floor *= 1 - 0.5 * tidy; g.atSun *= 1 - 0.35 * tidy; b.clusters = Math.trunc(b.clusters * (1 - 0.35 * tidy)); b.apart = [b.apart[0] * (1 - 0.5 * tidy), b.apart[1]]; b.strays *= 1 - 0.5 * tidy; }
  // where stars are born, and which way the disc lies
  Object.assign(b, { born: h.born, core: h.burst, axis: h.axis, far: 7.5 }); g.at = h.young;
  // (D3022) a burst in the middle has drawn the gas together there: great clusters, half of them behind torn lanes that cross it; the disc about it is quiet, smooth and older
  const blaze = smooth((h.born[0] - 0.3) / 0.5);
  // (D3024: `hard`: how much of a burst it is: where few are born, a galaxy's light is that of its old stars. In the tiniest, where they are born all over, those of every age are still there)
  const taken = blaze * takenIn(s.unit), hard = taken * smooth(birth / 2.4), aged = h.body ? 1 : 1 + 8 * strewn(s.unit, hard); b.quiet *= 1 - 0.7 * strewn(s.unit, blaze); for (const k of ['sun', 'mid', 'bar'] as const) l[k] *= aged;
  if (blaze > 0) {
    Object.assign(b, { quiet: Math.max(b.quiet, 0.7 * blaze), heavy: clamp(0.03 * b.clusters, b.heavy, b.heavy * (1 + 11 * blaze)) }); g.blaze = blaze; if (taken > 0) g.taken = taken;
    Object.assign(l, { mottleOwn: l.mottleOwn * (1 - 0.6 * blaze), mottle: l.mottle * (1 - 0.6 * blaze), arm: l.arm * (1 - 0.5 * blaze), midArm: l.midArm * (1 - 0.6 * blaze) });
    // (D3024: all of the disc burst out before, some hundred million years ago: its light is those stars', blue-white, and little of it old. The burst's clusters stand as deep as it is wide, and its dust, blown through, in torn lanes)
    const large = hard * (1 - small6(s.unit)), tiny = 1 - 0.65 * (hard - large);
    Object.assign(l, { sun: l.sun * (1 - 0.6 * hard - 0.15 * large), bar: l.bar * (1 - 0.6 * hard), mid: l.mid * (1 + 4 * hard + large), length: l.length * (1 - 0.42 * large), depth: l.depth * (1 + large), midDeep: (l.midDeep ?? MID_DEEP) * (1 + 2 * large) }); l.mottleSoft += 0.8 * large * ((l.midDeep ?? MID_DEEP) - MID_DEEP);          // (patches finer than their layer is deep stood in it as upright streaks, a curtain, from aslant)
    b.high = (0.15 + 0.07 * large) * h.burst * taken; l.youngDeep = Math.max(l.youngDeep ?? YOUNG_DEEP, 0.6 * b.high); b.strays *= 1 - 0.75 * large; if (large > 0) b.ringLit = 1 + 2 * large; s.flow.amp *= 1 - 0.45 * slight(s.unit) * blaze;          // (a small galaxy's shells hold together, loops of gas)
    // (the smallest has hardly an old star to show beside its burst)
    for (const k of ['box', 'wing', 'ball', 'heart'] as const) l[k] *= tiny;
    Object.assign(s.lifted, { share: s.lifted.share * (1 + 0.1 * large), high: s.lifted.high * (1 + 1.2 * large), ...(large > 0 ? { blown: large } : {}) }); s.glow.gain *= 1 - 0.5 * large;
  }
  // (D3021) the body: as much light as the middle has otherwise, which is so much less; below the lens-shaped the disc goes, and with it gas, dust and births
  if (h.body) {
    const f = bodied(kind, h.peaked) * (1 - PEANUT_SHARE * (h.boxy ?? 0)), all = l.bulge * (2 * Math.PI * ((on ? l.boxA * l.boxB * B * B : (1.6 * l.bulgeR) ** 2) * l.box * part(l.boxBar) + l.wing * part(l.wingBar) * l.wingR ** 2) + (l.ball / 1e6) * part(l.ballBar)), far = RADIUS / h.body.size;
    // (D3026: without a bar it lies as its own stars do, the same way in all, as in the look before: by lot, a galaxy made flatter could stand on end, or look the rounder for it)
    if (f > 0) { s.body = { ...h.body, light: f * all, way: on ? h.angle : 0, ends: [1.3 * far, 3.2 * far] }; for (const k of ['box', 'wing', 'ball'] as const) l[k] *= 1 - f; l.heart *= smooth((kind + 1) / 2); }
  }
  // (D3025) a lens-shaped one's gas: nothing stirs it, its lane is as straight as a ruler, its ring so far out that little of the disc's own light lies before it (which filled the lane, a pale grey); what stands out of it is low, fine and torn, NGC 5866's (hardly any, the lane was a ribbon). A round smooth one has no lane.
  const lens = smooth((kind + 4) / 1.5) * (1 - smooth((kind + 1) / 2));
  if (lens > 0) { s.sheet.rise = 1 - 0.75 * lens; s.gas.ringR += 2 * lens; Object.assign(s.lifted, { share: s.lifted.share + 0.37 * lens, high: s.lifted.high * (1 - 0.45 * lens) }); }
  torn(s);
  if (kind < -2) {
    const out = discLeft(kind), gas = Math.min(Math.max(kindFades(kind).dust / kindFades(-2).dust, LEAST_LEFT), 1);          // (the making measures itself by what little there is)
    for (const k of ['sun', 'mid', 'bar', 'dip'] as const) l[k] *= out; s.dust.kappa *= gas; b.clusters = Math.max(Math.trunc(b.clusters * out * out), 200); b.strays *= out; b.light *= out; s.glow.gain *= out;
  }
}
