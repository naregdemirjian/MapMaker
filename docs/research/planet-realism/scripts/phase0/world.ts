// Phase 0 of the foundation plan: the yardstick's numbers at the world's size, from the plate history itself (the
// foundation's cells of 240 km): plates, blocks of continental crust and land masses, today and through the history.
// As ../foundation/hist.ts, with one line of JSON for each planet. A plate here is what moves as one: the history's
// own plates welded or captured to another move with it and are counted with it (hist.ts counted each apart; `pieces`
// here).
//   node world.ts <out.json> <seeds, e.g. 1,2,...,16> [mesh level, 5]
import { writeFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const level = Number(process.argv[4] ?? 5), mesh = meshAt(level), n = mesh.n;
let tot = 0; for (let c = 0; c < n; c++) tot += mesh.area[c];
const km2 = (a: number) => (a / tot) * 510.1e6;
function blocks(inside: (c: number) => boolean): { id: Int32Array; area: number[] } {
  const id = new Int32Array(n).fill(-1), area: number[] = [];
  for (let s = 0; s < n; s++) {
    if (id[s] >= 0 || !inside(s)) continue;
    const k = area.length; let a = 0; const st = [s]; id[s] = k;
    while (st.length) { const c = st.pop()!; a += mesh.area[c]; for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const j = mesh.nbr[e]; if (id[j] < 0 && inside(j)) { id[j] = k; st.push(j); } } }
    area.push(km2(a));
  }
  return { id, area };
}
const big = (a: number[], t = 1e6) => a.filter((x) => x > t).length;
const share = (a: number[], k: number) => { const s = [...a].sort((x, y) => y - x), all = s.reduce((x, y) => x + y, 0); return Math.round((1000 * s.slice(0, k).reduce((x, y) => x + y, 0)) / all) / 10; };
const out: any[] = [];
for (const seed of (process.argv[3] ?? '1').split(',').map(Number)) {
  const def = newDefinition('earthlike', seed), P = { level, durationMyr: 500, frameEveryMyr: 25, sea: true }, t0 = performance.now();
  const tec = (await new Pipeline(new LocalExecutor()).product('tectonics', def, P)).data as any, secs = (performance.now() - t0) / 1000;
  const F = tec.times.length, frames: any[] = [];
  for (let f = 0; f < F; f++) {
    const o = f * n, land = blocks((c) => tec.heights[o + c] > 0), cont = blocks((c) => tec.kinds[o + c] === 2);
    // (Plates that turn about the same pole at the same rate are one.)
    const rot = tec.frameRotations[f], unit = (p: number) => `${rot[8 * p + 4].toPrecision(9)},${rot[8 * p + 5].toPrecision(9)},${rot[8 * p + 6].toPrecision(9)}`;
    const pl = new Map<string, number>(), pieces = new Set<number>();
    for (let c = 0; c < n; c++) { const k = unit(tec.plates[o + c]); pieces.add(tec.plates[o + c]); pl.set(k, (pl.get(k) ?? 0) + km2(mesh.area[c])); }
    const ps = [...pl.values()];
    // Plates under the greatest land mass (those holding a twentieth of it or more).
    const g = land.area.indexOf(Math.max(...land.area)), under = new Map<string, number>();
    for (let c = 0; c < n; c++) if (land.id[c] === g) { const k = unit(tec.plates[o + c]); under.set(k, (under.get(k) ?? 0) + km2(mesh.area[c])); }
    frames.push({ myr: Math.round(tec.times[f]), pieces: pieces.size, plates: ps.length, plates1M: big(ps), top7: share(ps, 7), blocks1M: big(cont.area), masses1M: big(land.area), top2land: share(land.area, 2),
      platesUnderGreatest: [...under.values()].filter((a) => a > 0.05 * land.area[g]).length });
  }
  const today = frames[F - 1], mean = (k: string) => Math.round((10 * frames.reduce((s, x) => s + x[k], 0)) / F) / 10;
  const row = { seed, seconds: Math.round(secs), today, mean: { pieces: mean('pieces'), plates: mean('plates'), plates1M: mean('plates1M'), top7: mean('top7'), blocks1M: mean('blocks1M'), masses1M: mean('masses1M') }, start: frames[0] };
  out.push(row); console.log(JSON.stringify(row));
}
writeFileSync(process.argv[2], JSON.stringify(out));
