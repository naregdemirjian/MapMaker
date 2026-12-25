// What a frame costs along a flight, against a world drawn in full at its arrival (the least of n takes each; software drawing: only the ratios say something).
// args { from, to, W, H, n, shares, sizes, name }
export default async ({ page, log, save, args }) => {
  const a = { from: 1002, to: 1004, W: 640, H: 373, n: 3, sizes: 'true', shares: [0, 0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.64, 0.66, 0.68, 0.7, 0.72, 0.75, 0.8, 0.9, 1], name: 'cost', time: '2026-03-20T12:00:00Z', ...args };
  const rows = [];
  const first = await page.evaluate((a) => {
    const s = window.__system, v = window.__globe; s.open(s.map, a.sizes); s.reset(); v.set({ speed: 0 });
    const time = Date.parse(a.time), asp = a.W / a.H, out = s.outside(time, asp), cam = a.outside ? out : s.arrive(a.from, s.arrive(a.to, out.eye, time, asp).eye, time, asp), p = s.click(a.from, a.to, cam, time, asp);
    window.__cost = (w, extra, q) => { const st = s.staged({ ...w, ...extra }, a.W, a.H), took = []; let r; for (let i = 0; i <= a.n; i++) { r = s.shot({ ...w, stops: 0.3, names: false, lines: false, q, ...extra }, a.W, a.H); v.renderer.sync(); took.push(r.ms); } return { ms: Math.min(...took.slice(1)), full: r.full, small: r.small, balls: r.balls, points: r.points, dots: r.dots }; };
    return { seconds: p.seconds };
  }, a);
  for (const x of a.shares) for (const q of ['quick', 'sharp']) {
    const r = await page.evaluate(({ x, q }) => window.__cost(window.__system.along(x), {}, q), { x, q });
    rows.push({ share: x, q, ...r });
  }
  const at = (x, q) => rows.find((r) => r.share === x && r.q === q).ms;
  for (const x of a.shares) { const r = rows.find((r) => r.share === x && r.q === 'quick'); log(a.name, x.toFixed(2), `on the move ${at(x, 'quick').toFixed(1)} ms = ${(at(x, 'quick') / Math.max(at(0, 'quick'), at(1, 'quick'))).toFixed(2)}`, `sharp ${at(x, 'sharp').toFixed(1)} ms = ${(at(x, 'sharp') / Math.max(at(0, 'sharp'), at(1, 'sharp'))).toFixed(2)}`, 'full', r.full, 'small', JSON.stringify(r.small), 'balls', r.balls, 'points', r.points, 'dots', JSON.stringify(r.dots)); }
  save(a.name, Buffer.from(JSON.stringify(rows, null, 1)).toString('base64'), 'json');
};
