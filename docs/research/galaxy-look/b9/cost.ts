// (D3033) What each part of a moving view's frame costs a graphics card (cost-page.ts): for GitHub's Mac (B9_ANGLE=metal), or this machine without a card (to try the tool).
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b9/cost.ts [tiny|whole] [file for the table]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [size = 'whole', file = 'e2e/output/b9-cost/cost.txt'] = process.argv.slice(2), angle = process.env.B9_ANGLE ?? '', home = process.env.B9_HOME ?? '', url = 'http://127.0.0.1:4592/', t0 = Date.now();
const lines: string[] = [], say = (s: string): void => { const l = `${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s  ${s}`; lines.push(l); console.log(l); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, lines.join('\n')); };
/** The paces to be timed; or, B9_TRY, these (a list: which pace, and what of it is otherwise); or, B9_RAYS, rays so far apart. */
const PACES: Record<string, any[]> = { all: (process.env.B9_PACES ?? '0,1,2,3,5,8').split(',').map(Number) }, by = (process.env.B9_RAYS ?? '').split(' ').filter(Boolean).map((t) => t.split('x').map(Number));
const tried: any[] = JSON.parse(process.env.B9_TRY ?? '[]'); if (tried.length) PACES.all = tried;
if (by.length) for (const k of ['above', 'aslant', 'close', 'low', 'side']) PACES[k] = [...by.map((b) => ({ at: 2, through: b, side: b })), ...(k === 'low' || k === 'side' ? [] : [{ at: 2, through: null, above: [4, 4] }, { at: 2, through: null, above: [8, 8] }])];
/** (B9_CHANGED) Ways to change the rays through the dust, to find what of them takes so long. */
const CHANGED: any[] = process.env.B9_WAYS ? JSON.parse(process.env.B9_WAYS) : [
  { name: 'as it is' }, { name: 'counted', count: true }, { name: 'no raised gas', edits: [['rho += raised(t + 0.5 * ds, over);', '']] }, { name: 'steps half as long again', values: { u_long: 1.5 } }, { name: 'no thin light', edits: [['vec3 thinly = thinner(o.xy + k1.w * d.xy, d, had) / max(all.a, 1e-9);', 'vec3 thinly = vec3(0.0);']] },
  { name: 'no four places', edits: [['before += rho * clamp(four - t, 0.0, ds);', '']] }, { name: 'not straight to the layer', edits: [['if (abs(d.z) > 0.25) {', 'if (false) {']] }, { name: 'no heart', edits: [['bool heart = ef', 'bool heart = false && ef']] }, { name: 'two steps', edits: [['for (int n = 0; n < 160; n++) {', 'for (int n = 0; n < 2; n++) {']] }, { name: 'as it is again' },
];
const VIEWS: Record<string, readonly number[]> = { above: [57, -95, 0], aslant: [32, -95, 0], close: [50, -60, 2.4, 14000, 9000], low: [14, -80, 0.3], side: [4, -80, 0.3], under: [12, -60, 2.2, 14000, 0] };
const code = (await build({ entryPoints: [join(import.meta.dirname, 'cost-page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
const kept = home && join(home, `milkyway-${size}`), mine = home ? join(home, `run-${process.pid}-cost`) : ''; if (kept && existsSync(kept)) cpSync(kept, mine, { recursive: true });
const b = await chromium.launchPersistentContext(mine, { channel: 'chrome', headless: !angle, args: angle ? [`--use-angle=${angle}`, '--ignore-gpu-blocklist'] : [] });
try {
  await b.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<body>' }));
  for (const px of (process.env.B9_SIZES ?? '1916x1118,2688x1568').split(',')) {
    const [W, H] = px.split('x').map(Number), p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => say(`error: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall/.test(m.text()))) say(m.text().slice(0, 600)); });
    await p.goto(url); await p.addScriptTag({ content: code }); await p.evaluate(([whole, W, H]) => (window as any).begin(null, whole ? true : 'tiny', W, H, -1), [size === 'whole', W, H] as const); say(`${px}: ${await p.evaluate(() => (window as any).card())}`);
    for (const [name, v] of Object.entries(VIEWS).filter(([k]) => (process.env.B9_VIEWS ?? k).split(',').includes(k))) { await p.evaluate((c) => (window as any).rest(c), [...v, 0, 0, 0, 0].slice(0, 7) as any); for (const l of await p.evaluate(([n, k]) => (window as any).costs(n, k), [angle ? 6 : 1, PACES[name] ?? PACES.all] as const) as string[]) say(`${name}, ${l}`); if (process.env.B9_CHANGED) for (const l of await p.evaluate(([n, ways]) => (window as any).changed('dust', n, 0, ways), [angle ? 4 : 1, CHANGED] as const) as string[]) say(`${name}, dust: ${l}`); if (name === 'above' || name === 'close') for (const l of await p.evaluate(() => (window as any).beside()) as string[]) say(`${name}, beside: ${l}`); }
    await p.close();
  }
} catch (e) { say(`failed: ${(e as Error).message}`); process.exitCode = 1; } finally { await b.close(); if (mine) rmSync(mine, { recursive: true, force: true }); }
