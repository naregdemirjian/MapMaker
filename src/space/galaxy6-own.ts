// Look 6 of the galaxies (D3021): what a studio galaxy has beside what a plain spiral has: its middle a body in three
// dimensions, the glow round it, how faint it is, its star clusters and little galaxies, how it stands from the side. All of
// it is light, or how the made gas and stars are seen: it is laid when a photograph is taken, so that its dials need no new
// making. A galaxy that has none of it is photographed by the programs before, to the last bit.
import { AROUND_DEFAULTS, faintGains, HALO_CORE, HALO_FLAT, oldHaloLight, wideHalo } from './galaxy-around.ts';
import type { StudioModel } from './galaxy-shape.ts';
import type { Body6 } from './galaxy6-body.ts';
import { type Make6, RADIUS } from './galaxy6-settings.ts';

export interface Own6 {
  /** The middle, or the whole of a round galaxy; the glow round it. */
  body: Body6 | null; glow: Body6 | null;
  /** How much of its usual light the disc has (stars, gas and births), and the middle with the glow (galaxy-around.ts, `faintGains`). */
  dim: readonly [number, number];
}
export const PLAIN_OWN: Own6 = { body: null, glow: null, dim: [1, 1] };

/** The glow round it (galaxy-around.ts, `haloNumbers`): its light by the two dials, its core and reach the app's; so much light for one of the app's (the disc's own there is about 1 at its heart). */
const GLOW = 200;
/** (The glow every galaxy always had is not told from its disc; it is laid for itself as its dials go past that.) */
function glowOf(m: StudioModel): Body6 | null {
  const a = m.around; if (!a || !wideHalo(a) || a.halo <= 0) return null;
  const more = 1 - Math.exp(-(Math.max(a.halo - AROUND_DEFAULTS.halo, 0) / 0.25 + Math.max(Math.log(a.haloSize / AROUND_DEFAULTS.haloSize), 0) / 0.12)), reach = Math.max(1, a.haloSize) * RADIUS;
  const light = GLOW * oldHaloLight(RADIUS) * a.halo * (Math.max(1, a.haloSize) / AROUND_DEFAULTS.haloSize) ** 2 * more; if (light < 1e-3) return null;
  return { light, axes: [1, 1, HALO_FLAT], way: 0, size: HALO_CORE * reach, beta: 0, nu: null, core: 0, ends: [0.5 / HALO_CORE, 1.5 / HALO_CORE] };
}
/** What of it a studio galaxy has (none: undefined). */
export function ownOf(m: StudioModel, s: Make6): Own6 | undefined {
  const own: Own6 = { ...(s.own ?? PLAIN_OWN), glow: glowOf(m) }, a = m.around;
  if (a && a.faint !== AROUND_DEFAULTS.faint) { const g = faintGains(a.faint, m.smooth ? m.smooth.disc : 1); own.dim = [g.disc, g.middle]; }
  return own.body || own.glow || own.dim[0] !== 1 || own.dim[1] !== 1 ? own : undefined;
}
