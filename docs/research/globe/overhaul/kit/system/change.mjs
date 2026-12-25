// The change of the world in full, at one and the same moment: drawn both ways, and what differs. args { from, to, side: 'arrive' | 'leave', dots, W, H, q, sizes, time, name, stops }
export default async ({ page, log, save, args }) => {
  const a = { from: 1002, to: 1004, side: 'arrive', dots: 14, W: 1916, H: 1118, q: 'sharp', sizes: 'true', time: '2026-03-20T12:00:00Z', name: 'change', ...args };
  const r = await page.evaluate(async (a) => {
    const s = window.__system, v = window.__globe; s.open(s.map, a.sizes); s.reset(); v.set({ speed: 0, clouds: true, ...(a.set ?? {}) }); if (a.bare) for (const id of [1002, 1004, 1006]) s.bare(id);
    const time = Date.parse(a.time), asp = a.W / a.H, cam = s.arrive(a.from, s.arrive(a.to, s.outside(time, asp).eye, time, asp).eye, time, asp), p = s.click(a.from, a.to, cam, time, asp), id = a.side === 'arrive' ? a.to : a.from;
    // (The share of the flight at which that world has so many dots.)
    const at = (x) => { const w = s.along(x), d = s.course.discs(w.time).find((d) => d.id === id); return s.V.dotsOf(w.cam.eye, d, w.cam.fov, a.W); };
    let lo = a.side === 'arrive' ? 0.4 : 0.05, hi = a.side === 'arrive' ? 1 : 0.5;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if ((at(m) < a.dots) === (a.side === 'arrive')) lo = m; else hi = m; }
    const x = (lo + hi) / 2, w = s.along(x), b = { cam: w.cam, time: w.time, eyeS: w.eyeS, names: false, lines: false, q: a.q };
    // (The world in full; its small picture on its ball, the other world or none in full; the ball alone, before its pictures are there.)
    const other = a.other ?? null, first = s.shot({ ...b, stops: a.stops ?? null, full: id, there: 0, small: other ? [other] : [] }, a.W, a.H), stops = first.stops;
    const ball = s.shot({ ...b, stops, full: other, there: 0, small: [] }, a.W, a.H), over = s.shot({ ...b, stops, full: other, there: 0, small: [id] }, a.W, a.H), world = first;
    const px = async (r) => { const i = new Image(); i.src = `data:image/png;base64,${r.png}`; await i.decode(); const c = document.createElement('canvas'); c.width = a.W; c.height = a.H; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, a.W, a.H).data; };
    const [A, O, B] = [await px(ball), await px(over), await px(world)], d = s.course.discs(w.time).find((d) => d.id === id), c = s.V.onPicture(w.cam, a.W, a.H, d.at), R = a.dots;
    const compare = (P, Q, inside) => { let n = 0, sum = 0, most = 0, off = 0; const mp = [0, 0, 0], mq = [0, 0, 0], lin = (v) => ((v / 255 + 0.055) / 1.055) ** 2.4;
      for (let y = 0; y < a.H; y++) for (let q = 0; q < a.W; q++) { const dd = c ? Math.hypot(q + 0.5 - c[0], y + 0.5 - c[1]) : 1e9; if (inside ? dd > R * 1.15 : dd < R * 1.6) continue; const i = 4 * (y * a.W + q); let m = 0; for (let k = 0; k < 3; k++) { m = Math.max(m, Math.abs(P[i + k] - Q[i + k])); mp[k] += lin(P[i + k]); mq[k] += lin(Q[i + k]); } n++; sum += m; if (m > 8) off++; if (m > most) most = m; }
      return { n, mean: sum / n, most, over8: off, a: mp.map((v) => +(v / n).toFixed(4)), b: mq.map((v) => +(v / n).toFixed(4)) }; };
    v.set({ clouds: true }); return { share: x, stops, png: { ball: ball.png, over: over.png, world: world.png }, at: c, sky: { small_world: compare(O, B, false) }, world: { small_world: compare(O, B, true), ball_world: compare(A, B, true) }, counts: [ball, over, world].map((q) => ({ full: q.full, balls: q.balls, points: q.points, more: q.more, gain: q.gain, scene: q.scene })) };
  }, a);
  for (const [k, p] of Object.entries(r.png)) save(`${a.name}-${k}`, p);
  delete r.png; save(a.name, Buffer.from(JSON.stringify(r, null, 1)).toString('base64'), 'json');
  log(a.name, `share ${r.share.toFixed(4)} stops ${r.stops.toFixed(2)} at ${r.at?.map((x) => x.toFixed(1))}`, 'SKY', JSON.stringify(r.sky), 'WORLD', JSON.stringify(r.world), JSON.stringify(r.counts));
};
