// The switches of a map's border moves, together in one place (docs/research/borders/PLAN.md, sections 7 and 10;
// D9008): a group in History's Properties when nothing is chosen, with a small way there from the box at a border, from
// the strip "Moving on this date" and from Play's own menu. And an older map switched over as a whole.
import { useEffect, useMemo, useRef } from 'react';
import { useStore, store, type MenuItem } from '../store.ts';
import { playWay, type BorderMoveSettings, type PlayWay } from '../../domain/border-settings.ts';
import { givesLand, hasBorderMoves, oldWorkOf, setBorderMoves, switchMapOver, type OldWork } from '../../domain/border-switches.ts';
import { filmOver } from '../../presentation/film-moves.ts';
import type { ShotSettings } from '../../presentation/sequence.ts';
import { mapMoves } from '../border-move-ui.ts';

import { PropGroup } from '../shell/Group.tsx';
import { Help } from './Help.tsx';

/** The three ways borders can move, in the same words for History's Play and for a film. */
export const WAYS: Array<[PlayWay, string]> = [['all', 'Move by themselves'], ['recorded', 'Only those recorded as moving'], ['jump', 'Jump']];

/** (While all of them move, in Play and in a film.) */
export const SHORT_ONES = 'While all of them move, one recorded as moving whose own time would pass too quickly to follow is shown a little longer.';

/** One switch of the map in hand: one step for Undo. */
function say(patch: BorderMoveSettings, label: string): void {
  const id = store.spaceId;
  store.execute((w) => setBorderMoves(w, id, patch, label));
}
const setPlayWay = (way: PlayWay): void => say({ play: way === 'all' ? true : way === 'jump' ? 'jump' : false }, `While History plays, borders: ${WAYS.find(([k]) => k === way)![1].toLowerCase()}`);

/** In Play's own menu: how borders move while it plays (none on a star map). */
export function playWayItems(): MenuItem[] {
  if (!hasBorderMoves(store.world?.get('map_space', store.spaceId))) return [];
  const now = playWay(mapMoves(store, store.spaceId));
  return ['divider', { heading: 'Borders, while it plays' }, ...WAYS.map(([k, name]) => ({ label: name, checked: k === now, testId: `history-borders-${k}`, run: () => setPlayWay(k) }))];
}

const count = (n: number, one: string, many: string): string => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const list = (parts: string[]): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
/** What of an older map is still drawn as it was, in words. */
const oldWords = (o: OldWork): string => list([
  ...(o.changes.length ? [count(o.changes.length, 'change recorded as moving', 'changes recorded as moving')] : []),
  ...(o.films.length ? [count(o.films.length, 'film', 'films')] : []),
  ...(o.play ? ['History\'s Play'] : []),
]);

/** An older map: what of it still goes the old way, and one button for all of it. Not there when nothing does. */
function SwitchOver({ spaceId }: { spaceId: string }) {
  const s = useStore(), w = s.world!;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const old = useMemo(() => oldWorkOf(w, spaceId), [w, spaceId, w.tableRevision('effect'), w.tableRevision('sequence'), w.tableRevision('map_space')]);
  // (Only its Play, on a map with no change of land yet: nothing to switch over. What is made from now on is new work.)
  const any = old.changes.length > 0 || old.films.length > 0 || (old.play && w.all('effect').some((f) => f.space_id === spaceId && givesLand(f) && f.event_id !== 'evt_base'));
  // (Switched over: said in the same place, as high as it was, so that nothing moves under the pointer. Gone when the panel is left.)
  const box = useRef<HTMLDivElement>(null), done = useRef<{ words: string; high: number } | null>(null);
  useEffect(() => { if (any) done.current = null; });
  if (!any) return done.current && <div className="old-moves" style={{ minHeight: done.current.high }} data-testid="border-moves-switched"><p className="muted">Switched to the new way: {done.current.words}.</p></div>;
  const words = oldWords(old);
  const go = () => {
    done.current = { words, high: box.current?.offsetHeight ?? 0 };
    s.execute((wd) => switchMapOver(wd, spaceId, (st) => filmOver(st as ShotSettings)));
    s.result(`${words.charAt(0).toUpperCase()}${words.slice(1)}: borders move the new way.`, { label: 'Undo', run: () => { void s.undo(); } });
  };
  return (
    <div className="old-moves" ref={box} data-testid="border-moves-old">
      <p className="muted">Made before border moves were rebuilt, and still shown as they were: <span data-testid="border-moves-old-count">{words}</span>.</p>
      <button className="small" onClick={go} data-testid="border-moves-switch-over" title="Their borders start where their owner's land ends, wait for one another and never jump. One step: Undo brings all of it back exactly. A single change is switched in its own panel, a single film in its Transitions.">Switch all of it to the new way</button>
    </div>
  );
}

/** The group in History's Properties, nothing chosen: every switch of the map's border moves. */
export function BorderMovesGroup() {
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  if (!space || !hasBorderMoves(space)) return null;
  const m = mapMoves(s, space.id), way = playWay(m);
  return (
    <PropGroup id="map:border-moves" title="Border moves">
      <div className="border-moves-set" data-testid="border-moves-set">
        <label>While History plays, borders<select value={way} onChange={(e) => setPlayWay(e.target.value as PlayWay)} data-testid="border-moves-play" title={`Standing on a date, the map is always as it is on that date. A film has its own word, in its Transitions. ${SHORT_ONES}`}>
          {WAYS.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
        </select></label>
        <label className="check"><input type="checkbox" checked={!m.full} onChange={(e) => say({ full: e.target.checked ? undefined : true }, e.target.checked ? 'Each border change arrives before the next' : 'Each border change takes its full time')} data-testid="border-moves-each" /> Each change arrives before the next one sets off<Help text="Off: each takes its full time, and the next one waits for it at the border. Nothing jumps either way." /></label>
        {/* (Off above, nothing is cut short: this one has nothing to say.) */}
        {!m.full && <label className="check"><input type="checkbox" checked={m.keepLengths !== false} onChange={(e) => say({ keepLengths: e.target.checked ? undefined : false }, e.target.checked ? 'Lengths set by hand are never cut short' : 'Lengths set by hand may be cut short')} data-testid="border-moves-keep" /> A length I set is never cut short<Help text="For a change told when it arrives. Off: it is sped up to be done when the next one sets off. A change's own tick wins over this one." /></label>}
        <label className="check"><input type="checkbox" checked={m.outline !== false} onChange={(e) => say({ outline: e.target.checked ? undefined : false }, e.target.checked ? 'Outline the land of the event chosen' : 'No outline round the land of the event chosen')} data-testid="border-moves-outline" /> Outline the land of the event chosen<Help text="A faint dashed line round the land each of its changes takes, to see where to click. Only here in History, never in a film." /></label>
        <SwitchOver key={space.id} spaceId={space.id} />
      </div>
    </PropGroup>
  );
}
