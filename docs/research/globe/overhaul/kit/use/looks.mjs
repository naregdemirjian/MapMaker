// Looks given to worlds as a user gives them, and photographed. args { map, steps: [ { to, wait, set: {testid: value | true | false}, shot, clip: 'globe' | 'page', do: 'undo' | 'redo' | 'open-look' | 'close-sheet', view: {lon, lat, r (of its radii), fov}, clock, sizes } ] }
import { join } from 'node:path';
export default async ({ page, args, out, open, still, wait, world, screen, faults, fly }) => {
  const said = [];
  if (args.map) { await open(args.map); await still(); }
  if (args.hide !== false) await page.evaluate(() => { const st = document.getElementById('same') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'same' })); st.textContent = '.globe-help,.globe-hint{visibility:hidden!important}'; });
  for (const s of args.steps) {
    const t0 = Date.now();
    if (s.clock !== undefined) await page.evaluate((t) => window.__globe.set({ speed: 0, time: t }), s.clock);
    if (s.fly !== undefined) { const ms = await fly(s.fly); said.push(`flight to ${s.fly}: ${Math.round(ms)} ms`); }
    if (s.to !== undefined) { const id = s.to === 'outside' ? -1 : await world(s.to); await page.evaluate((i) => window.__globe.flyTo(i, true), id); await still(); }
    if (s.sizes) { await page.evaluate((e) => [...document.querySelectorAll('button')].find((b) => b.textContent === e)?.click(), s.sizes); await wait(700); await still(); }
    if (s.do === 'open-look') { if (!(await page.getByTestId('globe-look').count())) await page.getByTestId('globe-open-look').click(); await wait(400); }
    if (s.do === 'close-sheet' && await page.getByTestId('globe-sheet-close').count()) { await page.getByTestId('globe-sheet-close').click(); await wait(400); }
    if (s.do === 'undo' || s.do === 'redo') { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press(s.do === 'undo' ? 'Control+z' : 'Control+Shift+z'); await wait(900); }
    for (const [id, v] of Object.entries(s.set ?? {})) {
      const el = page.getByTestId(id); if (!(await el.count())) { said.push(`no ${id}`); continue; }
      if (typeof v === 'boolean') await el.setChecked(v); else if (typeof v === 'string' && v.startsWith('#')) await el.evaluate((x, c) => { const p = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; x.focus(); p.call(x, c); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }, v);
      else await el.evaluate((x, c) => { const p = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; x.focus(); p.call(x, String(c)); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }, v);
      await wait(150);
    }
    if (s.view) await page.evaluate((q) => {
      const v = window.__globe, la = (q.lat * Math.PI) / 180, lo = (q.lon * Math.PI) / 180, n = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], up = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)], r = q.r * 6371;
      v.goTo({ pos: n.map((x) => x * r), fwd: n.map((x) => -x), up, fov: q.fov ?? 40 }, true);
    }, s.view);
    if (s.wait) await wait(s.wait);
    if (s.shot) {
      await still(); await wait(600); await page.evaluate(async () => { const v = window.__globe; for (let i = 0; i < 100 && !(v.kind === 'sharp' && v.settled()); i++) await new Promise((r) => setTimeout(r, 100)); });
      const c = await page.evaluate(() => { const r = window.__globe.canvas.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
      if (s.clip === 'page') await screen(s.shot, { out, type: 'jpeg', quality: 88 }); else await page.screenshot({ path: join(out, `${s.shot}.png`), clip: c });
      said.push(`${s.shot}: ${await page.evaluate(() => { const v = window.__globe; return `at ${v.at} ${v.renderer.drawnBy ?? ''} r ${(Math.hypot(...v.view.pos) / 6371).toFixed(2)}`; })} (${Date.now() - t0} ms)`);
    }
    if (s.say) said.push(JSON.stringify(await page.evaluate(() => { const st = window.__mapmaker.store; return { undo: st.undoLabel ?? st.history?.undo ?? null, looks: st.world.all('map_space').map((m) => [m.name, JSON.parse(m.settings || '{}').globe]).filter((x) => x[1]) }; })));
  }
  return `${said.join('\n')}\nfaults: ${faults.length} ${faults.slice(0, 3).join(' | ').slice(0, 700)}`;
};
