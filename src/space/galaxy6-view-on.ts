// Look 6 of the galaxies in the app (D3011; docs/research/galaxy-look/PLAN.md, section 4): whether it is on, which galaxies
// it draws, and the lens they are seen through. Everything that builds a view of a galaxy asks here how far off its eye
// stands (`galaxyLens`), so that what is drawn over a galaxy always lies on it.
import { studioDesign, type GalaxySettings } from './galaxy.ts';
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

/** The galaxy small pictures are taken of (galaxy6-small.ts). */
const SMALL: Fine6 = { ground: 512, gas: 1024, warm: 512, past: 512, lights: 1024 };
/**
 * (D3023) The same in sizes that keep the law of `Fine6`. Those of `SMALL` do not: of such a galaxy only the lower left three
 * quarters are weighed, and the light its thin gas glows by and the widths of its pink clouds lie a third too large, out of
 * place: dark red veils off the arms, and beside a painted stroke a red fog over half the disc. So a galaxy with something put
 * in by hand is made in these. An untouched one keeps its small pictures to the last byte, until all are made anew (step 6e).
 */
const FITS: Fine6 = { ...SMALL, gas: 1536, warm: 768, lights: 1152 };
export const small6 = ({ s }: Pick<Plan6, 's'>): Fine6 => (on?.whole.clusters ? on.draft : s.rings?.length || s.strokes || s.older ? FITS : SMALL);

/**
 * How finely its galaxies are made, and which it draws: the Milky Way of new maps alone, or the studio's galaxies too; `quick`:
 * tests ask for a way of making a moving view's pictures whatever this computer can (0: as on a fast card).
 */
export interface On6 { soft?: Fine6Soft; draft: Fine6; whole: Fine6; of: 'milky way' | 'all'; quick?: number }
/** As the software has it (D3015): the Milky Way of new maps; the studio's galaxies follow with the plan's step 6, the maps made before with step 7. */
const AS_SHIPPED: On6 = { draft: DRAFT, whole: WHOLE, of: 'milky way' };
let on: On6 | null = AS_SHIPPED;
/** (Tests) 'shipped': as the software has it; true: every galaxy it can draw; 'tiny': the same, small ones; false: off, every picture as it is without it. */
export function setLook6(v: boolean | 'tiny' | 'shipped', quick?: number): void {
  on = v ? { ...(v === 'shipped' ? AS_SHIPPED : { soft: SOFT, ...(v === 'tiny' ? TINY : { draft: DRAFT, whole: WHOLE }), of: 'all' }), ...(quick === undefined ? {} : { quick }) } : null;
}
export const look6 = (): On6 | null => on;

/** How finely this galaxy is made: the studio's have a soft picture before the draft (D3020). */
export const finesOf = (g: GalaxySettings): On6 => { const { soft, ...rest } = on!; return studioDesign(g) && soft ? { soft, ...rest } : rest; };

/** Whether look 6 draws this galaxy: the Milky Way with its new arms (D3012; one of a map made before keeps its arms and its look, until step 7), and, where it draws all, the studio's galaxies of the studio's own shape. */
export function draws6(g: GalaxySettings | null | undefined): boolean {
  if (!on || !g) return false;
  const d = studioDesign(g);
  return d ? on.of === 'all' && d.gen.shape >= 1 : isNewMilkyWay(g);
}
/** What a new map of the Milky Way keeps to be the one with the new arms (galaxy-milky-way.ts), once look 6 draws it (D3012). */
export const newMilkyWay = (): { layout?: 2 } => (on ? { layout: 2 } : {});
/** What its making starts from, and the name of that. */
export const plan6Of = (g: GalaxySettings): Plan6 => { const d = studioDesign(g); return d ? studioPlan(d) : milkyWayPlan(); };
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
