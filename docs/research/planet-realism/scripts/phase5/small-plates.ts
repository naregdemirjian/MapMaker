// A planet's plates today by size, as inner-blocks.py reads the Earth's: a plate is what moves as one (D299); great from
// 10 million km2, middle from 1 million, small below. For each planet: how many of each, their share of the surface,
// the boundaries by the smaller plate's size (thousand km; the speed across, km a Myr), within continents (continental
// crust both sides) and elsewhere; and each cell's kind of plate, for the shapes (inner-blocks.py <name>=<file>).
//   [MM_ROOT=<copy>] node small-plates.ts <out folder> <seeds, e.g. 1,2,...,16>     (writes <out folder>/plates-<seed>.json)
import { writeFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { regimeVigor } = await import(`${R0}/src/planet/tectonics/step.ts`);
const mesh = meshAt(5), n = mesh.n, R = 6371;
let tot = 0; for (let c = 0; c < n; c++) tot += mesh.area[c];
const km2 = (a: number) => (a / tot) * 510.1e6;
const mid = (v: Array<[number, number]>) => { if (!v.length) return 0; v.sort((a, b) => a[1] - b[1]); const all = v.reduce((s, x) => s + x[0], 0); let s = 0; for (const x of v) { s += x[0]; if (s >= all / 2) return x[1]; } return 0; };
const sums: number[][] = [];
for (const seed of (process.argv[3] ?? '1').split(',').map(Number)) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true };
  const tec = (await new Pipeline(new LocalExecutor()).product('tectonics', def, P)).data as any;
  const F = tec.times.length, o = (F - 1) * n, rot = tec.frameRotations[F - 1];
  const vigor = regimeVigor({ params: tec.params, time: tec.times[0] } as any);
  const key = (p: number) => `${rot[8 * p + 4].toPrecision(9)},${rot[8 * p + 5].toPrecision(9)},${rot[8 * p + 6].toPrecision(9)}`;
  const ids = new Map<string, number>(), area: number[] = [], of = new Int32Array(n), om: number[][] = [];
  for (let c = 0; c < n; c++) { const p = tec.plates[o + c], k = key(p); if (!ids.has(k)) { ids.set(k, area.length); area.push(0); om.push([rot[8 * p + 4], rot[8 * p + 5], rot[8 * p + 6]]); } of[c] = ids.get(k)!; area[of[c]] += km2(mesh.area[c]); }
  const klass = area.map((a) => (a >= 1e7 ? 2 : a >= 1e6 ? 1 : 0)), count = [0, 0, 0], share = [0, 0, 0];
  area.forEach((a, i) => { count[klass[i]]++; share[klass[i]] += (100 * a) / 510.1e6; });
  // Boundaries: each pair of touching cells on different plates; the stretch between them is about their distance over root 3.
  const rows: Array<Array<[number, number]>> = [[], [], [], [], [], []];
  for (let c = 0; c < n; c++) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) {
    const j = mesh.nbr[e]; if (j <= c || of[j] === of[c]) continue;
    const x = [0, 1, 2].map((i) => mesh.xyz[3 * c + i] + mesh.xyz[3 * j + i]), l = Math.hypot(x[0], x[1], x[2]); for (let i = 0; i < 3; i++) x[i] /= l;
    const d = Math.acos(Math.min(1, mesh.xyz[3 * c] * mesh.xyz[3 * j] + mesh.xyz[3 * c + 1] * mesh.xyz[3 * j + 1] + mesh.xyz[3 * c + 2] * mesh.xyz[3 * j + 2])) * R / Math.sqrt(3);
    const w = [0, 1, 2].map((i) => om[of[c]][i] - om[of[j]][i]), v = Math.hypot(w[1] * x[2] - w[2] * x[1], w[2] * x[0] - w[0] * x[2], w[0] * x[1] - w[1] * x[0]) * vigor * R;
    const land = tec.kinds[o + c] === 2 && tec.kinds[o + j] === 2;
    rows[2 * Math.min(klass[of[c]], klass[of[j]]) + (land ? 1 : 0)].push([d, v]);
  }
  const line = [...count, ...share.map((s) => Math.round(10 * s) / 10), ...rows.flatMap((r) => [Math.round(r.reduce((s, x) => s + x[0], 0) / 100) / 10, Math.round(10 * mid(r)) / 10, Math.round((100 * r.filter((x) => x[1] < 10).reduce((s, x) => s + x[0], 0)) / Math.max(1, r.reduce((s, x) => s + x[0], 0)))])];
  sums.push(line); console.log(seed, JSON.stringify(line));
  writeFileSync(`${process.argv[2]}/plates-${seed}.json`, JSON.stringify({ xyz: Array.from(mesh.xyz as Float64Array, (v: number) => +v.toFixed(5)), klass: Array.from(of, (p) => klass[p]), areas: area.map(Math.round).sort((a, b) => b - a) }));
}
const med = (k: number) => { const s = sums.map((x) => x[k]).sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
console.log('the middle of', sums.length, 'planets: plates small, middle, great:', med(0), med(1), med(2), '; share of the surface, %:', med(3), med(4), med(5));
['small, elsewhere', 'small, within continents', 'middle, elsewhere', 'middle, within continents', 'great, elsewhere', 'great, within continents'].forEach((t, i) => console.log(`   boundaries of ${t}: ${med(6 + 3 * i)} thousand km; speed across ${med(7 + 3 * i)} km a Myr; slower than 10: ${med(8 + 3 * i)} %`));
