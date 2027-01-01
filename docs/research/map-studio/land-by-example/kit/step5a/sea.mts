// Step 5A, part C: what the deep sea is made of, on the Earth and on a planet. On cells of some 20 km between 66° south
// and north, at sea farther than 300 km from any land:
//   - how deep it lies: the shares shallower than 3,500 m (ridge crests, rises, plateaus), 3,500 to 4,500 m (flanks),
//     4,500 to 6,000 m (basins and plains), deeper than 6,000 m (trenches and deeps);
//   - trenches: floor more than 1,200 m below the floor round it (its mean within some 300 km): their share, and how
//     long they are together (km for each million km² of deep sea), taken as their ground over a breadth of 80 km;
//   - seamounts and ridges' crests: floor more than 1,000 m above the floor round it: their share;
//   - how rough the floor is at the small scale: the middle of |floor - its mean within some 60 km| (abyssal hills,
//     fracture zones), m; and the share of floor that is smooth (under 40 m): the abyssal plains and a planet's blank floor.
//   node sea.mts <name>=<heights.i16 (4096 × 2048)> …        (EARTH=1: the shipped Earth first)
import { readFileSync } from 'node:fs';
import { EARTH_KM } from '../../../../../../src/planet/real-land/pieces.ts';
import { lonLatCells } from '../../../../../../src/planet/real-land/lay.ts';
import { earthGrid, readerOf } from '../step1/common.mts';
import { coarse } from '../step4a/form.mts';

const W = 2048, H = 1024, KM = (Math.PI * 6371) / H, J0 = Math.round((24 / 180) * H), J1 = H - J0;
/** The mean of `z` (where `ok`) within `km` of each cell: a box on the lon-lat grid, wider east and west towards the poles. */
function meanWithin(z: Float32Array, ok: Uint8Array, km: number): Float32Array {
  const r = Math.max(1, Math.round(km / KM)), sum = new Float64Array(W * H), cnt = new Float64Array(W * H), out = new Float32Array(W * H);
  for (let j = 0; j < H; j++) {
    const ri = Math.min(W / 4, Math.max(1, Math.round(r / Math.max(0.2, Math.cos(((j + 0.5) / H - 0.5) * Math.PI)))));
    let s = 0, c = 0;
    for (let i = -ri; i <= ri; i++) { const k = j * W + ((i + W) % W); if (ok[k]) { s += z[k]; c++; } }
    for (let i = 0; i < W; i++) {
      sum[j * W + i] = s; cnt[j * W + i] = c;
      const a = j * W + ((i - ri + W) % W), b = j * W + ((i + ri + 1) % W);
      if (ok[a]) { s -= z[a]; c--; } if (ok[b]) { s += z[b]; c++; }
    }
  }
  for (let i = 0; i < W; i++) {
    let s = 0, c = 0;
    for (let j = 0; j <= r && j < H; j++) { s += sum[j * W + i]; c += cnt[j * W + i]; }
    for (let j = 0; j < H; j++) {
      out[j * W + i] = c > 0 ? s / c : 0;
      const a = j - r, b = j + r + 1;
      if (a >= 0) { s -= sum[a * W + i]; c -= cnt[a * W + i]; } if (b < H) { s += sum[b * W + i]; c += cnt[b * W + i]; }
    }
  }
  return out;
}
export function seaOf(z: Float32Array): Record<string, number> {
  const sea = Uint8Array.from(z, (v) => (v < 0 ? 1 : 0)), land = Float32Array.from(z, (v) => (v >= 0 ? 1 : 0)), all = new Uint8Array(W * H).fill(1);
  const nearLand = meanWithin(land, all, 300), far = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) far[k] = sea[k] && nearLand[k] < 1e-6 ? 1 : 0;
  const round = meanWithin(z, sea, 300), fine = meanWithin(z, sea, 60);
  let area = 0, a35 = 0, a45 = 0, a60 = 0, deep = 0, trench = 0, mount = 0, smooth = 0, seaAll = 0;
  const rough: number[] = [], depths: number[] = [];
  for (let j = J0; j < J1; j++) {
    const ar = KM * KM * Math.cos(((j + 0.5) / H - 0.5) * Math.PI);
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (sea[k]) seaAll += ar;
      if (!far[k]) continue;
      area += ar;
      const d = -z[k];
      if (d < 3500) a35 += ar; else if (d < 4500) a45 += ar; else if (d < 6000) a60 += ar; else deep += ar;
      if (z[k] < round[k] - 1200) trench += ar;
      if (z[k] > round[k] + 1000) mount += ar;
      const r = Math.abs(z[k] - fine[k]);
      if (r < 40) smooth += ar;
      if ((i + j) % 7 === 0) { rough.push(r); depths.push(d); }
    }
  }
  rough.sort((a, b) => a - b); depths.sort((a, b) => a - b);
  return { farShare: area / seaAll, area: area / 1e6, under3500: a35 / area, to4500: a45 / area, to6000: a60 / area, deeper: deep / area, trench: trench / area, trenchKm: trench / 80 / (area / 1e6), mount: mount / area, rough: rough[rough.length >> 1] ?? 0, rough90: rough[Math.floor(rough.length * 0.9)] ?? 0, smooth: smooth / area, depth: depths[depths.length >> 1] ?? 0 };
}
const pc = (v: number) => (100 * v).toFixed(1);
export const saidSea = (name: string, m: Record<string, number>) => `${name.padEnd(12)} deep sea ${m.area.toFixed(0)} M km² (${pc(m.farShare)} % of the sea), middle depth ${Math.round(m.depth)} m; shallower than 3,500 / to 4,500 / to 6,000 / deeper: ${pc(m.under3500)} / ${pc(m.to4500)} / ${pc(m.to6000)} / ${pc(m.deeper)} %; trenches ${pc(m.trench)} % (${Math.round(m.trenchKm)} km a M km²); stands 1,000 m above its surroundings ${pc(m.mount)} %; rough at 60 km: middle ${Math.round(m.rough)} m, nine tenths under ${Math.round(m.rough90)} m; smooth ${pc(m.smooth)} %`;

if (process.argv[1]?.endsWith('sea.mts')) {
  if (process.env.EARTH) {
    const earth = await earthGrid(), read = readerOf(earth), z = new Float32Array(W * H), cells = lonLatCells(-180, 90, 360 / W, 180 / H, W, H, EARTH_KM), p = [0, 0, 0];
    for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) { cells.dir(i, j, p); z[k] = read(p); }
    console.log(saidSea('the Earth', seaOf(z)));
  }
  for (const a of process.argv.slice(2)) {
    const [name, path] = a.split('='), b = readFileSync(path), g = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 2 * 4096 * 2048));
    console.log(saidSea(name, seaOf(coarse(g, 4096, 2048))));
  }
}
