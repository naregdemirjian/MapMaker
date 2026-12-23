// The stars of a view, kind by kind, against the kit's own (cmp.py stars <folder> <view>).   node run.mjs <folder> stars <view> [kinds, by commas]
const view = A[0], { gl, card, PHOTO, STARS } = B, { held, left, V } = await B.galaxy(view), e = B.eye(V), pic = card.pic(e.width, e.height, gl.RGBA16F, false), said = {}, round = (m, from) => from + 0.5 * Math.ceil((m - from) / 0.5 - 1e-6);
const d = { old: round(V.deep[0], -4.05), aged: round(V.deep[1], -5), young: V.deep[2] }, mine = PHOTO.leftOf(d), stars = new PHOTO.Stars6(card, held), KINDS = { old: [1, 1, 0, 0, 0], body: [0, 0, 1, 0, 0], mid: [0, 0, 0, 1, 0], young: [0, 0, 0, 0, 1], all: [1, 1, 1, 1, 1] };
said.left = { kit: left, mine };
for (const k of (A[1] ?? 'old,body,mid,young').split(',')) {
  const only = KINDS[k], a = await B.run(stars.count(held, e, d, only)); const b = await B.run([PHOTO.emptyJob(card, pic), ...stars.draw(held, e, PHOTO.PLAIN_LOOK, d, pic, { only })]);
  said[k] = { many: stars.many, count: a.ms, draw: b.ms, slowest: b.slowest, unit: b.unit }; await B.save(`my-${view}-${k}_p.bin`, B.read(pic, 4));
}
return { ...said, held: card.most / 1e6, kit: V.stars };
