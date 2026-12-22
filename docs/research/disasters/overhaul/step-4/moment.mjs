// Step 4 (D13005): what a new moment costs with 300 of a kind by the brush: the time of each drawing of the
// conditions (the sum of every source, anew when time moves), of our signs, and three whole still frames.
//   node moment.mjs <port> <kind> [days the set comes over] [symbol|colours]      DAYS=300,340  OLD=1 (as before D13005)
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]);
await a.terrain(true);
await a.p.evaluate(() => { window.__disasterLooks.holdLooksAt(1e9); window.__mapmaker.store.notify(); });
const kind = process.argv[3] ?? 'wildfire', spreadDays = Number(process.argv[4] ?? 6), look = process.argv[5] ?? 'symbol';
await a.run((m, s, { kind, look, spreadDays }) => { s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: kind, least: kind === 'drought' ? 150 : kind === 'flood' ? 2 : 20, most: kind === 'drought' ? 500 : kind === 'flood' ? 12 : 120, windDeg: 60, path: [[-6, 38], [8, 41], [20, 40], [34, 42]], widthKm: 900, count: 300, spreadDays, t: s.t0, seed: 77, look })); }, { kind, spreadDays, look: { ...defaultLook(kind), ...(process.env.OLD ? {} : { ground: 'nature', ways: 4 }), ...(look === 'symbol' ? { appearance: 'symbol' } : {}) } });
await a.view(14, 41, 5200, 8, 9000);
await a.p.evaluate(() => { const r = window.__mapmaker.store.renderer, fp = r.fieldPictures, orig = fp.image.bind(fp); window.__ft = 0; window.__fl = []; fp.image = (...x) => { const t = performance.now(); const o = orig(...x); const d = performance.now() - t; window.__ft += d; window.__fl.push(Math.round(d)); return o; }; });
for (const d of (process.env.DAYS ?? '9,9.9,10.8').split(',').map(Number)) {
  await a.p.evaluate(() => { window.__ft = 0; window.__fl = []; });
  await a.view(14, 41, 5200, d, 0);
  const f = await a.frame();
  const L = await a.p.evaluate(() => ({ ...window.__disasterLooks.lastLooks }));
  console.log(kind, 'day', d, 'frame', f.ms.join(' '), '| conditions ms, each drawing', (await a.p.evaluate(() => window.__ft)).toFixed(0), JSON.stringify(await a.p.evaluate(() => window.__fl)), '| signs ms', L.ms.toFixed(1), 'stamps', L.stamps, 'atSea', L.atSea, '| fields', JSON.stringify(f.fields.map((x) => x.drawn)));
  if (process.env.SHOT) await a.shoot(process.env.SHOT + '-' + d);
}
await a.b.close();
