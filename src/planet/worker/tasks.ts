// What the planetary engine's workers can be asked to do (Stage 14, D152). The same functions run in the
// interface's thread when no workers are wanted (LocalExecutor) and in Node for tests.
import { STAGES, type ProductData } from '../pipeline/stages.ts';
import { galaxyPainter, type GalaxyPictureSpec } from '../../space/galaxy-picture.ts';
import { GALAXY6_TASKS } from '../../space/galaxy6-view-work.ts';
import { makeTile, makeTop, type DetailSource, type TileJob } from '../detail/levels.ts';
import { reliefTile, reliefTop, type ReliefJob, type ReliefSource } from '../detail/relief.ts';
import { reliefBase, groundBase, groundBaseRows, spreadColours, climateAtSea, type CoverPicture } from '../detail/relief-map.ts';
import { groundTile, frozenSea, type GroundJob, type FrozenSea } from '../detail/ground.ts';
import { finePattern, type EarthPattern } from '../detail/pattern.ts';
import { reliefWater, waterHeights, type ReliefWater } from '../detail/water.ts';
import { lakeCells, lakeShapes } from '../detail/lakes.ts';
import { faceCells } from '../detail/cube.ts';
import type { GroundSource } from '../detail/ground.ts';
import { riversOf, riverCorridor, RIVER_BELT_FINE, type RiverRain } from '../../terrain/rivers.ts';
import type { ElevationGrid } from '../../terrain/grid.ts';

export type Progress = (done: number, total: number) => void;

export const TASKS: Record<string, (args: never, progress: Progress) => unknown> = {
  /** Answers at once (to check a worker is alive). */
  ping: () => 'pong',
  /** Runs a stage (or one part of it). */
  stage: (args: { stage: string; inputs: ProductData; deps: Record<string, ProductData>; range?: [number, number]; hints?: Record<string, ProductData> }, progress: Progress) => {
    const s = STAGES[args.stage];
    if (!s) throw new Error(`No stage called ${args.stage}`);
    return s.run(args.inputs, args.deps, { progress, ...(args.hints ? { hints: args.hints } : {}) }, args.range);
  },
  /** A tile of a planet's detailed map (D272), and how long it took here. */
  detailTile: (job: TileJob) => { const t0 = performance.now(); const r = makeTile(job); return { ...r, seconds: (performance.now() - t0) / 1000 }; },
  /** The whole planet at the detailed map's coarsest level (D272), and how long it took here. */
  detailTop: (args: { src: DetailSource; steps?: number }) => { const t0 = performance.now(); const r = makeTop(args.src, args.steps); return { ...r, seconds: (performance.now() - t0) / 1000 }; },
  /** A tile of a planet's relief (D276, before its joins are blended), and how long it took here. */
  reliefTile: (job: ReliefJob) => { const t0 = performance.now(); const r = reliefTile(job); return { ...r, seconds: (performance.now() - t0) / 1000 }; },
  /** The whole planet's relief at the detailed map's coarsest level (D276), and how long it took here. */
  reliefTop: (args: { src: ReliefSource; steps?: number }) => { const t0 = performance.now(); const r = reliefTop(args.src, args.steps); return { ...r, seconds: (performance.now() - t0) / 1000 }; },
  /** The whole planet's picture of its relief for its map (D277); (D432) of its pixels in `only` alone, where given. */
  reliefBase: (args: { radiusKm: number; N: number; data: Int16Array; noSea: boolean; rows?: [number, number]; width?: number; height?: number; only?: Uint8Array }) => reliefBase({ radiusKm: args.radiusKm, N: args.N, data: args.data, ...(args.noSea ? { noSea: true } : {}) }, args.width, args.height, args.rows, args.only ?? null),
  /** A relief tile's ground (D278): its land colours (D279: for the map). */
  groundTile: (job: GroundJob) => groundTile(job),
  /** The relief's water (D281): its lakes at about 20 km, from the relief's heights (its faces at `level`), or from the heights at the water's level given (High's, D284). */
  reliefWater: (args: { src: GroundSource; data?: Int16Array; level?: number; heights?: ArrayLike<number> }) => reliefWater(args.src, args.heights ?? waterHeights(args.data!, args.level!)),
  /**
   * (D338) The relief's water as `reliefWater` gives it, and with it its lakes as shapes for its map: the cells of the
   * relief (`data`, at `level`, before any lake is laid into them) that its ground lays as lakes, outlined. (D432)
   * `water`: the water itself where it is worked out already (High's, refined from the relief at 5 km made this
   * session: that relief's), only its lakes' shapes made here.
   */
  reliefLakes: (args: { src: GroundSource; data: Int16Array; level: number; heights?: ArrayLike<number>; water?: ReliefWater }) => {
    const water = args.water ?? reliefWater(args.src, args.heights ?? waterHeights(args.data, args.level));
    return { water, shapes: lakeShapes(lakeCells(args.src, args.data, args.level, water), faceCells(args.level), args.src.radiusKm) };
  },
  /** The whole planet's picture of its ground for its map (D279). */
  groundBase: (args: { radiusKm: number; N: number; data: Int16Array; ground: Uint8Array; noSea: boolean; cover?: CoverPicture | null; frozenSea?: FrozenSea; width?: number; height?: number }) =>
    groundBase({ radiusKm: args.radiusKm, N: args.N, data: args.data, ground: args.ground, ...(args.noSea ? { noSea: true } : {}), ...(args.frozenSea ? { frozenSea: args.frozenSea } : {}) }, args.cover ?? null, args.width, args.height),
  /** (D345) Some rows of the whole planet's picture of its ground, before the land's colours are carried out over the sea. */
  groundBaseRows: (args: { radiusKm: number; N: number; data: Int16Array; ground: Uint8Array; noSea: boolean; frozenSea?: FrozenSea; rows: [number, number]; width?: number; height?: number }) =>
    groundBaseRows({ radiusKm: args.radiusKm, N: args.N, data: args.data, ground: args.ground, ...(args.noSea ? { noSea: true } : {}), ...(args.frozenSea ? { frozenSea: args.frozenSea } : {}) }, null, args.rows, args.width, args.height),
  /** (D352) The land's fine pattern seen from space, for a planet's whole picture of its ground and heights (detail/pattern.ts). */
  finePattern: (args: { pixels: Uint8Array; heights: ArrayLike<number>; earth: EarthPattern; seed: number; none?: Uint8Array | null }) =>
    ({ pattern: finePattern(args.pixels, 4, args.heights, args.earth, args.seed, args.none ?? null) }),
  /** (D345) The land's colours carried out over the sea of a whole picture made in bands. */
  coloursSpread: (args: { pixels: Uint8Array; has: Uint8Array; width: number; height: number }) => { spreadColours(args.pixels, args.has, args.width, args.height, true); return { width: args.width, height: args.height, pixels: args.pixels }; },
  /** (Map Studio, D4036) The sea of whole pictures of a planet's ground (one, or with its fine pattern too) in the colours its climate would give land there. */
  climateAtSea: (args: { pictures: Uint8Array[]; heights: ArrayLike<number>; width: number; height: number; radiusKm: number; cover: CoverPicture }) => {
    const { width, height, heights } = args;
    for (const px of args.pictures) climateAtSea(px, (k) => heights[k] > 0, { width, height, west: -180, north: 90, dLon: 360 / width, dLat: 180 / height }, args.radiusKm, args.cover, true);
    return { pictures: args.pictures };
  },
  /**
   * (D293) The land a planet's rivers water: its rivers as its map draws them (down its relief's whole picture, by the water that runs off its land), and their belts.
   * (D346) Along the lines the map lays for them (D337: evenly through their cells; not from cell to cell, which drew a belt in steps), twice as fine as the heights.
   */
  riverCorridor: (args: { grid: ElevationGrid; rain: RiverRain; radiusKm: number }) => ({ width: args.grid.width * RIVER_BELT_FINE, height: args.grid.height * RIVER_BELT_FINE, data: riverCorridor(args.grid, riversOf(args.grid, undefined, args.rain, true), args.radiusKm, RIVER_BELT_FINE) }),
  /** (D291) Where a planet's sea lies frozen, read smoothly of its foundation's climate: the alpha of its ground's pictures. */
  frozenSea: (args: { meshLevel: number; frozen: Float32Array; height: Float32Array; noSea: boolean; thin: boolean }) => frozenSea({ meshLevel: args.meshLevel, frozen: args.frozen, height: args.height, noSea: args.noSea, world: { thin: args.thin } }),
  /** Paints rows of a galaxy's picture (D193): the same pool of workers, nothing of the planetary engine. */
  galaxyRows: (args: { spec: GalaxyPictureSpec; y0: number; y1: number }) => galaxyPainter(args.spec).rows(args.y0, args.y1),
  // (D3011) The processor's part of a galaxy of look 6.
  ...GALAXY6_TASKS,
};

export async function runTask(task: string, args: unknown, progress: Progress): Promise<unknown> {
  const f = TASKS[task] as ((args: unknown, progress: Progress) => unknown) | undefined;
  if (!f) throw new Error(`No task called ${task}`);
  return f(args, progress);
}
