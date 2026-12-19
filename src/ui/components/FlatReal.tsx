// Make real (D418): the close-up of what is chosen becomes things of the map.
import { useStore } from '../store.ts';
import { flatOf, type Thing } from '../../domain/flat.ts';
import { canMakeReal, makeReal, realWords } from '../../domain/flat-real.ts';

/** The button, shown when something chosen has a close-up that is still its kind's. */
export function MakeReal({ things }: { things: readonly Thing[] }) {
  const s = useStore();
  const f = flatOf(s.world?.get('map_space', s.spaceId));
  if (!f || !f.close || !things.some((t) => canMakeReal(t, f.close))) return null;
  const go = () => {
    const made = s.execute((w) => makeReal(w, s.spaceId, things.map((t) => t.id)));
    if (made) s.result(`Made real: ${realWords(made) || 'nothing to add'}. They are things of the map now: move them, take them out, give them years.`);
  };
  return <button className="small" onClick={go} title="Its drawn trees, lamps, pavement and hedges become editable things, no longer following its kind." data-testid="make-real">Make {things.length === 1 ? 'its' : 'their'} close-up editable (trees, lamps, pavement)</button>;
}
