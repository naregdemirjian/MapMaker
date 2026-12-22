// Today (22 December 2026): where a disaster's appearance is changed. A strike placed and chosen (its panel), the
// Disasters tool's bar, the Looks page with the strike chosen, and a thousand placed with the brush (nothing to choose).
//   OUT_DIR=<folder> node today-editing.mjs <port>
import { open, OUT, defaultLook } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const a = await open(process.argv[2]);
const p = a.p, notes = {};
await a.terrain(true);
const id = await a.run((m, s, look) => {
  const D = m.bench.commands;
  s.execute((w) => D.addDisaster(w, { spaceId: s.spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at: [4.9, 45.2], t: s.t0, look }));
  const f = s.world.all('feature').map((x) => { try { return JSON.parse(x.style).disaster?.id; } catch { return null; } }).find(Boolean);
  s.set({ selection: { kind: 'disaster', id: f }, multi: null });
  return f;
}, defaultLook('nuclear'));
await a.view(4.9, 45.2, 420, 1);
const panel = p.getByTestId('disaster-panel');
notes.panel = await panel.evaluate((el) => {
  const sc = (() => { let e = el; while (e && e.scrollHeight <= e.clientHeight + 2) e = e.parentElement; return e; })();
  return { controls: el.querySelectorAll('input, select, button').length, checks: el.querySelectorAll('input[type=checkbox]').length, selects: el.querySelectorAll('select').length, groups: [...el.querySelectorAll('.prop-group, section, details')].length, height: el.scrollHeight, seen: sc ? sc.clientHeight : null, texts: [...el.querySelectorAll('label, button')].map((x) => x.textContent.trim().slice(0, 40)) };
}).catch((e) => String(e).slice(0, 200));
await p.screenshot({ path: `${OUT}edit-1-panel.png` });
// (The lower part of the panel, scrolled to.)
await p.getByTestId('disaster-sel-part-2').scrollIntoViewIfNeeded().catch(() => {});
await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}edit-2-panel-lower.png` });
// (For the design of the editing place: the same screen before the strike, so nothing of today's look is on the map;
// and where the panel and the map lie on it.)
await a.view(4.9, 45.2, 420, -1);
notes.rects = await p.evaluate(() => { const r = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }; const pn = document.querySelector('[data-testid=disaster-panel]'); let dock = pn; while (dock.parentElement && dock.parentElement.getBoundingClientRect().width < 600) dock = dock.parentElement; return { panel: r(pn), dock: r(dock), canvas: r(document.querySelector('canvas')) }; });
await p.screenshot({ path: `${OUT}edit-0-clean.png` });
await a.view(4.9, 45.2, 420, 1, 1500);
// The Disasters tool's bar.
await a.run((m, s) => { s.set({ tool: 'disaster' }); });
await p.waitForTimeout(800); await p.screenshot({ path: `${OUT}edit-3-tool.png` });
notes.tool = await p.getByTestId('disaster-options').evaluate((el) => ({ controls: el.querySelectorAll('input, select, button').length, text: el.textContent.slice(0, 600) })).catch((e) => String(e).slice(0, 200));
// The Looks page with the strike chosen.
await a.run((m, s, id) => { s.set({ tool: 'select', selection: { kind: 'disaster', id }, multi: null }); }, id);
await p.getByTestId('studio-looks').click().catch(async () => { notes.looksPage = 'no studio-looks button'; });
await p.waitForTimeout(2500);
await a.run((m, s, id) => { s.set({ selection: { kind: 'disaster', id }, multi: null }); }, id);
await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}edit-4-looks-page.png` });
notes.looksText = await p.evaluate(() => [...document.querySelectorAll('.panel')].map((x) => x.textContent.slice(0, 200)));
await p.getByTestId('studio-history').click(); await p.waitForTimeout(1500);
// A thousand with the brush: what can be chosen and changed.
notes.brush = await a.run((m, s, look) => {
  const D = m.bench.commands;
  s.execute((w) => D.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 1000, windDeg: 75, path: [[-3, 53], [9, 50], [21, 52], [37.6, 55.7]], widthKm: 350, count: 1000, spreadDays: 0.25, t: { day: s.t0.day + 400, ms: s.t0.ms }, seed: 7, look: { ...look, wind: 'steady' } }));
  const ev = s.world.all('event').find((e) => e.name.startsWith('1,000'));
  s.set({ selection: ev ? { kind: 'event', id: ev.id } : null, multi: null });
  return { event: ev?.name ?? null };
}, defaultLook('nuclear'));
await a.view(17, 52, 3600, 401, 6000); await p.screenshot({ path: `${OUT}edit-5-brush.png` });
writeFileSync(OUT + 'editing.json', JSON.stringify(notes, null, 1));
console.log(JSON.stringify(notes).slice(0, 3000), [...new Set(a.errs)].join('\n').slice(0, 800));
await a.b.close();
