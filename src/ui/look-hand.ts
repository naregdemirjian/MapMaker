// A look in hand (D7006, *Give it to…*): each thing pressed on the map, or its row in a list, wears it; pressed again, it
// is as it was before; a box takes many; Escape or Done puts it down. And those that wear a look lit on the map, while it
// is in hand or its own page is open.
import { store, type AppStore } from './store.ts';
import type { World } from '../world-model/world.ts';
import { PART_LOOKS, kindWords, lookedKind, isPartLook, partsFor, putBack, thingRows, type LookedKind, type PartLook, type ThingRow } from '../domain/part-looks.ts';
import { lookNamed, takeLookOff, wearLook, wearersOf, type NamedLook, type Wearer } from '../domain/looks-store.ts';
import { lonLatToScreen, type View } from '../render-engine/camera.ts';
import { rotatePoint } from '../render-engine/camera.ts';
import { ringPlace, thingsInBox } from './choose-many.ts';
import type { Under } from './look-press.ts';
import { isStrikeLook, strikeLookOf, strikeOf, strikeWearer, wholeStrikeLook, type StrikeLook } from '../domain/strike-look-commands.ts';
import { setDisasterLooks } from '../domain/commands.ts';
import { strikesOn } from '../domain/disaster-things.ts';
import { strikeSubject, strikesInBox } from './strike-stage.ts';
import { chosenMark, setMark } from './disaster-looks-ui.ts';
import { compare } from '../core-time/index.ts';
import { heldWithin } from '../domain/groups.ts';

type Pt = [number, number];
let hand: { look: string; page: string; /** How each thing was before it was given here. */ before: Map<string, ThingRow[]>; strikes: Map<string, { l: StrikeLook; wears: string | null } | null> } | null = null;

/** The look in hand (put down where the page is left, or the look is gone). */
export function lookInHand(s: AppStore = store): NamedLook<PartLook> | NamedLook<StrikeLook> | null {
  if (!hand) return null;
  const l = s.world ? lookNamed(s.world, hand.look) : undefined;
  if ((!isPartLook(l) && !isStrikeLook(l)) || s.pageNow() !== hand.page || s.looksShot()) { hand = null; s.inHand = null; return null; }
  return l;
}
export function takeInHand(look: string): void {
  hand = { look, page: store.pageNow(), before: new Map(), strikes: new Map() };
  // (D7007) A look of strikes: the map in the stage's place, at a date when there is one to press.
  if (isStrikeLook(lookNamed(store.world!, look))) {
    const on = strikesOn(store.world!, store.spaceId).filter((th) => th.t);
    if (on.length && !on.some((th) => compare(th.t!, store.time) <= 0)) store.setTime(on.reduce((a, b) => (compare(a.t!, b.t!) >= 0 ? a : b)).t!);
    store.set({ changeOnMap: true });
  }
  store.set({ inHand: (on, id) => press([{ on, id }]), tool: 'select' });
}
/** Whether there was one to put down. */
export function putDown(): boolean {
  if (!lookInHand()) return false;
  hand = null; store.set({ inHand: null, ...(strikeSubject(store) ? { changeOnMap: false } : {}) });
  return true;
}
const key = (at: Wearer) => `${at.on}|${at.id}`;
const wears = (w: World, look: string, at: Wearer) => wearersOf(w, look).some((x) => key(x) === key(at));

/** Things pressed: given the look, or where the one pressed wears it, as before. Always true: the press was the look's. `give`: a box, never taken off. */
function press(list: Wearer[], give = false): boolean {
  const l = lookInHand(), w = store.world;
  if (!l || !w) return false;
  if (isStrikeLook(l)) {
    const ids = list.filter((at) => at.on === 'disaster' && strikeOf(w, at.id)).map((at) => at.id), [one] = ids, look = (id: string) => strikeOf(w, id)?.look;
    if (!one) { store.toast(`"${l.name}" is a look for nuclear strikes.`, 'refusal'); return true; }
    if (!give && look(one)?.wears === l.id) {
      const was = hand!.strikes.get(one);
      store.execute((x) => (was ? setDisasterLooks(x, [one], wholeStrikeLook(was.l, was.wears)) : takeLookOff(x, l.id, strikeWearer(one))));
      return true;
    }
    const to = ids.filter((id) => look(id)?.wears !== l.id);
    for (const id of to) { const had = strikeLookOf(look(id)); hand!.strikes.set(id, had && { l: had, wears: look(id)?.wears ?? null }); }
    if (to.length) store.execute((x) => wearLook(x, l.id, to.map((id) => strikeWearer(id))));
    return true;
  }
  const kind = l.kind as LookedKind, can = list.filter((at) => lookedKind(w, at) === kind && partsFor(w, at).some((p) => l.value.parts[p]));
  if (!can.length) { store.toast(`"${l.name}" is a look for ${kindWords(kind, 2)}.`, 'refusal'); return true; }
  const [one] = can;
  if (!give && wears(w, l.id, one)) {
    const was = hand!.before.get(key(one));
    store.executeLooks((x) => (was ? putBack(x, was, `The look "${l.name}" taken off ${PART_LOOKS[kind].nameOf(x, one)}`) : takeLookOff(x, l.id, { ...one, layer: store.layerId || undefined })));
    return true;
  }
  const to = can.filter((at) => !wears(w, l.id, at));
  if (!to.length) return true;
  for (const at of to) hand!.before.set(key(at), thingRows(w, at));
  store.executeLooks((x) => wearLook(x, l.id, to.map((at) => ({ ...at, layer: store.layerId || undefined }))));
  return true;
}
/** Of what lies under the pointer, that which a look can be given to. */
export function handUnder(list: Under[], kind: string): Under | undefined {
  const w = store.world!, of = (u: Under): Wearer | null => { const o = u.opens.selection; return o?.kind === 'entity' || o?.kind === 'feature' || o?.kind === 'disaster' ? { on: o.kind, id: o.id } : null; };
  if (kind === 'strike') return list.find((u) => { const o = u.opens.selection; return o?.kind === 'disaster' && !!strikeOf(w, o.id); });
  // (A country by its land or its name; its border could be its neighbour's.)
  return list.find((u) => { const at = of(u); return !!at && !u.key.startsWith('border:') && !u.key.startsWith('drawing:') && lookedKind(w, at) === kind; });
}
/** A press on the map with a look in hand; whether there was one. */
export function pressInHand(list: Under[]): boolean {
  const l = lookInHand();
  if (!l) return false;
  const u = handUnder(list, l.kind), o = u?.opens.selection as { kind: string; id: string } | undefined;
  if (o) press([{ on: o.kind, id: o.id }]);
  return true;
}
/** A box drawn with a look in hand: those of its kind in it. `lands`: the countries there. */
export function boxInHand(view: View, rect: [number, number, number, number], lands: () => string[]): boolean {
  const l = lookInHand();
  if (!l) return false;
  if (isStrikeLook(l)) { const ids = strikesInBox(view, rect); if (ids.length) press(ids.map((id) => ({ on: 'disaster', id })), Math.hypot(rect[2] - rect[0], rect[3] - rect[1]) >= 4); return true; }
  const kind = l.kind as LookedKind, ids = kind === 'country' ? lands() : thingsInBox(view, rect, kind), on = kind === 'area' || kind === 'line' || kind === 'point' ? 'feature' : 'entity';
  if (ids.length) press(ids.map((id) => ({ on, id })), Math.hypot(rect[2] - rect[0], rect[3] - rect[1]) >= 4);
  return true;
}

/** Those that wear a look: the ids of countries, places and shapes. */
export function wearerIds(w: World, look: string): Set<string> {
  const out = new Set<string>();
  for (const at of wearersOf(w, look)) { if (at.on === 'group') for (const id of heldWithin(w, at.id).entities) out.add(id); else if (at.on === 'entity' || at.on === 'feature') out.add(at.id); }
  return out;
}
/** The look whose own page is open. */
export function lookOpen(s: AppStore): NamedLook<PartLook> | null {
  if (s.selection || !s.designAll?.startsWith('look:') || s.pageNow() !== 'looks' || !s.world) return null;
  const l = lookNamed(s.world, s.designAll.slice(5));
  return isPartLook(l) ? l : null;
}
/** On its own page those that wear it are lit until it is changed there: then the map is seen as it is. */
let lit: { look: string; serial: number } | null = null;
/** On the map's upper sheet: a light over the land of those that wear the look (its edges left free: they may be what is looked at), a ring round a place, a line along a shape. */
export function lightWearers(ctx: CanvasRenderingContext2D, view: View): void {
  const s = store, given = lookInHand(), l = given ?? lookOpen(s), w = s.world;
  if (!l || !w) { lit = null; return; }
  if (!given) { const serial = w.tableRevision('meta'); if (lit?.look !== l.id) lit = { look: l.id, serial }; if (s.stageAlone || lit.serial !== serial) return; }
  if (isStrikeLook(l)) {
    markStrikes(ctx, view, wearersOf(w, l.id).flatMap((at) => (at.on === 'disaster' ? [at.id] : [])));
    return;
  }
  lightThings(ctx, view, wearerIds(w, l.id), !!given);
}
/** A mark round each of these strikes that has fallen on the map viewed. */
function markStrikes(ctx: CanvasRenderingContext2D, view: View, ids: string[]): void {
  const s = store, to = (lon: number, lat: number) => lonLatToScreen(view, lon, lat) as Pt | null;
  for (const id of ids) { const th = strikeOf(s.world!, id); if (!th?.t || th.spaceId !== s.spaceId || compare(th.t, s.time) > 0) continue; if (th.set) setMark(ctx, th, s.time, to, view.width, view.height, '#5ef2ff'); else { const q = to(th.at[0], th.at[1]); if (q) chosenMark(ctx, q[0], q[1]); } }
}
/** Those with one of these ids, wherever the last frame drew them. */
function lightThings(ctx: CanvasRenderingContext2D, view: View, ids: ReadonlySet<string>, strong: boolean): void {
  const s = store, w = s.world!, r = s.renderer;
  if (!ids.size) return;
  ctx.save();
  if (s.layerId && s.engine) {
    const faces: number[] = [];
    for (const [f, st] of s.engine.partitionState(s.spaceId, s.layerId, s.time)) if (st.value && ids.has(st.value)) faces.push(f);
    if (faces.length) r.withFaces(ctx, view, w.arrangement(s.spaceId), faces, (p) => {
      ctx.fillStyle = strong ? 'rgba(150, 240, 255, 0.34)' : 'rgba(150, 240, 255, 0.16)'; ctx.fill(p, 'evenodd');
    });
  }
  for (const c of [...r.lastCharacters, ...r.lastCities]) { const q = ids.has(c.entity) && lonLatToScreen(view, c.lon, c.lat); if (q) ringPlace(ctx, view, c, q as Pt, '#5ef2ff'); }
  const at = (x: number, y: number) => rotatePoint(x, y, view.cx, view.cy, view.rotation);
  ctx.strokeStyle = 'rgba(94, 242, 255, 0.8)'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 4]);
  for (const f of r.lastFeatures) {
    if (!ids.has(f.id)) continue;
    ctx.beginPath();
    if (f.kind === 'point') { const [x, y] = at(f.x, f.y); ctx.arc(x, y, f.r + 5, 0, Math.PI * 2); }
    else for (const line of f.lines) for (let i = 0; i + 1 < line.length; i += 2) { const [x, y] = at(line[i], line[i + 1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.stroke();
  }
  ctx.restore();
}
/** (D7009) A group open on the Looks page: all in it lit the same way, until something of its look is changed. */
let litGroup: { id: string; style: string; key: string; ids: ReadonlySet<string>; strikes: string[] } | null = null;
export function lightGroup(ctx: CanvasRenderingContext2D, view: View): void {
  const s = store, w = s.world, g = s.selection?.kind === 'group' && s.pageNow() === 'looks' ? w?.get('entity_group', s.selection.id) : undefined;
  if (!w || !g) { litGroup = null; return; }
  const key = ['entity', 'feature', 'entity_group', 'meta'].map((t) => w.tableRevision(t as 'entity')).join('|');
  if (litGroup?.id !== g.id || litGroup.key !== key) { const h = heldWithin(w, g.id); litGroup = { id: g.id, style: litGroup?.id === g.id ? litGroup.style : g.style, key, ids: new Set([...h.entities, ...h.features]), strikes: h.strikes }; }
  if (s.stageAlone || litGroup.style !== g.style) return;
  lightThings(ctx, view, litGroup.ids, false);
  if (litGroup.strikes.length) markStrikes(ctx, view, litGroup.strikes);
}
