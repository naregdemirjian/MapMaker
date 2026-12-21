// The second attempt's drawings (D656): the Mongols example's tables and its map at the dates the drawings need.
//   npm run build && node docs/research/workflow/mock2/photos.cjs <output folder> [port]
// Writes mongols.json (events, groups, countries, changes) and map-<year>.png (the whole map) and
// west-<date>.png (Europe to Central Asia), the History page's map at 1,916 x 1,118. prep.py makes the crops.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const jul = (y, m, d) => { const a = Math.floor((14 - m) / 12), y2 = y + 4800 - a, m2 = m + 12 * a - 3; return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - 32083 - 2440588; };
(async () => {
  const ROOT = path.resolve(__dirname, '../../../..'), OUT = path.resolve(process.argv[2] ?? '.tmp/workflow-photos'), PORT = process.argv[3] ?? '5445';
  fs.mkdirSync(OUT, { recursive: true });
  const projects = `${ROOT}/.tmp/w2-projects`; fs.rmSync(projects, { recursive: true, force: true }); fs.mkdirSync(projects, { recursive: true });
  const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', `${ROOT}/dist/server.mjs`, '--port', PORT, '--projects', projects, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const base = await new Promise((res, rej) => { let out = ''; server.stdout.on('data', (d) => { out += d; const m = /running at (http:\/\/\S+)/.exec(out); if (m) res(m[1]); }); server.on('exit', () => rej(new Error(out))); });
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1916, height: 1118 } })).newPage();
  try {
    await p.goto(base); await p.waitForFunction(() => !!window.__mapmaker); await p.waitForTimeout(2000);
    await p.getByTestId('pp-view-examples').click(); await p.getByTestId('example-mongols').click();
    await p.getByTestId('map-canvas').waitFor({ timeout: 240000 }); await p.waitForTimeout(4000);
    const data = await p.evaluate(() => {
      const w = window.__mapmaker.store.world, pick = (t) => w.all(t).map((r) => ({ ...r }));
      return { event: pick('event'), event_group: pick('event_group'), event_group_member: pick('event_group_member'), entity: pick('entity'), effect: pick('effect'), event_type: pick('event_type'), entity_type: pick('entity_type'), relation: pick('relation') };
    });
    fs.writeFileSync(`${OUT}/mongols.json`, JSON.stringify(data));
    await p.getByTestId('studio-history').click(); await p.waitForTimeout(2500);
    const full = await p.evaluate(() => window.__mapmaker.store.camera);
    const west = { ...full, lon: 42, lat: 49, zoom: full.zoom + 1.25 };
    const shots = [[1206, 6, 1], [1215, 6, 1], [1221, 6, 1], [1227, 9, 1], [1234, 3, 1], [1241, 6, 1], [1259, 9, 1], [1280, 1, 1], [1300, 1, 1], [1340, 1, 1], [1370, 1, 1], [1400, 1, 1]].map((d) => ['map', d])
      .concat([['full', [1240, 12, 7]]], [[1236, 12, 2], [1238, 3, 5], [1240, 10, 31], [1240, 12, 7], [1241, 4, 1], [1241, 4, 12], [1242, 6, 2]].map((d) => ['west', d]));
    for (const [frame, [y, m, d]] of shots) {
      await p.evaluate((c) => window.__mapmaker.store.setCamera(c), frame === 'west' ? west : full);
      await p.evaluate((day) => window.__mapmaker.store.setTime({ day, ms: 0 }), jul(y, m, d));
      await p.waitForTimeout(3000);
      const name = frame === 'map' ? `map-${y}` : `${frame}-${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      await p.getByTestId('map-canvas').screenshot({ path: `${OUT}/${name}.png` });
      console.log('took', name);
    }
  } catch (e) { console.log('FAILED', e); process.exitCode = 1; }
  await b.close(); server.kill(); await new Promise((r) => setTimeout(r, 1500)); fs.rmSync(projects, { recursive: true, force: true });
})();
