// (Step 7) The same turn by hand, and the same nearing by the wheel, measured: the globe at each level, and the maps' own views.
// args { map, levels: ['Tirra', 'outside', 'out-1', 'out-2'], own: ['The Near Stars', 'Vesper'], far: [{ map: 'The Earth', ly: 120000, lon: 60, lat: 30 }], nearer: steps of the wheel into the own views first, s: seconds each }
export default async ({ page, args, open, still, wait, world, held }) => {
  const said = [], s = args.s ?? 4;
  await page.evaluate(() => {
    if (window.__gaps) return; const raf = window.requestAnimationFrame.bind(window), G = (window.__gaps = { on: false, last: 0, l: [] });
    const tick = () => { const n = performance.now(); if (G.on) { if (G.last) G.l.push(n - G.last); G.last = n; } raf(tick); }; raf(tick);
  });
  const sum = (l) => l.reduce((a, b) => a + b, 0), mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0;
  const over = async (name, box, how) => {
    const x = box.x + box.width / 2, y = box.y + box.height * 0.45;
    await page.mouse.move(x, y); await wait(300);
    const r = await held(async () => {
      await page.evaluate(() => { const G = window.__gaps; G.l = []; G.last = 0; G.on = true; });
      const t0 = Date.now(); let i = 0;
      if (how === 'turn') { await page.mouse.down(); while (Date.now() - t0 < s * 1000) { i++; await page.mouse.move(x + 90 * Math.sin(i / 14), y + 24 * Math.sin(i / 9)); await wait(8); } await page.mouse.up(); }
      else while (Date.now() - t0 < s * 1000) { i++; await page.mouse.wheel(0, Math.sin(i / 12) > 0 ? 24 : -24); await wait(16); }
      return page.evaluate(() => { const G = window.__gaps; G.on = false; return G.l; });
    }, 1e6);
    const g = r.result, own = sum(r.longest.map((t) => t.own)), top = r.longest.slice(0, 3).map((t) => Math.round(t.own));
    said.push(`${name}, ${how}: ${g.length} pictures, one every ${mid(g).toFixed(0)} ms (the longest ${Math.max(0, ...g).toFixed(0)}); the app's own work ${(own / Math.max(1, g.length)).toFixed(1)} ms a picture; the longest pieces ${top.join(', ')} ms, ${r.over50} over 50`);
    await wait(700);
  };
  const boxOf = (sel) => page.evaluate((q) => { const r = [...document.querySelectorAll(q)].map((c) => c.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]; return { x: r.x, y: r.y, width: r.width, height: r.height }; }, sel);
  if (args.levels?.length) {
    await open(args.map); await still(); if (!(await page.getByTestId('globe-worlds-list').count())) await page.getByTestId('globe-open-worlds').click(); await wait(400);
    for (const l of args.levels) { const id = /^out/.test(l) ? l : await world(l); await page.evaluate((i) => document.querySelector(`[data-testid=globe-fly-${i}]`).click(), String(id)); await wait(300); await page.waitForFunction(() => !window.__globe.flying, null, { timeout: 60000 }); await still(); await wait(1500);
      const b = await boxOf('[data-testid=globe-panel] canvas'); for (const how of args.how ?? ['turn', 'wheel']) await over(`the globe at ${l} (${Math.round(b.width)} × ${Math.round(b.height)})`, b, how); }
  }
  // (The globe of a map with a way out of its own, the real Earth's: at a distance.)
  for (const q of args.far ?? []) {
    await open(q.map); await still(); await page.evaluate((q) => { const v = window.__globe, la = (q.lat * Math.PI) / 180, lo = (q.lon * Math.PI) / 180, n = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; v.goTo({ pos: n.map((x) => x * q.ly * 9.4607304725808e12), fwd: n.map((x) => -x), up: [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)], fov: q.fov ?? 45 }, true); }, q); await wait(1500); await still(); await wait(2500);
    const b = await boxOf('[data-testid=globe-panel] canvas'); for (const how of args.how ?? ['turn', 'wheel']) await over(`${q.map}, ${q.ly} light-years off (${Math.round(b.width)} × ${Math.round(b.height)})`, b, how);
  }
  for (const m of args.own ?? []) { await open(m, false); await wait(4000); const b = await boxOf('canvas'); if (args.nearer) { await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); for (let i = 0; i < args.nearer; i++) { await page.mouse.wheel(0, -100); await wait(40); } await wait(1500); } for (const how of args.how ?? ['turn', 'wheel']) await over(`${m}, its own view (${Math.round(b.width)} × ${Math.round(b.height)})`, b, how); }
  return said.join('\n');
};
