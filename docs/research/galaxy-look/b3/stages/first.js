// What the making takes stage by stage (all, on the interface's thread, its longest stretch; ms), and how many stars a whole view has down to each brightness: node run.mjs <folder> first <galaxy>
const { card, PHOTO } = B, g = await B.making(A[0] ?? 'milky-way'), h = g.held, out = { foundation: g.foundation, ms: g.ms, most: g.most, now: g.now, at: g.at, stars: {}, young: {}, rays: {} };
const eye = PHOTO.longLens(28, -60, 0, 1916, 1118), all = { ...eye, width: 1e9, height: 1e9 }, stars = new PHOTO.Stars6(card, h), glow = new PHOTO.Glow6(card, h);
for (const m of [-2.55, -3, -3.25, -3.5, -3.75, -4]) { const r = await B.run(stars.count(h, all, { old: m, aged: m, young: -9 }, [1, 1, 1, 0, 0])); const old = stars.many.field; await B.run(stars.count(h, all, { old: m, aged: m, young: -9 }, [0, 0, 0, 1, 0])); out.stars[m] = [old, stars.many.field, r.ms]; }
for (const m of [-2, -2.5, -3, -3.5, -4, -4.5, -5]) { const r = await B.run(stars.count(h, all, { old: -4, aged: -4, young: m }, [0, 0, 0, 0, 1])); out.young[m] = [stars.many.young, r.ms]; }
await B.run(glow.count(h, all)); out.pink = glow.many; out.clusters = h.young.n;
for (const k of [1, 2, 3, 4]) { const e = { ...eye, width: Math.ceil(1916 / k), height: Math.ceil(1118 / k), focal: eye.focal / k }, l = card.pic(e.width, e.height, card.gl.RGBA16F, true), t = card.pic(e.width, e.height, card.gl.RGBA16F, true), r = await B.run([PHOTO.raysJob(card, h, e, PHOTO.PLAIN_LOOK, PHOTO.leftOf(PHOTO.deepIn(h, eye)), { light: l, through: t }, { lifted: false })]); out.rays[k] = r.ms; card.free(l, t); }
return out;
