// (Step 7) Views of the globe as the page shows it, sharp and at rest, the eye and the clock held still: taken on two builds, each on its own
// copy of the same project, and compared dot by dot (`../../air/same.py`). args { map, shots: [{ name,
//   to: a world's name | 'outside', sizes: 'Enlarged' | 'True', lon, lat, alt (km, the Earth's measure) or ly, pitch, fov, wheel: [steps, times], wait }] }
import { join } from 'node:path';
export default async ({ page, args, out, open, still, wait, world, faults }) => {
  const said = [];
  await page.evaluate(() => { const st = document.getElementById('same') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'same' })); st.textContent = '.globe-hud,.globe-help,.globe-hint,.globe-sheet,.globe-where,[data-testid=globe-time]{visibility:hidden!important}'; });
  await open(args.map); await still();
  await page.evaluate(() => window.__globe.set({ camera: 'true', speed: 0, time: Date.UTC(2026, 11, 24, 9) }));
  for (const s of args.shots) {
    if (s.to) { const id = s.to === 'outside' ? -1 : await world(s.to); await page.evaluate((i) => window.__globe.flyTo(i, true), id); await still(); }
    if (s.sizes) { await page.evaluate((e) => [...document.querySelectorAll('button')].find((b) => b.textContent === e)?.click(), s.sizes); await wait(500); await still(); }
    if (s.ly || s.alt) await page.evaluate((q) => {
      const v = window.__globe, la = (q.lat * Math.PI) / 180, lo = (q.lon * Math.PI) / 180, n = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], up = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)];
      const r = q.ly ? q.ly * 9.4607304725808e12 : 6371 + q.alt, a = ((q.pitch ?? 0) * Math.PI) / 180;
      v.goTo({ pos: n.map((x) => x * r), fwd: n.map((x, i) => -x * Math.cos(a) + up[i] * Math.sin(a)), up: n.map((x, i) => x * Math.sin(a) + up[i] * Math.cos(a)), fov: q.fov ?? 50 }, true);
    }, s);
    if (s.wheel) { const b = await page.evaluate(() => { const r = window.__globe.canvas.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await page.mouse.move(...b); for (let i = 0; i < s.wheel[1]; i++) { await page.mouse.wheel(0, s.wheel[0] * 100); await wait(60); } await page.mouse.move(3, 3); }
    await wait(800); await still(); await wait(s.wait ?? 2500); await still();
    // (The sharp picture, and no other for two seconds: the quick one before it differs.)
    await page.evaluate(async () => { const v = window.__globe; for (let i = 0, was = -1, held = 0; i < 300 && held < 10; i++) { await new Promise((r) => setTimeout(r, 200)); held = v.kind === 'sharp' && v.lastSharp >= v.lastMove && v.settled() && v.drawn === was ? held + 1 : 0; was = v.drawn; } });
    await page.screenshot({ path: join(out, `${s.name}.png`), clip: await page.evaluate(() => { const r = window.__globe.canvas.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }) });
    said.push(`${s.name}: ${await page.evaluate(() => { const v = window.__globe; return `${v.at ?? '-'} ${v.renderer.drawnBy ?? ''} ${Math.hypot(...v.view.pos).toPrecision(6)} ${v.kind}`; })}`);
  }
  return `${said.join('\n')}\nfaults: ${faults.length} ${faults.slice(0, 3).join(' | ').slice(0, 500)}`;
};
