// Backgrounds for the disaster concept pictures: each scene in the terrain view and the plain view (the plain one gives
// the land mask), the scale (px per km) and where given places fall on the screen; and the "today" pictures of droughts
// in the terrain view.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const S = (process.env.CONCEPT_DIR ?? 'concept-out') + '/';
mkdirSync(S, { recursive: true });
const [port] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 2552, height: 1392 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(1500);
await p.getByPlaceholder('e.g. The Long Night').fill('C ' + Date.now()); await p.getByRole('button', { name: 'Create project' }).click();
await p.getByTestId('map-gallery').waitFor(); await p.waitForTimeout(800);
await p.getByTestId('new-map-earth').check(); await p.getByTestId('new-map-create').click(); await p.waitForTimeout(3000);
const canvas = p.locator('canvas').first();

const scenes = {
  nevada100: { lon: -116.05, lat: 37.1, km: 100 },
  nevada400: { lon: -115.2, lat: 37.4, km: 420, pts: [] },
  chern300: { lon: 30.1, lat: 51.6, km: 320 },
  europe: { lon: 17, lat: 53, km: 3600, pts: [[30.1, 51.39], [28, 53.5], [25.5, 55.5], [22.5, 57.6], [19.5, 59.6], [17, 61.3], [15, 63], [23.5, 52.6], [19, 51.4], [14.5, 50.2], [10.5, 48.6], [8, 46.8], [10.5, 44.8], [14.5, 43.5], [19.5, 43.7], [24, 44.6], [4.5, 49], [0.5, 51.5], [-3, 53.5]] },
  fault: { lon: -120.2, lat: 35.9, km: 520, pts: [[-121.35, 36.95], [-119.2, 34.95], [-120.4, 36.05]] },
  pacific: { lon: -150, lat: 40, km: 9000, proj: 'equirectangular', pts: [[-125.5, 45.5]] },
  globe: { lon: -165, lat: -15, zoom: 0, proj: 'globe', pts: [[-175.4, -20.55]] },
  australia: { lon: 131, lat: -24, km: 4200 },
  iberia: { lon: -6, lat: 39.5, km: 1800 },
};
const seeds = [17, 2203, 5511, 9001];
await p.evaluate(({ seeds }) => {
  const m = window.__mapmaker, s = m.store, t = s.time;
  s.t0 = t;
  seeds.forEach((seed, i) => s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: 'drought', size: 280, at: [119 + 8 * i, -24], t, seed })));
  s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: 'drought', size: 500, at: [-8.0, 39.5], t, seed: 4321 }));
  s.execute((w) => m.bench.commands.setWorldTerrain(w, s.spaceId, {}));
}, { seeds });
await p.waitForTimeout(2000);

const zoomOf = (lat, km) => Math.log2((40075 * Math.cos(lat * Math.PI / 180)) / (0.96 * km));
const info = {};
const view = async (name, days) => {
  const sc = scenes[name];
  const r = await p.evaluate(({ sc, zoom, days }) => {
    const m = window.__mapmaker, s = m.store;
    s.setTime({ day: s.t0.day + days, ms: s.t0.ms });
    const cam = { ...s.camera, lon: sc.lon, lat: sc.lat, zoom, rotation: 0, projection: sc.proj ?? 'equirectangular' };
    s.setCamera(cam);
    const v = m.bench.makeView(cam, 1916, 1118);
    const pr = (q) => { const x = v.projection(q); return x ? [x[0], x[1]] : null; };
    // Pixels per km at the centre (east-west).
    const a = pr([sc.lon - 0.05, sc.lat]), b2 = pr([sc.lon + 0.05, sc.lat]);
    const km = 0.1 * 111.32 * Math.cos(sc.lat * Math.PI / 180);
    return { centre: pr([sc.lon, sc.lat]), pxPerKm: Math.hypot(b2[0] - a[0], b2[1] - a[1]) / km, pts: (sc.pts ?? []).map(pr) };
  }, { sc, zoom: sc.zoom ?? zoomOf(sc.lat, sc.km), days });
  info[name] = r;
  await p.waitForTimeout(4000);
};
const shoot = async (name) => { await canvas.screenshot({ path: `${S}${name}.png` }); console.log('shot', name); };

for (const name of Object.keys(scenes)) { await view(name, -1); await p.waitForTimeout(3000); await shoot(`${name}-terrain`); }
await view('australia', 365); await shoot('australia-today');
await view('iberia', 365); await shoot('iberia-today');
await p.evaluate(() => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.commands.setWorldTerrain(w, s.spaceId, null)); });
await p.waitForTimeout(1500);
for (const name of Object.keys(scenes)) { await view(name, -1); await shoot(`${name}-plain`); }
writeFileSync(S + 'info.json', JSON.stringify(info, null, 1));
console.log([...new Set(errs)].join('\n').slice(0, 2000));
await b.close();
