// From which height over the disc the gas lifted above the layer shows: the rays alone, developed, with it and without.   node run.mjs <folder> lift [angle ...]
const { gl, card, PHOTO, TONE6 } = B, { held, left } = await B.galaxy('first'), out = [], W = 1916, H = 1118, f = gl.RGBA16F, smooth = card.pic(W, H, f, true), through = card.pic(W, H, f, true), none = card.pic(W, H, f, true), tone = new TONE6.Tone6(card, W, H);
for (const a of A.map(Number)) {
  const e = PHOTO.longLens(a, -60, 0, W, H), two = [], ms = [];
  for (const lifted of [true, false]) { const r = await B.run([PHOTO.raysJob(card, held, e, PHOTO.PLAIN_LOOK, left, { light: smooth, through }, { lifted }), PHOTO.emptyJob(card, none), ...(lifted ? tone.measure({ smooth, points: none, sky: none }) : []), ...tone.develop({ smooth, points: none, sky: none }, PHOTO.PLAIN_LOOK, 7, { grain: 0 })]); ms.push(r.by.rays | 0); two.push(B.readBytes(tone.picture)); }
  let n = 0, s = 0, s2 = 0, big = 0; for (let i = 0; i < two[0].length; i += 3) { const x = two[0][i] + two[0][i + 1] + two[0][i + 2]; if (x < 75) continue; const d = Math.abs(x - two[1][i] - two[1][i + 1] - two[1][i + 2]) / 3; n++; s += d; s2 += d * d; if (d > 10) big++; }
  out.push({ angle: a, mean: +(s / n).toFixed(2), rms: +Math.sqrt(s2 / n).toFixed(2), 'over 10 (%)': +((100 * big) / n).toFixed(2), ms }); if (A.length < 3) { await B.save(`my-lift-${a}-with.bin`, two[0]); await B.save(`my-lift-${a}-without.bin`, two[1]); }
}
return out;
