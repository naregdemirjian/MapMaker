// A kept galaxy with its lights weighed otherwise, the camera set anew (step 6s): what a law could do, before it is written.
// ask <port> mix <tiny|draft|whole> <width>x<height> <name of the try> '<the list as side has it>' '{"<name>":{"old":1,"middle":1,"aged":1,"veil":1,"thin":1,"pink":1,"dust":1,"young":1,"stars":1,"sky":1,"level":<the camera set to this, else by its own rule>,"by":<so many times that>,"share":...}}' latitude,longitude,zoom[,x,y,z] ...
const { PHOTO, card } = B, [fineness, size, name, list, ways, ...views] = A, [W, H] = size.split('x').map(Number), out = [], gl = card.gl;
const fine = fineness === 'tiny' ? { ...B.TINY.whole, clusters: undefined } : fineness === 'draft' ? { ...B.WHOLE, ...B.DRAFT, clusters: undefined, pieces: 0 } : B.WHOLE;
for (const [id, o] of Object.entries(JSON.parse(list))) {
  const plan = B.milkyWayTrial(o), g = await B.kept(`${fineness} ${o.of ?? ''} ${o.start ?? ''} ${o.ground ?? ''}`, plan, fine), m = g.making.made;
  const weighed = (p, by) => { if (by.every((v) => v === 1)) return null; const a = B.read(p), n = p.w, b = new Float32Array(a.length); for (let j = 0; j < n; j++) for (let i = 0; i < n * 4; i++) b[(n - 1 - j) * n * 4 + i] = a[j * n * 4 + i] * by[i & 3]; return card.pic(n, n, gl.RGBA16F, true, b); };
  for (const [way, q] of Object.entries(JSON.parse(ways))) {
    const v = (k) => q[k] ?? 1, facts0 = PHOTO.heldOf(m, plan.s), light = weighed(m.light, [v('old'), v('middle'), 1, v('aged')]), haze = weighed(m.haze, [v('veil'), v('thin'), 1, 1]), held = { ...facts0, ...(light ? { light } : {}), ...(haze ? { haze } : {}), facts: { ...facts0.facts, young: [facts0.facts.young[0], facts0.facts.young[1], facts0.facts.young[2] * v('young')] } };
    const look = { ...PHOTO.PLAIN_LOOK, gas: v('pink'), dust: v('dust'), background: v('sky'), stars: PHOTO.PLAIN_LOOK.stars * v('stars') }, meter = await B.meterOf(held, undefined, undefined, plan.s);
    for (const view of views) {
      const [lat, lon, zoom = 0, x = 0, y = 0, z = 0] = view.split(',').map(Number), e = PHOTO.longLens(lat, lon, zoom, W, H, [x, y, z]), cam = B.exposureAt(meter, e), p = new PHOTO.Photo6(card, held, W, H); await B.run(p.still(e, look)); p.tone.level = (q.level ?? cam.level) * v('by'); if (q.share) Object.defineProperty(p.tone, 'share', { get: () => q.share, set() {} });
      await B.run(p.tone.develop({ smooth: p.smooth, points: p.points, sky: p.heaven }, look, held.facts)); await B.png(`${name}-${id}-${way}-${view}`, B.readBytes(p.picture), W, H); p.free(); out.push(`${id} ${way} ${view}: exposure ${cam.level.toFixed(3)}, share ${p.tone.share.toFixed(2)}`);
    }
    card.free(...[light, haze].filter(Boolean));
  }
}
return out.join('\n');
