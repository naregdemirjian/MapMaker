// The look dials, each once down and once up, everything else as it is: half-size pictures of one view, for dials.py.   node run.mjs <folder> dials <view> [names, by commas]
const { gl, card, PHOTO } = B, view = A[0], { held, V } = await B.galaxy(view), full = B.eye(V), W = 958, H = 559, e = { ...full, width: W, height: H, focal: full.focal / 2 }, p = new PHOTO.Photo6(card, held, W, H), out = {};
const TRY = { dust: [0, 2], gas: [0, 2], young: [0.3, 2], core: [0, 2], stars: [0, 2], exposure: [0.5, 2], background: [0, 3], glow: [0, 3] }, names = A[1] ? A[1].split(',') : Object.keys(TRY), quick = ['exposure', 'background', 'glow'];
const one = async (name, value, short) => { const look = { ...PHOTO.PLAIN_LOOK, ...(name === 'plain' ? {} : { [name]: value }) }, r = await B.run(short ? p.develop(look) : p.still(e, look)); await B.save(`dial-${name}-${value}.bin`, B.readBytes(p.picture)); out[`${name} ${value}`] = [r.ms, +p.tone.level.toFixed(3), +p.tone.share.toFixed(3)]; };
await one('plain', 1); for (const n of quick) if (names.includes(n)) for (const v of TRY[n]) await one(n, v, true);
for (const n of names) if (!quick.includes(n)) for (const v of TRY[n]) await one(n, v);
return out;
