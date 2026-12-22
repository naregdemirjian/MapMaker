// Step 4 (D13005): land and sea, and how things spread, photographed in the app at the user's map size.
//   OUT_DIR=<folder> node spread.mjs <port> [coast] [drought] [fire] [flood] [lava] [streak] [views] [fade] ...
// `LOOK=colours` photographs each in its colours (the "Conditions" look) in place of the Symbol; `KEPT=1` places
// them as kept from before (no look named, as the tool gave them before D13001).
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]), p = a.p, want = new Set(process.argv.slice(3)), all = !want.size;
const LOOK = process.env.LOOK ?? 'symbol', KEPT = !!process.env.KEPT, tag = KEPT ? 'kept' : LOOK;
// (The helper's `defaultLook` is the usual look before D13005; a new one has each part where its nature puts it, by the new ways.)
// (BEFORE=1 for a build before D13005, which does not know the new words.)
const lookOf = (kind, o = {}) => (KEPT ? (o.old ? undefined : defaultLook(kind)) : { ...defaultLook(kind), ...(process.env.BEFORE ? {} : { ground: 'nature', ways: 4 }), ...(kind === 'accident' ? { zones: false } : {}), ...(LOOK === 'symbol' ? { appearance: 'symbol' } : {}), ...(o.extras ? { extras: o.extras } : {}), ...(o.look ?? {}) });
const place = (kind, size, at, o = {}) => a.run((m, s, { kind, size, at, look, days, seed, wind }) => { s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: kind, size, windDeg: wind ?? 60, at, t: { day: s.t0.day + (days ?? 0), ms: s.t0.ms }, seed: seed ?? 4321, ...(look ? { look } : {}) })); }, { kind, size, at, look: lookOf(kind, o), days: o.days, seed: o.seed, wind: o.wind });
const clear = () => a.run((m, s) => { const ids = window.__disasterLooks.things(s.world).map((t) => t.id); for (const id of ids) s.execute((w) => m.bench.commands.removeDisaster(w, id)); });
const hold = (sec) => p.evaluate((sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notify(); }, sec);
await a.terrain(true); await hold(1e9);
const strip = async (name, lon, lat, km, ages) => { for (const [j, age] of ages.entries()) { await a.view(lon, lat, km, age, j ? 3000 : 6000); await a.shoot(`${tag}-${name}-${String(j).padStart(2, '0')}`); } };

// The user's own case: a drought of 3,000 km over the Mediterranean's shores; and 500 km on Iberia's coast, 5,000 km on Africa.
const DROUGHTS = [['d500', 500, [-8.6, 40.2], 1800, 11], ['d3000', 3000, [15, 38], 7600, 12], ['d5000', 5000, [20, 10], 16000, 13]];
if (all || want.has('coast')) {
  for (const [n, size, at, km, seed] of DROUGHTS) {
    await place('drought', size, at, { seed });
    await a.view(at[0], at[1], km, 730); await a.shoot(`${tag}-coast-${n}`);
    if (n === 'd3000') {
      // (Close in on its coasts: Italy and the Adriatic; the Aegean's islands; Lake Balaton and the Black Sea are in the first.)
      await a.view(13.5, 42.5, 1500, 730); await a.shoot(`${tag}-coast-${n}-italy`);
      await a.view(25, 38, 900, 730, 6000); await a.shoot(`${tag}-coast-${n}-aegean`);
      await a.view(15.6, 38.2, 260, 730, 7000); await a.shoot(`${tag}-coast-${n}-messina`);
      if (want.has('views')) {
        await a.terrain(false);
        await a.view(at[0], at[1], km, 730); await a.shoot(`${tag}-coast-${n}-map`);
        await a.view(25, 38, 900, 730, 6000); await a.shoot(`${tag}-coast-${n}-aegean-map`);
        await a.terrain(true);
      }
    }
    await clear();
  }
}
if (all || want.has('drought')) {
  // Its whole life: coming, at its full, and leaving (it holds ten years, then halves every ten).
  await place('drought', 3000, [15, 38], { seed: 12 });
  await strip('drought-grow', 15, 38, 7600, [10, 30, 60, 100, 150, 220, 300, 400, 545]);
  if (all || want.has('fade')) await strip('drought-fade', 15, 38, 7600, [3830, 5000, 7000, 10000, 14000, 20000, 30000]);
  await clear();
  await place('drought', 500, [-4, 40], { seed: 31 });
  await strip('drought-small', -4, 40, 1800, [20, 60, 120, 220, 400, 545]);
  await clear();
}
if (all || want.has('fire')) {
  for (const [n, size, at, km, ages, wind] of [
    ['small', 30, [23.6, 38.2], 160, [0.5, 1, 2, 3, 5, 8, 20, 200, 600], 60],
    ['large', 200, [-8.2, 39.8], 900, [2, 5, 9, 14, 20, 24, 40, 300, 700], 100],
    ['massive', 800, [22, 40], 3600, [8, 20, 40, 60, 80, 90, 120, 400, 900], 135],
  ]) {
    await place('wildfire', size, at, { seed: 21, wind, look: { wind: 'steady' } });
    await strip(`fire-${n}`, at[0], at[1], km, ages);
    await clear();
  }
}
if (all || want.has('flood')) {
  for (const [n, size, at, km, ages] of [
    ['small', 3, [20.4, 45.3], 500, [0.3, 0.7, 1.2, 2, 5, 9, 13, 20, 30]],
    ['large', 12, [4.6, 52.0], 1300, [0.3, 0.7, 1.2, 2, 5, 9, 13, 20, 30]],
    ['massive', 40, [47, 47], 3000, [0.3, 0.7, 1.2, 2, 5, 9, 13, 20, 30]],
  ]) {
    await place('flood', size, at, { seed: 22 });
    await strip(`flood-${n}`, at[0], at[1], km, ages);
    await clear();
  }
}
if (all || want.has('lava')) {
  for (const [n, size, at, km, ages] of [
    ['etna', 4, [15.0, 37.75], 160, [0.5, 1.5, 3, 5, 7, 12, 20, 40]],
    ['large', 7, [-17.5, 64.9], 500, [1, 2, 4, 6, 10, 15, 25, 50]],
  ]) {
    await place('volcano', size, at, { seed: 23, look: LOOK === 'symbol' ? {} : {} });
    await strip(`lava-${n}`, at[0], at[1], km, ages);
    await clear();
  }
}
if (all || want.has('streak')) {
  // Fallout and thin smoke chosen with a strike on a coast town (Marseille); an accident's ground by the sea.
  await place('nuclear', 1000, [5.37, 43.3], { seed: 23, wind: 150, extras: { smoke: true, fallout: true }, look: { burst: 'ground' } });
  await strip('streak-strike', 5.6, 43.0, 420, [0.02, 0.1, 0.3, 0.6, 1, 2, 4, 10, 40, 120]);
  await clear();
}
if (want.has('many')) {
  // Hundreds at once, brushed across coasts (Iberia to the Black Sea, over the Mediterranean): where their signs and
  // their grounds lie, that none repeats, and how long a frame takes (days pass between frames, so each is worked out anew).
  const brush = (kind, least, most, count, path, widthKm, seed, spreadDays = 0) => a.run((m, s, { kind, least, most, count, path, widthKm, look, seed, spreadDays }) => { s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: kind, least, most, windDeg: 60, path, widthKm, count, spreadDays, t: s.t0, seed, look })); }, { kind, least, most, count, path, widthKm, look: lookOf(kind), seed, spreadDays });
  const time = async (name, lon, lat, km, d0, step) => { const ms = []; for (let i = 0; i < 6; i++) { await a.view(lon, lat, km, d0 + i * step, 0); ms.push((await a.frame()).ms.at(-1)); } console.log('time', tag, name, ms.join(' '), 'ms'); };
  for (const [kind, least, most, count, days] of [['drought', 150, 500, 300, 400], ['wildfire', 20, 120, 300, 9], ['flood', 2, 12, 300, 3]]) {
    await brush(kind, least, most, count, [[-6, 38], [8, 41], [20, 40], [34, 42]], 900, 77, kind === 'drought' ? 0 : 6);
    for (const [name, lon, lat, km] of [['far', 14, 41, 5200], ['country', 13, 41.5, 1300], ['close', 13.5, 41.2, 330]]) { await a.view(lon, lat, km, days, 7000); await a.shoot(`${tag}-many-${kind}-${name}`); await time(`${kind} ${name}`, lon, lat, km, days * 0.3, days * 0.1); }
    if (kind === 'drought') await strip('many-drought-grow', 14, 41, 5200, [20, 60, 120, 200, 300, 400]);
    await clear();
  }
}
if (want.has('same')) {
  // The same picture whenever asked: each spreading kind at a moment, then elsewhere in time, then back (compare the pairs).
  await place('drought', 1500, [15, 44], { seed: 41 }); await place('wildfire', 150, [-4, 40], { seed: 42, wind: 100, look: { wind: 'steady' } }); await place('flood', 10, [21, 46], { seed: 43 });
  for (const [j, days] of [120, 9, 4].entries()) { await a.view(8, 44, 3600, days, 5000); await a.shoot(`${tag}-same-${j}a`); await a.view(8, 44, 3600, 700, 2500); await a.view(8, 44, 3600, days, 3500); await a.shoot(`${tag}-same-${j}b`); }
  await clear();
}
if (want.has('globe')) {
  // On the globe (its "Map" look lays the map's picture over the sphere): the drought on the Mediterranean, far and close.
  await place('drought', 3000, [15, 38], { seed: 12 }); await place('wildfire', 200, [-8.2, 39.8], { seed: 21, wind: 100, look: { wind: 'steady' } });
  await a.globe(15, 40, 5200, 300, 12000); await a.shoot(`${tag}-globe-far`);
  await a.globe(13, 41.5, 900, 300, 12000); await a.shoot(`${tag}-globe-close`);
  await a.globe(-8, 39.8, 420, 12, 12000); await a.shoot(`${tag}-globe-fire`);
}
console.log([...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
