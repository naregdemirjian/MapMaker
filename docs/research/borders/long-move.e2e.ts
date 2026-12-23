// A longer move with a sooner one behind it, day by day (the user's "hard part"; found by the parent session after step
// 6, for step 7: the next step ran round the longer one in hooks and left it as an island). Three cases, each in a
// project of its own, drawn by the working view on its dates:
//   bands  the next land lies all along behind the longer one's, the borders as crooked as real ones
//   two    the user's own example: two moves on one day, the eastern one longer; then a next step behind both
//   real   real countries: France taken in eight months, Germany to follow after three
//   node --disable-warning=ExperimentalWarning docs/research/borders/long-move.e2e.ts --case=bands      (after a build;
//   the three can run side by side, half a minute each). Written to e2e/output/long-move-<case>/: a sheet of twelve days.
//   ... --moving=<dir>   a picture of every third day instead, for a moving picture (`step7-1-two.gif`: two builds side by side)
import { join } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Harness } from '../../../e2e/harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const CASES = ['bands', 'two', 'real'] as const, which = (process.argv.find((a) => a.startsWith('--case='))?.slice(7) ?? 'bands') as (typeof CASES)[number];
if (!CASES.includes(which)) throw new Error(`--case= is one of ${CASES.join(', ')}`);
/** The days of the sheet: so many times eleven days after 10 January. */
const DAYS = { bands: [4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 20], two: [2, 5, 7, 8, 9, 10, 11, 12, 13, 15, 17, 20], real: [4, 8, 10, 11, 12, 13, 14, 15, 16, 17, 19, 22] }[which];
const moving = process.argv.find((a) => a.startsWith('--moving='))?.slice(9);
const COUNTRIES = ['Spain', 'France', 'Italy', 'Switzerland', 'Belgium', 'Netherlands', 'Luxembourg', 'Germany', 'Austria', 'Denmark', 'Poland'];
const h = new Harness(`long-move-${which}`, 4494 + CASES.indexOf(which));

try {
  await h.open();
  const { page } = h;
  await h.step('A project with an Earth map, in History', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill(`A longer move: ${which}`);
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
  });
  if (which === 'real') await h.step('Today\'s countries added by the dialog', async () => {
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: 'add-countries' }));
    await page.getByTestId('add-countries').waitFor();
    for (const n of COUNTRIES) {
      await page.getByTestId('country-search').fill(n);
      const box = page.getByTestId(`country-${n}`), tick = box.locator('input[type=checkbox]');
      await box.waitFor();
      if (await tick.count()) await tick.first().check(); else await box.check();
    }
    await page.getByTestId('country-search').fill('');
    await page.getByTestId('add-countries-go').click();
    await page.getByTestId('add-countries').waitFor({ state: 'detached', timeout: 60000 });
  });
  await h.step('Its history: lengths set by hand', async () => {
    await page.evaluate((kind) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, START = { day: -Infinity, ms: 0 };
      const D = (year: number, month = 1, day = 1) => B.gregorian.fromCivil({ year, month, day });
      const takes = (n: number) => ({ style: 'border', easing: 'smooth', inTurn: true, for: { n, unit: 'month' } });
      const event = (name: string, at: unknown) => s.execute((w: any) => B.commands.createEvent(w, { name, start: at, end: null }));
      if (kind === 'real') {
        const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
        for (const [n, c] of [['Spain', '#c9a13b'], ['France', '#5b7fb8'], ['Germany', '#4f5f73']]) s.execute((w: any) => B.commands.setEntityColor(w, id(n!), c));
        const annex = (eventId: string, from: string, n: number) => s.execute((w: any, e: any) => B.commands.annex(w, e, { spaceId: s.spaceId, layerId: s.layerId, eventId, from: id(from), to: id('Spain'), transition: takes(n) }));
        annex(event('France falls slowly', D(1160, 1, 1)), 'France', 8); annex(event('Germany follows', D(1160, 4, 1)), 'Germany', 3);
        s.setCamera({ lon: 5, lat: 47, zoom: Math.log2(360 / 34), rotation: 0, projection: 'equirectangular' });
      } else {
        // (The peninsula and the crooked borders of photos-step6.e2e.ts.)
        const levels = [42.1, 41.2, 40.35, 39.5, 38.6, 37.75], last = levels.length, W0 = -11, E0 = 5;
        const south = [[-11, 35.9], [-5.6, 35.96], [-4, 36.2], [-2, 36.4], [-0.5, 37.1], [1, 37.8], [5, 38.3]], north = [[-11, 44.4], [-1.82, 44.4], [-1.79, 43.36], [-1.3, 43.05], [-0.7, 42.88], [0, 42.72], [0.7, 42.8], [1.5, 42.6], [2, 42.42], [2.6, 42.4], [3.2, 42.43], [5, 42.4]];
        const border = (k: number, w: number, e: number): number[][] => {
          if (k === last || k < 0) return (k < 0 ? north : south).filter(([x]) => x! >= w && x! <= e);
          const out: number[][] = [];
          for (let i = Math.round(w * 10); i <= Math.round(e * 10); i++) { const x = i / 10; out.push([x, Math.round((levels[k]! + 0.3 * Math.sin(x * 1.7 + 1.3 * k) + 0.15 * Math.sin(x * 4.1 + 2.1 * k) + 0.06 * Math.sin(x * 9.7 + 3.3 * k)) * 1e4) / 1e4]); }
          return out;
        };
        const band = (a: number, b: number, half?: 'west' | 'east') => { const w = half === 'east' ? -4 : W0, e = half === 'west' ? -4 : E0; return [...border(b, w, e), ...border(a, w, e).reverse()].map(([x, y]) => B.lonLatToVec(x, y)); };
        const country = (name: string, color: string) => s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name, color }));
        const A = country('Aldoria', '#3f74bd'), C = country('Carvenna', '#c0893f');
        const paint = (ring: unknown, value: string, mode: unknown, transition: unknown = null) => s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring, value, snap: 1e-7, mode, transition }));
        if (kind === 'bands') {
          paint(band(-1, 3), A, { kind: 'correct', t: START }); paint(band(3, last), C, { kind: 'correct', t: START });
          paint(band(3, 4), A, { kind: 'new', eventId: event('The long march', D(1160, 1, 1)) }, takes(8));
          paint(band(4, 5), A, { kind: 'new', eventId: event('What follows', D(1160, 4, 1)) }, takes(3));
        } else {
          paint(band(-1, 1), A, { kind: 'correct', t: START }); paint(band(1, last), C, { kind: 'correct', t: START });
          const e = event('Two at once', D(1160, 1, 1));
          paint(band(1, 3, 'west'), A, { kind: 'new', eventId: e }, takes(3)); paint(band(1, 3, 'east'), A, { kind: 'new', eventId: e }, takes(8));
          paint(band(3, 5), A, { kind: 'new', eventId: event('The next step', D(1160, 4, 1)) }, takes(3));
        }
        s.setCamera({ ...s.camera, lon: -3.4, lat: 39.9, zoom: Math.log2(360 / 25), rotation: 0, projection: 'equirectangular' });
      }
      s.set({ selection: null, multi: null });
      s.setTime(D(1160, 1, 2));
    }, which);
    await page.waitForTimeout(600);
  });
  await h.step('Day by day', async () => {
    const shots: Array<{ png: string; day: string }> = [];
    for (const k of moving ? Array.from({ length: 84 }, (_, i) => i * 3 - 9) : DAYS.map((d) => d * 11)) {
      const day = await page.evaluate((n) => { const m = (window as any).__mapmaker, B = m.bench, t = { day: B.gregorian.fromCivil({ year: 1160, month: 1, day: 10 }).day + n, ms: 0 }; m.store.setTime(t); const c = B.gregorian.toCivil(t); return `${c.day}/${c.month}`; }, k);
      await page.waitForTimeout(250);
      shots.push({ day, png: (await page.screenshot({ clip: { x: 470, y: 90, width: 1000, height: 690 } })).toString('base64') });
    }
    if (moving) { mkdirSync(moving, { recursive: true }); shots.forEach((s, i) => writeFileSync(join(moving, `${String(i).padStart(3, '0')}.png`), Buffer.from(s.png, 'base64'))); return; }
    const sheet = await page.evaluate(async (list) => {
      const W = 480, H = 331, cols = 4, cv = new OffscreenCanvas(cols * (W + 4), Math.ceil(list.length / cols) * (H + 4)), cx = cv.getContext('2d') as OffscreenCanvasRenderingContext2D;
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.font = '15px sans-serif'; cx.textBaseline = 'top'; cx.imageSmoothingQuality = 'high';
      for (const [i, s] of list.entries()) {
        const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${s.png}`)).blob()), x = (i % cols) * (W + 4), y = Math.floor(i / cols) * (H + 4);
        cx.drawImage(im, x, y, W, H); cx.fillStyle = '#fff'; cx.fillText(s.day, x + 8, y + 6);
      }
      const bytes = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return btoa(bin);
    }, shots).catch(() => '');
    // (Where the page may not read a picture back: the days one by one.)
    if (sheet) writeFileSync(join(h.out, `long-move-${which}.png`), Buffer.from(sheet, 'base64'));
    else shots.forEach((s, i) => writeFileSync(join(h.out, `day-${String(i + 1).padStart(2, '0')}.png`), Buffer.from(s.png, 'base64')));
    if (sheet && readFileSync(join(h.out, `long-move-${which}.png`)).length < 1e4) throw new Error('an empty sheet');
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
