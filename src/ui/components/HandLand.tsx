// The choice of land from the real Earth on a map made by hand (Map Studio, D4040), with the terrain's other choices:
// its land built from large pieces of the real Earth, chosen to fit the outline and the mountains drawn. Off unless asked
// for; the map as it was drawn stays kept, and comes back at a click. (A simulated planet has it at the foot of its map.)
import { useStore } from '../store.ts';
import { HAND_OUTLINE, handLandKept, handLandOf, heightsMadeFrom, standIn } from '../../world-model/hand-land.ts';
import { jobFor, leftWords, secondsLeft, stopJob } from '../jobs.ts';
import { reliefKey, sayMinutes } from '../planet-relief.ts';
import { REAL_LAND_SECONDS } from '../real-land.ts';
import { Help } from './Help.tsx';

export function HandLand({ spaceId }: { spaceId: string }) {
  const s = useStore(), space = s.world?.get('map_space', spaceId), from = heightsMadeFrom(space, s.time);
  if (!space || !from) return null;
  const ground = s.terrainOf(space);
  // (A world without a sea has no shores for the real land to be fitted to.)
  if (ground?.grid.noSea) return null;
  const kept = handLandKept(space), shown = handLandOf(space, s.time), there = shown ? s.reliefState(shown) : 'none';
  const job = jobFor('relief', reliefKey(standIn(space, from.params, { outline: HAND_OUTLINE, of: from.of }))), left = job ? secondsLeft(job, performance.now()) : null;
  const build = (label: string, id: string) => <button className="link" disabled={!ground} onClick={() => s.buildHandLand(spaceId)} title={`Builds this map's land from large pieces of the real Earth's land, chosen to fit the outline and the mountains drawn. Up to ${sayMinutes(REAL_LAND_SECONDS).replace("about ", "")}, in the background; kept with the project. The map as it was drawn stays as it is.`} data-testid={id}>{label}</button>;
  const own = <button className="link" onClick={() => s.showOwnLand(spaceId)} data-testid="hand-land-off">Its own land</button>;
  return (
    <p className="hand-land" data-testid="hand-land">
      {job ? <>Building its land from the real Earth… {Math.floor((job.share ?? 0) * 100)}%{left !== null ? `, ${leftWords(left)}` : ''} {job.stop && <button className="link" onClick={() => void stopJob(job.id)}>Stop</button>}</>
        : shown && there === 'ready' ? <>Its land is from the real Earth · {own}</>
        : shown && there === 'loading' ? <>Its land from the real Earth is being read…</>
        : shown ? <>Its land from the real Earth is not kept here: {build('Build it again', 'hand-land-again')} · {own}</>
        : kept ? <>Changed since its land was built from the real Earth: {build('Build it again', 'hand-land-again')} · {own}</>
        : <>{build('Build its land from the real Earth', 'hand-land-on')} <Help text="Large pieces of the real Earth's land, turned and mirrored, take the place of the land drawn: real mountains, coasts, islands and lakes where yours lie, as fine as the Earth close in (with the internet)." /></>}
    </p>
  );
}
