// The real app in the test browser at the user's map size, a new project's galaxy map open, look 6 on or off (D3011):
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b3/app.ts <stage> [arguments]     (after a build)
// The stages are in app-stages.ts; pictures and what was measured go to e2e/output/b3-<port>.
import { Harness } from '../../../../e2e/harness.ts';
import * as stages from './app-stages.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const [stage, ...args] = process.argv.slice(2), port = Number(process.env.B3_PORT ?? 4531), h = new Harness(`b3-${port}`, port);
try { await h.open(); h.page.setDefaultTimeout(600000); await h.page.evaluate(() => (window as any).__mapmaker.store.set({})); await (stages as unknown as Record<string, (h: Harness, ...a: string[]) => Promise<void>>)[stage](h, ...args); await h.finish(); } catch (e) { await h.page?.screenshot({ path: `${h.out}/FAILED.png` }).catch(() => undefined); await h.finish(e); }
