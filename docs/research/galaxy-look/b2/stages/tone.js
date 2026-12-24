// The developing of the kit's own layers (cmp.py layers <folder> <view> writes them):   node run.mjs <folder> tone <view> [colour softened, pixels] [grain] [name]
const { gl, card, PHOTO, TONE6, PRINT6 } = B, M = await B.json('meta.json'), V = M.views[A[0]], W = V.W, H = V.H, out = {};
const layer = async (n) => { const a = await B.bin(`lay-${A[0]}-${n}.bin`), b = new Float32Array(a.length); for (let j = 0; j < H; j++) b.set(a.subarray(j * W * 4, (j + 1) * W * 4), (H - 1 - j) * W * 4); return card.pic(W, H, gl.RGBA16F, true, b); };
const x = { smooth: await layer('smooth'), points: await layer('points'), sky: await layer('sky') }, before = card.held, tone = new TONE6.Tone6(card, W, H);
const a = await B.run([...tone.measure(x), ...tone.develop(x, PHOTO.PLAIN_LOOK, { lot: M.seed, print: PRINT6.PLAIN_PRINT }, { colour: +(A[1] ?? 0), grain: +(A[2] ?? 0) })]);
await B.save(`my-${A[0]}-tone${A[3] ?? ''}.bin`, B.readBytes(tone.picture));
return { level: tone.level, share: tone.share, kit: { level: V.level, held: V.held }, ms: a.ms, slowest: a.slowest, slices: a.slices, unit: a.unit, takes: (card.held - before) / 1e6 };
