// The app itself proving a faster way gives the same land (D370): the test planet's Standard and its ground, the first
// close-up after it, then High and its ground, timed; every array each relief holds fingerprinted, and the map
// photographed with its notes hidden. Run it on the code before and after a change, one at a time, and compare
// with `same.py`. Copy it to `e2e/_same.e2e.ts`; after `npm run build`:
//   SAME_OUT=<file.json> PORT=<port> node --disable-warning=ExperimentalWarning e2e/_same.e2e.ts
// (`SEED`, the planet; `SAME_PLACE=lon,lat`, the close-up's place, on land.) Run nothing else meanwhile.
import { writeFileSync } from 'node:fs';
import { Harness } from './harness.ts';
const h = new Harness('same', Number(process.env.PORT ?? 4411));
const OUT = process.env.SAME_OUT ?? '/tmp/same.json', SEED = Number(process.env.SEED ?? 4);
try {
  await h.open();
  const { page } = h;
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
    await page.evaluate((seed) => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', seed);
      (window as any).__sameDef = def;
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
    const picture = async (name: string) => {
      await page.waitForTimeout(1500);
      const style = await page.addStyleTag({ content: '.scalebar, .space-note { visibility: hidden !important; }' });
      await page.waitForTimeout(300);
      await page.getByTestId('map-canvas').screenshot({ path: `${OUT.replace(/\.json$/, '')}-${name}.png` });
      await style.evaluate((el) => el.remove());
    };
    { const t0 = Date.now(); await page.getByTestId('relief-make').click(); await follow('Standard', t0, false); }
    await settled();
    result.standard = await fingerprint('relief');
    await picture('standard');
    // The first close-up after the making: a view 500 km wide over land, until the first close-up is laid, and until
    // none is being made for 20 s on end.
    {
      const zoom = Math.log2((360 * ((Math.PI / 180) * 6371)) / (0.96 * 500)), t0 = Date.now();
      await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 }); }, [...(process.env.SAME_PLACE ?? '7.3,17.4').split(',').map(Number), zoom]);
      let key = await page.evaluate(() => String((window as any).__mapmaker.store.renderer.lastTerrain?.detail ?? '')), lastBusy = t0;
      const keys: Array<[number, string]> = [], closes: Array<[number, string]> = [];
      let close = '';
      for (let quiet = 0; quiet < 40; ) {
        const s = await page.evaluate(() => { const c = (window as any).__mapmaker.bench.relief.lastCloseUp(); return { busy: !!document.querySelector('[data-testid=closeup-making]'), key: String((window as any).__mapmaker.store.renderer.lastTerrain?.detail ?? ''), close: c ? `${c.level} ${c.width}x${c.height} ${c.coloured}` : '' }; }), now = Date.now();
        if (s.key !== key) { key = s.key; keys.push([(now - t0) / 1000, key.slice(0, 70)]); }
        if (s.close !== close) { close = s.close; closes.push([(now - t0) / 1000, close]); }
        if (s.busy) { quiet = 0; lastBusy = now; } else quiet++;
        await page.waitForTimeout(500);
      }
      result.closeupKeys = keys; result.closeups = closes;
      const firstClose = keys.find(([, k]) => k.startsWith('closeup:'));
      log.push({ what: 'the first close-up laid', seconds: firstClose ? firstClose[0] : null }, { what: 'close-ups: all made', seconds: (lastBusy - t0) / 1000 });
      console.log(`first close-up laid: ${firstClose ? firstClose[0].toFixed(1) : '-'} s; all made: ${((lastBusy - t0) / 1000).toFixed(1)} s; keys ${JSON.stringify(keys)}; close-ups ${JSON.stringify(closes)}`);
      await picture('closeup');
      await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: 0 }); });
      await page.waitForTimeout(3000);
    }
    {
      await page.getByTestId('relief-finer').waitFor({ timeout: 60_000 });
      const t0 = Date.now(); await page.getByTestId('relief-finer').click(); await follow('High', t0, true);
    }
    await settled();
    result.high = await fingerprint('relief');
    await picture('high');
    writeFileSync(OUT, JSON.stringify(result, null, 1));
  });
  await h.finish();
} catch (e) { await h.finish(e); }
