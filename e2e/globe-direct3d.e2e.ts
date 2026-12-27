// The Globe view (D439; once a studio) in the desktop app on Windows, drawn through Direct3D as on a user's computer (D437). The test
// machines have no graphics card and draw WebGL in software through Vulkan, where shaders are prepared in a moment;
// through Direct3D each is compiled by Windows' own compiler, which unrolls loops and can take minutes. This opens the
// globe through Direct3D (on Windows' software adapter where there is no card) and times how long it takes to be ready.
//
//   node scripts/build.mjs && node --disable-warning=ExperimentalWarning e2e/globe-direct3d.e2e.ts
import { _electron as electron } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { WAYS, checkWeather, weatherOnCard } from './globe-weather-card.ts';
import { flightOnCard } from './globe-flight-card.ts';
import { ringsOnCard } from './globe-rings-card.ts';
import { outwardOnCard } from './globe-outward-card.ts';
import { landOnCard } from './globe-land-card.ts';
import { prepareOnCard } from './globe-prepare-card.ts';
import { firstOnCard } from './globe-first-card.ts';
import { heldOnCard } from './globe-held-card.ts';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'e2e', 'output', 'globe-direct3d');
const PROJECTS = join(ROOT, '.tmp', 'globe-direct3d-projects');
/**
 * (D1191) To look into a fault of the way out: `[globe: outward]` in the last commit's message (or GLOBE_ASKED=outward) has that part run alone, its flights
 * traced by the browser, in a quarter of the time (it never passes: only the whole check does); `[globe: rings]` the flight and the rings alone (D1209); `[globe: land]` the light on the ground alone (D1227); `[globe: prepare <commit>]` what Windows' compiler takes over each program, now and at that commit (D1228); `[globe: first <commit>]` how long the globe of a system with the real Earth takes, opened first, now and at that commit (D1230); `[globe: traced]` the whole check, those flights traced.
 */
const ASKED = process.env.GLOBE_ASKED ?? /\[globe: (\w+)(?: \w+)*\]/.exec(execSync('git log -1 --format=%B', { cwd: ROOT }).toString())?.[1] ?? null, ONLY = ASKED === 'outward' || ASKED === 'rings' || ASKED === 'land' || ASKED === 'prepare' ? ASKED : null, TRACED = !!ONLY || ASKED === 'traced';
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
// (D1230) How long a system's globe takes, opened first, now and at an earlier commit: that part opens the app by itself, again and again.
if (ASKED === 'first') {
  const from = Date.now();
  await firstOnCard(OUT, (...a: unknown[]) => console.log(`[${((Date.now() - from) / 1000).toFixed(1)} s]`, ...a), (process.env.GLOBE_WAS ?? /\[globe: first ([\w ]+)\]/.exec(execSync('git log -1 --format=%B', { cwd: ROOT }).toString())?.[1] ?? '').split(' ').filter(Boolean), process.env.GLOBE_ANGLE ?? 'd3d11');
  console.log('a part alone was asked for, and is no check'); process.exit(1);
}
// (D1254) What the window hears while a system's globe opens and its sky is made: that part, too, opens the app by itself.
if (ASKED === 'held') {
  const from = Date.now();
  await heldOnCard((...a: unknown[]) => console.log(`[${((Date.now() - from) / 1000).toFixed(1)} s]`, ...a), process.env.GLOBE_ANGLE ?? 'd3d11');
  console.log('a part alone was asked for, and is no check'); process.exit(1);
}

const electronPath = createRequire(import.meta.url)('electron') as unknown as string;
const angle = process.env.GLOBE_ANGLE ?? 'd3d11';
const app = await electron.launch({
  executablePath: electronPath,
  // (On Linux it is only tried, drawn by the processor: the browser's own guard would take a program that is minutes in the making for a hung card.)
  args: [...(process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu-watchdog'] : []), `--use-angle=${angle}`, '--ignore-gpu-blocklist', ROOT],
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
  // (Whether the flat drawing over the globe, the far maps and the names, is the card's work too or the processor's.)
  log('the browser\'s own drawing:', JSON.stringify(await app.evaluate(({ app: a }) => { const s = a.getGPUFeatureStatus() as unknown as Record<string, string>; return { '2d_canvas': s['2d_canvas'], rasterization: s.rasterization, gpu_compositing: s.gpu_compositing, webgl2: s.webgl2 }; })));
  if (ONLY) log('the card, as the browser has it:', JSON.stringify(await app.evaluate(async ({ app: a }) => { const g = (await a.getGPUInfo('complete')) as any; return { ...g.auxAttributes, gpuDevice: undefined }; })).slice(0, 1500));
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
  // (D439) The globe is a view of the map open, chosen with the View button.
  await page.getByTestId('view-button').click();
  await page.getByTestId('view-globe').click();
  const opened = Date.now();
  // (D1010) When each kind of world's drawing is asked of the card and when the card has it prepared, for the log at the
  // end (looked at four times a second: a page busy drawing answers later).
  await page.evaluate(() => {
    const T = ((window as any).__drawings = {} as Record<string, { asked: number; done: number | null }>);
    const look = () => {
      const now = performance.now() / 1000;
      // (D1061) And when the view itself first asks for a kind of world and first finds it prepared: the timer here
      // looks only between the page's own work, and a first picture drawn by the processor holds it up for seconds.
      const R = (window as any).__globe?.renderer;
      if (R && !R.__timed) {
        R.__timed = true;
        const ready = R.ready.bind(R), seen = ((window as any).__found = {} as Record<string, { asked: number; ready: number | null }>);
        R.ready = (kind?: string, wait?: boolean) => {
          const ok = ready(kind, wait) as boolean, t = performance.now() / 1000, one = (seen[String(R.asked)] ??= { asked: t, ready: null });
          if (ok && one.ready === null) one.ready = t;
          return ok;
        };
      }
      for (const P of ((window as any).__globe?.renderer?.programs?.() ?? []) as Array<{ name: string; done: boolean | null }>) {
        if (!P.name.includes('(')) continue;
        const one = (T[P.name] ??= { asked: now, done: null });
        if (P.done && one.done === null) one.done = now;
      }
      setTimeout(look, 250);
    };
    look();
  });
  log('the Globe view opened');
  let last = '';
  const state = () => page.evaluate(() => {
    const p = document.querySelector('[data-testid=globe-panel]') as HTMLElement | null;
    const r = (window as any).__globe?.renderer;
    // (Which of its programs the card has prepared, where it can say.)
    // (D1007) The scene's two are made by kind of world, each when first shown.
    const all: Array<{ name: string; done: boolean | null }> = r?.programs?.() ?? [];
    const progs = !all.length ? '' : all[0].done === null ? '(cannot say)' : all.filter((P) => P.done).map((P) => P.name).join(', ');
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
  if (ok && ONLY === 'rings') { await ringsOnCard(page, OUT, log, (why) => log(why), await flightOnCard(page, OUT, log, (why) => log(why))); throw new Error('a part alone was asked for, and is no check'); }
  if (ok && ONLY === 'outward') { await outwardOnCard(page, OUT, log, (why) => log(why), true); throw new Error('a part alone was asked for, and is no check'); }
  /**
   * A picture of the globe's canvas, counted in the page (which reads any PNG): lit, bright (near white) and blue
   * pixels. The canvas alone, without the buttons and the hint that lie over it: the runner's window is small, and once
   * the interface left the globe 410 dots of its height the hint covered the little Sun whose glare is counted (D1010).
   */
  const picture = async (name: string) => {
    const bare = await page.addStyleTag({ content: '[data-testid=globe-panel] * { visibility: hidden !important } [data-testid=globe-panel] [data-testid=globe-canvas] { visibility: visible !important }' });
    const shot = (await page.getByTestId('globe-canvas').screenshot({ path: join(OUT, `${name}.png`) })).toString('base64');
    await bare.evaluate((e) => (e as HTMLElement).remove());
    return page.evaluate(async (b64) => {
      const img = new Image();
      await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = `data:image/png;base64,${b64}`; });
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d')!; ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      // (Kept for the next one to be held against, dot by dot: D1138.)
      const W = window as any; W.__before = W.__last; W.__last = { d, w: c.width, h: c.height };
      // (pale: light and nearly without colour, as cloud is. sides: the picture's left half and its right one (D1120): its
      // bright pixels, and how red its lit ones are against how blue.)
      let lit = 0, blue = 0, bright = 0, pale = 0;
      const sides = [{ bright: 0, r: 0, b: 1 }, { bright: 0, r: 0, b: 1 }];
      for (let i = 0; i < d.length; i += 4) {
        const sum = d[i] + d[i + 1] + d[i + 2], side = sides[(i / 4) % c.width < c.width / 2 ? 0 : 1];
        if (sum > 90) { lit++; side.r += d[i]; side.b += d[i + 2]; } if (sum > 700) { bright++; side.bright++; } if (d[i + 2] > 60 && d[i + 2] > d[i] * 1.3) blue++;
        if (sum > 480 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 40) pale++;
      }
      return { lit, blue, bright, pale, n: c.width * c.height, sides: sides.map((x) => ({ bright: x.bright, red: x.r / x.b })) };
    }, shot);
  };
  /** The sharp frame drawn, and the eye's camera settled on it (D1001: its meter read back from the card). */
  const sharp = async () => {
    await new Promise((r) => setTimeout(r, 700));
    await page.waitForFunction(() => {
      const p = document.querySelector('[data-testid=globe-panel]') as HTMLElement | null, g = (window as any).__globe;
      return p?.dataset.kind === 'sharp' && (g?.settled?.() ?? true);
    }, undefined, { timeout: 300000, polling: 500 });
    await new Promise((r) => setTimeout(r, 700));
  };
  const light = () => page.evaluate(() => (window as any).__globe.light() as { S: number; camera: string; eyeStops: number; settled: boolean });
  const fail = (why: string) => { ok = false; log(why); };
  /**
   * (D1044) The globe's clock stands at one moment for every mark below. Where the Sun stands, which face of the Earth
   * is in view and what clouds lie on it go by the clock, and with them the brightest thing in the picture, which the
   * eye's camera goes by (D1023): left at the hour of the run, the eye rested at the day's setting in the morning and
   * had opened a third of a stop by half past twelve, with nothing changed in the app (D1043). The moment is the minute
   * of the light's two passing runs: the sunlit Earth in view as bright as it was then.
   */
  const MOMENT = Date.UTC(2026, 11, 24, 10, 30);
  const clock = () => page.evaluate(() => (window as any).__globe.settings.time as number);
  if (ok) {
    await page.evaluate((t) => (window as any).__globe.set({ time: t }), MOMENT);
    log('the globe\'s clock is set to', new Date(await clock()).toISOString());
  }
  if (ok) {
    // The Earth is in the picture: once the sharp frame is drawn, a good share of the globe's box is lit, and part of it blue.
    await sharp();
    const { lit, blue, n } = await picture('globe-canvas');
    log(`the picture: ${((100 * lit) / n).toFixed(1)}% lit, ${((100 * blue) / n).toFixed(1)}% blue`);
    if (lit / n < 0.1 || blue / n < 0.02) fail('the Earth is not in the picture');
  }
  if (ok && ONLY === 'prepare') { await prepareOnCard(page, OUT, log, process.env.GLOBE_WAS ?? /\[globe: prepare (\w+)\]/.exec(execSync('git log -1 --format=%B', { cwd: ROOT }).toString())?.[1] ?? null); throw new Error('a part alone was asked for, and is no check'); }
  if (ok && ONLY === 'land') { await landOnCard(page, log, (why) => log(why), sharp, picture); throw new Error('a part alone was asked for, and is no check'); }
  if (ok) {
    // (D1001) The light in true amounts, through Direct3D: the eye's camera with its meter read back from the card,
    // the star's glare, the camera of true brightness, and an invented planet with its own star drawn by rule.
    const go = (preset: string, set: Record<string, unknown> = {}) => page.evaluate(([p, s]) => { const g = (window as any).__globe; g.set(s); g.goToPreset(p, true); }, [preset, set] as const);
    // (As a photograph: the map's own looks are lit by a lamp, which no camera meters.)
    await go('photo', { mapLook: 'photo', camera: 'eye' }); await sharp();
    const l0 = await light(), got = await page.evaluate(() => (window as any).__globe.renderer.meterNow() as { peak: number; mid: number } | null), m0 = got && got.peak;
    log('the camera:', JSON.stringify(l0), '· the meter reads', JSON.stringify(got));
    if ((await clock()) !== MOMENT) fail('the globe\'s clock did not stay at the check\'s moment');
    if (l0.camera !== 'eye' || l0.eyeStops !== 0) fail('the sunlit Earth should be seen by the eye at the day\'s setting');
    if (!(m0 !== null && m0 > 0.02 && m0 < 5)) fail('the meter does not read the sunlit Earth');
    // Sunrise from low orbit, the Sun in the picture: its glare burns out more of the picture than the Sun without it.
    await go('sun', { glare: 1 }); await sharp();
    const withGlare = await picture('eye-glare');
    await go('sun', { glare: 0 }); await sharp();
    const noGlare = await picture('eye-no-glare');
    log(`the Sun's glare: ${withGlare.bright} bright pixels with it, ${noGlare.bright} without`);
    if (withGlare.bright < noGlare.bright + 300) fail('the Sun has no glare');
    // Over the night side with the sky as faint as it truly is: the eye opens (its meter reads the dark).
    await page.evaluate(async () => {
      const A = await import(new URL('globe3d.js', document.baseURI).href), g = (window as any).__globe;
      g.set({ glare: 1, trueSky: true, lights: 0, moon: false });
      // (Straight down from 400 km over the night's middle, found by trying places: nothing lit in the picture.)
      const unit = (v: number[]) => { const d = Math.hypot(v[0], v[1], v[2]); return [v[0] / d, v[1] / d, v[2] / d]; };
      let best = [2, 0, 0];
      for (let lon = -180; lon < 180; lon += 20) for (const lat of [-30, 0, 30]) {
        const f = g.frame(64, 36, A.overPlace(lon, lat, 400, 0, -90)), up = unit(f.planet.c).map((v: number) => -v), sun = unit(f.sun.c);
        const c = up[0] * sun[0] + up[1] * sun[1] + up[2] * sun[2];
        if (c < best[0]) best = [c, lon, lat];
      }
      g.goTo(A.overPlace(best[1], best[2], 400, 0, -90), true);
    });
    await sharp();
    const night = await light();
    await picture('eye-night');
    log('the night side, the sky as faint as it is:', JSON.stringify(night));
    if (!(night.eyeStops > 1)) fail('the eye did not open in the dark: its meter was not read');
    // True brightness at the setting for the Earth by day: the Earth lit, as by the eye.
    await go('photo', { camera: 'true', trueStops: 0, trueSky: false, lights: 1, moon: true }); await sharp();
    const fixed = await picture('true-day');
    log(`true brightness: ${((100 * fixed.lit) / fixed.n).toFixed(1)}% lit, ${((100 * fixed.blue) / fixed.n).toFixed(1)}% blue`);
    if (fixed.lit / fixed.n < 0.1 || fixed.blue / fixed.n < 0.02) fail('the Earth is not in the picture at true brightness');
    // Everything visible: the picture as before.
    await go('photo', { camera: 'visible' }); await sharp();
    const vis = await picture('visible-day');
    if (vis.lit / vis.n < 0.1) fail('the Earth is not in the picture with everything visible');
    // An invented planet beside a giant star (the plan's trial: 315,000 times the Earth's sunlight): the star by rule fills
    // much of the picture from low orbit; then one with a Sun of its own, small, with its glare.
    const planet = (key: string, star: Record<string, number> | undefined, au: number) => page.evaluate(([k, st, d]) => {
      const g = (window as any).__globe, W = 128, H = 64;
      const colour = new ImageData(W, H), water = new ImageData(W, H);
      for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; colour.data.set([70 + ((x * 7 + y * 3) % 90), 105, 60, 255], 4 * i); water.data.set([0, 0, 0, 255], 4 * i); }
      g.setInvented({
        key: k, colour, water, heights: { width: 32, height: 16, km: new Float32Array(32 * 16) },
        spec: { name: 'Test', R: 6371, tiltDeg: 10, dayHours: 24, yearDays: 40, au: d, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8, ...(st ? { star: st } : {}) },
      });
      g.set({ world: 'invented', camera: 'eye', glare: 1, mapLook: 'photo' });
      g.goToPreset('station', true);
    }, [key, star, au] as const);
    await planet('test-giant', { lightSun: 126.16, teffK: 12005, S: 315452, seed: 7 }, 0.02); await sharp();
    const giant = await picture('giant-star'), lg = await light();
    log(`beside a giant star: ${JSON.stringify(lg)} · ${((100 * giant.lit) / giant.n).toFixed(1)}% lit, ${((100 * giant.bright) / giant.n).toFixed(1)}% burnt out`);
    if (!(lg.S > 3e5) || giant.lit / giant.n < 0.3) fail('the giant star is not in the picture');
    // (D1006) Its face burnt out to white, its light spilt through the glow's copies carried on (their own passes).
    if (giant.bright / giant.n < 0.1) fail('the giant star\'s face is not burnt out to white');
    /**
     * (D1120) The planet with two suns: a white one, and an orange giant farther out that gives it about as much light,
     * `wide` degrees from the first in its sky. The further sun's light and shadows, the suns' faces and glares are in
     * programs of a kind of their own, given to the card when the app hands the globe a system of two stars or more;
     * until the card has them the planet is drawn with all its light from one star.
     */
    const twoSuns = (wide: number, mayGlow = false) => page.evaluate(([wide, mayGlow]) => {
      const AU = 149597870.7, a = (wide * Math.PI) / 180;
      (window as any).__globe.setSystem({
        stars: [{ id: 1, name: 'White', lightSun: 1, teffK: 7342, seed: 3 }, { id: 2, name: 'Orange', lightSun: 36, teffK: 4000, seed: 5 }],
        bodies: [], home: 0, up: [0, 0, 1], mains: [1],
        places: () => new Map([[0, [0, 0, 0]], [1, [1.4 * AU, 0, 0]], [2, [8.4 * AU * Math.cos(a), 8.4 * AU * Math.sin(a), 0]]]),
      }, mayGlow);
    }, [wide, mayGlow] as const);
    /** The eye over the place halfway between its suns' (up 90; north is up in the picture), or where the two stand `up` degrees over the level and before it, looked at from low orbit (its horizon lies under the level: 18 degrees from 320 km). */
    const between = (km: number, up: number, pitch: number, fov: number) => page.evaluate(async ([km, up, pitch, fov]) => {
      const A = await import(new URL('globe3d.js', document.baseURI).href), g = (window as any).__globe, deg = Math.PI / 180;
      const f = g.frame(640, 360), m = f.planet.frame as number[], unit = (v: number[]) => v.map((x) => x / Math.hypot(v[0], v[1], v[2]));
      const own = (p: number[]) => unit([0, 3, 6].map((r) => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2]));
      const [a, b] = [f.sun.p as number[], f.suns.lights[0].to as number[]].map(own), mid = unit(a.map((x, i) => x + b[i]));
      // (Off the two suns' own plane, so that one is not over the other.)
      const n = unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]), over = mid.map((x, i) => x * Math.sin(up * deg) + n[i] * Math.cos(up * deg));
      const lon = Math.atan2(over[1], over[0]), lat = Math.asin(over[2]);
      const east = [-Math.sin(lon), Math.cos(lon), 0], north = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)], dot = (x: number[], y: number[]) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
      g.goTo(A.overPlace(lon / deg, lat / deg, km, up === 90 ? 0 : Math.atan2(dot(mid, east), dot(mid, north)) / deg, pitch, fov), true);
    }, [km, up, pitch, fov] as const);
    /** Until the picture is drawn by a kind's own programs: how long it took, in seconds (null: it was not). */
    const drawnBy = async (kind: string) => {
      const from = Date.now();
      const came = await page.waitForFunction((k) => (window as any).__globe.renderer.drawnBy === k, kind, { timeout: 240000, polling: 200 }).then(() => true, () => false);
      return came ? (Date.now() - from) / 1000 : null;
    };
    // (D1010) The drawing of hot ground asked for before any is shown, as the app does for a planet that may glow: the
    // card prepares it while other pictures are drawn.
    await page.evaluate(() => (window as any).__globe.expectHeat());
    await planet('test-sun', undefined, 1); await sharp();
    const own = await picture('own-sun');
    log(`a planet with a Sun of its own: ${own.bright} bright pixels, ${((100 * own.lit) / own.n).toFixed(1)}% lit`);
    if (own.bright < 300 || own.lit / own.n < 0.1) fail('the planet\'s own Sun and its glare are not in the picture');
    // (D1008) Hot ground's own light: the hot kind's programs (the invented planet's with two small pictures of
    // numbers more, as half floats), and a planet whose ground glows on its night side: by what its air evens out and
    // by the heat its day stored. Lit with the glow, dark without it.
    const hotFrom = Date.now();
    await page.evaluate(async () => {
      const A = await import(new URL('globe3d.js', document.baseURI).href), g = (window as any).__globe, W = 64, H = 32, n = W * H;
      const months = Array.from({ length: 12 }, () => new Float32Array(n).fill(1900));
      g.setHeat({
        W, H, months, lambda: months.map((_: Float32Array, m: number) => ((m + 0.5) / 12) * 2 * Math.PI), thin: 0.5, locked: false, tilt: 0.17, starK: 5772,
        overheadW: 30 * 1361 * 0.88, daySeconds: 24 * 3600, inertia: 60, hold: 1,
        paint: new Float32Array(n).fill(1), shade: new Float32Array(n).fill(1), rock: [0.02, 0.01, 0.004], bare: 1, mostK: 1900, leastK: 900,
      });
      g.set({ heatGlow: 1 });
      // (Over the middle of its night: opposite the place its star stands over.)
      const f = g.frame(640, 360), m = f.planet.frame, sp = f.sun.p;
      const own = [m[0] * sp[0] + m[1] * sp[1] + m[2] * sp[2], m[3] * sp[0] + m[4] * sp[1] + m[5] * sp[2], m[6] * sp[0] + m[7] * sp[1] + m[8] * sp[2]];
      const deg = 180 / Math.PI, lon = Math.atan2(own[1], own[0]) * deg, lat = Math.asin(own[2] / Math.hypot(own[0], own[1], own[2])) * deg;
      g.goTo(A.overPlace(((lon + 360) % 360) - 180, -lat, 2.6 * 6371, 0, -90, 58), true);
    });
    await sharp();
    const hot = await picture('glow-night'), told = await page.evaluate(() => { const g = (window as any).__globe; return { shown: g.heatShown() as string, programs: (g.renderer.programs() as Array<{ name: string }>).map((P) => P.name) }; });
    log(`a planet whose ground glows, its night side: ${((100 * hot.lit) / hot.n).toFixed(1)}% lit, the glow ${told.shown}; drawn ${((Date.now() - hotFrom) / 1000).toFixed(1)} s after it was asked for; programs: ${told.programs.filter((x) => /\(/.test(x)).join(', ')}`);
    if (told.shown !== 'on' || !told.programs.includes('scene (hot)') || !told.programs.includes('air (hot)')) fail('the hot kind of world was not drawn by its own programs');
    if (hot.lit / hot.n < 0.12) fail('the planet\'s glowing ground is not in the picture');
    // (D1120) The same world between two suns: the hot kind's own programs with the further suns.
    await twoSuns(130, true);
    const hotSuns = await drawnBy('hotSuns');
    if (hotSuns === null) fail('a hot world of two suns was not drawn by its own programs');
    else {
      const from = await page.evaluate(() => (window as any).__globe.view);
      await between(2.6 * 6371, 90, -90, 58); await sharp();
      const both = await picture('two-suns-hot');
      log(`a hot world between two suns: drawn by its own programs ${hotSuns.toFixed(1)} s after they were asked for; ${((100 * both.lit) / both.n).toFixed(1)}% lit; its left half's red against blue ${both.sides[0].red.toFixed(2)}, its right half's ${both.sides[1].red.toFixed(2)}`);
      await page.evaluate((v) => (window as any).__globe.goTo(v, true), from);
    }
    await page.evaluate(() => (window as any).__globe.setSystem(null)); await sharp();
    await page.evaluate(() => (window as any).__globe.set({ heatGlow: 0 })); await sharp();
    const cold = await picture('glow-off');
    log(`the same with the glow off: ${((100 * cold.lit) / cold.n).toFixed(1)}% lit`);
    if (cold.lit > 0.4 * hot.lit) fail('with the glow off the night side is still lit');
    const drawings = await page.evaluate(() => (window as any).__drawings as Record<string, { asked: number; done: number | null }>);
    const found = await page.evaluate(() => (window as any).__found as Record<string, { asked: number; ready: number | null }>);
    log('found prepared by the view, from its first asking:', Object.entries(found ?? {}).map(([kind, one]) => `${kind} ${one.ready === null ? 'not yet' : `after ${(one.ready - one.asked).toFixed(1)} s`}`).join(', '));
    log('prepared by the card:', Object.entries(drawings).map(([name, one]) => `${name} ${one.done === null ? '(it cannot say)' : `after ${(one.done - one.asked).toFixed(1)} s`}`).join(', '));
    // (D1062) An invented planet's own weather: its picture made by the card, its clouds in the picture. The weather's
    // own programs go through Direct3D only here. (A picture 2,048 dots wide: the runner's card is the processor, and
    // the picture is made a few rows a frame of the globe. Made-up months: warm, wet at the equator and in two belts.)
    // (D1085) Told twice: its clouds without their height, and with it, whatever the app's own switch says. (D1087: from afar
    // both are drawn from the same picture, of one layer; close in those with height from a second, of two.)
    const tellWeather = (deep: boolean) => page.evaluate(async ([deep, weather]) => {
      const A = await import(new URL('globe3d.js', document.baseURI).href), g = (window as any).__globe;
      // (When its numbers are reckoned, when the card has its programs, when its picture is whole: looked at 20 times a second.)
      const T = ((window as any).__weather = { asked: performance.now() / 1000, reckoned: 0, prepared: 0, made: 0 });
      const look = () => {
        const m = g.cloudsMaking, now = performance.now() / 1000;
        if (m?.fields && !T.reckoned) T.reckoned = now;
        if (m?.job && !T.prepared) { T.prepared = now; T.reckoned ||= now; }
        if (g.cloudsShown() !== 'making') { T.made = now; return; }
        setTimeout(look, 50);
      };
      g.cloudsWidth = 2048; g.cloudsDeep = deep;
      g.set({ clouds: true, cloudShadows: true });
      g.setWeather((0, eval)(`(${weather})`)(), deep ? 'check-height' : 'check');
      look();
      // (Over the middle of its day: the place its star stands over.)
      const f = g.frame(640, 360), m = f.planet.frame, sp = f.sun.p;
      const own = [m[0] * sp[0] + m[1] * sp[1] + m[2] * sp[2], m[3] * sp[0] + m[4] * sp[1] + m[5] * sp[2], m[6] * sp[0] + m[7] * sp[1] + m[8] * sp[2]];
      g.goTo(A.overPlace((Math.atan2(own[1], own[0]) * 180) / Math.PI, (Math.asin(own[2] / Math.hypot(own[0], own[1], own[2])) * 180) / Math.PI, 2.6 * 6371, 0, -90, 58), true);
    }, [deep, checkWeather.toString()] as const).then(() => page.waitForFunction(() => (window as any).__weather.made > 0, undefined, { timeout: 600000, polling: 500 }));
    const toldWeather = () => page.evaluate(() => { const g = (window as any).__globe; return { told: g.weatherTold() as { shown: string; asked: number; drawn: number; storms: number } | null, T: (window as any).__weather as { asked: number; reckoned: number; prepared: number; made: number } }; });
    const share = (x: { n: number }, k: number) => (100 * k) / x.n;
    /** The eye straight over the middle of its day, so many km up. */
    const over = (km: number) => page.evaluate(async (km) => {
      const A = await import(new URL('globe3d.js', document.baseURI).href), g = (window as any).__globe;
      const f = g.frame(640, 360), m = f.planet.frame, sp = f.sun.p;
      const own = [m[0] * sp[0] + m[1] * sp[1] + m[2] * sp[2], m[3] * sp[0] + m[4] * sp[1] + m[5] * sp[2], m[6] * sp[0] + m[7] * sp[1] + m[8] * sp[2]];
      g.goTo(A.overPlace((Math.atan2(own[1], own[0]) * 180) / Math.PI, (Math.asin(own[2] / Math.hypot(own[0], own[1], own[2])) * 180) / Math.PI, km, 0, -90, 58), true);
    }, km);
    await tellWeather(false); await sharp();
    const cloudy = await picture('weather'), weather = await toldWeather();
    await page.evaluate(() => (window as any).__globe.set({ clouds: false })); await sharp();
    const clear = await picture('weather-off');
    const after = (T: typeof weather.T, t: number) => `${(t - T.asked).toFixed(1)} s`;
    log(`an invented planet's weather (a picture 2,048 dots wide): clouds ${weather.told?.shown}; ${weather.told?.storms} storms; of its sky ${(100 * (weather.told?.asked ?? 0)).toFixed(1)}% asked, ${(100 * (weather.told?.drawn ?? 0)).toFixed(1)}% drawn; reckoned after ${after(weather.T, weather.T.reckoned)}, its programs prepared by the card after ${after(weather.T, weather.T.prepared)}, its picture whole after ${after(weather.T, weather.T.made)}; pale as cloud ${share(cloudy, cloudy.pale).toFixed(1)}% of the picture with its clouds, ${share(clear, clear.pale).toFixed(1)}% without`);
    if (weather.told?.shown !== 'on') fail('an invented planet\'s weather was not made by the card');
    else if (Math.abs(weather.told.drawn - weather.told.asked) > 0.05) fail('the weather\'s picture does not cover as much of the sky as was asked');
    else if (cloudy.pale < clear.pale + 0.03 * cloudy.n) fail('the planet\'s clouds are not in the picture');
    // (Close in without their height, to be held against below.)
    await page.evaluate(() => (window as any).__globe.set({ clouds: true })); await over(410); await sharp();
    const flat = await picture('weather-near-flat');
    // (D1085) The same with the clouds' height: from afar as much cloud as without it, no less and no more (once every clear
    // place came out as closed cloud through Direct3D alone, and a least by itself did not see it: D1084).
    await tellWeather(true); await sharp();
    const high = await picture('weather-height'), highTold = await toldWeather();
    log(`the same with its clouds' height, from afar: clouds ${highTold.told?.shown}, its picture whole after ${after(highTold.T, highTold.T.made)}; pale as cloud ${share(high, high.pale).toFixed(1)}% of the picture`);
    if (highTold.told?.shown !== 'on') fail('the weather with its clouds\' height was not made by the card');
    else if (Math.abs(high.pale - cloudy.pale) > 0.02 * high.n) {
      fail('from afar the planet is not as pale with its clouds\' height as without it');
      // (What the card made of the weather, read back from it into the pictures kept: to be laid beside the test browser's.)
      for (const line of await weatherOnCard(page, join(OUT, 'card'), WAYS)) log('read back from the card,', line);
    }
    // (D1083) Close in, the planet's clouds have height. That part is in programs of its own (the kind's twin), given
    // to the card when the eye first comes close; the kind's own programs draw until the card has them. How long the
    // card takes over them, and that they then draw the picture. Then out again, as the steps after this expect.
    // (D1087) So is their picture made then. And there too about as much cloud as without their height: a clear sky is clear.
    {
      const deepFrom = Date.now();
      await over(410);
      const deepCame = await page.waitForFunction(() => /Deep$/.test(String((window as any).__globe.renderer.drawnBy)), undefined, { timeout: 240000, polling: 200 }).then(() => true, () => false);
      const deepAfter = (Date.now() - deepFrom) / 1000;
      await sharp();
      const near = await picture('weather-near');
      const deepBy = await page.evaluate(() => { const R = (window as any).__globe.renderer; return { by: String(R.drawnBy), programs: (R.programs() as Array<{ name: string; done: boolean | null }>).filter((P) => /Deep/.test(P.name)).map((P) => `${P.name} ${P.done === null ? '(the card cannot say)' : P.done ? 'prepared' : 'not prepared'}`) }; });
      log(`close in (410 km up), the clouds' height: drawn by the programs of the kind ${deepBy.by}, ${deepAfter.toFixed(1)} s after the eye came close; ${deepBy.programs.join(', ')}; pale as cloud ${share(near, near.pale).toFixed(1)}% of the picture, ${share(flat, flat.pale).toFixed(1)}% without their height`);
      if (!deepCame || !/Deep$/.test(deepBy.by)) fail('close in, the clouds\' height was not drawn by its own programs');
      else if (Math.abs(near.pale - flat.pale) > 0.25 * near.n) fail('close in the sky is not about as clouded with the clouds\' height as without it');
      await over(2.6 * 6371); await sharp();
    }
    // (D1120) The planet with its weather between two suns: whole, its day golden on one side and white on the other; and
    // from low orbit with both suns before the eye, each with its own glare. Then one star again.
    await twoSuns(130);
    const cloudSuns = await drawnBy('inventedSuns');
    if (cloudSuns === null) fail('a planet of two suns was not drawn by its own programs');
    else {
      await between(3.2 * 6371, 90, -90, 58); await sharp();
      const far = await picture('two-suns-far'), reds = far.sides.map((x) => x.red).sort((x, y) => x - y);
      // (Close in its clouds have height by programs of their own: waited for, so that the picture is always theirs.)
      await twoSuns(24); await between(320, -8, -12, 58);
      const deepSuns = await drawnBy('inventedSunsDeep');
      if (deepSuns === null) fail('close in, the clouds\' height under two suns was not drawn by its own programs');
      else log(`close in under two suns, the clouds' height: drawn by its own programs ${deepSuns.toFixed(1)} s after the eye came close`);
      await sharp();
      const near = await picture('two-suns-near'), told = await page.evaluate(() => (window as any).__globe.light().text as string);
      log(`a planet of two suns: drawn by its own programs ${cloudSuns.toFixed(1)} s after they were asked for; from afar its halves' red against blue ${reds.map((x) => x.toFixed(2)).join(' and ')}, ${((100 * far.lit) / far.n).toFixed(1)}% lit, ${((100 * far.pale) / far.n).toFixed(1)}% pale; from low orbit ${near.sides[0].bright} bright pixels on the left, ${near.sides[1].bright} on the right; it says "${told}"`);
      if (far.lit / far.n < 0.1 || reds[1] < 1.12 * reds[0]) fail('the two suns\' days are not of two colours');
      if (Math.min(near.sides[0].bright, near.sides[1].bright) < 150) fail('the two suns are not both in the picture');
      await page.evaluate(() => (window as any).__globe.setSystem(null));
      await over(2.6 * 6371); await sharp();
    }
    // (D1138) The planet with a moon, through Direct3D: each kind of world's own programs with the bodies round it, held against
    // the same view without the moon and against what the plain sums of light and shadow say should be darker there: no less, no more.
    {
      /** A moon R km in radius, `at` km from the planet's middle, on its star's axes (x toward the star); `wide`: a further sun so many degrees from the first. */
      const moon = (R: number, at: readonly [number, number, number], wide: number | null = null, of = 'invented') => page.evaluate(([R, at, wide, of]) => {
        const AU = 149597870.7, a = ((wide ?? 0) * Math.PI) / 180;
        (window as any).__globe.setSystem({
          stars: [{ id: 1, name: 'White', lightSun: 1, teffK: 5772, seed: 3 }, ...(wide === null ? [] : [{ id: 2, name: 'Orange', lightSun: 36, teffK: 4000, seed: 5 }])],
          bodies: R ? [{ id: 7, name: 'Moon', kind: 'moon', R, hue: [1, 1, 1], albedo: 0.3, surface: 'rock', map: null, around: 0 }] : [], home: 0, up: [0, 0, 1], mains: [1],
          places: () => new Map<number, number[]>([[0, [0, 0, 0]], [1, [AU, 0, 0]], [2, [6 * AU * Math.cos(a), 6 * AU * Math.sin(a), 0]], [7, [...at]]]),
        }, false, of);
      }, [R, at, wide, of] as const);
      /** The share of the picture that lies in the moon's shadow by plain sums (three tenths of its light gone and more), or behind the moon itself. */
      const should = () => page.evaluate(() => {
        const g = (window as any).__globe, c = g.farCamera(), a = g.around(g.world(), c.time), all = a.suns.reduce((m: number, s: { S: number }) => m + s.S, 0), t = Math.tan((c.fov * Math.PI) / 360), W = 240, H = Math.round((W * g.canvas.height) / g.canvas.width);
        const dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], sub = (p: number[], q: number[]) => p.map((x, i) => x - q[i]), len = (p: number[]) => Math.hypot(p[0], p[1], p[2]);
        const apart = (p: number[], q: number[]) => Math.acos(Math.max(-1, Math.min(1, dot(p, q) / len(p) / len(q)))), m = a.balls[0];
        let shade = 0, face = 0;
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
          const x = ((2 * (i + 0.5)) / W - 1) * t, y = ((H - 2 * (j + 0.5)) / W) * t, d0 = c.fwd.map((f: number, k: number) => f + x * c.right[k] + y * c.up[k]), d = d0.map((v: number) => v / len(d0));
          const toM = sub(m.at, c.eye), b = dot(c.eye, d), h = b * b - dot(c.eye, c.eye) + c.R * c.R, far = h > 0 && b < 0 ? -b - Math.sqrt(h) : Infinity;
          if (apart(toM, d) < Math.asin(m.R / len(toM)) && len(toM) < far) { face++; continue; }
          if (far === Infinity) continue;
          const p = c.eye.map((e: number, k: number) => e + far * d[k]);
          let was = 0, is = 0;
          for (const s of a.suns) {
            const to = sub(s.at, p), up = dot(p, to) / len(p) / len(to), rs = s.R / len(to), mp = sub(m.at, p), rm = m.R / len(mp);
            if (up <= 0) continue;
            was += s.S * up; is += s.S * up * (1 - Math.max(0, Math.min(1, (rm + rs - apart(to, mp)) / (2 * rs))));
          }
          if (was > 0.05 * all && is < 0.7 * was) shade++;
        }
        return { shade: shade / (W * H), face: face / (W * H) };
      });
      /** How much of the last picture is darker than the one before it by as much, and how much lighter. */
      const against = () => page.evaluate(() => {
        const W = window as any, a = W.__before.d as Uint8ClampedArray, b = W.__last.d as Uint8ClampedArray, n = a.length / 4;
        if (a.length !== b.length) return { darker: -1, lighter: -1 };
        let darker = 0, lighter = 0;
        for (let i = 0; i < a.length; i += 4) { const p = a[i] + a[i + 1] + a[i + 2], q = b[i] + b[i + 1] + b[i + 2]; if (p > 60 && q < 0.85 * p) darker++; if (q > 1.2 * p + 40) lighter++; }
        return { darker: darker / n, lighter: lighter / n };
      });
      /** The view as it stands, first without the moon, then with it: drawn by the kind's own programs, and as much darker as it should be. */
      const held = async (name: string, what: string, kind: string, R: number, at: readonly [number, number, number], { wide = null as number | null, of = 'invented' } = {}) => {
        await moon(0, at, wide, of); await sharp(); await picture(`${name}-without`);
        const from = Date.now();
        await moon(R, at, wide, of);
        const came = await drawnBy(kind);
        if (came === null) {
          const by = await page.evaluate(() => { const g = (window as any).__globe; return `drawn by ${g.renderer.drawnBy}, ${g.canvas.width} by ${g.canvas.height} dots, ${g.renderer.cloudsClose ? 'close enough' : 'too far off'} to ask for its clouds' height`; });
          fail(`${what}: not drawn by its own programs (${kind}): ${by}`); return;
        }
        await sharp();
        const p = await picture(name), is = await against(), be = await should(), all = be.shade + be.face;
        log(`${what}: drawn by its own programs (${kind}) ${came.toFixed(1)} s after they were asked for (${((Date.now() - from) / 1000).toFixed(1)} s to the still); ${(100 * is.darker).toFixed(1)}% of the picture darker than without the moon (by plain sums ${(100 * be.shade).toFixed(1)}% in its shadow, ${(100 * be.face).toFixed(1)}% behind it), ${(100 * is.lighter).toFixed(1)}% lighter; ${share(p, p.lit).toFixed(1)}% lit`);
        if (is.darker < 0.7 * all || is.darker > 1.35 * all) fail(`${what}: not as much of the picture is dark as should be`);
        if (is.lighter > 0.02) fail(`${what}: the picture is lighter with the moon than without it`);
      };
      await page.evaluate(() => (window as any).__globe.set({ camera: 'true', trueStops: 0, clouds: true, heatGlow: 0 }));
      await over(2.6 * 6371);
      await held('moon-shadow', 'a moon\'s shadow on its planet by day', 'inventedBalls', 2600, [90000, 0, 0]);
      // Its own face, a quarter of it day: turned to by the globe's own way of it, close up; its night lit by the planet. (Not a
      // half moon: by so much day the eye does not see the faint light, D1136, and its night is as black as the sky.)
      await page.evaluate(() => (window as any).__globe.set({ camera: 'eye' }));
      await moon(2600, [90000 * Math.cos(Math.PI / 3), 90000 * Math.sin(Math.PI / 3), 0]);
      const turned = await page.evaluate(() => { const g = (window as any).__globe, ok = g.turnTo(7, true) as boolean; g.goTo({ ...g.view, fov: 9 }, true); return ok; });
      await sharp(); await picture('moon-face');
      const face = await page.evaluate(() => {
        const W = window as any, g = W.__globe, c = g.farCamera(), s = g.skyNow().find((o: { id: number }) => o.id === 7), a = g.around(g.world(), c.time), L = W.__last, k = L.w / g.canvas.width;
        if (!s) return null;
        const at = a.suns[0].at as number[], dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], l = Math.hypot(at[0], at[1], at[2]), sx = dot(at, c.right) / l, sy = -dot(at, c.up) / l, sz = dot(at, c.fwd) / l;
        const sum = [0, 0, 0], n = [0, 0, 0];
        for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
          const dx = (x - s.x * k) / (s.r * k), dy = (y - s.y * k) / (s.r * k), r = Math.hypot(dx, dy), u = dx * sx + dy * sy - Math.sqrt(Math.max(0, 1 - r * r)) * sz;
          const j = r < 0.9 ? (u > 0.3 ? 0 : u < -0.3 ? 1 : -1) : r > 1.2 && r < 1.5 ? 2 : -1, i = 4 * (y * L.w + x);
          if (j >= 0) { sum[j] += L.d[i] + L.d[i + 1] + L.d[i + 2]; n[j]++; }
        }
        return { day: sum[0] / n[0] / 3, night: sum[1] / n[1] / 3, sky: sum[2] / n[2] / 3, wide: (2 * s.r) / g.canvas.width, name: s.name as string };
      });
      log(`the moon itself, turned to: ${face ? `its day ${face.day.toFixed(0)} of 255, its night by the planet's light ${face.night.toFixed(0)}, the sky beside it ${face.sky.toFixed(0)}; ${(100 * face.wide).toFixed(0)}% of the picture wide` : 'not in the picture'}`);
      if (!turned || !face || face.wide < 0.2 || face.wide > 0.8) fail('the view did not turn to the moon');
      else if (face.day < 60 || face.day > 235 || face.night < 8 || face.night > 0.55 * face.day || face.sky > 30) fail('the moon\'s day and night are not lit as they should be');
      // Close in, under the shadow's edge: the clouds' height by the twin with the bodies.
      await page.evaluate(() => (window as any).__globe.set({ camera: 'true' }));
      // (D1255: 500 km up, not 900. Clouds have height by how large a dot of the picture is there (DEEP_ZONE), so by the
      // window's height too: 900 km was just near enough in Windows' window, 410 dots high, and not in the Mac's, 378.)
      await over(500);
      await held('moon-shadow-near', 'close in under the edge of a moon\'s shadow, the clouds with height', 'inventedBallsDeep', 2600, [90000, 2430, 0]);
      // The same under two suns: half the light gone from half of the picture.
      await held('moon-two-suns-near', 'close in under one of the two shadows of a moon of two suns, the clouds with height', 'inventedSunsBallsDeep', 900, [20000, 900, 0], { wide: 24 });
      // Two suns: two shadows of a near moon.
      await over(2.6 * 6371);
      await held('moon-two-suns', 'a moon of two suns and its two shadows', 'inventedSunsBalls', 900, [20000 * Math.cos(Math.PI / 15), 20000 * Math.sin(Math.PI / 15), 0], { wide: 24 });
      // Hot ground by night: the moon a dark disc before it.
      await page.evaluate(async () => {
        const A = await import(new URL('globe3d.js', document.baseURI).href), g = (window as any).__globe;
        g.set({ heatGlow: 1, clouds: false, camera: 'eye' });
        const f = g.frame(640, 360), m = f.planet.frame, sp = f.sun.p, own = [0, 3, 6].map((r) => -(m[r] * sp[0] + m[r + 1] * sp[1] + m[r + 2] * sp[2]));
        g.goTo(A.overPlace((Math.atan2(own[1], own[0]) * 180) / Math.PI, (Math.asin(own[2] / Math.hypot(own[0], own[1], own[2])) * 180) / Math.PI, 2.6 * 6371, 0, -90, 58), true);
      });
      await held('moon-hot', 'a moon before the glowing night of a hot world', 'hotBalls', 1100, [-13000, 0, 0]);
      // (Both suns behind the planet: with one in view the eye closes, and nothing of the dim ground is left to count.)
      await held('moon-hot-suns', 'the same with two suns', 'hotSunsBalls', 1100, [-13000, 0, 0], { wide: 8 });
      // A real planet with a moon before it: its own kind.
      await page.evaluate(() => { const g = (window as any).__globe; g.setSystem(null); g.set({ heatGlow: 0, clouds: true, camera: 'eye', world: 'jupiter' }); });
      await moon(0, [400000, 0, 0], null, 'jupiter'); await over(2.6 * 6371);
      await held('moon-jupiter', 'a moon\'s shadow on Jupiter', 'planetBalls', 20000, [400000, 0, 0], { of: 'jupiter' });
      await page.evaluate(() => { const g = (window as any).__globe; g.setSystem(null); g.set({ world: 'invented' }); });
      await over(2.6 * 6371); await sharp();
    }
    // (D1227) How the ground takes a low star's light: mountains and their shadows, the star in a sea, the sheen of ice.
    await landOnCard(page, log, fail, sharp, picture);
    // (D1061) What each part of a drawing costs the card to prepare: the programs as they are and with a part left
    // out, each prepared alone while nothing else is asked of the card, and timed to the end. (Each with a number of
    // its own written into it, so that none is taken from a store of programs prepared before.)
    const parts = await page.evaluate(() => {
      const g = (window as any).__globe, gl = g.renderer.gl as WebGL2RenderingContext, scenes = g.renderer.scenes as Map<string, { air: { vs: WebGLShader; fs: WebGLShader }; comp: { vs: WebGLShader; fs: WebGLShader } }>;
      let k = 0;
      const time = (P: { vs: WebGLShader; fs: WebGLShader } | undefined, out: string, change: (src: string) => string = (x) => x): string => {
        if (!P) return 'not there';
        const fs = change(gl.getShaderSource(P.fs)!), end = fs.lastIndexOf('}'), marked = `${fs.slice(0, end)}  ${out}.r += ${++k}.0e-37 * u_Rg;\n}${fs.slice(end + 1)}`;
        const sh = (type: number, src: string) => { const x = gl.createShader(type)!; gl.shaderSource(x, src); gl.compileShader(x); return x; };
        const t0 = performance.now(), v = sh(gl.VERTEX_SHADER, gl.getShaderSource(P.vs)!), f = sh(gl.FRAGMENT_SHADER, marked), p = gl.createProgram()!;
        gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
        const fine = gl.getProgramParameter(p, gl.LINK_STATUS) as boolean, took = (performance.now() - t0) / 1000;
        const said = fine ? '' : ` (not prepared: ${(gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p) || '').slice(0, 160)})`;
        gl.deleteProgram(p); gl.deleteShader(v); gl.deleteShader(f);
        return `${took.toFixed(1)} s${said}`;
      };
      const swap = (name: string, body: string) => (src: string) => src.replace(new RegExp(`\\n(\\w+) ${name}\\(([^)]*)\\) \\{`), (_m, type: string, args: string) => `\n${type} ${name}(${args}) { ${body} }\n${type} ${name}Whole(${args}) {`);
      const noFine = swap('cloudFine', 'return c;'), noGlowUnder = swap('glowUnder', 'return vec3(0.0);'), noGlowOf = swap('glowOf', 'return vec3(T * 1e-9);'), noHeatOf = swap('groundHeat', 'return evened + taken;');
      const noLoop = (src: string) => src.replace('    if (hot) {', '    if (false) {');
      const E = scenes.get('earth'), I = scenes.get('invented'), H = scenes.get('hot');
      return [
        `the Earth's scene ${time(E?.comp, 'o')}, without its clouds' fine shapes ${time(E?.comp, 'o', noFine)}`,
        `an invented planet's scene ${time(I?.comp, 'o')}, without its clouds' fine shapes ${time(I?.comp, 'o', noFine)}`,
        // (D1083) The clouds' height is in the kinds' twins alone: what it costs the card beside the kind's own scene.
        `an invented planet's scene with its clouds' height (its twin) ${time(scenes.get('inventedDeep')?.comp, 'o')}, the twin's air ${time(scenes.get('inventedDeep')?.air, 'oS')}`,
        // (D1120) And the further suns, in kinds of their own.
        `an invented planet's scene with further suns ${time(scenes.get('inventedSuns')?.comp, 'o')}, its air ${time(scenes.get('inventedSuns')?.air, 'oS')} (the air with one star ${time(I?.air, 'oS')}); a hot world's with further suns ${time(scenes.get('hotSuns')?.comp, 'o')}, its air ${time(scenes.get('hotSuns')?.air, 'oS')}`,
        // (D1138) And the bodies round a world, in kinds of their own.
        ...['planetBalls', 'inventedBalls', 'inventedBallsDeep', 'inventedSunsBalls', 'hotBalls', 'hotSunsBalls'].map((kind) => `with moons, ${kind}: its scene ${time(scenes.get(kind)?.comp, 'o')}, its air ${time(scenes.get(kind)?.air, 'oS')}`),
        `a hot world's scene ${time(H?.comp, 'o')}, without the glow in its air's steps ${time(H?.comp, 'o', noLoop)}, without the glow under its air ${time(H?.comp, 'o', noGlowUnder)}, without the glow's colour ${time(H?.comp, 'o', noGlowOf)}, without the ground's heat ${time(H?.comp, 'o', noHeatOf)}, without any of these ${time(H?.comp, 'o', (x) => noHeatOf(noGlowOf(noGlowUnder(noLoop(x)))))}`,
        `a hot world's air ${time(H?.air, 'oS')}, without the glow in its steps ${time(H?.air, 'oS', noLoop)}, without the glow under it ${time(H?.air, 'oS', noGlowUnder)}; the Earth's air ${time(E?.air, 'oS')}`,
      ];
    });
    for (const line of parts) log('to prepare,', line);
    const glErr = await page.evaluate(() => (window as any).__globe.renderer.gl.getError());
    if (glErr) fail(`the card reports an error: ${glErr}`);
    // (D1169) A solar system of the user's own, in the app itself: one flight between two of its worlds, and the whole of it.
    const system = await flightOnCard(page, OUT, log, fail);
    // (D1200 to D1209) One of them given rings by the look's panel: from close, from outside, from its ground.
    await ringsOnCard(page, OUT, log, fail, system);
    // (D1185 to D1187) The real Earth in such a system, the sky of the place where it stands, the way out along the user's links.
    await outwardOnCard(page, OUT, log, fail, TRACED);
  }
} catch (e) {
  ok = false;
  log('failed:', (e as Error).message.slice(0, 600));
} finally {
  await Promise.race([app.close(), new Promise((r) => setTimeout(r, 15000))]).catch(() => undefined);
}
console.log(ok && !errors.length ? 'The globe is ready through Direct3D.' : 'FAILED');
process.exit(ok && !errors.length ? 0 : 1);
