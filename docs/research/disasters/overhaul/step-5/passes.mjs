// Step 5 (D13007): the conditions exported by themselves (the pass "Conditions", each layer's own): laid over the map without them, are they as in the full picture?
//   OUT_DIR=<folder> node passes.mjs <port> '<json>'
//   json: [{ "name": "a", "things": [{ "kind": "volcano", "size": 5, "at": [15, 37.7] }], "at": [15, 38], "km": 400, "days": 2, "sec": 4 }, …]
//   Photographs the full picture, the map without conditions with the "Conditions" pass laid on it, that pass alone (on squares), and prints how
//   far the first two differ; and, layer by layer, how much each layer's own pictures hold and in how many of them the looks are drawn.
import { writeFileSync } from 'node:fs';
import { open, defaultLook, OUT } from '../lib.mjs';
const a = await open(process.argv[2]);
for (const j of JSON.parse(process.argv[3])) {
  await a.terrain((j.view ?? 'terrain') === 'terrain');
  await a.run((m, s) => { while (window.__placed) { s.undo(); window.__placed--; } });
  await a.p.waitForFunction(() => !window.__mapmaker.store.stepping, null, { timeout: 60000 }); await a.p.waitForTimeout(300);
  const things = j.things.map((x, i) => ({ ...x, seed: 7 + i, look: { ...defaultLook(x.kind), zones: undefined, ground: 'nature', ways: 4, appearance: x.look ?? 'realistic', ...(x.style ? { style: x.style } : {}), ...(x.extras ? { extras: x.extras } : {}) } }));
  await a.run((m, s, { things, terrain }) => {
    s.execute((w) => m.bench.commands.setExportTerrain(w, s.spaceId, terrain));
    window.__placed = things.length;
    for (const x of things) s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: x.kind, size: x.size, windDeg: x.windDeg ?? 60, at: x.at, t: s.t0, seed: x.seed, look: x.look }));
  }, { things, terrain: (j.view ?? 'terrain') === 'terrain' });
  await a.view(j.at[0], j.at[1], j.km, j.days ?? 0, 2500);
  const out = await a.p.evaluate(async (j) => {
    const m = window.__mapmaker, s = m.store, B = m.bench, c = document.querySelector('canvas');
    window.__disasterLooks.holdLooksAt(j.sec ?? 1e9);
    const plan = await B.poster.posterPlan(s.world, { spaceId: s.spaceId, camera: s.camera, time: s.time, branch: null, screen: [c.width, c.height], paper: B.poster.PAPERS[0], landscape: true, dpi: 300, pixels: 1200, format: 'png', name: 'x' });
    const defs = B.PASS_DEFS, one = (n) => defs.find((d) => d.name === n), W = plan.width, H = plan.height, drawn = [];
    const draw = async (def, shot = plan.shot) => {
      const r = new B.MapRenderer(); r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'always';
      const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d', { willReadFrequently: true }), detail = await B.detailForFrame(s.world, shot, 0, W, H, plan.terrain);
      B.renderFrame(g, r, s.world, s.engine, shot, 0, def, W, H, plan.basemap, plan.terrain, detail, plan.lookPx);
      drawn.push(window.__disasterLooks.lastLooks.stamps);
      return cv;
    };
    const all = one('all'), full = await draw(all), without = await draw({ ...all, passes: all.passes.filter((p) => p !== 'fields') }), alone = await draw(one('fields'));
    const layers = [];
    for (const l of s.world.all('layer').filter((l) => l.kind === 'field' && l.space_id === s.spaceId).sort((p, q) => p.sort_order - q.sort_order)) {
      drawn.length = 0;
      const cv = await draw({ ...one('fields'), name: `layer-${l.id}`, layerId: l.id }), d = cv.getContext('2d').getImageData(0, 0, W, H).data; let ink = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 8) ink++;
      layers.push(`${l.name} ${ink}${drawn[0] ? ` (looks ${drawn[0]})` : ''}`);
    }
    // What is shown when every layer the disasters lie on is hidden.
    const hiddenShot = { ...plan.shot, layers: s.world.all('layer').filter((l) => l.space_id === s.spaceId && l.kind !== 'field').map((l) => l.id) };
    drawn.length = 0; if (hiddenShot.layers.length) await draw(all, hiddenShot); layers.push(`all hidden: looks ${drawn[0]}`);
    const laid = new OffscreenCanvas(W, H), g = laid.getContext('2d', { willReadFrequently: true }); g.drawImage(without, 0, 0); g.drawImage(alone, 0, 0);
    const A = full.getContext('2d').getImageData(0, 0, W, H).data, M = g.getImageData(0, 0, W, H).data; let over8 = 0, over24 = 0, most = 0;
    for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - M[i]), Math.abs(A[i + 1] - M[i + 1]), Math.abs(A[i + 2] - M[i + 2])); if (d > 8) over8++; if (d > 24) over24++; if (d > most) most = d; }
    const sheet = new OffscreenCanvas(3 * W, H), q = sheet.getContext('2d'); q.drawImage(full, 0, 0); q.drawImage(laid, W, 0);
    for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) { q.fillStyle = (x + y) / 16 % 2 ? '#8a8a8a' : '#a4a4a4'; q.fillRect(2 * W + x, y, 16, 16); }
    q.drawImage(alone, 2 * W, 0);
    const b = new Uint8Array(await (await sheet.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768));
    return { stats: { share8: +(100 * over8 / (W * H)).toFixed(2), share24: +(100 * over24 / (W * H)).toFixed(2), most, layers }, png: btoa(t) };
  }, j);
  writeFileSync(`${OUT}${j.name}.png`, Buffer.from(out.png, 'base64'));
  console.log(j.name, JSON.stringify(out.stats));
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
