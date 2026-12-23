// The study's four other kinds as the app's own studio designs (galaxy-starts.ts), and their courses: the great arms are the
// app's own (galaxy-shape.ts, galaxy-arms.ts), the short ones by lot.
import { newDesign } from '../../../../src/space/galaxy-design.ts';
import { applyStart, startById } from '../../../../src/space/galaxy-starts.ts';
import { studioShape, type StudioModel } from '../../../../src/space/galaxy-shape.ts';
import { courseAt, strandsOf } from '../../../../src/space/galaxy-arms.ts';
import type { Design6, Make6 } from '../../../../src/space/galaxy6-settings.ts';
import { armsOf, courses6, type Course6 } from '../../../../src/space/galaxy6-courses.ts';

const made = (name: string) => { const s = startById(name)!; return applyStart(newDesign({ radiusLy: s.values.size!, bar: !!s.values.bar, arms: s.values.arms!, pitch: 14, seed: s.values.seed!, systems: 0 } as Parameters<typeof newDesign>[0], 1), s); };
export const modelOf = (name: string): StudioModel => studioShape(made(name));
export function designOf(name: string): Design6 {
  const v = startById(name)!.values;
  return { kind: v.kind!, bar: !!v.bar, arms: v.arms!, size: v.size!, lot: v.seed!, ...(v.fleece !== undefined ? { fleece: v.fleece } : {}), ...(v.birth !== undefined ? { birth: v.birth } : {}) };
}
export function studioCourses(name: string, s: Make6): Course6[] { const m = modelOf(name); return courses6(s, armsOf(m, strandsOf(m), courseAt)); }
