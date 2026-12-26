// (D1200) Which look each world on the globe wears, as the project has it (domain/globe-look.ts), and a change of it on its way
// there. A map made since each world has its own is plain until it is given a look. One made before, while it has none, wears the one
// look this computer had for every world (`before`): so nothing changes by itself; the first change makes it that world's own,
// whole. A body without a map is plain, a planet of the real solar system as before, until it is given one.
import { store } from './store.ts';
import { lookOfBody, lookOfMap, setWorldLook, startsPlain, type LookPlace } from '../domain/globe-look.ts';
import { cleanWorldLook, PLAIN_LOOK, WORLD_LOOK_KEYS, worldLookOf, type WorldLook } from '../globe3d/settings.ts';
import type { Row } from '../globe3d/system-view.ts';

/** The one look this computer had for every world before each had its own (globe-state.ts reads it, and keeps it as it was). */
let before: Readonly<WorldLook> = PLAIN_LOOK;
export const lookBefore = (): Readonly<WorldLook> => before;
export function wornBefore(look: Readonly<WorldLook>): void { before = look; }

/** A world to be dressed: its own map (null: it has none); the map of the system it is in, and its number (or, of the real planets, its name) there. */
export interface Dressed { map: string | null; system?: string | null; body?: number | string; name: string; real?: boolean }
/** Its look, where a change of it is kept, and whether it is still the one all worlds shared on this computer. */
export interface Dress { look: Readonly<WorldLook>; at: LookPlace; shared: boolean }

export const sameLook = (a: Readonly<WorldLook>, b: Readonly<WorldLook>): boolean => a === b || WORLD_LOOK_KEYS.every((k) => a[k] === b[k]);

/** What a world wears. */
export function dressOf(q: Dressed): Dress | null {
  const w = store.world, map = q.map ? w?.get('map_space', q.map) : undefined, system = q.system ? w?.get('map_space', q.system) : undefined;
  const at: LookPlace | null = map ? { map: map.id, name: q.name } : system && q.body !== undefined ? { map: system.id, body: q.body, name: q.name } : null;
  if (!at) return null;
  const own = (map ? lookOfMap(map) : null) ?? (system && q.body !== undefined ? lookOfBody(system, q.body) : null), shared = !own && (map ? !startsPlain(map) : !!q.real);
  return { look: own ?? (shared ? before : PLAIN_LOOK), at, shared };
}
/** ...and a world of a system of the user's own, by its row in the list (null: a star). A map that the globe cannot wear is not the look's place. */
export const dressOfRow = (system: string, r: Pick<Row, 'id' | 'name' | 'kind' | 'map' | 'worn'>): Dress | null => (r.kind === 'star' ? null : dressOf({ map: r.worn ? r.map : null, system, body: r.id, name: r.name }));

// ---------------------------------------------------------------- a change on its way
/** (A slider is dragged: seen at once, kept as one step when it is let go.) */
let trying: { project: string | null; at: LookPlace; was: Readonly<WorldLook>; raw: WorldLook; look: WorldLook } | null = null;
let timer = 0;
const place = (at: LookPlace) => `${at.map}|${at.body ?? ''}`;
/** (Whether the mouse is pressed: a slider pressed jumps there before it is the page's chosen thing.) */
let pressed = false;
if (typeof window !== 'undefined') for (const [e, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]] as const) window.addEventListener(e, () => { pressed = on; }, true);

/** The look as it is being changed, where a change of that world's is on its way. */
export const asTried = (d: Dress): Readonly<WorldLook> => (trying && place(trying.at) === place(d.at) ? trying.look : d.look);

/** Something of a world's look changed: seen at once (the caller draws it); kept when the hand lets go of what it holds, or it has rested. */
export function tryLook(d: Dress, patch: Partial<WorldLook>, refused: () => void): void {
  if (trying && place(trying.at) !== place(d.at)) keepTried(refused);
  trying ??= { project: store.projectId, at: d.at, was: d.look, raw: { ...worldLookOf(d.look) }, look: worldLookOf(d.look) };
  // (Cleaned from what was asked for: the rings' outer edge, moved on by the inner one, comes back with it.)
  trying.raw = { ...trying.raw, ...patch };
  trying.look = cleanWorldLook(trying.raw);
  window.clearTimeout(timer);
  // (A slider, a number or a colour in the hand is kept at its release, which the page says as a change, or when it has rested; a tick, a choice, a reset at once.)
  const held = typeof document === 'undefined' ? null : document.activeElement;
  if (!pressed && !(held instanceof HTMLInputElement && held.type !== 'checkbox' && held.type !== 'radio')) { keepTried(refused); return; }
  if (!heard) { heard = () => keepTried(refused); window.addEventListener('change', heard); }
  const rested = () => { if (pressed) timer = window.setTimeout(rested, 1200); else keepTried(refused); };
  timer = window.setTimeout(rested, 1200);
}
let heard: (() => void) | null = null;
/** ...kept in the project now, one step of Undo. `refused`: it was not taken (the project is open to be looked at only). */
export function keepTried(refused: () => void): void {
  const t = trying;
  window.clearTimeout(timer);
  if (heard) { window.removeEventListener('change', heard); heard = null; }
  if (!t) return;
  trying = null;
  if (sameLook(t.look, t.was)) { refused(); return; }
  if (t.project !== store.projectId || !store.world?.get('map_space', t.at.map) || !store.did((x) => setWorldLook(x, t.at, t.look, t.was))) refused();
}
