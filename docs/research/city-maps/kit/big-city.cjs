// The speed trial at city size (D428 to D430): a city of 50 × 50 km with 2.3 million buildings and 62,500 roads is
// made in the built app in a test browser (1,916 × 1,118), and its tools are timed: zooming and dragging in the three
// looks, the years, Find, a house chosen and deleted, the side view, Skyline, a stroke of the ground, the exports,
// the project opened again. For each: the time, and the longest stretch the app did not answer.
//   npm run build
//   NODE_PATH=node_modules node docs/research/city-maps/kit/big-city.cjs . <out folder> [millions, 2] [sections]
// Sections (none: all): profG,profF,profH,profT,profY,plain,heights,tilt,years,choose,find,side,skyline,ground,
// export,exportPart,reopen. About 25 minutes for all; headless, so without a graphics card.
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const { mkdirSync, rmSync } = require('node:fs');
const { join } = require('node:path');
(async () => {
const APP = process.argv[2], OUT = process.argv[3], MILLIONS = Number(process.argv[4] ?? 2), ONLY = (process.argv[5] ?? '').split(',').filter(Boolean);
const PROJECTS = join(OUT, 'projects-big');
rmSync(PROJECTS, { recursive: true, force: true }); mkdirSync(PROJECTS, { recursive: true });
const port = 4451;
const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(APP, 'dist', 'server.mjs'), '--port', String(port), '--projects', PROJECTS, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
await new Promise((ok, fail) => { const t = setTimeout(() => fail(new Error('no start')), 20000); srv.stdout.on('data', (d) => { if (/listening|http:\/\//i.test(String(d))) { clearTimeout(t); ok(); } }); srv.stderr.on('data', (d) => process.stderr.write(d)); });
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1916, height: 1118 }, deviceScaleFactor: 1 })).newPage();
page.setDefaultTimeout(120000);
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const shot = async (name) => { await page.waitForTimeout(300); await page.screenshot({ path: join(OUT, `big-${name}.png`) }); };
const settle = async () => { for (let k = 0; k < 600; k++) { await page.waitForTimeout(50); const p = await page.evaluate(() => window.__mapmaker.store.renderer.flatPainter.lastCity.pending); if (!p) break; } await page.waitForTimeout(150); };
const painter = () => page.evaluate(() => { const p = window.__mapmaker.store.renderer.flatPainter; return { under: +p.lastMs.toFixed(0), shapes: +p.shapesMs.toFixed(0), top: +p.topMs.toFixed(0), mode: p.lastCity.mode, made: p.lastCity.made, makeMs: +p.lastCity.makeMs.toFixed(0) }; });
const txt = async (id) => (await page.getByTestId(id).count()) ? (await page.getByTestId(id).first().innerText()).replace(/\s+/g, ' ') : '(none)';
const mem = () => page.evaluate(() => Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6));
// The longest stretch the page did not answer, since the last call.
const longReset = () => page.evaluate(() => { if (!window.__lt) { window.__lt = { max: 0, sum: 0 }; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lt.max = Math.max(window.__lt.max, e.duration); window.__lt.sum += e.duration; } }).observe({ entryTypes: ['longtask'] }); } window.__lt.max = 0; window.__lt.sum = 0; });
const longRead = async () => { await page.waitForTimeout(120); return page.evaluate(() => `longest block ${Math.round(window.__lt.max)} ms, blocked in all ${Math.round(window.__lt.sum)} ms`); };
const timed = async (label, fn) => { await longReset(); const t0 = Date.now(); let r; try { r = await fn(); } catch (e) { console.log(`  ${label}: FAILED ${String(e).slice(0, 300)}`); return; } const ms = Date.now() - t0; console.log(`  ${label}: ${ms} ms; ${await longRead()}${r !== undefined ? '; ' + (typeof r === 'string' ? r : JSON.stringify(r)) : ''}`); };
const section = async (name, fn) => { if (ONLY.length && !ONLY.includes(name)) return; console.log(`== ${name}`); try { await fn(); } catch (e) { console.log(`   SECTION FAILED: ${String(e).slice(0, 400)}`); await page.screenshot({ path: join(OUT, `big-FAILED-${name}.png`) }).catch(() => {}); await page.keyboard.press('Escape').catch(() => {}); } console.log(`   heap ${await mem()} MB, errors ${errors.length}`); };
try {
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill('City size');
  await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-earth').waitFor();
  await page.getByTestId('new-map-city').check();
  await page.getByTestId('new-map-name').fill('Metropolis');
  await page.getByTestId('new-map-width').fill('50'); await page.getByTestId('new-map-height').fill('50');
  await page.getByTestId('new-map-create').click();
  await page.getByTestId('map-canvas').waitFor();
  await page.getByTestId('build-ground').click(); await page.getByTestId('ground-make').click(); await page.waitForTimeout(3000);
  const t0 = Date.now();
  const made = await page.evaluate(async (millions) => {
    const mm = window.__mapmaker, s = mm.store, flat = mm.bench.flat;
    let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const street = { cls: 'street', width: 8 }, main = { cls: 'main', width: 16 };
    const YEARS = [1700, 1800, 1850, 1900, 1950, 1980, 2000];
    const cache = new Map();
    const props = (cls, h, y) => { const k = `${cls}|${h}|${y}`; let p = cache.get(k); if (!p) { p = { cls, built: y }; if (h) { p.height = h; p.sky = 1; } cache.set(k, p); } return p; };
    let buildings = 0, roads = 0, high = 0, batch = [];
    const flush = () => { if (!batch.length) return; s.execute((w) => flat.addThings(w, s.spaceId, batch, 'Make a part of the city', { packed: true })); batch = []; };
    const share = 0.4 * millions / 2;
    for (let ty = -25; ty < 25; ty++) {
      for (let tx = -25; tx < 25; tx++) {
        const x0 = tx * 1000, y0 = ty * 1000, r = Math.hypot(tx + 0.5, ty + 0.5) / 25;
        const dens = Math.min(1, share * 2.2 * Math.exp(-r * r * 1.6) + share * 0.25);
        const yr = YEARS[Math.min(YEARS.length - 1, Math.floor(r * 5.5))];
        for (let y = y0; y < y0 + 1000; y += 70) { batch.push({ kind: 'road', props: (Math.round(y / 70) % 14 === 0) ? main : street, geom: [x0, y, x0 + 1000, y] }); roads++; }
        for (let x = x0; x < x0 + 1000; x += 110) { batch.push({ kind: 'road', props: (Math.round(x / 110) % 9 === 0) ? main : street, geom: [x, y0, x, y0 + 1000] }); roads++; }
        for (let by = y0; by < y0 + 1000; by += 70) for (let bx = x0; bx < x0 + 1000; bx += 110) {
          if (rnd() > dens) continue;
          const tall = r < 0.12 && rnd() < 0.5;
          for (const side of [0, 1]) {
            let x = bx + 7;
            while (x < bx + 110 - 12) {
              const w = tall ? 22 + rnd() * 20 : 8 + rnd() * 7, d = tall ? 22 : 9 + rnd() * 5, y = side ? by + 70 - 6 - d : by + 6;
              if (x + w > bx + 104) break;
              // Heights as a skyline gives them: half the buildings within the reach rise, more toward the middle.
              let h = 0; if (r < 0.6 && rnd() < 0.5) { h = Math.round(8 + (tall ? 180 : 40) * (1 - r / 0.6) ** 2 * rnd()); high++; }
              batch.push({ kind: 'building', props: props(tall ? 'block' : 'house', h, yr), geom: [x, y, x + w, y, x + w, y + d, x, y + d] }); buildings++;
              x += w + (tall ? 6 : 1 + rnd() * 3);
            }
          }
        }
      }
      if ((ty + 25) % 2 === 1) { flush(); await new Promise((ok) => setTimeout(ok, 0)); }
    }
    flush();
    await s.queue;
    return { buildings, roads, high, squares: s.world.all('flat_chunk').length, rows: s.world.all('flat_thing').length };
  }, MILLIONS);
  console.log('made', JSON.stringify(made), 'in', ((Date.now() - t0) / 1000).toFixed(0), 's; heap MB', await mem());
  await page.keyboard.press('v');
  const b = await page.getByTestId('map-canvas').boundingBox();
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  const home = async () => { await page.getByTitle('Whole map', { exact: true }).click(); await page.waitForTimeout(250); };
  const zoomTo = async (steps) => { await home(); await page.mouse.move(cx, cy); for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, -360); await page.waitForTimeout(120); } await settle(); };
  const mouseOff = () => page.mouse.move(b.x + 30, b.y + 30);
  const year = async (y) => { await page.evaluate((y) => { const mm = window.__mapmaker; mm.store.setTime(mm.bench.gregorian.parse(`${y}-06-01`).instant); }, y); };
  const drag = async (label) => {
    await page.evaluate(() => { window.__frames = 0; window.__long = 0; let last = performance.now(); const f = () => { const n = performance.now(); if (n - last > 50) window.__long++; last = n; window.__frames++; window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); });
    await page.mouse.move(cx, cy); await page.mouse.down({ button: 'middle' });
    const s0 = Date.now();
    for (let k = 1; k <= 120; k++) { await page.mouse.move(cx + Math.sin(k / 19) * 260, cy + Math.sin(k / 12) * 160); await page.waitForTimeout(8); }
    const secs = (Date.now() - s0) / 1000;
    await page.mouse.up({ button: 'middle' });
    const r = await page.evaluate(() => { cancelAnimationFrame(window.__raf); return [window.__frames, window.__long]; });
    console.log(`  dragging ${label}: ${(r[0] / secs).toFixed(0)} frames a second, ${r[1]} frames longer than 50 ms, ${JSON.stringify(await painter())}`);
    await settle();
  };
  const STEPS = [0, 2, 4, 5, 6, 8];
  const round = async (label, pic) => { for (const st of STEPS) { await timed(`${label}: to zoom step ${st}`, async () => { await zoomTo(st); return painter(); }); await drag(`${label}, step ${st}`); if (pic && [0, 4, 6].includes(st)) { await mouseOff(); await shot(`${pic}-step${st}`); } } };


  // A profile of the page while the map is dragged: where the time goes.
  const profile = async (label, fn) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
    await fn();
    const { profile: pr } = await cdp.send('Profiler.stop'); await cdp.detach();
    const self = new Map(); const dt = pr.timeDeltas, byId = new Map(pr.nodes.map((n) => [n.id, n]));
    let total = 0;
    pr.samples.forEach((id, i) => { const n = byId.get(id), k = `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber}`; self.set(k, (self.get(k) || 0) + (dt[i] || 0)); total += dt[i] || 0; });
    const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 22).map(([k, v]) => `${k} ${(v / 1000).toFixed(0)}ms`).join(', ');
    console.log(`  profile ${label} (${(total / 1000).toFixed(0)} ms): ${top}`);
    if (process.env.PROF_TREE) {
      const parent = new Map(); pr.nodes.forEach((n) => (n.children || []).forEach((c) => parent.set(c, n.id)));
      const incl = new Map();
      pr.samples.forEach((id, i) => { const seen = new Set(); for (let at = id; at !== undefined; at = parent.get(at)) { const n = byId.get(at), k = `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber}`; if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + (dt[i] || 0)); } } });
      console.log('  inclusive: ' + [...incl].sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, v]) => `${k} ${(v / 1000).toFixed(0)}`).join(', '));
    }
  };
  await section('profH', async () => { await home(); await page.getByTestId('flat-heights').check(); await zoomTo(4); await profile('heights step 4', () => drag('heights 4')); await zoomTo(5); await profile('heights step 5', () => drag('heights 5')); });
  await section('profT', async () => { await home(); await page.getByTestId('flat-heights').check(); await page.getByTestId('flat-tilt').check(); await zoomTo(4); await profile('tilted step 4', () => drag('tilted 4')); await zoomTo(6); await profile('tilted step 6', () => drag('tilted 6')); await page.getByTestId('flat-tilt').uncheck(); });

  await section('profG', async () => {
    await zoomTo(4);
    await page.getByTestId('build-ground').click(); await page.getByTestId('ground-mode-brush').click().catch(() => {}); await page.waitForTimeout(200);
    await profile('a brush stroke and its undo', async () => {
      await timed('a brush stroke', async () => { await page.mouse.move(cx - 200, cy); await page.mouse.down(); await page.mouse.move(cx + 200, cy + 50, { steps: 12 }); await page.mouse.up(); await page.evaluate(() => window.__mapmaker.store.queue); await settle(); });
      await timed('undone', async () => { await page.keyboard.press('Control+z'); await page.evaluate(() => window.__mapmaker.store.queue); await settle(); });
    });
    await page.getByTestId('tool-select').click().catch(() => {});
  });
  await section('profF', async () => {
    await home();
    await timed('open Find', async () => { await page.getByTestId('build-find').click(); await page.getByTestId('find-what').waitFor(); });
    await timed('buildings', async () => { await page.getByTestId('find-what').selectOption('building'); await page.waitForTimeout(100); return txt('find-count'); });
    await timed('20 m high or more', async () => { await page.getByTestId('find-highMin').fill('20'); await page.waitForTimeout(100); return txt('find-count'); });
    await timed('built before 1900 too', async () => { await page.getByTestId('find-builtBefore').fill('1900'); await page.waitForTimeout(100); return txt('find-count'); });
    await timed('choose them', async () => { await page.getByTestId('find-choose').click(); await page.waitForTimeout(100); await settle(); });
    await timed('ground above 40 m (new question)', async () => { await page.getByTestId('find-highMin').fill(''); await page.getByTestId('find-builtBefore').fill(''); await page.getByTestId('find-groundMin').fill('40'); await page.waitForTimeout(100); return txt('find-count'); });
    await timed('ground above 45 m', async () => { await page.getByTestId('find-groundMin').fill('45'); await page.waitForTimeout(100); return txt('find-count'); });
    await page.getByTestId('find-groundMin').fill('');
    await timed('within 30 m of a main road', async () => { await page.getByTestId('find-near-within').fill('30'); await page.waitForTimeout(100); await page.getByTestId('find-near-kind').selectOption('main'); await page.waitForTimeout(100); return txt('find-count'); });
    await page.keyboard.press('Escape'); await page.getByTestId('tool-select').click().catch(() => {});
  });

  await section('profY', async () => {
    await zoomTo(0);
    await profile('years from far, straight after making', async () => { for (const y of (process.env.PROF_TREE ? [1750, 1900] : [1750, 1900, 1960, 2020, 1900, 1960, 1750])) await timed(`year ${y}`, async () => { await year(y); await page.waitForTimeout(60); await settle(); return painter(); }); });
  });
  await section('plain', async () => { await round('plain', '1-plain'); });
  await section('heights', async () => {
    await home();
    await timed('heights on (whole city)', async () => { await page.getByTestId('flat-heights').check(); await settle(); return painter(); });
    await round('heights', '2-heights');
    await zoomTo(5);
    await timed('hour changed at step 5', async () => { await page.getByTestId('flat-hour').selectOption('17'); await settle(); return painter(); });
  });
  await section('tilt', async () => {
    await home();
    await timed('tilt on (whole city)', async () => { await page.getByTestId('flat-tilt').check(); await settle(); return painter(); });
    await round('tilted', '3-tilted');
    await timed('tilt off', async () => { await page.getByTestId('flat-tilt').uncheck(); await settle(); });
  });
  await section('years', async () => {
    for (const st of [0, 4, 6]) {
      await zoomTo(st);
      for (const y of [1750, 1900, 1960, 2020, 1900]) await timed(`year ${y} at step ${st}`, async () => { await year(y); await page.waitForTimeout(60); await settle(); return painter(); });
      await drag(`in 1900, step ${st}`);
      if (st !== 6) { await mouseOff(); await shot(`4-year1900-step${st}`); }
    }
    await year(2020); await settle();
  });
  await section('choose', async () => {
    await zoomTo(8); await page.getByTestId('tool-select').click().catch(() => {});
    const at = await page.evaluate(() => { const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat; const t = F.thingsIn(s.world, s.spaceId, [-60, -60, 60, 60]).find((t) => t.kind === 'building'); const g = t.geom; return [(g[0] + g[4]) / 2, (g[1] + g[5]) / 2, t.id]; });
    console.log('  a house at', JSON.stringify(at));
    // Where on the screen: by the store's own view if it says, else try the middle.
    await timed('click to choose', async () => { await page.mouse.click(cx + 3, cy + 3); await page.waitForTimeout(100); return page.evaluate(() => JSON.stringify(window.__mapmaker.store.selection).slice(0, 120)); });
    await mouseOff(); await shot('5-chosen');
    await timed('Delete', async () => { await page.keyboard.press('Delete'); await page.evaluate(() => window.__mapmaker.store.queue); await settle(); });
    await timed('undo', async () => { await page.keyboard.press('Control+z'); await page.evaluate(() => window.__mapmaker.store.queue); await settle(); });
    await timed('box over many (Shift-drag)', async () => { await page.keyboard.down('Shift'); await page.mouse.move(cx - 500, cy - 300); await page.mouse.down(); await page.mouse.move(cx + 500, cy + 300, { steps: 8 }); await page.mouse.up(); await page.keyboard.up('Shift'); await page.waitForTimeout(100); return page.evaluate(() => { const s = window.__mapmaker.store; return 'chosen ' + (s.flatMany?.length ?? s.selectionMany?.length ?? JSON.stringify(Object.keys(s).filter((k) => /many/i.test(k)))); }); });
    await page.keyboard.press('Escape');
  });
  await section('find', async () => {
    await home();
    await timed('open Find', async () => { await page.getByTestId('build-find').click(); await page.getByTestId('find-what').waitFor(); });
    await timed('buildings', async () => { await page.getByTestId('find-what').selectOption('building'); await page.waitForTimeout(100); return txt('find-count'); });
    await timed('20 m high or more', async () => { await page.getByTestId('find-highMin').fill('20'); await page.waitForTimeout(100); return txt('find-count'); });
    await timed('built before 1900 too', async () => { await page.getByTestId('find-builtBefore').fill('1900'); await page.waitForTimeout(100); return txt('find-count'); });
    await timed('choose them', async () => { await page.getByTestId('find-choose').click(); await page.waitForTimeout(100); await settle(); });
    await mouseOff(); await shot('6-found');
    await timed('ground above 40 m (new question)', async () => { await page.getByTestId('find-highMin').fill(''); await page.getByTestId('find-builtBefore').fill(''); await page.getByTestId('find-groundMin').fill('40'); await page.waitForTimeout(100); return txt('find-count'); });
    await page.getByTestId('find-groundMin').fill('');
    await page.keyboard.press('Escape'); await page.getByTestId('tool-select').click().catch(() => {});
  });
  await section('side', async () => {
    await zoomTo(3);
    await page.getByTestId('build-skyline').click(); await page.getByTestId('skyline-side').click(); await page.waitForTimeout(200);
    await timed('a side view across the screen', async () => { await page.mouse.move(cx - 450, cy + 40); await page.mouse.down(); await page.mouse.move(cx + 450, cy + 40, { steps: 8 }); await page.mouse.up(); await page.getByTestId('flat-side-said').waitFor(); return txt('flat-side-said'); });
    await shot('7-side');
    await timed('within 200 m', async () => { await page.getByTestId('flat-side-band').fill('200'); await page.waitForTimeout(150); return txt('flat-side-said'); });
    await page.getByTestId('flat-side-close').click().catch(() => {});
    await page.keyboard.press('Escape');
  });
  await section('skyline', async () => {
    await zoomTo(2);
    await page.getByTestId('build-skyline').click(); await page.waitForTimeout(200);
    await page.getByTestId('skyline-height').fill('200'); await page.getByTestId('skyline-reach').fill('3000');
    await timed('a peak set (3 km reach)', async () => { await page.mouse.click(cx + 200, cy + 100); await Promise.race([page.getByTestId('skyline-made').waitFor({ timeout: 60000 }), page.getByTestId('skyline-error').waitFor({ timeout: 60000 })]).catch(() => {}); return (await txt('skyline-made')) + ' | ' + (await txt('skyline-error')) + ' | ' + (await txt('skyline-peaks')); });
    await timed('kept', async () => { await mouseOff(); await page.keyboard.press('Enter'); await page.evaluate(() => window.__mapmaker.store.queue); await settle(); });
    await timed('undone', async () => { await page.keyboard.press('Control+z'); await page.evaluate(() => window.__mapmaker.store.queue); await settle(); });
    await page.getByTestId('skyline-reach').fill('20000');
    await timed('a peak of 20 km reach', async () => { await page.mouse.click(cx, cy); await Promise.race([page.getByTestId('skyline-made').waitFor({ timeout: 60000 }), page.getByTestId('skyline-error').waitFor({ timeout: 60000 })]).catch(() => {}); return (await txt('skyline-made')) + ' | ' + (await txt('skyline-error')) + ' | ' + (await txt('toast-error')); });
    await shot('8-skyline-wide'); await page.getByTestId('flat-heights').check().catch(() => {}); await settle(); await shot('8b-skyline-heights'); await page.getByTestId('flat-heights').uncheck().catch(() => {});
    await page.keyboard.press('Escape'); await page.getByTestId('tool-select').click().catch(() => {});
  });
  await section('ground', async () => {
    await zoomTo(4);
    await page.getByTestId('build-ground').click(); await page.getByTestId('ground-mode-brush').click().catch(() => {}); await page.waitForTimeout(200);
    await timed('a brush stroke', async () => { await page.mouse.move(cx - 200, cy); await page.mouse.down(); await page.mouse.move(cx + 200, cy + 50, { steps: 12 }); await page.mouse.up(); await page.evaluate(() => window.__mapmaker.store.queue); await settle(); });
    await timed('undone', async () => { await page.keyboard.press('Control+z'); await page.evaluate(() => window.__mapmaker.store.queue); await settle(); });
    await page.getByTestId('tool-select').click().catch(() => {});
  });
  await section('export', async () => {
    await home();
    for (const kind of ['osm', 'gpkg', 'gltf']) {
      await page.getByTestId('open-data-export').click(); await page.getByTestId('data-export-dialog').waitFor();
      for (const k of ['map', 'events', 'entities', 'relations', 'features', 'osm', 'gpkg', 'gltf']) if (await page.getByTestId('data-' + k).count()) await page.getByTestId('data-' + k).uncheck();
      await timed(`tick ${kind}`, async () => { await page.getByTestId('data-' + kind).check(); await page.waitForTimeout(150); return (await page.getByTestId('data-export-dialog').innerText()).replace(/\s+/g, ' ').slice(-420); });
      await timed(`export ${kind}`, async () => { await page.getByTestId('data-export-run').click(); await Promise.race([page.getByTestId('data-export-result').waitFor({ timeout: 300000 }), page.getByTestId('toast-error').waitFor({ timeout: 300000 })]); return (await txt('data-export-result')).slice(0, 300) + ' | ' + (await txt('toast-error')).slice(0, 200); });
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      if (await page.getByTestId('data-export-dialog').count()) await page.getByRole('button', { name: /close|cancel/i }).first().click().catch(() => {});
    }
  });

  await section('exportPart', async () => {
    await home(); await zoomTo(3); await shot('10-part-view');
    for (const kind of ['osm', 'gpkg', 'gltf']) {
      await page.getByTestId('open-data-export').click(); await page.getByTestId('data-export-dialog').waitFor();
      for (const k of ['map', 'events', 'entities', 'relations', 'features', 'osm', 'gpkg', 'gltf']) if (await page.getByTestId('data-' + k).count()) await page.getByTestId('data-' + k).uncheck();
      await page.getByTestId('data-' + kind).check(); await page.getByTestId('data-part').check();
      if (kind === 'osm') await shot('11-export-window');
      await timed(`export the part in view, ${kind}`, async () => { await page.getByTestId('data-export-run').click(); await Promise.race([page.getByTestId('data-export-result').waitFor({ timeout: 300000 }), page.getByTestId('toast-error').waitFor({ timeout: 300000 })]); return (await txt('data-export-result')).slice(0, 400) + ' | ' + (await txt('toast-error')).slice(0, 300); });
      if (kind === 'gltf') await shot('12-export-done');
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      if (await page.getByTestId('data-export-dialog').count()) await page.getByRole('button', { name: /close|cancel/i }).first().click().catch(() => {});
    }
  });
  await section('reopen', async () => {
    await page.evaluate(() => window.__mapmaker.store.queue);
    const r0 = Date.now(); await page.reload(); await page.waitForTimeout(1500); await page.getByTestId('project-City size').dblclick(); await page.getByTestId('map-canvas').waitFor({ timeout: 180000 }); await settle();
    console.log('  opened again in', ((Date.now() - r0) / 1000).toFixed(1), 's');
    await shot('9-reopened');
  });
} catch (e) { console.error(e); await page.screenshot({ path: join(OUT, 'big-FAILED.png') }).catch(() => {}); process.exitCode = 1; }
finally { console.log('errors:', errors.length, errors.slice(0, 8).join('\n')); await browser.close(); srv.kill(); try { console.log('project on disk:', execSync(`du -sh ${PROJECTS}`).toString().trim()); } catch {} }
})();
