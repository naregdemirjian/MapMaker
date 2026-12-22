// Clean photos of today's rooms: a new Earth project with today's countries (the backdrop of the try-out page).
//   node rooms.mjs <out folder> [1 | 2: how sharp] [port]     (needs a build: dist/)
import * as L from '../../../../scripts/ui-shots/lib.mjs';
const OUT = process.argv[2] ?? '.', DSF = Number(process.argv[3] ?? 1), PORT = Number(process.argv[4] ?? 4797);
const srv = await L.startServer(PORT, `sketchbg${DSF}`);
const b = await L.launch();
try {
  const p = await (await b.newContext({ viewport: { width: 1916, height: 1118 }, deviceScaleFactor: DSF })).newPage();
  await p.goto(srv.base); await p.waitForTimeout(3500); await p.screenshot({ path: `${OUT}/room-start@${DSF}.png` });
  await L.newProjectWithMap(p, srv.base, 'My film', 'earth');
  await L.gotoPage(p, 'history');
  await p.evaluate(() => window.__mapmaker.store.set({ dialog: 'add-countries' }));
  await p.getByTestId('add-countries').waitFor({ timeout: 8000 });
  await p.getByTestId('choose-all-shown').click(); await p.waitForTimeout(300);
  await p.getByTestId('add-countries-go').click(); await p.waitForTimeout(6000);
  await p.evaluate(() => { const s = window.__mapmaker.store; s.set({ dialog: null, selection: null }); s.setTime({ day: s.time.day + 11385, ms: 0 }); s.setCamera({ lon: 33, lat: 42.5, zoom: 2.9, rotation: 0, projection: 'mercator' }); });
  await p.waitForTimeout(4500);
  await p.evaluate(() => document.querySelectorAll('[class*=toast]').forEach((e) => e.remove()));
  await p.screenshot({ path: `${OUT}/room-history@${DSF}.png` });
  console.log(await p.evaluate(() => { const s = window.__mapmaker.store; const r = document.querySelector('[data-testid=map-canvas]').getBoundingClientRect(); return JSON.stringify({ cam: s.camera, size: s.mapSize, box: [r.x, r.y, r.width, r.height], n: s.world.all('entity').length }); }));
  for (const [id, page] of [['timeline', 'timeline'], ['present', 'present']]) {
    await p.getByTestId(`studio-${page}`).click(); await p.waitForTimeout(2500);
    await p.screenshot({ path: `${OUT}/room-${id}@${DSF}.png` });
  }
} catch (e) { console.log('FAILED', e); }
await b.close(); srv.stop(); setTimeout(() => process.exit(0), 300);
