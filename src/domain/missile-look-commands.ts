// Giving missiles a look (D13009; what a look is: missile-looks.ts). Each change is one undo step.
import { deleteFeatures, missileSalvo, run, type CommandResult } from './commands.ts';
import type { Instant } from '../core-time/index.ts';
import type { DisasterLook } from './disasters.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import type { World } from '../world-model/world.ts';
import { MISSILE_LOOKS, missileOf, missileStyleAfter, type MissileChange, type MissileThing } from './missile-looks.ts';

const obj = (json: string | undefined): Record<string, unknown> => parseJSON<Record<string, unknown> | null>(json || '{}', null) ?? {};
/**
 * Gives missiles a look or a setting, in one undo step. `layers`: also their layers (what the next missile drawn on
 * them gets), when the change is for all of the map.
 */
export function setMissileLooks(world: World, ids: string[], change: MissileChange, layers = false): CommandResult<number> {
  const things = ids.map((id) => missileOf(world, id)).filter((m): m is MissileThing => !!m);
  if (!things.length) throw new Error('Those missiles no longer exist.');
  const label = change.missile ? `Missiles: the ${MISSILE_LOOKS.find((l) => l.id === change.missile)!.name} look` : change.missile === null ? 'Missiles: the look before' : "Missiles: a look's setting";
  return run(world, things.length === 1 ? label.replace('Missiles', `"${things[0].name}"`) : label, (tx) => {
    for (const m of things) { const f = tx.world.get('feature', m.id)!; tx.patch('feature', m.id, { style: JSON.stringify(missileStyleAfter(obj(f.style), change)) }); }
    if (layers) for (const id of new Set(things.map((m) => m.layerId))) { const l = tx.world.get('layer', id)!; tx.patch('layer', id, { style: JSON.stringify(missileStyleAfter(obj(l.style), change)) }); }
    return things.length;
  });
}


// ---- (D13010) The plain way by hand: lines drawn as missiles are launched, and can end in strikes.
interface Shape { op?: string; feature?: string; parts?: number[][] }
/** The first shape a line was given, and whether it draws itself over an event (then the missile has a flight). */
function firstShape(world: World, id: string): { parts: number[][]; flies: boolean } | null {
  let best: { parts: number[][]; flies: boolean; key: number } | null = null;
  for (const ef of world.all('effect')) {
    if (ef.kind !== 'shape' || !ef.intent.includes(id)) continue;
    const i = parseJSON<Shape | null>(ef.intent, null);
    if (!i || i.feature !== id || !i.parts?.length) continue;
    const key = (ef.at_day ?? -Infinity) * 86400000 + (ef.at_ms ?? 0);
    if (!best || key < best.key) best = { parts: i.parts, flies: !!ef.transition, key };
  }
  return best;
}
/** Whether a missile has a flight (it is seen while it flies; one drawn from a date onward has none). */
export const missileFlies = (world: World, id: string): boolean => firstShape(world, id)?.flies === true;
/**
 * Launches missiles drawn as lines that have no flight yet: from `t` each flies `minutes` along the shortest way from
 * its line's first point to its last, keeping its name, its owner and its look; with `yieldKt` each ends in a nuclear
 * strike there as it arrives, with the look `strikeLook` (a strike as any other). One undo step; the new lines' ids.
 */
export function launchMissiles(world: World, ids: string[], o: { t: Instant; minutes: number; yieldKt?: number; strikeLook?: DisasterLook; windDeg?: number }): CommandResult<string[]> {
  const things = ids.map((id) => missileOf(world, id)).filter((m): m is MissileThing => !!m && !missileFlies(world, m.id));
  if (!things.length) throw new Error('These missiles already fly.');
  if (!(o.minutes > 0)) throw new Error('A flight takes some time.');
  const ms = o.t.ms + Math.round(o.minutes * 60000), arrive: Instant = { day: o.t.day + Math.floor(ms / 86400000), ms: ((ms % 86400000) + 86400000) % 86400000 };
  const diffs: CommandResult['diffs'] = [], made: string[] = [], strike = (o.yieldKt ?? 0) > 0;
  for (const layerId of new Set(things.map((m) => m.layerId))) {
    const mine = things.filter((m) => m.layerId === layerId), layer = world.get('layer', layerId)!, before = new Set(world.all('feature').map((f) => f.id));
    const rows = mine.map((m) => ({ f: world.get('feature', m.id)!, line: firstShape(world, m.id)! }));
    const flights = rows.map(({ f, line }) => { const a = line.parts[0], b = line.parts[line.parts.length - 1]; return { from: [a[0], a[1]] as [number, number], to: [b[b.length - 2], b[b.length - 1]] as [number, number], name: f.name }; });
    const a = missileSalvo(world, { spaceId: layer.space_id, name: mine.length === 1 ? rows[0].f.name : `${mine.length} missiles`, launch: o.t, arrive, flights, layerId, ...(strike ? { yieldKt: o.yieldKt, strikeLook: o.strikeLook, windDeg: o.windDeg } : {}) });
    const fresh = world.all('feature').filter((f) => f.layer_id === layerId && !before.has(f.id)).sort((x, y) => x.created_seq - y.created_seq);
    // (Each new line keeps what the drawn one had: its look, its colour, its owner; a strike there has its own look, so no ring.)
    const b = run(world, 'Missiles launched', (tx) => fresh.forEach((f, i) => { const old = rows[i].f; tx.patch('feature', f.id, { style: JSON.stringify({ ...obj(old.style), ...(strike && o.strikeLook ? { ring: false } : {}) }), entity_id: old.entity_id, notes: old.notes, group_id: old.group_id }); }));
    const c = deleteFeatures(world, mine.map((m) => m.id));
    diffs.push(...a.diffs, ...b.diffs, ...c.diffs); made.push(...fresh.map((f) => f.id));
  }
  return { label: things.length === 1 ? `"${things[0].name}" launched` : `${things.length} missiles launched`, diffs, result: made };
}
