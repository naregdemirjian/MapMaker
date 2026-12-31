// The hand that draws on a galaxy's 2D map (D3060): the brush, the shape set corner by corner, the treaty line; and what is
// picked with Select, its corners dragged. What is under the pointer is drawn at once, on a canvas of its own over the map's
// (which is not drawn again for it), and stays there until the map's borders have followed. The map's view (SpaceView.tsx) hands
// on what the pointer does and says when it was drawn; what is kept: space/galaxy-map-hand.ts, `drawGround` and its like.
import { useSyncExternalStore } from 'react';
import * as cmd from '../domain/commands.ts';
import type { StarCatalogue } from '../space/catalogue.ts';
import { type MapGrounds, powerAt, twoBeside } from '../space/galaxy-map-borders.ts';
import { boxOf, cellsOf, farFrom, type GroundPart, type Hand, handKey, layerAt, liesIn, lineAt, slim, touches } from '../space/galaxy-map-hand.ts';
import { gridKey, type MapSectors, middleOf, outlinesOf, sectorOf, sectorsOf } from '../space/galaxy-map-sectors.ts';
import { groundsDue } from '../space/galaxy-map-states.ts';
import { discPoint, type SpaceView } from '../space/space-view.ts';
import { placementMode } from './components/Characters.tsx';
import { spaceHeld, spaceUsed } from './gestures.ts';
import { controlsKey } from './keys.ts';
import { store } from './store.ts';

type P = [number, number];
/** What a stroke or a shape gives: a power's ground (`who`), a place kept clear of all, or (neither) what was drawn there taken away. */
interface Give { who: string; clear?: true }
/** The map as it was drawn last: whose, how it is seen, how far a system reaches in it, what is drawn on it by hand, its sectors, its borders; whether its design is light. */
interface Seen { spaceId: string; view: SpaceView; dpr: number; radius: number; reach: number; hand?: Hand; sectors?: MapSectors; cat: StarCatalogue; grounds: MapGrounds | null; light: boolean }
type Work =
  | { kind: 'stroke'; p: number[]; r: number; give: Give }
  | { kind: 'cells'; cells: number[]; give: Give; last: P }
  /** A corner of what is picked (of its part so many; of a treaty line its point), or a new one between two. */
  | { kind: 'corner'; id: string; part: number; at: number; points: number[]; from: P; moved: boolean };

let now: Seen | null = null, over: HTMLCanvasElement | null = null, work: Work | null = null, pointer: P | null = null, count = 0;
/** The corners set so far of a shape, or the points of a treaty line (light-years). */
let set: number[] = [], setBy: 'shape' | 'line' = 'shape', ended = -1e9;
/** What was let go, until the borders have followed it. */
let waiting: { parts: GroundPart[]; give: Give } | { line: number[]; a: string; b: string } | null = null;
/** How wide the brush is, in reaches of a system: so each galaxy has one that suits it. */
let brush = 2;
const LEAST = 0.2, MOST = 12;
/** The two a treaty line is to be between, as chosen (none: the two it runs beside). */
let pair: { a: string; b: string } | null = null;

const listeners = new Set<() => void>(), changed = (): void => { count++; for (const f of listeners) f(); paint(); };
/** What the tools' options show follows the hand. */
export const useHand = (): number => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => count, () => count);

/** Which of the hand's tools is in hand on the map seen. */
export const toolInHand = (): 'brush' | 'shape' | 'line' | null => (store.pageNow() !== 'history' ? null : store.tool === 'lasso' ? 'brush' : store.tool === 'polygon' ? 'shape' : store.tool === 'treaty' ? 'line' : null);
export const giveNow = (): Give => (store.groundTakes ? { who: '' } : store.paintValue ? { who: store.paintValue } : { who: '', clear: true });
/** So many corners are set (of a shape or a treaty line). */
export const setSoFar = (): number => set.length / 2;
export const pairChosen = (): { a: string; b: string } | null => pair;
export function choosePair(p: { a: string; b: string } | null): void { pair = p; changed(); }
/** How wide the brush is (light-years), from how narrow to how wide it goes; and it made another. */
export const brushNow = (reach: number): { wide: number; least: number; most: number } => ({ wide: brush * reach, least: LEAST * reach, most: MOST * reach });
export function setBrush(wide: number, reach: number): void { brush = Math.max(LEAST, Math.min(MOST, wide / reach)); changed(); }
const nameOf = (id: string): string => store.world?.get('entity', id)?.name ?? '?', colourOf = (id: string): string => store.world?.get('entity', id)?.color ?? '#9aa4b2';

// ---- where things are

const place = (v: SpaceView, p: P): P => { const q = discPoint(v, p[0], p[1], Infinity) ?? [0, 0, 0]; return [q[0], q[1]]; };
const onMap = (v: SpaceView, x: number, y: number): P => { const q = v.project([x, y, 0])!; return [q[0], q[1]]; };
/** Numbers as fine as a tenth of a pixel, or whole light-years. */
const rounded = (p: readonly number[], v: SpaceView): number[] => { const by = 10 ** Math.max(0, Math.ceil(-Math.log10(0.1 / v.scale))); return p.map((n) => Math.round(n * by) / by); };
const beside = (p: P, q: P, within: number): boolean => Math.hypot(p[0] - q[0], p[1] - q[1]) <= within;

/** What is picked of what is drawn by hand, as it lies on the map now: the corners of each of its shapes, or its points. */
interface Picked { id: string; parts: readonly GroundPart[]; line?: readonly number[]; a?: string; b?: string; who: string; clear?: true; ways: Array<{ part: number; points: readonly number[]; closed: boolean }> }
function picked(): Picked | null {
  const s = store.selection, hand = now?.hand; if (s?.kind !== 'ground' || !now || s.spaceId !== now.spaceId || !hand) return null;
  const l = hand.lines.find((q) => q.id === s.id); if (l) return { id: l.id, parts: [], line: l.points, a: l.a, b: l.b, who: '', ways: [{ part: 0, points: l.points, closed: false }] };
  const g = hand.layers.find((q) => q.id === s.id); return g ? { id: g.id, parts: g.parts, who: g.who, ...(g.clear ? { clear: true } : {}), ways: g.parts.flatMap((q, part) => ('ring' in q ? [{ part, points: q.ring, closed: true }] : [])) } : null;
}
/** Whether the corners of what is picked can be dragged: where ground is drawn, with Select or one of the hand's own tools. */
const mends = (): boolean => store.pageNow() === 'history' && (store.tool === 'select' || !!toolInHand());
/** The corner of what is picked under the pointer, or the place between two for a new one. */
function cornerAt(p: P): { part: number; at: number; points: number[]; fresh: boolean } | null {
  const k = mends() ? picked() : null, v = now?.view; if (!k || !v) return null; let best = 9, out: { part: number; at: number; points: number[]; fresh: boolean } | null = null;
  for (const fresh of [false, true]) {
    if (fresh && out) break; best = fresh ? 7 : 9;
    for (const { part, points, closed } of k.ways) for (let i = 0; i < points.length; i += 2) {
      let [x, y] = onMap(v, points[i], points[i + 1]);
      if (fresh) { const j = i + 2 < points.length ? i + 2 : closed ? 0 : -1; if (j < 0) continue; const q = onMap(v, points[j], points[j + 1]); if (Math.hypot(q[0] - x, q[1] - y) < 34) continue; x = (x + q[0]) / 2; y = (y + q[1]) / 2; }
      const d = Math.hypot(x - p[0], y - p[1]); if (d < best) { best = d; const at = fresh ? i + 2 : i; out = { part, at, fresh, points: fresh ? [...points.slice(0, at), ...place(v, [x, y]), ...points.slice(at)] : [...points] }; }
    }
  }
  return out;
}

// ---- what the pointer does

/** Pressed. 'ours': it draws; 'move': the map is to be moved (a tool in hand, and the middle or the right button, or Space or Shift with the left one; or the shape or the line, whose corners are set by clicks); null: not the hand's. */
export function pressed(e: { button: number; altKey: boolean; shiftKey: boolean; preventDefault: () => void }, p: P): 'ours' | 'move' | null {
  pointer = p; const tool = toolInHand(), v = now?.view; if (!now || !v) return null;
  if (tool && (e.button === 1 || e.button === 2 || (e.button === 0 && (e.shiftKey || spaceHeld())))) { if (e.button === 0) spaceUsed(); return 'move'; }
  if (e.button !== 0) return null;
  if (tool !== 'brush' && !set.length) { const c = cornerAt(p), k = c && picked(); if (c && k) { if (refused(k.who)) return 'ours'; work = { kind: 'corner', id: k.id, part: c.part, at: c.at, points: c.points, from: p, moved: c.fresh && !tool }; paint(); return 'ours'; } }
  if (tool !== 'brush') return tool ? 'move' : null;
  const give: Give = e.altKey ? { who: '' } : giveNow(), at = place(v, p);
  if (refused(give.who)) return 'ours';
  waiting = null; work = now.sectors?.by ? { kind: 'cells', cells: [...sectorOf(now.sectors, ...at)], give, last: at } : { kind: 'stroke', p: at, r: (brush * now.reach) / 2, give }; paint(); return 'ours';
}
/** Moved over the map, through these places of it (all the screen's own frame had no time for): the cursor it has there (null: the view's own). */
export function moved(ps: readonly P[], down: boolean): string | null {
  const v = now?.view, tool = toolInHand(); if (!now || !v || !ps.length) return null; pointer = ps[ps.length - 1];
  if (work?.kind === 'stroke') { const { p } = work; for (const q of ps) { const [x, y] = place(v, q), n = p.length; if (Math.hypot(x - p[n - 2], y - p[n - 1]) * v.scale >= 1.5) p.push(x, y); } }
  else if (work?.kind === 'cells') for (const q of ps) { const to = place(v, q), g = now.sectors!, [x0, y0] = work.last, n = Math.max(1, Math.ceil(Math.hypot(to[0] - x0, to[1] - y0) / (g.size / 12))); for (let k = 1; k <= n; k++) { const c = sectorOf(g, x0 + ((to[0] - x0) * k) / n, y0 + ((to[1] - y0) * k) / n); if (!hasCell(work.cells, c)) work.cells.push(...c); } work.last = to; }
  else if (work?.kind === 'corner') { if (!work.moved && beside(pointer, work.from, 3)) return 'move'; work.moved = true; [work.points[work.at], work.points[work.at + 1]] = place(v, pointer); }
  else if (down) return null; // (the map is being moved)
  if (tool || work || set.length || picked()) paint();
  return work?.kind === 'corner' || (tool !== 'brush' && !set.length && cornerAt(pointer)) ? 'move' : tool ? 'crosshair' : drawnAt(pointer) ? 'pointer' : null;
}
const hasCell = (cells: readonly number[], [i, j]: readonly [number, number]): boolean => { for (let k = 0; k < cells.length; k += 2) if (cells[k] === i && cells[k + 1] === j) return true; return false; };
/** Let go: what was drawn is given, or the corner kept where it is. */
export function letGo(): void {
  const w = work, v = now?.view; work = null; if (!w || !now || !v) { paint(); return; }
  if (w.kind === 'stroke') { const p = slim(w.p, Math.min(0.4 / v.scale, w.r / 8)), r = Math.round(w.r * 10) / 10, bits: GroundPart[] = []; for (let i = 0; !i || i + 2 < p.length; i += 3000) bits.push({ p: p.slice(i, i + 3002), r }); lay(bits, w.give); }
  else if (w.kind === 'cells') lay([{ cells: w.cells, of: gridOnly(now.sectors!) }], w.give);
  else if (!w.moved) { if (toolInHand()) corner(w.from); }
  else reshape(w);
  paint();
}
const gridOnly = ({ by: _, ...g }: MapSectors): Omit<MapSectors, 'by'> => g;
/** A click with Shape or Treaty line in hand sets a corner there; with Select it picks what lies there. Whether it was the hand's. */
export function clicked(p: P): boolean { const tool = toolInHand(); if (tool === 'shape' || tool === 'line') { corner(p); return true; } return !tool && store.tool === 'select' && pick(p); }
/** A double click ends a shape or a treaty line (its two clicks set one corner). Whether it was the hand's. */
export function clickedTwice(): boolean { if (set.length) finish(); return !!toolInHand(); }
/** The pointer left the map; or what it was doing is broken off. */
export function gone(brokenOff = false): void { pointer = null; if (brokenOff) work = null; paint(); }
/** A locked power's ground is left as it is, and says so. */
const refused = (who: string): boolean => { const locked = !!who && cmd.isLocked(store.world!, who); if (locked) store.toast(`${nameOf(who)} is locked: unlock it to change its ground.`, 'refusal'); return locked; };

function corner(p: P): void {
  // (the second click of the double one that ended the last)
  const v = now?.view; if (!v || performance.now() - ended < 400) return; const n = set.length, last: P | null = n ? onMap(v, set[n - 2], set[n - 1]) : null; if (last && beside(p, last, 4)) return;
  if (toolInHand() === 'shape' && n >= 6 && beside(p, onMap(v, set[0], set[1]), 9)) { finish(); return; } setBy = toolInHand() === 'line' ? 'line' : 'shape'; set.push(...rounded(place(v, p), v)); changed();
}
/** What is drawn by hand at a place: a treaty line that passes there, or the ground laid last. */
function drawnAt(p: P): string | undefined { if (!now?.hand) return undefined; const [x, y] = place(now.view, p); return lineAt(now.hand, x, y, 7 / now.view.scale)?.id ?? layerAt(now.hand, x, y)?.id; }
/** Select, where no star is: what is drawn by hand there, or the power whose ground it is (as on the maps of countries). */
function pick(p: P): boolean {
  if (!now) return false; const drawn = drawnAt(p), power = drawn ? null : powerAt(now.grounds, ...place(now.view, p)); if (!drawn && (!power || !store.world?.get('entity', power))) return false;
  store.set({ selection: drawn ? { kind: 'ground', id: drawn, spaceId: now.spaceId } : { kind: 'entity', id: power! }, multi: null }); return true;
}
/** Whose ground a point of the window is (for the I key). */
export function powerUnder(x: number, y: number): string | null { const b = over?.getBoundingClientRect(); return now && b ? powerAt(now.grounds, ...place(now.view, [x - b.left, y - b.top])) : null; }

// ---- what is kept

/** Whether there is anything drawn by hand that a piece lies over. */
const onDrawn = (parts: readonly GroundPart[]): boolean => { const all = now?.hand?.layers.flatMap((l) => l.parts) ?? []; return parts.some((q) => ('cells' in q ? cellsOf(q).some((c) => touches({ ring: outlinesOf(q.of, c)[0] }, all)) : touches(q, all))); };
/** Whether a piece changes nothing: whole sectors that are what they are to be already. */
const isSo = (parts: readonly GroundPart[], give: Give): boolean => parts.every((q) => 'cells' in q && cellsOf(q).every((c) => { const l = layerAt(now?.hand, ...middleOf(q.of, c)); return !!l && l.who === give.who && !!l.clear === !!give.clear; }));
function lay(parts: GroundPart[], give: Give): string | null {
  const takes = !give.who && !give.clear; if (!now || !parts.length || (!takes && isSo(parts, give))) return null;
  if (takes && !onDrawn(parts)) { store.toast('Nothing drawn by hand lies there. To cut into a power’s ground, give the place to Nobody.', 'refusal'); return null; }
  const { spaceId } = now; waiting = { parts, give }; const id = store.execute((w) => cmd.drawGround(w, { spaceId, mode: placementMode(), ...(give.who ? { entity: give.who } : give.clear ? { clear: true } : {}), parts })); if (!id) waiting = null; return id || null;
}
/** What was set corner by corner is made (Enter, a double click, the first corner again, or the button). */
export function finish(): void {
  const tool = toolInHand(), v = now?.view, p = set; if (!now || !v || !p.length) return; const { spaceId } = now;
  if (tool === 'shape') {
    if (p.length < 6) { store.toast('A shape has three corners at the least.', 'refusal'); return; } const give = giveNow(), g = now.sectors?.by ? gridOnly(now.sectors) : null;
    if (refused(give.who)) return;
    // (borders by sectors: those whose middle lies in it)
    const cells = g ? sectorsOf(g, now.radius).filter((c) => liesIn({ ring: p }, ...middleOf(g, c))).flat() : []; if (g && !cells.length) { store.toast('No sector’s middle lies in that shape.', 'refusal'); return; }
    set = []; ended = performance.now(); const id = lay([g ? { cells, of: g } : { ring: p }], give); if (id && (give.who || give.clear)) store.set({ selection: { kind: 'ground', id, spaceId }, multi: null });
  } else if (tool === 'line') {
    if (p.length < 4) { store.toast('A treaty line has two points at the least.', 'refusal'); return; } const two = pairNow(); if (!two) { store.toast('A treaty line runs between two powers: there are not two on this map.', 'refusal'); return; }
    set = []; ended = performance.now(); waiting = { line: p, ...two }; const id = store.execute((w) => cmd.drawGround(w, { spaceId, mode: placementMode(), line: { ...two, points: p } })); if (id) store.set({ selection: { kind: 'ground', id, spaceId }, multi: null }); else waiting = null;
  }
  changed();
}
/** The two a treaty line is between: those chosen, or those it runs beside so far. */
export function pairNow(): { a: string; b: string } | null { if (pair && store.world?.get('entity', pair.a) && store.world.get('entity', pair.b)) return pair; const two = twoBeside(now?.grounds ?? null, set); return two && { a: two[0], b: two[1] }; }
/** The last corner set taken back (`all`: all of them). */
export function takeBack(all = false): boolean { if (!set.length) return false; set = all ? [] : set.slice(0, -2); changed(); return true; }
/** A corner dragged (onto the next one: it goes), as one step of Undo. */
function reshape(w: Extract<Work, { kind: 'corner' }>): void {
  const k = picked(), v = now?.view; if (!k || !v || !now) return; const { spaceId } = now, n = w.points.length, line = !!k.line, me = onMap(v, w.points[w.at], w.points[w.at + 1]);
  const others = [w.at - 2, w.at + 2].map((i) => (line ? i : (i + n) % n)).filter((i) => i >= 0 && i < n), gone = n > (line ? 4 : 6) && others.some((i) => beside(me, onMap(v, w.points[i], w.points[i + 1]), 6)), points = rounded(gone ? [...w.points.slice(0, w.at), ...w.points.slice(w.at + 2)] : w.points, v);
  const parts = k.parts.map((q, i) => (i === w.part ? { ring: points } : q)); waiting = line ? { line: points, a: k.a!, b: k.b! } : { parts, give: { who: k.who, ...(k.clear ? { clear: true } : {}) } };
  if (!store.did((wd) => cmd.changeGround(wd, { spaceId, id: k.id, ...(line ? { line: { points } } : { parts }) }))) waiting = null;
}
/** Something drawn by hand deleted, and let go. */
export function deleteDrawn(spaceId: string, id: string): void { store.execute((w) => cmd.deleteGround(w, spaceId, id)); if (store.selection?.kind === 'ground' && store.selection.id === id) store.set({ selection: null }); }

/** The hand's keys, while its map is seen: Enter ends what is being set, Esc gives it up, Backspace (and Undo) takes the last corner back; [ and ] the brush narrower and wider; Delete what is picked. */
export function handKeys(): () => void {
  const key = (e: KeyboardEvent): void => {
    if (!now || e.defaultPrevented || store.pending || controlsKey(e)) return; const tool = toolInHand(), plain = !e.ctrlKey && !e.metaKey && !e.altKey, done = (): void => e.preventDefault();
    if (e.key === 'Escape' && (work || set.length)) { work = null; set = []; done(); changed(); }
    else if (e.key === 'Enter' && set.length) { done(); finish(); }
    else if (e.key === 'Backspace' && plain && set.length) { done(); takeBack(); }
    else if (tool === 'brush' && plain && (e.code === 'BracketLeft' || e.code === 'BracketRight') && !now.sectors?.by) { done(); setBrush(brush * now.reach * (e.code === 'BracketLeft' ? 1 / 1.15 : 1.15), now.reach); }
    else if ((e.key === 'Delete' || (e.key === 'Backspace' && plain && store.tool === 'select')) && store.selection?.kind === 'ground' && !store.multi) { done(); deleteDrawn(store.selection.spaceId, store.selection.id); }
  };
  const back = (doIt: boolean): boolean => !!set.length && (!doIt || takeBack()); window.addEventListener('keydown', key); store.drawingBack = back;
  return () => { window.removeEventListener('keydown', key); if (store.drawingBack === back) store.drawingBack = null; set = []; work = null; waiting = null; now = null; };
}

// ---- what is seen of it

/** The canvas over the map's. */
export function handCanvas(c: HTMLCanvasElement | null): void { over = c; still = null; }
/** The map was drawn: what the hand has over it, where it is now. */
export function seen(m: Seen): void {
  if (now?.spaceId !== m.spaceId) { set = []; work = null; waiting = null; pair = null; } else if (set.length && toolInHand() !== setBy) set = [];
  now = m; if (waiting && !groundsDue(m.cat)) waiting = null; paint();
}
/** (Tests) What the hand holds: what is being drawn, what waits for the borders. */
export const handHolds = (): { work: string | null; set: number; waits: boolean } => ({ work: work?.kind ?? null, set: set.length / 2, waits: !!waiting });

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** A piece as a way to be drawn, and the box it lies in (light-years). */
const ways = new WeakMap<object, { path: Path2D; box: readonly [number, number, number, number] }>();
function wayOf(q: GroundPart): { path: Path2D; box: readonly [number, number, number, number] } {
  let w = ways.get(q); if (w) return w; const path = new Path2D(), go = (r: readonly number[], close: boolean): void => { for (let i = 0; i < r.length; i += 2) if (i) path.lineTo(r[i], r[i + 1]); else path.moveTo(r[i], r[i + 1]); if (close) path.closePath(); };
  if ('p' in q) { go(q.p, false); if (q.p.length === 2) path.lineTo(q.p[0] + q.r / 1000, q.p[1]); } else if ('ring' in q) go(q.ring, true); else for (const c of cellsOf(q)) for (const r of outlinesOf(q.of, c)) go(r, true); ways.set(q, w = { path, box: boxOf(q) }); return w;
}
/** The pixels some pieces lie in, with room for their outlines (null: none is seen). */
function pixelsOf(parts: readonly GroundPart[], m: Seen, W: number, H: number): readonly [number, number, number, number] | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of parts) { const [l, b, r, t] = wayOf(q).box; for (const [x, y] of [[l, b], [r, b], [l, t], [r, t]]) { const p = onMap(m.view, x, y); x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } }
  const l = Math.max(0, Math.floor((x0 - 6) * m.dpr)), t = Math.max(0, Math.floor((y0 - 6) * m.dpr)), r = Math.min(W, Math.ceil((x1 + 6) * m.dpr)), b = Math.min(H, Math.ceil((y1 + 6) * m.dpr)); return r > l && b > t ? [l, t, r - l, b - t] : null;
}
/** Draws in light-years. */
function inYears(c: Ctx, v: SpaceView, dpr: number): void { const [mx, my] = onMap(v, 0, 0), a = (v.camera.rotation * Math.PI) / 180, k = v.scale * dpr; c.setTransform(k * Math.cos(a), k * Math.sin(a), k * Math.sin(a), -k * Math.cos(a), mx * dpr, my * dpr); }
/** A piece filled, so many pixels wider all round than it is. */
function put(c: Ctx, q: GroundPart, wider: number, scale: number, style: string): void {
  const p = wayOf(q).path; c.lineCap = c.lineJoin = 'round'; if ('p' in q) { c.lineWidth = 2 * q.r + (2 * wider) / scale; c.strokeStyle = style; c.stroke(p); return; }
  c.fillStyle = style; c.fill(p, 'cells' in q ? 'evenodd' : 'nonzero'); if (wider) { c.lineWidth = (2 * wider) / scale; c.strokeStyle = style; c.stroke(p); }
}
let sheet: OffscreenCanvas | null = null;
const hatches = new Map<string, CanvasPattern>();
function hatch(style: string, other: boolean, dpr: number): CanvasPattern {
  const key = `${style}|${other}|${dpr}`; let h = hatches.get(key); if (h) return h; const n = Math.round(9 * dpr), c = new OffscreenCanvas(n, n), x = c.getContext('2d')!; x.strokeStyle = style; x.lineWidth = 1.1 * dpr; x.beginPath(); for (const o of [-n, 0, n]) { x.moveTo(o - 2, other ? n + 2 : -2); x.lineTo(o + n + 2, other ? -2 : n + 2); } x.stroke(); hatches.set(key, h = x.createPattern(c, 'repeat')!); return h;
}
const MINE = { dark: ['#ffffff', 'rgba(0,0,0,0.55)'], light: ['#101418', 'rgba(255,255,255,0.7)'] } as const;
/** The outline of some pieces as one, a line with a paler one round it; what lies in them hatched, or tinted. Put together on a sheet of its own, in their box alone, and laid on. */
function area(on: Ctx, parts: readonly GroundPart[], m: Seen, W: number, H: number, how: { wide: number; fill?: string; hatch?: 'one' | 'other'; /** Beneath what is being done: so that the map's own borders are still seen. */ faint?: boolean }): void {
  const box = pixelsOf(parts, m, W, H); if (!box) return; if (!sheet || sheet.width !== W || sheet.height !== H) sheet = new OffscreenCanvas(W, H);
  const x = sheet.getContext('2d')!, [line, halo] = MINE[m.light ? 'light' : 'dark'], k = m.dpr, own = (): void => x.setTransform(1, 0, 0, 1, 0, 0), all = (wider: number, style: string): void => { inYears(x, m.view, k); for (const q of parts) put(x, q, wider, m.view.scale, style); own(); }, lay = (alpha: number): void => { on.globalAlpha = alpha; on.drawImage(sheet!, ...box, ...box); on.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(...box); };
  own(); x.save(); x.beginPath(); x.rect(...box); x.clip(); x.globalCompositeOperation = 'source-over'; x.clearRect(...box); if (how.fill) { all(0, how.fill); lay(0.4); }
  if (how.hatch) { all(0, '#000'); x.globalCompositeOperation = 'source-in'; const h = hatch(line, how.hatch === 'other', k), [mx, my] = onMap(m.view, 0, 0); h.setTransform(new DOMMatrix([1, 0, 0, 1, mx * k, my * k])); x.fillStyle = h; x.fillRect(...box); lay(how.faint ? 0.3 : 0.5); }
  if (!how.faint) all(how.wide + 1.5, halo); all(how.wide, line); x.globalCompositeOperation = 'destination-out'; all(0, '#000'); lay(how.faint ? 0.6 : 1); x.restore();
}
/** A line through places of the map (light-years), in the frame's points. */
function through(c: Ctx, v: SpaceView, p: readonly number[], close = false): void { c.beginPath(); for (let i = 0; i < p.length; i += 2) { const q = onMap(v, p[i], p[i + 1]); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } if (close) c.closePath(); }
/** A treaty line: the two powers' colours by turns, with a paler line round it. */
function treaty(c: Ctx, m: Seen, p: readonly number[], two: { a: string; b: string } | null, wide: number): void {
  const [line, halo] = MINE[m.light ? 'light' : 'dark']; c.lineJoin = 'round'; c.lineCap = 'butt'; c.setLineDash([]); through(c, m.view, p); c.strokeStyle = halo; c.lineWidth = wide + 5; c.stroke(); c.strokeStyle = line; c.lineWidth = wide + 2; c.stroke();
  for (const [k, id] of (two ? [two.a, two.b] : []).entries()) { c.setLineDash([8, 8]); c.lineDashOffset = 8 * k; c.strokeStyle = colourOf(id); c.lineWidth = wide; c.stroke(); } c.setLineDash([]); c.lineDashOffset = 0;
}
/** The corners of a way, to be dragged; between two of them, smaller, where a new one comes. */
function corners(c: Ctx, m: Seen, p: readonly number[], closed: boolean, between: boolean): void {
  const at = Array.from({ length: p.length / 2 }, (_, i) => onMap(m.view, p[2 * i], p[2 * i + 1])); c.strokeStyle = '#101418'; c.fillStyle = '#ffffff'; c.lineWidth = 1;
  if (between) for (let i = 0; i < at.length; i++) { const a = at[i], b = at[i + 1] ?? (closed ? at[0] : null); if (!b || beside(a, b, 34)) continue; c.globalAlpha = 0.75; c.beginPath(); c.arc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 3, 0, 2 * Math.PI); c.fill(); c.stroke(); c.globalAlpha = 1; }
  for (const [x, y] of at) { c.fillRect(x - 3.5, y - 3.5, 7, 7); c.strokeRect(x - 3.5, y - 3.5, 7, 7); }
}

/** What lies on the map by hand, with a tool in hand all of it, else what is picked: kept as a picture as long as it stays where it is. */
let still: { key: string; on: OffscreenCanvas; empty: boolean } | null = null;
function lying(m: Seen, W: number, H: number): OffscreenCanvas | null {
  const tool = toolInHand(), sel = picked(), hand = m.hand, held = work?.kind === 'corner' ? work.id : '', key = [!!tool, sel?.id, mends(), held, m.light, m.dpr, W, H, m.view.scale, ...onMap(m.view, 0, 0), m.view.camera.rotation, hand && (tool || sel) ? handKey(hand) : ''].join('|');
  if (still?.key === key) return still.empty ? null : still.on; const on = still && still.on.width === W && still.on.height === H ? still.on : new OffscreenCanvas(W, H), x = on.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); let empty = true;
  const layers = hand && (tool || sel) ? hand.layers : [];
  for (const l of layers) {
    const mine = l.id === sel?.id, seen = l.who || l.clear; if (!tool && !mine) { if (empty) continue; }
    // (what is drawn later lies over it, and where something was taken away there is nothing)
    if (!empty) { x.globalCompositeOperation = 'destination-out'; inYears(x, m.view, m.dpr); for (const q of l.parts) put(x, q, 1, m.view.scale, '#000'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; }
    if (!seen || (!tool && !mine) || l.id === held) continue; area(x, l.parts, m, W, H, { wide: mine ? 2 : 1, faint: !mine, ...(tool || l.clear ? { hatch: l.clear ? 'other' as const : 'one' as const } : {}) }); empty = false;
  }
  x.setTransform(m.dpr, 0, 0, m.dpr, 0, 0); for (const l of hand?.lines ?? []) { const mine = l.id === sel?.id; if (l.id === held || (!tool && !mine)) continue; treaty(x, m, l.points, l, mine ? 3 : 2); empty = false; }
  if (sel && !held && mends()) for (const { points, closed } of sel.ways) { corners(x, m, points, closed, true); empty = false; } x.setTransform(1, 0, 0, 1, 0, 0);
  still = { key, on, empty }; return empty ? null : on;
}

const TAKEN = 'rgba(160,168,180,1)';
let blank = true;
/** Everything of the hand, where it is now. */
function paint(): void {
  const m = now, c = over; if (!c || !m) return; const { view: v, dpr } = m, W = Math.round(v.width * dpr), H = Math.round(v.height * dpr); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; blank = true; }
  const x = c.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); if (!blank) { x.clearRect(0, 0, W, H); blank = true; }
  const under_ = lying(m, W, H); if (under_) { x.drawImage(under_, 0, 0); blank = false; } const tool = toolInHand(), fillOf = (g: Give): string => (g.who ? colourOf(g.who) : TAKEN);
  const pieces: Array<{ parts: GroundPart[]; give: Give }> = []; if (waiting && 'parts' in waiting) pieces.push(waiting);
  if (work?.kind === 'stroke') pieces.push({ parts: [{ p: work.p.slice(), r: work.r }], give: work.give }); else if (work?.kind === 'cells') pieces.push({ parts: [{ cells: work.cells.slice(), of: gridOnly(m.sectors!) }], give: work.give });
  const sel = picked(), w = work; if (w?.kind === 'corner' && sel && !sel.line) pieces.push({ parts: sel.parts.map((q, i) => (i === w.part ? { ring: w.points.slice() } : q)), give: { who: sel.who } });
  if (tool === 'shape' && set.length >= 6) pieces.push({ parts: [{ ring: set.slice() }], give: giveNow() });
  for (const { parts, give } of pieces) { area(x, parts, m, W, H, { wide: 1.5, fill: fillOf(give), ...(give.who ? {} : { hatch: give.clear ? 'other' as const : undefined }) }); blank = false; }
  x.setTransform(dpr, 0, 0, dpr, 0, 0); const [line, halo] = MINE[m.light ? 'light' : 'dark'];
  if (waiting && 'line' in waiting) { treaty(x, m, waiting.line, waiting, 3); blank = false; }
  if (w?.kind === 'corner' && sel) { if (sel.line) treaty(x, m, w.points, { a: sel.a!, b: sel.b! }, 3); corners(x, m, w.points, !sel.line, false); blank = false; }
  if (set.length) {
    if (tool === 'line') treaty(x, m, set, pairNow(), 3); else if (set.length < 6) { through(x, v, set); x.strokeStyle = halo; x.lineWidth = 4; x.stroke(); x.strokeStyle = line; x.lineWidth = 1.5; x.stroke(); }
    if (pointer) { const q = onMap(v, set[set.length - 2], set[set.length - 1]); x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(pointer[0], pointer[1]); x.setLineDash([5, 4]); x.strokeStyle = halo; x.lineWidth = 3.5; x.stroke(); x.strokeStyle = line; x.lineWidth = 1.5; x.stroke(); x.setLineDash([]); }
    corners(x, m, set, false, false); if (tool === 'shape' && set.length >= 6 && pointer && beside(pointer, onMap(v, set[0], set[1]), 9)) { const q = onMap(v, set[0], set[1]); x.beginPath(); x.arc(q[0], q[1], 8, 0, 2 * Math.PI); x.strokeStyle = line; x.lineWidth = 1.5; x.stroke(); } blank = false;
  }
  if (tool === 'brush' && pointer) {
    if (m.sectors?.by) { if (!work) { const c0 = sectorOf(m.sectors, ...place(v, pointer)); x.setTransform(1, 0, 0, 1, 0, 0); area(x, [{ cells: [...c0], of: gridOnly(m.sectors) }], m, W, H, { wide: 1.5 }); x.setTransform(dpr, 0, 0, dpr, 0, 0); } }
    else { const r = (brush * m.reach * v.scale) / 2; x.beginPath(); x.arc(pointer[0], pointer[1], Math.max(1.5, r), 0, 2 * Math.PI); x.strokeStyle = halo; x.lineWidth = 3.5; x.stroke(); x.strokeStyle = line; x.lineWidth = 1.5; x.stroke(); }
    blank = false;
  }
  const shows = blank ? 'hidden' : ''; if (c.style.visibility !== shows) c.style.visibility = shows;          // (an empty sheet is not shown: the browser would lay it over each picture of a map that moves)
}
