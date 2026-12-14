// Scratch (stage 1b): each pixel's nearest foundation cell (level 5), for finding cell edges in the planet's pictures.
import { writeFileSync } from 'node:fs';
import { meshAt } from '/home/user/MapMaker/src/planet/mesh/icosphere.ts';
import { walkNearest } from '/home/user/MapMaker/src/planet/tectonics/plates.ts';
import { dirOf } from '/home/user/MapMaker/src/planet/detail/cube.ts';
const W = 4096, H = 2048, mesh = meshAt(Number(process.argv[3] ?? 5)), out = new Int16Array(W * H), p: [number, number, number] = [0, 0, 0];
let hint = 0;
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  dirOf(-180 + ((i + 0.5) * 360) / W, 90 - ((j + 0.5) * 180) / H, p);
  hint = walkNearest(mesh, p[0], p[1], p[2], hint);
  out[j * W + i] = hint;
}
writeFileSync(process.argv[2], Buffer.from(out.buffer));
console.log('cells', mesh.n);
