// (D8064) A flat map's size changed on the map itself: "Change the size" in Properties, This map, puts a handle at each
// side and corner of its frame; one is dragged, the size said beside it, and let go: one step of Undo. What lies on the
// map stays where it is (flat-size.ts). The mode lasts while Select is in hand and nothing is chosen.
import { store } from './store.ts';
import type { View } from '../render-engine/camera.ts';
import { flatFit, flatOf, frameOf, niceStep, radiusOf, sizeWords, type FlatSettings } from '../domain/flat.ts';
import { LEAST_ACROSS, MOST_ACROSS, frameProblem, resizeFlat, type Frame, type NewLand } from '../domain/flat-size.ts';
import { metresPerPx, redrawFlat, toPlan, toScreen } from './flat-tool.ts';
import { uiFont } from './ui-font.ts';

type Pt = [number, number];
/** The side or corner held: -1 the west or south one, 1 the east or north one, 0 neither. */
type Grip = [-1 | 0 | 1, -1 | 0 | 1];
let pull: { grip: Grip; from: Frame; to: Frame; off: Pt } | null = null;

/** What new land is made as when the map grows, and which part of the map stays put where a size is typed: kept while the software is open. */
export const sizeAsk: { land: NewLand; keep: [-1 | 0 | 1, -1 | 0 | 1] } = { land: 'same', keep: [0, 0] };

const here = (): FlatSettings | null => (store.world ? flatOf(store.world.get('map_space', store.spaceId)) : null);
/** Whether the frame has its handles now. */
export const sizing = (): boolean => store.flatSizing === store.spaceId && !!store.spaceId && store.tool === 'select' && !store.selection && !store.flatMany.length && store.pageNow() === 'map' && !!here();
export function startSizing(): void {
  const f = here(), sp = store.world?.get('map_space', store.spaceId);
  if (!f || !sp) return;
  store.set({ flatSizing: store.spaceId, tool: 'select', selection: null, flatMany: [] });
  // Room round the frame to pull its sides outwards.
  const [w, h] = store.mapSize, c = store.camera, fit = flatFit({ ...f, sheet: { ...f.sheet, on: false } }, radiusOf(sp), w, h);
  if (c.zoom > fit.zoom - 0.55) store.setCamera({ ...c, ...fit, zoom: fit.zoom - 0.75 });
  redrawFlat();
}
export function stopSizing(): void { pull = null; store.set({ flatSizing: null }); redrawFlat(); }

/** The frame's corners on the view: left, top, right, bottom. */
function onView(view: View, b: Frame): [number, number, number, number] { const a = toScreen(view, b[0], b[3]), c = toScreen(view, b[2], b[1]); return [a[0], a[1], c[0], c[1]]; }
/** Where the handles are: at the corners, and at the middle of what is seen of each side. */
function handles(view: View, b: Frame): Array<{ grip: Grip; at: Pt }> {
  const [l, t, r, d] = onView(view, b), mid = (a: number, c: number, most: number) => { const p = Math.max(a, 18), q = Math.min(c, most - 18); return p < q ? (p + q) / 2 : (a + c) / 2; }, x = mid(l, r, view.width), y = mid(t, d, view.height);
  return [{ grip: [-1, 1], at: [l, t] }, { grip: [1, 1], at: [r, t] }, { grip: [1, -1], at: [r, d] }, { grip: [-1, -1], at: [l, d] }, { grip: [0, 1], at: [x, t] }, { grip: [1, 0], at: [r, y] }, { grip: [0, -1], at: [x, d] }, { grip: [-1, 0], at: [l, y] }];
}
function gripAt(view: View, p: Pt): Grip | null {
  const f = here();
  if (!f) return null;
  const b = frameOf(f), hit = handles(view, b).find((h) => Math.hypot(h.at[0] - p[0], h.at[1] - p[1]) <= 11);
  if (hit) return hit.grip;
  // (Anywhere along a side is as good as its handle.)
  const [l, t, r, d] = onView(view, b), inX = p[0] > l - 7 && p[0] < r + 7, inY = p[1] > t - 7 && p[1] < d + 7;
  if (inY && Math.abs(p[0] - l) <= 7) return [-1, 0];
  if (inY && Math.abs(p[0] - r) <= 7) return [1, 0];
  if (inX && Math.abs(p[1] - t) <= 7) return [0, 1];
  if (inX && Math.abs(p[1] - d) <= 7) return [0, -1];
  return null;
}
const cursorOf = (g: Grip) => (g[0] && g[1] ? (g[0] === g[1] ? 'nesw-resize' : 'nwse-resize') : g[0] ? 'ew-resize' : 'ns-resize');
export function sizeCursor(view: View, p: Pt): string | null { const g = pull?.grip ?? gripAt(view, p); return g ? cursorOf(g) : null; }

export function sizeDown(view: View, p: Pt): boolean {
  const f = here(), grip = gripAt(view, p), q = toPlan(view, p);
  if (!f || !grip || !q) return false;
  const from = frameOf(f) as Frame, side: Pt = [grip[0] < 0 ? from[0] : from[2], grip[1] < 0 ? from[1] : from[3]];
  pull = { grip, from, to: from, off: [side[0] - q[0], side[1] - q[1]] };
  redrawFlat();
  return true;
}
/** A side that is held is pulled: the size goes in round lengths of the map's unit that can be told apart on the view. */
export function sizeMove(view: View, p: Pt): boolean {
  const f = here(), q = toPlan(view, p);
  if (!pull || !f || !q) return false;
  const u = f.unit.id === 'm' ? 1 : f.unit.id === 'ft' ? (metresPerPx(view) > 200 ? 1609.344 : 0.3048) : f.unit.metres, step = Math.max(f.ground?.cell ?? 0, niceStep((metresPerPx(view) * 5) / u) * u), to = [...pull.from] as Frame;
  const size = (was: number, moved: number) => { const v = Math.max(LEAST_ACROSS, step, Math.min(MOST_ACROSS, moved)); return Math.abs(v - was) < step / 2 ? was : Math.max(LEAST_ACROSS, Math.round(v / step) * step); };
  for (const k of [0, 1] as const) {
    const g = pull.grip[k];
    if (!g) continue;
    const lo = pull.from[k], hi = pull.from[k + 2], at = q[k] + pull.off[k];
    if (g > 0) to[k + 2] = lo + size(hi - lo, at - lo); else to[k] = hi - size(hi - lo, hi - at);
  }
  pull.to = to;
  redrawFlat();
  return true;
}
export function sizeUp(): boolean {
  const d = pull;
  pull = null;
  if (!d) return false;
  redrawFlat();
  if (d.to.some((v, i) => v !== d.from[i])) setSize(d.to);
  return true;
}
let making = false;
/** Whether new land is being made: on a large map a few seconds in which the window stands still. */
export const sizeMaking = (): boolean => making;
/** The map's frame set to one given: one step of Undo. Much new land is said first, and made once that stands on the screen. */
export function setSize(to: Frame): void {
  const problem = frameProblem(to), f = here(), space = store.spaceId;
  if (problem) { store.toast(problem, 'refusal'); return; }
  if (!f || making) return;
  const make = () => { store.execute((w) => resizeFlat(w, space, to, { land: sizeAsk.land })); }, area = (b: Frame) => (b[2] - b[0]) * (b[3] - b[1]);
  if (!f.ground || (area(to) - area(frameOf(f) as Frame)) / f.ground.cell ** 2 < 300_000) { make(); return; }
  making = true;
  store.notify(); redrawFlat();
  setTimeout(() => { making = false; if (store.spaceId === space && here()) make(); store.notify(); }, 60);
}
/** Escape lets go of the side held, and with none held ends the change of size. */
export function sizeEscape(): boolean {
  if (pull) { pull = null; redrawFlat(); return true; }
  stopSizing();
  return true;
}

export function drawSizing(ctx: CanvasRenderingContext2D, view: View): void {
  const f = here();
  if (!f) return;
  const now = pull?.to ?? (frameOf(f) as Frame), [l, t, r, d] = onView(view, now);
  ctx.save();
  if (making) { ctx.font = uiFont(13, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const x = view.width / 2; ctx.fillStyle = 'rgba(20,24,30,0.92)'; ctx.beginPath(); ctx.roundRect(x - 90, 18, 180, 24, 5); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText('Making the new land…', x, 30.5); }
  // Outside the frame as it would be: a little darker (what is there is kept, not shown).
  if (pull) { ctx.fillStyle = 'rgba(12,16,22,0.42)'; ctx.beginPath(); ctx.rect(0, 0, view.width, view.height); ctx.rect(l, t, r - l, d - t); ctx.fill('evenodd'); }
  if (pull) { const [a, b, c, e] = onView(view, pull.from); ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(a, b, c - a, e - b); ctx.setLineDash([]); }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4; ctx.strokeRect(l, t, r - l, d - t);
  ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 2; ctx.strokeRect(l, t, r - l, d - t);
  for (const h of handles(view, now)) {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1a73e8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.rect(h.at[0] - 5, h.at[1] - 5, 10, 10); ctx.fill(); ctx.stroke();
  }
  if (pull) {
    const text = sizeWords(now[2] - now[0], now[3] - now[1], f.unit), at = handles(view, now).find((h) => h.grip[0] === pull!.grip[0] && h.grip[1] === pull!.grip[1])!.at;
    ctx.font = uiFont(13, 600); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width + 16, x = Math.max(8, Math.min(view.width - tw - 8, at[0] + (pull.grip[0] > 0 ? 14 : pull.grip[0] < 0 ? -tw - 14 : -tw / 2))), y = Math.max(20, Math.min(view.height - 20, at[1] + (pull.grip[1] > 0 ? -24 : pull.grip[1] < 0 ? 24 : 0)));
    ctx.fillStyle = 'rgba(20,24,30,0.92)'; ctx.beginPath(); ctx.roundRect(x, y - 12, tw, 24, 5); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(text, x + 8, y + 0.5);
  }
  ctx.restore();
}
