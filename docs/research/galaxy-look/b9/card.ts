// (D3031) What a moving view's frame costs on a graphics card, part by part and whole, at each of its paces: for GitHub's Mac (Metal), or this machine without a card (to try the tool).
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b9/card.ts [tiny|whole] [file for the table]
// B9_ANGLE=metal (a Mac), d3d11 (Windows): in a window of its own, drawn that way. B9_HOME: as for moving.ts.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [size = 'whole', file = 'e2e/output/b9-card/card.txt'] = process.argv.slice(2), angle = process.env.B9_ANGLE ?? '', home = process.env.B9_HOME ?? '', url = 'http://127.0.0.1:4592/', t0 = Date.now();
const lines: string[] = [], say = (s: string): void => { const l = `${((Date.now() - t0) / 1000).toFixed(0).padStart(5)} s  ${s}`; lines.push(l); console.log(l); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, lines.join('\n')); };
/** Views turned as by a hand: from above, low, from the side, close in. */
const VIEWS: Record<string, readonly [number, number, number, number, number]> = { above: [50, -60, 0, 0, 0], low: [14, -60, 0.3, 0, 0], side: [4, -60, 0.3, 0, 0], close: [50, -60, 2.4, 14000, 9000] };
const code = (await build({ entryPoints: [join(import.meta.dirname, 'moving-page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
const kept = home && join(home, `milkyway-${size}`), mine = home ? join(home, `run-${process.pid}-card`) : ''; if (kept && existsSync(kept)) cpSync(kept, mine, { recursive: true });
const b = await chromium.launchPersistentContext(mine, { channel: 'chrome', headless: !angle, args: angle ? [`--use-angle=${angle}`, '--ignore-gpu-blocklist'] : [] });
try {
  await b.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<body>' }));
  for (const px of (process.env.B9_SIZES ?? '1916x1118,2688x1568').split(',')) {
    const [W, H] = px.split('x').map(Number), p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => say(`error: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall/.test(m.text()))) say(m.text().slice(0, 300)); });
    await p.goto(url); await p.addScriptTag({ content: code }); await p.evaluate(([whole, W, H]) => (window as any).begin(null, whole ? true : 'tiny', W, H, -1), [size === 'whole', W, H] as const); say(`${px}: ${await p.evaluate(() => (window as any).card())}`);
    for (const [name, v] of Object.entries(VIEWS)) {
      const cams = (n: number): number[][] => Array.from({ length: n }, (_, i) => [v[0], v[1] - 2.33 * (i + 1), v[2], v[3], v[4], 0, 0]);
      await p.evaluate((c) => (window as any).rest(c), [...v, 0, 0] as any); say(`${name}: at rest`);
      { const s = await p.evaluate(() => (window as any).still()) as Array<{ kind: string; units: number; ms: number }>; say(`${name}, the picture at rest, all its rays too, ${s.reduce((a, x) => a + x.ms, 0).toFixed(0)} ms in all: ${s.map((x) => `${x.kind} ${x.units.toFixed(0)} in ${x.ms.toFixed(0)}, ${((1e6 * x.ms) / Math.max(x.units, 1)).toPrecision(2)} a million`).join(' · ')}`); }
      const whole: string[] = []; for (const pace of (process.env.B9_PACES ?? '0,1,2,3,4,5,6,7,8').split(',').map(Number)) { const t = await p.evaluate(([c, k]) => { (window as any).pace(k); return (window as any).fast(c); }, [cams(60), pace] as const) as { ms: number; page: number }; whole.push(`${pace}: ${t.ms.toFixed(1)} ms (the page ${t.page.toFixed(1)})`); }
      say(`${name}, whole frames by pace: ${whole.join(' · ')}`);
      if (name === 'above' || name === 'side') for (const pace of [2, 5]) { const less: string[] = []; for (const what of ['', 'light', 'stars', 'veils', 'develop', 'show', 'before', '']) { const t = await p.evaluate(([c, k, what]) => { (window as any).pace(k); (window as any).without(what); return (window as any).fast(c); }, [cams(60), pace, what] as const) as { ms: number }; less.push(`${{ '': 'whole', before: 'the dust before the stars of the same frame' }[what] ?? `without ${what}`} ${t.ms.toFixed(1)}`); } await p.evaluate(() => (window as any).without('')); say(`${name}, pace ${pace}: ${less.join(' · ')}`); }
      if (name === 'low' || (name === 'close' && px !== '1916x1118')) continue;
      const parts = await p.evaluate(([c, times]) => { (window as any).pace(2); return (window as any).parts(c, times); }, [cams(16), angle ? 6 : 1] as const) as Array<{ part: string; ms: number }>;
      say(`${name}, part by part (pace 2), ${parts.reduce((a, x) => a + x.ms, 0).toFixed(1)} ms in all: ${parts.map((x) => `${x.part} ${x.ms.toFixed(2)}`).join(' · ')}`);
    }
    say(`the galaxy: ${JSON.stringify((await p.evaluate(() => (window as any).now()) as any).state?.times)}`); await p.close();
  }
} catch (e) { say(`failed: ${(e as Error).message}`); process.exitCode = 1; } finally { await b.close(); if (mine) rmSync(mine, { recursive: true, force: true }); }
