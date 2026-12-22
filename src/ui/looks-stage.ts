// The Looks page's stage, beyond stage.ts (D533): what is designed framed whatever its kind (a country, a group, a
// layer, a city or a person, an area, a line or a point, an event), at a date it is there when it is not there at the
// date viewed; the framing kept inside the map; the things designed last; a look copied and pasted; an effect shown
// on the map before it is given. Pure but for the store it reads and the camera it sets.
import { strikeOf } from '../domain/strike-look-commands.ts';
import { nuclearRings } from '../domain/disasters.ts';
import { disasterThings, type DisasterThing } from '../domain/disaster-things.ts';
import { strikesOfThing } from '../render-engine/disaster-draw.ts';
import { store } from './store.ts';
import { makeView, type Camera } from '../render-engine/camera.ts';
import { territoryPolygons } from '../domain/data-export.ts';
import { parcelGeometry } from '../render-engine/parcel-geometry.ts';
import { add, fromStore, compare, toApproxYear, type Instant } from '../core-time/index.ts';
import { eventsBox } from './event-places.ts';
import { FILL, type Framing } from './stage.ts';
import * as cmd from '../domain/commands.ts';
import { countryLookOf, type Effect, type EffectWearer } from '../render-engine/country-look.ts';
import { bearerOf, setWorn, wornBy, wornFrom, wornable, type Bearer } from '../domain/thing-looks.ts';
import { parseJSON, type Engine } from '../temporal-engine/engine.ts';
import { pressUnder, type Under } from './look-press.ts';
import { givenEffect, withEffect, type EffectItem } from '../render-engine/effects-catalogue.ts';
import { shotWorld, type Restyle, type RestyleRow } from '../presentation/shot-looks.ts';
import type { World } from '../world-model/world.ts';
import type { MenuItem } from './store.ts';
import { manyChosen } from './look-edit.ts';
import { kindsOf, manyWords, tableOf } from './look-carry.ts';
import { deleteThingsAsked } from './components/ContextMenu.tsx';
import { heldWithin } from '../domain/groups.ts';
import { groupThings, groupingItems } from './group-things.ts';
import { thingName, type GroupThing } from '../domain/group-commands.ts';

type Sel = typeof store.selection;
const political = (t?: string) => t === 'polity' || t === 'faction';

/** The points of the land some hold together, worked out once for all of them. */
function landPoints(w: World, engine: Engine, spaceId: string, layerId: string, t: Instant, keep: (owner: string) => boolean): Array<[number, number]> | null {
  const arr = w.arrangements.get(spaceId), faces: number[] = [], out: Array<[number, number]> = [];
  if (!arr) return null;
  for (const [f, st] of engine.partitionState(spaceId, layerId, t)) if (st.value && keep(st.value)) faces.push(f);
  if (!faces.length) return null;
  const rings = parcelGeometry(arr).dissolve(faces);
  if (rings) for (const ring of rings) for (const p of ring.parts) { const c = p.cycle; for (let i = p.from; i < p.to; i++) out.push([c.lon[i] + p.turn, c.lat[i]]); if (p.toFirst) out.push([c.lon[0] + p.turn + 360 * c.wind, c.lat[0]]); }
  else for (const f of faces) for (const ring of arr.faceRingsLonLat(f)) for (const q of ring) out.push([q[0], q[1]]);
  return out.length ? out : null;
}
/** (D7009) The points of several things: countries' land, cities and people, areas, lines and points. */
function pointsOfThings(entities: readonly string[], features: readonly string[], t: Instant): Array<[number, number]> | null {
  const s = store, w = s.world!, engine = s.engine!, ids = new Set(entities), pts = (ids.size && s.layerId && landPoints(w, engine, s.spaceId, s.layerId, t, (o) => ids.has(o))) || [];
  if (ids.size) for (const c of engine.charactersAt(s.spaceId, t)) if (ids.has(c.entity)) pts.push([c.lon, c.lat]);
  for (const id of features) for (const q of pointsAt({ kind: 'feature', id }, t) ?? []) pts.push(q);
  return pts.length ? pts : null;
}

/** The points of what is chosen on the map at a date (longitude, latitude), or null where it is not there then. */
export function pointsAt(sel: Sel, t: Instant): Array<[number, number]> | null {
  const s = store, w = s.world, engine = s.engine;
  if (!w || !engine || !sel) return null;
  const polysOf = (layerId: string, keep: (owner: string) => boolean) => landPoints(w, engine, s.spaceId, layerId, t, keep);
  if (sel.kind === 'entity') {
    const e = w.get('entity', sel.id);
    if (!e) return null;
    if (political(e.type_id)) return s.layerId ? polysOf(s.layerId, (o) => o === e.id) : null;
    const at = engine.charactersAt(s.spaceId, t).find((c) => c.entity === e.id);
    return at ? [[at.lon, at.lat]] : null;
  }
  if (sel.kind === 'group') {
    // (D7009: everything in it: its countries' land, its cities and people, its areas, lines and points.)
    const h = heldWithin(w, sel.id);
    return pointsOfThings(h.entities, h.features, t);
  }
  if (sel.kind === 'layer') {
    const l = w.get('layer', sel.id);
    if (!l || l.space_id !== s.spaceId) return null;
    if (l.kind === 'partition') return polysOf(l.id, () => true);
    const pts: Array<[number, number]> = [];
    for (const f of engine.featuresAt(l.id, t)) for (const part of f.parts) for (let i = 0; i + 1 < part.length; i += 2) pts.push([part[i], part[i + 1]]);
    return pts.length ? pts : null;
  }
  if (sel.kind === 'feature') {
    const f = w.get('feature', sel.id);
    if (!f) return null;
    const at = engine.featuresAt(f.layer_id, t).find((x) => x.feature === f.id);
    if (!at) return null;
    const pts: Array<[number, number]> = [];
    for (const part of at.parts) for (let i = 0; i + 1 < part.length; i += 2) pts.push([part[i], part[i + 1]]);
    return pts.length ? pts : null;
  }
  return null;
}

/** The dates at which something chosen may be on the map: the changes that concern it, nearest the date viewed first. */
function candidateDates(sel: Sel, now: Instant): Instant[] {
  const w = store.world, engine = store.engine;
  if (!w || !engine || !sel) return [];
  const ids = sel.kind === 'group' ? new Set([...heldWithin(w, sel.id).entities, ...heldWithin(w, sel.id).features]) : sel.kind === 'entity' ? new Set([sel.id]) : null;
  const out: Instant[] = [];
  for (const f of w.all('effect')) {
    if (f.at_day === null || (f.space_id && f.space_id !== store.spaceId)) continue;
    if (sel.kind === 'feature' && !(f.kind === 'shape' && f.intent.includes(`"${sel.id}"`))) continue;
    if (sel.kind === 'layer' && f.layer_id !== sel.id) continue;
    if (ids && !(f.intent.includes('"') && [...ids].some((id) => f.intent.includes(`"${id}"`)) || (f.kind === 'assign' || f.kind === 'annex') && engine.assignmentsOf(f.id).some((a) => a.value !== null && ids.has(a.value)))) continue;
    const t = fromStore(f.at_day, f.at_ms ?? 0);
    out.push(t, add(t, 1));
  }
  const y = toApproxYear(now);
  return out.sort((a, b) => Math.abs(toApproxYear(a) - y) - Math.abs(toApproxYear(b) - y)).slice(0, 240);
}

/**
 * (looks-2) Where what is chosen is on the map: at the date viewed, else at the nearest date it is (the date viewed
 * moved there, and said). An event: its own date (kept when the date viewed is within it), and the places it changes.
 */
function placeOf(sel: Sel): Array<[number, number]> | { box: ReturnType<typeof eventsBox> } | null {
  const s = store, w = s.world, engine = s.engine;
  if (!w || !engine || !sel) return null;
  if (sel.kind === 'event') {
    const ev = w.get('event', sel.id);
    if (!ev) return null;
    const start = fromStore(ev.start_day, ev.start_ms), end = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : start;
    if (compare(s.time, start) < 0 || compare(s.time, end) > 0) s.setTime(end);
    const box = eventsBox(w, engine, [ev.id], s.spaceId);
    return box ? { box } : null;
  }
  // (D7007) A nuclear strike or another disaster: as far round it as it reaches, on the day it strikes if the date viewed is before.
  if (sel.kind === 'disaster') {
    const th = disasterThings(w).get(sel.id);
    if (!th?.t || th.spaceId !== s.spaceId || th.look?.flat) return null;
    if (compare(s.time, th.t) < 0) s.setTime(th.t);
    return strikePoints(th);
  }
  // (D7005) Several chosen: all of them that are there.
  const many = manyChosen()?.ids, here = many && 'id' in sel ? pointsOfThings(many.filter((id) => tableOf(w, id) === 'entity'), many.filter((id) => tableOf(w, id) === 'feature'), s.time) : pointsAt(sel, s.time);
  if (here?.length) return here;
  for (const t of candidateDates(sel, s.time)) {
    const pts = pointsAt(sel, t);
    if (pts) {
      s.setTime(t);
      s.toast('Not on the map at the date viewed: the date is moved to one where it is.');
      return pts;
    }
  }
  return null;
}

/**
 * (looks-4) A camera kept inside the map: on a flat projection of the whole Earth no dark band beyond a pole shows
 * (the view slid toward the equator, or closed in a little where the map is lower than the view).
 */
export function withinMap(cam: Camera, width: number, height: number): Camera {
  if (cam.projection === 'globe' || cam.projection === 'flat' || cam.projection === 'starPlane' || cam.target) return cam;
  let c = cam;
  for (let i = 0; i < 3; i++) {
    const v = makeView(c, width, height);
    const top = v.projection([c.lon, 89.999]), bottom = v.projection([c.lon, -89.999]);
    if (!top || !bottom || !Number.isFinite(top[1]) || !Number.isFinite(bottom[1])) return c;
    const mapH = bottom[1] - top[1];
    if (mapH <= 0) return c;
    if (mapH < height) { c = { ...c, zoom: c.zoom + Math.log2(height / mapH) + 0.01 }; continue; }
    const perPx = 180 / mapH;
    if (top[1] > 0) c = { ...c, lat: c.lat - top[1] * perPx };
    else if (bottom[1] < height) c = { ...c, lat: c.lat + (height - bottom[1]) * perPx };
    else return c;
  }
  return c;
}

/** A camera on some points taking `FILL[which]` of the view (each step of zoom doubles the scale). */
function cameraOnPoints(pts: Array<[number, number]>, which: Framing, width: number, height: number): Camera {
  const s = store;
  let w0 = Infinity, e0 = -Infinity, s0 = Infinity, n0 = -Infinity;
  // (Across 180°, the narrower way round.)
  const lons = pts.map(([x]) => x), shifted = lons.map((x) => (x < 0 ? x + 360 : x));
  const span = (a: number[]) => { let lo = Infinity, hi = -Infinity; for (const x of a) { if (x < lo) lo = x; if (x > hi) hi = x; } return hi - lo; };
  const use = span(shifted) < span(lons) - 1 ? shifted : lons;
  for (let i = 0; i < pts.length; i++) { w0 = Math.min(w0, use[i]); e0 = Math.max(e0, use[i]); s0 = Math.min(s0, pts[i][1]); n0 = Math.max(n0, pts[i][1]); }
  let lon = (w0 + e0) / 2;
  if (lon > 180) lon -= 360;
  const lat = (s0 + n0) / 2;
  const v = makeView({ ...s.camera, lon, lat, zoom: 0, meridian: undefined }, width, height);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const step = Math.max(1, Math.floor(pts.length / 4000));
  for (let i = 0; i < pts.length; i += step) {
    const xy = v.projection(pts[i]);
    if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) continue;
    x0 = Math.min(x0, xy[0]); x1 = Math.max(x1, xy[0]); y0 = Math.min(y0, xy[1]); y1 = Math.max(y1, xy[1]);
  }
  // (A single point, a city or a person: framed with some land round it, about 12 degrees across at Middle.)
  const ext = Math.max((x1 - x0) / width, (y1 - y0) / height, (12 / 360) * 0.96);
  const zoom = Number.isFinite(ext) && ext > 0 ? Math.max(-1, Math.min(22, Math.log2(FILL[which] / ext))) : s.camera.zoom;
  return { ...s.camera, lon, lat, zoom, meridian: undefined };
}

/** The size of the map on the page. */
function mapPixels(): [number, number] {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="map-canvas"]');
  return [canvas?.clientWidth || store.mapSize[0] || 1200, canvas?.clientHeight || store.mapSize[1] || 800];
}

/** What is designed framed in the map (D249; looks-2, -4, -29): whether it could be. `quiet`: no word when not. */
export function frameThing(which: Framing, quiet = false): boolean {
  const s = store;
  if (!s.world || !s.engine || !s.selection) return false;
  const [width, height] = mapPixels();
  const place = placeOf(s.selection);
  if (!place) { if (!quiet) s.toast('It is not drawn on this map at any date.'); return false; }
  let pts: Array<[number, number]>;
  if (Array.isArray(place)) pts = place;
  else { const b = place.box!; pts = [[b.west, b.south], [b.east, b.north]]; }
  s.jumpCamera(withinMap(cameraOnPoints(pts, which, width, height), width, height));
  return true;
}

/** (D7007) What a strike reaches, as points of the map to frame. */
function strikePoints(th: DisasterThing): Array<[number, number]> {
  const st = strikesOfThing(th), out: Array<[number, number]> = [], symbol = !th.look?.appearance || th.look.appearance === 'symbol';
  for (let j = 0; j < st.n; j += Math.max(1, Math.ceil(st.n / 200))) {
    const km = symbol ? 400 : 1.6 * nuclearRings(st.kt[j], th.look?.burst ?? 'air').reduce((a, r) => Math.max(a, r.km), 1), dy = km / 111.2, dx = dy / Math.max(0.1, Math.cos((st.lat[j] * Math.PI) / 180));
    out.push([st.lon[j] - dx, st.lat[j] - dy], [st.lon[j] + dx, st.lat[j] + dy]);
  }
  return out;
}
/** A strike brought into view. */
export function frameStrike(id: string): void {
  const th = store.world && strikeOf(store.world, id), [width, height] = mapPixels();
  if (th) store.jumpCamera(withinMap(cameraOnPoints(strikePoints(th), 'middle', width, height), width, height));
}

/** (looks-3) The page opened on the project's own land at the date viewed, not on the whole world small. */
export function frameProject(): boolean {
  const s = store, w = s.world, engine = s.engine;
  if (!w || !engine || !s.layerId || w.get('layer', s.layerId)?.kind !== 'partition') return false;
  const pts: Array<[number, number]> = [];
  for (const [, polys] of territoryPolygons(w, engine, s.spaceId, s.layerId, s.time)) for (const p of polys) for (const ring of p) for (let i = 0; i < ring.length; i += 4) pts.push([ring[i][0], ring[i][1]]);
  if (!pts.length) return false;
  const [width, height] = mapPixels();
  s.jumpCamera(withinMap(cameraOnPoints(pts, 'middle', width, height), width, height));
  return true;
}

/** Whether what is chosen can be framed (looks-29, -62): a thing of the map, of any kind. */
export function framable(w: World, sel: Sel): boolean {
  if (!sel) return false;
  if (sel.kind === 'entity') return !!w.get('entity', sel.id);
  if (sel.kind === 'group') { const h = heldWithin(w, sel.id); return h.entities.length + h.features.length > 0; }
  if (sel.kind === 'layer') { const l = w.get('layer', sel.id); return !!l && l.space_id === store.spaceId && l.kind !== 'field'; }
  if (sel.kind === 'disaster') { const th = disasterThings(w).get(sel.id); return !!th && !th.look?.flat; }
  return sel.kind === 'feature' || sel.kind === 'event';
}

// ---- the things designed last (looks-28)

let recent: Array<{ kind: string; id: string }> = [];
/** Noted as designed: the newest first, ten at most. */
export function noteDesigned(sel: Sel): void {
  if (!sel || !('id' in sel) || typeof sel.id !== 'string') return;
  const k = { kind: sel.kind, id: sel.id };
  recent = [k, ...recent.filter((r) => !(r.kind === k.kind && r.id === k.id))].slice(0, 10);
}
export function recentDesigned(): Array<{ kind: string; id: string }> { return recent; }

// ---- a look copied and pasted (looks-11, -12)

/** The parts of a country's design a copied look can carry. */
export type LookPart = 'colour' | 'fill' | 'effects' | 'label';
export const LOOK_PARTS: Array<[LookPart, string]> = [['colour', 'Colour'], ['fill', 'Fill picture'], ['effects', 'Effects'], ['label', 'Label look']];
/** `wearer`: what it was copied from; `style`: the whole look of what is no country; `effects`: those it wears. */
let copied: { from: string; wearer: EffectWearer; colour: string; fill: unknown; look: unknown; label: unknown; style?: Record<string, unknown>; effects: Effect[] } | null = null;
/** Parts of a style that are not its look: whose it is, whether its name shows, what it is contested with. */
const NOT_LOOK = ['showName', 'contested', 'side', 'route', 'importance', 'alwaysShown', 'locked', 'pictures', 'drawings', 'ownColor', 'overSea', 'label', 'fill'];
const lookOnly = (st: Record<string, unknown>) => Object.fromEntries(Object.entries(st).filter(([k]) => !NOT_LOOK.includes(k)));
/** What of the things chosen a look is copied from and pasted onto (null: nothing with a look of that sort). */
export function lookThing(s = store): Bearer | null { const sel = s.selection, w = s.lookWorld ?? s.world; return w && (sel?.kind === 'entity' || sel?.kind === 'feature') ? bearerOf(w, sel) : null; }
/** Whether the look copied can go onto a kind of thing: the whole of it, its effects alone, or not at all. */
export const pastes = (to: EffectWearer): 'all' | 'effects' | null => (!copied ? null : copied.wearer === to ? 'all' : wornable(copied.effects, to).length ? 'effects' : null);

/** (D7002) The look of a city, a person, an area, a line or a point copied. */
export function copyThing(): boolean {
  const b = lookThing(), w = store.lookWorld ?? store.world, row = b && w?.get(b.where as 'entity' | 'feature', b.ids[0]);
  if (!b || !w || !row) return false;
  copied = { from: row.name, wearer: b.wearer, colour: 'color' in row ? row.color : '', fill: null, look: null, label: null, style: lookOnly(parseJSON<Record<string, unknown>>(row.style, {})), effects: wornBy(w, b) ?? wornFrom(w, b) };
  store.toast(`The look of ${row.name} is copied: paste it onto others (Ctrl+Alt+V).`, 'done');
  return true;
}

/** (D7002) The look copied onto the thing chosen: all of it onto one of its kind, else its effects. One undo step. */
export function pasteThing(): boolean {
  const c = copied, b = lookThing(), w = store.lookWorld ?? store.world, how = b && pastes(b.wearer);
  if (c && w && manyChosen(w)) return pasteMany();
  if (!c || !b || !w) { store.toast('Copy a look first (Ctrl+Alt+C).', 'refusal'); return false; }
  const table = b.where as 'entity' | 'feature', name = w.get(table, b.ids[0])?.name ?? '';
  if (!how) { store.toast(`Nothing in the look of ${c.from} works on ${name}.`, 'refusal'); return false; }
  const r = store.executeLooks((wd) => (how === 'effects' ? setWorn(wd, b, `Paste the effects of ${c.from}`, () => wornable(c.effects, b.wearer))
    : cmd.run(wd, `Paste the look of ${c.from}`, (tx) => {
      for (const id of b.ids) {
        const row = wd.get(table, id);
        if (!row) continue;
        tx.patch(table, id, wholeOnto(row, table, c));
      }
      return true;
    })));
  if (r !== undefined) store.toast(`The ${how === 'all' ? 'look' : 'effects'} of ${c.from} ${how === 'all' ? 'is' : 'are'} pasted onto ${name}.`, 'done');
  return r !== undefined;
}

/** The whole look copied, on a row that is no country: what is no look of it stays. */
function wholeOnto(row: { style: string }, table: 'entity' | 'feature', c: NonNullable<typeof copied>): { style: string; color?: string } {
  const own = parseJSON<Record<string, unknown>>(row.style, {}), stays = Object.fromEntries(Object.entries(own).filter(([k]) => NOT_LOOK.includes(k)));
  return { style: JSON.stringify({ ...stays, ...c.style }), ...(table === 'entity' && c.colour ? { color: c.colour } : {}) };
}

/** (D7005) The look copied, onto all chosen together: the whole of it onto those of its kind, its effects onto the others that take them. One undo step. */
export function pasteMany(): boolean {
  const c = copied, w = store.lookWorld ?? store.world, m = w && manyChosen(w);
  if (!c || !w || !m) { store.toast('Copy a look first (Ctrl+Alt+C).', 'refusal'); return false; }
  const lands = m.ids.filter((id) => political(w.get('entity', id)?.type_id)), whole: string[] = [], some: Bearer[] = [];
  if (lands.length === m.ids.length) return pasteLook(lands);
  for (const id of m.ids) { const b = bearerOf(w, { kind: tableOf(w, id), id }), how = b && pastes(b.wearer); if (how === 'all') whole.push(id); else if (how) some.push(b!); }
  const onLand = lands.length && (c.wearer === 'country' || c.effects.length) ? lands : [], n = whole.length + some.length + onLand.length;
  if (!n) { store.toast(`Nothing in the look of ${c.from} works on what is chosen.`, 'refusal'); return false; }
  const label = `${n === m.ids.length ? manyWords(kindsOf(w, m)) : `${n} things`}: Paste the look of ${c.from}`;
  const r = store.executeLooks((wd) => {
    const done = cmd.run(wd, label, (tx) => { for (const id of whole) { const t = tableOf(wd, id); tx.patch(t, id, wholeOnto(wd.get(t, id)!, t, c)); } for (const id of onLand) tx.patch('entity', id, landOnto(wd, id, c, LOOK_PARTS.map(([p]) => p))); return true; });
    return { ...done, diffs: [...done.diffs, ...some.flatMap((b) => setWorn(wd, b, label, () => wornable(c.effects, b.wearer)).diffs)] };
  });
  if (r !== undefined) store.toast(`The look of ${c.from} is pasted onto ${n === m.ids.length ? `the ${n} chosen` : `${n} of the ${m.ids.length} chosen: it does not work on the others`}.`, 'done');
  return r !== undefined;
}

export const lookCopied = (): string | null => copied?.from ?? null;

/** A country's whole design copied: its colour, its fill picture, its effects and its label's look. */
export function copyLook(id: string): boolean {
  const w = store.lookWorld ?? store.world, e = w?.get('entity', id);
  if (!e || !political(e.type_id)) return false;
  const st = cmd.entityStyle(e);
  const { text: _t, hidden: _h, ...labelLook } = (st.label ?? {}) as Record<string, unknown>;
  copied = { from: e.name, wearer: 'country', effects: countryLookOf(st.look)?.effects ?? [], colour: e.color, fill: st.fill ?? null, look: st.look ?? null, label: Object.keys(labelLook).length ? labelLook : null };
  store.toast(`The look of ${e.name} is copied: paste it onto other countries (Ctrl+Alt+V).`, 'done');
  return true;
}

/** The look copied, on one country (from what is no country: its effects). */
function landOnto(wd: World, id: string, c: NonNullable<typeof copied>, parts: LookPart[]): { style: string; color?: string } {
  if (c.wearer !== 'country') parts = ['effects'];
  const look = c.wearer === 'country' ? c.look : c.effects.length ? { elevation: 1, opacity: 1, effects: c.effects } : null;
  const st: Record<string, unknown> = { ...cmd.entityStyle(wd.get('entity', id)) };
  const put = (k: string, v: unknown) => { if (v === null || v === undefined) delete st[k]; else st[k] = v; };
  if (parts.includes('fill')) put('fill', c.fill);
  if (parts.includes('effects')) put('look', look);
  if (parts.includes('label')) {
    const own = (st.label ?? {}) as Record<string, unknown>;
    const next = { ...(c.label as object ?? {}), ...(own.text !== undefined ? { text: own.text } : {}), ...(own.hidden !== undefined ? { hidden: own.hidden } : {}) };
    put('label', Object.keys(next).length ? next : null);
  }
  return { style: JSON.stringify(st), ...(parts.includes('colour') ? { color: c.colour } : {}) };
}

/** The look copied, onto every country chosen (the parts ticked; all when none are given). One undo step. */
export function pasteLook(ids: string[], parts: LookPart[] = ['colour', 'fill', 'effects', 'label']): boolean {
  const c = copied, w = store.lookWorld ?? store.world;
  if (!c || !w) { store.toast('Copy a country\'s look first (right-click it, Copy look; or Ctrl+Alt+C).', 'refusal'); return false; }
  const targets = ids.filter((id) => political(w.get('entity', id)?.type_id));
  if (!targets.length) { store.toast('Choose the countries to paste the look onto.', 'refusal'); return false; }
  if (c.wearer !== 'country' && !c.effects.length) { store.toast(`${c.from} has no effects to paste onto a country.`, 'refusal'); return false; }
  const r = store.executeLooks((wd) => cmd.run(wd, `Paste the look of ${c.from}`, (tx) => {
    for (const id of targets) if (wd.get('entity', id)) tx.patch('entity', id, landOnto(wd, id, c, parts));
    return true;
  }));
  if (r) store.toast(`The look of ${c.from} is pasted onto ${targets.length === 1 ? w.get('entity', targets[0])?.name : `the ${targets.length} chosen`}.`, 'done');
  return !!r;
}

// ---- an effect shown before it is given (looks-13)

/** The world drawn with an effect laid on some countries for a look (none taken: the world as it is). */
export function previewWorld(world: World, p: { item?: EffectItem; ids: string[]; over?: Restyle } | null): World {
  if (p?.over) return shotWorld(world, p.over);
  if (!p?.item || !p.ids.length) return world;
  const { item } = p;
  if (item.folder !== 'countries' && item.folder !== 'labels' && item.folder !== 'saved') return world;
  const entity: Record<string, RestyleRow> = {};
  for (const id of p.ids) {
    const e = world.get('entity', id);
    if (!e || !political(e.type_id)) continue;
    const st = cmd.entityStyle(e);
    const next = item.folder === 'countries' ? { ...st, look: givenEffect(countryLookOf(st.look), item.kind, e.color) }
      : item.folder === 'labels' ? { ...st, label: { ...(st.label ?? {}), ...item.patch } }
      : { ...st, look: item.look };
    entity[id] = { style: JSON.stringify(next) };
  }
  return Object.keys(entity).length ? shotWorld(world, { entity }) : world;
}

// ---- (looks-86) the drawing tools' line, fill and lettering kept from one session to the next

// (Begun once the modules are all loaded: the store may not be made yet while this one is read.)
let keptDraw: unknown = null, keptText: unknown = null;
if (typeof localStorage !== 'undefined') queueMicrotask(() => { keptDraw = store.drawNew; keptText = store.textStyle; store.subscribe(() => {
  try {
    if (store.drawNew !== keptDraw) { keptDraw = store.drawNew; localStorage.setItem('mapmaker.drawNew', JSON.stringify(keptDraw)); }
    if (store.textStyle !== keptText) { keptText = store.textStyle; localStorage.setItem('mapmaker.textStyle', JSON.stringify(keptText)); }
  } catch { /* storage may be unavailable */ }
}); });

// ---- (looks-81) the design tool used last
queueMicrotask(() => store?.subscribe(() => {
  const t = store.tool;
  if ((t === 'shape' || t === 'draw-pen' || t === 'draw-brush' || t === 'draw-text') && store.lastDesignTool !== t) store.lastDesignTool = t;
}));

// ---- (looks-91) a part lit on the map

/** The world drawn with a part of the country designed lit: its label, its border (a bright line round it), its fill, a drawing. */
export function litWorld(world: World, sel: Sel, part: string | null): World {
  if (!part || sel?.kind !== 'entity') return world;
  const e = world.get('entity', sel.id);
  if (!e || !political(e.type_id)) return world;
  const st = cmd.entityStyle(e);
  const LIT = '#ffe14d';
  let next: Record<string, unknown> | null = null;
  let color: string | undefined;
  if (part === 'label') next = { ...st, label: { ...(st.label ?? {}), hidden: undefined, color: LIT, haloColor: '#000000' } };
  else if (part === 'border' || part === 'effects') next = { ...st, look: withEffect(countryLookOf(st.look), 'stroke') };
  else if (part === 'fill') color = LIT;
  else if (part.startsWith('drawing:')) {
    const id = part.slice(8);
    next = { ...st, drawings: (st.drawings ?? []).map((d) => (d.id === id ? { ...d, on: true, stroke: { ...(d.stroke ?? { width: 3 }), color: LIT } } : d)) };
  }
  if (!next && !color) return world;
  return shotWorld(world, { entity: { [e.id]: { ...(next ? { style: JSON.stringify(next) } : {}), ...(color ? { color } : {}) } } });
}

// ---- (looks-11, -27) a country's menu on the Looks page, and the look's copy and paste in any country's menu

/** Copy look and Paste look, for a country's menu anywhere (the countries chosen get the paste). */
export function lookMenuItems(who: string, ids: string[]): MenuItem[] {
  const from = lookCopied();
  return [
    { label: 'Copy look', shortcut: 'Ctrl+Alt+C', testId: 'menu-copy-look', run: () => copyLook(who) },
    { label: from ? `Paste look of ${from}` : 'Paste look', shortcut: 'Ctrl+Alt+V', testId: 'menu-paste-look', disabled: !from, run: () => pasteLook(ids) },
  ];
}

/** A country's menu on the Looks page: design it, its look copied or pasted, it alone. */
export function looksMenu(who: string, ids: string[], group = true): MenuItem[] {
  return [
    { label: 'Looks…', shortcut: 'Ctrl+D', testId: 'menu-design', run: () => { store.set({ selection: { kind: 'entity', id: who }, multi: ids.length > 1 ? { kind: 'entity', ids } : null }); store.design(); } },
    ...lookMenuItems(who, ids),
    { label: store.stageAlone ? 'On the map again' : 'Alone', shortcut: 'A', testId: 'menu-alone', run: () => store.set({ stageAlone: !store.stageAlone }) },
    ...(group ? groupingItems(ids.map((id) => ({ on: 'entity', id }))) : []),
  ];
}

/** (D7005) The menu of several places or shapes chosen, on the Looks page: the look of the first copied, one pasted onto them all; them taken out. */
export function chosenLookMenu(): MenuItem[] {
  const w = store.lookWorld ?? store.world, m = w && manyChosen(w), from = lookCopied();
  if (!w || !m) return [];
  const n = m.ids.length;
  return [
    { label: `Copy look of ${w.get(m.table, m.ids[0])?.name}`, shortcut: 'Ctrl+Alt+C', testId: 'menu-copy-look', run: () => { if (lookThing()) copyThing(); else copyLook(m.ids[0]); } },
    { label: from ? `Paste look of ${from} onto the ${n}` : 'Paste look', shortcut: 'Ctrl+Alt+V', testId: 'menu-paste-look', disabled: !from, run: () => pasteMany() },
    { label: store.stageAlone ? 'On the map again' : 'Alone', shortcut: 'A', testId: 'menu-alone', run: () => store.set({ stageAlone: !store.stageAlone }) },
    ...groupingItems(groupThings()),
    'divider',
    { label: `Delete ${n}`, danger: true, testId: 'menu-delete', run: () => deleteThingsAsked(m.ids) },
  ];
}

/** (D7009) The first place, shape or strike under the pointer, put in a group from the menu: with the others chosen where it is one of them. */
export function groupHere(list: Under[]): MenuItem[] {
  for (const u of list) {
    const o = u.opens.selection;
    if (o?.kind !== 'entity' && o?.kind !== 'feature' && o?.kind !== 'disaster') continue;
    const t: GroupThing = { on: o.kind, id: o.id }, items = groupingItems(groupThings(t)), n = groupThings(t).length;
    return n > 1 ? items : items.map((x) => (x !== 'divider' && 'heading' in x ? { heading: `Group: ${thingName(store.world!, t)}` } : x));
  }
  return [];
}
/** (D7001) What is here, for a right click on the Looks page: each thing under the pointer, to open it. */
export function hereMenu(list: Under[]): MenuItem[] {
  return list.map((u, i) => ({ label: u.words, testId: `menu-here-${i}`, run: () => pressUnder([u]) }));
}

/** (looks-90) The next or the previous country designed, by name (from the one chosen). */
export function designNext(by: 1 | -1): void {
  const w = store.world;
  if (!w) return;
  const list = w.all('entity').filter((e) => political(e.type_id)).sort((a, b) => a.name.localeCompare(b.name));
  if (!list.length) return;
  const sel = store.selection, i = sel?.kind === 'entity' ? list.findIndex((e) => e.id === sel.id) : -1;
  const next = list[(i + by + list.length) % list.length];
  store.set({ selection: { kind: 'entity', id: next.id }, multi: null, drawingId: null, designAll: null });
}
