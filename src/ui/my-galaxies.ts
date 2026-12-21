// My galaxies (step 7b, D913; the plan D488, section 2, "Before, history, snapshots": "My galaxies (Start › Yours)
// keeps designs for every project"): designs kept on this computer, offered in every project as starting points. Kept in
// the browser's store under a "mapmaker." key, which the desktop app mirrors into its own file (D611), so they last
// whatever address the app runs at. Only the design's shape is kept: no star systems held, no names of a project's own.
import type { GalaxySettings } from '../space/galaxy.ts';
import { studioDesign } from '../space/galaxy.ts';

export interface MyGalaxy { id: string; name: string; at: string; g: GalaxySettings }
const KEY = 'mapmaker.myGalaxies';
/** At most this many are kept (the oldest go first). */
export const MY_GALAXIES_MOST = 48;

const store = (): Pick<Storage, 'getItem' | 'setItem'> | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

/** The galaxies kept, newest first; anything that is not one is left out. */
export function readMyGalaxies(s = store()): MyGalaxy[] {
  try {
    const v = JSON.parse(s?.getItem(KEY) ?? '[]') as unknown;
    if (!Array.isArray(v)) return [];
    return v.filter((x): x is MyGalaxy => !!x && typeof x === 'object' && typeof x.id === 'string' && typeof x.name === 'string' && !!x.g && typeof x.g === 'object' && !!studioDesign(x.g)).slice(0, MY_GALAXIES_MOST);
  } catch { return []; }
}
function write(list: MyGalaxy[], s = store()): boolean {
  try { s?.setItem(KEY, JSON.stringify(list.slice(0, MY_GALAXIES_MOST))); return !!s; } catch { return false; }
}

/** A galaxy as kept in My galaxies: its design's shape alone (no held star systems, realms, home or face-on picture). */
export function bareGalaxy(g: GalaxySettings): GalaxySettings {
  const d = studioDesign(g);
  const out: GalaxySettings = { kind: g.kind, seed: g.seed, systems: g.systems, arms: g.arms, pitch: g.pitch, radiusLy: g.radiusLy, bar: g.bar };
  if (!d) return out;
  const { pins: _p, realms: _r, home: _h, ...map } = d.map;
  const { face: _f, ...rest } = d;
  return { ...out, v: 2, design: { ...rest, map } };
}

/** One kept (first in the list); false when this computer's store would not take it. */
export function keepMyGalaxy(name: string, g: GalaxySettings, s = store()): MyGalaxy | null {
  const entry: MyGalaxy = { id: `g${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, name: name.trim().slice(0, 80) || 'A galaxy of my own', at: new Date().toISOString(), g: bareGalaxy(g) };
  return write([entry, ...readMyGalaxies(s)], s) ? entry : null;
}
/** One let go. */
export function dropMyGalaxy(id: string, s = store()): void { write(readMyGalaxies(s).filter((x) => x.id !== id), s); }
