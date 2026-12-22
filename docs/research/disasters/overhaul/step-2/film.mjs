// Step 2 (D13002): a film's frame of a war is the same whenever it is made. A thousand strikes placed as a war would
// fall, in a look, with smoke and fallout; a shot of twelve seconds over its first eight hours; five frames are made
// twice, by two fresh drawings in different orders, and compared point by point; a strip of frames is kept.
//   OUT_DIR=<folder> node film.mjs <port> [look] [count]
import { writeFileSync } from 'node:fs';
import { open, OUT } from '../lib.mjs';
import { placeWar, VIEWS, WAR_DAY } from './war.mjs';
const look = process.argv[3] ?? 'realistic', count = Number(process.argv[4] ?? 1000);
const a = await open(process.argv[2]), p = a.p;
await placeWar(a, count, look, { smoke: true, fallout: true });
await a.view(...VIEWS.europe, WAR_DAY, 2500);
const out = await p.evaluate(async ({ day, look }) => {
  const m = window.__mapmaker, s = m.store, B = m.bench;
  const start = { day: s.t0.day + day, ms: s.t0.ms }, end = { day: s.t0.day + day, ms: s.t0.ms + 8 * 3600000 };
  const shot = B.defaultShot(s.spaceId, s.camera, start, end, 24, 12), def = B.PASS_DEFS.find((d) => d.name === 'all'), W = 1280, H = 720;
  const hash = async (c) => { const d = c.getContext('2d').getImageData(0, 0, W, H).data, h = await crypto.subtle.digest('SHA-256', d); return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join(''); };
  const frames = [20, 60, 110, 170, 287], ms = [], make = async (order, keep) => {
    const r = new B.MapRenderer(), res = {}, pics = {};
    for (const f of order) { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = performance.now(); B.renderFrame(c.getContext('2d'), r, s.world, s.engine, shot, f, def, W, H, s.basemap); ms.push(Math.round(performance.now() - t)); res[f] = await hash(c); if (keep) pics[f] = c.toDataURL('image/jpeg', 0.9); }
    return { res, pics };
  };
  const one = await make(frames, true), two = await make([...frames].reverse(), false);
  const r = new B.MapRenderer(), strip = [];
  for (let f = 24; f <= 264; f += 48) { const c = document.createElement('canvas'); c.width = W; c.height = H; B.renderFrame(c.getContext('2d'), r, s.world, s.engine, shot, f, def, W, H, s.basemap); strip.push([f, c.toDataURL('image/jpeg', 0.88)]); }
  const three = await make(frames, false);
  return { same: frames.map((f) => [f, one.res[f] === two.res[f] && two.res[f] === three.res[f], one.res[f].slice(0, 12), two.res[f].slice(0, 12), three.res[f].slice(0, 12)]), strip, ms, drew: { ...window.__disasterLooks.lastLooks } };
}, { day: WAR_DAY, look });
console.log(JSON.stringify(out.same), 'frame ms', JSON.stringify(out.ms), JSON.stringify(out.drew));
for (const [f, url] of out.strip) writeFileSync(`${OUT}film-${look}-${String(f).padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
console.log(out.same.every((x) => x[1]) ? 'every frame the same made twice' : 'A FRAME DIFFERS');
console.log([...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
