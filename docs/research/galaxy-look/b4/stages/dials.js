// Many galaxies of the studio's, one after another, at one size (step 6a): node run.mjs <folder> dials <list.json> <soft|tiny|draft|whole|old: the look before|best: that at its sharpest> <width> <height> [latitude,longitude,zoom ...]
// `list.json` in the folder: [["name", {"of":"m51","dials":{"winding":30}}], ...]. Kept: <name>-<view>.bin (raw bytes), and in <list>.json's place `<list>-shapes.json` where each one's shape says its arms lie.
const { card, PHOTO } = B, [list, which, w, h, ...views] = A, W = +w, H = +h, all = await (await fetch('/' + list)).json(), gl = card.gl, shapes = {}, told = [];
if (which === 'soft') (await B.softOf(B.milkyWayTrial({}))).making.dispose();
for (const [name, o] of all) {
  if (which === 'old' || which === 'best') { for (const v of views) { const [lat, lon, zoom = 0] = v.split(',').map(Number); await B.save(`${name}-${v}-old.bin`, await B.oldOf(o, lat, lon, zoom, W, H, which === 'best')); } continue; }
  const plan = B.milkyWayTrial(o), g = which === 'soft' ? await B.softOf(plan) : await B.fromPlan(plan, 200, which === 'tiny' ? B.TINY.whole : which === 'draft' ? B.DRAFT : B.WHOLE), held = g.held, meter = await B.meterOf(held);
  const p = new PHOTO.Photo6(card, held, W, H), look = which === 'soft' ? { ...PHOTO.PLAIN_LOOK, stars: 0 } : PHOTO.PLAIN_LOOK; shapes[name] = o.of === 'milky-way' ? [] : B.shapeOf(o);
  for (const v of views) {
    const [lat, lon, zoom = 0, x = 0, y = 0, z = 0] = v.split(',').map(Number), e = PHOTO.longLens(lat, lon, zoom, W, H, [x, y, z]);
    await B.run(p.still(e, look)); const m = B.exposureAt(meter, e); p.tone.level = m.level; p.tone.share = m.share; told.push(`${name} ${v}: ${m.level.toFixed(3)} ${m.share.toFixed(3)}`);
    await B.run(p.tone.develop({ smooth: p.smooth, points: p.points, sky: p.heaven }, look, held.facts)); await B.save(`${name}-${v}.bin`, B.readBytes(p.picture));
  }
  p.free(); g.making.dispose(); const e = gl.getError(); if (e) throw new Error('gl ' + e);
}
if (which !== 'old' && which !== 'best') await fetch('/save/' + list.replace('.json', '-shapes.json'), { method: 'POST', body: JSON.stringify(shapes) });
return told.join('\n');
