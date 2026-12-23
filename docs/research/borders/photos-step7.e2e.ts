// Step 7a's pictures (D9010, D9011): the names during a move, with real countries; films made with their real button and
// Play with its own. Run on the build before and on the build now, then laid side by side.
//   node scripts/build.mjs && node --disable-warning=ExperimentalWarning docs/research/borders/photos-step7.e2e.ts --frames=<dir> [--view=terrain] [--rate=6] [--span=0,99]
//     (so many pictures of a second of film; from and to which second; --story=shifts: one war whose border shifts are
//     generated with the real window, a step a month, instead of the five wars)
//   node --disable-warning=ExperimentalWarning docs/research/borders/photos-step7.e2e.ts --play=<dir>       History's Play, the map's own canvas
//   node --disable-warning=ExperimentalWarning docs/research/borders/photos-step7.e2e.ts --sheets=<before>,<now>[,<file>]
// Written to e2e/output/photos-step7*/; copy what is kept to docs/research/borders/.
import { join } from 'node:path';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { Harness } from '../../../e2e/harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const NEAR = { wars: { lon: 3, lat: 42, zoom: Math.log2(360 / 52), rotation: 0, projection: 'equirectangular' }, shifts: { lon: 17, lat: 51.5, zoom: Math.log2(360 / 30), rotation: 0, projection: 'equirectangular' } };
const arg = (name: string) => process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`))?.split('=')[1];
const part = ['frames', 'play', 'sheets'].find((p) => process.argv.some((a) => a.startsWith(`--${p}`))) ?? 'frames', view = arg('view') ?? 'map', story = (arg('story') ?? 'wars') as 'wars' | 'shifts';
const h = new Harness(`photos-step7-${part}`, Number(process.env.MAPMAKER_E2E_PORT ?? 4501));
/** Spain takes its neighbours, two of them overseas; then Germany takes all that Spain has. */
const COUNTRIES = ['Spain', 'Portugal', 'France', 'Italy', 'Switzerland', 'Belgium', 'Netherlands', 'Germany', 'Austria', 'Denmark', 'Poland', 'United Kingdom', 'Ireland', 'Morocco', 'Algeria', 'Tunisia'];
const WARS: Array<[string, number, number, string, string]> = [['The crossing', 1900, 6, 'Morocco', 'Spain'], ['The desert war', 1900, 9, 'Algeria', 'Spain'], ['Italy falls', 1900, 11, 'Italy', 'Spain'], ['The landing', 1901, 1, 'United Kingdom', 'Spain'], ['Germany takes all', 1901, 4, 'Spain', 'Germany']], SHIFTS: typeof WARS = [['The long front', 1900, 6, 'Poland', 'Germany']];

try {
  await h.open();
  const { page } = h;
  const begin = async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Names on the move');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction((v) => { const s = (window as any).__mapmaker.store; if (s.viewNow() !== v) s.chooseView(v); return s.viewNow() === v; }, view);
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
    await page.evaluate(({ wars, byLand }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
      for (const [n, c] of [['Spain', '#c9a13b'], ['France', '#5b7fb8'], ['Germany', '#4f5f73'], ['Italy', '#5f9468'], ['United Kingdom', '#a8524e'], ['Morocco', '#8c6bb1'], ['Algeria', '#b5834f']]) s.execute((w: any) => B.commands.setEntityColor(w, id(n!), c));
      for (const [name, year, month, from, to] of wars) {
        const eventId = s.execute((w: any) => B.commands.createEvent(w, { name, start: B.gregorian.fromCivil({ year, month, day: 1 }), end: null }));
        // (Shifts are generated for land drawn or filled, not for a country annexed whole.)
        if (byLand) { const st = s.engine.partitionState(s.spaceId, s.layerId, s.time), leaves = [...st].filter(([, v]: any) => v.value === id(from)).map(([f]: any) => f); s.execute((w: any, e: any) => B.commands.assignFaces(w, e, { spaceId: s.spaceId, layerId: s.layerId, leaves, value: id(to), mode: { kind: 'new', eventId }, transition: null })); }
        else s.execute((w: any, e: any) => B.commands.annex(w, e, { spaceId: s.spaceId, layerId: s.layerId, eventId, from: id(from), to: id(to), transition: null }));
      }
      s.set({ selection: null, multi: null });
      s.setCamera({ ...s.camera, lon: 3, lat: 42.5, zoom: Math.log2(360 / 52), rotation: 0, projection: 'equirectangular' });
      s.setTime(B.gregorian.fromCivil({ year: 1900, month: 1, day: 1 }));
    }, { wars: story === 'shifts' ? SHIFTS : WARS, byLand: story === 'shifts' } as any);
    if (story === 'shifts') {
      await page.evaluate((near) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, ...near }); s.set({ selection: { kind: 'event', id: s.world.all('event').find((e: any) => e.name === 'The long front').id } }); }, NEAR.shifts);
      await page.getByTestId('event-panel').waitFor();
      await page.getByTestId('change-row').click();
      await page.getByTestId('group-head-change:shifts').click();
      await page.getByTestId('border-shifts-dialog-inline').waitFor();
      await page.getByTestId('shifts-every').fill('1');
      await page.getByTestId('shifts-generate').click();
      await page.getByTestId('shifts-made').waitFor();
      console.log((await page.getByTestId('shifts-made').textContent())?.trim());
      await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    }
    await page.waitForTimeout(500);
  };

  if (part === 'frames') {
    const dir = arg('frames')!;
    await h.step('Real countries, and five wars after one another', begin);
    await h.step('The film, by "+ Whole history", as this build draws it', async () => {
      await page.locator('[data-testid^=studio-present]').first().click();
      const before = await page.evaluate(() => (window as any).__mapmaker.store.world.all('sequence').map((q: any) => q.id) as string[]);
      await page.getByTestId('new-shot-history').click();
      const film = await (await page.waitForFunction((was) => { const s = (window as any).__mapmaker.store, q = s.shotId && s.world.get('sequence', s.shotId); return q && !was.includes(q.id) ? q.id : null; }, before)).jsonValue() as string;
      const got = await page.evaluate(async ({ id, rate, span, near }) => {
        const m = (window as any).__mapmaker, s = m.store, B = m.bench, kept = JSON.parse(s.world.get('sequence', id).settings), now = B.borderMoves?.filmNow ? B.borderMoves.filmNow(s.world, s.engine, kept) : kept, W = 960, H = Math.round((W * now.height) / now.width);
        // (The camera closer in than the button puts it: France reaches to South America.)
        const st = { ...now, width: W, height: H, camera: now.camera.map((k: any) => ({ ...k, camera: { ...k.camera, ...near } })), overlays: now.overlays.map((o: any) => (o.kind === 'date' ? { ...o, size: 56 } : o)) };
        const cv = new OffscreenCanvas(W, H), cx = cv.getContext('2d') as OffscreenCanvasRenderingContext2D, r = new B.MapRenderer(), all = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') };
        r.quality = { ...B.EXPORT_QUALITY };
        const pngs: string[] = [], times: number[] = [];
        let ms = 0;
        for (let f = Math.round(span[0]! * now.fps); f < Math.min(now.frames, span[1]! * now.fps); f += Math.max(1, Math.round(now.fps / rate))) {
          cx.clearRect(0, 0, W, H);
          const t0 = performance.now();
          B.renderFrame(cx, r, s.world, s.engine, st, f, all, W, H, s.basemap);
          ms += performance.now() - t0;
          const bytes = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
          pngs.push(btoa(bin)); times.push(f / now.fps);
        }
        return { pngs, times, seconds: now.frames / now.fps, ms: ms / pngs.length };
      }, { id: film, rate: Number(arg('rate') ?? 6), span: (arg('span') ?? '0,99').split(',').map(Number), near: NEAR[story] });
      rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
      got.pngs.forEach((p, i) => writeFileSync(join(dir, `${String(i).padStart(3, '0')}.png`), Buffer.from(p, 'base64')));
      writeFileSync(join(dir, 'times.json'), JSON.stringify(got.times));
      console.log(`${got.pngs.length} pictures of a film of ${got.seconds.toFixed(1)} s; ${got.ms.toFixed(1)} ms each`);
    });
  }
  if (part === 'play') {
    const dir = arg('play')!;
    await h.step('Real countries, and five wars after one another', begin);
    await h.step('History played with its own button', async () => {
      await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.set({ historyPlay: { ...s.historyPlay, yearsPerSecond: 0.25 }, speedChosen: true }); s.setTime(m.bench.gregorian.fromCivil({ year: 1900, month: 5, day: 1 })); });
      await page.waitForTimeout(400);
      await page.getByTestId('history-play').click();
      const got = await page.evaluate(() => new Promise<Array<{ png: string; t: number }>>((done) => {
        const m = (window as any).__mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, out: Array<{ cv: HTMLCanvasElement; t: number }> = [], t0 = performance.now();
        let last = -1;
        const look = () => {
          const t = (performance.now() - t0) / 1000, k = Math.floor(t * 6);
          if (k !== last) { last = k; const o = document.createElement('canvas'); o.width = 960; o.height = Math.round((960 * c.height) / c.width); o.getContext('2d')!.drawImage(c, 0, 0, o.width, o.height); out.push({ cv: o, t }); }
          if (t < 10 && s.historyPlay.on) requestAnimationFrame(look); else done(out.map((q) => ({ png: q.cv.toDataURL('image/png').split(',')[1]!, t: q.t })));
        };
        requestAnimationFrame(look);
      }));
      if (await page.evaluate(() => (window as any).__mapmaker.store.historyPlay.on)) await page.getByTestId('history-play').click();
      rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
      got.forEach((p, i) => writeFileSync(join(dir, `${String(i).padStart(3, '0')}.png`), Buffer.from(p.png, 'base64')));
      writeFileSync(join(dir, 'times.json'), JSON.stringify(got.map((g) => g.t)));
      console.log(`${got.length} pictures of ${got[got.length - 1]!.t.toFixed(1)} s of Play`);
    });
  }
  if (part === 'sheets') await h.step('Before beside now', async () => {
    const [was, now, file = 'step7-names.png'] = arg('sheets')!.split(','), at = (arg('at') ?? '3,4,5,6,7,8,9,10').split(',').map(Number), cols = Number(arg('cols') ?? 4), W = Number(arg('w') ?? 470);
    const read = (d: string, t: number) => { const times = JSON.parse(readFileSync(join(d, 'times.json'), 'utf8')) as number[], i = times.reduce((b, v, k) => (Math.abs(v - t) < Math.abs(times[b]! - t) ? k : b), 0); return { png: readFileSync(join(d, `${String(i).padStart(3, '0')}.png`)).toString('base64'), t: times[i]! }; };
    const cells = [...at.map((t) => ({ ...read(was!, t), head: 'Before' })), ...at.map((t) => ({ ...read(now!, t), head: 'Now' }))];
    const b64 = await page.evaluate(async ({ cs, cols: nc, w }) => {
      const imgs = await Promise.all(cs.map(async (c: any) => { const i = new Image(); i.src = `data:image/png;base64,${c.png}`; await i.decode(); return i; })), H = Math.round((w * imgs[0]!.height) / imgs[0]!.width), rows = Math.ceil(cs.length / nc), c = document.createElement('canvas');
      c.width = nc * (w + 6) + 6; c.height = rows * (H + 24) + 4;
      const o = c.getContext('2d')!; o.fillStyle = '#fff'; o.fillRect(0, 0, c.width, c.height); o.imageSmoothingQuality = 'high'; o.font = 'bold 13px sans-serif'; o.textBaseline = 'middle';
      cs.forEach((q: any, i: number) => { const x = 6 + (i % nc) * (w + 6), y = Math.floor(i / nc) * (H + 24); o.fillStyle = '#111'; o.fillText(`${q.head}, ${q.t.toFixed(1)} s`, x, y + 12); o.drawImage(imgs[i]!, x, y + 22, w, H); });
      return c.toDataURL('image/png').split(',')[1]!;
    }, { cs: cells, cols, w: W });
    writeFileSync(join(h.out, file), Buffer.from(b64, 'base64'));
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
