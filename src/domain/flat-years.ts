// Working in a year (D422): with the timeline at a year and "work in this year" on, what is drawn is built that
// year, and what is deleted is gone from that year on, not erased: go back on the timeline and it stands again.
// So a map's history is made by working, not by typing dates. (What was built that very year, or later, and is
// deleted is erased: it never stood before.) A fill kept in a year replaces what stood in its outline.
import type { World } from '../world-model/world.ts';
import type { CommandResult } from './commands.ts';
import { removeThings, thingsIn, partsOfThings, standsIn, type Thing, type NewThing } from './flat.ts';
import { changeThings, thingsByIds } from './flat-stamps.ts';
import { pointInRing } from './flat-things.ts';

/** New things as built in a year: those that say no year of their own. */
export function builtIn(things: NewThing[], year: number): NewThing[] {
  return things.map((t) => (t.props?.built !== undefined ? t : { ...t, props: { ...(t.props ?? {}), built: year } }));
}

/**
 * Take things off the map from a year on, in one step: each is gone that year (it stands in the years before);
 * one built that year or later is erased. Locked things stay; a thing's parts by symmetry go with it.
 */
export function goneFrom(world: World, spaceId: string, ids: readonly string[], year: number, label?: string): CommandResult<{ gone: number; erased: number }> {
  const asked = thingsByIds(world, ids).filter((t): t is Thing => !!t);
  let things = asked.filter((t) => t.props.locked !== true);
  if (asked.length && !things.length) throw new Error(asked.length === 1 ? 'It is locked: unlock it in its settings to delete it.' : 'They are locked: unlock them to delete them.');
  const twins = things.filter((t) => typeof t.props.twin === 'string');
  if (twins.length) { const have = new Set(things.map((t) => t.id)); for (const sib of partsOfThings(world, spaceId, twins)) if (sib.thing.props.locked !== true && !have.has(sib.thing.id)) { have.add(sib.thing.id); things = [...things, sib.thing]; } }
  const erase = things.filter((t) => typeof t.props.built === 'number' && t.props.built >= year);
  const mark = things.filter((t) => !erase.includes(t) && !(typeof t.props.gone === 'number' && t.props.gone <= year));
  const n = erase.length + mark.length;
  const text = label ?? (mark.length ? `Gone from ${year}: ${mark.length === 1 ? mark[0].name || `a ${mark[0].kind === 'road' ? 'line' : mark[0].kind}` : `${mark.length.toLocaleString('en')} things`}${erase.length ? ` (${erase.length.toLocaleString('en')} made that year erased)` : ''}` : `Delete ${n === 1 ? erase[0]?.name || 'a thing' : `${n.toLocaleString('en')} things`}`);
  const a = mark.length ? changeThings(world, mark.map((t) => t.id), { gone: year }, text) : null;
  const b = erase.length ? removeThings(world, erase.map((t) => t.id), text) : null;
  return { label: text, diffs: [...(a?.diffs ?? []), ...(b?.diffs ?? [])], result: { gone: mark.length, erased: erase.length } };
}

/**
 * What a fill kept in a year replaces: the buildings whose middle lies inside the outline, and the lines that lie
 * wholly inside it, standing in that year and not locked (`ok`: of layers that may be changed).
 */
export function stoodIn(world: World, spaceId: string, outline: readonly number[], year: number, ok: (t: Thing) => boolean = () => true): string[] {
  if (outline.length < 6) return [];
  const ring = outline as number[], box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < ring.length; i += 2) { box[0] = Math.min(box[0], ring[i]); box[1] = Math.min(box[1], ring[i + 1]); box[2] = Math.max(box[2], ring[i]); box[3] = Math.max(box[3], ring[i + 1]); }
  const out: string[] = [];
  for (const t of thingsIn(world, spaceId, box)) {
    if (t.props.locked === true || !standsIn(t, year) || !ok(t)) continue;
    const g = t.geom;
    if (t.kind === 'building' && g.length >= 6) { let x = 0, y = 0; for (let i = 0; i < g.length; i += 2) { x += g[i]; y += g[i + 1]; } if (pointInRing(ring, x / (g.length / 2), y / (g.length / 2))) out.push(t.id); }
    else if (t.kind === 'road' && g.length >= 4) { let all = true; for (let i = 0; i < g.length && all; i += 2) all = pointInRing(ring, g[i], g[i + 1]); if (all) out.push(t.id); }
  }
  return out;
}
