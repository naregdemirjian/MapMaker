// B, the cold gas: the kit's own foundation and tables, against its own map of the carried gas (cold.bin).
const M = await B.json('meta.json'), T = M.cold, { gl, card, MAKE } = B, N = +(A[0] ?? M.N);
const flows = B.flowsFrom(T), law = B.lawFrom(T), pics = await B.ground(M);
const out = card.pic(N, N, gl.R16F, false), table = MAKE.tablePic(card, flows);
const t = await B.run([MAKE.carryJob(card, out, law, flows, T.seed, { ...pics, table })]);
await B.save('my-cold.bin', B.read(out, 1)); return { ...t, held: card.most / 1e6 };
