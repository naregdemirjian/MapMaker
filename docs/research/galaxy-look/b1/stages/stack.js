// C, the gas standing in space: from the kit's own carried gas (cold.bin, warm.bin) and its sheets, without holes, dust's law or glow: against stack.bin.
const M = await B.json('meta.json'), { gl, card, MAKE, SETTINGS } = B, N = M.N, s = SETTINGS.settings6(SETTINGS.MILKY_WAY_6);
s.lot = M.K.seed; Object.assign(s.dust, { kappa: 1, grade: 0, out: 1e6, core: 0, hole: 0 }); s.sheet.warp = 0;
const g = { ...(await B.ground(M)), ...(await B.sheets(M)) }, cold = card.pic(N, N, gl.R16F, false, await B.bin('cold.bin'));
const w3 = await B.bin('warm.bin'), w4 = new Float32Array(M.M * M.M * 4); for (let i = 0; i < M.M * M.M; i++) for (let c = 0; c < 3; c++) w4[i * 4 + c] = w3[i * 3 + c];
const raw = card.pic(M.M, M.M, gl.RGBA16F, false, w4), tmp = card.pic(M.M, M.M, gl.RGBA16F, false), warm = card.pic(M.M, M.M, gl.RGBA16F, true), out = card.pic(N, N, gl.RGBA16F, true), a = MAKE.gasPics(card, s, N, warm);
const none = card.pic(N, N, gl.R16F, false), dim = card.pic(384, 384, gl.R16F, true), bw = s.warm.blur / (40 / M.M);
const t1 = await B.run(MAKE.blurJobs(card, raw, tmp, warm, [bw, bw, bw, 0])), t2 = await B.run(MAKE.threadJobs(card, s, cold, out, a)), t3 = await B.run([MAKE.gasJob(card, s, g, a, { broad: dim, holes: none, light: none }, out, 1, 0)]);
const all = B.read(out, 3); await B.save('my-stack.bin', all); return { t1, t2, t3, held: card.most / 1e6 };
