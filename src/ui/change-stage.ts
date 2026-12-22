// Border changes on the Looks page's stage (D7003): whose changes are designed (the whole project's, or one event's),
// whether the stage shows them alone or the map plays them, and how the stage is set (the example, its colours, its
// background: kept on this computer, no part of the project).
import { store, type AppStore } from './store.ts';
import * as cl from '../domain/change-look-commands.ts';
import { setEventScreenSeconds } from '../domain/commands.ts';
import { projectChangeLook, withSet, type ChangeLook, type ChangeSet } from '../presentation/change-look.ts';
import { isSpaceMap } from '../world-model/world-settings.ts';
import { stageClock } from './stage-clock.ts';
import { editAll } from './look-edit.ts';
import { SAMPLES, SAMPLE_COLOURS, eventChange, lookNow, scenePace, sceneAt, worldWithLook, type SampleId, type Scene } from './look-samples.ts';
import type { Instant } from '../core-time/index.ts';
import type { ShotTransitionOptions } from '../render-engine/map-renderer.ts';
import type { World } from '../world-model/world.ts';

/** Whose border changes are designed on the Looks page now: an event's (one that changes borders of this map), the project's, or none. */
export function changeSubject(s: AppStore): { event: string | null } | null {
  if (!s.world || !s.engine || s.pageNow() !== 'looks' || isSpaceMap(s.world.get('map_space', s.spaceId))) return null;
  if (s.selection) return s.selection.kind === 'event' && eventChange(s.world, s.engine, s.spaceId, s.selection.id) ? { event: s.selection.id } : null;
  return s.designAll === 'changes' ? { event: null } : null;
}
/** Whether the stage shows them alone, the map out of sight and not drawn. */
export const stageShown = (s: AppStore): boolean => !s.changeOnMap && !!changeSubject(s);
/** Escape's: the stage left for the map. */
export function leaveStage(): boolean { if (!stageShown(store)) return false; store.set({ changeOnMap: true }); return true; }

/** The stage's backgrounds; `map`: a pale sea, with the real land under an event's change. */
export const BACKGROUNDS = [
  { id: 'dark', name: 'Near-black', color: '#17181b' }, { id: 'black', name: 'Black', color: '#000000' }, { id: 'grey', name: 'Grey', color: '#6f7277' }, { id: 'white', name: 'White', color: '#ffffff' }, { id: 'map', name: 'Pale map', color: '#c9d8df' },
] as const;
export const PALE_LAND = '#ece8dc';
export type BackgroundId = (typeof BACKGROUNDS)[number]['id'];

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

/** A ready-made look the pointer rests on: shown on the stage until it leaves. */
export const lookedAt: { look: ChangeLook | null } = { look: null };

// ---- A change of the look

/** Changes the look of an event or of the project; an event without one of its own starts from the project's. */
export function setLook(event: string | null, look: ChangeLook | null): void {
  editAll((w) => (event ? cl.setEventChangeLook(w, event, look) : cl.setProjectChangeLook(w, look)));
}
/** One setting changed, the rest as it is. */
export function changeLook(event: string | null, patch: ChangeSet): void {
  const now = lookNow(store.world!, event).look ?? { look: 'clean', set: {} };
  // (Mountains matter only where there are some: the example that has them.)
  if (!event && patch.terrain && stageSettings.sample !== 'mountains') setStage({ sample: 'mountains' });
  setLook(event, withSet(now, patch));
}
/** How long a change takes on screen: the project's, or an event's own time (D92). */
export function changeSeconds(event: string | null, seconds: number | null): void {
  if (event) editAll((w) => setEventScreenSeconds(w, event, seconds)); else changeLook(null, { seconds: seconds ?? undefined });
}

// ---- An event's change played on the map itself

/** While an event's change plays on the map: the moment, the way it is drawn at, and how far it has played, by which the
 *  renderer tells one picture of the same date from the next (else null: the date viewed, as recorded). */
export function playedOnMap(s: AppStore): { t: Instant; transitions: ShotTransitionOptions; seconds: number } | null {
  if (!s.changeOnMap || s.selection?.kind !== 'event') return null;
  const sub = changeSubject(s), ch = sub?.event ? eventChange(s.world!, s.engine!, s.spaceId, sub.event) : null;
  if (!sub?.event || !ch) return null;
  const { seconds } = lookNow(s.world!, sub.event);
  stageClock.setLength(scenePace(ch as unknown as Scene, seconds).total);
  return { ...sceneAt(ch as unknown as Scene, projectChangeLook(s.world!), seconds, stageClock.shown), seconds: stageClock.shown };
}
let shown: { key: string; world: World } | null = null;
/** The map's world while a ready-made look is pointed at for the event playing on it. */
export function worldPlayed(s: AppStore, w: World): World {
  const look = lookedAt.look, id = s.selection?.kind === 'event' ? s.selection.id : null;
  if (!look || !id) return w;
  const key = `${w.revision}|${id}|${JSON.stringify(look)}`;
  if (shown?.key !== key) shown = { key, world: worldWithLook(w, id, look) };
  return shown.world;
}
