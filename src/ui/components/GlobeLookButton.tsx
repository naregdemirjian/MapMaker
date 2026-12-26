// (D1202) The way to a world's look on the globe (its rings, colours, clouds, air) from where the world is made: one button, for
// the panels of other areas. The globe opens at that world with its look beside it, the rings first.
import { useStore } from '../store.ts';
import { openGlobeLook } from '../globe-state.ts';
import { globeScope } from '../map-views.ts';
import { mapsOfThing } from '../../domain/links.ts';

/** `body`: of a solar system of the user's own (its map: `spaceId`); left out: the planet whose map `spaceId` is. */
export function GlobeLookButton({ spaceId, body }: { spaceId: string; body?: { id: number; kind: string; name: string } }) {
  const s = useStore(), w = s.world, space = w?.get('map_space', spaceId);
  if (!w || !space || body?.kind === 'star' || (!body && globeScope(space) !== 'invented') || !s.viewsNow().some((v) => v.id === 'globe' && !v.disabled)) return null;
  const bare = !!body && !mapsOfThing(w, { body: body.id, name: body.name }, spaceId).length;
  return (
    <button className="small prop-act" onClick={() => (body ? openGlobeLook(spaceId, body.id, bare) : openGlobeLook())} title={`${body?.name ?? 'The planet'} on the globe, with its look beside it`} data-testid="globe-look-of">
      {bare ? 'Rings…' : 'Rings, colours, air…'}
    </button>
  );
}
