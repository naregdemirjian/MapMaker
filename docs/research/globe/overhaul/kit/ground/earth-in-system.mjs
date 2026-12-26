// How a planet that is the real Earth comes, in a system of one's own opened as the first globe: when it is seen, by which drawing, when its pictures are there. args { name, back }: the new system's name; the map to go back to at the end (the one that was open).
import { build } from 'esbuild'; import { resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '..', '..', '..', '..', '..', '..');
const MAKE = `
import { createSpaceMap, createWorld } from './src/domain/commands.ts';
import { addOwnBody } from './src/domain/own-system.ts';
import { linkMap } from './src/domain/links.ts';
export function make(s, name) {
  const run = (f) => s.execute((w) => f(w)), map = run((w) => createSpaceMap(w, name, 'solar', undefined, undefined, true));
  run((w) => addOwnBody(w, map, { kind: 'star', name: 'Sunna', star: 'G' }));
  const earth = run((w) => addOwnBody(w, map, { kind: 'planet', name: 'Terra', orbit: { au: 1, start: 100 }, radiusKm: 6371, color: '#4f86c6' })).id;
  const world = run((w) => createWorld(w, 'Terra', 6371.0088, 'natural-earth')); run((w) => linkMap(w, { spaceId: world, on: map, link: { kind: 'body', body: earth, name: 'Terra' } }));
  return { map, earth };
}`;
export default async ({ page, log, args }) => {
  const kit = await build({ stdin: { contents: MAKE, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'iife', globalName: '__earthin', platform: 'browser', target: 'es2022', write: false, define: { __APP_VERSION__: '"check"' } });
  await page.addScriptTag({ content: kit.outputFiles[0].text });
  const was = await page.evaluate((n) => { const s = window.__mapmaker.store, m = n ? s.world.all('map_space').find((x) => x.name === n) : null; return m?.id ?? s.spaceId; }, args.back ?? null);
  const w = await page.evaluate((n) => { const s = window.__mapmaker.store, r = window.__earthin.make(s, n); s.openMap(r.map); return r; }, args.name ?? `Earth ${Date.now()}`);
  await page.waitForTimeout(1500);
  await page.evaluate((id) => {
    const t0 = performance.now(), line = window.__line = [], was = {};
    const say = (k, v) => { if (was[k] !== v) { was[k] = v; line.push(`${((performance.now() - t0) / 1000).toFixed(2)} ${k}=${v}`); } };
    window.__lineOf = setInterval(() => {
      const v = window.__globe; say('ready', document.querySelector('[data-testid=globe-panel]')?.dataset.ready ?? 'no panel'); if (!v || !v.sys) return;
      say('at', v.at === id ? 'Terra' : String(v.at)); say('pictures', !!v.earthHigh); say('drawn', String(v.renderer.drawnBy)); say('seen', v.isSeen()); say('settled', v.settled());
      for (const p of v.renderer.programs()) if (/cities/.test(p.name)) say(p.name, p.done);
    }, 30);
  }, w.earth);
  if (!(await page.getByTestId('globe-panel').count())) { await page.getByTestId('view-button').click(); await page.getByTestId('view-globe').click(); }
  await page.waitForFunction(() => /^cities/.test(String(window.__globe?.renderer.drawnBy)) && window.__globe.settled(), null, { timeout: 120000, polling: 100 });
  await page.waitForTimeout(1500);
  // (Back to the map that was open: the project opens there next time, and the next run starts as this one did.)
  const line = await page.evaluate(() => { clearInterval(window.__lineOf); return window.__line; });
  if (was) { await page.evaluate((id) => window.__mapmaker.store.openMap(id), was); await page.waitForTimeout(4000); }
  log('earthin', line.join(' | '));
};
