// Nuclear strikes on the Looks page (D7007), as border changes are there (change-stage.ts): whose look is designed
// (one strike's, what every new strike gets, or a look's with a name), the stage's own settings, changes of the look,
// and a strike of the map played at its place. What a strike's look is and how it is written: strike-look-commands.ts.
import { store, type AppStore } from './store.ts';
import { STRIKE_LOOK, USUAL_STRIKE, isStrikeLook, projectStrikeLook, setProjectStrikeLook, strikeLookOf, strikeLookWith, strikeOf, strikeSettingsIn, strikeWearer, strikesWearing, wholeStrikeLook, wornStrikeLook, type StrikeLook } from '../domain/strike-look-commands.ts';
import { changeNamedLook, lookNamed, makeLook, ownWay, wearLook, wearersOf, type NamedLook } from '../domain/looks-store.ts';
import { setDisasterLooks } from '../domain/commands.ts';
import { strikeLookAfter, type LookChange } from '../domain/disasters.ts';
import { strikeCount, strikesOn, type DisasterThing } from '../domain/disaster-things.ts';
import { RINGS, type Appearance } from '../domain/disaster-looks.ts';
import { looksUi, setLookScope, strikesInScope } from './disaster-looks-ui.ts';
import { SAMPLE_YIELDS, STRIKE_SAMPLES, timesOfThing, type StrikeSample } from './strike-samples.ts';
import { BACKGROUNDS, type BackgroundId } from './stage-grounds.ts';
import { isSpaceMap } from '../world-model/world-settings.ts';
import { compare, type Instant } from '../core-time/index.ts';
import { stageClock } from './stage-clock.ts';
import { editAll } from './look-edit.ts';
import { partOpen, partTabs } from './looks-parts.ts';
import type { ShotTransitionOptions } from '../render-engine/map-renderer.ts';
import type { World } from '../world-model/world.ts';
import { strikesOfThing } from '../render-engine/disaster-draw.ts';
import { lonLatToScreen, type View } from '../render-engine/camera.ts';

/** Whose look is designed: a strike's, every new strike's (`strike` null), or all that wear a look with a name. */
export interface StrikeSubject { strike: string | null; look?: string }
/** Whether a map takes strikes with looks: a round one. */
export const strikesHere = (s: AppStore): boolean => { const sp = s.world?.get('map_space', s.spaceId); return sp?.kind === 'sphere' && !isSpaceMap(sp); };
export function strikeSubject(s: AppStore): StrikeSubject | null {
  if (!s.world || s.pageNow() !== 'looks' || !strikesHere(s)) return null;
  if (s.selection) return s.selection.kind === 'disaster' && strikeOf(s.world, s.selection.id) ? { strike: s.selection.id } : null;
  if (s.designAll?.startsWith('look:')) { const look = s.designAll.slice(5); return isStrikeLook(lookNamed(s.world, look)) ? { strike: null, look } : null; }
  return s.designAll === 'strikes' ? { strike: null } : null;
}
/** The strikes a change of one goes to: it alone, or those chosen with it. */
export function strikesChosen(id: string): DisasterThing[] {
  // (Another strike than those chosen together: it alone.)
  const all = looksUi.scope === 'chosen' && !looksUi.chosen.has(id) ? [] : strikesInScope(id).filter((th) => !th.look?.flat), own = all.find((th) => th.id === id) ?? strikeOf(store.world!, id);
  return own ? [own, ...all.filter((th) => th.id !== id)] : [];
}
/** Strikes chosen together, one of them shown. */
export function chooseStrikes(id: string, ids: string[]): void {
  looksUi.chosen.clear();
  if (ids.length > 1) for (const x of ids) looksUi.chosen.add(x);
  store.set({ selection: { kind: 'disaster', id }, multi: null, designAll: null });
  setLookScope(ids.length > 1 ? 'chosen' : 'one');
}
/** The sets a strike belongs to: those of its event, those that look the same, all on this map. */
export function strikeSets(s: AppStore, id: string): Array<{ v: string; name: string; ids: string[] }> {
  const w = s.world!, all = strikesOn(w, s.spaceId), me = all.find((th) => th.id === id);
  if (!me) return [];
  const out: Array<{ v: string; name: string; ids: string[] }> = [], sig = (th: DisasterThing) => JSON.stringify(strikeLookOf(th.look)), mine = sig(me), add = (v: string, of: DisasterThing[], name: (n: string) => string) => { if (of.length > 1) out.push({ v, name: name(strikeCount(of).toLocaleString('en')), ids: of.map((th) => th.id) }); };
  const same = all.filter((th) => sig(th) === mine), event = me.eventId ? all.filter((th) => th.eventId === me.eventId) : [];
  if (event.length < all.length) add('event', event, (n) => `All ${n} of "${w.get('event', me.eventId!)?.name ?? ''}"`);
  if (same.length < all.length) add('same', same, (n) => `All ${n} that look the same`);
  add('every', all, (n) => `All ${n} on this map`);
  return out;
}

// ---- The stage's own settings, kept on this computer

interface StrikeSettings { sample: StrikeSample; kt: number; large: boolean; background: Partial<Record<Appearance, BackgroundId>> }
const KEY = 'mapmaker.strikeStage';
export const strikeSettings: StrikeSettings = (() => {
  const first: StrikeSettings = { sample: 'one', kt: 1000, large: true, background: {} };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<StrikeSettings>, back = Object.entries(v.background ?? {}).filter(([, b]) => BACKGROUNDS.some((x) => x.id === b));
    return { sample: STRIKE_SAMPLES.some((x) => x.id === v.sample) ? v.sample! : first.sample, kt: SAMPLE_YIELDS.some(([n]) => n === v.kt) ? v.kt! : first.kt, large: v.large !== false, background: Object.fromEntries(back) };
  } catch { return first; }
})();
export function setStrikeStage(patch: Partial<StrikeSettings>): void {
  if (patch.sample && patch.sample !== strikeSettings.sample) stageClock.restart();
  Object.assign(strikeSettings, patch);
  try { localStorage.setItem(KEY, JSON.stringify(strikeSettings)); } catch { /* kept for this visit */ }
  store.notify();
}
/** What it is shown on: burnt ground is black, so the Realistic look begins on dark grey. */
export const strikeGround = (a: Appearance): BackgroundId => strikeSettings.background[a] ?? (a === 'realistic' ? 'darkgrey' : 'dark');

/** A look the pointer rests on: shown on the stage until it leaves. */
export const strikeLookedAt: { look: StrikeLook | null } = { look: null };

// ---- How it looks now, and whose look it is

/** `before`: a strike kept from before the looks, which has none (`look`: what the press that gives it one would give). */
export interface StrikeShown { look: StrikeLook; before: boolean; worn: NamedLook<StrikeLook> | null; changed: boolean }
export function strikeShown(w: World, sub: StrikeSubject): StrikeShown {
  const mine = lookNamed<StrikeLook>(w, sub.look);
  if (mine) return { look: mine.value, before: false, worn: null, changed: false };
  const th = sub.strike ? strikeOf(w, sub.strike) : null, has = th ? strikeLookOf(th.look) : projectStrikeLook(w), worn = lookNamed<StrikeLook>(w, wornStrikeLook(w, sub.strike)) ?? null;
  return { look: has ?? (th ? strikeLookOf(strikeLookAfter(th, {}))! : USUAL_STRIKE), before: !!th && !has, worn, changed: !!worn && !!has && ownWay(STRIKE_LOOK, worn.value, has) };
}
/** The settings each part holds; *Coming* and *What stays* hold others in a Symbol than in Rings or Realistic. */
const STRIKE_PATHS: Record<string, string[]> = {
  sign: ['sign', 'image', 'size', 'byYield', 'colour', 'disc', 'yieldText'], come: ['arrive', 'arriveSeconds', 'shake', 'flash'], waves: ['waves', 'waveReach', 'waveColour'], play: ['playSeconds', 'larger', 'trueSize'], ball: ['parts.flash', 'parts.fireball', 'fireColour'], shock: ['parts.shock'],
  cloud: ['parts.cloud', 'cloudColour'], ground: ['parts.ground', 'parts.fires'], rings: [...RINGS.flatMap((r) => [`ringsShown.${r.id}`, `ringColours.${r.id}`]), 'ringNames'], line: ['ringWidth', 'ringTint', 'trueSize'], stays: ['stays', 'smoke', 'fallout', 'zone', 'name'],
};
export const strikePaths = (a: Appearance, part: string): string[] => (part === 'come' && a === 'rings' ? ['ringSeconds'] : part === 'stays' && a === 'symbol' ? ['glow', 'faint', ...STRIKE_PATHS.stays] : STRIKE_PATHS[part] ?? []);
/** Whether anything is set by hand in the parts it has: what was set of another ready-made look is kept, and does not count. */
export function strikeByHand(l: StrikeLook): boolean {
  const has = { ...l.extras, ...l.style } as Record<string, unknown>;
  return partTabs(strikeKind(l)).some((p) => strikePaths(l.appearance, p.id).some((path) => { const [k, n] = path.split('.'), v = n ? (has[k] as Record<string, unknown> | undefined)?.[n] : has[k]; return v !== undefined; }));
}
/** What is designed as the head and the strip name it: its look's kind. */
export const strikeKind = (l: StrikeLook) => `strike-${l.appearance}` as const;
/** The part of it that is open; while what stays is, the days after run instead of the seconds. */
export const strikePart = (s: AppStore, l: StrikeLook): string => partOpen(strikeKind(l), s.lookPart);

/** What a change goes to where the strike wears a look: it alone (at first), or all that wear the look. */
let toAll: string | null = null;
const allKey = (sub: StrikeSubject, look: string) => `${sub.strike ?? ''}|${look}`;
export function strikesAll(w: World, sub: StrikeSubject): string | null {
  if (sub.look) return sub.look;
  if (sub.strike && strikesChosen(sub.strike).length > 1) return null;
  const worn = toAll && wornStrikeLook(w, sub.strike);
  return worn && toAll === allKey(sub, worn) ? worn : null;
}
export function setStrikesAll(sub: StrikeSubject, look: string | null): void {
  const to = look && allKey(sub, look);
  if (to !== toAll) { toAll = to; store.notify(); }
}

// ---- A change of the look

const idsOf = (sub: StrikeSubject): string[] => strikesChosen(sub.strike!).map((th) => th.id);
const setNamed = (sub: StrikeSubject, id: string, value: StrikeLook, settings: string[] | 'all'): void => { editAll((w) => changeNamedLook(w, id, value, sub.look ? undefined : { at: strikeWearer(sub.strike), settings })); };
/** Some of it changed, the rest as it is: of the strikes chosen, of what new ones get, or of the look they wear. */
export function changeStrike(sub: StrikeSubject, change: LookChange): void {
  const w = store.world!, all = strikesAll(w, sub);
  if (all) setNamed(sub, all, strikeLookWith(lookNamed<StrikeLook>(w, all)!.value, change), strikeSettingsIn(change));
  // (Of several, one kept from before is given a look only by a look given, not by a setting.)
  else if (sub.strike) { const ids = idsOf(sub), named = change.appearance ? ids : ids.filter((id) => strikeOf(w, id)?.look?.appearance); if (named.length) editAll((x) => setDisasterLooks(x, named, change)); }
  else editAll((x) => setProjectStrikeLook(x, strikeLookWith(projectStrikeLook(x) ?? USUAL_STRIKE, change), wornStrikeLook(x, null)));
}
/** A ready-made look given; what was set of it before is there again. */
export function giveReadyStrike(sub: StrikeSubject, appearance: Appearance): void {
  const all = strikesAll(store.world!, sub);
  if (all || sub.look) changeStrike(sub, { appearance });
  else if (sub.strike) editAll((w) => setDisasterLooks(w, idsOf(sub), { appearance, wears: null }));
  else editAll((w) => setProjectStrikeLook(w, strikeLookWith(projectStrikeLook(w) ?? USUAL_STRIKE, { appearance })));
}
/** A ready-made look with nothing changed. */
export function strikeAsFirst(sub: StrikeSubject, appearance: Appearance): void {
  const l: StrikeLook = { appearance, extras: {}, style: {} }, all = strikesAll(store.world!, sub);
  if (all) setNamed(sub, all, l, 'all'); else if (sub.strike) editAll((w) => setDisasterLooks(w, idsOf(sub), wholeStrikeLook(l, null))); else editAll((w) => setProjectStrikeLook(w, l));
}
/** Strikes kept from before the looks given one: a Symbol, or Rings where they were drawn as rings. */
export function giveFirstLook(ids: string[]): void { editAll((w) => setDisasterLooks(w, ids, {})); }
/** A look of one's own given: to what is designed, or to all that wear the look it wears. */
export function giveNamedStrike(sub: StrikeSubject, id: string): void {
  const w = store.world!, all = strikesAll(w, sub), to = all ? wearersOf(w, all) : sub.strike ? idsOf(sub).map((x) => strikeWearer(x)) : [strikeWearer(null)];
  editAll((x) => wearLook(x, id, to));
  if (all) setStrikesAll(sub, id);
}
/** The look worn, changed to what this one has now: all that wear it follow. */
export function strikeLookToThis(sub: StrikeSubject): void {
  const w = store.world!, { worn, look } = strikeShown(w, sub);
  if (worn) setNamed(sub, worn.id, look, 'all');
}
/** What is set now kept as a look with a name, worn by what was designed. Whether it was made. */
export function newStrikeLook(sub: StrikeSubject, name: string): string | undefined {
  const w = store.world!, value = strikeShown(w, sub).look, ids = sub.strike ? idsOf(sub) : [];
  const id = editAll((x) => { const r = makeLook(x, STRIKE_LOOK, name, value, strikeWearer(sub.strike)); return ids.length > 1 ? { ...r, diffs: [...r.diffs, ...wearLook(x, r.result, ids.slice(1).map((o) => strikeWearer(o))).diffs] } : r; });
  if (id) store.result(`"${lookNamed(store.world!, id)?.name}" is kept, and ${ids.length > 1 ? 'those chosen wear it' : sub.strike ? 'this strike wears it' : 'every new strike gets it'}.`);
  return id;
}
/** What every new strike gets given to all that are on this map. */
export function giveToMap(): void {
  const w = store.world!, l = projectStrikeLook(w) ?? USUAL_STRIKE, wears = wornStrikeLook(w, null), on = strikesOn(w, store.spaceId);
  if (editAll((x) => setDisasterLooks(x, on.map((th) => th.id), wholeStrikeLook(l, wears)))) store.result(`${strikeCount(on) === 1 ? 'The strike' : `All ${strikeCount(on).toLocaleString('en')} strikes`} on this map ${strikeCount(on) === 1 ? 'looks' : 'look'} as new ones do.`, { label: 'Undo', run: () => store.undo() });
}
export const wornByStrikes = (w: World, id: string): { n: number; every: boolean } => strikesWearing(w, wearersOf(w, id));
/** How many wear it, in the words of a look's head. */
export function strikesNote(w: World, id: string): string {
  const { n, every } = wornByStrikes(w, id);
  return n > 1 ? `A change here goes to all ${n.toLocaleString('en')} that wear it${every ? ', and new strikes get it' : ''}.` : n ? `A change here goes to the one that wears it${every ? ', and new strikes get it' : ''}.` : every ? 'Every new strike gets it.' : 'Worn by nothing yet.';
}

// ---- What new strikes get, and the Disasters tool

let placed = '', placedIn: World | null = null;
/** The Disasters tool places with what the project says; what is chosen in the tool is the project's from then on. */
export function followPlaced(): void {
  const w = store.world;
  if (!w) { placedIn = null; return; }
  const now = JSON.stringify(looksUi.place);
  if (placedIn === w && placed !== now && !store.lookingOnly && !store.savingStopped) {
    placed = now;
    const { wears, ...l } = looksUi.place, look = strikeLookOf(l) ?? USUAL_STRIKE;
    if (JSON.stringify(look) !== JSON.stringify(projectStrikeLook(w) ?? USUAL_STRIKE)) store.execute((x) => setProjectStrikeLook(x, look, wears ?? null));
  }
  const l = projectStrikeLook(w) ?? USUAL_STRIKE, wears = wornStrikeLook(w, null), next = { ...l, ...(wears ? { wears } : {}) };
  if (JSON.stringify(looksUi.place) !== JSON.stringify(next)) looksUi.place = structuredClone(next);
  placed = JSON.stringify(looksUi.place); placedIn = w;
}
let sync: string | null = null;
if (typeof window !== 'undefined') store.subscribe(() => {
  const key = store.world ? `${store.world.serial}|${store.world.tableRevision('meta')}|${JSON.stringify(looksUi.place)}` : null;
  if (key === sync) return;
  sync = key;
  followPlaced();
});

// ---- A strike played on the map itself

/** The strikes of the map by their dates. */
const dated = (s: AppStore): Array<{ id: string; t: Instant }> => strikesOn(s.world!, s.spaceId).filter((th) => th.t).map((th) => ({ id: th.id, t: th.t! })).sort((a, b) => compare(a.t, b.t));
let steppedTo: { id: string; t: Instant } | null = null;
/** The strike that plays on the map now: the one chosen, or with nothing chosen the next one at or after the date viewed, else the last. */
export function strikePlayed(s: AppStore): string | null {
  const sub = s.changeOnMap && !s.inHand ? strikeSubject(s) : null;
  if (!sub) return null;
  if (sub.strike) return strikeOf(s.world!, sub.strike)?.t ? sub.strike : null;
  const list = dated(s);
  if (steppedTo && compare(steppedTo.t, s.time) === 0 && list.some((x) => x.id === steppedTo!.id)) return steppedTo.id;
  return (list.find((x) => compare(x.t, s.time) >= 0) ?? list[list.length - 1])?.id ?? null;
}
export function stepStrike(dir: 1 | -1): void {
  const list = dated(store), i = list.findIndex((x) => x.id === strikePlayed(store)), to = i < 0 ? undefined : list[i + dir];
  if (!to) { store.toast(dir > 0 ? 'That is the last strike.' : 'That is the first strike.'); return; }
  steppedTo = to; store.setTime(to.t);
}
/** The look it plays in: the one pointed at, its own, or the one designed. */
const lookPlayed = (s: AppStore, sub: StrikeSubject): StrikeLook => strikeLookedAt.look ?? strikeShown(s.world!, sub).look;
export function strikeOnMap(s: AppStore): { t: Instant; transitions: ShotTransitionOptions; seconds: number } | null {
  const id = strikePlayed(s), th = id ? strikeOf(s.world!, id) : null;
  if (!th?.t) return null;
  const sub = strikeSubject(s)!, look = lookPlayed(s, sub), times = timesOfThing(th, look, strikePart(s, look) === 'stays');
  stageClock.setLength(times.length); stageClock.says = times.says ?? null;
  return { ...times.at(stageClock.shown), seconds: stageClock.shown };
}
let shown: { key: string; world: World } | null = null;
/** The map's world while a strike plays in a look that is not its own: one pointed at, or the one designed for new strikes. */
export function strikeWorld(s: AppStore, w: World): World | null {
  const id = strikePlayed(s), sub = strikeSubject(s);
  if (!id || !sub) return null;
  if (sub.strike && !strikeLookedAt.look) return w;
  const look = lookPlayed(s, sub), key = `${w.serial}|${w.revision}|${id}|${JSON.stringify(look)}`;
  if (shown?.key !== key) { const world = w.lookCopy(); setDisasterLooks(world, [id], wholeStrikeLook(look, null)); shown = { key, world }; }
  return shown.world;
}

// ---- Strikes pressed, drawn a box round, and those that wear a look

/** The moment whose strikes are seen on the map: the one played there (of a brushed attack, those fallen by then), else the date viewed. */
export const strikeDate = (): Instant => { const at = store.world ? strikeOnMap(store)?.t : null; return at && compare(at, store.time) > 0 ? at : store.time; };
/** Every strike of the map that has struck by then with a place in the box (a brushed attack: one of its strikes). */
export function strikesInBox(view: View, rect: [number, number, number, number]): string[] {
  const x0 = Math.min(rect[0], rect[2]) - 6, x1 = Math.max(rect[0], rect[2]) + 6, y0 = Math.min(rect[1], rect[3]) - 6, y1 = Math.max(rect[1], rect[3]) + 6, t = strikeDate();
  return strikesOn(store.world!, store.spaceId).filter((th) => {
    if (!th.t || compare(th.t, t) > 0) return false;
    const s = strikesOfThing(th);
    for (let j = 0; j < s.n; j++) { const q = lonLatToScreen(view, s.lon[j], s.lat[j]); if (q && q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1) return true; }
    return false;
  }).map((th) => th.id);
}
/** Shift and a drag while strikes are designed: those in the box chosen together. Whether the box was for strikes. */
export function boxStrikes(view: View, rect: [number, number, number, number]): boolean {
  if (!strikeSubject(store)) return false;
  const ids = strikesInBox(view, rect), now = store.selection?.kind === 'disaster' ? store.selection.id : '';
  if (ids.length) chooseStrikes(ids.includes(now) ? now : ids[0], ids);
  return true;
}
/** Who wears a look, in words: "12 strikes", "every new strike". */
export function wornStrikes(w: World, id: string, short = false): string {
  const { n, every } = wornByStrikes(w, id), all = [...(n ? [`${n.toLocaleString('en')} strike${n === 1 ? '' : 's'}`] : []), ...(every ? ['every new strike'] : [])];
  return (short ? all[0] : all.join(', ')) || 'not used';
}
