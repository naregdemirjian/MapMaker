// A flight's pictures. args { from, to, W, H, q, name, sizes, names, lines, time, set } and either `frames` (its moments, 0 to 1; PNG)
// or `film` (frames a second; JPEG, for ffmpeg). `outside`: it starts from the system seen from outside; `to` 0: it ends there.
// The eye's opening is held between what the start and the arrival ask for (each measured once, small), never measured on the way.
export default async ({ page, log, save, args }) => {
  const a = { from: 1002, to: 1004, W: 958, H: 559, q: 'sharp', sizes: 'true', names: true, lines: true, time: '2026-03-20T12:00:00Z', name: 'flight', ...args };
  const plan = await page.evaluate((a) => {
    const s = window.__system, v = window.__globe; s.open(s.map, a.sizes); s.reset(); v.set({ speed: 0, ...(a.set ?? {}) });
    const time = Date.parse(a.time), asp = a.W / a.H, out = s.outside(time, asp), cam = a.outside ? out : s.arrive(a.from, a.start ?? (a.to ? s.arrive(a.to, out.eye, time, asp).eye : out.eye), time, asp);
    const plan = s.click(a.outside ? 0 : a.from, a.to, cam, time, asp), end = (x) => { const w = s.along(x), r = s.shot({ ...w, stops: null, names: false, lines: false, q: 'quick' }, 480, Math.round(480 / asp)); return r.stops; };
    return { ...plan, stops: [end(0), end(1)] };
  }, a);
  log(a.name, `${plan.seconds.toFixed(1)} s, length ${plan.length.toFixed(1)}, clear ${plan.clear.toFixed(2)}, planned in ${plan.planned.toFixed(0)} ms, light ${plan.S.map((x) => x.toFixed(3)).join(' to ')}, the eye opens ${plan.stops.map((x) => x.toFixed(2)).join(' to ')} stops`, JSON.stringify(plan.way));
  const n = a.film ? Math.round(plan.seconds * a.film) : 0, shares = a.film ? Array.from({ length: n + 1 }, (_, i) => i / n) : a.frames ?? [0, 0.15, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], rows = [];
  for (let i = 0; i < shares.length; i++) {
    const r = await page.evaluate(({ a, x, stops }) => {
      const s = window.__system, w = s.along(x), e = s.V.ease(x);
      return s.shot({ ...w, stops: stops[0] * (1 - e) + stops[1] * e, names: a.names, lines: a.lines, q: a.q }, a.W, a.H, a.film ? 'image/jpeg' : 'image/png');
    }, { a, x: shares[i], stops: plan.stops });
    save(`${a.name}-${String(i).padStart(3, '0')}`, r.png, a.film ? 'jpg' : 'png');
    rows.push({ share: +shares[i].toFixed(4), full: r.full, small: r.small, stops: +r.stops.toFixed(2), peak: +r.peak.toFixed(3), ms: Math.round(r.ms), balls: r.balls, points: r.points, dots: r.dots });
  }
  save(a.name, Buffer.from(JSON.stringify({ plan, rows }, null, 1)).toString('base64'), 'json');
  for (const r of rows.filter((_, i) => !a.film || i % Math.max(1, Math.round(rows.length / 12)) === 0)) log(r.share.toFixed(2), 'full', r.full, 'small', JSON.stringify(r.small), 'stops', r.stops, 'peak', r.peak, `${r.ms} ms`, 'balls', r.balls, 'points', r.points, JSON.stringify(r.dots));
};
