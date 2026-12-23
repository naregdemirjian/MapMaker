// How wide the pink clouds are, from the kit's own glow (final.bin's fourth number), by the app's `cloudWidths` (units of the plan):
//   node clouds.ts <folder> -> my-clouds.bin (768 cells a side), against the kit's own `flat8.widths` of the same glow (alike 0.99996).
import fs from 'node:fs';
import { cloudWidths } from '../../../../src/space/galaxy6-make.ts';
import { MILKY_WAY_6, settings6 } from '../../../../src/space/galaxy6-settings.ts';
const dir = process.argv[2], N = 3072, n = 768, k = N / n, b = fs.readFileSync(`${dir}/final.bin`), a = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4), g = new Float32Array(n * n);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) g[Math.floor(j / k) * n + Math.floor(i / k)] += a[(j * N + i) * 4 + 3] / (k * k);
const t = performance.now(), w = cloudWidths(settings6(MILKY_WAY_6), g, n);
console.log(`${Math.round(performance.now() - t)} ms`); fs.writeFileSync(`${dir}/my-clouds.bin`, new Uint8Array(w.buffer));
