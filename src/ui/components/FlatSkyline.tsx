// The Skyline tool's panel (D419): peaks placed on the map (how high, how far the heights fall away), the three
// numbers of the user's, and what they would give the buildings, with Keep, Try another, Cancel. It is tried on the
// map as the numbers change; no building is changed until Keep.
import { useStore } from '../store.ts';
import { skylinePlace, skylineTried, skylineDragged, keepSkyline } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { MakerFoot } from './MakerFoot.tsx';
import { HelpNote } from './Help.tsx';

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) && v.trim() !== '' ? Math.max(lo, Math.min(hi, n)) : d; };
const count = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

export function SkylineOptions() {
  const s = useStore();
  const t = s.flatTool.skyline, place = skylinePlace(), tried = place ? skylineTried() : null, made = tried?.made ?? null;
  const set = (patch: Partial<FlatToolState['skyline']>) => s.set({ flatTool: { ...s.flatTool, skyline: { ...s.flatTool.skyline, ...patch } } });
  const peak = (k: number, patch: { height?: number; reach?: number } | null) => {
    if (!place) return;
    const peaks = patch ? place.peaks.map((p, i) => (i === k ? { ...p, ...patch } : p)) : place.peaks.filter((_, i) => i !== k);
    s.set({ flatSkyline: peaks.length ? { ...place, peaks } : null });
  };
  const changes = made ? made.rises.length + made.back.length : 0;
  return (
    <div className="layout-options strip-options" data-testid="skyline-options">
      <HelpNote id="tool-skyline" times={0}><span data-testid="skyline-hint">{place
        ? 'Click for another peak. Drag a peak to move it, its ring to say how far the heights fall away.'
        : 'Click where the city peaks, and drag outwards as far as the heights fall away. The buildings there get heights; none is made.'}</span></HelpNote>
      <div className="strip-band">
        <b>A new peak</b>
        <label className="inline sky-num" title="How high the tallest building stands at a peak you place next"><span>High</span> <input type="number" min={3} max={2000} value={t.height} onChange={(e) => set({ height: num(e.target.value, 3, 2000, t.height) })} data-testid="skyline-height" /><span className="unit">m</span></label>
        <label className="inline sky-num" title="How far from the peak the heights fall away to the buildings as they are (dragging says it too). Real skylines round a tower of 200 m are back under 26 m at 1 to 2 km"><span>Falls away over</span> <input type="number" min={10} max={20000} step={50} value={t.reach} onChange={(e) => set({ reach: num(e.target.value, 10, 20000, t.reach) })} data-testid="skyline-reach" /><span className="unit">m</span></label>
      </div>
      {place && <div className="strip-bands" data-testid="skyline-peaks">
        {place.peaks.map((p, k) => (
          <div className="strip-band" key={k} data-testid={`skyline-peak-${k}`}>
            <b>Peak {k + 1}</b>
            <label className="inline sky-num"><span>High</span> <input type="number" min={3} max={2000} value={p.height} onChange={(e) => peak(k, { height: num(e.target.value, 3, 2000, p.height) })} data-testid={`skyline-peak-height-${k}`} /><span className="unit">m</span></label>
            <label className="inline sky-num"><span>Falls away over</span> <input type="number" min={10} max={20000} step={50} value={p.reach} onChange={(e) => peak(k, { reach: num(e.target.value, 10, 20000, p.reach) })} data-testid={`skyline-peak-reach-${k}`} /><span className="unit">m</span></label>
            <button className="small" onClick={() => peak(k, null)} title="Take this peak away" data-testid={`skyline-peak-remove-${k}`}>Take away</button>
          </div>
        ))}
      </div>}
      <div className="strip-band">
        {/* (flatcity-121) The middle box has a heading too. */}
        <b>The buildings around</b>
        <label className="inline sky-num" title="How many of the buildings inside stay as they are, in a hundred (beside real towers more than half stay low)"><span>Stay as they are</span> <input type="number" min={0} max={100} value={t.low} onChange={(e) => set({ low: num(e.target.value, 0, 100, t.low) })} data-testid="skyline-low" /><span className="unit">%</span></label>
        <label className="inline sky-num" title="How much the larger buildings rise above the smaller: 0, by lot alone; 100, by the size of the footprint alone (real towers stand on the largest footprints)"><span>Larger ones rise higher</span> <input type="number" min={0} max={100} step={5} value={t.rise} onChange={(e) => set({ rise: num(e.target.value, 0, 100, t.rise) })} data-testid="skyline-rise" /><span className="unit">%</span></label>
        <label className="check" title="A building whose height or floors you typed yourself keeps them"><input type="checkbox" checked={t.keepHand} onChange={(e) => set({ keepHand: e.target.checked })} data-testid="skyline-keep-hand" /> Keep heights set by hand</label>
      </div>
      <div className="strip-band">
        <b>From the side</b>
        <button className={`small ${s.flatSideDraw ? 'on' : ''}`} onClick={() => s.set({ flatSideDraw: !s.flatSideDraw })} data-testid="skyline-side" title="Press on the map where the view begins and drag to where it ends: the buildings along that line are shown from the side, over the map. Drag a top there to set a height">{s.flatSideDraw ? 'Now drag a line on the map…' : s.flatSide ? 'Another line…' : 'Side view along a line…'}</button>
      </div>
      {place && skylineDragged() && <span className="muted">Let go to see the heights.</span>}
      {tried?.error && <span className="muted warn" data-testid="skyline-error">{tried.error}</span>}
      {made && <span className="muted" data-testid="skyline-made">
        {made.inside ? `${count(made.inside, 'building')} inside · ${made.rises.length.toLocaleString('en')} get a height${made.back.length ? ` · ${made.back.length.toLocaleString('en')} go back to their kind's` : ''}${made.kept ? ` · ${made.kept.toLocaleString('en')} set by hand stay` : ''}${made.locked ? ` · ${made.locked.toLocaleString('en')} locked stay` : ''}${made.tallest ? ` · tallest ${made.tallest} m, half under ${made.half} m, nine in ten under ${made.nine} m` : ''}`
          : 'No building stands inside: place a peak on buildings.'}
      </span>}
      {place && <>
        <MakerFoot id="skyline" onKeep={keepSkyline} keepOff={!changes} keepTitle="Give the buildings these heights (Enter). One Undo takes it back." onAnother={() => set({ seed: t.seed + 1 })} anotherTitle="The same peaks and numbers, drawn by lot again" onBack={t.seed > 1 ? () => set({ seed: t.seed - 1 }) : null} onCancel={() => s.set({ flatSkyline: null })} cancelTitle="Give the peaks up (Esc); nothing is changed" />
      </>}
    </div>
  );
}
