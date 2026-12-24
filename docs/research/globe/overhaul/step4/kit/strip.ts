// A stretch of the sky's glow worked out directly, for judging the maker without making the whole sky (step 4's kit):
// the band unrolled by the galaxy's own longitude and latitude, as fine as the sky's picture (4,096 across) holds it.
//   node --disable-warning=ExperimentalWarning docs/research/globe/overhaul/step4/kit/strip.ts <out.f32> <lon from> <lon to> <lat from> <lat to> [dots a degree]
// Writes the light as numbers (red, green, blue; stars of magnitude 0 a steradian), rows from the top, longitude
// rising leftward as the sky is seen from inside; kit/preview.py draws it.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Sky, ourGalaxy, sunsPlace, galactic } from '../../../../../../src/globe3d/sky-maker.ts';

interface Job { l0: number; l1: number; b0: number; b1: number; W: number; H: number; y0: number; y1: number; texel: number }
if (!isMainThread) {
  const sky = new Sky(ourGalaxy(), sunsPlace());
  void workerData;
  parentPort!.on('message', (j: Job) => {
    const px = new Float32Array((j.y1 - j.y0) * j.W * 3);
    for (let y = j.y0; y < j.y1; y++) for (let x = 0; x < j.W; x++) {
      const d = galactic(j.l1 - ((x + 0.5) / j.W) * (j.l1 - j.l0), j.b1 - ((y + 0.5) / j.H) * (j.b1 - j.b0));
      sky.glowToward(d[0], d[1], d[2], j.texel, px, ((y - j.y0) * j.W + x) * 3);
    }
    parentPort!.postMessage({ j, px }, [px.buffer as ArrayBuffer]);
  });
} else {
  const [out, l0, l1, b0, b1, ppd = '11.378'] = process.argv.slice(2);
  const L0 = Number(l0), L1 = Number(l1), B0 = Number(b0), B1 = Number(b1), P = Number(ppd);
  const W = Math.round((L1 - L0) * P), H = Math.round((B1 - B0) * P), texel = Math.max(Math.PI / 2048, Math.PI / 180 / P);
  const all = new Float32Array(W * H * 3), jobs: Job[] = [];
  for (let y = 0; y < H; y += 4) jobs.push({ l0: L0, l1: L1, b0: B0, b1: B1, W, H, y0: y, y1: Math.min(H, y + 4), texel });
  let left = jobs.length;
  const t0 = Date.now();
  const workers: Worker[] = [];
  await new Promise<void>((done, fail) => {
    for (let k = 0; k < cpus().length; k++) {
      const w = new Worker(new URL(import.meta.url), { workerData: {} });
      workers.push(w);
      const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else void w.terminate(); };
      w.on('error', fail);
      w.on('message', (m: { j: Job; px: Float32Array }) => { all.set(m.px, m.j.y0 * W * 3); if (--left === 0) done(); else next(); });
      next();
    }
  });
  await Promise.all(workers.map((w) => w.terminate()));
  writeFileSync(out, Buffer.from(all.buffer));
  console.log(`${out}: ${W} x ${H}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
