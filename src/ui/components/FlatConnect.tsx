// The Connect tool's panel (D398): the kind of line, what it keeps off, and, once two places or more are clicked,
// what the way found is like, with Try another, Keep, Cancel. Nothing is on the map until Keep.
import { LenInput, useFieldUnit } from './LenInput.tsx';
import { useStore } from '../store.ts';
import { formatLength, type FlatSettings } from '../../domain/flat.ts';
import { roadClass, overWater, meetsOf } from '../../domain/flat-kinds.ts';
import { connectPlace, connectTried, keepConnect, giveUpConnect } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { Help } from './Help.tsx';
import { KindChooser } from './FlatKinds.tsx';
import { MakerFoot } from './MakerFoot.tsx';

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
      <label className="inline">Width <LenInput min={0.5} max={200} step={0.5} value={t.width} onValue={(v) => set({ width: v })} testId="connect-width" /></label>
      {f.ground && <label className="inline" title="Avoids ground steeper than this where it can (0: goes straight over hills).">Steepest <input type="number" min={0} max={100} value={t.steep} onChange={(e) => set({ steep: num(e.target.value, 0, 100, 6) })} data-testid="connect-steep" /> %</label>}
      <label className="check inline" title="It goes round buildings, with a little room"><input type="checkbox" checked={t.offBuilt} onChange={(e) => set({ offBuilt: e.target.checked })} data-testid="connect-off-built" /> Keeps off buildings</label>
      <span className="muted" data-testid="connect-water">{water === 'bridge' ? 'Water: goes round, or bridges it where shorter.' : water === 'tunnel' ? 'Water: goes round, or tunnels under where shorter.' : 'Water: crosses it as if land.'}</span>
      {way && <span className="muted" data-testid="connect-way">{formatLength(way.length, f.unit)}{f.ground ? ` · steepest ${way.steepest < 10 ? way.steepest.toFixed(1) : Math.round(way.steepest)} %` : ''}{way.over >= 1 ? ` · ${formatLength(way.over, f.unit)} ${water === 'tunnel' ? 'under' : 'over'} water` : ''}{t.alt ? ` · way ${t.alt + 1}` : ''}</span>}
      {!place ? (
        <span className="muted" data-testid="connect-hint">{n ? `${n} place${n === 1 ? '' : 's'} · Enter or double-click finishes, Backspace takes one back, Esc gives up`
          : <>{'Click two places or more on the map; double-click the last. The line finds its way between them.'}{meetsOf(k) === 'join' && <> <Help text="Clicks near a line land on it; hold Alt to place freely." /></>}</>}</span>
      ) : <>
        <MakerFoot id="connect" onKeep={keepConnect} keepTitle="Lay this line on the map (Enter). One Undo takes it back." onAnother={() => s.set({ flatTool: { ...s.flatTool, connect: { ...t, alt: (t.alt + 1) % 5 } } })} anotherTitle="A different route between the same places." anotherLabel="Try another" onBack={t.alt > 0 ? () => s.set({ flatTool: { ...s.flatTool, connect: { ...t, alt: t.alt - 1 } } }) : null} onCancel={() => giveUpConnect()} cancelTitle="Give these places up (Esc); nothing is laid" />
      </>}
    </div>
  );
}
