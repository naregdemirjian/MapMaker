// Looks with names of countries, cities, people, areas, lines and points on the Looks page (D7006): what is designed and
// in which part, the look worn there, whether a change goes to it alone or to the look and all that wear it, and what is
// done with looks: made, given, taken as they are again. A look itself is changed as a thing is: the fields of the panel
// show a thing that wears it whole on a copy of the world, a change is made there, and what it did is the look's change.
import { store, type AppStore } from './store.ts';
import type { World } from '../world-model/world.ts';
import type { CommandResult } from '../domain/commands.ts';
import { groupMembers } from '../domain/group-looks.ts';
import { PART_LOOKS, PARTS, bareParts, changedIn, isPartLook, lookedKind, partOf, partSeen, partsFor, readParts, standIn, wornIn, type LookedKind, type PartLook } from '../domain/part-looks.ts';
import { changeNamedLook, lookNamed, looksOf, makeLook, marksFor, wearLook, wearersOf, type NamedLook, type Wearer } from '../domain/looks-store.ts';
import type { LookChange } from './look-edit.ts';
import { kindsOf, type Many } from './look-carry.ts';
import { lookKindOf, partOpen, type LookKind } from './looks-parts.ts';

/** The things designed and the part of them that is open, in a look's words. `also`: the colour, where the open part sets it. */
export interface Designed { at: Wearer[]; kind: LookedKind; part: string; also?: 'colour' }

/** Which of a look's parts a part of the panel sets (null: none, as drawings, or a border with one neighbour). */
export function lookPartOf(kind: LookKind, part: string, border: string): { part: string; also?: 'colour' } | null {
  const c = (p: string) => ({ part: p, also: 'colour' as const });
  if (part === 'effects') return { part };
  switch (kind) {
    case 'country': case 'several': case 'group': return part === 'fill' ? c('fill') : part === 'border' ? (border === 'all' ? { part } : border === 'coast' ? { part: 'coast' } : null) : part === 'name' ? { part } : null;
    case 'layer': return part === 'border' || part === 'coast' ? { part } : null;
    case 'city': return part === 'dot' ? c('dot') : { part };
    case 'character': return part === 'marker' ? c('marker') : { part };
    case 'area': return part === 'line' || part === 'fill' ? c(part) : { part };
    case 'line': return part === 'line' ? c('line') : { part };
    case 'point': return part === 'symbol' ? c('symbol') : { part };
    case 'layer-area': return part === 'line' || part === 'fill' ? c(part) : part === 'name' ? { part } : null;
    case 'layer-line': return part === 'line' ? c('line') : part === 'name' ? { part } : null;
    case 'layer-point': return part === 'fill' ? { part: 'colour' } : part === 'name' ? { part } : null;
    case 'map': return part === 'name' || part === 'border' ? { part } : null;
    case 'cities': return { part };
    case 'people': return part === 'name' ? { part } : null;
    default: return null;
  }
}
/** What is designed, as what wears looks (null: nothing that does). */
export function designedOf(s: AppStore, kind: LookKind, ids: string[], part: string): Designed | null {
  const w = s.world, p = w && lookPartOf(kind, part, s.lookBorder), layer = s.layerId || undefined;
  if (!w || !p) return null;
  const id = ids[0] ?? '', on = kind === 'group' ? 'group' : kind.startsWith('layer') ? 'layer' : kind === 'cities' || kind === 'people' ? kind : kind === 'map' ? (part === 'name' ? 'names' : 'layer') : w.get('entity', id) ? 'entity' : 'feature';
  const at: Wearer[] = kind === 'map' || kind === 'cities' || kind === 'people' ? [on === 'layer' ? { on, id: s.layerId } : { on, id: '' }] : ids.map((x) => (on === 'entity' ? { on, id: x, layer } : { on, id: x }));
  const looked = at[0] && lookedKind(w, at[0]);
  // (A group of cities or of people has a colour only: no looks.)
  if (!looked || (kind === 'group' && groupMembers(w, id).length > 0 && groupMembers(w, id).every((m) => m.type_id === 'settlement' || m.type_id === 'character'))) return null;
  return partsFor(w, at[0]).includes(p.part) ? { at, kind: looked, ...p } : null;
}
/** What is designed on the page now, in the part that is open. */
export function designedNow(s: AppStore): Designed | null {
  const w = s.world, sel = s.selection;
  if (!w) return null;
  if (!sel) {
    if (s.pageNow() !== 'looks' || s.designAll?.startsWith('look:') || s.designAll === 'changes') return null;
    if (s.designAll === 'cities' || s.designAll === 'people') return designedOf(s, s.designAll, [], partOpen(s.designAll, s.lookPart));
    const part = s.designAll ? ({ labels: 'name', borders: 'border' } as Record<string, string>)[s.designAll] : partOpen('map', s.lookPart);
    return part ? designedOf(s, 'map', [], part) : null;
  }
  const many = chosen(s), kind = lookKindOf(w, sel, many?.ids.length);
  if (!kind || (many && new Set(kindsOf(w, many)).size > 1)) return null;
  return designedOf(s, kind, many?.ids ?? [(sel as { id: string }).id], partOpen(kind, s.lookPart));
}
/** (As look-edit.ts tells them, without its shot.) */
function chosen(s: AppStore): Many | null {
  const m = s.multi, sel = s.selection;
  if (!m || m.ids.length < 2 || (m.kind !== 'entity' && m.kind !== 'feature') || sel?.kind !== m.kind) return null;
  const ids = [sel.id, ...m.ids.filter((id) => id !== sel.id)].filter((id) => s.world!.get(m.kind as 'entity', id));
  return ids.length > 1 && ids[0] === sel.id ? { table: m.kind, ids, layerId: s.layerId } : null;
}

// ---- The look worn, and what a change goes to

export interface WornNow { look: NamedLook<PartLook> | null; /** Of several: whether they wear different ones, or some none. */ differ: boolean; changed: boolean }
/** The look worn in the part that is open: its own, or else its colour's. */
export function wornNow(w: World, d: Designed): WornNow {
  const of = (at: Wearer) => { const a = wornIn(w, at, d.part), b = d.also && wornIn(w, at, d.also), look = (a ?? b)?.look; return { look, changed: [a, b].some((x) => !!x && x.look === look && x.changed.length > 0) }; };
  const all = d.at.map(of), [first] = all;
  return { look: first.look ?? null, differ: all.some((x) => x.look?.id !== first.look?.id), changed: all.some((x) => x.changed) };
}

let itself: { key: string; look: string } | null = null;
const keyOf = (s: AppStore) => { const sel = s.selection; return sel && 'id' in sel ? `${sel.kind}|${String(sel.id)}` : `all|${s.designAll ?? ''}`; };
/** A change goes to the look worn and all that wear it (null: to what is designed alone). Forgotten when another thing is chosen. */
export function setItself(look: string | null): void {
  const to = look ? { key: keyOf(store), look } : null;
  if (JSON.stringify(to) !== JSON.stringify(itself)) { itself = to; store.notify(); }
}

/** A look being changed itself: on a thing that wears it whole, on a copy of the world. `page`: its own page. `parts`: those it holds that are changed here. */
export interface Staged { look: NamedLook<PartLook>; at: Wearer; page: boolean; parts: string[] }
export function staged(s: AppStore): Staged | null {
  const w = s.world;
  if (!w) return null;
  if (!s.selection && s.designAll?.startsWith('look:') && s.pageNow() === 'looks') {
    const look = lookNamed(w, s.designAll.slice(5));
    return isPartLook(look) ? { look, at: { on: PARTS_ON[look.kind as LookedKind], id: 'look-stand-in' }, page: true, parts: Object.keys(look.value.parts) } : null;
  }
  if (!itself || itself.key !== keyOf(s) || s.looksShot()) return null;
  const d = designedNow(s), look = d && wornNow(w, d).look;
  if (!d || !look || look.id !== itself.look) return null;
  return { look, at: d.at[0], page: false, parts: marksFor(w, look.id).filter((m) => m.on === d.at[0].on && m.id === d.at[0].id).map((m) => m.part!) };
}
const PARTS_ON: Record<LookedKind, string> = { country: 'entity', city: 'entity', person: 'entity', area: 'feature', line: 'feature', point: 'feature' };
const stageOf = (w: World, st: Staged): World => {
  if (st.page) return standIn(w, st.look).world;
  const copy = w.lookCopy();
  wearLook(copy, st.look.id, st.parts.map((part) => ({ ...st.at, part })));
  return copy;
};
let kept: { key: string; world: World } | null = null;
/** The world as the fields of the Looks panel read it: with the look itself on what is designed, where that is what is changed. */
export function seenWorld(s: AppStore): World | null {
  const st = staged(s);
  if (!st) { kept = null; return s.lookWorld; }
  const key = `${s.world!.serial}|${s.world!.revision}|${st.look.id}|${st.at.on}|${st.at.id}|${st.parts.join()}`;
  if (kept?.key !== key) kept = { key, world: stageOf(s.world!, st) };
  return kept.world;
}
/** The part open on a look's own page: the one wanted where it holds that, else its first. */
export const pagePart = (s: AppStore, look: NamedLook<PartLook>): string => (look.value.parts[s.lookPart] ? s.lookPart : Object.keys(look.value.parts)[0]);
/** Whether a part's settings are here: all of a thing's; of a look itself, those it holds (on its own page: of the part open). */
export function holds(s: AppStore, part: string): boolean { const st = staged(s); return !st || (st.page ? part === pagePart(s, st.look) : st.parts.includes(part)); }

/** A change of the fields as a change of the look itself, and all that wear it with it (null: a change goes to the things). */
export function onItself<T>(fn: LookChange<T>): LookChange<T> | null {
  const st = staged(store);
  if (!st) return null;
  return (w, e) => {
    const k = PART_LOOKS[st.look.kind as LookedKind], at = stageOf(w, st), before = readParts(at, st.at, st.parts), r = fn(at, e), some = changedIn(k, before, readParts(at, st.at, st.parts));
    if (!Object.keys(some).length) return st.page ? { ...r, diffs: [] } : fn(w, e);
    return { ...changeNamedLook(w, st.look.id, k.over(lookNamed<PartLook>(w, st.look.id)!.value, some), st.page ? undefined : { at: st.at, settings: Object.keys(some) }), result: r.result };
  };
}

// ---- Looks made, given, taken as they are

const everywhere = (d: Designed) => d.at[0].on === 'names' || d.at[0].on === 'cities' || d.at[0].on === 'people';
/** (All names, all cities and all people are the project's, never one shot's.) */
const run = <T>(d: Designed | null, fn: (w: World) => CommandResult<T>): T | undefined => (d && everywhere(d) ? store.execute(fn) : store.executeLooks(fn));

/** The looks of a kind that can be worn in the part that is open, the last given first. */
export const looksFor = (w: World, d: Designed): Array<NamedLook<PartLook>> => looksOf(w, PART_LOOKS[d.kind]).filter((l) => partsFor(w, d.at[0]).some((p) => l.value.parts[p]) && (l.value.parts[d.part] || (d.also && l.value.parts[d.also])));
/** A look given to what is designed (or to all that wear the look changed itself). `part`: only that of it. */
export function giveDesigned(d: Designed, id: string, part?: string): void {
  const st = staged(store), to = st && !st.page ? wearersOf(store.world!, st.look.id) : d.at;
  run(d, (w) => wearLook(w, id, part ? to.map((at) => ({ ...at, part })) : to));
  if (st && !st.page) setItself(id);
}
/** The same as a change made on a thing, to show it before it is pressed. */
export const givenTo = (d: Designed, id: string): LookChange => (w) => wearLook(w, id, d.at);
/** Nothing of its own again in the part that is open. */
export function bareDesigned(d: Designed, name: string): void { run(d, (w) => bareParts(w, d.at, d.also ? [d.part, d.also] : [d.part], name)); setItself(null); }
/** The look worn in the part that is open put on again, as it is. */
export function againDesigned(d: Designed): void {
  const { look } = wornNow(store.lookWorld!, d);
  if (look) run(d, (w) => wearLook(w, look.id, d.at.flatMap((at) => [d.part, ...(d.also ? [d.also] : [])].filter((p) => wornIn(w, at, p)?.look.id === look.id).map((part) => ({ ...at, part })))));
}
/** The look worn there changed to what the thing has, in that part: all that wear it follow. */
export function lookToDesigned(d: Designed): void {
  const w = store.world!, { look } = wornNow(w, d), at = d.at[0];
  if (!look) return;
  const parts = [d.part, ...(d.also ? [d.also] : [])].filter((p) => wornIn(w, at, p)?.look.id === look.id);
  store.execute((x) => changeNamedLook(x, look.id, { parts: { ...look.value.parts, ...readParts(x, at, parts).parts } }, { at, settings: 'all' }));
}

/** (Effects none of which is left are nothing of its own.) */
const hasOwn = (v: Record<string, unknown> | null) => !!v && Object.values(v).some((x) => (Array.isArray(x) ? x.length > 0 : x !== undefined && x !== null && x !== '' && x !== 0));
/** The parts a new look made on something can hold: its kind's, each with whether the thing has something of its own there. */
export function partsOffered(w: World, d: Designed): Array<{ part: string; name: string; own: boolean }> {
  return partsFor(w, d.at[0]).map((part) => ({ part, name: PARTS[d.kind][part].name, own: hasOwn(partOf(w, d.at[0], part)) }));
}
/** Those ticked at first: the part that is open, with its colour where a colour is a look and not whose it is (a country's and a person's are). */
export function partsTicked(w: World, d: Designed, all: boolean): string[] {
  const colour = (own: boolean) => own && d.kind !== 'country' && d.kind !== 'person';
  return partsOffered(w, d).filter((p) => (p.part === 'colour' ? d.part === 'colour' || ((all || !!d.also) && colour(p.own)) : p.part === d.part || (all && p.own))).map((p) => p.part);
}
/** The panel's maker of a look, open in the part shown: `all`: from all its parts. */
export const making: { open: boolean; all: boolean } = { open: false, all: false };
export function setMaking(open: boolean, all = false): void { making.open = open; making.all = all; store.notify(); }
/** What is seen on the first of those designed kept as a look with a name, worn by all of them. Whether it was made. */
export function newDesigned(d: Designed, name: string, parts: string[]): boolean {
  const seen = store.lookWorld!, value: PartLook = { parts: Object.fromEntries(parts.map((p) => [p, partSeen(seen, d.at[0], p)])) }, k = PART_LOOKS[d.kind], shot = !everywhere(d) && !!store.looksShot();
  // (In "This shot only" the look is the project's; that they wear it, the shot's.)
  const id = store.execute((w) => {
    const r = makeLook(w, k, name, value, shot ? undefined : d.at[0]);
    return d.at.length > 1 && !shot ? { ...r, diffs: [...r.diffs, ...wearLook(w, r.result, d.at.slice(1)).diffs] } : r;
  });
  if (!id) return false;
  if (shot) store.executeLooks((w) => wearLook(w, id, d.at));
  store.result(`"${lookNamed(store.world!, id)?.name}" is kept${d.at.length > 1 ? `, and the ${d.at.length} chosen wear it` : ''}.`);
  return true;
}
/** A part more in a look (as the first that wears it has it, else as at first), or one taken out. */
export function setHeld(look: NamedLook<PartLook>, part: string, on: boolean): void {
  const { [part]: _p, ...rest } = look.value.parts;
  store.execute((w) => {
    const st = standIn(w, look), at = wearersOf(w, look.id).find((x) => partsFor(w, x).includes(part));
    return changeNamedLook(w, look.id, { parts: on ? { ...rest, [part]: at ? partSeen(w, { ...at, layer: store.layerId }, part) : partSeen(st.world, st.at, part) } : rest });
  });
}
