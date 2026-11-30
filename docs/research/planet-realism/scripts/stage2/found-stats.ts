// Stage 2: a foundation's levels (its cells' heights against the sea, crust and thickness), against the Earth's as a
// foundation would hold it (earth-src.bin).  node found-stats.ts <foundation.mmf|source.bin> ...
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { deserialize } from 'node:v8';
const R0 = '/home/user/MapMaker';
const { decodeFoundation } = await import(`${R0}/src/planet/foundation.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
export function levels(heights: ArrayLike<number>, level: number) {
  const mesh = meshAt(level), n = mesh.n, land: Array<[number, number]> = [];
  let la = 0, all = 0, rise: number[] = [], shore: number[] = [], beside: number[] = [], second: number[] = [];
  for (let c = 0; c < n; c++) {
    if (Math.abs(mesh.lat[c]) > Math.PI / 3) continue;
    all += mesh.area[c];
    if (heights[c] > 0) { land.push([heights[c], mesh.area[c]]); la += mesh.area[c]; }
    // (The rise at the coast: between a land cell and each sea cell beside it, metres a kilometre.)
    {
      // (Land cells on the coast; sea cells beside land; and sea cells one further out.)
      let nearSea = false, nearLand = false, nearBeside = false;
      for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) {
        const o = mesh.nbr[e];
        if (heights[o] <= 0) nearSea = true; else nearLand = true;
        if (heights[o] <= 0) for (let e2 = mesh.nbrStart[o]; e2 < mesh.nbrStart[o + 1]; e2++) if (heights[mesh.nbr[e2]] > 0) nearBeside = true;
      }
      if (heights[c] > 0 && nearSea) shore.push(heights[c]);
      if (heights[c] <= 0 && nearLand) beside.push(heights[c]);
      if (heights[c] <= 0 && !nearLand && nearBeside) second.push(heights[c]);
    }
    if (heights[c] > 0) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const o = mesh.nbr[e]; if (heights[o] <= 0) rise.push((heights[c] - heights[o]) / (Math.sqrt((4 * Math.PI) / n) * 6371 * 1.07)); }
  }
  // (D297) The land by how many cells it lies from the sea (1: on the coast): its share of the land and its middle
  // height there; and how much of the land lies low (under 300 m) three cells or more from the sea.
  const hops = new Int32Array(n);
  let front: number[] = [];
  for (let c = 0; c < n; c++) if (heights[c] > 0) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (heights[mesh.nbr[e]] <= 0) { hops[c] = 1; front.push(c); break; }
  for (let k = 2; front.length; k++) { const next: number[] = []; for (const c of front) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const o = mesh.nbr[e]; if (heights[o] > 0 && !hops[o]) { hops[o] = k; next.push(o); } } front = next; }
  const byHop: number[][] = [[], [], [], []], hopArea = [0, 0, 0, 0];
  let lowFar = 0;
  for (let c = 0; c < n; c++) {
    if (Math.abs(mesh.lat[c]) > Math.PI / 3 || !(heights[c] > 0) || !hops[c]) continue;
    const k = Math.min(4, hops[c]) - 1;
    byHop[k].push(heights[c]); hopArea[k] += mesh.area[c];
    if (hops[c] >= 3 && heights[c] < 300) lowFar += mesh.area[c];
  }
  const med = (v: number[]) => { v.sort((a, b) => a - b); return v.length ? Math.round(v[v.length >> 1]) : NaN; };
  land.sort((a, b) => a[0] - b[0]);
  const q = (f: number) => { let acc = 0; for (const [h, a] of land) { acc += a; if (acc >= f * la) return Math.round(h); } return NaN; };
  const under = (t: number) => { let acc = 0; for (const [h, a] of land) if (h < t) acc += a; return Math.round((1000 * acc) / la) / 10; };
  rise.sort((a, b) => a - b);
  const qs = (v: number[]) => { v.sort((a, b) => a - b); return [0.25, 0.5, 0.75].map((f) => Math.round(v[Math.floor(f * v.length)])); };
  return { 'land % (under 60 deg)': Math.round((1000 * la) / all) / 10, 'under 200 m %': under(200), 'under 500 m %': under(500), 'under 1000 m %': under(1000), 'height centiles 10/25/50/75/90/99': [q(0.1), q(0.25), q(0.5), q(0.75), q(0.9), q(0.99)], 'rise between coast cells m/km (25/50/75)': [0.25, 0.5, 0.75].map((f) => Math.round(100 * rise[Math.floor(f * rise.length)]) / 100),
    'land by cells from the sea 1/2/3/4+: % of land': hopArea.map((v) => Math.round((1000 * v) / la) / 10), 'its middle height m': byHop.map(med), 'low land (under 300 m) 3+ cells from the sea, % of land': Math.round((1000 * lowFar) / la) / 10,
    'coast land cells m (25/50/75)': qs(shore), 'sea cells beside land m': qs(beside), 'sea cells one further out m': qs(second) };
}
if (process.argv[1]?.endsWith('found-stats.ts')) for (const f of process.argv.slice(2)) {
  if (f.endsWith('.mmf')) {
    const fo = await decodeFoundation(new Uint8Array(readFileSync(f)), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
    const sea = fo.products.sea, tec = fo.products.tectonics;
    console.log(f.split('/').pop(), JSON.stringify(levels(sea.heights as Int16Array, fo.level)));
    console.log('  tectonics fields:', Object.keys(tec).map((k) => `${k}:${(tec[k] as { length?: number })?.length ?? typeof tec[k]}`).join(' '));
  } else {
    const s = deserialize(readFileSync(f));
    console.log(f.split('/').pop(), JSON.stringify(levels(s.heights, s.meshLevel)));
  }
}
