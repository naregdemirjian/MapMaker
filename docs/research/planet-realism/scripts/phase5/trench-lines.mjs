// A relief source's trenches (with the side their upper plate is on and the slab's age) and arc volcanoes, as JSON
// for arc-rows.py.   node trench-lines.mjs <source.bin> <out.json>
import { deserialize } from 'node:v8'; import fs from 'node:fs';
const src = deserialize(fs.readFileSync(process.argv[2])), l = src.lines, out = { radiusKm: src.radiusKm, trenches: [], arcs: [] };
for (let i = 0; i < l.kind.length; i++) {
  if (l.kind[i] !== 3) continue;
  const pts = []; for (let k = l.start[i]; k < l.start[i + 1]; k++) pts.push([l.xyz[3 * k], l.xyz[3 * k + 1], l.xyz[3 * k + 2]].map((v) => +v.toFixed(5)));
  out.trenches.push({ side: l.side[i], slabAge: +l.slabAge[i].toFixed(1), pts });
}
const p = src.points; for (let i = 0; i < p.kind.length; i++) if (p.kind[i] === 1) out.arcs.push([p.xyz[3 * i], p.xyz[3 * i + 1], p.xyz[3 * i + 2], p.age[i]].map((v) => +v.toFixed(5)));
fs.writeFileSync(process.argv[3], JSON.stringify(out));
