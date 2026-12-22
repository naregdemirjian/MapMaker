// How border changes look: the project's own look for every change without one, and an event's (D7003;
// presentation/change-look.ts); and looks of changes with names (D7004), worn by events, shots and the whole project.
// Each command is one undo step.
import { run, type CommandResult } from './commands.ts';
import { lookKind, lookNamed, type NamedLook, type Wearer } from './looks-store.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { DEFAULT_TRANSITIONS, TRANSITION_LOOKS, eventScreenSeconds, shotTransitions, withTransitionLook, type ShotSettings, type ShotTransitions } from '../presentation/sequence.ts';
import { changeSetOf, eventChangeLook, fullLook, projectChangeLook, shotOwnLook, withSet, type ChangeLook, type ChangeSet } from '../presentation/change-look.ts';
import type { World } from '../world-model/world.ts';

const PROJECT: Wearer = { on: 'project', id: '' };
/** The event as what wears a look; none: the whole project, for every change without its own. */
export const changeWearer = (event: string | null): Wearer => (event ? { on: 'event', id: event } : PROJECT);

const markIn = (json: string | null | undefined): string | null => { if (!json?.includes('"wears"')) return null; const v = parseJSON<{ wears?: unknown } | null>(json, null)?.wears; return typeof v === 'string' ? v : null; };
const shotOf = (w: World, id: string): ShotSettings | null => parseJSON<ShotSettings | null>(w.get('sequence', id)?.settings ?? '', null);
const projectRow = (look: ChangeLook, wears: string | null) => JSON.stringify(wears ? { look: look.look, set: look.set, wears } : { look: look.look, set: look.set });

/** What can be set of a change's look, each by one name (front's own as `front.width`). */
function settingsOf(l: ChangeLook): Record<string, unknown> {
  const { front, seconds: _s, ...rest } = fullLook(l);
  // (`seconds` undefined: the look says nothing of how long, and a change keeps its own time.)
  return { ...rest, wakeColor: rest.wakeColor ?? 'line', wakeLong: rest.wakeLong ?? 1, seconds: l.set.seconds,
    ...Object.fromEntries(Object.entries({ ...front, dash: front.dash ?? 'solid', glowColor: front.glowColor ?? 'line', border: front.border ?? true }).map(([k, v]) => [`front.${k}`, v])) };
}
/** The settings a patch of a look sets, by the same names. */
export const settingsIn = (p: ChangeSet): string[] => Object.keys(p).flatMap((k) => (k === 'front' ? Object.keys(p.front!).map((f) => `front.${f}`) : [k]));
/** A look with some of it set; how long it takes kept as it is said, the usual time too. */
export function lookWith(l: ChangeLook, patch: ChangeSet): ChangeLook {
  const { seconds: was, ...set } = l.set, { seconds: to, ...rest } = patch, seconds = 'seconds' in patch ? to : was, next = withSet({ look: l.look, set }, rest);
  return seconds === undefined ? next : { look: next.look, set: { ...next.set, seconds } };
}

/** The look of border changes, as a look with a name. */
export const CHANGE_LOOK = lookKind<ChangeLook>({
  id: 'change',
  clean: (v) => { const o = v as Partial<ChangeLook> | null; return o && TRANSITION_LOOKS.some((l) => l.id === o.look) ? { look: o.look!, set: changeSetOf(o.set) } : null; },
  settings: settingsOf,
  over(v, some) {
    const front: Record<string, unknown> = {}, rest: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(some)) { const val = x === 'line' ? undefined : x; if (k.startsWith('front.')) front[k.slice(6)] = val; else rest[k] = val; }
    return lookWith(v, { ...rest, ...(Object.keys(front).length ? { front } : {}) } as ChangeSet);
  },
  marked(w) {
    const out: Array<{ at: Wearer; look: string }> = [], add = (at: Wearer, look: string | null) => { if (look) out.push({ at, look }); };
    add(PROJECT, markIn(w.get('meta', 'change_look')?.value));
    for (const e of w.rows('event')) add({ on: 'event', id: e.id }, markIn(e.presentation));
    for (const q of w.rows('sequence')) if (q.settings.includes('"wears"')) add({ on: 'shot', id: q.id }, shotOf(w, q.id)?.transitions?.wears ?? null);
    return out;
  },
  read(w, at) {
    if (at.on === 'project') return projectChangeLook(w);
    if (at.on === 'event') {
      const p = w.get('event', at.id)?.presentation, l = eventChangeLook(p), seconds = eventScreenSeconds(p);
      return l && { look: l.look, set: seconds === null ? l.set : { ...l.set, seconds } };
    }
    const shot = shotOf(w, at.id);
    if (!shot) return null;
    const tr = shotTransitions(shot), base = tr.look && tr.look !== 'custom' ? tr.look : lookNamed<ChangeLook>(w, tr.wears)?.value.look ?? 'clean';
    const { style, easing, roughness, soft, wake, terrain, wakeColor, wakeLong, front } = tr;
    return lookWith({ look: base, set: {} }, { style, easing, roughness, soft, wake, terrain, wakeColor, wakeLong, front, seconds: tr.seconds === DEFAULT_TRANSITIONS.seconds ? undefined : tr.seconds });
  },
  write(tx, at, v, look) {
    const w = tx.world, was = lookNamed<ChangeLook>(w, wornLook(w, at))?.value.set.seconds;
    if (at.on === 'project') {
      const had = w.get('meta', 'change_look'), value = v && projectRow(v, look);
      if (!value) { if (had) tx.remove('meta', 'change_look'); } else if (!had) tx.insert('meta', { key: 'change_look', value }); else if (had.value !== value) tx.update('meta', { key: 'change_look', value });
    } else if (at.on === 'event') {
      const e = w.get('event', at.id);
      if (!e) return;
      const p = parseJSON<Record<string, unknown>>(eventLookIn(e.presentation, v, look), {}) ?? {}, own = eventScreenSeconds(e.presentation);
      // (Nothing of its own again: a time that came with the look goes with it. One without a look till now keeps its time where the look says none.)
      const seconds = v ? v.set.seconds ?? (eventChangeLook(e.presentation) ? undefined : own) : own;
      if (seconds === undefined || seconds === null || (!v && seconds === was)) delete p.screen; else p.screen = { seconds };
      const presentation = JSON.stringify(p);
      if (presentation !== e.presentation) tx.patch('event', at.id, { presentation });
    } else {
      const shot = shotOf(w, at.id);
      if (!shot) return;
      const tr = shotTransitions(shot);
      let next: ShotTransitions;
      if (v) next = { ...bare(tr), ...fullLook(v), look: Object.keys(v.set).some((k) => k !== 'seconds') ? 'custom' : v.look, lookOwn: true, ...(look ? { wears: look } : {}) };
      else { const { lookOwn: _o, ...plain } = shotOwnLook(withTransitionLook(tr, 'clean')); next = { ...plain, seconds: tr.seconds === was ? DEFAULT_TRANSITIONS.seconds : tr.seconds }; }
      tx.patch('sequence', at.id, { settings: JSON.stringify({ ...shot, transitions: next }) });
    }
  },
  words: (n) => (n === 1 ? 'event' : 'events'),
  nameOf: (w, at) => (at.on === 'event' ? `"${w.get('event', at.id)?.name ?? ''}"` : at.on === 'shot' ? `the shot "${w.get('sequence', at.id)?.name ?? ''}"` : 'the whole map\'s changes'),
});
/** A shot's changes without what only some looks have. */
const bare = (tr: ShotTransitions): ShotTransitions => { const { wakeColor: _w, wakeLong: _l, wears: _n, ...rest } = tr; return rest as ShotTransitions; };

/** The look with a name that a thing wears, by its id (null: none, or one no longer there). */
export function wornLook(w: World, at: Wearer): string | null {
  const id = at.on === 'project' ? markIn(w.get('meta', 'change_look')?.value) : at.on === 'event' ? markIn(w.get('event', at.id)?.presentation) : shotOf(w, at.id)?.transitions?.wears ?? null;
  return lookNamed(w, id)?.kind === 'change' ? id : null;
}
/** The same for a shot's changes at hand: its look, and whether something of it is the shot's own. */
export function shotWears(w: World, shotId: string): { look: NamedLook<ChangeLook>; own: string[] } | null {
  const look = lookNamed<ChangeLook>(w, wornLook(w, { on: 'shot', id: shotId })), has = look && CHANGE_LOOK.read(w, { on: 'shot', id: shotId });
  if (!look || !has) return null;
  const a = settingsOf(look.value), b = settingsOf(has);
  return { look, own: Object.keys(a).filter((k) => a[k] !== undefined && a[k] !== b[k]) };
}

/** A look in words: "Blitz, changed"; with a name "Slow advance". */
const named = (w: World, l: ChangeLook, wears: string | null) => {
  const mine = lookNamed<ChangeLook>(w, wears);
  return mine ? `${mine.name}, changed` : `${TRANSITION_LOOKS.find((x) => x.id === l.look)?.name ?? ''}${Object.keys(l.set).length ? ', changed' : ''}`;
};

/** The look of every change without its own (null: as before any was set). `wears`: the look with a name it comes from. */
export function setProjectChangeLook(world: World, look: ChangeLook | null, wears: string | null = null): CommandResult {
  const key = 'change_look', had = world.get('meta', key);
  return run(world, look ? `Border changes look ${named(world, look, wears)}` : 'Border changes look as at first', (tx) => {
    if (!look) { if (had) tx.remove('meta', key); return; }
    const value = projectRow(look, wears);
    if (had?.value === value) return;
    if (had) tx.update('meta', { key, value }); else tx.insert('meta', { key, value });
  });
}

/** An event's presentation settings with a look of its own (null: without). */
export function eventLookIn(presentation: string, look: ChangeLook | null, wears: string | null = null): string {
  const { look: _look, lookSet: _set, wears: _wears, ...rest } = parseJSON<Record<string, unknown>>(presentation, {}) ?? {};
  if (!look) return JSON.stringify(rest);
  // (How long an event's changes take is its own `screen`, D92.)
  const { seconds: _seconds, ...lookSet } = look.set;
  return JSON.stringify({ ...rest, look: look.look, lookSet, ...(wears ? { wears } : {}) });
}

/** One event's own look (null: the project's again). A time on screen that came with the look it wore goes with that. */
export function setEventChangeLook(world: World, id: string, look: ChangeLook | null, wears: string | null = null): CommandResult {
  const e = world.get('event', id);
  if (!e) throw new Error('That event no longer exists.');
  const seconds = eventScreenSeconds(e.presentation), was = lookNamed<ChangeLook>(world, wornLook(world, changeWearer(id))), gone = !wears && seconds !== null && seconds === was?.value.set.seconds;
  let presentation = eventLookIn(e.presentation, look, wears);
  if (gone) { const { screen: _s, ...rest } = parseJSON<Record<string, unknown>>(presentation, {}) ?? {}; presentation = JSON.stringify(rest); }
  return run(world, look ? `"${e.name}" looks ${named(world, look, wears)}` : `"${e.name}" looks as the whole project's changes`, (tx) => { if (presentation !== e.presentation) tx.patch('event', id, { presentation }); });
}
