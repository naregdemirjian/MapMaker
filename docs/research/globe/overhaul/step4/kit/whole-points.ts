// The sky's stars as one file each, as the globe reads its stars today (step 4's kit): for looking at the new sky in
// a copy of the app before it is put in place. From a folder made by scripts/build-globe-sky.ts with --raw it writes
// stars-points-earth.bin (the faint stars and the real bright ones) and stars-points-own.bin (the faint ones and the
// bright ones by lot); put one of them into the copy's dist/ui/data/globe/ as stars-points.bin, and sky-glow.webp as
// stars-glow-2k.webp.
//   node --disable-warning=ExperimentalWarning docs/research/globe/overhaul/step4/kit/whole-points.ts <folder>
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';
import { packStars, starMapLight, BRIGHT_FROM } from '../../../../../../src/globe3d/sky-maker.ts';

const dir = process.argv[2];
const read = (name: string): Float32Array => { const b = readFileSync(join(dir, name)); return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4); };
const model = read('stars.f32'), real = read('stars-earth.f32');
const rows = (a: Float32Array, pick: (mag: number) => boolean): number[][] => { const out: number[][] = []; for (let i = 0; i < a.length; i += 7) if (pick(a[i + 3])) out.push(Array.from(a.subarray(i, i + 7))); return out; };
const write = (name: string, stars: number[][]): void => {
  const d = new Float32Array(stars.length * 3), l = new Float32Array(stars.length * 3);
  stars.forEach((s, k) => { const e = starMapLight(s[3]); for (let c = 0; c < 3; c++) { d[3 * k + c] = s[c]; l[3 * k + c] = e * s[4 + c]; } });
  const p = packStars(d, l), file = Buffer.concat([p.head, deflateSync(p.body, { level: 9 })]);
  writeFileSync(join(dir, name), file);
  console.log(name, stars.length, 'stars,', (file.length / 1e6).toFixed(2), 'MB');
};
const faint = rows(model, (m) => m >= BRIGHT_FROM);
write('stars-points-earth.bin', faint.concat(rows(real, () => true)));
write('stars-points-own.bin', faint.concat(rows(model, (m) => m < BRIGHT_FROM)));
