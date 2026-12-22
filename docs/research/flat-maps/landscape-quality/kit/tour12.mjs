// Sharp close-ups, what must not break (D8015): the four other colour themes seen from near (one picture each); the
// parts sent to other software, `colours` and `shading`, drawn for the same near view; a city map with ground.
// node .../tour12.mjs <out>
import { open, wait } from './lib.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const out = process.argv[2];
{
  const T = process.argv[3] === 'city' ? null : await open(4620, 'lq12-a', out, 'Island', null, [500, 350]);
  if (T) {
  const { page } = T;
  try {
    await page.evaluate(() => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.applyRecipe(w, s.spaceId, 'island', 7, s.flatTool.ground.relief)); });
    await wait(page, 1500);
    await T.zoom(50, 21, 4); await T.off();
    for (const look of ['old', 'blueprint', 'film', 'plain']) {
      await page.evaluate((l) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.setFlat(w, s.spaceId, { look: l, own: '' }, 'Change the look')); }, look);
      await T.map(`theme-${look}`);
    }
    await page.evaluate(() => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.setFlat(w, s.spaceId, { look: 'topographic', own: '' }, 'Change the look')); });
    await wait(page, 600);
    // The parts as they are sent: a painter of its own, as for a picture made of the map, of the view as it is.
    for (const part of ['colours', 'shading']) {
      const url = await page.evaluate(async (part) => {
        const m = window.__mapmaker, s = m.store, live = m.bench.flat.painter(), P = live.constructor, p = new P();
        const cv = document.querySelector('[data-testid="map-canvas"]'), w = cv.width, h = cv.height;
        const view = m.bench.makeView(s.camera, w, h);
        const oc = new OffscreenCanvas(w, h), c = oc.getContext('2d');
        p.only = { part }; p.mediaChannel = 'export';
        p.under(c, view, s.world, s.spaceId, new Set(['flat-ground']), false);
        const blob = await oc.convertToBlob({ type: 'image/png' });
        return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
      }, part);
      writeFileSync(join(out, `part-${part}.png`), Buffer.from(String(url).split(',')[1], 'base64'));
    }
  } finally { await T.close(); }
  }
}
{
  const T = await open(4621, 'lq12-b', out, null, null, null, 'city');
  const { page } = T;
  try {
    const f = await page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, f = F.flatOf(s.world.get('map_space', s.spaceId)), hs = F.heightsOf(s.world, s.spaceId); s.execute((w) => F.applyRecipe(w, s.spaceId, 'hills', 7, 40)); return { w: f.width, h: f.height, cell: hs.cell }; });
    console.log('city', JSON.stringify(f));
    // A few streets and houses on it.
    await page.evaluate(({ w, h }) => {
      const m = window.__mapmaker, s = m.store, F = m.bench.flat, things = [];
      for (let k = -2; k <= 2; k++) { things.push({ kind: 'road', props: {}, geom: [-w * 0.2, k * h * 0.04, w * 0.2, k * h * 0.04] }); things.push({ kind: 'road', props: {}, geom: [k * w * 0.05, -h * 0.12, k * w * 0.05, h * 0.12] }); }
      for (let i = -3; i <= 3; i++) for (let j = -2; j <= 1; j++) { const x = (i + 0.5) * w * 0.05 * 0.5, y = (j + 0.5) * h * 0.04, a = w * 0.008; things.push({ kind: 'building', props: {}, geom: [x - a, y - a, x + a, y - a, x + a, y + a, x - a, y + a] }); }
      s.execute((wd) => F.addThings(wd, s.spaceId, things, 'A few streets'));
    }, f);
    await wait(page, 1200);
    await T.off(); await T.map('city-n0');
    await T.zoom(0, 0, 4); await T.off(); await T.map('city-n4');
  } finally { await T.close(); }
}
