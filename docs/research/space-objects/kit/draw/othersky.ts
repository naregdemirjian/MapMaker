// A part of the sky of a place near a galaxy's middle, by the app's own maker (read only): node othersky.ts <part> <parts> <out>
import { writeFileSync } from 'node:fs';
const R = process.env.ROOT + '/src/';
const { galaxyModel, noiseSeedOf } = await import(R + 'space/galaxy.ts'); const { paintedArms } = await import(R + 'space/galaxy-picture.ts');
const { PlaceSky, starPoints } = await import(R + 'globe3d/sky-place.ts');
const g = { kind: 'invented', seed: 7, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }, m = galaxyModel(g);
const job = JSON.parse(JSON.stringify({ model: m, arms: paintedArms(m), seed: noiseSeedOf(g), ours: false, at: [-6500, 1500, 120] }));
const [part, parts, out] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]], W = 2048, H = 1024, S = 128, sky = new PlaceSky(job);
const all = []; for (let y = 0; y < H; y += S) for (let x = 0; x < W; x += S) all.push([x, y]);
const head = [], glow = [], pts = [];
all.forEach(([x, y], i) => { if (i % parts !== part) return; const p = sky.piece(W, H, x, y, S, S); head.push(x, y); glow.push(Buffer.from(p.rgba)); const f = starPoints(p.stars, W, H); pts.push(Buffer.from(f.buffer, f.byteOffset, f.byteLength)); });
writeFileSync(`${out}.${part}.glow`, Buffer.concat(glow)); writeFileSync(`${out}.${part}.pts`, Buffer.concat(pts)); writeFileSync(`${out}.${part}.json`, JSON.stringify({ head, W, H, S, found: sky.found }));
