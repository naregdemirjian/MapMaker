// C whole: the gas picture with the kit's own clusters' holes and glow, from its carried gas: against final.bin (as cheap8.py makes the four numbers from the kit's volume).
const M = await B.json('meta.json'), { gl, card, MAKE, SETTINGS } = B, N = M.N, s = SETTINGS.settings6(SETTINGS.MILKY_WAY_6), K = M.K; s.lot = K.seed; s.sheet.warp = 0; Object.assign(s.glow, { ref: M.pk_ref, gain: M.pk_gain }); s.dust.clear = 0;          // (the kit's picture is not cleared where gas glows: its rays do that)
const g = { ...(await B.ground(M)), ...(await B.sheets(M)) }, cold = card.pic(N, N, gl.R16F, false, await B.bin('cold.bin'));
const w3 = await B.bin('warm.bin'), w4 = new Float32Array(M.M * M.M * 4); for (let i = 0; i < M.M * M.M; i++) for (let c = 0; c < 3; c++) w4[i * 4 + c] = w3[i * 3 + c];
const raw = card.pic(M.M, M.M, gl.RGBA16F, false, w4), tmp = card.pic(M.M, M.M, gl.RGBA16F, false), warm = card.pic(M.M, M.M, gl.RGBA16F, true), out = card.pic(N, N, gl.RGBA16F, true), a = MAKE.gasPics(card, s, N, warm);
const c = await B.clusters(M), holes = card.pic(N, N, gl.R16F, false), light = card.pic(N, N, gl.R16F, true), bw = s.warm.blur / (40 / M.M);
const norm = MAKE.burstNorm(s, c.n, (i) => ({ x: c.c[i * 5], y: c.c[i * 5 + 1], mass: c.c[i * 5 + 3], age: c.c[i * 5 + 4] }));
const half = card.pic(N / 2, N / 2, gl.R16F, false), h2 = card.pic(N / 2, N / 2, gl.R16F, false), broad = card.pic(N / 2, N / 2, gl.R16F, true), sg = 0.15 * (N / 2) / 40;
const t1 = await B.run([...MAKE.blurJobs(card, raw, tmp, warm, [bw, bw, bw, 0]), ...MAKE.threadJobs(card, s, cold, out, a)]), t2 = await B.run([MAKE.columnJob(card, s, g, a, half), ...MAKE.blurJobs(card, half, h2, broad, [sg, 0, 0, 0])]);
const t3 = await B.run(MAKE.spotJobs(card, s, { ...c, young: c.n }, holes, light, norm)), t4 = await B.run([MAKE.gasJob(card, s, g, a, { broad, holes, light }, out, 1)]);
await B.save('my-light.bin', B.read(light, 1)); await B.save('my-final.bin', B.read(out, 4)); return { t1, t2, t3, t4, norm, held: card.most / 1e6 };
