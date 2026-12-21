// The tidy-up plan's measure (D654): photographs and measures the main screens at the user's window size
// (1,916 x 1,118), the start window and the Mongols example. One run before a step and one after.
//   npm run build && node docs/research/ui-tidy/audit.mjs <output folder> [port]
// Each screen: <name>.png and <name>.json (see measure.js); all.json holds them all, and a table is printed.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, '.tmp', 'ui-tidy'));
const PORT = Number(process.argv[3] ?? 5430);
const MEASURE = readFileSync(join(import.meta.dirname, 'measure.js'), 'utf8');
mkdirSync(OUT, { recursive: true });

const projects = join(ROOT, '.tmp', 'ui-tidy-projects');
rmSync(projects, { recursive: true, force: true });
mkdirSync(projects, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(ROOT, 'dist', 'server.mjs'), '--port', String(PORT), '--projects', projects, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((res, rej) => {
  let out = '';
  const t = setTimeout(() => rej(new Error(`server did not start: ${out}`)), 60000);
  server.stdout.on('data', (d) => { out += d; const m = /running at (http:\/\/\S+)/.exec(out); if (m) { clearTimeout(t); res(m[1]); } });
  server.stderr.on('data', (d) => { out += d; });
  server.on('exit', () => rej(new Error(out)));
});

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1916, height: 1118 } })).newPage();
const wait = (ms) => page.waitForTimeout(ms);
const results = {};

async function step(label, fn, ms = 90000) {
  let timer;
  try { await Promise.race([fn(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`timed out after ${ms} ms`)), ms); })]); }
  catch (e) { console.log(`SKIPPED ${label}: ${String(e.message ?? e).split('\n')[0]}`); }
  finally { clearTimeout(timer); }
}
async function take(name, what) {
  await wait(600);
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  results[name] = { what, ...(await page.evaluate(MEASURE)) };
  writeFileSync(join(OUT, `${name}.json`), JSON.stringify(results[name], null, 1));
}
async function gotoPage(id) {
  if (id === 'shots' || id === 'export') {
    await page.getByTestId('studio-present').click(); await wait(600);
    const tab = page.getByTestId(`present-page-${id}`);
    if (await tab.count()) await tab.click();
  } else await page.getByTestId(`studio-${id}`).click();
  await wait(2500);
}
async function menu(m, cmd) { await page.getByTestId(`menu-${m}`).click(); await wait(400); await page.getByTestId(`command-${cmd}`).click(); await wait(1500); }
const choose = (kind) => page.evaluate((k) => {
  const s = window.__mapmaker.store, rows = s.world?.all(k) ?? [];
  const row = k === 'entity' ? rows.find((r) => r.name === 'Mongol Empire') ?? rows[0] : rows.find((r) => /Samarkand/.test(r.name ?? '')) ?? rows[0];
  s.set({ multi: null, selection: { kind: k, id: row.id } });
}, kind);

try {
  await page.goto(base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await wait(2500);
  await take('01-start', 'The projects window at the start');
  await page.getByTestId('pp-view-examples').click();
  await page.getByTestId('example-mongols').click();
  await page.getByTestId('map-canvas').waitFor({ timeout: 240000 });
  await wait(4000);
  await take('02-open', 'The Mongols example as it opens');
  for (const [n, p] of [['03-map-studio', 'map'], ['04-history', 'history'], ['05-timeline', 'timeline'], ['06-looks', 'looks'], ['07-presentation', 'shots'], ['08-export', 'export']]) {
    await step(n, async () => { await gotoPage(p); await take(n, `The ${p} page`); });
  }
  await step('country', async () => { await gotoPage('history'); await choose('entity'); await take('09-history-country', 'History, a country chosen'); });
  await step('event', async () => { await choose('event'); await take('10-history-event', 'History, an event chosen'); });
  await step('file menu', async () => { await page.getByTestId('menu-file').click(); await wait(500); await take('11-file-menu', 'The File menu'); await page.keyboard.press('Escape'); });
  await step('new event', async () => { await menu('history', 'new-event'); await take('12-new-event', 'The New event window'); await page.keyboard.press('Escape'); await wait(500); });
  await step('settings', async () => { await menu('edit', 'settings'); await take('13-settings', 'The Settings window'); await page.keyboard.press('Escape'); await wait(500); });
  await step('view menu', async () => { await page.getByTestId('view-button').click(); await wait(500); await take('15-view-button', 'The View button menu'); await page.keyboard.press('Escape'); });
  await step('terrain', async () => { await page.evaluate(() => window.__mapmaker.store.chooseView('terrain')); await wait(6000); await take('16-terrain', 'The terrain view'); await page.evaluate(() => window.__mapmaker.store.chooseView('map')); });
} catch (e) { console.log('FAILED', e.stack ?? e); }
finally {
  writeFileSync(join(OUT, 'all.json'), JSON.stringify(results, null, 1));
  await browser.close();
  // The server may still be writing a backup as it stops: wait for it to end before its folder goes.
  const ended = new Promise((res) => server.once('exit', res));
  server.kill();
  await Promise.race([ended, new Promise((res) => setTimeout(res, 5000))]);
  try { rmSync(projects, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { console.log(`left ${projects}: ${e.code}`); }
}

// The table: per screen, text sizes, button looks, text within 2 px of a line, words off-centre, small targets,
// clickable things that are not buttons, and the most left edges of text in one panel.
const all = new Set(), looks = new Set();
console.log('screen               sizes looks near off small fake edges');
for (const [n, m] of Object.entries(results)) {
  m.textSizes.forEach(([s]) => all.add(s)); m.looks.forEach(([k]) => looks.add(k));
  const edges = Math.max(0, ...m.panels.map((p) => p.leftEdges));
  console.log(n.padEnd(20), ...[m.textSizes.length, m.buttonLooks, m.cramped, m.offCentre, m.smallHit, m.fakeButtons, edges].map((v) => String(v).padStart(5)));
}
console.log(`over all screens: ${all.size} text sizes, ${looks.size} button looks`);
