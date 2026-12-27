// (D3031) A short film of a galaxy moved by a hand, sixty frames a second: turned from above, turned down to its side, round it there, and up again; every frame as a graphics card would show it (see moving.ts).
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b9/film.ts <film.mp4> [galaxy] [tiny|whole] [958x560]
// B9_PAGE: another page than moving-page.ts beside this file (the one of the code before, in a copy of it); B9_QUICK, B9_FAST, B9_HOME: as for moving.ts. Needs ffmpeg.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { NINE } from '../b8/nine.ts';

const [file, name = 'milkyway', size = 'tiny', px = '958x560'] = process.argv.slice(2), [W, H] = px.split('x').map(Number), home = process.env.B9_HOME ?? '/tmp/b9-home', url = 'http://127.0.0.1:4594/', quick = process.env.B9_QUICK === undefined ? null : Number(process.env.B9_QUICK);
/** Gently from one number to the next: seconds, the height of the view, degrees turned since the start. */
const WAY = [[0, 50, 0], [0.4, 50, 6], [2, 44, 80], [3.6, 5, 150], [5.4, 5, 230], [7, 46, 300], [7.6, 50, 310], [8, 50, 310]], ease = (t: number): number => t * t * (3 - 2 * t);
const at = (t: number, k: number): number => { const i = Math.max(WAY.findIndex((w) => w[0] > t) - 1, 0), a = WAY[i], b = WAY[i + 1]; return a[k] + (b[k] - a[k]) * (k === 1 ? ease((t - a[0]) / (b[0] - a[0])) : (t - a[0]) / (b[0] - a[0])); };
const v = NINE[name].views[0].split(',').map(Number), cams = Array.from({ length: Math.round(60 * (WAY.at(-1)![0] - 0.05)) }, (_, n) => { const t = n / 60, lat = at(t, 1); return [lat, v[1] - at(t, 2), 0.3 * (1 - Math.min(lat / 50, 1)), 0, 0, 0, 0]; });
const code = (await build({ entryPoints: [process.env.B9_PAGE ?? join(import.meta.dirname, 'moving-page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
const kept = join(home, `${name}-${size}`), mine = join(home, `run-${process.pid}-film`); if (existsSync(kept)) cpSync(kept, mine, { recursive: true });
const b = await chromium.launchPersistentContext(mine, { channel: 'chrome', headless: true });
try {
  await b.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<body>' })); const p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => console.log(e.message));
  await p.goto(url); await p.addScriptTag({ content: code }); await p.evaluate(([of, size, W, H, quick]) => (window as any).begin(of, size === 'whole' ? true : 'tiny', W, H, quick ?? undefined, true, true), [NINE[name].of, size, W, H, quick] as const);
  await p.evaluate((c) => (window as any).rest(c), cams[0] as any); console.log('at rest');
  const f = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', '60', '-i', '-', '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'inherit', 'inherit'] }), over = new Promise((then) => { f.on('close', then); });
  for (let n = 0; n < cams.length; n += 20) { const some = cams.slice(n, n + 20), got = await p.evaluate(([c, k, fast]) => (window as any).frames(c, k, fast), [some, some.map((_, i) => i), Number(process.env.B9_FAST ?? 1)] as const) as Array<{ rgb: string }>; for (const g of got) if (!f.stdin.write(Buffer.from(g.rgb, 'base64'))) await new Promise((r) => { f.stdin.once('drain', r); }); }
  f.stdin.end(); await over; console.log(`${cams.length} frames`);
} catch (e) { console.log(e); process.exitCode = 1; } finally { await b.close(); rmSync(mine, { recursive: true, force: true }); }
