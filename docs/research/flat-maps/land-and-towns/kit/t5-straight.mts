// Step T5: how the side streets of the two sides of a main road meet it, counted: straight on across it (the two ends
// within 3 m of each other and about the same way), on with a bend (they meet, but turn there), staggered (3 to 18 m
// apart), or in a T (nothing facing it).
//   node t5-straight.mts [case,...]        cases: small-grid small-two small-tangled great-grid great-two great-tangled great-mesh
// Each city is laid out and built here, without the app; `--svg <file>` draws the last one's streets.
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { writeFileSync } from 'node:fs';
const S = join(dirname(fileURLToPath(import.meta.url)), '../../../../../src/'), at = (p: string) => import(S + p);
const { World } = await at('world-model/world.ts'), cmd = await at('domain/commands.ts'), flat = await at('domain/flat.ts'), things = await at('domain/flat-things.ts'), P = await at('domain/flat-town-parts.ts'), T = await at('domain/flat-town-plan.ts'), W = await at('domain/flat-town-ways.ts'), L = await at('domain/flat-layout.ts'), C = await at('domain/flat-town-city.ts'), Q = await at('domain/flat-town-line.ts'), J = await at('domain/flat-town-job.ts');
type Case = { ways: [string, string]; layout?: string; size: number };
const CASES: Record<string, Case> = {
  'small-grid': { ways: ['courts', 'courts'], size: 1 }, 'small-two': { ways: ['courts', 'rows'], size: 1 }, 'small-tangled': { ways: ['old', 'old'], size: 1 },
  'great-grid': { ways: ['courts', 'courts'], layout: 'grid', size: 1.6 }, 'great-two': { ways: ['courts', 'rows'], layout: 'grid', size: 1.6 }, 'great-rows': { ways: ['rows', 'rows'], layout: 'grid', size: 1.6 }, 'great-tangled': { ways: ['old', 'old'], layout: 'grid', size: 1.6 }, 'great-mesh': { ways: ['courts', 'rows'], layout: 'mesh', size: 1.6 },
};
const args = process.argv.slice(2), svgAt = args.indexOf('--svg'), svg = svgAt >= 0 ? args.splice(svgAt, 2)[1] : '', which = (args[0] ?? Object.keys(CASES).join()).split(',');
function make(c: Case) {
  const w = new World(); cmd.seedProject(w, 'Town');
  const k = c.size, id = flat.createFlatPlan(w, { name: 'City', width: 9000 * k, height: 7000 * k, ground: false }).result, made = T.newTown(w, id, P.strokeRings([[-1100 * k, 0], [1100 * k, 100 * k]], 900 * k), c.ways[0]).result, town = 'tn_straight', row = w.get('flat_tile', `${id}#town#${made}`)!;
  cmd.run(w, 'same id', (tx: any) => { tx.remove('flat_tile', row.id); tx.insert('flat_tile', { ...row, id: `${id}#town#${town}` }); });
  T.changeTown(w, id, town, (t: any) => ({ ...t, parts: c.ways[1] !== c.ways[0] ? [{ id: 'p1', name: 'The other', rings: P.strokeRings([[1000 * k, 100 * k]], 1000 * k), way: c.ways[1], dials: { ...W.MIDDLE }, seed: 1 }] : [], ...(c.layout ? { mains: 'layout', layout: { id: c.layout, numbers: { ...L.layoutDefaults(c.layout, 6000), apart: 900 }, seed: 1 } } : {}) }), 'plan');
  if (!c.layout) T.buildTownOnMap(w, id, town, 'all');
  else {
    const t = T.townById(w, id, town)!, ask = C.cityAsk(w, id, t, { laid: Q.keptFrame(w, id, town)?.on ?? null }), frame = C.layCity(ask), run = 'r';
    Q.beginCity(w, id, town, ask, frame, { run });
    const line = new Q.CityLine(w, id, town, ask, frame, { run });
    for (;;) { const job = line.next(w, 0, 0); if (!job) break; const { base: _b, ...asked } = job; line.took(w, job, J.workQuarter(asked), 0); line.step(w, line.ready(0)); }
    line.step(w, line.ready(0, 1e9, true));
  }
  const all: any[] = []; flat.eachThing(w, id, (t: any) => { all.push(t); });
  return all;
}
export function count(all: any[]) {
  const roads = all.filter((t) => t.kind === 'road'), main = roads.filter((t) => String(t.props.pk ?? '').startsWith('m:')).map((t) => things.smoothRoad(t) as number[]), side = roads.filter((t) => !String(t.props.pk ?? '').startsWith('m:'));
  const ends: Array<{ m: number; s: number; left: boolean; ux: number; uy: number; x: number; y: number }> = [];
  for (const t of side) { const g = t.geom as number[]; for (const [x, y, px, py] of [[g[0], g[1], g[2], g[3]], [g[g.length - 2], g[g.length - 1], g[g.length - 4], g[g.length - 3]]]) {
    let bd = 0.8, hit: any = null;
    main.forEach((M, m) => { let s0 = 0; for (let i = 0; i + 3 < M.length; i += 2) { const dx = M[i + 2] - M[i], dy = M[i + 3] - M[i + 1], l = Math.hypot(dx, dy); if (l < 1e-6) continue; const k = Math.max(0, Math.min(1, ((x - M[i]) * dx + (y - M[i + 1]) * dy) / (l * l))), d = Math.hypot(x - M[i] - dx * k, y - M[i + 1] - dy * k); if (d < bd) { bd = d; hit = { m, s: s0 + k * l, left: dx * (py - y) - dy * (px - x) > 0 }; } s0 += l; } });
    if (!hit) continue;
    const l = Math.hypot(x - px, y - py) || 1; ends.push({ ...hit, ux: (x - px) / l, uy: (y - py) / l, x, y });
  } }
  let straight = 0, bent = 0, staggered = 0, tee = 0; const off: number[] = [], said: Array<[number, number, string]> = [];
  for (let m = 0; m < main.length; m++) {
    const a = ends.filter((e) => e.m === m && e.left), b = ends.filter((e) => e.m === m && !e.left), pairs: Array<[number, number, number]> = [];
    a.forEach((e, i) => b.forEach((f, j) => { const d = Math.abs(e.s - f.s); if (d < 18) pairs.push([d, i, j]); }));
    pairs.sort((p, q) => p[0] - q[0]);
    const A = new Set<number>(), B = new Set<number>();
    for (const [d, i, j] of pairs) { if (A.has(i) || B.has(j)) continue; A.add(i); B.add(j); const on = d <= 3 && -(a[i].ux * b[j].ux + a[i].uy * b[j].uy) > 0.9; if (on) straight++; else if (d <= 3) bent++; else staggered++; off.push(d); said.push([a[i].x, a[i].y, on ? '#0a0' : d <= 3 ? '#c8a' : '#d00']); }
    a.forEach((e, i) => { if (!A.has(i)) { tee++; said.push([e.x, e.y, '#06c']); } }); b.forEach((e, j) => { if (!B.has(j)) { tee++; said.push([e.x, e.y, '#06c']); } });
  }
  return { straight, bent, staggered, tee, main, side: side.map((t) => t.geom as number[]), said };
}
for (const name of which) {
  const t0 = performance.now(), all = make(CASES[name]), r = count(all), n = 2 * (r.straight + r.bent + r.staggered) + r.tee;
  console.log(`${name.padEnd(14)} straight on ${String(r.straight).padStart(4)}, with a bend ${String(r.bent).padStart(3)}, staggered ${String(r.staggered).padStart(4)}, in a T ${String(r.tee).padStart(4)} | of ${n} ends ${((200 * r.straight) / n).toFixed(0)} % go straight on | ${r.side.length} side streets, ${all.filter((t) => t.kind === 'building').length} buildings, ${Math.round(performance.now() - t0)} ms`);
  if (svg) { const g = [...r.main, ...r.side].flat(), xs = g.filter((_, i) => i % 2 === 0), ys = g.filter((_, i) => i % 2 === 1), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), line = (l: number[], c: string, s: number) => `<polyline points="${l.map((v, i) => (i % 2 ? (y1 - v).toFixed(1) : (v - x0).toFixed(1))).join(' ')}" fill="none" stroke="${c}" stroke-width="${s}"/>`;
    writeFileSync(svg, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}" width="1700"><rect width="100%" height="100%" fill="#fff"/>${r.side.map((l) => line(l, '#777', 5)).join('')}${r.main.map((l) => line(l, '#e8a33d', 11)).join('')}${r.said.map(([x, y, c]) => `<circle cx="${(x - x0).toFixed(1)}" cy="${(y1 - y).toFixed(1)}" r="11" fill="${c}"/>`).join('')}</svg>`); }
}
