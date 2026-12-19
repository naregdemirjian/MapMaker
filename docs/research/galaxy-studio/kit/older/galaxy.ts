// The judging kit's preview of decision 1 (D907; the plan, sections 5 and 10): an older galaxy (today's custom galaxies
// and the Milky Way, drawn with look 1) drawn as look 4 would draw it, on its own shape: its arms, bar, middle and disc
// as kept, look 4's star clouds strung along its own arms, the dust they place, colours from star ages and the
// Hubble-like camera. Only the kit's bundle sees this module: shoot.mjs puts it between galaxy-volume.ts and the app's
// galaxy.ts. Nothing in the app changes, and a galaxy not marked `older4` goes straight through to the app's own code.
import * as app from '../../../../../src/space/galaxy.ts';
import type { GalaxyLook } from '../../../../../src/space/galaxy-design.ts';
import type { StudioModel } from '../../../../../src/space/galaxy-shape.ts';

export * from '../../../../../src/space/galaxy.ts';

/** Whether a galaxy is an older one to draw as look 4 (marked by the kit's job; a studio galaxy never is). */
export const isOlder4 = (g: object): boolean => (g as { older4?: unknown }).older4 === true && !app.studioDesign(g as app.GalaxySettings);

/** Look 4 for a marked older galaxy; the app's look for every other. */
export const galaxyLookOf = (g: app.GalaxySettings): GalaxyLook => (isOlder4(g) ? 4 : app.galaxyLookOf(g));

/**
 * A marked older galaxy's own model, as look 4's clouds and dust read it: its painted arms (the Milky Way's far side)
 * among its arms, in the order the 3D draws them, so that they carry clouds too; and the seed of the 3D's push, which
 * places each cloud where the 3D draws its arm (`ride.noise`, as a studio galaxy's: its clouds' seed less 11). Every
 * other galaxy's model is the app's.
 */
export function galaxyModel(g: app.GalaxySettings): app.GalaxyModel {
  const m = app.galaxyModel(g);
  if (!isOlder4(g)) return m;
  const { paintArms, ...rest } = m;
  const ride: StudioModel['ride'] = { size: m.radiusLy, winding: g.pitch, base: 0, rA: 0, arms: [], disc: '', middle: '', bar: null, noise: app.noiseSeedOf(g) - 11 };
  const model: StudioModel = { ...rest, arms: [...m.arms, ...(paintArms ?? [])], ride };
  return model;
}
