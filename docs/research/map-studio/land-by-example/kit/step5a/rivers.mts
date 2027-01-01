// Step 5A, part A (D4067): a planet's rivers as its map draws them, measured the way rivers-earth.mts measures the
// Earth map's: at each zoom of the plain terrain view at 1,916 x 1,118, how many km of river show to a million km² of
// land and how thick they are drawn; before (three widths by rank, everything at every zoom: basemap.ts
// drawRiverLines) and now (by the water carried: src/render-engine/river-flows.ts). From the repository's folder:
//   node docs/research/map-studio/land-by-example/kit/step5a/rivers.mts <folder> <land> [<land> …]
// <folder>, <land>: what ../step1/app.e2e.ts wrote with RIVERS=<folder> (<land>-heights.i16, <land>-rain.f32,
// <land>.json): the heights a map's rivers are worked out on and the water that runs off them.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { riverSteps, type RiverRain } from '../../../../../../src/terrain/rivers.ts';
import { bendSteps } from '../../../../../../src/terrain/river-bends.ts';
import { whole } from '../../../../../../src/terrain/pieces.ts';
import { leastFlowDrawn, classOfFlow, leastClassShown, linesShown, classWidthPx, STUB_PX } from '../../../../../../src/render-engine/river-flows.ts';
import { CLASS_PX, classOf } from './rivers-earth.mts';

const [folder, ...lands] = process.argv.slice(2);
for (const land of lands) {
  const head = JSON.parse(readFileSync(join(folder, `${land}.json`), 'utf8')), hb = readFileSync(join(folder, `${land}-heights.i16`));
  const grid = { width: head.width, height: head.height, step: head.step, data: new Int16Array(hb.buffer.slice(hb.byteOffset, hb.byteOffset + 2 * head.width * head.height)) };
  let rain: RiverRain | null = null;
  if (head.rain) { const rb = readFileSync(join(folder, `${land}-rain.f32`)); rain = { ...head.rain, data: new Float32Array(rb.buffer.slice(rb.byteOffset, rb.byteOffset + 4 * head.rain.width * head.rain.height)), key: 'k' }; }
  const R = head.radiusKm as number, KM = (Math.PI * R) / 180;
  let landKm2 = 0;
  for (let j = 0; j < grid.height; j++) { const a = (KM * 180 / grid.height) * (KM * 360 / grid.width) * Math.cos(((90 - (j + 0.5) * 180 / grid.height) * Math.PI) / 180); for (let i = 0; i < grid.width; i++) if (grid.data[j * grid.width + i] * grid.step > 0) landKm2 += a; }
  const M = landKm2 / 1e6, t0 = performance.now();
  const r = whole(bendSteps(whole(riverSteps(grid as never, undefined, rain, true)), R));
  console.log(`\n${land}: land ${M.toFixed(1)} million km²; ${r.ranks.length} river lines (${((performance.now() - t0) / 1000).toFixed(1)} s)${r.flows ? '' : '; the water is not known: drawn as before'}`);
  // Each stretch: its length, its line and that line's rank, the water at its upper end.
  const len: number[] = [], rank: number[] = [], flow: number[] = [], lineOf: number[] = [];
  let greatest = 0;
  r.lines.coordinates.forEach((line, n) => {
    for (let k = 0; k + 1 < line.length; k++) {
      const a = line[k], b = line[k + 1];
      len.push(Math.hypot((b[0] - a[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180), b[1] - a[1]) * KM); rank.push(r.ranks[n]); flow.push(r.flows ? r.flows[n][k] : 0); lineOf.push(n);
      if (r.flows && r.flows[n][k + 1] > greatest) greatest = r.flows[n][k + 1];
    }
  });
  const all = len.reduce((s, v) => s + v, 0), by = [0, 0, 0];
  len.forEach((l, q) => { by[classOf(rank[q])] += l; });
  console.log(`  before, at every zoom: ${Math.round(all).toLocaleString('en')} km, ${Math.round(all / M).toLocaleString('en')} km to a million km² of land; ${CLASS_PX.join(' / ')} px: ${by.map((v) => `${Math.round(v / M)} (${Math.round((100 * v) / all)} %)`).join(' / ')}`);
  if (!r.flows) continue;
  const marks = [150, 500, 1500, 5000, 15000, 50000];
  console.log(`  the greatest river carries ${Math.round(greatest).toLocaleString('en')} m³/s; km to a million km² of land carrying at least ${marks.join(' / ')} m³/s: ${marks.map((m) => Math.round(len.reduce((s, l, q) => s + (flow[q] >= m ? l : 0), 0) / M)).join(' / ')}; mouths (lines) of at least these: ${marks.map((m) => r.flows!.filter((f) => f[f.length - 1] >= m).length).join(' / ')}`);
  console.log('  now: zoom  km/px  least m³/s shown  lines  km to a million km² of land   of it 1.4 px and wider / 0.85 to 1.4 / thinner   the widest, the thinnest px');
  for (let z = 0; z <= 8; z += 0.5) {
    const mpp = (KM * 1000) / ((0.96 * 1916 / 360) * 2 ** z) * (1916 / 1920), bands = [0, 0, 0], least0 = leastClassShown(mpp), keep = linesShown(r as never, least0, ((STUB_PX * mpp) / 1000) * (6371.0088 / R));
    let most = 0, least = Infinity;
    len.forEach((l, q) => { const c = classOfFlow(flow[q]); if (c < least0 || !keep[lineOf[q]]) return; const w = classWidthPx(c, mpp); bands[w >= 1.4 ? 0 : w >= 0.85 ? 1 : 2] += l; if (w > most) most = w; if (w < least) least = w; });
    const shown = bands[0] + bands[1] + bands[2];
    console.log(`       ${z.toFixed(1).padStart(4)}  ${(mpp / 1000).toFixed(2).padStart(5)}  ${Math.round(leastFlowDrawn(mpp)).toLocaleString('en').padStart(8)}  ${String(keep.reduce((s2, v) => s2 + (v ? 1 : 0), 0)).padStart(5)}  ${Math.round(shown / M).toLocaleString('en').padStart(8)}   ${shown ? bands.map((v) => `${Math.round(v / M)} (${Math.round((100 * v) / shown)} %)`).join(' / ') : '-'}   ${shown ? `${most.toFixed(2)}, ${least.toFixed(2)}` : ''}`);
  }
}
