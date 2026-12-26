// The view while it turns (its lifted gas a smooth veil) and the one at rest of the same kept galaxies: ask <port> moving <tiny|draft> <WxH> <try> '<list>' <views>; tells the mean of the band about the plane in both
const { PHOTO, K, card } = B, [fineness, size, name, list, ...views] = A, [W, H] = size.split('x').map(Number), out = [];
const band = (b) => { const s = [0, 0, 0]; let n = 0; for (let y = Math.round(0.42 * H); y < 0.58 * H; y++) for (let x = Math.round(0.25 * W); x < 0.75 * W; x++) { const i = 3 * (y * W + x); s[0] += b[i]; s[1] += b[i + 1]; s[2] += b[i + 2]; n++; } return s.map((v) => (v / n).toFixed(1)).join(' '); };
for (const [id, o] of Object.entries(JSON.parse(list))) {
  const plan = B.milkyWayTrial(o), key = `${fineness} ${o.of ?? ''} ${o.start ?? ''} ${o.ground ?? ''}`, g = await B.kept(key, plan, fineness === 'tiny' ? { ...B.TINY.whole, clusters: undefined } : { ...B.WHOLE, ...B.DRAFT, clusters: undefined, pieces: 0 });
  for (const v of views) {
    const [lat, lon, zoom = 0] = v.split(',').map(Number), e = PHOTO.longLens(lat, lon, zoom, W, H, [0, 0, 0]); const still = await B.photographed(g, plan.s, e, W, H, {}); await B.png(`${name}-${id}-${v}-still`, still.bytes, W, H);
    const own = PHOTO.Photo6.prototype.still; PHOTO.Photo6.prototype.still = function (e, look = PHOTO.PLAIN_LOOK, q = {}) {
      const { card, h } = this, d = q.deep ?? PHOTO.deepIn(h, e), lifted = 'moving';
      return [PHOTO.raysJob(card, h, e, look, PHOTO.leftOf(d, look.stars, h.facts.thrown), { light: this.smooth, through: this.through }, { lifted }), PHOTO.emptyJob(card, this.points), PHOTO.emptyJob(card, this.heaven), ...this.stars.count(h, e, d), ...this.stars.draw(h, e, look, d, this.points, { lifted }), ...PHOTO.aroundJobs(card, h, e, this.through, this.points), this.sky.draw(e, this.through, 1, this.heaven), ...this.develop(look, q)];
    };
    let moving; try { moving = await B.photographed(g, plan.s, e, W, H, {}); } finally { PHOTO.Photo6.prototype.still = own; } await B.png(`${name}-${id}-${v}-moving`, moving.bytes, W, H);
    out.push(`${id} ${v}: still ${band(still.bytes)} in ${still.ms} ms, moving ${band(moving.bytes)} in ${moving.ms} ms`);
  }
}
return out.join('\n');
