// T5 (D8049): hooks and stubs in the main roads of cities by lot (a layout, one to four parts): a main road whose last
// leg, shorter than 300 m, turns off by more than 60 degrees from the way it came; a main road shorter than 200 m in all;
// a road broken off where it only crosses another at a slant.
//   node docs/research/flat-maps/land-and-towns/kit/t5-hooks.mts [first] [last] [a folder for the nets as JSON]
import { writeFileSync } from 'node:fs';
import { World } from '../../../../../src/world-model/world.ts';
import * as cmd from '../../../../../src/domain/commands.ts';
import { createFlatPlan } from '../../../../../src/domain/flat.ts';
import { layCity, cityAsk, layoutForCity } from '../../../../../src/domain/flat-town-city.ts';
import { strokeRings } from '../../../../../src/domain/flat-town-parts.ts';
import { changeTown, lineLen, newTown, partedOf, townById } from '../../../../../src/domain/flat-town-plan.ts';
import { MIDDLE } from '../../../../../src/domain/flat-town-ways.ts';

const from = Number(process.argv[2] ?? 1), to = Number(process.argv[3] ?? 60), folder = process.argv[4];
const rnd = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** The turn at a road's last corner before an end, where the leg after it is short. */
function hooked(g0: readonly number[], end: boolean): boolean {
  const g: number[] = []; for (let i = 0; i < g0.length; i += 2) { const k = end ? g0.length - 2 - i : i; g.push(g0[k], g0[k + 1]); }
  let leg = 0;
  for (let i = 2; i + 3 < g.length; i += 2) {
    leg += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]);
    if (leg > 300) return false;
    let k = i + 2, l = 0; for (; k + 3 < g.length && (l += Math.hypot(g[k] - g[k - 2], g[k + 1] - g[k - 1])) < 30; k += 2);
    const ax = g[i] - g[0], ay = g[i + 1] - g[1], bx = g[k] - g[i], by = g[k + 1] - g[i + 1], c = (ax * bx + ay * by) / ((Math.hypot(ax, ay) || 1) * (Math.hypot(bx, by) || 1));
    if (Math.hypot(ax, ay) > 6 && c < 0.5) return true;
  }
  return false;
}
const all = { cities: 0, roads: 0, km: 0, hooks: 0, stubs: 0, own: 0, parts: 0 };
for (let seed = from; seed <= to; seed++) {
  const r = rnd(seed * 104729), w = new World(); cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'City', width: 16000, height: 12000, ground: false }).result, L = 1200 + 2500 * r(), size = 1500 + 2500 * r();
  const town = newTown(w, id, strokeRings([[-L, -500 + 1000 * r()], [L, -500 + 1000 * r()]], size), 'courts').result, n = 1 + Math.floor(r() * 4);
  const parts = Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Part ${i + 1}`, rings: strokeRings([[-L + 2 * L * r(), -size / 2 + size * r()], [-L + 2 * L * r(), -size / 2 + size * r()]], 250 + 900 * r() * r()), way: 'rows', dials: { ...MIDDLE }, seed: i + 1 }));
  const lay = (['grid', 'rings', 'grown', 'mesh', 'sectors'] as const)[Math.floor(r() * 5)];
  changeTown(w, id, town, (t) => ({ ...t, parts, mains: 'layout', layout: { id: lay, numbers: layoutForCity(lay, 2 * L + size), seed } }), 'parts');
  const t = townById(w, id, town)!, f = layCity(cityAsk(w, id, t, { anew: true, laid: null })), roads = f.lines.filter((l) => l.pk?.startsWith('m:') && l.geom.length >= 4);
  all.cities++; all.roads += roads.length;
  for (const l of roads) { const m = lineLen(l.geom); all.km += m / 1000; if (m < 200) all.stubs++; for (const e of [false, true]) if (hooked(l.geom, e)) all.hooks++; }
  const P = partedOf(t);
  for (const [p, g] of P.parts) { all.parts += g.area; all.own += Math.min(g.area, f.quarters.filter((q) => q.part === p).reduce((s, q) => s + q.area, 0)); }
  if (folder) writeFileSync(`${folder}/hooks-${String(seed).padStart(3, '0')}.json`, JSON.stringify({ rings: t.rings, part: lay, seams: P.seams, faces: f.quarters, bounds: f.lines.map((l) => ({ geom: l.geom, pk: l.pk ?? 'map' })), roads: [], loose: [] }));
}
console.log(`${all.cities} cities, ${all.roads} main roads, ${Math.round(all.km)} km: ${all.hooks} ends hooked, ${all.stubs} roads under 200 m; ground in quarters of its own part ${(100 * all.own / all.parts).toFixed(1)} %`);
