// D, the births, fed with the kit's own gas of every age and its own ground (export_births.py): node births.ts <data folder>
// -> my-clusters.bin (x, y, height, mass, age, for cmpbirths.py).
import fs from 'node:fs';
import { birthsOf, type GasMap } from '../../../../src/space/galaxy6-births.ts';
import { near, twoFields } from '../../../../src/space/galaxy6-fields.ts';
import { MILKY_WAY_6, settings6 } from '../../../../src/space/galaxy6-settings.ts';
const dir = process.argv[2], bin = (n: string): Float32Array => { const b = fs.readFileSync(`${dir}/${n}`); return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4); };
const M = JSON.parse(fs.readFileSync(`${dir}/meta.json`, 'utf8')), s = settings6({ ...MILKY_WAY_6, lot: M.K.seed }), n = 1024;
const pick = (a: Float32Array, of: number, c: number, from: number, to: number): Float32Array => {
  const k = from / to, o = new Float32Array(to * to);
  for (let j = 0; j < from; j++) for (let i = 0; i < from; i++) o[Math.floor(j / k) * to + Math.floor(i / k)] += a[(j * from + i) * of + c] / (k * k);
  return o;
};
const may = pick(bin('comp.bin'), 4, 3, 1024, n), height = pick(bin('sheet.bin'), 4, 0, 2048, n), now: GasMap = { n: 1536, a: pick(bin('stack.bin'), 3, 0, M.N, 1536) }, all = bin('past.bin'), past = Array.from({ length: 9 }, (_, g) => ({ n, a: all.subarray(g * n * n, (g + 1) * n * n) }));
let t = performance.now(); const lap = (w: string): void => { console.log(w, Math.round(performance.now() - t), 'ms'); t = performance.now(); };
const un = Array.from({ length: 10 }, (_, g) => { const [a, b] = twoFields(n, s.lot * 1000 + 2003 + 10 * g, near(0.35), near(1.2)); return a.map((v, i) => 0.8 * v + 0.6 * b[i]); }); lap('uneven fields');
const wa = Array.from({ length: 10 }, (_, g) => twoFields(n, s.lot * 1000 + 2005 + 10 * g, near(1), near(1))[0]); lap('wander fields');
const c = birthsOf(s, { n, may, uneven: (g) => un[g], wander: (g) => wa[g], height }, now, past); lap('births');
const out = new Float32Array(c.n * 5); for (let i = 0; i < c.n; i++) out.set([c.x[i], c.y[i], c.z[i], c.mass[i], c.age[i]], i * 5);
fs.writeFileSync(`${dir}/my-clusters.bin`, Buffer.from(out.buffer)); console.log(c.n, 'clusters,', c.young, 'under 30 million years');
