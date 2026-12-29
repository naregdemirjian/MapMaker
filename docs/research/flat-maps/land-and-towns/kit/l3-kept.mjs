// Step L3: are maps kept from before the same until they are painted on? Projects made by the build before are opened in
// both builds and photographed at three sizes; l3-kept.py compares the pictures point by point.
//   node l3-kept.mjs <app folder> <port> <out folder> <name before each picture> <projects folder> ...
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const [app, port, out, tag, ...folders] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await launch();
for (const [k, folder] of folders.entries()) {
  // (A copy, so that no build changes what the other opens.)
  const name = basename(folder), copy = join(out, `${name}-${tag}`);
  rmSync(copy, { recursive: true, force: true }); cpSync(folder, copy, { recursive: true });
  const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', String(Number(port) + k), '--projects', resolve(copy), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000), f = (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }; server.stdout.on('data', f); server.stderr.on('data', f); });
  const page = await newPage(browser, VIEWPORT);
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message.slice(0, 300)));
  try {
    await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
    await page.evaluate(async () => { const s = window.__mapmaker.store; if (!s.world) { const p = (await (await fetch('/api/projects')).json()); const list = Array.isArray(p) ? p : p.projects; await s.openProject(list[0].id); } });
    await page.waitForFunction(() => !!window.__mapmaker.store.world); await wait(page, 1200);
    // The flat map with ground, all of it, then nearer twice.
    const got = await page.evaluate(() => { const s = window.__mapmaker.store, flat = s.world.rows('map_space').find((r) => String(r.settings ?? '').includes('"ground"') || String(r.props ?? '').includes('"ground"')); return { space: s.spaceId, kind: s.world.get('map_space', s.spaceId)?.kind, flat: flat?.id ?? null, tiles: s.world.rows('flat_tile').length, things: s.world.rows('flat_thing').length }; });
    for (const [n, x, y, f] of [['1-whole', 0, 0, 1], ['2-near', -0.35, 0.2, 3.5], ['3-close', 0.35, 0.25, 9]]) {
      await page.evaluate(([x, y, f]) => {
        const m = window.__mapmaker, s = m.store, F = m.bench.flat, sp = s.world.get('map_space', s.spaceId), R = F.radiusOf(sp), w = JSON.parse(sp.flat ?? sp.settings ?? '{}').width ?? F.flatOf?.(sp)?.width;
        const W = F.flatOf ? F.flatOf(sp).width : w, at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [lon, lat] = F.lonLatOfPlan(x * W / 2, y * W / 2, R), c = s.camera; s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / (W / 1130 / f)) }); s.notify();
      }, [x, y, f]);
      const c = await page.getByTestId('map-canvas').boundingBox(); await page.mouse.move(c.x + 14, c.y + 14);
      for (let q = 0; q < 8; q++) { const t = page.getByTestId('toast-close').first(); if (!(await t.count())) break; await t.click().catch(() => {}); await wait(page, 120); }
      await wait(page, 1800); await page.getByTestId('map-canvas').screenshot({ path: join(out, `${name}-${n}-${tag}.png`) });
    }
    console.log(name, tag, JSON.stringify(got));
  } catch (e) { console.log(name, tag, String(e).slice(0, 500)); await page.screenshot({ path: join(out, `${name}-fault-${tag}.png`) }).catch(() => {}); }
  await page.close(); server.kill();
}
await browser.close();
