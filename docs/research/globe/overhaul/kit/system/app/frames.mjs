// A flight in the app picture by picture: the page's own clock is held and moved on by hand (1/fps of a second a frame), so that a
// slow browser shows what a fast card does. args: { to: name | null | { out: n } (step 7: the nth map further out), name, fps, at: [seconds after the click] | film: true, more:
// seconds after the arrival, click2: { at: seconds, to: name | null }, page: true (the whole page, not the globe alone), sharp: false
// (the sharpness this slow browser has come down to; else as many dots on the move as a card that keeps up has), pace: real
// seconds one of the flight's takes at least (what is made meanwhile then comes when it would) }.
import { join } from 'node:path'; import { mkdirSync, writeFileSync } from 'node:fs';
export default async ({ page, log, out, args, world, wait, at }) => {
  const { to, name, fps = 60, film = false, more = 0.6, click2 = null, pace = 0, sharp = true } = args, list = args.at ?? []; mkdirSync(join(out, name), { recursive: true });
  await page.evaluate(() => {
    if (window.__clock) return;
    const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window), now = performance.now.bind(performance), q = new Map(); let on = false, t = 0, n = 1e9;
    window.requestAnimationFrame = (f) => { if (!on) return raf(f); q.set(++n, f); return n; };
    window.cancelAnimationFrame = (i) => { if (!q.delete(i)) caf(i); };
    performance.now = () => (on ? t : now());
    window.__clock = { hold() { t = now(); on = true; window.__globe.renderer.behind = () => false; /* (every picture asked for is drawn: D1191) */ }, step(ms) { t += ms; const l = [...q.values()]; q.clear(); for (const f of l) f(t); }, go() { on = false; delete window.__globe.renderer.behind; const l = [...q.values()]; q.clear(); for (const f of l) raf(f); } };
    window.__shot = (q = 0.92) => {
      const v = window.__globe, c = new OffscreenCanvas(v.canvas.width, v.canvas.height), x = c.getContext('2d'); x.drawImage(v.canvas, 0, 0);
      for (const id of ['globe-space', 'globe-names', 'globe-worlds']) { const l = document.querySelector(`[data-testid=${id}]`); if (l && l.style.display !== 'none' && l.width) x.drawImage(l, 0, 0, c.width, c.height); }
      return c.convertToBlob({ type: 'image/jpeg', quality: q }).then(async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); });
    };
  });
  const press = async (n) => { const id = n === null ? 'outside' : n.out ? `out-${n.out}` : await world(n); await page.evaluate((x) => document.querySelector(`[data-testid=globe-fly-${x}]`).click(), String(id)); };
  await page.evaluate((all) => { window.__clock.hold(); if (all) { window.__globe.scale = 1; window.__globe.frameGaps = []; } }, sharp); await wait(100); await press(to); await wait(100);
  const got = [], step = 1000 / fps; let i = 0, came = null, second = false; const t0 = Date.now();
  for (; i < fps * 30; i++) {
    const s = i / fps, want = film || list.some((x) => Math.abs(x - s) < 0.5 / fps);
    if (click2 && !second && s >= click2.at) { second = true; await press(click2.to); await wait(60); }
    if (pace) while (Date.now() - t0 < s * pace * 1000) await wait(20);
    const r = await page.evaluate(async ({ step, want }) => {
      // (At rest nothing is drawn, and the canvas is empty to whoever reads it: the picture that stands is taken again.)
      const v = window.__globe, had = v.drawn; window.__clock.step(i0 === 0 ? 0 : step); i0++; const b = want ? (v.drawn === had && window.__was ? window.__was : (window.__was = await window.__shot())) : null, on = v.inSystem();
      return { b, flying: v.flying, at: v.at, came: v.worn?.came, share: v.sys?.flight?.share, shown: !!v.inventedShown(), clouds: v.cloudsShown?.(), by: v.renderer.drawnBy, eyeS: on?.eyeS };
    }, { step, want }).catch(async (e) => { if (!/i0/.test(String(e))) throw e; await page.evaluate(() => { window.i0 = 0; }); return null; });
    if (!r) { i--; continue; }
    if (r.b) writeFileSync(join(out, name, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(r.b, 'base64'));
    if (want && args.page) await page.screenshot({ path: join(out, name, `${String(i).padStart(4, '0')}-page.png`) });
    got.push({ s: +s.toFixed(3), ...r, b: undefined });
    if (r.flying) came = null; else if (came === null && i > 1) { came = s; log(name, 'there after', s.toFixed(2), 's'); }
    if (came !== null && s > came + more) break;
  }
  await page.evaluate(() => { window.__clock.go(); window.i0 = 0; });
  writeFileSync(join(out, name, 'frames.json'), JSON.stringify(got)); return { name, there: came, frames: got.length, now: await at() };
};
