// The timeline's four views as they are (the timeline overhaul's analysis): the Mongols example at 1,916 x 1,118,
// The fall of Kiev chosen, the date at its start. npm run build && node docs/research/timeline/photos.cjs <out> [port]
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const ROOT = path.resolve(__dirname, '../../..'), OUT = path.resolve(process.argv[2] ?? '.tmp/timeline-photos'), PORT = process.argv[3] ?? '5446';
  fs.mkdirSync(OUT, { recursive: true });
  const projects = `${ROOT}/.tmp/tl-projects`; fs.rmSync(projects, { recursive: true, force: true }); fs.mkdirSync(projects, { recursive: true });
  const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', `${ROOT}/dist/server.mjs`, '--port', PORT, '--projects', projects, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const base = await new Promise((res, rej) => { let out = ''; server.stdout.on('data', (d) => { out += d; const m = /running at (http:\/\/\S+)/.exec(out); if (m) res(m[1]); }); server.on('exit', () => rej(new Error(out))); });
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1916, height: 1118 } })).newPage();
  const shot = async (name) => { await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/${name}.png` }); console.log('took', name); };
  try {
    await p.goto(base); await p.waitForFunction(() => !!window.__mapmaker); await p.waitForTimeout(2000);
    await p.getByTestId('pp-view-examples').click(); await p.getByTestId('example-mongols').click();
    await p.getByTestId('map-canvas').waitFor({ timeout: 240000 }); await p.waitForTimeout(4000);
    await p.getByTestId('studio-timeline').click(); await p.waitForTimeout(2500);
    await shot('1-timeline-arrival');
    const ev = await p.evaluate(() => {
      const s = window.__mapmaker.store, e = s.world.all('event').find((r) => r.name === 'The fall of Kiev');
      s.set({ multi: null, selection: { kind: 'event', id: e.id } }); s.setTime({ day: e.start_day, ms: e.start_ms ?? 0 });
      return e.id;
    });
    await p.waitForTimeout(1500);
    await p.keyboard.press('Escape').catch(() => {});
    await p.evaluate((id) => { const s = window.__mapmaker.store; s.set({ multi: null, selection: { kind: 'event', id } }); }, ev);
    await shot('2-timeline-chosen');
    await p.getByTestId('dock-tab-story-line').click(); await shot('3-storyline');
    await p.getByTestId('dock-tab-event-table').click(); await shot('4-table');
    await p.getByTestId('dock-tab-event-outline').click(); await shot('5-outline');
    await p.getByTestId('dock-tab-timeline').click(); await p.waitForTimeout(800);
    for (let i = 0; i < 3; i++) { await p.getByTestId('timeline-zoom-in').first().click(); await p.waitForTimeout(400); }
    await shot('7-timeline-zoomed');
    await p.getByTestId('dock-tab-story-line').click(); await p.waitForTimeout(800);
    for (let i = 0; i < 3; i++) { await p.getByTestId('timeline-zoom-in').first().click(); await p.waitForTimeout(400); }
    await shot('8-storyline-zoomed');
    await p.getByTestId('dock-tab-timeline').click();
    await p.getByTestId('studio-history').click(); await p.waitForTimeout(2500); await shot('6-history');
  } catch (e) { console.log('FAILED', e); process.exitCode = 1; }
  await b.close(); server.kill(); await new Promise((r) => setTimeout(r, 1500)); fs.rmSync(projects, { recursive: true, force: true });
})();
