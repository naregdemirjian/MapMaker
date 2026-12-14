// The Connect tool's panel (D398): the kind of line, what it keeps off, and, once two places or more are clicked,
// what the way found is like, with Another way, Keep, Cancel. Nothing is on the map until Keep.
import { useStore } from '../store.ts';
import { formatLength, type FlatSettings } from '../../domain/flat.ts';
import { roadClass, overWater, meetsOf } from '../../domain/flat-kinds.ts';
import { connectPlace, connectTried, keepConnect } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { KindChooser } from './FlatKinds.tsx';

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

export function ConnectOptions({ f }: { f: FlatSettings }) {
  const s = useStore();
  const t = s.flatTool.connect, k = roadClass(t.cls), place = connectPlace(), n = s.flatDraft.length / 2;
  const set = (patch: Partial<FlatToolState['connect']>) => s.set({ flatTool: { ...s.flatTool, connect: { ...s.flatTool.connect, alt: 0, ...patch } } });
  const way = place || n >= 2 ? connectTried() : null;
  const water = overWater(k);
  return (
    <div className="layout-options connect-options" data-testid="connect-options">
      <KindChooser block="road" value={t.cls} onChoose={(kind) => set({ cls: kind.id, width: kind.width })} testId="connect-class" />
      <label className="inline">Width <input type="number" min={0.5} max={200} step={0.5} value={t.width} onChange={(e) => set({ width: num(e.target.value, 0.5, 200, 8) })} data-testid="connect-width" /> m</label>
      {f.ground && <label className="inline" title="It goes round ground steeper than this where it can, the more the steeper; where there is no other way it climbs (0: it goes anywhere, straight over hills)">Shuns slopes <input type="number" min={0} max={100} value={t.steep} onChange={(e) => set({ steep: num(e.target.value, 0, 100, 6) })} data-testid="connect-steep" /> %</label>}
      <label className="check inline" title="It goes round buildings, with a little room"><input type="checkbox" checked={t.offBuilt} onChange={(e) => set({ offBuilt: e.target.checked })} data-testid="connect-off-built" /> Keeps off buildings</label>
      <span className="muted" data-testid="connect-water">{water === 'bridge' ? 'Water: it goes round, or bridges it where that is shorter (its kind says so).' : water === 'tunnel' ? 'Water: it goes round, or tunnels under it where that is shorter (its kind says so).' : 'Water: it runs on over it as on land (its kind says so).'}</span>
      {way && <span className="muted" data-testid="connect-way">{formatLength(way.length, f.unit)}{f.ground ? ` · steepest ${way.steepest < 10 ? way.steepest.toFixed(1) : Math.round(way.steepest)} %` : ''}{way.over >= 1 ? ` · ${formatLength(way.over, f.unit)} ${water === 'tunnel' ? 'under' : 'over'} water` : ''}{t.alt ? ` · way ${t.alt + 1}` : ''}</span>}
      {!place ? (
        <span className="muted" data-testid="connect-hint">{n ? `${n} place${n === 1 ? '' : 's'} · Enter or double-click finishes, Backspace takes one back, Esc gives up`
          : `Click two places or more on the map; double-click the last. The line finds its way between them.${meetsOf(k) === 'join' ? ' A click near a line lands on it (Alt: free).' : ''}`}</span>
      ) : <>
        <button className="small primary" onClick={keepConnect} data-testid="connect-keep" title="Lay this line on the map (Enter). One Undo takes it back.">Keep</button>
        <div className="layout-buttons">
          <button className="small" onClick={() => s.set({ flatTool: { ...s.flatTool, connect: { ...t, alt: (t.alt + 1) % 5 } } })} data-testid="connect-another" title="Another way between the same places, away from the ways shown so far (after five it starts again with the first)">Another way</button>
          <button className="small" onClick={() => s.set({ flatConnect: null })} data-testid="connect-cancel" title="Give these places up (Esc); nothing is laid">Cancel</button>
        </div>
      </>}
    </div>
  );
}
