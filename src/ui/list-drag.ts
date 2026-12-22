// (D676) A row of the Cast carried out of its list. Onto the map: a city or a person stands there from the date viewed on, a
// country is offered the land there. Onto an event's list of who takes part: they take part. Where words are typed: their names.
import type { DragEvent } from 'react';
import { store, type MenuItem } from './store.ts';
import * as cmd from '../domain/commands.ts';
import { isBaseEvent } from '../world-model/schema.ts';
import { screenToLonLat, type View } from '../render-engine/camera.ts';
import { lonLatToVec } from '../geo-kernel/vec.ts';
import { recordTransition } from './record-length.ts';
import { placementMode } from './components/Characters.tsx';
import { loadRegions, type RegionLevel } from './components/Regions.tsx';
import { openMenu } from './components/ContextMenu.tsx';
import { wholePieces } from './map-select.ts';
import { toolsFor } from './tools.ts';
import { fmt } from './inputs.tsx';
import { groupThings, putInGroup } from './group-things.ts';
import { whyNotInto, type GroupThing } from '../domain/group-commands.ts';

const TYPE = 'application/x-mapmaker-things';
// (What is carried cannot be read before it is let go: kept here.)
let carried: string[] = [];
// (D7009) And, for the groups of the lists, everything taken hold of with it: areas, lines, points and groups too.
const INTO = 'application/x-mapmaker-into-group';
let into: GroupThing[] = [];
const nameOf = (id: string) => store.world?.get('entity', id)?.name ?? '';
const isCountry = (id: string) => ['polity', 'faction'].includes(store.world?.get('entity', id)?.type_id ?? '');

/** A row taken hold of: it, and with it the others chosen where it is one of several. */
export function carryThing(e: DragEvent, id: string): void {
  const chosen = store.chosen('entity');
  carried = chosen.includes(id) ? [id, ...chosen.filter((x) => x !== id)] : [id];
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(TYPE, carried.join(' '));
  e.dataTransfer.setData('text/plain', carried.map(nameOf).join(', '));
  intoGroup(e, { on: 'entity', id });
}
/** (D7009) A row taken hold of that a group can hold; with it the others chosen where it is one of several. */
export function intoGroup(e: DragEvent, t: GroupThing): void {
  into = t.on === 'group' ? [t] : groupThings(t);
  e.dataTransfer.effectAllowed = 'copyMove';
  e.dataTransfer.setData(INTO, String(into.length));
}
/** What a group's row does with rows held over it and let go on it. */
export const takesInto = (group: string) => {
  const can = (e: DragEvent) => [...e.dataTransfer.types].includes(INTO) && !!store.world && !whyNotInto(store.world, into, group);
  return {
    onDragOver: (e: DragEvent<HTMLElement>) => { if (!can(e)) return; e.preventDefault(); e.stopPropagation(); e.currentTarget.classList.add('effect-here'); },
    onDragLeave: (e: DragEvent<HTMLElement>) => e.currentTarget.classList.remove('effect-here'),
    onDrop: (e: DragEvent<HTMLElement>) => { e.currentTarget.classList.remove('effect-here'); if (!can(e)) return; e.preventDefault(); e.stopPropagation(); putInGroup(into, group, true); },
  };
};
/** What is carried over an element, if rows of the Cast are. */
export const carriedOver = (e: DragEvent): string[] => ([...e.dataTransfer.types].includes(TYPE) ? carried.filter((id) => !!store.world?.get('entity', id)) : []);

/** Whether what is carried can be let go on the map viewed. */
export const canDropOnMap = (e: DragEvent): boolean => { const [id] = carriedOver(e); return !!id && (!isCountry(id) || store.world?.get('layer', store.layerId ?? '')?.kind === 'partition'); };

/** A city or a person placed at a point of the map: into the event being recorded, else from the date viewed on (a city from the beginning, where its Place tool is set so). */
export function placeHere(entity: string, ll: [number, number]): boolean {
  const s = store, city = s.world!.get('entity', entity)?.type_id === 'settlement';
  s.beginGesture();
  const made = s.execute((wd) => cmd.placeCharacter(wd, { spaceId: s.spaceId, entity, lon: ll[0], lat: ll[1], mode: placementMode() }));
  // (D519, session-10) A city that stood long before: placed from the beginning in one go.
  const ef = made && s.placeFromStart && city ? s.world!.get('effect', made) : undefined;
  if (ef && isBaseEvent(ef.event_id)) s.execute((wd) => cmd.placementFromBeginning(wd, made!));
  s.endGesture(false, `Place ${nameOf(entity)}`);
  return !!made;
}

/** The land held in one piece at a point of the map, and all its holder has. */
function landHere(ll: [number, number]): { owner: string; piece: number[]; all: number[] } | null {
  const s = store, e = s.engine, layer = s.layerId;
  if (!e || !layer) return null;
  const v = lonLatToVec(ll[0], ll[1]), owner = e.valueAtPoint(s.spaceId, layer, v, s.time);
  if (!owner) return null;
  const states = e.partitionState(s.spaceId, layer, s.time), arr = s.world!.arrangement(s.spaceId), all = [...states].filter(([, st]) => st.value === owner).map(([f]) => f);
  return { owner, piece: [...wholePieces(arr, (f) => states.get(f)?.value ?? null, [arr.locate(v)])], all };
}

/** What a country can be given at a point of the map: the piece of land there, all of its holder's, today's state or country there. */
export function giveItems(to: string, ll: [number, number]): MenuItem[] {
  const s = store, w = s.world!, name = nameOf(to), here = landHere(ll), items: MenuItem[] = [];
  const undo = { label: 'Undo', run: () => s.undo() };
  if (here && here.owner !== to) {
    const from = s.engine!.nameAt(here.owner, s.time) ?? nameOf(here.owner);
    const give = (leaves: number[], said: string) => { if (s.did((wd, en) => cmd.assignFaces(wd, en, { spaceId: s.spaceId, layerId: s.layerId!, leaves, value: to, mode: placementMode(), transition: s.recordEventId ? recordTransition(s.recordLength, ll) : null }))) s.result(`${said} is ${name}'s from ${fmt(s.time)}.`, undo); };
    if (here.piece.length < here.all.length) items.push({ label: `This piece of ${from}`, testId: 'give-piece', run: () => give(here.piece, `This piece of ${from}`) });
    items.push({ label: `All of ${from}`, testId: 'give-all', run: () => give(here.all, `All of ${from}`) });
  }
  if (toolsFor(w, s.spaceId, 'history').some((t) => t.id === 'regions')) {
    const today = async (level: RegionLevel, none: string) => {
      const ix = await loadRegions(level).catch(() => null), i = ix?.at(ll[0], ll[1]) ?? null;
      if (!ix) return;
      if (i === null) { s.toast(none, 'refusal'); return; }
      const mode = placementMode(), r = ix.regions[i];
      if (s.execute((wd, en) => cmd.addCountries(wd, en, { spaceId: s.spaceId, layerId: s.layerId!, countries: [{ name: r.name, polygons: r.polygons }], into: to, mode, transition: mode.kind === 'new' ? recordTransition(s.recordLength, ix.anchors[i] ?? null) : null }))) s.result(`${r.name} is ${name}'s from ${fmt(s.time)}.`, undo);
    };
    items.push({ label: 'Today\'s state or province here', testId: 'give-state', run: () => void today('regions', 'No state or province of today lies there.') });
    items.push({ label: 'Today\'s country here', testId: 'give-country', run: () => void today('countries', 'No country of today lies there.') });
  }
  return items;
}

/** What is carried, let go on the map at a point of its view. */
export function dropOnMap(e: DragEvent, view: View, p: [number, number]): void {
  const s = store, [id] = carriedOver(e), ll = id ? screenToLonLat(view, p[0], p[1]) : null;
  if (!id || !ll) return;
  s.set({ selection: { kind: 'entity', id }, multi: null });
  if (!isCountry(id)) {
    if (placeHere(id, ll)) s.result(`${nameOf(id)} is here from ${fmt(s.time)}.`, { label: 'Undo', run: () => s.undo() });
    return;
  }
  const items = giveItems(id, ll);
  if (items.length) items.push('divider');
  items.push({ label: 'Draw its land…', testId: 'give-draw', run: () => { if (s.pageNow() !== 'history') s.jumpTo('history'); s.set({ selection: { kind: 'entity', id }, multi: null, paintValue: id, tool: s.tool === 'polygon' || s.tool === 'pen' ? s.tool : 'lasso' }); } });
  openMenu(e, items, `${nameOf(id)} takes`);
}
