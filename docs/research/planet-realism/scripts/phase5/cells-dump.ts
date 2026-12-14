// A relief source's cells for ribbon-rows.py: each cell's place, whether its crust is continental, its height.
//   node cells-dump.ts <source.bin> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const src = deserialize(readFileSync(process.argv[2])), mesh = meshAt(src.meshLevel);
writeFileSync(process.argv[3], JSON.stringify({ xyz: Array.from(mesh.xyz as Float64Array, (v: number) => +v.toFixed(5)), continental: Array.from(src.continental), heights: Array.from(src.heights) }));
