// Step 4B's marks of height (D4053): how much of a ball's land stands above 1,000, 2,000, 3,000 and 4,000 m, how broad
// its belts are there, and its great ranges counted.
//   node heights.mts <name>=<heights.i16 (4096 × 2048)> …        (EARTH=1: the shipped Earth first)
// On cells of some 20 km between 66° south and north (../step4a/form.mts: the Earth's ice sheets are no land's shape).
// A great range here: a connected piece of ground above 3,000 m (the cells' means) of at least 60,000 km²: on the
// Earth that is the Himalaya with Tibet and its neighbours, and the Andes' high middle; nothing else.
import { readFileSync } from 'node:fs';
import { EARTH_KM } from '../../../../../../src/planet/real-land/pieces.ts';
import { lonLatCells } from '../../../../../../src/planet/real-land/lay.ts';
import { earthGrid, readerOf } from '../step1/common.mts';
import { coarse, formOf } from '../step4a/form.mts';

export const LEVELS = [1000, 2000, 3000, 4000], GREAT_M = 3000, GREAT_KM2 = 60000;
export function heightsOf(z: Float32Array, w = 2048, h = 1024): { share: number[]; width: number[]; great: Array<{ lon: number; lat: number; area: number; long: number }> } {
  const forms = LEVELS.map((l) => formOf(z, w, h, l));
  return { share: forms.map((f) => f.share), width: forms.map((f) => f.width), great: forms[LEVELS.indexOf(GREAT_M)].pieces.filter((p) => p.area >= GREAT_KM2) };
}
export const saidHeights = (name: string, m: ReturnType<typeof heightsOf>) => `${name.padEnd(14)} above ${LEVELS.join(' / ')} m: ${m.share.map((s) => (100 * s).toFixed(1)).join(' / ')} % of land; belts ${m.width.map((s) => s.toFixed(0)).join(' / ')} km wide; great ranges ${m.great.length}${m.great.length ? ` (${m.great.map((p) => `${p.lon.toFixed(0)},${p.lat.toFixed(0)}: ${(p.area / 1e6).toFixed(2)} M km², ${p.long.toFixed(0)} km`).join('; ')})` : ''}`;

if (process.argv[1]?.endsWith('heights.mts')) {
  if (process.env.EARTH) {
    const earth = await earthGrid(), read = readerOf(earth), W = 2048, H = 1024, z = new Float32Array(W * H), cells = lonLatCells(-180, 90, 360 / W, 180 / H, W, H, EARTH_KM), p = [0, 0, 0];
    for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) { cells.dir(i, j, p); z[k] = read(p); }
    console.log(saidHeights('the Earth', heightsOf(z)));
  }
  for (const a of process.argv.slice(2)) {
    const [name, path] = a.split('='), b = readFileSync(path), g = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 2 * 4096 * 2048));
    console.log(saidHeights(name, heightsOf(coarse(g, 4096, 2048))));
  }
}
