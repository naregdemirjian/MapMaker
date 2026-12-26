// The globe's light before the film curve, as numbers, beside the picture drawn: node light-dump.mjs <root> <out> <port> <shots.json> [solar|earth]
// (<root>: a scratch copy of the app made ready by readout.mjs.)
import { join, resolve } from 'node:path'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [ROOT, OUT, PORT, SHOTS, MAP = 'earth'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const { startServer, launch, newPage, newProjectWithMap, wait } = await import(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs'));
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `light-${PORT}`), browser = await launch(), page = await newPage(browser);
page.on('console', (m) => { if (/GL error/.test(m.text())) console.log(m.text()); });
page.on('pageerror', (e) => console.log('page error', String(e).slice(0, 200)));
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 }); await wait(page, 1500);
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp' && (window.__globe?.settled?.() ?? true), null, { timeout: 600000, polling: 500 }); await wait(page, 500);
};
try {
  await newProjectWithMap(page, srv.base, 'Light', MAP);
  await page.getByTestId('view-button').click(); await wait(page, 300); await page.getByTestId('view-globe').click(); await ready();
  if (MAP === 'earth') { await page.getByTestId('globe-look-quick').selectOption('photo'); await ready(); }
  let world = 'earth';
  for (const s of JSON.parse(readFileSync(SHOTS, 'utf8'))) {
    if (s.world && s.world !== world) { world = s.world; await page.getByTestId('globe-world-quick').selectOption(world); await wait(page, 4000); await ready(); }
    const r = await page.evaluate(async (s) => {
      const A = await import(new URL('globe3d.js', document.baseURI).href), v = window.__globe;
      v.set({ camera: s.camera ?? 'eye', ...(s.time ? { time: Date.parse(s.time), speed: 0 } : {}), ...(s.set ?? {}) });
      if (s.preset) v.goTo(A.presetView(s.preset, v.settings.time, v.world()), true);
      if (s.over) v.goTo(A.overPlace(...s.over), true);
      // (aim: the view turned up by so many degrees, through a lens so wide; shift: the clock moved on by so many minutes
      // afterwards, the view staying over its place: the Sun lower or higher at the rim.)
      if (s.aim) { const w = v.view, a = s.aim[0] * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); v.goTo({ pos: w.pos, fwd: w.fwd.map((x, i) => x * c + w.up[i] * n), up: w.up.map((x, i) => x * c - w.fwd[i] * n), fov: s.aim[1] }, true); }
      if (s.shift) v.set({ time: v.settings.time + s.shift * 60000 });
      await new Promise((r) => setTimeout(r, 1500));
      for (let i = 0; i < 60 && !(v.settled?.() ?? true); i++) await new Promise((r) => setTimeout(r, 500));
      globalThis.__try = s.try ?? undefined; globalThis.__keepLight = (s.W ?? 900) * 100000 + (s.H ?? 900); const blob = await v.picture(s.W ?? 900, s.H ?? 900); globalThis.__keepLight = 0;
      const said = v.renderer.meterNow(), peak = said?.peak ?? said; const L = globalThis.__light, b = (buf) => { const u = new Uint8Array(buf); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); };
      const meta = { ...L, peak, px: undefined, frame: { exposure: L.frame.exposure, look: { ...L.frame.look, palette: undefined }, sun: { E: L.frame.sun.E, c: L.frame.sun.c, p: L.frame.sun.p }, planet: L.frame.planet, camera: L.frame.camera, light: L.frame.light, atmosphere: L.frame.atmosphere } };
      return { png: b(await blob.arrayBuffer()), px: b(L.px.buffer), meta };
    }, s);
    writeFileSync(join(OUT, `${s.name}.png`), Buffer.from(r.png, 'base64')); writeFileSync(join(OUT, `${s.name}.f32`), Buffer.from(r.px, 'base64')); writeFileSync(join(OUT, `${s.name}.json`), JSON.stringify({ ...r.meta, shot: s })); log(s.name);
  }
} catch (e) { console.log('FAILED', String(e?.stack ?? e).split('\n').slice(0, 5).join(' | ')); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => {}); }
await browser.close(); try { srv.stop(); } catch { /* */ } process.exit(0);
