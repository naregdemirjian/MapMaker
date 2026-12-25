// The whole system from outside. args { sizes, names, lines, W, H, high, round, q, name, time, stops, near: a body to stand nearer to }
export default async ({ page, log, save, args }) => {
  const a = { sizes: 'true', names: true, lines: true, W: 1916, H: 1118, high: 32, round: -90, q: 'sharp', name: 'outside', time: '2026-03-20T12:00:00Z', stops: null, ...args };
  const r = await page.evaluate((a) => {
    const s = window.__system, v = window.__globe; s.open(s.map, a.sizes); s.reset(); v.set({ speed: 0, ...(a.set ?? {}) });
    const time = Date.parse(a.time), cam = s.outside(time, a.W / a.H, a.high, a.round);
    return s.shot({ cam, time, eyeS: s.lightAt(-1, time, cam.eye), names: a.names, lines: a.lines, q: a.q, stops: a.stops, ...(a.shot ?? {}) }, a.W, a.H);
  }, a);
  save(a.name, r.png); delete r.png; log(a.name, JSON.stringify({ ...r, stops: +r.stops.toFixed(2) }));
};
