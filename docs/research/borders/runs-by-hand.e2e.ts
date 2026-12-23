// A run of steps drawn by hand, a month apart, their land wide at one end and narrow at the other by turns: does the
// front flow through them? (For step 7b; what step7-3-generated-shifts.png measures for generated steps.)
//   node --disable-warning=ExperimentalWarning docs/research/borders/runs-by-hand.e2e.ts      (after a build, ten seconds)
// It prints the land taken in each eighth of a second of a film made with the real "+ Whole history" (points of a picture
// of 640 x 420), and writes a picture every half second to e2e/output/runs-by-hand/. (`--every=2`: of every second frame,
// for a moving picture: `step7b-runs-by-hand.gif` has two builds side by side.)
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from '../../../e2e/harness.ts';
process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const h = new Harness('runs-by-hand', 4511);
try {
  await h.open();
  const { page } = h;
  await h.step('The project', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Runs by hand');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, START = { day: -Infinity, ms: 0 };
      const D = (year: number, month = 1, day = 1) => B.gregorian.fromCivil({ year, month, day });
      const N = 7, W0 = -11, E0 = 5, x0 = -3.4;
      const level = (k: number) => 42.0 - (k * 4.6) / (N - 1);
      const y = (k: number, x: number) => level(k) + (k > 0 && k < N - 1 ? (k % 2 ? 0.045 : -0.045) * (x - x0) : 0) + 0.12 * Math.sin(x * 2.1 + 1.3 * k) + 0.05 * Math.sin(x * 6.7 + 2.1 * k);
      const line = (k: number): number[][] => { const out: number[][] = []; for (let i = W0 * 10; i <= E0 * 10; i++) out.push([i / 10, k < 0 ? 44.4 : k >= N ? 35.8 : Math.round(y(k, i / 10) * 1e4) / 1e4]); return out; };
      const north = [[-11, 44.4], [-1.82, 44.4], [-1.79, 43.36], [-1.3, 43.05], [-0.7, 42.88], [0, 42.72], [0.7, 42.8], [1.5, 42.6], [2, 42.42], [2.6, 42.4], [3.2, 42.43], [5, 42.4]];
      const band = (a: number, b: number) => [...line(b), ...(a < 0 ? [...north].reverse() : line(a).reverse())].map(([x, q]) => B.lonLatToVec(x, q));
      const country = (name: string, color: string) => s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name, color }));
      const A = country('Aldoria', '#3f74bd'), C = country('Carvenna', '#c0893f');
      const paint = (ring: unknown, value: string, mode: unknown) => s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring, value, snap: 1e-7, mode }));
      paint(band(-1, 0), A, { kind: 'correct', t: START }); paint(band(0, N), C, { kind: 'correct', t: START });
      for (let k = 1; k < N; k++) { const e = s.execute((w: any) => B.commands.createEvent(w, { name: `Step ${k}`, start: D(1160, k, 1), end: null })); paint(band(k - 1, k), A, { kind: 'new', eventId: e }); }
      s.set({ selection: null, multi: null });
      s.setCamera({ ...s.camera, lon: -3.4, lat: 39.9, zoom: Math.log2(360 / 25), rotation: 0, projection: 'equirectangular' });
      s.setTime(D(1159, 12, 1));
    });
    await page.waitForTimeout(500);
  });
  await page.getByTestId('studio-present').click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '+ Whole history' }).first().click();
  await page.waitForTimeout(500);
  await h.step('Every third picture of its film: land taken from one to the next', async () => {
    const every = Number(process.argv.find((a) => a.startsWith('--every='))?.slice(8) ?? 12);
    const got = await page.evaluate(async (every) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const st = JSON.parse(s.world.get('sequence', s.shotId).settings);
      const W = 640, H = 420, def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') };
      const cam = { lon: -3.4, lat: 39.9, zoom: Math.log2(360 / 18), rotation: 0, projection: 'equirectangular' };
      const film = { ...st, width: W, height: H, camera: st.camera.map((k: any) => ({ ...k, camera: { ...k.camera, ...cam } })) };
      const r = new B.MapRenderer(); r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
      const c = new OffscreenCanvas(W, H), ctx = c.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
      const taken: number[] = [], pics: string[] = [], N = st.frames as number;
      let last: Uint8Array | null = null;
      for (let f = 0; f < N; f++) {
        if (f % 3 && f % every) continue;
        B.renderFrame(ctx, r, s.world, s.engine, film, f, def, W, H, s.basemap);
        if (f % 3 === 0) {
          const d = ctx.getImageData(0, 0, W, H).data, blue = new Uint8Array(W * H);
          for (let i = 0; i < blue.length; i++) { const a = d[4 * i], b = d[4 * i + 2]; blue[i] = b > a + 40 ? 1 : a > b + 40 ? 2 : 0; }
          let n = 0; if (last) for (let i = 0; i < blue.length; i++) if (last[i] === 2 && blue[i] === 1) n++;
          taken.push(n); last = blue;
        }
        if (f % every === 0) { const x = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let bin = ''; for (let i = 0; i < x.length; i += 8192) bin += String.fromCharCode(...x.subarray(i, i + 8192)); pics.push(btoa(bin)); }
      }
      return { taken, pics, N };
    }, every);
    got.pics.forEach((p, i) => writeFileSync(join(h.out, `p${String(i * every).padStart(4, '0')}.png`), Buffer.from(p, 'base64')));
    const t = got.taken, a = t.findIndex((n) => n > 30), b = t.length - 1 - [...t].reverse().findIndex((n) => n > 30), on = t.slice(a + 1, b);
    console.log(`\n  ${got.N} pictures; under way from ${(a / 8).toFixed(1)} to ${(b / 8).toFixed(1)} s; land taken in each eighth of a second: least ${Math.min(...on)}, most ${Math.max(...on)}\n  ${t.join(' ')}`);
  });
  await h.finish();
} catch (e) { await h.finish(e); }
