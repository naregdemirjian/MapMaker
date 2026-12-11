// Scratch (blueprint): the test planet's plate-boundary lines, volcano points and foundation cells written as JSON.
import { writeFileSync } from 'node:fs';
import { testSource, DIR } from './src.ts';
import { meshAt } from '/home/user/MapMaker/src/planet/mesh/icosphere.ts';
const s = await testSource(), mesh = meshAt(s.meshLevel);
const ll = (x: number, y: number, z: number) => [Math.atan2(y, x) * 180 / Math.PI, Math.asin(Math.max(-1, Math.min(1, z))) * 180 / Math.PI];
const lines: Array<{ kind: number; side: number; pts: number[][] }> = [];
for (let i = 0; i < s.lines.kind.length; i++) {
  const pts: number[][] = [];
  for (let k = s.lines.start[i]; k < s.lines.start[i + 1]; k++) pts.push([s.lines.xyz[3 * k], s.lines.xyz[3 * k + 1], s.lines.xyz[3 * k + 2]]);
  lines.push({ kind: s.lines.kind[i], side: s.lines.side[i], pts });
}
const points: number[][] = [];
for (let i = 0; i < s.points.kind.length; i++) points.push([s.points.xyz[3 * i], s.points.xyz[3 * i + 1], s.points.xyz[3 * i + 2], s.points.kind[i], s.points.age[i]]);
const m = mesh as unknown as Record<string, unknown>;
const keys = Object.keys(m).filter((k) => (m[k] as { length?: number })?.length !== undefined).map((k) => `${k}:${(m[k] as { length: number }).length}`);
console.log('mesh fields', keys.join(' '), 'n', mesh.n);
const pos = (m.xyz ?? m.pos ?? m.points ?? m.centers) as Float32Array | Float64Array;
writeFileSync(`${DIR}/features-4.json`, JSON.stringify({ lines, points, cells: { xyz: Array.from(pos), height: Array.from(s.heights), continental: Array.from(s.continental) } }));
console.log(lines.length, 'lines', points.length, 'points', s.heights.length, 'cells; kinds', [1, 2, 3, 4, 5].map((k) => lines.filter((l) => l.kind === k).length).join(','));
void ll;
