// (D8046) Beside a street drawn, moved or taken away in a built city, or a park or a building of the user's own put
// there: the button that fits the blocks beside it. On the map where the change is, in the bar of what is chosen, and
// in the Town tool's panel; never by itself.
import { useStore } from '../store.ts';
import type { View } from '../../render-engine/camera.ts';
import { dragToMap } from '../chosen-bar.ts';
import { flatTakes } from '../flat-tool.ts';
import { cityBuilding } from '../flat-city-tool.ts';
import { townBuilding } from '../flat-town-tool.ts';
import { blocksWaiting, leaveBlocks, onlyRoom, refitAt, refitNow, refitWaits } from '../flat-refit-tool.ts';
import { Icon } from './Icon.tsx';

/** The button itself. `what`: what the blocks lie beside. */
export function RefitButton({ what = 'it', testId = 'refit' }: { what?: string; testId?: string }) {
  const busy = townBuilding() || !!cityBuilding(), n = blocksWaiting(), h = refitWaits();
  if (h && onlyRoom(h)) return <button className="small primary" disabled={busy} onClick={() => void refitNow()} title="The city's buildings it stands on go; everything else stays. One Undo takes it back" data-testid={testId}>Make room for it</button>;
  return <button className="small primary" disabled={busy} onClick={() => void refitNow()} title={`Only ${n ? `these ${n.toLocaleString('en')} blocks` : 'the blocks beside it'} (orange) are built again, by the way of their part; everything else stays. One Undo takes it back`} data-testid={testId}>{townBuilding() ? 'Building…' : `Refit the blocks beside ${what}`}</button>;
}
const Leave = ({ testId }: { testId: string }) => <button className="small icon-only" onClick={() => leaveBlocks()} title="Leave the blocks as they are" aria-label="Leave the blocks as they are" data-testid={testId}><Icon name="close" size={12} /></button>;

export function FlatRefitChip({ view, frame }: { view: View; frame: { x: number; y: number; w: number; h: number } }) {
  const s = useStore();
  if (s.pageNow() !== 'map' || !flatTakes() || s.flatLineup || s.flatDraft.length) return null;
  const at = refitAt(view);
  if (!at) return null;
  const pen = s.tool === 'build', map = () => document.querySelector<HTMLElement>('[data-testid=map-canvas]'), top = at.y + 64 < frame.h ? at.y + 28 : at.y - 58, left = Math.max(120, Math.min(frame.w - 120, at.x));
  return (
    <div className="flat-chosen-bar" style={{ left: frame.x + left, top: frame.y + Math.max(4, top) }} onPointerDown={(e) => { e.stopPropagation(); dragToMap(e.nativeEvent, map(), pen); }} onWheel={(e) => { e.stopPropagation(); map()?.dispatchEvent(new WheelEvent('wheel', e.nativeEvent)); }} data-testid="refit-chip">
      <RefitButton /><Leave testId="refit-leave" />
    </div>
  );
}
/** In the Town tool's panel, wherever the change is. */
export function RefitLine() {
  useStore();
  const h = refitWaits(), n = blocksWaiting();
  if (!h) return null;
  return <span className="town-refit" data-testid="town-refit"><span className="muted" title="Orange on the map">{onlyRoom(h) ? 'Buildings under' : n ? `${n.toLocaleString('en')} block${n === 1 ? '' : 's'} beside` : 'The blocks beside'} what you changed.</span> <RefitButton what="it" testId="town-refit-now" /> <Leave testId="town-refit-leave" /></span>;
}
