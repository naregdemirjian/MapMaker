// Step 5 (D13007): many of a kind in its Realistic look (or the kinds together): pictures and frame times.
//   OUT_DIR=<folder> node many.mjs <port> '<json>'
//   json: [{ "name": "q", "kinds": ["earthquake"], "least": 5.5, "most": 8, "count": 300, "from": [70, 25], "to": [100, 40], "widthKm": 1500, "at": [85, 32], "km": 4000, "secs": [2, 1e9], "days": [0], "spread": 0, "view": "terrain" }, …]
//   Every kind of `kinds` gets `count` of its own along the way from `from` to `to`. A frame's time: the middle of five, the
//   disasters alone (`ms`; `card`: of it what the graphics card's drawing takes) and the whole frame (`frame`).
import { open, defaultLook } from '../lib.mjs';
const RANGE = { earthquake: [5.5, 7.8], volcano: [3, 6], meteor: [100, 900], accident: [2000, 9000], flood: [3, 8], wildfire: [5, 25], drought: [150, 500], nuclear: [20, 800] };
const a = await open(process.argv[2]), jobs = JSON.parse(process.argv[3]);
let view = '';
for (const j of jobs) {
  const want = j.view ?? 'terrain';
  if (want !== view && want !== 'globe') await a.terrain(want === 'terrain');
  view = want;
  const sets = j.kinds.map((kind, i) => ({ kind, least: j.least ?? RANGE[kind][0], most: j.most ?? RANGE[kind][1], seed: 11 + i, look: { ...defaultLook(kind), zones: undefined, ground: 'nature', ways: 4, appearance: j.look ?? (kind === 'nuclear' ? 'cloud' : 'realistic'), ...(j.style ? { style: j.style } : {}) } }));
  const placed = await a.run((m, s, { j, sets }) => {
    while (window.__placed) { s.undo(); window.__placed--; }
    const t = performance.now();
    for (const x of sets) s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: x.kind, least: x.least, most: x.most, windDeg: 60, path: [j.from, j.to], widthKm: j.widthKm, count: j.count, spreadDays: j.spread ?? 0, t: s.t0, seed: x.seed, look: x.look }));
    window.__placed = sets.length;
    return Math.round(performance.now() - t);
  }, { j, sets });
  const hold = (sec) => a.p.evaluate(async (sec) => {
    window.__disasterLooks.holdLooksAt(sec);
    const at = [], all = [];
    let L;
    for (let i = 0; i < 6; i++) { const t = performance.now(); window.__mapmaker.store.notify(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); all.push(performance.now() - t); L = { ...window.__disasterLooks.lastLooks }; at.push(L.ms); }
    const mid = (v) => v.slice(1).sort((x, y) => x - y)[2], D = window.__mapmaker.store.renderer?.fieldPictures?.lastDress;
    return { ms: Math.round(mid(at)), card: Math.round(L.card), stamps: L.stamps, frame: Math.round(mid(all) / 2), dress: D ? Math.round(D.ms) : 0 };
  }, sec);
  const look = async (sec, day, name) => {
    await hold(sec);
    if (want === 'globe') await a.globe(j.at[0], j.at[1], j.altKm ?? 6000, day, 4500); else await a.view(j.at[0], j.at[1], j.km, day, 3500);
    const L = await hold(sec); await a.shoot(name); console.log(name, JSON.stringify({ placed, ...L }));
  };
  for (const sec of j.secs ?? []) await look(sec, 0, `${j.name}-s${sec}`);
  for (const d of j.days ?? []) await look(1e9, d, `${j.name}-d${d}`);
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
