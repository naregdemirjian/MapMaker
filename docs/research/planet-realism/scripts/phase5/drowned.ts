// The continents' crust under the sea, at the foundation's cells: how deep it lies. A planet's (its history's last
// picture) beside the Earth's (earth-src.bin: its true heights at the cells, its continental crust).
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const mesh = meshAt(5), n = mesh.n, B = [0, 200, 500, 1500, 3000, 1e9];
const tally = (h: (c: number) => number, cont: (c: number) => boolean) => {
  let sea = 0, crust = 0, all = 0; const by = [0, 0, 0, 0, 0];
  for (let c = 0; c < n; c++) { const a = mesh.area[c]; all += a; if (cont(c)) crust += a; if (h(c) >= 0) continue; sea += a; if (!cont(c)) continue; by[B.findIndex((b, i) => -h(c) >= b && -h(c) < B[i + 1])] += a; }
  return { crust: (100 * crust) / all, by: by.map((x) => (100 * x) / sea) };
};
const earth = deserialize(readFileSync(process.argv[2]));
const e = tally((c) => earth.heights[c], (c) => !!earth.continental[c]);
console.log(`the Earth: continental crust ${e.crust.toFixed(0)} % of the planet; of the sea, continental crust lying 0-200, 200-500, 500-1,500, 1,500-3,000, deeper: ${e.by.map((x) => x.toFixed(1)).join(', ')} %`);
const rows: number[][] = [], crusts: number[] = [];
for (const seed of process.argv.slice(3).map(Number)) {
  const t = (await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any;
  const F = t.times.length - 1, r = tally((c) => t.heights[F * n + c], (c) => t.kinds[F * n + c] === 2);
  rows.push(r.by); crusts.push(r.crust);
}
const mid = (v: number[]) => v.slice().sort((a, b) => a - b)[v.length >> 1];
console.log(`${rows.length} planets, the middles: continental crust ${mid(crusts).toFixed(0)} %; of the sea: ${[0, 1, 2, 3, 4].map((k) => mid(rows.map((r) => r[k])).toFixed(1)).join(', ')} %`);
