// What the user pinned to the top of the Cast (D656, D675): countries, people, cities and areas, in the order they were
// pinned. Kept with the project (the row `pins` of the `meta` table), so that they are there on another computer too.
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';

export interface Pin { kind: 'entity' | 'feature'; id: string }

let memo: { w: World; rev: number; all: string[] } | null = null;
function kept(w: World): string[] {
  const rev = w.tableRevision('meta');
  if (memo?.w === w && memo.rev === rev) return memo.all;
  let all: string[] = [];
  try { const v: unknown = JSON.parse(w.get('meta', 'pins')?.value ?? '[]'); if (Array.isArray(v)) all = v.filter((x): x is string => typeof x === 'string'); } catch { /* a damaged list: none */ }
  memo = { w, rev, all };
  return all;
}
const read = (s: string): Pin | null => { const [, kind, id] = /^(entity|feature):(.+)$/.exec(s) ?? []; return kind ? { kind: kind as Pin['kind'], id } : null; };

/** What is pinned and still there, first pinned first. */
export function pins(w: World): Pin[] {
  return kept(w).map(read).filter((p): p is Pin => !!p && !!w.get(p.kind, p.id));
}
export const isPinned = (w: World, kind: Pin['kind'], id: string): boolean => kept(w).includes(`${kind}:${id}`);

/** Pinned to the top of the Cast, or taken from it. */
export function setPinned(world: World, kind: Pin['kind'], ids: string[], on: boolean): CommandResult<void> {
  const names = ids.map((id) => world.get(kind, id)?.name).filter(Boolean), what = names.length === 1 ? `“${names[0]}”` : `${names.length} things`;
  if (!names.length) throw new Error('Choose what to pin first.');
  return run(world, on ? `Pin ${what}` : `Unpin ${what}`, (tx) => {
    const these = new Set(ids.map((id) => `${kind}:${id}`));
    // (Those whose thing is gone for good go too, whenever the list is written.)
    const left = kept(world).filter((s) => { const p = read(s); return p && world.get(p.kind, p.id) && !(these.has(s) && !on); });
    const value = JSON.stringify([...left, ...(on ? [...these].filter((s) => !left.includes(s)) : [])]), had = world.get('meta', 'pins');
    if (!had) { if (value !== '[]') tx.insert('meta', { key: 'pins', value }); } else if (value === '[]') tx.remove('meta', 'pins'); else if (had.value !== value) tx.update('meta', { key: 'pins', value });
  });
}
