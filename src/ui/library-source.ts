// What the Library lists (D7009): everything of the project by kind, the groups with what is in them, the looks with
// names. Read once for each state of the tables, so that nothing of it is worked out again while the map moves.
import { store as theStore } from './store.ts';
import type { World } from '../world-model/world.ts';
import { isFeatureKind } from '../domain/commands.ts';
import { CHANGE_LOOK } from '../domain/change-look-commands.ts';
import { STRIKE_LOOK } from '../domain/strike-look-commands.ts';
import { PART_LOOKS, kindWords, wearing } from '../domain/part-looks.ts';
import { disasterThings, strikesOn, type DisasterThing } from '../domain/disaster-things.ts';
import { lonLatToVec } from '../geo-kernel/vec.ts';
import { groupTree, heldBy } from '../domain/groups.ts';
import { looksOf, type LookKind } from '../domain/looks-store.ts';
import { strikeByHand, strikeShown } from './strike-stage.ts';
import type { LibraryKind, LibraryLook, LibrarySource, LibraryThing } from './library-rows.ts';

type AppStore = typeof theStore;
/** The kinds of things, in the order they are listed everywhere. */
export const KIND_NAMES: Array<[string, string]> = [['country', 'Countries'], ['city', 'Cities'], ['person', 'People'], ['other', 'Others'], ['area', 'Areas'], ['line', 'Lines'], ['point', 'Points']];
const sorter = new Intl.Collator(undefined, { numeric: true }), byName = (a: { name: string }, b: { name: string }) => sorter.compare(a.name, b.name);
const lookRow = (l: { id: string; name: string; kind: string; note?: string; group?: string }): LibraryLook => ({ id: l.id, name: l.name, kind: l.kind, ...(l.note ? { note: l.note } : {}), ...(l.group ? { group: l.group } : {}) });
export const kindOfEntity = (t: string) => (t === 'polity' || t === 'faction' ? 'country' : t === 'settlement' ? 'city' : t === 'character' ? 'person' : 'other');

let kept: { key: string; world: World; source: Omit<LibrarySource, 'whole'> } | null = null;
/** (`whole`: the parts of the whole map's look, worked out by the panel: they follow what is chosen there.) */
export function librarySource(s: AppStore, whole: LibrarySource['whole']): LibrarySource {
  const w = s.world!, key = librarySig(s);
  if (kept?.key !== key || kept.world !== w) kept = { key, world: w, source: read(s, w) };
  return { ...kept.source, whole };
}
export const librarySig = (s: AppStore): string => { const w = s.world!; return `${w.serial}|${['entity', 'feature', 'layer', 'entity_group', 'meta'].map((t) => w.tableRevision(t as 'entity')).join('|')}|${s.spaceId}|${s.engine?.revision ?? 0}`; };

function read(s: AppStore, w: World): Omit<LibrarySource, 'whole'> {
  const by = new Map<string, LibraryThing[]>(KIND_NAMES.map(([k]) => [k, []])), all = new Map<string, LibraryThing>(), layers = new Map(w.rows('layer').map((l) => [l.id, l]));
  for (const e of w.rows('entity')) {
    if (e.type_id === 'body') continue;
    const kind = kindOfEntity(e.type_id), also = s.engine?.namesOf(e.id).map((n) => n.name).filter((n) => n !== e.name);
    const t: LibraryThing = { on: 'entity', id: e.id, name: e.name, kind, ...(e.notes ? { note: e.notes } : {}), ...(also?.length ? { also } : {}) };
    all.set(e.id, t); by.get(kind)!.push(t);
  }
  for (const f of w.rows('feature')) {
    const l = layers.get(f.layer_id);
    if (!l || !isFeatureKind(l.kind)) continue;
    const t: LibraryThing = { on: 'feature', id: f.id, name: f.name || 'Unnamed', kind: l.kind, ...(f.notes ? { note: f.notes } : {}) };
    all.set(f.id, t);
    // (Of the map viewed: those of another map stand in the groups they are in.)
    if (l.space_id === s.spaceId) by.get(l.kind)!.push(t);
  }
  // (D7010) Strikes are all called alike: one whose event was given a name of its own is called that, and each says where it falls (worked out when it is asked for).
  const strike = (th: DisasterThing): LibraryThing => {
    let where: string | null = null;
    return { on: 'disaster', id: th.id, name: (th.ownEvent && th.eventId && w.get('event', th.eventId)?.name) || th.name, kind: 'strike', get also() { where ??= strikeWhere(s, th); return where ? [where] : []; } };
  };
  const strikes = strikesOn(w, s.spaceId).map(strike), things = disasterThings(w);
  const looks = (k: LookKind<never>) => looksOf(w, k).map(lookRow);
  const kinds: LibraryKind[] = KIND_NAMES.map(([id, name]) => ({ id, name, words: (n) => `${n} ${id === 'other' ? (n === 1 ? 'thing' : 'things') : kindWords(id, n)}`, looks: id in PART_LOOKS ? looks(PART_LOOKS[id as 'country'] as unknown as LookKind<never>) : [], things: by.get(id)!.sort(byName) }));
  kinds.push({ id: 'change', name: 'Border changes', words: String, looks: looks(CHANGE_LOOK as unknown as LookKind<never>), things: [] });
  kinds.push({ id: 'strike', name: 'Nuclear strikes', words: (n) => `${n} ${n === 1 ? 'strike' : 'strikes'}`, looks: looks(STRIKE_LOOK as unknown as LookKind<never>), things: strikes.sort(byName) });
  const place = new Map(kinds.map((k, i) => [k.id, i])), named = new Map(kinds.flatMap((k) => k.looks).map((l) => [l.id, l])), grouped = new Set<string>();
  const groups = groupTree(w).map((n) => {
    const h = heldBy(w, n.id), inIt = [...h.entities, ...h.features].flatMap((id) => all.get(id) ?? []).concat(h.strikes.flatMap((id) => { const th = things.get(id); return th ? [strike(th)] : []; }));
    for (const t of inIt) grouped.add(t.id);
    return { id: n.id, name: n.row.name, note: n.row.notes, depth: n.depth, things: inIt.sort((a, b) => place.get(a.kind)! - place.get(b.kind)! || byName(a, b)), looks: h.looks.flatMap((id) => named.get(id) ?? []) };
  });
  return { kinds, groups, grouped, worn: (t) => (t.on === 'disaster' ? strikeWorn(w, t.id) : wearing(w, { on: t.on, id: t.id })) };
}
/** Where a strike falls, on its day: the city there or near, else the country ('' far out at sea). */
export function strikeWhere(s: AppStore, th: DisasterThing): string {
  const w = s.world, e = s.engine, [lon, lat] = th.at, at = lonLatToVec(lon, lat);
  if (!w || !e || !th.t) return '';
  let best = '', near = Infinity;
  for (const c of e.charactersAt(th.spaceId, th.t)) {
    const city = w.get('entity', c.entity), v = city?.type_id === 'settlement' ? lonLatToVec(c.lon, c.lat) : null;
    if (!v) continue;
    const d = Math.acos(Math.min(1, v[0] * at[0] + v[1] * at[1] + v[2] * at[2])) * 6371;
    if (d < near) { near = d; best = e.nameAt(c.entity, th.t) ?? city!.name; }
  }
  if (near < 40) return best;
  const layer = th.spaceId === s.spaceId ? s.layerId : '', owner = layer ? e.valueAtPoint(th.spaceId, layer, at, th.t) : null;
  return near < 400 ? `near ${best}` : owner ? `in ${e.nameAt(owner, th.t) ?? w.get('entity', owner)?.name ?? ''}` : best && near < 1500 ? `near ${best}` : '';
}
/** The look a strike wears. */
export function strikeWorn(w: World, id: string): { looks: string[]; byHand: boolean } {
  const s = strikeShown(w, { strike: id });
  return { looks: s.worn ? [s.worn.id] : [], byHand: s.changed || (!s.worn && !s.before && strikeByHand(s.look)) };
}
