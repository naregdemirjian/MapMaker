// As a user: an empty project, a solar system of one's own, a star, a planet, rings. Clicks counted, a picture at each step.
//   node docs/research/globe/overhaul/kit/use/walk.mjs <root of a built copy> <out> <port>
import { spawn } from 'node:child_process'; import { mkdirSync, rmSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [ROOT, OUT, PORT] = process.argv.slice(2), keep = join(OUT, 'projects'); rmSync(keep, { recursive: true, force: true }); mkdirSync(keep, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(ROOT), 'dist', 'server.mjs'), '--port', PORT, '--projects', keep, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((res, rej) => { let o = ''; setTimeout(() => rej(new Error('no server ' + o)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) res(m[1]); }); });
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1916, height: 1118 }, deviceScaleFactor: Number(process.env.DPR ?? 1) }), faults = []; page.on('pageerror', (e) => faults.push(String(e))); page.on('console', (m) => { if (/ERROR|rror:|shader/.test(m.text())) faults.push(m.text().slice(0, 300)); });
let clicks = 0, n = 0; const wait = (ms) => page.waitForTimeout(ms), t0 = Date.now();
const shot = async (name) => { await page.screenshot({ path: join(OUT, `${String(++n).padStart(2, '0')}-${name}.jpg`), type: 'jpeg', quality: 82 }); console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s, ${clicks} clicks: ${name}`); };
const click = async (l, what) => { await l.click({ timeout: 20000 }); clicks++; console.log(`  click ${clicks}: ${what}`); await wait(500); };
const T = (id) => page.getByTestId(id);
const ready = async () => { await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 90000, polling: 200 }); await wait(600); await page.waitForFunction(() => window.__globe?.settled?.(), null, { timeout: 60000, polling: 200 }).catch(() => 0); };
try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker); await wait(800);
  await click(T('project-new'), 'New project'); await T('project-name').fill('My story'); await click(T('project-create'), 'Create');
  await T('new-map-customsolar').waitFor({ timeout: 30000 }); await click(T('new-map-customsolar'), 'A solar system of your own'); await T('new-map-name').fill('My system'); await click(T('new-map-create'), 'Create'); await wait(1200);
  await shot('empty-system');
  await click(T('own-first-star'), '+ Star'); await click(T('own-body-ok'), 'Add a star');
  await click(T('own-add-planet'), '+ Planet'); await click(T('own-body-ok'), 'Add a planet'); await wait(600);
  await shot('planet-made'); const from = clicks;
  await click(T('globe-look-of'), 'Rings…'); await ready(); await shot('globe-with-look');
  await click(T('globe-rings'), 'Rings, ticked'); await wait(1500); await ready(); await shot('rings');
  console.log(`rings from the planet made: ${clicks - from} clicks; in all ${clicks}`);
  // The other way: the globe of the whole system, its look, a planet chosen there.
  await click(T('globe-sheet-close'), 'the panel shut'); await click(T('globe-system-whole'), 'The whole system'); await wait(4500); await ready(); await shot('whole');
  if (await T('globe-open-look').count()) await click(T('globe-open-look'), 'Globe look…'); await shot('whole-look');
  console.log('choose:', await T('globe-look-world').count(), 'find:');
  await page.keyboard.press('Control+k'); await wait(500); await page.keyboard.type('add rings'); await wait(900); await shot('find');
  await page.keyboard.press('Escape');
} catch (e) { console.log('FAILED', String(e).split('\n').slice(0, 6).join(' | ')); await shot('failed'); }
console.log('faults', faults.length, faults.slice(0, 3).join(' | '));
await browser.close(); server.kill();
