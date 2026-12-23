// Look 6 of the galaxies in the app (D3011; docs/research/galaxy-look/PLAN.md, section 4): whether it is on, which galaxies
// it draws, and the lens they are seen through. Everything that builds a view of a galaxy asks here how far off its eye
// stands (`galaxyLens`), so that what is drawn over a galaxy always lies on it.
import { studioDesign, type GalaxySettings } from './galaxy.ts';
import { galaxyShapeKey, type GalaxyRender } from './galaxy-look.ts';
import { FAR_OFF } from './galaxy6-photo.ts';
import { milkyWayPlan, studioPlan, type Plan6 } from './galaxy6-plan.ts';
import { CAMERA_DISTANCE } from './space-view.ts';

/** How finely a galaxy is made: cells a side of its foundation, of its gas (and of the diffuse gas), of the gas of older ages, of its lights, of the gas lifted above it (and how many slices of that). `lights` a multiple of 384, `gas` of that, of 768 and of `warm`. */
export interface Fine6 { ground: number; gas: number; warm: number; past: number; lights: number; lifted: number; deep: number; /** Only this share of the clusters (tests). */ clusters?: number }
/** The finished galaxy; the draft seen before it. */
export const WHOLE: Fine6 = { ground: 1024, gas: 3072, warm: 1536, past: 1024, lights: 1536, lifted: 1024, deep: 48 };
export const DRAFT: Fine6 = { ground: 512, gas: 1536, warm: 768, past: 512, lights: 1536, lifted: 512, deep: 24 };
/** Small galaxies for tests: made in seconds in the test browser. */
export const TINY: { draft: Fine6; whole: Fine6 } = {
  draft: { ground: 256, gas: 768, warm: 384, past: 256, lights: 384, lifted: 128, deep: 12, clusters: 0.02 },
  whole: { ground: 256, gas: 1536, warm: 384, past: 256, lights: 384, lifted: 128, deep: 12, clusters: 0.02 },
};

/** (Tests) Whether look 6 draws the galaxies it can, and how finely; null: off, every picture as it is without it. */
let on: { draft: Fine6; whole: Fine6 } | null = null;
export function setLook6(v: boolean | 'tiny'): void { on = v ? (v === 'tiny' ? TINY : { draft: DRAFT, whole: WHOLE }) : null; }
export const look6 = (): { draft: Fine6; whole: Fine6 } | null => on;

/** Whether look 6 draws this galaxy: the Milky Way as every new map has it, and the studio's galaxies of the studio's own shape. */
export function draws6(g: GalaxySettings | null | undefined): boolean {
  if (!on || !g) return false;
  const d = studioDesign(g);
  return d ? d.gen.shape >= 1 : g.kind === 'milkyway';
}
/** What a new map of the Milky Way keeps to be the one with the new arms (galaxy-milky-way.ts), once look 6 draws it (D3012). */
export const newMilkyWay = (): { layout?: 2 } => (on ? { layout: 2 } : {});
/** What its making starts from, and the name of that. */
export const plan6Of = (g: GalaxySettings): Plan6 => { const d = studioDesign(g); return d ? studioPlan(d) : milkyWayPlan(); };
export const plan6Key = (g: GalaxySettings): string => galaxyShapeKey(g);

/** How far off the eye stands from a galaxy, in its radii (`makeSpaceView`): far for look 6, as in every photograph of a galaxy; else as in every map of space. */
export const galaxyLens = (g: GalaxySettings | null | undefined): number => (draws6(g) ? FAR_OFF : CAMERA_DISTANCE);
/** What a render to be kept notes of its lens (nothing where it is that of every map of space); the lens a kept one was made with. */
export const lensNote = (g: GalaxySettings): { lens?: number } => (draws6(g) ? { lens: FAR_OFF } : {});
export const renderLens = (r: Pick<GalaxyRender, 'lens'>): number => r.lens ?? CAMERA_DISTANCE;
