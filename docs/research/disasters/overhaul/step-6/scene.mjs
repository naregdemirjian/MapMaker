// Step 6, second half (D13010): the scene the globe's, the films' and the exports' checks share: one of every kind,
// a salvo of missiles and two conditions placed by themselves, round Europe; if asked, a brushed attack over Britain.
import { defaultLook } from '../lib.mjs';
export const KINDS = [['nuclear', 1000, [2.35, 48.86]], ['volcano', 5, [14.4, 40.8]], ['earthquake', 7.5, [23, 38.5]], ['meteor', 500, [10, 52.5]], ['flood', 8, [19, 47]], ['wildfire', 150, [-4, 40]], ['drought', 500, [31, 49]], ['accident', 5200, [28, 53.5]]];
/** A missile's flight: half an hour, as a share of a day. */
export const SPAN = 0.0208;
const lookOf = (kind, appearance) => ({ ...defaultLook(kind), zones: undefined, ground: 'nature', ways: 4, appearance });
/** Places the scene at the map's start, everything in its Symbol; `attack`: so many strikes brushed over Britain too. */
export const placeScene = (a, { attack = 0 } = {}) => a.run((m, s, { KINDS, looks, SPAN, attack }) => {
  const C = m.bench.commands, U = window.__disasterUi;
  for (const [kind, size, at] of KINDS) s.execute((w) => C.addDisaster(w, { spaceId: s.spaceId, disaster: kind, size, windDeg: 60, at, t: s.t0, seed: 7, look: looks[kind] }));
  const at = (days) => { const ms = s.t0.ms + Math.round(days * 86400000), d = Math.floor(ms / 86400000); return { day: s.t0.day + d, ms: ms - d * 86400000 }; };
  let seed = 4242; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const flights = Array.from({ length: 14 }, () => ({ from: [8 + 6 * rnd(), 31 + 3 * rnd()], to: [-8 + 6 * rnd(), 51 + 5 * rnd()], launch: at(0.2 * SPAN * rnd()), arrive: at(SPAN) }));
  s.execute((w) => C.missileSalvo(w, { spaceId: s.spaceId, name: 'Salvo', launch: at(0), arrive: at(SPAN), flights, color: '#ff5a3c', look: 'symbol' }));
  for (const [type, lon, lat, shown] of [['radiation', 37, 56, 'outline'], ['smoke', -2, 46, 'colours']]) {
    const layer = s.execute((w) => C.createFieldLayer(w, s.spaceId, type, type));
    const ids = s.execute((w) => C.addFieldSources(w, { layerId: layer, sources: [{ name: type === 'radiation' ? 'Closed zone' : 'Smoke', at: [lon, lat], source: { radiusKm: 220, seed: 31 } }], mode: { kind: 'change', t: s.t0 } }));
    s.execute((w) => U.setConditionLooks(w, ids, { shown, name: true }));
  }
  if (attack) s.execute((w) => C.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 800, windDeg: 70, path: [[-3.5, 51], [-1, 54.5]], widthKm: 260, count: attack, spreadDays: 0.04, t: s.t0, seed: 19, look: looks.nuclear }));
}, { KINDS, SPAN, attack, looks: Object.fromEntries(KINDS.map(([k]) => [k, lookOf(k, 'symbol')])) });
/** The seconds of every play held at one value (1e9: over), for a photograph. */
export const hold = (a, sec) => a.p.evaluate(async (sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notifyLive(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, sec);
/** Gives every disaster and missile a look: symbol, realistic, or rings (the strikes as rings, the others their signs). */
export const give = (a, look) => a.run((m, s, look) => {
  const things = window.__disasterLooks.things(s.world), U = window.__disasterUi;
  s.execute((w) => m.bench.commands.setDisasterLooks(w, things.map((t) => t.id), { appearance: look === 'rings' ? 'symbol' : look }));
  if (look === 'rings') s.execute((w) => m.bench.commands.setDisasterLooks(w, things.filter((t) => t.kind === 'nuclear').map((t) => t.id), { appearance: 'rings' }));
  s.execute((w) => U.setMissileLooks(w, U.missilesOn(w, s.spaceId).map((x) => x.id), { missile: look === 'realistic' ? 'realistic' : 'symbol' }));
}, look);
