// (D3034) The map's galaxy as it stands on the screen, in the app itself: at rest, and so long after the hand let go. The same galaxies and the same cameras whatever the code, so that two states of the app can be laid
// side by side: this file laid in a copy of the older one, at the same place, after a build there.
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b9/rest.ts <folder> [milkyway,1234,...: the Milky Way of a new map; one's own by its variation] [above,side,close]
// B9_ANGLE=metal (a Mac), d3d11 (Windows): drawn that way, in a window of its own; B9_DPR=2: so many pixels to a point; B9_MAP=1916x1118: how large the map is; B9_LOOK=tiny: a small galaxy (to try the tool).
import { chromium, type Page } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from '../../../../e2e/harness.ts';

const [into = 'e2e/output/b9-rest', which = 'milkyway,1234', sees = 'above,side,close'] = process.argv.slice(2), angle = process.env.B9_ANGLE ?? '', port = Number(process.env.B9_PORT ?? 4613), h = new Harness(`b9-rest-${port}`, port), t0 = Date.now();
const [W, H] = (process.env.B9_MAP ?? '1916x1118').split('x').map(Number), dpr = Number(process.env.B9_DPR ?? 1), look = process.env.B9_LOOK ?? 'on', AFTER = [60, 200, 500, 1000, 2000, 4000];
const VIEWS: Record<string, Record<string, unknown>> = { above: { lat: 50, lon: -60, zoom: 0, target: [0, 0, 0] }, side: { lat: 4, lon: -60, zoom: 0.3, target: [0, 0, 0] }, close: { lat: 50, lon: -60, zoom: 2.4, target: [14000, 9000, 0] } };
mkdirSync(into, { recursive: true }); const lines: string[] = [], say = (s: string): void => { const l = `${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s  ${s}`; lines.push(l); console.log(l); writeFileSync(join(into, 'rest.txt'), lines.join('\n')); };
const rested = async (p: Page, seconds = 900): Promise<void> => { await p.waitForFunction(() => { const m = (window as any).__mapmaker, v = m.galaxyVolume()?.drawn; return !!v && v.done && !m.look6State()?.error; }, null, { polling: 50, timeout: seconds * 1000 }); };
/** The camera turned as by a hand for so long, then left at this view; the map's canvas at these times after (ms) and once all is done, as pictures; how far each is from that last one (the mean of 255; how much of its finest detail). */
const LEFT = `window.__rest = async (to, ms, after, from) => {
  const m = __mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]'), copy = () => { const k = new OffscreenCanvas(c.width, c.height); k.getContext('2d').drawImage(c, 0, 0); return k; }, next = () => new Promise((r) => requestAnimationFrame(r));
  const t = performance.now(); for (;;) { const a = (performance.now() - t) / ms; if (a >= 1) break; s.setCamera({ ...s.camera, ...to, lon: to.lon + from * (1 - a) }); await next(); }
  s.setCamera({ ...s.camera, ...to }); const at = performance.now(), got = []; let i = 0, first = 0, done = 0;
  for (;;) { await next(); const now = performance.now() - at, v = m.galaxyVolume()?.drawn; if (!first && v?.samples > 0) first = now; while (i < after.length && now >= after[i]) got.push([after[i++], copy()]); if (v?.done) { done = now; break; } if (now > 900e3) break; }
  await new Promise((r) => setTimeout(r, 400)); await next(); const end = copy(), w = end.width, hh = end.height, px = (k) => k.getContext('2d').getImageData(0, 0, w, hh).data, e = px(end);
  const fine = (d) => { let a = 0, n = 0; for (let y = 1; y < hh - 1; y += 2) for (let x = 1; x < w - 1; x += 2) { const q = 4 * (y * w + x) + 1; a += Math.abs(4 * d[q] - d[q - 4] - d[q + 4] - d[q - 4 * w] - d[q + 4 * w]); n++; } return a / n; }, fe = fine(e), says = [], shots = [];
  const blob = async (k, type) => { const b = new Uint8Array(await (await k.convertToBlob({ type, quality: 0.95 })).arrayBuffer()); let t = ''; for (let j = 0; j < b.length; j += 32768) t += String.fromCharCode(...b.subarray(j, j + 32768)); return btoa(t); };
  for (const [ms, k] of got) { if (ms > done) continue; const d = px(k); let a = 0; for (let q = 0; q < d.length; q += 4) a += Math.abs(d[q] - e[q]) + Math.abs(d[q + 1] - e[q + 1]) + Math.abs(d[q + 2] - e[q + 2]); says.push(ms + ' ms: ' + (a / (0.75 * d.length)).toFixed(2) + ' off, fine ' + (fine(d) / fe).toFixed(2)); shots.push([String(ms), await blob(k, 'image/jpeg')]); }
  shots.push(['done', await blob(end, 'image/png')]); return { says: 'all its stars and rays after ' + first.toFixed(0) + ' ms, done after ' + done.toFixed(0) + '; ' + says.join('; '), shots, size: w + 'x' + hh };
};`;
try {
  await h.startServer(); h.browser = await chromium.launch({ channel: 'chrome', headless: !angle, args: angle ? [`--use-angle=${angle}`, '--ignore-gpu-blocklist'] : [] });
  for (const [n, of] of which.split(',').entries()) {
    const size = { width: W, height: H }; h.context = await h.browser.newContext({ viewport: size, deviceScaleFactor: dpr }); await h.context.addInitScript({ content: LEFT }); h.page = h.watch(await h.context.newPage()); const p = h.page; p.setDefaultTimeout(300_000);
    await p.goto(h.baseUrl); await p.waitForFunction(() => !!(window as any).__mapmaker); await p.evaluate((v) => (window as any).__mapmaker.setLook6(v === 'on' ? true : v), look);
    await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill(`Rest ${n}`); await p.getByTestId('project-create').click(); await p.getByTestId('map-gallery').waitFor(); await p.getByTestId('new-map-galaxies').check();
    const kind = p.getByTestId(of === 'milkyway' ? 'new-map-milkyway' : 'new-map-galaxy'); await kind.focus(); await p.keyboard.press('Space');
    if (of !== 'milkyway') { const f = p.getByTestId('new-map-galaxy-seed'); await f.fill(of); await f.press('Tab'); }
    await p.getByTestId('new-map-create').click(); await p.getByTestId('map-canvas').waitFor(); await p.waitForTimeout(1500);
    const b = (await p.getByTestId('map-canvas').boundingBox())!; await p.setViewportSize({ width: Math.round(2 * W - b.width), height: Math.round(2 * H - b.height) }); await p.waitForTimeout(500);
    const t = Date.now(); await rested(p); say(`${of}: finished ${((Date.now() - t) / 1000).toFixed(1)} s after the map opened; drawn by ${await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2')!, i = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER)); })}, ${dpr} pixels to a point; ${JSON.stringify(await p.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').map((x: any) => JSON.parse(x.settings).space?.galaxy?.design?.seeds ?? JSON.parse(x.settings).space?.galaxy?.kind)))}`);
    await p.waitForTimeout(2000); await p.screenshot({ path: join(into, `${of}-as-it-opens.png`) });
    for (const see of sees.split(',')) {
      const g = await p.evaluate(([to, after]) => (window as any).__rest(to, 1200, after, 40), [VIEWS[see], AFTER] as const) as { says: string; shots: [string, string][]; size: string };
      say(`${of}, ${see} (${g.size}): ${g.says}`); for (const [ms, data] of g.shots) writeFileSync(join(into, `${of}-${see}-${ms}.${ms === 'done' ? 'png' : 'jpg'}`), Buffer.from(data, 'base64'));
    }
    say(`${of}: ${await p.evaluate(() => { const s = (window as any).__mapmaker.look6State(); return JSON.stringify({ error: s?.error, held: s?.held, live: s?.live && { pace: s.live.pace, ratio: s.live.ratio, barred: s.live.barred } }); })}`); await h.context.close();
  }
  await h.finish();
} catch (e) { say(`failed: ${(e as Error).message}`); await h.page?.screenshot({ path: join(into, 'FAILED.png') }).catch(() => undefined); await h.finish(e); }
