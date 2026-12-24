// The real app in the test browser at the user's map size (as b3/app.ts, whose tools it uses), for step 4b: after a build,
//   B3_PORT=4561 node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b4/app.ts <stage> [arguments]
// Pictures and what was printed go to e2e/output/b4-<port>.
import { Harness } from '../../../../e2e/harness.ts';
import { writeFileSync } from 'node:fs';
import { camera, openGalaxy, shot, until } from '../b3/app-stages.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const [stage, ...args] = process.argv.slice(2), port = Number(process.env.B3_PORT ?? 4561), h = new Harness(`b4-${port}`, port);
const rest = async (name: string): Promise<void> => { await h.page.waitForTimeout(400); await until(h, name, (s) => !!s.drawn?.done, 500); await h.page.waitForTimeout(700); await shot(h, name); };
/** The look: as the software has it (`shipped`), every galaxy's (`on`), of small galaxies made quickly (`tiny`), or none (`off`). */
const look = (on: string, quick?: number): Promise<void> => h.page.evaluate(([v, q]) => (window as any).__mapmaker.setLook6(v === 'off' ? false : v === 'on' ? true : v, q ?? undefined), [on, quick ?? null] as const);
const stages: Record<string, (...a: string[]) => Promise<void>> = {
  /** As a new map opens, with the tool that takes star systems, from the side; then the Whole map button from close in. */
  async first(on = 'shipped') {
    await look(on, 0);
    await openGalaxy(h); await rest('1-as-it-opens'); console.log(JSON.stringify(await h.page.evaluate(() => (window as any).__mapmaker.store.camera)));
    await h.page.evaluate(() => (window as any).__mapmaker.store.set({ tool: 'systems' })); await rest('2-star-systems-tool'); await h.page.evaluate(() => (window as any).__mapmaker.store.set({ tool: 'select' }));
    await camera(h, { lat: 1 }); await rest('3-from-the-side'); await camera(h, { lat: 12 }); await rest('4-low');
    await camera(h, { lat: 50, zoom: 3 }); await h.page.getByTestId('space-home').click(); await rest('5-whole-map-button'); console.log(JSON.stringify(await h.page.evaluate(() => (window as any).__mapmaker.store.camera)));
  },
  /** As the user has it, nothing set by the test: a new Milky Way as it opens, from above, from the side, low, over an arm, close in. */
  async user(...only: string[]) {
    await openGalaxy(h); const t = Date.now();
    for (const [name, cam] of [['1-opens', {}], ['2-above', { lat: 89.9, lon: 0 }], ['3-side', { lat: 1.5, lon: -60 }], ['4-low', { lat: 12, lon: 40 }], ['5-arm', { lat: 60, lon: -60, zoom: 2, target: [-14000, 9000, 0] }], ['6-close', { lat: 40, zoom: 3.3 }], ['7-middle', { lat: 35, zoom: 2.2, target: [0, 0, 0] }]] as const)
      if (!only.length || only.includes(name[0])) { await camera(h, cam as any); await rest(`user-${name}`); console.log(`after ${Math.round((Date.now() - t) / 1000)} s`); }
  },
  /** The default Milky Way from straight above, without a sky, for flat.py: so many pixels across. */
  async above(size = '4096', file = `${h.out}/above.png`) {
    const t = Date.now(), at = await h.page.evaluate((n) => (window as any).__mapmaker.milkyWayFromAbove(n), Number(size)) as string;
    writeFileSync(file, Buffer.from(at.slice(at.indexOf(',') + 1), 'base64')); console.log(file, `${Math.round((Date.now() - t) / 1000)} s`);
  },
  /** What is seen as a new map opens: so many seconds after it (the picture from above, the draft, the galaxy). */
  async opens(on = 'shipped', seconds = '0.5,3,20,45,60,200,420') {
    await look(on); await openGalaxy(h); const t = Date.now();
    for (const s of seconds.split(',').map(Number)) { const left = 1000 * s - (Date.now() - t); if (left > 0) await h.page.waitForTimeout(left); await shot(h, `opens-${s}s`); console.log(s, ((Date.now() - t) / 1000).toFixed(1), JSON.stringify(await h.page.evaluate(() => (window as any).__mapmaker.galaxyVolume()?.drawn))); }
  },
  /** The passing from the picture from above into the galaxy, slowed down: time in the page goes so many times slower from its beginning on. `moved`: begun by a small turn, while the galaxy is still a draft. */
  async passing(on = 'tiny', slower = '40', moved = '') {
    await look(on); await openGalaxy(h);
    await h.page.evaluate(([by, turn]) => {
      const real = performance.now.bind(performance), m = (window as any).__mapmaker; let from = 0; (window as any).__passes = 0;
      performance.now = () => (from ? from + (real() - from) / (by as number) : real());
      const look = () => {
        const d = m.galaxyVolume()?.drawn, s = m.store; if (turn && d?.coming === 0 && !(window as any).__turned) { (window as any).__turned = 1; s.setCamera({ ...s.camera, lon: s.camera.lon + 1 }); }
        if (d?.ready && d.coming > 0) { from = real(); (window as any).__passes = from; return; } requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }, [Number(slower), moved] as const);
    await h.page.waitForFunction(() => (window as any).__passes > 0, undefined, { timeout: 900000 });
    for (const n of [0, 1, 2, 3, 4, 5, 6, 7]) { await shot(h, `passing${moved && '-moved'}-${n}`); console.log(n, JSON.stringify(await h.page.evaluate(() => [Math.round(performance.now() - (window as any).__passes), (window as any).__mapmaker.galaxyVolume()?.drawn]))); await h.page.waitForTimeout(2500); }
  },
  /** Without 3D graphics: the picture that comes with the software, laid on the disc; then what the globe shows far out. */
  async flat(on = 'shipped') {
    await look(on, 0); await h.page.evaluate(() => (window as any).__mapmaker.setGalaxyVolume(false));
    await openGalaxy(h); await h.page.waitForTimeout(6000); await shot(h, 'flat-1-as-it-opens');
    for (const [name, cam] of [['2-above', { lat: 89.9 }], ['3-low', { lat: 8 }], ['4-near', { lat: 60, zoom: 2.4, target: [-14000, 9000, 0] }]] as const) { await camera(h, cam as any); await h.page.waitForTimeout(1500); await shot(h, `flat-${name}`); }
  },
};
try { await h.open(); h.page.setDefaultTimeout(600000); await h.page.evaluate(() => (window as any).__mapmaker.store.set({})); await stages[stage](...args); await h.finish(); } catch (e) { await h.page?.screenshot({ path: `${h.out}/FAILED.png` }).catch(() => undefined); await h.finish(e); }
