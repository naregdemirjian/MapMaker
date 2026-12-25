// Galaxies from the side, each made once (live.mjs): ask <port> side <tiny|draft|whole> <width>x<height> <name of the try> '<{"ngc4013":{"start":"ngc4013"},"mw":{}}>' 0,205,0.6 [latitude,longitude,zoom,x,y,z ...]
const { PHOTO, K } = B, [fineness, size, name, list, ...views] = A, [W, H] = size.split('x').map(Number), out = [];
for (const [id, o] of Object.entries(JSON.parse(list))) {
  const plan = B.milkyWayTrial(o), key = `${fineness} ${o.of ?? ''} ${o.start ?? ''} ${o.ground ?? ''}`, g = await B.kept(key, plan, fineness === 'tiny' ? { ...B.TINY.whole, clusters: undefined } : fineness === 'draft' ? { ...B.WHOLE, ...B.DRAFT, clusters: undefined, pieces: 0 } : B.WHOLE);
  for (const v of views) { const [lat, lon, zoom = 0, x = 0, y = 0, z = 0] = v.split(',').map(Number), e = PHOTO.longLens(lat, lon, zoom, W, H, [x, y, z]), t = performance.now(); if (o.pieces !== false) await B.pieces(g, e); const t1 = performance.now(), r = await B.photographed(g, plan.s, e, W, H, { lift: o.lift, look: o.look && { ...PHOTO.PLAIN_LOOK, ...o.look } }); await B.png(`${name}-${id}-${v}`, r.bytes, W, H); out.push(`${id} ${v}: made ${g.ms}, pieces ${Math.round(t1 - t)}, photographed ${r.ms} ms, exposure ${r.level.toFixed(3)}, ${Math.round(B.card.held / 1e6)} MB`); }
}
return out.join('\n');
