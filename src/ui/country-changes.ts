// (D539, history-92) The dates at which one country's own history changes: land given to it, its renames, its
// annexations either way, its cities placed. Marked on History's strip of changes in its colour; ◀ ▶ and ',' '.'
// step through them while it is chosen. Land it loses to another is that other's change (listed under the other).
import { store } from './store.ts';
import { parseJSON, effectTime, type Resolution } from '../temporal-engine/engine.ts';
import { compare, fromStore, type Instant } from '../core-time/index.ts';
import { listedHere } from './events-here.ts';
import type { World } from '../world-model/world.ts';

let memo: { w: World; key: string; times: Instant[] } | null = null;

/** The dates of a country's own changes, in order (worked out again only when the history changes). */
export function countryChangeTimes(w: World, id: string): Instant[] {
  const key = `${w.serial}|${w.tableRevision('effect')}|${w.tableRevision('event')}|${store.branch}|${id}`;
  if (memo && memo.w === w && memo.key === key) return memo.times;
  const seen = new Map<string, Instant>();
  for (const f of w.all('effect')) {
    const ev = w.get('event', f.event_id);
    if (!ev || !listedHere(ev)) continue;
    let mine = false;
    if (f.kind === 'annex') { const i = parseJSON<{ from?: string; to?: string }>(f.intent, {}); mine = i.from === id || i.to === id; }
    else if (f.kind === 'rename' || f.kind === 'place') mine = parseJSON<{ entity?: string }>(f.intent, {}).entity === id;
    else if (f.kind === 'assign') mine = parseJSON<Resolution>(f.resolution, { set: [] }).set?.some(([, v]) => v === id) ?? false;
    if (!mine) continue;
    const t = effectTime(f, ev);
    if (!Number.isFinite(t.day)) continue;
    seen.set(`${t.day}:${t.ms}`, t);
  }
  const times = [...seen.values()].sort(compare);
  memo = { w, key, times };
  return times;
}

/** The one country chosen in History, if one alone is (its changes then lead the strip and the steps). */
export function chosenCountry(): string | null {
  const w = store.world, sel = store.selection;
  if (!w || sel?.kind !== 'entity' || store.multi) return null;
  const e = w.get('entity', sel.id);
  return e && (e.type_id === 'polity' || e.type_id === 'faction') ? e.id : null;
}

/** A store date of an event row as an instant (for lists that sort by it). */
export const startOf = (e: { start_day: number; start_ms: number }): Instant => fromStore(e.start_day, e.start_ms);
