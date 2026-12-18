// The judging kit's renders (D903): today's galaxies drawn face on by the app's own 3D (`GalaxyVolume.render`, as a
// render or poster draws them), in the test browser. Bundled for the browser by `shoot.mjs`; it changes nothing in the app.
import { GalaxyVolume, faceShot } from '../../../../src/space/galaxy-volume.ts';
import { DEFAULT_APPEARANCE, type GalaxyAppearance } from '../../../../src/space/galaxy-look.ts';
import { galaxyModel, type GalaxySettings } from '../../../../src/space/galaxy.ts';
import { pictureExtent } from '../../../../src/space/galaxy-picture.ts';
import { newDesign } from '../../../../src/space/galaxy-design.ts';

/** Today's galaxies the kit measures, by name: the studio's new spiral at its defaults (pattern 1, names 1), and the three of the stills (D489). */
function galaxyNamed(name: string): GalaxySettings {
  const six = (seed: number, arms: number, pitch: number, bar: boolean): GalaxySettings => ({ kind: 'invented', seed, systems: 600, arms, pitch, radiusLy: 50000, bar });
  switch (name) {
    case 'studio-default': { const g = six(1, 4, 14, true); return { ...g, v: 2, design: newDesign(g, 1) }; }
    case 'own-default': return six(1, 4, 14, true);
    case 'own-two-arms': return six(3, 2, 14, false);
    case 'milkyway': return { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
    default: throw new Error(`no galaxy named ${name}`);
  }
}

let vol: GalaxyVolume | null = null;

const base64 = async (c: OffscreenCanvas): Promise<string> => {
  const buf = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
};

export interface Job {
  name: string;
  galaxy: string | GalaxySettings;
  /** The picture's side (px); how far it reaches from the middle, in the galaxy's picture extents (1: 1.2 radii, the face-on picture's). */
  size: number; reach?: number;
  samples: number; map?: number; tile?: number; smallSamples?: number; background?: boolean;
  look?: Partial<GalaxyAppearance>;
}

(window as unknown as { run: (j: Job) => Promise<unknown> }).run = async (j: Job) => {
  vol ??= new GalaxyVolume();
  const g = typeof j.galaxy === 'string' ? galaxyNamed(j.galaxy) : j.galaxy;
  const extent = pictureExtent(galaxyModel(g)) * (j.reach ?? 1);
  const look = { ...DEFAULT_APPEARANCE, ...j.look };
  const t0 = performance.now();
  const r = await vol.render(g, look, faceShot(j.size, extent), { samples: j.samples, map: j.map, tile: j.tile ?? 256, smallSamples: j.smallSamples, background: j.background });
  return { ms: Math.round(performance.now() - t0), extent, exposure: r.exposure, renderer: vol.renderer, png: await base64(r.canvas) };
};
(window as unknown as { ready: boolean }).ready = true;
