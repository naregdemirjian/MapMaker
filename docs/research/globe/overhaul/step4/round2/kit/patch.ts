// A part of the sky worked out directly, for judging the maker without making the whole sky (step 4, round 2): the
// glow unrolled by the galaxy's own longitude and latitude, as fine as the sky's picture holds it, and (STARS=1) the
// stars that stand in that part.
//   node --disable-warning=ExperimentalWarning patch.ts <out prefix> <lon from> <lon to> <lat from> <lat to> [dots a degree 11.378]
// MAKER=<path of a sky-maker.ts> works with another copy of the maker (the one before, kept in a scratch folder);
// FACTS=<json> gives the Sun's place its real clouds (scripts/sky-near-clouds.json; left out: the maker's own default).
// Writes <prefix>.f32 (red, green, blue; rows from the top, longitude rising leftward as the sky is seen from inside),
// <prefix>.json (its size and frame) and <prefix>.stars.f32 (seven numbers a star: its direction in the galaxy's
// axes, its magnitude, its colour). look2.py draws them as the app would.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const MAKER = pathToFileURL(resolve(process.env.MAKER ?? new URL('../../../../../../../src/globe3d/sky-maker.ts', import.meta.url).pathname)).href;
const M = await import(MAKER);
const facts = process.env.FACTS && existsSync(process.env.FACTS) ? JSON.parse(readFileSync(process.env.FACTS, 'utf8')) : undefined;
// (The known clouds' rule stands beside the maker; a maker from before it has none.)
const KNOWN = MAKER.replace(/sky-maker\.ts$/, 'sky-known.ts');
const K = facts && existsSync(new URL(KNOWN)) ? await import(KNOWN) : null;
// (For trying rules: RULES='{"rough":0.8}' changes the clouds' rules, KNOWN='{"dust":2}' the known clouds'.)
const CLOUDS = MAKER.replace(/sky-maker\.ts$/, 'sky-clouds.ts');
if (process.env.RULES && existsSync(new URL(CLOUDS))) Object.assign((await import(CLOUDS)).CLOUD_RULES, JSON.parse(process.env.RULES));
if (process.env.KNOWN && K) Object.assign(K.KNOWN_RULES, JSON.parse(process.env.KNOWN));
// (For telling the dust's parts apart: LOT=0 leaves the clouds by lot out, THIN=<times> thins or thickens the dust between the clouds.)
// (DUST='{"thin":0.08}' and BULGE='{"light":26}' change the galaxy's own numbers; REDDENS='[0.84,1,1.32]' the dust's
// reddening; SET='{"colBulge":[1.3,0.95,0.7]}' numbers of the sky's own, as its kinds of stars' colours.)
const skyOf = () => {
  const g = M.ourGalaxy();
  if (process.env.LOT === '0') g.dust.clouds = 0;
  if (process.env.DUST) Object.assign(g.dust, JSON.parse(process.env.DUST));
  if (process.env.BULGE) Object.assign(g.bulge, JSON.parse(process.env.BULGE));
  if (process.env.THIN) g.dust.thin *= Number(process.env.THIN);
  if (process.env.REDDENS) (JSON.parse(process.env.REDDENS) as number[]).forEach((v, i) => { M.DUST_COLOUR[i] = v; });
  const sky = new M.Sky(g, K ? M.sunsPlace(K.knownSky(facts)) : M.sunsPlace());
  if (process.env.SET) Object.assign(sky, JSON.parse(process.env.SET));
  return sky;
};

interface Job { kind: 'glow' | 'stars'; l0: number; l1: number; b0: number; b1: number; W: number; H: number; y0: number; y1: number; texel: number; part: number; parts: number }
if (!isMainThread) {
  const sky = skyOf();
  void workerData;
  parentPort!.on('message', (j: Job) => {
    if (j.kind === 'glow') {
      const px = new Float32Array((j.y1 - j.y0) * j.W * 3);
      for (let y = j.y0; y < j.y1; y++) for (let x = 0; x < j.W; x++) {
        const d = M.galactic(j.l1 - ((x + 0.5) / j.W) * (j.l1 - j.l0), j.b1 - ((y + 0.5) / j.H) * (j.b1 - j.b0));
        sky.glowToward(d[0], d[1], d[2], j.texel, px, ((y - j.y0) * j.W + x) * 3);
      }
      parentPort!.postMessage({ j, px }, [px.buffer as ArrayBuffer]);
    } else {
      // (The stars of the part alone, where the maker can leave the others out early; all of them otherwise.)
      const mid = (j.l0 + j.l1) / 2, half = (j.l1 - j.l0) / 2 + 1, RAD = Math.PI / 180;
      const within = (dx: number, dy: number, dz: number): boolean => {
        const b = Math.asin(Math.max(-1, Math.min(1, dz))) / RAD;
        if (b < j.b0 - 1 || b > j.b1 + 1) return false;
        let dl = Math.atan2(dy, dx) / RAD - mid; dl -= 360 * Math.round(dl / 360);
        return Math.abs(dl) <= half;
      };
      const s = sky.stars(j.part, j.parts, Math.PI / 2048, within), ax = sky.p.axes as number[];
      const keep: number[] = [];
      for (let i = 0; i < s.n; i++) {
        // (The stars come in the picture's axes: back into the galaxy's.)
        const x = s.dir[3 * i], y = s.dir[3 * i + 1], z = s.dir[3 * i + 2];
        const gx = ax[0] * x + ax[3] * y + ax[6] * z, gy = ax[1] * x + ax[4] * y + ax[7] * z, gz = ax[2] * x + ax[5] * y + ax[8] * z;
        if (within(gx, gy, gz)) keep.push(gx, gy, gz, s.mag[i], s.rgb[3 * i], s.rgb[3 * i + 1], s.rgb[3 * i + 2]);
      }
      const out = Float32Array.from(keep);
      parentPort!.postMessage({ j, px: out }, [out.buffer as ArrayBuffer]);
    }
  });
} else {
  const [out, l0, l1, b0, b1, ppd = '11.378'] = process.argv.slice(2);
  const L0 = Number(l0), L1 = Number(l1), B0 = Number(b0), B1 = Number(b1), P = Number(ppd);
  const W = Math.round((L1 - L0) * P), H = Math.round((B1 - B0) * P), texel = Math.max(Math.PI / 2048, Math.PI / 180 / P);
  const all = new Float32Array(W * H * 3), jobs: Job[] = [], stars: Float32Array[] = [];
  const base = { l0: L0, l1: L1, b0: B0, b1: B1, W, H, texel };
  if (process.env.STARS === '1') for (let p = 0; p < 32; p++) jobs.push({ ...base, kind: 'stars', y0: 0, y1: 0, part: p, parts: 32 });
  if (process.env.GLOW !== '0') for (let y = 0; y < H; y += 4) jobs.push({ ...base, kind: 'glow', y0: y, y1: Math.min(H, y + 4), part: 0, parts: 1 });
  let left = jobs.length;
  const t0 = Date.now();
  const workers: Worker[] = [];
  await new Promise<void>((done, fail) => {
    for (let k = 0; k < cpus().length; k++) {
      const w = new Worker(new URL(import.meta.url), { workerData: {} });
      workers.push(w);
      const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else void w.terminate(); };
      w.on('error', fail);
      w.on('message', (m: { j: Job; px: Float32Array }) => { if (m.j.kind === 'glow') all.set(m.px, m.j.y0 * W * 3); else stars.push(m.px); if (--left === 0) done(); else next(); });
      next();
    }
  });
  await Promise.all(workers.map((w) => w.terminate()));
  const seconds = (Date.now() - t0) / 1000;
  if (process.env.GLOW !== '0') writeFileSync(out + '.f32', Buffer.from(all.buffer));
  let n = 0;
  if (process.env.STARS === '1') {
    const sum = new Float32Array(stars.reduce((s, p) => s + p.length, 0));
    let at = 0; for (const p of stars) { sum.set(p, at); at += p.length; }
    writeFileSync(out + '.stars.f32', Buffer.from(sum.buffer)); n = sum.length / 7;
  }
  writeFileSync(out + '.json', JSON.stringify({ W, H, l0: L0, l1: L1, b0: B0, b1: B1, ppd: P, seconds, stars: n }));
  console.log(`${out}: ${W} x ${H}, ${n} stars, ${seconds.toFixed(0)} s`);
}
