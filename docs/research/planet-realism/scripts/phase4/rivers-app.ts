// The app's own rivers (src/terrain/rivers.ts) for a relief of the bench: through the middles of their cells (as
// before D337, and as the land rivers water is reckoned), or laid evenly as a map draws them (LAID=1).
//   [LAID=1] [MM_ROOT=<copy>] node rivers-app.ts <heights.i16> <name-ground.bin or -> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { riversOf } = await import(`${R0}/src/terrain/rivers.ts`);
const [heights, groundBin, out] = process.argv.slice(2);
const buf = readFileSync(heights), data = new Int16Array(buf.buffer, buf.byteOffset, buf.length / 2);
const grid = { width: 4096, height: 2048, step: 1, data };
const rain = groundBin !== '-' ? (deserialize(readFileSync(groundBin)) as any).rain : null;
const t0 = performance.now(), r = riversOf(grid, undefined, rain, !!process.env.LAID);
writeFileSync(out, JSON.stringify({ lines: r.lines.coordinates, ranks: r.ranks, flows: r.flows ?? null }));
console.log(`${r.lines.coordinates.length} rivers in ${((performance.now() - t0) / 1000).toFixed(1)} s${rain ? '' : ' (no rain: by share)'}`);
