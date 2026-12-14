// A relief source's volcanoes for hot-islands.py: each point's place, kind (1 an arc's, 2 a hotspot's) and age (Myr).
//   node points-dump.ts <source.bin> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const src = deserialize(readFileSync(process.argv[2]));
const { xyz, kind, age } = src.points;
writeFileSync(process.argv[3], JSON.stringify({ xyz: Array.from(xyz as Float32Array, (v: number) => +v.toFixed(5)), kind: Array.from(kind), age: Array.from(age as Float32Array, (v: number) => +v.toFixed(2)) }));
console.log(process.argv[2], 'points', kind.length, 'hotspot', Array.from(kind).filter((k) => k === 2).length);
