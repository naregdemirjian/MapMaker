// The Earth's test foundation with the ice of an ice age added: the engine's own climate over the Earth's land with
// 180 parts in a million of carbon dioxide (the 'ice-age' preset), its ice sheets' thickness.
//   node earth-ice.ts <earth-src.bin> <out.bin>
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize, serialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const src = deserialize(readFileSync(process.argv[2]));
const n = src.heights.length, kinds = Uint8Array.from({ length: n }, (_, c) => (src.continental[c] ? 2 : 1));
const def = newDefinition('earthlike', 1);
const params = { level: src.meshLevel, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const pipe = new Pipeline(new LocalExecutor());
pipe.adopt('the Earth', [{ key: pipe.keyOf('tectonics', def, params), data: { times: Float64Array.of(0), heights: src.heights, frameSea: Float64Array.of(0), kinds } }]);
const W = src.ice.width, H = src.ice.height;
const raster = async (layer: string) => (await pipe.product('raster', def, { ...params, width: W, height: H, layer })).data.raster as Float32Array;
const temp = await raster('temperature'), rain = await raster('precipitation'), elev = await raster('elevation');
const T0 = Number(process.env.T0 ?? 4), ice = new Float32Array(W * H);
let land = 0, iced = 0, tmin = 1e9, tmax = -1e9, rmax = 0;
for (let j = 0; j < H; j++) { const w = Math.cos(((j + 0.5) / H - 0.5) * Math.PI); for (let i = 0; i < W; i++) { const k = j * W + i; if (!(elev[k] > 0)) continue; land += w; tmin = Math.min(tmin, temp[k]); tmax = Math.max(tmax, temp[k]); rmax = Math.max(rmax, rain[k]);
  const t = Math.max(0, Math.min(1, (T0 - temp[k]) / 4)) * (rain[k] > Number(process.env.P0 ?? 200) ? 1 : 0); ice[k] = 400 * t; if (t > 0.5) iced += w; } }
console.log('land temperatures', tmin.toFixed(0), 'to', tmax.toFixed(0), '; most rain', rmax.toFixed(0), '; ice-age ice over', (100 * iced / land).toFixed(0), '% of the land');
for (const lat of [70, 60, 50, 45, 40]) { const j = Math.round((90 - lat) / 180 * H); let k = 0, l = 0; for (let i = 0; i < W; i++) { if (elev[j * W + i] > 0) { l++; if (ice[j * W + i] > 200) k++; } } console.log('  at', lat, 'N:', l ? (100 * k / l).toFixed(0) : '-', '% of the land under ice-age ice'); }
src.iceMax = { width: W, height: H, data: ice };
writeFileSync(process.argv[3], serialize(src));
