// Step 6 (D13009): missiles in their looks, one, dozens and hundreds, through their flight, with frame times.
//   OUT_DIR=<folder> node missiles.mjs <port> '<json>'
//   json: [{ "name": "m", "n": 40, "from": [30, 50], "fromKm": 600, "to": [75, 35], "toKm": 900, "look": "realistic" | "symbol" | null,
//            "strike": "symbol" | "realistic" | null, "kt": 500, "at": [52, 44], "km": 6000, "fs": [0.1, 0.5, 0.9, 1.05], "view": "terrain" }, …]
//   `n` missiles fly from places within `fromKm` of `from` to places within `toKm` of `to`, each launched at a moment of its
//   own in the first fifth of the half hour; `fs`: the shares of the half hour photographed. `look` null: as before the looks.
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]), jobs = JSON.parse(process.argv[3]);
const SPAN = 0.0208;
let view = '';
for (const j of jobs) {
  const want = j.view ?? 'terrain';
  if (want !== view) await a.terrain(want === 'terrain');
  view = want;
  // (What the job before placed is taken back first; an undo runs on, so it is waited for.)
  await a.run((m, s) => { while (window.__placed) { s.undo(); window.__placed--; } });
  await a.p.waitForFunction(() => !window.__mapmaker.store.stepping);
  const placed = await a.run((m, s, { j, SPAN, strike }) => {
    let seed = 12345 + j.n;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const near = ([lon, lat], km) => { const r = km * Math.sqrt(rnd()), b = rnd() * 2 * Math.PI; return [lon + (r * Math.sin(b)) / (111.2 * Math.cos(lat * Math.PI / 180)), lat + (r * Math.cos(b)) / 111.2]; };
    const at = (days) => { const ms = s.t0.ms + Math.round(days * 86400000), d = Math.floor(ms / 86400000); return { day: s.t0.day + d, ms: ms - d * 86400000 }; };
    const flights = Array.from({ length: j.n }, () => { const l = j.n > 1 ? 0.2 * SPAN * rnd() : 0; return { from: near(j.from, j.fromKm ?? 0), to: near(j.to, j.toKm ?? 0), launch: at(l), arrive: at(l + 0.8 * SPAN) }; });
    const t = performance.now();
    s.execute((w) => m.bench.commands.missileSalvo(w, { spaceId: s.spaceId, name: 'Salvo', launch: at(0), arrive: at(SPAN), flights, color: j.colour ?? '#ff5a3c', ...(j.kt ? { yieldKt: j.kt } : {}), ...(j.look ? { look: j.look } : {}), ...(strike ? { strikeLook: strike } : {}) }));
    window.__placed = 1;
    return Math.round(performance.now() - t);
  }, { j, SPAN, strike: j.strike ? { ...defaultLook('nuclear'), appearance: j.strike } : null });
  for (const f of j.fs ?? [0.5]) {
    await a.view(j.at[0], j.at[1], j.km, f * SPAN, 3000);
    const fr = await a.frame();
    await a.shoot(`${j.name}-f${f}`);
    console.log(`${j.name}-f${f}`, JSON.stringify({ placed, frame: fr.ms }));
  }
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
