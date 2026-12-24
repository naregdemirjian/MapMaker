// Missiles' looks (D13009, the disasters overhaul's step 6), in the manner of the disasters' (D13001): a line drawn as a
// missile (D171) is seen only in flight; how it is seen is one of two ready-made looks, kept in its own style beside
// `look: 'missile'` (or in its layer's, for all of that layer):
//   Symbol     a plain path that draws itself, an arrowhead at its front, a small ring where it lands;
//   Realistic  seen from above: the flash and smoke of its launch, a bright head, its smoke trail thinning behind it.
// One with no look named is kept from before and drawn as before (a glowing head with a fading trail), until the one
// button gives it a look. The command that changes them: missile-look-commands.ts.
import { parseJSON } from '../temporal-engine/engine.ts';
import type { World } from '../world-model/world.ts';

export type MissileLook = 'symbol' | 'realistic';
export const MISSILE_LOOKS: Array<{ id: MissileLook; name: string; about: string }> = [
  { id: 'symbol', name: 'Symbol', about: 'A plain path that draws itself, an arrowhead at its front, a small ring where it lands' },
  { id: 'realistic', name: 'Realistic', about: 'Seen from above: its launch, a bright head, its smoke trail thinning behind it' },
];
/** What a new missile gets. */
export const USUAL_MISSILE: MissileLook = 'symbol';

/** A missile's settings beside its colour and width: an absent one is its usual value. `path` false: no path behind a Symbol's head; `ring` false: nothing where it lands; `launch` false: no flash and smoke where it starts. */
export interface MissileStyle { missile?: MissileLook; trail?: number; head?: number; path?: false; ring?: false; launch?: false }
/** How long its trail is and how large its head, as multiples of the usual. */
export const TRAIL_RANGE = [0.3, 3] as const, HEAD_RANGE = [0.5, 3] as const;

const num = (v: unknown, [lo, hi]: readonly [number, number]): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v !== 1 ? Math.max(lo, Math.min(hi, v)) : undefined);
/** A stored style's missile settings, checked. */
export function missileStyleChecked(raw: unknown): MissileStyle {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}, out: MissileStyle = {};
  if (r.missile === 'symbol' || r.missile === 'realistic') out.missile = r.missile;
  const trail = num(r.trail, TRAIL_RANGE), head = num(r.head, HEAD_RANGE);
  if (trail !== undefined) out.trail = trail;
  if (head !== undefined) out.head = head;
  if (r.path === false) out.path = false;
  if (r.ring === false) out.ring = false;
  if (r.launch === false) out.launch = false;
  return out;
}
const obj = (json: string | undefined): Record<string, unknown> => parseJSON<Record<string, unknown> | null>(json || '{}', null) ?? {};
/** A line's settings as a missile: its own over its layer's. */
export const missileStyleOf = (layerStyle: string | undefined, own: string | undefined): MissileStyle => missileStyleChecked({ ...obj(layerStyle), ...obj(own) });

/** A line drawn as a missile: its look (null: kept from before) and settings. */
export interface MissileThing { id: string; layerId: string; name: string; look: MissileLook | null; style: MissileStyle }
/** The lines drawn as missiles on a map, in the order they were made. */
export function missilesOn(world: World, spaceId: string): MissileThing[] {
  const out: MissileThing[] = [], seq = new Map<string, number>();
  for (const l of world.all('layer')) {
    if (l.space_id !== spaceId || l.kind !== 'line') continue;
    const ls = obj(l.style);
    for (const f of world.all('feature')) {
      if (f.layer_id !== l.id) continue;
      const own = obj(f.style);
      if ((own.look ?? ls.look) !== 'missile') continue;
      const style = missileStyleChecked({ ...ls, ...own });
      out.push({ id: f.id, layerId: l.id, name: f.name, look: style.missile ?? null, style });
      seq.set(f.id, f.created_seq);
    }
  }
  return out.sort((a, b) => seq.get(a.id)! - seq.get(b.id)!);
}
/** One of them (null: not a line drawn as a missile). */
export function missileOf(world: World, id: string): MissileThing | null {
  const f = world.get('feature', id), l = f ? world.get('layer', f.layer_id) : undefined;
  if (!f || !l || l.kind !== 'line') return null;
  const ls = obj(l.style), own = obj(f.style);
  if ((own.look ?? ls.look) !== 'missile') return null;
  const style = missileStyleChecked({ ...ls, ...own });
  return { id: f.id, layerId: l.id, name: f.name, look: style.missile ?? null, style };
}

/** A change to missiles' looks: the look (null: as before the looks), and settings (null: the usual again). */
export type MissileChange = Partial<{ missile: MissileLook | null; trail: number | null; head: number | null; path: boolean; ring: boolean; launch: boolean }>;
/** A style after a change: what is usual is not written. */
export function missileStyleAfter(style: Record<string, unknown>, c: MissileChange): Record<string, unknown> {
  const out = { ...style };
  if (c.missile !== undefined) { if (c.missile) out.missile = c.missile; else delete out.missile; }
  for (const [k, range] of [['trail', TRAIL_RANGE], ['head', HEAD_RANGE]] as const) {
    const v = c[k];
    if (v === undefined) continue;
    const n = v === null ? undefined : num(v, range);
    if (n === undefined) delete out[k]; else out[k] = n;
  }
  for (const k of ['path', 'ring', 'launch'] as const) { if (c[k] === true) delete out[k]; else if (c[k] === false) out[k] = false; }
  return out;
}
/** A fixed number (0 to 1) of a missile's own, from its id: what makes each of hundreds its own. */
export function missileLot(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
