// The Strip tool's panel (D409): a template to start from, its bands (each the user's to change, take out or add
// to), which side of the line they lie on, and, once a line is drawn, what they make along it, with Keep, Try
// another, Cancel. It is tried on the map as the bands change; nothing is on the map until Keep.
import { useState } from 'react';
import { useStore } from '../store.ts';
import { coverOf, roadClass, buildingClass } from '../../domain/flat-things.ts';
import type { FlatSettings } from '../../domain/flat.ts';
import { STRIP_TEMPLATES, BAND_NAMES, bandRoom, stripRoom, type Band } from '../../domain/flat-strip.ts';
import { stripPlace, stripTried, stripSideNow, stripMoved, keepStrip, peekTemplate } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { KindChooser } from './FlatKinds.tsx';
import { MakerFoot } from './MakerFoot.tsx';
import { HelpNote } from './Help.tsx';

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const NEW: Record<Band['what'], Band> = {
  land: { what: 'land', cover: 'park', width: 30 }, line: { what: 'line', cls: 'road', width: 20 },
  row: { what: 'row', kind: 'house', width: 15, depth: 12, gap: 4, unequal: 2 }, gap: { what: 'gap', width: 10 },
  piers: { what: 'piers', cover: 'yard', width: 3, length: 80, every: 30 }, stops: { what: 'stops', cover: 'yard', width: 4, length: 60, every: 500 },
};

/** A band's kind in a word or two, for its folded line. */
function bandKind(b: Band): string {
  return b.what === 'land' || b.what === 'piers' || b.what === 'stops' ? coverOf(b.cover).name : b.what === 'line' ? roadClass(b.cls).name : b.what === 'row' ? buildingClass(b.kind).name : 'left as it is';
}
/** (flatcity-39) A template's bands side by side, each in its colour and as wide as its room. */
export function BandsPicture({ bands }: { bands: readonly Band[] }) {
  const total = bands.reduce((m, b) => m + Math.max(1, b.what === 'piers' ? b.width : bandRoom(b)), 0) || 1;
  let x = 0;
  return (
    <svg className="template-pic" viewBox="0 0 60 26" width={60} height={26} aria-hidden="true">
      <rect x={0} y={0} width={60} height={26} fill="#f4f0e4" />
      {bands.map((b, i) => {
        const w = (Math.max(1, b.what === 'piers' ? b.width : bandRoom(b)) / total) * 60, at = x;
        x += w;
        const fill = b.what === 'line' ? roadClass(b.cls).fill : b.what === 'row' ? '#9a8470' : b.what === 'gap' ? 'none' : coverOf(b.cover).fill;
        return <g key={i}>
          <rect x={at} y={0} width={w} height={26} fill={fill} stroke={b.what === 'line' ? '#8a6a32' : 'none'} strokeWidth={0.5} />
          {b.what === 'row' && [3, 10, 17].map((y) => <rect key={y} x={at + w * 0.15} y={y} width={w * 0.7} height={5} fill="#6f5a48" />)}
        </g>;
      })}
    </svg>
  );
}

export function StripOptions({ f: _f }: { f: FlatSettings }) {
  const s = useStore();
  const [open, setOpen] = useState<number | null>(null);
  const t = s.flatTool.strip, place = stripPlace(), n = s.flatDraft.length / 2;
  const set = (patch: Partial<FlatToolState['strip']>) => s.set({ flatTool: { ...s.flatTool, strip: { ...s.flatTool.strip, ...patch } } });
  const band = (k: number, patch: Partial<Band>) => set({ bands: t.bands.map((b, i) => (i === k ? ({ ...b, ...patch } as Band) : b)) });
  const made = place && !n ? stripTried() : null, both = t.side === 2, side = place ? stripSideNow() : t.side === -1 ? -1 : 1, moved = made ? stripMoved() : 0;
  const tpl = STRIP_TEMPLATES.find((x) => x.id === t.template), asIs = !!tpl && JSON.stringify(tpl.bands) === JSON.stringify(t.bands);
  const width = (k: number, key: 'width' | 'depth' | 'gap' | 'unequal' | 'length' | 'every', label: string, lo: number, hi: number, unit: string, hint: string, step = 1) => (
    <label className="inline" title={hint}>{label} <input type="number" min={lo} max={hi} step={step} value={(t.bands[k] as unknown as Record<string, number>)[key]} onChange={(e) => band(k, { [key]: num(e.target.value, lo, hi, (t.bands[k] as unknown as Record<string, number>)[key]) } as Partial<Band>)} data-testid={`strip-${k}-${key}`} /> {unit}</label>
  );
  return (
    <div className="layout-options strip-options" data-testid="strip-options">
      {/* (flatcity-39) The templates as a compact grid of small pictures (the bands across); (citybuild-24) shown on the map while the pointer rests on one. */}
      <div className="layout-list template-grid" data-testid="strip-templates" onMouseLeave={() => peekTemplate('strip', null)}>
        {STRIP_TEMPLATES.map((x) => (
          <button key={x.id} className={`layout-item ${t.template === x.id && asIs ? 'on' : ''}`} title={x.hint} onMouseEnter={() => { if (place) peekTemplate('strip', x.bands); }} onClick={() => { peekTemplate('strip', null); set({ template: x.id, bands: x.bands.map((b) => ({ ...b })), seed: 1, side: x.both ? 2 : t.side === 2 ? 0 : t.side }); }} data-testid={`strip-template-${x.id}`}>
            <BandsPicture bands={x.bands} />
            <span>{x.name}</span>
          </button>
        ))}
      </div>
      <span className="muted" data-testid="strip-from">{asIs && tpl ? `${tpl.name}, as measured. Every band below is yours to change.` : tpl ? `Your own strip (begun from ${tpl.name}).` : 'Your own strip.'}</span>
      {made && <span className="muted" data-testid="strip-made">{Math.round(made.length).toLocaleString('en')} m long · {Math.round(stripRoom(t.bands, both)).toLocaleString('en')} m wide{made.buildings.length ? ` · ${made.buildings.length.toLocaleString('en')} building${made.buildings.length === 1 ? '' : 's'}` : ''}</span>}
      {!place ? (
        <span className="muted" data-testid="strip-hint">{n ? `${n} point${n === 1 ? '' : 's'} · Enter or double-click finishes, Backspace takes one back, Esc gives up`
          : 'Click along the shore, the bank or the road the strip is to follow; double-click the last point. The bands lie beside it, the first one next to it.'}</span>
      ) : <>
        <MakerFoot id="strip" onKeep={keepStrip} keepOff={!made || (!made.areas.length && !made.lines.length && !made.buildings.length)} keepTitle="Put these bands on the map (Enter). One Undo takes them back." onAnother={() => set({ seed: t.seed + 1 })} anotherTitle="The same bands, the buildings' sizes drawn by lot again" onBack={t.seed > 1 ? () => set({ seed: t.seed - 1 }) : null} onCancel={() => s.set({ flatStrip: null })} cancelTitle="Give this line up (Esc); nothing is made" />
      </>}
      <span className="seg" data-testid="strip-side" title="Which side of the line the bands lie on, seen the way the line was drawn. At first: the drier side (away from the water)">
        <button className={`small ${t.side === 0 ? 'on' : ''}`} onClick={() => set({ side: 0 })} data-testid="strip-side-dry">Away from water</button>
        <button className={`small ${t.side === 1 ? 'on' : ''}`} onClick={() => set({ side: 1 })} data-testid="strip-side-left">Left</button>
        <button className={`small ${t.side === -1 ? 'on' : ''}`} onClick={() => set({ side: -1 })} data-testid="strip-side-right">Right</button>
        <button className={`small ${both ? 'on' : ''}`} onClick={() => set({ side: 2 })} data-testid="strip-side-both" title="At both sides of the line, for a road and what stands along it: the first band lies on the line itself (a road along it, or land half at either side), the others at either side of it">Both</button>
      </span>
      {place && t.side === 0 && <span className="muted" data-testid="strip-side-now">The bands lie to the {side === 1 ? 'left' : 'right'} of the line as drawn.</span>}
      {both && <HelpNote id="tool-strip-both" times={0}><span data-testid="strip-both-now">Band 1 lies on the line itself; the others at both sides of it. Along a road that is on the map already, make band 1 Empty.</span></HelpNote>}
      {!both && <label className="inline" title="Where the line you draw runs within 80 m of water (the sea, a lake, a river), it is moved onto the water's edge, so the first band begins at the water. Untick to keep the line exactly as drawn"><input type="checkbox" checked={t.shore} onChange={(e) => set({ shore: e.target.checked })} data-testid="strip-shore" /> Follow the shore</label>}
      {place && !both && t.shore && moved > 0 && <span className="muted" data-testid="strip-shore-now">The line was moved onto the water's edge.</span>}
      <div className="strip-bands" data-testid="strip-bands">
        {t.bands.map((b, k) => (
          <div key={k} className={`strip-band ${open === k ? 'open' : 'shut'}`} data-testid={`strip-band-${k}`}>
            <div className="strip-band-head">
              {/* (flatcity-70) Each band one line (number, what, its kind, its width) that opens on a click. */}
              <button className="small link strip-band-open" aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)} data-testid={`strip-${k}-open`}><b>{open === k ? '▾' : '▸'} {k + 1}. {BAND_NAMES[b.what]}</b>{open !== k && <span className="muted"> · {bandKind(b)}</span>}</button><span className="muted nowrap">{(b.what === 'piers' ? b.length : bandRoom(b)).toLocaleString('en', { maximumFractionDigits: 1 })} m</span>
              <button className="small link" disabled={k === 0} onClick={() => set({ bands: t.bands.map((x, i) => (i === k - 1 ? t.bands[k] : i === k ? t.bands[k - 1] : x)) })} title="Nearer the line" data-testid={`strip-${k}-up`}>↑</button>
              {/* (flatcity-120) And down, away from the line. */}
              <button className="small link" disabled={k === t.bands.length - 1} onClick={() => set({ bands: t.bands.map((x, i) => (i === k + 1 ? t.bands[k] : i === k ? t.bands[k + 1] : x)) })} title="Farther from the line" data-testid={`strip-${k}-down`}>↓</button>
              <button className="small link" onClick={() => set({ bands: t.bands.filter((_, i) => i !== k) })} title="Take this band out" data-testid={`strip-${k}-out`}>×</button>
            </div>
            {open === k && <>
            {b.what === 'land' && <><KindChooser block="area" value={b.cover} onChoose={(c) => band(k, { cover: c.id })} testId={`strip-${k}-cover`} tag={`band ${k + 1}`} />{width(k, 'width', 'Wide', 1, 5000, 'm', 'How wide this band is, across the strip')}</>}
            {b.what === 'line' && <><KindChooser block="road" value={b.cls} onChoose={(c) => band(k, { cls: c.id })} testId={`strip-${k}-cls`} tag={`band ${k + 1}`} />{width(k, 'width', 'Band width', 1, 5000, 'm', 'The room this line is given, across the strip: it runs in the middle of it')}</>}
            {b.what === 'row' && <>
              <KindChooser block="building" value={b.kind} onChoose={(c) => band(k, { kind: c.id })} testId={`strip-${k}-kind`} tag={`band ${k + 1}`} />
              {width(k, 'width', 'Wide', 2, 400, 'm', 'A building\'s usual width along the strip', 0.5)}
              {width(k, 'depth', 'Deep', 2, 400, 'm', 'A building\'s depth, away from the line: the room this band takes', 0.5)}
              {width(k, 'gap', 'Gap', 0, 200, 'm', 'From one building to the next', 0.5)}
              {width(k, 'unequal', 'Unequal', 1, 30, 'times as big', 'How unequal the buildings are: the biggest tenth against the smallest (1: all alike)', 0.1)}
            </>}
            {b.what === 'gap' && width(k, 'width', 'Wide', 1, 5000, 'm', 'Room left as it is')}
            {b.what === 'piers' && <>
              <KindChooser block="area" value={b.cover} onChoose={(c) => band(k, { cover: c.id })} testId={`strip-${k}-cover`} tag={`band ${k + 1}`} />
              {width(k, 'length', 'Long', 2, 2000, 'm', 'How far a pier reaches out from the line, at its other side (the water)')}
              {width(k, 'width', 'Wide', 0.5, 500, 'm', 'A pier\'s width', 0.5)}
              {width(k, 'every', 'Every', 2, 5000, 'm', 'From one pier to the next, along the line')}
              {both && <span className="muted">Piers lie at the other side of a strip: not made at both sides.</span>}
            </>}
            {b.what === 'stops' && <>
              <KindChooser block="area" value={b.cover} onChoose={(c) => band(k, { cover: c.id })} testId={`strip-${k}-cover`} tag={`band ${k + 1}`} />
              {width(k, 'length', 'Long', 2, 1000, 'm', 'A platform\'s length along the line')}
              {width(k, 'width', 'Wide', 1, 100, 'm', 'A platform\'s width: the room this band takes', 0.5)}
              {width(k, 'every', 'Every', 20, 20000, 'm', 'From one stop to the next, along the line')}
            </>}
            </>}
          </div>
        ))}
      </div>
      <div className="layout-buttons strip-add" data-testid="strip-add">
        {(['land', 'line', 'row', 'gap', 'piers', 'stops'] as const).map((w) => <button key={w} className="small" onClick={() => { set({ bands: [...t.bands, { ...NEW[w] }] }); setOpen(t.bands.length); }} title={`Add a band at the far side: ${BAND_NAMES[w].toLowerCase()}`} data-testid={`strip-add-${w}`}>+ {BAND_NAMES[w]}</button>)}
      </div>
    </div>
  );
}
