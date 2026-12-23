// The study's four other kinds as the app's own studio designs (galaxy-starts.ts), and all five galaxies' plans by name.
import { newDesign, type GalaxyDesign } from '../../../../src/space/galaxy-design.ts';
import { applyStart, startById } from '../../../../src/space/galaxy-starts.ts';
import { milkyWayPlan, studioPlan, type Plan6 } from '../../../../src/space/galaxy6-plan.ts';

export const made = (name: string): GalaxyDesign => { const s = startById(name)!; return applyStart(newDesign({ radiusLy: s.values.size!, bar: !!s.values.bar, arms: s.values.arms!, pitch: 14, seed: s.values.seed!, systems: 0 } as Parameters<typeof newDesign>[0], 1), s); };
export const planOf = (name: string): Plan6 => (name === 'milky-way' ? milkyWayPlan() : studioPlan(made(name)));
