// Short films through "Make the film", at the places given; their frames put side by side. args { films: [{ map, to (a world; null: the whole system), stand: [lon, lat], look, path, seconds, fps, speed, name, eye }], frames }
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
const newest = (dir, since) => { let best = null; const walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(webm|mp4)$/.test(f.name)) { const t = statSync(p).mtimeMs; if (t >= since && (!best || t > best.t)) best = { p, t }; } } }; walk(dir); return best?.p ?? null; };
export default async ({ page, args, out, open, still, world, wait, faults }) => {
  const T = (id) => page.getByTestId(id), said = [], root = process.env.KEEP ?? join(out, '..', '..', 'keep');
  await page.evaluate(() => document.getElementById('same')?.remove());
  let on = null;
  for (const c of args.films) {
    if (on !== c.map) { await open(c.map); await wait(600); await still(); on = c.map; }
    if (await T('globe-sheet-close').count()) { await T('globe-sheet-close').click(); await wait(200); }
    if (c.to !== undefined) { await page.evaluate((i) => window.__globe.flyTo(i, true), c.to === null ? -1 : await world(c.to)); await wait(900); await still(); }
    if (c.level !== undefined) { await page.evaluate((i) => window.__globe.flyTo(i, true), c.level); await wait(1500); await still(); }
    if (c.world) { await T('globe-world-quick').selectOption(c.world); await wait(2500); await still(); }
    if (c.preset) { await page.evaluate((p) => window.__globe.goToPreset(p, true), c.preset); await wait(900); await still(); }
    if (c.look && await T('globe-look-quick').count() && await T('globe-look-quick').inputValue() !== c.look) { await T('globe-look-quick').selectOption(c.look); await wait(400); }
    if (c.time) await page.evaluate((t) => window.__globe.set({ ...window.__globe.settings, time: Date.parse(t) }), c.time);
    if (c.stand) { await page.evaluate(([lon, lat]) => window.__globe.standAt(lon, lat), c.stand); await wait(3500); await still(); }
    if (c.up) { await page.evaluate(({ lon, lat, km }) => { const g = window.__globe, R = 6371, r = R + km, lo = lon * Math.PI / 180, la = lat * Math.PI / 180, pos = [r * Math.cos(la) * Math.cos(lo), r * Math.cos(la) * Math.sin(lo), r * Math.sin(la)], n = Math.hypot(...pos), up = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)]; g.goTo({ pos, fwd: pos.map((v) => -v / n), up, fov: 58 }, true); }, c.up); await wait(900); await still(); }
    // What the panel offers here.
    await page.getByRole('button', { name: 'Pictures and films' }).first().click(); await wait(400);
    const offers = await page.evaluate(() => { const o = (id) => [...document.querySelectorAll(`[data-testid=${id}] option`)].map((x) => x.textContent), v = document.querySelector('[data-testid=globe-film-path]')?.value; return { paths: o('globe-film-path'), path: v, clocks: o('globe-film-clock'), clock: document.querySelector('[data-testid=globe-film-clock]')?.selectedOptions[0]?.textContent, eclipse: document.querySelector('[data-testid=globe-eclipse]')?.textContent ?? '' }; });
    if (!c.path) { said.push(`${c.name}: ${JSON.stringify(offers)}`); await T('globe-sheet-close').click().catch(() => {}); continue; }
    const t0 = Date.now(), n0 = faults.length, w = c.size ?? [960, 540];
    await page.evaluate((o) => window.__globeFilm(o), { path: c.path, seconds: c.seconds ?? 2, fps: c.fps ?? 6, speed: c.speed ?? 0, size: w, format: 'webm', quality: 'good' });
    const note = await T('globe-film-note').textContent().catch(() => '(no note)'), file = newest(root, t0 - 2000), dir = join(out, c.name);
    rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    if (file) execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-pix_fmt', 'yuvj420p', '-q:v', '3', join(dir, '%03d.jpg')]);
    const n = readdirSync(dir).length; said.push(`${c.name}: ${n} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s; ${note}; new faults ${faults.length - n0}${faults.length > n0 ? ` ${JSON.stringify(faults.slice(n0)).slice(0, 300)}` : ''}; offers ${JSON.stringify(offers.paths)} path ${offers.path}, clock ${offers.clock}`);
    await T('globe-sheet-close').click().catch(() => {}); await wait(300);
  }
  return said.join('\n');
};
