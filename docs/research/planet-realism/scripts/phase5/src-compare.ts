// (D335) Two relief sources of one planet: are the foundation's parts the same, and what do the points hold?
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const a = deserialize(readFileSync(process.argv[2])), b = deserialize(readFileSync(process.argv[3]));
const same = (x: ArrayLike<number>, y: ArrayLike<number>) => x.length === y.length && Array.prototype.every.call(x, (v: number, i: number) => v === y[i] || (Number.isNaN(v) && Number.isNaN(y[i])));
console.log('heights', same(a.heights, b.heights), 'rock', same(a.rock, b.rock), 'continental', same(a.continental, b.continental), 'runoff', same(a.runoff.data, b.runoff.data), 'ice', same(a.ice.data, b.ice.data), 'lines', same(a.lines.xyz, b.lines.xyz));
for (const [nm, s] of [['first', a], ['second', b]] as const) {
  const k = Array.from(s.points.kind as Uint8Array), n = (v: number) => k.filter((x) => x === v).length;
  console.log(nm, 'arc', n(1), 'hotspot', n(2), 'lesser', n(3), 'size', s.points.size ? 'yes' : 'no');
}
const ka = Array.from(a.points.kind as Uint8Array), kb = Array.from(b.points.kind as Uint8Array);
const strongA = ka.map((k, i) => (k !== 3 ? i : -1)).filter((i) => i >= 0), strongB = kb.map((k, i) => (k !== 3 ? i : -1)).filter((i) => i >= 0);
let eq = strongA.length === strongB.length;
for (let j = 0; eq && j < strongA.length; j++) for (let d = 0; d < 3; d++) if (a.points.xyz[3 * strongA[j] + d] !== b.points.xyz[3 * strongB[j] + d]) eq = false;
console.log('the arcs\' and plumes\' own volcanoes the same:', eq);
if (b.points.size) { const s = Array.from(b.points.size as Float32Array).filter((_, i) => kb[i] === 3), ages = Array.from(b.points.age as Float32Array).filter((_, i) => kb[i] === 3); console.log('lesser: strength', Math.min(...s).toFixed(2), 'to', Math.max(...s).toFixed(2), 'age to', Math.max(...ages)); }
