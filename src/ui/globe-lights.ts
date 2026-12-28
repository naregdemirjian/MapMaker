// The city lights of a planet of the user's own on the globe (Map Studio, D4032, D4033): what the project says of them (its
// cities at the date shown, the people painted, the places set: domain/city-lights.ts), brought together with the towns
// its land could have (terrain/settle.ts, worked out beside the page) and handed to the globe (globe3d/towns.ts). In the
// app's own bundle, as globe-planet.ts.
import { store } from './store.ts';
import type { Instant } from '../core-time/index.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { planetOf, simOf } from '../world-model/world-settings.ts';
import { entityStyle } from '../domain/commands.ts';
import { placeMetaOf } from '../domain/places.ts';
import { cityImportance, UNRATED_CITY } from '../render-engine/label-style.ts';
import { cleanLights, lightsOf, peopleOf, PeoplePicture, PEOPLE_H, PEOPLE_W, setLights, type CityLights, type LightStroke, type OwnPlace } from '../domain/city-lights.ts';
import { SETTLE_KM, TILES, type SettleLand, type Settled } from '../terrain/settle.ts';
import type { SettleAsk, SettleSaid } from '../terrain/settle-worker.ts';
import { riversReady, runsRivers } from '../terrain/river-cache.ts';
import { groundOf, type InventedNow, type InventedPictures } from './globe-planet.ts';
import type { TownLights } from '../globe3d/towns.ts';
import { hexLinear } from '../globe3d/settings.ts';
import type { GlobeView } from '../globe3d/view.ts';

// ---------------------------------------------------------------- what the project says
/** The cities of the user's own on a map at a date, each with how many people live there (by its importance on the map). */
export function citiesOn(spaceId: string, t: Instant = store.time): OwnPlace[] {
  const w = store.world, e = store.engine, out: OwnPlace[] = [];
  if (!w || !e) return out;
  for (const c of e.charactersAt(spaceId, t)) {
    const ent = w.get('entity', c.entity);
    if (ent?.type_id !== 'settlement') continue;
    const meta = placeMetaOf(ent.style), rated = entityStyle(ent).importance;
    out.push({ lon: c.lon, lat: c.lat, people: typeof rated !== 'number' && meta ? Math.max(500, meta.population) : peopleOf(cityImportance(meta, rated) ?? UNRATED_CITY) });
  }
  return out;
}

/** Where a map's planet has its lights, each place with its weight (by how many live there): its cities, the places set, the middles of what was painted. */
export function litPlaces(space: MapSpaceRow): Array<{ lon: number; lat: number; weight: number }> {
  const l = lightsOf(space), own = [...(l.cities ? citiesOn(space.id) : []), ...l.places.map(([lon, lat, people]) => ({ lon, lat, people }))];
  return [...own.map((c) => ({ lon: c.lon, lat: c.lat, weight: c.people })), ...l.people.filter((s) => s.v > 0.1).map((s) => { const k = 2 * Math.floor(s.p.length / 4); return { lon: s.p[k], lat: s.p[k + 1], weight: 1600 * s.v * s.v * Math.min(s.r, 600) ** 2 * 0.3 }; })];
}

// ---------------------------------------------------------------- a change on its way (D4034)
/** (A slider or a colour in the hand: seen at once, kept as one step of Undo when it is let go, as the globe's look is, globe-looks.ts.) */
let trying: { project: string | null; map: string; change: Partial<CityLights>; label: string } | null = null, timer = 0, heard = false, seen: () => void = () => {};
/** Who draws the lights anew while something of them is being changed. */
export const lightsSeenBy = (f: () => void): void => { seen = f; };
/** A map's lights as they are being changed, where they are. */
export const lightsAsTried = (space: MapSpaceRow): CityLights => (trying?.map === space.id ? cleanLights({ ...lightsOf(space), ...trying.change }) : lightsOf(space));
export function tryLights(map: string, change: Partial<CityLights>, label: string): void {
  if (trying && (trying.map !== map || trying.label !== label)) keepLights();
  trying = { project: store.projectId, map, change: { ...trying?.change, ...change }, label };
  window.clearTimeout(timer);
  timer = window.setTimeout(keepLights, 1500);
  if (!heard) { heard = true; window.addEventListener('change', keepLights); }
  store.notify(); seen();
}
export function keepLights(): void {
  const t = trying;
  window.clearTimeout(timer); window.removeEventListener('change', keepLights); heard = false; trying = null;
  if (t && t.project === store.projectId && store.world?.get('map_space', t.map)) store.execute((w) => setLights(w, t.map, t.change, t.label));
}

// ---------------------------------------------------------------- the land
/** What is known of a planet's land for its lights, by the key of its pictures on the globe: where water stands, and its towns once asked for. */
interface Land { key: string; km: number; wet: Uint8Array; land: SettleLand | null; settled: Promise<Settled | null> | null; there: Settled | null }
const lands: Land[] = [];
const LANDS_KEPT = 2;

/** How fit the ground is to live on, by its colour as the globe has it (255 as good as any): ice and snow not at all, bare bright sand less. */
function fitOf(r: number, g: number, b: number): number {
  const most = Math.max(r, g, b), least = Math.min(r, g, b), light = 0.3 * r + 0.59 * g + 0.11 * b;
  if (light > 175 && most - least < 0.16 * most) return Math.max(0, 255 - (light - 175) * 8);
  const sand = r > 1.25 * b && r > g ? Math.max(0, Math.min(1, (light - 95) / 80)) : 0;
  return Math.round(255 * (1 - 0.55 * sand));
}
/** A planet's land from its pictures, a few rows at a time. */
async function landFrom(p: InventedPictures): Promise<Land> {
  const { width: w, height: h } = p.colour, c = p.colour.data, q = p.water.data, water = new Uint8Array(w * h), fit = new Uint8Array(w * h), wet = new Uint8Array(PEOPLE_W * PEOPLE_H);
  let t = performance.now();
  for (let y = 0; y < h; y++) {
    for (let k = y * w; k < (y + 1) * w; k++) { water[k] = q[4 * k]; fit[k] = fitOf(c[4 * k], c[4 * k + 1], c[4 * k + 2]); }
    if (performance.now() - t > 8) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); }
  }
  for (let y = 0; y < PEOPLE_H; y++) for (let x = 0; x < PEOPLE_W; x++) wet[y * PEOPLE_W + x] = water[Math.floor(((y + 0.5) / PEOPLE_H) * h) * w + Math.floor(((x + 0.5) / PEOPLE_W) * w)];
  return { key: p.key, km: p.spec.R, wet, there: null, settled: null, land: { radiusKm: p.spec.R, width: p.heights.width, height: p.heights.height, km: p.heights.km.slice(), coverW: w, coverH: h, water, fit } };
}
/** ...of the map now: from the pictures just made for the globe, else made for it. */
async function landOf(now: InventedNow & { ready: true }, made: InventedPictures | null): Promise<Land> {
  const have = lands.find((l) => l.key === now.key);
  if (have) return have;
  const l = await landFrom(made?.key === now.key ? made : await now.make());
  const again = lands.find((x) => x.key === now.key);
  if (again) return again;
  lands.push(l);
  while (lands.length > LANDS_KEPT) lands.shift();
  return l;
}
/** Whether water stands at a place. */
const onWater = (l: Land, lon: number, lat: number): boolean => l.wet[Math.max(0, Math.min(PEOPLE_H - 1, Math.floor(((90 - lat) / 180) * PEOPLE_H))) * PEOPLE_W + (Math.floor(((lon + 540) % 360) / 360 * PEOPLE_W) % PEOPLE_W)] >= 128;

let worker: Worker | null = null, asked = 0;
const answers = new Map<number, (m: SettleSaid | null) => void>();
type Ask = SettleAsk extends infer A ? (A extends SettleAsk ? Omit<A, 'id'> : never) : never;
function ask(m: Ask, give: Transferable[] = []): Promise<SettleSaid | null> {
  try {
    if (!worker) {
      worker = new Worker(new URL('settle-worker.js', document.baseURI), { type: 'module' });
      worker.onmessage = (e: MessageEvent<SettleSaid>) => { const f = answers.get(e.data.id); answers.delete(e.data.id); f?.(e.data); };
      worker.onerror = (e) => { console.error(e.message); for (const [id, f] of [...answers]) { answers.delete(id); f(null); } worker = null; };
    }
  } catch { return Promise.resolve(null); }
  const id = ++asked, w = worker;
  return new Promise((done) => { answers.set(id, done); w.postMessage({ id, ...m }, give); });
}
/** The towns the land could have: worked out once, when first wanted (null: not to be had). */
function settledOf(l: Land, space: MapSpaceRow): Promise<Settled | null> | null {
  if (l.settled) return l.settled;
  // (Its rivers first: people live by them. Where they follow the rain, and that is still being reckoned, they are waited for: the store tells when it is there.)
  const ground = groundOf(space), def = simOf(space), follows = def?.engine === 2;
  const rain = ground && def && follows ? store.simRunoffAt(def, Number(/:paleo:(\d+(?:\.\d+)?)/.exec(ground.key)?.[1] ?? 0)) : null;
  if (!ground || (follows && !rain)) return null;
  const land = l.land!, drawn = ground.rivers.map((r) => r.course);
  l.land = null;
  return (l.settled = (runsRivers(planetOf(space)) ? riversReady(ground.grid, ground.key, rain).catch(() => null) : Promise.resolve(null)).then((rivers) =>
    // (The rivers the user drew among them, as great ones.)
    ask({ key: l.key, land: { ...land, rivers: rivers || drawn.length ? { lines: [...drawn, ...(rivers?.lines.coordinates ?? [])], ranks: [...drawn.map(() => 1), ...(rivers?.ranks ?? [])] } : null } }, [land.km.buffer, land.water.buffer, land.fit!.buffer] as ArrayBuffer[])).then((m) => (l.there = m?.settled ?? null)));
}

// ---------------------------------------------------------------- the people, and the hand-over
/** The people's picture of a map, and what of the project it holds by now. */
interface Peopled { map: string; km: number; picture: PeoplePicture; strokes: string[]; round: string; ways: { key: string; lines: number[][] } }
const peopled: Peopled[] = [];
const strokeKey = (s: CityLights['people'][number]) => `${s.r}|${s.v}|${s.p.length}|${s.p[0]}|${s.p[1]}|${s.p[s.p.length - 2]}|${s.p[s.p.length - 1]}`;
function peopleOn(map: string, km: number, l: CityLights): Peopled {
  let p = peopled.find((x) => x.map === map && x.km === km);
  if (!p) { peopled.push((p = { map, km, picture: new PeoplePicture(km), strokes: [], round: '', ways: { key: '', lines: [] } })); while (peopled.length > LANDS_KEPT) peopled.shift(); }
  // (Strokes added since are laid over those before; where one was taken back, all are laid anew.)
  const keys = l.people.map(strokeKey), same = p.strokes.every((k, i) => keys[i] === k);
  if (!same) { p.picture.clear(); p.strokes = []; }
  if (keys.length > p.strokes.length) p.picture.replay(l.people.slice(p.strokes.length));
  p.strokes = keys;
  return p;
}

/** What each planet's lights on the card were last told. */
const told = new WeakMap<TownLights, { own: string; people: string; towns: Settled | null }>();
/** What the card holds of the people, in a word. */
const heldKey = (p: Peopled): string => `${p.strokes.length}|${p.strokes[p.strokes.length - 1] ?? ''}|${p.round}`;
type Tell = (f: (t: TownLights) => void) => void;
let job = 0;

/**
 * The lights of a planet on the globe brought up to date with the project: cheap where nothing changed. `has`: whether that planet
 * is still there; `tell`: the way to its lights on the card; `made`: its pictures, where they were just made; `open`: its lights are being
 * set, so that its towns are wanted before anyone lives there; `waits`: told whether they are still being worked out.
 */
export async function refreshLights(o: { map: string; now: InventedNow & { ready: true }; made?: InventedPictures | null; has: () => boolean; tell: Tell; open?: boolean; waits?: (on: boolean) => void }): Promise<void> {
  const space = store.world?.get('map_space', o.map), mine = ++job, on = () => mine === job && o.has();
  if (!space) return;
  // (A stroke is being made: its end brings all of it up to date.)
  if (stroke) return;
  const l = lightsAsTried(space), cities = l.cities ? citiesOn(o.map) : [], lit = cities.length || l.places.length || l.people.length, colour = l.colour;
  if (!lit && !o.open) { if (o.has()) o.tell((t) => { if (told.has(t)) { t.setOwn(null); t.settled = false; t.land = 0; told.delete(t); } }); return; }
  const land = await landOf(o.now, o.made ?? null);
  if (!on()) return;
  const own = [...cities, ...l.places.map(([lon, lat, people]) => ({ lon, lat, people }))], ownKey = JSON.stringify([own, colour]), p = peopleOn(o.map, land.km, l);
  const lay = () => {
    const roundKey = JSON.stringify([cities, l.around, p.ways.key]);
    if (p.round !== roundKey) { p.picture.setRound(cities, l.around, p.ways.lines); p.round = roundKey; }
    o.tell((t) => {
      const was = told.get(t) ?? { own: '', people: '', towns: null }, peopleKey = heldKey(p);
      if (was.own !== ownKey) {
        const at = new Float32Array(3 * own.length), people = new Float32Array(own.length), afloat = new Uint8Array(own.length);
        own.forEach((c, k) => { const a = (c.lat * Math.PI) / 180, b = (c.lon * Math.PI) / 180; at.set([Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)], 3 * k); people[k] = c.people; afloat[k] = onWater(land, c.lon, c.lat) ? 1 : 0; });
        t.setOwn({ n: own.length, at, people, afloat });
      }
      if (was.people !== peopleKey) t.setPeople(PEOPLE_W, PEOPLE_H, p.picture.bytes, null, p.picture.painted || p.picture.round);
      if (land.there && was.towns !== land.there) t.setTowns(land.there, { tiles: TILES, km: SETTLE_KM });
      t.tint = hexLinear(colour); t.heart = t.tint.map((v) => v + (1 - v) * 0.62) as [number, number, number];
      t.land = lit ? l.land : 0;
      told.set(t, { own: ownKey, people: peopleKey, towns: land.there ?? was.towns });
    });
  };
  lay();
  if (!(p.picture.painted || p.picture.round || o.open)) return;
  if (!land.there) o.waits?.(true);
  const there = land.there ?? await settledOf(land, space);
  // (Not to be had yet: its rivers follow the rain, still being reckoned; the store tells when it is there.)
  if (!on()) return;
  if (!there) { if (land.settled) o.waits?.(false); return; }
  o.waits?.(false);
  // The ways between the user's own cities, along the land's roads.
  const wayKey = l.around > 0 && cities.length > 1 ? `${land.key}|${JSON.stringify(cities.map((c) => [c.lon, c.lat]))}` : '';
  if (p.ways.key !== wayKey) {
    let lines: number[][] = [];
    if (wayKey) {
      const places = new Float32Array(3 * cities.length);
      cities.forEach((c, k) => { const a = (c.lat * Math.PI) / 180, b = (c.lon * Math.PI) / 180; places.set([Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)], 3 * k); });
      lines = (await ask({ key: land.key, places }))?.ways ?? [];
      if (!on()) return;
    }
    p.ways = { key: wayKey, lines };
  }
  lay();
}
// ---------------------------------------------------------------- the brush, as it paints (D4034)
/** The stroke being made on a planet, and the way to its lights on the card. */
let stroke: { p: Peopled; tell: Tell } | null = null;
/** A stroke begun on a map's planet, its radius (km) and how many people it says as they are kept (false: its people are not laid yet). */
export function strokeBegins(map: string, tell: Tell, r: number, v: number): boolean {
  const p = peopled.find((x) => x.map === map);
  if (!p) return false;
  p.picture.begin(Math.round(r), Math.round(v * 100) / 100);
  stroke = { p, tell };
  return true;
}
/** ...carried on: every town follows at once. */
export function strokeGoes(lon: number, lat: number): void {
  if (!stroke) return;
  const { p, tell } = stroke, rows = p.picture.to(Math.round(lon * 100) / 100, Math.round(lat * 100) / 100);
  if (rows) tell((t) => t.setPeople(PEOPLE_W, PEOPLE_H, p.picture.bytes, rows, p.picture.painted || p.picture.round));
}
/** ...and ended: `keep` writes it into the project (not called where it touched nothing). */
export function strokeEnds(keep: (s: LightStroke) => void): void {
  if (!stroke) return;
  const { p, tell } = stroke, s = p.picture.end();
  stroke = null;
  if (!s) return;
  try { keep(s); } finally {
    // (It lies on the picture already; where the project did not take it, all is laid anew.)
    const keys = lightsOf(store.world?.get('map_space', p.map)).people.map(strokeKey), took = keys.length === p.strokes.length + 1 && keys[keys.length - 1] === strokeKey(s);
    p.strokes = took ? keys : ['?'];
    if (took) tell((t) => { const was = told.get(t); if (was) told.set(t, { ...was, people: heldKey(p) }); });
  }
}

/** The lights of the planet the camera is at, by the view that shows it. */
export const lightsBy = (v: GlobeView, body: number | null): Tell => (f) => { if (body === null) v.townLights(f); else v.of(body, () => v.townLights(f)); };
