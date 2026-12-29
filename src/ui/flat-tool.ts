// The Build tool of a flat map (D381) on the map: what a press, a drag, a click, a double-click and the keys do in each
// step of the build bar, choosing and moving things with Select, and what is shown while drawing.
import { useKinds, kindOfThing, meetsOf } from '../domain/flat-kinds.ts';
import { GROUND_LEVEL, BUILD_STEPS, MAKE_STEPS, HELP_STEPS } from '../domain/flat.ts';
import type { World } from '../world-model/world.ts';
import { controlsKey } from './keys.ts';
import { barPlace } from './chosen-bar.ts';
import { store } from './store.ts';
import type { View } from '../render-engine/camera.ts';
import { rotatePoint } from '../render-engine/camera.ts';
import { planXform, symbolPx, paletteOf, heightColour } from '../render-engine/flat-draw.ts';
import { skylineOf, skylineOnMap, heightStep, type SkylineMade } from '../domain/flat-skyline.ts';
import { spreadOf, spreadOnMap, type SpreadMade } from '../domain/flat-spread.ts';
import { builtIn, goneFrom, stoodIn } from '../domain/flat-years.ts';
import { flatOf, flatIn, frameOf, useYear, thingsOf, thingsIn, packedNear, thingById, shownThing, radiusOf, addThings, updateThing, removeThings, type Thing, type NewThing, type FlatSettings } from '../domain/flat.ts';
import { heightsOf, heightAt, beginStroke, strokeTo, commitStroke, showStroke, type GroundStroke, lakeOutline, riverBed, carveAlong, writeTiles, spillLevel, waterMisfits, FIT_ROUGH } from '../domain/flat-ground.ts';
import { paintOf, denseAt, builtAt, painted, paintDense } from '../domain/flat-paint.ts';
import { lotsOf, divideOnMap, cutOnMap, type Divided } from '../domain/flat-divide.ts';
import { likeThere } from '../domain/flat-like.ts';
import { toggleGate, ringDistance, insetRing } from '../domain/flat-walled.ts';
import { stripAlong, stripOnMap, stripRoom, drySide, toShore, STRIP_TEMPLATES, type StripMade } from '../domain/flat-strip.ts';
import { SITE_TEMPLATES, siteIn, siteOnMap, type SiteMade } from '../domain/flat-site.ts';
import { fillArea, fillOnMap, joinEnds, templateOf, sameRecipe, plainRing, fillsOf, fillAt, fillThings, takeOutFill, changeFillOnMap, fillGoes, type FillMade, type Recipe, type Filled } from '../domain/flat-fill.ts';
import { townTried, TOWN_PREVIEW_ALL } from '../domain/flat-town-map.ts';
import { townDefaults, TOWN_VERSION, type TownNumbers } from '../domain/flat-town.ts';
import { roadClass, coverOf, buildingClass, nameKind, smoothRoad, riverOutline, pointInRing, nearestOnLine, bboxOf, streetGrid, rectRing, housesAlong, fillBlock, blockAt, lineUp, streetDirection, snapToRoad, sizeForMap, seedOf } from '../domain/flat-things.ts';
import { squaredBox } from '../domain/flat-town-look.ts';
import { Tx } from '../world-model/world.ts';
import { layoutLines, layoutGround, layoutKind, layOut, ringCentre, type LayoutAsk, type LayoutMade } from '../domain/flat-layout.ts';
import { riverGround, riverWay } from '../domain/flat-river.ts';
import { layoutNumbersFor, rememberStep, groundBrushNow, groundFits, type Seen } from './flat-tool-state.ts';
import { carryOn } from '../domain/flat-carry.ts';
import { keepLake, lakeShore } from '../domain/flat-lake.ts';
import { keepLive, keepForm, reshape, standing, type KeptStroke, type FormAsk } from '../domain/flat-reform.ts';
import type { BuildStep } from '../domain/flat.ts';
import { thingsInBox, thingsByIds, transformThings, transformed, type Xf, copyThings, boxOfThings, stampById, stampThings, placeStamp, stampOf, type Stamp } from '../domain/flat-stamps.ts';
import { repeatPlacements, repeatGround, repeatThings, repeatOnMap, stampRoom, stampSides, type Placement, type RepeatPlace, type RepeatAsk } from '../domain/flat-repeat.ts';
import { KIND_GROUP, type FlatKind } from '../domain/flat.ts';
import { connectGround, connectWay, connectBox, connectOnMap, type ConnectWay } from '../domain/flat-connect.ts';
import { overWater } from '../domain/flat-kinds.ts';
import { setFlat, type Guide } from '../domain/flat.ts';
import { snapToGuides, symmetryOf, opPoints, bearingOf } from '../domain/flat-guides.ts';
import { imageNow, videoNow, preloadImages, prepareVideos } from '../render-engine/assets.ts';
import { uiFont } from './ui-font.ts';
import { drawSizing, sizeCursor, sizeDown, sizeEscape, sizeMove, sizeUp, sizing } from './flat-size-tool.ts';
import { drawRefit } from './flat-refit-tool.ts';
import { drawTown, townDown, townEnter, townEscape, townMove, townOutline, townUp } from './flat-town-tool.ts';

type Pt = [number, number];
/** (D8056) A building dragged from `a` to `b`: squared to the street within 60 m of its middle, its size as dragged (the preview and the thing made alike). */
const boxDragged = (a: Pt, b: Pt) => squaredBox(a, b, streetDirection(store.world!, store.spaceId, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 60) ?? 0);
let redraw: () => void = () => {};
/** The map view asks to be drawn again through this. */
export function setFlatRedraw(f: () => void): void { redraw = f; }
export const redrawFlat = (): void => redraw();

// (The settings as they stand in the year shown, D424: the sea at that year's level. Nothing here writes the sea back.)
const flatHere = () => { const sp = store.world?.get('map_space', store.spaceId); if (sp?.kind !== 'plane') return null; const year = store.renderer?.flatPainter.year ?? null; useYear(year); return { sp, f: flatIn(flatOf(sp)!, year) }; };

/** A place on the view (its own pixels, turned as the view is) in plan metres. */
export function toPlan(view: View, p: Pt): Pt | null {
  const sp = store.world?.get('map_space', store.spaceId);
  if (!sp) return null;
  const [ux, uy] = rotatePoint(p[0], p[1], view.cx, view.cy, -view.rotation);
  const x = planXform(view, radiusOf(sp));
  return [(ux - x.e) / x.a, (x.f - uy) / x.a];
}
/** Plan metres on the view (unturned pixels: the overlay turns with the view). */
export function toScreen(view: View, x: number, y: number): Pt {
  const sp = store.world!.get('map_space', store.spaceId)!;
  const t = planXform(view, radiusOf(sp));
  const q = rotatePoint(t.e + x * t.a, t.f - y * t.a, view.cx, view.cy, view.rotation);
  return [q[0], q[1]];
}
/** (D8017) The part of the map in view and the metres a pixel shows: a small brush from near makes a fine stroke by it. */
function nearOf(view: View): { box: [number, number, number, number]; mpp: number } | null {
  const ps = [toPlan(view, [0, 0]), toPlan(view, [view.width, 0]), toPlan(view, [0, view.height]), toPlan(view, [view.width, view.height])];
  if (ps.some((p) => !p)) return null;
  const xs = ps.map((p) => p![0]), ys = ps.map((p) => p![1]);
  return { box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], mpp: metresPerPx(view) };
}
export const metresPerPx = (view: View) => { const sp = store.world!.get('map_space', store.spaceId)!; return 1 / planXform(view, radiusOf(sp)).a; };

// ------------------------------------------------------------------------------------------------ choosing

/** The thing under a place of the view: names and symbols first, then buildings, roads, water, pictures, land. */
/**
 * Add things to the map worked on. On a map with levels of its own they go on the level in front (D393), but for a
 * thing whose kind has a level of its own, and one that was given a level.
 */
function onLevel(world: World, things: NewThing[]): NewThing[] {
  // (Working in a year, D422: what is made is built in the year the timeline shows.)
  const year = workYear();
  if (year !== null) things = builtIn(things, year);
  const f = flatHere()?.f;
  if (!f || !f.levels.length || f.front === GROUND_LEVEL) return things;
  useKinds(world);
  return things.map((t) => (t.props?.lvl !== undefined || kindOfThing({ kind: t.kind, props: t.props ?? {} })?.level ? t : { ...t, props: { ...(t.props ?? {}), lvl: f.front } }));
}
/** The year worked in (D422): the timeline's, when "work in this year" is on; else none. */
export function workYear(): number | null { return store.flatFromYear && flatHere() ? store.renderer?.flatPainter.year ?? null : null; }
/**
 * Delete things of the map worked on, in one step: working in a year, they are gone from that year on and not
 * erased (those made that very year are). Says what happened; returns whether anything did.
 */
export function deleteFlat(ids: readonly string[]): boolean {
  if (!ids.length) return false;
  const year = workYear();
  let done = false;
  if (year === null) { store.execute((w) => { const r = removeThings(w, [...ids]); done = true; return r; }); return done; }
  const r = store.execute((w) => { const q = goneFrom(w, store.spaceId, ids, year); done = true; return q; });
  if (done && r && r.gone) store.result(`Gone from ${year}, not erased: ${r.gone.toLocaleString('en')} thing${r.gone === 1 ? '' : 's'}. In the years before, ${r.gone === 1 ? 'it stands' : 'they stand'} as ever.`);
  return done;
}
function addOnLevel(world: World, things: NewThing[], label?: string) { return addThings(world, store.spaceId, onLevel(world, things), label); }
/** (Bringing in, the flat maps' later step 2) Things from a file, as anything made here: in the year worked in, on the level in front. */
export const ontoHere = (world: World, things: NewThing[]): NewThing[] => onLevel(world, things);

export function flatThingAt(view: View, p: Pt): string | null { return flatThingsAt(view, p, true)[0] ?? null; }
/** (citybuild-37) Every thing under a place of the view, the one a click takes first, then the next (a house, its lot, the land). */
export function flatThingsAt(view: View, p: Pt, first = false): string[] {
  const here = flatHere();
  if (!here) return [];
  const q = toPlan(view, p);
  if (!q) return [];
  const out: string[] = [];
  const [ux, uy] = rotatePoint(p[0], p[1], view.cx, view.cy, -view.rotation);
  const mpp = metresPerPx(view), tol = 5 * mpp;
  // (The things kept singly, and those of the squares under the pointer, D391: last, so that what was drawn by hand
  // over a city's made things is chosen first.)
  const things = thingsIn(store.world!, store.spaceId, [q[0] - tol, q[1] - tol, q[0] + tol, q[1] + tol]).filter((t) => shownThing(here.f, t) && !here.f.layers.find((l) => l.id === t.layer)?.locked && store.renderer.flatPainter.seen(here.f, t) && store.renderer.flatPainter.inFront(here.f, t));
  for (const n of store.renderer.flatPainter.lastNames) if (ux >= n.box[0] && ux <= n.box[2] && uy >= n.box[1] && uy <= n.box[3] && things.some((t) => t.id === n.id)) { if (first) return [n.id]; out.push(n.id); break; }
  const x = planXform(view, radiusOf(here.sp));
  const order: Array<(t: Thing) => boolean> = [
    (t) => t.kind === 'symbol' && Math.hypot(t.geom[0] - q[0], t.geom[1] - q[1]) <= (symbolPx(t, x) / 2 + 3) * mpp,
    (t) => t.kind === 'picture' && !!t.props.pin && Math.hypot(t.geom[0] - q[0], t.geom[1] + 12 * mpp - q[1]) <= 10 * mpp,
    (t) => t.kind === 'building' && pointInRing(t.geom, q[0], q[1]),
    (t) => t.kind === 'road' && nearestOnLine(smoothRoad(t), q[0], q[1]).d <= Math.max(tol, Number(t.props.width ?? roadClass(t.props.cls).width) / 2),
    (t) => t.kind === 'river' && (pointInRing(riverOutline(t), q[0], q[1]) || nearestOnLine(t.geom, q[0], q[1]).d <= tol),
    (t) => t.kind === 'lake' && pointInRing(t.geom, q[0], q[1]),
    (t) => t.kind === 'picture' && t.props.on !== 'screen' && !t.props.pin && insidePicture(t, q),
    (t) => t.kind === 'area' && pointInRing(t.geom, q[0], q[1]),
  ];
  for (const test of order) {
    // (The topmost: the last made.)
    for (let i = things.length - 1; i >= 0; i--) { const t = things[i]; const b = bboxOf(t); if (q[0] < b[0] - tol || q[0] > b[2] + tol || q[1] < b[1] - tol || q[1] > b[3] + tol) continue; if (!out.includes(t.id) && test(t)) { if (first) return [t.id]; out.push(t.id); } }
  }
  return out;
}
function insidePicture(t: Thing, q: Pt): boolean {
  // (Turned clockwise as the map shows it, D386: on the plan, whose y runs north, that is the other way round.)
  const a = (Number(t.props.rot ?? 0) * Math.PI) / 180, dx = q[0] - t.geom[0], dy = q[1] - t.geom[1];
  const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(lx) <= Number(t.props.w ?? 100) / 2 && Math.abs(ly) <= Number(t.props.h ?? 100) / 2;
}
const chosen = (): Thing | null => (store.selection?.kind === 'flat' ? thingById(store.world!, store.selection.id) ?? null : null);

// Many chosen at once (D396): read once for each change of the choice or of the map.
let manyKept: { ids: string[]; world: World; rev: string; things: Thing[]; boxes: Array<[number, number, number, number]>; set: Set<string> } | null = null;
function many() {
  const w = store.world!, ids = store.flatMany, rev = `${w.tableRevision('flat_thing')}/${w.tableRevision('flat_chunk')}/${store.spaceId}`;
  if (manyKept && manyKept.ids === ids && manyKept.world === w && manyKept.rev === rev) return manyKept;
  const here = flatHere();
  const things = ids.length && here ? thingsByIds(w, ids).filter((t): t is Thing => !!t && here.f.layers.some((l) => l.id === t.layer)) : [];
  manyKept = { ids, world: w, rev, things, boxes: things.map((t) => bboxOf(t)), set: new Set(things.map((t) => t.id)) };
  return manyKept;
}
/** The things chosen together on the flat map viewed (those still there). */
export const flatManyThings = (): readonly Thing[] => (store.flatMany.length ? many().things : []);
/** Choose these: none, one (as a click chooses it) or many. */
export function chooseFlat(ids: readonly string[]): void {
  const u = [...new Set(ids)];
  if (u.length <= 1) store.set({ flatMany: [], selection: u.length ? { kind: 'flat', id: u[0] } : store.selection?.kind === 'flat' ? null : store.selection });
  else store.set({ flatMany: u, selection: null, multi: null });
  redraw();
}
/** Ctrl+A (D497): everything Select may choose on the flat map viewed (false: no flat map here). */
export function chooseAllFlat(): boolean {
  const here = flatHere();
  if (!here || store.pageNow() !== 'map') return false;
  const w = store.world!, all: [number, number, number, number] = [-1e12, -1e12, 1e12, 1e12];
  // (A whole city is millions of things, never all held at once.)
  const n = packedNear(w, store.spaceId, all) + thingsOf(w, store.spaceId).length;
  if (n > 20000) { store.toast(`Too many things to choose at once (${n.toLocaleString('en-GB')}): hold Shift and drag a box round a part.`, 'info'); return true; }
  chooseFlat(thingsInBox(w, store.spaceId, all, choosable()));
  return true;
}
/** What Select may choose: shown, in front, not on a locked layer. */
function choosable(): (t: Thing) => boolean {
  const here = flatHere()!, p = store.renderer.flatPainter;
  return (t) => shownThing(here.f, t) && !here.f.layers.find((l) => l.id === t.layer)?.locked && p.seen(here.f, t) && p.inFront(here.f, t);
}

// ------------------------------------------------------------------------------------------------ the pointer

type Drag =
  | { kind: 'none' }
  | { kind: 'centre' }
  | { kind: 'stroke'; points: Pt[] }
  /** (D8006) A press that may become a free-hand line: the draft before it, and how far it has gone (px). */
  | { kind: 'free'; points: Pt[]; before: number[]; moved: number }
  | { kind: 'box'; from: Pt; to: Pt }
  | { kind: 'move'; id: string; from: Pt; to: Pt; moved: number; at?: Pt }
  | { kind: 'turn' | 'size'; ids: string[]; about: Pt; from: Pt; to: Pt }
  | { kind: 'along'; from: Pt; to: Pt; moved: number }
  | { kind: 'pick'; from: Pt; to: Pt; at: Pt; moved: number }
  | { kind: 'radius'; from: Pt }
  | { kind: 'reach'; index: number }
  | { kind: 'side'; from: Pt }
  | { kind: 'peak'; index: number }
  | { kind: 'guide'; from: Pt; to: Pt }
  | { kind: 'move-many'; from: Pt; to: Pt; moved: number }
  | { kind: 'point'; id: string; index: number; to: Pt }
  /** Town's brush, or its centre (D8037: flat-town-tool.ts). */
  | { kind: 'town' };
let drag: Drag = { kind: 'none' };
let cursor: Pt | null = null;
/** Where the pointer was last, on the view (for the key that picks up the kind under it). */
let pointer: { view: View; p: Pt } | null = null;

/** Alt held at the press: the pen is free of the guides until it is let go. */
let free = false;

// (D525) The keys held now (Alt: the pen free, a corner's shape without it; Ctrl: Select's hand within a drawing tool),
// and where the pointer is on the screen, heard by the window, so what is shown follows them without a click.
let altHeld = false, ctrlHeld = false;
let screenAt: { x: number; y: number } | null = null;
if (typeof window !== 'undefined') {
  const mods = (e: KeyboardEvent | PointerEvent) => { const a = e.altKey, c = e.ctrlKey || e.metaKey; if (a !== altHeld || c !== ctrlHeld) { altHeld = a; ctrlHeld = c; if (flatHere()) redraw(); } };
  window.addEventListener('keydown', mods, true);
  window.addEventListener('keyup', mods, true);
  window.addEventListener('pointermove', (e) => { screenAt = { x: e.clientX, y: e.clientY }; mods(e); }, true);
  window.addEventListener('blur', () => { altHeld = false; ctrlHeld = false; });
}

/**
 * (flatcity-93) A message about a click on the map, said by the pointer where the eye is (not in the corner over the
 * timeline): drawn on the map beside the place clicked for as long as it takes to read, and kept in the messages' list.
 */
let note: { text: string; at: Pt; until: number } | null = null;
let noteTimer: ReturnType<typeof setTimeout> | null = null;
export function tell(text: string, _kind?: string): void {
  void _kind;
  const at = cursor ?? (pointer ? toPlan(pointer.view, pointer.p) : null);
  if (!at) { store.toast(text, 'info'); return; }
  const ms = Math.min(9000, 2500 + text.length * 45);
  note = { text, at, until: Date.now() + ms };
  store.logMessage(text, 'info');
  if (noteTimer) clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { note = null; redraw(); }, ms);
  redraw();
}
/** (flatcity-93) The message by the pointer, for a test. */
export const flatNote = (): string | null => (note && note.until > Date.now() ? note.text : null);

/**
 * (citybuild-4, -5) What a click would take, lit before the click: with Select, the thing under the pointer; with
 * Along a road and Repeat's "One on the map", the road under it; with a maker's "click a block or a place", the block
 * or area a click takes (worked out once the pointer rests: finding a block is some work), or why there is none.
 */
let hover: { key: string; outline?: number[]; closed?: boolean; why?: string; at?: Pt } | null = null;
let restTimer: ReturnType<typeof setTimeout> | null = null;
/** (citybuild-15) The pointer is over a thing whose kind I would pick up. */
let overThing = false;
/** The step's "click takes a block or a place" mode, if it is in hand. */
function blockPickStep(): 'fill' | 'site' | 'divide' | 'buildings' | null {
  const t = store.flatTool;
  if (store.tool !== 'build' || store.flatDraft.length) return null;
  if (t.step === 'fill' && t.fill.pick && !t.fill.paint) return 'fill';
  if (t.step === 'site' && t.site.pick) return 'site';
  if (t.step === 'divide' && t.divide.way === 'lots') return 'divide';
  if (t.step === 'buildings' && t.buildings.mode === 'block' && t.buildings.pick !== false) return 'buildings';
  return null;
}
/** The road nearest a place within the reach a click takes it from (Along a road), or none. */
function roadNear(q: Pt, mpp: number): { t: Thing; d: number } | null {
  const near = Math.max(30, 20 * mpp);
  const road = thingsIn(store.world!, store.spaceId, [q[0] - near, q[1] - near, q[0] + near, q[1] + near]).filter((t) => t.kind === 'road').map((t) => ({ t, d: nearestOnLine(smoothRoad(t), q[0], q[1]).d })).sort((a, b) => a.d - b.d)[0];
  return road && road.d <= near ? road : null;
}
/** The block or area a click at q would take in the step in hand (as the click itself finds it). */
function placeAt(view: View, p: Pt, q: Pt, step: 'fill' | 'site' | 'divide' | 'buildings'): number[] | null {
  const w = store.world!, id = step === 'buildings' ? null : flatThingAt(view, p), t = id ? thingById(w, id) : null;
  const area = t && t.kind === 'area' && t.geom.length >= 6 ? t.geom : null;
  if (step === 'site' && area) return area;
  for (const reach of step === 'buildings' ? [320] : BLOCK_REACHES) {
    const ring = blockAt(w, store.spaceId, q[0], q[1], reach);
    if (!ring) continue;
    const plain = plainRing(ring, Math.max(1.2, reach / 400));
    return area && step !== 'buildings' && areaOfRing(area) < areaOfRing(plain) ? area : plain;
  }
  return area;
}
function hoverNow(view: View, p: Pt, q: Pt): void {
  const mpp = metresPerPx(view);
  const was = hover?.key ?? '';
  hover = null;
  if (drag.kind !== 'none') { if (was) redraw(); return; }
  // With Select (or Ctrl held in a drawing tool): the thing a click would choose.
  if (store.tool === 'select' || (store.tool === 'build' && ctrlHeld)) {
    const id = flatThingAt(view, p), t = id ? thingById(store.world!, id) : null;
    if (t && t.id !== chosen()?.id && !(store.flatMany.length && many().set.has(t.id))) hover = { key: `t:${t.id}`, outline: t.kind === 'road' ? smoothRoad(t) : t.geom, closed: t.kind === 'area' || t.kind === 'building' || t.kind === 'lake', ...(t.kind === 'symbol' || t.kind === 'name' || t.kind === 'picture' ? { at: [t.geom[0], t.geom[1]] as Pt } : {}) };
  } else if (store.tool === 'build') {
    const ft = store.flatTool;
    overThing = !store.flatDraft.length && ['roads', 'land', 'buildings', 'names', 'symbols', 'water'].includes(ft.step) && !!flatThingAt(view, p);
    const roadPick = (ft.step === 'buildings' && ft.buildings.mode === 'along') || (ft.step === 'repeat' && ft.repeat.where === 'line' && ft.repeat.pick && !store.flatDraft.length) || (ft.step === 'strip' && !store.flatDraft.length && !altHeld) || (ft.step === 'names' && !altHeld);
    if (roadPick) {
      const r = ft.step === 'names' ? (() => { const id = flatThingAt(view, p), t = id ? thingById(store.world!, id) : null; return t && (t.kind === 'road' || t.kind === 'river') ? { t, d: 0 } : null; })() : ft.step === 'strip' ? (() => { const id = flatThingAt(view, p), t = id ? thingById(store.world!, id) : null; return t && t.kind === 'road' ? { t, d: 0 } : null; })() : roadNear(q, mpp);
      if (r) hover = { key: `r:${r.t.id}`, outline: r.t.kind === 'road' ? smoothRoad(r.t) : r.t.geom, closed: false };
    }
    const step = blockPickStep();
    if (step) {
      if (restTimer) clearTimeout(restTimer);
      // (Worked out once the pointer rests a moment, so moving over the map stays smooth.)
      restTimer = setTimeout(() => {
        if (blockPickStep() !== step || !cursor) return;
        const ring = placeAt(view, p, q, step);
        hover = ring ? { key: `b:${ring.length}:${ring[0]}`, outline: ring, closed: true } : { key: `n:${q[0]}`, why: step === 'site' ? 'No closed place here: an area of land, or streets or water all round (up to some 2 km); else "Draw the outline"' : 'No block here: the streets round it leave a gap, or it is more than 2 km across; else draw round it', at: q };
        redraw();
      }, 160);
      if (was) redraw();
      return;
    }
  }
  if ((hover?.key ?? '') !== was) redraw();
}
/** Where a pen's place lands: on a guide near it (D399), if the guides show and the map says pens land on them. */
function guided(q: Pt, view: View): Pt {
  const f = flatHere()?.f;
  if (free || !f || !f.snap || !f.guidesShown || !f.guides.length) return q;
  if (store.tool === 'build' && store.flatTool.step === 'ground') return q;
  return snapToGuides(f.guides, q[0], q[1], 8 * metresPerPx(view)) ?? q;
}
/** A guide from a press and where it was let go, as the Guides tool is set. */
function guideFrom(a: Pt, b: Pt, mpp: number): Guide | null {
  const o = store.flatTool.guides, d = Math.hypot(b[0] - a[0], b[1] - a[1]), r = (v: number) => Math.round(v * 100) / 100;
  const id = `g${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, dragged = d >= 4 * mpp;
  if (o.draw === 'ways') return { id, kind: 'ways', c: a, n: Math.max(1, Math.min(72, Math.round(o.n))), angle: dragged ? Math.round(bearingOf(a[0], a[1], b[0], b[1]) * 10) / 10 : 0 };
  if (!dragged) return null;
  if (o.draw === 'line') return { id, kind: 'line', a, b };
  if (o.draw === 'circle') return { id, kind: 'circle', c: a, r: r(d) };
  return { id, kind: 'grid', c: a, step: r(d), angle: Math.round((bearingOf(a[0], a[1], b[0], b[1]) % 90) * 10) / 10 };
}

/** Whether this map and tool take the pointer (a flat map, in Map Studio, with the Build tool or Select). */
export function flatTakes(): boolean { return !!flatHere() && (store.tool === 'build' || store.tool === 'select') && store.pageNow() === 'map'; }

/**
 * (D507, citybuild-3) Whether a chosen shape shows its corner handles: a line always; a closed shape (a house, an area,
 * a lake) only while it is larger on screen than its handles would cover, so a drag on a small house moves it.
 */
function cornersShown(t: { kind: string; geom: number[] }, mpp: number): boolean {
  if (t.kind !== 'area' && t.kind !== 'building' && t.kind !== 'lake') return true;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < t.geom.length; i += 2) { x0 = Math.min(x0, t.geom[i]); x1 = Math.max(x1, t.geom[i]); y0 = Math.min(y0, t.geom[i + 1]); y1 = Math.max(y1, t.geom[i + 1]); }
  return Math.min(x1 - x0, y1 - y0) / mpp >= 30;
}

/**
 * (flatcity-42, D574) What is chosen on the flat map and where it stands on the view (pixels: left, top, right, bottom),
 * for the small bar of its common actions beside it. Null while nothing is chosen, while it is being dragged, or when
 * it is out of view.
 */
export function chosenOnScreen(view: View): { things: Thing[]; box: [number, number, number, number] } | null {
  if (drag.kind !== 'none' || !flatHere()) return null;
  const one = chosen(), things = store.flatMany.length ? many().things : one ? [one] : [];
  if (!things.length || things.length > 3000) return null;
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const t of things) { const q = bboxOf(t); b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); }
  const corners = [toScreen(view, b[0], b[1]), toScreen(view, b[2], b[1]), toScreen(view, b[0], b[3]), toScreen(view, b[2], b[3])];
  const box: [number, number, number, number] = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))];
  if (box[2] < 0 || box[3] < 0 || box[0] > view.width || box[1] > view.height) return null;
  return { things, box };
}
/** (citybuild-37) The last click of Select: a second click on the same spot takes the next thing under it. */
let lastClick: { p: Pt; id: string } | null = null;
/** (flatcity-43) The handles of what is chosen: turn (above it) and size (its lower right corner), on the screen. */
function xfHandles(view: View): { ids: string[]; box: [number, number, number, number]; about: Pt; turn: Pt; size: Pt } | null {
  const one = chosen();
  const things = store.flatMany.length ? many().things : one ? [one] : [];
  const free = things.filter((t) => t.props.locked !== true && !(t.kind === 'picture' && t.props.on === 'screen'));
  if (!free.length || (free.length === 1 && (free[0].kind === 'symbol' || free[0].kind === 'name' || free[0].kind === 'picture'))) return null;
  if (free.length > 3000) return null;
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const t of free) { const b = bboxOf(t); box[0] = Math.min(box[0], b[0]); box[1] = Math.min(box[1], b[1]); box[2] = Math.max(box[2], b[2]); box[3] = Math.max(box[3], b[3]); }
  const mpp = metresPerPx(view);
  if ((box[2] - box[0]) / mpp < 12 && (box[3] - box[1]) / mpp < 12) return null;
  const about: Pt = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  return { ids: free.map((t) => t.id), box, about, turn: [about[0], box[3] + 22 * mpp], size: [box[2] + 10 * mpp, box[1] - 10 * mpp] };
}
/** (citybuild-18) The middles of a chosen line's or outline's sides: a press there adds a point and pulls it. */
function sideMiddles(t: Thing): Pt[] {
  const g = t.geom, closed = t.kind === 'area' || t.kind === 'building' || t.kind === 'lake', out: Pt[] = [];
  const n = g.length / 2;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; out.push([(g[2 * i] + g[2 * j]) / 2, (g[2 * i + 1] + g[2 * j + 1]) / 2]); }
  return out;
}
function selectDown(view: View, p: Pt, q: Pt, mpp: number, e: { altKey: boolean; shiftKey: boolean }): boolean {
  // Shift: a box dragged round things chooses them all; a click adds a thing to those chosen, or takes it out.
  if (e.shiftKey) { drag = { kind: 'pick', from: q, to: q, at: p, moved: 0 }; return true; }
  // (flatcity-43) The turn and size handles of what is chosen.
  const xh = xfHandles(view);
  if (xh) {
    if (Math.hypot(xh.turn[0] - q[0], xh.turn[1] - q[1]) <= 7 * mpp) { drag = { kind: 'turn', ids: xh.ids, about: xh.about, from: q, to: q }; return true; }
    if (Math.hypot(xh.size[0] - q[0], xh.size[1] - q[1]) <= 7 * mpp) { drag = { kind: 'size', ids: xh.ids, about: xh.about, from: q, to: q }; return true; }
  }
  // Many chosen: a press on one of them picks them all up (elsewhere the map moves; a click there lets them go).
  if (store.flatMany.length) {
    const hit = flatThingAt(view, p);
    if (hit && many().set.has(hit)) { drag = { kind: 'move-many', from: q, to: q, moved: 0 }; return true; }
    return false;
  }
  let t = chosen();
  // (flatcity-29) A press on a thing not chosen chooses it, and a drag moves it at once; a corner of the thing
  // already chosen comes first.
  const onCorner = !!t && t.props.locked !== true && t.kind !== 'symbol' && t.kind !== 'name' && t.kind !== 'picture' && t.geom.some((_, i) => i % 2 === 0 && Math.hypot(t!.geom[i] - q[0], t!.geom[i + 1] - q[1]) <= 6 * mpp);
  // (citybuild-37) A second click on the spot of the last: the thing chosen stays chosen at the press (the click, let
  // go, takes the next under it).
  const again = !!t && !!lastClick && lastClick.id === t.id && Math.hypot(lastClick.p[0] - p[0], lastClick.p[1] - p[1]) <= 4 && flatThingsAt(view, p).includes(t.id);
  if (!onCorner && !again) {
    const hit = flatThingAt(view, p), ht = hit && hit !== t?.id ? thingById(store.world!, hit) : null;
    if (ht) { store.set({ selection: { kind: 'flat', id: ht.id }, multi: null }); t = ht; }
  }
  if (!t) return false;
  // (A locked thing, D395, is chosen as any other but stays where it is: the drag moves the map.)
  if (t.props.locked === true) { if (again) { drag = { kind: 'move', id: t.id, from: q, to: q, moved: 0, at: p }; return true; } return false; }
  if (t.kind !== 'symbol' && t.kind !== 'name' && t.kind !== 'picture' && t.geom.length >= 4 && cornersShown(t, mpp)) {
    for (let i = 0; i < t.geom.length; i += 2) if (Math.hypot(t.geom[i] - q[0], t.geom[i + 1] - q[1]) <= 6 * mpp) {
      if (e.altKey && t.geom.length > (t.kind === 'road' || t.kind === 'river' ? 4 : 6)) { store.execute((w) => updateThing(w, t.id, { geom: [...t.geom.slice(0, i), ...t.geom.slice(i + 2)] }, 'Take a point away')); return true; }
      drag = { kind: 'point', id: t.id, index: i / 2, to: q }; return true;
    }
    // (citybuild-18) The middle of a side: a new point there, pulled at once.
    const mids = sideMiddles(t);
    for (let k = 0; k < mids.length; k++) if (Math.hypot(mids[k][0] - q[0], mids[k][1] - q[1]) <= 5 * mpp) {
      const geom = [...t.geom.slice(0, 2 * k + 2), mids[k][0], mids[k][1], ...t.geom.slice(2 * k + 2)];
      store.execute((w) => updateThing(w, t.id, { geom }, 'Add a point'));
      drag = { kind: 'point', id: t.id, index: k + 1, to: q };
      return true;
    }
  }
  if (again || flatThingAt(view, p) === t.id) { drag = { kind: 'move', id: t.id, from: q, to: q, moved: 0, at: p }; return true; }
  return false;
}

/** A press on the map. True: the Build tool (or Select on a chosen thing) took it. */
export function flatDown(view: View, p: Pt, e: { button: number; altKey: boolean; shiftKey: boolean; ctrlKey?: boolean; metaKey?: boolean }): boolean {
  const here = flatHere();
  if (!here || e.button !== 0 || store.pageNow() !== 'map') return false;
  // (D8064) The map's frame has its handles: a side or corner of it is taken; anywhere else the map is moved.
  if (sizing()) return sizeDown(view, p);
  let q = toPlan(view, p);
  if (!q) return false;
  const mpp = metresPerPx(view);
  // A picture being lined up (D386): a point on it, where it belongs; a second pair; then it is moved, scaled, turned.
  if (store.flatLineup) { lineUpClick(q); return true; }
  // Select: a chosen thing's point, or the thing itself, is picked up and moved. (flatcity-60) With Ctrl held, a
  // drawing tool lends Select's hand: what was just drawn is chosen and moved, and the tool stays in hand.
  if (store.tool === 'select' || (store.tool === 'build' && (e.ctrlKey || e.metaKey) && !store.flatDraft.length)) return selectDown(view, p, q, mpp, e);
  if (store.tool !== 'build') return false;
  const tool = store.flatTool, step = tool.step;
  // (The pens and the makers land on the guides, D399; with Alt held they are free of them.)
  free = e.altKey;
  q = guided(q, view);
  const locked = here.f.layers.find((l) => l.group === groupOfStep(step))?.locked;
  if (locked) { tell('Layer locked: unlock it in Layers.', 'info'); return true; }
  switch (step) {
    case 'ground':
      if (!here.f.ground) { tell('No ground: press Give it ground.', 'info'); return true; }
      if (tool.ground.mode === 'brush') {
        // (D8013) The stroke is applied as it is drawn, like paint; kept as one step when the button is let go.
        // (D8061) Its numbers are the ones the panel shows, and the stroke before is settled.
        const g = tool.ground, gb = groundBrushNow(g, here.f, seenIn(view)), fit = groundFits(g), form = lastForm();
        liveStroke = beginStroke(store.world!, store.spaceId, { brush: g.brush, radius: gb.radius, strength: gb.own && form ? form.height : gb.strength, rough: form?.rough ?? g.rough ?? (fit ? FIT_ROUGH : undefined), detail: g.detail, interval: here.f.ground?.interval || undefined, seed: form?.seed ?? g.seed, from: workYear(), fit, ...(g.brush === 'lake' ? { lakes: watersHere(store.world!).filter((t) => t.kind === 'lake' && t.props.locked !== true) } : {}) }, nearOf(view));
        lastStroke = null;
        if (liveStroke) showStroke(store.world!, store.spaceId, liveStroke, strokeTo(liveStroke, q));
        drag = { kind: 'stroke', points: [q] }; redraw();
      }
      return true;
    case 'water':
      if (tool.water.mode === 'lake') { makeLake(q); return true; }
      if (tool.water.follow === 'downhill' && (tool.water.mode === 'river' || tool.water.mode === 'stream')) { makeRiverDownhill(q); return true; }
      // (D8006) A click is a point, as ever; a drag draws the river or the lake's shore free hand.
      drag = { kind: 'free', points: [q], before: store.flatDraft, moved: 0 };
      return true;
    case 'roads':
      if (tool.roads.mode === 'grid') { drag = { kind: 'box', from: q, to: q }; return true; }
      // The pen joins the lines it meets if its kind does (D395); with Alt held it draws free of all help.
      addDraftPoint(tool.roads.join && !e.altKey && meetsOf(roadClass(tool.roads.cls)) === 'join' ? snapToRoad(store.world!, store.spaceId, q[0], q[1], 8 * mpp) ?? q : q);
      return true;
    case 'land': drag = { kind: 'free', points: [q], before: store.flatDraft, moved: 0 }; return true;
    // (D8037) Town: its pen as Land's; its brush and its centre are its own.
    case 'town': if (tool.town.pen && tool.town.hand !== 'centre') drag = { kind: 'free', points: [q], before: store.flatDraft, moved: 0 }; else { drag = { kind: 'town' }; townDown(q, mpp, e.shiftKey); } return true;
    case 'layout':
      // First the outline is clicked round; then a press sets the centre, and a drag moves it.
      if (!layoutPlace()) { addDraftPoint(q); return true; }
      if (layoutKind(tool.layout.id).centre) { store.set({ flatLayout: { ...layoutPlace()!, centre: q } }); drag = { kind: 'centre' }; redraw(); }
      return true;
    case 'buildings':
      if (tool.buildings.mode === 'draw') { drag = { kind: 'box', from: q, to: q }; return true; }
      // (citybuild-23) A click lines both sides of the whole road; a press beside it and a drag along it, that side and that stretch only.
      if (tool.buildings.mode === 'along') { drag = { kind: 'along', from: q, to: q, moved: 0 }; return true; }
      // A click inside a block of streets fills it at once (D385); (citybuild-6) or, with "Draw round it", the block
      // is clicked round. A click that finds no block says so, and starts no outline.
      if (tool.buildings.pick !== false) { if (!fillBlockAt(q)) tell('No block here: click inside streets that close all round, or choose "Draw round it".', 'info'); return true; }
      addDraftPoint(q);
      return true;
    case 'stamp': {
      const st = stampById(store.world!, tool.stamp.id);
      if (!st) { tell('No stamp chosen: choose or save one.', 'info'); return true; }
      if (lockedFor(st.things.map((x) => x.kind))) return true;
      store.execute((w) => placeStamp(w, store.spaceId, st, q, { turn: tool.stamp.turn, scale: tool.stamp.scale / 100, join: tool.stamp.join && !e.altKey, onto: (things) => onLevel(w, things), name: store.world!.get('flat_kind', `stamp:${tool.stamp.id}`)?.name }));
      return true;
    }
    case 'fill': {
      // The brush of "how dense": a stroke. Else a block between streets or an area of the map, clicked; or the area drawn, click by click.
      if (tool.fill.paint) { drag = { kind: 'stroke', points: [q] }; redraw(); return true; }
      // A click on the wall of what is tried (D410): a gate there, or the gate there closed.
      if (!store.flatDraft.length && tool.fill.recipe.wall && fillPlace() && ringDistance(fillPlace()!.outline, q[0], q[1]) <= 9 * metresPerPx(view)) {
        const made = fillTried();
        store.set({ flatTool: { ...tool, fill: { ...tool.fill, recipe: { ...tool.fill.recipe, ...toggleGate(fillPlace()!.outline, tool.fill.recipe, made?.gates ?? [], q[0], q[1]) } } } });
        redraw();
        return true;
      }
      if (tool.fill.pick && !store.flatDraft.length) { fillPick(view, p, q); return true; }
      if (!store.flatDraft.length && (store.flatFill || store.flatFillOld)) { cancelFill(); }
      addDraftPoint(q);
      return true;
    }
    case 'strip': {
      // (citybuild-19) A click on a road gives the strip its line (band 1 left empty over the road itself, so the
      // bands build beside it); elsewhere, or with Alt held, the line is clicked point by point.
      if (!store.flatDraft.length && !e.altKey) {
        const id = flatThingAt(view, p), rt = id ? thingById(store.world!, id) : null;
        if (rt && rt.kind === 'road') { stripOnRoad(rt); return true; }
      }
      if (!store.flatDraft.length && store.flatStrip) store.set({ flatStrip: null });
      addDraftPoint(q);
      return true;
    }
    case 'skyline': {
      // A press on a peak picks it up; on its ring, the ring; elsewhere it places a peak, and dragged on from there
      // says how far the heights fall away.
      // (The side view's line, D420: pressed where it begins, let go where it ends.)
      if (store.flatSideDraw) {
        const old = store.flatSide?.space === store.spaceId ? store.flatSide : null;
        store.set({ flatSide: { space: store.spaceId, line: [q[0], q[1], q[0], q[1]], band: old?.band ?? 60, tall: old?.tall ?? 1, drawing: true } });
        drag = { kind: 'side', from: q };
        return true;
      }
      const peaks = (skylinePlace()?.peaks ?? []).slice();
      for (let k = peaks.length - 1; k >= 0; k--) {
        const d = Math.hypot(q[0] - peaks[k].x, q[1] - peaks[k].y);
        if (d <= 9 * mpp) { drag = { kind: 'peak', index: k }; return true; }
        if (Math.abs(d - peaks[k].reach) <= 6 * mpp) { drag = { kind: 'reach', index: k }; return true; }
      }
      // (citybuild-29) The ring starts within the map: at most a third of its longer side.
      peaks.push({ x: q[0], y: q[1], height: tool.skyline.height, reach: Math.min(tool.skyline.reach, Math.max(50, Math.round(Math.max(here.f.width, here.f.height) / 3 / 50) * 50)) });
      store.set({ flatSkyline: { space: store.spaceId, peaks } });
      drag = { kind: 'reach', index: peaks.length - 1 };
      redraw();
      return true;
    }
    case 'years': {
      // An outline of the town's edge at a date, click by click.
      addDraftPoint(q);
      return true;
    }
    case 'site': {
      // The place: an area or a block of the map, clicked; or its outline, click by click.
      if (tool.site.pick && !store.flatDraft.length) { sitePick(view, p, q); return true; }
      if (!store.flatDraft.length && store.flatSite) store.set({ flatSite: null });
      addDraftPoint(q);
      return true;
    }
    case 'divide': {
      // Into lots: a block or an area clicked. Along a line: the line, click by click.
      if (tool.divide.way === 'lots') { dividePick(view, p, q); return true; }
      addDraftPoint(q);
      return true;
    }
    case 'connect': {
      // The places the line is to pass, click by click; as the pen, a click near a line lands on it if the kind joins.
      if (!store.flatDraft.length && store.flatConnect) store.set({ flatConnect: null });
      addDraftPoint(!e.altKey && meetsOf(roadClass(tool.connect.cls)) === 'join' ? snapToRoad(store.world!, store.spaceId, q[0], q[1], 8 * mpp) ?? q : q);
      return true;
    }
    case 'repeat': {
      const r = tool.repeat;
      if (r.where === 'chosen') return true;
      // (citybuild-30) Nothing to repeat yet: the click starts nothing; the panel says what to do.
      if (!repeatStamps().length) { tell('Nothing to repeat yet: choose what to repeat in Copies, at the left.', 'info'); return true; }
      // A ring: the press is its centre, the drag its radius.
      if (r.where === 'ring') { setRepeatPlace({ centre: q }); drag = { kind: 'radius', from: q }; redraw(); return true; }
      // A line or an area on the map, clicked; or drawn, click by click.
      if (r.pick && !store.flatDraft.length) {
        const id = flatThingAt(view, p), t = id ? thingById(store.world!, id) : null;
        if (r.where === 'line') { if (t && (t.kind === 'road' || t.kind === 'river')) { if (t.kind === 'road') repeatBesideRoad(t); setRepeatPlace({ line: t.kind === 'road' ? smoothRoad(t) : t.geom.slice() }); } else tell('Not a line or a river.', 'info'); }
        else if (t && (t.kind === 'area' || t.kind === 'lake' || t.kind === 'building')) setRepeatPlace({ area: t.geom.slice() });
        else tell('Not an area, lake or building.', 'info');
        redraw();
        return true;
      }
      if (!store.flatDraft.length) setRepeatPlace(null);
      addDraftPoint(q);
      return true;
    }
    case 'guides': drag = { kind: 'guide', from: q, to: q }; return true;
    case 'symbols': placeSymbol(q); return true;
    case 'names':
      // (flatcity-36) Shift: things to name from a list are chosen here, a click or a box round them, as with Select.
      if (e.shiftKey) { drag = { kind: 'pick', from: q, to: q, at: p, moved: 0 }; return true; }
      // (citybuild-20) A click on a road or river names it (the name runs along it); elsewhere, or with Alt, a free label.
      if (!e.altKey) { const id = flatThingAt(view, p), rt = id ? thingById(store.world!, id) : null; if (rt && (rt.kind === 'road' || rt.kind === 'river') && rt.props.locked !== true) { void nameAlong(rt); return true; } }
      void placeName(q); return true;
    case 'pictures': void placePicture(view, p, q); return true;
    default: return true;
  }
}

/** (citybuild-10) With Select: 'move' over a thing a drag would move, 'crosshair' over a corner a drag would pull. */
export function flatHoverCursor(view: View, p: Pt): string | null {
  const q = toPlan(view, p);
  if (!q || !flatHere()) return null;
  if (sizing()) return sizeCursor(view, p);
  const mpp = metresPerPx(view);
  if (store.flatMany.length) { const hit = flatThingAt(view, p); return hit && many().set.has(hit) ? 'move' : null; }
  const t = chosen();
  if (!t || t.props.locked === true) return null;
  if (t.kind !== 'symbol' && t.kind !== 'name' && t.kind !== 'picture' && t.geom.length >= 4) {
    for (let i = 0; i < t.geom.length; i += 2) if (Math.hypot(t.geom[i] - q[0], t.geom[i + 1] - q[1]) <= 6 * mpp) return 'crosshair';
  }
  return flatThingAt(view, p) === t.id ? 'move' : null;
}

export function flatMove(view: View, p: Pt): boolean {
  if (!flatHere()) return false;
  if (sizing() && sizeMove(view, p)) return true;
  const raw = toPlan(view, p);
  const q = raw && (store.tool === 'build' || drag.kind === 'point') ? guided(raw, view) : raw;
  cursor = q;
  pointer = { view, p };
  if (!q) return false;
  switch (drag.kind) {
    case 'town': townMove(q, metresPerPx(view)); return true;
    case 'guide': drag.to = q; redraw(); return true;
    case 'stroke': { const last = drag.points[drag.points.length - 1]; if (Math.hypot(q[0] - last[0], q[1] - last[1]) > metresPerPx(view) * 3) { drag.points.push(q); if (liveStroke && store.flatTool.step === 'ground') showStroke(store.world!, store.spaceId, liveStroke, strokeTo(liveStroke, q)); } redraw(); return true; }
    case 'box': drag.to = q; redraw(); return true;
    case 'free': {
      const last = drag.points[drag.points.length - 1], mpp = metresPerPx(view);
      if (Math.hypot(q[0] - last[0], q[1] - last[1]) > mpp * 2.5) {
        drag.points.push(q);
        drag.moved = Math.max(drag.moved, Math.hypot(q[0] - drag.points[0][0], q[1] - drag.points[0][1]) / mpp);
        if (drag.moved > 6 && !drag.before.length) store.set({ flatDraft: drag.points.flat() });
      }
      redraw(); return true;
    }
    case 'pick': case 'move-many': drag.to = q; drag.moved = Math.max(drag.moved, Math.hypot(q[0] - drag.from[0], q[1] - drag.from[1]) / metresPerPx(view)); redraw(); return true;
    case 'move': drag.to = q; drag.moved = Math.max(drag.moved, Math.hypot(q[0] - drag.from[0], q[1] - drag.from[1]) / metresPerPx(view)); redraw(); return true;
    case 'point': drag.to = q; redraw(); return true;
    case 'turn': case 'size': drag.to = raw!; redraw(); return true;
    case 'along': drag.to = q; drag.moved = Math.max(drag.moved, Math.hypot(q[0] - drag.from[0], q[1] - drag.from[1]) / metresPerPx(view)); redraw(); return true;
    case 'radius': { const r = Math.hypot(q[0] - drag.from[0], q[1] - drag.from[1]); if (r >= 4 * metresPerPx(view)) store.set({ flatTool: { ...store.flatTool, repeat: { ...store.flatTool.repeat, radius: Math.round(r * 10) / 10 } } }); redraw(); return true; }
    case 'centre': if (layoutPlace()) store.set({ flatLayout: { ...layoutPlace()!, centre: q } }); redraw(); return true;
    case 'side': { const sd = store.flatSide; if (sd) store.set({ flatSide: { ...sd, line: [drag.from[0], drag.from[1], q[0], q[1]] } }); redraw(); return true; }
    case 'reach': case 'peak': {
      const index = drag.index, place = skylinePlace(), pk = place?.peaks[index];
      if (!place || !pk) return true;
      const r = Math.hypot(q[0] - pk.x, q[1] - pk.y);
      if (drag.kind === 'reach' && r < 8 * metresPerPx(view)) return true;
      const next = drag.kind === 'reach' ? { ...pk, reach: Math.max(10, Math.round(r)) } : { ...pk, x: q[0], y: q[1] };
      store.set({ flatSkyline: { ...place, peaks: place.peaks.map((o, k) => (k === index ? next : o)) } });
      redraw();
      return true;
    }
  }
  hoverNow(view, p, q);
  // (citybuild-11, -15, -22) The ring where a pen's point lands, the keys by the pointer, a corner Alt would take.
  if (store.flatDraft.length || overThing || (store.tool === 'build' && (store.flatTool.step === 'roads' || store.flatTool.step === 'connect')) || (store.tool === 'select' && altHeld && chosen())) redraw();
  if (store.tool === 'build' && (store.flatDraft.length || store.flatTool.step === 'ground' || store.flatTool.step === 'stamp' || store.flatTool.step === 'town' || (store.flatTool.step === 'fill' && store.flatTool.fill.paint) || flatHere()?.f.symmetry)) redraw();
  return false;
}

export function flatUp(view: View, p: Pt): boolean {
  if (sizeUp()) return true;
  const d = drag;
  drag = { kind: 'none' };
  if (d.kind === 'none' || !flatHere()) { free = false; return false; }
  if (d.kind === 'town') { free = false; townUp(); return true; }
  if (d.kind === 'side') {
    free = false;
    const sd = store.flatSide;
    if (sd && Math.hypot(sd.line[2] - sd.line[0], sd.line[3] - sd.line[1]) >= 12 * metresPerPx(view)) store.set({ flatSide: { ...sd, drawing: false }, flatSideDraw: false });
    else { store.set({ flatSide: null }); tell('Drag from start to end.', 'info'); }
    redraw();
    return true;
  }
  if (d.kind === 'reach' || d.kind === 'peak') {
    // (Let go: the heights are worked out now, and the panel shows them.)
    free = false;
    const place = skylinePlace();
    if (place) store.set({ flatSkyline: { ...place } });
    redraw();
    return true;
  }
  if (d.kind === 'centre' || d.kind === 'radius') { free = false; redraw(); return true; }
  if (d.kind === 'guide') {
    const here = flatHere()!, g = guideFrom(d.from, d.to, metresPerPx(view));
    free = false;
    if (g) store.execute((w) => setFlat(w, store.spaceId, { guides: [...here.f.guides, g], guidesShown: true }, 'Add a guide'));
    else tell('Drag to draw the guide.', 'info');
    redraw();
    return true;
  }
  if (d.kind === 'turn' || d.kind === 'size') {
    free = false;
    const xf = xfOfDrag(d);
    if (xf) { const now = store.execute((w) => transformThings(w, store.spaceId, d.ids, xf, d.kind === 'turn' ? (d.ids.length === 1 ? 'Turn it' : 'Turn them') : (d.ids.length === 1 ? 'Size it' : 'Size them'))); if (now && store.flatMany.length) chooseFlat(now); else if (now && now.length === 1) store.set({ selection: { kind: 'flat', id: now[0] } }); }
    redraw();
    return true;
  }
  if (d.kind === 'along') {
    free = false;
    if (d.moved < 4) housesAlongNear(d.from, metresPerPx(view));
    else housesAlongStretch(d.from, d.to, metresPerPx(view));
    redraw();
    return true;
  }
  if (d.kind === 'pick') {
    const had = store.flatMany.length ? [...many().set] : store.selection?.kind === 'flat' ? [store.selection.id] : [];
    if (d.moved < 4) {
      const hit = flatThingAt(view, d.at);
      if (hit) chooseFlat(had.includes(hit) ? had.filter((id) => id !== hit) : [...had, hit]);
    } else {
      const box: [number, number, number, number] = [Math.min(d.from[0], d.to[0]), Math.min(d.from[1], d.to[1]), Math.max(d.from[0], d.to[0]), Math.max(d.from[1], d.to[1])];
      chooseFlat([...had, ...thingsInBox(store.world!, store.spaceId, box, choosable())]);
    }
    redraw();
    return true;
  }
  if (d.kind === 'move-many') {
    if (d.moved >= 3) {
      const ids = many().things.map((t) => t.id);
      // (Things kept by the square kilometre have new ids where they now lie: the choice follows them.)
      const now = store.execute((w) => transformThings(w, store.spaceId, ids, { dx: d.to[0] - d.from[0], dy: d.to[1] - d.from[1] }));
      if (now) chooseFlat(now);
    }
    redraw();
    return true;
  }
  const up = toPlan(view, p), q: Pt = up ? (d.kind === 'box' ? guided(up, view) : up) : d.kind === 'stroke' ? d.points[d.points.length - 1] : [0, 0];
  free = false;
  const tool = store.flatTool;
  if (d.kind === 'free') {
    // (D8006) No drag (or a line of clicks already begun): a point. A drag: the thing itself, along the hand,
    // thinned to the points that carry its shape (within a pixel and a half) and rounded.
    if (d.moved <= 6 || d.before.length) { store.set({ flatDraft: [...d.before, d.points[0][0], d.points[0][1]] }); redraw(); return true; }
    const ring = tool.step === 'land' || tool.step === 'town' || (tool.step === 'water' && tool.water.mode === 'draw-lake');
    const thin = thinLine(d.points, metresPerPx(view) * 1.5);
    if (thin.length < (ring ? 3 : 2)) { store.set({ flatDraft: [] }); redraw(); return true; }
    store.set({ flatDraft: ring ? roundRing(thin.flat(), 2) : thin.flat() });
    freeHand = true;
    try { finishDraft(); } finally { freeHand = false; }
    return true;
  }
  if (d.kind === 'stroke' && tool.step === 'fill') {
    store.execute((w) => paintDense(w, store.spaceId, d.points, tool.fill.brush, tool.fill.dense));
  } else if (d.kind === 'stroke') {
    const st = liveStroke;
    liveStroke = null;
    showStroke(store.world!, store.spaceId, null);
    if (st?.o.brush === 'lake') {
      // (D8074) The lake, its ground and its river: one step.
      if (store.execute((w) => keepLake(w, store.spaceId, st, { waters: watersHere(w), widths: riverWidths(), onto: (things) => onLevel(w, things) })) === null) tell('No lake here: its water would run into the sea. Paint farther from the shore, or use Sea.', 'info');
    } else if (st) store.execute((w) => { const r = commitStroke(w, store.spaceId, st, st.fit ? watersHere(w) : []); lastStroke = keepLive(store.spaceId, st, r.diffs); return r; });
  } else if (d.kind === 'box') {
    const a = d.from, b = q;
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < metresPerPx(view) * 4) {
      // (No drag: in "Draw one" the click is a corner of a building of any outline, D395.)
      if (tool.step === 'buildings' && tool.buildings.mode === 'draw') addDraftPoint(a);
      // (citybuild-28) A click without a drag makes no street grid: it says so.
      else if (tool.step === 'roads') tell('Drag a rectangle: the street grid fills it.', 'info');
      redraw(); return true;
    }
    if (tool.step === 'roads') {
      // (citybuild-26) The grid has a kind of its own (Street at first), its width the kind's.
      const r = tool.roads, gk = r.gridCls ?? 'street', roads = streetGrid(a, b, r.spacing, r.angle, gk).map((t) => ({ ...t, props: { ...t.props, bridges: r.bridges } }));
      chooseMade(store.execute((w) => addOnLevel(w, roads, `Add a grid of ${roads.length} streets`)));
    } else {
      // A building squared to the street nearest it (or to the map), as wide and as deep as it was dragged (D8056).
      const q = boxDragged(a, b), mid: Pt = [q.x, q.y];
      const k = buildingClass(tool.buildings.cls);
      chooseMade(store.execute((wd) => addOnLevel(wd, [{ kind: 'building', props: { cls: k.id }, geom: rectRing(q.x, q.y, q.w, q.d, q.ang) }, ...(k.symbol ? [{ kind: 'symbol' as const, props: { sym: k.symbol, size: sizeForMap(30, Math.max(flatHere()!.f.width, flatHere()!.f.height)) }, geom: [mid[0], mid[1]] }] : [])], `Add a ${k.name.toLowerCase()}`)));
    }
  } else if (d.kind === 'move') {
    const t = thingById(store.world!, d.id);
    // (citybuild-37) A click (no drag) on the spot of the last click: the next thing under the pointer is chosen.
    if (t && d.moved < 3 && d.at) {
      const at = d.at, again = lastClick && lastClick.id === t.id && Math.hypot(lastClick.p[0] - at[0], lastClick.p[1] - at[1]) <= 4;
      if (again) {
        const all = flatThingsAt(view, at), k = all.indexOf(t.id), next = all.length > 1 ? all[(k + 1) % all.length] : null;
        if (next && next !== t.id) { store.set({ selection: { kind: 'flat', id: next }, multi: null }); lastClick = { p: at, id: next }; redraw(); return true; }
      }
      lastClick = { p: at, id: t.id };
    }
    if (t && d.moved >= 3 && t.props.locked !== true) {
      const dx = d.to[0] - d.from[0], dy = d.to[1] - d.from[1];
      store.execute((w) => updateThing(w, t.id, { geom: t.geom.map((v, i) => (t.kind === 'picture' && t.props.on === 'screen' ? v : v + (i % 2 ? dy : dx))), ...(t.kind === 'name' ? { props: { fixed: true } } : {}) }, `Move ${t.name || `the ${t.kind}`}`));
    }
  } else if (d.kind === 'point') {
    const t = thingById(store.world!, d.id);
    if (t) store.execute((w) => updateThing(w, t.id, { geom: t.geom.map((v, i) => (i === d.index * 2 ? d.to[0] : i === d.index * 2 + 1 ? d.to[1] : v)) }, 'Move a point'));
  }
  redraw();
  return true;
}

/** A double-click finishes the line or area being drawn. */
export function flatDouble(): boolean {
  if (!flatHere() || store.tool !== 'build' || !store.flatDraft.length) return false;
  // (The double-click's second press added a point on top of the last: it is taken back.)
  const g = store.flatDraft;
  if (g.length >= 4 && Math.hypot(g[g.length - 2] - g[g.length - 4], g[g.length - 1] - g[g.length - 3]) < 0.01) store.set({ flatDraft: g.slice(0, -2) });
  finishDraft();
  return true;
}

/**
 * Undo while something is being drawn or tried (D498, citybuild-2): the last point of the line being drawn is taken
 * back, or the try shown on the map (a maker's outcome not kept yet), as Escape takes it; never a kept change elsewhere
 * while the line or the try stays on the map. `doIt` false: only whether there is such a thing. False with none: Undo
 * then takes back the last kept change, as ever.
 */
export function flatTakeBack(doIt = true): boolean {
  if (!flatHere() || store.pageNow() !== 'map' || store.mode !== 'world' || store.tool !== 'build') return false;
  if (store.flatDraft.length) {
    if (doIt) { store.set({ flatDraft: store.flatDraft.slice(0, -2) }); redraw(); }
    return true;
  }
  const st = store.flatTool.step;
  const drop: (() => void) | null = st === 'layout' && layoutPlace() ? () => store.set({ flatLayout: null })
    : st === 'connect' && connectPlace() ? () => giveUpConnect()
    : st === 'fill' && fillPlace() ? () => cancelFill()
    : st === 'fill' && fillOld() ? () => store.set({ flatFillOld: null })
    : st === 'site' && sitePlace() ? () => store.set({ flatSite: null })
    : st === 'years' && yearsPlace() ? () => store.set({ flatYears: null })
    : st === 'skyline' && skylinePlace() ? () => store.set({ flatSkyline: null })
    : st === 'strip' && stripPlace() ? () => store.set({ flatStrip: null })
    : st === 'divide' && dividePlace() ? () => store.set({ flatDivide: null })
    : st === 'repeat' && repeatPlaceNow() ? () => cancelRepeat()
    : null;
  if (!drop) return false;
  if (doIt) { drop(); redraw(); }
  return true;
}

/** Enter finishes, Backspace takes the last point back, Escape gives up; Delete takes the chosen thing away. */
/**
 * (flatcity-28, flatcity-25) The editing keys of a flat map in Map Studio, heard by the app's own key listener (before
 * the date's arrows): Ctrl+C keeps what is chosen, Ctrl+V puts copies of it beside it, chosen (each paste a step
 * further); the arrows nudge what is chosen by a pixel of the screen, with Shift by ten.
 */
export function flatEditKey(e: KeyboardEvent): boolean {
  if (!flatHere() || store.pageNow() !== 'map' || controlsKey(e)) return false;
  // (flatcity-28) Ctrl+C keeps what is chosen; Ctrl+V puts copies of it beside it, chosen (each paste a step further).
  // (flatcity-25) The arrow keys nudge what is chosen by a pixel of the screen, with Shift by ten.
  const ids = store.flatMany.length ? [...store.flatMany] : store.selection?.kind === 'flat' ? [store.selection.id] : [];
  // (flatcity-24) 1 to 9: the tools drawn by hand (not while a line is being drawn).
  if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key) && !store.flatDraft.length && (store.tool === 'build' || store.tool === 'select')) {
    const st = BUILD_STEPS[Number(e.key) - 1];
    if (st) { takeStep(st.id); return true; }
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'c' || e.key === 'C') && ids.length) { copied = { space: store.spaceId, ids, n: 0 }; store.toast(`${ids.length === 1 ? 'One thing' : `${ids.length.toLocaleString('en')} things`} copied: Ctrl+V puts ${ids.length === 1 ? 'a copy' : 'copies'} beside ${ids.length === 1 ? 'it' : 'them'}.`, 'info'); return true; }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'v' || e.key === 'V') && copied && copied.space === store.spaceId) { pasteCopied(); return true; }
  if (ids.length && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.startsWith('Arrow')) {
    const step = (pointer ? metresPerPx(pointer.view) : 1) * (e.shiftKey ? 10 : 1);
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dy = e.key === 'ArrowDown' ? -step : e.key === 'ArrowUp' ? step : 0;
    if (dx || dy) { store.execute((w) => transformThings(w, store.spaceId, ids, { dx, dy }, ids.length === 1 ? 'Nudge it' : 'Nudge them')); redraw(); return true; }
  }
  return false;
}

/** (flatcity-28) What Ctrl+C kept, and how many times it was pasted. */
let copied: { space: string; ids: string[]; n: number } | null = null;
/** Copies of what was copied, beside it (a tenth of its size away, further at each paste), chosen. */
export function pasteCopied(ids?: string[]): void {
  const c = ids ? { space: store.spaceId, ids, n: 0 } : copied;
  if (!c || c.space !== store.spaceId) return;
  const live = c.ids.filter((id) => thingById(store.world!, id));
  if (!live.length) { store.toast('What was copied is no longer on the map.', 'info'); return; }
  const box = boxOfThings(store.world!, live), d = (box ? Math.max(10, Math.min(box[2] - box[0], box[3] - box[1]) * 0.1) : 10) * (c.n + 1);
  const made = store.execute((w) => copyThings(w, store.spaceId, live, d, -d));
  if (!ids && copied) copied = { ...copied, n: copied.n + 1 };
  if (made) { if (made.length === 1) store.set({ selection: { kind: 'flat', id: made[0] }, flatMany: [] }); else chooseFlat(made); }
  redraw();
}

export function flatKey(e: KeyboardEvent): boolean {
  if (!flatHere() || store.pageNow() !== 'map') return false;
  // (A key typed into a box, or the own key of the control in hand, a tick box's Space: not the map's. keys.ts, D497.)
  if (controlsKey(e)) return false;
  // (citybuild-1) Backspace deletes what is chosen only with Select: with a building tool in hand it takes back
  // points and nothing else, so a press too many does not delete the road just drawn. Delete deletes in every tool.
  const del = e.key === 'Delete' || (e.key === 'Backspace' && store.tool === 'select');
  if (store.flatLineup && e.key === 'Escape') { store.set({ flatLineup: null }); redraw(); return true; }
  if (e.key === 'Escape' && sizing()) return sizeEscape();
  // (citybuild-21) Esc during a drag of Select puts the thing back where it was: the drag is dropped, nothing moves.
  if (e.key === 'Escape' && (drag.kind === 'move' || drag.kind === 'move-many' || drag.kind === 'point' || drag.kind === 'turn' || drag.kind === 'size' || drag.kind === 'along')) { drag = { kind: 'none' }; redraw(); return true; }
  if ((e.key === 'i' || e.key === 'I') && !e.ctrlKey && !e.metaKey && !e.altKey && (store.tool === 'build' || store.tool === 'select') && !store.flatDraft.length) return pickUp();
  if (store.tool === 'build' && store.flatTool.step === 'layout' && layoutPlace() && !store.flatDraft.length) {
    if (e.key === 'Enter') { keepLayout(); return true; }
    if (e.key === 'Escape') { store.set({ flatLayout: null }); redraw(); return true; }
  }
  if (store.tool === 'build' && store.flatTool.step === 'connect' && connectPlace() && !store.flatDraft.length) {
    if (e.key === 'Enter') { keepConnect(); return true; }
    if (e.key === 'Escape') { giveUpConnect(); redraw(); return true; }
  }
  if (store.tool === 'build' && store.flatTool.step === 'town' && !store.flatDraft.length && ((e.key === 'Enter' && townEnter()) || (e.key === 'Escape' && townEscape()))) return true;
  if (store.tool === 'build' && store.flatTool.step === 'fill' && fillPlace() && !store.flatDraft.length) {
    if (e.key === 'Enter') { keepFill(); return true; }
    if (e.key === 'Escape') { cancelFill(); return true; }
  }
  if (store.tool === 'build' && store.flatTool.step === 'fill' && fillOld() && !store.flatDraft.length) {
    if (e.key === 'Enter') { changeOldFill(); return true; }
    if (e.key === 'Escape') { store.set({ flatFillOld: null }); redraw(); return true; }
  }
  if (store.tool === 'build' && store.flatTool.step === 'site' && sitePlace() && !store.flatDraft.length) {
    if (e.key === 'Enter') { keepSite(); return true; }
    if (e.key === 'Escape') { store.set({ flatSite: null }); redraw(); return true; }
  }
  if (store.tool === 'build' && store.flatTool.step === 'years' && yearsPlace() && !store.flatDraft.length) {
    if (e.key === 'Enter') { keepYears(); return true; }
    if (e.key === 'Escape') { store.set({ flatYears: null }); redraw(); return true; }
  }
  if (store.tool === 'build' && store.flatTool.step === 'skyline' && skylinePlace()) {
    if (e.key === 'Enter') { keepSkyline(); return true; }
    if (e.key === 'Escape') { store.set({ flatSkyline: null }); redraw(); return true; }
  }
  if (store.tool === 'build' && store.flatTool.step === 'strip' && stripPlace() && !store.flatDraft.length) {
    if (e.key === 'Enter') { keepStrip(); return true; }
    if (e.key === 'Escape') { store.set({ flatStrip: null }); redraw(); return true; }
  }
  if (store.tool === 'build' && store.flatTool.step === 'divide' && dividePlace() && !store.flatDraft.length) {
    if (e.key === 'Enter') { keepDivide(); return true; }
    if (e.key === 'Escape') { store.set({ flatDivide: null }); redraw(); return true; }
  }
  if (store.tool === 'build' && store.flatTool.step === 'repeat' && repeatPlaceNow() && !store.flatDraft.length) {
    if (e.key === 'Enter') { keepRepeat(); return true; }
    if (e.key === 'Escape') { cancelRepeat(); return true; }
  }
  if (store.tool === 'build' && store.flatDraft.length) {
    if (e.key === 'Enter') { finishDraft(); return true; }
    if (e.key === 'Escape') { store.set({ flatDraft: [] }); redraw(); return true; }
    if (e.key === 'Backspace') { store.set({ flatDraft: store.flatDraft.slice(0, -2) }); redraw(); return true; }
  }
  if (store.tool === 'build' && store.flatTool.step === 'stamp' && (e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    // R turns the stamp held an eighth of a quarter clockwise; with Shift, back.
    const t = store.flatTool.stamp;
    store.set({ flatTool: { ...store.flatTool, stamp: { ...t, turn: (((t.turn + (e.shiftKey ? -15 : 15)) % 360) + 360) % 360 } } });
    redraw(); return true;
  }
  if (store.flatMany.length) {
    if (e.key === 'Escape') { chooseFlat([]); return true; }
    if (del) {
      const ids = many().things.map((t) => t.id), locked = many().things.filter((t) => t.props.locked === true).map((t) => t.id);
      // (What is locked stays, and stays chosen.)
      if (deleteFlat(ids)) chooseFlat(locked);
      return true;
    }
  }
  // (citybuild-8) Esc lets go of one thing chosen, as of many.
  if (e.key === 'Escape' && store.selection?.kind === 'flat') { store.set({ selection: null }); redraw(); return true; }
  if (del && store.selection?.kind === 'flat') {
    const id = store.selection.id;
    const t = thingById(store.world!, id);
    if (t?.props.locked === true) { store.toast('Locked: unlock it in its settings.', 'info'); return true; }
    if (t) { deleteFlat([id]); store.set({ selection: null }); return true; }
  }
  return false;
}

/**
 * Take a building tool in hand. (citybuild-9) A click on the tool already in hand changes nothing; a maker's try waits
 * while another tool is used (each maker keeps its own, drawn only with its tool), for when it is taken again. Only the
 * half-drawn line goes, as it belongs to the tool it was drawn with.
 */
export function takeStep(step: BuildStep): void {
  if (store.tool === 'build' && store.flatTool.step === step) return;
  rememberStep(store.spaceId, step);
  lastStroke = null;
  // (Repeat takes what is chosen with it: as the thing to repeat, and as the places to repeat on.)
  if (step === 'repeat') enterRepeat();
  store.set({ flatTool: { ...store.flatTool, step }, tool: 'build', flatDraft: [], flatFillPeek: null, ...(step === 'repeat' ? { selection: store.selection?.kind === 'flat' ? null : store.selection } : {}) });
  redraw();
}
/** (flatcity-24) The keys 1 to 9 take the tools drawn by hand, in their order in the column. */
export const STEP_KEYS: Partial<Record<BuildStep, string>> = Object.fromEntries(BUILD_STEPS.map((st, i) => [st.id, String(i + 1)]));

function groupOfStep(step: string) { return step === 'ground' || step === 'sheet' || step === 'stamp' || step === 'repeat' || step === 'guides' || step === 'find' || step === 'fill' || step === 'town' || step === 'strip' || step === 'site' || step === 'skyline' || step === 'years' || step === 'divide' ? null : step === 'layout' || step === 'connect' ? 'roads' : step; }

/** (D8013) The ground brush's stroke under way. */
let liveStroke: GroundStroke | null = null;
const watersHere = (w: World) => thingsOf(w, store.spaceId).filter((t) => t.kind === 'lake' || t.kind === 'river');

/** (D8061) The last fitted stroke: the panel's numbers form it again until the next stroke or another tool. */
let lastStroke: KeptStroke | null = null;
/** The numbers of the last stroke as it stands on the map (null: none can be formed again; one out of view is left alone). */
export function lastForm(): FormAsk | null {
  const k = lastStroke, g = store.flatTool.ground;
  if (!k || !store.world || k.spaceId !== store.spaceId || store.tool !== 'build' || store.flatTool.step !== 'ground' || g.mode !== 'brush' || g.brush !== k.st.o.brush || !groundFits(g)) return null;
  const { hs, box: b } = k.st, v = seen?.box;
  if (v && b && (hs.x0 + b[0] * hs.cell > v[2] || hs.x0 + (b[2] + 1) * hs.cell < v[0] || hs.y0 - b[1] * hs.cell < v[1] || hs.y0 - (b[3] + 1) * hs.cell > v[3])) return null;
  return standing(store.world, k);
}
/** The form being shown while a number is changed (nothing of it kept yet), and what is asked of it for the next frame. */
let shaping: { k: KeptStroke; to: Partial<FormAsk> | null; frame: number } | null = null;
/** Form the last stroke with other numbers, at once on the map (at most once a frame); `keepShaped` keeps it. */
export function shapeLast(to: Partial<FormAsk>): void {
  if (!shaping) { if (!lastForm()) return; shaping = { k: lastStroke!, to: null, frame: 0 }; }
  shaping.to = { ...shaping.to, ...to };
  if (!shaping.frame) shaping.frame = requestAnimationFrame(showShaped);
}
function showShaped(): void {
  if (!shaping) return;
  cancelAnimationFrame(shaping.frame); shaping.frame = 0;
  if (!shaping.to || !store.world) return;
  showStroke(store.world, shaping.k.spaceId, shaping.k.st, reshape(shaping.k, shaping.to));
  shaping.to = null; redraw();
}
/** Keep the form shown: one step of Undo (none where its numbers are the ones that stand). */
export function keepShaped(): void {
  if (!shaping) return;
  showShaped();
  const { k } = shaping;
  shaping = null;
  if (!store.world) return;
  showStroke(store.world, k.spaceId, null);
  store.execute((w) => keepForm(w, k, watersHere(w)));
  redraw();
}
/** (D8063) What the view shows, for the size of the ground's brush; the panel is told when that size steps, or the last stroke goes out of view. */
let seen: Seen | null = null, brushShown = '';
export const groundSeen = (): Seen | null => seen;
const seenIn = (view: View): Seen => { const mpp = metresPerPx(view); return { w: view.width * mpp, h: view.height * mpp, mpp, box: nearOf(view)?.box }; };
/** (D8006) The draft being finished was drawn free hand (already rounded). */
let freeHand = false;
/** A line thinned to the points that carry its shape (Douglas and Peucker's way; `tol` metres). */
function thinLine(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!, [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    let far = -1, most = tol;
    for (let i = a + 1; i < b; i++) { const d = L > 1e-9 ? Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L : Math.hypot(pts[i][0] - ax, pts[i][1] - ay); if (d > most) { most = d; far = i; } }
    if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
/** A ring with its corners cut round (Chaikin's way, all round the ring). */
export function roundRing(g: number[], passes = 3): number[] {
  let a = g;
  for (let k = 0; k < passes && a.length >= 6 && a.length < 4000; k++) {
    const b: number[] = [], n = a.length / 2;
    for (let i = 0; i < n; i++) { const x0 = a[i * 2], y0 = a[i * 2 + 1], x1 = a[((i + 1) % n) * 2], y1 = a[((i + 1) % n) * 2 + 1]; b.push(0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1, 0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1); }
    a = b;
  }
  return a;
}
function addDraftPoint(q: Pt) { store.set({ flatDraft: [...store.flatDraft, q[0], q[1]] }); redraw(); }

/** The line or area drawn so far made into the thing of the step. */
function finishDraft(): void {
  const here = flatHere(), g = store.flatDraft, tool = store.flatTool;
  if (!here) return;
  store.set({ flatDraft: [] });
  const n = g.length / 2;
  if (tool.step === 'layout') { if (n >= 3) startLayout(g); redraw(); return; }
  if (tool.step === 'town') { if (n >= 3) townOutline(g); redraw(); return; }
  if (tool.step === 'fill') { if (n >= 3) { if (tool.fill.like) fillLike(g); else store.set({ flatFill: { space: store.spaceId, outline: g, inset: 0 }, ...noGates() }); } redraw(); return; }
  if (tool.step === 'strip') { if (n >= 2) store.set({ flatStrip: { space: store.spaceId, line: g } }); redraw(); return; }
  if (tool.step === 'site') { if (n >= 3) store.set({ flatSite: { space: store.spaceId, outline: g } }); redraw(); return; }
  if (tool.step === 'years') { if (n >= 3) store.set({ flatYears: { space: store.spaceId, outlines: [...(yearsPlace()?.outlines ?? []), { year: nextYear(), ring: g }] } }); redraw(); return; }
  if (tool.step === 'divide') { if (n >= 2) cutAlong(g); redraw(); return; }
  if (tool.step === 'connect') { if (n >= 2) store.set({ flatConnect: { space: store.spaceId, points: g }, flatTool: { ...tool, connect: { ...tool.connect, alt: 0 } } }); redraw(); return; }
  if (tool.step === 'repeat') { if (tool.repeat.where === 'line' ? n >= 2 : n >= 3) setRepeatPlace(tool.repeat.where === 'line' ? { line: g } : { area: g }); redraw(); return; }
  const things: NewThing[] = [];
  let label = '';
  switch (tool.step) {
    case 'roads':
      // (D635) With the tick "Find the way round hills" the road is not laid as clicked: its points go to Connect, which
      // shows the way found; Keep lays it as the same kind of road, and the road pen is back.
      if (tool.roads.findWay && n >= 2 && tool.roads.mode === 'road') {
        store.set({ flatConnect: { space: store.spaceId, points: g, from: 'roads' }, flatTool: { ...tool, step: 'connect', connect: { ...tool.connect, cls: tool.roads.cls, width: tool.roads.width, alt: 0 } } });
        redraw(); return;
      }
      // (citybuild-28) One point and Enter: it says why nothing was made.
      if (n < 2) { tell('A road needs two points or more.', 'info'); return; }
      things.push({ kind: 'road', props: { cls: tool.roads.cls, ...(tool.roads.width !== roadClass(tool.roads.cls).width ? { width: tool.roads.width } : {}), straight: tool.roads.straight, bridges: tool.roads.bridges }, geom: g });
      label = `Add a ${roadClass(tool.roads.cls).name.toLowerCase()}`;
      break;
    case 'land':
      if (n < 3) return;
      things.push({ kind: 'area', props: { cover: tool.land.cover }, geom: !freeHand && tool.land.curved ? roundRing(g) : g });
      label = `Add ${coverOf(tool.land.cover).name.toLowerCase()}`;
      break;
    case 'water':
      if (tool.water.mode === 'draw-lake') { if (n < 3) return; things.push({ kind: 'lake', props: {}, geom: !freeHand && tool.water.curved !== false ? roundRing(g) : g }); label = 'Add a lake'; }
      else { if (n < 2) return; addRiver(g); return; }
      break;
    case 'buildings':
      if (n < 3) return;
      if (tool.buildings.mode === 'block') {
        const made = fillBlock(store.world!, store.spaceId, g, { frontage: tool.buildings.frontage, depth: tool.buildings.depth, gap: tool.buildings.gap, seed: seedOf(g.join(',')) });
        if (!made.length) { tell('No house fits: bigger block or smaller houses.', 'info'); redraw(); return; }
        things.push(...made);
        label = `Fill a block with ${made.length} houses`;
      } else {
        const k = buildingClass(tool.buildings.cls);
        things.push({ kind: 'building', props: { cls: k.id }, geom: g });
        if (k.symbol) { let sx = 0, sy = 0; for (let i = 0; i < g.length; i += 2) { sx += g[i]; sy += g[i + 1]; } things.push({ kind: 'symbol', props: { sym: k.symbol, size: sizeForMap(30, Math.max(here.f.width, here.f.height)) }, geom: [sx / n, sy / n] }); }
        label = `Add a ${k.name.toLowerCase()}`;
      }
      break;
    default: return;
  }
  chooseMade(store.execute((w) => addOnLevel(w, things, label)));
  redraw();
}

/**
 * The key I (D395): the kind of the thing under the pointer is picked up. Its tool is taken with that kind, so the
 * next thing drawn is of it.
 */
function pickUp(): boolean {
  const here = flatHere();
  if (!here || !pointer) return false;
  const id = flatThingAt(pointer.view, pointer.p), t = id ? thingById(store.world!, id) : null;
  if (!t) { tell('Point at a thing, then press I.', 'info'); return true; }
  const ft = store.flatTool;
  let next: typeof ft | null = null, name = '';
  if (t.kind === 'road') { const k = roadClass(t.props.cls); next = { ...ft, step: 'roads', roads: { ...ft.roads, mode: 'road', cls: k.id, width: Number(t.props.width ?? k.width), straight: !!t.props.straight, bridges: t.props.bridges !== false } }; name = k.name; }
  else if (t.kind === 'area') { const k = coverOf(t.props.cover); next = { ...ft, step: 'land', land: { cover: k.id } }; name = k.name; }
  else if (t.kind === 'building') { const k = buildingClass(t.props.cls); next = { ...ft, step: 'buildings', buildings: { ...ft.buildings, mode: 'draw', cls: k.id } }; name = k.name; }
  else if (t.kind === 'name') { const k = nameKind(t.props.nk); next = { ...ft, step: 'names', names: { ...ft.names, nk: k.id } }; name = k.name; }
  else if (t.kind === 'symbol') { next = { ...ft, step: 'symbols', symbols: { sym: String(t.props.sym ?? 'marker'), size: Number(t.props.size ?? 0) } }; name = 'that symbol'; }
  else if (t.kind === 'river') { next = { ...ft, step: 'water', water: { ...ft.water, mode: 'river', source: Number(t.props.source ?? ft.water.source), mouth: Number(t.props.mouth ?? ft.water.mouth) } }; name = 'a river as that one'; }
  else if (t.kind === 'lake') { next = { ...ft, step: 'water', water: { ...ft.water, mode: 'draw-lake' } }; name = 'a lake'; }
  if (!next) return true;
  const was = store.tool === 'build' ? ft.step : null;
  store.set({ tool: 'build', flatTool: next, flatDraft: [], flatLayout: null });
  (document.activeElement as HTMLElement | null)?.blur?.();
  // (citybuild-25) Say which tool is in hand now, when it is another.
  const stepName = (st: string) => [...BUILD_STEPS, ...MAKE_STEPS, ...HELP_STEPS].find((x) => x.id === st)?.name ?? st;
  const mode = next.step === 'buildings' ? ' › Draw one' : next.step === 'roads' ? ' › Draw' : '';
  store.toast(was !== next.step ? `Now ${stepName(next.step)}${mode}: ${name}. What you draw next is of it.` : `Picked up: ${name}. What you draw next is of it.`, 'info');
  redraw();
  return true;
}

// ------------------------------------------------------------------------------------------------ the Layout maker (D394)

/** An outline is there: the layout is tried in it. Its numbers are fitted to the outline's size when that is new. */
export function startLayout(outline: number[]): void {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < outline.length; i += 2) { x0 = Math.min(x0, outline[i]); x1 = Math.max(x1, outline[i]); y0 = Math.min(y0, outline[i + 1]); y1 = Math.max(y1, outline[i + 1]); }
  const long = Math.max(x1 - x0, y1 - y0), l = store.flatTool.layout, was = l.fitted;
  // (Numbers the user set stay for an outline of about the same size; for one much larger or smaller they start anew.)
  const refit = !was || long > was * 1.6 || long < was / 1.6;
  store.set({ flatLayout: { space: store.spaceId, outline, centre: ringCentre(outline) }, ...(refit ? { flatTool: { ...store.flatTool, layout: { ...l, numbers: layoutNumbersFor(long), fitted: long } } } : {}) });
}
/** The whole map as the outline. */
export function layoutWholeMap(): void {
  const f = flatHere()?.f;
  if (!f) return;
  const [w, s, e, n] = frameOf(f);
  store.set({ flatDraft: [] });
  startLayout([w, s, e, s, e, n, w, n]);
  redraw();
}
/** The place a layout is being tried in, on the map in view (one begun on another map is not this map's). */
export function layoutPlace() { const p = store.flatLayout; return p && p.space === store.spaceId ? p : null; }
export function layoutAsk(): LayoutAsk { const l = store.flatTool.layout, id = peekOf?.step === 'layout' ? peekOf.value as typeof l.id : l.id; return { id, numbers: l.numbers[id], main: l.main, wide: l.wide, cover: l.cover, steep: l.steep, seed: l.seed }; }
let tried: { key: string; made: LayoutMade; km: number } | null = null;
/** What the layout chosen lays in the outline, with the numbers as they are now (kept until something changes). */
export function layoutTried(): { made: LayoutMade; km: number } | null {
  const here = flatHere(), place = layoutPlace(), w = store.world;
  if (!here || !place || !w) return null;
  const ask = layoutAsk(), hs = here.f.ground ? heightsOf(w, store.spaceId) : null;
  const key = JSON.stringify([ask, place.outline, place.centre, store.spaceId, w.tableRevision('flat_thing'), hs?.key ?? '', here.f.ground?.sea ?? 0]);
  if (tried?.key !== key) {
    const made = layoutLines(layoutGround(w, store.spaceId), place, ask);
    let m = 0;
    for (const r of made.roads) for (let i = 2; i < r.line.length; i += 2) m += Math.hypot(r.line[i] - r.line[i - 2], r.line[i + 1] - r.line[i - 1]);
    tried = { key, made, km: m / 1000 };
  }
  return tried;
}
/** Keep the layout tried: its roads become ordinary lines of the map, in one step that Undo takes back whole. */
export function keepLayout(): void {
  const here = flatHere(), place = layoutPlace(), t = layoutTried();
  if (!here || !place || !t) return;
  if (here.f.layers.find((l) => l.group === 'roads')?.locked) { store.toast('Roads layer locked: unlock it in Layers.', 'info'); return; }
  if (!t.made.roads.length && !t.made.greens.length) { store.toast(t.made.note || 'Nothing fits in that outline: draw it larger, or make the distances smaller.', 'info'); return; }
  const ask = layoutAsk(), replace = store.flatTool.layout.replace;
  const r = store.execute((w) => layOut(w, store.spaceId, place, ask, { replace, onto: (things) => onLevel(w, things) }));
  store.set({ flatLayout: null });
  chooseMade([] as readonly string[] | null);
  if (r) store.result(`${r.roads.toLocaleString('en')} road${r.roads === 1 ? '' : 's'} laid${r.greens ? ` and ${r.greens} green${r.greens === 1 ? '' : 's'}` : ''}. They are ordinary lines now: choose one with Select to bend or delete it. Undo takes the whole layout back.`);
  redraw();
}

// ------------------------------------------------------------------------------------------------ Connect (D398)

/** The places a line is being connected through, on the map in view. */
export function connectPlace() { const p = store.flatConnect; return p && p.space === store.spaceId ? p : null; }
let connected: { key: string; way: ConnectWay | null } | null = null;
/**
 * The way the line would take: through the places finished, or (while they are still being clicked) through those
 * clicked so far. Kept until something changes.
 */
export function connectTried(): ConnectWay | null {
  const here = flatHere(), w = store.world;
  const points = store.flatTool.step === 'connect' && store.flatDraft.length >= 4 ? store.flatDraft : connectPlace()?.points;
  if (!here || !w || !points || points.length < 4) return null;
  const c = store.flatTool.connect, hs = here.f.ground ? heightsOf(w, store.spaceId) : null;
  const key = JSON.stringify([c, points, store.spaceId, w.tableRevision('flat_thing'), w.tableRevision('flat_chunk'), w.tableRevision('flat_kind'), hs?.key ?? '', here.f.ground?.sea ?? 0]);
  if (connected?.key !== key) {
    const bounds = frameOf(here.f);
    const g = connectGround(w, store.spaceId, connectBox(points, bounds), c.offBuilt);
    connected = { key, way: connectWay(g, points, { water: overWater(roadClass(c.cls)), steep: here.f.ground ? c.steep : 0, offBuilt: c.offBuilt, width: c.width, alt: c.alt }) };
  }
  return connected.way;
}
/** Give the places up (D635: from the road pen's tick, back to the road pen). */
export function giveUpConnect(): void {
  const back = store.flatConnect?.from === 'roads';
  store.set({ flatConnect: null, ...(back ? { flatTool: { ...store.flatTool, step: 'roads' as const } } : {}) });
}
/** Keep the way tried: one line of the kind, in one step. */
export function keepConnect(): void {
  const here = flatHere(), way = connectPlace() ? connectTried() : null;
  if (!here || !way) return;
  if (here.f.layers.find((l) => l.group === 'roads')?.locked) { store.toast('Roads layer locked: unlock it in Layers.', 'info'); return; }
  const c = store.flatTool.connect;
  const ids = store.execute((w) => connectOnMap(w, store.spaceId, way, c.cls, { width: c.width, onto: (things) => onLevel(w, things) }));
  if (!ids) return;
  const back = store.flatConnect?.from === 'roads';
  store.set({ flatConnect: null, ...(back ? { flatTool: { ...store.flatTool, step: 'roads' as const } } : {}) });
  chooseMade(ids as readonly string[] | null);
  store.result('Connected.');
  redraw();
}

// ------------------------------------------------------------------------------------------------ Fill (D400)

/** The area being filled, on the map in view. */
export function fillPlace() { const p = store.flatFill; return p && p.space === store.spaceId ? p : null; }
const areaOfRing = (g: number[]) => { let a = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) a += g[j] * g[i + 1] - g[i] * g[j + 1]; return Math.abs(a) / 2; };
/** A click with "a block or an area": the block of land closed in by roads and water there, or the area of land clicked (the smaller of the two). */
/** For a new place: the gates clicked on the last one go (D410). */
const noGates = () => (store.flatTool.fill.recipe.gateAt ? { flatTool: { ...store.flatTool, fill: { ...store.flatTool.fill, recipe: { ...store.flatTool.fill.recipe, gateAt: undefined } } } } : {});
function fillPick(view: View, p: Pt, q: Pt): void {
  const w = store.world!, id = flatThingAt(view, p), t = id ? thingById(w, id) : null;
  let place: { outline: number[]; inset: number } | null = null;
  for (const reach of BLOCK_REACHES) {
    const ring = blockAt(w, store.spaceId, q[0], q[1], reach);
    if (!ring) continue;
    const cell = Math.max(0.5, reach / 400);
    place = { outline: plainRing(ring, Math.max(1.2, cell)), inset: Number(roadClass(store.flatTool.fill.recipe.street).width) / 2 + Math.max(1.5, cell * 1.5) };
    break;
  }
  if (t && t.kind === 'area' && t.geom.length >= 6 && (!place || areaOfRing(t.geom) < areaOfRing(place.outline))) place = { outline: t.geom.slice(), inset: 0 };
  // "Like there" (D408): the place clicked is measured, not filled.
  if (store.flatTool.fill.like) {
    if (place) fillLike(place.outline); else tell('No block here to measure: click land closed in by roads or water, or an area of land; or choose "Draw round it" and click round the place.', 'info');
    return;
  }
  // A fill made here before (D407) is offered first: to be changed, or taken out.
  const old = fillAt(w, store.spaceId, q[0], q[1]);
  if (old) { store.set({ flatFill: null, flatFillPeek: null, flatFillOld: { space: store.spaceId, id: old.fill.id, block: place } }); redraw(); return; }
  if (!place) { tell('No block here: click land closed in by roads or water (up to some 2 km across), or an area of land; or choose "Draw round it" and click round it.', 'info'); return; }
  store.set({ flatFill: { space: store.spaceId, ...place }, flatFillOld: null, ...noGates() });
  redraw();
}
/** "Like there" (D408): the place inside an outline is measured, and its numbers are the recipe in the panel. Nothing is made. */
export function fillLike(outline: number[]): void {
  const here = flatHere(), w = store.world;
  if (!here || !w) return;
  const t = store.flatTool.fill, like = likeThere(w, store.spaceId, outline, t.recipe, (th) => shownThing(here.f, th));
  if (!like.streets && !like.buildings) { tell('Nothing to measure: no streets or buildings there.', 'info'); return; }
  store.set({ flatFill: null, flatFillOld: null, flatFillPeek: null, flatDraft: [], flatTool: { ...store.flatTool, fill: { ...t, like: false, template: 'like', recipe: like.recipe, seed: 1 } } });
  store.result(`Measured: ${like.streets.toLocaleString('en')} street${like.streets === 1 ? '' : 's'}, ${like.buildings.toLocaleString('en')} building${like.buildings === 1 ? '' : 's'}. The numbers in the panel are that place's now: change any, then give the place to fill.${like.missing.length ? ` Not found there, so left as it was: ${like.missing.join('; ')}.` : ''}`);
  redraw();
}
/** The recipe on the map: the one in the panel, or, while a template in the list is pointed at, that one's (D403). */
export function fillShown(): { recipe: Recipe; seed: number; peek: boolean; /** (D8031) Built on the land: the town builder's numbers (null: Fill's own engine). */ town: TownNumbers | null } {
  const t = store.flatTool.fill, peek = store.flatFillPeek && fillPlace() ? templateOf(store.world, store.flatFillPeek) : null;
  return peek ? { recipe: peek.recipe, seed: 1, peek: true, town: t.land ? townDefaults(peek.id) : null } : { recipe: t.recipe, seed: t.seed, peek: false, town: t.land ? t.town : null };
}
let filled: { key: string; made: FillMade; /** Where an earlier fill is being changed: the buildings and lines in the area that stay. */ stays: Thing[] } | null = null;
/** What the recipe would make in the area: kept until something changes. Streets stop at water and at buildings; buildings keep off water, lines and buildings. */
export function fillTried(forKeep = false): FillMade | null {
  const here = flatHere(), w = store.world, place = fillPlace();
  if (!here || !w || !place) return null;
  const t = fillShown(), hs = here.f.ground ? heightsOf(w, store.spaceId) : null;
  const paint = paintOf(w, store.spaceId);
  const key = JSON.stringify([t.recipe, t.seed, t.town, place, workYear(), paint?.any ? paint.key : '', w.tableRevision('flat_thing'), w.tableRevision('flat_chunk'), w.tableRevision('flat_kind'), hs?.key ?? '', here.f.ground?.sea ?? 0]);
  if (filled?.key !== key || (forKeep && filled.made.said?.endsWith('Keep.'))) {
    const g = place.outline, box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < g.length; i += 2) { box[0] = Math.min(box[0], g[i]); box[1] = Math.min(box[1], g[i + 1]); box[2] = Math.max(box[2], g[i]); box[3] = Math.max(box[3], g[i + 1]); }
    // (A remembered fill being changed, D407: what would go with it counts as not there.)
    // (Working in a year, D422: what the fill will replace, and what is gone by then, counts as not there too.)
    const fixed = fixedLayers(), year = place.again ? null : workYear();
    const going = year === null ? null : new Set(stoodIn(w, store.spaceId, g, year, (th) => shownThing(here.f, th) && !fixed.has(th.layer)));
    const not = place.again ? fillGoes({ id: place.again }, (th) => !fixed.has(th.layer))
      : going ? (th: Thing) => going.has(th.id) || (typeof th.props.gone === 'number' && th.props.gone <= year!) : undefined;
    const all = repeatGround(w, store.spaceId, box, { water: true, built: true, not }), solid = repeatGround(w, store.spaceId, box, { water: true, built: true, lines: false, not });
    const half = Number(roadClass(t.recipe.street).width) / 2;
    // (D8031) On the land: the town builder reads the ground and the streets that are there. A large part shows
    // its streets alone until Keep.
    const made = t.town ? townTried(w, store.spaceId, g, t.recipe, t.town, t.seed, { inset: place.inset, not, shown: (th) => shownThing(here.f, th), stage: forKeep || (box[2] - box[0]) * (box[3] - box[1]) <= TOWN_PREVIEW_ALL ? 'all' : 'streets' }) : fillArea(g, t.recipe, t.seed, {
      inset: place.inset,
      streetFree: (x, y) => !solid.water(x, y) && !solid.built(x, y, half + 1),
      keepBuilding: (ring) => {
        // (Its corners, the middles of its sides and its middle.)
        let mx = 0, my = 0;
        for (let i = 0; i < ring.length; i += 2) {
          const j = (i + 2) % ring.length, ex = (ring[i] + ring[j]) / 2, ey = (ring[i + 1] + ring[j + 1]) / 2;
          mx += ring[i] / (ring.length / 2); my += ring[i + 1] / (ring.length / 2);
          if (all.water(ring[i], ring[i + 1]) || all.built(ring[i], ring[i + 1], 1) || all.water(ex, ey) || all.built(ex, ey, 1)) return false;
        }
        // (Where "how dense" is painted, so many lots in a hundred are built: D405.)
        return !all.water(mx, my) && !all.built(mx, my, 1) && builtAt(paint, mx, my, t.seed);
      },
    });
    if (!t.town) made.streets = joinEnds(w, store.spaceId, made.streets, place.inset ? place.inset + 10 : 20, not);
    // (Of what stays, what lies under the veil: a corner of a building, a point of a line or the middle of one of its parts, inside the area.)
    const under = (th: Thing) => { const q = th.geom; for (let i = 0; i < q.length; i += 2) { if (pointInRing(g, q[i], q[i + 1])) return true; if (th.kind === 'road' && i + 3 < q.length && pointInRing(g, (q[i] + q[i + 2]) / 2, (q[i + 1] + q[i + 3]) / 2)) return true; } return false; };
    filled = { key, made, stays: not ? thingsIn(w, store.spaceId, box).filter((th) => (th.kind === 'building' || th.kind === 'road') && !not(th) && shownThing(here.f, th) && under(th)).slice(0, 4000) : [] };
  }
  return filled.made;
}
// ------------------------------------------------------------------------------------------------ Skyline (D419)

/** The peaks a skyline is tried with, on the map in view. */
export function skylinePlace() { const p = store.flatSkyline; return p && p.space === store.spaceId && p.peaks.length ? p : null; }
/** Whether a peak or its ring is being dragged (the heights are worked out when it is let go). */
export function skylineDragged(): boolean { return drag.kind === 'reach' || drag.kind === 'peak'; }
let skied: { key: string; made: SkylineMade | null; error: string } | null = null;
/** What the peaks would give the buildings: kept until the peaks, the numbers or the map change. */
export function skylineTried(): { made: SkylineMade | null; error: string } | null {
  const place = skylinePlace(), w = store.world;
  if (!place || !w || skylineDragged()) return null;
  const t = store.flatTool.skyline, key = JSON.stringify([place, t.low, t.rise, t.keepHand, t.seed, w.tableRevision('flat_thing'), w.tableRevision('flat_chunk'), w.tableRevision('flat_kind')]);
  if (skied?.key !== key) {
    try { skied = { key, made: skylineOf(w, store.spaceId, place.peaks, { low: t.low, rise: t.rise, keepHand: t.keepHand, seed: t.seed }), error: '' }; }
    catch (e) { skied = { key, made: null, error: e instanceof Error ? e.message : String(e) }; }
  }
  return skied;
}
/** Keep what is tried: the buildings get their heights in one step, and the map shows heights from then on. */
export function keepSkyline(): void {
  const here = flatHere(), made = skylineTried()?.made;
  if (!here || !made || !(made.rises.length + made.back.length)) return;
  if (lockedFor(['building'])) return;
  // (D8054) Lit roofs show heights by themselves (shadows, paler tops): there the colours by height stay as the user has them.
  const seen = here.f.heights || (here.f.town > 0 && here.f.townLook === 'roofs');
  const n = store.execute((w) => {
    const a = skylineOnMap(w, made);
    if (seen) return a;
    const b = setFlat(w, store.spaceId, { heights: true });
    return { label: a.label, diffs: [...a.diffs, ...b.diffs], result: a.result };
  });
  if (!n) return;
  store.set({ flatSkyline: null });
  chooseMade([] as readonly string[] | null);
  store.result(`${made.rises.length.toLocaleString('en')} building${made.rises.length === 1 ? '' : 's'} given a height; the tallest ${made.tallest} m.${seen ? '' : ' Building heights switched on (View button).'}`);
  redraw();
}

// ------------------------------------------------------------------------------------------------ Site (D414)

/** The place a site is tried in, on the map in view. */
// -------------------------------------------------------------------------------------------------- Years (D423)

/** The outlines years are tried with, on the map in view. */
export function yearsPlace() { const p = store.flatYears; return p && p.space === store.spaceId && p.outlines.length ? p : null; }
/** The date the next outline drawn gets: the one typed, else the timeline's year. */
export function nextYear(): number { return store.flatTool.years.year ?? store.renderer?.flatPainter.year ?? 0; }
let spreadTried: { key: string; made: SpreadMade | null; error: string } | null = null;
/** The shapes of a trial's things by the colour of their year, gathered once (see the overlay). */
let yearShapes: { made: SpreadMade; turned: boolean; far: boolean; grow: number; fills: Path2D[]; strokes: Path2D[] } | null = null;
/** What the outlines would give the things inside: kept until the outlines, the ticks or the map change. */
export function yearsTried(): { made: SpreadMade | null; error: string } | null {
  const place = yearsPlace(), w = store.world;
  if (!place || !w) return null;
  const t = store.flatTool.years, key = JSON.stringify([place, t.buildings, t.lines, t.areas, t.keepHand, w.tableRevision('flat_thing'), w.tableRevision('flat_chunk')]);
  if (spreadTried?.key !== key) {
    try { spreadTried = { key, made: spreadOf(w, store.spaceId, place.outlines, { buildings: t.buildings, lines: t.lines, areas: t.areas, keepHand: t.keepHand }), error: '' }; }
    catch (e) { spreadTried = { key, made: null, error: e instanceof Error ? e.message : String(e) }; }
  }
  return spreadTried;
}
/** Keep what is tried: the things inside get their years in one step. */
export function keepYears(): void {
  const here = flatHere(), made = yearsTried()?.made;
  if (!here || !made || !made.gives.length) return;
  const kinds = new Set(made.gives.map((g) => g.t.kind));
  if (lockedFor([...kinds] as FlatKind[])) return;
  const n = store.execute((w) => spreadOnMap(w, made));
  if (!n) return;
  store.set({ flatYears: null });
  chooseMade([] as readonly string[] | null);
  const now = store.renderer?.flatPainter.year ?? null, hidden = now === null ? 0 : made.gives.filter((g) => g.year > now).length;
  store.result(`${n.toLocaleString('en')} thing${n === 1 ? '' : 's'} given a year, ${made.from === made.to ? made.from : `${made.from} to ${made.to}`}. Move the timeline to see the town grow.${hidden ? ` The timeline stands at ${now}: ${hidden.toLocaleString('en')} of them are not built yet.` : ''}`);
  redraw();
}
/** A colour for a year between the earliest and the latest of a trial: dark and cool for the old, bright and warm for the new. */
export const YEAR_RAMP = ['#2c2a6b', '#3f4fa0', '#2f86a8', '#3aa98a', '#8fbf4d', '#e0c23c', '#f0943a', '#e5533a'];
function yearStep(year: number, from: number, to: number): number { return to > from ? Math.max(0, Math.min(YEAR_RAMP.length - 1, Math.floor(((year - from) / (to - from)) * YEAR_RAMP.length))) : 0; }

export function sitePlace() { const p = store.flatSite; return p && p.space === store.spaceId ? p : null; }
let sited: { key: string; made: SiteMade } | null = null;
/** What the recipe would make in the place: kept until something changes. An area of the map that was clicked keeps its own ground. */
export function siteTried(): SiteMade | null {
  const place = sitePlace();
  if (!place) return null;
  const t0 = store.flatTool.site, t = peekOf?.step === 'site' ? { ...t0, r: peekOf.value as typeof t0.r } : t0, key = JSON.stringify([t.r, t.seed, place]);
  if (sited?.key !== key) sited = { key, made: siteIn(place.outline, place.on ? { ...t.r, ground: '' } : t.r, t.seed) };
  return sited.made;
}
/**
 * (D507, flatcity-3) How far round a click a block is looked for, nearer first. The search box must be well over twice
 * the block (a block may fill at most two fifths of it): the last reach finds the Layout's own blocks (main roads
 * every 1,600 m) clicked anywhere inside, which the 1,000 m reach missed past about 1.2 km.
 */
const BLOCK_REACHES = [320, 1000, 2400];

/** A click takes an area of the map, or the block between streets there, as the place. */
function sitePick(view: View, p: Pt, q: Pt): void {
  const w = store.world!, id = flatThingAt(view, p), t = id ? thingById(w, id) : null;
  if (t && t.kind === 'area' && t.geom.length >= 6) { store.set({ flatSite: { space: store.spaceId, outline: t.geom.slice(), on: t.id } }); redraw(); return; }
  for (const reach of BLOCK_REACHES) {
    const ring = blockAt(w, store.spaceId, q[0], q[1], reach);
    if (!ring) continue;
    const cell = Math.max(0.5, reach / 400), inner = insetRing(plainRing(ring, Math.max(1.2, cell)), 6);
    if (inner) { store.set({ flatSite: { space: store.spaceId, outline: inner } }); redraw(); return; }
  }
  tell('No place here: click an area of land, or land closed in by roads or water; or choose "Draw round it" and click round the place.', 'info');
}
/** Keep what is tried: its land, lines and buildings, ordinary things, in one step. */
export function keepSite(): void {
  const here = flatHere(), made = sitePlace() ? siteTried() : null;
  if (!here || !made) return;
  const kinds: FlatKind[] = [];
  if (made.areas.length) kinds.push('area');
  if (made.lines.length) kinds.push('road');
  if (made.buildings.length) kinds.push('building');
  if (lockedFor(kinds)) return;
  const t = store.flatTool.site, tpl = SITE_TEMPLATES.find((x) => x.id === t.template), name = tpl && JSON.stringify(tpl.recipe) === JSON.stringify(t.r) ? tpl.name.toLowerCase() : 'your own';
  const ids = store.execute((w) => siteOnMap(w, store.spaceId, made, name, (things) => onLevel(w, things)));
  if (!ids) return;
  store.set({ flatSite: null });
  chooseMade(ids as readonly string[] | null);
  store.result(`Made: ${made.areas.length} area${made.areas.length === 1 ? '' : 's'} of land, ${made.lines.length} line${made.lines.length === 1 ? '' : 's'}, ${made.buildings.length.toLocaleString('en')} building${made.buildings.length === 1 ? '' : 's'}. They are ordinary things now: move, change or delete any of them.`);
  redraw();
}

// ------------------------------------------------------------------------------------------------ Strip (D409)

/** The line the bands are tried along, on the map in view. */
export function stripPlace() { const p = store.flatStrip; return p && p.space === store.spaceId ? p : null; }
let stripped: { key: string; made: StripMade; side: 1 | -1; line: number[]; moved: number } | null = null;
/** What the bands would make along the line: kept until something changes. Buildings keep off water and off what is on the map. */
/**
 * (flatcity-61, citybuild-24) A template shown on the map while the pointer rests on it in its list (Layout, Strip,
 * Site), once a place is given; it goes back when the pointer leaves. Nothing is chosen by it.
 */
let peekOf: { step: 'layout' | 'strip' | 'site'; value: unknown } | null = null;
export function peekTemplate(step: 'layout' | 'strip' | 'site', value: unknown | null): void {
  const was = peekOf;
  peekOf = value === null ? (peekOf?.step === step ? null : peekOf) : { step, value };
  if (was !== peekOf) redraw();
}
export function stripTried(): StripMade | null {
  const here = flatHere(), w = store.world, place = stripPlace();
  if (!here || !w || !place) return null;
  const t0 = store.flatTool.strip, t = peekOf?.step === 'strip' ? { ...t0, bands: peekOf.value as typeof t0.bands } : t0, hs = here.f.ground ? heightsOf(w, store.spaceId) : null;
  const key = JSON.stringify([t.bands, t.side, t.seed, t.shore, place, w.tableRevision('flat_thing'), w.tableRevision('flat_chunk'), hs?.key ?? '', here.f.ground?.sea ?? 0]);
  if (stripped?.key !== key) {
    const drawn = place.line, both = t.side === 2, room = stripRoom(t.bands) + t.bands.reduce((m, b) => Math.max(m, b.what === 'piers' ? b.length : 0), 0) + 110, box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < drawn.length; i += 2) { box[0] = Math.min(box[0], drawn[i] - room); box[1] = Math.min(box[1], drawn[i + 1] - room); box[2] = Math.max(box[2], drawn[i] + room); box[3] = Math.max(box[3], drawn[i + 1] + room); }
    const all = repeatGround(w, store.spaceId, box, { water: true, built: true });
    const shore = t.shore && !both ? toShore(drawn, (x, y) => all.water(x, y)) : { line: drawn, moved: 0 }, g = shore.moved > 0 ? shore.line : drawn;
    const side = t.side === 1 || t.side === -1 ? t.side : both ? 1 : drySide(g, (x, y) => all.water(x, y));
    const made = stripAlong(g, t.bands, side, t.seed, {
      both,
      keepBuilding: (ring) => {
        let mx = 0, my = 0;
        for (let i = 0; i < ring.length; i += 2) { mx += ring[i] / (ring.length / 2); my += ring[i + 1] / (ring.length / 2); if (all.water(ring[i], ring[i + 1]) || all.built(ring[i], ring[i + 1], 1)) return false; }
        return !all.water(mx, my) && !all.built(mx, my, 1);
      },
    });
    stripped = { key, made, side, line: g, moved: shore.moved };
  }
  return stripped.made;
}
/** The side the bands lie on now (where the panel says "the dry side": the one found). */
export function stripSideNow(): 1 | -1 { stripTried(); return stripped?.side ?? 1; }
/** How many metres of the line were moved onto the water's edge. */
export function stripMoved(): number { stripTried(); return stripped?.moved ?? 0; }
/** Keep what is tried: its land, lines and buildings, ordinary things, in one step. */
export function keepStrip(): void {
  const here = flatHere(), made = stripPlace() ? stripTried() : null;
  if (!here || !made) return;
  const kinds: FlatKind[] = [];
  if (made.areas.length) kinds.push('area');
  if (made.lines.length) kinds.push('road');
  if (made.buildings.length) kinds.push('building');
  if (lockedFor(kinds)) return;
  const t = store.flatTool.strip, tpl = STRIP_TEMPLATES.find((x) => x.id === t.template), name = tpl && JSON.stringify(tpl.bands) === JSON.stringify(t.bands) ? tpl.name.toLowerCase() : 'your bands';
  const ids = store.execute((w) => stripOnMap(w, store.spaceId, made, name, (things) => onLevel(w, things)));
  if (!ids) return;
  store.set({ flatStrip: null });
  chooseMade(ids as readonly string[] | null);
  store.result(`Made: ${made.areas.length} area${made.areas.length === 1 ? '' : 's'} of land, ${made.lines.length} line${made.lines.length === 1 ? '' : 's'}, ${made.buildings.length.toLocaleString('en')} building${made.buildings.length === 1 ? '' : 's'}. They are ordinary things now, yours to change; one Undo takes them all back.`);
  redraw();
}

// ------------------------------------------------------------------------------------------------ Divide (D404)

/** The block or area being divided, on the map in view. */
export function dividePlace() { const p = store.flatDivide; return p && p.space === store.spaceId ? p : null; }
/** A click: the area of land clicked, or the block closed in by roads and water there (the smaller of the two). */
function dividePick(view: View, p: Pt, q: Pt): void {
  const w = store.world!, id = flatThingAt(view, p), t = id ? thingById(w, id) : null;
  let place: { outline: number[]; of: string | null } | null = null;
  for (const reach of BLOCK_REACHES) {
    const ring = blockAt(w, store.spaceId, q[0], q[1], reach);
    if (!ring) continue;
    place = { outline: plainRing(ring, Math.max(1.2, reach / 400)), of: null };
    break;
  }
  if (t && t.kind === 'area' && t.geom.length >= 6 && (!place || areaOfRing(t.geom) < areaOfRing(place.outline))) place = { outline: t.geom.slice(), of: t.id };
  if (!place) { tell('Nothing to divide here (up to 2 km across).', 'info'); return; }
  store.set({ flatDivide: { space: store.spaceId, ...place } });
  redraw();
}
let divided: { key: string; made: Divided } | null = null;
/** The lots the numbers make of the area: kept until a number or the area changes. */
export function divideTried(): Divided | null {
  const place = dividePlace();
  if (!place) return null;
  const d = store.flatTool.divide, key = JSON.stringify([place.outline, d.wide, d.deep, d.back, d.unequal, d.ends, d.turn, d.seed]);
  if (divided?.key !== key) divided = { key, made: lotsOf(place.outline, d, d.seed) };
  return divided.made;
}
/** Keep the lots: areas, lines between them, or both; one step. */
export function keepDivide(): void {
  const place = dividePlace(), made = place ? divideTried() : null, d = store.flatTool.divide;
  if (!flatHere() || !place || !made) return;
  const kinds: FlatKind[] = [];
  if (d.areas) kinds.push('area');
  if (d.lines) kinds.push('road');
  if (lockedFor(kinds)) return;
  const ids = store.execute((w) => divideOnMap(w, store.spaceId, made, { areas: d.areas, cover: d.cover, lines: d.lines, line: d.line, of: place.of, onto: (things) => onLevel(w, things) }));
  if (!ids) return;
  store.set({ flatDivide: null });
  chooseMade(ids as readonly string[] | null);
  store.result(`Divided: ${d.areas ? `${made.lots.length.toLocaleString('en')} lot${made.lots.length === 1 ? '' : 's'}` : ''}${d.areas && d.lines ? ', ' : ''}${d.lines ? `${made.lines.length.toLocaleString('en')} line${made.lines.length === 1 ? '' : 's'} between them` : ''}. They are ordinary things now; one Undo takes them all back.`);
  redraw();
}
/** A line drawn with "along a line": every area it passes through from edge to edge, shown and not locked, is cut. */
function cutAlong(line: number[]): void {
  const here = flatHere();
  if (!here) return;
  const locked = new Set(here.f.layers.filter((l) => l.locked).map((l) => l.id));
  const r = store.execute((w) => cutOnMap(w, store.spaceId, line, (t) => shownThing(here.f, t) && !locked.has(t.layer)));
  if (r) store.result(`Cut: ${r.cut === 1 ? 'one area' : `${r.cut} areas`} into ${r.parts} parts, each with its cover and settings. One Undo joins them again.`);
}

/** The remembered fill clicked on (D407), with what is still its own on the map. */
export function fillOld(): { fill: Filled; streets: number; buildings: number; stay: number; block: { outline: number[]; inset: number } | null } | null {
  const o = store.flatFillOld, w = store.world, here = flatHere();
  if (!o || !w || !here || o.space !== store.spaceId) return null;
  const fill = fillsOf(w, o.space).find((f) => f.id === o.id);
  if (!fill) return null;
  const things = fillThings(w, o.space, fill), fixed = fixedLayers();
  let streets = 0, buildings = 0, stay = 0;
  for (const t of things) { if (t.props.locked === true || fixed.has(t.layer)) stay++; else if (t.kind === 'building') buildings++; else if (t.kind === 'road' && t.props.cls !== fill.recipe.wall) streets++; }
  return { fill, streets, buildings, stay, block: o.block };
}
/** The layers that are locked: what lies on them is fixed for every maker. */
export const fixedLayers = () => new Set((flatHere()?.f.layers ?? []).filter((l) => l.locked).map((l) => l.id));
/** Change a remembered fill: its area and its recipe are back in hand, and it is tried as if its things were not there. Nothing leaves the map before Keep. */
export function changeOldFill(): void {
  const o = fillOld();
  if (!o) return;
  const f = o.fill;
  store.set({ flatFillOld: null, flatFillPeek: null, flatFill: { space: store.spaceId, outline: f.outline.slice(), inset: f.inset, again: f.id }, flatTool: { ...store.flatTool, fill: { ...store.flatTool.fill, template: f.template, recipe: { ...f.recipe }, seed: f.seed, paint: false, land: !!f.town, ...(f.town ? { town: { ...f.town.numbers } } : {}) } } });
  redraw();
}
/** Take a remembered fill out: one Undo brings it back. */
export function takeOutOldFill(): void {
  const o = fillOld();
  if (!o) return;
  const fixed = fixedLayers();
  const r = store.execute((w) => takeOutFill(w, store.spaceId, o.fill.id, (t) => !fixed.has(t.layer)));
  if (!r) return;
  store.set({ flatFillOld: null });
  store.result(`Taken out: ${r.taken.toLocaleString('en')} thing${r.taken === 1 ? '' : 's'}${r.left ? ` (${r.left.toLocaleString('en')} locked stay${r.left === 1 ? 's' : ''})` : ''}. What you changed by hand stays. One Undo brings them back.`);
  redraw();
}
/** Fill the block clicked, inside the remembered fill, and leave that fill as it is. */
export function fillOldBlock(): void {
  const o = fillOld();
  if (!o?.block) return;
  store.set({ flatFillOld: null, flatFill: { space: store.spaceId, ...o.block }, ...noGates() });
  redraw();
}
/** Give up the area in hand: nothing is made, nothing changed. */
export function cancelFill(): void {
  store.set({ flatFill: null, flatFillOld: null, flatFillPeek: null });
  redraw();
}

let lastFill: { space: string; outline: number[]; inset: number; again?: string; things: number; chunks: number } | null = null;
/** The fill kept last, while nothing on the map has changed since (D403): it can be taken back with its area put back. */
export function fillLast() {
  const w = store.world, l = lastFill;
  return l && w && l.space === store.spaceId && w.tableRevision('flat_thing') === l.things && w.tableRevision('flat_chunk') === l.chunks && store.journal.canUndo && (store.journal.undoLabel ?? '').startsWith('Fill with') ? l : null;
}
/** Take the last fill back and put its area back, with the recipe in the panel: to change a number and keep again. */
export function changeLastFill(): void {
  const l = fillLast();
  if (!l) return;
  lastFill = null;
  store.undo();
  // (Where the last fill changed an earlier one, that one is back, and is the one being changed again.)
  store.set({ flatFill: { space: l.space, outline: l.outline, inset: l.inset, ...(l.again ? { again: l.again } : {}) } });
  redraw();
}
/** Keep what is tried: its streets and buildings, ordinary things, in one step. */
export function keepFill(): void {
  if (store.flatFillPeek) store.set({ flatFillPeek: null });
  const here = flatHere(), made = fillPlace() ? fillTried(true) : null;
  if (!here || !made) return;
  const kinds: FlatKind[] = [];
  if (made.streets.length || made.walls?.length) kinds.push('road');
  if (made.buildings.length) kinds.push('building');
  if (made.areas?.length) kinds.push('area');
  if (lockedFor(kinds)) return;
  const t = store.flatTool.fill, tpl = templateOf(store.world, t.template);
  const place = fillPlace()!, fixed = fixedLayers();
  const name = tpl && sameRecipe(tpl.recipe, t.recipe) ? (tpl.mine ? tpl.name : tpl.name.toLowerCase()) : 'your recipe';
  const remember = { template: t.template, outline: place.outline, inset: place.inset, recipe: t.recipe, seed: t.seed, ...(t.land ? { town: { v: TOWN_VERSION, numbers: t.town } } : {}) };
  const again = place.again && fillsOf(store.world!, store.spaceId).some((f) => f.id === place.again) ? place.again : null;
  // (Working in a year, D422: a new fill replaces what stood in its outline: those are gone from that year.)
  const year = workYear();
  let replaced = 0;
  const ids = store.execute((w) => {
    if (again) return changeFillOnMap(w, store.spaceId, again, made, name, { ok: (th) => !fixed.has(th.layer), onto: (things) => onLevel(w, things), remember });
    const stood = year === null ? [] : stoodIn(w, store.spaceId, place.outline, year, (th) => shownThing(here.f, th) && !fixed.has(th.layer));
    const before = stood.length ? goneFrom(w, store.spaceId, stood, year!) : null;
    replaced = before ? before.result.gone + before.result.erased : 0;
    const r = fillOnMap(w, store.spaceId, made, name, (things) => onLevel(w, things), remember);
    return before ? { label: r.label, diffs: [...before.diffs, ...r.diffs], result: r.result } : r;
  });
  if (!ids) return;
  const w = store.world!;
  lastFill = { space: place.space, outline: place.outline, inset: place.inset, ...(again ? { again } : {}), things: w.tableRevision('flat_thing'), chunks: w.tableRevision('flat_chunk') };
  store.set({ flatFill: null });
  chooseMade([]);
  store.result(`${made.said ? `Built on the land: ${made.said}` : `Filled: ${made.streets.length.toLocaleString('en')} street${made.streets.length === 1 ? '' : 's'}, ${made.buildings.length.toLocaleString('en')} building${made.buildings.length === 1 ? '' : 's'}.`} They are ordinary things now, yours to change; one Undo takes them all back.${replaced ? ` What stood there (${replaced.toLocaleString('en')}) is gone from ${year}.` : ''}`);
  redraw();
}

// ------------------------------------------------------------------------------------------------ Repeat (D397)

/** A layer that is locked and would take one of these kinds: said, and true. */
export function lockedFor(kinds: readonly FlatKind[]): boolean {
  const l = flatHere()?.f.layers.find((x) => x.locked && kinds.some((k) => KIND_GROUP[k] === x.group));
  if (l) tell(`The layer ${l.name} is locked: unlock it in Layers to put things on it.`, 'info');
  return !!l;
}
const niceSpacing = (v: number) => (v < 10 ? Math.max(1, Math.round(v)) : v < 100 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10);
/** The distance a stamp is first repeated at: a little more than its greater side. */
export const spacingFor = (st: Stamp) => niceSpacing(Math.max(...stampSides(st)) * 1.5 + 1);
/**
 * Take the Repeat tool: the things chosen with Select (if any) are what it repeats, as they lie together, and
 * their places are where "On what I chose" puts a stamp.
 */
export function enterRepeat(): void {
  const w = store.world;
  if (!w || !flatHere()) return;
  const ids = store.flatMany.length ? many().things.map((t) => t.id) : store.selection?.kind === 'flat' ? [store.selection.id] : [];
  let own: Stamp | null = null;
  const at: number[] = [];
  if (ids.length) {
    try { own = stampOf(w, ids); } catch { own = null; }
    for (const t of thingsByIds(w, ids)) if (t) { const b = bboxOf(t); at.push((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); }
  }
  const r = store.flatTool.repeat, what = r.what.filter((id) => stampById(w, id));
  store.set({
    flatRepeat: { space: store.spaceId, own, at, place: null },
    flatTool: { ...store.flatTool, repeat: { ...r, what, own: !!own, where: r.where === 'chosen' ? 'line' : r.where, ...(own ? { spacing: spacingFor(own) } : {}) } },
  });
}
/** What the Repeat tool holds for the map in view. */
export const repeatHeld = () => { const h = store.flatRepeat; return h && h.space === store.spaceId ? h : null; };
function setRepeatPlace(place: RepeatPlace | null): void {
  const h = repeatHeld() ?? { space: store.spaceId, own: null, at: [] as number[], place: null };
  store.set({ flatRepeat: { ...h, place } });
}
/** Where it is being tried now, for the place chosen in the panel (null: not said yet). */
export function repeatPlaceNow(): RepeatPlace | null {
  const h = repeatHeld(), where = store.flatTool.repeat.where;
  if (!h) return null;
  if (where === 'chosen') return h.at.length ? { at: h.at } : null;
  const p = h.place;
  return p && (where === 'line' ? p.line : where === 'area' ? p.area : p.centre) ? p : null;
}
/** The stamps it draws from: the things chosen (if ticked), then the stamps ticked. */
export function repeatStamps(): Array<{ name: string; stamp: Stamp }> {
  const w = store.world!, r = store.flatTool.repeat, h = repeatHeld(), out: Array<{ name: string; stamp: Stamp }> = [];
  if (r.own && h?.own) out.push({ name: 'what was chosen', stamp: h.own });
  for (const id of r.what) { const st = stampById(w, id); if (st) out.push({ name: w.get('flat_kind', `stamp:${id}`)?.name ?? 'the stamp', stamp: st }); }
  return out;
}
let repeated: { key: string; held: object | null; list: Placement[]; cut: boolean; things: number; ghost: NewThing[] | null; stamps: Stamp[]; name: string } | null = null;
/** What Repeat would place, with the numbers as they are now (kept until something changes). */
export function repeatTried(): { list: Placement[]; cut: boolean; things: number; ghost: NewThing[] | null; stamps: Stamp[]; name: string } | null {
  const here = flatHere(), w = store.world, place = repeatPlaceNow(), h = repeatHeld();
  if (!here || !w || !place) return null;
  const r = store.flatTool.repeat, from = repeatStamps();
  if (!from.length) return null;
  const hs = here.f.ground ? heightsOf(w, store.spaceId) : null;
  const key = JSON.stringify([r, place.at ? 0 : place, store.spaceId, w.tableRevision('flat_thing'), w.tableRevision('flat_chunk'), w.tableRevision('flat_kind'), hs?.key ?? '', here.f.ground?.sea ?? 0]);
  if (!repeated || repeated.key !== key || repeated.held !== h) {
    const ask: RepeatAsk = r, stamps = from.map((x) => x.stamp);
    const pts = place.line ?? place.area ?? place.at ?? [place.centre![0] - r.radius, place.centre![1] - r.radius, place.centre![0] + r.radius, place.centre![1] + r.radius];
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity], pad = Math.abs(r.side) + r.spacing + 50;
    for (let i = 0; i + 1 < pts.length; i += 2) { box[0] = Math.min(box[0], pts[i] - pad); box[1] = Math.min(box[1], pts[i + 1] - pad); box[2] = Math.max(box[2], pts[i] + pad); box[3] = Math.max(box[3], pts[i + 1] + pad); }
    const ground = r.offWater || r.offBuilt ? repeatGround(w, store.spaceId, box, { water: r.offWater, built: r.offBuilt }) : undefined;
    const { list, cut } = repeatPlacements(place, ask, stamps.map(stampRoom), ground);
    let things = 0;
    for (const p of list) things += stamps[p.which].things.length;
    repeated = { key, held: h, list, cut, things, ghost: things <= 5000 ? repeatThings(stamps, list) : null, stamps, name: from.length === 1 ? from[0].name : `${from.length} stamps` };
  }
  return repeated;
}
/** Keep what is tried: on the map, in one step. */
export function keepRepeat(): void {
  const h = repeatHeld(), t = repeatTried();
  if (!h || !t) return;
  if (!t.list.length) { store.toast('Nothing fits: smaller distance, or untick Keeps off.', 'info'); return; }
  if (lockedFor([...new Set(t.stamps.flatMap((st) => st.things.map((x) => x.kind)))])) return;
  const made = store.execute((w) => repeatOnMap(w, store.spaceId, t.stamps, t.list, { onto: (things) => onLevel(w, things), name: t.name }));
  if (!made) return;
  // (Kept: the place is let go, so that the next line or area starts afresh; the things chosen were used.)
  store.set({ flatRepeat: { ...h, place: null, ...(store.flatTool.repeat.where === 'chosen' ? { at: [] } : {}) } });
  chooseMade([]);
  store.result(`Placed ${t.list.length.toLocaleString('en')} time${t.list.length === 1 ? '' : 's'}${t.things !== t.list.length ? ` (${t.things.toLocaleString('en')} things)` : ''}. They are ordinary things now; Undo takes them all back.`);
  redraw();
}
export function cancelRepeat(): void {
  const h = repeatHeld();
  if (h) store.set({ flatRepeat: { ...h, place: null, ...(store.flatTool.repeat.where === 'chosen' ? { at: [] } : {}) }, flatDraft: [] });
  redraw();
}

// ------------------------------------------------------------------------------------------------ what each step makes

/** How wide the river to be drawn is at its source and its mouth, metres. */
const riverWidths = (): [number, number] => { const w = store.flatTool.water; return w.mode === 'stream' ? [1, Math.min(4, w.mouth)] : [w.source, w.mouth]; };
/** `found`: it found its own way down, so where it would have to climb its bed is cut (D8071). */
function addRiver(line: number[], found = false): void {
  const w = store.flatTool.water, stream = w.mode === 'stream', [source, mouth] = riverWidths();
  const props = { source, mouth, carve: w.carve };
  const valley = w.carve > 0 ? carveAlong(store.world!, store.spaceId, line, w.carve, Math.max(props.mouth * 4, 40)) : null;
  const carve = found ? riverBed(store.world!, store.spaceId, { id: '', kind: 'river', geom: line, props }, valley) : valley;
  const ids = store.execute((wd) => {
    const r = addOnLevel(wd, [{ kind: 'river', props, geom: line }], stream ? 'Add a stream' : 'Add a river');
    if (!carve) return r;
    // (The valley it cuts, in the same step: one undo takes both back.)
    const tx = new Tx(wd);
    writeTiles(tx, store.spaceId, carve.hs, carve.h, carve.box, workYear());
    return { ...r, diffs: [...r.diffs, ...tx.finish()] };
  });
  if (ids?.length) store.set({ selection: { kind: 'flat', id: ids[0] } });
}

function makeRiverDownhill(q: Pt): void {
  const ground = riverGround(store.world!, store.spaceId);
  if (!ground) { tell('No ground yet: Ground → Give it ground, or choose Follows my line.', 'info'); return; }
  const way = riverWay(ground, q[0], q[1], riverWidths());
  if (!way) { tell(heightAt(ground.hs, q[0], q[1]) < ground.sea ? 'This is the sea: click on land, or in a lake.' : 'A river runs here already, or there is nowhere downhill.', 'info'); return; }
  addRiver(way.line, true);
}

/** (D8075) A river that ends on the land, or a lake cut by an old edge of the map, carried on. */
export function carryWaterOn(id: string): void {
  const got = store.execute((w) => carryOn(w, store.spaceId, id, { waters: watersHere(w), widths: riverWidths(), onto: (things) => onLevel(w, things) }, workYear()));
  if (!got) tell('Nothing to carry it on to: the land beyond lies higher on every side.', 'info');
  redraw();
}

function makeLake(q: Pt): void {
  const here = flatHere()!, hs = heightsOf(store.world!, store.spaceId);
  if (!hs || !here.f.ground) { tell('No ground yet: Ground → Give it ground, or use Draw a lake.', 'info'); return; }
  // The water rises as far as asked, or to the hollow's brim if that is lower (D382).
  const h0 = heightAt(hs, q[0], q[1]), level = Math.min(h0 + store.flatTool.water.rise, spillLevel(hs, q[0], q[1], store.flatTool.water.rise, here.f.ground.sea) - 0.02);
  const ring = level > h0 + 0.05 ? lakeOutline(hs, q[0], q[1], level) : null;
  if (!ring || ring.length < 6) { tell('No hollow: dig one (Ground → Lower brush) or use Draw a lake.', 'info'); return; }
  const ids = store.execute((w) => addOnLevel(w, [{ kind: 'lake', props: { level }, geom: ring }], 'Add a lake'));
  if (ids?.length) store.set({ selection: { kind: 'flat', id: ids[0] } });
}

function fillBlockAt(q: Pt): boolean {
  const ring = blockAt(store.world!, store.spaceId, q[0], q[1]);
  if (!ring) return false;
  const b = store.flatTool.buildings;
  const made = fillBlock(store.world!, store.spaceId, ring, { frontage: b.frontage, depth: b.depth, gap: b.gap, seed: seedOf(ring.join(',')) });
  if (!made.length) { tell('No house fits: make houses smaller.', 'info'); return true; }
  chooseMade(store.execute((w) => addOnLevel(w, ofKind(made), `Fill a block with ${made.length} houses`)));
  return true;
}

function lineUpClick(q: Pt): void {
  const l = store.flatLineup!, t = thingById(store.world!, l.id);
  if (!t) { store.set({ flatLineup: null }); return; }
  const pts = [...l.pts, q[0], q[1]];
  if (pts.length < 8) { store.set({ flatLineup: { ...l, pts } }); redraw(); return; }
  store.set({ flatLineup: null });
  const n = lineUp({ x: t.geom[0], y: t.geom[1], w: Number(t.props.w ?? 100), h: Number(t.props.h ?? 100), rot: Number(t.props.rot ?? 0) }, [pts[0], pts[1]], [pts[4], pts[5]], [pts[2], pts[3]], [pts[6], pts[7]]);
  if (!n) { tell('Points too close: try again.', 'info'); redraw(); return; }
  store.execute((w) => updateThing(w, t.id, { geom: [n.x, n.y], props: { w: n.w, h: n.h, rot: n.rot } }, 'Line up the picture'));
  redraw();
}

/** (flatcity-32) The houses made along a road or round a block are of the kind chosen in Buildings. */
const ofKind = (made: NewThing[]): NewThing[] => { const cls = store.flatTool.buildings.cls; return cls === 'house' ? made : made.map((t) => (t.kind === 'building' ? { ...t, props: { ...t.props, cls } } : t)); };
function housesAlongNear(q: Pt, mpp: number): void {
  const near = Math.max(30, 20 * mpp);
  const road = thingsIn(store.world!, store.spaceId, [q[0] - near, q[1] - near, q[0] + near, q[1] + near]).filter((t) => t.kind === 'road').map((t) => ({ t, d: nearestOnLine(smoothRoad(t), q[0], q[1]).d })).sort((a, b) => a.d - b.d)[0];
  if (!road || road.d > Math.max(30, 20 * mpp)) { tell('Click a road or street.', 'info'); return; }
  const b = store.flatTool.buildings, k = roadClass(road.t.props.cls);
  const made = housesAlong(store.world!, store.spaceId, smoothRoad(road.t), { roadWidth: Number(road.t.props.width ?? k.width), frontage: b.frontage, depth: b.depth, gap: b.gap, setback: 1.5, sides: 'both', seed: seedOf(road.t.id) + store.world!.tableRevision('flat_thing'), skipId: road.t.id });
  if (!made.length) { tell('No room for houses along that road.', 'info'); return; }
  chooseMade(store.execute((w) => addOnLevel(w, ofKind(made), `Build ${made.length} houses along ${road.t.name || 'the road'}`)));
}

/** (citybuild-23) Houses on one side of a stretch of road: the side pressed on, from the press to where it was let go. */
function housesAlongStretch(a: Pt, b: Pt, mpp: number): void {
  const road = roadNear(a, mpp);
  if (!road) { tell('Press beside a road or street and drag along it: houses are built on that side, along that stretch.'); return; }
  const g = smoothRoad(road.t), na = nearestOnLine(g, a[0], a[1]), nb = nearestOnLine(g, b[0], b[1]);
  const [p0, p1] = na.seg + na.t <= nb.seg + nb.t ? [na, nb] : [nb, na];
  const part = [p0.x, p0.y, ...g.slice(2 * (p0.seg + 1), 2 * (p1.seg + 1)), p1.x, p1.y];
  if (part.length < 4 || Math.hypot(p1.x - p0.x, p1.y - p0.y) < 4) { housesAlongNear(a, mpp); return; }
  // (The side: left or right of the road as it runs, where the press was.)
  const i = Math.min(2 * na.seg, g.length - 4), ux = g[i + 2] - g[i], uy = g[i + 3] - g[i + 1];
  const left = ux * (a[1] - na.y) - uy * (a[0] - na.x) > 0;
  const bo = store.flatTool.buildings, k = roadClass(road.t.props.cls);
  const made = housesAlong(store.world!, store.spaceId, part, { roadWidth: Number(road.t.props.width ?? k.width), frontage: bo.frontage, depth: bo.depth, gap: bo.gap, setback: 1.5, sides: left ? 'left' : 'right', seed: seedOf(road.t.id) + store.world!.tableRevision('flat_thing'), skipId: road.t.id });
  if (!made.length) { tell('No room for houses along that stretch.'); return; }
  const ids = store.execute((w) => addOnLevel(w, ofKind(made), `Build ${made.length} houses along ${road.t.name || 'the road'}`));
  chooseMade(ids);
}
/** The stretch a drag along a road would take (for the overlay): the part of the road between the press and the pointer. */
function alongStretch(a: Pt, b: Pt, mpp: number): number[] | null {
  const road = roadNear(a, mpp);
  if (!road) return null;
  const g = smoothRoad(road.t), na = nearestOnLine(g, a[0], a[1]), nb = nearestOnLine(g, b[0], b[1]);
  const [p0, p1] = na.seg + na.t <= nb.seg + nb.t ? [na, nb] : [nb, na];
  return [p0.x, p0.y, ...g.slice(2 * (p0.seg + 1), 2 * (p1.seg + 1)), p1.x, p1.y];
}
/** (flatcity-43) The turn or the size a drag of a handle gives, about the middle of what is chosen. */
function xfOfDrag(d: { kind: 'turn' | 'size'; about: Pt; from: Pt; to: Pt }): Xf | null {
  const [ox, oy] = d.about;
  if (d.kind === 'turn') {
    const a0 = Math.atan2(d.from[0] - ox, d.from[1] - oy), a1 = Math.atan2(d.to[0] - ox, d.to[1] - oy);
    let turn = ((a1 - a0) * 180) / Math.PI;
    turn = ((turn + 540) % 360) - 180;
    if (!altHeld) turn = Math.round(turn); // (whole degrees; Alt: free)
    return Math.abs(turn) < 0.5 ? null : { turn, about: d.about };
  }
  const r0 = Math.hypot(d.from[0] - ox, d.from[1] - oy), r1 = Math.hypot(d.to[0] - ox, d.to[1] - oy);
  if (r0 <= 0) return null;
  const scale = Math.max(0.05, Math.round((r1 / r0) * 100) / 100);
  return Math.abs(scale - 1) < 0.01 ? null : { scale, about: d.about };
}
/**
 * (citybuild-7) After something is made: what was made is chosen when it is one thing; else the earlier choice is let
 * go, so no stale choice waits to be deleted by mistake.
 */
function chooseMade(ids: readonly string[] | null | undefined): void {
  if (!ids) return;
  if (ids.length === 1) store.set({ selection: { kind: 'flat', id: ids[0] }, flatMany: [] });
  else store.set({ flatMany: [], ...(store.selection?.kind === 'flat' ? { selection: null } : {}) });
}
export const letGoAfterKeep = (ids?: readonly string[] | null): void => chooseMade(ids ?? []);

function placeSymbol(q: Pt): void {
  const here = flatHere()!, s = store.flatTool.symbols;
  const size = s.size > 0 ? s.size : sizeForMap(30, Math.max(here.f.width, here.f.height));
  const ids = store.execute((w) => addOnLevel(w, [{ kind: 'symbol', props: { sym: s.sym, size }, geom: q }], 'Add a symbol'));
  if (ids?.length) store.set({ selection: { kind: 'flat', id: ids[0] } });
}

/**
 * (flatcity-35) A name typed right on the map where it was clicked: a small box there, Enter places it, Esc gives up.
 * (No window for each name.)
 */
function typeHere(placeholder: string, start = ''): Promise<string | null> {
  return new Promise((resolve) => {
    const at = screenAt ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const box = document.createElement('input');
    box.className = 'flat-type-here';
    box.value = start;
    box.placeholder = placeholder;
    box.setAttribute('data-testid', 'flat-type-here');
    box.style.left = `${Math.min(window.innerWidth - 230, at.x + 8)}px`;
    box.style.top = `${Math.min(window.innerHeight - 40, at.y - 14)}px`;
    let done = false;
    const end = (v: string | null) => { if (done) return; done = true; box.remove(); resolve(v && v.trim() ? v.trim() : null); };
    box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') end(box.value); else if (e.key === 'Escape') end(null); });
    box.addEventListener('blur', () => end(box.value));
    document.body.appendChild(box);
    setTimeout(() => box.focus(), 0);
  });
}
/** (citybuild-20) A road or river named by a click with Names: the name typed (or written in the panel) runs along it. */
async function nameAlong(t: Thing): Promise<void> {
  const typed = store.flatTool.names.text.trim();
  const text = typed || await typeHere(t.kind === 'road' ? `Name of this ${roadClass(t.props.cls).name.toLowerCase()}` : 'Name of this river', t.name ?? '');
  if (!text) return;
  store.execute((w) => updateThing(w, t.id, { name: text }, `Name it "${text}"`));
  store.set({ selection: { kind: 'flat', id: t.id }, flatMany: [] });
  redraw();
}
/** (citybuild-19) A strip along a road: its line is the road's, its first band left empty over the road and its pavement. */
function stripOnRoad(t: Thing): void {
  const st = store.flatTool.strip, half = Math.round(Number(t.props.width ?? roadClass(t.props.cls).width) / 2 + 1);
  const bands = st.bands[0]?.what === 'gap' ? st.bands : [{ what: 'gap' as const, width: half }, ...st.bands];
  store.set({ flatDraft: [], flatStrip: { space: store.spaceId, line: smoothRoad(t) }, flatTool: { ...store.flatTool, strip: { ...st, bands, shore: false } } });
  if (bands !== st.bands) tell(`Along ${t.name || 'the road'}: band 1 is left empty over the road (${half} m), so the bands build beside it.`);
  redraw();
}
/** (citybuild-31) Copies along a road start beside it, on both sides, off what is built (not on the road itself). */
function repeatBesideRoad(t: Thing): void {
  const r = store.flatTool.repeat, sts = repeatStamps();
  const deep = sts.length ? Math.max(...sts.map((x) => Math.min(...stampSides(x.stamp)))) : 10;
  const side = Math.round(Number(t.props.width ?? roadClass(t.props.cls).width) / 2 + deep / 2 + 2);
  if (r.side > 0 && r.both && r.offBuilt) return;
  store.set({ flatTool: { ...store.flatTool, repeat: { ...r, side: Math.max(r.side, side), both: true, offBuilt: true } } });
}

async function placeName(q: Pt): Promise<void> {
  const here = flatHere()!, n = store.flatTool.names, k = nameKind(n.nk);
  const text = n.text.trim() || await typeHere(`The ${k.name.toLowerCase()}'s name`);
  if (!text) return;
  const size = sizeForMap(k.size, Math.max(here.f.width, here.f.height));
  const ids = store.execute((w) => addOnLevel(w, [{ kind: 'name', name: text, props: { nk: k.id, size }, geom: q }], `Add the name "${text}"`));
  if (ids?.length) store.set({ selection: { kind: 'flat', id: ids[0] } });
}

async function placePicture(view: View, p: Pt, q: Pt): Promise<void> {
  const pic = store.flatTool.pictures;
  if (!pic.file) { tell('Choose a picture first (Add a picture… above).', 'info'); return; }
  if (/\.(mp4|webm|mov)$/i.test(pic.file)) await prepareVideos([{ file: pic.file, play: {} }], 0).catch(() => undefined);
  else await preloadImages([pic.file]);
  const here = flatHere()!;
  const long = Math.max(here.f.width, here.f.height);
  let thing: NewThing;
  if (pic.mode === 'screen') {
    const [ux, uy] = rotatePoint(p[0], p[1], view.cx, view.cy, -view.rotation);
    // (A quarter of the frame across, or less: a small picture at its own size, D386.)
    const img = imageNow(pic.file), w = img?.naturalWidth ? Math.min(0.25, Math.max(0.03, img.naturalWidth / view.width)) : 0.25;
    thing = { kind: 'picture', props: { file: pic.file, on: 'screen', w, opacity: pic.opacity, blend: pic.blend }, geom: [ux / view.width, uy / view.height] };
  } else if (pic.mode === 'pin') thing = { kind: 'picture', props: { file: pic.file, pin: true }, geom: q };
  else {
    // On the ground: a fifth of the view across (a scan to trace: most of the map, half see-through).
    const w = pic.mode === 'trace' ? Math.min(here.f.width, here.f.height * 1.5) : Math.min(long / 3, view.width * metresPerPx(view) / 5);
    // (Its own shape: the picture or the video is loaded by now, D386; a shape guessed only if it never loads.)
    const img = imageNow(pic.file), vid = /\.(mp4|webm|mov)$/i.test(pic.file) ? videoNow(pic.file, 0, {}, 'export') : null;
    const ratio = img && img.naturalWidth ? img.naturalHeight / img.naturalWidth : vid && vid.videoWidth ? vid.videoHeight / vid.videoWidth : 0.66;
    thing = { kind: 'picture', props: { file: pic.file, on: 'ground', w, h: w * ratio, rot: 0, opacity: pic.mode === 'trace' ? 0.5 : pic.opacity, blend: pic.blend, trace: pic.mode === 'trace' }, geom: q };
  }
  const ids = store.execute((w) => addOnLevel(w, [thing], pic.mode === 'pin' ? 'Pin a photo' : pic.mode === 'trace' ? 'Put a scan to trace' : 'Add a picture'));
  if (ids?.length) store.set({ selection: { kind: 'flat', id: ids[0] } });
}

// ------------------------------------------------------------------------------------------------ shown while working

/** Drawn over the map (in the overlay, unturned pixels): the line or area being drawn, the brush, the thing chosen. */
export function drawFlatOverlay(ctx: CanvasRenderingContext2D, view: View): void {
  const here = flatHere();
  if (!here || store.pageNow() !== 'map') return;
  const mpp = metresPerPx(view);
  seen = seenIn(view);
  ctx.save();
  // A picture being lined up: each point on it (orange) joined to where it belongs (green).
  const lu = store.flatLineup;
  if (lu) {
    ctx.lineWidth = 2;
    for (let i = 0; i < lu.pts.length; i += 2) {
      const p = toScreen(view, lu.pts[i], lu.pts[i + 1]), onPicture = (i / 2) % 2 === 0;
      if (!onPicture) { const a = toScreen(view, lu.pts[i - 2], lu.pts[i - 1]); ctx.strokeStyle = '#2b2620'; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); ctx.setLineDash([]); }
      ctx.fillStyle = onPicture ? '#e8710a' : '#188038'; ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = uiFont(11, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.floor(i / 4) + 1), p[0], p[1] + 0.5);
    }
  }
  const line = (g: number[], close: boolean, colour: string, width: number, dash: number[] = []) => {
    if (g.length < 2) return;
    ctx.beginPath();
    for (let i = 0; i < g.length; i += 2) { const s = toScreen(view, g[i], g[i + 1]); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); }
    if (close) ctx.closePath();
    ctx.setLineDash(dash); ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = width + 2; ctx.stroke();
    ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke(); ctx.setLineDash([]);
  };
  // The guides (D399): thin lines over the map, across the whole view; the one symmetry is on about is stronger.
  const f = here.f, sym = f.symmetry ? symmetryOf(f) : null;
  if ((store.tool === 'build' || store.tool === 'select') && f.guidesShown && (f.guides.length || drag.kind === 'guide')) {
    const c0 = toPlan(view, [0, 0]), c1 = toPlan(view, [view.width, 0]), c2 = toPlan(view, [view.width, view.height]), c3 = toPlan(view, [0, view.height]);
    if (c0 && c1 && c2 && c3) {
      const corners = [c0, c1, c2, c3], mx = (c0[0] + c2[0]) / 2, my = (c0[1] + c2[1]) / 2, L = Math.hypot(c2[0] - c0[0], c2[1] - c0[1]);
      const seg = (ax: number, ay: number, bx: number, by: number) => { const a = toScreen(view, ax, ay), b = toScreen(view, bx, by); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); };
      // (A line through a place in a direction, as much of it as the view can show.)
      const through = (x: number, y: number, dx: number, dy: number, half = false) => { const t = (mx - x) * dx + (my - y) * dy; if (half) { if (t + L > 0) seg(x, y, x + dx * (t + L), y + dy * (t + L)); } else seg(x + dx * (t - L), y + dy * (t - L), x + dx * (t + L), y + dy * (t + L)); };
      const dot = (x: number, y: number) => { const a = toScreen(view, x, y); ctx.moveTo(a[0] + 3, a[1]); ctx.arc(a[0], a[1], 3, 0, Math.PI * 2); };
      const drawn = drag.kind === 'guide' ? guideFrom(drag.from, drag.to, mpp) : null;
      // (Within the map's own rectangle: guides are for what is on it.)
      ctx.save();
      ctx.beginPath();
      { const [w, s, e, n] = frameOf(f); [[w, s], [e, s], [e, n], [w, n]].forEach(([x, y], i) => { const a = toScreen(view, x, y); if (i) ctx.lineTo(a[0], a[1]); else ctx.moveTo(a[0], a[1]); }); }
      ctx.closePath(); ctx.clip();
      for (const g of drawn ? [...f.guides, drawn] : f.guides) {
        const on = !!sym && f.symmetry!.guide === g.id;
        ctx.beginPath();
        if (g.kind === 'line') { const l = Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]) || 1; through(g.a[0], g.a[1], (g.b[0] - g.a[0]) / l, (g.b[1] - g.a[1]) / l); dot(g.a[0], g.a[1]); dot(g.b[0], g.b[1]); }
        else if (g.kind === 'circle') { for (let k = 0; k <= 120; k++) { const a = toScreen(view, g.c[0] + g.r * Math.cos((k * Math.PI) / 60), g.c[1] + g.r * Math.sin((k * Math.PI) / 60)); if (k) ctx.lineTo(a[0], a[1]); else ctx.moveTo(a[0], a[1]); } dot(g.c[0], g.c[1]); }
        else if (g.kind === 'ways') {
          for (let k = 0; k < g.n; k++) { const a = ((g.angle + (360 * k) / g.n) * Math.PI) / 180; through(g.c[0], g.c[1], Math.sin(a), Math.cos(a), true); }
          dot(g.c[0], g.c[1]);
        } else {
          // (A grid: the lines of both ways that cross the view; too close to tell apart, every few of them.)
          const a = (g.angle * Math.PI) / 180, every = Math.max(1, Math.ceil((7 * mpp) / g.step));
          for (const [ux, uy] of [[Math.sin(a), Math.cos(a)], [Math.cos(a), -Math.sin(a)]]) {
            const ps = corners.map((c) => (c[0] - g.c[0]) * ux + (c[1] - g.c[1]) * uy), lo = Math.ceil(Math.min(...ps) / g.step), hi = Math.floor(Math.max(...ps) / g.step);
            for (let k = Math.ceil(lo / every) * every; k <= hi; k += every) through(g.c[0] + ux * g.step * k, g.c[1] + uy * g.step * k, uy, -ux);
          }
        }
        // (Thin, and the one symmetry is on about in long dashes: what lies under a guide still shows.)
        ctx.setLineDash(g === drawn ? [5, 4] : on ? [11, 6] : []);
        if (g.kind !== 'grid') { ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2.2; ctx.stroke(); }
        ctx.strokeStyle = on ? '#c2185b' : g.kind === 'grid' ? 'rgba(0,151,167,0.5)' : '#0097a7'; ctx.lineWidth = on ? 1.3 : 1; ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }
  // With symmetry on: where the pointer is in the other parts (what is placed here is placed there too).
  if (sym && store.tool === 'build' && cursor && store.flatTool.step !== 'guides' && store.flatTool.step !== 'ground' && store.flatTool.step !== 'sheet') {
    ctx.beginPath();
    for (let k = 1; k < sym.ops.length; k++) { const q = opPoints(cursor, sym, sym.ops[k]), a = toScreen(view, q[0], q[1]); ctx.moveTo(a[0] - 5, a[1]); ctx.lineTo(a[0] + 5, a[1]); ctx.moveTo(a[0], a[1] - 5); ctx.lineTo(a[0], a[1] + 5); }
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#c2185b'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // A thing's shape in one stroke: a ring, a line, or a small ring for what stands at one place.
  const outline = (kind: string, g: number[], colour: string, width: number) => {
    if (kind === 'symbol' || kind === 'name' || kind === 'picture') { const sc = toScreen(view, g[0], g[1]); ctx.beginPath(); ctx.arc(sc[0], sc[1], 7, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = width + 2; ctx.stroke(); ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke(); return; }
    line(g, kind === 'area' || kind === 'building' || kind === 'lake', colour, width);
  };
  const handles = (g: number[], hot = -1) => { for (let i = 0; i < g.length; i += 2) { const s = toScreen(view, g[i], g[i + 1]); ctx.fillStyle = i / 2 === hot ? '#ffb020' : '#fff'; ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 1.5; ctx.fillRect(s[0] - 3.5, s[1] - 3.5, 7, 7); ctx.strokeRect(s[0] - 3.5, s[1] - 3.5, 7, 7); } };
  const trueWidth = (g: number[], cls: string, width: number) => {
    if (g.length < 4) return;
    const k = roadClass(cls);
    ctx.beginPath();
    for (let i = 0; i < g.length; i += 2) { const sc = toScreen(view, g[i], g[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
    ctx.save(); ctx.globalAlpha = 0.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const px = Math.max(2, (width || k.width) / mpp);
    ctx.strokeStyle = k.casing ?? 'rgba(0,0,0,0.5)'; ctx.lineWidth = px + 2; ctx.stroke();
    ctx.strokeStyle = k.fill; ctx.lineWidth = px; ctx.stroke();
    ctx.restore();
  };
  /** A few words on the map, on a pale chip (a note, a count, the keys that work now). */
  const label = (text: string, x: number, y: number, faint = false) => {
    ctx.font = uiFont(12, faint ? 400 : 600); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const w = Math.min(ctx.measureText(text).width, 520) + 12, X = Math.max(4, Math.min(view.width - w - 4, x)), Y = Math.max(12, Math.min(view.height - 12, y));
    ctx.fillStyle = faint ? 'rgba(20,22,28,0.55)' : 'rgba(20,22,28,0.86)'; ctx.fillRect(X, Y - 10, w, 20);
    ctx.fillStyle = faint ? 'rgba(255,255,255,0.85)' : '#fff'; ctx.fillText(text, X + 6, Y + 0.5, 508);
  };
  // The line or area being drawn, on to the pointer.
  if (store.tool === 'build' && store.flatDraft.length) {
    const g = cursor ? [...store.flatDraft, cursor[0], cursor[1]] : store.flatDraft;
    const area = ['land', 'buildings', 'layout', 'fill', 'site', 'years', 'town'].includes(store.flatTool.step) || (store.flatTool.step === 'water' && store.flatTool.water.mode === 'draw-lake') || (store.flatTool.step === 'repeat' && store.flatTool.repeat.where === 'area');
    // (With symmetry on, D399: the same line or area as it will lie in the other parts.)
    if (sym && !['layout', 'connect', 'repeat', 'fill', 'strip', 'site', 'years', 'divide', 'town'].includes(store.flatTool.step)) for (let k = 1; k < sym.ops.length; k++) line(opPoints(g, sym, sym.ops[k]), area, '#c2185b', 1, [4, 4]);
    // (citybuild-12) A road being drawn at its kind's true width and colour, a little see-through until it is finished.
    if (store.flatTool.step === 'roads' || store.flatTool.step === 'connect') trueWidth(g, store.flatTool.step === 'roads' ? store.flatTool.roads.cls : store.flatTool.connect.cls, store.flatTool.step === 'roads' ? store.flatTool.roads.width : store.flatTool.connect.width);
    line(g, area, '#1a73e8', store.flatTool.step === 'roads' ? 1 : 2, area ? [6, 4] : store.flatTool.step === 'roads' ? [4, 4] : []);
    handles(store.flatDraft);
  }
  // (D8046) The blocks of a built city that do not fit what was changed there by hand.
  if (store.tool === 'build' || store.tool === 'select') drawRefit(ctx, view, 'rgb(217,102,26)');
  // (D8037) The city in hand: its ground, its parts and their names, its streets as a sketch, what the brush covers.
  if (store.tool === 'build' && store.flatTool.step === 'town') drawTown(ctx, view, cursor, { line, label });
  // A layout being tried (D394): its outline, its roads as they would lie (wide ones thicker), its greens, its centre.
  if (store.tool === 'build' && store.flatTool.step === 'layout' && layoutPlace()) {
    const place = layoutPlace()!, t = layoutTried();
    line(place.outline, true, '#1a73e8', 1.5, [6, 4]);
    if (t) {
      ctx.fillStyle = 'rgba(110,170,90,0.55)';
      for (const g of t.made.greens) { ctx.beginPath(); for (let i = 0; i < g.length; i += 2) { const s = toScreen(view, g[i], g[i + 1]); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); } ctx.closePath(); ctx.fill(); }
      const pass = (wide: boolean, colour: string, width: number) => {
        ctx.beginPath();
        for (const r of t.made.roads) { if (r.wide !== wide) continue; for (let i = 0; i < r.line.length; i += 2) { const s = toScreen(view, r.line[i], r.line[i + 1]); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); } }
        ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = width + 2.2; ctx.stroke();
        ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke();
      };
      pass(false, '#3d3a36', 1.4); pass(true, '#d9661a', 3);
    }
    if (layoutKind(store.flatTool.layout.id).centre) {
      const s = toScreen(view, place.centre[0], place.centre[1]);
      ctx.beginPath(); ctx.arc(s[0], s[1], 6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }
  // (D8011) In the Water step: a ring where a lake or river no longer fits the ground.
  if (store.tool === 'build' && store.flatTool.step === 'water' && store.world) {
    const waters = thingsOf(store.world, store.spaceId).filter((t) => t.kind === 'lake' || t.kind === 'river');
    for (const m of waters.length ? waterMisfits(store.world, store.spaceId, waters) : []) {
      const sc = toScreen(view, m.at[0], m.at[1]);
      ctx.beginPath(); ctx.arc(sc[0], sc[1], 9, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  // The ground brush.
  if (store.tool === 'build' && store.flatTool.step === 'ground' && store.flatTool.ground.mode === 'brush') {
    // (D8074) A lake being painted: its water.
    const shore = liveStroke && lakeShore(liveStroke);
    if (shore) {
      const pal = paletteOf(store.world, here.f);
      ctx.beginPath();
      for (let i = 0; i < shore.length; i += 2) { const sc = toScreen(view, shore[i], shore[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
      ctx.closePath(); ctx.fillStyle = pal.water; ctx.fill(); ctx.strokeStyle = pal.bank; ctx.lineWidth = 1.1; ctx.stroke();
    }
    const b = groundBrushNow(store.flatTool.ground, here.f, seen), size = `${b.radius}:${b.strength}:${lastForm() ? 1 : 0}`;
    if (size !== brushShown) { brushShown = size; setTimeout(() => store.notify(), 0); }
    if (cursor) {
      const s = toScreen(view, cursor[0], cursor[1]), r = (liveStroke?.o.radius ?? b.radius) / mpp;
      ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  if (drag.kind === 'stroke' && !liveStroke) line(drag.points.flat(), false, 'rgba(255,255,255,0.8)', 1.5, [3, 3]);
  if (drag.kind === 'box') {
    const a = drag.from, b = drag.to;
    if (store.flatTool.step === 'roads') {
      line([a[0], a[1], b[0], a[1], b[0], b[1], a[0], b[1]], true, '#1a73e8', 1.5, [6, 4]);
      // (citybuild-13) The streets the grid will make, and how many, while it is dragged.
      const r = store.flatTool.roads;
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= 4 * mpp && Math.abs(b[0] - a[0]) / Math.max(1, r.spacing) < 400 && Math.abs(b[1] - a[1]) / Math.max(1, r.spacing) < 400) {
        const streets = streetGrid(a, b, r.spacing, r.angle, r.gridCls ?? 'street');
        for (const st of streets) trueWidth(st.geom, r.gridCls ?? 'street', roadClass(r.gridCls ?? 'street').width);
        const sb = toScreen(view, Math.max(a[0], b[0]), Math.min(a[1], b[1]));
        label(`${streets.length.toLocaleString('en')} street${streets.length === 1 ? '' : 's'}, every ${r.spacing} m`, sb[0] + 10, sb[1] + 14);
      }
    }
    else {
      const q = boxDragged(a, b);
      line(rectRing(q.x, q.y, q.w, q.d, q.ang), true, '#1a73e8', 1.5);
    }
  }
  // Connect being tried (D398): the way the line would take, and the places it passes.
  if (store.tool === 'build' && store.flatTool.step === 'connect') {
    const way = connectTried(), place = connectPlace();
    if (way) {
      const sm = smoothRoad({ geom: way.line, props: {} } as unknown as Thing);
      ctx.beginPath();
      for (let i = 0; i < sm.length; i += 2) { const sc = toScreen(view, sm[i], sm[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 6; ctx.stroke();
      ctx.strokeStyle = '#d9661a'; ctx.lineWidth = 3; ctx.stroke();
      // (citybuild-12) And as it will be: the kind's true width and colour, a little see-through.
      trueWidth(sm, store.flatTool.connect.cls, store.flatTool.connect.width);
    }
    if (place && !store.flatDraft.length) handles(place.points);
  }
  // Fill being tried (D400): the area, and the streets and buildings as they would lie.
  if (store.tool === 'build' && store.flatTool.step === 'fill') {
    // "How dense" as painted (D405), and as the stroke in hand would leave it: the less is built, the darker.
    const paint = paintOf(store.world!, store.spaceId), ft = store.flatTool.fill;
    if (paint && (paint.any || (drag.kind === 'stroke' && ft.paint))) {
      const v = drag.kind === 'stroke' && ft.paint ? painted(paint, drag.points, ft.brush, ft.dense) : paint.v;
      for (let r = 0; r < paint.rows; r++) for (let c = 0; c < paint.cols; c++) {
        const val = v[r * paint.cols + c];
        if (val >= 100) continue;
        const x = paint.x0 + c * paint.cell, y = paint.y0 - r * paint.cell, a = toScreen(view, x, y), b2 = toScreen(view, x + paint.cell, y), c2 = toScreen(view, x + paint.cell, y - paint.cell), d2 = toScreen(view, x, y - paint.cell);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(c2[0], c2[1]); ctx.lineTo(d2[0], d2[1]); ctx.closePath();
        ctx.fillStyle = `rgba(40,50,120,${(0.08 + 0.42 * (1 - val / 100)).toFixed(3)})`; ctx.fill();
      }
    }
    if (ft.paint && cursor) {
      const sc = toScreen(view, cursor[0], cursor[1]), rr = Math.max(ft.brush, (paint?.cell ?? 0) * 0.75) / mpp;
      ctx.beginPath(); ctx.arc(sc[0], sc[1], rr, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#28327a'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    const place = fillPlace(), made = place && !store.flatDraft.length ? fillTried() : null;
    if (made) {
      // A fill being changed (D407): what is there now lies under a veil of the paper, what is tried over it.
      if (place?.again) {
        ctx.beginPath();
        for (let i = 0; i < place.outline.length; i += 2) { const sc = toScreen(view, place.outline[i], place.outline[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
        ctx.closePath(); ctx.save(); ctx.globalAlpha = 0.86; ctx.fillStyle = paletteOf(store.world, here.f).paper; ctx.fill(); ctx.restore();
        // (What stays, the roads round it and what was locked or changed by hand, shows through as it is.)
        const ink = paletteOf(store.world, here.f).ink;
        for (const th of filled?.stays ?? []) {
          ctx.beginPath();
          for (let i = 0; i < th.geom.length; i += 2) { const sc = toScreen(view, th.geom[i], th.geom[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
          ctx.save(); ctx.globalAlpha = 0.6;
          if (th.kind === 'building') { ctx.closePath(); ctx.fillStyle = ink; ctx.fill(); } else { ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, Number(th.props.width ?? roadClass(th.props.cls).width) / mpp); ctx.stroke(); }
          ctx.restore();
        }
      }
      const W = ctx.canvas.width, H = ctx.canvas.height;
      // (A square left open, D410.)
      for (const a of made.areas ?? []) {
        ctx.beginPath();
        for (let i = 0; i < a.geom.length; i += 2) { const sc = toScreen(view, a.geom[i], a.geom[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
        ctx.closePath(); ctx.save(); ctx.globalAlpha = 0.8; ctx.fillStyle = coverOf(a.props!.cover).fill; ctx.fill(); ctx.restore();
      }
      ctx.beginPath();
      for (const s of made.streets) for (let i = 0; i < s.geom.length; i += 2) { const sc = toScreen(view, s.geom[i], s.geom[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(217,102,26,0.8)'; ctx.lineWidth = Math.max(1.5, Number(roadClass(fillShown().recipe.street).width) / mpp); ctx.stroke();
      ctx.beginPath();
      for (const b of made.buildings) {
        const a = toScreen(view, b.geom[0], b.geom[1]);
        if (a[0] < -200 || a[1] < -200 || a[0] > W + 200 || a[1] > H + 200) continue;
        ctx.moveTo(a[0], a[1]);
        for (let i = 2; i < b.geom.length; i += 2) { const sc = toScreen(view, b.geom[i], b.geom[i + 1]); ctx.lineTo(sc[0], sc[1]); }
        ctx.closePath();
      }
      ctx.fillStyle = 'rgba(217,102,26,0.4)'; ctx.fill();
      if (mpp < 2.5) { ctx.strokeStyle = '#8f3f0a'; ctx.lineWidth = 1; ctx.stroke(); }
      // (The wall and its gates, D410.)
      if (made.walls?.length) {
        ctx.beginPath();
        for (const s of made.walls) for (let i = 0; i < s.geom.length; i += 2) { const sc = toScreen(view, s.geom[i], s.geom[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
        ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.strokeStyle = '#7a3206'; ctx.lineWidth = Math.max(3, Number(roadClass(fillShown().recipe.wall ?? 'wall').width) / mpp); ctx.stroke();
        for (let i = 0; i < (made.gates?.length ?? 0); i += 2) { const sc = toScreen(view, made.gates![i], made.gates![i + 1]); ctx.beginPath(); ctx.arc(sc[0], sc[1], 5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#7a3206'; ctx.lineWidth = 2; ctx.stroke(); }
      }
    }
    if (place && !store.flatDraft.length) line(place.outline, true, '#1a73e8', 1.5, [6, 4]);
    const old = fillOld();
    if (old && !store.flatDraft.length) line(old.fill.outline, true, '#d9661a', 2.5, [9, 5]);
  }
  // The side view's line (D420): from A to B, and how far either side it takes in.
  if (store.flatSide && store.flatSide.space === store.spaceId) {
    const sd = store.flatSide, [ax, ay, bx, by] = sd.line, L = Math.hypot(bx - ax, by - ay);
    if (L > 0) {
      const nx = -(by - ay) / L * sd.band, ny = (bx - ax) / L * sd.band;
      line([ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny, ax - nx, ay - ny], true, 'rgba(255,255,255,0.75)', 1, [4, 5]);
      line([ax, ay, bx, by], false, '#fff', 2);
      ctx.font = uiFont(13, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const [name, px, py] of [['A', ax, ay], ['B', bx, by]] as const) {
        const sc = toScreen(view, px, py);
        ctx.beginPath(); ctx.arc(sc[0], sc[1], 9, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#111'; ctx.fillText(name, sc[0], sc[1] + 0.5);
      }
    }
  }
  // A skyline being tried (D419): each building that would get a height, in its height's colour; each peak and its reach.
  if (store.tool === 'build' && store.flatTool.step === 'skyline') {
    const place = skylinePlace(), tried = place ? skylineTried() : null, here = flatHere();
    if (tried?.made && here && store.world) {
      const pal = paletteOf(store.world, here.f), W = ctx.canvas.width, H = ctx.canvas.height, far = mpp > 1.5;
      const by = new Map<number, Path2D>();
      for (const { t, h } of tried.made.rises) {
        const b = bboxOf(t), p0 = toScreen(view, b[0], b[3]), p1 = toScreen(view, b[2], b[1]);
        if (Math.max(p0[0], p1[0]) < 0 || Math.max(p0[1], p1[1]) < 0 || Math.min(p0[0], p1[0]) > W || Math.min(p0[1], p1[1]) > H) continue;
        const k = heightStep(h);
        let p = by.get(k);
        if (!p) by.set(k, (p = new Path2D()));
        if (far) { p.rect(Math.min(p0[0], p1[0]) - 0.4, Math.min(p0[1], p1[1]) - 0.4, Math.abs(p1[0] - p0[0]) + 0.8, Math.abs(p1[1] - p0[1]) + 0.8); continue; }
        for (let i = 0; i < t.geom.length; i += 2) { const sc = toScreen(view, t.geom[i], t.geom[i + 1]); if (i) p.lineTo(sc[0], sc[1]); else p.moveTo(sc[0], sc[1]); }
        p.closePath();
      }
      for (const [k, p] of by) { ctx.fillStyle = k ? heightColour(pal, k) : pal.building; ctx.fill(p); if (!far) { ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.7; ctx.stroke(p); } }
    }
    for (const pk of place?.peaks ?? []) {
      const c0 = toScreen(view, pk.x, pk.y), r = pk.reach / mpp;
      ctx.beginPath(); ctx.arc(c0[0], c0[1], r, 0, Math.PI * 2);
      ctx.setLineDash([7, 5]); ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(c0[0], c0[1], 6, 0, Math.PI * 2); ctx.fillStyle = '#ffb347'; ctx.fill(); ctx.strokeStyle = '#3a2408'; ctx.lineWidth = 2; ctx.stroke();
      const text = `${pk.height.toLocaleString('en')} m`;
      ctx.font = uiFont(12, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(text, c0[0], c0[1] - 9); ctx.fillStyle = '#fff'; ctx.fillText(text, c0[0], c0[1] - 9);
    }
  }
  // Years being tried (D423): each thing that would get a year in its year's colour; each outline and its date.
  if (store.tool === 'build' && store.flatTool.step === 'years') {
    const place = yearsPlace(), made = place ? yearsTried()?.made ?? null : null;
    if (made && made.gives.length) {
      // (Many thousands of things: their shapes are gathered once for a trial, in the plan's metres, and each frame
      // only laid on the view. A turned view gathers them anew, on the view.)
      const tf = planXform(view, radiusOf(store.world!.get('map_space', store.spaceId)!)), far = mpp > 1.5, turned = view.rotation !== 0;
      // (Far off a building is a box a little grown, so that a pixel of it shows: made anew when the size of the view changes.)
      const grow = far ? Math.round(Math.log2(mpp) * 4) : 0;
      if (yearShapes?.made !== made || yearShapes.turned !== turned || yearShapes.far !== far || yearShapes.grow !== grow || turned) {
        const fills = YEAR_RAMP.map(() => new Path2D()), strokes = YEAR_RAMP.map(() => new Path2D());
        const at = (x: number, y: number): Pt => (turned ? toScreen(view, x, y) : [x, y]);
        for (const { t, year } of made.gives) {
          if (t.kind !== 'road' && t.kind !== 'building') continue;
          const p = (t.kind === 'road' ? strokes : fills)[yearStep(year, made.from, made.to)];
          if (far && !turned && t.kind === 'building') { const b = bboxOf(t), m = 0.4 * mpp; p.rect(b[0] - m, b[1] - m, b[2] - b[0] + 2 * m, b[3] - b[1] + 2 * m); continue; }
          for (let i = 0; i < t.geom.length; i += 2) { const sc = at(t.geom[i], t.geom[i + 1]); if (i) p.lineTo(sc[0], sc[1]); else p.moveTo(sc[0], sc[1]); }
          if (t.kind === 'building') p.closePath();
        }
        yearShapes = { made, turned, far, grow, fills, strokes };
      }
      const unit = turned ? 1 : mpp;
      ctx.save();
      if (!turned) ctx.transform(tf.a, 0, 0, -tf.a, tf.e, tf.f);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      YEAR_RAMP.forEach((c, k) => { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.6, Math.min(6, 5 / mpp)) * unit; ctx.stroke(yearShapes!.strokes[k]); });
      YEAR_RAMP.forEach((c, k) => { ctx.fillStyle = c; ctx.fill(yearShapes!.fills[k]); if (!far) { ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.7 * unit; ctx.stroke(yearShapes!.fills[k]); } });
      ctx.restore();
    } else yearShapes = null;
    for (const o of place?.outlines ?? []) {
      let top = 0;
      ctx.beginPath();
      for (let i = 0; i < o.ring.length; i += 2) { const sc = toScreen(view, o.ring[i], o.ring[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); if (o.ring[i + 1] > o.ring[top + 1]) top = i; }
      ctx.closePath();
      ctx.setLineDash([7, 5]); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
      const at = toScreen(view, o.ring[top], o.ring[top + 1]), text = String(o.year);
      ctx.font = uiFont(13, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(text, at[0], at[1] - 5); ctx.fillStyle = '#fff'; ctx.fillText(text, at[0], at[1] - 5);
    }
  }
  // A site being tried (D414): its outline, and what would be made in it.
  if (store.tool === 'build' && store.flatTool.step === 'site') {
    const place = sitePlace(), made = place && !store.flatDraft.length ? siteTried() : null;
    if (made) {
      for (const a of made.areas) {
        ctx.beginPath();
        for (let i = 0; i < a.geom.length; i += 2) { const sc = toScreen(view, a.geom[i], a.geom[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
        ctx.closePath(); ctx.save(); ctx.globalAlpha = 0.88; ctx.fillStyle = coverOf(a.props!.cover).fill; ctx.fill(); ctx.restore();
        ctx.strokeStyle = 'rgba(217,102,26,0.8)'; ctx.lineWidth = 1; ctx.stroke();
      }
      for (const l of made.lines) {
        ctx.beginPath();
        for (let i = 0; i < l.geom.length; i += 2) { const sc = toScreen(view, l.geom[i], l.geom[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
        ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(217,102,26,0.85)'; ctx.lineWidth = Math.max(1.5, Number(roadClass(l.props!.cls).width) / mpp); ctx.stroke();
      }
      ctx.beginPath();
      for (const b of made.buildings) { for (let i = 0; i < b.geom.length; i += 2) { const sc = toScreen(view, b.geom[i], b.geom[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); } ctx.closePath(); }
      ctx.fillStyle = 'rgba(217,102,26,0.45)'; ctx.fill(); ctx.strokeStyle = 'rgba(150,60,10,0.9)'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (place && !store.flatDraft.length) line(place.outline, true, '#1a73e8', 2, [6, 4]);
  }
  // A strip being tried (D409): its line, and each band as it would lie.
  if (store.tool === 'build' && store.flatTool.step === 'strip') {
    const place = stripPlace(), made = place && !store.flatDraft.length ? stripTried() : null;
    if (made) {
      for (const a of made.areas) {
        ctx.beginPath();
        for (let i = 0; i < a.geom.length; i += 2) { const sc = toScreen(view, a.geom[i], a.geom[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
        ctx.closePath(); ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = coverOf(a.props!.cover).fill; ctx.fill(); ctx.restore();
        ctx.strokeStyle = 'rgba(217,102,26,0.9)'; ctx.lineWidth = 1; ctx.stroke();
      }
      for (const l of made.lines) {
        ctx.beginPath();
        for (let i = 0; i < l.geom.length; i += 2) { const sc = toScreen(view, l.geom[i], l.geom[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
        ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(217,102,26,0.85)'; ctx.lineWidth = Math.max(1.5, Number(roadClass(l.props!.cls).width) / mpp); ctx.stroke();
      }
      ctx.beginPath();
      for (const b of made.buildings) { for (let i = 0; i < b.geom.length; i += 2) { const sc = toScreen(view, b.geom[i], b.geom[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); } ctx.closePath(); }
      ctx.fillStyle = 'rgba(217,102,26,0.45)'; ctx.fill(); ctx.strokeStyle = 'rgba(150,60,10,0.9)'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (place && !store.flatDraft.length) line(made && stripped ? stripped.line : place.line, false, '#1a73e8', 2, [6, 4]);
  }
  // Divide being tried (D404): the area, its lots and the lines between them.
  if (store.tool === 'build' && store.flatTool.step === 'divide') {
    const place = dividePlace(), made = place ? divideTried() : null, d = store.flatTool.divide;
    if (made) {
      ctx.beginPath();
      for (const g of made.lots) { for (let i = 0; i < g.length; i += 2) { const sc = toScreen(view, g[i], g[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); } ctx.closePath(); }
      if (d.areas) { ctx.fillStyle = 'rgba(217,102,26,0.16)'; ctx.fill(); }
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(217,102,26,0.9)'; ctx.lineWidth = d.lines ? 1.8 : 1; ctx.stroke();
    }
    if (place) line(place.outline, true, '#1a73e8', 1.5, [6, 4]);
  }
  // Repeat being tried (D397): the line, area or ring, and each thing as it would lie (a great many: a dot each).
  if (store.tool === 'build' && store.flatTool.step === 'repeat') {
    const place = repeatPlaceNow(), t = repeatTried();
    if (place?.line) line(place.line, false, '#1a73e8', 1.5, [6, 4]);
    if (place?.area) line(place.area, true, '#1a73e8', 1.5, [6, 4]);
    if (place?.centre) {
      const sc = toScreen(view, place.centre[0], place.centre[1]), rr = store.flatTool.repeat.radius / mpp;
      ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.arc(sc[0], sc[1], rr, 0, Math.PI * 2); ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(sc[0], sc[1], 5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 2.5; ctx.stroke();
    }
    if (t?.ghost) {
      ctx.beginPath();
      for (const g of t.ghost) {
        if (g.kind === 'symbol' || g.kind === 'name' || g.kind === 'picture') { const sc = toScreen(view, g.geom[0], g.geom[1]), rad = g.kind === 'symbol' ? Math.max(2.5, Math.min(40, Number(g.props?.size ?? 30) / mpp / 2)) : 6; ctx.moveTo(sc[0] + rad, sc[1]); ctx.arc(sc[0], sc[1], rad, 0, Math.PI * 2); continue; }
        for (let j = 0; j < g.geom.length; j += 2) { const sc = toScreen(view, g.geom[j], g.geom[j + 1]); if (j) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
        if (g.kind === 'area' || g.kind === 'building' || g.kind === 'lake') ctx.closePath();
      }
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = '#d9661a'; ctx.lineWidth = 1.4; ctx.stroke();
    } else if (t) {
      ctx.fillStyle = '#d9661a';
      const n = t.list.length, every = Math.max(1, Math.ceil(n / 60000));
      for (let i = 0; i < n; i += every) { const sc = toScreen(view, t.list[i].x, t.list[i].y); ctx.fillRect(sc[0] - 1.5, sc[1] - 1.5, 3, 3); }
    }
  }
  // A stamp held (D396): its things as they would lie at the pointer.
  if (store.tool === 'build' && store.flatTool.step === 'stamp' && cursor) {
    const st = stampById(store.world!, store.flatTool.stamp.id), o = store.flatTool.stamp;
    if (st) {
      const k = o.scale / 100, things = st.things.length > 3000 ? [] : stampThings(st, cursor[0], cursor[1], o.turn, k);
      for (const t of things) outline(t.kind, t.geom, '#1a73e8', 1);
      if (!things.length) { const a = (-o.turn * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a), w = (st.w * k) / 2, h = (st.h * k) / 2; line([[-w, -h], [w, -h], [w, h], [-w, h]].flatMap(([x, y]) => [cursor![0] + x * c - y * sn, cursor![1] + x * sn + y * c]), true, '#1a73e8', 1.5, [6, 4]); }
    }
  }
  // Many chosen: each one's outline (those in view; a great many: the box round them), moved where dragged.
  if (store.flatMany.length) {
    const m = many(), dx = drag.kind === 'move-many' ? drag.to[0] - drag.from[0] : 0, dy = drag.kind === 'move-many' ? drag.to[1] - drag.from[1] : 0;
    const c0 = toPlan(view, [0, 0]), c1 = toPlan(view, [view.width, 0]), c2 = toPlan(view, [view.width, view.height]), c3 = toPlan(view, [0, view.height]);
    if (c0 && c1 && c2 && c3) {
      const vb = [Math.min(c0[0], c1[0], c2[0], c3[0]) - dx, Math.min(c0[1], c1[1], c2[1], c3[1]) - dy, Math.max(c0[0], c1[0], c2[0], c3[0]) - dx, Math.max(c0[1], c1[1], c2[1], c3[1]) - dy];
      const seen: number[] = [];
      const all = [Infinity, Infinity, -Infinity, -Infinity];
      m.boxes.forEach((b, i) => { all[0] = Math.min(all[0], b[0]); all[1] = Math.min(all[1], b[1]); all[2] = Math.max(all[2], b[2]); all[3] = Math.max(all[3], b[3]); if (b[2] >= vb[0] && b[0] <= vb[2] && b[3] >= vb[1] && b[1] <= vb[3]) seen.push(i); });
      if (seen.length <= 3000) {
        // (Thin, all in two strokes: the map under them stays readable, and thousands cost little.)
        for (const lockedOnes of [false, true]) {
          ctx.beginPath();
          for (const i of seen) {
            const t = m.things[i];
            if ((t.props.locked === true) !== lockedOnes) continue;
            const g = t.geom;
            if (t.kind === 'symbol' || t.kind === 'name' || t.kind === 'picture') { const sc = toScreen(view, g[0] + dx, g[1] + dy); ctx.moveTo(sc[0] + 7, sc[1]); ctx.arc(sc[0], sc[1], 7, 0, Math.PI * 2); continue; }
            for (let j = 0; j < g.length; j += 2) { const sc = toScreen(view, g[j] + dx, g[j + 1] + dy); if (j) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
            if (t.kind === 'area' || t.kind === 'building' || t.kind === 'lake') ctx.closePath();
          }
          ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3; ctx.stroke();
          ctx.strokeStyle = lockedOnes ? '#d98a00' : '#1a73e8'; ctx.lineWidth = 1.4; ctx.stroke();
        }
      }
      if (seen.length > 3000 || m.things.length > 1) line([all[0] + dx, all[1] + dy, all[2] + dx, all[1] + dy, all[2] + dx, all[3] + dy, all[0] + dx, all[3] + dy], true, '#1a73e8', 1, [5, 5]);
    }
  }
  // The box being dragged round things to choose them.
  if (drag.kind === 'pick' && drag.moved >= 4) {
    const a = drag.from, b = drag.to;
    const ring = [a[0], a[1], b[0], a[1], b[0], b[1], a[0], b[1]];
    ctx.beginPath(); for (let i = 0; i < 8; i += 2) { const sc = toScreen(view, ring[i], ring[i + 1]); if (i) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); } ctx.closePath();
    ctx.fillStyle = 'rgba(26,115,232,0.12)'; ctx.fill();
    line(ring, true, '#1a73e8', 1.2, [5, 4]);
  }
  // The thing chosen: its outline, its points (drag one to move it; Alt+click takes it away), moved where dragged.
  const t = chosen();
  if (t && t.geom.length) {
    let g = t.geom;
    if (drag.kind === 'move' && drag.id === t.id && !(t.kind === 'picture' && t.props.on === 'screen')) { const dx = drag.to[0] - drag.from[0], dy = drag.to[1] - drag.from[1]; g = g.map((v, i) => v + (i % 2 ? dy : dx)); }
    if (drag.kind === 'point' && drag.id === t.id) { const pd = drag; g = g.map((v, i) => (i === pd.index * 2 ? pd.to[0] : i === pd.index * 2 + 1 ? pd.to[1] : v)); }
    if (t.kind === 'symbol' || t.kind === 'name' || (t.kind === 'picture' && t.props.pin)) {
      const s = toScreen(view, g[0], g[1]);
      ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
      const nb = store.renderer.flatPainter.lastNames.find((n) => n.id === t.id);
      if (t.kind === 'name' && nb && drag.kind !== 'move') ctx.strokeRect(nb.box[0] - 2, nb.box[1] - 2, nb.box[2] - nb.box[0] + 4, nb.box[3] - nb.box[1] + 4);
      else { ctx.beginPath(); ctx.arc(s[0], s[1], 14, 0, Math.PI * 2); ctx.stroke(); }
      ctx.setLineDash([]);
    } else if (t.kind === 'picture') {
      if (t.props.on !== 'screen') {
        const w = Number(t.props.w ?? 100), h = Number(t.props.h ?? 100), a = (-Number(t.props.rot ?? 0) * Math.PI) / 180, c = Math.cos(a), s2 = Math.sin(a);
        const corner = (x: number, y: number) => [g[0] + x * c - y * s2, g[1] + x * s2 + y * c];
        line([...corner(-w / 2, -h / 2), ...corner(w / 2, -h / 2), ...corner(w / 2, h / 2), ...corner(-w / 2, h / 2)], true, '#1a73e8', 2, [6, 4]);
      }
    } else {
      const locked = t.props.locked === true;
      line(g, t.kind === 'area' || t.kind === 'building' || t.kind === 'lake', locked ? '#e8a020' : '#1a73e8', 2, locked ? [7, 4] : []);
      const pd = drag;
      const selecting = store.tool === 'select' || ctrlHeld;
      if (!locked && selecting && cornersShown(t, metresPerPx(view))) {
        handles(g, pd.kind === 'point' ? pd.index : -1);
        // (citybuild-18) The middle of each side: a press there adds a point.
        if (drag.kind === 'none') for (const m of sideMiddles({ ...t, geom: g })) { const sc = toScreen(view, m[0], m[1]); ctx.beginPath(); ctx.arc(sc[0], sc[1], 3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 1; ctx.stroke(); }
        // (citybuild-22) Alt over a corner: the shape it will have without that corner, before the click.
        if (altHeld && cursor && drag.kind === 'none' && t.geom.length > (t.kind === 'road' || t.kind === 'river' ? 4 : 6)) {
          for (let i = 0; i < g.length; i += 2) if (Math.hypot(g[i] - cursor[0], g[i + 1] - cursor[1]) <= 6 * mpp) {
            line([...g.slice(0, i), ...g.slice(i + 2)], t.kind === 'area' || t.kind === 'building' || t.kind === 'lake', '#d93025', 2, [5, 3]);
            const sc = toScreen(view, g[i], g[i + 1]); ctx.beginPath(); ctx.moveTo(sc[0] - 5, sc[1] - 5); ctx.lineTo(sc[0] + 5, sc[1] + 5); ctx.moveTo(sc[0] + 5, sc[1] - 5); ctx.lineTo(sc[0] - 5, sc[1] + 5); ctx.strokeStyle = '#d93025'; ctx.lineWidth = 2; ctx.stroke();
            break;
          }
        }
      }
    }
  }
  // (flatcity-43) What is chosen turned or sized by its handles: the shapes as they will be, and the handles.
  if (drag.kind === 'turn' || drag.kind === 'size') {
    const xf = xfOfDrag(drag);
    if (xf) {
      ctx.beginPath();
      for (const th of thingsByIds(store.world!, drag.ids)) {
        if (!th) continue;
        const n = transformed(th, xf), gg = n.geom;
        for (let j = 0; j < gg.length; j += 2) { const sc = toScreen(view, gg[j], gg[j + 1]); if (j) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]); }
        if (th.kind === 'area' || th.kind === 'building' || th.kind === 'lake') ctx.closePath();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 3]); ctx.stroke(); ctx.setLineDash([]);
      const at = toScreen(view, drag.to[0], drag.to[1]);
      label(xf.turn !== undefined ? `${xf.turn > 0 ? '+' : ''}${Math.round(xf.turn * 10) / 10}°` : `${Math.round((xf.scale ?? 1) * 100)} %`, at[0] + 14, at[1] - 14);
    }
  } else if ((store.tool === 'select' || ctrlHeld) && drag.kind === 'none') {
    const xh = xfHandles(view);
    if (xh) {
      const tp = toScreen(view, xh.turn[0], xh.turn[1]), top = toScreen(view, xh.about[0], xh.box[3]), sz = toScreen(view, xh.size[0], xh.size[1]);
      ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(tp[0], tp[1]); ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(tp[0], tp[1], 5.5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(tp[0], tp[1], 2.4, -Math.PI * 0.9, Math.PI * 0.4); ctx.stroke();
      ctx.fillStyle = '#1a73e8'; ctx.fillRect(sz[0] - 4.5, sz[1] - 4.5, 9, 9); ctx.fillStyle = '#fff'; ctx.fillRect(sz[0] - 2, sz[1] - 2, 4, 4);
    }
  }
  // (citybuild-23) Houses along a road: the stretch a drag along it takes.
  if (drag.kind === 'along' && drag.moved >= 4) { const st = alongStretch(drag.from, drag.to, mpp); if (st) line(st, false, '#d9661a', 4); }
  // (citybuild-4, -5) What a click would take: the thing, the road, the block; or why there is none, there.
  if (hover && drag.kind === 'none') {
    if (hover.outline && !hover.at) line(hover.outline, !!hover.closed, 'rgba(26,115,232,0.75)', hover.closed ? 2 : 3, hover.closed ? [6, 3] : []);
    else if (hover.at && !hover.why) { const sc = toScreen(view, hover.at[0], hover.at[1]); ctx.beginPath(); ctx.arc(sc[0], sc[1], 11, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(26,115,232,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]); }
    if (hover.why && hover.at) { const sc = toScreen(view, hover.at[0], hover.at[1]); ctx.beginPath(); ctx.arc(sc[0], sc[1], 6, 0, Math.PI * 2); ctx.strokeStyle = '#d93025'; ctx.lineWidth = 2; ctx.stroke(); label(hover.why, sc[0] + 12, sc[1] + 18, true); }
  }
  // (citybuild-11) Where the next point of a road lands on a road near it (none while Alt is held).
  const ft = store.flatTool;
  if (store.tool === 'build' && cursor && !altHeld && ((ft.step === 'roads' && ft.roads.mode === 'road' && ft.roads.join && meetsOf(roadClass(ft.roads.cls)) === 'join') || (ft.step === 'connect' && meetsOf(roadClass(ft.connect.cls)) === 'join'))) {
    const sn = snapToRoad(store.world!, store.spaceId, cursor[0], cursor[1], 8 * mpp);
    if (sn) { const sc = toScreen(view, sn[0], sn[1]); ctx.beginPath(); ctx.arc(sc[0], sc[1], 6, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.strokeStyle = '#188038'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  // (citybuild-15) The few keys that work now, faint, beside the pointer, only while they apply.
  if (cursor && drag.kind === 'none') {
    // (What is chosen: its keys under it, still; the others follow the pointer.)
    const sel = (store.tool === 'select' || ctrlHeld) && (chosen() || store.flatMany.length);
    const keys = sel ? '' : store.tool === 'build' && store.flatDraft.length ? `Enter finishes · Backspace takes back · Esc drops${ft.step === 'roads' || ft.step === 'connect' ? ' · Alt free' : ''}`
      : store.tool === 'build' && ft.step === 'stamp' && stampById(store.world!, ft.stamp.id) ? 'R turns · Shift+R back · Alt: lines not joined'
      : (store.tool === 'select' || ctrlHeld) && (chosen() || store.flatMany.length) ? `Esc lets go · Delete · arrows nudge · Ctrl+C, Ctrl+V${chosen() && chosen()!.geom.length > 2 ? ' · Alt+click a corner takes it away' : ''}`
      : store.tool === 'build' && overThing && !hover?.why ? 'I picks up its kind · Ctrl+click chooses it'
      : '';
    if (keys) { const sc = toScreen(view, cursor[0], cursor[1]); label(keys, sc[0] + 16, sc[1] + 26, true); }
  }
  if ((store.tool === 'select' || ctrlHeld) && drag.kind === 'none' && (chosen() || store.flatMany.length)) {
    const one = chosen(), at = chosenOnScreen(view);
    if (at) {
      // (D637) The hint stands on the side of what is chosen where the Copy / turn / Delete bar is not: the bar is under it
      // (over it when there is no room below), so the hint is over it, above its turn handle, or under it.
      const bx = at.box, barBelow = barPlace(bx, view.width, view.height, 380).top >= bx[3];
      label(`Esc lets go · Delete · arrows nudge · Ctrl+C, Ctrl+V${one && one.geom.length > 2 ? ' · Alt+click a corner takes it away' : ''}`, bx[0], barBelow ? bx[1] - 46 : bx[3] + 22, true);
    }
  }
  // (D8064) The map's frame with its handles.
  if (sizing()) drawSizing(ctx, view);
  // (flatcity-93) The message about a click, by the place clicked.
  if (note && note.until > Date.now()) { const sc = toScreen(view, note.at[0], note.at[1]); label(note.text, sc[0] + 14, sc[1] - 16); }
  ctx.restore();
}

/** The flat map viewed, for the panels. */
export const flatViewed = (): { f: FlatSettings; spaceId: string } | null => { const h = flatHere(); return h ? { f: h.f, spaceId: store.spaceId } : null; };
void shownThing;
