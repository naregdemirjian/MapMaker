// Bodies of the outside view close up, by the same camera with a long lens. args { ids, sizes, fov, W, H, variants: { name: shot patch }, name, time }
export default async ({ page, log, save, args }) => {
  const a = { ids: [1002, 1004, 1005], sizes: 'enlarged', W: 320, H: 320, fov: 2.2, variants: { auto: {} }, q: 'sharp', time: '2026-03-20T12:00:00Z', name: 'near', ...args };
  for (const id of a.ids) for (const [k, patch] of Object.entries(a.variants)) {
    const r = await page.evaluate(({ a, id, patch }) => {
      const s = window.__system, v = window.__globe; s.open(s.map, a.sizes); s.reset(); v.set({ speed: 0, ...(a.set ?? {}) });
      const time = Date.parse(a.time), cam = s.outside(time, 1916 / 1118), d = s.course.discs(time).find((d) => d.id === id), to = d.at.map((x, i) => x - cam.eye[i]), l = Math.hypot(...to), fwd = to.map((x) => x / l);
      const r = s.shot({ cam: { ...cam, fwd, fov: a.fov }, time, eyeS: s.lightAt(id, time), names: false, lines: false, q: a.q, stops: 0, ...patch }, a.W, a.H);
      const star = s.course.space.bodies.find((b) => b.star), ps = s.course.space.places(time);
      return { ...r, light: s.lightAt(id, time), km: l, R: d.R, toStar: ps.get(1001).map((x, i) => x - ps.get(id)[i]) };
    }, { a, id, patch });
    save(`${a.name}-${id}-${k}`, r.png); delete r.png; log(a.name, id, k, JSON.stringify(r));
  }
};
