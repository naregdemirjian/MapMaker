// (D352) The app's own fine pattern (src/planet/detail/pattern.ts) laid on a planet's picture as s3.ts writes it, for
// appear.py and quiltfig.py: how long it takes, how strong it is, the new picture.
//   node pattern-try.ts <planet folder> <earth-pattern.bin> <out folder> [seed] [setting=value,...]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { finePattern, decodeEarthPattern, PATTERN } = await import(`${R0}/src/planet/detail/pattern.ts`);
const { encodePNG } = await import(`${R0}/src/export/png.ts`);
const [pl, file, out, seedS, set] = process.argv.slice(2);
for (const kv of (set ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in PATTERN)) throw new Error(`No setting ${k}`); PATTERN[k] = Number(v); }
mkdirSync(out, { recursive: true });
const earth = decodeEarthPattern(new Uint8Array(inflateSync(readFileSync(file)))), W = earth.width, H = earth.height;
const rgba = new Uint8Array(readFileSync(`${pl}/planet-base-colour.rgba`)), hb = readFileSync(`${pl}/planet-base-heights.i16`), h = new Int16Array(hb.buffer, hb.byteOffset, W * H);
const t0 = performance.now(), res = finePattern(rgba, 4, h, earth, Number(seedS ?? 1)), secs = (performance.now() - t0) / 1000;
let s2 = 0, n = 0;
for (let k = 0; k < W * H; k++) if (h[k] > 0) { for (let c = 0; c < 3; c++) { const v = res[3 * k + c]; s2 += v * v; rgba[4 * k + c] = Math.max(0, Math.min(255, rgba[4 * k + c] + v)); } n += 3; }
console.log(`${secs.toFixed(1)} s; the pattern's strength on land ${Math.sqrt(s2 / n).toFixed(2)} of 255 (the Earth's ${earth.rms.toFixed(2)})`);
writeFileSync(`${out}/planet-base-colour.rgba`, rgba); writeFileSync(`${out}/planet-base-heights.i16`, hb); writeFileSync(`${out}/world.png`, encodePNG(W, H, rgba));
