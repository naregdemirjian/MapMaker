// The Town tool on the map (D8037): the brush and the pen that say where a city is and where its parts are, a part's
// name typed where it was painted, the centre, places kept clear; the streets as a sketch, worked out in small slices
// between two frames; and building. What is painted changes the city's plan alone (each stroke one step of Undo);
// nothing is on the map before Build.
import { store } from './store.ts';
import type { View } from '../render-engine/camera.ts';
import type { World } from '../world-model/world.ts';
import type { CommandResult } from '../domain/commands.ts';
import { flatOf, type NewThing } from '../domain/flat.ts';
import { heightsOf } from '../domain/flat-ground.ts';
import { roadClass } from '../domain/flat-things.ts';
import { ringsArea, ringsBox, ringsWith, ringsWithout, strokeRings, inRings, REST, type Rings } from '../domain/flat-town-parts.ts';
import { anyKept, buildTownOnMap, changeTown, keepAt, keepOf, keepPart, keepQuarter, layingTown, mainsChanged, makeYours, newTown, nextPart, onlyLarger, outOfKept, partedOf, partsWithGround, stateOf, takeOutPart, takeOutTown, townsOf, type QuarterAt, type Town, type TownLaid, type TownPart, type TownWish } from '../domain/flat-town-plan.ts';
import { MIDDLE, taughtWords, teachWord, wayById, wayCalled } from '../domain/flat-town-ways.ts';
import { bringBack, middleOf, takenAway, type Gone } from '../domain/flat-town-hand.ts';
import type { FlatToolState } from './flat-tool-state.ts';
import { inQuarters } from '../domain/flat-town-city.ts';
import { buildCity, cityBuilding, cityNow, cityState, drawCity, quarterAt } from './flat-city-tool.ts';
import { fixedLayers, lockedFor, metresPerPx, ontoHere, redrawFlat, tell, toScreen } from './flat-tool.ts';
import { drawTemplate, templateDown, templateEscape, templateMove, templateNow, templateUp } from './flat-template-tool.ts';
import { uiFont } from './ui-font.ts';

type Pt = readonly [number, number];
type TownState = FlatToolState['town'];
/** In place of a city's id: the next ground painted begins a new one. */
export const NEW_TOWN = '+';

export const setTownTool = (patch: Partial<TownState>): void => { store.set({ flatTool: { ...store.flatTool, town: { ...store.flatTool.town, ...patch } } }); redrawFlat(); };
/** The city in hand on the map in view: the one last worked on, else the last one begun. */
export function townNow(): Town | null {
  const w = store.world, id = store.flatTool.town.id;
  if (!w || id === NEW_TOWN || !flatOf(w.get('map_space', store.spaceId))) return null;
  const all = townsOf(w, store.spaceId);
  return all.find((t) => t.id === id) ?? all[all.length - 1] ?? null;
}
/** The part in hand (`rest`: the city itself). */
export function partNow(t: Town | null = townNow()): string {
  const p = store.flatTool.town.part;
  return t?.parts.some((x) => x.id === p && x.keep !== 'yours') ? p : REST;
}
/** The city's parts, without those the user made their own (D8048). */
export const partsShown = (t: Town): TownPart[] => t.parts.filter((p) => p.keep !== 'yours');
export const wishOfPart = (t: Town, part: string): TownWish => t.parts.find((p) => p.id === part) ?? t.rest;
/** What a part is called, also one with no name yet. */
export function partName(t: Town, part: string): string {
  const i = t.parts.findIndex((p) => p.id === part);
  return i < 0 ? (partsShown(t).length ? 'The rest' : t.name) : t.parts[i].name || `Part ${i + 1}`;
}

// ------------------------------------------------------------------------------------------------ painting

let stroke: { hand: TownState['hand']; pts: Pt[]; r: number; away: boolean; moved: number } | null = null;
/** What was painted while its name is being typed. */
let waiting: Rings | null = null;

export function townDown(q: Pt, mpp: number, shift: boolean): void {
  const o = store.flatTool.town;
  if (waiting || templateDown(q)) return;
  stroke = { hand: o.hand, pts: [[q[0], q[1]]], r: o.hand === 'centre' || o.hand === 'quarter' ? 0 : o.size[o.hand] * mpp, away: o.away !== shift, moved: 0 };
  redrawFlat();
}
export function townMove(q: Pt, mpp: number): void {
  if (templateMove(q, mpp) || !stroke) return;
  const first = stroke.pts[0], last = stroke.pts[stroke.pts.length - 1];
  stroke.moved = Math.max(stroke.moved, Math.hypot(q[0] - first[0], q[1] - first[1]) / mpp);
  if (stroke.hand === 'centre' || stroke.hand === 'quarter') stroke.pts = [first, [q[0], q[1]]];
  else if (Math.hypot(q[0] - last[0], q[1] - last[1]) > Math.max(2.5 * mpp, stroke.r / 12)) stroke.pts.push([q[0], q[1]]);
  redrawFlat();
}
export function townUp(): void {
  if (templateUp()) return;
  const s = stroke;
  stroke = null;
  if (!s || !store.world) return;
  const t = townNow(), at = s.pts[0], to = s.pts[s.pts.length - 1];
  if (s.hand === 'centre') {
    if (!t) tell('First paint where the city is.');
    else if (!inRings(t.rings, to[0], to[1])) tell('The centre goes inside the city.');
    else run((w) => changeTown(w, store.spaceId, t.id, (x) => ({ ...x, centre: [Math.round(to[0]), Math.round(to[1])] }), 'Mark the city\'s centre'));
    return;
  }
  if (s.hand === 'quarter') { const c = cityNow(t), q = quarterAt(c, to[0], to[1]); if (c && !c.frame) tell('The main roads are being laid: a moment.'); else setTownTool({ quarter: q?.id ?? '' }); return; }
  // (A click on a part takes it in hand; only a drag paints there.)
  if (s.moved < 4 && t && s.hand !== 'clear' && !s.away) {
    const p = partedOf(t).at(at[0], at[1]);
    if (p && keepOf(t, p) === 'yours') { tell(YOURS); return; }
    if (p) { setTownTool({ id: t.id, part: p }); return; }
    // (On another city of the map: that one.)
    const other = townsOf(store.world, store.spaceId).find((x) => inRings(x.rings, at[0], at[1]));
    if (other) { setTownTool({ id: other.id, part: partedOf(other).at(at[0], at[1]) ?? REST }); return; }
  }
  give(strokeRings(s.pts, s.r), at, s.away);
}
/** The pen's outline (free hand or by clicks). */
export function townOutline(g: number[]): void { give([g.map((v) => Math.round(v * 100) / 100)], [g[0], g[1]], store.flatTool.town.away); }

function run<T>(fn: (w: World) => CommandResult<T>): T | undefined { const r = store.execute(fn); redrawFlat(); return r; }
/** Several changes as one step. */
function together<T>(first: CommandResult<T>, ...more: Array<CommandResult<unknown> | null>): CommandResult<T> { return { ...first, diffs: [...first.diffs, ...more.flatMap((m) => m?.diffs ?? [])] }; }
/**
 * The ground of a city with a part painted on it: the city grows by what of the part lies well outside it; a little
 * over its edge is cut off there.
 */
export function grownBy(town: Rings, part: Rings): Rings {
  const out = ringsWithout(part, town), least = 0.12 * ringsArea(part), far = out.filter((r) => ringsArea([r]) > least);
  return far.length ? ringsWith(town, part) : town;
}

const YOURS = 'That ground is yours: the city builds nothing there. Paint on it to give it back to the city.', keptSaid = (t: Town, part: string) => `${part === REST ? 'That ground' : partName(t, part)} is kept as it is. Let it go first (in the ☰ menu).`;
/** What the hand gave (painted or outlined), as the tool is set. */
function give(rings: Rings, at: Pt, away: boolean): void {
  const w = store.world, o = store.flatTool.town, t = townNow(), space = store.spaceId;
  if (!w || !rings.length) return;
  if (!t) {
    if (away) { tell('There is no city here to take ground from.'); return; }
    if (o.hand === 'clear') { tell('First paint where the city is.'); return; }
    if (o.hand === 'part') { void newPart(null, rings); return; }
    const id = run((x) => newTown(x, space, rings));
    // (The hand stays on the city: more strokes widen it. Its parts are the next button.)
    if (id) setTownTool({ id, part: REST });
    return;
  }
  // (D8048) Ground that is kept is not painted over; ground of the user's own is, where the stroke begins in it: it is the city's again.
  const start = partedOf(t).at(at[0], at[1]), hand = partNow(t), free = anyKept(t) && o.hand !== 'clear' ? outOfKept(t, rings, at) : null, back = free?.back ?? ((c: Town) => c);
  if (free && (!free.rings.length || (o.hand === 'part' && hand !== REST && keepOf(t, hand) && (away || start === hand)))) { tell(keptSaid(t, o.hand === 'part' && keepOf(t, hand) ? hand : start && keepOf(t, start) ? start : REST)); return; }
  if (free) rings = free.rings;
  if (o.hand === 'clear') { run((x) => changeTown(x, space, t.id, (c) => ({ ...c, clear: away ? ringsWithout(c.clear, rings) : ringsWith(c.clear, rings) }), away ? 'Keep less clear' : 'Keep a place clear')); return; }
  if (o.hand === 'city') {
    const next = away ? ringsWithout(t.rings, rings) : ringsWith(t.rings, rings);
    if (!next.length) { tell('That would take the whole city: "Take the city out" is in the ☰ menu.'); return; }
    run((x) => changeTown(x, space, t.id, (c) => ({ ...back(c), rings: next }), away ? 'Take ground from the city' : 'Add to where the city is'));
    return;
  }
  if (away) {
    const id = hand !== REST ? hand : start, p = t.parts.find((x) => x.id === id);
    if (!p) { tell('Choose the part to take ground from: click it, or its line in the panel.'); return; }
    const next = ringsWithout(p.rings, rings);
    if (next.length) run((x) => changeTown(x, space, t.id, (c) => ({ ...c, parts: c.parts.map((q) => (q.id === p.id ? { ...q, rings: next } : q)) }), `Take ground from ${partName(t, p.id)}`));
    else dropPart(p.id);
    return;
  }
  if (hand !== REST && start === hand) {
    // (More of the part in hand: the parts over it give the ground up.)
    const k = t.parts.findIndex((x) => x.id === hand);
    run((x) => changeTown(x, space, t.id, (c) => ({ ...c, rings: grownBy(c.rings, rings), parts: c.parts.flatMap((q, i) => (i === k ? [{ ...q, rings: ringsWith(q.rings, rings) }] : i > k ? (() => { const left = ringsWithout(q.rings, rings); return left.length ? [{ ...q, rings: left }] : []; })() : [q])) }), `Paint more of ${partName(t, hand)}`));
    return;
  }
  void newPart(t, rings, back);
}

/** A new part where it was painted, once its name is typed (none: Esc, or an empty box; it is built as the city is). */
async function newPart(t: Town | null, rings: Rings, back: (c: Town) => Town = (c) => c): Promise<void> {
  const space = store.spaceId;
  waiting = rings;
  redrawFlat();
  const name = await nameBox();
  waiting = null;
  const w = store.world;
  if (!w || store.spaceId !== space) { redrawFlat(); return; }
  const way = name ? wayCalled(w, name)?.way.id ?? '' : '', label = name ? `Paint ${name}` : 'Paint a part of the city';
  const part = (c: Town): TownPart => ({ id: nextPart(c), name, rings, way, dials: { ...MIDDLE }, seed: 1 });
  let id = t?.id ?? '', pid = '';
  run((x) => {
    if (t) { pid = nextPart(t); return changeTown(x, space, t.id, (c0) => { const c = back(c0); return { ...c, rings: grownBy(c.rings, rings), parts: [...c.parts, part(c0)] }; }, label); }
    const made = newTown(x, space, rings), more = changeTown(x, space, made.result, (c) => { pid = nextPart(c); return { ...c, parts: [part(c)] }; }, label);
    id = made.result;
    return { ...more, diffs: [...made.diffs, ...more.diffs] };
  });
  if (pid) setTownTool({ id, part: pid, hand: 'part' });
}
/** (D8039) A quarter made a part of its own: its name is asked as for one just painted. */
export function makePart(ring: number[]): void { const t = townNow(); if (t && !waiting) void newPart(t, [ring.map((v) => Math.round(v * 100) / 100)]); }
/** A small box on the map for a part's name; under it, what the name builds as it is typed. */
function nameBox(): Promise<string> {
  return new Promise((resolve) => {
    const holder = document.createElement('div'), box = document.createElement('input'), says = document.createElement('div');
    const at = lastAt ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    holder.className = 'flat-town-name';
    box.className = 'flat-type-here';
    box.placeholder = 'Name of this part';
    box.setAttribute('data-testid', 'flat-type-here');
    says.setAttribute('data-testid', 'flat-type-way');
    holder.style.left = `${Math.max(8, Math.min(window.innerWidth - 250, at.x + 10))}px`;
    holder.style.top = `${Math.max(8, Math.min(window.innerHeight - 90, at.y - 14))}px`;
    const say = () => { const called = box.value.trim() && store.world ? wayCalled(store.world, box.value) : null; says.textContent = called ? `Builds: ${called.way.name}` : box.value.trim() ? 'Builds as the city does; its way is chosen in the panel' : 'downtown, blocks, row houses, gardens, closes, lanes, estate, old town…'; };
    let done = false;
    const end = (v: string) => { if (done) return; done = true; holder.remove(); resolve(v.trim().replace(/\s+/g, ' ').slice(0, 80)); };
    box.addEventListener('input', say);
    box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') end(box.value); else if (e.key === 'Escape') end(''); });
    box.addEventListener('blur', () => end(box.value));
    holder.append(box, says);
    say();
    document.body.appendChild(holder);
    setTimeout(() => box.focus(), 0);
  });
}
let lastAt: { x: number; y: number } | null = null;
if (typeof window !== 'undefined') window.addEventListener('pointerup', (e) => { lastAt = { x: e.clientX, y: e.clientY }; }, true);

// ------------------------------------------------------------------------------------------------ the panel's changes

/** The name of a part (or of the city): the way follows the name while none was picked for the part. */
export function namePart(part: string, name: string): void {
  const t = townNow(), n = name.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!t) return;
  if (part === REST) { if (n && n !== t.name) run((w) => changeTown(w, store.spaceId, t.id, (c) => ({ ...c, name: n }), `Name the city ${n}`)); return; }
  const p = t.parts.find((x) => x.id === part), w = store.world!;
  if (!p || p.name === n) return;
  const was = p.name ? wayCalled(w, p.name)?.way.id ?? '' : '', now = n ? wayCalled(w, n)?.way.id ?? '' : '', follows = !p.keep && !p.own && (p.way === '' || p.way === was) && !!now;
  run((x) => changeTown(x, store.spaceId, t.id, (c) => ({ ...c, parts: c.parts.map((q) => (q.id === part ? { ...q, name: n, ...(follows ? { way: now } : {}) } : q)) }), `Name a part ${n || '(no name)'}`));
}
/** A way picked for a part: its own numbers and controls go; a name that called no way (or was taught before) is remembered with it. */
export function pickWay(part: string, way: string): void {
  const t = townNow(), w = store.world;
  if (!t || !w) return;
  const name = t.parts.find((p) => p.id === part)?.name ?? '', called = name ? wayCalled(w, name) : null, learn = !!name && !!way && (!called || called.word in taughtWords(w)), label = `Build ${partName(t, part)} as ${way ? wayById(w, way)?.name ?? 'another way' : 'the city'}`;
  run((x) => together(setWish(x, t, part, (q) => ({ way, dials: { ...MIDDLE }, seed: q.seed, own: undefined }), label), learn ? teachWord(x, name, way) : null));
}
function setWish(w: World, t: Town, part: string, patch: (q: TownWish) => Partial<TownWish>, label: string): CommandResult<Town> {
  const with1 = <A extends TownWish>(q: A): A => { const n = { ...q, ...patch(q) }; if (!n.own) delete n.own; return n; };
  return changeTown(w, store.spaceId, t.id, (c) => (part === REST ? { ...c, rest: with1(c.rest) } : { ...c, parts: c.parts.map((q) => (q.id === part ? with1(q) : q)) }), label);
}
/** What a part is asked to be, changed: one step. */
export function wish(part: string, patch: (q: TownWish) => Partial<TownWish>, label: string): void { const t = townNow(); if (t) run((w) => setWish(w, t, part, patch, label)); }
export function changePlan(patch: Partial<Town>, label: string): void { const t = townNow(); if (t) run((w) => changeTown(w, store.spaceId, t.id, (c) => ({ ...c, ...patch }), label)); }
/** The quarters a part has in a great city, as its main roads cut it now. */
const quartersOf = (t: Town, part: string): QuarterAt[] => (inQuarters(t) ? cityNow(t)?.frame?.quarters.filter((q) => q.part === part) ?? [] : []);
/** (D8048) A part, or a quarter of a great city, kept as it is (no build touches it), or let go again. */
export function keepIt(what: string | QuarterAt, on: boolean): void {
  const t = townNow(), space = store.spaceId;
  if (!t || building || cityBuilding()) return;
  if (typeof what !== 'string') run((w) => keepQuarter(w, space, t.id, what, on)); else if (what !== REST) run((w) => keepPart(w, space, t.id, what, on, { name: partName(t, what), quarters: quartersOf(t, what) }));
}
/** The same made the user's own: plain streets and buildings, no part of the city's plan any more. */
export function makeItYours(what: string | QuarterAt): void {
  const t = townNow(), space = store.spaceId, name = typeof what === 'string' ? (t && t.parts.some((p) => p.id === what) ? partName(t, what) : '') : 'A quarter';
  if (!t || !name || building || cityBuilding()) return;
  const n = run((w) => makeYours(w, space, t.id, typeof what === 'string' ? { part: what, quarters: quartersOf(t, what) } : { quarter: what }, typeof what === 'string' ? name : 'a quarter'));
  if (n === undefined) return;
  setTownTool(typeof what === 'string' ? { part: REST } : { quarter: '' });
  store.result(`${name} is yours now: ${n.toLocaleString('en')} ordinary streets and buildings, no part of the city's plan. The city builds nothing there; paint there to give the ground back.`);
}
export const keptAt = (t: Town, q: { part: string; ring: number[] }) => keepAt(t, q);
export function dropPart(part: string): void {
  const t = townNow();
  if (!t || part === REST) return;
  const fixed = fixedLayers();
  run((w) => takeOutPart(w, store.spaceId, t.id, part, (x) => !fixed.has(x.layer)));
  setTownTool({ part: REST });
}
export function dropTown(things: boolean): void {
  const t = townNow();
  if (!t) return;
  const fixed = fixedLayers(), n = run((w) => takeOutTown(w, store.spaceId, t.id, things, (x) => !fixed.has(x.layer)));
  setTownTool({ id: '', part: REST, hand: 'city' });
  store.result(things ? `${t.name} is taken out${n ? `, ${n.toLocaleString('en')} things of it` : ''}. What you changed by hand or locked stays; one Undo brings it back.` : `The plan of ${t.name} is forgotten; its streets and buildings stay, as if drawn by hand.`);
}

// ------------------------------------------------------------------------------------------------ the sketch

/** The parts of the city not built yet, or asked for otherwise since. */
let statesKept: { t: Town; kinds: number; by: Map<string, 'new' | 'built' | 'changed'> } | null = null;
export function townStates(t: Town): Map<string, 'new' | 'built' | 'changed'> {
  const w = store.world!, kinds = w.tableRevision('flat_kind');
  if (inQuarters(t)) {
    // (Of a city in quarters, from its quarters: `built` when all of a part's stand as asked for.)
    const c = cityNow(t), s = c && cityState(c), by = new Map<string, 'new' | 'built' | 'changed'>();
    for (const p of partsWithGround(t, partedOf(t))) { const n = s?.parts.get(p); by.set(p, !s ? (t.laid ? 'built' : 'new') : !n ? 'built' : n.built === n.all ? 'built' : n.ever || (t.laid && c!.frame!.roads.length > 0) ? 'changed' : 'new'); }
    return by;
  }
  if (statesKept?.t !== t || statesKept.kinds !== kinds) { const parted = partedOf(t); statesKept = { t, kinds, by: new Map(partsWithGround(t, parted).map((p) => [p, stateOf(w, t, p, parted)])) }; }
  return statesKept.by;
}
/** The most ground built in one go (m²): some ten seconds and 250,000 buildings; more is built part by part. */
export const TOWN_MOST = 200e6;
const tooMuch = (t: Town, ids: readonly string[]) => ids.reduce((n, p) => n + (partedOf(t).parts.get(p)?.area ?? 0), 0) > TOWN_MOST;
/** What Build builds: the parts not built yet or changed since; the whole city where its main streets are asked for otherwise. `much`: more ground than one go builds. */
export function townTodo(t: Town): { ids: string[]; anew: boolean; much: boolean } {
  const anew = mainsChanged(t), ids = [...townStates(t)].filter(([, s]) => anew || s !== 'built').map(([p]) => p);
  return { ids, anew, much: tooMuch(t, ids) };
}
interface Sketch { t: Town; world: World; key: string; gen: Generator<TownLaid, TownLaid> | null; laid: TownLaid | null; before: TownLaid | null; error: string }
let sketch: Sketch | null = null, frame = 0;
/** The streets of what is not built yet, worked out bit by bit. */
export function townSketch(): Sketch | null {
  const w = store.world, t = townNow();
  if (!w || !t || store.tool !== 'build' || store.flatTool.step !== 'town' || inQuarters(t)) { sketch = null; return null; }
  const { ids, anew, much } = townTodo(t);
  if (!ids.length || much) { sketch = null; return null; }
  const f = flatOf(w.get('map_space', store.spaceId))!, key = [store.spaceId, ids.join(), anew, w.tableRevision('flat_thing'), w.tableRevision('flat_chunk'), w.tableRevision('flat_kind'), f.ground ? heightsOf(w, store.spaceId)?.key : '', f.ground?.sea ?? 0].join('|');
  if (sketch?.t !== t || sketch.key !== key) {
    const fixed = fixedLayers();
    sketch = { t, world: w, key, gen: layingTown(w, store.spaceId, t, ids, { stage: 'streets', anew, grow: true, ok: (x) => !fixed.has(x.layer) }), laid: null, before: sketch && sketch.t.id === t.id ? sketch.laid ?? sketch.before : null, error: '' };
    if (!frame) frame = requestAnimationFrame(draw);
  }
  return sketch;
}
/** The sketch carried on for a part of a frame. */
function draw(): void {
  frame = 0;
  const s = sketch, t0 = performance.now();
  if (!s?.gen || store.world !== s.world) return;
  try {
    // (Nothing while the brush is on the map: painting stays smooth.)
    while (!stroke && performance.now() - t0 < 14) { const r = s.gen.next(); s.laid = r.value; if (r.done) { s.gen = null; s.before = null; break; } }
  } catch (e) { s.gen = null; s.error = e instanceof Error ? e.message : String(e); }
  redrawFlat();
  if (s.gen) frame = requestAnimationFrame(draw); else store.notify();
}
/** Whether the sketch shown is whole (for the panel, and for a test). */
export const sketchDone = (): boolean => { const t = townNow(); if (t && inQuarters(t)) { const c = cityNow(t); return !c || !!c.frame || !!c.error; } const s = townSketch(); return !s || !s.gen; };

// ------------------------------------------------------------------------------------------------ building

let building = false;
export const townBuilding = (): boolean => building;
/** Build what is new or changed, one part, or the whole city again with new main streets (`all`). One step. */
export async function buildNow(which: 'changed' | 'all' | string = 'changed'): Promise<void> {
  const t = townNow();
  if (!t || building || lockedFor(['road', 'building'])) return;
  if (inQuarters(t)) { await buildCity(t, which === 'all' ? { all: true } : which === 'changed' ? {} : { part: which }); return; }
  const todo = townTodo(t), anew = which === 'all' || (which === 'changed' && todo.anew), ids = which === 'all' ? 'all' as const : which === 'changed' ? todo.ids : [which];
  if (ids !== 'all' && !ids.length) return;
  if (tooMuch(t, ids === 'all' ? [...townStates(t).keys()] : ids)) { tell('More than 200 km² in one go: build it part by part (choose a part, then Build it).'); return; }
  await working(() => {
    const fixed = fixedLayers(), whole = ids === 'all' || ids.length === townStates(t).size;
    const r = store.execute((x) => buildTownOnMap(x, store.spaceId, t.id, ids, { onto: (things: NewThing[]) => ontoHere(x, things), ok: (th) => !fixed.has(th.layer), anew, grow: which === 'changed' }));
    if (r) store.result(`Built ${whole ? t.name : (ids as string[]).map((p) => partName(t, p)).join(', ')}: ${r.said} Ordinary streets and buildings now, yours to change; one Undo takes it back.`);
  });
}
let builtIn = 0;
/** How long the last building took (ms), for a test. */
export const townBuiltIn = (): number => builtIn;
export function townEnter(): boolean {
  const t = townNow();
  if (t && inQuarters(t)) { const c = cityNow(t), s = c && cityState(c); if (cityBuilding() || (s && !s.todo.length)) return false; void buildNow(); return true; }
  if (!t || !townTodo(t).ids.length) return false;
  void buildNow();
  return true;
}
/** Another roll of a part: one built as it stands is built again with it at once (one step); else its sketch follows. */
export function anotherOne(part: string): void {
  const t = townNow();
  if (!t || building) return;
  const roll = (q: TownWish) => ({ seed: q.seed + 1 }), label = `Another ${partName(t, part)}`;
  if (inQuarters(t)) {
    const stood = townStates(t).get(part) === 'built' && !cityBuilding(), grows = { seq: null };
    store.execute((w) => ({ ...setWish(w, t, part, roll, label), grows }));
    redrawFlat();
    const next = townNow();
    if (stood && next) void buildCity(next, { part, grows });
    return;
  }
  if (townStates(t).get(part) !== 'built' || mainsChanged(t)) { wish(part, roll, label); return; }
  if (lockedFor(['road', 'building'])) return;
  void working(() => {
    const fixed = fixedLayers(), r = store.execute((w) => { const a = setWish(w, t, part, roll, label), b = buildTownOnMap(w, store.spaceId, t.id, [part], { onto: (things: NewThing[]) => ontoHere(w, things), ok: (th) => !fixed.has(th.layer) }); return { ...b, label, diffs: [...a.diffs, ...b.diffs] }; });
    if (r) store.result(`Another ${partName(t, part)}: ${r.said} One Undo brings the one before back.`);
  });
}
/** (D8045) Which part something taken away by hand was of: its ground now; the city's own main streets are the city's. */
const partOfGone = (t: Town, g: Gone): string => (g.main ? REST : partedOf(t).at(...middleOf(g.geom)) ?? '');
let goneKept: { t: Town; list: readonly Gone[]; by: Map<string, number> } | null = null;
/** How many of each part's things the user took away: their places stay empty when it is built again. */
export function takenFrom(t: Town): Map<string, number> {
  const list = takenAway(store.world!, store.spaceId, t.id);
  if (goneKept?.t !== t || goneKept.list !== list) { goneKept = { t, list, by: new Map() }; for (const g of list) { const p = partOfGone(t, g); goneKept.by.set(p, (goneKept.by.get(p) ?? 0) + 1); } }
  return goneKept.by;
}
/** What was taken away of a part comes back: at once where the part stands as it is asked for (one step), else when it is built. */
export function bringThemBack(part: string): void {
  const t = townNow(), w = store.world, space = store.spaceId;
  if (!t || !w || building) return;
  const mine = (g: Gone) => partOfGone(t, g) === part, list = takenAway(w, space, t.id).filter(mine), roads = list.some((g) => g.main), label = `Bring back what was taken away in ${partName(t, part)}`;
  if (!list.length) return;
  const said = `${list.length.toLocaleString('en')} back in ${partName(t, part)}`;
  if (inQuarters(t)) {
    if (cityBuilding()) { tell('The city is being built: a moment.'); return; }
    // (Its quarters that stand are built again; the others have them when their turn comes.)
    const c = cityNow(t), s = c && cityState(c), todo = new Set(s?.todo.map((q) => q.id)), ids = new Set<string>(), grows = { seq: null };
    for (const g of list) if (!g.main) { const q = quarterAt(c, ...middleOf(g.geom)); if (q && !todo.has(q.id)) ids.add(q.id); }
    store.execute((x) => ({ ...bringBack(x, space, t.id, mine, label), grows }));
    if (roads ? t.laid : ids.size) void buildCity(townNow()!, { ...(roads ? { all: true } : {}), quarters: [...ids], grows }); else tell(`${said} when it is built.`);
    return;
  }
  if (!t.laid || mainsChanged(t) || (!roads && townStates(t).get(part) !== 'built')) { run((x) => bringBack(x, space, t.id, mine, label)); tell(`${said} when it is built.`); return; }
  if (lockedFor(['road', 'building'])) return;
  void working(() => {
    const fixed = fixedLayers(), r = store.execute((x) => { const a = bringBack(x, space, t.id, mine, label), b = buildTownOnMap(x, space, t.id, roads ? 'all' : [part], { onto: (things: NewThing[]) => ontoHere(x, things), ok: (th) => !fixed.has(th.layer), anew: roads }); return { ...b, label, diffs: [...a.diffs, ...b.diffs] }; });
    if (r) store.result(`${said}. One Undo takes them away again.`);
  });
}
/** A longer piece of work: said on the map first, then done (two frames for the word to show). */
export async function working(f: () => void): Promise<void> {
  const w = store.world;
  building = true;
  store.notify(); redrawFlat();
  await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
  try { if (store.world === w) { const t0 = performance.now(); f(); builtIn = performance.now() - t0; } } finally { building = false; store.notify(); redrawFlat(); }
}
/** Esc: the part in hand is let go. */
export function townEscape(): boolean {
  if (stroke) { stroke = null; redrawFlat(); return true; }
  if (templateEscape()) return true;
  if (store.flatTool.town.page === 'all') { setTownTool({ page: '' }); return true; }
  if (store.flatTool.town.quarter) { setTownTool({ quarter: '' }); return true; }
  if (partNow() !== REST) { setTownTool({ part: REST }); return true; }
  return false;
}

// ------------------------------------------------------------------------------------------------ on the map

interface Kit { line: (g: number[], close: boolean, colour: string, width: number, dash?: number[]) => void; label: (text: string, x: number, y: number, faint?: boolean) => void }
const BLUE = '#1a73e8', INK = 'rgba(217,102,26,0.9)';
export function drawTown(ctx: CanvasRenderingContext2D, view: View, cursor: Pt | null, kit: Kit): void {
  const w = store.world, t = townNow(), o = store.flatTool.town, mpp = metresPerPx(view);
  if (!w) return;
  const path = (g: readonly number[], close = false) => { for (let i = 0; i < g.length; i += 2) { const s = toScreen(view, g[i], g[i + 1]); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); } if (close) ctx.closePath(); };
  const area = (rings: Rings, colour: string) => { ctx.beginPath(); for (const g of rings) path(g, true); ctx.fillStyle = colour; ctx.fill('evenodd'); };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // (Other cities of the map: where they are, faint.)
  for (const x of townsOf(w, store.spaceId)) if (x.id !== t?.id) for (const g of x.rings) kit.line(g, true, 'rgba(26,115,232,0.45)', 1, [6, 6]);
  if (t) {
    const city = cityNow(t), parted = partedOf(t), states = townStates(t), hand = partNow(t), s = townSketch(), again = !city && mainsChanged(t);
    // What is built already pales where it is to be built otherwise (not where a part is only larger: there it stays).
    if (city) drawCity(ctx, view, city, o.hand === 'quarter' ? o.quarter : '', INK);
    else for (const [p, st] of states) if ((st === 'changed' && (again || !onlyLarger(w, t, p))) || (again && st === 'built')) area(parted.parts.get(p)?.rings ?? [], 'rgba(255,255,255,0.55)');
    if (hand !== REST && parted.parts.has(hand)) area(parted.parts.get(hand)!.rings, 'rgba(26,115,232,0.13)');
    // The streets as a sketch: what is ready of the new one, the one before where it is not.
    if (s) {
      const roads: Array<[NewThing[], boolean]> = [], now = s.laid, was = s.before;
      for (const p of states.keys()) { const l = now?.parts.get(p) ?? was?.parts.get(p); if (l) roads.push([l.streets, false]); }
      const own = now && now.ms.frame > 0 ? now.frame : was?.frame ?? now?.frame;
      if (own) roads.push([own, true]);
      ctx.strokeStyle = INK;
      const by = new Map<number, NewThing[]>();
      for (const [list, main] of roads) for (const r of list) { const px = Math.max(main || String(r.props?.pk ?? '').startsWith('m:') ? 2.6 : 1.1, (0.8 * roadClass(r.props?.cls).width) / mpp), k = Math.round(px * 4) / 4; (by.get(k) ?? by.set(k, []).get(k)!).push(r); }
      for (const [px, list] of [...by].sort((a, b) => a[0] - b[0])) { ctx.lineWidth = px; ctx.beginPath(); for (const r of list) path(r.geom); ctx.stroke(); }
    }
    for (const sm of parted.seams) { ctx.beginPath(); path(sm.geom); ctx.strokeStyle = 'rgba(26,115,232,0.75)'; ctx.lineWidth = 1.2; ctx.stroke(); }
    if (hand !== REST && parted.parts.has(hand)) { ctx.beginPath(); for (const g of parted.parts.get(hand)!.rings) path(g, true); ctx.strokeStyle = BLUE; ctx.lineWidth = 2; ctx.stroke(); }
    if (o.hand === 'city') area(t.rings, 'rgba(26,115,232,0.07)');
    for (const g of t.rings) kit.line(g, true, BLUE, 1.5, [6, 4]);
    for (const g of t.clear) { area([g], 'rgba(70,74,82,0.28)'); kit.line(g, true, '#ffffff', 1, [3, 3]); }
    if (t.clear.length) { const b = ringsBox([t.clear[0]]), m = toScreen(view, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2); if ((b[2] - b[0]) / mpp > 70) kit.label('kept clear', m[0] - 32, m[1], true); }
    // (D8048) What is kept, or the user's own: no build touches it.
    const calm = [...(t.quarters ?? []).filter((q) => q.part === undefined).map((q) => ({ rings: q.rings, said: q.keep === 'yours' ? 'yours' : 'kept' })), ...t.parts.filter((p) => p.keep === 'yours').map((p) => ({ rings: parted.parts.get(p.id)?.rings ?? [], said: 'yours' }))];
    for (const { rings, said } of calm) {
      for (const g of rings) kit.line(g, true, 'rgba(255,255,255,0.9)', 1.2, [3, 3]);
      const b = ringsBox(rings), m = toScreen(view, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
      if (rings.length && (b[2] - b[0]) / mpp > 60) kit.label(said, m[0] - 16, m[1], true);
    }
    // Each part's name on it (small parts: when there is room), the one in hand always.
    // (D8087) The larger parts first; a name that would lie over another waits until there is room.
    const named: Array<[number, number, number]> = [], first = (p: TownPart) => (p.id === hand ? Infinity : parted.parts.get(p.id)?.area ?? 0);
    for (const p of [...partsShown(t)].sort((a, b) => first(b) - first(a))) {
      const at = parted.parts.get(p.id);
      if (!at || (Math.sqrt(at.area) / mpp < 46 && p.id !== hand)) continue;
      const m = toScreen(view, at.middle[0], at.middle[1]), text = `${partName(t, p.id)}${p.keep ? ', kept' : ''}`;
      ctx.font = uiFont(12, 600);
      const half = ctx.measureText(text).width / 2 + 6;
      if (named.some(([x, y, w]) => Math.abs(x - m[0]) < w + half && Math.abs(y - m[1]) < 21)) continue;
      named.push([m[0], m[1], half]);
      kit.label(text, m[0] - half, m[1], p.id !== hand);
    }
    const c = stroke?.hand === 'centre' ? stroke.pts[stroke.pts.length - 1] : t.centre;
    if (c) { const m = toScreen(view, c[0], c[1]); for (const [colour, width] of [['rgba(255,255,255,0.95)', 5], [BLUE, 2]] as const) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(m[0], m[1], 8, 0, Math.PI * 2); ctx.moveTo(m[0] - 13, m[1]); ctx.lineTo(m[0] + 13, m[1]); ctx.moveTo(m[0], m[1] - 13); ctx.lineTo(m[0], m[1] + 13); ctx.stroke(); } }
  }
  if (waiting) { area(waiting, 'rgba(26,115,232,0.25)'); for (const g of waiting) kit.line(g, true, BLUE, 1.5); }
  // The brush: what it has covered, and its size at the pointer.
  if (stroke && stroke.hand !== 'centre' && stroke.hand !== 'quarter') {
    ctx.beginPath(); path(stroke.pts.flatMap((p) => [p[0], p[1]])); if (stroke.pts.length === 1) path([stroke.pts[0][0] + 0.01 * mpp, stroke.pts[0][1]]);
    ctx.strokeStyle = stroke.away ? 'rgba(200,60,50,0.32)' : 'rgba(26,115,232,0.3)'; ctx.lineWidth = (2 * stroke.r) / mpp; ctx.stroke();
  }
  drawTemplate(ctx, view, cursor, kit);
  if (cursor && !waiting && !o.pen && !templateNow() && o.hand !== 'centre' && o.hand !== 'quarter') {
    const m = toScreen(view, cursor[0], cursor[1]), r = stroke ? stroke.r / mpp : o.size[o.hand], away = stroke ? stroke.away : o.away;
    for (const [colour, width] of [['rgba(255,255,255,0.9)', 3], [away ? '#c83c32' : BLUE, 1.4]] as const) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(m[0], m[1], r, 0, Math.PI * 2); ctx.stroke(); }
  }
  if (building) kit.label('Building…', view.width / 2 - 34, 18);
}
