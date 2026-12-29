// The powers' grounds on a galaxy's 2D map as the map needs them (D3042, D3053): made beside the page (galaxy-map-borders.ts, by a
// worker) for who holds what, and kept, so that the date can go to and fro. While they are made, those before are seen.
import type { StarCatalogue } from './catalogue.ts';
import { type GroundsAsked, groundsKey, type HeldSystem, type MapGrounds } from './galaxy-map-borders.ts';
import type { MapContent } from './galaxy-map-draw.ts';
import type { MapBorders } from './galaxy-map-settings.ts';
import { askMapGrounds } from './galaxy6-view-work.ts';

/** What a map's borders hang on beside who holds what: how they are shaped (galaxy-map-settings.ts). */
export interface MapMore { set?: MapBorders }

/** Of how many states of who holds what they are kept. */
const KEPT = 16;
const ids = new WeakMap<object, number>(); let count = 0;
const idOf = (o: object): number => { let n = ids.get(o); if (!n) ids.set(o, n = ++count); return n; };
/** Those made; the one each galaxy's map shows; the last quick one, by what it is of. */
const kept = new Map<string, MapGrounds>(), shown = new WeakMap<StarCatalogue, MapGrounds>(); let quick: { key: string; g: MapGrounds } | null = null;
let making = '', next: (() => void) | null = null, told: () => void = () => {}, inHand = false;
/** Who is told when there is something new to draw. */
export function onStates(f: () => void): void { told = f; }
/** (D3053) A control of the borders is being dragged: quick, coarser borders follow it; let go, they are made as fine as they are. */
export function bordersInHand(on: boolean): void { if (on === inHand) return; inHand = on; if (!on) told(); }

/** The powers' grounds for who holds what now; while they are made, those before (null: none yet, or nobody holds anything). One state is made at a time, and after it the newest asked for. */
export function groundsNow(cat: StarCatalogue, reach: number, holdings: MapContent['holdings'], { set }: MapMore = {}): MapGrounds | null {
  const held: HeldSystem[] = []; for (const [star, h] of holdings) { const s = h.owner ? cat.byId.get(star) : undefined; if (s) held.push({ id: String(star), x: s.x, y: s.y, power: h.owner }); }
  if (!held.length) { shown.delete(cat); next = null; return null; }
  const more: GroundsAsked = set ? { set } : {}, fine = groundsKey(String(idOf(cat)), held, reach, more), had = kept.get(fine);
  if (had) { next = null; kept.delete(fine); kept.set(fine, had); shown.set(cat, had); return had; }
  const coarse = inHand, key = coarse ? groundsKey(String(idOf(cat)), held, reach, { ...more, coarse }) : fine; if (coarse && quick?.key === key) { next = null; shown.set(cat, quick.g); return quick.g; }
  if (making !== key) {
    const go = (): void => {
      making = key; const free = cat.stars.filter((s) => s.minor && !holdings.get(s.id)?.owner).map(({ x, y }) => ({ x, y })), keep = (g: MapGrounds): void => { if (coarse) quick = { key, g }; else { kept.set(key, g); if (kept.size > KEPT) kept.delete(kept.keys().next().value!); } };
      askMapGrounds(held, reach, free, coarse ? { ...more, coarse } : more).then(keep, (e) => { console.warn('The borders of the map could not be made:', e); keep({ unit: 1, h: 1, grounds: [] }); })
        .finally(() => { making = ''; const n = next; next = null; n?.(); told(); });
    };
    if (making) next = go; else go();
  }
  return shown.get(cat) ?? null;
}
