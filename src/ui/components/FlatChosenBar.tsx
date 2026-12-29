// (flatcity-42, D574) A small bar beside what is chosen on a flat or city map, with what is done to it most: its kind,
// a copy, a turn, delete. Everything else stays in its settings at the right; the bar only saves the trip there.
import { useStore } from '../store.ts';
import { updateThing } from '../../domain/flat.ts';
import { BAR_TURN, kindOf, barPlace, dragToMap } from '../chosen-bar.ts';
import { transformThings, boxOfThings } from '../../domain/flat-stamps.ts';
import { chosenOnScreen, chooseFlat, deleteFlat, pasteCopied, flatTakes } from '../flat-tool.ts';
import { kindOptions } from './FlatKinds.tsx';
import type { View } from '../../render-engine/camera.ts';
import { Icon } from './Icon.tsx';
import { isMarked, refitWaits } from '../flat-refit-tool.ts';
import { RefitButton } from './FlatRefit.tsx';

export function FlatChosenBar({ view, frame }: { view: View; frame: { x: number; y: number; w: number; h: number } }) {
  const s = useStore();
  if (s.pageNow() !== 'map' || !flatTakes() || s.flatLineup) return null;
  const at = chosenOnScreen(view);
  if (!at) return null;
  const { things } = at, ids = things.map((t) => t.id), one = things.length === 1 ? things[0] : null;
  const free = things.filter((t) => t.props.locked !== true);
  const screenPic = one?.kind === 'picture' && one.props.on === 'screen';
  const kind = one ? kindOf(one) : null, waits = one ? refitWaits() : null;
  // (A symbol or a name turns on its spot; a line or a shape about its middle, as the settings' Turn does.)
  const turn = (by: number) => {
    if (one && (one.kind === 'symbol' || one.kind === 'name')) { s.execute((w) => updateThing(w, one.id, { props: { rot: Math.round((Number(one.props.rot ?? 0) + by) * 10) / 10 } }, one.kind === 'name' ? 'Turn the name' : 'Turn the symbol')); return; }
    const box = boxOfThings(s.world!, ids), about: [number, number] = box ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : [0, 0];
    const now = s.execute((w) => transformThings(w, s.spaceId, ids, { turn: by, about }, one ? 'Turn it' : 'Turn them'));
    if (now) chooseFlat(now);
  };
  const barW = (kind ? 150 : 0) + (one ? 0 : 80) + 150;
  const { middle, top } = barPlace(at.box, frame.w, frame.h, barW);
  const word = one ? 'it' : 'them';
  // (D8057) The bar is not in the pen's way: a drag begun on it and the wheel over it go on to the map under it.
  const map = () => document.querySelector<HTMLElement>('[data-testid=map-canvas]'), pen = s.tool === 'build';
  return (
    <div className="flat-chosen-bar" style={{ left: frame.x + middle, top: frame.y + top }} onPointerDown={(e) => { e.stopPropagation(); dragToMap(e.nativeEvent, map(), pen); }} onWheel={(e) => { e.stopPropagation(); map()?.dispatchEvent(new WheelEvent('wheel', e.nativeEvent)); }} data-testid="chosen-bar">
      {!one && <span className="muted chosen-bar-count" data-testid="chosen-bar-count">{things.length.toLocaleString('en')} chosen</span>}
      {kind && one && <select value={kind.value} disabled={one.props.locked === true}
        // (Its list opens on a click and not on the press, while a pen is in hand: the press may begin a building.)
        onMouseDown={(e) => { if (pen && 'showPicker' in e.currentTarget) e.preventDefault(); }} onClick={(e) => { if (pen) try { e.currentTarget.showPicker(); } catch { /* (open already, or not allowed here) */ } }}
        onChange={(e) => s.execute((w) => updateThing(w, one.id, { props: { [kind.prop]: e.target.value, ...(kind.block === 'road' ? { width: undefined } : {}) } }, kind.label))} title="Its kind" aria-label="Its kind" data-testid="chosen-bar-kind">{kindOptions(s.world!, kind.block, one.props[kind.prop])}</select>}
      <button className="small" onClick={() => pasteCopied(ids)} title={`A copy beside ${word}, chosen: drag it where it belongs (Ctrl+C, Ctrl+V)`} data-testid="chosen-bar-copy">Copy</button>
      {!screenPic && <>
        <button className="small icon-only" disabled={!free.length} onClick={() => turn(-BAR_TURN)} title={`Turn ${word} ${BAR_TURN}° to the left (more ways to turn and resize: its settings at the right)`} aria-label={`Turn ${BAR_TURN}° left`} data-testid="chosen-bar-turn-left"><Icon name="reset" size={12} /></button>
        <button className="small icon-only" disabled={!free.length} onClick={() => turn(BAR_TURN)} title={`Turn ${word} ${BAR_TURN}° to the right`} aria-label={`Turn ${BAR_TURN}° right`} data-testid="chosen-bar-turn-right"><Icon name="turn" /></button>
      </>}
      <button className="small danger" disabled={!free.length} onClick={() => { const keep = things.filter((t) => t.props.locked === true).map((t) => t.id); if (deleteFlat(ids)) { if (one) s.set({ selection: null }); else chooseFlat(keep); } }} title={free.length ? `Delete ${word} (Delete key; Undo brings ${word} back)` : 'Locked: unlock in its settings first'} data-testid="chosen-bar-delete">Delete</button>
      {/* (D8046) A street or a park drawn in a built city: the blocks beside it are fitted to it. */}
      {one && waits && isMarked(waits, one) && <RefitButton testId="chosen-bar-refit" />}
    </div>
  );
}
