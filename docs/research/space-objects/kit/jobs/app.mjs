// The app opened in a test browser, driven by jobs put into a folder:  node app.mjs <port> <box> <out> <keep>
// A job: <name>.mjs (export default async (T) => ...) copied into <box>; its answer: <name>.done.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT;
const require = createRequire(ROOT + '/package.json');
const { chromium } = require('playwright');
const [PORT, BOX, OUT, KEEP] = process.argv.slice(2);
for (const d of [BOX, OUT, KEEP]) mkdirSync(d, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(ROOT, 'dist', 'server.mjs'), '--port', PORT, '--projects', KEEP, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((res, rej) => { let o = ''; const t = setTimeout(() => rej(new Error('no server: ' + o)), 60000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); res(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => rej(new Error(o))); });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1916, height: 1118 }, deviceScaleFactor: Number(process.env.DPR ?? 1) });
const page = await ctx.newPage(); page.setDefaultTimeout(60000);
const faults = [];
page.on('pageerror', (e) => { faults.push(String(e)); console.log('page error', String(e?.stack ?? e).slice(0, 600)); });
page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name, o = {}) => { const f = join(OUT, `${name}.${o.png ? 'png' : 'jpg'}`); await page.screenshot({ path: f, timeout: 180000, ...(o.png ? {} : { type: 'jpeg', quality: o.quality ?? 90 }), ...(o.clip ? { clip: o.clip } : {}) }); return f; };
const store = (f, a) => page.evaluate(f, a);
const T = { page, base, wait, shot, store, faults, OUT, KEEP, browser, ctx };
await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
console.log('ready', base);
for (let on = true; on;) {
  const f = readdirSync(BOX).filter((x) => x.endsWith('.mjs')).sort()[0];
  if (!f) { await new Promise((r) => setTimeout(r, 150)); continue; }
  const taken = join(BOX, f.replace(/\.mjs$/, '.taken.js')); renameSync(join(BOX, f), taken);
  const run = join(BOX, `run-${Date.now()}.js`.replace('.js', '.mjs.x')); let said = 'done';
  try {
    const code = readFileSync(taken, 'utf8');
    const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
    const r = await mod.default(T); if (r === 'quit') on = false; if (r !== undefined) said = typeof r === 'string' ? r : JSON.stringify(r, null, 1);
  } catch (e) { said = 'FAILED ' + String(e?.stack ?? e).slice(0, 1800); await page.screenshot({ path: join(OUT, 'FAILED.jpg'), type: 'jpeg' }).catch(() => {}); }
  writeFileSync(join(BOX, f.replace(/\.mjs$/, '.part')), said); renameSync(join(BOX, f.replace(/\.mjs$/, '.part')), join(BOX, f.replace(/\.mjs$/, '.done')));
}
await browser.close(); server.kill(); process.exit(0);
