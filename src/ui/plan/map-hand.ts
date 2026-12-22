// The hand on the map in Plan (D662, D668): a click writes there, a drag draws. A line from edge to edge of a country is a
// border, a closed one a country, any other an arrow: judged while it is drawn, and said on the bottom line. A click on a
// border takes it away, a click on a name changes it, a name dragged onto a country takes that country. All of it goes into
// the note in hand, one step each; the project is never touched. (D671) It is the same hand on every kind of map, and on
// the picture of a shot (picture.ts): where there are no countries to cut, it writes and draws arrows. (D672) On a star map
// it is powers that a border parts, by their stars.
import { useSyncExternalStore } from 'react';
import { PALETTE } from '../../domain/commands.ts';
import { landAround, landCutOff } from '../../domain/plan-land.ts';
import { FREE, LEAST_PIECE, arrowOf, bowOf, judgeLine, nearLine, softened, type DrawnLine, type Pt, type Run } from '../../domain/plan-line.ts';
import type { PlanBorder } from '../../domain/plan-map.ts';
import type { Done } from '../../domain/plan-stars.ts';
import { mapTouched, noteOf, planId, type PlanLand, type PlanMap, type Spot } from '../../domain/plan.ts';
import { lonLatToVec, type Vec3 } from '../../geo-kernel/vec.ts';
import { lonLatToScreen, radiansPerPixel, screenToLonLat, type View } from '../../render-engine/camera.ts';
import { starPoint } from '../../render-engine/stars.ts';
import { orientInteriorLeft, signedArea, simplify, splitLoops } from '../../render-engine/stroke.ts';
import { lonLatToPlane } from '../../world-model/star-map.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { store, type MenuItem } from '../store.ts';
import { groundReady, groundSoon, isHere, lookAt, mapHere, plainMap, sheetsOf, type Frame, type LandLook, type Look, type StarLook } from './ground.ts';
import { goesIn, mapIntoProject } from './into.ts';
import { nameOn, nameUnder, type NameOn } from './names.ts';
import { between, kept, type Picture } from './picture.ts';
import { beforeNotes, changePlan, freshNote, placeNow, planBack, planNow, planSays } from './plan.ts';
import { writeOn } from './turn.ts';

/** What the hand can do on the map in view: everything (it has countries, or powers: a star map); words and arrows (it has neither); nothing (it is only looked at). */
export type Can = 'countries' | 'powers' | 'words' | null;
/** A box open for writing: words at a place, or a country's name. `at`: where it stands (a name: where no better place is found). */
export interface Box { key: number; kind: 'word' | 'name'; id: string | null; at: Spot; was: string; text: string }
/** A name on its way to another country. */
export type Carried = NameOn & { id: string };
interface Hand { can: Can; moves?: Frame['moves']; box: Box | null; carried: Carried | null }

let hand: Hand = { can: null, box: null, carried: null };
const listeners = new Set<() => void>();
const put = (h: Partial<Hand>): void => { hand = { ...hand, ...h }; for (const f of listeners) f(); };
export function useHand<T>(part: (h: Hand) => T): T {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => part(hand));
}

// ---------------------------------------------------------------------------------------------------------------------
// The picture it is on.

/** What draws the hand's own things over the map (PlanOnMap): drawn again soon; drawn again at once, the map having been; the words of the note at a place. */
export interface Over { soon: () => void; now: () => void; wordAt: (p: Pt) => string | null }
let frame: Frame | null = null, whose: unknown = null, over: Over | null = null, movedAt = 0;
export function setOver(o: Over | null): void { over = o; }
/** A map has been drawn (null: there is none the hand could be on). `who`: which one says so (one that goes after another came says nothing of that). */
export function planFrame(f: Frame | null, who: unknown): void {
  if (!f && (!frame || whose !== who)) return;
  if (f && f.pic.key !== frame?.pic.key) movedAt = performance.now();
  frame = f; whose = who;
  const can: Can = !f ? null : !f.opts || !plainMap()?.layer ? 'words' : f.view?.camera.projection === 'starPlane' ? 'powers' : 'countries';
  if (can !== hand.can || f?.moves !== hand.moves) put({ can, moves: f?.moves });
  if (!f) { act = null; lit = null; wants = ''; }
  over?.now();
}
export const frameNow = (): Frame | null => frame;
const mapNow = (): PlanMap | null => mapHere(planNow()) ?? plainMap();
/** The picture as the hand finds it (null: a map without countries). */
function lookNow(): Look | null { const m = frame?.opts && mapNow(); return m && m.layer ? lookAt(frame!, m) : null; }
const toPlace = (p: Pt, by?: Spot): Spot | null => frame?.pic.at(p[0], p[1], by) ?? null;

// ---------------------------------------------------------------------------------------------------------------------
// What is under it.

/** What holds land, or space, on this kind of map. */
const what = (stars = hand.can === 'powers'): string => (stars ? 'power' : 'country');
const called = (look: Look, id: string): string => look.plan.name(id) || `the new ${what()}`;
const nameAt = (look: Look, p: Pt): string | null => nameUnder(look.view, p, look.plan.holders());
/** A border under the hand, where it is seen (over the sea it is not). */
function borderAt(look: Look, p: Pt): { a: string; b: string | null } | null {
  if (look.shown) return starBorderAt(look, p);
  const ll = toPlace(p), got = ll && look.plan.borderAt(lonLatToVec(ll[0], ll[1]), 5 * radiansPerPixel(look.view));
  if (!got) return null;
  let a = false, b = false;
  for (const r of [2, 5, 7]) for (let k = 0; k < 12; k++) { const o = look.at(p[0] + r * Math.cos((k * Math.PI) / 6), p[1] + r * Math.sin((k * Math.PI) / 6)); if (o === got.a) a = true; else if (o === (got.b ?? FREE)) b = true; }
  return a && b ? got : null;
}
/** ... of a star map: between two powers, or between one the plan made and no one's space. */
function starBorderAt(look: StarLook, p: Pt): { a: string; b: string | null } | null {
  const near = new Map<string, number>();
  for (const r of [2, 5, 7]) for (let k = 0; k < 12; k++) { const o = look.at(p[0] + r * Math.cos((k * Math.PI) / 6), p[1] + r * Math.sin((k * Math.PI) / 6)); near.set(o, (near.get(o) ?? 0) + 1); }
  const [a, b] = [...near.keys()].filter(Boolean).sort((x, y) => near.get(y)! - near.get(x)!);
  if (b) return { a, b };
  return a && near.has('') && look.plan.map.lands.some((l) => l.made && l.id === a) ? { a, b: null } : null;
}
/** An arrow's bow on the screen (null: part of it is out of sight, on the far side of the planet). */
export function bowOn(pic: Picture, a: { from: Spot; bend: Spot; to: Spot }): Pt[] | null {
  const [f, b, t] = [a.from, a.bend, a.to].map((q) => pic.on(q));
  return f && b && t ? bowOf(f, b, t) : null;
}
function arrowAt(p: Pt): string | null {
  const v = frame?.pic, m = mapNow();
  if (!v || !m) return null;
  return [...m.arrows].reverse().find((a) => { const bow = bowOn(v, a); return !!bow && nearLine(bow, p[0], p[1]) <= 6; })?.id ?? null;
}

// ---------------------------------------------------------------------------------------------------------------------
// What it does to the note.

/** The map of the note in hand changed (of the next note, where that one's map is of another place or date), as one step. */
function changeMap(kind: string, change: (m: PlanMap) => PlanMap): void {
  const plain = plainMap(), at = planNow().at, was = noteOf(planNow().book, at)?.map;
  if (!plain) return;
  changePlan(was && !isHere(was) ? freshNote() : at, kind, ({ map, ...n }) => {
    const next = change(map ?? plain);
    return { ...n, place: placeNow() ?? n.place, ...(mapTouched(next) ? { map: next } : {}) };
  });
}
const withLands = (kind: string, lands: PlanLand[]): void => changeMap(kind, (m) => ({ ...m, lands }));
/** A country of the plan's own, or one of the project's as the plan has it. */
const land = (kind: string, id: string, now: Partial<PlanLand>): void =>
  changeMap(kind, (m) => ({ ...m, lands: m.lands.some((l) => l.id === id) ? m.lands.map((l) => (l.id === id ? { ...l, ...now } : l)) : [...m.lands, { id, ...now }] }));

/** A line of the picture on a star map's plane, in light-years (null: part of it is above the horizon). */
function onPlane(line: Pt[]): Pt[] | null {
  const out: Pt[] = [];
  for (const q of line) { const ll = toPlace(q); if (!ll) return null; out.push(lonLatToPlane(ll[0], ll[1])); }
  return out;
}
/** The stars within a closed line, where they stand on the picture. */
const starsWithin = (look: StarLook, ring: Pt[]): string[] => look.plan.among(look.shown, (s) => {
  const p = starPoint(look.view, s);
  let odd = false;
  if (p) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, ay] = ring[i], [bx, by] = ring[j]; if (ay > p[1] !== by > p[1] && p[0] < ((bx - ax) * (p[1] - ay)) / (by - ay) + ax) odd = !odd; }
  return odd;
});
/** Is there land within a closed line? (Looked for at some places, on the picture alone.) */
function landWithin(look: LandLook, ring: Pt[]): boolean {
  let found = 0;
  const y0 = Math.min(...ring.map((q) => q[1])), y1 = Math.max(...ring.map((q) => q[1]));
  for (let y = y0 + 3; y < y1; y += 6) {
    const xs: number[] = [];
    ring.forEach(([ax, ay], i) => { const [bx, by] = ring[(i + 1) % ring.length]; if (ay > y !== by > y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax)); });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = xs[i] + 3; x < xs[i + 1]; x += 6) if (look.land(x, y) && (found += 36) >= LEAST_PIECE) return true;
  }
  return false;
}
/** What the line drawn is, on this picture. */
function judged(line: Pt[], sure = false): DrawnLine {
  const look = lookNow(), far = frame ? Math.max(frame.pic.width, frame.pic.height) : 0;
  const k = judgeLine(line, look?.at ?? (() => ''), { sure, far });
  if (k.kind === 'ring') return look && (look.shown ? starsWithin(look, k.line).length : landWithin(look, k.line)) ? k : { kind: 'arrow', line };
  // (On a star map a border parts stars: a line past all of them is an arrow.)
  if (k.kind === 'border' && look?.shown) { const l = onPlane(k.line); if (!l || !look.plan.parts(l, k.lands)) return { kind: 'arrow', line }; }
  return k;
}
/** A border or a closed line cut into the plan's map: its countries then, and the new ones among them (null: it parts nothing). */
function cutIn(k: DrawnLine): Done | null {
  const look = lookNow();
  if (!look || (k.kind !== 'border' && k.kind !== 'ring')) return null;
  if (look.shown) {
    if (k.kind === 'ring') return look.plan.ring(starsWithin(look, k.line));
    const l = onPlane(k.line);
    return l && look.plan.cut(l, k.lands);
  }
  const px = radiansPerPixel(look.view), snap = Math.max(5e-9, 2 * px);
  const places = (l: Pt[]): Vec3[] | null => { const out: Vec3[] = []; for (const q of l) { const ll = toPlace(q); if (!ll) return null; out.push(lonLatToVec(ll[0], ll[1])); } return out; };
  if (k.kind === 'ring') {
    const loops = splitLoops(simplify([...k.line, k.line[0]], 0.25).slice(0, -1)).map((l) => places(orientInteriorLeft(l)));
    return loops.length && loops.every((l) => l) ? look.plan.ring(loops as Vec3[][], snap) : null;
  }
  // (Through a country it parts that; what it crosses of no one's land on the way there stays as it is.)
  const line = places(simplify(k.line, 0.25)), lands = k.lands.filter((l) => l !== FREE);
  const got = line && lands.length ? look.plan.cut(line, lands, { snap, least: LEAST_PIECE * px * px, onLand: look.onLand }) : null;
  if (got) return got;
  for (const land of lands.length ? lands : [FREE]) { const part = cutOff(look, land === FREE ? null : land, k.line, k.runs.filter((r) => r.land === land), snap); if (part) return part; }
  return null;
}
/** What a line cuts off of the land of no one, or of a country that holds the sea too: found on the picture. */
function cutOff(look: LandLook, who: string | null, line: Pt[], runs: Run[], snap: number): Done | null {
  const { from, to } = runs[0], q = line[(from + to) >> 1], mid = toPlace([Math.round(q[0]), Math.round(q[1])]), sheets = mid && sheetsOf(look, who, mid), on = sheets && onFirst(look, sheets.view(0), line);
  return on && carved(look, who, sheets!, landCutOff(sheets!.at, on, runs, LEAST_PIECE), snap);
}
/** Some places of the picture on the first sheet: the picture itself but on a globe. */
function onFirst(look: Look, first: View, line: Pt[]): Pt[] | null {
  if (first === look.view) return line;
  const out: Pt[] = [];
  for (const q of line) { const ll = toPlace(q), p = ll && lonLatToScreen(first, ll[0], ll[1]); if (!p) return null; out.push(p); }
  return out;
}
function carved(look: LandLook, who: string | null, sheets: NonNullable<ReturnType<typeof sheetsOf>>, found: Pt[][][] | null, snap: number): Done | null {
  if (!found) return null;
  const parts = found.map((rings, n) => {
    const v = sheets.view(n), place = (q: Pt): Vec3 | null => { const ll = screenToLonLat(v, q[0], q[1]); return ll && lonLatToVec(ll[0], ll[1]); };
    return rings.flatMap((r) => loopsOf(r)).map((r) => r.map(place).filter((q): q is Vec3 => !!q)).filter((r) => r.length > 2);
  });
  return look.plan.carve(who, parts, snap);
}
/** An outline without the loops it makes where it crosses itself: only what goes round the way all of it does. */
function loopsOf(r: Pt[]): Pt[][] {
  const way = Math.sign(signedArea(r));
  return splitLoops(r, 1).filter((l) => Math.sign(signedArea(l)) === way);
}
/** The land of no one round a place: a new country, all of it. */
function claim(p: Pt): string | null {
  const look = lookNow(), at = toPlace([Math.round(p[0]), Math.round(p[1])]);
  if (!look || look.shown) return null;
  const sheets = at && sheetsOf(look, null, at), on = sheets && onFirst(look, sheets.view(0), [p]);
  const got = on && carved(look, null, sheets!, landAround(sheets!.at, on[0]), Math.max(5e-9, 2 * radiansPerPixel(look.view)));
  if (got) withLands('border', got.lands);
  return got ? got.made[0] : null;
}
/** The line drawn last, as it was drawn, and the step it was: for "Make it an arrow". */
let drawn: { step: unknown; line: Pt[]; view: string } | null = null;
function draw(k: DrawnLine, line: Pt[], arrow?: string): boolean {
  const got = cutIn(k);
  if (!got) return false;
  changeMap('border', (m) => ({ ...m, lands: got.lands, ...(arrow ? { arrows: m.arrows.filter((a) => a.id !== arrow) } : {}) }));
  drawn = { step: planNow().line, line, view: frame!.pic.key };
  nameIt(got.made[0], toPlace(k.kind === 'none' ? line[0] : k.line[k.line.length >> 1]) ?? [0, 0]);
  return true;
}
function drawArrow(line: Pt[]): void {
  const { from, bend, to } = arrowOf(line), f = toPlace(from), t = f && (toPlace(to) ?? toPlace(to, f)), b = f && t && toPlace(bend, between(f, t));
  if (!f || !b || !t) return;
  // (The line itself, too, on the maps where it may be made a border by hand.)
  const raw = f.length === 2 && !plainMap()?.shot ? simplify(line, 0.5).map((q) => toPlace(q)).filter((q): q is Spot => !!q).flatMap(kept) : [];
  changeMap('arrow', (m) => ({ ...m, arrows: [...m.arrows, { id: planId('a'), from: kept(f), bend: kept(b), to: kept(t), raw }] }));
}
/** An arrow made a border by hand: its ends go straight on to the edge, however far. */
function toBorder(id: string): void {
  const a = mapNow()?.arrows.find((x) => x.id === id), v = frame?.pic;
  const line = a && v ? Array.from({ length: a.raw.length >> 1 }, (_, i) => v.on([a.raw[2 * i], a.raw[2 * i + 1]])).filter((q): q is Pt => !!q) : [];
  if (line.length < 2 || !draw(judged(line, true), line, id)) planSays(hand.can === 'powers' ? 'It parts the stars of no power' : 'It crosses no country from edge to edge');
}
/** The last border made an arrow by hand. */
function toArrow(line: Pt[]): void { planBack(); drawArrow(line); writeOn(); }
function join(look: Look, b: { a: string; b: string | null }): void { const lands = look.shown ? look.plan.join(b.a, b.b) : look.plan.join(b.a, b.b, look.onLand); if (lands) withLands('join', lands); writeOn(); }
function take(look: Look, taker: string, taken: string): void { const lands = look.plan.take(taker, taken); if (lands) withLands('take', lands); writeOn(); }

// ---------------------------------------------------------------------------------------------------------------------
// Writing on it.

let boxes = 0;
/** Is the box open as it was opened, nothing written in it? (Ctrl+Z is then for what was done before it.) */
export const boxUntouched = (): boolean => !!hand.box && hand.box.text === hand.box.was;
beforeNotes(() => shut());
function openBox(kind: Box['kind'], id: string | null, at: Spot, was: string): void {
  shut();
  put({ box: { key: ++boxes, kind, id, at, was, text: was } });
  planSays(kind === 'word' ? 'Write · Enter: done' : 'Its name · Enter: done');
}
const writeAt = (at: Spot): void => openBox('word', null, at, '');
function writeAgain(id: string): void { const w = mapNow()?.words.find((x) => x.id === id); if (w) openBox('word', id, w.at, w.text); }
function nameIt(id: string, at: Spot): void { const look = lookNow(); openBox('name', id, (look?.shown && look.plan.anchor(id)) || at, look?.plan.name(id) ?? ''); }
/** (The box's own: what is written in it now.) */
export function written(text: string): void { if (hand.box) hand.box.text = text; }
/** The open box closed: what was written is kept, or it is as it was before. Words with nothing in them are gone. */
export function shut(keep = true): void {
  const b = hand.box;
  if (!b) return;
  put({ box: null });
  planSays(null);
  const text = (keep ? b.text : b.was).replace(/\s+$/, '').replace(/^\s*\n/, '');
  if (text === b.was) return;
  if (b.kind === 'name') land('name', b.id!, { name: text.trim() });
  else if (b.id === null) changeMap('word', (m) => ({ ...m, words: [...m.words, { id: planId('w'), at: kept(b.at), text }] }));
  else changeMap('word', (m) => ({ ...m, words: text ? m.words.map((w) => (w.id === b.id ? { ...w, text } : w)) : m.words.filter((w) => w.id !== b.id) }));
}

// ---------------------------------------------------------------------------------------------------------------------
// The mouse.

interface Act {
  from: Pt; now: Pt; far: boolean;
  /** A box was open as it was pressed: the click only closes that. */
  shuts: boolean;
  line: Pt[]; is: DrawnLine;
  word: string | null; name: string | null;
  /** The country a carried name is over. */
  onto: string | null;
}
let act: Act | null = null;
/** What the hand would act on, lit up: a border, a country, an arrow. */
export type Lit = { kind: 'border'; key: string; lines: PlanBorder[] } | { kind: 'country'; key: string; id: string } | { kind: 'arrow'; key: string; id: string };
let lit: Lit | null = null, wants = '';
function light(l: Lit | null): void { if (l?.key === lit?.key) return; lit = l; over?.soon(); }
/** What is being drawn and lit now, for the picture over the map. */
export const inkNow = (): { line: DrawnLine | null; lit: Lit | null; look: Look | null } => ({ line: act?.far && !act.word && !act.name ? act.is : null, lit, look: lit ? lookNow() : null });
export const drawing = (): boolean => !!act?.far;
/** The look of the pointer over the map. */
export const cursorNow = (): string => (act?.far && act.name ? 'grabbing' : wants || 'crosshair');
/** Where words are now: the ones being dragged under the hand. */
export function wordAt(id: string, at: Spot): Pt | null {
  const p = frame && frame.pic.on(at);
  return p && act?.far && act.word === id ? [p[0] + act.now[0] - act.from[0], p[1] + act.now[1] - act.from[1]] : p;
}
export const carriedAt = (): Pt | null => act?.now ?? null;

const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Does this press ask for the menu (if the mouse does not move)? The right button; on a Mac the left one with Ctrl, too. */
export const asksMenu = (e: { button: number; ctrlKey: boolean }): boolean => e.button === 2 || (e.button === 0 && e.ctrlKey && /mac/i.test(navigator.platform));
/** Pressed (the left button) on the map. */
export function handDown(p: Pt): void {
  const shuts = !!hand.box, word = over?.wordAt(p) ?? null;
  shut();
  // (Beside the picture, or in the sky round the globe: there is no place to write on.)
  if (!word && hand.can === 'words' && !toPlace(p)) return;
  const look = word ? null : lookNow();
  act = { from: p, now: p, far: false, shuts, line: [p], is: { kind: 'none' }, word, name: look && nameAt(look, p), onto: null };
}
export function handMove(p: Pt): void {
  if (!act) { hover(p); return; }
  if (!act.far && dist(p, act.from) < 5) return;
  const first = !act.far;
  act.far = true; act.now = p;
  if (first) light(null);
  if (act.word) { over?.soon(); return; }
  if (act.name) { carry(act.name, p, first); return; }
  if (dist(p, act.line[act.line.length - 1]) <= 2.5) return;
  act.line.push(p);
  act.is = judged(act.line);
  const k = act.is.kind;
  planSays(k === 'ring' ? `Let go: a ${what()} here` : k === 'border' ? 'Let go: a border here' : hand.can === 'words' ? 'Let go: an arrow' : hand.can === 'powers' ? 'An arrow · Between the stars of a power, from edge to edge: a border' : 'An arrow · From edge to edge of a country: a border');
  over?.soon();
}
function carry(id: string, p: Pt, first: boolean): void {
  const look = lookNow();
  if (!look) return;
  if (first) { const n = nameOn(look.view, id); if (n) put({ carried: { ...n, id } }); }
  const o = look.at(p[0], p[1]), onto = o && o !== FREE && o !== id ? o : null;
  act!.onto = onto;
  light(onto ? { kind: 'country', key: `c|${onto}`, id: onto } : null);
  planSays(onto ? `Let go: ${called(look, id)} takes ${called(look, onto)}` : `Onto another ${what()}: it takes it`);
  over?.soon();
}
export function handUp(p: Pt): void {
  const a = act;
  if (!a) return;
  act = null;
  if (hand.carried) put({ carried: null });
  light(null); planSays(null);
  const at = toPlace(p), look = a.word ? null : lookNow();
  if (a.word) {
    if (!a.far) writeAgain(a.word);
    else {
      const w = mapNow()?.words.find((x) => x.id === a.word), q = w && frame?.pic.on(w.at), to = q && toPlace([q[0] + p[0] - a.from[0], q[1] + p[1] - a.from[1]]);
      if (to) changeMap('word', (m) => ({ ...m, words: m.words.map((x) => (x.id === a.word ? { ...x, at: kept(to) } : x)) }));
      writeOn();
    }
  } else if (a.name) {
    if (!a.far) nameIt(a.name, at ?? [0, 0]); else if (a.onto && look) take(look, a.name, a.onto); else writeOn();
  } else if (!a.far) {
    const b = a.shuts || !look || arrowAt(p) ? null : borderAt(look, p);
    if (b) join(look!, b); else if (!a.shuts && at) writeAt(at); else writeOn();
  } else {
    const k = judged(a.line);
    if (k.kind !== 'none' && (k.kind === 'arrow' || !draw(k, a.line))) drawArrow(a.line);
    if (!hand.box) writeOn();
  }
  over?.soon();
}
/** Given up (Escape, or the mouse taken away by the system): nothing is drawn. */
export function handStops(): boolean {
  if (!act) return false;
  act = null;
  if (hand.carried) put({ carried: null });
  light(null); planSays(null); over?.soon();
  return true;
}
function hover(p: Pt): void {
  wants = '';
  if (hand.box || !frame) { light(null); return; }
  // (Not while the map is on the move, nor before its parcels are copied: the mouse is never to wait.)
  if (performance.now() - movedAt < 150) return;
  if (hand.can === 'countries' && !groundReady()) { groundSoon(); return; }
  if (over?.wordAt(p)) { wants = 'pointer'; light(null); planSays('Click: change the words · Drag: move them · Right click: more'); return; }
  if (!toPlace(p)) { wants = 'default'; light(null); planSays(null); return; }
  const look = lookNow(), name = look && nameAt(look, p), arrow = name ? null : arrowAt(p), border = name || arrow || !look ? null : borderAt(look, p);
  light(arrow ? { kind: 'arrow', key: `a|${arrow}`, id: arrow } : border && look ? litBorder(look, border) : null);
  if (name || arrow || border) wants = 'pointer';
  planSays(name ? `Click: change the name · Drag onto a ${what()}: ${called(look!, name)} takes it`
    : arrow ? 'Right click: more'
      : border ? (border.b === null ? `Click: ${called(look!, border.a)} is gone` : `Click: ${called(look!, border.a)} and ${called(look!, border.b)} become one`) : null);
}
function litBorder(look: Look, { a, b }: { a: string; b: string | null }): Lit {
  const key = `b|${a}|${b}|${look.view.key}`;
  return lit?.key === key ? lit : { kind: 'border', key, lines: look.plan.between(a, b) };
}
/** Off the map. */
export function handLeaves(): void { if (act || hand.box) return; wants = ''; light(null); planSays(null); }

// ---------------------------------------------------------------------------------------------------------------------
// A right click: everything else.

export function handMenu(e: { clientX: number; clientY: number; preventDefault: () => void }, p: Pt): void {
  e.preventDefault();
  handStops();
  const m = mapNow(), word = over?.wordAt(p) ?? null;
  if (!frame || !m) return;
  shut(); light(null); planSays(null);
  const done = (f: () => void) => () => { f(); if (!hand.box) writeOn(); };
  if (word) {
    openMenu(e, [
      { label: 'Change the words', run: () => writeAgain(word), testId: 'plan-word-change' },
      { label: 'Remove', run: done(() => changeMap('word', (x) => ({ ...x, words: x.words.filter((w) => w.id !== word) }))), testId: 'plan-word-remove' },
    ]);
    return;
  }
  const at = toPlace(p), look = lookNow(), arrow = arrowAt(p), border = arrow || !look ? null : borderAt(look, p), items: MenuItem[] = [];
  if (arrow) items.push(
    ...(look ? [{ label: 'Make it a border', run: () => toBorder(arrow), testId: 'plan-to-border' }] : []),
    { label: 'Remove the arrow', run: done(() => changeMap('arrow', (x) => ({ ...x, arrows: x.arrows.filter((a) => a.id !== arrow) }))), testId: 'plan-arrow-remove' }, 'divider');
  else if (border) {
    const last = drawn && drawn.step === planNow().line && drawn.view === frame.pic.key ? drawn.line : null;
    if (last) items.push({ label: 'Make it an arrow', run: () => toArrow(last), testId: 'plan-to-arrow' });
    items.push({ label: 'Remove this border', run: () => join(look!, border), testId: 'plan-border-remove' }, 'divider');
  }
  if (at) items.push({ label: 'Write here', run: () => writeAt(at), testId: 'plan-write' });
  const under = look ? nameAt(look, p) ?? look.at(p[0], p[1]) : '', id = under && under !== FREE ? under : null;
  if (id && look) items.push(
    { label: look.plan.name(id) ? 'Change the name' : 'Name it', run: () => nameIt(id, at ?? [0, 0]), testId: 'plan-name' },
    { colours: PALETTE, now: look.plan.world.get('entity', id)?.color, run: (c) => { land('colour', id, { colour: c }); writeOn(); }, testId: 'plan-colour' });
  else if (under === FREE && !look?.shown && look?.onLand) items.push({ label: 'Name it', run: () => { const made = claim(p); if (made) nameIt(made, at ?? [0, 0]); }, testId: 'plan-name' });
  const own = mapHere(planNow());
  if (own && goesIn()) items.push('divider', { label: 'Put into the project', run: () => mapIntoProject(), testId: 'plan-into' });
  if (look && !m.coasts) items.push('divider', { label: look.shown ? 'Stars only' : 'Coasts only', run: done(() => changeMap('coasts', (x) => ({ ...x, coasts: true, lands: [] }))), testId: 'plan-coasts' });
  if (own) items.push(...(look && !m.coasts ? [] : ['divider' as const]), { label: 'As in the project again', run: done(() => changeMap('again', (x) => ({ ...x, coasts: undefined, lands: [], words: [], arrows: [] }))), testId: 'plan-again' });
  while (items[0] === 'divider') items.shift();
  if (items.length) openMenu(e, items);
}

/** The line as it is seen while it is drawn (its trembling taken out). */
export const liveLine = (k: DrawnLine): Pt[] => (k.kind === 'none' ? [] : k.kind === 'arrow' ? softened(k.line, 3) : k.line);
