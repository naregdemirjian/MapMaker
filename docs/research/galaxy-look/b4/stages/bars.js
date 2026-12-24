// One galaxy, its smooth lights laid anew by one set of numbers after another: node run.mjs <folder> bars <list.json> [latitude,longitude,zoom ...]
// list.json (in the folder): {"of":"m51"} or {} (the default Milky Way), then [name, {"light.bar":300}] each: { "make": {}, "sets": [["now", {}]] }
const { card, PHOTO } = B, [list, ...views] = A, W = 1278, H = 746, out = [], { make = {}, sets } = await (await fetch(list)).json();
const plan = B.milkyWayTrial(make), g = await B.fromPlan(plan); console.log('made', g.ms, Math.round(card.held / 1e6), 'MB');
for (const [name, set] of sets) {
  const held = await B.lightAgain(g, plan, set), q = new PHOTO.Photo6(card, held, W, H), r = { name };
  for (const v of views.length ? views : ['90,180,0.153', '28,-60,0.45']) {
    const [lat, lon, zoom = 0, x = 0, y = 0] = v.split(',').map(Number), t = await B.run(q.still(PHOTO.longLens(lat, lon, zoom, W, H, [x, y, 0])));
    await B.save(`${name}-${v}.bin`, B.readBytes(q.picture)); r[v] = t.ms;
  }
  console.log(JSON.stringify(r), Math.round(card.held / 1e6), 'MB'); q.free(); out.push(r);
}
return out;
