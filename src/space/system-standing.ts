// What a star system of a galaxy can be beside "held" (D3054): occupied (it is one power's, another holds it now), disputed (a rival
// claims it too), in a sphere of influence (it leans to a power without being its ground). Kept on the change that says who holds it,
// with one word more (temporal-engine/engine.ts `SystemIntent`), so it is dated as that is; `entity` stays who holds it now, which is
// all that the 3D and an older version read. The 2D map draws them (galaxy-map-borders.ts).
import { compare, type Instant } from '../core-time/index.ts';
import { pairKey } from '../star-borders/settings.ts';
import type { Engine, SystemIntent, SystemStep } from '../temporal-engine/engine.ts';
import type { World } from '../world-model/world.ts';
import type { Tie, TieKind } from './galaxy-map-parts.ts';
import type { Holding } from './space-renderer.ts';

export type StandingKind = 'occupied' | 'disputed' | 'sphere';
/** What it is, and with whom: whose it is that another occupies; who claims it too; to whom it leans. */
export interface Standing { kind: StandingKind; other: string }
/** Who holds a system ('': nobody), and what it is beside that. */
export interface Held { entity: string; standing: Standing | null }
const WORDS = { occupied: 'owner', disputed: 'rival', sphere: 'sphere' } as const, KINDS = Object.keys(WORDS) as StandingKind[];

/** What a change (or a step of the history) says of a system. A word that makes no sense there is no standing: nobody can occupy or dispute what nobody holds, nor lean to who holds it. */
export function heldBy(s: Pick<SystemIntent | SystemStep, 'entity' | 'owner' | 'rival' | 'sphere'>): Held {
  const kind = KINDS.find((k) => { const other = s[WORDS[k]]; return !!other && other !== s.entity && (k === 'sphere' || !!s.entity); }); return { entity: s.entity, standing: kind ? { kind, other: s[WORDS[kind]]! } : null };
}
/** The same as a change keeps it. */
export const asKept = (h: Held): Pick<SystemIntent, 'entity' | 'owner' | 'rival' | 'sphere'> => ({ entity: h.entity, ...(h.standing ? { [WORDS[h.standing.kind]]: h.standing.other } : {}) });
/** Whose a system is: its ground on the 2D map is theirs. */
export const ownerOf = (h: Held): string => (h.standing?.kind === 'occupied' ? h.standing.other : h.entity);

/** What a system becomes when `power` ('': nobody) is to hold it, to occupy it, to claim it too, or to have it lean to them; null: that makes no sense for it. It has one standing at a time. */
export function standAs(now: Held, as: 'held' | StandingKind, power: string): Held | null {
  const { entity, standing } = now, owner = ownerOf(now);
  if (as === 'held') return { entity: power, standing: null };
  // (the owner of an occupied system who takes it back, or "nobody" occupies it: it is held as before)
  if (as === 'occupied') return !power || power === owner ? (standing?.kind === 'occupied' ? { entity: owner, standing: null } : null) : owner ? { entity: power, standing: { kind: as, other: owner } } : null;
  if (!power) return standing?.kind === as ? { entity, standing: null } : null; if (power === entity || (as === 'disputed' && !entity)) return null;
  return { entity, standing: { kind: as, other: power } };
}

const last = (steps: readonly SystemStep[], t: Instant): number => { let k = -1; for (let lo = 0, hi = steps.length - 1; lo <= hi;) { const m = (lo + hi) >> 1; if (compare(steps[m].t, t) <= 0) { k = m; lo = m + 1; } else hi = m - 1; } return k; };
/** What a system is at a date. */
export function heldAt(engine: Engine, spaceId: string, star: number, t: Instant): Held { const steps = engine.systemSteps(spaceId, star), k = last(steps, t); return k < 0 ? { entity: '', standing: null } : heldBy(steps[k]); }

/** What there is on a 2D map at a date beside "held": of each system what it is and who holds it; the holdings as the grounds have them (an occupied system is its owner's, since when it was theirs); what is between two powers; the powers named in any of it. */
export interface MapStands { stands: ReadonlyMap<number, Held>; holdings: ReadonlyMap<number, Holding>; ties: readonly Tie[]; named: ReadonlyMap<string, { name: string; colour: string }> }
export function standsAt(world: World, engine: Engine, spaceId: string, t: Instant, holdings: ReadonlyMap<number, Holding>): MapStands {
  const stands = new Map<number, Held>(), named = new Map<string, { name: string; colour: string }>(), name = (id: string): void => { const e = !id || named.has(id) ? undefined : world.get('entity', id); if (e) named.set(id, { name: engine.nameAt(id, t) ?? e.name, colour: e.color }); }; let own: Map<number, Holding> | null = null;
  for (const star of engine.systemStars(spaceId)) {
    const steps = engine.systemSteps(spaceId, star), k = last(steps, t); if (k < 0) continue; const h = heldBy(steps[k]); if (!h.standing) continue; name(h.standing.other); const e = named.get(h.standing.other); if (!e) continue;
    name(h.entity); stands.set(star, h); if (h.standing.kind !== 'occupied') continue; const id = h.standing.other; let j = k; while (j > 0 && ownerOf(heldBy(steps[j - 1])) === id) j--;
    (own ??= new Map(holdings)).set(star, { owner: id, name: e.name, color: e.colour, fresh: 1, from: null, since: Number.isFinite(steps[j].t.day) ? steps[j].t : null });
  }
  const ties = tiesAt(world, engine, t); for (const q of ties) { name(q.a); name(q.b); } return { stands, holdings: own ?? holdings, ties, named };
}
/** What is between two powers at a date and is drawn (domain/relations.ts): of a war, a neutral zone, a closed and an open border the first there is; and an alliance, unless they are at war. */
const BETWEEN = ['war', 'neutral', 'closed', 'open'] as const satisfies readonly TieKind[];
export function tiesAt(world: World, engine: Engine, t: Instant): Tie[] {
  const pairs = new Map<string, Set<string>>(); for (const id of engine.relationsAt(t)) { const r = world.get('relation', id); if (!r || r.a === r.b || (r.kind !== 'alliance' && !BETWEEN.some((k) => k === r.kind))) continue; const key = pairKey(r.a, r.b), had = pairs.get(key); if (had) had.add(r.kind); else pairs.set(key, new Set([r.kind])); }
  return [...pairs].sort(([p], [q]) => (p < q ? -1 : 1)).flatMap(([key, kinds]): Tie[] => { const [a, b] = key.split('|'), kind = BETWEEN.find((k) => kinds.has(k)); return [...(kind ? [{ kind, a, b }] : []), ...(kinds.has('alliance') && kind !== 'war' ? [{ kind: 'alliance' as const, a, b }] : [])]; });
}
