// Everyday stories with real countries, told as the user would: the changes recorded plainly, then one border clicked
// with the real pointer and "Later by" chosen; Play with the real button, and the film of "+ Whole history". Found by
// the parent session after step 7a (for step 7b): Play stops on the last event's date, and another country taken on the
// same day waits for the longer one.
//   same   Spain takes France and Italy on one day; France is told to take two months longer
//   later  Spain takes France (two months longer), and Germany a month after it sets off
//   five   Germany takes Denmark, the Netherlands, Belgium, Luxembourg and France on one day; France six months longer; then Spain
//   last   Spain takes France, two months longer, and nothing after it
//   node --disable-warning=ExperimentalWarning docs/research/borders/real-stories.e2e.ts --story=same     (after a build;
//   side by side, a minute each). To e2e/output/real-story-<story>/: play.png and film.png, a sheet of 24 pictures each.
// It asserts nothing. It prints, for a town of each country taken, when it was recorded and when Play and the film show it taken.
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from '../../../e2e/harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
type Taken = [event: string, date: [number, number, number], by: string, from: string[]];
interface Story { events: Taken[]; /** Where the border of the longer one is looked for: from, to (degrees east), at this latitude. */ border: [number, number, number]; months: number; from: [number, number, number]; view: [number, number, number] }
const STORIES: Record<string, Story> = {
  same: { events: [['Spain strikes', [1900, 3, 1], 'Spain', ['France', 'Italy']]], border: [6.5, 9, 48.6], months: 2, from: [1900, 2, 24], view: [6, 47, 42] },
  later: { events: [['Spain strikes', [1900, 3, 1], 'Spain', ['France']], ['On to Germany', [1900, 4, 1], 'Spain', ['Germany']]], border: [6.5, 9, 48.6], months: 2, from: [1900, 2, 24], view: [6, 47, 42] },
  five: { events: [['The attack in the west', [1940, 5, 10], 'Germany', ['Denmark', 'Netherlands', 'Belgium', 'Luxembourg', 'France']], ['Spain gives way', [1940, 8, 1], 'Germany', ['Spain']]], border: [5.6, 8.2, 44.6], months: 6, from: [1940, 5, 6], view: [4, 47.5, 42] },
  last: { events: [['Spain strikes', [1900, 3, 1], 'Spain', ['France']]], border: [6.5, 9, 48.6], months: 2, from: [1900, 2, 24], view: [6, 47, 42] },
};
const COUNTRIES = ['Spain', 'Portugal', 'France', 'Italy', 'Switzerland', 'Belgium', 'Netherlands', 'Luxembourg', 'Germany', 'Austria', 'Denmark', 'Poland'];
const TOWNS: Record<string, [number, number]> = { Spain: [-3.7, 40.9], France: [2.6, 47], Italy: [11.6, 43.4], Germany: [10.2, 51.2], Denmark: [9.2, 56.2], Netherlands: [5.7, 52.2], Belgium: [4.6, 50.6], Luxembourg: [6.1, 49.75] };
const which = process.argv.find((a) => a.startsWith('--story='))?.slice(8) ?? 'same', story = STORIES[which];
if (!story) throw new Error(`--story= is one of ${Object.keys(STORIES).join(', ')}`);
const h = new Harness(`real-story-${which}`, 4520 + Object.keys(STORIES).indexOf(which));

try {
  await h.open();
  const { page } = h;
  const sheet = async (list: Array<{ png: string; says: string }>, name: string) => {
    const got = await page.evaluate(async (all) => {
      const W = 310, H = 204, cols = 6, cv = new OffscreenCanvas(cols * (W + 4), Math.ceil(all.length / cols) * (H + 4)), cx = cv.getContext('2d') as OffscreenCanvasRenderingContext2D;
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.font = '13px sans-serif'; cx.textBaseline = 'top'; cx.imageSmoothingQuality = 'high';
      for (const [i, s] of all.entries()) {
        const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${s.png}`)).blob()), x = (i % cols) * (W + 4), y = Math.floor(i / cols) * (H + 4);
        cx.drawImage(im, x, y, W, H); cx.fillStyle = '#fff'; cx.fillText(s.says, x + 6, y + 5);
      }
      const bytes = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return btoa(bin);
    }, list);
    writeFileSync(join(h.out, `${name}.png`), Buffer.from(got, 'base64'));
  };
  await h.step('Real countries by the dialog, and what is taken when', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill(`A story: ${which}`);
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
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
    await page.evaluate(({ events, view }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, D = ([year, month, day]: number[]) => B.gregorian.fromCivil({ year, month, day });
      const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
      for (const [n, c] of [['Spain', '#c9a13b'], ['France', '#5b7fb8'], ['Germany', '#4f5f73'], ['Italy', '#6f9b5c']]) s.execute((w: any) => B.commands.setEntityColor(w, id(n), c));
      for (const [name, at, by, from] of events as any[]) {
        const e = s.execute((w: any) => B.commands.createEvent(w, { name, start: D(at), end: null }));
        for (const f of from) s.execute((w: any, en: any) => B.commands.annex(w, en, { spaceId: s.spaceId, layerId: s.layerId, eventId: e, from: id(f), to: id(by) }));
      }
      s.set({ selection: null, multi: null });
      s.setCamera({ lon: view[0], lat: view[1], zoom: Math.log2(360 / view[2]), rotation: 0, projection: 'equirectangular' });
      s.setTime(D(events[0][1] as number[]));
    }, story);
    await page.waitForTimeout(700);
  });
  const at = (lon: number, lat: number): Promise<[number, number]> => page.evaluate(([lo, la]) => {
    const m = (window as any).__mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect(), p = m.bench.makeView(s.camera, c.width, c.height).projection([lo, la]);
    return [c.left + p[0], c.top + p[1]];
  }, [lon, lat]);
  await h.step('The border of the longer one clicked: "Later by"', async () => {
    const [x0, y] = await at(story.border[0], story.border[2]), [x1] = await at(story.border[1], story.border[2]);
    let x = x0;
    for (; x <= x1; x += 3) { await page.mouse.move(x, y); await page.waitForTimeout(25); if (await page.evaluate(() => (window as any).__mapmaker.store.borderMove?.hover ?? null)) break; }
    await page.mouse.click(x, y);
    await page.getByTestId('border-move-box').waitFor();
    // (Its words clicked, then the number: Enter on the number already shown chose nothing when this was written.)
    await page.getByTestId('move-later').click({ position: { x: 50, y: 12 } });
    await page.waitForTimeout(300);
    const n = page.getByTestId('move-later').locator('input').first();
    if ((await n.inputValue()) !== String(story.months)) { await n.fill(String(story.months)); await n.press('Enter'); }
    await page.waitForTimeout(400);
    console.log(`\n  the box: ${(await page.getByTestId('border-move-box').innerText()).replace(/\s*\n\s*/g, ' | ')}`);
    await page.screenshot({ path: join(h.out, 'box.png') });
    await page.keyboard.press('Escape');
  });
  const taken = story.events.flatMap(([, date, by, from]) => from.map((name) => ({ name, by, recorded: `${date[2]}/${date[1]}` })));
  await h.step('Play at a week a second, until two seconds after it stops by itself (24 seconds at most)', async () => {
    await page.evaluate(([year, month, day]) => { const m = (window as any).__mapmaker; m.store.setTime(m.bench.gregorian.fromCivil({ year, month, day })); }, story.from);
    await page.waitForTimeout(300);
    const speed = page.getByTestId('history-speed'), names = await speed.locator('option').allTextContents();
    await speed.selectOption({ label: names.find((x) => x.startsWith('1 week a second'))! });
    const all: Array<{ png: string; says: string }> = [], points = await Promise.all(Object.entries(TOWNS).map(async ([name, [lon, lat]]) => [name, await at(lon, lat)] as const)), where = new Map(points), t0 = Date.now(), when = new Map<string, string>();
    let first: Record<string, number[]> | null = null;
    await page.getByTestId('history-play').click();
    for (let i = 0, still = 0; i < 48 && still < 4; i++) {
      await page.waitForTimeout(Math.max(0, t0 + 250 + i * 500 - Date.now()));
      const png = await page.screenshot({ clip: { x: 352, y: 76, width: 1250, height: 822 } });
      const now = await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, c = m.bench.gregorian.toCivil(s.time); return { day: `${c.day}/${c.month}`, on: s.historyPlay.on }; });
      if (!now.on) still++;
      // Whose colour stands round each town: the middle one of a patch (names pass over single points), beside its taker's own at the start.
      const seen = await page.evaluate(async ({ b64, pts }) => {
        const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()), c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d') as OffscreenCanvasRenderingContext2D;
        x.drawImage(im, 0, 0);
        return Object.fromEntries(pts.map(([n, p]) => {
          const R = n === 'Luxembourg' ? 5 : 20, d = x.getImageData(Math.round(p[0] - 352) - R, Math.round(p[1] - 76) - R, 2 * R + 1, 2 * R + 1).data;
          return [n, [0, 1, 2].map((k) => { const v: number[] = []; for (let i = k; i < d.length; i += 4) v.push(d[i]); return v.sort((a, b) => a - b)[v.length >> 1]; })];
        }));
      }, { b64: png.toString('base64'), pts: [...where] as Array<[string, [number, number]]> });
      first ??= seen as Record<string, number[]>;
      for (const t of taken) { const a = seen[t.name], b = first[t.by]; if (!when.has(t.name) && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 26) when.set(t.name, `${now.day}${now.on ? '' : ' (after Play stopped)'}, ${((Date.now() - t0) / 1000).toFixed(1)} s`); }
      all.push({ png: png.toString('base64'), says: `${((Date.now() - t0) / 1000).toFixed(1)} s  ${now.day}${now.on ? '' : '  stopped'}` });
    }
    await page.keyboard.press('Escape');
    for (const t of taken) console.log(`\n  ${t.name}: recorded ${t.recorded}; Play shows its middle taken on ${when.get(t.name) ?? 'no date: never'}`);
    const step = Math.max(1, all.length / 24);
    await sheet(Array.from({ length: Math.min(24, all.length) }, (_, i) => all[Math.min(all.length - 1, Math.floor(i * step))]), 'play');
  });
  await h.step('The film of "+ Whole history"', async () => {
    await page.getByTestId('studio-present').click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: '+ Whole history' }).first().click();
    await page.waitForTimeout(500);
    const film = await page.evaluate(async ({ view }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, st = JSON.parse(s.world.get('sequence', s.shotId).settings);
      const W = 620, H = 408, def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') }, cam = { lon: view[0], lat: view[1], zoom: Math.log2(360 / view[2]), rotation: 0, projection: 'equirectangular' };
      const f = { ...st, width: W, height: H, camera: st.camera.map((k: any) => ({ ...k, camera: { ...k.camera, ...cam } })) }, r = new B.MapRenderer();
      r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
      const c = new OffscreenCanvas(W, H), x = c.getContext('2d') as OffscreenCanvasRenderingContext2D, out: Array<{ png: string; says: string }> = [];
      for (let i = 0; i < 24; i++) {
        const n = Math.round((i * (st.frames - 1)) / 23);
        B.renderFrame(x, r, s.world, s.engine, f, n, def, W, H, s.basemap);
        const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = '';
        for (let k = 0; k < b.length; k += 8192) t += String.fromCharCode(...b.subarray(k, k + 8192));
        out.push({ png: btoa(t), says: `${(n / st.fps).toFixed(1)} s` });
      }
      return out;
    }, story);
    await sheet(film, 'film');
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
