// Milky Ways by one lot after another: node run.mjs <folder> lots <first> <last> [{"most":2.4,"spur":0.5}] [latitude,longitude,zoom ...]
const { card, PHOTO } = B, [first, last, o = '{}', ...views] = A, W = 1916, H = 1118, out = [];
for (let lot = Number(first); lot <= Number(last); lot++) {
  const g = await B.fromPlan(B.milkyWayTrial({ lot, ...JSON.parse(o) })), p = new PHOTO.Photo6(card, g.held, W, H), r = { lot, made: g.ms };
  for (const v of views.length ? views : ['90,180,0.153', '28,-60,0.45']) {
    const [lat, lon, zoom = 0, x = 0, y = 0] = v.split(',').map(Number), t = await B.run(p.still(PHOTO.longLens(lat, lon, zoom, W, H, [x, y, 0])));
    await B.save(`lot-${lot}-${v}.bin`, B.readBytes(p.picture)); r[v] = t.ms;
  }
  p.free(); g.making.dispose(); console.log(JSON.stringify(r), Math.round(card.held / 1e6), 'MB'); out.push(r);
}
return out;
