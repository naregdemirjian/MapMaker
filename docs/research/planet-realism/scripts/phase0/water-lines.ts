// Phase 0 of the foundation plan: a bench planet's rivers and lakes as the plain view would draw them, from its relief
// (relief.i16, the cube's six faces at about 5 km) and its ground's source (planet-src.ts), by the engine's own water
// (water/hydrology.ts), at the cube level given (3: 5 km; 2: 10 km). The climate is read as detail/water.ts reads it
// (that function gives back no receivers, so its reading is copied here).
//   node water-lines.ts <ground source.bin> <bench folder> [level]
// Writes <folder>/water-L<level>.bin: n (u32), then kind (u8 × n, padded to 4), flow (f32 × n, m3/s), receiver (i32 × n),
// lake depth (f32 × n), how far the water's surface
// stands over the ground where a hollow is filled (f32 × n).
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { faceCells, faceDir, cellA, cellB } = await import(`${R0}/src/planet/detail/cube.ts`);
const { cubeGraph, RELIEF } = await import(`${R0}/src/planet/detail/relief.ts`);
const { readerOf, readAt, read } = await import(`${R0}/src/planet/detail/ground.ts`);
const { waterHeights } = await import(`${R0}/src/planet/detail/water.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { hydrology, budyko } = await import(`${R0}/src/planet/water/hydrology.ts`);
const [srcFile, out, lv] = process.argv.slice(2), level = Number(lv ?? 3), t0 = performance.now();
const { src } = deserialize(readFileSync(srcFile));
const b = readFileSync(`${out}/relief.i16`), fine = new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2);
const height = waterHeights(fine, RELIEF, level, 'lowest');
const SUB = 4, LATENT = 2.45e6;
const N = faceCells(level), { graph, area } = cubeGraph(level, src.radiusKm), n = graph.n, R = src.radiusKm * 1000;
const reader = readerOf(src.meshLevel), nf = meshAt(src.meshLevel).n, S = N / SUB + 1, VALUES = 38;
const at = new Float64Array(S * S * VALUES), p: [number, number, number] = [0, 0, 0];
const P = new Float64Array(n), pet = new Float64Array(n), aet = new Float64Array(n), runoff = new Float64Array(n);
const meanTemp = new Float32Array(n), ice = new Float32Array(n), v = new Float64Array(VALUES);
const lapse = src.lapse / 1000, root12 = Math.sqrt(12);
for (let f = 0; f < 6; f++) {
  for (let sj = 0; sj < S; sj++) for (let si = 0; si < S; si++) {
    faceDir(f, cellA(Math.min(N - 1, si * SUB), N), cellB(Math.min(N - 1, sj * SUB), N), p);
    readAt(reader, p);
    const o = (sj * S + si) * VALUES;
    for (let m = 0; m < 12; m++) { at[o + m] = read(reader, src.temp, m, nf); at[o + 12 + m] = read(reader, src.precip, m, nf); at[o + 24 + m] = read(reader, src.sun, m, nf); }
    at[o + 36] = read(reader, src.height); at[o + 37] = read(reader, src.iceM);
  }
  for (let j = 0; j < N; j++) {
    const fy = j / SUB, j0 = Math.min(S - 2, Math.floor(fy)), ty = fy - j0;
    for (let i = 0; i < N; i++) {
      const fx = i / SUB, i0 = Math.min(S - 2, Math.floor(fx)), tx = fx - i0;
      const a = (j0 * S + i0) * VALUES, bb = a + VALUES, c = a + S * VALUES, e = c + VALUES;
      const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
      for (let q = 0; q < VALUES; q++) v[q] = at[a + q] * w00 + at[bb + q] * w10 + at[c + q] * w01 + at[e + q] * w11;
      const cell = (f * N + j) * N + i, h = height[cell];
      const drop = !src.noSea && h < 0 ? 0 : lapse * (h - v[36]);
      let rain = 0, could = 0, mean = 0;
      for (let m = 0; m < 12; m++) {
        const t = v[m] - drop; mean += t / 12; rain += Math.max(0, v[12 + m]);
        could += 0.0023 * ((Math.max(0, v[24 + m]) * 86_400) / LATENT) * Math.max(0, t + 17.8) * root12 * src.monthDays;
      }
      P[cell] = rain; pet[cell] = could; aet[cell] = budyko(rain, could);
      runoff[cell] = Math.max(0, rain - aet[cell]); meanTemp[cell] = mean; ice[cell] = Math.max(0, v[37]);
    }
  }
}
const mesh = { n, nbrStart: graph.nbrStart, nbr: graph.nbr, area: Float64Array.from(area, (x: number) => x / (R * R)), edgeDist: graph.dist.map((d: number) => d / R) };
const w = hydrology({ mesh, radiusKm: src.radiusKm, height, yearDays: src.monthDays * 12, notch: false, balance: { precip: P, pet, aet, runoff }, meanTemp, ice, iceRunoff: null, ...(src.noSea ? { dry: true } : {}) });
const pad = (4 - (n % 4)) % 4, buf = Buffer.alloc(4 + n + pad + 16 * n);
buf.writeUInt32LE(n, 0); Buffer.from(w.kind.buffer, w.kind.byteOffset, n).copy(buf, 4);
let o = 4 + n + pad;
const over = Float32Array.from(w.filled, (z: number, c: number) => Math.max(0, z - height[c]));
for (const a of [w.discharge, w.receiver, w.lakeDepth, over]) { Buffer.from(a.buffer, a.byteOffset, 4 * n).copy(buf, o); o += 4 * n; }
writeFileSync(`${out}/water-L${level}.bin`, buf);
let lakes = 0, land = 0; for (let c = 0; c < n; c++) { if (w.kind[c] !== 1) land += area[c]; if (w.kind[c] === 2 || w.kind[c] === 3) lakes += area[c]; }
console.log(`water at level ${level}: ${n} cells, lakes ${(100 * lakes / land).toFixed(2)} % of the land, depressions ${w.depressions}, river threshold ${w.riverMin.toFixed(1)} m3/s, in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
