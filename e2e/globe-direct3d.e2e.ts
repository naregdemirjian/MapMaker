// The Globe view (D396; once a studio) in the desktop app on Windows, drawn through Direct3D as on a user's computer (D394). The test
// machines have no graphics card and draw WebGL in software through Vulkan, where shaders are prepared in a moment;
// through Direct3D each is compiled by Windows' own compiler, which unrolls loops and can take minutes. This opens the
// globe through Direct3D (on Windows' software adapter where there is no card) and times how long it takes to be ready.
//
//   node scripts/build.mjs && node --disable-warning=ExperimentalWarning e2e/globe-direct3d.e2e.ts
import { _electron as electron } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'e2e', 'output', 'globe-direct3d');
const PROJECTS = join(ROOT, '.tmp', 'globe-direct3d-projects');
/** The longest the globe may take to be ready, in seconds. */
const LIMIT = Number(process.env.GLOBE_READY_LIMIT ?? 90);

if (process.platform !== 'win32' && !process.env.GLOBE_ANGLE) {
  console.log('Direct3D is Windows\' own: nothing to check here.');
  process.exit(0);
}
rmSync(PROJECTS, { recursive: true, force: true });
rmSync(OUT, { recursive: true, force: true });
mkdirSync(PROJECTS, { recursive: true });
mkdirSync(OUT, { recursive: true });

const electronPath = createRequire(import.meta.url)('electron') as unknown as string;
const angle = process.env.GLOBE_ANGLE ?? 'd3d11';
const app = await electron.launch({
  executablePath: electronPath,
  args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), `--use-angle=${angle}`, '--ignore-gpu-blocklist', ROOT],
  env: { ...process.env, MAPMAKER_PROJECTS: PROJECTS, MAPMAKER_PORT: '4385' },
});
const page = await app.firstWindow();
const t0 = Date.now();
const log = (...a: unknown[]) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)} s]`, ...a);
const errors: string[] = [];
page.on('pageerror', (e) => { errors.push(e.message); log('page error:', e.message); });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || m.text().startsWith('[globe]')) log(`console (${m.type()}):`, m.text().slice(0, 400)); });
let ok = false;
try {
  await page.waitForFunction(() => !!(window as any).__mapmaker);
  log('drawn by:', await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); if (!c) return 'no WebGL2'; const e = c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; }));
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill('Globe Direct3D');
  await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-earth').check();
  await page.getByTestId('new-map-create').click();
  await page.getByTestId('map-canvas').waitFor();
  // (Said in the log: every time a card lets go of a drawing, which the globe answers by starting again.)
  await page.evaluate(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    let lost = 0;
    (window as any).__lost = () => lost;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
      const c = (get as any).apply(this, a);
      if (c && String(a[0]).startsWith('webgl') && !(this as any).__watched) {
        (this as any).__watched = true;
        this.addEventListener('webglcontextlost', () => { lost++; console.log(`[globe] a WebGL drawing was lost (${this.width} x ${this.height}, ${this.className || 'no class'})`); });
      }
      return c;
    } as any;
  });
  // (D396) The globe is a view of the map open, chosen with the View button.
  await page.getByTestId('view-button').click();
  await page.getByTestId('view-globe').click();
  const opened = Date.now();
  log('the Globe view opened');
  let last = '';
  const state = () => page.evaluate(() => {
    const p = document.querySelector('[data-testid=globe-panel]') as HTMLElement | null;
    const r = (window as any).__globe?.renderer;
    // (Which of its programs the card has prepared, where it can say.)
    const progs = r?.progs && r.parallel ? Object.entries(r.progs).filter(([, P]: any) => r.gl.getProgramParameter(P.p, r.parallel.COMPLETION_STATUS_KHR)).map(([n]) => n).join(' ') : r?.progs ? '(cannot say)' : '';
    return { lost: (window as any).__lost?.() ?? 0, ready: p?.dataset.ready ?? '', step: (document.querySelector('.globe-loading div')?.textContent ?? ''), error: document.querySelector('[data-testid=globe-error]')?.textContent ?? '', prepared: progs };
  });
  const until = Date.now() + Number(process.env.GLOBE_WAIT ?? 900) * 1000;
  while (Date.now() < until) {
    // (The page may not answer while the card compiles: each question waits as long as it must.)
    const s = await Promise.race([state(), new Promise<null>((r) => setTimeout(() => r(null), 20000))]);
    const k = s ? JSON.stringify(s) : 'the page does not answer';
    if (k !== last) { log(k); last = k; }
    if (s && (s.ready === 'yes' || s.error)) { ok = s.ready === 'yes'; break; }
    await new Promise((r) => setTimeout(r, 500));
  }
  const took = (Date.now() - opened) / 1000;
  log(ok ? `ready after ${took.toFixed(1)} s` : `not ready after ${took.toFixed(1)} s`);
  await Promise.race([page.screenshot({ path: join(OUT, 'globe.png') }), new Promise((r) => setTimeout(r, 30000))]).catch(() => undefined);
  if (ok && took > LIMIT) { ok = false; log(`too slow: the limit is ${LIMIT} s`); }
  if (ok) {
    // The Earth is in the picture: once the sharp frame is drawn, a good share of the globe's box is lit, and part of it blue.
    await page.waitForFunction(() => (document.querySelector('[data-testid=globe-panel]') as HTMLElement | null)?.dataset.kind === 'sharp', undefined, { timeout: 300000, polling: 500 });
    await new Promise((r) => setTimeout(r, 1000));
    const shot = (await page.getByTestId('globe-canvas').screenshot({ path: join(OUT, 'globe-canvas.png') })).toString('base64');
    // (Counted in the page, which reads any PNG.)
    const { lit, blue, n } = await page.evaluate(async (b64) => {
      const img = new Image();
      await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = `data:image/png;base64,${b64}`; });
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d')!; ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let lit = 0, blue = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i] + d[i + 1] + d[i + 2] > 90) lit++; if (d[i + 2] > 60 && d[i + 2] > d[i] * 1.3) blue++; }
      return { lit, blue, n: c.width * c.height };
    }, shot);
    log(`the picture: ${((100 * lit) / n).toFixed(1)}% lit, ${((100 * blue) / n).toFixed(1)}% blue`);
    if (lit / n < 0.1 || blue / n < 0.02) { ok = false; log('the Earth is not in the picture'); }
  }
} catch (e) {
  ok = false;
  log('failed:', (e as Error).message.slice(0, 600));
} finally {
  await Promise.race([app.close(), new Promise((r) => setTimeout(r, 15000))]).catch(() => undefined);
}
console.log(ok && !errors.length ? 'The globe is ready through Direct3D.' : 'FAILED');
process.exit(ok && !errors.length ? 0 : 1);
