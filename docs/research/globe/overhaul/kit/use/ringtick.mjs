// "Rings" ticked from where they cannot be seen: does the camera bring them into view? args { shots: [{ name, map, to, view: { lon, lat, r, fov } }] }
import { join } from 'node:path';
export default async ({ page, args, out, open, still, wait, world, faults }) => {
  const T = (id) => page.getByTestId(id), said = []; let on = null;
  const at = () => page.evaluate(() => { const v = window.__globe, p = v.view.pos, r = Math.hypot(...p); return `lon ${(Math.atan2(p[1], p[0]) * 180 / Math.PI).toFixed(1)} lat ${(Math.asin(p[2] / r) * 180 / Math.PI).toFixed(1)} r ${(r / 6371).toFixed(2)}`; });
  for (const s of args.shots) {
    if (s.map && s.map !== on) { await open(s.map); await wait(800); await still(); on = s.map; }
    if (s.look && await T('globe-look-quick').count()) { await T('globe-look-quick').selectOption(s.look); await wait(700); await still(); }
    if (s.to) { await page.evaluate((i) => window.__globe.flyTo(i, true), await world(s.to)); await wait(600); await still(); }
    if (!(await T('globe-look').count())) await T('globe-open-look').click(); await wait(400);
    if (await T('globe-rings').isChecked()) { await T('globe-rings').click(); await wait(500); }
    if (s.view) { await page.evaluate((q) => { const v = window.__globe, la = (q.lat * Math.PI) / 180, lo = (q.lon * Math.PI) / 180, n = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], up = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)]; v.goTo({ pos: n.map((x) => x * q.r * 6371), fwd: n.map((x) => -x), up, fov: q.fov ?? 58 }, true); }, s.view); await wait(500); await still(); }
    const a = await at(); await T('globe-rings').click(); await wait(2600); await still();
    said.push(`${s.name}: ${a} -> ${await at()}`); await page.screenshot({ path: join(out, `${s.name}.jpg`), type: 'jpeg', quality: 80 });
    if (s.undo) { await T('globe-rings').click(); await wait(500); }
  }
  return `${said.join('\n')}\nfaults ${faults.length}`;
};
