// Where the layers of a galaxy's 2D map come from (D3041): the one door to them. The Milky Way's, as every map of it has it, come
// with the software, so that its map opens at once. Any other galaxy's are taken from the galaxy the 3D view shows
// (galaxy-map-pack.ts), made for it if need be, and kept on this computer.
import { assetUrl } from '../render-engine/assets.ts';
import type { GalaxySettings } from './galaxy.ts';
import { inStore } from './galaxy-store.ts';
import { galaxyVolume } from './galaxy-volume.ts';
import { isNewMilkyWay } from './galaxy-milky-way.ts';
import { finesOf, look6, plan6Key } from './galaxy6-view-on.ts';
import { MADE, nameOnShelf } from './galaxy6-shelf.ts';
import { askMapLayers } from './galaxy6-view-work.ts';
import { windsOf } from './galaxy-map-facts.ts';
import { type MapLayers, measured } from './galaxy-map-layers.ts';

/** The Milky Way's layers as they come with the software: pictures in grey, one a layer. To be made anew whenever that Milky Way, or how a galaxy is worked out (`MADE`), changes: docs/research/galaxy-map-2d/kit/README.md. */
export const SHIPPED = { made: 4, n: 3072, half: 65231.57, files: ['old', 'young', 'dust', 'glow'].map((l) => `data/galaxies/milky-way-map-${l}.webp`) } as const;
const isShipped = (g: GalaxySettings): boolean => isNewMilkyWay(g) && SHIPPED.made === MADE;

/** The most that are kept on this computer (some 10 MB each), and of those in hand. */
const MOST = 8, IN_HAND = 3;
/** How often the engine is asked to go on with a galaxy that is being made (ms): as often as the 3D view would, and no more often than it has something to do. */
const EVERY_MS = 12;

/** A galaxy's layers: those there now (`draft`: of a galaxy not finished yet), or how far they are (`making`, of 1; null: they are there, or not to be had). */
interface Kept { layers: MapLayers | null; draft: boolean; making: number | null; asks: boolean; taking: boolean }
const all = new Map<string, Kept>(), told = new Set<() => void>();
const tell = (): void => { for (const f of [...told]) f(); };
const name = (g: GalaxySettings): string => nameOnShelf(plan6Key(g), { ...finesOf(g).whole });

function keptOf(g: GalaxySettings, radius: number): Kept {
  const key = plan6Key(g); let k = all.get(key); if (k) { all.delete(key); all.set(key, k); return k; }
  k = { layers: null, draft: false, making: 0, asks: true, taking: false }; all.set(key, k); for (const [q, old] of all) { if (all.size <= IN_HAND) break; if (old !== k && !old.taking && !old.asks) all.delete(q); }
  const at = k, there = (l: MapLayers | null): void => { at.asks = false; if (l) { at.layers = l; at.making = null; } tell(); };
  (isShipped(g) ? askMapLayers(SHIPPED.files.map((f) => new URL(assetUrl(f), document.baseURI).href), SHIPPED.n).then((cells) => laid(g, key, cells, SHIPPED.n, SHIPPED.half, radius)) : fromStore(g, key, radius)).then(there, () => there(null));
  return k;
}
const laid = (g: GalaxySettings, key: string, cells: Uint8Array, n: number, half: number, radius: number): MapLayers => ({ key, n, half, cells, ...measured(cells, n, half, radius), radius, winds: windsOf(g) });

/**
 * The layers of a galaxy as they are now. Asked for the first time they are fetched; `wantMapLayers` has them made, and tells
 * when there are others.
 */
export const mapLayers = (g: GalaxySettings, radius: number): { layers: MapLayers | null; making: number | null } => { const { layers, making } = keptOf(g, radius); return { layers, making }; };
/**
 * A 2D map looks at a galaxy: whatever of its layers is missing is made as long as it does (`changed`: there is something new to
 * draw). `watch`: the galaxy is being made for the map's own picture anyway, and its layers are only taken once it is finished.
 * What it gives back ends it.
 */
export function wantMapLayers(g: GalaxySettings, radius: number, changed: () => void, watch = false): () => void {
  const k = keptOf(g, radius); told.add(changed); let timer = 0, ended = false;
  const go = async (): Promise<void> => {
    if (ended) return; const vol = k.asks || (k.layers && !k.draft) || k.making === null && !k.draft ? null : galaxyVolume();
    if (!k.asks && !k.layers && !vol) { if (k.making !== null) { k.making = null; tell(); } return; }
    if (vol && !k.taking) {
      const far = watch ? k.making : vol.makes6(g); if (far === null) { k.making = null; k.draft = false; tell(); return; }
      const step = Math.floor(20 * far) / 20; if (step !== k.making) { k.making = step; tell(); }
      k.taking = true; try {
        const whole = await vol.layers6(g, true), got = whole ?? (k.layers || watch ? null : await vol.layers6(g, false));
        if (got) { k.layers = laid(g, whole ? plan6Key(g) : `${plan6Key(g)} draft`, got.cells, got.n, got.half, radius); k.draft = !whole; if (whole) { k.making = null; void keep(g, k.layers); } tell(); }
      } finally { k.taking = false; }
    }
    if (!ended && (k.asks || !k.layers || k.draft)) timer = window.setTimeout(() => { void go(); }, Math.max(EVERY_MS, watch ? 250 : Math.min(vol?.later ?? 0, 250)));
  };
  void go(); return () => { ended = true; window.clearTimeout(timer); told.delete(changed); };
}

/** A galaxy's layers out of its finished galaxy, waited for: for the pictures that come with the software, and for tests (null: it cannot be made here). */
export async function layersMade(g: GalaxySettings): Promise<{ n: number; half: number; cells: Uint8Array } | null> {
  for (;;) { const vol = galaxyVolume(); if (!vol || vol.makes6(g) === null) return null; const l = await vol.layers6(g, true); if (l) return l; await new Promise((r) => setTimeout(r, EVERY_MS)); }
}

// ---- kept on this computer

/** As they lie there: the cells packed. */
interface Laid { n: number; half: number; seen: number; packed: ArrayBuffer }
const through = (b: BlobPart, s: CompressionStream | DecompressionStream): Promise<ArrayBuffer> => new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer();
async function fromStore(g: GalaxySettings, key: string, radius: number): Promise<MapLayers | null> {
  const at = name(g), l = await inStore('maps', 'readonly', (s) => s.get(at)) as Laid | undefined; if (!l) return null;
  const cells = new Uint8Array(await through(l.packed, new DecompressionStream('gzip'))); if (cells.length !== l.n * l.n * 4) return null;
  void inStore('maps', 'readwrite', (s) => s.put({ ...l, seen: Date.now() }, at)).catch(() => {}); return laid(g, key, cells, l.n, l.half, radius);
}
/** Laid away; of too many the ones not looked at for longest go. */
async function keep(g: GalaxySettings, l: MapLayers): Promise<void> {
  if (!look6()) return;
  try {
    const at = name(g), packed = await through(l.cells as Uint8Array<ArrayBuffer>, new CompressionStream('gzip')); await inStore('maps', 'readwrite', (s) => s.put({ n: l.n, half: l.half, seen: Date.now(), packed } satisfies Laid, at));
    const names = await inStore('maps', 'readonly', (s) => s.getAllKeys()) as string[]; if (names.length <= MOST) return;
    const seen = await Promise.all(names.map(async (n) => [n, (await inStore('maps', 'readonly', (s) => s.get(n)) as Laid | undefined)?.seen ?? 0] as const));
    for (const [n] of seen.sort((a, b) => b[1] - a[1]).slice(MOST)) await inStore('maps', 'readwrite', (s) => s.delete(n));
  } catch { /* not kept: made again another time */ }
}
