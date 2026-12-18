// Galaxy maps (Stage 11, D116): the Milky Way, or a galaxy of one's own, seen whole. Spiral arms, a
// bar and a bulge are drawn as a glow of many faint points; star systems along the arms are held by
// countries and factions and joined by lanes as on star maps (D111, D112), and the Milky Way's best
// known places are where they are seen from the Sun.
//
// Positions are light-years on galactic axes centred on the galaxy's middle: x from the Sun's side
// toward the middle, y the way the galaxy turns at the Sun (galactic longitude 90°), z toward the
// north galactic pole. The Sun lies 26,670 light-years from the middle (GRAVITY Collaboration 2019).
// The Milky Way's arms are logarithmic spirals with the reference radii, angles and pitches of Reid
// et al. 2014 (ApJ 783, 130), scaled to that distance, carried on round the far side of the galaxy
// (where they are less well known); the long bar points 27° from the line to the Sun. Places are
// placed from their galactic longitude, latitude and distance (rounded values from the literature).
import type { GalaxyAppearance, GalaxyRender } from './galaxy-look.ts';
import type { StarCatalogue } from './catalogue.ts';
import type { Vec3 } from './space-view.ts';
import { galaxyModel as todaysModel, galaxyCatalogue as todaysCatalogue, galaxyDust, armLabels, type GalaxyDust, type GalaxyModel } from './legacy/galaxy-v1.ts';
import { designArmNames, designKnown, galaxyKeys, type GalaxyDesign } from './galaxy-design.ts';

// (Today's galaxies, D489: made by the frozen code in legacy/, used from here as before.)
export { SUN_FROM_CENTRE_LY, SYSTEM_ID_BASE, placeAt, armPoint, samplePoint, galaxyDust, armLabels, type GalaxyArm, type GalaxyModel, type GalaxyDust } from './legacy/galaxy-v1.ts';

/** A galaxy map's settings: the Milky Way, or one of the user's own; how many star systems; and for one's own its shape. */
export interface GalaxySettings {
  kind: 'milkyway' | 'invented';
  /** Where the star systems lie (and, for a galaxy of one's own, its shape). */
  seed: number;
  systems: number;
  /** A galaxy of one's own: how many arms, how tightly wound (degrees), its size (light-years) and whether it has a bar. */
  arms: number; pitch: number; radiusLy: number; bar: boolean;
  /** Its picture painted at full detail and kept, instead of the draft made while working (D193; before D434). */
  baked?: boolean;
  /** How it looks in three dimensions (D434). */
  appearance?: GalaxyAppearance;
  /** Its render (D434): the picture the map shows, flat, once made. */
  render?: GalaxyRender;
  /**
   * A galaxy of the Galaxy Studio (D901): its own record, `v` 2, with its design; the six fields above are then worked
   * out from the design (kept for older readers). None: today's galaxy, read to the bit as before.
   */
  v?: 2;
  design?: GalaxyDesign;
}
export const DEFAULT_GALAXY: GalaxySettings = { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };

/** A studio galaxy's design (D901), if this version of the app can draw it; null for today's galaxies. */
export function studioDesign(g: Pick<GalaxySettings, 'kind' | 'v' | 'design'>): GalaxyDesign | null {
  return g.kind === 'invented' && g.v === 2 && g.design && designKnown(g.design) ? g.design : null;
}

/**
 * The model of a galaxy map: the Milky Way, or one's own made from its six settings by today's shape (D116, frozen); a
 * studio galaxy's arms named by its design (D901: from its names seed and its arm pattern's number, or today's names
 * for an older galaxy brought into the studio; renames kept).
 */
export function galaxyModel(g: GalaxySettings): GalaxyModel {
  const m = todaysModel(g), d = studioDesign(g);
  if (!d) return m;
  const names = designArmNames(d, m.arms.map((a) => a.name));
  return { ...m, arms: m.arms.map((a, k) => ({ ...a, name: names[k] })) };
}

/** The places and star systems of a galaxy map (today's: a studio galaxy's are placed and named as today's until step 3b). */
export const galaxyCatalogue = (g: GalaxySettings): StarCatalogue => todaysCatalogue(g);

/** Galaxy catalogues once made (by their settings). */
const made = new Map<string, { cat: StarCatalogue; dust: GalaxyDust; arms: Array<{ name: string; at: Vec3; path: Vec3[] }>; model: GalaxyModel }>();
export function galaxyCached(g: GalaxySettings): { cat: StarCatalogue; dust: GalaxyDust; arms: Array<{ name: string; at: Vec3; path: Vec3[] }>; model: GalaxyModel } {
  // (By what they are made from: the shape's, star systems' and names' keys, D901.)
  const k = galaxyKeys(g), key = `${k.shape}|${k.systems}|${k.names}`;
  let c = made.get(key);
  if (!c) {
    const model = galaxyModel(g);
    c = { cat: galaxyCatalogue(g), dust: galaxyDust(model, 18000, g.kind === 'milkyway' ? 11 : g.seed + 11), arms: armLabels(model), model };
    made.set(key, c);
    if (made.size > 6) made.delete(made.keys().next().value!);
  }
  return c;
}
