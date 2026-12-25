// A bench that stays open (step 6c): the page, its card and the galaxies made on it are kept while the code is changed; each
// asking bundles page.ts anew and runs one stage (stages/*.js here, or b4's: the body of an async function given B and A).
//   node live.mjs <data folder> <port> &      then      node live.mjs ask <port> <stage> [argument ...]
// The pictures (.bin: bytes, top row first) are turned into .png in the folder.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const here = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[2] === 'ask') {
  const [port, ...a] = process.argv.slice(3), q = http.request({ port, method: 'POST', path: '/ask' }, (r) => { r.pipe(process.stdout); r.on('end', () => { process.exitCode = r.headers['x-failed'] ? 1 : 0; }); }); q.end(JSON.stringify(a));
} else {
  const [dir, port] = process.argv.slice(2); let code = '', said = [];
  const crc = (b) => zlib.crc32(b) >>> 0, part = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; };
  const png = (name, w, h) => { const px = fs.readFileSync(path.join(dir, name)), rows = Buffer.alloc(h * (3 * w + 1)); for (let y = 0; y < h; y++) px.copy(rows, y * (3 * w + 1) + 1, y * 3 * w, (y + 1) * 3 * w); const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; fs.writeFileSync(path.join(dir, name.replace(/\.bin$/, '.png')), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(rows, { level: 3 })), part('IEND', Buffer.alloc(0))])); fs.unlinkSync(path.join(dir, name)); };
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=6000'] }), p = await b.newPage(); p.setDefaultTimeout(0);
  p.on('console', (m) => { said.push(m.text()); console.log(m.text()); }); p.on('pageerror', (e) => said.push(`page error: ${e.message}`));
  const body = async (q) => { const c = []; for await (const x of q) c.push(x); return Buffer.concat(c); }; let busy = Promise.resolve();
  http.createServer((q, r) => {
    const u = decodeURIComponent(q.url);
    if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><meta charset=utf-8><body>'); return; }
    if (u === '/page.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(code); return; }
    if (u.startsWith('/save/')) { q.pipe(fs.createWriteStream(path.join(dir, path.basename(u)), { flags: u.startsWith('/save/on') ? 'a' : 'w' })).on('finish', () => { r.writeHead(200); r.end(); }); return; }
    if (u.startsWith('/png/')) { const [w, h, name] = u.slice(5).split('/'); png(name, +w, +h); r.writeHead(200); r.end(); return; }
    if (u === '/ask') {
      busy = busy.then(async () => {
        const [stage, ...args] = JSON.parse((await body(q)).toString()), t = Date.now(); said = [];
        try {
          code = (await build({ entryPoints: [path.join(here, 'live-page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
          await p.addScriptTag({ url: `/page.js?${t}`.split('?')[0] }); const file = [path.join(here, 'stages'), path.join(here, '../b4/stages')].map((d) => path.join(d, `${stage}.js`)).find((f) => fs.existsSync(f)), out = await p.evaluate(`(async (B, A) => {${fs.readFileSync(file, 'utf8')}\n})(window.B, ${JSON.stringify(args)})`);
          r.writeHead(200); r.end([...said, typeof out === 'string' ? out : JSON.stringify(out), `${((Date.now() - t) / 1000).toFixed(1)} s`, ''].join('\n'));
        } catch (e) { r.writeHead(500, { 'x-failed': '1' }); r.end([...said, String(e.message ?? e).slice(0, 3000), ''].join('\n')); }
      }); return;
    }
    const f = path.join(dir, path.basename(u)); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200); fs.createReadStream(f).pipe(r);
  }).listen(Number(port), '127.0.0.1', async () => { await p.goto(`http://127.0.0.1:${port}/`); console.log('ready'); });
}
