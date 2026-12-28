// (D8080) "Ground under it": what a city, or a part of it, does to the land it stands on: left as it is, eased until its
// streets can climb it, or made level. Nothing changes before Build; the land itself is never written to.
import { useStore } from '../store.ts';
import { NumberField } from '../inputs.tsx';
import { flatOf } from '../../domain/flat.ts';
import { REST } from '../../domain/flat-town-parts.ts';
import type { Town } from '../../domain/flat-town-plan.ts';
import { GROUND_WAYS, groundWish, usualSteep, type GroundWay, type GroundWish } from '../../domain/flat-town-ground.ts';
import { partName, wish, wishOfPart } from '../flat-town-tool.ts';

const nameOf = (way: GroundWay) => GROUND_WAYS.find((x) => x.id === way)!.name;
/** The one control (nothing on a map without heights); `steep`: the steepest slope with it. */
export function GroundUnder({ t, part, steep }: { t: Town; part: string; steep?: boolean }) {
  const s = useStore(), rest = part === REST, own = wishOfPart(t, part).ground, now = groundWish(t, part), city = groundWish(t, REST);
  if (!flatOf(s.world!.get('map_space', s.spaceId))?.ground) return null;
  const set = (ground: GroundWish | undefined) => wish(part, () => ({ ground }), `Ground under ${partName(t, part)}`);
  return <>
    <label className="town-line wide" title={`What is done to the land under ${rest ? 'the city' : 'this part'}: ${GROUND_WAYS.find((x) => x.id === now.way)!.about}. Kept apart from the land: choose Leave and build again, or take the city out, and the land is as it was`}>
      <span>Ground under it</span>
      <select value={own ? own.way : rest ? 'leave' : ''} onChange={(e) => set(e.target.value ? { way: e.target.value as GroundWay } : undefined)} data-testid="town-ground">
        {!rest && <option value="">As the city ({nameOf(city.way)})</option>}
        {GROUND_WAYS.map((x) => <option key={x.id} value={x.id} title={x.about}>{x.name}</option>)}
      </select>
    </label>
    {steep && now.way !== 'leave' && <label className="town-line" title="The steepest slope the ground under it keeps (a wide road climbs about 8 %, a street 12 %, a lane 15 %)"><span>Steepest slope</span><span className="town-box"><NumberField value={now.steep ?? usualSteep(now.way)} min={0.5} max={30} step={0.5} onCommit={(v) => set({ way: now.way, steep: v })} testId="town-ground-steep" />%</span></label>}
  </>;
}
