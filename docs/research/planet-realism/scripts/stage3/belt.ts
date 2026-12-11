// The rivers' belt picture of the bench's planet, counted; and a window of it as a picture.  belt.ts <cache> <seed> <out.png> lon,lat,km [fine]
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { TASKS } = await import(`${R0}/src/planet/worker/tasks.ts`);
const { riversOf, riverCorridor } = await import(`${R0}/src/terrain/rivers.ts`);
const { faceCells } = await import(`${R0}/src/planet/detail/cube.ts`);
const { encodePNG } = await import(`${R0}/src/export/png.ts`);
const [dir, seed, out, win, fineS] = process.argv.slice(2), fine = Number(fineS ?? 1);
const relief: any = deserialize(readFileSync(`${dir}/relief-${seed}.bin`)), g: any = deserialize(readFileSync(`${dir}/gsrc-${seed}.bin`));
const base: any = (TASKS as any).reliefBase({ radiusKm: relief.radiusKm, N: faceCells(3), data: relief.data, noSea: false }, () => {});
const t0 = performance.now();
const r = riversOf(base, undefined, g.rain, process.env.LAID === '1');
const c: Uint8Array = fine > 1 ? riverCorridor(base, r, relief.radiusKm, fine) : riverCorridor(base, r, relief.radiusKm);
const W = base.width * fine, H = base.height * fine;
let n = 0, sum = 0; for (const v of c) if (v) { n++; sum += v; }
const fl = (r.flows ?? []).flat(); fl.sort((a: number, b: number) => a - b);
console.log(`rivers ${r.lines.coordinates.length}, points ${fl.length}, flow median ${fl[fl.length >> 1]?.toFixed(0)}, 90th ${fl[Math.floor(fl.length * 0.9)]?.toFixed(0)}, max ${fl[fl.length - 1]?.toFixed(0)}; belt cells ${n} of ${W * H}, summed share ${(sum / 255 / fine / fine).toFixed(0)} cells of the heights; ${((performance.now() - t0) / 1000).toFixed(1)} s`);
const [lon0, lat0, km] = win.split(',').map(Number), px = 2.5, w = Math.round(km / px), h = Math.round((km * 0.62) / px), rgba = new Uint8Array(4 * w * h);
const dlat = (px / relief.radiusKm) * (180 / Math.PI), dlon = dlat / Math.cos((lat0 * Math.PI) / 180);
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
  const lon = lon0 + (i - w / 2 + 0.5) * dlon, lat = lat0 - (j - h / 2 + 0.5) * dlat;
  const x = Math.floor(((lon + 180) / 360) * W), y = Math.floor(((90 - lat) / 180) * H), bx = Math.floor(x / fine), by = Math.floor(y / fine), land = base.data[by * base.width + bx] * base.step > 0;
  const v = c[y * W + ((x % W) + W) % W], o = 4 * (j * w + i);
  rgba[o] = land ? 230 - (v * 200) / 255 : 24; rgba[o + 1] = land ? 215 - (v * 100) / 255 : 44; rgba[o + 2] = land ? 160 - (v * 120) / 255 : 73; rgba[o + 3] = 255;
}
writeFileSync(out, encodePNG(w, h, rgba));
