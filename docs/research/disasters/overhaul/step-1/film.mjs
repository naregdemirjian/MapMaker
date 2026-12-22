// Step 1 (D13001): a film's frame is the same whenever it is made. A dozen strikes in the Realistic look, each at its
// own moment within a shot of twelve seconds; five of its frames are made twice, by two fresh drawings in different
// orders, and compared point by point; a strip of the frames is kept as pictures.
//   OUT_DIR=<folder> node film.mjs <port>
import { writeFileSync } from 'node:fs';
import { open, OUT } from '../lib.mjs';
const a = await open(process.argv[2]), p = a.p;
await a.view(4.9, 45.2, 260, 0, 2500);
const out = await p.evaluate(async () => {
  const m = window.__mapmaker, s = m.store, B = m.bench, base = { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false, appearance: 'realistic' };
  const lot = (n) => { let x = Math.imul(n, 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; };
  const start = { day: s.t0.day, ms: s.t0.ms }, end = { day: s.t0.day, ms: s.t0.ms + 6 * 3600000 };
  for (let i = 0; i < 12; i++) s.execute((w) => B.commands.addDisaster(w, { spaceId: s.spaceId, disaster: 'nuclear', size: [300, 1000, 1000, 5000][i % 4], windDeg: 360 * lot(i + 50), at: [4.9 + 2.2 * (lot(i * 2 + 1) - 0.5), 45.2 + 1.2 * (lot(i * 2 + 2) - 0.5)], t: { day: start.day, ms: start.ms + Math.round((0.05 + 0.5 * lot(i + 9)) * 6 * 3600000) }, seed: 500 + i, look: base }));
  const shot = B.defaultShot(s.spaceId, s.camera, start, end, 24, 12), def = B.PASS_DEFS.find((d) => d.name === 'all'), W = 1280, H = 720;
  const hash = async (c) => { const d = c.getContext('2d').getImageData(0, 0, W, H).data, h = await crypto.subtle.digest('SHA-256', d); return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join(''); };
  const frames = [20, 60, 110, 170, 287], make = async (order, keep) => {
    const r = new B.MapRenderer(), res = {}, pics = {};
    for (const f of order) { const c = document.createElement('canvas'); c.width = W; c.height = H; B.renderFrame(c.getContext('2d'), r, s.world, s.engine, shot, f, def, W, H, s.basemap); res[f] = await hash(c); if (keep) pics[f] = c.toDataURL('image/jpeg', 0.9); }
    return { res, pics };
  };
  const one = await make(frames, true), two = await make([...frames].reverse(), false);
  // A strip through the seconds of the first strikes, a frame every half second.
  const r = new B.MapRenderer(), strip = [];
  for (let f = 30; f <= 270; f += 24) { const c = document.createElement('canvas'); c.width = W; c.height = H; B.renderFrame(c.getContext('2d'), r, s.world, s.engine, shot, f, def, W, H, s.basemap); strip.push([f, c.toDataURL('image/jpeg', 0.88)]); }
  return { same: frames.map((f) => [f, one.res[f] === two.res[f], one.res[f].slice(0, 12)]), pics: one.pics, strip, drew: window.__disasterLooks.lastLooks };
});
console.log(JSON.stringify(out.same), JSON.stringify(out.drew));
for (const [f, url] of out.strip) writeFileSync(`${OUT}film-${String(f).padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
console.log(out.same.every((x) => x[1]) ? 'every frame the same made twice' : 'A FRAME DIFFERS');
console.log([...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
