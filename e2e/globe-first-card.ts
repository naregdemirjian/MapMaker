// How long the real Earth takes to stand there as a planet of a solar system of one's own, where that system's globe is the first one opened (D1230): in
// the app as it is, and in the app as it was at an earlier commit, on one machine in one run, turn about, each time in a browser that has never been open
// (nothing prepared, nothing kept). Two runs of the check are two machines, half as fast the one as the other. Not a part of the whole check; run alone by
//
//   [globe: first] or [globe: first <commit, all 40 letters>]       in the last commit's message, then the Windows check `globe`
//
// Here, in the desktop app drawing in software: GLOBE_ASKED=first GLOBE_WAS=<commit> GLOBE_ANGLE=swiftshader xvfb-run -a node e2e/globe-direct3d.e2e.ts
import { _electron as electron, type Page } from 'playwright';
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

/** A star and a planet that is the real Earth (made in the page, by the app's own commands). */
const MAKE = `
import { createSpaceMap, createWorld } from './src/domain/commands.ts';
import { addOwnBody } from './src/domain/own-system.ts';
import { linkMap } from './src/domain/links.ts';
export function make(s) {
  const run = (f) => s.execute((w) => f(w)), map = run((w) => createSpaceMap(w, 'Its system', 'solar', undefined, undefined, true));
  run((w) => addOwnBody(w, map, { kind: 'star', name: 'Sunna', star: 'G' }));
  const earth = run((w) => addOwnBody(w, map, { kind: 'planet', name: 'Terra', orbit: { au: 1, start: 100 }, radiusKm: 6371, color: '#4f86c6' })).id;
  const world = run((w) => createWorld(w, 'Terra', 6371.0088, 'natural-earth')); run((w) => linkMap(w, { spaceId: world, on: map, link: { kind: 'body', body: earth, name: 'Terra' } }));
  return { map, earth };
}`;

/** One opening: seconds from the click to the first picture, to the Earth's pictures on the card, to the Earth drawn in full, to the view at rest. */
async function once(root: string, n: number, angle: string, out: string, log: (...a: unknown[]) => void): Promise<Record<string, number | null>> {
  const kit = await build({ stdin: { contents: MAKE, resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', globalName: '__first', platform: 'browser', target: 'es2022', write: false, define: { __APP_VERSION__: '"check"' } });
  const own = join(ROOT, '.tmp', `first-${Date.now()}-${n}`), projects = join(own, 'projects'), user = join(own, 'user');
  mkdirSync(projects, { recursive: true }); mkdirSync(user, { recursive: true });
  const app = await electron.launch({
    executablePath: createRequire(import.meta.url)('electron') as unknown as string,
    args: [...(process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu-watchdog'] : []), `--user-data-dir=${user}`, '--disable-gpu-shader-disk-cache', '--disable-gpu-program-cache', `--use-angle=${angle}`, '--ignore-gpu-blocklist', root],
    env: { ...process.env, MAPMAKER_PROJECTS: projects, MAPMAKER_PORT: String(4390 + n) },
  });
  try {
    const page: Page = await app.firstWindow();
    page.on('pageerror', (e) => log('page error:', e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log(`console (${m.type()}):`, m.text().slice(0, 300)); });
    await page.waitForFunction(() => !!(window as any).__mapmaker);
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('First');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.addScriptTag({ content: kit.outputFiles[0].text });
    const earth = await page.evaluate(() => { const s = (window as any).__mapmaker.store, r = (window as any).__first.make(s); s.openMap(r.map); return r.earth as number; });
    await page.waitForTimeout(3000);
    await page.evaluate((id) => {
      const T: Record<string, number | null> = ((window as any).__when = { open: null, first: null, pictures: null, full: null, rest: null, held: 0 }), W = window as any;
      const set = (k: string, now: boolean) => { if (now && T[k] === null) T[k] = (performance.now() - W.__clicked) / 1000; };
      let last = performance.now();
      setInterval(() => {
        const now = performance.now(), v = W.__globe, R = v?.renderer; T.held = Math.max(T.held!, (now - last) / 1000); last = now;
        if (!W.__clicked || !R) return;
        set('open', document.querySelector<HTMLElement>('[data-testid=globe-panel]')?.dataset.ready === 'yes');
        set('first', !!R.drawnBy); set('pictures', !!R.tex.day && !!R.tex.nrm && !!R.tex.night);
        set('full', v.at === id && /^cities/.test(String(R.drawnBy)) && v.isSeen()); set('rest', T.full !== null && v.settled());
      }, 40);
    }, earth);
    await page.getByTestId('view-button').click();
    await page.evaluate(() => { document.querySelector('[data-testid=view-globe]')!.addEventListener('click', () => { (window as any).__clicked = performance.now(); }, { capture: true, once: true }); });
    await page.getByTestId('view-globe').click();
    await page.waitForFunction(() => (window as any).__when.rest !== null, undefined, { timeout: 100000, polling: 200 }).catch(async () => {
      log('it does not come to rest:', JSON.stringify(await page.evaluate(() => {
        const W = window as any, v = W.__globe, R = v?.renderer; if (!v) return { when: W.__when, clicked: W.__clicked ?? null, view: null, panel: document.querySelector<HTMLElement>('[data-testid=globe-panel]')?.dataset ?? null, step: document.querySelector('.globe-loading div')?.textContent ?? '', said: document.querySelector('[data-testid=globe-error]')?.textContent ?? '' };
        return { when: W.__when, clicked: W.__clicked ?? null, at: v.at, drawn: R.drawnBy, kind: v.kind, pictures: Object.keys(R.tex), seen: v.isSeen(), settled: v.settled(), flying: v.flying, clouds: v.cloudsShown(), meter: R.meterPending, waits: v.earthWaits?.(), balls: R.ballsWait?.(), rings: v.ringsWait?.(), eye: v.eye, drawnTimes: v.drawn, sky: R.sky ? { whole: R.sky.whole, share: R.sky.share } : null, bags: [...(v.bags?.values() ?? [])].map((b: any) => [b.key, !!b.invented, b.came]), faces: [...(v.faces?.values() ?? [])].map((f: any) => [f.layer, f.came]), programs: R.programs(), panel: { ...document.querySelector<HTMLElement>('[data-testid=globe-panel]')?.dataset }, said: document.querySelector('[data-testid=globe-error]')?.textContent ?? '' };
      })));
      await page.screenshot({ path: join(out, `first-${n}.png`) }).catch(() => undefined);
    });
    return await page.evaluate(() => (window as any).__when);
  } finally { await app.close().catch(() => undefined); }
}

export async function firstOnCard(out: string, log: (...a: unknown[]) => void, commit: string | null, angle: string, rounds = 3): Promise<void> {
  const dir = join(ROOT, '.tmp', 'was'), states: Array<[string, string]> = [['now', ROOT]];
  if (commit) {
    if (!existsSync(dir)) { execSync(`git fetch --depth=1 origin ${commit}`, { cwd: ROOT }); execSync(`git worktree add --detach "${dir}" ${commit}`, { cwd: ROOT }); }
    if (!existsSync(join(dir, 'node_modules'))) symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'), 'junction');
    execSync('node scripts/build.mjs', { cwd: dir });
    states.push(['before', dir]);
  }
  const all = new Map<string, Array<Record<string, number | null>>>(states.map(([name]) => [name, []]));
  let n = 0;
  for (let i = 0; i < rounds; i++) for (const [name, root] of i % 2 ? [...states].reverse() : states) {
    const r = await once(root, n++, angle, out, log); all.get(name)!.push(r);
    log(`the real Earth in a system of one's own, that globe opened first, ${name}: open ${r.open?.toFixed(1)} s, a first picture ${r.first?.toFixed(1)}, its pictures on the card ${r.pictures?.toFixed(1)}, drawn in full ${r.full?.toFixed(1)}, at rest ${r.rest?.toFixed(1)}; the page held ${r.held?.toFixed(1)} s at the longest`);
  }
  const mid = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1];
  for (const [name, l] of all) log(`${name}, the middle of ${l.length}: a first picture ${mid(l.map((r) => r.first ?? NaN)).toFixed(1)} s, drawn in full ${mid(l.map((r) => r.full ?? NaN)).toFixed(1)}, at rest ${mid(l.map((r) => r.rest ?? NaN)).toFixed(1)}`);
}
