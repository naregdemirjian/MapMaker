// (D371) Zooming out of a planet's close-up in the app itself, in pictures: the test planet made (Standard, then High
// unless ZO_STANDARD), a close-up of ZO_KM km (150) at ZO_PLACE (7.3,17.4) finished, then ZO_STEPS turns of the wheel
// out (14), each photographed 0.25 s after, 1.5 s after and finished, with what the map drew (its grids, nested or
// not) and how long it took; or, with ZO_FAST=<n>, n turns at once, as a wheel spun fast. ZO_PROFILE=<turn>: a CPU
// profile of the window's thread over that turn. ZO_QUICK=<steps>: reliefs made quickly (a quick look, not a fair
// one). Copy it to `e2e/_zoomout.e2e.ts`; after `npm run build`:
//   ZO_OUT=<folder>/run.json PORT=<port> node --disable-warning=ExperimentalWarning e2e/_zoomout.e2e.ts
// Pictures beside the json as run-<turn><a|b|c>-....png. Run nothing else meanwhile.
import { writeFileSync } from 'node:fs';
import { Harness } from './harness.ts';
const h = new Harness('zoomout', Number(process.env.PORT ?? 4411));
const T0 = Date.now();
const OUT = process.env.ZO_OUT ?? '/tmp/zoomout.json', SEED = Number(process.env.SEED ?? 4);
try {
  await h.open();
  const { page } = h;
  page.on('console', (m) => { const t = m.text(); if (t.startsWith('[close') || m.type() === 'error' || m.type() === 'warning') console.log(`  (${((Date.now() - T0) / 1000).toFixed(1)} s) [${m.type()}] ${t.slice(0, 300)}`); });
  page.on('pageerror', (e) => console.log(`  (${((Date.now() - T0) / 1000).toFixed(1)} s) [pageerror] ${String(e).slice(0, 300)}`));
  await h.step('A project with an Earth map', async () => {
    await page.getByTestId('project-name').fill('Speed Test');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
  });
  await h.step('The map at the user\'s size', async () => {
    for (let k = 0; k < 3; k++) {
      const c = (await page.getByTestId('map-canvas').boundingBox())!, vp = page.viewportSize()!;
      if (Math.round(c.width) === 1916 && Math.round(c.height) === 1118) break;
      await page.setViewportSize({ width: vp.width + 1916 - Math.round(c.width), height: vp.height + 1118 - Math.round(c.height) });
      await page.waitForTimeout(500);
    }
  });
  await h.step('The test planet: its land made, timed and fingerprinted', async () => {
    const t00 = Date.now();
    if (process.env.ZO_QUICK) await page.evaluate((q) => { (window as any).__zoQuick = q; }, Number(process.env.ZO_QUICK));
    await page.evaluate((seed) => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', seed);
      (window as any).__sameDef = def;
      if ((window as any).__zoQuick) m.bench.relief.quick((window as any).__zoQuick);
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Aster', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    }, SEED);
    await h.saved();
    await page.getByTestId('relief-make').waitFor({ timeout: 900_000 });
    const log: Array<Record<string, unknown>> = [], mark = (what: string, t0: number) => { const e = { what, seconds: (Date.now() - t0) / 1000 }; log.push(e); console.log(`${what}: ${e.seconds.toFixed(1)} s`); };
    mark('the planet made (history, climate), until the button shows', t00);
    console.log('threads', await page.evaluate(() => navigator.hardwareConcurrency), 'memory shared with workers:', await page.evaluate(() => (globalThis as any).crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined'));
    const state = () => page.evaluate(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return { relief: s.reliefProgress as number | null, ground: s.groundProgress as number | null, cover: c ? String(c.key).slice(0, 40) : '', note: (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').slice(0, 60) }; });
    // (One making followed to its end: the relief, then its ground until the map shows it.)
    const follow = async (name: string, t0: number, high: boolean) => {
      let sawRelief = false, sawGround = false, groundT0 = 0;
      for (;;) {
        const s = await state(), now = Date.now();
        if (s.relief !== null) sawRelief = true;
        if (s.relief === null && sawRelief && !groundT0) { mark(`${name}: the relief in all`, t0); groundT0 = now; }
        if (s.ground !== null) sawGround = true;
        if (groundT0 && s.cover.startsWith('ground:') && s.ground === null && (sawGround || now - groundT0 > 5000) && s.note.includes(high ? 'High' : 'detail')) {
          log.push({ what: `${name}: its ground (lakes, colours, pictures)`, seconds: (now - groundT0) / 1000 });
          mark(`${name}: until the map shows it`, t0);
          console.log('  ' + await page.evaluate(() => localStorage.getItem('mapmaker.reliefLast') + ' | pace ' + localStorage.getItem('mapmaker.reliefPace')));
          return;
        }
        await page.waitForTimeout(500);
      }
    };
    // (All a relief holds, and a close-up: each array by its bytes, the rest as it is.)
    const fingerprint = (what: 'relief' | 'closeup') => page.evaluate(async (what) => {
      const s = (window as any).__mapmaker.store, out: Record<string, string> = {};
      const hash = async (u: Uint8Array) => { const d = await crypto.subtle.digest('SHA-256', u.slice()); return [...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join(''); };
      const walk = async (v: any, path: string, depth: number): Promise<void> => {
        if (v === null || v === undefined || typeof v === 'function') return;
        if (ArrayBuffer.isView(v)) { out[path] = `${v.constructor.name}[${(v as any).length}] ${await hash(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))}`; return; }
        if (typeof v !== 'object') { out[path] = String(v); return; }
        if (Array.isArray(v)) { out[path] = `[${v.length}] ${await hash(new TextEncoder().encode(JSON.stringify(v)))}`; return; }
        if (v instanceof Map || v instanceof Set || depth > 5) { out[path] = `(${v.constructor?.name ?? 'object'} not walked)`; return; }
        // (A close-up's texture heights are let go once its texture is made: when, depends on the moment.)
        for (const k of Object.keys(v).sort()) if (k !== 'levels') await walk(v[k], path ? `${path}.${k}` : k, depth + 1);
      };
      const sp = s.world.get('map_space', s.spaceId);
      await walk(what === 'relief' ? s.reliefOf((window as any).__sameDef) : s.terrainOf(sp, s.time)?.detail, '', 0);
      return out;
    }, what);
    // (Its ground's later parts settled: the fine pattern, and the finer one.)
    const settled = async () => {
      await page.waitForFunction(() => { const r = (window as any).__mapmaker.store.reliefOf((window as any).__sameDef); return !!r?.pattern && !!r?.groundBaseFine; }, undefined, { timeout: 300_000 }).catch(() => console.log('(no fine pattern seen)'));
      await page.waitForTimeout(5000);
    };
    const result: Record<string, unknown> = { log };
    // (The map as drawn, its notes hidden (they say times): the same pixels before and after, or not.)
    const picture = async (name: string, wait = 1500) => {
      await page.waitForTimeout(wait);
      const style = await page.addStyleTag({ content: '.space-note { visibility: hidden !important; }' });
      await page.waitForTimeout(300);
      const t1 = Date.now();
      await page.getByTestId('map-canvas').screenshot({ path: `${OUT.replace(/\.json$/, '')}-${name}.png` });
      if (Date.now() - t1 > 3000) console.log(`  (the picture ${name} took ${((Date.now() - t1) / 1000).toFixed(1)} s)`);
      await style.evaluate((el) => (el as Element).remove());
    };
    { const t0 = Date.now(); await page.getByTestId('relief-make').click(); await follow('Standard', t0, false); }
    await settled();
    if (!process.env.ZO_STANDARD) {
      await page.getByTestId('relief-finer').waitFor({ timeout: 60_000 });
      const t0 = Date.now(); await page.getByTestId('relief-finer').click(); await follow('High', t0, true);
      await settled();
    }
    const [lon, lat] = (process.env.ZO_PLACE ?? '7.3,17.4').split(',').map(Number), km0 = Number(process.env.ZO_KM ?? 150), steps = Number(process.env.ZO_STEPS ?? 14);
    const zoomFor = (km: number) => Math.log2((360 * ((Math.PI / 180) * 6371)) / (0.96 * km));
    const zstate = () => page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, c = m.bench.relief.lastCloseUp(); return { zoom: s.camera.zoom as number, detail: String(s.renderer.lastTerrain?.detail ?? '').slice(0, 60), nest: String(s.renderer.lastTerrain?.nest ?? '').split('|')[0].split('+').map((k: string) => k.split(':').slice(2, 3).join('') + ':' + (k.split(',').pop() ?? '')).join('+'), making: !!document.querySelector('[data-testid=closeup-making]'), close: c ? `${c.level} ${c.width}x${c.height}` : '' }; });
    const rows: Array<Record<string, unknown>> = [];
    const note = async (name: string) => { const st = await zstate(); const km = (360 * ((Math.PI / 180) * 6371)) / (0.96 * 2 ** st.zoom); const r = { name, km: Math.round(km), mpp: Math.round((km * 1000) / 1916), ...st }; rows.push(r); console.log(JSON.stringify(r)); };
    const quiet = async () => { for (let q = 0; q < 24; ) { const st = await zstate(); q = st.making ? 0 : q + 1; await page.waitForTimeout(500); } };
    await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 }); }, [lon, lat, zoomFor(km0)]);
    await page.waitForTimeout(1500); await quiet();
    await note('start'); await picture('00-start');
    // (A profile of the window's thread over one notch, ZO_PROFILE=<notch>.)
    const cdp = process.env.ZO_PROFILE ? await page.context().newCDPSession(page) : null;
    if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); }
    const box = (await page.getByTestId('map-canvas').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    // (ZO_FAST=<n>: n notches out fast, as a wheel spun, then the view at once, after 1.5 s and settled.)
    const fast = Number(process.env.ZO_FAST ?? 0);
    if (fast) {
      const tw = Date.now();
      for (let k = 0; k < fast; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(120); }
      await page.waitForTimeout(250); await note(`fast${fast}a-at-once`); await picture(`f${fast}a-at-once`, 0);
      await page.waitForTimeout(1500); await note(`fast${fast}b-1.5s`); await picture(`f${fast}b-1.5s`, 0);
      await quiet();
      console.log(`  ${fast} notches fast: settled ${((Date.now() - tw) / 1000).toFixed(1)} s after the wheel (12 s of quiet included)`); await note(`fast${fast}c-settled`); await picture(`f${fast}c-settled`);
    }
    for (let k = 1; k <= (fast ? 0 : steps); k++) {
      const tw = Date.now();
      if (cdp && k === Number(process.env.ZO_PROFILE)) await cdp.send('Profiler.start');
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(250); await note(`${k}a-at-once`); await picture(`${String(k).padStart(2, '0')}a-at-once`, 0);
      await page.waitForTimeout(1500); await note(`${k}b-1.5s`); await picture(`${String(k).padStart(2, '0')}b-1.5s`, 0);
      await quiet();
      if (cdp && k === Number(process.env.ZO_PROFILE)) { const { profile } = await cdp.send('Profiler.stop'); writeFileSync(OUT.replace(/\.json$/, `-notch${k}.cpuprofile`), JSON.stringify(profile)); }
      console.log(`  notch ${k}: settled ${((Date.now() - tw) / 1000).toFixed(1)} s after the wheel (12 s of quiet included)`); await note(`${k}c-settled`); await picture(`${String(k).padStart(2, '0')}c-settled`);
    }
    writeFileSync(OUT, JSON.stringify({ log, rows }, null, 1));
  });
  await h.finish();
} catch (e) { await h.finish(e); }
