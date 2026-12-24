// The soft picture's galaxy beside the draft and the finished one (step 6a): node run.mjs <folder> soft <galaxy> <which: soft,draft,whole> [latitude,longitude,zoom ...]
// Kept beside the pictures: each one's exposure from six heights, and its maps in 128 by 128 blocks (the dust as light sees it, the glow, the young light, hydrogen's).
const { card, PHOTO } = B, [name, which, ...views] = A, W = 958, H = 559, out = {}, gl = card.gl, plan = B.milkyWayTrial(JSON.parse(name.startsWith('{') ? name : name === 'milky-way' ? '{}' : `{"of":"${name}"}`)), tag = name.replace(/\W+/g, '-');
const read = (p) => { card.into(p); const a = new Float32Array(p.w * p.h * 4); gl.readPixels(0, 0, p.w, p.h, gl.RGBA, gl.FLOAT, a); return a; };
const blocks = (p, of) => { const a = read(p), n = 128, k = p.w / n, o = new Float32Array(n * n), c = new Float32Array(n * n); for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const q = Math.floor(j / k) * n + Math.floor(i / k); o[q] += of(a, 4 * (j * p.w + i)); c[q]++; } return o.map((v, i) => v / c[i]); };
for (const w of which.split(',')) {
  if (w === 'soft') (await B.softOf(plan)).making.dispose();          // (its programs are ready then: the times are those of a dial's step)
  const g = w === 'soft' ? await B.softOf(plan) : await B.fromPlan(plan, 200, w === 'draft' ? B.DRAFT : B.WHOLE), h = g.held, r = out[w] = { times: g.times ?? g.ms, held: Math.round(card.held / 1e6) };
  const t0 = performance.now(); r.meter = await B.meterOf(h); r.metering = Math.round(performance.now() - t0); r.glow = h.facts.glow; r.born = g.making.made.born;
  const maps = [blocks(h.gas, (a, c) => a[c]), blocks(h.gas, (a, c) => Math.exp(-a[c])), blocks(h.gas, (a, c) => a[c + 3] * h.facts.glow), blocks(h.haze, (a, c) => a[c]), blocks(h.haze, (a, c) => a[c + 1]), blocks(h.light, (a, c) => a[c] + a[c + 1] + a[c + 3]), blocks(h.gas, (a, c) => a[c + 2])];
  const all = new Float32Array(maps.length * 128 * 128); maps.forEach((m, i) => all.set(m, i * 128 * 128)); await B.save(`${tag}-${w}-maps.bin`, all);
  const p = new PHOTO.Photo6(card, h, W, H), look = w === 'soft' ? { ...PHOTO.PLAIN_LOOK, stars: 0 } : PHOTO.PLAIN_LOOK;
  for (const v of views.length ? views : ['90,180,0.153', '28,-60,0.45']) {
    const [lat, lon, zoom = 0, x = 0, y = 0] = v.split(',').map(Number), e = PHOTO.longLens(lat, lon, zoom, W, H, [x, y, 0]);
    await B.run(p.still(e, look)); const m = B.exposureAt(r.meter, e); p.tone.level = m.level; p.tone.share = m.share;
    await B.run(p.tone.develop({ smooth: p.smooth, points: p.points, sky: p.heaven }, look, h.facts)); await B.save(`${tag}-${w}-${v}.bin`, B.readBytes(p.picture));
  }
  p.free(); g.making.dispose(); console.log(w, JSON.stringify(r)); const e = gl.getError(); if (e) throw new Error('gl ' + e);
}
return Object.keys(out).join();
