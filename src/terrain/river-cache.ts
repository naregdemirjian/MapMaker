// A planet's rivers (D99), worked out once for each set of heights (its own, or sculpted) and kept for
// the last few: the working view gets them a moment after the heights (the map is drawn without them
// meanwhile), an export waits for them. (Rivers drawn on a map, D220, are drawn on their own: see river-course.ts.)
// (D337) A map's rivers are lines laid evenly through their cells; what is reckoned cell by cell (the land rivers
// water, in the planet's worker) keeps the lines through the cells' middles. (D344) A map's lines have small bends.
import type { ElevationGrid } from './grid.ts';
import { riverSteps, type RiverLines, type RiverRain } from './rivers.ts';
import type { RiverShape } from './river-course.ts';
import { bendSteps } from './river-bends.ts';
import { inPieces, whole, type Steps } from './pieces.ts';
import { climateOf } from './biomes.ts';
import type { PlanetParams } from './planet.ts';

/**
 * (Map Studio, D4023) Whether a quick planet has rivers of its own: not a world without water or life (a barren moon, a
 * volcanic world, a gas giant: biomes.ts, climateOf), whose map showed blue rivers down its craters and across its
 * bands. Rivers the user draws on its map stay. (Not a quick planet: true.)
 */
export const runsRivers = (planet: PlanetParams | null | undefined): boolean => !planet || !climateOf(planet).barren;

/** (D344) A map's rivers, in steps (D1166): laid evenly through their cells (D337), with small bends (`bendSteps`). */
function* mapRivers(grid: ElevationGrid, rain: RiverRain | null): Steps<RiverLines> {
  return yield* bendSteps(yield* riverSteps(grid, undefined, rain, true), rain?.radiusKm);
}

const kept = new Map<string, RiverLines | 'working'>();
const KEEP = 4;

function keep(key: string, value: RiverLines | 'working'): void {
  kept.delete(key);
  kept.set(key, value);
  while (kept.size > KEEP) kept.delete(kept.keys().next().value!);
}

/**
 * The rivers of the heights named `key` if worked out; otherwise null, and `onReady` is called once they are.
 * (`rain`, D271: the water that runs off the land, where it is known: the rivers follow it.)
 * (D1166: asked for while others are being made, only the last asked for waits: a date moving on asks for new ones at
 * every step. Those it takes the place of are asked for again by the map, if it still shows them once it is drawn anew.)
 */
export function riversSoon(grid: ElevationGrid, key: string, onReady: () => void, rain: RiverRain | null = null): RiverLines | null {
  const k = rain ? `${key}|rain:${rain.key}` : key, have = kept.get(k);
  if (have && have !== 'working') return have;
  if (!have) {
    keep(k, 'working');
    const start = () => { void riversReady(grid, key, rain).then(onReady, (e) => console.error(e)); };
    if (!making.size || making.has(k)) start();
    else {
      if (next && next.k !== k && kept.get(next.k) === 'working') kept.delete(next.k);
      next = { k, start };
    }
  }
  return null;
}

/** Rivers being made in pieces: the steps of the work (its rest once begun), and what it gave. */
interface Making { steps: Steps<void>; made: RiverLines | null; ready: Promise<RiverLines> }
/** Those being made, one planet's after another's (each takes some 60 MB meanwhile, a relief's 250), and those a map asked for last. */
const making = new Map<string, Making>();
let before: Promise<unknown> = Promise.resolve(), next: { k: string; start: () => void } | null = null;

/** (D1166) The rivers of the heights named `key` once worked out, a few milliseconds at a time: the page draws and answers meanwhile. */
export function riversReady(grid: ElevationGrid, key: string, rain: RiverRain | null = null): Promise<RiverLines> {
  const k = rain ? `${key}|rain:${rain.key}` : key, have = kept.get(k), on = making.get(k);
  if (have && have !== 'working') return Promise.resolve(have);
  if (on) return on.ready;
  const work = function* (): Steps<void> { m.made = yield* mapRivers(grid, rain); };
  const m: Making = { steps: work(), made: null, ready: before.then(() => inPieces(m.steps)).then(() => riversNow(grid, key, rain)).finally(() => {
    making.delete(k);
    if (kept.get(k) === 'working') kept.delete(k);
    if (!making.size && next) { const { start } = next; next = null; start(); }
  }) };
  before = m.ready.then(() => {}, () => {});
  making.set(k, m);
  return m.ready;
}

/** The rivers of the heights named `key`, worked out now if need be (D1166: where they are being made in pieces, the rest of it). */
export function riversNow(grid: ElevationGrid, key: string, rain: RiverRain | null = null): RiverLines {
  const k = rain ? `${key}|rain:${rain.key}` : key, have = kept.get(k), m = making.get(k);
  if (have && have !== 'working') return have;
  if (m && !m.made) whole(m.steps);
  const r = m?.made ?? whole(mapRivers(grid, rain));
  keep(k, r);
  return r;
}

/**
 * A planet's rivers with the rivers drawn on the map (D220): their courses and tributaries as lines too (for what
 * follows rivers, such as the smart brushes).
 */
export function withDrawnRivers(r: RiverLines | null, drawn: readonly RiverShape[]): RiverLines | null {
  if (!drawn.length) return r;
  const lines: number[][][] = [], ranks: number[] = [];
  for (const d of drawn) {
    lines.push(d.course.map(([x, y]) => [x, y]));
    ranks.push(3);
    for (const b of d.branches) { lines.push(b.line.map(([x, y]) => [x, y])); ranks.push(6); }
  }
  return { lines: { type: 'MultiLineString', coordinates: [...(r?.lines.coordinates ?? []), ...lines] }, ranks: [...(r?.ranks ?? []), ...ranks] };
}
