// The powers' grounds on a galaxy's 2D map as the map needs them (D3042, D3053): made beside the page (galaxy-map-borders.ts, by a
// worker) for who holds what, and kept, so that the date can go to and fro. While they are made, those before are seen; how
// the map goes from the ones to the others: galaxy-map-motion.ts.
import type { StarCatalogue } from './catalogue.ts';
import { type GroundsAsked, groundsKey, type HeldSystem, type LeaningSystem, type MapGrounds } from './galaxy-map-borders.ts';
import type { MapContent } from './galaxy-map-draw.ts';
import type { Hand } from './galaxy-map-hand.ts';
import type { Tie } from './galaxy-map-parts.ts';
import type { MapBorders } from './galaxy-map-settings.ts';
import { askMapGrounds } from './galaxy6-view-work.ts';
import type { SkyLook } from './sky-look.ts';
import type { Held, MapStands } from './system-standing.ts';

/** What a map's borders hang on beside who holds what: how they are shaped (galaxy-map-settings.ts); what systems are beside "held", and what is between two powers (system-standing.ts); what is drawn by hand (D3058); the grid of sectors they run along, if they do (D3059). */
export interface MapMore { set?: MapBorders; stands?: ReadonlyMap<number, Held>; ties?: readonly Tie[]; hand?: Hand; sectors?: GroundsAsked['sectors'] }
/** The same from how a map looks and what there is on it at a date; `radius`: the galaxy's. */
export function moreOf(look: SkyLook | null | undefined, now: MapStands | null | undefined, radius: number): MapMore { const m = look?.galaxyMap; return { set: m?.borders, stands: now?.stands, ties: now?.ties, hand: now?.hand, sectors: m?.sectors?.by ? { grid: m.sectors, radius } : undefined }; }

/** Of how many states of who holds what they are kept. */
const KEPT = 16;
const ids = new WeakMap<object, number>(); let count = 0;
const idOf = (o: object): number => { let n = ids.get(o); if (!n) ids.set(o, n = ++count); return n; };
/** Those made; the one each galaxy's map shows; the last quick one, by what it is of. */
const kept = new Map<string, MapGrounds>(), shown = new WeakMap<StarCatalogue, MapGrounds>(), waits = new WeakSet<StarCatalogue>(), of = new WeakMap<MapGrounds, MadeOf>(); let quick: { key: string; g: MapGrounds } | null = null;
let making = '', next: (() => void) | null = null, told: () => void = () => {}, inHand = false;
/** (D3056) Who held what where grounds were made, as it was seen last: the names on them, and the capitals, are those of the borders seen, not of a date whose borders are still being made. */
export type MadeOf = Pick<MapContent, 'holdings' | 'stands' | 'hand'>;
export const madeOf = (g: MapGrounds): MadeOf | undefined => of.get(g);
/** (D3056) Whether those of the date a galaxy's map was last asked for are still being made. */
export const groundsDue = (cat: StarCatalogue): boolean => waits.has(cat);
/** Who is told when there is something new to draw. */
export function onStates(f: () => void): void { told = f; }
/** (D3053) A control of the borders is being dragged: quick, coarser borders follow it; let go, they are made as fine as they are. */
export function bordersInHand(on: boolean): void { if (on === inHand) return; inHand = on; if (!on) told(); }

/** What a system is beside held, as the borders have it. */
const said = (h: Held | undefined): Pick<HeldSystem, 'by' | 'rival' | 'sphere'> => (!h?.standing ? {} : h.standing.kind === 'occupied' ? { by: h.entity } : { [h.standing.kind === 'disputed' ? 'rival' : 'sphere']: h.standing.other });

/** The powers' grounds for who holds what now; while they are made, the last ones made (null: none yet, or nobody holds anything): so a date that runs on, faster than they are made, still shows them change. One state is made at a time, and after it the newest asked for. */
export function groundsNow(cat: StarCatalogue, reach: number, holdings: MapContent['holdings'], { set, stands, ties, hand, sectors }: MapMore = {}): MapGrounds | null {
  const held: HeldSystem[] = [], leans: LeaningSystem[] = [], there = new Set<string>(); for (const [star, h] of holdings) { const s = h.owner ? cat.byId.get(star) : undefined; if (s) { held.push({ id: String(star), x: s.x, y: s.y, power: h.owner, ...said(stands?.get(star)) }); there.add(h.owner); } }
  for (const [star, h] of stands ?? []) { const s = cat.byId.get(star); if (!s) continue; if (h.entity) there.add(h.entity); else if (h.standing?.kind === 'sphere') leans.push({ id: String(star), x: s.x, y: s.y, sphere: h.standing.other }); }
  let laid = false; for (const l of hand?.layers ?? []) if (l.who) { there.add(l.who); laid = true; }
  const exact = (g: MapGrounds): MapGrounds => { next = null; waits.delete(cat); shown.set(cat, g); of.set(g, { holdings, stands, hand }); return g; };
  if (!held.length && !leans.length && !laid) { shown.delete(cat); waits.delete(cat); next = null; return null; }
  const between = ties?.filter((t) => there.has(t.a) && there.has(t.b)), more: GroundsAsked = { ...(set ? { set } : {}), ...(between?.length ? { ties: between } : {}), ...(leans.length ? { leans } : {}), ...(hand ? { hand } : {}), ...(sectors ? { sectors } : {}) }, fine = groundsKey(String(idOf(cat)), held, reach, more), had = kept.get(fine);
  if (had) { kept.delete(fine); kept.set(fine, had); return exact(had); }
  const coarse = inHand, key = coarse ? groundsKey(String(idOf(cat)), held, reach, { ...more, coarse }) : fine; if (coarse && quick?.key === key) return exact(quick.g);
  if (making !== key) {
    const go = (): void => {
      making = key; const lean = new Set(leans.map((s) => s.id)), free = cat.stars.filter((s) => s.minor && !holdings.get(s.id)?.owner && !lean.has(String(s.id))).map(({ x, y }) => ({ x, y })), keep = (g: MapGrounds): void => { of.set(g, { holdings, stands, hand }); if (coarse) quick = { key, g }; else { kept.set(key, g); if (kept.size > KEPT) kept.delete(kept.keys().next().value!); } if (waits.has(cat)) shown.set(cat, g); };
      askMapGrounds(held, reach, free, coarse ? { ...more, coarse } : more).then(keep, (e) => { console.warn('The borders of the map could not be made:', e); keep({ unit: 1, h: 1, grounds: [] }); })
        .finally(() => { making = ''; const n = next; next = null; n?.(); told(); });
    };
    if (making) next = go; else go();
  }
  waits.add(cat); return shown.get(cat) ?? null;
}
