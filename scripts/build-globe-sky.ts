// Makes the sky behind the globe (D1040): the app's own sky, from the app's own model of a galaxy seen from within
// (src/globe3d/sky-maker.ts), in the form the globe draws (D444): the smooth light as a picture, the stars as points.
// Nothing is read from any photograph or star map; the real bright stars for the real Earth's sky come from the list
// scripts/sky-bright-stars.json made by scripts/fetch-sky-stars.mjs, and the places of the real sky's catalogued dark
// and glowing clouds from scripts/sky-near-clouds.json made by scripts/fetch-sky-clouds.mjs (both Wikidata, public
// domain; D1045).
//   node --disable-warning=ExperimentalWarning scripts/build-globe-sky.ts <out folder> [--size 4096] [--raw] [--no-webp] [--only stars|glow] [--quality 1]
// Writes sky-glow.webp (the glow, `size` by half of it), sky-stars.bin (the faint stars, every world's),
// sky-stars-own.bin (the bright stars by lot, for invented worlds) and, with the list at hand, sky-stars-earth.bin (the
// real bright stars, for the real solar system's worlds). `--raw` also keeps the light as numbers (glow.f32, stars.f32)
// for the step's kit to draw pictures from. Ten minutes on four processors at 4,096 (the stars half a minute,
// the glow the rest). The glow's picture is kept without loss (`--quality 1`): a lossy one shows coloured blocks
// through a long lens.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { Sky, ourGalaxy, sunsPlace, glowByte, packStars, skyColour, GLOW_UNIT, BRIGHT_FROM, starMapLight } from '../src/globe3d/sky-maker.ts';
import { knownSky, type SkyCloudList } from '../src/globe3d/sky-known.ts';

/** The Sun's place with the real sky's catalogued clouds about it. */
const ourPlace = () => sunsPlace(knownSky(JSON.parse(readFileSync(new URL('./sky-near-clouds.json', import.meta.url), 'utf8')) as SkyCloudList));

type Job = { kind: 'glow'; W: number; H: number; y0: number; y1: number } | { kind: 'stars'; part: number; parts: number };

if (!isMainThread) {
  const sky = new Sky(ourGalaxy(), ourPlace());
  parentPort!.on('message', (job: Job) => {
    if (job.kind === 'glow') {
      const px = sky.glowRows(job.W, job.H, job.y0, job.y1);
      parentPort!.postMessage({ job, px }, [px.buffer as ArrayBuffer]);
    } else {
      const s = sky.stars(job.part, job.parts);
      parentPort!.postMessage({ job, s }, [s.dir.buffer as ArrayBuffer, s.mag.buffer as ArrayBuffer, s.rgb.buffer as ArrayBuffer]);
    }
  });
} else {
  const args = process.argv.slice(2), out = args.find((a) => !a.startsWith('--'));
  if (!out) { console.error('usage: build-globe-sky.ts <out folder> [--size 4096] [--raw] [--no-webp]'); process.exit(1); }
  const flag = (name: string) => args.includes(name), value = (name: string, def: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
  const W = Number(value('--size', '4096')), H = W / 2, raw = flag('--raw');
  mkdirSync(out, { recursive: true });
  const t0 = Date.now(), log = (...a: unknown[]) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
  const place = ourPlace();

  // ---- the work, shared out over the processors
  const jobs: Job[] = [];
  const PARTS = 32, BAND = 8;
  const only = value('--only', '');
  if (only !== 'glow') for (let p = 0; p < PARTS; p++) jobs.push({ kind: 'stars', part: p, parts: PARTS });
  if (only !== 'stars') for (let y = 0; y < H; y += BAND) jobs.push({ kind: 'glow', W, H, y0: y, y1: Math.min(H, y + BAND) });
  const glow = new Float32Array(W * H * 3);
  const parts: Array<{ dir: Float32Array; mag: Float32Array; rgb: Float32Array }> = [];
  let left = jobs.length, rowsDone = 0;
  const workers: Worker[] = [];
  await new Promise<void>((done, fail) => {
    const n = Math.max(1, Math.min(cpus().length, Number(value('--workers', '64'))));
    for (let k = 0; k < n; k++) {
      const w = new Worker(new URL(import.meta.url), { workerData: {} });
      workers.push(w);
      const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else void w.terminate(); };
      w.on('error', fail);
      w.on('message', (m: { job: Job; px?: Float32Array; s?: { dir: Float32Array; mag: Float32Array; rgb: Float32Array } }) => {
        if (m.job.kind === 'glow') {
          glow.set(m.px!, m.job.y0 * W * 3); rowsDone += m.job.y1 - m.job.y0;
          if (rowsDone % (BAND * 32) === 0) log('glow', rowsDone, 'of', H, 'rows');
        } else { parts[m.job.part] = m.s!; if (m.job.part === PARTS - 1) log('stars'); }
        if (--left === 0) done(); else next();
      });
      next();
    }
  });
  await Promise.all(workers.map((w) => w.terminate()));
  void workerData;

  // ---- the stars: all of the model's, then shared out: the faint ones for every world, the bright ones by lot for
  // invented worlds; the real bright ones for the real solar system's worlds.
  const n = parts.reduce((s, p) => s + p.mag.length, 0);
  const dir = new Float32Array(n * 3), mag = new Float32Array(n), rgb = new Float32Array(n * 3);
  { let at = 0; for (const p of parts) { dir.set(p.dir, at * 3); mag.set(p.mag, at); rgb.set(p.rgb, at * 3); at += p.mag.length; } }
  log(n, 'stars to magnitude', place.limit, '; brighter than', [0, 1, 2, 3, 4, 5, 6, 6.5, 7, 8, 9, 10].map((v) => `${v}: ${mag.filter((m) => m < v).length}`).join(', '));
  if (raw && only !== 'glow') {
    const all = new Float32Array(n * 7);
    for (let i = 0; i < n; i++) all.set([dir[3 * i], dir[3 * i + 1], dir[3 * i + 2], mag[i], rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]], i * 7);
    writeFileSync(join(out, 'stars.f32'), Buffer.from(all.buffer));
  }
  if (raw && only !== 'stars') writeFileSync(join(out, 'glow.f32'), Buffer.from(glow.buffer));
  const write = (name: string, pick: (i: number) => boolean, from: { dir: Float32Array; mag: Float32Array; rgb: Float32Array }) => {
    const idx: number[] = [];
    for (let i = 0; i < from.mag.length; i++) if (pick(i)) idx.push(i);
    const d = new Float32Array(idx.length * 3), l = new Float32Array(idx.length * 3);
    idx.forEach((i, k) => {
      const e = starMapLight(from.mag[i]);
      for (let c = 0; c < 3; c++) { d[3 * k + c] = from.dir[3 * i + c]; l[3 * k + c] = e * from.rgb[3 * i + c]; }
    });
    const p = packStars(d, l);
    const file = Buffer.concat([p.head, deflateSync(p.body, { level: 9 })]);
    writeFileSync(join(out, name), file);
    log(name, idx.length, 'stars,', (file.length / 1e6).toFixed(2), 'MB');
  };
  const model = { dir, mag, rgb };
  write('sky-stars.bin', (i) => mag[i] >= BRIGHT_FROM, model);
  write('sky-stars-own.bin', (i) => mag[i] < BRIGHT_FROM, model);
  const list = 'scripts/sky-bright-stars.json';
  if (existsSync(list)) {
    // The real bright stars: where each stands (degrees, the equator and equinox of 2000), its magnitude and its temperature.
    const real = JSON.parse(readFileSync(list, 'utf8')) as { stars: Array<[number, number, number, number]> };
    const keep = real.stars.filter((s) => s[2] < BRIGHT_FROM);
    const rd = new Float32Array(keep.length * 3), rm = new Float32Array(keep.length), rc = new Float32Array(keep.length * 3);
    keep.forEach((s, k) => {
      const ra = (s[0] * Math.PI) / 180, dec = (s[1] * Math.PI) / 180;
      rd.set([Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)], 3 * k); rm[k] = s[2]; rc.set(skyColour(s[3]), 3 * k);
    });
    write('sky-stars-earth.bin', () => true, { dir: rd, mag: rm, rgb: rc });
    if (raw) {
      const all = new Float32Array(keep.length * 7);
      for (let i = 0; i < keep.length; i++) all.set([rd[3 * i], rd[3 * i + 1], rd[3 * i + 2], rm[i], rc[3 * i], rc[3 * i + 1], rc[3 * i + 2]], i * 7);
      writeFileSync(join(out, 'stars-earth.f32'), Buffer.from(all.buffer));
    }
  } else log('no list of the real bright stars at', list, ': sky-stars-earth.bin not written');

  // ---- the glow: into the globe's units, then bytes (smooth: a speckle a dot wide would be drawn many dots wide)
  const px = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { px[4 * i] = glowByte(glow[3 * i] * GLOW_UNIT); px[4 * i + 1] = glowByte(glow[3 * i + 1] * GLOW_UNIT); px[4 * i + 2] = glowByte(glow[3 * i + 2] * GLOW_UNIT); px[4 * i + 3] = 255; }
  if (raw) writeFileSync(join(out, 'glow.rgba'), Buffer.from(px.buffer));
  if (!flag('--no-webp') && only !== 'stars') {
    // (The test browser writes the WebP, as scripts/fetch-earth-photo.mjs does.)
    const { chromium } = await import('playwright');
    const browser = await chromium.launch(), page = await browser.newPage();
    const b64 = await page.evaluate(async ({ data, W, H, quality }) => {
      const bin = atob(data), bytes = new Uint8ClampedArray(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const canvas = new OffscreenCanvas(W, H);
      canvas.getContext('2d')!.putImageData(new ImageData(bytes, W, H), 0, 0);
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
      const buf = new Uint8Array(await blob.arrayBuffer());
      let s = '';
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return btoa(s);
    }, { data: Buffer.from(px.buffer).toString('base64'), W, H, quality: Number(value('--quality', '1')) });
    await browser.close();
    const file = Buffer.from(b64, 'base64');
    writeFileSync(join(out, 'sky-glow.webp'), file);
    log('sky-glow.webp', W, 'x', H, (file.length / 1e6).toFixed(2), 'MB');
  }
  log('done');
}
