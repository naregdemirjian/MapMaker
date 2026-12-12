// The Strip tool's panel (D409): a template to start from, its bands (each the user's to change, take out or add
// to), which side of the line they lie on, and, once a line is drawn, what they make along it, with Keep, Try
// another, Cancel. It is tried on the map as the bands change; nothing is on the map until Keep.
import { useStore } from '../store.ts';
import type { FlatSettings } from '../../domain/flat.ts';
import { STRIP_TEMPLATES, BAND_NAMES, bandRoom, type Band } from '../../domain/flat-strip.ts';
import { stripPlace, stripTried, stripSideNow, stripMoved, keepStrip } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { KindChooser } from './FlatKinds.tsx';

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const NEW: Record<Band['what'], Band> = {
  land: { what: 'land', cover: 'park', width: 30 }, line: { what: 'line', cls: 'road', width: 20 },
  row: { what: 'row', kind: 'house', width: 15, depth: 12, gap: 4, unequal: 2 }, gap: { what: 'gap', width: 10 },
};

export function StripOptions({ f: _f }: { f: FlatSettings }) {
  const s = useStore();
  const t = s.flatTool.strip, place = stripPlace(), n = s.flatDraft.length / 2;
  const set = (patch: Partial<FlatToolState['strip']>) => s.set({ flatTool: { ...s.flatTool, strip: { ...s.flatTool.strip, ...patch } } });
  const band = (k: number, patch: Partial<Band>) => set({ bands: t.bands.map((b, i) => (i === k ? ({ ...b, ...patch } as Band) : b)) });
  const made = place && !n ? stripTried() : null, side = place ? stripSideNow() : t.side || 1, moved = made ? stripMoved() : 0;
  const tpl = STRIP_TEMPLATES.find((x) => x.id === t.template), asIs = !!tpl && JSON.stringify(tpl.bands) === JSON.stringify(t.bands);
  const width = (k: number, key: 'width' | 'depth' | 'gap' | 'unequal', label: string, lo: number, hi: number, unit: string, hint: string, step = 1) => (
    <label className="inline" title={hint}>{label} <input type="number" min={lo} max={hi} step={step} value={(t.bands[k] as unknown as Record<string, number>)[key]} onChange={(e) => band(k, { [key]: num(e.target.value, lo, hi, (t.bands[k] as unknown as Record<string, number>)[key]) } as Partial<Band>)} data-testid={`strip-${k}-${key}`} /> {unit}</label>
  );
  return (
    <div className="layout-options strip-options" data-testid="strip-options">
      <div className="layout-list" data-testid="strip-templates">
        {STRIP_TEMPLATES.map((x) => (
          <button key={x.id} className={`layout-item ${t.template === x.id && asIs ? 'on' : ''}`} title={x.hint} onClick={() => set({ template: x.id, bands: x.bands.map((b) => ({ ...b })), seed: 1 })} data-testid={`strip-template-${x.id}`}>
            <span>{x.name}</span>
          </button>
        ))}
      </div>
      <span className="muted" data-testid="strip-from">{asIs && tpl ? `${tpl.name}, as measured. Every band below is yours to change.` : tpl ? `Your own strip (begun from ${tpl.name}).` : 'Your own strip.'}</span>
      {made && <span className="muted" data-testid="strip-made">{Math.round(made.length).toLocaleString('en')} m long · {Math.round(made.room).toLocaleString('en')} m wide{made.buildings.length ? ` · ${made.buildings.length.toLocaleString('en')} building${made.buildings.length === 1 ? '' : 's'}` : ''}</span>}
      {!place ? (
        <span className="muted" data-testid="strip-hint">{n ? `${n} point${n === 1 ? '' : 's'} · Enter or double-click finishes, Backspace takes one back, Esc gives up`
          : 'Click along the shore, the bank or the road the strip is to follow; double-click the last point. The bands lie beside it, the first one next to it.'}</span>
      ) : <>
        <button className="small primary" onClick={keepStrip} disabled={!made || (!made.areas.length && !made.lines.length && !made.buildings.length)} data-testid="strip-keep" title="Put these bands on the map (Enter). One Undo takes them back.">Keep</button>
        <div className="layout-buttons">
          <button className="small" onClick={() => set({ seed: t.seed + 1 })} data-testid="strip-another" title="The same bands, the buildings' sizes drawn by lot again">Try another</button>
          <button className="small" onClick={() => s.set({ flatStrip: null })} data-testid="strip-cancel" title="Give this line up (Esc); nothing is made">Cancel</button>
        </div>
      </>}
      <span className="seg" data-testid="strip-side" title="Which side of the line the bands lie on, seen the way the line was drawn. At first: the drier side (away from the water)">
        <button className={`small ${t.side === 0 ? 'on' : ''}`} onClick={() => set({ side: 0 })} data-testid="strip-side-dry">Dry side</button>
        <button className={`small ${t.side === 1 ? 'on' : ''}`} onClick={() => set({ side: 1 })} data-testid="strip-side-left">Left</button>
        <button className={`small ${t.side === -1 ? 'on' : ''}`} onClick={() => set({ side: -1 })} data-testid="strip-side-right">Right</button>
      </span>
      {place && t.side === 0 && <span className="muted" data-testid="strip-side-now">The bands lie to the {side === 1 ? 'left' : 'right'} of the line as drawn.</span>}
      <label className="inline" title="Where the line you draw runs within 80 m of water (the sea, a lake, a river), it is moved onto the water's edge, so the first band begins at the water. Untick to keep the line exactly as drawn"><input type="checkbox" checked={t.shore} onChange={(e) => set({ shore: e.target.checked })} data-testid="strip-shore" /> Follow the shore</label>
      {place && t.shore && moved > 0 && <span className="muted" data-testid="strip-shore-now">The line was moved onto the water's edge.</span>}
      <div className="strip-bands" data-testid="strip-bands">
        {t.bands.map((b, k) => (
          <div key={k} className="strip-band" data-testid={`strip-band-${k}`}>
            <div className="strip-band-head">
              <b>{k + 1}. {BAND_NAMES[b.what]}</b><span className="muted nowrap">{Math.round(bandRoom(b))} m</span>
              <button className="small link" disabled={k === 0} onClick={() => set({ bands: t.bands.map((x, i) => (i === k - 1 ? t.bands[k] : i === k ? t.bands[k - 1] : x)) })} title="Nearer the line" data-testid={`strip-${k}-up`}>↑</button>
              <button className="small link" onClick={() => set({ bands: t.bands.filter((_, i) => i !== k) })} title="Take this band out" data-testid={`strip-${k}-out`}>×</button>
            </div>
            {b.what === 'land' && <><KindChooser block="area" value={b.cover} onChoose={(c) => band(k, { cover: c.id })} testId={`strip-${k}-cover`} tag={`band ${k + 1}`} />{width(k, 'width', 'Wide', 1, 5000, 'm', 'How wide this band is, across the strip')}</>}
            {b.what === 'line' && <><KindChooser block="road" value={b.cls} onChoose={(c) => band(k, { cls: c.id })} testId={`strip-${k}-cls`} tag={`band ${k + 1}`} />{width(k, 'width', 'Room', 1, 5000, 'm', 'The room this line is given, across the strip: it runs in the middle of it')}</>}
            {b.what === 'row' && <>
              <KindChooser block="building" value={b.kind} onChoose={(c) => band(k, { kind: c.id })} testId={`strip-${k}-kind`} tag={`band ${k + 1}`} />
              {width(k, 'width', 'Wide', 2, 400, 'm', 'A building\'s usual width along the strip', 0.5)}
              {width(k, 'depth', 'Deep', 2, 400, 'm', 'A building\'s depth, away from the line: the room this band takes', 0.5)}
              {width(k, 'gap', 'Gap', 0, 200, 'm', 'From one building to the next', 0.5)}
              {width(k, 'unequal', 'Unequal', 1, 30, '×', 'How unequal the buildings are: the biggest tenth against the smallest (1: all alike)', 0.1)}
            </>}
            {b.what === 'gap' && width(k, 'width', 'Wide', 1, 5000, 'm', 'Room left as it is')}
          </div>
        ))}
      </div>
      <div className="layout-buttons strip-add" data-testid="strip-add">
        {(['land', 'line', 'row', 'gap'] as const).map((w) => <button key={w} className="small" onClick={() => set({ bands: [...t.bands, { ...NEW[w] }] })} title={`Add a band at the far side: ${BAND_NAMES[w].toLowerCase()}`} data-testid={`strip-add-${w}`}>+ {BAND_NAMES[w]}</button>)}
      </div>
    </div>
  );
}
