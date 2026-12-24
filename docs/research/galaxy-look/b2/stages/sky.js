// The sky of a view, with the kit's own dust before it, for some lots:   node run.mjs <folder> sky <view> [lot,lot,...]
const { gl, card, SKY6, PRINT6 } = B, M = await B.json('meta.json'), V = M.views[A[0]], e = B.eye(V), t = await B.bin(`${A[0]}-through.bin`), full = new Float32Array(e.width * e.height * 4), W = e.width, H = e.height, out = {};
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let c = 0; c < 3; c++) full[((H - 1 - j) * W + i) * 4 + c] = t[(j * W + i) * 3 + c];
const through = card.pic(W, H, gl.RGBA16F, false, full), pic = card.pic(W, H, gl.RGBA16F, false);
for (const lot of (A[1] ?? String(M.seed)).split(',').map(Number)) {
  const sky = new SKY6.Sky6(card, { lot, print: PRINT6.PLAIN_PRINT }), t0 = performance.now(), D = SKY6.skyDirections(lot), t1 = performance.now(), n = SKY6.skyInView(D, lot, e).length / SKY6.SKY_NUMBERS, t2 = performance.now();
  const r = await B.run([B.PHOTO.emptyJob(card, pic), sky.draw(e, through, 1, pic)]); await B.save(`my-${A[0]}-sky-${lot}.bin`, B.read(pic, 3)); out[lot] = { directions: t1 - t0, view: t2 - t1, n, many: sky.many, draw: r.ms }; sky.free();
}
return out;
