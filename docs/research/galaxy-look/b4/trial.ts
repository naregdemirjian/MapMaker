// What a trial galaxy is made from: the default Milky Way (its arms as they are, everything short by another lot) or, with
// `of`, one of the study's other kinds (b1/designs.ts); `set`: other numbers of its making ({"glow.steep":0.16}). With
// `dials`: a galaxy of the studio's, that kind (or as the studio opens, "studio") with these dials turned (D3020). `start`:
// one of the studio's starting points; `little`: with the card Little galaxies, its values (D3021). `rings`: rings added in
// turn, each with its settings ({"where":1,"birth":2}); `strokes`: painted in turn (`Stroke`); D3023. `vary`:
// one of the six variations of it [round, how different, which]; D3026. `seeds`: other lots ({"look":7}); D3030.
import { designSet, newDesign, setBarHalf, type GalaxyDesign } from '../../../../src/space/galaxy-design.ts';
import { addLittle, setLittle } from '../../../../src/space/galaxy-around.ts';
import { addRing, ringParts, setRing } from '../../../../src/space/galaxy-rings.ts';
import { applyStart, type HowDifferent, startById, variations } from '../../../../src/space/galaxy-starts.ts';
import { addTouch, type Touch } from '../../../../src/space/galaxy-touches.ts';
import { followKind } from '../../../../src/space/galaxy-links.ts';
import { milkyWayPlan, studioPlan, type Plan6 } from '../../../../src/space/galaxy6-plan.ts';
import { MILKY_WAY_6 } from '../../../../src/space/galaxy6-settings.ts';
import { made } from '../b1/designs.ts';

/** A stroke: its brush, and its course: points (light-years); an arc [radius, from, to] (radians); or a spiral [from radius, to radius, first angle, pitch in degrees, so far out or in of it]. */
export type Stroke = Partial<Omit<Touch, 'id'>> & { arc?: [number, number, number]; spiral?: [number, number, number, number, number?] };
export interface Trial { lot?: number; of?: string; set?: Record<string, number>; dials?: Record<string, number>; start?: string; /** (6e) Half the bar's length, as a share of the size. */ barHalf?: number; little?: Record<string, number>; rings?: Array<Record<string, number>>; strokes?: Stroke[]; vary?: [number, HowDifferent, number]; seeds?: Record<string, number> }
const strokeOf = ({ arc, spiral, ...t }: Stroke): Omit<Touch, 'id'> => {
  const n = 48, at = (r: number, a: number): number[] => [Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a))], pts = arc ? Array.from({ length: n + 1 }, (_, i) => at(arc[0], arc[1] + ((arc[2] - arc[1]) * i) / n)).flat()
    : spiral ? Array.from({ length: n + 1 }, (_, i) => { const r = spiral[0] * (spiral[1] / spiral[0]) ** (i / n); return at(r + (spiral[4] ?? 0), spiral[2] + Math.log(r / spiral[0]) / Math.tan((spiral[3] * Math.PI) / 180)); }).flat() : t.pts ?? [0, 0];
  return { what: 'birth', size: 2000, strength: 0.5, soft: 0.5, ...t, pts };
};
/** The studio's galaxy of a trial. */
export function trialDesign(o: Trial): GalaxyDesign {
  let d = !o.of || o.of === 'studio' ? newDesign({ radiusLy: 50000, bar: true, arms: 4, pitch: 14, seed: 7, systems: 0 } as Parameters<typeof newDesign>[0], 1) : made(o.of);
  if (o.start) d = applyStart(d, startById(o.start)!);
  if (o.seeds) d = { ...d, seeds: { ...d.seeds, ...o.seeds } };
  if (o.vary) d = variations(d, o.vary[0], o.vary[1])[o.vary[2]].design;
  if (o.barHalf) { d = { ...d, dials: { ...d.dials } }; setBarHalf(d.dials, o.barHalf); }
  if (o.little) { d = addLittle(d); for (const [k, v] of Object.entries(o.little)) d = setLittle(d, k.startsWith('little') ? k : `little${k[0].toUpperCase()}${k.slice(1)}`, v); }
  for (const [k, v] of Object.entries(o.dials ?? {})) d = k === 'kind' ? followKind(d, v, (dd, key, x) => designSet(dd, key, x, false)) : designSet(d, k, v);
  for (const r of o.rings ?? []) { d = addRing(d, (r.where ?? 1) as 0 | 1 | 2); const id = ringParts(d).at(-1)!.id; for (const [k, v] of Object.entries(r)) if (k !== 'where') d = setRing(d, id, `ring${k[0].toUpperCase()}${k.slice(1)}`, v); }
  for (const t of o.strokes ?? []) d = addTouch(d, strokeOf(t));
  return d;
}
export function milkyWayTrial(o: Trial): Plan6 {
  const p = (o.of && o.of !== 'milky-way') || o.dials || o.start || o.little || o.rings || o.strokes ? studioPlan(trialDesign(o)) : milkyWayPlan({ ...MILKY_WAY_6, ...(o.lot ? { lot: o.lot } : {}) });
  for (const [k, v] of Object.entries(o.set ?? {})) { const way = k.split('.'), last = way.pop()!; (way.reduce((t: any, w) => t[w], p.s) as any)[last] = v; }
  return p;
}
