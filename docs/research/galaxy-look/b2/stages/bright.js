// The stars of bright places ending sooner (Deep6.before), and not: the same small views at the middle both ways, for bright.py.   node run.mjs <folder> bright [parsecs a pixel ...]
const { gl, card, PHOTO } = B, { held } = await B.galaxy('first'), W = 800, H = 466, out = [], p = new PHOTO.Photo6(card, held, W, H);
for (const pc of A.length ? A.map(Number) : [6.6, 3.3]) {
  const z = Math.log2((1000 * held.facts.unit * 18.396) / (0.46 * H * pc)), e = PHOTO.longLens(28, -60, z, W, H, [0, 0, 0]), d = PHOTO.deepIn(held, e);
  for (const [n, deep] of [['with', d], ['without', { ...d, before: undefined }]]) { const r = await B.run(p.still(e, PHOTO.PLAIN_LOOK, { deep, grain: 0 })); await B.save(`bright-${pc}-${n}.bin`, B.readBytes(p.picture)); out.push({ pc, n, ms: r.ms, field: p.stars.many.field, level: +p.tone.level.toFixed(4), share: +p.tone.share.toFixed(4) }); }
}
return out;
