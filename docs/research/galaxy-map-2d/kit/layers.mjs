// The layers of the default Milky Way that come with the software (src/space/galaxy-map-source.ts, D3041), made by the app itself:
// it makes that galaxy as fine as every map has it, and gives its layers out as four grey pictures.
// After a build: node docs/research/galaxy-map-2d/kit/layers.mjs <folder for the pictures> [port] [raw]   (some two minutes without a graphics card)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [out = 'layers', port = '4630', raw] = process.argv.slice(2), root = resolve(import.meta.dirname, '../../../..'), projects = mkdtempSync(join(tmpdir(), 'layers-'));
/** Each layer's cells a side: as fine as the galaxy has it (galaxy6-make.ts, WHOLE: its gas 3,072, its light 1,536). */
const SIZE = { old: 1536, young: 1536, dust: 3072, glow: 3072 }, QUALITY = 0.92;
const app = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(root, 'dist', 'server.mjs'), '--port', port, '--projects', projects, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = await new Promise((yes, no) => { let t = ''; app.stdout.on('data', (d) => { t += d; const m = /running at (http:\/\/\S+)/.exec(t); if (m) yes(m[1]); }); app.on('exit', () => no(new Error(t))); });
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 700, height: 460 } }); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); await page.goto(url); await page.waitForFunction(() => !!window.__mapmaker);
  await page.evaluate(() => window.__mapmaker.setLook6('shipped'));
  const got = await page.evaluate(async ({ SIZE, QUALITY, raw }) => {
    const t = performance.now(), l = await window.__mapmaker.galaxyMapLayers(); if (!l) throw new Error('This galaxy cannot be made here');
    const text = (b) => new Promise((yes) => { const f = new FileReader(); f.onload = () => yes(f.result.slice(f.result.indexOf(',') + 1)); f.readAsDataURL(b); }), files = {};
    const whole = new OffscreenCanvas(l.n, l.n), ctx = whole.getContext('2d', { willReadFrequently: true });
    for (const [k, name] of ['old', 'young', 'dust', 'glow'].entries()) {
      const px = new ImageData(l.n, l.n); for (let i = 0; i < px.data.length; i += 4) { px.data[i] = px.data[i + 1] = px.data[i + 2] = l.cells[i + k]; px.data[i + 3] = 255; } ctx.putImageData(px, 0, 0);
      const small = new OffscreenCanvas(SIZE[name], SIZE[name]), c = small.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(whole, 0, 0, SIZE[name], SIZE[name]); files[name] = await text(await small.convertToBlob({ type: 'image/webp', quality: QUALITY }));
    }
    return { n: l.n, half: l.half, ms: performance.now() - t, files, raw: raw ? await text(new Blob([l.cells])) : null };
  }, { SIZE, QUALITY, raw });
  mkdirSync(out, { recursive: true }); for (const [name, b] of Object.entries(got.files)) { const d = Buffer.from(b, 'base64'); writeFileSync(join(out, `milky-way-map-${name}.webp`), d); console.log(name, d.length); }
  if (got.raw) writeFileSync(join(out, 'layers.bin'), Buffer.from(got.raw, 'base64')); console.log(`${got.n} cells, ${got.half} light-years to each side, ${Math.round(got.ms / 1000)} s`);
} finally { await browser.close(); app.kill('SIGTERM'); rmSync(projects, { recursive: true, force: true }); }
