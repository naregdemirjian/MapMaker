// (D3031) A galaxy while the camera moves, as a graphics card would show it, though there is none here: frames kept in the middle of a movement, and the finished picture of the same camera beside each.
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b9/moving.ts <folder> [galaxies, by commas] [movements, by commas] [tiny|whole] [1916x1118]
// Then: python3 docs/research/galaxy-look/b9/moving.py <folder> [<folder of the state before>]          (the numbers, and sheets to look at)
// B9_FAST: how many times as fast as the first guess for a card (1); B9_QUICK: the way of making a moving view's pictures; B9_KEEP: which frames are kept ("10,20,40"); B9_TRUE=0: without the finished pictures (they are there already);
// B9_PARTS=12: what each part of a frame costs here, over so many frames, and nothing else;
// B9_HOLES=120: over so many frames, whether each picture a moving view is made of has numbers alone (one that is none stays, and shows black), where not and why; and nothing else (B9_BROKEN=1: with a ray in the middle made to bring one, to see that it is found). B9_ANGLE=metal: with this machine's own graphics (a Mac);
// B9_PAGE: another page than moving-page.ts beside this file (the one of commit 7fe676bf, laid in a copy of the code before this step: the frames as they were);
// B9_STARS=0: without its single stars, whose light the haze has then (for the smooth light alone). B9_SKY=1: with the far sky (left out for the numbers: it is dimmed while the view turns). B9_HOME: where the browser keeps the galaxies it made, so that each is made once (a folder outside the repository); several runs may go side by side.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { cpSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NINE } from '../b8/nine.ts';

type Cam = [number, number, number, number, number, number, number];
const FPS = 60, DEGREE = 0.35;
/** Where a movement starts (none: as the galaxy opens), and the camera so many seconds on. A drag turns the view by 0.35 degrees a pixel. */
const drag = (across: number, up: number) => (c: Cam, t: number): Cam => [Math.max(-89.9, Math.min(89.9, c[0] + DEGREE * up * t)), c[1] - DEGREE * across * t, ...c.slice(2)] as Cam;
/** What a hand does: pixels of drag a second (a slow look round, a usual turn, the fastest throw); a wheel; a view pushed aside. */
export const MOVES: Record<string, { from?: (c: Cam) => Cam; at: (c: Cam, t: number) => Cam; keep: number[] }> = {
  slow: { at: drag(100, 20), keep: [30, 60] },
  turn: { at: drag(400, 60), keep: [15, 30, 45] },
  throw: { at: drag(1500, 200), keep: [6, 12, 20] },
  down: { from: (c) => [40, c[1], ...c.slice(2)] as Cam, at: drag(0, -300), keep: [10, 20, 30] },
  side: { from: (c) => [4, c[1], 0.3, ...c.slice(3)] as Cam, at: drag(400, 0), keep: [15, 30, 45] },
  low: { from: (c) => [14, c[1], 0.3, ...c.slice(3)] as Cam, at: drag(300, -30), keep: [15, 30, 45] },
  wheel: { at: (c, t) => [c[0], c[1], c[2] + 0.25 * Math.floor(1 + t * 12), ...c.slice(3)] as Cam, keep: [10, 25, 40] },
  out: { from: (c) => [c[0], c[1], 2.4, ...c.slice(3)] as Cam, at: (c, t) => [c[0], c[1], c[2] - 0.25 * Math.floor(1 + t * 12), ...c.slice(3)] as Cam, keep: [10, 25, 40] },
  close: { from: (c) => [50, c[1], 2.4, 14000, 9000, 0, 0], at: drag(300, 40), keep: [15, 30, 45] },
  // a hand that only just begins to turn it (a hundredth of a degree a frame): each frame is to look as the picture at rest before it
  nudge: { at: (c, t) => [c[0], c[1] - 0.6 * t, ...c.slice(2)] as Cam, keep: [0, 1, 2, 3, 5, 8, 15] },
  nudgeside: { from: (c) => [4, c[1], 0.3, ...c.slice(3)] as Cam, at: (c, t) => [c[0], c[1] - 0.6 * t, ...c.slice(2)] as Cam, keep: [0, 1, 2, 3, 5, 8, 15] },
  // a turn that is let go of after a third of a second: the last frame of it, and those after
  stop: { at: (c, t) => drag(400, 60)(c, Math.min(t, 1 / 3)), keep: [18, 19, 20, 22, 24, 26, 28, 32, 36, 44] },
  stopside: { from: (c) => [4, c[1], 0.3, ...c.slice(3)] as Cam, at: (c, t) => drag(400, 0)(c, Math.min(t, 1 / 3)), keep: [18, 19, 20, 22, 24, 26, 28, 32, 36, 44] },
};
/** The nine, and those the app makes at once ("Make one now"), by two lots. */
const ALL: typeof NINE = { ...NINE, new: { of: { of: 'studio' }, views: ['50,-60,0'] }, new2: { of: { of: 'studio', seeds: { look: 7 } }, views: ['50,-60,0'] } };
const [into, whose = 'milkyway', which = 'turn', size = 'tiny', px = '1916x1118'] = process.argv.slice(2), [W, H] = px.split('x').map(Number), home = process.env.B9_HOME ?? '/tmp/b9-home', page = 'http://127.0.0.1:4591/';
mkdirSync(into, { recursive: true });
const code = (await build({ entryPoints: [process.env.B9_PAGE ?? join(import.meta.dirname, 'moving-page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
try {
  for (const name of whose.split(',')) {
    // (a browser of its own for each run, begun with what the last one that made this galaxy kept)
    const kept = join(home, `${name}-${size}`), mine = join(home, `run-${process.pid}-${name}`), there = existsSync(kept); mkdirSync(home, { recursive: true }); if (there) cpSync(kept, mine, { recursive: true });
    const b = await chromium.launchPersistentContext(mine, { channel: 'chrome', headless: !process.env.B9_ANGLE, args: process.env.B9_ANGLE ? [`--use-angle=${process.env.B9_ANGLE}`, '--ignore-gpu-blocklist'] : [] }); await b.route(page, (r) => r.fulfill({ contentType: 'text/html', body: '<body>' }));
    const p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => console.log(`${name}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`${name}: ${m.text().slice(0, 400)}`); });
    await p.goto(page); await p.evaluate((o) => { (window as any).LIVE = o; }, JSON.parse(process.env.B9_LIVE ?? '{}')); await p.addScriptTag({ content: code });
    const { of, views } = ALL[name], v = views[0].split(',').map(Number), start = [0, 1, 2, 3, 4, 5, 6].map((i) => v[i] ?? 0) as Cam, quick = process.env.B9_QUICK === undefined ? undefined : Number(process.env.B9_QUICK);
    await p.evaluate(([of, size, W, H, quick, sky, stars]) => (window as any).begin(of, size === 'whole' ? true : 'tiny', W, H, quick ?? undefined, sky, stars), [of, size, W, H, quick ?? null, process.env.B9_SKY === '1', process.env.B9_STARS !== '0'] as const);
    const rest = async (c: Cam): Promise<{ rgb: string; ms: number }> => p.evaluate((c) => (window as any).rest(c), c);
    for (const move of which.split(',')) {
      const m = MOVES[move], c0 = m.from?.(start) ?? start, keep = process.env.B9_KEEP?.split(',').map(Number) ?? m.keep, cams = Array.from({ length: Math.max(...keep) + 1 }, (_, n) => m.at(c0, (n + 1) / FPS)), t0 = Date.now();
      if (process.env.B9_HOLES) { await rest(c0); console.log(`${name} ${move} (${await p.evaluate(() => (window as any).card())}):\n  ${(await p.evaluate((c) => (window as any).holes(c.cams, 3, c.broken), { cams: Array.from({ length: Number(process.env.B9_HOLES) }, (_, n) => m.at(c0, (n + 1) / FPS)), broken: !!process.env.B9_BROKEN }) as string[]).join('\n  ')}`); continue; }
      if (process.env.B9_PARTS) { await rest(c0); const l = await p.evaluate((c) => (window as any).parts(c), cams.slice(0, Number(process.env.B9_PARTS))) as Array<{ part: string; ms: number }>; console.log(`${name} ${move}: ${l.reduce((a, x) => a + x.ms, 0).toFixed(1)} ms a frame\n${l.map((x) => `  ${x.ms.toFixed(1).padStart(7)}  ${x.part}`).join('\n')}`); continue; }
      const first = await rest(c0), t1 = Date.now(), got = await p.evaluate(([cams, keep, fast]) => (window as any).frames(cams, keep, fast), [cams, keep, Number(process.env.B9_FAST ?? 1)] as const) as Array<{ n: number; rgb: string; of: string }>, t2 = Date.now();
      writeFileSync(join(into, `${name}-${move}-start.rgb`), Buffer.from(first.rgb, 'base64'));
      for (const g of got) { writeFileSync(join(into, `${name}-${move}-${g.n}-seen.rgb`), Buffer.from(g.rgb, 'base64')); writeFileSync(join(into, `${name}-${move}-${g.n}.json`), JSON.stringify({ W, H, cam: cams[g.n], before: g.n ? cams[g.n - 1] : c0, ...JSON.parse(g.of) })); }
      for (const g of got) { const file = join(into, `${name}-${move}-${g.n}-true.rgb`); if (process.env.B9_TRUE === '0' || (process.env.B9_TRUE !== '1' && existsSync(file))) continue; writeFileSync(file, Buffer.from((await rest(cams[g.n])).rgb, 'base64')); }
      console.log(`${name} ${move}: at rest ${((t1 - t0) / 1000).toFixed(1)} s, ${cams.length} frames ${((t2 - t1) / 1000).toFixed(1)} s, the true ones ${((Date.now() - t2) / 1000).toFixed(1)} s`);
    }
    if (!there) await p.evaluate(() => (window as any).laid());
    await b.close(); if (!there && !existsSync(kept)) renameSync(mine, kept); else rmSync(mine, { recursive: true, force: true });
  }
} catch (e) { console.log(e); process.exitCode = 1; }
