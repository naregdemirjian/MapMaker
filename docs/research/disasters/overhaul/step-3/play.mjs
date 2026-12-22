// Step 3, part A (D13003): the settings of how a strike plays, photographed in the app at the user's map size. One
// strike in each look with settings changed, the screen's clock held at chosen seconds; then a brushed attack of a
// thousand with the same settings, far and near, with frame times.
//   OUT_DIR=<folder> node play.mjs <port> [--many]
import { open } from '../lib.mjs';
const a = await open(process.argv[2]), p = a.p, many = process.argv.includes('--many');
const at = [4.9, 45.2], base = { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false };
const hold = (sec) => p.evaluate((sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notify(); }, sec);
const look = (change) => a.run((m, s, change) => { s.execute((w) => m.bench.commands.setDisasterLooks(w, window.__disasterLooks.things(s.world).map((t) => t.id), change)); }, change);
const usual = { arrive: null, arriveSeconds: null, shake: null, waves: null, waveReach: null, waveColour: null, flash: null, glow: null, disc: null, faint: null, image: null, playSeconds: null, parts: { flash: null, fireball: null, shock: null, cloud: null, ground: null, fires: null }, fireColour: null, cloudColour: null, larger: null, ringsShown: { light: null, burns: null, houses: null, heavy: null, fireball: null }, ringColours: { light: null, burns: null, houses: null, heavy: null, fireball: null }, ringWidth: null, ringTint: null, ringSeconds: null };
const shot = async (name, change, sec, km = 110, days = 0.5) => { await look({ ...change, style: { ...usual, ...change.style } }); await hold(sec); await a.view(at[0], at[1], km, days, 2500); await a.shoot(name); };
await a.terrain(true);
if (!many) {
  await a.run((m, s, { at, base }) => { s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at, t: { day: s.t0.day, ms: s.t0.ms }, seed: 4321, look: { ...base, appearance: 'symbol' } })); }, { at, base });
  // Symbol: how it comes.
  for (const sec of [0.1, 0.35, 0.8]) await shot(`sym-usual-${sec}`, { appearance: 'symbol', style: {} }, sec, 60);
  for (const sec of [0.3, 0.9, 1.4]) await shot(`sym-drop-${sec}`, { appearance: 'symbol', style: { arrive: 'drop', arriveSeconds: 1, waves: 3, waveReach: 4, waveColour: '#ff5a3c', shake: 1 } }, sec, 60);
  for (const sec of [0.05, 0.25]) await shot(`sym-flash-${sec}`, { appearance: 'symbol', style: { flash: 1, glow: 2 } }, sec, 60);
  await shot('sym-fade-0.5', { appearance: 'symbol', style: { arrive: 'fade', arriveSeconds: 1 } }, 0.5, 60);
  await shot('sym-bare', { appearance: 'symbol', style: { disc: false, glow: 0.4 } }, 1e9, 60);
  await shot('sym-faint', { appearance: 'symbol', style: { faint: 0.3 } }, 1e9, 60);
  // Realistic: its length, parts, colours, size.
  for (const sec of [2, 8]) await shot(`real-usual-${sec}`, { appearance: 'realistic', style: {} }, sec);
  await shot('real-long-16', { appearance: 'realistic', style: { playSeconds: 40 } }, 16);
  await shot('real-nocloud-8', { appearance: 'realistic', style: { parts: { cloud: 0, fires: 2 } } }, 8);
  await shot('real-colours-2', { appearance: 'realistic', style: { fireColour: '#4d7dff', cloudColour: '#c9a27a', parts: { shock: 2 } } }, 2);
  await shot('real-colours-8', { appearance: 'realistic', style: { fireColour: '#4d7dff', cloudColour: '#c9a27a' } }, 8);
  await shot('real-larger-8', { appearance: 'realistic', style: { larger: 4 } }, 8, 420);
  await shot('real-usual-far-8', { appearance: 'realistic', style: {} }, 8, 420);
  // Rings: which, colours, line, tint, running out.
  await shot('rings-usual', { appearance: 'rings', style: {} }, 1e9);
  await shot('rings-own', { appearance: 'rings', style: { ringsShown: { burns: false, fireball: false }, ringColours: { light: '#ffffff', heavy: '#b04cff' }, ringWidth: 3.5, ringTint: 2.5 } }, 1e9);
  await shot('rings-run-1', { appearance: 'rings', style: { ringSeconds: 4 } }, 1);
} else {
  // A thousand at once with the same settings: brushed over France and Germany.
  const path = []; for (let i = 0; i <= 24; i++) path.push([-1 + 14 * (i / 24), 47 + 3 * Math.sin(i / 3)]);
  await a.run((m, s, { path, base }) => { s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 5000, windDeg: 60, path, widthKm: 500, count: 1000, spreadDays: 0.25, t: { day: s.t0.day, ms: s.t0.ms }, seed: 77, look: { wind: 'steady', ground: 'all', appearance: 'symbol' } })); }, { path, base });
  const time = async (name) => { const f = await a.frame(); const l = await p.evaluate(() => ({ ...window.__disasterLooks.lastLooks })); console.log(name, 'frame', JSON.stringify(f.ms), 'ours', l.ms.toFixed(1), 'card', l.card.toFixed(1), 'seen', l.seen); };
  const set = async (name, change, sec, km, lon = 6, lat = 47.5) => { await look({ ...change, style: { ...usual, ...change.style } }); await hold(sec); await a.view(lon, lat, km, 1, 3500); await a.shoot(name); await time(name); };
  await set('many-sym-usual-3000', { appearance: 'symbol', style: {} }, { perDay: 60 }, 3000);
  await set('many-sym-own-3000', { appearance: 'symbol', style: { arrive: 'drop', arriveSeconds: 1, waves: 3, waveReach: 4, waveColour: '#ff5a3c', shake: 1, flash: 0.6, disc: false } }, { perDay: 60 }, 3000);
  await set('many-sym-own-600', { appearance: 'symbol', style: { arrive: 'drop', arriveSeconds: 1, waves: 3, waveReach: 4, waveColour: '#ff5a3c', shake: 1, flash: 0.6, disc: false } }, { perDay: 60 }, 600);
  await set('many-real-usual-600', { appearance: 'realistic', style: {} }, { perDay: 60 }, 600);
  await set('many-real-own-600', { appearance: 'realistic', style: { playSeconds: 40, fireColour: '#4d7dff', cloudColour: '#c9a27a', larger: 3, parts: { shock: 2 } } }, { perDay: 60 }, 600);
  await set('many-real-own-3000', { appearance: 'realistic', style: { playSeconds: 40, fireColour: '#4d7dff', cloudColour: '#c9a27a', larger: 3 } }, { perDay: 60 }, 3000);
  await set('many-rings-usual-600', { appearance: 'rings', style: {} }, 1e9, 600);
  await set('many-rings-own-600', { appearance: 'rings', style: { ringsShown: { burns: false }, ringColours: { light: '#ffffff', heavy: '#b04cff' }, ringWidth: 3, ringTint: 2 } }, 1e9, 600);
  await set('many-rings-own-3000', { appearance: 'rings', style: { ringsShown: { burns: false }, ringColours: { light: '#ffffff', heavy: '#b04cff' }, ringWidth: 3, ringTint: 2 } }, 1e9, 3000);
}
console.log([...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
