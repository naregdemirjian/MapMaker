// A large project as a user's would grow to be, for trying the lists, the looks and the speed at that size (steps 5 and 6
// of PLAN.md): 200 countries, 500 cities, 100 people, 300 roads, seas and bases, 60 nuclear strikes, 150 events that move
// borders, 25 groups, 40 looks with names worn by most of it. Made through the commands the interface uses, the same
// every time, in half a minute.
//   node --disable-warning=ExperimentalWarning docs/research/looks/big-project.ts <projects folder> [name]
// PLAIN=1: without looks with names. ROOT=<folder>: with the sources of another copy (an earlier version, to compare).
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(process.env.ROOT ?? fileURLToPath(new URL('../../..', import.meta.url))), [, , folder, name = 'A world divided (large)'] = process.argv;
if (!folder) { console.log('Which projects folder?'); process.exit(1); }
const from = (p: string) => import(pathToFileURL(join(root, 'src', p)).href), has = (p: string) => from(p).catch(() => null);
const { ProjectRegistry } = await from('server/projects.ts'), cmd = await from('domain/commands.ts');
const { startProject, event, take, featureLayer, fixture, journey, seeded, D } = await from('examples/kit.ts');
const store = await has('domain/looks-store.ts'), partLooks = await has('domain/part-looks.ts'), changes = await has('domain/change-look-commands.ts'), strikes = await has('domain/strike-look-commands.ts');

const t0 = Date.now(), say = (s: string) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${s}`);
const dataDir = join(root, 'data'), reg = new ProjectRegistry(resolve(folder), dataDir), lot = seeded(20261222);
const pick = <T>(a: T[]): T => a[Math.floor(lot() * a.length)];
const { info, b } = startProject(reg, dataDir, name);
b.commit(cmd.setWorldBasemap(b.world, b.space, 'natural-earth'));
b.commit(cmd.updateLayer(b.world, b.layer, { name: 'Countries' }));
b.commit(cmd.setLayerClipToLand(b.world, b.layer, true));
b.commit(cmd.setLayerLook(b.world, b.layer, { fillOpacity: 0.6, borderWidth: 1.4 }));
b.commit(cmd.setWorldTerrain(b.world, b.space, { palette: 'atlas', colours: true, relief: true, overTerritories: false, seaFloor: true, strength: 1.2, detail: false, photo: false }));

// ---- 200 countries, the largest of today's
type Pt = [number, number];
const ring = (r: Pt[]) => { let a = 0, x = 0, y = 0; for (let i = 0; i < r.length; i++) { const [x0, y0] = r[i], [x1, y1] = r[(i + 1) % r.length], c = x0 * y1 - x1 * y0; a += c; x += (x0 + x1) * c; y += (y0 + y1) * c; } return { area: Math.abs(a / 2) * Math.cos(((y / (3 * a || 1)) * Math.PI) / 180), at: a ? [x / (3 * a), y / (3 * a)] as Pt : r[0] }; };
const largest = (polys: Pt[][][]) => polys.map((p) => ring(p[0])).sort((p, q) => q.area - p.area)[0];
const sized = b.countries.map((c: any) => ({ c, area: c.polygons.reduce((s: number, p: Pt[][]) => s + ring(p[0]).area, 0) })).sort((p: any, q: any) => q.area - p.area).slice(0, 200).map((x: any) => x.c);
const COLOURS = ['#b5534a', '#4f7ea8', '#7d9b4f', '#c9a227', '#8b6f9e', '#5aa6a0', '#c96a3a', '#90a4ae', '#a1887f', '#ba68c8', '#6c8ebf', '#cdb36a', '#c06c84', '#2f6f5f', '#8a8a52', '#ef7a85'];
b.commit(cmd.addCountries(b.world, b.engine, { spaceId: b.space, layerId: b.layer, mode: { kind: 'correct', t: { day: -1e12, ms: 0 } }, countries: sized.map((c: any, i: number) => ({ name: c.name, polygons: c.polygons, color: COLOURS[(c.colorGroup * 5 + (i % 3)) % COLOURS.length] })) }));
const countryId = new Map<string, string>(b.world.all('entity').filter((e: any) => e.type_id === 'polity').map((e: any) => [e.name, e.id]));
const at = new Map<string, Pt>(sized.map((c: any) => [c.name, largest(c.polygons).at]));
say(`${countryId.size} countries`);

// ---- 500 cities
const places = b.places.filter((p: any) => countryId.has(p.country)).sort((p: any, q: any) => (q.capital === 'national' ? 5e6 : 0) + q.population - ((p.capital === 'national' ? 5e6 : 0) + p.population)).slice(0, 500);
b.commit(cmd.addCities(b.world, { spaceId: b.space, places, mode: { kind: 'correct', t: { day: -1e12, ms: 0 } } }));
const cities = b.world.all('entity').filter((e: any) => e.type_id === 'settlement');
say(`${cities.length} cities`);

// ---- 100 people, a third of them travelling
const FIRST = ['Anna', 'Viktor', 'Leila', 'Tomas', 'Ingrid', 'Karim', 'Sofia', 'Dmitri', 'Amara', 'Henrik', 'Yuki', 'Rafael', 'Nadia', 'Oskar', 'Mei', 'Pavel', 'Zahra', 'Luis', 'Elsa', 'Farid'], LAST = ['Orlov', 'Haddad', 'Lindqvist', 'Moreau', 'Tanaka', 'Okafor', 'Reyes', 'Novak', 'Bauer', 'Silva', 'Kovac', 'Rahman', 'Petit', 'Sorensen', 'Vega', 'Costa', 'Ivanova', 'Marchetti', 'Diallo', 'Park'];
const people: string[] = [];
for (let i = 0; i < 100; i++) {
  const p = places[Math.floor(lot() * 300)], q = places[Math.floor(lot() * 300)], r = places[Math.floor(lot() * 300)], y = 1950 + Math.floor(lot() * 20);
  const legs: Array<[unknown, Pt]> = [[D(1946), [p.lon + lot() - 0.5, p.lat + lot() - 0.5]]];
  if (i % 3 === 0) legs.push([D(y, 3), [q.lon, q.lat]], [D(y + 6, 9), [r.lon, r.lat]]);
  people.push(journey(b, `${FIRST[i % 20]} ${LAST[(i * 7 + Math.floor(i / 20)) % 20]}`, legs));
}
say(`${people.length} people`);

// ---- 300 roads, front lines, seas, regions, bases, ports
const layers = {
  roads: featureLayer(b, 'Roads', 'line', { width: 2, color: '#7a5c2e' }), railways: featureLayer(b, 'Railways', 'line', { width: 1.6, color: '#3a3a3a', dash: 'dashed' }), fronts: featureLayer(b, 'Defence lines', 'line', { width: 3, color: '#a33a2e' }),
  seas: featureLayer(b, 'Seas and straits', 'area', { color: '#3f77ad', fillOpacity: 0.12, showName: true }), regions: featureLayer(b, 'Regions', 'area', { color: '#8a6d3b', fillOpacity: 0.15, dash: 'dashed' }), zones: featureLayer(b, 'Closed zones', 'area', { color: '#b03030', fillOpacity: 0.2 }),
  bases: featureLayer(b, 'Bases', 'point', { symbol: 'square', color: '#2f4f3a' }), ports: featureLayer(b, 'Ports', 'point', { symbol: 'circle', color: '#21527a' }),
};
const near = (p: any, n: number) => places.filter((q: any) => q !== p).map((q: any) => ({ q, d: Math.hypot((q.lon - p.lon) * Math.cos((p.lat * Math.PI) / 180), q.lat - p.lat) })).sort((x: any, y: any) => x.d - y.d).slice(0, n).map((x: any) => x.q);
const bend = (p: any, q: any): Pt[] => { const k = (lot() - 0.5) * 0.25; return [[p.lon, p.lat], [(p.lon + q.lon) / 2 + k * (q.lat - p.lat), (p.lat + q.lat) / 2 - k * (q.lon - p.lon)], [q.lon, q.lat]]; };
const blob = ([lon, lat]: Pt, deg: number): Pt[] => Array.from({ length: 14 }, (_, i) => { const a = (2 * Math.PI * i) / 14, r = deg * (0.75 + lot() * 0.5); return [lon + (r * Math.cos(a)) / Math.max(0.3, Math.cos((lat * Math.PI) / 180)), lat + r * Math.sin(a)] as Pt; });
let drawn = 0;
const lines = (layer: string, n: number, say2: (a: any, c: any) => string, step: number) => { for (let i = 0; i < n; i++) { const p = places[(i * step) % places.length], q = near(p, 6)[2 + (i % 3)]; fixture(b, layer, say2(p, q), [bend(p, q)]); drawn++; } };
lines(layers.roads, 60, (p, q) => `${p.name} to ${q.name} road`, 7); lines(layers.railways, 40, (p, q) => `${p.name} to ${q.name} railway`, 11); lines(layers.fronts, 20, (p) => `${p.country} line`, 23);
const SEAS: Array<[string, Pt, number]> = [['North Sea', [3, 56], 3], ['Baltic Sea', [19, 57.5], 2.2], ['Black Sea', [34.5, 43.3], 3], ['Caspian Sea', [50.8, 41.8], 2.6], ['Red Sea', [38.5, 20], 2.4], ['Arabian Sea', [63, 15], 6], ['Bay of Bengal', [88, 14], 5], ['South China Sea', [114, 13], 5], ['East China Sea', [125, 29], 3], ['Sea of Japan', [135, 40], 3.4], ['Bering Sea', [-178, 58], 4], ['Gulf of Alaska', [-145, 57], 4], ['Hudson Bay', [-86, 60], 4], ['Gulf of Mexico', [-90, 25], 4], ['Caribbean Sea', [-75, 15], 4], ['Labrador Sea', [-53, 57], 4], ['Norwegian Sea', [3, 68], 4], ['Barents Sea', [38, 74], 4], ['Kara Sea', [70, 76], 4], ['Tasman Sea', [160, -38], 5], ['Coral Sea', [155, -17], 5], ['Arafura Sea', [135, -9], 2.6], ['Java Sea', [112, -5], 2.2], ['Gulf of Guinea', [2, 1], 4], ['Mozambique Channel', [41, -19], 3], ['Drake Passage', [-65, -58], 4], ['Scotia Sea', [-45, -57], 4], ['Ionian Sea', [18.5, 37.5], 1.6], ['Tyrrhenian Sea', [12, 39.8], 1.6], ['Bay of Biscay', [-5, 45.5], 2.4]];
for (const [n, p, r] of SEAS) { fixture(b, layers.seas, n, [blob(p, r)]); drawn++; }
for (let i = 0; i < 40; i++) { const c = sized[i * 2]; fixture(b, layers.regions, `${c.name} ${['highlands', 'lowlands', 'heartland', 'frontier'][i % 4]}`, [blob(at.get(c.name)!, 1.4 + lot() * 2)]); drawn++; }
for (let i = 0; i < 20; i++) { const p = places[(i * 19 + 5) % 300]; fixture(b, layers.zones, `${p.name} zone`, [blob([p.lon + 1.5, p.lat + 1.2], 0.7 + lot())]); drawn++; }
for (let i = 0; i < 50; i++) { const p = places[(i * 9 + 3) % 480]; fixture(b, layers.bases, `Base ${i + 1}, ${p.name}`, [[[p.lon + lot() - 0.5, p.lat + lot() - 0.5]]]); drawn++; }
for (let i = 0; i < 40; i++) { const p = places[(i * 13 + 8) % 480]; fixture(b, layers.ports, `Port of ${p.name}`, [[[p.lon + 0.2, p.lat - 0.2]]]); drawn++; }
say(`${drawn} roads, seas, bases`);

// ---- 150 events that move borders, in twelve chapters
const CHAPTERS = ['The peace of 1946', 'The northern war', 'The southern war', 'The break with the League', 'The colonies leave', 'The eastern crisis', 'The two years\' war', 'The exchange', 'The long winter', 'The unions', 'The straits', 'The settlement'];
const byCountry = new Map<string, any[]>();
for (const r of b.regions) if (countryId.has(r.country)) (byCountry.get(r.country) ?? byCountry.set(r.country, []).get(r.country)!).push(r);
const can = sized.map((c: any) => c.name).filter((n: string) => (byCountry.get(n)?.length ?? 0) >= 6 && at.has(n));
let moved = 0;
for (let i = 0; i < 150; i++) {
  const loser = can[(i * 5) % can.length], [x, y] = at.get(loser)!;
  const regions = byCountry.get(loser)!, start = pick(regions), p0 = largest(start.polygons).at;
  const some = regions.map((r) => ({ r, d: Math.hypot(largest(r.polygons).at[0] - p0[0], largest(r.polygons).at[1] - p0[1]) })).sort((p, q) => p.d - q.d).slice(0, 1 + (i % 3)).map((o) => ({ name: o.r.name, polygons: o.r.polygons }));
  const winner = sized.map((c: any) => c.name).filter((n: string) => n !== loser).map((n: string) => ({ n, d: Math.hypot(at.get(n)![0] - p0[0], at.get(n)![1] - p0[1]) })).sort((p: any, q: any) => p.d - q.d)[i % 2].n;
  const year = 1947 + Math.floor((i * 40) / 150), month = 1 + (i % 12), k = i % 4;
  const ev = event(b, `${winner} ${['takes', 'is given', 'occupies', 'enters'][k]} ${start.name}`, D(year, month, 5), D(year + (k === 0 ? 1 : 0), k === 0 ? month : Math.min(12, month + 2), 20), { group: CHAPTERS[Math.floor((i * 12) / 150)], type: k === 1 ? 'treaty' : 'general' });
  try { take(b, ev, countryId.get(winner)!, null, some, null, k === 1 ? { style: 'dissolve' } : { style: 'border', easing: 'smooth' }); moved++; } catch { /* (nothing of it left to take) */ }
  if (i % 30 === 29) say(`${i + 1} events, ${moved} with borders`);
}

// ---- 60 strikes in the exchange
const strikeLook = [{ appearance: 'symbol' }, { appearance: 'realistic' }, { appearance: 'rings' }];
for (const [k, title] of ['The first day', 'The second day', 'The third day'].entries()) {
  const ev = event(b, title, D(1973, 10, 14 + k), D(1973, 10, 15 + k), { group: 'The exchange', type: 'general' });
  for (let i = 0; i < 20; i++) { const p = places[(k * 20 + i) * 5]; b.commit(cmd.addDisaster(b.world, { spaceId: b.space, disaster: 'nuclear', size: [150, 300, 1000, 5000][i % 4], at: [p.lon, p.lat], t: { day: D(1973, 10, 14 + k).day, ms: i * 3_600_000 }, eventId: ev, seed: k * 100 + i, look: strikeLook[i % 5 === 4 ? 2 : i % 5 === 3 ? 1 : 0] })); }
}
say('60 strikes');

// ---- 25 groups of countries, cities and people
const cont = (...n: string[]) => sized.filter((c: any) => n.includes(c.continent)).map((c: any) => countryId.get(c.name)!);
const groups: Array<[string, string[]]> = [];
const EUROPE = cont('Europe'), ASIA = cont('Asia'), AFRICA = cont('Africa'), AMERICAS = cont('North America', 'South America'), OCEANIA = cont('Oceania');
groups.push(['The Western Alliance', EUROPE.filter((_: string, i: number) => i % 2 === 0)], ['The Eastern Pact', EUROPE.filter((_: string, i: number) => i % 2 === 1)], ['The Asian League', ASIA.filter((_: string, i: number) => i % 3 === 0)], ['The Gulf states', ASIA.filter((_: string, i: number) => i % 3 === 1)], ['Neutral Asia', ASIA.filter((_: string, i: number) => i % 3 === 2)],
  ['North African union', AFRICA.slice(0, 18)], ['Southern African union', AFRICA.slice(18, 36)], ['Free states of Africa', AFRICA.slice(36)], ['The American compact', AMERICAS.slice(0, 20)], ['Caribbean states', AMERICAS.slice(20)], ['Pacific states', OCEANIA]);
const byPop = cities.map((c: any) => c.id);
['Capitals of the Alliance', 'Capitals of the Pact', 'Capitals of the League', 'Free cities', 'Occupied cities', 'Harbours', 'Industrial cities'].forEach((n, i) => groups.push([n, byPop.slice(i * 40, i * 40 + 40)]));
['Generals', 'Heads of state', 'Envoys', 'Spies', 'Scientists', 'Rebels', 'Reporters'].forEach((n, i) => groups.push([n, people.slice(i * 14, i * 14 + 14)]));
const groupIds = groups.map(([n, m]) => b.commit(cmd.createEntityGroup(b.world, n, m)));
say(`${groupIds.length} groups`);

// ---- 40 looks with names, worn
if (store && partLooks && !process.env.PLAIN) {
  const { makeLook, wearLook } = store, K = partLooks.PART_LOOKS, w = b.world;
  const border = (color: string | null, width: number, dash: string, more: object = {}) => ({ color, opacity: 1, width, dash, dashScale: 1, double: 0, casing: 0, casingColor: '#ffffff', ticks: 0, tickLength: 6, sketch: 0, soft: 0, glow: 0, glowColor: '#ffe9a6', march: 0, ...more });
  const glow = (color: string, blur = 10, spread = 4) => ({ fx: 'outer-glow:0', 'outer-glow:0.on': true, 'outer-glow:0.color': color, 'outer-glow:0.opacity': 0.9, 'outer-glow:0.blur': blur, 'outer-glow:0.spread': spread, 'outer-glow:0.strong': true });
  const give = (kind: string, n: string, parts: object, on: string, ids: string[]) => { const id = b.commit(makeLook(w, K[kind], n, { parts })); if (ids.length) b.commit(wearLook(w, id, ids.map((x) => ({ on, id: x })))); return id; };
  const G = (i: number) => groups[i][1];
  give('country', 'Alliance', { border: border('#1f4e8c', 2.4, 'solid'), name: { uppercase: true, letterSpacing: 0.1 } }, 'entity', G(0));
  give('country', 'Pact', { border: border('#8c1f1f', 2.4, 'solid'), effects: glow('#b03a2e', 8, 2) }, 'entity', G(1));
  give('country', 'League', { border: border('#3a6b35', 2, 'solid') }, 'entity', G(2));
  give('country', 'Neutral', { fill: { opacity: 0.35 }, border: border(null, 1.2, 'dotted') }, 'entity', G(4));
  give('country', 'Occupied', { fill: { opacity: 0.5 }, border: border('#7a1f1f', 2, 'dashed') }, 'entity', G(7));
  give('country', 'Union', { border: border('#c9a227', 3, 'solid', { double: 2 }) }, 'entity', G(5));
  give('country', 'Contested frontier', { border: border('#d06a2b', 4, 'dashed', { march: 20 }) }, 'entity', G(3).slice(0, 5));
  give('country', 'Colony', { fill: { opacity: 0.4 }, name: { italic: true } }, 'entity', G(9));
  give('country', 'Great power', { effects: glow('#ffd75e', 14, 6), name: { sizeScale: 1.3, uppercase: true } }, 'entity', G(8).slice(0, 3));
  give('country', 'Old map', { border: border('#5b4a2f', 1.6, 'solid', { sketch: 1 }), name: { font: 'Georgia', color: '#3b2c17', haloColor: '#f1e4c3' } }, 'entity', G(10));
  give('city', 'Capital', { dot: { dot: 'ring', dotScale: 1.8, alwaysShown: true } }, 'entity', G(11));
  give('city', 'Pact capital', { dot: { dot: 'square', dotScale: 1.6, alwaysShown: true } }, 'entity', G(12));
  give('city', 'Free city', { dot: { dot: 'ring', dotScale: 1.4 }, effects: glow('#7fd4ff', 6, 2) }, 'entity', G(14));
  give('city', 'Occupied city', { dot: { dot: 'square', dotScale: 1.2 }, colour: { color: '#c0392b' } }, 'entity', G(15));
  give('city', 'Harbour', { dot: { dot: 'dot', dotScale: 1.2 }, colour: { color: '#7fb8e6' } }, 'entity', G(16));
  give('city', 'Industry', { dot: { dot: 'dot', dotScale: 1 } }, 'entity', G(17));
  ['General', 'Head of state', 'Envoy', 'Spy', 'Scientist'].forEach((n, i) => give('person', n, { marker: { markerSize: [1.4, 1.8, 1, 0.8, 1][i] } }, 'entity', G(18 + i)));
  const of = (l: string) => w.all('feature').filter((f: any) => f.layer_id === l).map((f: any) => f.id) as string[];
  const [roads, rails, fronts, seas, regions, zones, bases, ports] = Object.values(layers).map(of);
  give('line', 'Main road', { line: { look: 'line', width: 3, dash: 'solid' } }, 'feature', roads.slice(0, 20)); give('line', 'Track', { line: { look: 'line', width: 1.2, dash: 'dotted' } }, 'feature', roads.slice(20, 40)); give('line', 'Supply road', { line: { look: 'line', width: 2.4, dash: 'dashed' }, ends: { arrow: 'end' } }, 'feature', roads.slice(40));
  give('line', 'Main railway', { line: { look: 'line', width: 2.6, dash: 'dashed' } }, 'feature', rails.slice(0, 15)); give('line', 'Front line', { line: { look: 'line', width: 4, dash: 'solid' }, ends: { teeth: 'left' } }, 'feature', fronts);
  give('area', 'Sea', { line: { width: 0, dash: 'solid' }, fill: { fillOpacity: 0.05 } }, 'feature', seas); give('area', 'Highland', { fill: { fillOpacity: 0.2, hatch: 'lines' } }, 'feature', regions.slice(0, 15)); give('area', 'Closed zone', { line: { width: 2, dash: 'dashed' }, fill: { fillOpacity: 0.25, hatch: 'lines' } }, 'feature', zones); give('area', 'Frontier region', { line: { width: 1.5, dash: 'dotted' } }, 'feature', regions.slice(15, 30));
  give('point', 'Air base', { symbol: { symbol: 'triangle', size: 1.4 } }, 'feature', bases.slice(0, 20)); give('point', 'Naval base', { symbol: { symbol: 'diamond', size: 1.4 } }, 'feature', bases.slice(20, 35)); give('point', 'Large port', { symbol: { symbol: 'circle', size: 1.8 } }, 'feature', ports.slice(0, 12));
  if (changes) { const evs = w.all('event').filter((e: any) => e.type_id !== 'treaty').map((e: any) => e.id) as string[];
    [['Fast advance', { look: 'clean', set: { seconds: 1 } }], ['Slow advance', { look: 'clean', set: { seconds: 6, front: { width: 4, color: '#e0b03a' } } }], ['Quiet change', { look: 'clean', set: { seconds: 2, front: { width: 0 } } }], ['Collapse', { look: 'clean', set: { seconds: 3, front: { width: 5, color: '#8c1f1f' } } }]].forEach(([n, v], i) => { const id = b.commit(makeLook(w, changes.CHANGE_LOOK, n as string, v)); b.commit(wearLook(w, id, evs.slice(i * 20, i * 20 + 20).map((x) => ({ on: 'event', id: x })))); }); }
  if (strikes) { const { STRIKE_LOOK } = strikes, th = (await from('domain/disaster-things.ts')).disasterThings(w), ids = [...th.keys()] as string[];
    [['First strike', { appearance: 'symbol', extras: {}, style: { glow: 1.4 } }], ['Second strike', { appearance: 'symbol', extras: {}, style: { sign: 'cross' } }], ['Close view', { appearance: 'realistic', extras: { smoke: true }, style: {} }]].forEach(([n, v], i) => { try { const id = b.commit(makeLook(w, STRIKE_LOOK, n as string, v)); b.commit(wearLook(w, id, ids.slice(i * 20, i * 20 + 20).map((x) => ({ on: 'disaster', id: x })))); } catch (e) { say(`no look of strikes: ${(e as Error).message}`); } }); }
  say(`${w.all('meta').filter((m: any) => m.key.startsWith('look:')).length} looks with names`);
}
reg.get(info.id).settleHistory?.();
const count = (t: string) => b.world.all(t).length;
say(`done: ${info.id} — ${count('entity')} countries, cities and people, ${count('feature')} drawn things, ${count('event')} events, ${count('entity_group')} groups`);
process.exit(0);
