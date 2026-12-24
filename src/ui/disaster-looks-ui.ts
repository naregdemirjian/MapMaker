// The ready-made looks of disasters in the interface (D13001): what the Disasters tool places with, which strikes are
// chosen together (Ctrl+click), what a change in the panel goes to (this one, all on the map, the chosen), and the
// screen's clock on the working map: a strike's seconds are set going when it is placed, given the Realistic look, when
// the date passes its moment going forward, or when "Play" is pressed. Kept here, not in the store: it is this area's.
import { setMissileLooks } from '../domain/missile-look-commands.ts';
import { missilesOn } from '../domain/missile-looks.ts';
import { setConditionLooks } from '../domain/condition-look-commands.ts';
import { conditionAt, conditionOf, conditionsOn } from '../domain/condition-looks.ts';
import { store } from './store.ts';
import { compare, type Instant } from '../core-time/index.ts';
import { membersAtSea, playCondition, playLooks, playSetLooks, looksPlaying, previewLooks } from '../render-engine/disaster-draw.ts';
import { setStrikes, strikeAt } from '../domain/disaster-sets.ts';
import * as cmd from '../domain/commands.ts';
import { disasterThings, disasterAt, strikesOn, type DisasterThing } from '../domain/disaster-things.ts';
import { daysBetween, onsetOf } from '../domain/fields.ts';
import type { DisasterId, LookChange } from '../domain/disasters.ts';
import type { World } from '../world-model/world.ts';
import { isSlow } from '../domain/disaster-real.ts';
import { playLength, type Appearance, type LookExtras, type LookStyle } from '../domain/disaster-looks.ts';

export type LookScope = 'one' | 'all' | 'chosen';
/** What the tool places every kind but the strike with: its sign, as seen from above (D13007), or its conditions as colours. */
export type OtherLook = 'symbol' | 'realistic' | 'conditions';
export const looksUi: { place: { appearance: Appearance; extras: LookExtras; style: LookStyle; wears?: string }; placeOther: OtherLook; scope: LookScope; chosen: Set<string>; more: boolean } = {
  // (A new disaster's usual look is Symbol: the user's choice of 22 December 2026.)
  place: { appearance: 'symbol', extras: {}, style: {} },
  // (D13004: every other kind's too; or as seen from above, or its conditions as colours, where chosen in the tool.)
  placeOther: 'symbol',
  scope: 'one',
  chosen: new Set(),
  // (D13003: whether the settings of how a look plays are open in the panel.)
  more: false,
};

/** What the Disasters tool places a strike with, changed. */
export function setPlaceLook(patch: Partial<typeof looksUi.place>): void { looksUi.place = { ...looksUi.place, ...patch }; store.notify(); }
export function setPlaceOther(v: OtherLook): void { looksUi.placeOther = v; store.notify(); }
export function setLookScope(scope: LookScope): void { looksUi.scope = scope; store.notify(); }

/**
 * A strike added to those chosen together, or taken out (Ctrl+click on it). The strike whose settings are open is one
 * of them from the first; changes then go to the chosen.
 */
export function toggleChosen(id: string): void {
  const sel = store.selection?.kind === 'disaster' ? store.selection.id : null;
  if (!looksUi.chosen.size && sel && sel !== id) looksUi.chosen.add(sel);
  if (looksUi.chosen.has(id)) looksUi.chosen.delete(id); else looksUi.chosen.add(id);
  looksUi.scope = looksUi.chosen.size ? 'chosen' : 'one';
  if (!sel && looksUi.chosen.size) store.set({ selection: { kind: 'disaster', id }, multi: null }); else store.notify();
}
export function clearChosen(): void { if (!looksUi.chosen.size && looksUi.scope === 'one') return; looksUi.chosen.clear(); looksUi.scope = 'one'; store.notify(); }
/** The strikes chosen together that are still on the map. */
export function chosenStrikes(kind: DisasterId = 'nuclear'): DisasterThing[] {
  const w = store.world;
  if (!w || !looksUi.chosen.size) return [];
  const all = disasterThings(w);
  return [...looksUi.chosen].map((id) => all.get(id)).filter((th): th is DisasterThing => !!th && th.kind === kind && th.spaceId === store.spaceId);
}

/** The strikes a change in the panel of strike `id` goes to. */
export function strikesInScope(id: string): DisasterThing[] {
  const w = store.world;
  if (!w) return [];
  const th = disasterThings(w).get(id);
  if (!th) return [];
  if (looksUi.scope === 'all') return strikesOn(w, th.spaceId, th.kind);
  if (looksUi.scope === 'chosen') { const c = chosenStrikes(th.kind); return c.length ? c : [th]; }
  return [th];
}

/**
 * Ctrl+click on the map at a place: the nuclear strike seen there (within `nearRad` of an arc) is added to those chosen
 * together or taken out. False where no strike is.
 */
export function ctrlClickStrike(at: [number, number] | null, nearRad: number): boolean {
  const w = store.world, sp = w?.get('map_space', store.spaceId);
  if (!w || !at || !sp || sp.kind !== 'sphere') return false;
  const R = (sp.radius_m ?? 6371008.8) / 1000, id = disasterAt(w, store.spaceId, store.time, at[0], at[1], nearRad * R, R, compare);
  const th = id ? disasterThings(w).get(id) : null;
  // (D13004: any kind with a ready-made look; those chosen together are of one kind, that of the one whose settings are open.)
  const sel = store.selection?.kind === 'disaster' ? disasterThings(w).get(store.selection.id) : null;
  if (!th || th.look?.flat || (th.kind !== 'nuclear' && !th.look?.appearance) || (sel && sel.kind !== th.kind)) return false;
  toggleChosen(th.id);
  return true;
}
/**
 * (D13009) Alt+click on one of many brushed at once: it is taken out of them and is a thing of its own from then on
 * (chosen at once: given its own look, moved or deleted by itself); the rest stay one thing. False where the disaster
 * pressed is not such a set, or none of its strikes that have struck lies near.
 */
export function takeOneOut(id: string, at: [number, number] | null, nearKm: number): boolean {
  const w = store.world, th = w ? disasterThings(w).get(id) : null;
  if (!w || !th?.set || !th.t || !at) return false;
  const s = setStrikes(th.set), age = daysBetween(th.t, store.time);
  // (The nearest of those that have struck, within reach of a press: a sign is pressed from farther than a small mark.)
  const hit = strikeAt(s, at[0], at[1], () => Math.max(3 * nearKm, 40), (j) => s.delay[j] <= age);
  if (!hit) return false;
  const one = store.execute((wd) => cmd.takeFromSet(wd, id, hit.j));
  if (!one) return true;
  clearChosen();
  store.set({ selection: { kind: 'disaster', id: one }, multi: null });
  store.toast(`Taken out of ${th.kind === 'nuclear' ? 'the attack' : 'the stroke'}: it is one of its own now. Undo puts it back.`);
  return true;
}
/**
 * (D13009) A press on the map at a place: the condition placed by itself that is seen there is chosen (with Ctrl: added
 * to those chosen together, or taken out; only where a condition is chosen already). False where none is.
 */
export function pressCondition(at: [number, number] | null, nearRad: number, e: { ctrlKey?: boolean; metaKey?: boolean }): boolean {
  const w = store.world, en = store.engine, sp = w?.get('map_space', store.spaceId), ctrl = !!(e.ctrlKey || e.metaKey);
  if (!w || !en || !at || !sp || sp.kind !== 'sphere') return false;
  if (ctrl && !(store.selection?.kind === 'feature' && conditionOf(w, store.selection.id))) return false;
  const R = (sp.radius_m ?? 6371008.8) / 1000, id = conditionAt(w, en, store.spaceId, store.time, at[0], at[1], nearRad * R, R, compare);
  if (!id) return false;
  store.pick('feature', id, ctrl ? { ctrlKey: true } : {}, []);
  return true;
}
/**
 * (D13002) The mark of a brushed set that is chosen: a thin ring round each of its strikes that has struck by the date
 * viewed and lies in the picture; where they stand close, one line round them all (D13006), so that the mark never
 * covers what was brushed. (D13007: none round one that is not drawn, as it would lie in the sea.)
 */
let markPicture: HTMLCanvasElement | null = null;
export function setMark(ctx: CanvasRenderingContext2D, th: DisasterThing, time: Instant, toScreen: (lon: number, lat: number) => [number, number] | null | undefined, width: number, height: number, colour = '#ffd166'): void {
  if (!th.set || !th.t) return;
  const s = setStrikes(th.set), age = daysBetween(th.t, time), seen: Array<[number, number]> = [], taken = new Set<number>(), sea = membersAtSea(th.id);
  for (let j = 0; j < s.n; j++) {
    if (s.delay[j] > age || sea?.has(j)) continue;
    const q = toScreen(s.lon[j], s.lat[j]);
    if (!q || q[0] < -16 || q[1] < -16 || q[0] > width + 16 || q[1] > height + 16) continue;
    // (Of those within three screen points of each other one is enough: their line is the same.)
    const cell = Math.round(q[0] / 3) * 65536 + Math.round(q[1] / 3);
    if (!taken.has(cell)) { taken.add(cell); seen.push([q[0], q[1]]); }
  }
  if (!seen.length) return;
  const m = ctx.getTransform(), k = Math.hypot(m.a, m.b) || 1, c = markPicture ?? (markPicture = document.createElement('canvas')), w = Math.ceil(width * k), h = Math.ceil(height * k);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const x = c.getContext('2d')!;
  // (All their discs filled as one, then slightly smaller ones taken out of it: what is left is one line round them.)
  const discs = (r: number) => { for (let i = 0; i < seen.length; i += 500) { x.beginPath(); for (const [px, py] of seen.slice(i, i + 500)) { x.moveTo(px + r, py); x.arc(px, py, r, 0, Math.PI * 2); } x.fill(); } };
  for (const [color, wide] of [['rgba(0, 0, 0, 0.55)', 3.5], [colour, 1.5]] as const) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h);
    x.setTransform(k, 0, 0, k, 0, 0);
    // (Filled whole and laid on in its colour's strength: discs over each other would add up else.)
    x.fillStyle = color === colour ? colour : '#000'; discs(11 + wide / 2);
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; discs(11 - wide / 2);
    ctx.save(); ctx.globalAlpha *= color === colour ? 1 : 0.55; ctx.drawImage(c, 0, 0, w / k, h / k); ctx.restore();
  }
}
/** The mark of a strike chosen together with others: a ring round it. */
export function chosenMark(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  for (const [color, width] of [['rgba(0, 0, 0, 0.6)', 4], ['#7cc7ff', 2]] as const) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}

let running = false;
/** Sets strikes' seconds going on the working map, and keeps the map drawn while they run. */
export function playStrikes(ids: Iterable<string>): void {
  const w = store.world, all = w ? disasterThings(w) : null, singles: string[] = [];
  for (const id of ids) {
    const th = all?.get(id);
    if (!th?.set || !th.t) { singles.push(id); continue; }
    // (D13002) A set plays over as it fell, its hours in a few seconds: each strike at its own moment. (D13008: those yet to
    // strike by the date viewed play too, and are gone again after: pressed on a set's first day it showed next to nothing.)
    const s = setStrikes(th.set), age = daysBetween(th.t, store.time), over = s.span > 0 ? Math.min(7, 2.5 + s.n / 150) : 0;
    playSetLooks(id, s.n, (j) => (age >= 0 ? (s.span > 0 ? (s.delay[j] / s.span) * over : 0) : NaN), undefined, playLength(th.look?.style));
  }
  // (D13003: a look made longer plays longer.)
  playLooks(singles, undefined, (id) => playLength(all?.get(id)?.look?.style));
  if (running || typeof requestAnimationFrame === 'undefined') return;
  running = true;
  const step = () => {
    store.notifyLive();
    if (looksPlaying()) requestAnimationFrame(step); else running = false;
  };
  requestAnimationFrame(step);
}

/** A look tried on the map while a picture is pointed at (null: no more). */
export function tryLook(ids: string[] | null, change?: LookChange): void {
  previewLooks(ids && change ? { ids, change } : null);
  store.notifyLive();
}

// The date passing a strike's moment going forward sets it going: while history plays or the date is dragged, every
// strike passed; after a jump, only one struck within the last two days (a jump of years shows what stays).
let last: { t: Instant; spaceId: string } | null = null;
let known: { world: World; revision: number; ids: Set<string> } | null = null;
function watch(): void {
  const w = store.world, t = store.time;
  if (!w || !t) { last = null; known = null; return; }
  // A strike that has just come onto the map with a look (placed, given one, brought back) arrives at once.
  if (!known || known.world !== w || known.revision !== w.revision) {
    const ids = new Set<string>(), fresh: string[] = [];
    for (const th of disasterThings(w).values()) {
      if (!th.look?.appearance) continue;
      ids.add(th.id);
      if (known && known.world === w && !known.ids.has(th.id) && th.spaceId === store.spaceId && th.t && compare(th.t, t) <= 0 && daysBetween(th.t, t) <= 2) fresh.push(th.id);
    }
    // (D13010) A condition placed by itself likewise: it lives its first days on the screen (a few at once; many are a bulk change).
    const placed = conditionsOn(w, store.spaceId).filter((c) => { ids.add(c.id); return !!known && known.world === w && !known.ids.has(c.id); });
    known = { world: w, revision: w.revision, ids };
    if (placed.length && placed.length <= 24 && !store.shotId && store.engine) {
      let any = false;
      for (const c of placed) {
        const fa = store.engine.featuresAt(c.layerId, t).find((x) => x.feature === c.id);
        if (!fa?.parts.length) continue;
        const onset = onsetOf(store.engine.featureHistory(c.id), t, compare) ?? fa.since;
        if (daysBetween(onset, t) <= 2) { playCondition(c, fa.parts[0][0], fa.parts[0][1], onset); any = true; }
      }
      if (any) playStrikes([]);
    }
    if (fresh.length && !store.shotId) playStrikes(fresh);
  }
  const was = last;
  last = { t, spaceId: store.spaceId };
  if (!was || was.spaceId !== store.spaceId || compare(t, was.t) <= 0 || store.shotId) return;
  const flowing = store.timePlaying || performance.now() - store.timeDraggedAt < 400;
  const ids: string[] = [];
  let sets = false;
  for (const th of disasterThings(w).values()) {
    if (th.spaceId !== store.spaceId || !th.t || !th.look?.appearance) continue;
    // (D13007: a flood, a fire or a drought seen from above follows the date itself: nothing to set going.)
    if (isSlow(th.kind) && th.look.appearance === 'realistic') continue;
    if (th.set) {
      // (D13002) Each strike of a set as the date passes its own moment; after a jump over the whole of it, played over as it fell.
      const s = setStrikes(th.set), a0 = daysBetween(th.t, was.t), a1 = daysBetween(th.t, t);
      if (a1 < 0 || a0 >= s.span || !(flowing || a1 - s.span <= 2)) continue;
      if (!flowing && a0 < 0 && a1 >= s.span) { ids.push(th.id); continue; }
      playSetLooks(th.id, s.n, (j) => (s.delay[j] > a0 && s.delay[j] <= a1 ? 0 : NaN), undefined, playLength(th.look.style));
      sets = true;
    } else if (compare(th.t, was.t) > 0 && compare(th.t, t) <= 0 && (flowing || daysBetween(th.t, t) <= 2)) ids.push(th.id);
  }
  if (ids.length || sets) playStrikes(ids);
}
if (typeof window !== 'undefined') { store.subscribeLive(watch); store.subscribe(watch); }

// (For the scripts that photograph step 6 and the tests in the test browser: the commands of the missiles', the placed
// conditions' and one's own looks.)
if (typeof window !== 'undefined') (window as unknown as { __disasterUi: unknown }).__disasterUi = { setMissileLooks, missilesOn, setConditionLooks, conditionsOn, conditionOf, takeOneOut, pressCondition, conditionAt };
