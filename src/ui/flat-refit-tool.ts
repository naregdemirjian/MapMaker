// The blocks of a built city that do not fit what the user changed there (D8046): a street drawn, moved or taken away,
// a park, a square, a building of their own. They are tinted on the map, and one click fits them, only them. Nothing
// is built again by itself.
import { store } from './store.ts';
import type { View } from '../render-engine/camera.ts';
import type { NewThing, Thing } from '../domain/flat.ts';
import { lineLen } from '../domain/flat-town-lines.ts';
import { asDrawn, marksOf, type HandMark } from '../domain/flat-town-hand.ts';
import { townsOf, type Town } from '../domain/flat-town-plan.ts';
import { inQuarters } from '../domain/flat-town-city.ts';
import { blocksBeside, leaveMarks, refitOnMap } from '../domain/flat-town-refit.ts';
import { cityBuilding, cityReady } from './flat-city-tool.ts';
import { townBuilding, townNow, working } from './flat-town-tool.ts';
import { chosenOnScreen, fixedLayers, lockedFor, ontoHere, redrawFlat, tell, toScreen } from './flat-tool.ts';

export interface Waits { t: Town; marks: readonly HandMark[] }
/** The city of the map in view with blocks that wait to be fitted: the one in hand first. */
export function refitWaits(): Waits | null {
  const w = store.world, space = store.spaceId;
  if (!w || !w.get('map_space', space)) return null;
  const all = townsOf(w, space);
  if (!all.length) return null;
  const now = townNow(), of = (t: Town): Waits | null => { const marks = marksOf(w, space, t.id); return marks.length ? { t, marks } : null; };
  const first = now && of(now);
  if (first) return first;
  for (const t of all) { const x = t.id === now?.id ? null : of(t); if (x) return x; }
  return null;
}
/** Only buildings of the user's own wait: the city's that they stand on give way, no block is built again. */
export const onlyRoom = (h: Waits): boolean => h.marks.every((m) => m.kind === 'building');
/** Whether a chosen thing is what the blocks wait for (then its bar has the button). */
export const isMarked = (h: Waits, t: Thing): boolean => { const g = asDrawn(t); return h.marks.some((m) => m.kind !== 'gone' && m.geom.length === g.length && m.geom.every((v, i) => Math.abs(v - g[i]) < 0.02)); };

const n = (x: number, one: string) => `${x.toLocaleString('en')} ${one}${x === 1 ? '' : 's'}`;
/** Fit the blocks beside what was changed: one step. */
export async function refitNow(): Promise<void> {
  const h = refitWaits(), space = store.spaceId;
  if (!h || townBuilding() || lockedFor(['road', 'building'])) return;
  if (cityBuilding()) { tell('The city is being built: a moment.'); return; }
  // (Where one of its main roads was moved, a great city's quarters are cut otherwise now.)
  const c = inQuarters(h.t) ? await cityReady(h.t) : null, now = refitWaits();
  if (store.spaceId !== space || now?.t.id !== h.t.id || townBuilding()) return;
  await working(() => {
    const fixed = fixedLayers();
    const r = store.execute((w) => refitOnMap(w, space, h.t.id, { onto: (things: NewThing[]) => ontoHere(w, things), ok: (t) => !fixed.has(t.layer), frame: c?.frame ?? null }));
    if (r) store.result(r.blocks ? `${n(r.blocks, 'block')} refitted: ${n(r.went, 'building')} gone, ${r.buildings.toLocaleString('en')} new${r.streets ? `, ${n(r.streets, 'side street')}` : ''}. Everything else stands as it stood; one Undo takes it back.` : `${n(r.went, 'building')} gave way. Everything else stands as it stood; one Undo takes it back.`);
  });
}
export function leaveBlocks(): void { const h = refitWaits(); if (h) { store.execute((w) => leaveMarks(w, store.spaceId, h.t.id)); redrawFlat(); } }

/** Where the button stands: under what was changed last, where it is in view; null: out of view, or its bar has the button. */
export function refitAt(view: View): { x: number; y: number } | null {
  const h = refitWaits();
  if (!h) return null;
  const at = chosenOnScreen(view);
  if (at && at.things.length === 1 && isMarked(h, at.things[0])) return null;
  const cx = view.width / 2, cy = view.height / 2;
  for (let k = h.marks.length - 1; k >= 0; k--) {
    const m = h.marks[k], g = m.geom;
    // (Under a building or a park, not on it, where that is in view.)
    if (m.kind === 'building' || m.kind === 'area') {
      let x0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < g.length; i += 2) { const a = toScreen(view, g[i], g[i + 1]); x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y1 = Math.max(y1, a[1]); }
      const x = (x0 + x1) / 2;
      if (x >= 0 && x <= view.width && y1 >= 0 && y1 < view.height - 50) return { x, y: y1 - 10 };
    }
    let best: { x: number; y: number } | null = null, bd = Infinity;
    for (let i = 0; i + 3 < g.length; i += 2) {
      const a = toScreen(view, g[i], g[i + 1]), b = toScreen(view, g[i + 2], g[i + 3]);
      for (let s = 0; s <= 8; s++) { const x = a[0] + ((b[0] - a[0]) * s) / 8, y = a[1] + ((b[1] - a[1]) * s) / 8, d = Math.hypot(x - cx, y - cy); if (x >= 0 && y >= 0 && x <= view.width && y <= view.height && d < bd) { bd = d; best = { x, y }; } }
    }
    if (best) return best;
  }
  return null;
}

// ------------------------------------------------------------------------------------------------ on the map

/** The blocks that wait, worked out between two frames once something was marked (a very long line: a band along it). */
let shown: { marks: readonly HandMark[]; p: Path2D | null; n: number } | null = null, soon = 0;
/** How many blocks wait (null: not worked out, or too long a line). */
export const blocksWaiting = (): number | null => { const h = refitWaits(); return h && shown?.marks === h.marks && shown.p ? shown.n : null; };
function lookFor(h: Waits): void {
  window.clearTimeout(soon);
  const w = store.world!, space = store.spaceId;
  soon = window.setTimeout(() => {
    if (store.world !== w || store.spaceId !== space || shown?.marks !== h.marks) return;
    const p = new Path2D();
    let rings: number[][] = [];
    try { rings = blocksBeside(w, space, h.t, h.marks); } catch { /* (then a band along it) */ }
    for (const g of rings) { for (let i = 0; i < g.length; i += 2) if (i) p.lineTo(g[i], g[i + 1]); else p.moveTo(g[i], g[i + 1]); p.closePath(); }
    if (rings.length) shown = { marks: h.marks, p, n: rings.length };
    store.notify(); redrawFlat();
  }, 60);
}
const MOST_M = 9000;
export function drawRefit(ctx: CanvasRenderingContext2D, view: View, ink: string): void {
  const h = refitWaits();
  if (!h) { shown = null; return; }
  if (shown?.marks !== h.marks) { shown = { marks: h.marks, p: null, n: 0 }; if (h.marks.reduce((s, m) => s + lineLen(m.geom), 0) < MOST_M) lookFor(h); }
  const o = toScreen(view, 0, 0), e = toScreen(view, 1000, 0), u = toScreen(view, 0, 1000), k = Math.hypot(e[0] - o[0], e[1] - o[1]) / 1000;
  ctx.save();
  ctx.transform((e[0] - o[0]) / 1000, (e[1] - o[1]) / 1000, (u[0] - o[0]) / 1000, (u[1] - o[1]) / 1000, o[0], o[1]);
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
  if (shown!.p) {
    ctx.globalAlpha = 0.16; ctx.fill(shown!.p);
    ctx.globalAlpha = 0.65; ctx.lineWidth = 1 / k; ctx.stroke(shown!.p);
  } else {
    ctx.globalAlpha = 0.16;
    for (const m of h.marks) { if (m.kind === 'building') continue; ctx.beginPath(); for (let i = 0; i < m.geom.length; i += 2) if (i) ctx.lineTo(m.geom[i], m.geom[i + 1]); else ctx.moveTo(m.geom[i], m.geom[i + 1]); if (m.kind === 'area') ctx.closePath(); ctx.lineWidth = Math.max(4 / k, 2 * m.half + 90); ctx.stroke(); }
  }
  // (A building of the user's own: the houses it stands on give way.)
  ctx.globalAlpha = 0.9; ctx.lineWidth = 2 / k;
  for (const m of h.marks) if (m.kind === 'building') { ctx.beginPath(); for (let i = 0; i < m.geom.length; i += 2) if (i) ctx.lineTo(m.geom[i], m.geom[i + 1]); else ctx.moveTo(m.geom[i], m.geom[i + 1]); ctx.closePath(); ctx.stroke(); }
  ctx.restore();
}
