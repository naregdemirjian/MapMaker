// The rays of a view, the old light, the young and the thin glow apart, against the kit's own (cmp.py rays <folder> <view>).
const view = A[0], { gl, card, PHOTO } = B, { held, left, V } = await B.galaxy(view), e = B.eye(V), out = { light: card.pic(e.width, e.height, gl.RGBA16F, false), through: card.pic(e.width, e.height, gl.RGBA16F, false) }, said = {};
const lifted = A[1] !== 'plain', tag = lifted ? '' : 'plain-', none = { old: [0, 0, 0], body: [0, 0, 0], aged: [0, 0, 0] }, dark = { ...held, facts: { ...held.facts, heart: [0, 0.055] } };
for (const [name, h, look, l] of [['all', held, {}, left], ['old', held, { young: 0, gas: 0 }, { ...left, aged: [0, 0, 0] }], ['thin', dark, { young: 0, core: 0 }, none]]) {
  if (A[2] && A[2] !== name) continue;
  said[name] = await B.run([PHOTO.raysJob(card, h, e, { ...PHOTO.PLAIN_LOOK, ...look }, l, out, { lifted })]);
  await B.save(`my-${view}-${tag}${name}.bin`, B.read(out.light, 4)); if (name === 'all') await B.save(`my-${view}-${tag}through.bin`, B.read(out.through, 3));
}
return { ...said, held: card.most / 1e6 };
