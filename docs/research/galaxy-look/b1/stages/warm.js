// B, the diffuse gas: three leaves of it, against the kit's (warm.bin).
const M = await B.json('meta.json'), T = M.warm, { gl, card, MAKE } = B;
const flows = B.flowsFrom(T), law = B.lawFrom(T), pics = await B.ground(M);
const out = card.pic(M.M, M.M, gl.RGBA16F, false), table = MAKE.tablePic(card, flows);
const t = await B.run([0, 1, 2].map((l) => MAKE.carryJob(card, out, law, flows, T.seed, { ...pics, table }, { zc: T.zc[l], dz: T.dz, leaves: 3, leaf: l, soft: T.soft, number: l })));
await B.save('my-warm.bin', B.read(out, 3)); return { ...t, held: card.most / 1e6 };
