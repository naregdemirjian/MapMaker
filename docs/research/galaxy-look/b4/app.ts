// The real app in the test browser at the user's map size (as b3/app.ts, whose tools it uses), for step 4b: after a build,
//   B3_PORT=4561 node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b4/app.ts <stage> [arguments]
// Pictures and what was printed go to e2e/output/b4-<port>.
import { Harness } from '../../../../e2e/harness.ts';
import { camera, openGalaxy, shot, until } from '../b3/app-stages.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const [stage, ...args] = process.argv.slice(2), port = Number(process.env.B3_PORT ?? 4561), h = new Harness(`b4-${port}`, port);
const rest = async (name: string): Promise<void> => { await h.page.waitForTimeout(400); await until(h, name, (s) => !!s.drawn?.done, 500); await h.page.waitForTimeout(700); await shot(h, name); };
const stages: Record<string, (...a: string[]) => Promise<void>> = {
  /** As a new map opens, with the tool that takes star systems, from the side; then the Whole map button from close in. */
  async first(on = 'on') {
    await h.page.evaluate((v) => (window as any).__mapmaker.setLook6(v === 'tiny' ? 'tiny' : v === 'on', 0), on);
    await openGalaxy(h); await rest('1-as-it-opens'); console.log(JSON.stringify(await h.page.evaluate(() => (window as any).__mapmaker.store.camera)));
    await h.page.evaluate(() => (window as any).__mapmaker.store.set({ tool: 'systems' })); await rest('2-star-systems-tool'); await h.page.evaluate(() => (window as any).__mapmaker.store.set({ tool: 'select' }));
    await camera(h, { lat: 1 }); await rest('3-from-the-side'); await camera(h, { lat: 12 }); await rest('4-low');
    await camera(h, { lat: 50, zoom: 3 }); await h.page.getByTestId('space-home').click(); await rest('5-whole-map-button'); console.log(JSON.stringify(await h.page.evaluate(() => (window as any).__mapmaker.store.camera)));
  },
  /** Without 3D graphics: the picture that comes with the software, laid on the disc; then what the globe shows far out. */
  async flat(on = 'on') {
    await h.page.evaluate((v) => { const m = (window as any).__mapmaker; m.setLook6(v === 'on', 0); m.setGalaxyVolume(false); }, on);
    await openGalaxy(h); await h.page.waitForTimeout(6000); await shot(h, 'flat-1-as-it-opens');
    for (const [name, cam] of [['2-above', { lat: 89.9 }], ['3-low', { lat: 8 }], ['4-near', { lat: 60, zoom: 2.4, target: [-14000, 9000, 0] }]] as const) { await camera(h, cam as any); await h.page.waitForTimeout(1500); await shot(h, `flat-${name}`); }
  },
};
try { await h.open(); h.page.setDefaultTimeout(600000); await h.page.evaluate(() => (window as any).__mapmaker.store.set({})); await stages[stage](...args); await h.finish(); } catch (e) { await h.page?.screenshot({ path: `${h.out}/FAILED.png` }).catch(() => undefined); await h.finish(e); }
