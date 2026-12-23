// How many stars and pink points a view asks for, at several nearnesses: node run.mjs <folder> counts [latitude] [zoom ...]
const { card, PHOTO } = B, { held } = await B.galaxy('first'), stars = new PHOTO.Stars6(card, held), glow = new PHOTO.Glow6(card, held), out = [], lat = +(A[0] ?? 28);
for (const [where, x, y] of [['the middle', 0, 0], ['an arm', -0.5, -8.3]]) for (const z of A.length > 1 ? A.slice(1).map(Number) : [0, 1, 2.17, 3.17, 4.17, 5.9]) {
  const e = PHOTO.longLens(lat, -60, z, 1916, 1118, [x, y, 0]), d = PHOTO.deepIn(held, e), a = await B.run(stars.count(held, e, d)), kinds = {};
  for (const [k, only] of [['old', [1, 1, 0, 0, 0]], ['bulge', [0, 0, 1, 0, 0]], ['middle-aged', [0, 0, 0, 1, 0]]]) { await B.run(stars.count(held, e, d, only)); kinds[k] = +(stars.many.field / 1e6).toFixed(2); }
  await B.run(stars.count(held, e, d, [0, 0, 0, 0, 1])); const g = await B.run(glow.count(held, e));
  out.push({ where, zoom: z, pc: +(1000 * held.facts.unit * PHOTO.perPixel(e)).toFixed(2), deep: +d.old.toFixed(2), ...kinds, young: +(stars.many.young / 1e6).toFixed(2), pink: +(glow.many.reduce((p, v) => p + v, 0) / 1e6).toFixed(2), ms: a.ms + g.ms });
}
return out;
