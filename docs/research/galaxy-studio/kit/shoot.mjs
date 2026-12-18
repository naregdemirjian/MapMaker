// The judging kit's renders (D903): bundles render.ts for the browser, opens it in the test browser (as the app's
// browser tests do, without a graphics card) and draws each job, one PNG each, with a line of timings.
//   node docs/research/galaxy-studio/kit/shoot.mjs <jobs.json> <out folder>
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../../..');
const require = createRequire(join(root, 'package.json'));
const { build } = require('esbuild');
const { chromium } = require('playwright');

const [jobsFile, outArg] = process.argv.slice(2);
if (!jobsFile || !outArg) { console.error('usage: node shoot.mjs <jobs.json> <out folder>'); process.exit(2); }
const out = resolve(outArg), jobs = JSON.parse(readFileSync(jobsFile, 'utf8'));
mkdirSync(out, { recursive: true });
await build({ entryPoints: [join(here, 'render.ts')], bundle: true, format: 'iife', platform: 'browser', target: 'chrome120', outfile: join(out, 'render.js'), logLevel: 'warning' });
writeFileSync(join(out, 'index.html'), '<!doctype html><html><body style="background:#000"><script src="render.js"></script></body></html>');

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto('file://' + join(out, 'index.html'));
await page.waitForFunction(() => window.ready);
for (const j of jobs) {
  const t0 = Date.now();
  const r = await page.evaluate((o) => window.run(o), j);
  writeFileSync(join(out, `${j.name}.png`), Buffer.from(r.png, 'base64'));
  delete r.png;
  const line = { job: j, ...r, wallMs: Date.now() - t0 };
  appendFileSync(join(out, 'renders.jsonl'), JSON.stringify(line) + '\n');
  console.log(j.name, JSON.stringify(r), `${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
await browser.close();
