// Step 5 (D13007): a large picture (a poster) is drawn in pieces; whatever lies over a join must be the same from both sides.
//   OUT_DIR=<folder> node seams.mjs <port> '<json>'
//   json: [{ "name": "a", "things": [{ "kind": "volcano", "size": 6, "at": [110, -7.4] }, { "kind": "wildfire", "set": [least, most, count], "from": [..], "to": [..], "widthKm": 200 }], "at": [110, -7.4], "km": 900,
//            "days": 1, "pixels": 9000, "region": [3000, 1500, 2400, 1600], "piece": 700, "view": "terrain" }, …]
//   The region of the picture drawn in one go and in pieces with the margin a poster's have; prints how far they differ (and
//   how far two drawings of the same differ), and photographs both and, brightened, the difference.
import { writeFileSync } from 'node:fs';
import { open, defaultLook, OUT } from '../lib.mjs';
const a = await open(process.argv[2]);
for (const j of JSON.parse(process.argv[3])) {
  await a.terrain((j.view ?? 'terrain') === 'terrain');
  const things = j.things.map((x, i) => ({ ...x, seed: 7 + i, look: { ...defaultLook(x.kind), zones: undefined, ground: 'nature', ways: 4, appearance: x.look ?? (x.kind === 'nuclear' ? 'cloud' : 'realistic'), ...(x.style ? { style: x.style } : {}), ...(x.extras ? { extras: x.extras } : {}) } }));
  // (An undo goes by the server: what is placed before it is back waits for it.)
  await a.run((m, s) => { while (window.__placed) { s.undo(); window.__placed--; } });
  await a.p.waitForFunction(() => !window.__mapmaker.store.stepping, null, { timeout: 60000 }); await a.p.waitForTimeout(300);
  await a.run((m, s, { things, terrain }) => {
    s.execute((w) => m.bench.commands.setExportTerrain(w, s.spaceId, terrain));
    window.__placed = things.length;
    for (const x of things) s.execute((w) => x.set
      ? m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: x.kind, least: x.set[0], most: x.set[1], count: x.set[2], windDeg: 60, path: [x.from, x.to], widthKm: x.widthKm, spreadDays: 0, t: s.t0, seed: x.seed, look: x.look })
      : m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: x.kind, size: x.size, windDeg: x.windDeg ?? 60, at: x.at, t: s.t0, seed: x.seed, look: x.look }));
  }, { things, terrain: (j.view ?? 'terrain') === 'terrain' });
  await a.view(j.at[0], j.at[1], j.km, j.days ?? 0, 2500);
  const out = await a.p.evaluate(async (j) => {
    const m = window.__mapmaker, s = m.store, B = m.bench, c = document.querySelector('canvas');
    window.__disasterLooks.holdLooksAt(j.sec ?? 1e9);
    const plan = await B.poster.posterPlan(s.world, { spaceId: s.spaceId, camera: s.camera, time: s.time, branch: null, screen: [c.width, c.height], paper: B.poster.PAPERS[0], landscape: true, dpi: 300, pixels: j.pixels, format: 'png', name: 'x' });
    const all = B.PASS_DEFS.find((d) => d.name === 'all'), margin = Math.min(256, Math.ceil(Math.max(48, 12 * plan.lookPx)));
    const [X, Y, W, H] = j.region, times = [];
    const draw = async (pieces) => {
      const r = new B.MapRenderer(); r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'always';
      const out = new OffscreenCanvas(W, H), o = out.getContext('2d');
      for (const [x, y, w, h] of pieces) {
        const t = performance.now(), part = [x - margin, y - margin, w + 2 * margin, h + 2 * margin], cv = new OffscreenCanvas(part[2], part[3]), g = cv.getContext('2d', { willReadFrequently: true });
        const detail = await B.detailForFrame(s.world, plan.shot, 0, plan.width, plan.height, plan.terrain, part);
        g.setTransform(1, 0, 0, 1, -part[0], -part[1]);
        B.renderFrame(g, r, s.world, s.engine, plan.shot, 0, all, plan.width, plan.height, plan.basemap, plan.terrain, detail, plan.lookPx);
        o.drawImage(cv, margin, margin, w, h, x - X, y - Y, w, h);
        times.push(Math.round(performance.now() - t));
      }
      return out;
    };
    const parts = []; for (let y = Y; y < Y + H; y += j.piece) for (let x = X; x < X + W; x += j.piece) parts.push([x, y, Math.min(j.piece, X + W - x), Math.min(j.piece, Y + H - y)]);
    const one = await draw([[X, Y, W, H]]), many = await draw(parts), again = j.again ? await draw([[X, Y, W, H]]) : null;
    const data = (cv) => cv.getContext('2d').getImageData(0, 0, W, H).data, A = data(one), M = data(many), G = again && data(again);
    const D = new ImageData(W, H); let over4 = 0, over12 = 0, most = 0, worst = null, self = 0;
    for (let i = 0; i < A.length; i += 4) {
      const d = Math.max(Math.abs(A[i] - M[i]), Math.abs(A[i + 1] - M[i + 1]), Math.abs(A[i + 2] - M[i + 2]));
      if (G) self = Math.max(self, Math.abs(A[i] - G[i]), Math.abs(A[i + 1] - G[i + 1]), Math.abs(A[i + 2] - G[i + 2]));
      if (d > 4) over4++; if (d > 12) over12++; if (d > most) { most = d; worst = [(i / 4) % W, Math.floor(i / 4 / W)]; }
      D.data[i] = D.data[i + 1] = D.data[i + 2] = Math.min(255, 8 * d); D.data[i + 3] = 255;
    }
    const dc = new OffscreenCanvas(W, H); dc.getContext('2d').putImageData(D, 0, 0);
    const png = async (cv) => { const b = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(t); };
    return { stats: { lookPx: +plan.lookPx.toFixed(2), size: [plan.width, plan.height], margin, share4: +(100 * over4 / (W * H)).toFixed(3), share12: +(100 * over12 / (W * H)).toFixed(3), most, worst, self, ms: times.join(' ') }, one: await png(one), many: await png(many), diff: await png(dc) };
  }, j);
  for (const k of ['one', 'many', 'diff']) writeFileSync(`${OUT}${j.name}-${k}.png`, Buffer.from(out[k], 'base64'));
  console.log(j.name, JSON.stringify(out.stats));
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
