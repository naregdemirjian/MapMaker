// The backdrop of plan mode's page to try (D662), taken from the software itself, on its example of the Mongols.
//   node layers.mjs map <out folder> [port]        History photographed (room.png), and its map in layers: the ground under the
//                                                  fills (dark, light), the borders (lines), whose land each pixel is (ids.bin), names and cities (map.json)
//   node layers.mjs timeline <out folder> [port]   the Timeline photographed (story.png)
import * as L from '../../../../scripts/ui-shots/lib.mjs';
import { writeFileSync } from 'node:fs';
const [, , what, OUT, port] = process.argv, srv = await L.startServer(Number(port ?? (what === 'map' ? 4811 : 4812)), `plan-${what}`), b = await L.launch();
const CAMERA = { lon: 66, lat: 40, zoom: 2.35, rotation: 0, projection: 'mercator' }, tidy = (p) => p.evaluate(() => document.querySelectorAll('[class*=toast]').forEach((e) => e.remove()));
try {
  const p = await (await b.newContext({ viewport: { width: 1916, height: 1118 }, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
  await L.openExample(p, srv.base, 'mongols'); await L.gotoPage(p, what === 'map' ? 'history' : 'timeline');
  if (what === 'map') {
    const see = (c) => p.evaluate((q) => window.__mapmaker.store.setCamera(q), c);
    await p.evaluate(() => window.__mapmaker.store.set({ dialog: null, selection: null })); await see(CAMERA); await p.getByTestId('view-button').click(); await p.getByTestId('view-map').click(); await p.waitForTimeout(3000);
    await tidy(p); await p.screenshot({ path: `${OUT}/room.png` });
    const narrow = await p.evaluate(() => window.__mapmaker.store.renderer.lastLabels.filter((l) => l.drawn).map((l) => ({ id: l.entityId, lines: l.lines.length ? l.lines : [l.text], x: l.x + 322, y: l.y, size: l.size })));
    // (In plan mode the lists at the left step aside and the map shows on under them, in its place: so a wider window, at the same scale.)
    await p.setViewportSize({ width: 2560, height: 1118 }); await p.waitForTimeout(1500);
    const wide = await p.evaluate(() => { const c = document.querySelector('[data-testid=map-canvas]'); return c.clientWidth || c.getBoundingClientRect().width; }); await see({ ...CAMERA, zoom: CAMERA.zoom - Math.log2(wide / 1280) }); await p.waitForTimeout(2500);
    const got = await p.evaluate(async () => {
      const s = window.__mapmaker.store, r = s.renderer, plain = r.render; let A = null, T = null; r.render = function (...a) { A ??= a; T ??= a[0].getTransform(); return plain.apply(this, a); }; s.notify(); await new Promise((q) => setTimeout(q, 900)); delete r.render;
      const [ctx, seen, world, engine, space, t, opts] = A, view = { ...seen, unit: 1280 / 1920 }, W = ctx.canvas.width, H = ctx.canvas.height, w = Math.min(W, 1602 * 2);
      const png = async (c) => { const o = new OffscreenCanvas(w, H); o.getContext('2d').drawImage(c, 0, 0); const u = new Uint8Array(await (await o.convertToBlob()).arrayBuffer()); let q = ''; for (let i = 0; i < u.length; i += 32768) q += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(q); };
      const draw = (passes, extra = {}) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), m = new r.constructor(); g.setTransform(T); m.render(g, view, world, engine, space, t, { ...opts, ...extra, passes: new Set(passes) }); return [c, g, m]; };
      const all = [...opts.passes], ground = all.filter((q) => !['fills', 'borders', 'labels', 'cities', 'characters', 'features', 'fields'].includes(q)), out = { size: [W, H, view.width], passes: all };
      const [full, , fm] = draw(all); out.full = await png(full); out.labels = fm.lastLabels.filter((l) => l.drawn).map((l) => ({ id: l.entityId, lines: l.lines.length ? l.lines : [l.text], x: l.x, y: l.y, size: l.size })); out.style = fm.lastLabels[0]?.style;
      out.cities = (fm.lastCities ?? []).map((c) => ({ name: c.name, x: c.x, y: c.y, r: c.r }));
      out.lines = await png(draw(['borders'], { transparent: true })[0]);
      const E = world.all('entity'), was = E.map((e) => e.color); out.lands = E.map((e) => ({ id: e.id, name: e.name, color: e.color }));
      const paint = (f) => E.forEach((e, i) => { e.color = f(i); });
      paint(() => '#000000'); out.dark = await png(draw([...ground, 'fills'])[0]); paint(() => '#ffffff'); out.light = await png(draw([...ground, 'fills'])[0]);
      const code = (i) => [i + 1, (i * 97 + 13) % 251, (i * 57 + 91) % 241]; paint((i) => '#' + code(i).map((v) => v.toString(16).padStart(2, '0')).join(''));
      const layers = world.all('layer'), styles = layers.map((l) => l.style); layers.forEach((l) => { try { l.style = JSON.stringify({ ...JSON.parse(l.style ?? '{}'), fillOpacity: 1 }); } catch { /* as it is */ } });
      const [, ig] = draw(['fills'], { transparent: true, terrain: null }), d = ig.getImageData(0, 0, w, H).data, ids = new Uint8Array(w * H); let odd = 0, land = 0;
      for (let i = 0; i < ids.length; i++) { const a = d[i * 4 + 3], n = d[i * 4]; if (a < 128) continue; land++; const c = n ? code(n - 1) : null; if (a === 255 && c && d[i * 4 + 1] === c[1] && d[i * 4 + 2] === c[2]) ids[i] = n; else { ids[i] = 255; odd++; } }
      E.forEach((e, i) => { e.color = was[i]; }); layers.forEach((l, i) => { l.style = styles[i]; });
      let q = ''; for (let i = 0; i < ids.length; i += 32768) q += String.fromCharCode(...ids.subarray(i, i + 32768)); out.ids = btoa(q); out.count = { land, odd, w, H, lands: E.length }; return out;
    });
    const file = (n, b64) => writeFileSync(`${OUT}/${n}`, Buffer.from(b64, 'base64'));
    for (const n of ['full', 'lines', 'dark', 'light']) file(`${n}.png`, got[n]); file('ids.bin', got.ids); const { size, passes, count, style, cities, labels, lands } = got;
    writeFileSync(`${OUT}/map.json`, JSON.stringify({ size, passes, count, style, cities, narrow, labels, lands })); console.log(JSON.stringify([wide, size, passes, count, narrow.length, labels.length, cities.length]), JSON.stringify(cities[0]));
  } else { await p.waitForTimeout(2000); await tidy(p); await p.screenshot({ path: `${OUT}/story.png` }); console.log('timeline photographed'); }
} catch (e) { console.log('FAILED', e.message.slice(0, 600)); }
await b.close(); try { srv.stop(); } catch { /* the server was still writing its own copy: its folder .tmp/uitour-plan-* goes by hand */ } setTimeout(() => process.exit(0), 300);
