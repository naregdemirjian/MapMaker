// Look 6 of the galaxies (D3021): what a studio galaxy has beside what a plain spiral has: its middle a body in three
// dimensions, the glow round it, how faint it is, its star clusters and little galaxies, how it stands from the side. All of
// it is light, or how the made gas and stars are seen: it is laid when a photograph is taken, so that its dials need no new
// making. A galaxy that has none of it is photographed by the programs before, to the last bit.
import { AROUND_DEFAULTS, faintGains, HALO_CORE, HALO_FLAT, oldHaloLight, wideHalo } from './galaxy-around.ts';
import type { StudioModel } from './galaxy-shape.ts';
import { SIDE_DEFAULTS, WARP_FROM, WARP_WAY, warpHeight } from './galaxy-side.ts';
import type { Around6 } from './galaxy6-around.ts';
import type { Body6 } from './galaxy6-body.ts';
import { type Make6, RADIUS } from './galaxy6-settings.ts';

export interface Own6 {
  /** The middle, or the whole of a round galaxy; the glow round it. */
  body: Body6 | null; glow: Body6 | null;
  /** How much of its usual light the disc has (stars, gas and births), and the middle with the glow (galaxy-around.ts, `faintGains`). */
  dim: readonly [number, number];
  side: Side6;
  /** Its star clusters and little galaxies (none: null). */
  around: Around6 | null;
}
/** How it stands from the side (galaxy-side.ts): how boxy the middle is, half the bar's length (0: none) and the way it lies; the thick disc's share of the old light; the flare at the edge; the bent edges (their height at the edge, where they begin, the way they rise); how much of the lifted gas shows for the usual, how much more of it is thrown up high, and how much taller that is. */
export interface Side6 { boxy: number; bar: number; way: readonly [number, number]; thick: number; flare: number; bend: readonly [number, number, number, number]; lifted: number; thrown: number; tall: number; /** (D3025) Where more than usual is thrown up: how far it is one torn layer, no longer a tuft over each place (0 to 1); how high that layer stands (units); how much of the dust is lifted at a usual place. */ web?: readonly [number, number, number] }
export const PLAIN_SIDE: Side6 = { boxy: 0, bar: 0, way: [1, 0], thick: 0.22, flare: 1, bend: [0, WARP_FROM * RADIUS, ...WARP_WAY], lifted: 1, thrown: 1, tall: 1 };
export const PLAIN_OWN: Own6 = { body: null, glow: null, dim: [1, 1], side: PLAIN_SIDE, around: null };
/** How far the bent edges reach up or down where the last stars stand. */
export const bendMost = (s: Side6): number => 1.35 * Math.abs(s.bend[0]);

/** (D3025) How high the layer of what is thrown up stands, for the galaxy's own number of its lifted gas. */
export const WEB_HIGH = 2.6;
/** The glow round it (galaxy-around.ts, `haloNumbers`): its light by the two dials, its core and reach the app's; so much light for one of the app's (the disc's own there is about 1 at its heart); past the widest real ones (some 6 radii) it grows no brighter by its size, or it would be a fog over all the picture. */
const GLOW = 360;
/** (The glow every galaxy always had is not told from its disc; it is laid for itself as its dials go past that.) */
function glowOf(m: StudioModel): Body6 | null {
  const a = m.around; if (!a || !wideHalo(a) || a.halo <= 0) return null;
  const more = 1 - Math.exp(-(Math.max(a.halo - AROUND_DEFAULTS.halo, 0) / 0.25 + Math.max(Math.log(a.haloSize / AROUND_DEFAULTS.haloSize), 0) / 0.12)), reach = Math.max(1, a.haloSize) * RADIUS;
  const light = GLOW * oldHaloLight(RADIUS) * a.halo * (Math.max(1, a.haloSize) / AROUND_DEFAULTS.haloSize) ** 2 * more * (1 + (a.haloSize / 6) ** 4) ** -0.25; if (light < 1e-3) return null;
  return { light, axes: [1, 1, HALO_FLAT], way: 0, size: HALO_CORE * reach, beta: 0, nu: null, core: 0, ends: [0.5 / HALO_CORE, 1.5 / HALO_CORE] };
}
/** The thick disc's share of look 6's old light for the dial's (its usual 0.14 is 0.22 here). */
const thickOf = (v: number): number => (v <= SIDE_DEFAULTS.thick ? (0.22 * v) / SIDE_DEFAULTS.thick : 0.22 + 0.68 * ((v - SIDE_DEFAULTS.thick) / (1 - SIDE_DEFAULTS.thick)) ** 0.65);
function sideOf6(m: StudioModel, s: Make6): Side6 {
  // (below the spirals the old disc is a thick one for a larger part, as the app has it: galaxy-content.ts, `early`)
  const t = m.smooth && m.smooth.t < 1 ? Math.min(Math.max((m.smooth.t + 2) / 3, 0), 1) : 1, more = 0.2 * (1 - t * t * (3 - 2 * t)), body = s.body?.light ?? 0, heavy = body / (body + 2 * Math.PI * s.light.sun * s.scale ** 2), d = m.side ?? (body > 0 || more > 0 ? SIDE_DEFAULTS : null); if (!d) return PLAIN_SIDE;
  // (more dust: a little more in the fringe, much more thrown up, and higher)
  const up = Math.max(d.lifted, 0) / SIDE_DEFAULTS.lifted, past = Math.min(Math.max(d.lifted - SIDE_DEFAULTS.lifted, 0) / (1 - SIDE_DEFAULTS.lifted), 1), web = Math.min(past / 0.6, 1);
  return {
    boxy: Math.min(Math.max(d.boxy, 0), 1), bar: s.bar.on ? s.bar.half : 0, way: [Math.cos(s.bar.angle), Math.sin(s.bar.angle)], thick: thickOf(Math.min(Math.max(d.thick, 0) + more, 1)), flare: Math.max(1, d.flare),
    bend: [warpHeight(d.warp, RADIUS), WARP_FROM * RADIUS, ...WARP_WAY], 
    // (a heavy middle holds its gas down, and few stars are born there to throw it up: the Sombrero's lane is crisp)
    lifted: (1 - 0.8 * heavy * heavy) * (up < 1 ? up : 1 + 0.4 * past), thrown: 1 + past, tall: 1 + 0.6 * past, ...(past > 0 ? { web: [web * web * (3 - 2 * web), WEB_HIGH * s.lifted.high, 0.26 * (0.6 + 0.4 * past) ** 2 * s.dust.kappa * Math.max(s.gas.atSun, s.gas.ring)] as const } : {}),
  };
}
/** What of it a studio galaxy has (none: undefined). */
export function ownOf(m: StudioModel, s: Make6): Own6 | undefined {
  const own: Own6 = { ...PLAIN_OWN, body: s.body ?? null, glow: glowOf(m), side: sideOf6(m, s) }, a = m.around, clusters = Math.round(a?.clusters ?? 0);
  if (clusters > 0 || m.little?.length) own.around = { clusters, reach: a?.haloSize ?? 1, lot: m.ride.noise + 11, little: m.little ?? [] };
  if (a && a.faint !== AROUND_DEFAULTS.faint) { const g = faintGains(a.faint, m.smooth ? m.smooth.disc : 1); own.dim = [g.disc ** 0.6, g.middle ** 1.15]; }          // (by eye beside Malin 1 and the Fornax dwarf: a photograph's dark end swallows a disc sooner than the app's look before did)
  return own.body || own.glow || own.dim[0] !== 1 || own.dim[1] !== 1 || own.side !== PLAIN_SIDE || own.around ? own : undefined;
}
