// The processor's part of a galaxy of a look before look 6 (kept galaxies; galaxy-volume.ts draws them): its single stars,
// its clouds and dust. By itself (D3030), so that a worker works it out while the page goes on: it was half a second of
// the page's own time.
import { frontStars } from './galaxy-camera.ts';
import { starClouds } from './galaxy-clouds.ts';
import { starData } from './galaxy-content.ts';
import { cloudsAndDust, cloudsAndDust5 } from './galaxy-dust.ts';
import type { StudioModel } from './galaxy-shape.ts';
import { drawnModel, galaxyLookOf, noiseSeedOf, type GalaxySettings } from './galaxy.ts';

/** Its single stars (`stars` of them); its clouds with their dust (`clusters`: the smallest clusters among them; look 1 has none); `front`: the stars before it too. */
export interface OlderParts { stars: Float32Array; clouds: Float32Array | null; front: Float32Array | null }
export function olderParts(g: GalaxySettings, stars: number, clusters: boolean, front: boolean): OlderParts {
  const look = galaxyLookOf(g), m = drawnModel(g) as StudioModel, seed = noiseSeedOf(g);
  return {
    stars: stars > 0 ? starData(m, seed, stars) : new Float32Array(0), front: front ? frontStars(seed) : null,
    clouds: look >= 5 ? cloudsAndDust5(m, seed, clusters) : look >= 3 ? cloudsAndDust(m, seed, clusters) : look >= 2 ? starClouds(m, seed, clusters) : null,
  };
}
