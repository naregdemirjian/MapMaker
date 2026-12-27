// (D3031) Every program of a moving view, for every kind of galaxy, made on this card: what is wrong with it, how many pictures it reads (at most 16, D437), how long it took.
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b9/programs.ts [all]          (B9_ANGLE: as for card.ts)
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { join } from 'node:path';
const angle = process.env.B9_ANGLE ?? '', url = 'http://127.0.0.1:4593/', code = (await build({ entryPoints: [join(import.meta.dirname, 'moving-page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
const b = await chromium.launch({ channel: 'chrome', headless: !angle, args: angle ? [`--use-angle=${angle}`, '--ignore-gpu-blocklist'] : [] });
try {
  const p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => console.log(e.message)); await p.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<body>' })); await p.goto(url); await p.addScriptTag({ content: code });
  const l = await p.evaluate(() => (window as any).programs()) as Array<{ of: string; reads: number; ms: number; wrong: string }>, bad = l.filter((x) => x.wrong || x.reads > 16);
  for (const x of process.argv[2] === 'all' ? l : bad) console.log(`${x.of}: ${x.reads} pictures, ${x.ms.toFixed(0)} ms ${x.wrong}`);
  console.log(`${l.length} programs, ${bad.length} wrong; at most ${Math.max(...l.map((x) => x.reads))} pictures; ${(l.reduce((a, x) => a + x.ms, 0) / 1000).toFixed(1)} s in all, the longest ${Math.max(...l.map((x) => x.ms)).toFixed(0)} ms`); if (bad.length) process.exitCode = 1;
} finally { await b.close(); }
