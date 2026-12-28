// Step T7 looked at without the app: cities proposed from templates on several lands, their parts drawn as flat colours
// on one sheet, with what was measured of each (parts in the sea, the harbour's distance from the water, the time).
//   node t7-node.mts <out.html> <what: modern | port | port-town | rolls:<template> | old | one:<template>:<land>:<km> | own:<template>:<land>> [roads]
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { writeFileSync } from 'node:fs';
const S = join(dirname(fileURLToPath(import.meta.url)), '../../../../../src/'), at = (p: string) => import(S + p);
const { World } = await at('world-model/world.ts'), cmd = await at('domain/commands.ts'), flat = await at('domain/flat.ts'), G = await at('domain/flat-ground.ts'), M = await at('domain/flat-town-template.ts'), P = await at('domain/flat-town-parts.ts'), T = await at('domain/flat-town-plan.ts'), C = await at('domain/flat-town-city.ts'), W = await at('domain/flat-town-ways.ts'), O = await at('domain/flat-town-own.ts');
const [, , out = 'out.html', what = 'modern', roads = ''] = process.argv;
const COLOUR: Record<string, string> = { towers: '#6f7a8a', courts: '#c08a5a', rows: '#c9665a', lots: '#a9c68a', closes: '#8fb56f', slabs: '#b7a3cf', lanes: '#dcb878', old: '#8a5a44', walled: '#7a4a3a' };
/** A map so many km wide with a kind of land, a river through it if asked. */
export function land(recipe: string, km: number, o: { seed?: number; relief?: number; river?: boolean; in?: any } = {}) {
  const w = o.in ?? new World(); if (!o.in) cmd.seedProject(w, 'Templates');
  const m = km * 1000, id = flat.createFlatPlan(w, { name: recipe, width: m, height: m * 0.75, ground: true }).result;
  G.applyRecipe(w, id, recipe, o.seed ?? 7, o.relief ?? Math.min(420, m / 100));
  if (o.river) flat.addThings(w, id, [{ kind: 'river', props: { source: m / 900, mouth: m / 200 }, geom: [-0.5, 0.18, -0.36, 0.1, -0.24, 0.12, -0.1, 0.02, 0.02, 0.03, 0.14, -0.07, 0.3, -0.05, 0.5, -0.16].map((v) => v * m) }], 'River');
  return { w, id, m };
}
const cells: string[] = [];
function one(l: ReturnType<typeof land>, tid: string, p: [number, number], across: number, roll = 1, keep = false) {
  const { w, id, m } = l, t = O.templateIn(w, tid), t0 = performance.now(), g = M.templateLand(w, id), made = O.proposeBy(g, t, p, across, roll), ms = performance.now() - t0;
  if (made.no) { cells.push(`<div class="c"><b>${t.name}</b><br>${made.no}</div>`); console.log(t.name, roll, made.no); return; }
  const r = M.proposeTown(w, id, made), town = T.townById(w, id, r.result), parted = T.partedOf(town), hs = G.heightsOf(w, id), sea = 0;
  // How much of each part lies in the sea.
  const wet = new Map<string, [number, number]>(), b = P.ringsBox(town.rings), step = across / 160;
  for (let x = b[0]; x < b[2]; x += step) for (let y = b[1]; y < b[3]; y += step) { const q = parted.at(x, y); if (!q || !P.inRings(town.rings, x, y)) continue; const e = wet.get(q) ?? wet.set(q, [0, 0]).get(q)!; e[1]++; if (G.heightAt(hs, x, y) < sea) e[0]++; }
  const most = [...wet].map(([k, [a, n]]) => [k, a / n] as const).sort((a, c) => c[1] - a[1])[0], tot = [...wet.values()].reduce((s, [a, n]) => [s[0] + a, s[1] + n], [0, 0]);
  const list = town.parts.map((q: any) => `${q.name} (${W.wayById(w, q.way)?.name}) ${((parted.parts.get(q.id)?.area ?? 0) / 1e6).toFixed(across > 5000 ? 1 : 3)}`), rest = (parted.parts.get('rest')?.area ?? 0) / 1e6;
  console.log(`${t.name}, roll ${roll}, ${recipeOf(l)}: ${(made.across / 1000).toFixed(1)} km of ${(across / 1000).toFixed(1)}, ${(P.ringsArea(town.rings) / 1e6).toFixed(1)} km2, ${town.parts.length} parts, the rest ${rest.toFixed(1)}; ${ms.toFixed(0)} ms; plan ${(JSON.stringify(town).length / 1000).toFixed(0)} KB; in the sea ${((100 * tot[0]) / tot[1]).toFixed(1)} %, most ${most?.[0]} ${(100 * (most?.[1] ?? 0)).toFixed(0)} %; ${town.mains} ${town.layout?.id ?? ''} ${made.said}`);
  const bad = town.parts.filter((q: any) => { const c = W.wayCalled(w, q.name); return q.name !== 'Harbour' && c?.way.id !== q.way; }); if (bad.length) console.log('  NAMES THAT CALL ANOTHER WAY:', bad.map((q: any) => q.name));
  const pad = 0.12 * across, x0 = b[0] - pad, y0 = b[1] - pad, sz = Math.max(b[2] - b[0], b[3] - b[1]) + 2 * pad, k = 460 / sz, X = (v: number) => ((v - x0) * k).toFixed(1), Y = (v: number) => (460 - (v - y0) * k).toFixed(1);
  const path = (g: number[], z = true) => { let s = ''; for (let i = 0; i < g.length; i += 2) s += `${i ? 'L' : 'M'}${X(g[i])} ${Y(g[i + 1])}`; return s + (z ? 'Z' : ''); };
  // The land under it: sea blue, heights as shades.
  let shade = ''; const N = 92, lo = hs.min, hi = Math.max(1, hs.max);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + ((i + 0.5) / N) * sz, y = y0 + ((j + 0.5) / N) * sz, h = G.heightAt(hs, x, y), v = Math.round(238 - 70 * Math.max(0, h) / hi); void lo; shade += `<rect x="${((i / N) * 460).toFixed(1)}" y="${(460 - ((j + 1) / N) * 460).toFixed(1)}" width="5.2" height="5.2" fill="${h < sea ? '#9cc3dd' : `rgb(${v},${v},${v - 12})`}"/>`; }
  let body = '';
  for (const [pid, q] of parted.parts) { const way = pid === 'rest' ? town.rest.way : town.parts.find((x: any) => x.id === pid).way, harbour = town.parts.find((x: any) => x.id === pid)?.name === 'Harbour'; body += `<path d="${q.rings.map((g: number[]) => path(g)).join('')}" fill="${harbour ? '#3f6fa8' : COLOUR[way] ?? '#ccc'}" fill-opacity="0.85" fill-rule="evenodd" stroke="#fff" stroke-width="0.7"/>`; }
  for (const rv of g.courses) body += `<path d="${path(rv, false)}" fill="none" stroke="#5f9fd0" stroke-width="2.5"/>`;
  if (roads) { const t1 = performance.now(), f = C.layCity(C.cityAsk(w, id, town, { laid: null })); body += f.roads.map((q: any) => `<path d="${path(q.geom, false)}" fill="none" stroke="#222" stroke-width="${q.cls === 'main' ? 1.5 : 0.6}"/>`).join(''); console.log(`  main roads ${f.roads.length}, ${f.quarters.length} quarters, ${((performance.now() - t1) / 1000).toFixed(1)} s ${f.note}`); }
  body += town.rings.map((g: number[]) => `<path d="${path(g)}" fill="none" stroke="#1a73e8" stroke-width="1.2"/>`).join('') + town.clear.map((g: number[]) => `<path d="${path(g)}" fill="#fff" fill-opacity="0.7" stroke="#444" stroke-dasharray="3 2"/>`).join('');
  if (town.centre) body += `<circle cx="${X(town.centre[0])}" cy="${Y(town.centre[1])}" r="4" fill="none" stroke="#000" stroke-width="1.5"/>`;
  body += `<path d="M${X(p[0])} ${Y(p[1])}m-5 0h10m-5 -5v10" stroke="#e02020" stroke-width="1.5"/>`;
  for (const q of town.parts) { const e = parted.parts.get(q.id); if (e) body += `<text x="${X(e.middle[0])}" y="${Y(e.middle[1])}" text-anchor="middle">${q.name}</text>`; }
  cells.push(`<div class="c"><b>${t.name}</b>, roll ${roll}, ${recipeOf(l)}, ${(made.across / 1000).toFixed(1)} km<svg width="460" height="460" viewBox="0 0 460 460">${shade}${body}</svg><small>${list.join(' · ')} · rest ${rest.toFixed(1)}</small></div>`);
  void m;
  if (keep) return r.result as string;
  cmd.run(w, 'away', (tx: any) => tx.remove('flat_tile', `${id}#town#${r.result}`));
}
const recipeOf = (l: ReturnType<typeof land>) => l.w.get('map_space', l.id).name;
if (what === 'modern') {
  const a = land('hills', 60, { river: true }), b = land('coast-west', 60, { river: true }), big = land('coast-south', 90, { river: true }), v = land('valley', 60, { river: true });
  one(a, 'round', [-4000, 9000], 24000); one(b, 'round', [-9000, 4000], 30000, 2); one(b, 'port', [-9000, 4000], 24000); one(a, 'grid', [2000, 8000], 24000); one(b, 'grid', [2000, 2000], 30000, 3);
  one(big, 'centres', [0, 8000], 44000); one(v, 'river', [0, 3000], 24000); one(a, 'river', [-8000, 0], 20000, 2);
} else if (what === 'port' || what === 'port-town') {
  const k = what === 'port' ? 60 : 8, s = what === 'port' ? 22000 : 1800, m = k * 1000;
  for (const [r, x, y] of [['coast-east', 0.1, 0.05], ['coast-west', -0.1, -0.1], ['coast-north', 0.05, 0.05], ['coast-south', -0.15, 0], ['island', 0.02, 0.05], ['island', 0.2, -0.15]] as const) one(land(r, k), what, [x * m, y * m], s);
  one(land('hills', k, { river: true }), what, [0.05 * m, 0.1 * m], s); one(land('hills', k), what, [0, 0], s);
} else if (what.startsWith('rolls:')) {
  const id = what.slice(6), t = M.templateById(id), l = land(id === 'port' ? 'coast-east' : id === 'port-town' ? 'coast-east' : id === 'hill-town' ? 'mountains' : 'hills', t.old ? 6 : 60, { river: true });
  for (let k = 1; k <= 8; k++) one(l, id, [0.02 * l.m, 0.06 * l.m], t.usual * 1.1, k);
} else if (what === 'old') {
  const a = land('hills', 6, { river: true }), b = land('mountains', 6), c = land('coast-west', 8), d = land('island', 5);
  one(a, 'village', [500, 900], 700); one(a, 'village', [-1200, 1200], 1000, 2); one(b, 'hill-town', [300, 200], 1000); one(b, 'hill-town', [-900, -700], 1300, 2); one(c, 'port-town', [-2000, 0], 1800); one(d, 'port-town', [200, 300], 1500, 2); one(d, 'hill-town', [0, 0], 900); one(d, 'village', [0, 0], 600);
} else if (what.startsWith('own:')) {
  // A city kept as a template on one map, and laid out on others: another coast, half its size, twice, an island, no water at all, other rolls.
  const [, id, r] = what.split(':'), t = M.templateById(id), S0 = t.usual, k = (S0 * 2.6) / 1000, l = land(r, k, { river: true }), kept = one(l, id, [0.02 * l.m, 0.05 * l.m], S0, 3, true) as string;
  const save = O.saveTemplate(l.w, l.id, kept, 'My city'), row = l.w.rows('flat_kind').find((x: any) => x.block === 'town-template'), T0 = save.result;
  console.log(`  kept as ${T0}: ${(row.props.length / 1000).toFixed(0)} KB; water ${JSON.parse(row.props).water ? 'yes' : 'no'}, steepest ${JSON.parse(row.props).steep} %`);
  const all = ['coast-east', 'coast-west', 'coast-south', 'coast-north'].filter((x) => x !== r);
  one(l, T0, [0.02 * l.m, 0.3 * l.m], S0); cells.pop();
  const again = land(r, k, { river: true, in: l.w }); one(again, T0, [0.02 * l.m, 0.05 * l.m], S0);
  one(land(all[0], k, { in: l.w }), T0, [0.05 * l.m, 0], S0); one(land(all[1], k, { in: l.w }), T0, [0.05 * l.m, 0], S0 / 2);
  one(land('island', k, { in: l.w }), T0, [0, 0], S0 * 0.8); const h = land('hills', k, { river: true, in: l.w }); one(h, T0, [0, 0], S0 * 1.5); one(h, T0, [0, 0], S0, 2); one(land(all[0], k, { in: l.w }), T0, [0.05 * l.m, 0], S0, 2);
} else if (what.startsWith('one:')) { const [, id, r, km] = what.split(':'); const l = land(r, Number(km) * 1.7, { river: true }); one(l, id, [0, 0.05 * l.m], Number(km) * 1000); }
writeFileSync(out, `<meta charset="utf-8"><style>body{margin:8px;font:12px sans-serif;display:flex;flex-wrap:wrap;gap:10px;width:1916px}.c{width:462px}svg{display:block;border:1px solid #888}text{font:600 10px sans-serif;paint-order:stroke;stroke:#fff;stroke-width:3px}small{color:#444}</style>${cells.join('')}`);
