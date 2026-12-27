// A browser that stays open and does what it is told, step by step:  node hand.mjs <root of a built copy> <out> <port> <hand port> [WxH]
// Then:  sh hand.sh <hand port> 'js'   (in scope: page, T, click, key, wait, shot, ready, log, ids, text; what it says comes back, with the page's own errors; KEEP=<projects> keeps them; "QUIT" in the js ends it)
import { spawn } from 'node:child_process'; import { mkdirSync, rmSync, existsSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { createRequire } from 'node:module'; import http from 'node:http';
const { chromium } = createRequire(resolve(process.argv[2], 'package.json'))('playwright');
const [ROOT, OUT, PORT, HAND, SIZE = '1916x1118'] = process.argv.slice(2), keep = process.env.KEEP ?? join(OUT, 'projects');
if (!process.env.KEEP) rmSync(keep, { recursive: true, force: true }); mkdirSync(keep, { recursive: true }); mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(ROOT), 'dist', 'server.mjs'), '--port', PORT, '--projects', keep, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((res, rej) => { let o = ''; setTimeout(() => rej(new Error('no server ' + o)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) res(m[1]); }); server.stderr.on('data', (d) => { o += d; }); });
const [W, H] = SIZE.split('x').map(Number);
const user = join(OUT, 'browser'); if (!process.env.KEEP) rmSync(user, { recursive: true, force: true });
const ctx = await chromium.launchPersistentContext(user, { viewport: { width: W, height: H }, deviceScaleFactor: Number(process.env.DPR ?? 1), acceptDownloads: true });
let page = ctx.pages()[0] ?? await ctx.newPage(); const said = [];
const hear = (p) => { p.on('pageerror', (e) => said.push('PAGE ERROR ' + (e.stack ?? e).toString().slice(0, 600))); p.on('console', (m) => { if (m.type() !== 'log' && m.type() !== 'info' && m.type() !== 'debug') said.push(`${m.type()}: ${m.text().slice(0, 400)}`); }); p.on('crash', () => said.push('CRASHED')); };
hear(page); ctx.on('page', (p) => hear(p));
let n = 0; const wait = (ms) => page.waitForTimeout(ms), T = (id) => page.getByTestId(id);
const shot = async (name, clip) => { const f = join(OUT, `${String(++n).padStart(3, '0')}-${name}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 86, clip, timeout: 120000 }); return f; };
const click = async (id, o = {}) => { const l = typeof id === 'string' ? T(id) : id; await l.click({ timeout: 5000, ...o }); await wait(350); };
const key = async (k) => { await page.keyboard.press(k); await wait(200); };
const ready = async (ms = 90000) => { await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: ms, polling: 150 }); await wait(400); await page.waitForFunction(() => window.__globe?.settled?.(), null, { timeout: ms, polling: 150 }).catch(() => said.push('(not settled)')); };
const ids = async (part = '') => page.evaluate((p) => [...document.querySelectorAll('[data-testid]')].filter((e) => e.offsetParent !== null && e.dataset.testid.includes(p)).map((e) => e.dataset.testid + (e.disabled ? ' (off)' : '')), part);
const text = async (sel) => page.locator(sel).allInnerTexts();
await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker).catch(() => 0);
const AsyncFunction = (async () => {}).constructor;
http.createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)); q.on('end', async () => {
  const out = [], log = (...a) => out.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')); const t0 = Date.now(); said.length = 0;
  try { const v = await new AsyncFunction('page', 'T', 'click', 'key', 'wait', 'shot', 'ready', 'log', 'ids', 'text', 'ctx', 'base', 'setPage', b)(page, T, click, key, wait, shot, ready, log, ids, text, ctx, base, (p) => { page = p; }); if (v !== undefined) log(v); } catch (e) { log('FAILED', String(e).split('\n').slice(0, 8).join(' | ')); }
  if (said.length) log('SAID', said.slice(0, 12).join('\n     ')); log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`); r.end(out.join('\n') + '\n'); if (/QUIT/.test(b)) { await ctx.close(); server.kill(); process.exit(0); }
}); }).listen(Number(HAND), () => console.log('at hand', base));
