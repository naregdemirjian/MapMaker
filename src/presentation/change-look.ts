// How border changes look, for the whole project and for one event (D7003): a ready-made look (sequence.ts
// TRANSITION_LOOKS) and what was set by hand over it. The project's lies in the `meta` table ('change_look'), an
// event's in its presentation settings (`look`, `lookSet`). Beside either may stand whose look it is (`wears`, D7004;
// domain/change-look-commands.ts). Pure. The map's renderer asks here for every map, film
// and stage alike; a project with neither is drawn as before.
import type { World } from '../world-model/world.ts';
import type { CompiledTransition } from '../temporal-engine/engine.ts';
import { TRANSITION_LOOKS, DEFAULT_TRANSITIONS, eventTransitionLook, type ShotTransitions } from './sequence.ts';

type Front = ShotTransitions['front'];
/** What can be set of a change's look. */
export interface ChangeSet extends Partial<Pick<ShotTransitions, 'style' | 'easing' | 'seconds' | 'roughness' | 'soft' | 'wake' | 'terrain' | 'wakeColor' | 'wakeLong'>> { front?: Partial<Front> }
/** A look as kept: the ready-made one it comes from, and what is set over it. */
export interface ChangeLook { look: string; set: ChangeSet }
/** A look with every part of it worked out. */
export type FullLook = Required<Pick<ShotTransitions, 'style' | 'easing' | 'seconds' | 'roughness' | 'soft' | 'wake' | 'terrain'>> & { wakeColor?: string; wakeLong?: number; front: Front };

const isColour = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const within = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : undefined);
const one = <T extends string>(v: unknown, of: readonly T[]) => (of.includes(v as T) ? (v as T) : undefined);
const bare = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** Settings read from a file: what cannot be read is left out. */
export function changeSetOf(v: unknown): ChangeSet {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, f = (o.front && typeof o.front === 'object' ? o.front : null) as Record<string, unknown> | null;
  const front = f && bare<Partial<Front>>({
    show: typeof f.show === 'boolean' ? f.show : undefined, color: f.color === 'auto' || isColour(f.color) ? f.color : undefined, width: within(f.width, 0, 40), glow: within(f.glow, 0, 80),
    dash: one(f.dash, ['solid', 'dashed', 'dotted']), glowColor: isColour(f.glowColor) ? f.glowColor : undefined, border: f.border === false ? false : undefined,
  });
  return bare<ChangeSet>({
    style: one(o.style, ['border', 'advance', 'dissolve', 'fade']), easing: one(o.easing, ['linear', 'smooth', 'in', 'out']), seconds: within(o.seconds, 0.05, 120),
    roughness: within(o.roughness, 0, 1), soft: within(o.soft, 0, 1), wake: within(o.wake, 0, 1), terrain: within(o.terrain, 0, 1),
    wakeColor: isColour(o.wakeColor) ? o.wakeColor : undefined, wakeLong: within(o.wakeLong, 0.2, 3), front: front && Object.keys(front).length ? front : undefined,
  });
}

/** Every part of a look. */
export function fullLook(l: ChangeLook | null): FullLook {
  const p = (TRANSITION_LOOKS.find((x) => x.id === l?.look) ?? TRANSITION_LOOKS[0]).set, s = l?.set ?? {};
  return { style: 'border', easing: 'smooth', seconds: DEFAULT_TRANSITIONS.seconds, roughness: 0, soft: 0, wake: 0, terrain: 0, ...p, ...s, front: { ...DEFAULT_TRANSITIONS.front, ...p.front, ...s.front } };
}

/** A look with something set by hand; what is as the ready-made look has it is not kept. */
export function withSet(l: ChangeLook, patch: ChangeSet): ChangeLook {
  const plain = fullLook({ look: l.look, set: {} });
  const front = { ...l.set.front, ...patch.front }, set: ChangeSet = { ...l.set, ...patch, front };
  for (const k of Object.keys(front) as Array<keyof Front>) if (front[k] === undefined || front[k] === plain.front[k]) delete front[k];
  if (front.dash === 'solid') delete front.dash;
  if (front.border) delete front.border;
  if (!Object.keys(front).length) delete set.front;
  for (const k of Object.keys(set) as Array<keyof ChangeSet>) if (k !== 'front' && (set[k] === undefined || set[k] === plain[k])) delete set[k];
  return { look: l.look, set };
}

const parse = (v: string | null | undefined): Record<string, unknown> | null => { try { const o = v ? JSON.parse(v) : null; return o && typeof o === 'object' ? o : null; } catch { return null; } };

const projects = new WeakMap<World, { revision: number; look: ChangeLook | null }>();
/** The look of every change without its own, for the whole project (null: none set). */
export function projectChangeLook(world: World): ChangeLook | null {
  const revision = world.tableRevision('meta');
  let kept = projects.get(world);
  if (!kept || kept.revision !== revision) {
    const o = parse(world.get('meta', 'change_look')?.value);
    projects.set(world, (kept = { revision, look: o && TRANSITION_LOOKS.some((l) => l.id === o.look) ? { look: o.look as string, set: changeSetOf(o.set) } : null }));
  }
  return kept.look;
}

/** An event's own look (null: none). `whole`: given since D7003, so that it is the movement too of changes recorded with one. */
export function eventChangeLook(presentation: string | null | undefined): (ChangeLook & { whole: boolean }) | null {
  const look = eventTransitionLook(presentation);
  if (!look) return null;
  const set = parse(presentation)?.lookSet;
  return { look, set: changeSetOf(set), whole: !!set && typeof set === 'object' };
}

/** Whether a shot has no look of its own: the clean one it starts with, never chosen for it. */
export const followsProject = (tr: Pick<ShotTransitions, 'look' | 'lookOwn'>): boolean => !tr.lookOwn && (tr.look === undefined || tr.look === 'clean');

/** A look chosen for one shot, where it was not the whole project's: marked its own; a ready-made one brings nothing over of what was set before. */
export function shotOwnLook(tr: ShotTransitions): ShotTransitions {
  if (tr.look === 'custom') return { ...tr, lookOwn: true };
  const { dash: _d, glowColor: _g, border: _b, ...front } = tr.front, { wakeColor: _w, wakeLong: _l, wears: _n, ...rest } = tr;
  return { ...rest, front, lookOwn: true };
}

/** A shot's changes with the project's look laid in where the shot has none of its own. */
export function withProjectLook<T extends ShotTransitions>(world: World, tr: T): T {
  if (!followsProject(tr)) return tr;
  const l = projectChangeLook(world);
  if (!l) return tr;
  const { seconds, ...f } = fullLook(l);
  return { ...tr, ...f, look: Object.keys(l.set).some((k) => k !== 'seconds') ? 'custom' : l.look, ...(l.set.seconds && tr.seconds === DEFAULT_TRANSITIONS.seconds ? { seconds } : {}) };
}

/**
 * How a change recorded with a movement of its own moves instead, because of a look given since D7003: its event's
 * look; else the project's, for one recorded as the plain advancing front (a fade or an expansion was asked for).
 */
export function movedAs(own: (ChangeLook & { whole: boolean }) | undefined, project: ChangeLook | null, was: CompiledTransition): CompiledTransition | null {
  const l = own ? (own.whole ? own : null) : project && (was.style === 'border' || was.style === 'wipe') ? project : null;
  if (!l) return null;
  const f = fullLook(l);
  return f.style === was.style ? { ...was, easing: f.easing, shot: true } : { style: f.style, origin: null, maxDist: 0, easing: f.easing, angle: 0, shot: true };
}
