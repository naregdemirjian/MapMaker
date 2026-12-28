// "From a template" in the Town tool (D8087): the hand that says where a whole city goes and how wide it is (a click:
// as wide as such cities are; a drag from its middle: as wide as you drag), the plan proposed there, another one in its
// place, and what takes it away. What is proposed is `src/domain/flat-town-template.ts`'s; it is a city's plan like any
// other from then on, and nothing here builds.
import { store } from './store.ts';
import type { View } from '../render-engine/camera.ts';
import { flatFitZoom, flatOf, formatLength, frameOf, lonLatOfPlan, radiusOf, type FlatSettings, type FlatUnit } from '../domain/flat.ts';
import { inRings, REST, ringsBox, type Rings } from '../domain/flat-town-parts.ts';
import { takeOutTown, townsOf, type Town } from '../domain/flat-town-plan.ts';
import { proposeBy, saveTemplate, templateIn } from '../domain/flat-town-own.ts';
import { proposeTown, templateLand, TEMPLATES, usualAcross, type TownTemplate } from '../domain/flat-town-template.ts';
import { metresPerPx, redrawFlat, tell, toScreen } from './flat-tool.ts';
import { NEW_TOWN, partNow, setTownTool, townNow } from './flat-town-tool.ts';

type Pt = readonly [number, number];
/** What a proposal was asked by. */
export interface Asked { template: string; at: Pt; across: number; roll: number }

const flat = (): FlatSettings | null => (store.world ? flatOf(store.world.get('map_space', store.spaceId)) : null);
/** Whether a map has room for a template at all. */
export const fits = (t: TownTemplate, f: FlatSettings): boolean => usualAcross(t, frameOf(f)) !== null;
/** The template in hand: the next city is put on the map by it (null: by the brush or the pen, or a city is in hand). */
export function templateNow(): TownTemplate | null {
  const o = store.flatTool.town, f = flat();
  if (!o.from || o.hand !== 'city' || !f || townNow()) return null;
  const t = templateIn(store.world, o.from);
  return t && fits(t, f) ? t : TEMPLATES.find((x) => fits(x, f)) ?? t;
}
/** How wide a city is a click puts there: as the number in the panel says, else as such cities are. */
export function clickAcross(t: TownTemplate, f: FlatSettings): number { const o = store.flatTool.town; return o.across ? within(t, o.across) : usualAcross(t, frameOf(f)) ?? t.least; }
export const within = (t: TownTemplate, across: number): number => Math.max(t.least, Math.min(t.most, across));
/** What so great a width is said in: kilometres, or miles, or the map's own. */
export const wideUnit = (u: FlatUnit): { short: string; metres: number } => (u.id === 'm' ? { short: 'km', metres: 1000 } : u.id === 'ft' || u.id === 'mi' ? { short: 'mi', metres: 1609.344 } : { short: u.short, metres: u.metres });

// ------------------------------------------------------------------------------------------------ the proposal

/** Each proposal as it was put there, by its plan: so an Undo finds the one before again, and one the user changed is a proposal no more. */
const asked = new Map<string, Asked>(), of = new WeakMap<Town, Asked | null>();
let rolls = 0, busy = false;
/** The land is being read and a plan laid out. */
export const proposing = (): boolean => busy;
/** What a city was proposed by, while it is as it was proposed. */
export function proposalOf(t: Town | null): Asked | null {
  if (!t || t.laid) return null;
  let a = of.get(t);
  if (a === undefined) of.set(t, (a = asked.get(JSON.stringify(t)) ?? null));
  return a;
}
async function put(a: Asked, instead = ''): Promise<void> {
  const w = store.world, space = store.spaceId, t = templateIn(w, a.template);
  if (!w || !t || busy) return;
  busy = true;
  store.notify(); redrawFlat();
  await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
  try {
    if (store.world !== w || store.spaceId !== space) return;
    const land = templateLand(w, space, instead), p = land && proposeBy(land, t, a.at, a.across, a.roll);
    if (!p) return;
    if ('no' in p) { tell(p.no); return; }
    const id = store.execute((x) => proposeTown(x, space, p, instead));
    if (!id) return;
    const o = store.flatTool.town;
    setTownTool({ id, part: REST, quarter: '', hand: 'city', page: o.page === 'all' ? '' : o.page });
    const now = townNow();
    if (now) { if (asked.size > 60) asked.delete(asked.keys().next().value!); asked.set(JSON.stringify(now), a); of.set(now, a); }
    show(p.rings);
    const room = p.across < 0.85 * a.across ? `There is room for ${formatLength(p.across, flat()!.unit)} of it here.` : '', said = [p.said, room].filter(Boolean).join(' ');
    if (said) tell(said);
  } catch (e) { tell(e instanceof Error ? e.message : String(e)); } finally { busy = false; store.notify(); redrawFlat(); }
}
/** Another roll at the same place: it takes the place of the one in hand (one step: Undo brings that one back). */
export function anotherProposal(): void { const t = townNow(), a = proposalOf(t); if (t && a) void put({ ...a, roll: ++rolls }, t.id); }
/** The same roll, so wide. */
export function proposeAsWide(across: number): void { const t = townNow(), a = proposalOf(t); if (t && a) void put({ ...a, across }, t.id); }
/** The proposal in hand is taken away (a step like any other); the template stays in hand. */
export function dropProposal(): void {
  const t = townNow(), space = store.spaceId;
  if (!t || !proposalOf(t) || busy) return;
  store.execute((w) => takeOutTown(w, space, t.id, true));
  setTownTool({ id: townsOf(store.world!, space).length ? NEW_TOWN : '', part: REST, hand: 'city' });
}

/** The city in hand kept as a template of the user's own: from then on in the list, the next one put on a map by it. */
export async function keepAsTemplate(t: Town): Promise<void> {
  const w = store.world, space = store.spaceId, name = await store.askText('Save this city as a template', 'Its name in the list (kept in this project)', t.name, 'Save');
  if (!name?.trim() || store.world !== w || store.spaceId !== space) return;
  try {
    const id = store.execute((x) => saveTemplate(x, space, t.id, name));
    if (!id) return;
    setTownTool({ from: id, pen: false, across: 0 });
    tell(`${name.trim()} is in the list now, under From a template (More, Begin another city).`);
  } catch (e) { tell(e instanceof Error ? e.message : String(e)); }
}

/** The view last drawn. */
let seen: View | null = null;
/** The whole of it is brought into view where some of it is not. */
function show(rings: Rings): void {
  const f = flat(), sp = store.world?.get('map_space', store.spaceId);
  if (!f || !sp || !seen) return;
  const b = ringsBox(rings), at = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, y]) => toScreen(seen!, x, y)), [w, h] = [seen.width, seen.height];
  if (at.every((p) => p[0] > 0 && p[0] < w && p[1] > 0 && p[1] < h)) return;
  const R = radiusOf(sp), [lon, lat] = lonLatOfPlan((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, R);
  store.setCamera({ ...store.camera, lon, lat, zoom: Math.min(store.camera.zoom, flatFitZoom(f, w, h, b, R) - 0.15) });
}

// ------------------------------------------------------------------------------------------------ the hand

let drag: { from: Pt; to: Pt; moved: number } | null = null;
const dragged = (t: TownTemplate) => within(t, 2 * Math.hypot(drag!.to[0] - drag!.from[0], drag!.to[1] - drag!.from[1]));
/** The pointer goes down on the map; false: it is not this hand's. */
export function templateDown(q: Pt): boolean {
  if (busy) return true;
  if (!templateNow()) return false;
  drag = { from: [q[0], q[1]], to: [q[0], q[1]], moved: 0 };
  redrawFlat();
  return true;
}
export function templateMove(q: Pt, mpp: number): boolean {
  if (!drag) return busy;
  drag.to = [q[0], q[1]];
  drag.moved = Math.max(drag.moved, Math.hypot(q[0] - drag.from[0], q[1] - drag.from[1]) / mpp);
  redrawFlat();
  return true;
}
export function templateUp(): boolean {
  const d = drag, t = templateNow(), f = flat(), w = store.world;
  if (!d) return busy;
  const across = t && f ? (d.moved < 4 ? clickAcross(t, f) : dragged(t)) : 0;
  drag = null;
  redrawFlat();
  if (!t || !f || !w) return true;
  // (On another city of the map a click takes that one in hand, as the brush does.)
  const there = townsOf(w, store.spaceId).find((x) => inRings(x.rings, d.from[0], d.from[1]));
  if (there && d.moved < 4) { setTownTool({ id: there.id, part: REST }); return true; }
  if (there) { tell(`${there.name} is there already: begin beside it.`); return true; }
  if (!fits(t, f)) { tell(`${t.name}: ${tooSmall(t, f)}.`); return true; }
  void put({ template: t.id, at: d.from, across, roll: ++rolls });
  return true;
}
/** Why a template cannot be put on so small a map. */
export const tooSmall = (t: TownTemplate, f: FlatSettings): string => `needs a map ${formatLength(Math.ceil(t.least / 0.95 / 100) * 100, f.unit)} wide`;
/** Esc: a drag is given up; a proposal as it was put there is taken away. */
export function templateEscape(): boolean {
  if (drag) { drag = null; redrawFlat(); return true; }
  const o = store.flatTool.town, t = townNow();
  if (!t || o.page === 'all' || o.quarter || partNow(t) !== REST || !proposalOf(t)) return false;
  dropProposal();
  return true;
}

interface Kit { line: (g: number[], close: boolean, colour: string, width: number, dash?: number[]) => void; label: (text: string, x: number, y: number, faint?: boolean) => void }
/** How large the city will be, about the pointer or the place pressed. */
export function drawTemplate(ctx: CanvasRenderingContext2D, view: View, cursor: Pt | null, kit: Kit): void {
  seen = view;
  if (busy) { kit.label('Reading the land…', view.width / 2 - 52, 18); return; }
  const t = templateNow(), f = flat(), at = drag?.from ?? cursor;
  if (!t || !f || !at) return;
  const across = drag && drag.moved >= 4 ? dragged(t) : clickAcross(t, f), r = across / 2, g: number[] = [];
  for (let k = 0; k < 96; k++) g.push(at[0] + r * Math.cos((k * Math.PI) / 48), at[1] + r * Math.sin((k * Math.PI) / 48));
  if (drag) { ctx.beginPath(); for (let i = 0; i < g.length; i += 2) { const s = toScreen(view, g[i], g[i + 1]); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); } ctx.closePath(); ctx.fillStyle = 'rgba(26,115,232,0.1)'; ctx.fill(); }
  kit.line(g, true, '#1a73e8', 1.5, [6, 4]);
  const m = toScreen(view, at[0], at[1]), by = drag && drag.moved >= 4 ? toScreen(view, drag.to[0], drag.to[1]) : m;
  for (const [colour, width] of [['rgba(255,255,255,0.95)', 4], ['#1a73e8', 1.6]] as const) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(m[0] - 6, m[1]); ctx.lineTo(m[0] + 6, m[1]); ctx.moveTo(m[0], m[1] - 6); ctx.lineTo(m[0], m[1] + 6); ctx.stroke(); }
  if (r / metresPerPx(view) > 10) kit.label(`${formatLength(across, f.unit)} across`, by[0] + 12, by[1] - 14);
}
