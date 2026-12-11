// Continents through a history: blocks of continental crust, land masses and plates at each frame, for several seeds.
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const mesh = meshAt(5), n = mesh.n, KM2 = 4 * Math.PI * 6371 ** 2 / (4 * Math.PI);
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
const top = (a: number[]) => { const s = [...a].sort((x, y) => y - x), all = s.reduce((x, y) => x + y, 0); return s.slice(0, 4).map((x) => Math.round((100 * x) / all)).join('/'); };
const earth = deserialize(readFileSync(process.argv[2]));
{ const land = blocks((c) => earth.heights[c] > 0), cont = blocks((c) => !!earth.continental[c]);
  console.log(`EARTH at the foundation's cells: land masses >1 M km2 ${big(land.area)} (shares ${top(land.area)}), >0.1 M ${big(land.area, 1e5)}; continental blocks >1 M ${big(cont.area)} (shares ${top(cont.area)}), >0.1 M ${big(cont.area, 1e5)}`); }
const seeds = (process.argv[3] ?? '1,2,3,4,5,6,7,8').split(',').map(Number);
for (const seed of seeds) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true };
  const tec = (await new Pipeline(new LocalExecutor()).product('tectonics', def, P)).data as any;
  const F = tec.times.length, line: string[] = [];
  for (let f = 0; f < F; f += 2) {
    const o = f * n, sea = 0;
    const land = blocks((c) => tec.heights[o + c] > sea), cont = blocks((c) => tec.kinds[o + c] === 2);
    const pl = new Map<number, number>(); for (let c = 0; c < n; c++) pl.set(tec.plates[o + c], (pl.get(tec.plates[o + c]) ?? 0) + mesh.area[c]);
    const ps = [...pl.values()].sort((a, b) => b - a), top7 = ps.slice(0, 7).reduce((a, b) => a + b, 0) / tot;
    let la = 0; for (let c = 0; c < n; c++) if (tec.heights[o + c] > sea) la += mesh.area[c];
    line.push(`${Math.round(tec.times[f])}: land ${Math.round((100 * la) / tot)}% masses ${big(land.area)} (${top(land.area)}) blocks ${big(cont.area)} (${top(cont.area)}) plates ${pl.size} top7 ${Math.round(100 * top7)}%`);
  }
  console.log(`SEED ${seed}\n  ` + line.join('\n  '));
  // Today: each great land mass, its crust and the block it stands on.
  const o = (F - 1) * n, land = blocks((c) => tec.heights[o + c] > 0), cont = blocks((c) => tec.kinds[o + c] === 2);
  const rows: string[] = [];
  land.area.forEach((a, k) => { if (a < 1e6) return; let ca = 0, al = 0; const on = new Map<number, number>(), pls = new Set<number>();
    for (let c = 0; c < n; c++) if (land.id[c] === k) { al += mesh.area[c]; pls.add(tec.plates[o + c]); if (tec.kinds[o + c] === 2) { ca += mesh.area[c]; on.set(cont.id[c], (on.get(cont.id[c]) ?? 0) + 1); } }
    const blk = [...on.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? -1;
    rows.push(`${(a / 1e6).toFixed(1)}M (continental ${Math.round((100 * ca) / al)}%, block ${blk}${blk >= 0 ? ' of ' + (cont.area[blk] / 1e6).toFixed(1) + 'M' : ''}, plates ${pls.size})`); });
  console.log('  today: ' + rows.join('; '));
}
