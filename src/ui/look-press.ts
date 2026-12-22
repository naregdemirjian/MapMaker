// Pressing the thing itself on the Looks page (D7001): what lies under the pointer, the topmost first, and what a press
// on each opens: a name, a city or a person, an area, line or point, a drawing, a border (with one neighbour, or the
// edge against nobody), the land. The map marks the first (components/LookHover.tsx); a press opens it; Alt and a press
// takes the next one below; a right click lists them.
import { store, type Store } from './store.ts';
import * as cmd from '../domain/commands.ts';
import { drawingAt, screenPath, segPoints, textBox, type Drawing, type Pt } from '../domain/drawings.ts';
import { lonLatToScreen, rotatePoint, screenToLonLat, radiansPerPixel, type View } from '../render-engine/camera.ts';
import { onTurnedLabel, turnHandleAt } from '../render-engine/label-style.ts';
import { lonLatToVec, vecToLonLat } from '../geo-kernel/vec.ts';
import type { FaceState } from '../temporal-engine/engine.ts';
import { pairKey } from '../render-engine/border-look.ts';
import { strikesOfThing } from '../render-engine/disaster-draw.ts';
import { disasterAt, disasterThings, type DisasterThing } from '../domain/disaster-things.ts';
import { strikeOf } from '../domain/strike-look-commands.ts';
import { strikeDate } from './strike-stage.ts';
import { compare } from '../core-time/index.ts';
import type { WhichBorder } from './looks-parts.ts';

/** How near a border the pointer must be, in pixels. */
const NEAR = 6;
/** What a thing is marked with: lines on the screen, a turned box, or a ring. */
export type Mark = { lines: Pt[][] } | { box: { x: number; y: number; w: number; h: number; angle: number } } | { ring: { x: number; y: number; r: number } } | null;
export interface Under {
  /** Tells it from the others under the pointer. */
  key: string;
  /** What it is, in words, for the tag and the menu. */
  words: string;
  /** What a press on it sets. */
  opens: Partial<Pick<Store, 'selection' | 'multi' | 'drawingId' | 'lookPart' | 'lookBorder'>>;
  mark: (view: View) => Mark;
}

const political = (id: string | null | undefined): id is string => { const t = id ? store.world?.get('entity', id)?.type_id : ''; return t === 'polity' || t === 'faction'; };
const nameOf = (id: string) => store.world?.get('entity', id)?.name ?? '';

/** The borders of a state of the map, by the two countries they part ("a|b"), or the one whose edge it is ("a|"). */
const borderIndex = new WeakMap<Map<number, FaceState>, Map<string, number[]>>();
function bordersIn(states: Map<number, FaceState>): Map<string, number[]> {
  const kept = borderIndex.get(states);
  if (kept) return kept;
  const out = new Map<string, number[]>();
  for (const s of store.world!.arrangement(store.spaceId).segments.values()) {
    const a = states.get(s.left_face)?.value ?? null, b = states.get(s.right_face)?.value ?? null;
    if (a === b) continue;
    const key = a && b ? pairKey(a, b) : `${a ?? b}|`;
    const list = out.get(key);
    if (list) list.push(s.id); else out.set(key, [s.id]);
  }
  borderIndex.set(states, out);
  return out;
}
/** Those borders as lines on the screen. */
function linesOf(view: View, ids: Iterable<number>): Pt[][] {
  const arr = store.world!.arrangement(store.spaceId), at = new Map<number, Pt | null>(), out: Pt[][] = [];
  const point = (v: number) => { let p = at.get(v); if (p === undefined) { const [lon, lat] = vecToLonLat(arr.v(v)); at.set(v, (p = lonLatToScreen(view, lon, lat) as Pt | null)); } return p; };
  for (const id of ids) {
    const s = arr.segments.get(id), a = s && point(s.a), b = s && point(s.b);
    if (a && b && Math.abs(a[0] - b[0]) < view.width / 2) out.push([a, b]);
  }
  return out;
}

/** The two countries whose border is under a point, or the one whose edge it is (null: none near). */
export function borderAt(view: View, p: Pt): { a: string; b: string | null; states: Map<number, FaceState> } | null {
  const s = store, ll = screenToLonLat(view, p[0], p[1]);
  if (!ll || !s.world || !s.engine || !s.layerId || s.world.get('layer', s.layerId)?.kind !== 'partition') return null;
  const states = s.engine.partitionState(s.spaceId, s.layerId, s.time);
  const who = (face: number) => states.get(face)?.value ?? null;
  const hit = s.world.arrangement(s.spaceId).nearestSegment(lonLatToVec(ll[0], ll[1]), NEAR * radiansPerPixel(view), (id) => { const g = s.world!.arrangement(s.spaceId).segments.get(id)!; return who(g.left_face) === who(g.right_face); });
  if (!hit) return null;
  const a = who(hit.s.left_face), b = who(hit.s.right_face);
  return a ? { a, b, states } : b ? { a: b, b: null, states } : null;
}

/** (D7008) The thing itself pressed, where the name's page is open: its own part; any other part stays open from one to the next. */
const besideName = (part: string): { lookPart?: string } => (store.lookPart === 'name' ? { lookPart: part } : {});

const drawingMark = (d: Drawing) => (view: View): Mark => {
  const project = (ll: [number, number]) => lonLatToScreen(view, ll[0], ll[1]) as Pt | null, lines: Pt[][] = [];
  for (const sh of d.shapes) {
    if (sh.kind === 'text') { const t = textBox(sh, project, view.unit); if (t) return { box: { x: t.at[0], y: t.at[1], w: 2 * t.hw, h: 2 * t.hh, angle: t.angle } }; continue; }
    const segs = screenPath(sh, project);
    if (segs) lines.push(segPoints(segs));
  }
  return { lines };
};

/** (D7007) The disaster under a point: on its sign, a strike's burnt ground, within its rings or its danger zone. */
function disasterUnder(view: View, p: Pt): DisasterThing | null {
  const w = store.world, sp = w?.get('map_space', store.spaceId), at = sp?.kind === 'sphere' ? screenToLonLat(view, p[0], p[1]) : null;
  if (!w || !sp || !at) return null;
  const R = (sp.radius_m ?? 6371008.8) / 1000, id = disasterAt(w, store.spaceId, strikeDate(), at[0], at[1], 10 * radiansPerPixel(view) * R, R, compare);
  const th = id ? disasterThings(w).get(id) : null;
  return th && !th.look?.flat ? th : null;
}
/** The nuclear strike under a point. */
export const strikeUnder = (view: View, p: Pt): DisasterThing | null => { const th = disasterUnder(view, p); return th && strikeOf(store.world!, th.id); };

/** Everything under a point of the map, the topmost first. `river`: a drawn river there, if one is. */
export function thingsUnder(view: View, p: Pt, river: string | null = null): Under[] {
  const s = store, w = s.world, r = s.renderer;
  if (!w) return [];
  const out: Under[] = [];
  const chosen = s.selection?.kind === 'entity' ? s.selection.id : null;
  // (The picture turned: names and areas are kept as they stand before it is.)
  const [ux, uy] = rotatePoint(p[0], p[1], view.width / 2, view.height / 2, -view.rotation);
  const turned = (x: number, y: number): Pt => rotatePoint(x, y, view.width / 2, view.height / 2, view.rotation) as Pt;
  // Names of countries (the chosen one's first, as its place is dragged).
  const labels = r.lastLabels.filter((l) => l.drawn !== false && l.w && l.h && onTurnedLabel(ux, uy, l.x, l.y, l.w, l.h, l.angle ?? 0, 2)).sort((a, b) => Number(b.entityId === chosen) - Number(a.entityId === chosen));
  for (const l of labels) out.push({
    key: `name:${l.entityId}`, words: `${nameOf(l.entityId)}: name`, opens: { selection: { kind: 'entity', id: l.entityId }, multi: null, drawingId: null, lookPart: 'name' },
    mark: () => { const [x, y] = turned(l.x, l.y); return { box: { x, y, w: l.w! + 8, h: l.h! + 8, angle: (l.angle ?? 0) + view.rotation } }; },
  });
  // (D7008) Names of cities and people, areas, lines and points.
  for (const n of r.lastNames) {
    if (!onTurnedLabel(ux, uy, n.x, n.y, n.w, n.h, n.angle, 1)) continue;
    const row = w.get(n.on, n.id);
    if (row) out.push({
      key: `name:${n.id}`, words: `${row.name}: name`, opens: { selection: { kind: n.on, id: n.id }, multi: null, drawingId: null, lookPart: 'name' },
      mark: () => { const [x, y] = turned(n.x, n.y); return { box: { x, y, w: n.w + 6, h: n.h + 4, angle: n.angle + view.rotation } }; },
    });
  }
  // (D7007) A nuclear strike, or another disaster's sign: drawn over the land and all on it. (Another kind shown as its
  // conditions lies over whole countries: under all else.)
  const th = disasterUnder(view, p), low = th && th.kind !== 'nuclear' && !th.look?.appearance;
  const disaster = th && ((): Under => ({
    key: `disaster:${th.id}`, words: th.name, opens: { selection: { kind: 'disaster', id: th.id }, multi: null, drawingId: null },
    mark: (v) => { const s = strikesOfThing(th); let best: Pt | null = null, d = Infinity; for (let j = 0; j < s.n; j++) { const q = lonLatToScreen(v, s.lon[j], s.lat[j]); if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < d) { best = q as Pt; d = Math.hypot(q[0] - p[0], q[1] - p[1]); } } return best && { ring: { x: best[0], y: best[1], r: 16 } }; },
  }))();
  if (disaster && !low) out.push(disaster);
  // People, then cities.
  for (const c of [...r.lastCharacters, ...r.lastCities]) {
    const q = lonLatToScreen(view, c.lon, c.lat), reach = Math.max(11, 'r' in c ? (c.r as number) * view.unit : 0);
    if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > reach) continue;
    const e = w.get('entity', c.entity);
    if (e) out.push({ key: `entity:${e.id}`, words: `${e.name}: ${e.type_id === 'settlement' ? 'city' : 'person'}`, opens: { selection: { kind: 'entity', id: e.id }, multi: null, drawingId: null, ...besideName(e.type_id === 'settlement' ? (cmd.entityStyle(e).icon ? 'symbol' : 'dot') : 'marker') }, mark: (v) => { const at = lonLatToScreen(v, c.lon, c.lat); return at && { ring: { x: at[0], y: at[1], r: reach } }; } });
  }
  // An area, a line or a point.
  const f = r.featureAt(ux, uy), row = f ? w.get('feature', f) : undefined;
  if (row) {
    const kind = w.get('layer', row.layer_id)?.kind;
    out.push({
      key: `feature:${row.id}`, words: `${row.name}: ${kind === 'area' || kind === 'line' ? kind : 'point'}`, opens: { selection: { kind: 'feature', id: row.id }, multi: null, drawingId: null, ...besideName(kind === 'area' ? 'fill' : kind === 'line' ? 'line' : 'symbol') },
      mark: () => {
        const at = r.lastFeatures.find((x) => x.id === row.id);
        if (!at) return null;
        if (at.kind === 'point') { const [x, y] = turned(at.x, at.y); return { ring: { x, y, r: at.r + 4 } }; }
        return { lines: at.lines.map((l) => { const pts: Pt[] = []; for (let i = 0; i + 1 < l.length; i += 2) pts.push(turned(l[i], l[i + 1])); return pts; }) };
      },
    });
  }
  if (river) out.push({ key: `river:${river}`, words: 'River', opens: { selection: { kind: 'river', id: river, spaceId: s.spaceId }, multi: null, drawingId: null }, mark: () => null });
  // Drawings: those of what is chosen, then those over the whole map.
  const lw = s.lookWorld ?? w, project = (ll: [number, number]) => lonLatToScreen(view, ll[0], ll[1]) as Pt | null;
  const owners = [...(chosen ? [chosen] : []), ...w.all('layer').filter((l) => l.space_id === s.spaceId && l.visible).sort((a, b) => b.sort_order - a.sort_order).map((l) => l.id)];
  for (const owner of owners) {
    const list = cmd.drawingsOfOwner(lw, owner), d = list.length ? drawingAt(list, project, p, view.unit) : null;
    if (d) out.push({ key: `drawing:${d.id}`, words: `${d.name}: drawing`, opens: { selection: owner === chosen ? { kind: 'entity', id: owner } : { kind: 'layer', id: owner }, multi: null, lookPart: 'drawings', drawingId: d.id }, mark: drawingMark(d) });
  }
  const ll = screenToLonLat(view, p[0], p[1]);
  const land = ll && s.engine && s.layerId ? s.engine.valueAtPoint(s.spaceId, s.layerId, lonLatToVec(ll[0], ll[1]), s.time) : null;
  // A border: seen from the country chosen where it is one of the two, else from the side the pointer is on.
  const b = borderAt(view, p);
  if (b && political(b.a) && (!b.b || political(b.b))) {
    const mine = b.b && (chosen === b.b || (chosen !== b.a && land === b.b)) ? b.b : b.a, other = mine === b.a ? b.b : b.a;
    const which: WhichBorder = other ? `pair:${other}` : 'coast', id = other ? pairKey(mine, other) : `${mine}|`;
    out.push({
      key: `border:${id}`, words: other ? `${nameOf(mine)} and ${nameOf(other)}: border` : `${nameOf(mine)}: coast, open edge`,
      opens: { selection: { kind: 'entity', id: mine }, multi: null, drawingId: null, lookPart: 'border', lookBorder: which },
      mark: (v) => ({ lines: linesOf(v, bordersIn(b.states).get(id) ?? []) }),
    });
  }
  // The land itself: its fill, or its effects or drawings where those are open.
  if (land && w.get('entity', land)) {
    const states = s.engine!.partitionState(s.spaceId, s.layerId!, s.time);
    out.push({
      key: `land:${land}`, words: nameOf(land), opens: { selection: { kind: 'entity', id: land }, multi: null, drawingId: null, lookPart: s.lookPart === 'effects' || s.lookPart === 'drawings' ? s.lookPart : 'fill' },
      mark: (v) => { const ids: number[] = []; for (const [k, list] of bordersIn(states)) if (k.split('|').includes(land)) for (const i of list) ids.push(i); return { lines: linesOf(v, ids) }; },
    });
  }
  if (disaster && low) out.push(disaster);
  return out;
}

/** Whether a thing under the pointer is what is open in the panel now. */
function openNow(u: Under): boolean {
  const o = u.opens;
  return JSON.stringify(o.selection) === JSON.stringify(store.selection) && (o.lookPart === undefined || o.lookPart === store.lookPart) && (o.lookBorder === undefined || o.lookBorder === store.lookBorder) && (!o.drawingId || o.drawingId === store.drawingId);
}
/** Opens a thing pressed; with `below` the next one under what is open now. */
export function pressUnder(list: Under[], below = false): void {
  if (!list.length) { store.set({ selection: null, multi: null, drawingId: null }); return; }
  const at = below ? list.findIndex(openNow) : -1;
  store.set(list[below ? (at + 1 || 1) % list.length : 0].opens);
}
/** Whether a point is on the round handle that turns the chosen country's name (left to be dragged, not marked). */
export function onTurnHandle(view: View, p: Pt): boolean {
  const id = store.selection?.kind === 'entity' ? store.selection.id : null, l = id ? store.renderer.lastLabels.find((x) => x.entityId === id && x.w) : undefined;
  if (!l) return false;
  const [ux, uy] = rotatePoint(p[0], p[1], view.width / 2, view.height / 2, -view.rotation), h = turnHandleAt(l.x, l.y, l.w!, l.size, l.angle ?? 0);
  return Math.hypot(h[0] - ux, h[1] - uy) <= 8;
}
