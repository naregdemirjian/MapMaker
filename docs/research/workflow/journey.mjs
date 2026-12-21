// The workflow plan's measure (D655): where the pointer goes for one everyday job, on the real app at the user's
// window size (1,916 x 1,118), the Mongols example: record a new event in 1240 into a group, draw land for the
// Mongol Empire, stop, make its border thicker, then see the event on the Timeline.
//   npm run build && node docs/research/workflow/journey.mjs <output folder> [port]
// Writes journey.json (each step: what, where on the screen, which page or window) and history-base.png (2x);
// prints the steps, the page changes, the windows and the pointer's travel. path.py draws the path on the picture.
// The steps follow today's app; once a stage of the plan changes the way, give this file the new way (and keep the
// old numbers in the plan's table).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, '.tmp', 'workflow'));
const PORT = Number(process.argv[3] ?? 5440);
mkdirSync(OUT, { recursive: true });

const projects = join(ROOT, '.tmp', 'workflow-projects');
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
const page = await (await browser.newContext({ viewport: { width: 1916, height: 1118 }, deviceScaleFactor: 2 })).newPage();
const wait = (ms) => page.waitForTimeout(ms);
const steps = [];
const box = async (loc) => { const b = await loc.first().boundingBox(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null; };
// where: '' on the History page, 'window' in a window over the map, or the name of another page; turns: the click
// takes the user to another page.
async function note(what, loc, where = '', at = null, turns = false) {
  const b = loc ? await box(loc) : at;
  steps.push({ n: steps.length + 1, what, where, turns, ...(b ?? { x: null, y: null }) });
}

try {
  await page.goto(base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await wait(2000);
  await page.getByTestId('pp-view-examples').click();
  await page.getByTestId('example-mongols').click();
  await page.getByTestId('map-canvas').waitFor({ timeout: 240000 });
  await wait(4000);
  await page.getByTestId('studio-history').click(); await wait(2500);
  await page.evaluate(() => { const s = window.__mapmaker.store; const r = s.world.all('entity').find((x) => x.name === 'Mongol Empire'); s.set({ multi: null, selection: { kind: 'entity', id: r.id } }); });
  await wait(1500);
  await page.screenshot({ path: join(OUT, 'history-base.png') });
  await note('Go to the History page', page.getByTestId('studio-history'));
  await note('Type the year in the date box', page.locator('[data-testid=timebar] input'));
  await note('+ Event', page.getByTestId('timebar-new-event'));
  await page.getByTestId('timebar-new-event').click(); await wait(1200);
  const dlg = page.getByTestId('new-event-dialog');
  await note('Type the event\'s name', dlg.getByTestId('event-name'), 'window');
  await note('Choose its type', dlg.locator('[data-testid=event-type]'), 'window');
  await note('Tick its group', dlg.getByText('The western campaigns'), 'window');
  await note('Create event', dlg.getByTestId('event-create'), 'window');
  await dlg.getByTestId('event-cancel').click(); await wait(800);
  await note('Choose the Mongol Empire in the list', page.locator('[data-testid^="dock-stack-countries"]').getByText('Mongol Empire', { exact: true }));
  await note('Take the territory brush', page.getByTestId('tool-lasso'));
  await note('Draw the land on the map', null, '', { x: 610, y: 380 });
  // Recording into an event shows the Stop button: measure it, then stop.
  await page.evaluate(() => { const s = window.__mapmaker.store; const e = s.world.all('event').find((x) => /Kiev/.test(x.name)); s.recordInto(e.id); });
  await wait(800);
  await note('Stop recording', page.getByTestId('record-stop'));
  await page.evaluate(() => window.__mapmaker.store.set({ recordEventId: null }));
  await wait(500);
  await note('Looks… (the Looks tab comes forward)', page.getByTestId('open-looks'));
  await page.getByTestId('open-looks').click(); await wait(1200);
  await note('Open in the Looks studio ↗', page.getByText('Open in the Looks studio'), '', null, true);
  await page.getByText('Open in the Looks studio').first().click(); await wait(2500);
  await note('Open "Effects and borders"', page.getByText('Effects and borders'), 'looks');
  const eb = await box(page.getByText('Effects and borders'));
  await note('Change the border', null, 'looks', eb ? { x: eb.x + 40, y: eb.y + 46 } : null);
  await note('Back to History', page.getByTestId('studio-history'), 'looks', null, true);
  await note('Go to the Timeline page to see the event', page.getByTestId('studio-timeline'), '', null, true);
  await note('Back to History', page.getByTestId('studio-history'), 'timeline', null, true);
} catch (e) { console.log('FAILED', e.stack ?? e); }
finally {
  writeFileSync(join(OUT, 'journey.json'), JSON.stringify(steps, null, 1));
  await browser.close();
  const ended = new Promise((res) => server.once('exit', res));
  server.kill();
  await Promise.race([ended, new Promise((res) => setTimeout(res, 5000))]);
  try { rmSync(projects, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { console.log(`left ${projects}: ${e.code}`); }
}

let travel = 0, pages = 0, windows = 0;
for (const [i, s] of steps.entries()) {
  console.log(String(s.n).padStart(2), s.x == null ? 'NOT FOUND' : `${Math.round(s.x)},${Math.round(s.y)}`.padEnd(10), s.where.padEnd(8), s.what);
  const p = steps[i - 1];
  if (p && p.x != null && s.x != null) travel += Math.hypot(s.x - p.x, s.y - p.y);
  if (s.turns) pages++;
  if (s.where === 'window' && (!p || p.where !== 'window')) windows++;
}
console.log(`${steps.length} steps, ${pages} page changes, ${windows} window(s), the pointer ${Math.round(travel)} px (${(travel / 1916).toFixed(1)} screen widths)`);
