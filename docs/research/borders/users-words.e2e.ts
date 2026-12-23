// The user's own words, tried with the real pointer on real countries at their window's size: two conquests on one day, the
// border of one clicked, "Later by" chosen, a third conquest behind it; then dates, Play, and the same border in the
// terrain view and on the globe. For the last check of the whole (step 7b). It asserts nothing: it prints what the box
// says and takes pictures to look at, in e2e/output/users-words/.
//   node --disable-warning=ExperimentalWarning docs/research/borders/users-words.e2e.ts       (after a build, 45 seconds)
import { join } from 'node:path';
import { Harness } from '../../../e2e/harness.ts';
process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const h = new Harness('users-words', 4513);
const NAMES = ['Spain', 'Portugal', 'France', 'Italy', 'Switzerland', 'Belgium', 'Netherlands', 'Luxembourg', 'Germany', 'Austria', 'Denmark', 'Poland'];
try {
  await h.open();
  const { page } = h;
  page.setDefaultTimeout(8000);
  const shot = (n: string) => page.screenshot({ path: join(h.out, `${n}.png`) });
  await h.step('Real countries by the dialog; three conquests recorded: two on one day, the third two months later', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Europe');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: 'add-countries' }));
    await page.getByTestId('add-countries').waitFor();
    for (const n of NAMES) { await page.getByTestId('country-search').fill(n); const box = page.getByTestId(`country-${n}`), inner = box.locator('input[type=checkbox]'); await box.waitFor(); if (await inner.count()) await inner.first().check(); else await box.check(); }
    await page.getByTestId('country-search').fill('');
    await page.getByTestId('add-countries-go').click();
    await page.getByTestId('add-countries').waitFor({ state: 'detached', timeout: 60000 });
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, D = (y: number, mo = 1, d = 1) => B.gregorian.fromCivil({ year: y, month: mo, day: d });
      const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
      for (const [n, c] of [['Spain', '#c9a13b'], ['France', '#5b7fb8'], ['Germany', '#4f5f73'], ['Italy', '#6f9b5c']]) s.execute((w: any) => B.commands.setEntityColor(w, id(n), c));
      for (const [name, at, from] of [['Spain strikes', D(1900, 3, 1), ['France', 'Italy']], ['On to Germany', D(1900, 5, 1), ['Germany']]] as Array<[string, any, string[]]>) {
        const e = s.execute((w: any) => B.commands.createEvent(w, { name, start: at, end: null }));
        for (const f of from) s.execute((w: any, en: any) => B.commands.annex(w, en, { spaceId: s.spaceId, layerId: s.layerId, eventId: e, from: id(f), to: id('Spain') }));
      }
      s.set({ selection: null, multi: null });
      s.setCamera({ lon: 6, lat: 47, zoom: Math.log2(360 / 42), rotation: 0, projection: 'equirectangular' });
      s.setTime(D(1900, 3, 1));
    });
    await page.waitForTimeout(700);
  });
  const at = (lon: number, lat: number): Promise<[number, number]> => page.evaluate(([lo, la]) => {
    const m = (window as any).__mapmaker, s = m.store;
    if (s.viewNow() === 'globe') { const g = document.querySelector('[data-testid=globe-canvas]')!.getBoundingClientRect(), [on, W] = (window as any).__globe.projectorNow(), q = on(lo, la), k = W / g.width; return [g.left + q[0] / k, g.top + q[1] / k] as [number, number]; }
    const c = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect();
    const v = m.bench.makeView(s.camera, c.width, c.height), p = v.projection([lo, la]); return [c.left + p[0], c.top + p[1]];
  }, [lon, lat]);
  const day = (y: number, mo: number, d: number) => page.evaluate(([yy, mm, dd]) => { const m = (window as any).__mapmaker; m.store.setTime(m.bench.gregorian.fromCivil({ year: yy, month: mm, day: dd })); }, [y, mo, d]);
  const said = async () => { const b = page.getByTestId('border-move-box'); return (await b.count()) ? ((await b.innerText()).replace(/\s*\n\s*/g, ' | ')).slice(0, 700) : '(no box)'; };
  // The border of France with Germany: the Rhine, at 7.95 E 48.6 N or so; found by looking where the light comes on.
  const find = async (lon0: number, lon1: number, lat: number): Promise<{ x: number; y: number; id: string } | null> => {
    const [x0, y] = await at(lon0, lat), [x1] = await at(lon1, lat);
    for (let x = x0; x <= x1; x += 3) { await page.mouse.move(x, y); await page.waitForTimeout(25); const id = await page.evaluate(() => (window as any).__mapmaker.store.borderMove?.hover ?? null); if (id) return { x, y, id }; }
    return null;
  };
  await h.step('Standing on 1 March: the pointer on the border of France and Germany; a click; "Later by"', async () => {
    const f = await find(6.5, 9, 48.6);
    console.log('\n  the border found:', JSON.stringify(f));
    await shot('1-pointer-on-the-border');
    if (!f) return;
    await page.mouse.click(f.x, f.y);
    await page.getByTestId('border-move-box').waitFor();
    console.log('  the box says:', await said());
    await shot('2-the-box');
    await page.getByTestId('move-later').click({ position: { x: 50, y: 12 } });
    await page.waitForTimeout(500);
    console.log('  after "Later by":', await said());
    await shot('3-later-by');
    await page.keyboard.press('Escape');
  });
  for (const [m, d] of [[3, 20], [4, 10], [5, 1], [5, 20], [6, 10], [7, 1]] as const) await h.step(`Standing on ${d}/${m}`, async () => { await day(1900, m, d); await page.waitForTimeout(500); await shot(`4-${m}-${String(d).padStart(2, '0')}`); });
  await h.step('Play by the real button from 20 February', async () => {
    await day(1900, 2, 28); await page.waitForTimeout(300);
    await page.getByTestId('history-play').click();
    for (let i = 0; i < 10; i++) { await page.waitForTimeout(420); await page.screenshot({ path: join(h.out, `5-play-${i}.png`), clip: { x: 352, y: 76, width: 1250, height: 822 } }); }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1800);
  });
  for (const [view, name] of [['terrain', 'the terrain view'], ['globe', 'the globe']] as const) await h.step(`A border click in ${name}`, async () => {
    await day(1900, 4, 1);
    await page.getByTestId('view-button').click();
    await page.getByTestId('view-menu').waitFor();
    const items = (await page.getByTestId('view-menu').innerText()).replace(/\s*\n\s*/g, ' | ');
    console.log('\n  the menu:', items.slice(0, 200));
    await page.getByTestId('view-menu').getByRole('menuitemradio', { name: view === 'terrain' ? /Terrain/ : /Globe/ }).first().click();
    if (view === 'globe') await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.getAttribute('data-ready') === 'yes' && !!(window as any).__globeMap?.().base, undefined, { timeout: 60000 });
    await page.waitForTimeout(4000);
    await shot(`6-${view}`);
    const canvas = await page.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => { const b = c.getBoundingClientRect(); return `${c.dataset.testid ?? c.className}: ${Math.round(b.width)}x${Math.round(b.height)}`; }).filter((x) => !x.endsWith(': 0x0')).slice(0, 8));
    console.log('  on the page:', canvas.join('; '));
    const f = await find(6.5, 9, 48.6).catch(() => null);
    console.log('  the border under the pointer:', JSON.stringify(f));
    if (f) { await page.mouse.click(f.x, f.y); await page.waitForTimeout(600); console.log('  a click there:', await said()); await shot(`7-${view}-clicked`); await page.keyboard.press('Escape'); }
  });
  await h.finish();
} catch (e) { await h.finish(e); }
