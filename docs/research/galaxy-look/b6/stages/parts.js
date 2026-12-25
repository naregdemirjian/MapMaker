// What each part of a kept galaxy's picture is (step 6s): the same view with one part after another left out, all at the exposure of the whole one.
// ask <port> parts <tiny|draft|whole> <width>x<height> <name of the try> '<the list as side has it>' latitude,longitude,zoom[,x,y,z] [parts, by commas: all,sky,haze,old,pink,young,dust,smooth,points; veil and thin: the haze's young light, its thin hydrogen; with ! after it: the camera set anew]
const { PHOTO, K, card } = B, [fineness, size, name, list, view, which = 'all,sky,haze,old,pink,young,dust'] = A, [W, H] = size.split('x').map(Number), out = [], gl = card.gl;
const fine = fineness === 'tiny' ? { ...B.TINY.whole, clusters: undefined } : fineness === 'draft' ? { ...B.WHOLE, ...B.DRAFT, clusters: undefined, pieces: 0 } : B.WHOLE;
for (const [id, o] of Object.entries(JSON.parse(list))) {
  const plan = B.milkyWayTrial(o), g = await B.kept(`${fineness} ${o.of ?? ''} ${o.start ?? ''} ${o.ground ?? ''}`, plan, fine), [lat, lon, zoom = 0, x = 0, y = 0, z = 0] = view.split(',').map(Number), e = PHOTO.longLens(lat, lon, zoom, W, H, [x, y, z]);
  const m = g.making.made, own = g.ready.heldFor(e), held = { ...PHOTO.heldOf(m, plan.s), gas: own.gas, near: own.near, haze: own.haze, faintest: own.faintest, tint: own.tint }, none = card.pic(4, 4, gl.RGBA16F, true, new Float32Array(64)), meter = await B.meterOf({ ...held, near: null, lifted: null }, undefined, undefined, plan.s), set = B.exposureAt(meter, e);
  // (what is left out: its picture an empty one, or its number nought)
  const only = (k) => { const a = B.read(held.haze), n = held.haze.w, o = new Float32Array(a.length); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) o[((n - 1 - j) * n + i) * 4 + k] = a[(j * n + i) * 4 + k]; return card.pic(n, n, gl.RGBA16F, true, o); }, kept = {};
  const as = {
    all: [{}, {}], sky: [{}, { background: 0 }], haze: [{ haze: none }, {}], old: [{ light: none }, {}], pink: [{}, { gas: 0 }], dust: [{}, { dust: 0 }],
    young: [{ facts: { ...held.facts, young: [held.facts.young[0], held.facts.young[1], 0] } }, {}], smooth: [{}, { stars: 0, background: 0 }], points: [{ haze: none, light: none }, { background: 0, gas: 0 }],
    get veil() { return [{ haze: (kept.thin ??= only(1)) }, {}]; }, get thin() { return [{ haze: (kept.veil ??= only(0)) }, {}]; },
  };
  const sum = []; for (const part of which.split(',')) {
    const anew = part.endsWith('!'), [h, l] = as[part.replace('!', '')], cam = anew ? B.exposureAt(await B.meterOf({ ...held, ...h, near: null, lifted: null }, undefined, undefined, plan.s), e) : set, p = new PHOTO.Photo6(card, { ...held, ...h }, W, H), look = { ...PHOTO.PLAIN_LOOK, ...l }; await B.run(p.still(e, look)); p.tone.level = cam.level; p.tone.share = cam.share;
    await B.run(p.tone.develop({ smooth: p.smooth, points: p.points, sky: p.heaven }, look, held.facts)); const px = B.readBytes(p.picture); await B.png(`${name}-${id}-without-${part}`, px, W, H); let t = 0; for (const v of px) t += v; sum.push(`${part} ${(t / px.length).toFixed(1)}${anew ? ` (exposure ${cam.level.toFixed(3)}, share ${cam.share.toFixed(2)})` : ''}`); p.free();
  }
  card.free(none, ...Object.values(kept)); const c = m.births; out.push(`${id}: exposure ${set.level.toFixed(3)}, share ${set.share.toFixed(2)}, clusters ${c.n} (young ${c.young}), Suns born a year ${m.born.toFixed(4)}, unit ${plan.s.unit.toFixed(4)}; the picture's mean without: ${sum.join(', ')}`);
}
return out.join('\n');
