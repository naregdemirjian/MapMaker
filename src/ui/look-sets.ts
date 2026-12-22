// The sets a thing designed belongs to (D7005), for the *Change* row of the Looks panel: those with the same look in the
// part open, its own company, all on the map, all there are. Taken, a set is what is chosen from then on.
import type { AppStore } from './store.ts';
import { alikeWith, kindsOf, manyWords, partPaths, thingKind, type Many, type ManyTable, type ThingKind } from './look-carry.ts';
import { landEvents } from './change-stage.ts';
import { eventChange } from './look-samples.ts';
import { lookNow } from './look-samples.ts';
import { fmt } from './inputs.tsx';

export interface LookSet { v: string; name: string; ids: string[] }

const PART: Record<string, string> = { fill: 'fill', border: 'border', effects: 'effects', name: 'name look', dot: 'dot', symbol: 'symbol', marker: 'marker', route: 'route', line: 'line', ends: 'ends and marks' };
const manyOf: Record<ThingKind, string> = { country: 'countries', city: 'cities', person: 'people', thing: 'things', area: 'areas', line: 'lines', point: 'points' };

let kept: { key: string; list: LookSet[] } = { key: '', list: [] };

/** The sets one thing belongs to, each with how many. `cityIn`: the country each city stands in at the date viewed. */
export function setsOf(s: AppStore, table: ManyTable, id: string, part: string, cityIn: () => Map<string, string>): LookSet[] {
  const w = s.lookWorld!, engine = s.engine!, coast = s.lookBorder === 'coast';
  const key = [w.serial, w.revision, engine.revision, table, id, part, coast, s.spaceId, s.layerId, s.time.day, s.time.ms].join('|');
  if (kept.key === key) return kept.list;
  const kind = thingKind(w, table, id), out: LookSet[] = [];
  if (!kind) return out;
  const word = manyOf[kind], add = (v: string, name: (n: number) => string, ids: string[]) => {
    if (ids.length > 1 && ids.includes(id) && !out.some((x) => x.ids.length === ids.length && sameIds(x.ids, ids))) out.push({ v, name: name(ids.length), ids });
  };
  const row = table === 'feature' ? w.get('feature', id) : undefined;
  const all = (table === 'entity' ? w.all('entity') : w.all('feature').filter((f) => f.layer_id === row!.layer_id)).filter((x) => thingKind(w, table, x.id) === kind).sort((a, b) => a.name.localeCompare(b.name)).map((x) => x.id);
  // (The whole first, so that a smaller set that is the same is not said twice; shown last.)
  const layer = row && w.get('layer', row.layer_id);
  add('all', (n) => (layer ? `All ${n} ${word} on ${layer.name}` : `All ${n} ${word}`), all);
  let paths = partPaths(kind, part, coast ? 'coast' : 'border');
  if (kind === 'country' && part === 'fill') { const fill = (JSON.parse(w.get('entity', id)!.style || '{}') as { fill?: unknown }).fill; paths = fill ? paths.filter((p) => p[0] !== 'color') : [['color'], ['style', 'fill']]; }
  const m: Many = { table, ids: [id, ...all.filter((x) => x !== id)], layerId: s.layerId };
  if (paths.length) add('same', (n) => (part === 'effects' ? `All ${n} with these effects` : `All ${n} with this ${kind === 'country' && part === 'fill' && paths[0][0] === 'color' ? 'colour' : PART[part] ?? 'look'}`), alikeWith(w, m, paths));
  if (table === 'entity') {
    const e = w.get('entity', id)!, g = w.get('entity_group', e.group_id ?? '');
    if (g) { const of = all.filter((x) => w.get('entity', x)!.group_id === g.id); add('members', (n) => `Its group: ${g.name} (${n})`, of); }
    if (kind === 'city') { const in_ = cityIn(), c = in_.get(id); if (c) add('country', (n) => `The ${n} cities of ${engine.nameAt(c, s.time) ?? w.get('entity', c)?.name}`, all.filter((x) => in_.get(x) === c)); }
  }
  const here = table === 'feature' ? new Set(engine.featuresAt(row!.layer_id, s.time).map((x) => x.feature))
    : kind === 'country' ? (w.get('layer', s.layerId)?.kind === 'partition' ? new Set([...engine.partitionState(s.spaceId, s.layerId, s.time).values()].map((f) => f.value)) : null)
      : new Set(engine.charactersAt(s.spaceId, s.time).map((c) => c.entity));
  if (here) add('here', (n) => `All ${n} on the map in ${fmt(s.time, 'year')}`, all.filter((x) => here.has(x)));
  const [whole] = out.splice(0, all.length > 1 ? 1 : 0);
  kept = { key, list: whole ? [...out, whole] : out };
  return kept.list;
}
export const sameIds = (a: string[], b: string[]): boolean => { if (a.length !== b.length) return false; const s = new Set(a); return b.every((x) => s.has(x)); };

/** The sets of an event that changes borders. */
export function eventSets(s: AppStore, id: string): LookSet[] {
  const w = s.world!, engine = s.engine!, key = [w.serial, w.revision, engine.revision, 'event', id, s.spaceId].join('|');
  if (kept.key === key) return kept.list;
  const all = landEvents(s).map((e) => e.id).filter((e) => eventChange(w, engine, s.spaceId, e)), out: LookSet[] = [];
  const look = (e: string) => JSON.stringify(lookNow(w, e).look), mine = look(id), same = all.filter((e) => look(e) === mine);
  if (same.length > 1 && same.length < all.length) out.push({ v: 'same', name: `All ${same.length} that look the same`, ids: same });
  for (const m of w.all('event_group_member')) {
    if (m.event_id !== id) continue;
    const ids = new Set(w.all('event_group_member').filter((x) => x.group_id === m.group_id).map((x) => x.event_id)), of = all.filter((e) => ids.has(e));
    if (of.length > 1) out.push({ v: `group:${m.group_id}`, name: `Its group of events: ${w.get('event_group', m.group_id)?.name} (${of.length})`, ids: of });
  }
  if (all.length > 1) out.push({ v: 'every', name: `All ${all.length} changes of borders`, ids: all });
  kept = { key, list: out };
  return out;
}

/** Of several of different kinds: those of each kind. */
export function kindSets(s: AppStore, m: Many): LookSet[] {
  const w = s.lookWorld!, kinds = kindsOf(w, m), out: LookSet[] = [];
  for (const k of new Set(kinds)) {
    const ids = m.ids.filter((_, i) => kinds[i] === k);
    if (k && ids.length < m.ids.length) out.push({ v: `kind:${k}`, name: `Only the ${ids.length === 1 ? manyWords([k]).slice(2) : manyWords(ids.map(() => k))}`, ids });
  }
  return out;
}
