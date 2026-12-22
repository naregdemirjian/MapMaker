// Border changes on the Looks page's stage (D7003): whose changes are designed (the whole project's, or one event's),
// whether the stage shows them alone or the map plays them, and how the stage is set (the example, its colours, its
// background: kept on this computer, no part of the project). (D7004) Looks with names: worn, changed for all that wear
// them, opened; and a real change played on the map with nothing chosen.
import { store, type AppStore, type MenuItem } from './store.ts';
import * as cl from '../domain/change-look-commands.ts';
import { CHANGE_LOOK } from '../domain/change-look-commands.ts';
import { changeNamedLook, copyNamedLook, deleteNamedLook, lookNamed, looksOf, makeLook, ownWay, wearLook, wearersOf, type NamedLook } from '../domain/looks-store.ts';
import { isPartLook } from '../domain/part-looks.ts';
import { isStrikeLook } from '../domain/strike-look-commands.ts';
import { BACKGROUNDS, type BackgroundId } from './stage-grounds.ts';
import { strikeOnMap, strikeKind, strikeSubject, strikeWorld } from './strike-stage.ts';
import { takeInHand } from './look-hand.ts';
import { setEventScreenSeconds } from '../domain/commands.ts';
import { fullLook, projectChangeLook, type ChangeLook, type ChangeSet } from '../presentation/change-look.ts';
import { isSpaceMap } from '../world-model/world-settings.ts';
import { stageClock } from './stage-clock.ts';
import { editAll, setting } from './look-edit.ts';
import type { Read } from './look-carry.ts';
import type { PathStep } from '../presentation/shot-looks.ts';
import type { CommandResult } from '../domain/commands.ts';
import { SAMPLES, SAMPLE_COLOURS, eventChange, lookNow, scenePace, sceneAt, worldWithLook, type SampleId, type Scene } from './look-samples.ts';
import { compare, fromStore, type Instant } from '../core-time/index.ts';
import { DEFAULT_TRANSITIONS } from '../presentation/sequence.ts';
import { isBaseEvent } from '../world-model/schema.ts';
import { partOpen } from './looks-parts.ts';
import { withinMap } from './looks-stage.ts';
import type { ShotTransitionOptions } from '../render-engine/map-renderer.ts';
import type { World } from '../world-model/world.ts';

/** Whose border changes are designed: an event's, the project's (`event` null), or (D7004) all that wear a look with a name. */
export interface ChangeSubject { event: string | null; look?: string }
/** The one on the Looks page now: an event's (one that changes borders of this map), the project's, a look's, or none. */
export function changeSubject(s: AppStore): ChangeSubject | null {
  if (!s.world || !s.engine || s.pageNow() !== 'looks' || isSpaceMap(s.world.get('map_space', s.spaceId))) return null;
  if (s.selection) { const [event] = eventsChosen(s); return event ? { event } : null; }
  if (s.designAll?.startsWith('look:')) { const look = s.designAll.slice(5); const l = lookNamed(s.world, look); return isPartLook(l) || isStrikeLook(l) ? null : l ? { event: null, look } : { event: null }; }
  return s.designAll === 'changes' ? { event: null } : null;
}
/** (D7005) The events chosen that change a border of this map: the one shown first. Those that change none are left out. */
export function eventsChosen(s: AppStore): string[] {
  const sel = s.selection;
  if (sel?.kind !== 'event' || !s.world || !s.engine) return [];
  const ids = s.multi?.kind === 'event' && s.multi.ids.length > 1 ? [sel.id, ...s.multi.ids.filter((id) => id !== sel.id)] : [sel.id];
  return ids.filter((id) => eventChange(s.world!, s.engine!, s.spaceId, id));
}
/** Those a change goes to that is made on one: it alone, or all chosen with it. */
const together = (event: string): string[] => { const ids = eventsChosen(store); return ids.includes(event) ? [event, ...ids.filter((id) => id !== event)] : [event]; };
/** One change made on each of them, by what it is itself: one undo step. */
function onEach(event: string, one: (w: World, id: string) => CommandResult): void {
  const ids = together(event);
  if (ids.length < 2) { editAll((w) => one(w, event)); return; }
  editAll((w) => { const done = ids.map((id) => one(w, id)); return { label: `${ids.length} events: ${setting.name ?? 'Look of their changes'}`, diffs: done.flatMap((r) => r.diffs), result: undefined }; });
}

/** Whether the stage shows them alone, the map out of sight and not drawn. */
export const stageShown = (s: AppStore): boolean => !s.changeOnMap && !!(changeSubject(s) || strikeSubject(s));
store.onStage = () => !!(changeSubject(store) || strikeSubject(store));
/** Escape's: the stage left for the map. */
export function leaveStage(): boolean { if (!stageShown(store)) return false; store.set({ changeOnMap: true }); return true; }

interface StageSettings { sample: SampleId; colours: [string, string]; background: BackgroundId }
const KEY = 'mapmaker.changeStage';
export const stageSettings: StageSettings = (() => {
  const first: StageSettings = { sample: 'line', colours: SAMPLE_COLOURS, background: 'dark' };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<StageSettings>, hex = (c: unknown) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
    return { sample: SAMPLES.some((x) => x.id === v.sample) ? v.sample! : first.sample, background: BACKGROUNDS.some((x) => x.id === v.background) ? v.background! : first.background, colours: Array.isArray(v.colours) && v.colours.length === 2 && v.colours.every(hex) ? v.colours : first.colours };
  } catch { return first; }
})();
export function setStage(patch: Partial<StageSettings>): void {
  if (patch.sample && patch.sample !== stageSettings.sample) stageClock.restart();
  Object.assign(stageSettings, patch);
  try { localStorage.setItem(KEY, JSON.stringify(stageSettings)); } catch { /* kept for this visit */ }
  store.notify();
}

/** A look the pointer rests on: shown on the stage until it leaves. */
export const lookedAt: { look: ChangeLook | null } = { look: null };

// ---- How it looks now, and whose look it is

/** How the changes designed look now; `worn`: the look with a name they wear, and `changed`: whether something of it is their own way. */
export interface LookShown { look: ChangeLook | null; own: boolean; seconds: number; worn: NamedLook<ChangeLook> | null; changed: boolean }
export function lookShown(w: World, sub: ChangeSubject): LookShown {
  const mine = lookNamed<ChangeLook>(w, sub.look);
  if (mine) return { look: mine.value, own: true, seconds: mine.value.set.seconds ?? fullLook(projectChangeLook(w)).seconds, worn: null, changed: false };
  const now = lookNow(w, sub.event), at = cl.changeWearer(sub.event), worn = !sub.event || now.own ? lookNamed<ChangeLook>(w, cl.wornLook(w, at)) ?? null : null, has = worn && CHANGE_LOOK.read(w, at);
  return { ...now, worn, changed: !!worn && !!has && ownWay(CHANGE_LOOK, worn.value, has) };
}
/** What a change goes to where the thing designed wears a look: it alone (at first), or all that wear the look. Forgotten when another thing is chosen. */
let toAll: string | null = null;
const allKey = (sub: ChangeSubject, look: string) => `${sub.event ?? ''}|${look}`;
export function changesAll(w: World, sub: ChangeSubject): string | null {
  if (sub.look) return lookNamed(w, sub.look) ? sub.look : null;
  if (sub.event && together(sub.event).length > 1) return null;
  const worn = toAll && lookShown(w, sub).worn;
  return worn && toAll === allKey(sub, worn.id) ? worn.id : null;
}
export function setChangesAll(sub: ChangeSubject, look: string | null): void {
  const to = look && allKey(sub, look);
  if (to !== toAll) { toAll = to; store.notify(); }
}

// ---- A change of the look

/** Changes the look of an event or of the project (`wears`: the look with a name it comes from); an event without one of its own starts from the project's. */
export function setLook(event: string | null, look: ChangeLook | null, wears: string | null = null): void {
  if (event) onEach(event, (w, id) => cl.setEventChangeLook(w, id, look, wears)); else editAll((w) => cl.setProjectChangeLook(w, look, wears));
}
/** A look with a name set anew, and all that wear it with it. */
function setNamed(sub: ChangeSubject, id: string, value: ChangeLook, settings: string[] | 'all'): void {
  editAll((w) => changeNamedLook(w, id, value, sub.look ? undefined : { at: cl.changeWearer(sub.event), settings }));
}
/** One setting changed, the rest as it is: of the thing alone, or of the look it wears. */
export function changeLook(sub: ChangeSubject, patch: ChangeSet): void {
  const w = store.world!, all = changesAll(w, sub);
  // (Mountains matter only where there are some: the example that has them.)
  if (!sub.event && patch.terrain && stageSettings.sample !== 'mountains') setStage({ sample: 'mountains' });
  if (all) { setNamed(sub, all, cl.lookWith(lookNamed<ChangeLook>(w, all)!.value, patch), cl.settingsIn(patch)); return; }
  const next = (x: World, id: string | null) => cl.lookWith(lookNow(x, id).look ?? { look: 'clean', set: {} }, patch), worn = (x: World, id: string | null) => cl.wornLook(x, cl.changeWearer(id && !lookNow(x, id).own ? null : id));
  if (sub.event) onEach(sub.event, (x, id) => cl.setEventChangeLook(x, id, next(x, id), worn(x, id))); else setLook(null, next(w, null), worn(w, null));
}
/** How long a change takes on screen: the project's, a look's, or an event's own time (D92); null: none said. */
export function changeSeconds(sub: ChangeSubject, seconds: number | null): void {
  const w = store.world!, all = changesAll(w, sub);
  if (sub.event && !all) { onEach(sub.event, (x, id) => setEventScreenSeconds(x, id, seconds)); return; }
  // (The usual time is none said, but where a look says another.)
  const says = all !== null || lookShown(w, sub).worn?.value.set.seconds !== undefined;
  changeLook(sub, { seconds: seconds === null || (!says && seconds === DEFAULT_TRANSITIONS.seconds) ? undefined : seconds });
}
/** A ready-made look given: whole, nothing set over it; how long changes take stays as said. */
export function giveReady(sub: ChangeSubject, id: string): void {
  const w = store.world!, all = changesAll(w, sub), seconds = all ? lookNamed<ChangeLook>(w, all)!.value.set.seconds : sub.event ? undefined : projectChangeLook(w)?.set.seconds;
  const look: ChangeLook = { look: id, set: seconds === undefined ? {} : { seconds } };
  if (all) setNamed(sub, all, look, 'all'); else setLook(sub.event, look);
}
/** A look of one's own given: to the thing designed, or to all that wear the look it wears. */
export function giveNamed(sub: ChangeSubject, id: string): void {
  const w = store.world!, all = changesAll(w, sub), to = all ? wearersOf(w, all) : sub.event ? together(sub.event).map((id) => cl.changeWearer(id)) : [cl.changeWearer(null)];
  editAll((x) => wearLook(x, id, to));
  if (all) setChangesAll(sub, id);
}
/** The look the thing designed wears, changed to what it has now: all that wear it follow. */
export function lookToThis(sub: ChangeSubject): void {
  const w = store.world!, worn = lookShown(w, sub).worn, has = worn && CHANGE_LOOK.read(w, cl.changeWearer(sub.event));
  if (!worn || !has) return;
  // (A time of its own, where the look says none, stays its own.)
  const { seconds, ...set } = has.set;
  setNamed(sub, worn.id, { look: has.look, set: worn.value.set.seconds === undefined || seconds === undefined ? set : has.set }, 'all');
}
/** What is set now kept as a look with a name, worn by what was designed. Whether it was made. */
export function newLook(sub: ChangeSubject, name: string): string | undefined {
  const at = cl.changeWearer(sub.event), w = store.world!, value = CHANGE_LOOK.read(w, at) ?? lookNow(w, sub.event).look ?? { look: 'clean', set: {} };
  const others = sub.event ? together(sub.event).slice(1) : [];
  const id = editAll((x) => { const r = makeLook(x, CHANGE_LOOK, name, value, at); return others.length ? { ...r, diffs: [...r.diffs, ...wearLook(x, r.result, others.map((o) => cl.changeWearer(o))).diffs] } : r; });
  if (id) store.result(`"${lookNamed(store.world!, id)?.name}" is kept, and ${others.length ? `the ${others.length + 1} chosen wear it` : sub.event ? 'this event wears it' : 'every change without a look of its own wears it'}.`);
  return id;
}

/** (D7005) How the changes of the events chosen look, read once for the lines of the panel; and all made as the first one's. */
export const readEvents = (w: World, ids: string[]): Read[] => ids.map((id) => { const now = lookShown(w, { event: id }); return { id, color: '', style: {}, shown: { ...fullLook(now.look), wakeLong: fullLook(now.look).wakeLong ?? 1, seconds: now.seconds, look: now.worn && !now.changed ? now.worn.id : now.look } as unknown as Record<string, unknown> }; });
export function eventsAlike(event: string, paths: PathStep[][], name: string): void {
  const [first] = readEvents(store.world!, [event]), patch: Record<string, unknown> = {};
  setting.name = `${name} alike`;
  for (const p of paths) {
    const [, k, sub] = p as string[], v = first.shown[k];
    if (sub) patch[k] = { ...(patch[k] as object | undefined), [sub]: (v as Record<string, unknown>)[sub] }; else if (k !== 'seconds') patch[k] = v;
  }
  const seconds = paths.some((p) => p[1] === 'seconds') ? first.shown.seconds as number : null;
  onEach(event, (w, id) => {
    const at = cl.changeWearer(!lookNow(w, id).own ? null : id), a = Object.keys(patch).length ? cl.setEventChangeLook(w, id, cl.lookWith(lookNow(w, id).look ?? { look: 'clean', set: {} }, patch as ChangeSet), cl.wornLook(w, at)) : null;
    const b = seconds !== null ? setEventScreenSeconds(w, id, seconds) : null;
    return { label: name, diffs: [...(a?.diffs ?? []), ...(b?.diffs ?? [])], result: undefined };
  });
}

/** One's own looks of border changes for the list of a shot (its Transitions; TransitionLook.tsx): their names, the one it wears, and giving one. */
export function shotLooks(shotId: string): { looks: Array<{ id: string; name: string }>; value: string | null; give: (id: string) => void } {
  const w = store.world, worn = w && cl.shotWears(w, shotId);
  return { looks: w ? looksOf(w, CHANGE_LOOK).map((l) => ({ id: l.id, name: worn?.look.id === l.id && worn.own.length ? `${l.name}, changed` : l.name })) : [], value: worn?.look.id ?? null, give: (id) => { editAll((x) => wearLook(x, id, [{ on: 'shot', id: shotId }])); } };
}

// ---- A look of one's own, opened and seen to

/** A look designed: the stage plays it, its settings at the right. */
export function openLook(id: string): void {
  const l = lookNamed(store.world!, id);
  if (isPartLook(l)) { store.set({ selection: null, multi: null, drawingId: null, designAll: `look:${id}`, lookPart: l.value.parts[store.lookPart] ? store.lookPart : Object.keys(l.value.parts)[0] }); store.openPanel('looks'); return; }
  store.set({ selection: null, multi: null, drawingId: null, designAll: `look:${id}`, lookPart: partOpen(isStrikeLook(l) ? strikeKind(l.value) : 'changes', store.lookPart), changeOnMap: false });
  store.openPanel('looks');
}
/** The look whose name is being written in the head of the Looks panel. */
export const naming: { id: string | null } = { id: null };
export function lookMenu(id: string): MenuItem[] {
  const l = lookNamed(store.world!, id), part = isPartLook(l) || isStrikeLook(l);
  return [
    ...(part ? [{ label: 'Give it to…', testId: 'look-give', disabled: !!store.looksShot() || store.pageNow() !== 'looks', why: 'On the Looks page', run: () => takeInHand(id) }, { label: 'Open it', testId: 'look-open', run: () => openLook(id) }, 'divider' as const] : []),
    { label: 'Rename', testId: 'look-rename', run: () => { naming.id = id; openLook(id); store.notify(); } },
    { label: 'Copy as a new look', testId: 'look-copy-new', run: () => { const to = editAll((w) => copyNamedLook(w, id)); if (to) openLook(to); } },
    'divider',
    { label: 'Delete', danger: true, testId: 'look-delete', run: () => dropLook(id) },
  ];
}
export function dropLook(id: string): void {
  const l = lookNamed(store.world!, id), part = isPartLook(l), name = l?.name, n = editAll((w) => deleteNamedLook(w, id));
  if (n === undefined) return;
  if (store.designAll === `look:${id}`) store.set({ designAll: part ? null : isStrikeLook(l) ? 'strikes' : 'changes' });
  store.result(`"${name}" is deleted. ${n ? `${n === 1 ? 'The one that wore it looks' : `The ${n} that wore it look`} the same as before.` : 'Nothing wore it.'}`, { label: 'Undo', run: () => store.undo() });
}

// ---- An event's change played on the map itself

let ahead: { key: string; list: Array<{ id: string; t: Instant }> } = { key: '', list: [] };
/** The events that say something of this map's land, by their dates. */
export function landEvents(s: AppStore): Array<{ id: string; t: Instant }> {
  const w = s.world!, key = `${w.serial}|${w.tableRevision('effect')}|${w.tableRevision('event')}|${w.tableRevision('layer')}|${s.spaceId}|${w.branch}`;
  if (ahead.key !== key) {
    // (Of land alone: a road, a battle or a detonation on the map moves no border.)
    const land = new Set(w.all('layer').filter((l) => l.space_id === s.spaceId && l.kind === 'partition').map((l) => l.id)), with_ = new Set(w.all('effect').filter((f) => f.space_id === s.spaceId && f.layer_id && land.has(f.layer_id)).map((f) => f.event_id));
    ahead = { key, list: w.all('event').filter((e) => with_.has(e.id) && !isBaseEvent(e.id) && Number.isFinite(e.start_day)).map((e) => ({ id: e.id, t: fromStore(e.start_day, e.start_ms) })).sort((a, b) => compare(a.t, b.t)) };
  }
  return ahead.list;
}
/** (Several on one day: the one stepped to, as long as the date viewed is its.) */
let steppedTo: { id: string; t: Instant } | null = null;
const real = (s: AppStore, x: { id: string }) => !!eventChange(s.world!, s.engine!, s.spaceId, x.id);
/** With nothing chosen, the change that plays on the map: the next one at or after the date viewed that changes a border, else the last. */
function nextChange(s: AppStore): string | null {
  const list = landEvents(s);
  if (steppedTo && compare(steppedTo.t, s.time) === 0 && list.some((x) => x.id === steppedTo!.id) && real(s, steppedTo)) return steppedTo.id;
  return (list.find((x) => compare(x.t, s.time) >= 0 && real(s, x)) ?? [...list].reverse().find((x) => compare(x.t, s.time) < 0 && real(s, x)))?.id ?? null;
}
/** The event whose change plays on the map now: the one chosen, or with nothing chosen the next one. */
export function eventPlayed(s: AppStore): string | null {
  const sub = s.changeOnMap ? changeSubject(s) : null;
  return sub && (sub.event ?? nextChange(s));
}
/** To the change before or after the one that plays. */
export function stepPlayed(dir: 1 | -1): void {
  const list = landEvents(store), i = list.findIndex((x) => x.id === eventPlayed(store));
  for (let k = i + dir; i >= 0 && k >= 0 && k < list.length; k += dir) if (real(store, list[k])) { steppedTo = list[k]; store.setTime(list[k].t); frameChange(list[k].id); return; }
  store.toast(dir > 0 ? 'That is the last change of borders.' : 'That is the first change of borders.');
}
/** The map brought to what an event changes. */
export function frameChange(id: string, onlyIfOut = false): void {
  if (store.frameEvents([id], onlyIfOut)) store.setCamera(withinMap(store.camera, store.mapSize[0], store.mapSize[1]));
}

/** While an event's change plays on the map: the moment, the way it is drawn at, and how far it has played, by which the
 *  renderer tells one picture of the same date from the next (else null: the date viewed, as recorded). */
export function playedOnMap(s: AppStore): { t: Instant; transitions: ShotTransitionOptions; seconds: number } | null {
  if (s.changeOnMap && strikeSubject(s)) return strikeOnMap(s);
  const id = eventPlayed(s), ch = id ? eventChange(s.world!, s.engine!, s.spaceId, id) : null;
  if (!ch) return null;
  const seconds = lookedAt.look?.set.seconds ?? lookShown(s.world!, changeSubject(s)!).seconds;
  stageClock.setLength(scenePace(ch as unknown as Scene, seconds).total); stageClock.says = null;
  return { ...sceneAt(ch as unknown as Scene, projectChangeLook(s.world!), seconds, stageClock.shown), seconds: stageClock.shown };
}
let shown: { key: string; world: World } | null = null;
/** The map's world while a look is pointed at for the event playing on it, or a look of all changes is designed on one of them. */
export function worldPlayed(s: AppStore, w: World): World {
  if (s.changeOnMap && strikeSubject(s)) return strikeWorld(s, w) ?? w;
  const id = eventPlayed(s), sub = changeSubject(s), look = lookedAt.look ?? (sub && !sub.event ? lookShown(s.world!, sub).look ?? { look: 'clean', set: {} } : null);
  if (!look || !id) return w;
  const key = `${w.revision}|${id}|${JSON.stringify(look)}`;
  if (shown?.key !== key) shown = { key, world: worldWithLook(w, id, look) };
  return shown.world;
}
