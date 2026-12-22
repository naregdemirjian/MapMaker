// Today: what a frame costs with no disaster on the map, timed as today-thousands.mjs times its frames (the yardstick).
//   OUT_DIR=<folder> node today-empty.mjs <port>
import { open, OUT } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const a = await open(process.argv[2]);
const notes = {};
for (const [name, on] of [['terrain', true], ['map', false]]) {
  await a.terrain(on);
  for (const [vn, lon, lat, km] of [['world', 20, 42, 30000], ['europe', 22, 52, 5200], ['close', 13, 51.5, 900]]) { await a.view(lon, lat, km, 1, 5000); await a.frame(); notes[`${vn}-${name}`] = (await a.frame()).ms; }
}
writeFileSync(OUT + 'empty.json', JSON.stringify(notes, null, 1));
console.log(JSON.stringify(notes));
await a.close?.();
process.exit(0);
