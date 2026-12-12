// The Divide tool's panel (D404): a block or an area cut into lots (areas, the lines between them, or both), tried
// on the map as the numbers change, with Keep, Try another, Cancel; or any area cut along a line drawn across it.
import { useStore } from '../store.ts';
import type { FlatSettings } from '../../domain/flat.ts';
import { thingById } from '../../domain/flat.ts';
import { lengthOf } from '../../domain/flat-fill.ts';
import { coverOf } from '../../domain/flat-things.ts';
import { dividePlace, divideTried, keepDivide } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { KindChooser } from './FlatKinds.tsx';

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

export function DivideOptions({ f: _f }: { f: FlatSettings }) {
  const s = useStore();
  const t = s.flatTool.divide, place = dividePlace(), n = s.flatDraft.length / 2;
  const set = (patch: Partial<FlatToolState['divide']>) => s.set({ flatTool: { ...s.flatTool, divide: { ...s.flatTool.divide, ...patch } } });
  const made = place ? divideTried() : null;
  const of = place?.of && s.world ? thingById(s.world, place.of) : null;
  const number = (key: 'wide' | 'deep' | 'unequal', label: string, lo: number, hi: number, unit: string, hint: string, step = 1) => (
    <label className="inline" title={hint}>{label} <input type="number" min={lo} max={hi} step={step} value={t[key]} onChange={(e) => set({ [key]: num(e.target.value, lo, hi, t[key]) } as Partial<FlatToolState['divide']>)} data-testid={`divide-${key}`} /> {unit}</label>
  );
  return (
    <div className="layout-options divide-options" data-testid="divide-options">
      <span className="seg" data-testid="divide-way">
        <button className={`small ${t.way === 'lots' ? 'on' : ''}`} onClick={() => { s.set({ flatDraft: [] }); set({ way: 'lots' }); }} data-testid="divide-lots" title="Click a block closed in by roads or water, or an area of land: it is cut into lots along its sides">Into lots</button>
        <button className={`small ${t.way === 'cut' ? 'on' : ''}`} onClick={() => { s.set({ flatDivide: null }); set({ way: 'cut' }); }} data-testid="divide-cut" title="Draw a line across an area: the area falls into two along it">Along a line</button>
      </span>
      {t.way === 'cut' ? (
        <span className="muted" data-testid="divide-hint">{n ? `${n} point${n === 1 ? '' : 's'} · Enter or double-click cuts, Backspace takes one back, Esc gives up`
          : 'Click along the cut, from outside the area to outside it; double-click the last point. Every area the line passes right through falls into parts, each with its cover and settings; a locked area stays whole.'}</span>
      ) : <>
        {made && <span className="muted" data-testid="divide-made">{made.lots.length.toLocaleString('en')} lot{made.lots.length === 1 ? '' : 's'}{made.lots.length ? ` · usually ${Math.round(made.usual).toLocaleString('en')} m²` : ''} · {made.lines.length.toLocaleString('en')} line{made.lines.length === 1 ? '' : 's'} between</span>}
        {!place ? <span className="muted" data-testid="divide-hint">Click an area of land, or inside a block closed in by roads or water.</span> : <>
          <button className="small primary" onClick={keepDivide} disabled={!made || !made.lots.length || (!t.areas && !t.lines)} data-testid="divide-keep" title="Put the lots on the map (Enter). One Undo takes them back.">Keep</button>
          <div className="layout-buttons">
            <button className="small" onClick={() => set({ seed: t.seed + 1 })} data-testid="divide-another" title="The same numbers, the widths drawn by lot again">Try another</button>
            <button className="small" onClick={() => s.set({ flatDivide: null })} data-testid="divide-cancel" title="Give this area up (Esc); nothing is made">Cancel</button>
          </div>
        </>}
        {number('wide', 'Lots', 1, 2000, 'm wide', 'A lot\'s usual width along the street')}
        {(!t.back || t.ends) && number('deep', t.back ? 'End lots' : 'and', 1, 2000, 'm deep', t.back ? 'How deep the lots across the short ends are' : 'A lot\'s depth from the street. What lies behind the rows stays one piece; where the block is no deeper than two lots, the rows meet in its middle')}
        <label className="check inline" title="Two rows of lots back to back, each reaching to the middle of the block, however deep that is"><input type="checkbox" checked={t.back} onChange={(e) => set({ back: e.target.checked })} data-testid="divide-back" /> Back to back</label>
        <label className="check inline" title="Lots across the block's short ends too, facing the streets there"><input type="checkbox" checked={t.ends} onChange={(e) => set({ ends: e.target.checked })} data-testid="divide-ends" /> Short ends too</label>
        {number('unequal', 'Unequal', 1, 30, '×', 'How unequal the lots\' widths are: the biggest against the smallest, roughly (1: all alike). Try another draws them again', 0.1)}
        <label className="check inline" title="The rows of lots run along the area's own length"><input type="checkbox" checked={t.turn === null} onChange={(e) => set({ turn: e.target.checked ? null : place ? lengthOf(place.outline) : 0 })} data-testid="divide-turn-auto" /> Along the area's length</label>
        {t.turn !== null && <label className="inline" title="Which way the rows of lots run: degrees clockwise from north">Rows run <input type="number" min={0} max={180} value={t.turn} onChange={(e) => set({ turn: num(e.target.value, 0, 180, 0) })} data-testid="divide-turn" /> °</label>}
        <label className="check inline" title="Each lot an area of its own"><input type="checkbox" checked={t.areas} onChange={(e) => set({ areas: e.target.checked })} data-testid="divide-areas" /> Each lot an area</label>
        {t.areas && (of ? <span className="muted" data-testid="divide-of">The lots keep the cover and settings of {of.name || `the ${coverOf(of.props.cover).name.toLowerCase()} clicked`}, which they take the place of.</span>
          : <KindChooser block="area" value={t.cover} onChoose={(k) => set({ cover: k.id })} testId="divide-cover" />)}
        <label className="check inline" title="A line along every edge between two lots: a hedge, a wall, a path"><input type="checkbox" checked={t.lines} onChange={(e) => set({ lines: e.target.checked })} data-testid="divide-lines" /> Lines between the lots</label>
        {t.lines && <KindChooser block="road" value={t.line} onChoose={(k) => set({ line: k.id })} testId="divide-line" />}
      </>}
    </div>
  );
}
