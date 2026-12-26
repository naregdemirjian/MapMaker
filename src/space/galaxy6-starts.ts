// The pictures of the starting galaxies that come with the software (D3026): each photographed beforehand from its finished
// galaxy, at the angle of its real twin's photograph, so that the studio has them at once (a galaxy made for so small a picture
// takes 10 to 30 seconds without a graphics card). docs/research/galaxy-look/b6/start-pictures.py makes them again; a test
// (galaxy6-starts.test.ts) tells when a start's numbers no longer fit its picture.
import { keyOf } from '../planet/state/hash.ts';
import { assetUrl } from '../render-engine/assets.ts';
import { appearanceOf } from './galaxy-look.ts';
import { newDesign, shapeKeyOf, summaryOf, type GalaxyDesign } from './galaxy-design.ts';
import { studioDesign, type GalaxySettings } from './galaxy.ts';
import { applyStart, startById, type GalaxyStart } from './galaxy-starts.ts';
import { studioPlan } from './galaxy6-plan.ts';
import { draws6 } from './galaxy6-view-on.ts';

/** Their size in dots: twice that at which the studio shows them. */
export const START_PICTURE = { width: 142, height: 106 } as const;
export const startPictureFile = (id: string): string => `data/galaxies/starts/${id}.jpg`;

/** A start as a new galaxy has it (`gen`: made by other generators, another galaxy's own). */
const startDesign = (st: GalaxyStart, gen?: GalaxyDesign['gen']): GalaxyDesign => {
  const d = newDesign({ seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }, 1); return applyStart(gen ? { ...d, gen: { ...gen } } : d, st);
};
/** A design's shape, however its parts came by their numbers (a bar taken out and put in again has another one, and is the same bar). */
const shapeOf = (d: GalaxyDesign): string => shapeKeyOf({ ...summaryOf(d), kind: 'invented', v: 2, design: { ...d, parts: d.parts.map((p, i) => ({ ...p, id: i + 1 })) } });
const shapes = new Map<string, string>();

/**
 * The picture that comes with the software of what `applyStart` made (its address), or null where it would not show this
 * galaxy: one the look before draws (a kept one), one with a locked dial, a ring, a stroke or a look of its own. Then a
 * small picture is made for it (GalaxyThumb.tsx).
 */
export function startPicture(g: GalaxySettings): string | null {
  const d = studioDesign(g), st = d && startById(d.start);
  if (!d || !st || !draws6(g) || JSON.stringify(appearanceOf(g.appearance)) !== JSON.stringify(appearanceOf(undefined))) return null;
  const key = `${st.id}|${JSON.stringify(d.gen)}`; let own = shapes.get(key);
  if (!own) shapes.set(key, (own = shapeOf(startDesign(st, d.gen))));
  return own === shapeOf(d) ? assetUrl(startPictureFile(st.id)) : null;
}

/**
 * What a start's picture is made from, in sixteen signs: every number its galaxy is made by, worked out from its dials by the
 * look's laws. Kept beside the pictures (made-from.json) when they are made; the test works it out again.
 */
export function startMadeFrom(st: GalaxyStart): string {
  const all = JSON.stringify(studioPlan(startDesign(st)), (_, v) => (ArrayBuffer.isView(v) ? Array.from(v as Float64Array) : typeof v === 'number' ? Number(v.toPrecision(6)) : v));
  return keyOf(JSON.parse(all)).slice(0, 16);
}
