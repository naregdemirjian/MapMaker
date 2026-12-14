// Phase 2's work after D313 (islands, narrow seas): what stands beside a world's trenches. Along every trench with
// an upper side, every 25 km of its length, a line is run across it from 300 km before it (on the plate going
// down) to 600 km behind it (on the plate above), and the relief read every 25 km: the share of land and the
// middle height at each distance, for trenches whose upper plate is ocean floor and for those under a continent
// (land in the foundation within 400 km behind). The Earth: its true heights (data/terrain) with Bird's trenches as
// earth-src.bin holds them, and the same through our relief.
//   node behind-trench.ts <source.bin> <bench folder> [truth]     (truth: read the Earth's true heights instead)
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { faceOf, faceAB, colOf, rowOf } = await import(`${R0}/src/planet/detail/cube.ts`);
const [srcFile, folder, truth] = process.argv.slice(2);
const src = deserialize(readFileSync(srcFile)), L = src.lines, R = 6371;
let height: (p: number[]) => number;
if (truth) {
  const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
  const t = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
  height = (p) => { const lon = Math.atan2(p[1], p[0]), lat = Math.asin(p[2]); const i = Math.min(4095, Math.max(0, Math.floor(((lon + Math.PI) / (2 * Math.PI)) * 4096))), j = Math.min(2047, Math.max(0, Math.floor(((Math.PI / 2 - lat) / Math.PI) * 2048))); return t.data[j * 4096 + i] * t.step; };
} else {
  const b = readFileSync(`${folder}/relief.i16`), h = new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2), N = Math.round(Math.sqrt(h.length / 6));
  height = (p) => { const f = faceOf(p), [a, bb] = faceAB(f, p); const i = Math.min(N - 1, Math.max(0, Math.round(colOf(a, N)))), j = Math.min(N - 1, Math.max(0, Math.round(rowOf(bb, N)))); return h[(f * N + j) * N + i]; };
}
const D: number[] = []; for (let d = -300; d <= 600; d += 25) D.push(d);
const sets = { ocean: { n: 0, land: D.map(() => 0), hs: D.map(() => [] as number[]) }, continent: { n: 0, land: D.map(() => 0), hs: D.map(() => [] as number[]) } };
const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
let km = 0, sided = 0;
for (let l = 0; l + 1 < L.start.length; l++) {
  if (L.kind[l] !== 3) continue;
  for (let k = L.start[l]; k + 1 < L.start[l + 1]; k++) {
    const a = [L.xyz[3 * k], L.xyz[3 * k + 1], L.xyz[3 * k + 2]], b = [L.xyz[3 * k + 3], L.xyz[3 * k + 4], L.xyz[3 * k + 5]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * R; km += len;
    if (!L.side[l]) continue;
    sided += len;
    const steps = Math.max(1, Math.round(len / 25));
    for (let s = 0; s < steps; s++) {
      const u = (s + 0.5) / steps, m = norm([a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1]), a[2] + u * (b[2] - a[2])]), t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      // Left of the way along the line; the plate above is on the line's side.
      const left = norm([m[1] * t[2] - m[2] * t[1], m[2] * t[0] - m[0] * t[2], m[0] * t[1] - m[1] * t[0]]), up = left.map((v) => v * L.side[l]);
      const hs = D.map((d) => { const an = d / R; return height([m[0] * Math.cos(an) + up[0] * Math.sin(an), m[1] * Math.cos(an) + up[1] * Math.sin(an), m[2] * Math.cos(an) + up[2] * Math.sin(an)]); });
      // Under a continent: the foundation's own land within 400 km behind (wide land: over a third of the samples there).
      let behind = 0, landB = 0; D.forEach((d, i) => { if (d >= 100 && d <= 500) { behind++; if (hs[i] > 0) landB++; } });
      const set = landB > 0.6 * behind ? sets.continent : sets.ocean;
      set.n++; hs.forEach((v, i) => { if (v > 0) set.land[i]++; set.hs[i].push(v); });
    }
  }
}
const med = (v: number[]) => { v.sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : NaN; };
console.log(`${srcFile.split('/').pop()}${truth ? ' (the true heights)' : ' through ' + folder.split('/').pop()}: trenches ${(km / 1000).toFixed(0)}k km, with an upper side ${(sided / 1000).toFixed(0)}k km`);
for (const [name, set] of Object.entries(sets)) {
  console.log(`  upper plate ${name === 'ocean' ? 'at sea' : 'a continent (land over six tenths of 100 to 500 km behind)'}: ${(set.n * 25 / 1000).toFixed(0)}k km of trench`);
  console.log('    km from the trench (under 0: before it) ' + D.filter((_, i) => i % 2 === 0).map((d) => String(d).padStart(6)).join(''));
  console.log('    land, %                                 ' + D.map((_, i) => i).filter((i) => i % 2 === 0).map((i) => (set.n ? (100 * set.land[i]) / set.n : 0).toFixed(0).padStart(6)).join(''));
  console.log('    middle height, m                        ' + D.map((_, i) => i).filter((i) => i % 2 === 0).map((i) => med(set.hs[i]).toFixed(0).padStart(6)).join(''));
}
