// Step T6 measured without the app: a city laid out and built by side threads, as the app does it.
//   node t6-node.mts <map's width, km> <layout> [helpers] [order: near | far | lot] [what: time | orders | again]
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
const S = join(dirname(fileURLToPath(import.meta.url)), '../../../../../src/'), at = (p: string) => import(S + p);
if (!isMainThread) {
  const { workQuarter } = await at('domain/flat-town-job.ts');
  parentPort!.on('message', (m: any) => { const done = workQuarter(m.job); parentPort!.postMessage({ k: m.k, done }); });
} else {
  const { World } = await at('world-model/world.ts'), cmd = await at('domain/commands.ts'), flat = await at('domain/flat.ts'), G = await at('domain/flat-ground.ts'), P = await at('domain/flat-town-parts.ts'), T = await at('domain/flat-town-plan.ts'), W = await at('domain/flat-town-ways.ts'), C = await at('domain/flat-town-city.ts'), Q = await at('domain/flat-town-line.ts'), L = await at('domain/flat-layout.ts');
  const [, , km = '18', which = 'mesh', helpers = '3', order = 'near', what = 'orders'] = process.argv, m = Number(km) * 1000, N = Number(helpers);
  const pool = Array.from({ length: N }, () => new Worker(fileURLToPath(import.meta.url)));
  const make = (seedOfIds = 'tn_same') => {
    const w = new World(); cmd.seedProject(w, 'Town');
    const id = flat.createFlatPlan(w, { name: 'City', width: m, height: m * 0.75, ground: true }).result;
    G.applyRecipe(w, id, 'coast-west', 7, Math.min(420, m / 60));
    flat.addThings(w, id, [{ kind: 'river', props: { source: 60, mouth: 260 }, geom: [0.45, 0.33, 0.3, 0.2, 0.2, 0.14, 0.05, 0.1, -0.1, 0.02, -0.2, 0.03, -0.33, -0.02].map((v) => v * m) }], 'River');
    const city = P.strokeRings([[-0.17 * m, 0.02 * m], [0.02 * m, 0.05 * m], [0.12 * m, -0.05 * m], [-0.05 * m, -0.08 * m]], 0.27 * m);
    const made = T.newTown(w, id, city, 'lots').result;
    // (The roll is drawn from the city's id: the same id for every city compared.)
    const row = w.get('flat_tile', `${id}#town#${made}`)!; cmd.run(w, 'same id', (tx: any) => { tx.remove('flat_tile', row.id); tx.insert('flat_tile', { ...row, id: `${id}#town#${seedOfIds}` }); });
    const sc = m / 44000, add = (name: string, x: number, y: number, r: number) => T.changeTown(w, id, seedOfIds, (t: any) => ({ ...t, parts: [...t.parts, { id: T.nextPart(t), name, rings: P.strokeRings([[x * sc, y * sc], [(x + r * 0.6) * sc, (y + r * 0.3) * sc]], r * sc), way: W.wayCalled(w, name)?.way.id ?? '', dials: { ...W.MIDDLE }, seed: 1 }] }), 'part');
    for (const [n, x, y, r] of [['Inner blocks', -3000, 0, 5000], ['Downtown', -4500, 1000, 1700], ['Harbour blocks', -10500, -2000, 2200], ['North terraces', 1000, 7500, 3200], ['Estates', 6000, -6500, 2800], ['Closes', 10500, 1500, 2600], ['Old town', -8000, 4500, 1200], ['Lanes', -5500, -8500, 2500]] as any) add(n, x, y, r);
    T.changeTown(w, id, seedOfIds, (t: any) => ({ ...t, mains: 'layout', layout: { id: which, numbers: L.layoutDefaults(which, 0.6 * m), seed: 6 } }), 'layout');
    return { w, id, town: seedOfIds };
  };
  type Made = ReturnType<typeof make>;
  const laid = ({ w, id, town }: Made, o: any = {}) => { const t = T.townById(w, id, town), k = Q.keptFrame(w, id, town), ask = C.cityAsk(w, id, t, { laid: k?.on ?? null, ...o }); return { ask, frame: C.layCity(ask) }; };
  /** A build run to its end (or till `stop` quarters stand). */
  const build = async (c: Made, how: string, o: { again?: string[]; anew?: boolean; stop?: number; helpers?: number; n?: number } = {}) => {
    const { w, id, town } = c, t0 = performance.now(), { ask, frame } = laid(c, { anew: o.anew }), run = `r${Math.random()}`;
    const first = Q.beginCity(w, id, town, ask, frame, { run, anew: o.anew, again: o.again }), t1 = performance.now(), line = new Q.CityLine(w, id, town, ask, frame, { run });
    let own = 0, steps = 0, most = 0, text = 0, busy = 0, helped = 0, failed: Error | null = null;
    const free = pool.slice(0, o.helpers ?? N), jobs = new Map<number, any>();
    let k = 0, lot = 1;
    await new Promise<void>((end) => {
      const spot = (): [number, number] => { if (how === 'near') return [0, 0]; if (how === 'far') return [-1e6, 1e6]; lot = (Math.imul(lot, 1103515245) + 12345) >>> 0; return [((lot >>> 8) % 1000) / 1000 * m - m / 2, ((lot >>> 4) % 777) / 777 * m * 0.75 - m * 0.375]; };
      const turn = () => {
        const a = performance.now();
        while (free.length && !(o.stop && line.built + jobs.size >= o.stop)) { const job = line.next(w, ...spot()); if (!job) break; const h = free.pop()!; busy++; jobs.set(++k, { job, h }); const { base: _b, ...j } = job; h.postMessage({ k, job: j }); }
        const last = o.stop ? !jobs.size : false, sq = line.ready(performance.now(), 2.5e6, last || (!line.waiting && !jobs.size));
        if (sq.length || line.bare) { const s = performance.now(), r = line.step(w, sq); for (const d of r.diffs) text += (d.before?.data?.length ?? 0) + (d.after?.data?.length ?? 0); steps++; most = Math.max(most, performance.now() - s); }
        own += performance.now() - a;
        if (line.over || (last && !line.ready(performance.now(), 1, true).length)) { for (const p of pool) p.removeAllListeners('message'); end(); } else if (!jobs.size) setImmediate(turn);
      };
      for (const p of pool) p.on('message', (r: any) => { const e = jobs.get(r.k); jobs.delete(r.k); free.push(e.h); helped += r.done.ms; const a = performance.now(); line.took(w, e.job, r.done, performance.now()); own += performance.now() - a; turn(); });
      turn();
    }).catch((e) => { failed = e; });
    if (failed) throw failed;
    const secs = (performance.now() - t1) / 1000;
    console.log(`${how}: ${line.built} of ${line.all} quarters, ${(line.area / 1e6).toFixed(0)} km2, ${line.buildings.toLocaleString('en')} buildings, ${line.streets.toLocaleString('en')} streets, ${(line.metres / 1000).toFixed(0)} km; frame ${((t1 - t0) / 1000).toFixed(1)} s, ${secs.toFixed(1)} s building; helpers ${(helped / 1000).toFixed(1)} s; this thread ${(own / 1000).toFixed(2)} s in ${steps} steps, the longest ${most.toFixed(0)} ms; text through the journal ${(text / 1e6).toFixed(0)} M letters`);
    return { line, first, frame };
  };
  const sum = ({ w, id }: Made, not: (t: any) => boolean = () => false) => { let h = 0, n = 0; flat.eachThing(w, id, (t: any) => { if (not(t)) return; const x = JSON.stringify([t.kind, t.layer.replace(/^fl_\w+/, ''), t.name, t.props, t.geom]); let k = 0; for (let i = 0; i < x.length; i++) k = (Math.imul(k, 31) + x.charCodeAt(i)) | 0; h = (h + k) | 0; n++; }); return `${n} things, sum ${h}`; };
  const size = ({ w }: Made) => w.rows('flat_chunk').reduce((s: number, r: any) => s + r.data.length + r.head.length, 0);
  const a = make();
  const r1 = await build(a, order);
  console.log(sum(a), `; ${(size(a) / 1e6).toFixed(1)} M letters, ${(size(a) / r1.line.buildings).toFixed(0)} a building`);
  if (what === 'orders') {
    const b = make(); await build(b, 'far', { helpers: 1 }); const c = make(); await build(c, 'lot', { stop: Math.round(r1.line.all / 2) }); await build(c, 'near');
    const s = [sum(a), sum(b), sum(c)];
    console.log('three orders, one of them stopped half way and gone on with:', s.every((x) => x === s[0]) ? 'THE SAME CITY' : `NOT THE SAME: ${s.join(' / ')}`);
  }
  if (what === 'orders' || what === 'again') {
    // One quarter with another roll: every thing outside it the same; then the same quarter back at its first roll.
    const f = laid(a).frame, q = f.quarters.find((x: any) => x.area > 5e5) ?? f.quarters[0], inside = (t: any) => t.props.q === q.id;
    const out0 = sum(a, inside), in0 = sum(a, (t) => !inside(t)); const r = await build(a, 'near', { again: [q.id] }); const out1 = sum(a, inside), in1 = sum(a, (t) => !inside(t));
    console.log('one quarter again:', r.line.all, 'built; outside it', out0 === out1 ? 'ALL IDENTICAL' : `CHANGED ${out0} / ${out1}`, '; inside', in0 === in1 ? 'the same (!)' : 'another roll');
    // One part another way.
    const other = (t: any) => t.props.fill === `${a.town}.p4`, o0 = sum(a, other); T.changeTown(a.w, a.id, a.town, (t: any) => ({ ...t, parts: t.parts.map((p: any) => (p.id === 'p4' ? { ...p, way: 'courts' } : p)) }), 'way'); const r2 = await build(a, 'near'); const o1 = sum(a, other);
    console.log('one part another way:', r2.line.all, 'quarters built; every other thing', o0 === o1 ? 'IDENTICAL' : `CHANGED ${o0} / ${o1}`);
  }
  for (const p of pool) void p.terminate();
}
