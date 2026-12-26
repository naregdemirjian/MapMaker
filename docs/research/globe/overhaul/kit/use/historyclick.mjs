// History on the globe: a click on a border under a change; one on empty land while its box is open; one more; Esc. Where is "Stand here" offered?
import { join } from 'node:path';
export default async ({ page, args, out, open, still, wait, faults }) => {
  const T = (id) => page.getByTestId(id), said = [];
  await open('War'); await wait(500); await T('studio-history').click(); await wait(500);
  const d0 = await page.evaluate(() => {
    const m = window.__mapmaker, s = m.store, B = m.bench, D0 = B.gregorian.fromCivil({ year: 1940, month: 3, day: 1 }), START = { day: -Infinity, ms: 0 };
    if (!s.world.all('entity').find((e) => e.name === 'West')) {
      const id = (name) => s.world.all('entity').find((e) => e.name === name).id;
      const country = (name, color) => s.execute((w) => B.commands.createEntity(w, { type_id: 'polity', name, color }));
      const ring = ([w, a, e, b]) => { const p = []; for (let x = w; x < e - 1e-9; x += 0.5) p.push([x, a]); for (let y = a; y < b - 1e-9; y += 0.5) p.push([e, y]); for (let x = e; x > w + 1e-9; x -= 0.5) p.push([x, b]); for (let y = b; y > a + 1e-9; y -= 0.5) p.push([w, y]); return p.map(([x, y]) => B.lonLatToVec(x, y)); };
      const paint = (box, owner, mode) => s.execute((w, e) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: ring(box), value: id(owner), snap: 1e-7, mode, transition: null }));
      country('West', '#3b6fb5'); country('Middle', '#9aa08a');
      paint([84, 56, 90, 68], 'West', { kind: 'correct', t: START }); paint([90, 56, 114, 68], 'Middle', { kind: 'correct', t: START });
      const ev = s.execute((w) => B.commands.createEvent(w, { name: 'West takes Middle', start: D0, end: null }));
      paint([90, 56, 114, 68], 'West', { kind: 'new', eventId: ev, at: D0 });
    }
    s.set({ selection: null, multi: null }); s.setTime(D0); s.chooseView('globe'); return D0;
  });
  await wait(1500); if (await T('globe-look-quick').count()) await T('globe-look-quick').selectOption('map'); await wait(500);
  await page.evaluate(() => { const v = window.__globe, la = 60 * Math.PI / 180, lo = 98 * Math.PI / 180, n = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], up = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)]; v.goTo({ pos: n.map((x) => x * 1.6 * 6371), fwd: n.map((x) => -x), up, fov: 58 }, true); });
  await wait(2500); await still();
  const at = (lo, la) => page.evaluate(([lo, la]) => { const c = document.querySelector('[data-testid=globe-canvas]').getBoundingClientRect(), [on, W] = window.__globe.projectorNow(), q = on(lo, la), k = W / c.width; return q && [c.left + q[0] / k, c.top + q[1] / k]; }, [lo, la]);
  const now = async (what) => { await wait(700); said.push(`${what}: box ${await T('border-move-box').count()}, "Stand here" ${await T('globe-stand-here').count()}`); };
  const press = async (lo, la, what) => { const p = await at(lo, la); await page.mouse.move(p[0] - 9, p[1]); await page.mouse.move(p[0], p[1], { steps: 4 }); await wait(400); await page.mouse.click(p[0], p[1]); await now(what); };
  await press(90, 60, 'on the border'); await page.screenshot({ path: join(out, 'history-box.jpg'), type: 'jpeg', quality: 80 });
  await press(76, 60, 'beside it, its box open'); await press(76, 60, 'beside it again'); await page.screenshot({ path: join(out, 'history-stand.jpg'), type: 'jpeg', quality: 80 });
  await page.keyboard.press('Escape'); await now('Esc');
  await press(90, 60, 'on the border again'); await page.keyboard.press('Escape'); await now('Esc');
  await T('studio-map').click().catch(() => page.getByRole('button', { name: 'Map Studio' }).first().click()); await wait(400);
  return `${said.join('\n')}\nfaults ${faults.length} ${faults.slice(0, 2).join(' | ').slice(0, 300)}`;
};
