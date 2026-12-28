// (D3033) What each part of a moving view's frame costs a graphics card (cost-page.ts): for GitHub's Mac (B9_ANGLE=metal), or this machine without a card (to try the tool).
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b9/cost.ts [tiny|whole] [file for the table]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [size = 'whole', file = 'e2e/output/b9-cost/cost.txt'] = process.argv.slice(2), angle = process.env.B9_ANGLE ?? '', home = process.env.B9_HOME ?? '', url = 'http://127.0.0.1:4592/', t0 = Date.now();
const lines: string[] = [], say = (s: string): void => { const l = `${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s  ${s}`; lines.push(l); console.log(l); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, lines.join('\n')); };
/** The paces to be timed. */
const PACES: Record<string, any[]> = { all: (process.env.B9_PACES ?? '0,2,3,5,8').split(',').map(Number) };
const VIEWS: Record<string, readonly number[]> = { above: [57, -95, 0], aslant: [32, -95, 0], close: [50, -60, 2.4, 14000, 9000], low: [14, -80, 0.3], side: [4, -80, 0.3] };
const code = (await build({ entryPoints: [join(import.meta.dirname, 'cost-page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
const kept = home && join(home, `milkyway-${size}`), mine = home ? join(home, `run-${process.pid}-cost`) : ''; if (kept && existsSync(kept)) cpSync(kept, mine, { recursive: true });
const b = await chromium.launchPersistentContext(mine, { channel: 'chrome', headless: !angle, args: angle ? [`--use-angle=${angle}`, '--ignore-gpu-blocklist'] : [] });
try {
  await b.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<body>' }));
  for (const px of (process.env.B9_SIZES ?? '1916x1118,2688x1568').split(',')) {
    const [W, H] = px.split('x').map(Number), p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => say(`error: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall/.test(m.text()))) say(m.text().slice(0, 600)); });
    await p.goto(url); await p.addScriptTag({ content: code }); await p.evaluate(([whole, W, H]) => (window as any).begin(null, whole ? true : 'tiny', W, H, -1), [size === 'whole', W, H] as const); say(`${px}: ${await p.evaluate(() => (window as any).card())}`);
    for (const [name, v] of Object.entries(VIEWS).filter(([k]) => (process.env.B9_VIEWS ?? k).split(',').includes(k))) { await p.evaluate((c) => (window as any).rest(c), [...v, 0, 0, 0, 0].slice(0, 7) as any); for (const l of await p.evaluate(([n, k]) => (window as any).costs(n, k), [angle ? 6 : 1, PACES[name] ?? PACES.all] as const) as string[]) say(`${name}, ${l}`); if (name === 'above' || name === 'close') for (const l of await p.evaluate(() => (window as any).beside()) as string[]) say(`${name}, beside: ${l}`); }
    await p.close();
  }
} catch (e) { say(`failed: ${(e as Error).message}`); process.exitCode = 1; } finally { await b.close(); if (mine) rmSync(mine, { recursive: true, force: true }); }
