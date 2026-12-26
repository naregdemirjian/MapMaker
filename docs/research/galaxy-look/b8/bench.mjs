// (D3030) Runs bench-page.ts in the test browser: node bench.mjs <a file with the body of an async function that is given the page's window>
import { build } from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname), [file, ...args] = process.argv.slice(2);
const code = (await build({ entryPoints: [path.join(here, 'bench-page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage(); p.setDefaultTimeout(0); p.on('console', (m) => console.log(m.text())); p.on('pageerror', (e) => console.log(`page error: ${e.message}`));
await p.goto('data:text/html,<body>'); await p.addScriptTag({ content: code });
try { const out = await p.evaluate(`(async (w, A) => {${fs.readFileSync(file, 'utf8')}\n})(window, ${JSON.stringify(args)})`); if (out !== undefined) console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 1)); } finally { await b.close(); }
