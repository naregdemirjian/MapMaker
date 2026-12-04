// (D341) The Earth's held-out places (the colour test's fixture: 1,500 places the colours' fit never saw): the kinds'
// measured colours mixed over a span of rain (a factor e^±rain) and of warmth (±warm °C) round each place, against the
// Earth as photographed; the share of the photograph's variety explained and the error (of 255), on all the wild land
// and where NASA's land cover agrees with the engine's kind. The kinds a place would be are read from what the model
// reads of it (its warmest and coldest months, its rain against what could evaporate): the rules of life/biomes.ts.
//   [MM_ROOT=<sources>] node --disable-warning=ExperimentalWarning soft-edges-earth.ts
import { readFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { measuredColour } = await import(`${R0}/src/planet/life/earth-colours.ts`);
const check = JSON.parse(readFileSync(`${R0}/test/fixtures/earth-colours-check.json`, 'utf8'));
function explained(given: number[][], photo: number[][]) {
  const mean = [0, 1, 2].map((ch) => photo.reduce((t, p) => t + p[ch], 0) / photo.length);
  let err = 0, vari = 0;
  photo.forEach((p, i) => { for (let ch = 0; ch < 3; ch++) { err += (given[i][ch] - p[ch]) ** 2; vari += (p[ch] - mean[ch]) ** 2; } });
  return { explained: 1 - err / vari, error: Math.sqrt(err / (3 * photo.length)) };
}
const kindFrom = (x: number[], own: string): string => {
  const hot = x[0], mat = (x[0] + x[1]) / 2, ai = 10 ** x[2] - 0.01;
  if (own === 'swamp' || own === 'wetland') return own;
  if (10 ** x[6] - 1 > 50 || hot < 0) return 'ice';
  if (hot < 10) return own === 'alpine' || own === 'polarDesert' || own === 'tundra' ? own : 'tundra';
  if (mat < 10 && ai < 0.1) return 'desert';
  if (mat < 3) return ai < 0.25 ? 'steppe' : 'boreal';
  if (mat < 18) return ai < 0.2 ? (mat < 10 ? 'steppe' : 'desert') : ai < 0.5 ? 'steppe' : ai < 0.75 ? (own === 'mediterranean' ? own : 'grassland') : ai > 2 ? 'temperateRainforest' : 'temperateForest';
  return ai < 0.2 ? 'desert' : ai < 0.5 ? (mat >= 20 ? 'savanna' : 'steppe') : ai < 0.9 ? 'savanna' : ai < 1.4 ? 'tropicalSeasonal' : 'rainforest';
};
for (const [rain, warm] of [[0, 0], [0.4, 0], [0.5, 0], [0.7, 0], [0, 1.5], [0, 3], [0.5, 1.5], [0.5, 3], [0.7, 1.5]]) {
  const soft: number[][] = [];
  check.kinds.forEach((kind: string, i: number) => {
    const x = check.inputs[i], base = measuredColour(kind, x) ?? check.biomes[i];
    if (kindFrom(x, kind) !== kind) { soft.push(base); return; }
    const mix = [0, 0, 0], N = rain ? 21 : 1, M = warm ? 9 : 1;
    for (let s = 0; s < N; s++) for (let t = 0; t < M; t++) {
      const by = N > 1 ? ((s / (N - 1)) * 2 - 1) * rain / Math.LN10 : 0, d = M > 1 ? ((t / (M - 1)) * 2 - 1) * warm : 0;
      const col = measuredColour(kindFrom([x[0] + d, x[1] + d, x[2] + by, x[3], x[4], x[5], x[6]], kind), x) ?? base;
      for (let k = 0; k < 3; k++) mix[k] += col[k] / (N * M);
    }
    soft.push(mix);
  });
  const every = check.kinds.map((_: unknown, i: number) => i), agreeing = every.filter((i: number) => check.agrees[i]);
  const on = (idx: number[]) => explained(idx.map((i) => soft[i]), idx.map((i) => check.photo[i]));
  const a = on(every), g = on(agreeing);
  console.log(`rain e^±${rain}, warmth ±${warm} °C: all the wild land ${(100 * a.explained).toFixed(1)} % (error ${a.error.toFixed(1)}); where the land cover agrees ${(100 * g.explained).toFixed(1)} % (${g.error.toFixed(1)})`);
}
