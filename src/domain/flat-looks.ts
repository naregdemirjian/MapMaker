// Looks of your own (D413). A look says how a flat map is drawn and changes nothing on it. The app's five stay as
// they are; a look of yours starts as a copy of one of them, carries the colours you changed, and is kept in the
// project's library (and so in a pack). A map that uses it follows every change to it; a look deleted leaves its
// maps with the look it was made from.
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { invertDiffs } from '../world-model/schema.ts';
import { setFlat, type FlatLookId } from './flat.ts';

export const LOOK_BLOCK = 'look';
export const BASE_LOOKS: FlatLookId[] = ['topographic', 'old', 'blueprint', 'film', 'plain'];
/** What a look of yours changes: a colour, the land's colours from low to high, the sea's two, how strong the shading is. */
export type LookColours = Record<string, string | string[] | number>;
export interface MyLook { id: string; name: string; base: FlatLookId; colours: LookColours }

/** The parts of a look that can be changed, in the words the panel shows. `optional`: unset in some looks, where each kind then shows its own colours. */
export const LOOK_PARTS: Array<{ group: string; key: string; name: string; optional?: boolean; hint?: string }> = [
  { group: 'Paper and ground', key: 'paper', name: 'Paper' },
  { group: 'Paper and ground', key: 'land', name: 'Land, low to high' },
  { group: 'Paper and ground', key: 'contour', name: 'Height lines' },
  { group: 'Paper and ground', key: 'frame', name: 'Frame' },
  { group: 'Paper and ground', key: 'desk', name: 'Around the map' },
  { group: 'Water', key: 'sea', name: 'Sea, shallow and deep' },
  { group: 'Water', key: 'coast', name: 'Shore line' },
  { group: 'Water', key: 'depth', name: 'Depth lines' },
  { group: 'Water', key: 'water', name: 'Rivers and lakes' },
  { group: 'Water', key: 'bank', name: 'Their banks and names' },
  { group: 'Buildings', key: 'building', name: 'Buildings', hint: 'A kind of building with a colour of its own keeps it' },
  { group: 'Buildings', key: 'buildingEdge', name: 'Their edges' },
  { group: 'Buildings', key: 'landmark', name: 'Landmarks' },
  { group: 'Roads', key: 'mainRoad', name: 'Main roads', optional: true },
  { group: 'Roads', key: 'roadFill', name: 'Other roads', optional: true },
  { group: 'Roads', key: 'roadCasing', name: 'Road edges' },
  { group: 'Roads', key: 'track', name: 'Tracks and paths', optional: true },
  { group: 'Roads', key: 'rail', name: 'Railways', optional: true },
  { group: 'Land', key: 'coverFill', name: 'Areas of land', optional: true },
  { group: 'Land', key: 'coverInk', name: 'Their patterns and edges', optional: true },
  { group: 'Land', key: 'treeFill', name: 'Trees', optional: true },
  { group: 'Land', key: 'treeLine', name: 'Trees\' edges', optional: true },
  { group: 'Lettering', key: 'ink', name: 'Names and symbols' },
  { group: 'Lettering', key: 'halo', name: 'The glow round them' },
];
const KEYS = new Set(LOOK_PARTS.map((p) => p.key));
const isColour = (v: unknown): v is string => typeof v === 'string' && (/^#[0-9a-f]{6}$/i.test(v) || /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/.test(v));
/** What was kept, cleaned: only parts a look has, only colours. */
export function coloursFrom(v: unknown): LookColours {
  const out: LookColours = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (k === 'shade') { const n = Number(x); if (Number.isFinite(n)) out.shade = Math.max(0, Math.min(2, n)); }
    else if (k === 'land') { if (Array.isArray(x) && x.length >= 2 && x.length <= 8 && x.every(isColour)) out.land = x.slice(); }
    else if (k === 'sea') { if (Array.isArray(x) && x.length === 2 && x.every(isColour)) out.sea = x.slice(); }
    else if (KEYS.has(k) && isColour(x)) out[k] = x;
  }
  return out;
}
const isBase = (v: unknown): v is FlatLookId => (BASE_LOOKS as unknown[]).includes(v);
const cache = new WeakMap<World, { rev: number; list: MyLook[] }>();
/** The looks kept in the project, oldest first (read once per change). */
export function myLooks(world: World): MyLook[] {
  const rev = world.tableRevision('flat_kind'), c = cache.get(world);
  if (c && c.rev === rev) return c.list;
  const list: MyLook[] = [];
  for (const row of [...world.rows('flat_kind')].sort((a, b) => a.created_seq - b.created_seq)) {
    if (row.block !== LOOK_BLOCK || row.gone) continue;
    try { const p = JSON.parse(row.props); if (isBase(p?.base)) list.push({ id: row.kind_id, name: row.name, base: p.base, colours: coloursFrom(p.colours) }); } catch { /* a row that cannot be read is left out */ }
  }
  cache.set(world, { rev, list });
  return list;
}
export const myLook = (world: World | null | undefined, id: string | undefined): MyLook | undefined => (world && id ? myLooks(world).find((l) => l.id === id) : undefined);

const clean = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 60);
/** Keep a new look of your own, begun from one of the app's (or as a copy of one of yours: its colours given). Gives its id. */
export function addLook(world: World, name: string, base: FlatLookId, colours: LookColours = {}): CommandResult<string> {
  const n = clean(name);
  if (!n) throw new Error('A look needs a name.');
  if (!isBase(base)) throw new Error('A look begins from one of the app\'s looks.');
  if (myLooks(world).some((l) => l.name.toLowerCase() === n.toLowerCase())) throw new Error(`There is a look called ${n} already.`);
  return run(world, `Make the look ${n}`, (tx) => {
    let id = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'look';
    for (let k = 2; tx.world.get('flat_kind', `${LOOK_BLOCK}:${id}`); k++) id = `${id.replace(/-\d+$/, '')}-${k}`;
    tx.insert('flat_kind', { id: `${LOOK_BLOCK}:${id}`, block: LOOK_BLOCK, kind_id: id, name: n, props: JSON.stringify({ base, colours: coloursFrom(colours) }), gone: 0, into_id: '', created_seq: tx.world.rows('flat_kind').reduce((m, x) => Math.max(m, x.created_seq), 0) + 1 });
    return id;
  });
}
/** Change a look of yours: its name; its colours (a part given as null goes back to the look it was made from). Every map that uses it follows. */
export function changeLook(world: World, id: string, patch: { name?: string; colours?: Record<string, string | string[] | number | null> }): CommandResult<void> {
  const row = world.get('flat_kind', `${LOOK_BLOCK}:${id}`), now = myLook(world, id);
  if (!row || !now) throw new Error('That look is no longer there.');
  const name = patch.name === undefined ? row.name : clean(patch.name);
  if (!name) throw new Error('A look needs a name.');
  if (myLooks(world).some((l) => l.id !== id && l.name.toLowerCase() === name.toLowerCase())) throw new Error(`There is a look called ${name} already.`);
  const next: Record<string, unknown> = { ...now.colours };
  for (const [k, v] of Object.entries(patch.colours ?? {})) { if (v === null) delete next[k]; else next[k] = v; }
  return run(world, `Change the look ${name}`, (tx) => { tx.update('flat_kind', { ...row, name, props: JSON.stringify({ base: now.base, colours: coloursFrom(next) }) }); });
}
/** Delete a look of yours: the maps that used it show the look it was made from. */
export function deleteLook(world: World, id: string): CommandResult<void> {
  const row = world.get('flat_kind', `${LOOK_BLOCK}:${id}`);
  if (!row) throw new Error('That look is no longer there.');
  return run(world, `Delete the look ${row.name}`, (tx) => { tx.remove('flat_kind', row.id); });
}
/** Make a look of your own and draw a map in it: one step. */
export function makeLookFor(world: World, spaceId: string, name: string, base: FlatLookId, colours: LookColours = {}): CommandResult<string> {
  const a = addLook(world, name, base, colours);
  try {
    const b = setFlat(world, spaceId, { look: base, own: a.result }, a.label);
    return { label: a.label, diffs: [...a.diffs, ...b.diffs], result: a.result };
  } catch (e) { world.applyDiffs(invertDiffs(a.diffs)); throw e; }
}
