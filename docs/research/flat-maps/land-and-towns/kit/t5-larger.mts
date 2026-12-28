// Step T5: built cities painted larger, by lot: how many of the old streets and houses are the very same after it.
//   node --disable-warning=ExperimentalWarning t5-larger.mts [first] [last] [small|great|all] [folder for the ones that changed]
import { mkdirSync, writeFileSync } from 'node:fs';
const src = new URL('../../../../../src/', import.meta.url).href, load = (f: string) => import(`${src}${f}`);
const { World } = await load('world-model/world.ts'), cmd = await load('domain/commands.ts'), { createFlatPlan, eachThing } = await load('domain/flat.ts'), { layoutDefaults } = await load('domain/flat-layout.ts'), { MIDDLE } = await load('domain/flat-town-ways.ts');
const { ringsWith, strokeRings } = await load('domain/flat-town-parts.ts'), P = await load('domain/flat-town-plan.ts'), { cityAsk, layCity } = await load('domain/flat-town-city.ts'), { beginCity, CityLine, keptFrame, quartersToDo } = await load('domain/flat-town-line.ts'), { workQuarter } = await load('domain/flat-town-job.ts');
const [from = 1, to = 30] = process.argv.slice(2).map(Number), which = process.argv[4] ?? 'all', folder = process.argv[5];
const lot = (seed: number) => { let a = seed * 2654435761 >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const things = (w: unknown, id: string) => { const l: any[] = []; eachThing(w, id, (t: any) => { if (t.kind === 'road' || t.kind === 'building') l.push(t); }); return l; }, said = (t: any) => `${t.kind}|${t.geom.join()}|${t.props.cls ?? ''}|${t.props.fill ?? ''}`;
let all = 0, same = 0, cities = 0, whole = 0, again = 0;
for (let n = from; n <= to; n++) for (const great of which === 'all' ? [false, true] : [which === 'great']) {
  const R = lot(n * 2 + (great ? 1 : 0)), w = new World(), pick = <T>(l: readonly T[]) => l[Math.floor(R() * l.length)];
  cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'City', width: 9000, height: 7000, ground: false }).result, line: Array<[number, number]> = [[-1500 + 700 * R(), -500 + 1000 * R()], [-200 + 500 * R(), -400 + 800 * R()], [700 + 800 * R(), -500 + 1000 * R()]];
  const town = P.newTown(w, id, strokeRings(line, 420 + 350 * R()), pick(['courts', 'rows', 'courts'])).result, now = () => P.townById(w, id, town);
  P.changeTown(w, id, town, (t: any) => ({ ...t, edge: R() < 0.15, parts: R() < 0.7 ? [{ id: 'p1', name: 'Terraces', rings: strokeRings([[-700 + 1400 * R(), -400 + 800 * R()]], 220 + 300 * R()), way: pick(['rows', 'old', 'rows']), dials: { ...MIDDLE }, seed: 1 }] : [], ...(great ? { mains: 'layout', layout: { id: pick(['grid', 'rings', 'grown', 'mesh']), numbers: {}, seed: n } } : { mains: pick(['auto', 'middle', 'grid', 'none']) }) }), 'plan');
  if (great) P.changeTown(w, id, town, (t: any) => ({ ...t, layout: { ...t.layout, numbers: { ...layoutDefaults(t.layout.id, 4000), apart: 700 + 500 * R() } } }), 'layout');
  const build = () => {
    if (!great) { const t = now(), parted = P.partedOf(t), ids = P.partsWithGround(t, parted).filter((p: string) => P.stateOf(w, t, p, parted) !== 'built'); if (ids.length) P.buildTownOnMap(w, id, town, ids, { grow: true }); return ids.length; }
    const ask = cityAsk(w, id, now(), { laid: keptFrame(w, id, town)?.on ?? null }), f = layCity(ask), todo = quartersToDo(w, id, town, f).length;
    beginCity(w, id, town, ask, f, { run: 'x' });
    const after = cityAsk(w, id, now(), { laid: keptFrame(w, id, town).on }), l = new CityLine(w, id, town, after, layCity(after), { run: 'x' });
    for (;;) { const job = l.next(w, 0, 0); if (job) { l.took(w, job, workQuarter(job), 0); continue; } const ready = l.ready(0, 1e9, true); if (ready.length || l.bare) { l.step(w, ready); continue; } break; }
    return todo;
  };
  build();
  // (One to three strokes, each beginning in the city and built before the next.)
  for (let k = 0, m = 1 + Math.floor(3 * R()); k < m; k++) {
    const was = things(w, id), had = now().rings, g = had[0], i = 2 * Math.floor((R() * g.length) / 2), x = g[i], y = g[i + 1], a = 2 * Math.PI * R(), L = 900 * R(), r = 60 + 500 * R() ** 2;
    P.changeTown(w, id, town, (t: any) => ({ ...t, rings: ringsWith(t.rings, strokeRings([[x, y], [x + L * Math.cos(a), y + L * Math.sin(a)]], r)) }), 'larger');
    build();
    const left = new Set(things(w, id).map(said)), lost = was.filter((t) => !left.has(said(t)));
    all += was.length; same += was.length - lost.length; cities++; if (!lost.length) whole++;
    if (build()) again++;
    if (lost.length) {
      const by = new Map<string, number>(); for (const t of lost) { const q = `${t.kind} ${t.props.fill?.split('.')[1]} ${t.props.q ?? ''}`; by.set(q, (by.get(q) ?? 0) + 1); }
      console.log(`${great ? 'great' : 'small'} ${n}, stroke ${k + 1}: ${lost.length} of ${was.length} old things changed:`, [...by].map((e) => e.join(': ')).join('; ').slice(0, 300));
      if (folder) { mkdirSync(folder, { recursive: true }); const o = new Set(was.map(said)); writeFileSync(`${folder}/${great ? 'great' : 'small'}-${n}-${k + 1}.json`, JSON.stringify({ rings: now().rings, old: had, things: things(w, id).map((t) => ({ k: t.kind, g: t.geom, w: t.kind === 'road' ? 7 : 0, m: String(t.props.pk ?? '').slice(0, 3), o: o.has(said(t)) ? 1 : 0 })), lost: lost.map((t) => t.geom) })); }
    }
  }
}
console.log(`${cities} times painted larger: ${whole} with every old thing the very same; ${same.toLocaleString('en')} of ${all.toLocaleString('en')} old things (${((100 * same) / all).toFixed(3)} %); ${again} had something to build still after the build`);
