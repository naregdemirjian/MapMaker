import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const names = ['', 'ridge', 'rift', 'trench', 'collision', 'transform'];
for (const f of process.argv.slice(2)) {
  const src = deserialize(readFileSync(f)), L = src.lines, len = [0, 0, 0, 0, 0, 0], cnt = [0, 0, 0, 0, 0, 0]; let sided = 0, longest = 0;
  for (let l = 0; l + 1 < L.start.length; l++) {
    let km = 0;
    for (let k = L.start[l]; k + 1 < L.start[l + 1]; k++) km += Math.hypot(L.xyz[3 * k + 3] - L.xyz[3 * k], L.xyz[3 * k + 4] - L.xyz[3 * k + 1], L.xyz[3 * k + 5] - L.xyz[3 * k + 2]) * 6371;
    len[L.kind[l]] += km; cnt[L.kind[l]]++;
    if (L.kind[l] === 3) { if (L.side[l]) sided += km; longest = Math.max(longest, km); }
  }
  console.log(f.split('/').pop(), names.slice(1).map((n, i) => `${n} ${Math.round(len[i + 1] / 1000)}k km in ${cnt[i + 1]}`).join('; '), `| trenches with an upper side ${Math.round(sided / 1000)}k km, the longest ${Math.round(longest)} km; arc volcanoes ${src.points.kind.filter((k: number) => k === 1).length}`);
}
