// The pink clouds of a view against the kit's own (cmp.py glow <folder> <view>).   node run.mjs <folder> glow <view> [how much the smaller folds keep] [the hardest point, pixels]
const view = A[0], { gl, card, PHOTO } = B, { held, V, M } = await B.galaxy(view), e = B.eye(V), pic = card.pic(e.width, e.height, gl.RGBA16F, false), glow = new PHOTO.Glow6(card, held), keep = A[1] ? +A[1] : undefined, soft = A[2] ? +A[2] : undefined;
const a = await B.run(glow.count(held, e)), b = await B.run([PHOTO.emptyJob(card, pic), ...glow.draw(held, e, PHOTO.PLAIN_LOOK, pic, { keep, soft })]);
await B.save(`my-${view}-glow${A[3] ?? ''}.bin`, B.read(pic, 4));
return { many: glow.many, least: glow.sets.map((s) => s.least), kit: { least: [M.glow_least, V.glow_least], many: V.glow }, count: a.ms, draw: b.ms, slowest: b.slowest, unit: b.unit, held: card.most / 1e6 };
