// What land on its way wears (found by the parent session in its check after step 7b, for step 8). Germany takes Poland,
// Denmark, then the west, France a little longer; the film of "+ Whole history", picture by picture. With plain colours every
// picture is a little further than the one before. With flags, pictures, gradients, textures, patterns or stripes the land
// behind the front keeps its old look (or the new owner's bare colour) until the move is over, then it all snaps at once.
//   node --disable-warning=ExperimentalWarning docs/research/borders/looks-on-the-way.e2e.ts --wear=flags     (after a build)
//   --wear=   plain, flags, half (see-through), hatch, cross, dots (the layer's stripes), or an effect as the Looks panel
//             first gives it, on the whole layer: gradient, texture, pattern, inner-glow, bevel, shadow, extrude…
//   --only=Germany   that country alone wears it, the others are plain;  --but=Germany  all but that one
//   --look=parchment (the film's look), --proj=globe, --view=lon,lat,degrees, --frames=40-100, --port=4570 (side by side)
//   --islands countries of many islands (Canada, Norway, Indonesia, the Philippines, Greece, Chile, Japan, Russia, the United
//             Kingdom) each take a neighbour on one day, the whole world in view: the most there is to work out for pictures
//   --film    also every picture by itself (frame-000.png …, 900 by 590), for a moving picture
//   --cost    what a picture of it costs at 1,916 by 1,118 instead (alone on the computer): as a film is made, and with the
//             pictures kept from one to the next, as Play draws them
// To e2e/output/looks-on-the-way-<wear>/worn.png, a sheet of 30 pictures. It asserts nothing; it prints how many points of
// 252,960 change from one picture to the next (24 a second), the most of them, and the worst jump: a picture's change beside
// the change of the pictures round it (plain colours: under 2).
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from '../../../e2e/harness.ts';
import { EFFECT_KINDS, firstEffect } from '../../../src/render-engine/country-look.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const arg = (name: string, other: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? other;
const wear = arg('wear', 'flags'), look = arg('look', ''), proj = arg('proj', 'equirectangular');
const view = arg('view', process.argv.includes('--islands') ? '10,10,340' : '8,50,50').split(',').map(Number), [first, last] = arg('frames', process.argv.includes('--islands') ? '118-178' : '40-100').split('-').map(Number);
const islands = process.argv.includes('--islands');
const TAKES: Array<[by: string, from: string]> = [['Canada', 'United States of America'], ['Norway', 'Sweden'], ['Indonesia', 'Malaysia'], ['Philippines', 'Papua New Guinea'], ['Greece', 'Turkey'], ['Chile', 'Argentina'], ['Japan', 'South Korea'], ['Russia', 'Finland'], ['United Kingdom', 'Ireland']];
const FLAG: Record<string, string> = islands ? { Canada: 'ca', 'United States of America': 'us', Norway: 'no', Sweden: 'se', Indonesia: 'id', Malaysia: 'my', Philippines: 'ph', 'Papua New Guinea': 'pg', Greece: 'gr', Turkey: 'tr', Chile: 'cl', Argentina: 'ar', Japan: 'jp', 'South Korea': 'kr', Russia: 'ru', Finland: 'fi', 'United Kingdom': 'gb', Ireland: 'ie' } : { Spain: 'es', Portugal: 'pt', France: 'fr', Italy: 'it', Switzerland: 'ch', Belgium: 'be', Netherlands: 'nl', Luxembourg: 'lu', Germany: 'de', Austria: 'at', Denmark: 'dk', Poland: 'pl' };
const COUNTRIES = Object.keys(FLAG);
const EFFECT: unknown = (EFFECT_KINDS as string[]).includes(wear) ? { elevation: 0, opacity: 1, blend: 'normal', effects: [firstEffect(wear as (typeof EFFECT_KINDS)[number], 'layer', '#5b7fb8')] }
  : wear === 'half' ? { elevation: 0, opacity: 0.45, blend: 'normal', effects: [] } : null;
if (!EFFECT && !['plain', 'flags', 'hatch', 'cross', 'dots'].includes(wear)) throw new Error(`--wear= plain, flags, half, hatch, cross, dots, ${EFFECT_KINDS.join(', ')}`);
const cost = process.argv.includes('--cost'), single = process.argv.includes('--film'), one = arg('only', ''), but = arg('but', '');
const wears = (n: string) => (!one || n === one) && (!but || n !== but);
const h = new Harness(`looks-on-the-way-${[wear, islands ? 'islands' : '', one && `only-${one}`, but && `but-${but}`, look, proj === 'equirectangular' ? '' : proj].filter(Boolean).join('-')}`, Number(arg('port', '4570')));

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
    await page.getByTestId('project-name').fill(`Worn: ${wear}`);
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
    await page.evaluate(({ flags, effect, whole, wear, view, takes, who }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, D = (year: number, month: number, day: number) => B.gregorian.fromCivil({ year, month, day });
      const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id, sp = { spaceId: s.spaceId, layerId: s.layerId };
      if (!takes) for (const [n, c] of [['Spain', '#c9a13b'], ['France', '#5b7fb8'], ['Germany', '#4f5f73'], ['Italy', '#6f9b5c'], ['Poland', '#b5483b'], ['Portugal', '#a4504a']]) s.execute((w: any) => B.commands.setEntityColor(w, id(n), c));
      if (wear === 'flags') for (const [n, c] of Object.entries(flags)) if (who.includes(n)) s.execute((w: any) => B.commands.setEntityStyle(w, id(n), { fill: { kind: 'image', asset: `data/flags/${c}.svg`, fit: 'fill' } }));
      if (effect && whole) s.execute((w: any) => B.commands.setLayerEffects(w, s.layerId, effect));
      else if (effect) for (const n of who) s.execute((w: any) => B.commands.setCountryLook(w, id(n), effect));
      if (['hatch', 'cross', 'dots'].includes(wear)) s.execute((w: any) => B.commands.setLayerFill(w, s.layerId, wear));
      const falls = (name: string, date: number[], who: string[]) => {
        const e = s.execute((w: any) => B.commands.createEvent(w, { name, start: D(date[0], date[1], date[2]), end: null }));
        for (const f of who) s.execute((w: any, en: any) => B.commands.annex(w, en, { ...sp, eventId: e, from: id(f), to: id('Germany'), transition: f === 'France' ? { style: 'border', easing: 'smooth', inTurn: true, later: { n: 43, unit: 'day' } } : null }));
      };
      if (takes) {
        const e = s.execute((w: any) => B.commands.createEvent(w, { name: 'All on one day', start: D(1940, 1, 1), end: null }));
        for (const [by, from] of takes) s.execute((w: any, en: any) => B.commands.annex(w, en, { ...sp, eventId: e, from: id(from), to: id(by), transition: null }));
        s.set({ selection: null, multi: null });
        return;
      }
      falls('Poland falls', [1939, 9, 1], ['Poland']);
      falls('Denmark falls', [1940, 4, 9], ['Denmark']);
      falls('The west falls', [1940, 5, 10], ['Netherlands', 'Belgium', 'Luxembourg', 'France']);
      falls('The end', [1945, 5, 5], ['Portugal']);
      s.set({ selection: null, multi: null });
      s.setCamera({ lon: view[0], lat: view[1], zoom: Math.log2(360 / view[2]), rotation: 0, projection: 'equirectangular' });
    }, { flags: FLAG, effect: EFFECT, whole: !one && !but, wear, view, takes: islands ? TAKES : null, who: COUNTRIES.filter(wears) });
    await page.waitForTimeout(700);
  });
  await h.step('The film of the whole history', async () => {
    await page.getByTestId('studio-present').click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: '+ Whole history' }).first().click();
    await page.waitForTimeout(1500);
  });
  if (cost) await h.step(`What a picture costs, worn: ${wear}`, async () => {
    const got = await page.evaluate(async ({ view, look, proj, first, last }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, st = JSON.parse(s.world.get('sequence', s.shotId).settings);
      const W = 1916, H = 1118, def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') }, cam = { lon: view[0], lat: view[1], zoom: Math.log2(360 / view[2]), rotation: 0, projection: proj };
      const f = { ...st, ...(look ? { look: { id: look } } : {}), width: W, height: H, camera: st.camera.map((k: any) => ({ ...k, camera: { ...k.camera, ...cam } })) }, out: Record<string, number[]> = {};
      for (const kept of [false, true]) {
        const r = new B.MapRenderer(), c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D, ms: number[] = [];
        if (!kept) { r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off'; }
        for (const n of [0, Math.round(st.frames / 2), st.frames - 1]) B.renderFrame(x, r, s.world, s.engine, f, n, def, W, H, s.basemap);
        await new Promise((ok) => setTimeout(ok, 2000));
        for (let n = first; n <= Math.min(st.frames - 1, last); n++) { const at = performance.now(); B.renderFrame(x, r, s.world, s.engine, f, n, def, W, H, s.basemap); x.getImageData(0, 0, 1, 1); ms.push(performance.now() - at); }
        out[kept ? 'kept' : 'film'] = ms;
      }
      return out;
    }, { view, look, proj, first, last });
    for (const [how, ms] of Object.entries(got)) { const by = [...ms].sort((a, b) => a - b), at = (q: number) => by[Math.min(by.length - 1, Math.floor(by.length * q))].toFixed(0); console.log(`\n  ${wear}, ${how === 'film' ? 'as a film is made' : 'with pictures kept'}: ${ms.length} pictures, the middle one ${at(0.5)} ms, one in ten over ${at(0.9)}, the dearest ${at(1)} (picture ${first + ms.indexOf(by[by.length - 1])}); all ${(ms.reduce((a, b) => a + b, 0) / 1000).toFixed(1)} s`); }
  });
  else await h.step(`Picture by picture, worn: ${wear}`, async () => {
    if (single) {
      const all = await page.evaluate(async ({ view, look, proj, first, last }) => {
        const m = (window as any).__mapmaker, s = m.store, B = m.bench, st = JSON.parse(s.world.get('sequence', s.shotId).settings), W = 900, H = 590, r = new B.MapRenderer(), out: string[] = [];
        const def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') }, cam = { lon: view[0], lat: view[1], zoom: Math.log2(360 / view[2]), rotation: 0, projection: proj };
        const f = { ...st, ...(look ? { look: { id: look } } : {}), width: W, height: H, camera: st.camera.map((k: any) => ({ ...k, camera: { ...k.camera, ...cam } })) };
        r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
        const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
        for (const n of [0, Math.round(st.frames / 2), st.frames - 1]) B.renderFrame(x, r, s.world, s.engine, f, n, def, W, H, s.basemap);
        await new Promise((ok) => setTimeout(ok, 2500));
        for (let n = first; n <= Math.min(st.frames - 1, last); n++) { B.renderFrame(x, r, s.world, s.engine, f, n, def, W, H, s.basemap); const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; for (let k = 0; k < b.length; k += 8192) t += String.fromCharCode(...b.subarray(k, k + 8192)); out.push(btoa(t)); }
        return out;
      }, { view, look, proj, first, last });
      all.forEach((png, i) => writeFileSync(join(h.out, `frame-${String(i).padStart(3, '0')}.png`), Buffer.from(png, 'base64')));
    }
    const film = await page.evaluate(async ({ view, look, proj, first, last }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, st = JSON.parse(s.world.get('sequence', s.shotId).settings);
      const W = 620, H = 408, def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') }, cam = { lon: view[0], lat: view[1], zoom: Math.log2(360 / view[2]), rotation: 0, projection: proj };
      const f = { ...st, ...(look ? { look: { id: look } } : {}), width: W, height: H, camera: st.camera.map((k: any) => ({ ...k, camera: { ...k.camera, ...cam } })) }, r = new B.MapRenderer();
      r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
      const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D, out: Array<{ png: string; says: string }> = [], change: Array<[number, number]> = [];
      // (Pictures and flags are loaded when first asked for: asked once, then a moment.)
      for (const n of [0, Math.round(st.frames / 2), st.frames - 1]) B.renderFrame(x, r, s.world, s.engine, f, n, def, W, H, s.basemap);
      await new Promise((ok) => setTimeout(ok, 2500));
      let before: Uint8ClampedArray | null = null;
      const to = Math.min(st.frames - 1, last), step = Math.max(1, Math.round((to - first) / 29));
      for (let n = first; n <= to; n++) {
        B.renderFrame(x, r, s.world, s.engine, f, n, def, W, H, s.basemap);
        const d = x.getImageData(0, 0, W, H).data;
        if (before) { let k = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - before[i]) + Math.abs(d[i + 1] - before[i + 1]) + Math.abs(d[i + 2] - before[i + 2]) > 60) k++; change.push([n, k]); }
        before = d;
        if ((n - first) % step === 0 && out.length < 30) { const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; for (let k = 0; k < b.length; k += 8192) t += String.fromCharCode(...b.subarray(k, k + 8192)); out.push({ png: btoa(t), says: `${(n / st.fps).toFixed(2)} s` }); }
      }
      return { out, change, fps: st.fps };
    }, { view, look, proj, first, last });
    const ch = film.change.map(([, k]) => k), round = (i: number) => { const near = [i - 2, i - 1, i + 1, i + 2].filter((q) => q >= 0 && q < ch.length).map((q) => ch[q]); return near.reduce((a, q) => a + q, 0) / near.length; };
    const worst = ch.map((k, i) => [k / Math.max(500, round(i)), i]).sort((p, q) => q[0] - p[0])[0];
    console.log(`\n  ${wear}: points changed from one picture to the next, the most: ${[...film.change].sort((p, q) => q[1] - p[1]).slice(0, 6).map(([n, k]) => `${(n / film.fps).toFixed(2)} s ${k}`).join(', ')}; the worst jump ${worst[0].toFixed(1)} times what goes on round it (${(film.change[worst[1]][0] / film.fps).toFixed(2)} s)`);
    await sheet(film.out, 'worn');
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
