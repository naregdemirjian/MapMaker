// A window's kinds of land counted, and a strip of them printed along a row.   kinds.ts <win.bin> [row]
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const { BIOME_IDS } = await import(`${process.env.MM_ROOT ?? '/home/user/MapMaker'}/src/planet/life/biomes.ts`);
const w: any = deserialize(readFileSync(process.argv[2])), n = new Map<string, number>();
for (const k of w.kd) { const name = k === 255 ? 'sea' : BIOME_IDS[k]; n.set(name, (n.get(name) ?? 0) + 1); }
console.log([...n].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / w.kd.length).toFixed(1)}`).join(', '));
if (process.argv[3]) { const j = Number(process.argv[3]); let last = '', out = ''; for (let i = 0; i < w.W; i++) { const k = w.kd[j * w.W + i], name = k === 255 ? 'sea' : BIOME_IDS[k]; if (name !== last) { out += ` | ${i}:${name} h${w.hh[j * w.W + i]} r${Math.round(w.rr[j * w.W + i])}`; last = name; } } console.log(out); }
