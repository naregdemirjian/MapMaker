// A war placed in the app as it would fall (D13002): strikes clustered on cities and bases, uneven in number and
// yield, spread over the hours of a day; then photographed in each look at world, continent, country and close-in
// size, still and through time. Each target is one brushed set ("an attack of N").
//   node war.mjs <port> --count 1000 [--looks symbol,realistic,rings] [--views world,europe,country,close]
//                [--when during,after] [--extras smoke,fallout] [--mode terrain|map|globe] [--tag name] [--time]
import { open, defaultLook, OUT } from '../lib.mjs';
import { writeFileSync } from 'node:fs';

// lon, lat, weight, kind (c: a city; b: a base or silo field, struck first)
export const TARGETS = [
  [-74, 40.7, 10, 'c'], [-77, 38.9, 8, 'c'], [-118.2, 34, 8, 'c'], [-87.6, 41.9, 6, 'c'], [-95.4, 29.8, 5, 'c'], [-75.2, 40, 4, 'c'], [-71.1, 42.4, 4, 'c'], [-122.4, 37.8, 5, 'c'], [-122.3, 47.6, 3, 'c'],
  [-80.2, 25.8, 3, 'c'], [-84.4, 33.7, 3, 'c'], [-96.8, 32.8, 4, 'c'], [-83, 42.3, 3, 'c'], [-105, 39.7, 2, 'c'], [-117.2, 32.7, 3, 'c'], [-112, 33.4, 2, 'c'], [-93.3, 45, 2, 'c'], [-90.2, 38.6, 2, 'c'], [-76.3, 36.9, 3, 'c'], [-157.9, 21.3, 2, 'c'],
  [-101.3, 48.4, 6, 'b'], [-111.2, 47.5, 6, 'b'], [-104.9, 41.1, 6, 'b'], [-93.5, 38.7, 2, 'b'], [-95.9, 41.1, 2, 'b'], [-81.5, 30.8, 2, 'b'], [-122.7, 47.7, 2, 'b'], [-93.7, 32.5, 2, 'b'], [-104.8, 38.7, 2, 'b'],
  [-79.4, 43.7, 3, 'c'], [-73.6, 45.5, 2, 'c'], [-123.1, 49.3, 2, 'c'],
  [-0.1, 51.5, 9, 'c'], [2.35, 48.86, 8, 'c'], [13.4, 52.5, 6, 'c'], [-3.7, 40.4, 4, 'c'], [12.5, 41.9, 4, 'c'], [9.2, 45.5, 3, 'c'], [4.35, 50.85, 4, 'c'], [4.9, 52.4, 3, 'c'], [10, 53.55, 3, 'c'], [11.6, 48.1, 3, 'c'],
  [8.7, 50.1, 3, 'c'], [7.2, 51.5, 4, 'c'], [21, 52.2, 4, 'c'], [16.4, 48.2, 2, 'c'], [19, 47.5, 2, 'c'], [14.4, 50.1, 2, 'c'], [26.1, 44.4, 2, 'c'], [23.7, 38, 2, 'c'], [29, 41, 4, 'c'], [32.9, 39.9, 2, 'c'], [18.1, 59.3, 2, 'c'],
  [10.75, 59.9, 2, 'c'], [12.6, 55.7, 2, 'c'], [24.9, 60.2, 2, 'c'], [-9.1, 38.7, 2, 'c'], [2.2, 41.4, 2, 'c'], [-2.2, 53.5, 3, 'c'], [-1.9, 52.5, 3, 'c'], [-4.8, 56, 2, 'b'], [4.8, 45.8, 2, 'c'], [5.4, 43.3, 2, 'c'], [-4.5, 48.3, 2, 'b'],
  [7.6, 49.4, 2, 'b'], [12.6, 46, 1, 'b'], [14.3, 40.85, 2, 'c'], [30.5, 50.45, 3, 'c'], [27.6, 53.9, 2, 'c'],
  [37.6, 55.75, 10, 'c'], [30.3, 59.9, 7, 'c'], [82.9, 55, 3, 'c'], [60.6, 56.8, 3, 'c'], [44, 56.3, 3, 'c'], [49.1, 55.8, 2, 'c'], [50.1, 53.2, 2, 'c'], [61.4, 55.2, 2, 'c'], [73.4, 55, 2, 'c'], [39.7, 47.2, 2, 'c'], [56, 54.7, 2, 'c'],
  [44.5, 48.7, 2, 'c'], [92.9, 56, 2, 'c'], [33.1, 69, 3, 'b'], [20.5, 54.7, 2, 'b'], [33.5, 44.6, 2, 'b'], [131.9, 43.1, 3, 'c'], [158.6, 53, 2, 'b'], [135.1, 48.5, 2, 'c'], [104.3, 52.3, 2, 'c'],
  [45.6, 51.7, 6, 'b'], [59.8, 51, 5, 'b'], [89.8, 55.3, 5, 'b'], [35.8, 54, 4, 'b'], [40.5, 56.9, 3, 'b'], [47.9, 56.6, 3, 'b'], [83.8, 53.3, 3, 'b'], [40.6, 62.9, 2, 'b'], [46.2, 51.5, 2, 'b'],
  [116.4, 39.9, 8, 'c'], [121.5, 31.2, 8, 'c'], [113.3, 23.1, 5, 'c'], [114.1, 22.5, 3, 'c'], [106.5, 29.6, 4, 'c'], [104.1, 30.7, 3, 'c'], [114.3, 30.6, 4, 'c'], [117.2, 39.1, 3, 'c'], [108.9, 34.3, 3, 'c'], [123.4, 41.8, 3, 'c'],
  [126.6, 45.8, 2, 'c'], [118.8, 32.1, 3, 'c'], [120.4, 36.1, 2, 'c'], [97, 40.2, 5, 'b'], [93.5, 42.3, 5, 'b'], [108.5, 40.1, 4, 'b'],
  [139.7, 35.7, 6, 'c'], [135.5, 34.7, 3, 'c'], [127, 37.6, 4, 'c'], [125.75, 39, 3, 'c'], [127.8, 26.3, 2, 'b'], [144.8, 13.5, 2, 'b'], [77.2, 28.6, 4, 'c'], [72.9, 19.1, 3, 'c'], [67, 24.9, 3, 'c'], [73.1, 33.7, 2, 'c'], [74.3, 31.5, 2, 'c'],
  [34.8, 32.1, 2, 'c'], [51.4, 35.7, 2, 'c'], [151.2, -33.9, 2, 'c'], [133.7, -23.8, 1, 'b'], [72.4, -7.3, 1, 'b'],
];
/** The war as sets: about `count` strikes in all, the heavier targets taking more; with few strikes the lighter targets go without. */
export function warSets(count) {
  const rnd = (i, k) => { let h = Math.imul(i + 1, 2654435761) ^ Math.imul(k + 7, 1597334677); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const order = TARGETS.map((t, i) => ({ t, i })).sort((a, b) => b.t[2] - a.t[2] || a.i - b.i);
  const used = order.slice(0, Math.max(12, Math.min(order.length, Math.round(count / 2.2))));
  const total = used.reduce((s, o) => s + o.t[2] ** 1.25, 0);
  const sets = [];
  let left = count;
  used.forEach(({ t: [lon, lat, w, kind], i }, q) => {
    const n = q === used.length - 1 ? left : Math.max(1, Math.min(left - (used.length - 1 - q), Math.round((count * w ** 1.25) / total)));
    if (n < 1) return;
    left -= n;
    const base = kind === 'b', ang = rnd(i, 1) * Math.PI, len = base ? 0.5 + 1.6 * rnd(i, 2) : 0.25 * rnd(i, 2) * Math.sqrt(w / 4);
    const path = n < 3 ? [[lon, lat]] : [[lon - len * Math.cos(ang) / Math.cos(lat * Math.PI / 180), lat - len * Math.sin(ang)], [lon + len * Math.cos(ang) / Math.cos(lat * Math.PI / 180), lat + len * Math.sin(ang)]];
    sets.push({
      path, count: n, widthKm: n === 1 ? 0 : base ? 70 + 90 * rnd(i, 3) : (22 + 14 * Math.sqrt(w)) * Math.min(1.6, 0.7 + n / 40),
      least: base ? 300 : [50, 100, 150, 300][Math.floor(rnd(i, 4) * 4)], most: base ? 800 : [300, 500, 800, 1000, 5000][Math.floor(rnd(i, 5) * 5)],
      hours: base ? 0.9 * rnd(i, 6) : 0.4 + 6.5 * rnd(i, 6) ** 1.6, spreadDays: (base ? 0.3 : 0.6 + 1.6 * rnd(i, 7)) / 24, wind: 55 + 40 * rnd(i, 8), seed: 11 + i,
    });
  });
  return sets;
}
export const VIEWS = { world: [15, 30, 38000], europe: [14, 51, 4600], america: [-96, 39, 5600], asia: [105, 42, 7800], country: [3.5, 50.6, 1400], close: [0.1, 51.45, 260], closer: [-0.1, 51.5, 110] };
/** The day the war begins, after the map's start. */
export const WAR_DAY = 2;

export async function placeWar(a, count, look = 'symbol', extras = {}) {
  const sets = warSets(count);
  const t = Date.now();
  const made = await a.run((m, s, { sets, look, extras, day, base }) => {
    const D = m.bench.commands; let n = 0;
    for (const z of sets) {
      const ms = s.t0.ms + Math.round(z.hours * 3600000);
      s.execute((w) => D.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: z.least, most: z.most, windDeg: z.wind, path: z.path, widthKm: z.widthKm, count: z.count, spreadDays: z.spreadDays, t: { day: s.t0.day + day + Math.floor(ms / 86400000), ms: ms % 86400000 }, seed: z.seed, look: { wind: base.wind, ground: base.ground, appearance: look, extras } }));
      n += z.count;
    }
    return n;
  }, { sets, look, extras, day: WAR_DAY, base: defaultLook('nuclear') });
  console.log(`placed ${made} strikes in ${sets.length} sets, ${Date.now() - t} ms`);
  return sets;
}
export const lookAll = (a, change) => a.run((m, s, change) => { const t = performance.now(); s.execute((w) => m.bench.commands.setDisasterLooks(w, window.__disasterLooks.things(s.world).map((t) => t.id), change)); return Math.round(performance.now() - t); }, change);
export const hold = (a, v) => a.run((m, s, v) => { window.__disasterLooks.holdLooksAt(v === 'inf' ? Infinity : v); s.notify(); }, v);
/** Frames drawn again, timed: the whole frame (ms, the middle of five) and our own drawing's share of it. */
export const timeFrame = (a) => a.p.evaluate(async () => {
  const s = window.__mapmaker.store, whole = [], ours = [], card = [];
  for (let i = 0; i < 6; i++) { const t = performance.now(); s.notifyLive(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); whole.push(performance.now() - t); ours.push(window.__disasterLooks.lastLooks.ms); card.push(window.__disasterLooks.lastLooks.card); }
  const mid = (v) => Math.round(10 * v.slice(1).sort((x, y) => x - y)[2]) / 10;
  return { whole: mid(whole), ours: mid(ours), card: mid(card), last: { ...window.__disasterLooks.lastLooks } };
});

if (process.argv[1].endsWith('war.mjs')) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
  const port = Number(process.argv[2]), count = Number(arg('count', 1000)), looks = arg('looks', 'symbol,realistic,rings').split(','), views = arg('views', 'world,europe,country,close').split(',');
  const whens = arg('when', 'after').split(','), extras = Object.fromEntries(arg('extras', '').split(',').filter(Boolean).map((k) => [k, true])), mode = arg('mode', 'terrain'), tag = arg('tag', `w${count}`), timed = process.argv.includes('--time');
  const a = await open(port);
  a.p.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 600)); });
  if (mode === 'map') await a.terrain(false);
  let fresh = true;
  await placeWar(a, count, looks[0], extras);
  const times = {};
  for (const look of looks) {
    if (mode === 'globe') { await a.terrain(true); fresh = true; }
    console.log(look, 'changed in', await lookAll(a, { appearance: look }), 'ms');
    for (const when of whens) {
      // during: two hours in, an hour of the war to ten seconds of the screen; after: the day after, all settled.
      // (h5: five hours in, playing; d30: thirty days after, settled.)
      const playing = when === 'during' || /^h[\d.]+$/.test(when);
      const days = when === 'during' ? WAR_DAY + 2 / 24 : when === 'after' ? WAR_DAY + 1 : when[0] === 'h' ? WAR_DAY + Number(when.slice(1)) / 24 : WAR_DAY + Number(when.slice(1));
      await hold(a, playing ? { perDay: 240 } : 'inf');
      for (const v of views) {
        const [lon, lat, km] = VIEWS[v];
        // (The globe draws the map's picture when it is entered: entered afresh for each look; its first move after that is lost, so it is asked twice.)
        if (mode === 'globe') { if (fresh) { await a.globe(lon, lat, km * 0.9, days, 5000); fresh = false; } await a.globe(lon, lat, km * 0.9, days, 26000); await a.shootArea(`${tag}-globe-${look}-${v}-${when}`); continue; }
        await a.view(lon, lat, km, days);
        await a.shoot(`${tag}-${mode === 'map' ? 'map-' : ''}${look}-${v}-${when}`);
        if (timed) { times[`${look} ${v} ${when}`] = await timeFrame(a); console.log(look, v, when, JSON.stringify(times[`${look} ${v} ${when}`])); }
      }
    }
  }
  if (timed) writeFileSync(`${OUT}${tag}-times.json`, JSON.stringify(times, null, 1));
  if (a.errs.length) console.log('page errors:', a.errs.slice(0, 5));
  await a.b.close();
}
