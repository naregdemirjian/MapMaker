// What the window hears while a system's globe opens and the sky of its place is made by workers beside the page (D1254): the app opened anew each time, on one
// machine in one run, turn about with the workers as they are and with one fewer. Not a part of the whole check; run alone by
//
//   [globe: held]       in the last commit's message, then the Windows check `globe`
//
// For each opening: how late a hand on the window's top bar is heard by the page, how late the check hears that the globe is at rest, how long the page's own thread,
// the app's main program (the window's, and its server's) and the check itself were held, and what each of the app's programs took of the processors meanwhile.
import { _electron as electron, type Page } from 'playwright';
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { MAKE } from './globe-outward-card.ts';

const ROOT = resolve(import.meta.dirname, '..');
/** Gaps over 0.3 s of a clock that ticks every 50 ms: [when it was free again, for how long], in milliseconds of the computer's clock. */
type Gaps = Array<[number, number]>;
const s1 = (ms: number) => (ms / 1000).toFixed(1), longest = (g: number[]) => (g.length ? Math.max(...g) : 0);

async function once(n: number, fewer: number, angle: string, log: (...a: unknown[]) => void): Promise<{ hand: number; answer: number; made: number }> {
  const own = join(ROOT, '.tmp', `held-${Date.now()}-${n}`), projects = join(own, 'projects'), user = join(own, 'user');
  mkdirSync(projects, { recursive: true }); mkdirSync(user, { recursive: true });
  const kit = await build({ stdin: { contents: MAKE, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'iife', globalName: '__outward', platform: 'browser', target: 'es2022', write: false, define: { __APP_VERSION__: '"check"' } });
  const app = await electron.launch({
    executablePath: createRequire(import.meta.url)('electron') as unknown as string,
    args: [...(process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu-watchdog'] : []), `--user-data-dir=${user}`, `--use-angle=${angle}`, '--ignore-gpu-blocklist', ROOT],
    env: { ...process.env, MAPMAKER_PROJECTS: projects, MAPMAKER_PORT: String(4410 + n) },
  });
  try {
    const page: Page = await app.firstWindow();
    page.on('pageerror', (e) => log('page error:', e.message));
    await page.waitForFunction(() => !!(window as any).__mapmaker);
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Held'); await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check(); await page.getByTestId('new-map-create').click(); await page.getByTestId('map-canvas').waitFor();
    if (fewer) await page.evaluate((k) => { const many = navigator.hardwareConcurrency; Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => many - k }); }, fewer);
    await page.addScriptTag({ content: kit.outputFiles[0].text });
    const earth = await page.evaluate(() => { const s = (window as any).__mapmaker.store, r = (window as any).__outward.make(s); s.openMap(r.map); return r.earth as number; });
    await page.waitForTimeout(3000);
    const watch = `(() => { const g = globalThis; g.__gaps = []; let last = Date.now(); setInterval(() => { const now = Date.now(); if (now - last > 300) g.__gaps.push([now, now - last]); last = now; }, 50); })()`;
    await page.evaluate(watch);
    await page.evaluate(() => { const W = window as any; W.__hand = []; document.addEventListener('pointermove', (e) => { W.__hand.push([e.clientX, Date.now()]); }, true); });
    await app.evaluate(({ app: a }) => {
      const g = globalThis as any; g.__gaps = []; g.__work = []; let last = Date.now(); a.getAppMetrics();
      setInterval(() => { const now = Date.now(); if (now - last > 300) g.__gaps.push([now, now - last]); last = now; }, 50);
      setInterval(() => { g.__work.push([Date.now(), a.getAppMetrics().map((m) => [m.type, Math.round(m.cpu.percentCPUUsage)]).filter(([, x]) => Number(x) > 2)]); }, 2000);
    });
    const mine: Gaps = []; let last = Date.now(); const tick = setInterval(() => { const now = Date.now(); if (now - last > 300) mine.push([now, now - last]); last = now; }, 50);
    await page.getByTestId('view-button').click(); await page.getByTestId('view-globe').click(); const from = Date.now(), at = (t: number) => s1(t - from);
    // A hand on the top bar, off the globe: each move goes to a place of its own, by which it is known again.
    const sent = new Map<number, number>(); let done = false;
    const hand = (async () => { for (let i = 0; !done && i < 600; i++) { const x = 20 + i; sent.set(x, Date.now()); await page.mouse.move(x, 4).catch(() => { done = true; }); await new Promise((r) => setTimeout(r, 400)); } })();
    const rested = await page.evaluate(async (id) => { const W = window as any; for (;;) { const v = W.__globe; if (v && v.at === id && !v.flying && !v.earthWaits() && !v.cardAwaited && v.isSeen() && v.settled() && !v.renderer.meterPending) return Date.now(); await new Promise((r) => setTimeout(r, 200)); } }, earth);
    const heard = Date.now();
    const stages: Array<[number, string]> = await page.evaluate(async () => { const W = window as any, l: Array<[number, string]> = []; let was = ''; for (const end = Date.now() + 150000; Date.now() < end;) { const u = W.__globeSky?.(), st = String(u?.stage); W.__workers = Math.max(W.__workers ?? 0, u?.workers ?? 0); if (st !== was) { l.push([Date.now(), st]); was = st; } if (st === 'there' || st === 'failed') break; await new Promise((r) => setTimeout(r, 200)); } return l; });
    const u = await page.evaluate(() => { const x = (window as any).__globeSky?.(); return { made: x?.took.made as number, work: x?.took.work as number, many: navigator.hardwareConcurrency, workers: (window as any).__workers as number }; });
    done = true; await hand; clearInterval(tick);
    const got = new Map((await page.evaluate(() => (window as any).__hand as Gaps))), late = [...sent].filter(([x]) => got.has(x)).map(([x, t]): [number, number] => [t, got.get(x)! - t]), lost = sent.size - late.length;
    const gapsP = await page.evaluate(() => (window as any).__gaps as Gaps), { gaps: gapsM, work } = await app.evaluate(() => { const g = globalThis as any; return { gaps: g.__gaps as Gaps, work: g.__work as Array<[number, Array<[string, number]>]> }; });
    const say = (g: Gaps) => (g.filter(([t]) => t > from).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t, ms]) => `${s1(ms)} s until ${at(t)}`).join(', ') || 'never over 0.3 s');
    log(`== opening ${n + 1}, ${fewer ? 'one worker fewer' : 'as it is'} (${u.workers} workers of ${u.many + fewer} processors): the globe at rest after ${at(rested)} s, heard of ${s1(heard - rested)} s later; the sky: ${stages.map(([t, st]) => `${st} ${at(t)}`).join(', ')}; made in ${s1(u.made)} s (${s1(u.work)} s of work)`);
    log(`   a hand on the top bar heard after ${longest(late.map((x) => x[1]))} ms at the longest, the middle ${late.map((x) => x[1]).sort((a, b) => a - b)[late.length >> 1]} ms (${late.length} moves, ${lost} not heard); the slowest: ${late.sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, ms]) => `${ms} ms at ${at(t)}`).join(', ')}`);
    log(`   held over 0.3 s: the page ${say(gapsP)}; the app's main program ${say(gapsM)}; this check ${say(mine)}`);
    log(`   the processors taken, all of them being 100: ${work.filter(([t]) => t > from).map(([t, l]) => `${at(t)}: ${l.map(([k, x]) => `${k} ${x}`).join(' ')}`).join('; ')}`);
    return { hand: longest(late.map((x) => x[1])), answer: heard - rested, made: u.made };
  } finally { await app.close().catch(() => undefined); }
}

export async function heldOnCard(log: (...a: unknown[]) => void, angle: string, rounds = 2): Promise<void> {
  let n = 0; const all: Array<[number, Awaited<ReturnType<typeof once>>]> = [];
  for (let i = 0; i < rounds; i++) for (const fewer of i % 2 ? [1, 0] : [0, 1]) all.push([fewer, await once(n++, fewer, angle, log)]);
  for (const fewer of [0, 1]) log(`${fewer ? 'one worker fewer' : 'as it is'}: ${all.filter(([f]) => f === fewer).map(([, r]) => `the hand at the longest ${r.hand} ms, the answer ${s1(r.answer)} s late, the sky made in ${s1(r.made)} s`).join('; ')}`);
}
