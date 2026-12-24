// Working with border moves in History (docs/research/borders/PLAN.md, section 6; D9005): which border is under the
// pointer, the box that opens at a border clicked, what a choice there writes into the change, the notes the planner
// and the renderer give in place of glitches, and what is drawn over the map for it (the border lit under the
// pointer; with an event chosen, a faint outline round the land of each of its changes). The area's own; MapView
// calls `hoverBorder`, `clickBorder`, `drawBorderMoves` and `sawMoveNotes`, one line each.
import { useSyncExternalStore } from 'react';
import { store, type AppStore } from './store.ts';
import { playPlainMove } from './border-play.ts';
import * as cmd from '../domain/commands.ts';
import { parseJSON, effectTime, type Resolution, type TransitionSpec } from '../temporal-engine/engine.ts';
import { compare, diffMs, addMs, type Instant } from '../core-time/index.ts';
import { lonLatToScreen, screenToLonLat, rotatePoint, type View } from '../render-engine/camera.ts';
import { vecToLonLat, lonLatToVec } from '../geo-kernel/vec.ts';
import { isBaseEvent, type EffectRow, type EventRow } from '../world-model/schema.ts';
import { arrivalIn, withArrival, withAlone, withKeep, withRoutine, byHand, movesSpec, spanWords, type Arrival } from '../domain/border-arrival.ts';
import { inTurn, keepsLength } from '../domain/border-moves.ts';
import { borderMovesOf, type BorderMoveSettings } from '../domain/border-settings.ts';
import { givesLand } from '../domain/border-switches.ts';
import { fmt } from './inputs.tsx';
import { boxOfName, wordsPlace } from './border-words.ts';
import type { MapRenderer } from '../render-engine/map-renderer.ts';
import type { Picture } from './plan/picture.ts';

type Pt = [number, number];
/** (D9018) The map as it is seen: the flat map's view (its terrain too), or the globe, with who drew the map on it. */
export type Globe = Picture & { drew(lon: number, lat: number): MapRenderer | null };
export type Seeing = View | Globe;
const onGlobe = (v: Seeing): v is Globe => 'drew' in v;
const pointOf = (v: Seeing, lon: number, lat: number): readonly [number, number] | null => (onGlobe(v) ? v.on([lon, lat]) : lonLatToScreen(v, lon, lat));
const placeOf = (v: Seeing, x: number, y: number): readonly number[] | null => (onGlobe(v) ? v.at(x, y) : screenToLonLat(v, x, y));

/** A change of land on the map and layer in hand, with when it sets off and arrives. */
export interface LandChange { id: string; eventId: string; t: Instant; end: Instant }
/** One of them as the date shown finds it. */
export interface MoveNow extends LandChange { /** Under way on the date shown. */ under: boolean; /** Made on the day shown. */ made: boolean; /** A change of the event chosen. */ ofEvent: boolean }

// ---------------------------------------------------------------- the changes and their land

let listKey = '', list: LandChange[] = [];
/** Every dated change of land on the map and layer in hand, in time order. Kept for one state of history. */
export function landChanges(s: AppStore = store): LandChange[] {
  const w = s.world, en = s.engine;
  if (!w || !en || !s.layerId) return [];
  const key = `${en.revision}|${s.spaceId}|${s.layerId}`;
  if (key === listKey) return list;
  const out: LandChange[] = [];
  for (const f of w.all('effect')) {
    if (!givesLand(f) || f.space_id !== s.spaceId || f.layer_id !== s.layerId) continue;
    const ev = w.get('event', f.event_id);
    if (!ev) continue;
    const t = effectTime(f, ev);
    if (!Number.isFinite(t.day)) continue;
    const a = en.arrivalOf(f.id, false);
    if (a) out.push({ id: f.id, eventId: f.event_id, t: a.t, end: a.end });
  }
  out.sort((a, b) => compare(a.t, b.t));
  listKey = key; list = out;
  return out;
}

/** The event chosen, or the event of the change chosen (never the starting map). */
export function eventChosen(s: AppStore = store): string | null {
  const sel = s.selection;
  const id = sel?.kind === 'event' ? sel.id : sel?.kind === 'change' ? s.world?.get('effect', sel.id)?.event_id ?? null : null;
  return id && !isBaseEvent(id) ? id : null;
}

/** The changes whose border can be clicked on the date shown: under way, made on the day shown, or of the event chosen. */
export function movesNow(s: AppStore = store): MoveNow[] {
  const ev = eventChosen(s), t = s.time, out: MoveNow[] = [];
  for (const c of landChanges(s)) {
    const started = compare(c.t, t) <= 0;
    const under = started && compare(t, c.end) < 0, made = started && c.t.day === t.day, ofEvent = c.eventId === ev;
    if (under || made || ofEvent) out.push({ ...c, under, made, ofEvent });
  }
  return out;
}

interface Shape { faces: Set<number>; /** The outline of the land: pairs of ends, longitude and latitude. */ segs: Float64Array }
let shapesKey = '';
const shapes = new Map<string, Shape>();
/** The land a change takes and its outline. Kept for one state of history. */
function shapeOf(s: AppStore, id: string): Shape | null {
  const en = s.engine, arr = s.world?.arrangements.get(s.spaceId);
  if (!en || !arr) return null;
  const key = `${en.revision}|${arr.revision}|${s.spaceId}`;
  if (key !== shapesKey) { shapes.clear(); shapesKey = key; }
  let sh = shapes.get(id);
  if (!sh) {
    const faces = new Set<number>();
    for (const l of en.landsOf(id)) for (const f of l.faces) faces.add(f);
    const topo = arr.topology(), at: number[] = [];
    for (const f of faces) for (const c of topo.facesCycles.get(f) ?? []) for (const h of topo.cycles.get(c) ?? []) {
      const sg = arr.segments.get(h >> 1);
      if (!sg) continue;
      const other = sg.left_face === f ? sg.right_face : sg.left_face;
      if (faces.has(other)) continue;
      const a = vecToLonLat(arr.v(sg.a)), b = vecToLonLat(arr.v(sg.b));
      at.push(a[0], a[1], b[0], b[1]);
      if (at.length > 4 * 20000) break;
    }
    shapes.set(id, (sh = { faces, segs: Float64Array.from(at) }));
  }
  return sh;
}

/** A change's outline on screen: x and y of each piece's two ends (NaN where an end is off the map's face). */
const onScreen = new WeakMap<Seeing, Map<string, Float32Array>>();
function screenOf(s: AppStore, v: Seeing, id: string): Float32Array | null {
  const sh = shapeOf(s, id);
  if (!sh) return null;
  let m = onScreen.get(v);
  if (!m) onScreen.set(v, (m = new Map()));
  const key = `${shapesKey}|${id}`;
  let px = m.get(key);
  if (!px) {
    px = new Float32Array(sh.segs.length);
    for (let i = 0; i < sh.segs.length; i += 2) {
      const p = pointOf(v, sh.segs[i], sh.segs[i + 1]);
      px[i] = p ? p[0] : NaN; px[i + 1] = p ? p[1] : NaN;
    }
    m.set(key, px);
  }
  return px;
}

function distToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const u = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - ax - u * dx, py - ay - u * dy);
}

// ---------------------------------------------------------------- what is under the pointer

/** How near a border the pointer must be, in pixels. */
const NEAR = 6;
let scratch: CanvasRenderingContext2D | null = null;

/** Whether History's map takes clicks on borders now: the Select tool, on History, nothing else in hand. */
export function bordersClickable(s: AppStore = store): boolean {
  return s.pageNow() === 'history' && s.mode === 'world' && s.tool === 'select' && !s.pickOrigin && !s.pending && !!s.layerId && !!s.engine;
}

/**
 * (D9018) The change whose front is under a place on the map as it is drawn, whether it moves by the record or because
 * History plays. On the globe: the one that has come to a place within reach of the pointer and not to another.
 */
function frontAt(v: Seeing, p: Pt, s: AppStore): string | null {
  if (!onGlobe(v)) {
    const moving = s.renderer.lastMoves.filter((m) => m.layerId === s.layerId && m.line && m.progress < 1);
    if (!moving.length || typeof document === 'undefined') return null;
    scratch ??= document.createElement('canvas').getContext('2d');
    if (!scratch) return null;
    scratch.lineWidth = 2 * NEAR;
    // (The fronts are kept as drawn, before the map was turned.)
    const known = new Set(landChanges(s).map((c) => c.id)), [x, y] = rotatePoint(p[0], p[1], v.cx, v.cy, -v.rotation);
    return moving.find((m) => known.has(m.effectId) && scratch!.isPointInStroke(m.line!, x, y))?.effectId ?? null;
  }
  const come = new Map<string, boolean>();
  for (let r = 0; r <= NEAR; r += NEAR / 2) for (let k = 0; k < (r ? 12 : 1); k++) {
    const ll = v.at(p[0] + r * Math.cos((k * Math.PI) / 6), p[1] + r * Math.sin((k * Math.PI) / 6));
    if (ll) for (const m of v.drew(ll[0], ll[1])?.movesOn(s.layerId, ll[0], ll[1])?.moves ?? []) { if ((come.get(m.effectId) ?? m.there) !== m.there) return m.effectId; come.set(m.effectId, m.there); }
  }
  return null;
}

/**
 * The change whose border is under a place on the map (null: none): the front of a move under way, the outline of
 * the land of a change under way or made on the day shown; with an event chosen, the land of its changes too.
 */
export function moveAt(v: Seeing, p: Pt, s: AppStore = store): string | null {
  if (!bordersClickable(s)) return null;
  const now = movesNow(s);
  let best = frontAt(v, p, s), bestD = best ? NEAR / 2 : NEAR + 0.01;
  if (!now.length) return best;
  for (const m of now) {
    const px = screenOf(s, v, m.id);
    if (!px) continue;
    for (let i = 0; i < px.length; i += 4) {
      const ax = px[i], ay = px[i + 1], bx = px[i + 2], by = px[i + 3];
      if (!(ax === ax && bx === bx)) continue;
      if (Math.min(ax, bx) - NEAR > p[0] || Math.max(ax, bx) + NEAR < p[0] || Math.min(ay, by) - NEAR > p[1] || Math.max(ay, by) + NEAR < p[1]) continue;
      // (A long piece that wraps round the map's edge is not a line on screen.)
      if (Math.abs(ax - bx) > v.width * 0.6) continue;
      const d = distToSeg(p[0], p[1], ax, ay, bx, by);
      // (Two changes sharing a stretch of border: the one that takes longer is asked about more often; the later wins a tie.)
      if (d < bestD - 0.5 || (d < bestD + 0.5 && best !== null && best !== m.id && d <= NEAR && laterEnd(now, m.id, best))) { best = m.id; bestD = d; }
    }
  }
  if (best) return best;
  // With an event chosen: the land of each of its changes.
  const mine = now.filter((m) => m.ofEvent);
  if (mine.length) {
    const ll = placeOf(v, p[0], p[1]), arr = s.world?.arrangements.get(s.spaceId);
    if (ll && arr) {
      let face = -1;
      try { face = arr.locate(lonLatToVec(ll[0], ll[1])); } catch { face = -1; }
      for (let i = mine.length - 1; i >= 0; i--) if (shapeOf(s, mine[i].id)?.faces.has(face)) return mine[i].id;
    }
  }
  return null;
}
function laterEnd(now: MoveNow[], a: string, b: string): boolean {
  const x = now.find((m) => m.id === a), y = now.find((m) => m.id === b);
  return !!x && !!y && compare(x.end, y.end) > 0;
}

/** The pointer moved over History's map with nothing held: the border under it is lit. Says the pointer's shape (null: as it was). */
export function hoverBorder(v: Seeing, p: Pt): string | null {
  const id = moveAt(v, p);
  if (id !== store.borderMove.hover) store.set({ borderMove: { ...store.borderMove, hover: id } });
  return id ? 'pointer' : null;
}

/** A click on History's map: on a border that moves or was just made, its box opens there (true: the click is taken). */
export function clickBorder(v: Seeing, p: Pt, page: { clientX: number; clientY: number }): boolean {
  const id = moveAt(v, p);
  if (!id) { if (store.borderMove.box) store.set({ borderMove: { ...store.borderMove, box: null } }); return false; }
  const ll = placeOf(v, p[0], p[1]);
  openMoveBox([id], page.clientX, page.clientY, ll ? [ll[0], ll[1]] : undefined, parcelNear(v, p, id));
  return true;
}
/** `at`: the place clicked on the map, so the box can still choose it (what the click did before). `face`: the parcel of the change's land there. */
export function openMoveBox(ids: string[], x: number, y: number, at?: [number, number], face?: number): void {
  store.set({ borderMove: { hover: ids[0] ?? null, box: { ids, x, y, ...(at ? { at } : {}), ...(face !== undefined ? { face } : {}) } } });
}
/** (D9016) The parcel of a change's land at a place on the map, or nearest to it there (a border is clicked from either side). */
function parcelNear(v: Seeing, p: Pt, id: string, s: AppStore = store): number | undefined {
  const arr = s.world?.arrangements.get(s.spaceId), faces = shapeOf(s, id)?.faces;
  if (!arr || !faces) return undefined;
  for (let r = 0; r <= NEAR + 4; r += 2) for (let k = 0; k < (r ? 12 : 1); k++) {
    const ll = placeOf(v, p[0] + r * Math.cos((k * Math.PI) / 6), p[1] + r * Math.sin((k * Math.PI) / 6));
    if (!ll) continue;
    let f = -1;
    try { f = arr.locate(lonLatToVec(ll[0], ll[1])); } catch { continue; }
    if (faces.has(f)) return f;
  }
  return undefined;
}
export function closeMoveBox(): void {
  if (store.borderMove.box || store.borderMove.hover) store.set({ borderMove: { hover: null, box: null } });
}

// ---------------------------------------------------------------- drawn over the map

function trace(ctx: CanvasRenderingContext2D, px: Float32Array, width: number): void {
  ctx.beginPath();
  for (let i = 0; i < px.length; i += 4) {
    const ax = px[i], ay = px[i + 1], bx = px[i + 2], by = px[i + 3];
    if (!(ax === ax && bx === bx) || Math.abs(ax - bx) > width * 0.6) continue;
    ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
  }
}

/** Over History's map: a faint outline round the land of each change of the event chosen; the border under the pointer, or of the box, lit. */
export function drawBorderMoves(ctx: CanvasRenderingContext2D, v: Seeing, s: AppStore = store): void {
  if (s.pageNow() !== 'history' || s.mode !== 'world' || !s.engine || !s.layerId) return;
  const lit = s.borderMove.box?.ids ?? (s.borderMove.hover ? [s.borderMove.hover] : []);
  const now = eventChosen(s) || lit.length ? movesNow(s) : [];
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  let n = 0;
  // (D9008: the map's own switch, "Outline the land of the event chosen".)
  if (mapMoves(s, s.spaceId).outline !== false) for (const m of now) {
    if (!m.ofEvent || lit.includes(m.id) || ++n > 80) continue;
    const px = screenOf(s, v, m.id);
    if (!px) continue;
    trace(ctx, px, v.width);
    ctx.setLineDash([]); ctx.strokeStyle = 'rgba(10,16,24,0.45)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const id of lit) {
    const px = screenOf(s, v, id);
    if (!px) continue;
    trace(ctx, px, v.width);
    ctx.strokeStyle = 'rgba(10,16,24,0.85)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.stroke();
    // What it is, in a line above its land (only while pointed at: the box says it itself).
    if (s.borderMove.box) continue;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < px.length; i += 2) { const x = px[i], y = px[i + 1]; if (x === x) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    const text = tipOf(s, id);
    if (!text || !Number.isFinite(x0)) continue;
    ctx.font = '12px system-ui, -apple-system, "Segoe UI", sans-serif';
    const wd = ctx.measureText(text).width + 14;
    // (D9013) Not over a country's name: beside it.
    const names = onGlobe(v) ? [] : s.renderer.lastLabels.filter((l) => l.drawn !== false && l.w && l.h).map((l) => { const [nx, ny] = rotatePoint(l.x, l.y, v.cx, v.cy, v.rotation); return boxOfName(nx, ny, l.w!, l.h!, (l.angle ?? 0) + v.rotation); });
    const [x, y] = wordsPlace({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, wd, 22, v.width, v.height, names);
    ctx.fillStyle = 'rgba(28,28,28,0.92)'; ctx.fillRect(x, y, wd, 22);
    ctx.strokeStyle = '#505050'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, wd - 1, 21);
    ctx.fillStyle = '#e0e0e0'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + 7, y + 11.5);
  }
  ctx.restore();
}

/** One line on a change's move: whose it is, from when, reached by when. */
export function tipOf(s: AppStore, id: string): string {
  const i = moveInfo(s, id);
  if (!i) return '';
  const who = gainers(s, i.f);
  const span = compare(i.end, i.t) > 0 ? `from ${fmt(i.t)}, reached by ${fmt(i.end)}` : `at once on ${fmt(i.t)}`;
  const under = compare(i.t, s.time) <= 0 && compare(s.time, i.end) < 0;
  return `${under ? 'On its way: ' : ''}${who}, ${span} · click to say how long it takes`;
}

// ---------------------------------------------------------------- one change's move, read and set

export interface MoveInfo {
  f: EffectRow; ev: EventRow; spec: TransitionSpec | null; arrival: Arrival;
  /** When it sets off, when it arrives as history stands, and when it would by itself (Automatic). */
  t: Instant; end: Instant; automatic: Instant;
  /** Recorded as moving. */ moving: boolean;
  /** Drawn by the routines of the overhaul (a change made before it is not, until switched over). */ turn: boolean;
  /** Its length is set by hand and a later change may not cut it short. */ keeps: boolean;
}

/** The map's word on its border moves (border-settings.ts). */
export const mapMoves = (s: AppStore, spaceId: string | null | undefined): BorderMoveSettings => borderMovesOf(spaceId ? s.world?.get('map_space', spaceId) : null);

export function moveInfo(s: AppStore, id: string): MoveInfo | null {
  const f = s.world?.get('effect', id), ev = f ? s.world!.get('event', f.event_id) : undefined;
  if (!f || !ev || !givesLand(f) || !s.engine) return null;
  const spec = parseJSON<TransitionSpec | null>(f.transition, null);
  const a = s.engine.arrivalOf(id), t0 = effectTime(f, ev);
  return {
    f, ev, spec, arrival: arrivalIn(spec), t: a?.t ?? t0, end: a?.end ?? t0, automatic: a?.automatic ?? t0,
    moving: movesSpec(spec), turn: movesSpec(spec) ? inTurn(spec.inTurn) : true, keeps: keepsLength(spec?.keep, mapMoves(s, f.space_id).keepLengths),
  };
}

/** Who gains by a change, in a few words ("West", "West and East", "nobody"). */
export function gainers(s: AppStore, f: EffectRow): string {
  const names: string[] = [];
  for (const [, v] of parseJSON<Resolution>(f.resolution, { set: [] }).set) {
    const n = v ? s.world!.get('entity', v)?.name ?? '(deleted)' : 'nobody';
    if (!names.includes(n)) names.push(n);
  }
  if (!names.length) return 'A change';
  return names.length <= 2 ? names.join(' and ') : `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

/** A change named for a note: whose it is and its day ("West's change of 1 March 1940"). */
export function changeName(s: AppStore, id: string | undefined): string {
  const i = id ? moveInfo(s, id) : null;
  return i ? `${gainers(s, i.f)}'s change of ${fmt(i.t)}` : 'another change';
}

/** (D9008) The way to the switches for the whole map: History's Properties with nothing chosen, their group open and in view. */
export function openMapMoves(): void {
  closeMoveBox();
  if (store.pageNow() !== 'history') store.jumpTo('history');
  const key = 'prop:map:border-moves';
  if (store.collapsed.includes(key)) store.toggleCollapsed(key);
  store.set({ selection: null, multi: null });
  store.openPanel('properties');
  let tries = 0;
  const look = (): void => {
    const el = document.querySelector<HTMLElement>('[data-testid="group-map:border-moves"]');
    if (!el) { if (++tries < 20) requestAnimationFrame(look); return; }
    el.scrollIntoView({ block: 'nearest' });
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 900);
  };
  requestAnimationFrame(look);
}

/** Tell these changes when they arrive: one step for Undo. */
export function setArrival(ids: string[], a: Arrival): void {
  const w = store.world;
  if (!w) return;
  const items: Array<[string, TransitionSpec | null]> = [];
  for (const id of ids) { const f = w.get('effect', id); if (f) items.push([id, withArrival(parseJSON<TransitionSpec | null>(f.transition, null), a)]); }
  if (!items.length) return;
  const what = a.kind === 'auto' ? 'arrives by itself' : a.kind === 'never' ? 'at once, it never moves' : a.kind === 'later' ? `arrives later by ${spanWords(a.n, a.unit)}` : a.kind === 'for' ? `arrives after ${spanWords(a.n, a.unit)}` : 'arrives on a date';
  store.execute((wd) => cmd.setEffectTransitions(wd, items, `${items.length === 1 ? 'A change' : `${items.length} changes`}: ${what}`));
}

/** The tick "a later change may not cut it short", for changes with a length set by hand. */
export function setKeep(ids: string[], keep: boolean): void {
  const w = store.world;
  if (!w) return;
  const items: Array<[string, TransitionSpec | null]> = [];
  for (const id of ids) {
    const spec = parseJSON<TransitionSpec | null>(w.get('effect', id)?.transition ?? '', null);
    if (movesSpec(spec) && byHand(arrivalIn(spec))) items.push([id, withKeep(spec, keep)]);
  }
  if (items.length) store.execute((wd) => cmd.setEffectTransitions(wd, items, keep ? 'A later change may not cut it short' : 'A later change may cut it short'));
}

/** (D9017) The tick "On its own date instead": the changes do not wait behind a longer move still on its way. */
export function setAlone(ids: string[], alone: boolean): void {
  const w = store.world;
  if (!w) return;
  const items: Array<[string, TransitionSpec | null]> = [];
  for (const id of ids) { const f = w.get('effect', id); if (f) items.push([id, withAlone(parseJSON<TransitionSpec | null>(f.transition, null), alone)]); }
  if (items.length) store.execute((wd) => cmd.setEffectTransitions(wd, items, alone ? 'On its own date, without waiting' : 'Waits behind a longer move'));
}

/** An older change recorded as moving, switched over to the new routine by hand, or back. */
export function setRoutine(id: string, turn: boolean): void {
  const spec = parseJSON<TransitionSpec | null>(store.world?.get('effect', id)?.transition ?? '', null);
  if (!movesSpec(spec)) return;
  store.execute((wd) => cmd.setEffectTransitions(wd, [[id, withRoutine(spec, turn)]], turn ? 'A change moves the new way' : 'A change moves as it did before'));
}

let playFrame = 0;
/** Play one move on the map: the date runs from the day it sets off to the day it arrives, in a few seconds. */
export function playMove(id: string): boolean {
  const a = store.engine?.arrivalOf(id, false);
  // (D9006) A change that arrives on its date moves as it does while History plays, the date standing.
  if (a && compare(a.end, a.t) <= 0 && !store.engine!.neverMoves(id)) return playPlainMove(id, a.t);
  if (!a || compare(a.end, a.t) <= 0) return false;
  store.stopPlay();
  cancelAnimationFrame(playFrame);
  const span = diffMs(a.t, a.end), start = performance.now(), took = 3000;
  const step = (now: number): void => {
    const u = Math.min(1, (now - start) / took);
    if (u >= 1) { store.setTime(a.end); return; }
    store.setTime(addMs(a.t, Math.round(span * u)), true);
    playFrame = requestAnimationFrame(step);
  };
  store.setTime(a.t);
  playFrame = requestAnimationFrame(step);
  return true;
}

// ---------------------------------------------------------------- notes in place of glitches

type Seen = { effectId: string; note: string; by?: string; faces?: readonly number[] };
let seen: Seen[] = [], seenSig = '';
/** (D9030) What waited for an event's own time when History last played: said, with the way out of it, for as long as the history is the same, also when it has long set off. */
let waited: { of: string; playing: boolean; notes: Map<string, Seen> } = { of: '', playing: false, notes: new Map() };
const historyNow = (s: AppStore): string => `${s.engine?.revision}|${s.spaceId}|${s.layerId}`;
const waitedFor = (s: AppStore, id: string): Seen | undefined => (waited.of === historyNow(s) ? waited.notes.get(id) : undefined);
const watchers = new Set<() => void>();
/** After each picture of History's map: what its border moves said of themselves (the renderer's `lastMoveNotes`). */
export function sawMoveNotes(all: readonly Seen[]): void {
  if (placeWatchers.size) setTimeout(() => { for (const f of placeWatchers) f(); }, 0);
  // (D9006: that a move keeps its run's pace, or is shown in a film's flow, is no note for the user; nor, D9008, that it is given the time to be seen.)
  const notes = all.filter((n) => n.note !== 'pace' && n.note !== 'behind' && n.note !== 'quick'), of = historyNow(store), playing = store.historyPlay.on;
  if (waited.of !== of || (playing && !waited.playing)) waited = { of, playing, notes: new Map() };
  waited.playing = playing;
  for (const n of notes) if (n.note === 'until over') waited.notes.set(n.effectId, { ...n });
  const sig = notes.map((n) => `${n.effectId}|${n.note}|${n.by ?? ''}|${n.faces ? `${n.faces.length}.${n.faces[0]}` : ''}`).join(';');
  if (sig === seenSig) return;
  seenSig = sig; seen = notes.map((n) => ({ ...n }));
  // (Told after the picture, not within it.)
  setTimeout(() => { for (const f of watchers) f(); }, 0);
}
const watch = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; };
/** The notes of the picture shown, kept up as the map is drawn. */
export function useSeenNotes(): readonly Seen[] {
  return useSyncExternalStore(watch, () => seen);
}

const placeWatchers = new Set<() => void>();
const watchPlace = (f: () => void) => { placeWatchers.add(f); return () => { placeWatchers.delete(f); }; };
/** (D9018) Whose land is seen at a place of the map (null: nobody's), kept up as the map is drawn: it changes as a border passes. */
export function useOwnerSeen(lon: number, lat: number): string | null { return useSyncExternalStore(watchPlace, () => store.ownerSeen(lon, lat)); }

/** A note of the picture in plain words. */
export function noteWords(s: AppStore, n: Seen): string {
  const by = changeName(s, n.by);
  switch (n.note) {
    case 'at once': return 'Shown at once on this date: no front could be made for it.';
    case 'coast': return 'Starts from the coast: no shared border.';
    case 'last land': return 'Starts from the coast nearest to the land its owner still shows.';
    case 'waits': return 'Waits at the border until the move beside it has arrived there.';
    case 'holds': return 'A part of it waits at the border until the move beside it has arrived there; the rest goes on.';
    case 'waits long': return `Waits behind ${by}, still on its way: each place goes on when that one has arrived there, so this one arrives later.`;
    case 'held': return 'Goes on its own date: the move beside it takes longer, so it does not wait for that one.';
    case 'over': return `${by} is drawn over it where that front has passed; this one goes on beneath to its own end, as you set it.`;
    case 'until over': return `Sets off when ${by} has arrived: an event with a time of its own on the screen is shown whole, and what follows on from it waits.`;
    case 'again': return `Its land is being taken by the same owner already (${by}): nothing starts again.`;
    case 'overrules': return `Wins over ${by}, recorded for the same moment.`;
    case 'once': return 'In this film it moves as it was recorded, once.';
    default: return '';
  }
}

/** Whether a later change takes some of an earlier one's land, or land beside it for one of its gainers. */
function meets(s: AppStore, id: string, later: string): boolean {
  const mine = shapeOf(s, id)?.faces, arr = s.world?.arrangements.get(s.spaceId), en = s.engine;
  if (!mine || !arr || !en) return true;
  const gains = new Set(en.landsOf(id).map((l) => l.value ?? '')), topo = arr.topology();
  for (const l of en.landsOf(later)) for (const f of l.faces) {
    if (mine.has(f)) return true;
    if (!gains.has(l.value ?? '')) continue;
    for (const c of topo.facesCycles.get(f) ?? []) for (const h of topo.cycles.get(c) ?? []) { const sg = arr.segments.get(h >> 1); if (sg && mine.has(sg.left_face === f ? sg.right_face : sg.left_face)) return true; }
  }
  return false;
}

/** A note that holds whatever date is shown: a length set by hand still under way when a change that follows on from it sets off. */
export interface HeldNote { effectId: string; at: Instant; end: Instant; others: string[]; text: string }
let heldKey = '', held: HeldNote[] = [];
export function heldNotes(s: AppStore = store): HeldNote[] {
  const en = s.engine;
  if (!en || !s.layerId) return [];
  const key = `${en.revision}|${s.spaceId}|${s.layerId}`;
  if (key === heldKey) return held;
  const out: HeldNote[] = [], all = landChanges(s), done = new Set<string>();
  for (const a of en.handMoves(s.layerId)) {
    if (done.has(a.effectId) || compare(a.end, a.t) <= 0) continue;
    const next = en.followerOf(s.spaceId, s.layerId, a);
    if (!next || compare(next, a.end) >= 0) continue;
    done.add(a.effectId);
    // (Of the changes of that moment those on its land, or beside it for the same owner: what lies elsewhere has no part in it.)
    const others = all.filter((c) => compare(c.t, next) === 0 && c.id !== a.effectId && meets(s, a.effectId, c.id)).map((c) => c.id);
    const months = Math.max(1, Math.round(diffMs(next, a.end) / 86400000 / 30.44));
    const long = months >= 24 ? spanWords(Math.round(months / 12), 'year') : diffMs(next, a.end) < 45 * 86400000 ? spanWords(Math.max(1, Math.round(diffMs(next, a.end) / 86400000)), 'day') : spanWords(months, 'month');
    const text = `Still on its way for ${long} when ${others.length ? changeName(s, others[0]) : `a change of ${fmt(next)}`} sets off (it arrives on ${fmt(a.end)}, as you set it). The later one waits at its border, or is drawn over it; nothing jumps.`;
    out.push({ effectId: a.effectId, at: next, end: a.end, others, text });
  }
  heldKey = key; held = out;
  return out;
}

/**
 * (D9016) Whether a note of the picture holds for a change as it is asked about. A change in several parts (a country with
 * an island) has a front for each, and each says its own: at a place clicked the part there counts; else what is true of
 * most of the change's land. (That Corsica is taken from its coast is no word on France.)
 */
function speaksFor(s: AppStore, id: string, n: Seen, picture: readonly Seen[], face: number | undefined): boolean {
  if (!n.faces) return true;
  if (face !== undefined) return n.faces.includes(face);
  const arr = s.world?.arrangements.get(s.spaceId), all = shapeOf(s, id)?.faces;
  if (!arr || !all?.size) return true;
  let its = 0, whole = 0;
  try {
    for (const m of picture) if (m.effectId === id && m.note === n.note) for (const f of m.faces ?? []) its += arr.faceArea(f);
    for (const f of all) whole += arr.faceArea(f);
  } catch { return true; }
  return its > 0.5 * whole;
}

/** (D9017) Whether the way out of waiting is to be offered for a change: it waits behind a longer move (in the picture shown, or by the record), or it was told not to. */
export function waitsBehind(s: AppStore, id: string, picture: readonly Seen[]): boolean {
  if (s.engine?.goesAlone(id) || waitedFor(s, id)) return true;
  return picture.some((n) => n.effectId === id && (n.note === 'waits long' || n.note === 'until over')) || heldNotes(s).some((h) => h.others.includes(id) && sameGainer(s, h.effectId, id));
}
const sameGainer = (s: AppStore, a: string, b: string): boolean => { const g = new Set(s.engine!.landsOf(a).map((l) => l.value ?? '')); return s.engine!.landsOf(b).some((l) => l.value !== null && g.has(l.value)); };

/** Every note on a change: those that hold on any date, then those of the picture shown (`face`: the parcel of its land asked about). */
export function notesOf(s: AppStore, id: string, picture: readonly Seen[], face?: number): string[] {
  const out: string[] = [], shown = picture.filter((n) => n.effectId === id && speaksFor(s, id, n, picture, face));
  for (const h of heldNotes(s)) {
    if (h.effectId === id) out.push(h.text);
    // (Not twice: where the picture shown says it more closely, that alone.)
    else if (h.others.includes(id) && !shown.some((n) => (n.note === 'waits long' && n.by === h.effectId) || n.note === 'held')) out.push(`Sets off while ${changeName(s, h.effectId)} is still on its way (until ${fmt(h.end)}, as you set it): ${s.engine?.goesAlone(id) ? 'it does not wait for that one, as you ticked' : 'it waits at that border, or is drawn over it'}.`);
  }
  const before = waitedFor(s, id);
  for (const n of before ? [...shown, before] : shown) { const t = noteWords(s, n); if (t && !out.includes(t)) out.push(t); }
  return out;
}
