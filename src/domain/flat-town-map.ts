// The town builder on a map (D8031): what `flat-town.ts` needs is read from the map as plain numbers (a window
// of the ground, the waters, the lines and buildings that stand), and what it builds comes back in the shape a
// fill has, so that it is kept, remembered and changed as a fill is (D407), its things packed by the square
// kilometre.
import type { World } from '../world-model/world.ts';
import { flatOf, seaNow, thingsIn, type Thing } from './flat.ts';
import { heightsOf, type Heights } from './flat-ground.ts';
import { fineWindow } from './flat-grown.ts';
import { roadClass, smoothRoad, riverOutline, bboxOf } from './flat-things.ts';
import { paintOf } from './flat-paint.ts';
import { joinEnds, type FillMade, type Recipe } from './flat-fill.ts';
import { buildTown, townSaid, type TownAsk, type TownGround, type TownLine, type TownMade, type TownNumbers } from './flat-town.ts';

/** Past this much ground a preview shows the streets alone (the buildings come with Keep). */
export const TOWN_PREVIEW_ALL = 4_000_000;

/** What the builder is given for a part: the ground under it and round it, and what is on the map there. `not`: things counted as not there. */
export function townAsk(world: World, spaceId: string, outline: readonly number[], recipe: Recipe, numbers: TownNumbers, seed: number, o: { inset?: number; not?: (t: Thing) => boolean; shown?: (t: Thing) => boolean; stage?: 'streets' | 'all'; only?: string; /** (D8045) Buildings a town built itself, changed or locked by hand since. */ born?: (t: Thing) => boolean; /** (D8080) The ground to build on, where it is not the map's as it is now. */ hs?: Heights } = {}): TownAsk {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) throw new Error('That is not a flat map.');
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 1 < outline.length; i += 2) { box[0] = Math.min(box[0], outline[i]); box[1] = Math.min(box[1], outline[i + 1]); box[2] = Math.max(box[2], outline[i]); box[3] = Math.max(box[3], outline[i + 1]); }
  const pad = 400, wide: [number, number, number, number] = [box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad];
  // The ground: the cells of the map under the part and a little round it, copied.
  const all = f.ground ? o.hs ?? heightsOf(world, spaceId) : null, hs = all && fineWindow(all, wide);
  const ground: TownGround = { x0: 0, y0: 0, cell: 1, cols: 0, rows: 0, h: null, sea: f.ground ? seaNow(f.ground) : 0, waters: [] };
  if (hs) {
    const c0 = Math.max(0, Math.floor((wide[0] - hs.x0) / hs.cell) - 1), c1 = Math.min(hs.cols - 1, Math.ceil((wide[2] - hs.x0) / hs.cell) + 1), r0 = Math.max(0, Math.floor((hs.y0 - wide[3]) / hs.cell) - 1), r1 = Math.min(hs.rows - 1, Math.ceil((hs.y0 - wide[1]) / hs.cell) + 1);
    if (c1 > c0 && r1 > r0) {
      const cols = c1 - c0 + 1, rows = r1 - r0 + 1, h = new Float32Array(cols * rows);
      for (let r = 0; r < rows; r++) h.set(hs.h.subarray((r0 + r) * hs.cols + c0, (r0 + r) * hs.cols + c0 + cols), r * cols);
      Object.assign(ground, { x0: hs.x0 + c0 * hs.cell, y0: hs.y0 - r0 * hs.cell, cell: hs.cell, cols, rows, h });
    }
  }
  const lines: TownLine[] = [], solids: number[][] = [], born: number[][] = [];
  for (const t of thingsIn(world, spaceId, wide)) {
    if (o.not?.(t) || (o.shown && !o.shown(t))) continue;
    if (t.kind === 'lake' && t.geom.length >= 6) ground.waters.push({ ring: t.geom, box: bboxOf(t) });
    else if (t.kind === 'river' && t.geom.length >= 4) ground.waters.push({ ring: riverOutline(t), box: bboxOf(t) });
    else if (t.kind === 'building' && t.geom.length >= 6) (o.born?.(t) ? born : solids).push(t.geom);
    // (D8046) Ground the user drew in the built city: kept free of it from then on.
    else if (o.born && t.kind === 'area' && t.props.room === 1 && t.geom.length >= 6) solids.push(t.geom);
    else if (t.kind === 'road' && t.geom.length >= 4) {
      const k = roadClass(t.props.cls), pk = typeof t.props.pk === 'string' ? t.props.pk : '';
      // (A main street: one the builder laid as such, or a road or main road drawn by hand or by another maker. A
      // side street another part built is none, whatever its kind. A wall, a hedge, a railway may not be crossed.)
      lines.push({ geom: smoothRoad(t), cls: k.id, width: Number(t.props.width ?? k.width), main: k.style === 'road' && (pk ? pk.startsWith('m:') : k.rank >= 5), barrier: k.style !== 'road' && k.style !== 'dash', ...(pk.startsWith('m:') && t.props.fill !== undefined ? { mine: true } : {}) });
    }
  }
  const widths: Record<string, number> = {};
  for (const id of [recipe.street, numbers.main, 'road', 'lane', 'path']) widths[id] = roadClass(id).width;
  return { outline: outline.slice(), recipe, numbers, seed, ground, lines, solids, ...(born.length ? { born } : {}), paint: paintOf(world, spaceId), widths, ...(o.inset ? { edgeHalf: Math.max(0.5, Math.max(0, recipe.fronts) / 2 - o.inset) } : {}), ...(o.stage ? { stage: o.stage } : {}), ...(o.only ? { only: o.only } : {}) };
}

/** What the builder made, as a fill's result: its main streets and side streets as the streets, with what it came to in words. */
export function townAsFill(made: TownMade, streetsOnly = false): FillMade {
  return { streets: [...made.mains, ...made.streets], buildings: made.buildings, blocks: made.blocks, area: made.area, covered: made.covered, usual: 0, cut: false, said: streetsOnly ? `${townSaid({ ...made, buildings: [] }).replace(/^0 buildings, /, '')} The buildings come with Keep.` : townSaid(made) };
}

/**
 * A part tried on the map: built by the town builder from what is there now. `inset`: the outline is a block
 * clicked on the map, so far inside the middles of the roads round it; its streets' ends are carried on to them.
 */
export function townTried(world: World, spaceId: string, outline: readonly number[], recipe: Recipe, numbers: TownNumbers, seed: number, o: { inset?: number; not?: (t: Thing) => boolean; shown?: (t: Thing) => boolean; stage?: 'streets' | 'all' } = {}): FillMade {
  const made = buildTown(townAsk(world, spaceId, outline, recipe, numbers, seed, o)), fill = townAsFill(made, o.stage === 'streets');
  fill.streets = joinEnds(world, spaceId, fill.streets, o.inset ? o.inset + 10 : 20, o.not);
  return fill;
}
