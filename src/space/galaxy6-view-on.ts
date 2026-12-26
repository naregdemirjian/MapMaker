// Look 6 of the galaxies in the app (D3011; docs/research/galaxy-look/PLAN.md, section 4): whether it is on, which galaxies
// it draws, and the lens they are seen through. Everything that builds a view of a galaxy asks here how far off its eye
// stands (`galaxyLens`), so that what is drawn over a galaxy always lies on it.
import { studioDesign, type GalaxySettings } from './galaxy.ts';
import { lookOf } from './galaxy-design.ts';
import { galaxyShapeKey, type GalaxyRender } from './galaxy-look.ts';
import { isNewMilkyWay } from './galaxy-milky-way.ts';
import { WHOLE, type Fine6 } from './galaxy6-make.ts';
import { FAR_OFF } from './galaxy6-photo.ts';
import { milkyWayPlan, studioPlan, type Plan6 } from './galaxy6-plan.ts';
import { SOFT, type Fine6Soft } from './galaxy6-soft.ts';
import { CAMERA_DISTANCE } from './space-view.ts';

/** The draft seen before the finished galaxy. */
export const DRAFT: Fine6 = { ground: 512, gas: 1536, warm: 768, past: 512, lights: 1536 };
/** Small galaxies for tests: made in seconds in the test browser. */
export const TINY: { draft: Fine6; whole: Fine6 } = {
  draft: { ground: 256, gas: 768, warm: 384, past: 256, lights: 384, clusters: 0.02 },
  whole: { ground: 256, gas: 1536, warm: 384, past: 256, lights: 384, clusters: 0.02 },
};

/**
 * The galaxy small pictures are taken of (galaxy6-small.ts), in sizes that keep the law of `Fine6` (D3023). Until then the gas had
 * 1024 cells and the lights 1024, which do not: of such a galaxy only the lower left three quarters were weighed, and the light its
 * thin gas glows by and the widths of its pink clouds lay a third too large, out of place: dark red veils off the arms.
 */
const SMALL: Fine6 = { ground: 512, gas: 1536, warm: 768, past: 512, lights: 1152 };
export const small6 = (): Fine6 => (on?.whole.clusters ? on.draft : SMALL);

/** How finely its galaxies are made (`soft`: the studio's as a dial moves); `quick`: tests ask for a way of making a moving view's pictures whatever this computer can (0: as on a fast card). */
export interface On6 { soft?: Fine6Soft; draft: Fine6; whole: Fine6; quick?: number }
const AS_SHIPPED: On6 = { soft: SOFT, draft: DRAFT, whole: WHOLE };
let on: On6 | null = AS_SHIPPED;
/** (Tests) 'shipped' or true: as the software has it; 'tiny': the same of small galaxies, or of others; false: off, every picture as it is without it. Which galaxies it draws is the same rule always (`draws6`). */
export type Look6On = boolean | 'tiny' | 'shipped' | Pick<On6, 'draft' | 'whole'>;
export function setLook6(v: Look6On, quick?: number): void {
  on = v ? { ...AS_SHIPPED, ...(v === 'tiny' ? TINY : typeof v === 'object' ? v : {}), ...(quick === undefined ? {} : { quick }) } : null;
}
export const look6 = (): On6 | null => on;

/** How finely this galaxy is made: the studio's have a soft picture before the draft (D3020). */
export const finesOf = (g: GalaxySettings): On6 => { const { soft, ...rest } = on!; return studioDesign(g) ? { soft, ...rest } : rest; };

/**
 * Whether look 6 draws this galaxy (the user, 26 December 2026): one made since it is in the software, by the mark it was given
 * then and keeps (a studio galaxy's number, `lookOf`, D3029; the Milky Way's new arms, D3012). One kept from before has none, and
 * keeps the look it has, for ever.
 */
export function draws6(g: GalaxySettings | null | undefined): boolean {
  if (!on || !g) return false;
  const d = studioDesign(g);
  return d ? lookOf(d) === 6 : isNewMilkyWay(g);
}
/** What a new map of the Milky Way keeps to be the one with the new arms (galaxy-milky-way.ts), once look 6 draws it (D3012). */
export const newMilkyWay = (): { layout?: 2 } => (on ? { layout: 2 } : {});
/** What its making starts from (the last few kept, D3030: some tens of ms each, and asked for by the map, by its card and by the gallery; not to be written into), and the name of that. */
export function plan6Of(g: GalaxySettings): Plan6 {
  const key = plan6Key(g); let p = plans.get(key); if (p) return p;
  const d = studioDesign(g); p = d ? studioPlan(d) : milkyWayPlan(); plans.set(key, p); if (plans.size > 6) plans.delete(plans.keys().next().value!); return p;
}
const plans = new Map<string, Plan6>();
export const plan6Key = (g: GalaxySettings): string => galaxyShapeKey(g);

/** How far off the eye stands from a galaxy, in its radii (`makeSpaceView`): far for look 6, as in every photograph of a galaxy; else as in every map of space. */
export const galaxyLens = (g: GalaxySettings | null | undefined): number => (draws6(g) ? FAR_OFF : CAMERA_DISTANCE);
/**
 * How near a galaxy of the new look opens, and stands when the whole map is asked for (a camera's zoom, D3015): its light
 * ends well inside its outer ring, so as near as the map's shape allows with that ring in view; any other galaxy as every
 * map of space (0).
 */
export const galaxyOpens = (g: GalaxySettings | null | undefined, width: number, height: number): number => (draws6(g) && height > 0 ? Math.log2(Math.max(1, Math.min(1.366, (0.9 * width) / height))) : 0);
/** What a render to be kept notes of its lens (nothing where it is that of every map of space); the lens a kept one was made with. */
export const lensNote = (g: GalaxySettings): { lens?: number } => (draws6(g) ? { lens: FAR_OFF } : {});
export const renderLens = (r: Pick<GalaxyRender, 'lens'>): number => r.lens ?? CAMERA_DISTANCE;
