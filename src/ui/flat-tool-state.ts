// What the Build tool of a flat map (D381) holds between uses: the step worked on and each step's options.
import type { BuildStep } from '../domain/flat.ts';
import type { GroundBrush, GroundRecipe } from '../domain/flat-ground.ts';

export interface FlatToolState {
  step: BuildStep;
  ground: { mode: 'brush' | 'make'; brush: GroundBrush; radius: number; strength: number; recipe: GroundRecipe; seed: number; relief: number };
  water: { mode: 'river' | 'stream' | 'lake' | 'draw-lake'; follow: 'downhill' | 'line'; source: number; mouth: number; carve: number; rise: number };
  land: { cover: string };
  roads: { mode: 'road' | 'grid'; cls: string; width: number; straight: boolean; join: boolean; bridges: boolean; spacing: number; angle: number };
  buildings: { mode: 'draw' | 'block' | 'along'; cls: string; frontage: number; depth: number; gap: number };
  symbols: { sym: string; size: number };
  names: { nk: string; text: string };
  pictures: { mode: 'ground' | 'screen' | 'pin' | 'trace'; file: string; opacity: number; blend: string };
}

export const DEFAULT_FLAT_TOOL: FlatToolState = {
  step: 'ground',
  ground: { mode: 'make', brush: 'raise', radius: 150, strength: 10, recipe: 'hills', seed: 1, relief: 60 },
  water: { mode: 'river', follow: 'downhill', source: 2, mouth: 24, carve: 0, rise: 3 },
  land: { cover: 'wood' },
  roads: { mode: 'road', cls: 'road', width: 8, straight: false, join: true, bridges: true, spacing: 70, angle: 0 },
  buildings: { mode: 'along', cls: 'house', frontage: 9, depth: 11, gap: 3 },
  symbols: { sym: 'religious-christian', size: 0 },
  names: { nk: 'town', text: '' },
  pictures: { mode: 'ground', file: '', opacity: 1, blend: 'source-over' },
};
