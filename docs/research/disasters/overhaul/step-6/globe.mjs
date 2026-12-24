// Step 6, second half (D13010): one of every kind, a salvo and two placed conditions round Europe, in each look, on the
// flat map and on the globe at the same moments: while they play (seconds held), twelve days after, two hundred days
// after. The globe is not left between the pictures: it must follow every change by itself.
//   OUT_DIR=<folder> node globe.mjs <port> [looks: symbol,realistic,rings] [close]
//   Pictures: globe-<look>-<moment>-flat.png and -globe.png; with `close`: each kind near, on both.
import { open, defaultLook } from '../lib.mjs';
const [port, looksArg = 'symbol,realistic', close] = process.argv.slice(2);
const a = await open(port);
export const KINDS = [['nuclear', 1000, [2.35, 48.86]], ['volcano', 5, [14.4, 40.8]], ['earthquake', 7.5, [23, 38.5]], ['meteor', 500, [10, 52.5]], ['flood', 8, [19, 47]], ['wildfire', 150, [-4, 40]], ['drought', 500, [31, 49]], ['accident', 5200, [28, 53.5]]];
const SPAN = 0.0208, MOMENTS = [['play', 0.5 * SPAN, 4], ['d12', 12, 1e9], ['d200', 200, 1e9]];
const lookOf = (kind, appearance) => ({ ...defaultLook(kind), zones: undefined, ground: 'nature', ways: 4, appearance: appearance === 'rings' && kind !== 'nuclear' ? 'symbol' : appearance });
await a.run((m, s, { KINDS, looks, SPAN }) => {
  const C = m.bench.commands, U = window.__disasterUi;
  for (const [kind, size, at] of KINDS) s.execute((w) => C.addDisaster(w, { spaceId: s.spaceId, disaster: kind, size, windDeg: 60, at, t: s.t0, seed: 7, look: looks[kind] }));
  const at = (days) => { const ms = s.t0.ms + Math.round(days * 86400000), d = Math.floor(ms / 86400000); return { day: s.t0.day + d, ms: ms - d * 86400000 }; };
  let seed = 4242; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const flights = Array.from({ length: 14 }, () => ({ from: [8 + 6 * rnd(), 31 + 3 * rnd()], to: [-8 + 6 * rnd(), 51 + 5 * rnd()], launch: at(0.2 * SPAN * rnd()), arrive: at(SPAN) }));
  s.execute((w) => C.missileSalvo(w, { spaceId: s.spaceId, name: 'Salvo', launch: at(0), arrive: at(SPAN), flights, color: '#ff5a3c', look: looks.missile }));
  for (const [type, lon, lat, shown] of [['radiation', 37, 56, 'outline'], ['smoke', -2, 46, 'colours']]) {
    const layer = s.execute((w) => C.createFieldLayer(w, s.spaceId, type, type));
    const ids = s.execute((w) => C.addFieldSources(w, { layerId: layer, sources: [{ name: type === 'radiation' ? 'Closed zone' : 'Smoke', at: [lon, lat], source: { radiusKm: 220, seed: 31 } }], mode: { kind: 'change', t: s.t0 } }));
    s.execute((w) => U.setConditionLooks(w, ids, { shown, name: true }));
  }
}, { KINDS, SPAN, looks: { ...Object.fromEntries(KINDS.map(([k]) => [k, lookOf(k, 'symbol')])), missile: 'symbol' } });
const hold = (sec) => a.p.evaluate(async (sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notifyLive(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, sec);
const give = (look) => a.run((m, s, look) => {
  const things = window.__disasterLooks.things(s.world), U = window.__disasterUi;
  s.execute((w) => m.bench.commands.setDisasterLooks(w, things.map((t) => t.id), { appearance: look === 'rings' ? 'symbol' : look }));
  if (look === 'rings') s.execute((w) => m.bench.commands.setDisasterLooks(w, things.filter((t) => t.kind === 'nuclear').map((t) => t.id), { appearance: 'rings' }));
  if (U.setMissileLooks && U.missilesOn) s.execute((w) => U.setMissileLooks(w, U.missilesOn(w, s.spaceId).map((x) => x.id), { missile: look === 'realistic' ? 'realistic' : 'symbol' }));
}, look);
const looks = looksArg.split(',');
// The flat map first, each look and moment.
for (const look of looks) {
  await give(look);
  for (const [name, days, sec] of MOMENTS) { await hold(sec); await a.view(11, 46, 5200, days, 4500); await hold(sec); await a.shoot(`globe-${look}-${name}-flat`); }
}
// Then the globe, entered once: every look and moment after it is a change made while it is open.
await a.globe(11, 46, 4300, 0, 5000); await a.globe(11, 46, 4300, 0, 12000);
for (const look of looks) {
  await give(look);
  for (const [name, days, sec] of MOMENTS) { await hold(sec); await a.globe(11, 46, 4300, days, 14000); await a.shootArea(`globe-${look}-${name}-globe`); console.log(look, name, JSON.stringify(await a.run(() => ({ ...window.__disasterLooks.lastLooks })))); }
}
if (close) {
  // Each kind near, in its Symbol and from above, flat and on the globe (the outline's line, the sign, the play).
  for (const look of looks) {
    await give(look);
    for (const [kind, , at] of KINDS) {
      const [name, days, sec] = kind === 'drought' ? MOMENTS[2] : kind === 'flood' || kind === 'wildfire' ? ['d3', 3, 1e9] : MOMENTS[0];
      const km = kind === 'drought' ? 1500 : 700;
      await a.run((m, s) => s.chooseView('terrain')); await hold(sec); await a.view(at[0], at[1], km, days, 6000); await a.shoot(`close-${kind}-${look}-flat`);
      await a.globe(at[0], at[1], km * 0.82, days, 5000); await a.globe(at[0], at[1], km * 0.82, days, 15000); await a.shootArea(`close-${kind}-${look}-globe`);
    }
  }
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
