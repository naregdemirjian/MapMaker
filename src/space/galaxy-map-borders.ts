// The powers' grounds on a galaxy's 2D map (D3042): true shapes on the map, by the star maps' own border engine
// (star-borders/generate.ts), which knows no scale. A galaxy's systems are given to it in units of a quarter of what one
// system reaches, so that a galaxy of any size asks of it what a star map does, and what it gives is scaled back here.
import { generateBorders, type BorderInput, type Territory } from '../star-borders/generate.ts';

/** A held system: where it stands (light-years from the galaxy's middle), and whose it is. */
export interface HeldSystem { id: string; x: number; y: number; power: string }
/** A power's ground. Lengths in light-years but where `unit` is named: `win`, `field`, `depth` and `anchor` are the engine's own, in units of `unit` light-years, `h` of them from cell to cell, for the names (star-look/name-path.ts) and the card. */
export interface MapGrounds { unit: number; h: number; grounds: Array<Pick<Territory, 'id' | 'rings' | 'area' | 'anchor' | 'depth' | 'bbox' | 'win' | 'field'>> }

/** What one system reaches, in the engine's units; how the grounds are drawn: how far between two systems of one power they still join, how round, how wide the gap between neighbours (units), how small an island or a hole may be before it goes (square units). */
const REACH = 4, SHAPE = { roundness: 1.2, bridging: 0.8, strength: 1, tidy: 1200 }, GAP = 0.6;

/** The name of no power: the engine's pushes marked with it press on nobody's ground, and only keep the pocket they lie in from being filled. */
const NOBODY = '';
/** What the engine is asked. `reach`: how far a system reaches (light-years: the one the 3D realms are drawn with, scene.ts); `free`: the systems nobody holds: a pocket with one in it stays open, however small. */
export function borderInput(held: readonly HeldSystem[], reach: number, free: ReadonlyArray<{ x: number; y: number }> = []): BorderInput {
  const by = REACH / reach;
  return {
    powers: [...new Set(held.map((s) => s.power))].map((id) => ({ id, reach: REACH, ...SHAPE })),
    stars: held.map((s) => ({ id: s.id, x: s.x * by, y: s.y * by, power: s.power, reach: REACH, strength: 1, occupier: null, rival: null, sector: null })),
    handles: free.map((s) => ({ x: s.x * by, y: s.y * by, power: NOBODY, kind: 'push' as const, radius: 0 })), lines: [], areas: [], gap: GAP, pairs: new Map(),
  };
}

/** The grounds of all powers that hold a system (plain numbers and lists: a worker makes them, galaxy6-view-work.ts). */
export function mapGrounds(held: readonly HeldSystem[], reach: number, free: ReadonlyArray<{ x: number; y: number }> = []): MapGrounds {
  const unit = reach / REACH; if (!held.length) return { unit, h: 1, grounds: [] };
  const r = generateBorders(borderInput(held, reach, free));
  return { unit, h: r.h, grounds: [...r.territories.values()].filter((t) => t.rings.length).map(({ id, rings, area, anchor, depth, bbox, win, field }) => ({ id, rings, area, anchor, depth, bbox, win, field })) };
}
/** By what grounds are kept: the galaxy (where its systems stand), who holds which, and how far one reaches. */
export const groundsKey = (galaxy: string, held: readonly HeldSystem[], reach: number): string => `${galaxy}|${reach}|${held.map((s) => `${s.id}:${s.power}`).sort().join(',')}`;
