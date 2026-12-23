// Choosing many on the map (D7005): Ctrl and a press adds the thing there or takes it out, Shift and a drag takes those in
// the box. What is taken goes by what is chosen already: with a city or a person chosen, places; with an area, a line or a
// point chosen, those; otherwise countries (D189, MapView.tsx).
import { boxStrikes } from './strike-stage.ts';
import { store } from './store.ts';
import { lonLatToVec } from '../geo-kernel/vec.ts';
import { lonLatToScreen, rotatePoint, screenToLonLat, type View } from '../render-engine/camera.ts';
import { thingKind, type ThingKind } from './look-carry.ts';
import { onTurnedLabel } from '../render-engine/label-style.ts';
import { chosenMarks } from './look-marks.ts';

type Pt = [number, number];
/** What the thing chosen is (null: nothing with looks). */
export function chosenKind(): ThingKind | null {
  const sel = store.selection, w = store.world;
  return w && (sel?.kind === 'entity' || sel?.kind === 'feature') ? thingKind(w, sel.kind, sel.id) : null;
}
const isPlace = (k: ThingKind | null) => k === 'city' || k === 'person';
const isShape = (k: ThingKind | null) => k === 'area' || k === 'line' || k === 'point';

/** The city or person under a point of the map, the topmost. */
export function placeAt(view: View, p: Pt, reach = 11): string | null {
  const r = store.renderer;
  return [...r.lastCharacters, ...r.lastCities].find((c) => { const q = lonLatToScreen(view, c.lon, c.lat); return !!q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= Math.max(reach, 'r' in c ? (c.r as number) * view.unit : 0); })?.entity ?? null;
}
/** The country whose land is under a point of the map. */
function landAt(view: View, p: Pt): string | null { const ll = screenToLonLat(view, p[0], p[1]); return ll && store.engine && store.layerId ? store.engine.valueAtPoint(store.spaceId, store.layerId, lonLatToVec(ll[0], ll[1]), store.time) : null; }
const shapeAt = (view: View, p: Pt): string | null => { const [x, y] = rotatePoint(p[0], p[1], view.cx, view.cy, -view.rotation); return store.renderer.featureAt(x, y); };

/** (D7008) Whose name is under a point of the map: of a country, a city or a person, an area, a line or a point. */
function nameAt(view: View, p: Pt): { on: 'entity' | 'feature'; id: string } | null {
  const r = store.renderer, [x, y] = rotatePoint(p[0], p[1], view.width / 2, view.height / 2, -view.rotation);
  const n = r.lastNames.find((q) => onTurnedLabel(x, y, q.x, q.y, q.w, q.h, q.angle, 1)), l = n ? undefined : r.lastLabels.find((q) => q.drawn !== false && q.w && q.h && onTurnedLabel(x, y, q.x, q.y, q.w, q.h, q.angle ?? 0, 1));
  return n ?? (l ? { on: 'entity', id: l.entityId } : null);
}

/** Ctrl and a press: whether it was for a place or a shape (else the country there, as before). On the Looks page with nothing chosen: whatever is pressed. */
export function ctrlPress(view: View, p: Pt): boolean {
  // (D7009) On the Looks page whatever is pressed, with whatever is chosen.
  const looks = store.pageNow() === 'looks' && (!store.selection || !!chosenKind()), k = chosenKind();
  // (D7008) A name pressed where names are designed: that thing with those chosen.
  const name = looks && store.lookPart === 'name' ? nameAt(view, p) : null;
  if (name) { store.pick(name.on, name.id, { ctrlKey: true }, []); return true; }
  const place = isPlace(k) || looks ? placeAt(view, p) : null;
  if (place) { store.pick('entity', place, { ctrlKey: true }, []); return true; }
  const shape = isShape(k) || looks ? shapeAt(view, p) : null;
  // (Countries being chosen: an area that lies over one is not taken in its place.)
  const over = !!shape && k === 'country' && thingKind(store.world!, 'feature', shape) === 'area' && !!landAt(view, p);
  if (shape && !over) { store.pick('feature', shape, { ctrlKey: true }, []); return true; }
  // (Close beside a dot: nothing, rather than the country it stands in. Farther off, on the Looks page, the country.)
  return isPlace(k) || isShape(k) ? !looks || !!placeAt(view, p, 26) : false;
}

/** Whether a line on the screen crosses a box, or lies in it. */
function touches(l: ArrayLike<number>, x0: number, y0: number, x1: number, y1: number, at: (x: number, y: number) => Pt): boolean {
  let a: Pt | null = null;
  for (let i = 0; i + 1 < l.length; i += 2) {
    const b = at(l[i], l[i + 1]);
    if (b[0] >= x0 && b[0] <= x1 && b[1] >= y0 && b[1] <= y1) return true;
    if (a) {
      let t0 = 0, t1 = 1;
      for (const [d, lo, hi] of [[b[0] - a[0], x0 - a[0], x1 - a[0]], [b[1] - a[1], y0 - a[1], y1 - a[1]]]) {
        if (!d) { if (lo > 0 || hi < 0) t0 = 2; continue; }
        t0 = Math.max(t0, Math.min(lo / d, hi / d)); t1 = Math.min(t1, Math.max(lo / d, hi / d));
      }
      if (t0 <= t1) return true;
    }
    a = b;
  }
  return false;
}

/** The places or the shapes of a kind that show in a box of the screen. */
export function thingsInBox(view: View, rect: [number, number, number, number], k: ThingKind): string[] {
  const w = store.world!, r = store.renderer, x0 = Math.min(rect[0], rect[2]), x1 = Math.max(rect[0], rect[2]), y0 = Math.min(rect[1], rect[3]), y1 = Math.max(rect[1], rect[3]), table = isPlace(k) ? 'entity' as const : 'feature' as const;
  if (x1 - x0 < 4 && y1 - y0 < 4) { const id = isPlace(k) ? placeAt(view, [rect[0], rect[1]]) : shapeAt(view, [rect[0], rect[1]]); return id && thingKind(w, table, id) === k ? [id] : []; }
  const found = isPlace(k)
    ? [...r.lastCharacters, ...r.lastCities].filter((c) => { const q = lonLatToScreen(view, c.lon, c.lat); return !!q && q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1; }).map((c) => c.entity)
    : r.lastFeatures.filter((f) => { const at = (x: number, y: number) => rotatePoint(x, y, view.cx, view.cy, view.rotation) as Pt; return f.kind === 'point' ? touches([f.x, f.y], x0, y0, x1, y1, at) : f.lines.some((l) => touches(l, x0, y0, x1, y1, at)); }).map((f) => f.id);
  if (table === 'feature') { const mid = shapeAt(view, [(x0 + x1) / 2, (y0 + y1) / 2]); if (mid) found.push(mid); }
  return [...new Set(found)].filter((id) => thingKind(w, table, id) === k);
}

/** Shift and a drag: whether the box was for places or shapes, all of the kind chosen that show in it. */
export function boxPress(view: View, rect: [number, number, number, number]): boolean {
  if (boxStrikes(view, rect)) return true;
  const k = chosenKind();
  if (!k || !isPlace(k) && !isShape(k)) return false;
  const click = Math.abs(rect[2] - rect[0]) < 4 && Math.abs(rect[3] - rect[1]) < 4, table = isPlace(k) ? 'entity' as const : 'feature' as const;
  if (click) return ctrlPress(view, [rect[0], rect[1]]);
  const ids = thingsInBox(view, rect, k);
  if (!ids.length) return true;
  const now = store.selection?.kind === table ? store.selection.id : '';
  store.set({ multi: ids.length > 1 ? { kind: table, ids } : null, selection: { kind: table, id: ids.includes(now) ? now : ids[ids.length - 1] } });
  return true;
}

/** A ring close round a place's dot, (D7010) open where the name beside it begins. `off`: that much farther from it. */
export function ringPlace(ctx: CanvasRenderingContext2D, view: View, c: object, q: Pt, light = '#ffd166', off = 0): void {
  const reach = off + ('r' in c ? (c.r as number) * view.unit + 3 : Math.max(5, ((c as { dot?: number }).dot ?? 0) * view.unit + 2));
  const p = c as { x?: number; y?: number; box?: [number, number, number, number] }, b = p.box && !view.rotation ? p.box.map((v, i) => v - (i % 2 ? p.y! : p.x!)) : null;
  const ring = new Path2D(), N = 72;
  let on = false;
  for (let i = 0; i <= N; i++) {
    const w = (i / N) * Math.PI * 2, x = reach * Math.cos(w), y = reach * Math.sin(w);
    if (b && x > b[0] - 1.5 && x < b[2] + 1.5 && y > b[1] - 1.5 && y < b[3] + 1.5) { on = false; continue; }
    if (on) ring.lineTo(q[0] + x, q[1] + y); else ring.moveTo(q[0] + x, q[1] + y);
    on = true;
  }
  for (const [color, width] of [['rgba(0, 0, 0, 0.6)', 3], [light, 1.5]] as const) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(ring); }
}
/** Each of several places chosen ringed on the map; (D7006) one alone on the Looks page a little farther off, so that its own look is seen (not drawn alone). */
export function ringChosen(ctx: CanvasRenderingContext2D, view: View): void {
  const m = store.multi, r = store.renderer, sel = store.selection, meant = chosenMarks();
  if (meant ? !meant.on : sel?.kind !== 'entity' && store.also?.kind !== 'entity') return;
  const many = !!meant || !!store.also || (m?.kind === 'entity' && m.ids.length > 1);
  if (!many && (store.pageNow() !== 'looks' || store.stageAlone)) return;
  const ids = meant?.ids ?? new Set(store.chosen('entity'));
  ctx.save();
  for (const c of [...r.lastCharacters, ...r.lastCities]) {
    if (!ids.has(c.entity)) continue;
    const q = lonLatToScreen(view, c.lon, c.lat);
    if (!q) continue;
    ringPlace(ctx, view, c, q as Pt, undefined, many ? 0 : 3);
  }
  ctx.restore();
}
