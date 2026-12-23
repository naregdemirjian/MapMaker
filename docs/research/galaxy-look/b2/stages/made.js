// A galaxy made and photographed by the app's own code: node run.mjs <folder> made <milky-way|m51|fleecy|lens|ragged> [latitude,longitude,zoom[,x,y] ...]   (28,-60,0 is how a map opens, 90,-90,0.153 from above, as the map lies)
const { card, PHOTO } = B, [name, ...views] = A, W = 1916, H = 1118, g = await B.made(name), before = card.held, p = new PHOTO.Photo6(card, g.held, W, H), out = { name, made: g.ms, slices: g.slices, most: g.most, galaxy: before / 1e6, photo: (card.held - before) / 1e6, views: {} };
for (const v of views.length ? views : ['28,-60,0']) {
  const [lat, lon, zoom = 0, x = 0, y = 0] = v.split(',').map(Number), e = PHOTO.longLens(lat, lon, zoom, W, H, [x, y, 0]), r = await B.run(p.still(e));
  await B.save(`made-${name}-${v}.bin`, B.readBytes(p.picture)); out.views[v] = { ms: r.ms, slowest: r.slowest, level: p.tone.level, share: p.tone.share, stars: p.stars.many, glow: p.glow.many };
}
out.mostWithPhoto = card.most / 1e6; return out;
