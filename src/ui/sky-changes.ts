// What a change on a map of space says in a list, in one line: who holds a star system from then on (D111, D3054), a lane opened or
// closed (D112), what is drawn by hand on a galaxy's 2D map (D3058).
import type { World } from '../world-model/world.ts';
import type { EffectRow } from '../world-model/schema.ts';
import { type LaneIntent, parseJSON, type SystemIntent } from '../temporal-engine/engine.ts';
import { spaceSettingsOf } from '../world-model/world-settings.ts';
import { groundOf } from '../space/galaxy-map-hand.ts';
import { spaceScene } from '../space/scene.ts';
import { NEG_INF } from '../core-time/index.ts';

/** (`name`: of a country or faction, by its id.) Null: it is a change of another kind. */
export function skyChange(w: World, f: EffectRow, name: (id: string) => string): string | null {
  if (f.kind !== 'system' && f.kind !== 'lane' && f.kind !== 'ground') return null; const space = f.space_id ? w.get('map_space', f.space_id) : undefined;
  if (f.kind === 'ground') {
    const g = groundOf(parseJSON<unknown>(f.intent, null)); if (!g) return 'Ground drawn by hand';
    const said = (q: typeof g): string => (q.line ? `the treaty line between ${name(q.line.a)} and ${name(q.line.b)}` : q.entity ? `ground drawn by hand for ${name(q.entity)}` : q.clear ? 'a place kept clear' : 'ground drawn by hand taken away'), upper = (v: string): string => v[0].toUpperCase() + v.slice(1);
    if (!g.end) return upper(said(g)); for (const e of w.all('effect')) { const q = e.kind === 'ground' && e.space_id === f.space_id ? groundOf(parseJSON<unknown>(e.intent, null)) : null; if (q && !q.end && q.id === g.id) return `Ends: ${said(q)}`; } return 'Ends: ground drawn by hand';
  }
  const star = (id: number): string => spaceScene(spaceSettingsOf(space), NEG_INF).cat?.byId.get(id)?.name ?? 'a star';
  if (f.kind === 'lane') { const l = parseJSON<LaneIntent | null>(f.intent, null); return l ? `A lane from ${star(l.a)} to ${star(l.b)} ${l.on ? 'opens' : 'closes'}${l.on && l.entity ? ` (${name(l.entity)})` : ''}` : 'A lane'; }
  const q = parseJSON<SystemIntent | null>(f.intent, null); if (!q) return 'A star system'; const at = star(q.star);
  return q.owner ? `${name(q.entity)} occupies ${at}, which is ${name(q.owner)}'s` : q.sphere ? `${at}${q.entity ? `, held by ${name(q.entity)},` : ''} leans to ${name(q.sphere)}` : q.entity ? `${name(q.entity)} holds ${at}${q.rival ? `, claimed by ${name(q.rival)} too` : ''}` : `${at} is held by nobody`;
}
