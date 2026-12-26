// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2, B): the flows that carry the gas. Gas is laid
// smooth; every parcel of it is carried a short way by random flows of every size, the largest first, and where flows
// meet it piles up in lines. A flow lives as long as it is large; meanwhile the disc's turning winds it: large swirls lie
// in long lanes, small ones hardly wound. This file works out each size's strength, winding, lie and place; the graphics
// card carries the parcels (galaxy6-glsl.ts). From the study's kit (flow7.flows), whose names the numbers keep.
import { turningOf, uni } from './galaxy6-lots.ts';

/** The disc's turning: its speed (units a million years), the soft middle (units), its sense. */
export const V0 = 0.225, RC = 0.5, SPIN = -1;
/** The spread of the noise's slope's slope: a strength of 1 then means "squeezed by one" (the kit's `lap`, measured there once). */
const LAP = 18.018583722249307;

const smooth = (x: number): number => { const t = Math.min(Math.max(x, 0), 1); return t * t * (3 - 2 * t); };

/** How a kind of gas is carried (lengths in units of the plan, ages in million years). */
export interface FlowLaw {
  /** The largest size, each next one's share of it, the least in cells. */
  max: number; ratio: number; cells: number;
  /** The squeeze of a size of 0.1, how it grows with size (a power), the most. */
  amp: number; slope: number; most: number;
  /** How unevenly strong each size is from place to place; how much it swirls; each strand's width (of its flow's size). */
  wand: number; swirl: number; width: number;
  /** How the pattern changes with height, and the least size for it. */
  z: number; zL: number;
  /** A size's life: at size 0.1, and its power; the most it is wound; over what distance outward, from where on, the turning comes to wind, and how much of that it does further in (inside a bar the gas goes round with it: hardly any winding). */
  life: number; lifePow: number; strain: number; wind: number; windFrom: number; windIn: number;
  /** How unlike the sizes are wound (0: all by the one law; else some of them by so much less): lines of every size at one slant stand side by side like the teeth of a comb (D3020). */
  unlike: number;
  /** Weaker middle sizes in the old inner disc: how much, from what size, where (radius, width). */
  inner: number; innerL: number; innerR: readonly [number, number];
  /** The arms' pull comes after the sizes down to this one; once more (how strongly) after those down to that. */
  laneAt: number; lane2: number; lane2At: number;
  /** Clouds along the lines, as beads on a string: how strong, how long. */
  clump: number; clumpL: number;
  /** (D3023) Where a small ring lies, the great flows leave it whole: how far out that goes, over what distance it ends, the size of flow that is half as strong there. */
  calm?: readonly [number, number, number];
}

/** The diffuse half of the gas: only the larger flows move it, further, and each strand is as wide as its flow (the kit's `WARM`). */
export const warmLaw = (l: FlowLaw, zL: number): FlowLaw => ({ ...l, amp: 0.58, slope: 0, most: 0.65, width: 0.06, swirl: 0.4, laneAt: 0.4, wind: 2.4, strain: 3.5, inner: Math.min(0.8, l.inner + 0.2), innerL: -1, zL });

/** Radii at which a size's winding and strength are kept: every TABLE_STEP units. */
export const TABLE_N = 1600, TABLE_STEP = 0.02;

/** The sizes of flow, ready for the card. */
export interface Flows {
  /** Each size (units), how fast its pattern changes with height, its turning in space (by rows), its place in the noise. */
  L: number[]; zsc: number[]; rot: Float64Array[]; off: Array<[number, number, number]>;
  /** By size, by radius: how far it is wound back (radians), its strain, its strength, nothing. */
  table: Float32Array;
  /** After how many sizes the arms' pull comes, and comes again. */
  lane: number; lane2: number;
}

/**
 * The sizes of a law on cells of this size. The same size is always the same flow, whatever the cells: a finer picture
 * only adds smaller ones after it. `age` (with its own `group`): the gas of that long ago, in which every flow whose
 * life is shorter than that was another one. `least`: no smaller size than this.
 */
export function flowsOf(l: FlowLaw, cell: number, lot: number, age = 0, group = 0, least = 0): Flows {
  const L: number[] = [];
  for (let x = l.max; x >= Math.max(l.cells * cell, least); x /= l.ratio) L.push(x);
  const n = L.length, table = new Float32Array(n * TABLE_N * 4), rot: Float64Array[] = [], off: Array<[number, number, number]> = [];
  L.forEach((x, o) => {
    const life = l.life * (x / 0.1) ** l.lifePow, own = life < age ? group + 1 : 0;
    rot.push(turningOf(o, own, lot * 1000 + 605));
    off.push([0, 1, 2].map((k) => uni(o, own, k, lot * 1000 + 606) * 1000) as [number, number, number]);
    const less = 1 - l.unlike * (((o + 1) * 0.6180339887) % 1), amp = Math.min(l.amp * (x / 0.1) ** l.slope, l.most) / LAP, weak = l.inner * smooth((x - l.innerL) / 0.1) * (1 - smooth((x - 0.6) / 0.7));
    let wound = 0;
    for (let i = 0; i < TABLE_N; i++) {
      const r = (i + 0.5) * TABLE_STEP, strain = -SPIN * less * Math.min((life * V0 * r * r) / (r * r + RC * RC) ** 1.5, l.strain) * (l.windIn + (1 - l.windIn) * smooth((r - l.windFrom) / l.wind)), at = (o * TABLE_N + i) * 4;
      wound += (strain / r) * TABLE_STEP;
      table[at] = wound; table[at + 1] = strain; table[at + 2] = amp * (1 - weak * (1 - smooth((r - l.innerR[0]) / l.innerR[1])));
      if (l.calm) { const v = (x / l.calm[2]) ** 2; table[at + 2] *= 1 - (1 - smooth((r - l.calm[0]) / l.calm[1])) * (v / (1 + v)); }
    }
  });
  return { L, zsc: L.map((x) => l.z / Math.max(x, l.zL)), rot, off, table, lane: L.filter((x) => x >= l.laneAt).length, lane2: L.filter((x) => x >= l.lane2At).length };
}
