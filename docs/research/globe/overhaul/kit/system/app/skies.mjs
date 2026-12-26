// (Step 7) The sky of a place looked at, the picture alone: args { map, own: true (today's sky in its place) | false, sky: false (do not wait for the place's), pause,
//   shots: [{ name, l, b, fov, ground: degrees over the horizon, alt (km), level: the galaxy's plane level, days: the clock, wait }] }: `l`, `b` are directions on the galaxy's own axes (degrees).
// (The middle of `made.ts` `chain`'s galaxy: from Mida -40.0, -3.3; from Arma 44.1, -0.7; from Edda 76.3, -0.3.)
import { fromGalactic } from '../../../../../../../src/globe3d/outward.ts';
export default async ({ page, args, open, still, out, wait, faults }) => {
  const said = [], { writeFileSync } = await import('node:fs'), { join } = await import('node:path');
  if (args.map) { await open(args.map); await still(); }
  if (args.sky !== false) await page.waitForFunction(() => { const s = window.__globeSky?.(); return !s || ['there', 'failed'].includes(s.stage) && window.__globe.skyShare !== 0 || !s.key; }, null, { timeout: 100000 }).catch(() => said.push('no sky in time'));
  await wait(args.pause ?? 2500);
  if (args.own !== undefined) await page.evaluate((own) => { const r = window.__globe.renderer; if (own) { window.__kept = r.sky; r.sky = null; } else if (window.__kept) r.sky = window.__kept; window.__globe.invalidate?.(); }, args.own);
  for (const s of args.shots) {
    const l = (s.l * Math.PI) / 180, b = (s.b * Math.PI) / 180, dir = fromGalactic([Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)]);
    const pole = fromGalactic([0, 0, 1]);
    const o = await page.evaluate(async ({ dir, s, pole }) => {
      const v = window.__globe; if (s.days !== undefined) v.set({ time: Date.UTC(2026, 11, 24) + s.days * 86400000 }); const turned = (fwd, up) => { const w = { ...v.view, fwd, up }, c = v.inSystem() ? v.sys.cam(w, v.settings.time) : v.farCamera(w); return c.fwd; };
      const M = [turned([1, 0, 0], [0, 0, 1]), turned([0, 1, 0], [0, 0, 1]), turned([0, 0, 1], [1, 0, 0])], d = M.map((r) => r[0] * dir[0] + r[1] * dir[1] + r[2] * dir[2]), n = (a) => { const k = Math.hypot(...a); return a.map((x) => x / k); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      let out = n(d), R = 6371;
      if (s.ground !== undefined) { // (A place where that direction stands so high over the horizon: round an axis across it.)
        const side = n(cross(d, s.toward ?? [0, 0, 1])), a = ((90 - s.ground) * Math.PI) / 180, c = Math.cos(a), k = Math.sin(a), x = cross(side, d);
        out = n([0, 1, 2].map((i) => d[i] * c + x[i] * k));
      }
      const pos = out.map((x) => x * (R + (s.alt ?? 30000))), fwd = n(d);
      let up = s.level ? M.map((r) => r[0] * pole[0] + r[1] * pole[1] + r[2] * pole[2]) : s.ground !== undefined ? out : [0, 0, 1]; const e = up.reduce((t, x, i) => t + x * fwd[i], 0); up = n(up.map((x, i) => x - e * fwd[i]));
      v.goTo({ pos, fwd, up, fov: s.fov ?? 60 }, true);
      const got = turned(v.view.fwd, v.view.up); return { at: v.at, off: +(Math.acos(Math.min(1, got[0] * dir[0] + got[1] * dir[1] + got[2] * dir[2])) * 180 / Math.PI).toFixed(3) };
    }, { dir, s, pole });
    await wait(400); await still(); await wait(s.wait ?? 700);
    const box = await page.evaluate(() => { const c = window.__globe.canvas, r = c.getBoundingClientRect(); const st = document.getElementById('bare') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'bare' })); c.dataset.shown = '1'; st.textContent = 'body *{visibility:hidden!important} canvas[data-shown]{visibility:visible!important}'; return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await wait(150);
    const px = await page.screenshot({ clip: box, type: 'jpeg', quality: 94 });
    await page.evaluate(() => { document.getElementById('bare').textContent = ''; });
    writeFileSync(join(out, `${s.name}.jpg`), px); said.push(`${s.name} ${JSON.stringify(o)}`);
  }
  return said.join('\n') + `\nfaults: ${faults.length} ${faults.slice(0, 4).join(' | ').slice(0, 900)}`;
};
