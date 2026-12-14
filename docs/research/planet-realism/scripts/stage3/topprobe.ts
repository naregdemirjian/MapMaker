// (D350) The relief's coarsest level for a source kept on disk (stage2/planet-src.ts, earth-src.bin), with settings
// tried (relief.ts TRIAL; '-' for the settings as they are): how high its land stands, and how far it ends from where
// it started. Seven seconds a setting.   node topprobe.ts <source.bin> - peakMost=0 blockCap=0 ...
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const rel = await import(`${R0}/src/planet/detail/relief.ts`);
const src = deserialize(readFileSync(process.argv[2]));
for (const trial of process.argv.slice(3)) {
  const keep = { ...rel.TRIAL };
  for (const kv of trial.split(',').filter((s) => s && s !== '-')) { const [k, v] = kv.split('='); if (!(k in rel.TRIAL)) throw new Error(`No setting ${k}`); rel.TRIAL[k] = Number(v); }
  const top = rel.reliefTop(src), h = top.h, st = top.start; let land = 0, mx = 0, lo = 0, up = 0; const T = [5000, 6000, 7000, 8000, 10000], a = T.map(() => 0); const d: number[] = [];
  for (let c = 0; c < h.length; c++) { if (!(st[c] > 0)) continue; land++; mx = Math.max(mx, h[c]); T.forEach((t, i) => { if (h[c] > t) a[i]++; }); const v = h[c] - st[c]; d.push(v); lo = Math.min(lo, v); up = Math.max(up, v); }
  d.sort((x, y) => x - y); const q = (p: number) => Math.round(d[Math.floor(p * (d.length - 1))]);
  console.log(trial.padEnd(26), `highest ${Math.round(mx)}`, T.map((t, i) => `>${t / 1000}km ${(100 * a[i] / land).toFixed(2)}%`).join(' '), `| against the start: least ${Math.round(lo)}, centiles 1 ${q(0.01)} 50 ${q(0.5)} 99 ${q(0.99)} 99.9 ${q(0.999)}, most ${Math.round(up)}`);
  Object.assign(rel.TRIAL, keep);
}
