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
/** (B9_CHANGED) Ways to change the rays from the side, to find what of them takes so long. */
const CHANGED: any[] = [
  { name: 'as it is' }, { name: 'counted', count: true }, { name: 'rays 4 by 2', pace: { side: [4, 2] } }, { name: 'rays 4 by 2, counted', pace: { side: [4, 2] }, count: true }, { name: 'rays 2 by 4', pace: { side: [2, 4] } }, { name: 'rays 8 by 8', pace: { side: [8, 8] } },
  { name: 'no raised gas', edits: [['float bare = rho;', 'float bare = rho; if (false) {'], ['if (isnan(rho)) rho = bare;', '}']] }, { name: 'its finest level', values: { u_fine: 0 } }, { name: 'its second level', values: { u_fine: 1 } }, { name: 'its third level', values: { u_fine: 2 } },
  { name: 'three pictures', edits: [['o_m0 = vec4(m0, high); o_m1 = vec4(m1, 1.0); o_m2 = vec4(m2, 1.0);', 'o_m0 = o_m1 = o_m2 = vec4(0.5);']] }, { name: 'the smooth light not told apart', edits: [['{ vec3 J = (L + Y - had) / max(0.5 * (T + k0), 1e-3); float S = 0.70710678 / max(0.5 * (a.s2 + g.s2), 1e-3), c0 = 0.5 - 0.5 * on * area(e2 * S), c1 = 0.5 - 0.5 * on * area(f2 * S); m0 += J; m1 += J * (0.5 * (c0 + c1)); m2 += J * ((c0 * c0 + c0 * c1 + c1 * c1) / 3.0); }', '']] }, { name: 'no guards', edits: [['if (nought(vec4(rho))) rho = bare;', ''], ['  if (nought(o_light) ||', '  if (false && nought(o_light) ||']] },
  { name: 'the dust alone', edits: [['vec4 l = off(m.xy) ? vec4(0.0) : textureLod(u_light, onMap(m.xy), 0.0), hz = off(m.xy) ? vec4(0.0) : textureLod(u_haze, onMap(m.xy), 0.0);', 'vec4 l = vec4(0.0), hz = l;'], ['vec3 y = layer(vec3(A, A, p.z), vec3(B, B, q.z), vec3(u_old.x, 0.9, max(l.z * u_unit, 0.02)));', 'vec3 y = vec3(0.0);'], ['vec3 j = (l.x * (0.78 * y.x + 0.22 * y.y) * mix(u_in, u_out, clamp((r - u_old.y) / u_old.z, 0.0, 1.0)) + l.y * y.z * u_body) * mix(u_left[i], u_left[i + 1], few) + u_heart * cusp(p, q);', 'vec3 j = vec3(0.0);'], ['vec4 u = bell(vec4(e, A, A, A), vec4(f, B, B, B), vec4(s, fl * u_deep.xyz));', 'vec4 u = vec4(bell(e, f, s), 0.0, 0.0, 0.0);']] }, { name: 'at most 120 steps', edits: [['const int MOST = 420;', 'const int MOST = 120;']] }, { name: 'a pixel of 1.43 less', values: {}, edits: [['uniform float u_unit, u_least;', 'uniform float u_unit, u_leas; float u_least = 0.0;'], ['  o_light = vec4(0.0);', '  u_least = 0.0415; o_light = vec4(0.0);']] }, { name: 'as it is again' },
];
const VIEWS: Record<string, readonly number[]> = { above: [57, -95, 0], aslant: [32, -95, 0], close: [50, -60, 2.4, 14000, 9000], low: [14, -80, 0.3], side: [4, -80, 0.3] };
const code = (await build({ entryPoints: [join(import.meta.dirname, 'cost-page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
const kept = home && join(home, `milkyway-${size}`), mine = home ? join(home, `run-${process.pid}-cost`) : ''; if (kept && existsSync(kept)) cpSync(kept, mine, { recursive: true });
const b = await chromium.launchPersistentContext(mine, { channel: 'chrome', headless: !angle, args: angle ? [`--use-angle=${angle}`, '--ignore-gpu-blocklist'] : [] });
try {
  await b.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<body>' }));
  for (const px of (process.env.B9_SIZES ?? '1916x1118,2688x1568').split(',')) {
    const [W, H] = px.split('x').map(Number), p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => say(`error: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall/.test(m.text()))) say(m.text().slice(0, 600)); });
    await p.goto(url); await p.addScriptTag({ content: code }); await p.evaluate(([whole, W, H]) => (window as any).begin(null, whole ? true : 'tiny', W, H, -1), [size === 'whole', W, H] as const); say(`${px}: ${await p.evaluate(() => (window as any).card())}`);
    for (const [name, v] of Object.entries(VIEWS).filter(([k]) => (process.env.B9_VIEWS ?? k).split(',').includes(k))) { await p.evaluate((c) => (window as any).rest(c), [...v, 0, 0, 0, 0].slice(0, 7) as any); for (const l of await p.evaluate(([n, k]) => (window as any).costs(n, k), [angle ? 6 : 1, PACES[name] ?? PACES.all] as const) as string[]) say(`${name}, ${l}`); if (process.env.B9_CHANGED && (name === 'low' || name === 'side')) for (const l of await p.evaluate(([n, ways]) => (window as any).changed('low', n, 2, ways), [angle ? 4 : 1, CHANGED] as const) as string[]) say(`${name}, low: ${l}`); if (name === 'above' || name === 'close') for (const l of await p.evaluate(() => (window as any).beside()) as string[]) say(`${name}, beside: ${l}`); }
    await p.close();
  }
} catch (e) { say(`failed: ${(e as Error).message}`); process.exitCode = 1; } finally { await b.close(); if (mine) rmSync(mine, { recursive: true, force: true }); }
