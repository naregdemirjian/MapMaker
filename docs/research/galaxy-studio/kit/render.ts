// The judging kit's renders (D903): today's galaxies drawn face on by the app's own 3D (`GalaxyVolume.render`, as a
// render or poster draws them), in the test browser. Bundled for the browser by `shoot.mjs`; it changes nothing in the app.
import { GalaxyVolume, faceShot, shotOf } from '../../../../src/space/galaxy-volume.ts';
import { makeSpaceView } from '../../../../src/space/space-view.ts';
import { DEFAULT_APPEARANCE, type GalaxyAppearance } from '../../../../src/space/galaxy-look.ts';
import { galaxyModel, type GalaxySettings } from '../../../../src/space/galaxy.ts';
import { pictureExtent } from '../../../../src/space/galaxy-picture.ts';
import { designSet, newDesign, summaryOf } from '../../../../src/space/galaxy-design.ts';
import { applyStart, startById } from '../../../../src/space/galaxy-starts.ts';
import { followKind } from '../../../../src/space/galaxy-links.ts';
import { addRing, ringParts, setRing } from '../../../../src/space/galaxy-rings.ts';
import { addLittle, setLittle } from '../../../../src/space/galaxy-around.ts';

/** Today's galaxies the kit measures, by name: the studio's new spiral at its defaults (pattern 1, names 1), and the three of the stills (D489); two more of the studio's (D905); the default as made at steps 4b and 5a (D905, D906). */
function galaxyNamed(name: string): GalaxySettings {
  const six = (seed: number, arms: number, pitch: number, bar: boolean): GalaxySettings => ({ kind: 'invented', seed, systems: 600, arms, pitch, radiusLy: 50000, bar });
  // (D907) Any design made in the studio now, by its six settings: "studio:pattern,arms,winding,bar 0 or 1,size,names".
  const m = /^studio:(\d+),(\d+),([\d.]+),([01]),(\d+),(\d+)$/.exec(name);
  if (m) { const g = { ...six(+m[1], +m[2], +m[3], m[4] === '1'), radiusLy: +m[5] }; return { ...g, v: 2, design: newDesign(g, +m[6]) }; }
  // (D914) A starting point of the studio, taken on its new galaxy (pattern 1, names 1): "start:<id>", e.g. start:sombrero;
  // "start:<id>:<Sérsic>" with the middle's light set by hand.
  const st = /^start:([a-z0-9-]+)(?::([\d.]+))?$/.exec(name);
  if (st) {
    const s0 = startById(st[1]);
    if (!s0) throw new Error(`no start ${st[1]}`);
    let d = applyStart(newDesign(six(1, 4, 14, true), 1), s0);
    if (st[2]) d = designSet(d, 'sersic', +st[2]);
    return { kind: 'invented', ...summaryOf(d), v: 2, design: d };
  }
  // (D915) A design with dials set: "set:<start id or default>;<key>=<value>;…" (the kind as the studio moves it,
  // its linked dials following; any other dial set by hand), e.g. set:default;kind=1 or set:m51;fleece=0.8.
  // (D917) ring=<0 nuclear, 1 inner, 2 outer> adds a ring; a ring setting after it (ringLight=1.5, ringBirth=0.3, …) sets the
  // last one added; bar=0 takes the bar away. (D920) little=1 adds the Little galaxies card, its settings (littleCount=…) after it.
  const sd = /^set:([a-z0-9-]+)((?:;[a-zA-Z]+=-?[\d.]+)*)$/.exec(name);
  if (sd) {
    let d = newDesign(six(1, 4, 14, true), 1);
    if (sd[1] !== 'default') { const s0 = startById(sd[1]); if (!s0) throw new Error(`no start ${sd[1]}`); d = applyStart(d, s0); }
    for (const kv of sd[2].split(';').filter(Boolean)) {
      const [k, v] = kv.split('=');
      const last = ringParts(d).at(-1);
      d = k === 'kind' ? followKind(d, +v, (dd, kk, vv) => designSet(dd, kk, vv, false)) : k === 'ring' ? addRing(d, +v as 0 | 1 | 2) : k.startsWith('ring') && last ? setRing(d, last.id, k, +v) : k === 'little' ? addLittle(d) : k.startsWith('little') ? setLittle(d, k, +v) : designSet(d, k, +v);
    }
    return { kind: 'invented', ...summaryOf(d), v: 2, design: d };
  }
  switch (name) {
    case 'studio-default': { const g = six(1, 4, 14, true); return { ...g, v: 2, design: newDesign(g, 1) }; }
    // (Step 5a, D905: two more made in the studio now, to see its look on other designs.)
    case 'studio-default-look2': { const g = six(1, 4, 14, true), d = newDesign(g, 1); return { ...g, v: 2, design: { ...d, gen: { ...d.gen, look: 2 } } }; }
    // (Step 5b, D906: the default as made at step 5a, look 3.)
    case 'studio-default-look3': { const g = six(1, 4, 14, true), d = newDesign(g, 1); return { ...g, v: 2, design: { ...d, gen: { ...d.gen, look: 3 } } }; }
    case 'studio-two-arms': { const g = six(3, 2, 14, false); return { ...g, v: 2, design: newDesign(g, 5) }; }
    case 'studio-eight-arms': { const g = { ...six(77, 8, 32, false), radiusLy: 120000 }; return { ...g, v: 2, design: newDesign(g, 9) }; }
    // (Step 5c, D907: a few more of the studio's designs, made now, for the blind sheet and the table of starts.)
    case 'studio-barred-two': { const g = six(12, 2, 17, true); return { ...g, v: 2, design: newDesign(g, 12) }; }
    case 'studio-three-open': { const g = { ...six(21, 3, 24, false), radiusLy: 35000 }; return { ...g, v: 2, design: newDesign(g, 21) }; }
    case 'studio-six-arms': { const g = { ...six(33, 6, 20, true), radiusLy: 80000 }; return { ...g, v: 2, design: newDesign(g, 33) }; }
    // (Today's custom galaxies of other kinds, D907: the six of today-custom-galaxies.jpg, D488.)
    case 'own-two-tight-bar': return six(5, 2, 8, true);
    case 'own-two-open': return six(7, 2, 26, false);
    case 'own-six-arms': return six(9, 6, 16, false);
    case 'own-one-arm': return six(11, 1, 18, false);
    case 'own-eight-open-bar': return six(13, 8, 30, true);
    case 'own-four-round': return six(15, 4, 5, false);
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
  /** (D905) Seen from a camera of the map (its longitude, latitude, zoom and turn) instead of face on, `height` px high. */
  camera?: { lon: number; lat: number; zoom: number; rotation: number }; height?: number;
  samples: number; map?: number; tile?: number; smallSamples?: number; background?: boolean;
  look?: Partial<GalaxyAppearance>;
  /** (D907) An older galaxy drawn as look 4 would draw it, on its own shape (older/galaxy.ts): decision 1's "after". */
  older4?: boolean;
  /** (D907) The camera's point to circle, if not the galaxy's middle (light-years). */
  target?: [number, number, number];
}

(window as unknown as { run: (j: Job) => Promise<unknown> }).run = async (j: Job) => {
  vol ??= new GalaxyVolume();
  const g0 = typeof j.galaxy === 'string' ? galaxyNamed(j.galaxy) : j.galaxy;
  const g: GalaxySettings = j.older4 ? { ...g0, older4: true } as GalaxySettings : g0;
  const extent = pictureExtent(galaxyModel(g)) * (j.reach ?? 1);
  const look = { ...DEFAULT_APPEARANCE, ...j.look };
  const t0 = performance.now();
  const shot = j.camera ? shotOf(makeSpaceView({ ...j.camera, ...(j.target ? { target: j.target } : {}), projection: 'equirectangular' } as never, j.size, j.height ?? j.size, galaxyModel(g).radiusLy)) : faceShot(j.size, extent);
  const r = await vol.render(g, look, shot, { samples: j.samples, map: j.map, tile: j.tile ?? 256, smallSamples: j.smallSamples, background: j.background });
  return { ms: Math.round(performance.now() - t0), extent, exposure: r.exposure, renderer: vol.renderer, png: await base64(r.canvas) };
};
(window as unknown as { ready: boolean }).ready = true;
