// The studio's soft picture, while a dial moves (live.mjs): ask <port> soft <width>x<height> <name of the try> '<{"a":{"start":"lens"}}>' latitude,longitude,zoom[,x,y,z] ...
const { PHOTO, card } = B, [size, name, list, ...views] = A, [W, H] = size.split('x').map(Number), out = [];
for (const [id, o] of Object.entries(JSON.parse(list))) {
  const plan = B.milkyWayTrial(o), g = await B.softOf(plan), held = g.held, meter = await B.meterOf(held, undefined, undefined, plan.s), p = new PHOTO.Photo6(card, held, W, H), look = { ...PHOTO.PLAIN_LOOK, stars: 0 };
  for (const v of views) {
    const [lat, lon, zoom = 0, x = 0, y = 0, z = 0] = v.split(',').map(Number), e = PHOTO.longLens(lat, lon, zoom, W, H, [x, y, z]), t = performance.now(); await B.run(p.still(e, look)); const m = B.exposureAt(meter, e); p.tone.level = m.level; p.tone.share = m.share;
    await B.run(p.tone.develop({ smooth: p.smooth, points: p.points, sky: p.heaven }, look, held.facts)); await B.png(`${name}-${id}-${v}`, B.readBytes(p.picture), W, H); out.push(`${id} ${v}: foundation ${Math.round(g.times.ground)} ms, gas ${g.times['soft gas']}, light ${g.times['soft light']}, photographed ${Math.round(performance.now() - t)} ms, exposure ${m.level.toFixed(3)}`);
  }
  p.free(); g.making.dispose();
}
return out.join('\n');
