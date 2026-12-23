// How a film's borders move, in its settings (docs/research/borders/PLAN.md, sections 7 and 9 step 6; D9008): the same
// plain words as the map's switches (BorderMovesGroup.tsx). Shown is only what has an effect for the choice made.
import { useStore } from '../store.ts';
import { inFlow, inTurn } from '../../domain/border-moves.ts';
import { hasBorderMoves } from '../../domain/border-switches.ts';
import { filmBack, filmOver, standBy } from '../../presentation/film-moves.ts';
import { standingFrames } from '../../presentation/film-standing.ts';
import { shotTransitions, type ShotSettings, type ShotTransitions } from '../../presentation/sequence.ts';
import type { PlayWay } from '../../domain/border-settings.ts';
import { NumberField } from '../inputs.tsx';
import { SHORT_ONES, WAYS } from './BorderMovesGroup.tsx';

type Change = (next: ShotSettings) => void;
/** The film's own names for the three ways (kept as they were in every film saved). */
const MODE: Record<PlayWay, ShotTransitions['mode']> = { all: 'all', recorded: 'recorded', jump: 'instant' };
const SAYS: Record<ShotTransitions['mode'], string> = { all: 'Every change is seen moving.', recorded: 'The others are done on their date.', instant: 'Every change is done on its date.' };

/** Transitions, first of all: which border changes move. */
export function FilmWay({ shot, onChange }: { shot: ShotSettings; onChange: Change }) {
  const tr = shotTransitions(shot), lengthens = inTurn(tr.inTurn) && tr.timing === 'seconds' && !tr.restyleRecorded;
  return <>
    <label>Border changes<select value={tr.mode} onChange={(e) => onChange({ ...shot, transitions: { ...tr, mode: e.target.value as ShotTransitions['mode'] } })} data-testid="transition-mode" title={lengthens ? SHORT_ONES : undefined}>
      {WAYS.map(([way, name]) => <option key={way} value={MODE[way]}>{name}</option>)}
    </select></label>
    <p className="muted under-box">{SAYS[tr.mode]}</p>
  </>;
}

/** Transitions, how they are timed: a film made before switched to the new way and back; for a new one, what waits for what. */
export function FilmTurns({ shot, onChange }: { shot: ShotSettings; onChange: Change }) {
  const tr = shotTransitions(shot), turn = inTurn(tr.inTurn), set = (patch: Partial<ShotTransitions>) => onChange({ ...shot, transitions: { ...tr, ...patch } });
  // (With only the recorded ones moving, each by its own dates in history, there is nothing here to choose.)
  const timed = turn && (tr.mode === 'all' || tr.restyleRecorded);
  return <>
    {(!turn || !!tr.switched) && <label className="check" title="On: its changes start where their owner's land ends, wait for one another and never jump, and all of them move. Off: the film exactly as it was before border moves were rebuilt."><input type="checkbox" checked={turn} onChange={(e) => onChange(e.target.checked ? filmOver(shot) : filmBack(shot))} data-testid="transition-new-way" /> Moves the new way</label>}
    {!turn && <p className="muted under-box" data-testid="transition-old-note">Made before border moves were rebuilt: it plays exactly as it did.</p>}
    {timed && <label className="check" title="Off: each takes its full time, and the next one waits for it at the border. Nothing jumps either way."><input type="checkbox" checked={!tr.full} onChange={(e) => set({ full: e.target.checked ? undefined : true })} data-testid="transition-in-turn" /> Each change arrives before the next one sets off</label>}
    {timed && !tr.full && <label title="When changes come faster than the eye can follow (several within a third of a second): one steady flow, at most a second and a half behind the dates and caught up by the last frame; or every change exactly on its date.">Changes too quick to see<select value={inFlow(tr.fast) ? 'flow' : 'dates'} onChange={(e) => set({ fast: e.target.value as 'flow' | 'dates' })} data-testid="transition-fast">
      <option value="flow">In one steady flow, a little behind the dates</option>
      <option value="dates">Each exactly on its date</option>
    </select></label>}
  </>;
}

const tenths = (n: number): number => Math.round(n * 10) / 10;
/** Timing: how long the film stands at its start and at its end; "as needed" off: it stays as it stands now, none included. */
export function FilmStanding({ shot, onChange }: { shot: ShotSettings; onChange: Change }) {
  const s = useStore();
  if (!hasBorderMoves(s.world?.get('map_space', shot.spaceId))) return null;
  // (What is worked out can be more than a short film has room for: said is how long it really stands.)
  const st = shot.standing, real = st ? standingFrames(st, shot.fps, shot.frames) : null;
  const end = (which: 'before' | 'after', name: string, title: string) => {
    const auto = st?.auto === 'both' || st?.auto === which, now = auto ? (real?.[which] ?? 0) / shot.fps : st?.[which] ?? 0;
    return <div className="film-stands">
      <label title={title}>{name}<NumberField min={0} max={600} step={0.5} value={tenths(now)} onCommit={(n) => onChange(standBy(shot, which, n))} testId={`shot-stands-${which}`} /></label>
      <label className="check" title="On: worked out from the changes it shows, within the film's length. Off: it stays as it is now, whatever changes."><input type="checkbox" checked={auto} onChange={(e) => onChange(standBy(shot, which, e.target.checked ? null : now))} data-testid={`shot-stands-${which}-auto`} /> as needed</label>
    </div>;
  };
  return <>
    {end('before', 'Stands at its start (seconds)', 'How long it stays on its first date before the dates run, so that the first change is seen setting off. A number of your own makes the film so much longer or shorter; its dates keep their pace.')}
    {end('after', 'Stands at its end (seconds)', 'How long it stays on its last date: until the last border has arrived, and a second more. A number of your own makes the film so much longer or shorter; its dates keep their pace.')}
  </>;
}
