// Step 4A (D4045): the builder's list of the real Earth's ranges drawn over the Earth, to check it by eye (coast ranges'
// trenches pink with ticks to the range, collisions red, old ranges yellow), with each one's length and crest.
//   node earth-ranges.mts <out.png> [earth-lines.json: Bird's lines drawn thin beside them]
import { readFileSync } from 'node:fs';
import { earthGrid, readerOf } from '../step1/common.mts';
import { worldPicture, drawLine, png, unit } from './common.mts';
import { realRanges, lineKm, RANGE } from '../../../../../../src/planet/real-land/ranges.ts';

const [out, bird] = process.argv.slice(2), g = await earthGrid(), read = readerOf(g), h = new Float32Array(g.width * g.height);
for (let k = 0; k < h.length; k++) h[k] = g.data[k] * g.step;
const { px, w, h: H } = worldPicture(h, g.width, g.height, 2048);
if (bird) for (const l of JSON.parse(readFileSync(bird, 'utf8')) as Array<{ kind: number; pts: Array<[number, number]> }>) if (l.kind === 3 || l.kind === 4) drawLine(px, w, H, l.pts.map((p) => unit(...p)), [255, 255, 255], 0);
const ranges = realRanges(read, 6371.0088), COL: Record<number, number[]> = { [RANGE.coast]: [255, 60, 220], [RANGE.collision]: [255, 40, 40], [RANGE.old]: [255, 214, 64], [RANGE.arc]: [60, 255, 255], [RANGE.rift]: [255, 140, 0] };
for (const r of ranges) {
  const pts = Array.from({ length: r.line.n }, (_, i) => [r.line.xyz[3 * i], r.line.xyz[3 * i + 1], r.line.xyz[3 * i + 2]]);
  drawLine(px, w, H, pts, COL[r.kind], 1, r.side);
  const c = [...r.crest].sort((a, b) => a - b);
  console.log(`${r.name.padEnd(36)} kind ${r.kind} ${String(Math.round(lineKm(r.line))).padStart(5)} km; crest (middle, highest) ${Math.round(c[c.length >> 1])}, ${Math.round(c[c.length - 1])} m`);
}
png(out, px, w, H);
