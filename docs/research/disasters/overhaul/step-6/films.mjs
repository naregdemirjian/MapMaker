// Step 6, second half (D13010): every kind, a salvo, conditions and a brushed attack in a film's frames and at large sizes.
//   OUT_DIR=<folder> node films.mjs <port> [look: realistic] [twice] [strip] [large]
//   twice: frames of two shots (the first two hours: the plays, by the film's seconds; sixty days: floods, fires, the
//          drought, by its dates) made twice by fresh drawings in different orders and compared to the pixel.
//   strip: five frames of each shot kept (film-<look>-<shot>-<frame>.jpg).
//   large: one frame at 1,920 and at 7,680 across (an 8K film's), the large one's pieces kept; how far they differ.
import { writeFileSync } from 'node:fs';
import { open, OUT } from '../lib.mjs';
import { placeScene, give } from './scene.mjs';
const [port, look = 'realistic', ...what] = process.argv.slice(2), does = (w) => !what.length || what.includes(w);
const a = await open(port), p = a.p;
await placeScene(a, { attack: 300 });
await give(a, look);
await a.run((m, s) => { s.execute((w) => m.bench.commands.setExportTerrain(w, s.spaceId, true)); });
await a.view(11, 47, 5200, 0, 6000);
const shots = { hours: [0, 2 / 24], days: [0, 60] };
for (const [name, [d0, d1]] of Object.entries(shots)) {
  const out = await p.evaluate(async ({ d0, d1, twice, strip }) => {
    const m = window.__mapmaker, s = m.store, B = m.bench;
    const at = (days) => { const ms = s.t0.ms + Math.round(days * 86400000), d = Math.floor(ms / 86400000); return { day: s.t0.day + d, ms: ms - d * 86400000 }; };
    const shot = B.defaultShot(s.spaceId, s.camera, at(d0), at(d1), 24, 12), def = B.PASS_DEFS.find((d) => d.name === 'all'), W = 1280, H = 720;
    const ground = await B.terrainFor(s.world, s.spaceId, shot);
    const hash = async (c) => { const d = c.getContext('2d').getImageData(0, 0, W, H).data, h = await crypto.subtle.digest('SHA-256', d); return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join(''); };
    const frames = [6, 40, 96, 170, 287], ms = [], pics = [];
    const make = async (order, keep) => {
      const r = new B.MapRenderer(), res = {};
      for (const f of order) { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = performance.now(); B.renderFrame(c.getContext('2d'), r, s.world, s.engine, shot, f, def, W, H, s.basemap, ground); ms.push(Math.round(performance.now() - t)); res[f] = await hash(c); if (keep) pics.push([f, c.toDataURL('image/jpeg', 0.9)]); }
      return res;
    };
    const one = await make(frames, strip), two = twice ? await make([...frames].reverse(), false) : one, three = twice ? await make([170, 6, 287, 40, 96], false) : one;
    return { same: frames.map((f) => [f, one[f] === two[f] && two[f] === three[f]]), pics, ms, drew: { ...window.__disasterLooks.lastLooks } };
  }, { d0, d1, twice: does('twice'), strip: does('strip') });
  console.log(name, JSON.stringify(out.same), 'frame ms', JSON.stringify(out.ms), JSON.stringify(out.drew));
  if (does('twice')) console.log(name, out.same.every((x) => x[1]) ? 'every frame the same made three times' : 'A FRAME DIFFERS');
  for (const [f, url] of out.pics) writeFileSync(`${OUT}film-${look}-${name}-${String(f).padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
}
if (does('large')) {
  // (A frame 2.5 seconds into the hours' shot: the plays are at their height, the missiles in flight.)
  const out = await p.evaluate(async () => {
    const m = window.__mapmaker, s = m.store, B = m.bench;
    const at = (days) => { const ms = s.t0.ms + Math.round(days * 86400000), d = Math.floor(ms / 86400000); return { day: s.t0.day + d, ms: ms - d * 86400000 }; };
    const shot = B.defaultShot(s.spaceId, s.camera, at(0), at(2 / 24), 24, 12), def = B.PASS_DEFS.find((d) => d.name === 'all');
    const ground = await B.terrainFor(s.world, s.spaceId, shot);
    const make = (W, H) => { const r = new B.MapRenderer(), c = new OffscreenCanvas(W, H), t = performance.now(); B.renderFrame(c.getContext('2d'), r, s.world, s.engine, shot, 60, def, W, H, s.basemap, ground); return { c, ms: Math.round(performance.now() - t), drew: { ...window.__disasterLooks.lastLooks } }; };
    const small = make(1920, 1080), big = make(7680, 4320);
    // The large one shrunk to the small one's size: how far they differ (the same things, in the same places).
    const sh = new OffscreenCanvas(1920, 1080); sh.getContext('2d').drawImage(big.c, 0, 0, 1920, 1080);
    const A = small.c.getContext('2d').getImageData(0, 0, 1920, 1080).data, Bd = sh.getContext('2d').getImageData(0, 0, 1920, 1080).data;
    let sum = 0, over = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - Bd[i]), Math.abs(A[i + 1] - Bd[i + 1]), Math.abs(A[i + 2] - Bd[i + 2])); sum += d; if (d > 40) over++; }
    const jpg = async (cv, x, y, w, h) => { const o = new OffscreenCanvas(w, h); o.getContext('2d').drawImage(cv, x, y, w, h, 0, 0, w, h); const b = new Uint8Array(await (await o.convertToBlob({ type: 'image/jpeg', quality: 0.92 })).arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(t); };
    // (Pieces of the large frame at its own pixels: over the middle join, where the pieces of the drawing meet, and on things.)
    const pieces = { 'join-middle': [2880, 1620, 1920, 1080], 'top-left': [1920, 540, 1920, 1080], 'right': [4200, 1500, 1920, 1080], 'south': [3300, 2500, 1920, 1080] }, pics = { small: await jpg(small.c, 0, 0, 1920, 1080), 'large-shrunk': await jpg(sh, 0, 0, 1920, 1080) };
    for (const [k, [x, y, w, h]] of Object.entries(pieces)) pics[`large-${k}`] = await jpg(big.c, x, y, w, h);
    return { stats: { smallMs: small.ms, bigMs: big.ms, mean: +(sum / (A.length / 4)).toFixed(2), over40: +(100 * over / (A.length / 4)).toFixed(3), small: small.drew, big: big.drew }, pics };
  });
  console.log('large', JSON.stringify(out.stats));
  for (const [k, b64] of Object.entries(out.pics)) writeFileSync(`${OUT}film-${look}-${k}.jpg`, Buffer.from(b64, 'base64'));
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
