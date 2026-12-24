// Shared by the scripts that photograph the app for the disasters overhaul plan (D13000): a test browser at the
// user's map size (the canvas 1,916 x 1,118), a new project with an Earth map, a view set by place and width in km.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
export const OUT = (process.env.OUT_DIR ?? 'overhaul-out') + '/';
mkdirSync(OUT, { recursive: true });
/** The look a disaster gets unless chosen (`defaultLook` of src/domain/disasters.ts, as of D367). */
export const defaultLook = (id) => ({
  wind: id === 'nuclear' || id === 'volcano' || id === 'accident' ? 'changing' : 'none', ground: id === 'drought' || id === 'earthquake' || id === 'wildfire' ? 'land' : 'all',
  ...(id === 'nuclear' ? { burst: 'air', rings: false, zones: false, air: false } : {}), ...(id === 'accident' ? { zones: true, air: false } : {}),
  ...(id === 'earthquake' || id === 'meteor' ? { stages: true, tsunami: false } : {}), ...(id === 'volcano' || id === 'wildfire' || id === 'flood' ? { stages: true } : {}),
});
export async function open(port) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  // (The window that gives a map of 1,916 × 1,118: 2,582 wide since the join of 22 December, 2,552 before it; 1,558 high
  // since the strip below the map came in with the joined copy that evening, 1,308 before it.)
  // (`SMALL=1`: a map half as wide and high, for a quick look while something is being worked on.)
  const p = await b.newPage({ viewport: process.env.SMALL ? { width: 666 + 958, height: 440 + 559 } : { width: 2582, height: 1558 } });
  // (A frame can take half a minute in software drawing while the heights of a new place are fetched and shaped: a picture waits for it.)
  p.setDefaultTimeout(300_000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(1500);
  await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('O ' + Date.now()); await p.getByTestId('project-create').click();
  await p.getByTestId('new-map-earth').check(); await p.getByTestId('new-map-create').click(); await p.waitForTimeout(3000);
  await p.getByTestId('studio-history').click(); await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = window.__mapmaker.store; s.t0 = s.time; });
  const canvas = p.locator('canvas').first();
  const zoomOf = (lat, km) => Math.log2((40075 * Math.cos(lat * Math.PI / 180)) / (0.96 * km));
  const api = {
    b, p, errs, canvas,
    /** Terrain view on or off (off: the plain map view). */
    terrain: async (on) => { await p.evaluate((on) => window.__mapmaker.store.chooseView(on ? 'terrain' : 'map'), on); await p.waitForTimeout(2500); },
    /** The globe view, looking straight down at a place from so many km up (off: back to the terrain view). */
    globe: async (lon, lat, altKm, days = 0, wait = 9000) => {
      await p.evaluate(({ lon, lat, altKm, days }) => {
        const s = window.__mapmaker.store;
        // (Parts of a day too, as `view` has them: a missile's half hour.)
        const ms = s.t0.ms + Math.round((days % 1) * 86400000), d = Math.floor(days);
        s.setTime({ day: s.t0.day + d + Math.floor(ms / 86400000), ms: ((ms % 86400000) + 86400000) % 86400000 });
        if (s.viewNow() !== 'globe') s.chooseView('globe');
        const go = () => {
          const g = window.__globe; if (!g) return setTimeout(go, 500);
          const R = 6371, r = R + altKm, lo = lon * Math.PI / 180, la = lat * Math.PI / 180;
          const pos = [r * Math.cos(la) * Math.cos(lo), r * Math.cos(la) * Math.sin(lo), r * Math.sin(la)], n = Math.hypot(...pos);
          // (North up, square to the way it looks: not square, the picture is drawn out.)
          const up = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)];
          g.goTo({ ...g.view, pos, fwd: pos.map((v) => -v / n), up }, true);
        };
        go();
      }, { lon, lat, altKm, days });
      await p.waitForTimeout(wait);
    },
    /** The whole map area photographed (the globe draws on a canvas of its own). */
    shootArea: async (name) => { const el = p.locator('.map-area, [data-testid="map-area"], .stage').first(); await (await el.count() ? el : canvas).screenshot({ path: `${OUT}${name}.png` }); console.log('shot', name); },
    size: () => p.evaluate(() => { const c = document.querySelector('canvas'); return [c.width, c.height, c.clientWidth, c.clientHeight]; }),
    /** The view: its middle, its width in km, days after the start (plus years, each 365.25 days). */
    view: async (lon, lat, km, days = 0, wait = 3500) => {
      await p.evaluate(({ lon, lat, zoom, days }) => {
        const s = window.__mapmaker.store, ms = s.t0.ms + Math.round((days % 1) * 86400000), d = Math.floor(days);
        s.setTime({ day: s.t0.day + d + Math.floor(ms / 86400000), ms: ((ms % 86400000) + 86400000) % 86400000 });
        s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0, projection: 'equirectangular' });
      }, { lon, lat, zoom: zoomOf(lat, km), days });
      await p.waitForTimeout(wait);
    },
    shoot: async (name) => { await canvas.screenshot({ path: `${OUT}${name}.png` }); console.log('shot', name); },
    /** Runs in the page with (m, s, arg): m the app's test hooks, s the store. */
    run: (fn, arg) => p.evaluate(`(${fn.toString()})(window.__mapmaker, window.__mapmaker.store, ${JSON.stringify(arg ?? null)})`),
    /** A frame drawn again, timed (ms), and what the conditions drew. */
    frame: async () => p.evaluate(async () => {
      const s = window.__mapmaker.store, out = [];
      for (let i = 0; i < 3; i++) { const t = performance.now(); s.notify(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); out.push(Math.round(performance.now() - t)); }
      return { ms: out, fields: s.renderer.lastFields };
    }),
  };
  return api;
}
