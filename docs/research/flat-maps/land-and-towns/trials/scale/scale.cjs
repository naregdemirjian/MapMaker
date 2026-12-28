// node scale.cjs <label> <cityKm> <millionsParam as in big-city.cjs> <port>
const { chromium } = require('/home/user/MapMaker/node_modules/playwright');
const { spawn, execSync } = require('node:child_process');
const { mkdirSync, rmSync, readFileSync, readdirSync, statSync } = require('node:fs');
const { join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const [label, km, mil, port] = [process.argv[2], +process.argv[3], +process.argv[4], +process.argv[5]];
const OUT = __dirname, PROJ = join(OUT, 'projects-' + label), T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1)}]`, ...a);
// every process below a pid, with resident memory
const tree = (root) => { const kids = {}, info = {}; for (const p of readdirSync('/proc')) { if (!/^\d+$/.test(p)) continue; try { const s = readFileSync(`/proc/${p}/status`, 'utf8'); const pp = /PPid:\s+(\d+)/.exec(s)[1], rss = +(/VmRSS:\s+(\d+)/.exec(s)?.[1] ?? 0); info[p] = { rss, cmd: readFileSync(`/proc/${p}/cmdline`, 'utf8') }; (kids[pp] ??= []).push(p); } catch {} } let sum = 0, rend = 0; const go = (p) => { sum += info[p]?.rss ?? 0; if (/--type=renderer/.test(info[p]?.cmd ?? '')) rend = Math.max(rend, info[p].rss); (kids[p] ?? []).forEach(go); }; go(String(root)); return { sum: Math.round(sum / 1024), rend: Math.round(rend / 1024) }; };
(async () => {
  rmSync(PROJ, { recursive: true, force: true }); mkdirSync(PROJ, { recursive: true });
  const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '/home/user/MapMaker/dist/server.mjs', '--port', String(port), '--projects', PROJ, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stderr.on('data', (d) => log('SERVER ERR', String(d).slice(0, 600))); srv.on('exit', (c, s) => log('server exit', c, s));
  await new Promise((ok) => srv.stdout.on('data', (d) => /http:\/\//.test(String(d)) && ok()));
  const bs = await chromium.launchServer(), browser = await chromium.connect(bs.wsEndpoint()), bpid = bs.process().pid;
  const page = await (await browser.newContext({ viewport: { width: 1916, height: 1118 }, deviceScaleFactor: 1 })).newPage();
  page.setDefaultTimeout(180000);
  page.on('pageerror', (e) => log('PAGE ERROR', String(e).slice(0, 400))); page.on('crash', () => log('PAGE CRASHED'));
  page.on('console', (m) => { if (m.type() === 'error') log('console', m.text().slice(0, 300)); });
  page.on('response', async (r) => { if (r.status() >= 400) log('HTTP', r.status(), r.url().slice(-80), (await r.text().catch(() => '')).slice(0, 300)); });
  let peak = { b: 0, r: 0, s: 0 }; const reset = () => { peak = { b: 0, r: 0, s: 0 }; };
  const iv = setInterval(() => { const b = tree(bpid), s = tree(srv.pid); peak.b = Math.max(peak.b, b.sum); peak.r = Math.max(peak.r, b.rend); peak.s = Math.max(peak.s, s.sum); }, 700);
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
  const mem = async (what) => { const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); const b = tree(bpid); log(`memory ${what}: JSHeapUsed ${Math.round(m.JSHeapUsedSize / 1e6)} MB, browser all ${b.sum} MiB, page process ${b.rend} MiB, server ${tree(srv.pid).sum} MiB; peaks since last: browser ${peak.b} page ${peak.r} server ${peak.s} MiB`); reset(); };
  const settle = async () => { const t = Date.now(); while (Date.now() - t < 120000) { await page.waitForTimeout(50); if (!await page.evaluate(() => window.__mapmaker.store.renderer.flatPainter.lastCity.pending)) return; } log('settle: still pending after 120 s'); };
  let ok = false;
  try {
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Scale'); await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-city').check(); await page.getByTestId('new-map-name').fill('Metropolis');
    await page.getByTestId('new-map-width').fill('100'); await page.getByTestId('new-map-height').fill('100');
    await page.getByTestId('new-map-create').click(); await page.getByTestId('map-canvas').waitFor();
    log('map size m', JSON.stringify(await page.evaluate(() => { const s = window.__mapmaker.store, f = JSON.parse(s.world.get('map_space', s.spaceId).settings); return f.flat ? [f.flat.width, f.flat.height] : Object.keys(f); })));
    await page.waitForTimeout(3000);
    await page.getByTestId('build-ground').click({ timeout: 8000 }).then(() => page.getByTestId('ground-make').click({ timeout: 8000 })).then(() => log('ground made')).catch((e) => log('no ground:', String(e).split('\n')[0]));
    await page.waitForTimeout(4000); await mem('empty map');
    const t0 = Date.now();
    const made = await page.evaluate(async ([km, millions]) => {
      const mm = window.__mapmaker, s = mm.store, flat = mm.bench.flat, H = km / 2, t0 = performance.now();
      let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const street = { cls: 'street', width: 8 }, main = { cls: 'main', width: 16 }, YEARS = [1700, 1800, 1850, 1900, 1950, 1980, 2000], cache = new Map();
      const props = (cls, h, y) => { const k = `${cls}|${h}|${y}`; let p = cache.get(k); if (!p) { p = { cls, built: y }; if (h) { p.height = h; p.sky = 1; } cache.set(k, p); } return p; };
      let buildings = 0, roads = 0, high = 0, batch = [], sq = 0;
      const flush = () => { if (!batch.length) return; s.execute((w) => flat.addThings(w, s.spaceId, batch, 'Make a part of the city', { packed: true })); batch = []; };
      const share = 0.4 * millions / 2;
      for (let ty = -H; ty < H; ty++) for (let tx = -H; tx < H; tx++) {
        const x0 = tx * 1000, y0 = ty * 1000, r = Math.hypot(tx + 0.5, ty + 0.5) / H, dens = Math.min(1, share * 2.2 * Math.exp(-r * r * 1.6) + share * 0.25), yr = YEARS[Math.min(6, Math.floor(r * 5.5))];
        for (let y = y0; y < y0 + 1000; y += 70) { batch.push({ kind: 'road', props: (Math.round(y / 70) % 14 === 0) ? main : street, geom: [x0, y, x0 + 1000, y] }); roads++; }
        for (let x = x0; x < x0 + 1000; x += 110) { batch.push({ kind: 'road', props: (Math.round(x / 110) % 9 === 0) ? main : street, geom: [x, y0, x, y0 + 1000] }); roads++; }
        for (let by = y0; by < y0 + 1000; by += 70) for (let bx = x0; bx < x0 + 1000; bx += 110) {
          if (rnd() > dens) continue;
          const tall = r < 0.12 && rnd() < 0.5;
          for (const side of [0, 1]) { let x = bx + 7; while (x < bx + 98) {
            const w = tall ? 22 + rnd() * 20 : 8 + rnd() * 7, d = tall ? 22 : 9 + rnd() * 5, y = side ? by + 64 - d : by + 6;
            if (x + w > bx + 104) break;
            let h = 0; if (r < 0.6 && rnd() < 0.5) { h = Math.round(8 + (tall ? 180 : 40) * (1 - r / 0.6) ** 2 * rnd()); high++; }
            batch.push({ kind: 'building', props: props(tall ? 'block' : 'house', h, yr), geom: [x, y, x + w, y, x + w, y + d, x, y + d] }); buildings++; x += w + (tall ? 6 : 1 + rnd() * 3);
          } }
        }
        if (++sq % 100 === 0) { flush(); await new Promise((ok) => setTimeout(ok, 0)); }
      }
      flush(); const built = (performance.now() - t0) / 1000; await s.queue;
      let chars = 0; for (const r of s.world.all('flat_chunk')) chars += r.data.length + r.head.length;
      return { buildings, roads, high, squares: s.world.all('flat_chunk').length, builtS: +built.toFixed(1), textMB: Math.round(chars / 1e6) };
    }, [km, mil]);
    log('MADE', JSON.stringify(made), 'made and saved in', ((Date.now() - t0) / 1000).toFixed(1), 's');
    await mem('after making');
    const files = []; const walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); f.isDirectory() ? walk(p) : files.push([p.slice(PROJ.length + 1), statSync(p).size]); } }; 
    walk(PROJ); log('FILES MB', files.filter((f) => f[1] > 1e5).map((f) => `${f[0]} ${(f[1] / 1e6).toFixed(0)}`).join('; '));
    { const f = files.find((f) => /project\.db$/.test(f[0])); const db = new DatabaseSync(join(PROJ, f[0]), { readOnly: true }); log('db', JSON.stringify(db.prepare('SELECT count(*) n, sum(length(data)+length(head)) c, max(length(data)) mx FROM flat_chunk').get()), 'journal', JSON.stringify(db.prepare('SELECT count(*) n FROM journal').get())); db.close(); }
    await page.keyboard.press('v');
    const box = await page.getByTestId('map-canvas').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const width = () => page.evaluate((w) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId)); const p = (x) => m.lonLatToPage(...F.lonLatOfPlan(x, 0, R))[0]; return w / (p(100) - p(0)) * 100; }, box.width);
    const views = async (tag) => { for (const [name, want] of [['whole', 0], ['10km', 10000], ['500m', 500]]) {
      const z0 = Date.now(); await page.getByTitle('Whole map', { exact: true }).click(); await page.waitForTimeout(300); await page.mouse.move(cx, cy);
      if (want) for (let i = 0; i < 80; i++) { const w = await width(); if (w <= want * 1.08) break; await page.mouse.wheel(0, w > want * 2 ? -360 : -60); await page.waitForTimeout(120); }
      await settle(); const zs = ((Date.now() - z0) / 1000).toFixed(1);
      await page.mouse.move(box.x + 30, box.y + 30); await page.waitForTimeout(400); await page.screenshot({ path: join(OUT, `${label}-${name}${tag}.png`) });
      await page.evaluate(() => { window.__fr = []; let last = performance.now(); const f = () => { const n = performance.now(); window.__fr.push(n - last); last = n; window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); });
      await page.mouse.move(cx, cy); await page.mouse.down({ button: 'middle' }); const c0 = await width(), at = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(0, 0, F.radiusOf(s.world.get('map_space', s.spaceId)))); }), p0 = await at(), s0 = Date.now(); let k = 0;
      while (Date.now() - s0 < 3000) { k++; await page.mouse.move(cx + Math.sin(k / 19) * 260, cy + Math.sin(k / 12) * 160); await page.waitForTimeout(8); }
      const secs = (Date.now() - s0) / 1000, p1 = await at(); const fr = await page.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__fr; }); await page.mouse.up({ button: 'middle' });
      log(`DRAG ${name}: view ${(c0 / 1000).toFixed(2)} km wide, ${(fr.length / secs).toFixed(0)} frames/s, slowest ${Math.max(...fr).toFixed(0)} ms, >50ms: ${fr.filter((x) => x > 50).length}, mouse steps ${k}, map moved at the end by ${Math.round(p1[0] - p0[0])},${Math.round(p1[1] - p0[1])} px; settled in ${zs} s;`, JSON.stringify(await page.evaluate(() => window.__mapmaker.store.renderer.flatPainter.lastCity)));
      await settle();
    } };
    await views(''); await mem('after looking');
    reset(); const r0 = Date.now(); await page.reload(); await page.waitForTimeout(500);
    await page.getByTestId('project-Scale').dblclick();
    let opened = false; for (let i = 0; i < 180; i++) { if (await page.evaluate(() => !!window.__mapmaker?.store?.renderer && window.__mapmaker.store.world?.all('flat_chunk').length > 0).catch(() => false)) { opened = true; break; } if (await page.getByText(/Invalid string|string or blob|not be opened|too large|too big|Unexpected end/i).first().isVisible().catch(() => false)) break; await page.waitForTimeout(250); }
    if (!opened) { log(`REOPEN FAILED after ${((Date.now() - r0) / 1000).toFixed(1)} s; page says:`, (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 700)); await page.screenshot({ path: join(OUT, `${label}-reopen-failed.png`) }); await mem('failed reopening'); }
    else { const el = () => ((Date.now() - r0) / 1000).toFixed(1), inS = el(); await page.getByText('Continue', { exact: true }).click(); await page.getByTestId('map-canvas').waitFor(); await settle(); const on = el(); await page.waitForTimeout(100); await page.getByTitle('Whole map', { exact: true }).click(); await page.waitForTimeout(250); await settle(); log(`REOPENED: project read ${inS} s, map on screen (where it was left) ${on} s, whole city drawn ${el()} s; squares`, await page.evaluate(() => window.__mapmaker.store.world.all('flat_chunk').length)); await page.waitForTimeout(500); await page.screenshot({ path: join(OUT, `${label}-reopened.png`) }); await mem('after reopening'); }
    ok = opened;
  } catch (e) { log('FAILED', String(e).slice(0, 700)); await mem('at failure').catch(() => {}); await page.screenshot({ path: join(OUT, `${label}-FAILED.png`), timeout: 10000 }).catch(() => {}); }
  clearInterval(iv); await browser.close().catch(() => {}); await bs.close().catch(() => {}); srv.kill(); log(ok ? 'STEP OK' : 'STEP NOT OK'); process.exit(0);
})();
