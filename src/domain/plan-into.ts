// A plan put into the project (D662, D670), when the user says so: a note's map as one new event at its date, a planned event
// as an ordinary one. Each is one change, so that one step back takes all of it away again; the note stays as it is.
//
// What goes in is what the note's map shows: who holds what (each country's gain one change of the event), the countries it
// made, other names (from that date on). Words and arrows stay with the note. A country of the plan's own has the same
// number in the project as in the note: the note shows it as it did, and a later note begun with the same map adds to it.
// (D672) Of a star map: who holds which stars, and the areas drawn by hand of a power taken whole; a power cut out of
// another holds space as that one does.
import { gregorian, instant, type Calendar, type Instant } from '../core-time/index.ts';
import { borderSettings, styleWithBorders } from '../star-borders/settings.ts';
import { canonicalFaces, leafDescendants, type ClaimResolution, type Engine } from '../temporal-engine/engine.ts';
import { MAIN_BRANCH } from '../world-model/schema.ts';
import { isStarMap } from '../world-model/star-map.ts';
import type { Tx, World } from '../world-model/world.ts';
import { insertAssignEffect, insertClaimEffect, insertEventIn, isLocked, leaveLocked, ownerReader, PALETTE, renameIn, run, type CommandResult } from './commands.ts';
import { beforeOn, cutLands, ownColour, ownersOn } from './plan-map.ts';
import { ownShape, StarPlan } from './plan-stars.ts';
import { meantAs, whenOf } from './plan-time.ts';
import type { PlanEvent, PlanLand, PlanNote } from './plan.ts';

/** (Letters.) An event's name is no longer than this: a longer first line is cut, and the whole of it is the event's text. */
const NAME = 80;
/** A sentence as a name: without its full stop (that of a short form stays: "etc.", "U.S."). */
const asName = (s: string): string => (/[^.\s]\.$/.test(s) && !/(^|[\s(])(\p{L}|\S*\.\S+|etc|vs|ca|jr|sr|st|inc|ltd|co|dr|mr|mrs|no)\.$/iu.test(s) ? s.slice(0, -1) : s);
/** What was written as an event's name (its first line, or that one's first sentence) and its text (none where the name is all of it). `none`: its name where nothing was written. */
export function eventWords(text: string, none = 'New borders'): { name: string; description: string } {
  const all = text.trim(), line = all.split('\n', 1)[0].trim();
  if (!line) return { name: none, description: '' };
  if (line.length <= NAME) return { name: asName(line), description: all === line ? '' : all };
  const stop = /^.{12,}?[.!?](?=\s)/.exec(line)?.[0];
  if (stop && stop.length <= NAME) return { name: asName(stop), description: all };
  return { name: `${line.slice(0, NAME - 1).replace(/\s+\S*$/, '').replace(/[\s,;:.-]+$/, '')}…`, description: all };
}

/** Has a note's map countries to put into the project? (A map of coasts alone, no country drawn on it, has none.) */
export const hasLands = (n: PlanNote | undefined): boolean => !!n?.map?.lands.length;

/** What became of a note's map: its event, the countries whose colour is another now (at every date: a country has one), and the powers of a star map left as they were, being locked. */
export interface PutIn { eventId: string; coloured: string[]; locked?: string[] }
/** A note's map put into the project, as an event of the timeline worked on (`engine`: that one's). */
export function putMapIn(world: World, engine: Engine, note: PlanNote): CommandResult<PutIn> {
  const map = note.map;
  if (!map?.lands.length) throw new Error('Nothing is planned on the map of this note.');
  if (!world.get('map_space', map.space)) throw new Error('The map of this note is no longer in the project.');
  if (world.get('layer', map.layer)?.space_id !== map.space) throw new Error('The countries of this map are no longer in the project.');
  const at = instant(map.day, map.ms), words = eventWords(note.text);
  if (isStarMap(world.get('map_space', map.space))) return putStarsIn(world, engine, new StarPlan(world, map, engine), at, words);
  return run(world, `Put into the project: "${words.name}"`, (tx) => {
    const eventId = eventAt(tx, at, words);
    const arr = world.arrangement(map.space), lands: Array<readonly string[]> = map.lands.flatMap((l) => (l.land ? [l.land] : []));
    const inside = cutLands(arr, lands, (rings, snap) => { try { return tx.kernel(map.space, (a) => a.insertPaths(rings, { closed: true, snap, dropTooSmall: true })); } catch { return null; } });
    const within = new Map(lands.map((l, i) => [l, inside[i]]));
    const held = ownerReader(arr, engine.partitionState(map.space, map.layer, at));
    const planned = ownersOn(map, arr.leafFaces(), beforeOn(map, held), (land) => leafDescendants(arr, within.get(land)!));
    const gains = new Map<string | null, number[]>();
    let kept = false, named = false;
    for (const [f, to] of planned) {
      const from = held(f);
      if (from === to) continue;
      // (A locked country neither gains nor loses land: said, as after every change that leaves one out.)
      const locked = [from, to].filter((id): id is string => isLocked(world, id));
      if (locked.length) { for (const id of locked) leaveLocked(world, id); kept = true; continue; }
      const g = gains.get(to);
      if (g) g.push(f); else gains.set(to, [f]);
    }
    const coloured: string[] = [];
    for (const l of map.lands) {
      if (!world.get('entity', l.id)) { if (l.made && gains.has(l.id)) made(tx, l); continue; }
      if (renamed(tx, engine, l, at, eventId)) named = true;
      if (l.colour !== undefined && !l.made && recolour(tx, l.id, l.colour)) coloured.push(l.id);
    }
    // (In the order of the note's countries; land that is no one's then last.)
    const order = [...map.lands.map((l) => l.id), null];
    for (const [value, faces] of [...gains].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))) {
      if (value !== null && !world.get('entity', value)) throw new Error('A country of this map is no longer in the project.');
      insertAssignEffect(tx, { eventId, spaceId: map.space, layerId: map.layer, faces: canonicalFaces(arr, faces), value, intent: { op: 'paint', value } });
    }
    if (!gains.size && !named && !coloured.length && !kept) throw new Error('What is planned on this map is in the project already.');
    return { eventId, coloured };
  });
}
/** (D672) ... of a star map. */
function putStarsIn(world: World, engine: Engine, plan: StarPlan, at: Instant, words: ReturnType<typeof eventWords>): CommandResult<PutIn> {
  const { map } = plan, layer = world.get('layer', map.layer)!, borders = borderSettings(layer), was = engine.claimState(map.layer, at), gains = plan.gains();
  return run(world, `Put into the project: "${words.name}"`, (tx) => {
    const eventId = eventAt(tx, at, words), arr = world.arrangement(map.space), locked = new Set<string>(), coloured: string[] = [];
    // (A power locked in the list of powers neither gains nor loses.)
    const may = (from: string | null, to: string | null): boolean => { const l = [from, to].filter((id): id is string => !!id && !!borders.powers[id]?.locked); for (const id of l) locked.add(id); return !l.length; };
    const real = gains.map((g) => ({ to: g.to, stars: g.stars.filter((s) => may(s.from, g.to)).map((s) => s.id), faces: g.faces.filter((f) => may(f.from, g.to)).map((f) => f.id) })).filter((g) => g.stars.length || g.faces.length);
    let named = false;
    const shapes: Array<[string, ReturnType<typeof ownShape>]> = [], reach: NonNullable<ClaimResolution['reach']> = [];
    for (const l of map.lands) {
      if (!world.get('entity', l.id)) {
        if (!l.made || !real.some((g) => g.to === l.id)) continue;
        made(tx, l, 'New power');
        const own = l.like ? ownShape(borders, l.like) : {}, dated = l.like ? was.reach.get(l.like) : undefined;
        if (Object.keys(own).length) shapes.push([l.id, own]);
        if (dated !== undefined) reach.push([l.id, dated]);
        continue;
      }
      if (renamed(tx, engine, l, at, eventId)) named = true;
      if (l.colour !== undefined && !l.made && recolour(tx, l.id, l.colour)) coloured.push(l.id);
    }
    if (shapes.length) tx.patch('layer', layer.id, { style: styleWithBorders(layer, { ...borders, powers: { ...borders.powers, ...Object.fromEntries(shapes) } }) });
    const entries: ClaimResolution['stars'] = [], changed: string[] = [];
    for (const { to, stars, faces } of real) {
      if (to !== null && !world.get('entity', to)) throw new Error('A power of this map is no longer in the project.');
      if (stars.length) { entries.push([stars.sort(), 'owner', to]); changed.push(...stars); }
      if (faces.length) insertAssignEffect(tx, { eventId, spaceId: map.space, layerId: map.layer, faces: canonicalFaces(arr, faces), value: to, intent: { op: 'paint', value: to } });
    }
    // (A new owner ends an occupation or a dispute, as everywhere.)
    for (const slot of ['occupier', 'rival'] as const) { const set = changed.filter((id) => !!was.stars.get(id)?.[slot] || !!engine.claimLatest(map.layer, id, slot, at)?.value); if (set.length) entries.push([set, slot, null]); }
    if (entries.length) insertClaimEffect(tx, { eventId, spaceId: map.space, layerId: map.layer, at: null, entries, reach });
    if (!real.length && !named && !coloured.length && !locked.size) throw new Error('What is planned on this map is in the project already.');
    return { eventId, coloured, locked: [...locked] };
  });
}
/** The event a map goes in as. */
function eventAt(tx: Tx, at: Instant, words: ReturnType<typeof eventWords>): string {
  // (Of several events at one moment the last one counts, and one that is to count before others as much as this one.)
  const same = tx.world.all('event').filter((e) => e.start_day === at.day && e.start_ms === at.ms);
  return insertEventIn(tx, { ...words, start: at, precedence: Math.max(0, ...same.map((e) => e.precedence)) });
}
/** Another name of a country of the project, from that event on. */
function renamed(tx: Tx, engine: Engine, l: PlanLand, at: Instant, eventId: string): boolean {
  const is = engine.nameAt(l.id, at) ?? tx.world.get('entity', l.id)!.name, name = l.name?.trim();
  if (!name || name === is) return false;
  renameIn(tx, { entity: l.id, name, mode: { kind: 'new', eventId } });
  return true;
}
/** A country the note made. */
function made(tx: Tx, l: PlanLand, none = 'New country'): void {
  const world = tx.world, taken = new Set(world.all('entity').map((e) => e.name));
  let name = l.name?.trim() ?? '';
  if (!name) { name = none; for (let n = 2; taken.has(name); n++) name = `${none} ${n}`; }
  tx.insert('entity', { id: l.id, type_id: 'polity', branch_id: MAIN_BRANCH, name, color: l.colour ?? PALETTE[0], notes: '', created_seq: world.nextSeq('entity'), style: '{}', group_id: '' });
}
function recolour(tx: Tx, id: string, colour: string): boolean {
  const e = tx.world.get('entity', id)!, next = { ...e, ...ownColour(e, colour) };
  if (next.color.toLowerCase() === e.color.toLowerCase() && next.style === e.style) return false;
  tx.patch('entity', id, { color: next.color, style: next.style });
  return true;
}

/** A planned event put into the project, at its time (no finer than it was meant: a year's beginning is that year). */
export function putEventIn(world: World, e: PlanEvent, cal: Calendar = gregorian): CommandResult<string> {
  const { from, to } = whenOf(e), words = eventWords(e.text, 'New event'), as = [from, ...(to ? [to] : [])].map((t) => meantAs(t, cal));
  const precision = as.every((a) => a === 'year') ? 'year' : as.every((a) => a === 'year' || a === 'month') ? 'month' : 'day';
  return run(world, `Put into the project: "${words.name}"`, (tx) => insertEventIn(tx, { ...words, start: from, end: to, precision }));
}
