// The worker that builds planets' land from the real Earth and lays its close-ups (Map Studio, D4040), built to
// dist/ui/land-worker.js by scripts/build.mjs: off the interface's thread. The interface (ui/real-land.ts) starts one for
// a building (minutes; stopped by ending it) and another for the close-ups.
import { loadEarthTerrain, type ElevationGrid } from '../../terrain/grid.ts';
import { pump, type Wish } from '../../terrain/detail-maker.ts';
import type { DetailGrid } from '../../terrain/detail.ts';
import { finder, type Recipe } from './lay.ts';
import { buildLand, knowEarth, layClose, ownFrom, smoothOwn, type BuiltLand, type CloseAsk, type CloseLand, type OwnLand } from './maker.ts';
import { carryLakes, earthLakes, type EarthLakes } from './waters.ts';
import type { PlanetCauses } from './causes.ts';
import { decodeBasemap, lakeSizes, type BasemapFile } from '../../render-engine/basemap.ts';
import type { PlanetLakes } from '../detail/lakes.ts';

export type ToLand =
  | { type: 'build'; id: number; planet: OwnLand | Pick<OwnLand, 'radiusKm' | 'base'>; seed: number; outline?: number; /** (D4045) What the planet's history says of where ranges belong; none: a map made by hand. */ causes?: PlanetCauses }
  | { type: 'land'; key: string; recipe: Recipe; N: number; data: Int16Array }
  | { type: 'close'; id: number; key: string; ask: CloseAsk }
  | { type: 'lakes'; id: number; recipe: Recipe }
  | { type: 'drop'; id: number };
export type FromLand =
  | { type: 'progress'; id: number; share: number }
  | { type: 'built'; id: number; built: BuiltLand }
  | { type: 'laid'; id: number; made: { grid: DetailGrid; holes: boolean } | undefined }
  | { type: 'lakes'; id: number; lakes: PlanetLakes }
  | { type: 'failed'; id: number; message: string };

const scope = self as unknown as { postMessage(m: FromLand, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<ToLand>) => void) | null };
const lands = new Map<string, CloseLand | Promise<CloseLand>>(), wishes = new Map<number, Wish>();
const shipped = (): Promise<ElevationGrid> => loadEarthTerrain();
/** The real lakes, as the Earth map has them at its finest. */
let real: Promise<EarthLakes> | null = null;
const realLakes = (): Promise<EarthLakes> => (real ??= fetch('data/natural-earth/ne-10m.json').then(async (r) => {
  if (!r.ok) throw new Error('The Earth’s lakes could not be loaded.');
  const file = await r.json() as BasemapFile;
  return earthLakes(decodeBasemap({ ...file, layers: { lakes: file.layers.lakes } }).lakes.coordinates, lakeSizes);
}));

// How far each close-up's tiles have come, told as it changes.
const told = new Map<number, number>();
setInterval(() => { for (const [id, w] of wishes) if (w.total && told.get(id) !== w.done) { told.set(id, w.done); scope.postMessage({ type: 'progress', id, share: w.done / w.total }); } }, 100);

scope.onmessage = (e) => {
  const m = e.data;
  const failed = (err: unknown) => scope.postMessage({ type: 'failed', id: (m as { id: number }).id, message: err instanceof Error ? err.message : String(err) });
  if (m.type === 'build') {
    let last = -1;
    void (async () => {
      const earth = knowEarth(await shipped());
      scope.postMessage({ type: 'progress', id: m.id, share: 0.03 });
      const built = await buildLand('data' in m.planet ? m.planet : ownFrom(m.planet.base, m.planet.radiusKm), earth, {
        seed: m.seed, ...(m.outline !== undefined ? { outline: m.outline } : {}), ...(m.causes ? { causes: m.causes } : {}),
        onProgress: (share) => { if (share - last > 0.002 || share === 1) { last = share; scope.postMessage({ type: 'progress', id: m.id, share }); } },
      });
      scope.postMessage({ type: 'built', id: m.id, built }, [built.data.buffer as ArrayBuffer, built.base.data.buffer as ArrayBuffer]);
    })().catch(failed);
  } else if (m.type === 'land') {
    // (The planets whose close-ups were wanted last: two.)
    lands.delete(m.key);
    lands.set(m.key, shipped().then((g) => ({ key: m.key, find: finder(m.recipe), radiusKm: m.recipe.radiusKm, own: smoothOwn(m), shipped: g })));
    while (lands.size > 2) lands.delete(lands.keys().next().value!);
  } else if (m.type === 'close') {
    const wish: Wish = { alive: true, done: 0, total: 0 };
    wishes.set(m.id, wish);
    void (async () => {
      const land = await lands.get(m.key);
      if (!land) throw new Error('That planet’s pieces are not here');
      const made = wish.alive ? await layClose(land, m.ask, wish) : undefined;
      scope.postMessage({ type: 'laid', id: m.id, made }, made ? [made.grid.data.buffer as ArrayBuffer, ...(made.grid.levels ?? []).map((l) => l.buffer as ArrayBuffer)] : []);
    })().catch(failed).finally(() => { wishes.delete(m.id); told.delete(m.id); });
  } else if (m.type === 'lakes') {
    void realLakes().then((earth) => scope.postMessage({ type: 'lakes', id: m.id, lakes: carryLakes(m.recipe, earth) }), (err) => { real = null; throw err; }).catch(failed);
  } else {
    const w = wishes.get(m.id);
    if (w) { w.alive = false; pump(); }
  }
};
