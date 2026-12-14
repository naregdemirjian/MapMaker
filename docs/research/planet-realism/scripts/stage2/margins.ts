// Stage 2: a foundation's margins: the continents' crust under the sea (how much, how deep) and the sea cells beside
// land by their crust, against the Earth's as a foundation would hold it.  node margins.ts <source.bin> ...
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = '/home/user/MapMaker';
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
for (const f of process.argv.slice(2)) {
  const s = deserialize(readFileSync(f)), mesh = meshAt(s.meshLevel), n = mesh.n, h = s.heights, cont = s.continental;
  let all = 0, land = 0, contA = 0, contSea = 0;
  const depthCont: number[] = [], besideCont: number[] = [], besideOcean: number[] = [];
  for (let c = 0; c < n; c++) {
    if (Math.abs(mesh.lat[c]) > Math.PI / 3) continue;
    const a = mesh.area[c]; all += a;
    if (h[c] > 0) land += a;
    if (cont[c]) contA += a;
    if (cont[c] && !(h[c] > 0)) { contSea += a; depthCont.push(h[c]); }
    if (!(h[c] > 0)) { let near = false; for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (h[mesh.nbr[e]] > 0) near = true; if (near) (cont[c] ? besideCont : besideOcean).push(h[c]); }
  }
  const q = (v: number[]) => { v.sort((a, b) => a - b); return v.length ? [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => Math.round(v[Math.floor(p * v.length)])) : []; };
  console.log(`${f.split('/').pop()}: land ${(100 * land / all).toFixed(1)} % of the surface (under 60 deg); continents' crust ${(100 * contA / all).toFixed(1)} %, of it under the sea ${(100 * contSea / all).toFixed(1)} % of the surface, at depths 10/25/50/75/90: ${q(depthCont)}`);
  console.log(`   sea cells beside land: ${besideCont.length} on the continents' crust at ${q(besideCont)}; ${besideOcean.length} on the ocean's at ${q(besideOcean)}`);
}
