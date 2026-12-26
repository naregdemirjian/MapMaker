// Where the time of one photograph at rest goes, by kinds of work: ask <port> paces <tiny|draft|whole> <width>x<height> '<the list as side has it>' latitude,longitude,zoom [more views]
// (lifted: what the rays meet of the raised dust, added up first; rays: the smooth light; count and stars: the points of light; sky, rest.)
const { PHOTO, card } = B, [fineness, size, list, ...views] = A, [W, H] = size.split('x').map(Number), gl = card.gl, px = new Uint8Array(4), out = [];
const done = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
for (const [id, o] of Object.entries(JSON.parse(list))) {
  const plan = B.milkyWayTrial(o), g = await B.kept(`${fineness} ${o.of ?? ''} ${o.start ?? ''} ${o.ground ?? ''}`, plan, fineness === 'tiny' ? { ...B.TINY.whole, clusters: undefined } : fineness === 'draft' ? { ...B.WHOLE, ...B.DRAFT, clusters: undefined, pieces: 0 } : B.WHOLE), m = g.making.made;
  for (const v of views) {
    const [lat, lon, zoom = 0] = v.split(',').map(Number), e = PHOTO.longLens(lat, lon, zoom, W, H, [0, 0, 0]); await B.pieces(g, e); const own = g.ready.heldFor(e), held = { ...PHOTO.heldOf(m, plan.s), gas: own.gas, near: own.near, haze: own.haze, faintest: own.faintest, tint: own.tint }, lifted = await B.liftedFor(plan.s, m, e); if (lifted) held.lifted = lifted;
    const ms = {}, p = new PHOTO.Photo6(card, held, W, H), jobs = p.still(e, PHOTO.PLAIN_LOOK); let rays = jobs.findIndex((j, i) => j.kind === 'rays' && j.units > 1 && i >= (lifted ? 18 : 0)); done();
    for (const [i, j] of jobs.entries()) { const t = performance.now(), what = i < rays ? 'lifted' : i === rays ? 'rays' : j.kind; await B.run([j]); done(); ms[what] = (ms[what] ?? 0) + performance.now() - t; }
    p.free(); B.freeLifted(lifted); out.push(`${id} ${v}: ${Object.entries(ms).map(([k, t]) => `${k} ${(t / 1000).toFixed(2)}`).join(', ')} s`);
  }
}
return out.join('\n');
