// (D1060) The made-up weather over the real Earth's ground, through the app's own drawing, view by view: to be judged
// beside the app's Earth (its clouds' photograph) and NASA's photographs.
//   node earth-trial.mjs <out> <port> <shots.json> [weather.json]
// weather.json: the app's own climate on the real Earth's land (earth-spec.ts writes it); left out, the Earth's own
// clouds. shots.json: a list of { name, time, over: [lon, lat, km up, heading, pitch, lens], W, H, camera, set }.
import { startServer, launch, newPage, newProjectWithMap, wait } from '../../../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ownClouds } from './own.mjs';
const [OUT, PORT, SHOTS, SPEC] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `clouds-${PORT}`), browser = await launch(), page = await newPage(browser);
page.on('console', (m) => { if (/GL error|WebGL|shader/i.test(m.text())) console.log(m.text().slice(0, 600)); });
page.on('pageerror', (e) => console.log('page error', String(e).slice(0, 400)));
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 }); await wait(page, 1500);
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp' && (window.__globe?.settled?.() ?? true), null, { timeout: 600000, polling: 500 }); await wait(page, 500);
};
try {
  // (OWN_CLOUDS=0: without the fine shapes close in, as the Earth was before them.)
  await ownClouds(page);
  await newProjectWithMap(page, srv.base, 'Clouds', 'earth');
  await page.getByTestId('view-button').click(); await wait(page, 300); await page.getByTestId('view-globe').click(); await ready();
  await page.getByTestId('globe-look-quick').selectOption('photo'); await ready();
  if (SPEC) {
    const told = await page.evaluate(({ spec, width, deep }) => {
      const f = (a) => Float32Array.from(a);
      if (width) window.__globe.cloudsWidth = width;
      if (deep) window.__globe.cloudsDeep = deep === '1';
      window.__globe.trialWeather({ ...spec, temp: spec.temp.map(f), rain: spec.rain.map(f), sea: f(spec.sea), heightKm: f(spec.heightKm), currents: f(spec.currents) });
      return window.__globe.cloudsShown();
    }, { spec: JSON.parse(readFileSync(SPEC, 'utf8')), width: Number(process.env.CLOUD_WIDTH) || 0, deep: process.env.CLOUD_HEIGHT ?? '' });
    log('the made-up weather told:', told);
  }
  for (const s of JSON.parse(readFileSync(SHOTS, 'utf8'))) {
    const r = await page.evaluate(async (s) => {
      const A = await import(new URL('globe3d.js', document.baseURI).href), v = window.__globe;
      v.set({ camera: s.camera ?? 'eye', ...(s.time ? { time: Date.parse(s.time), speed: 0 } : {}), ...(s.set ?? {}) });
      if (s.over) v.goTo(A.overPlace(...s.over), true);
      await new Promise((r) => setTimeout(r, 1200));
      for (let i = 0; i < 600 && !(v.settled?.() ?? true); i++) await new Promise((r) => setTimeout(r, 500));
      const blob = await v.picture(s.W ?? 900, s.H ?? 900), u = new Uint8Array(await blob.arrayBuffer());
      let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
      return { png: btoa(t), clouds: v.cloudsShown?.(), told: v.weatherTold?.() };
    }, s);
    writeFileSync(join(OUT, `${s.name}.png`), Buffer.from(r.png, 'base64')); log(s.name, r.clouds ?? '');
  }
} catch (e) { console.log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 5).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
await browser.close(); try { srv.stop(); } catch { /* */ } process.exit(0);
