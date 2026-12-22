// Today (22 December 2026): several of one kind side by side, each placed as by its own click (the tool gives every
// click a number of its own by lot, 1 to 9,973; here by a fixed lot so the picture can be made again).
//   OUT_DIR=<folder> node today-side.mjs <port>
import { open, defaultLook } from './lib.mjs';
const a = await open(process.argv[2]);
const Y = 146100;
const hash = (n) => { let s = (n * 2654435761) >>> 0; s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; s ^= s >>> 13; return (s >>> 0) / 4294967296; };
const place = (list, days) => a.run((m, s, { list, days }) => {
  const D = m.bench.commands;
  for (const k of list) s.execute((w) => D.addDisaster(w, { spaceId: s.spaceId, disaster: k.id, size: k.size, windDeg: 60, at: k.at, t: { day: s.t0.day + days, ms: s.t0.ms }, seed: k.seed, look: k.look }));
}, { list, days });
await a.terrain(true);
const six = (id, size, c, dx, dy) => [0, 1, 2, 3, 4, 5].map((i) => ({ id, size, at: [c[0] + dx * ((i % 3) - 1), c[1] + dy * (i < 3 ? 0.5 : -0.5)], look: defaultLook(id), seed: 1 + Math.floor(hash(i + 3 * size) * 9973) }));
const sides = [
  ['nuclear', 1000, [10, 49], 5, 3.4, 1500, 1], ['earthquake', 7.5, [33, 39], 6, 4, 1900, 2], ['drought', 300, [20, 12], 9, 8, 3400, 730],
  ['wildfire', 120, [-100, 44], 6, 4.4, 1900, 8], ['volcano', 5, [130, 60], 7, 5, 2000, 1], ['accident', 5200, [70, 55], 12, 8, 3600, 30],
];
for (const [i, [id, size, c, dx, dy, km, age]] of sides.entries()) {
  await place(six(id, size, c, dx, dy), (10 + i) * Y);
  await a.view(c[0], c[1], km, (10 + i) * Y + age, 6000); await a.shoot(`side-${id}`);
}
await a.b.close();
