// D, the gas of the nine older ages, from the kit's own foundation and settings with the app's own lots: against past.bin by amount, spread and large shapes (cmppast.py).
const M = await B.json('meta.json'), { gl, card, MAKE, SETTINGS, FLOW, PAST_AGES } = B, s = SETTINGS.settings6(SETTINGS.MILKY_WAY_6), pics = await B.ground(M), n = MAKE.PAST, all = new Float32Array(9 * n * n), by = [];
for (let g = 0; g < 9; g += 4) {
  const out = card.pic(n, n, gl.RGBA16F, false), k = Math.min(4, 9 - g);
  for (let c = 0; c < k; c++) { const flows = FLOW.flowsOf(s.flow, 40 / n, s.lot, PAST_AGES[g + c], g + c + 1), table = MAKE.tablePic(card, flows); by.push((await B.run([MAKE.carryJob(card, out, s.flow, flows, s.lot, { ...pics, table }, { clump: 0, number: c })])).ms); card.free(table); }
  const a = B.read(out, 4); for (let c = 0; c < k; c++) for (let i = 0; i < n * n; i++) all[(g + c) * n * n + i] = a[i * 4 + c]; card.free(out);
}
await B.save('my-past.bin', all); return { ms: by, ages: PAST_AGES };
