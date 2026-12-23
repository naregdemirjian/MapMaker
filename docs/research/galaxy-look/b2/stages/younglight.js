// Is the young stars' light right on the whole? The same clusters with four other lots of stars, their light in all against the kit's.
const view = A[0], { gl, card, PHOTO } = B, { held, V, M } = await B.galaxy(view), e = B.eye(V), pic = card.pic(e.width, e.height, gl.RGBA16F, false), d = { old: V.deep[0], aged: V.deep[1], young: V.deep[2] }, stars = new PHOTO.Stars6(card, held), only = [0, 0, 0, 0, 1], sums = (a, n) => { const s = [0, 0, 0]; for (let i = 0; i < a.length; i += n) for (let c = 0; c < 3; c++) s[c] += a[i + c]; return s; };
const k1 = sums(await B.bin(`${view}-young_p.bin`), 3), k2 = sums(await B.bin(`${view}-bound_p.bin`), 3), out = [], c = await B.bin('clusters.bin'), wide = 1024, high = held.young.keys.h;
for (const off of [0, 1e6, 2e6, 3e6, 4e6]) {
  const keys = new Uint32Array(wide * high * 2), age = new Float32Array(keys.buffer); for (let i = 0; i < M.clusters; i++) { age[i * 2] = c[i * 5 + 4]; keys[i * 2 + 1] = i + off; }
  gl.bindTexture(gl.TEXTURE_2D, held.young.keys.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, wide, high, gl.RG_INTEGER, gl.UNSIGNED_INT, keys);
  await B.run(stars.count(held, e, d, only)); await B.run([PHOTO.emptyJob(card, pic), ...stars.draw(held, e, PHOTO.PLAIN_LOOK, d, pic, { only })]);
  const a = B.read(pic, 4), s = sums(a, 4); let y = 0; for (let i = 3; i < a.length; i += 4) y += a[i]; out.push(s.map((v, q) => +(v / (k1[q] + k2[q])).toFixed(4)).join(' ') + ` | young alone ${(y / ((k1[0] + k1[1] + k1[2]) / 3)).toFixed(4)} | ${stars.many.young}`);
}
return out.join('\n');
