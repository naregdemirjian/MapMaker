// (D369) A planet's region pictures in Node, as the app makes them, without and with the finer pattern: a planet's
// ground made as stage3/s3.ts makes it (its relief, lakes and ground's source from s3.ts's cache), its fine pattern
// (D352), then reliefDetail over a few regions. Pictures and times.
//   [MM_ROOT=<sources>] node try.ts <s3 cache folder> <seed> <out folder> "lon,lat,km;..."
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deserialize, serialize } from 'node:v8';
import { inflateSync } from 'node:zlib';
import { Worker } from 'node:worker_threads';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker', S3 = `${R0}/docs/research/planet-realism/scripts/stage3`;
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { TASKS } = await import(`${R0}/src/planet/worker/tasks.ts`);
const { waterPatch } = await import(`${R0}/src/planet/detail/water.ts`);
const { corridorPatch } = await import(`${R0}/src/planet/detail/ground.ts`);
const { T, faceCells, faceDir, cellA, cellB, lonLatOf } = await import(`${R0}/src/planet/detail/cube.ts`);
const { encodePNG } = await import(`${R0}/src/export/png.ts`);
const { reliefDetail } = await import(`${R0}/src/planet/detail/relief-map.ts`);
const { decodeEarthPattern } = await import(`${R0}/src/planet/detail/pattern.ts`);
const { decodeEarthFiner, planetFiner } = await import(`${R0}/src/planet/detail/finer.ts`);
const [dir, seedS, out, regionsS] = process.argv.slice(2), seed = Number(seedS), L = 3, NW = Number(process.env.WORKERS ?? 3);
mkdirSync(out, { recursive: true });
const def = newDefinition('earthlike', seed);
const t00 = performance.now(), say = (s: string) => console.log(`${((performance.now() - t00) / 1000).toFixed(1)} s  ${s}`);
const relief: any = deserialize(readFileSync(`${dir}/relief-${seed}.bin`)), g: any = deserialize(readFileSync(`${dir}/gsrc-${seed}.bin`)), lakes: any = deserialize(readFileSync(`${dir}/lakes-${seed}.bin`));
const run = (task: string, args: any) => (TASKS as any)[task](structuredClone(args), () => {});
const N = faceCells(L), data: Int16Array = relief.data.slice(), R = relief.radiusKm;
const made = `${out}/made-${seed}.bin`;
let m: any;
if (existsSync(made)) m = deserialize(readFileSync(made));
else {
  const base1: any = run('reliefBase', { radiusKm: R, N, data, noSea: false });
  const corridor: any = run('riverCorridor', { grid: base1, rain: g.rain, radiusKm: R });
  const k = 2 ** L, all: any[] = []; for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
  const ground = new Uint8Array(3 * 6 * N * N), PW = 4096, PH = 2048, lakePixels = new Uint8Array(PW * PH), dirv: any = [0, 0, 0];
  const lakeAt = (face: number, gi: number, gj: number) => {
    const [lon, lat] = lonLatOf(faceDir(face, cellA(gi, N), cellB(gj, N), dirv));
    const y = Math.max(0, Math.min(PH - 1, Math.floor(((90 - lat) / 180) * PH))), x = Math.floor(((lon + 180) / 360) * PW);
    const half = Math.min(PW >> 3, Math.floor(((0.5 * (90 / N)) / Math.max(0.02, Math.cos((lat * Math.PI) / 180))) / (360 / PW)));
    for (let d = -half; d <= half; d++) lakePixels[y * PW + ((x + d) % PW + PW) % PW] = 1;
  };
  let next = 0;
  await Promise.all(Array.from({ length: NW }, () => new Promise<void>((done) => {
    const w = new Worker(`${S3}/s3-worker.ts`, { workerData: { root: R0 } }); let t: any = null;
    const send = () => { if (next >= all.length) { void w.terminate(); done(); return; } t = all[next++]; const h = new Int16Array(T * T); for (let j = 0; j < T; j++) { const row = (t.face * N + t.y * T + j) * N + t.x * T; h.set(data.subarray(row, row + T), j * T); }
      w.postMessage({ ...t, level: L, src: g.src, h, rain: null, water: waterPatch(lakes.water, t.face, L, t.x, t.y), corridor: corridorPatch(corridor, t.face, L, t.x, t.y) }); };
    w.on('message', (r: any) => { if (r !== 'ready') { for (let j = 0; j < T; j++) { const at = (t.face * N + t.y * T + j) * N + t.x * T; ground.set(r.rgb.subarray(3 * j * T, 3 * (j + 1) * T), 3 * at);
        if (r.surface) for (let i = 0; i < T; i++) { const v = r.surface[j * T + i]; if (v === v && Math.round(v) > data[at + i]) data[at + i] = Math.round(v); if (v === v) lakeAt(t.face, t.x * T + i, t.y * T + j); } } } send(); });
    w.on('error', (e) => { console.error(e); process.exit(1); });
  })));
  say('ground tiles');
  const base: any = run('reliefBase', { radiusKm: R, N, data, noSea: false });
  const frozen: any = run('frozenSea', { meshLevel: g.src.meshLevel, frozen: g.src.frozen, height: g.src.height, noSea: g.src.noSea, thin: g.src.world.thin });
  const gb: any = run('groundBase', { radiusKm: R, N, data, ground, noSea: false, frozenSea: frozen });
  const earth = decodeEarthPattern(new Uint8Array(inflateSync(readFileSync(`${R0}/data/terrain/earth-pattern.bin`))));
  const { pattern } = run('finePattern', { pixels: gb.pixels, heights: base.data, earth, seed: def.seed, none: lakePixels });
  const pixels = gb.pixels.slice();
  for (let q = 0; q < PW * PH; q++) if (base.data[q] > 0) for (let c = 0; c < 3; c++) pixels[4 * q + c] = Math.max(0, Math.min(255, pixels[4 * q + c] + pattern[3 * q + c]));
  m = { radiusKm: R, N, data, base, ground, groundBase: gb, frozenSea: frozen, corridor, pattern, groundBaseFine: { width: PW, height: PH, pixels }, lakePixels };
  writeFileSync(made, serialize(m));
  say('ground, its whole picture and fine pattern');
}
const finer = decodeEarthFiner(new Uint8Array(inflateSync(readFileSync(`${R0}/data/terrain/earth-finer.bin`))));
const lp = m.lakePixels; delete m.lakePixels;
const cover = { width: 4096, height: 2048, pixels: m.groundBase.pixels };
writeFileSync(`${out}/world-${seed}.png`, encodePNG(4096, 2048, m.groundBaseFine.pixels));
(regionsS ?? '').split(';').filter(Boolean).forEach((s, n) => {
  const [lon0, lat0, km] = s.split(',').map(Number), dLat = (km / 2 / R) * (180 / Math.PI), dLon = dLat / Math.cos((lat0 * Math.PI) / 180) * 1.6;
  const r = { west: lon0 - dLon, east: lon0 + dLon, south: lat0 - dLat, north: lat0 + dLat };
  const pics: any[] = [];
  const modes = (process.env.MODES ?? 'fine,finer').split(',');
  for (const mode of modes) {
    // ('rule': the tie alone; 'rest': the pieces alone)
    const e = mode === 'rule' ? { ...finer, gain: 0 } : mode === 'rest' ? { ...finer, rule2: new Float32Array(54), rule4: new Float32Array(54) } : finer;
    const mm = { ...m, ...(mode !== 'fine' ? { finer: planetFiner(e, def.seed, m.groundBaseFine, m.base.data, lp) } : {}) };
    const t0 = performance.now(), d: any = reliefDetail(mm, r, 'try', 2048, cover, true), t1 = performance.now();
    say(`region ${n + 1} (${d.width} x ${d.height}) ${mode}: ${(t1 - t0).toFixed(0)} ms`);
    // land's colour; the sea a plain blue
    const px = new Uint8Array(4 * d.width * d.height);
    for (let k = 0; k < d.width * d.height; k++) { const sea = d.data[k] < 0; px[4 * k] = sea ? 24 : d.colour[4 * k]; px[4 * k + 1] = sea ? 44 : d.colour[4 * k + 1]; px[4 * k + 2] = sea ? 73 : d.colour[4 * k + 2]; px[4 * k + 3] = 255; }
    pics.push({ w: d.width, h: d.height, px });
  }
  const W = pics[0].w, H = pics[0].h, Q = pics.length, both = new Uint8Array(4 * (Q * W + 8 * (Q - 1)) * H).fill(255), WW = Q * W + 8 * (Q - 1);
  for (let j = 0; j < H; j++) for (let q = 0; q < Q; q++) both.set(pics[q].px.subarray(4 * j * W, 4 * (j + 1) * W), 4 * (j * WW + q * (W + 8)));
  writeFileSync(`${out}/region${n + 1}-${seed}${process.env.TAG ?? ''}.png`, encodePNG(WW, H, both));
});
process.exit(0);
