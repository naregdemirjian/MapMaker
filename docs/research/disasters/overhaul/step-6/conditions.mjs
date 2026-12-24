// Step 6 (D13009): conditions placed with the Conditions tool in their two looks, a few and many, with frame times.
//   OUT_DIR=<folder> node conditions.mjs <port> '<json>'
//   json: [{ "name": "c", "types": ["radiation", "fire", "smoke"], "n": 8, "box": [0, 35, 40, 55], "radiusKm": [80, 300],
//            "shown": "colours" | "outline", "named": true, "at": [20, 45], "km": 4000, "days": [3], "view": "terrain" }, …]
//   `n` conditions of each type, placed by lot within `box` (west, south, east, north), each of a size of its own.
import { open } from '../lib.mjs';
const a = await open(process.argv[2]), jobs = JSON.parse(process.argv[3]);
let view = '';
for (const j of jobs) {
  const want = j.view ?? 'terrain';
  if (want !== view) await a.terrain(want === 'terrain');
  view = want;
  // (What the job before placed is taken back first; an undo runs on, so it is waited for.)
  await a.run((m, s) => { while (window.__placed) { s.undo(); window.__placed--; } });
  await a.p.waitForFunction(() => !window.__mapmaker.store.stepping);
  const placed = await a.run((m, s, j) => {
    let seed = 777 + j.n, made = 0;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const C = m.bench.commands, U = window.__disasterUi, t = performance.now(), ids = [];
    for (const type of j.types) {
      const layer = s.execute((w) => C.createFieldLayer(w, s.spaceId, type, type)); made++;
      const sources = Array.from({ length: j.n }, (_, i) => ({ name: `${type[0].toUpperCase()}${type.slice(1)} ${i + 1}`, at: [j.box[0] + (j.box[2] - j.box[0]) * rnd(), j.box[1] + (j.box[3] - j.box[1]) * rnd()], source: { radiusKm: j.radiusKm[0] + (j.radiusKm[1] - j.radiusKm[0]) * rnd(), seed: Math.floor(1e6 * rnd()), ...(j.source ?? {}) } }));
      ids.push(...s.execute((w) => C.addFieldSources(w, { layerId: layer, sources, mode: { kind: 'change', t: s.t0 } }))); made++;
    }
    if (j.shown === 'outline' || j.named) { s.execute((w) => U.setConditionLooks(w, ids, { ...(j.shown ? { shown: j.shown } : {}), ...(j.named ? { name: true } : {}) })); made++; }
    window.__placed = made;
    return Math.round(performance.now() - t);
  }, j);
  for (const d of j.days ?? [3]) {
    await a.view(j.at[0], j.at[1], j.km, d, 3500);
    const fr = await a.frame();
    await a.shoot(`${j.name}-d${d}`);
    console.log(`${j.name}-d${d}`, JSON.stringify({ placed, frame: fr.ms, fields: fr.fields }));
  }
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
