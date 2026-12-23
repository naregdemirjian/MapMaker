// Step 5 (D13007): a kind in its Realistic look, a strip of pictures through its seconds and its days. All of the
// strips asked for in one visit of the test browser:
//   OUT_DIR=<folder> node strip.mjs <port> '<json>'
//   json: [{ "kind": "volcano", "size": 5, "at": [15, 37.7], "km": 1000, "secs": [1, 3, 8], "days": [0, 3], "name": "v", "style": {…}, "extras": {…} }, …]
//   `look`: realistic (usual), symbol, or before (as one was placed before these looks were made).
//   `secs`: seconds on the screen, at the day it strikes; `days`: days after it (its play over). `view`: terrain (usual), map or globe; `settle`: ms before the first picture (the ground sharpens for half a minute among mountains).
//   Pictures: <name>-s<seconds>.png, <name>-d<days>.png (the middle of the map, `box` wide and high: usual 958 x 640; 0: the whole).
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]), jobs = JSON.parse(process.argv[3]);
let view = '';
for (const j of jobs) {
  const want = j.view ?? 'terrain';
  if (want !== view && want !== 'globe') { await a.terrain(want === 'terrain'); }
  view = want;
  const look = j.look === 'before' ? defaultLook(j.kind) : { ...defaultLook(j.kind), ...(j.zones ? {} : { zones: undefined }), ground: 'nature', ways: 4, appearance: j.look ?? 'realistic', ...(j.style ? { style: j.style } : {}), ...(j.extras ? { extras: j.extras } : {}) };
  await a.run((m, s, { j, look }) => {
    // (Each by itself: what was placed before it is taken away.)
    while (window.__placed) { s.undo(); window.__placed--; }
    for (const [i, x] of (j.more ?? [{}]).entries()) s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: j.kind, size: x.size ?? j.size, windDeg: x.windDeg ?? j.windDeg ?? 60, at: x.at ?? j.at, t: s.t0, seed: x.seed ?? (j.seed ?? 7) + 101 * i, look }));
    window.__placed = j.more?.length ?? 1;
  }, { j, look });
  const box = j.box ?? [958, 640], shot = async (name) => {
    const [w, h] = (await a.size()).slice(2), b = await a.canvas.boundingBox();
    if (!box) { await a.shoot(name); return; }
    await a.p.screenshot({ path: `${process.env.OUT_DIR ?? 'overhaul-out'}/${name}.png`, clip: { x: b.x + (w - box[0]) / 2 + (j.off?.[0] ?? 0), y: b.y + (h - box[1]) / 2 + (j.off?.[1] ?? 0), width: box[0], height: box[1] } });
    console.log('shot', name);
  };
  const hold = (sec) => a.p.evaluate(async (sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notify(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await new Promise((r) => setTimeout(r, 120)); return { ...window.__disasterLooks.lastLooks }; }, sec);
  // (On the globe: from `altKm` up, straight down; the picture is the map area whole.)
  // (The globe keeps the picture it was entered with: it is entered anew for every moment.)
  if (want === 'globe') {
    for (const [what, all] of [['s', j.secs ?? []], ['d', j.days ?? []]]) for (const v of all) {
      await a.run((m, s) => s.chooseView('terrain')); await a.p.waitForTimeout(600);
      await hold(what === 's' ? v : 1e9);
      await a.globe(j.at[0], j.at[1], j.altKm, what === 's' ? 0 : v, 5000); await a.globe(j.at[0], j.at[1], j.altKm, what === 's' ? 0 : v, j.wait ?? 5000);
      await a.shootArea(`${j.name}-${what}${v}`);
    }
    continue;
  }
  let first = true;
  for (const sec of j.secs ?? []) {
    if (first) { await hold(sec); await a.view(j.at[0], j.at[1], j.km, 0, j.settle ?? 3500); first = false; }
    const L = await hold(sec); await shot(`${j.name}-s${sec}`);
    console.log(j.name, sec, 's', JSON.stringify({ ms: +L.ms.toFixed(1), card: +L.card.toFixed(1), stamps: L.stamps, playing: L.playing }));
  }
  for (const d of j.days ?? []) {
    await hold(1e9); await a.view(j.at[0], j.at[1], j.km, d, first ? j.settle ?? 3500 : 900); first = false;
    const L = await hold(1e9); await shot(`${j.name}-d${d}`);
    console.log(j.name, d, 'days', JSON.stringify({ ms: +L.ms.toFixed(1), card: +L.card.toFixed(1), stamps: L.stamps }));
  }
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
