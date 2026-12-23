// Bundles page.ts and runs one of the stages (stages/*.js, or a file: the body of an async function given B and the arguments) in the
// test browser:   node run.mjs <data folder> <stage> [argument ...]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname), [dir, stage, ...args] = process.argv.slice(2);
const code = (await build({ entryPoints: [path.join(here, 'page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url);
  if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><meta charset=utf-8><body><script src="/page.js"></script>'); return; }
  if (u === '/page.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(code); return; }
  if (u.startsWith('/save/')) { q.pipe(fs.createWriteStream(path.join(dir, path.basename(u)), { flags: u.startsWith('/save/on') ? 'a' : 'w' })).on('finish', () => { r.writeHead(200); r.end(); }); return; }
  const f = path.join(dir, path.basename(u)); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200); fs.createReadStream(f).pipe(r);
}).listen(0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=8000'] }), p = await b.newPage();
p.on('console', (m) => console.log('page:', m.text())); p.on('pageerror', (e) => console.log('page error:', e.message)); p.setDefaultTimeout(0);
try {
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  const body = fs.readFileSync(fs.existsSync(stage) ? stage : path.join(here, 'stages', `${stage}.js`), 'utf8');
  const out = await p.evaluate(`(async (B, A) => {${body}\n})(window.B, ${JSON.stringify(args)})`);
  console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 1));
} catch (e) { console.error(String(e.message ?? e).slice(0, 3000)); process.exitCode = 1; } finally { await b.close(); srv.close(); }
