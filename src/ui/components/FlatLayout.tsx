// The Layout maker's panel (D394): the six layouts with their pictures, the kinds of line they lay, their numbers,
// and Try another, Keep, Cancel. The layout is tried on the map as the numbers change; nothing is on the map until
// Keep, and then it is ordinary lines.
import { useStore } from '../store.ts';
import type { FlatSettings } from '../../domain/flat.ts';
import { formatLength } from '../../domain/flat.ts';
import { LAYOUTS, layoutKind, myLayouts, saveLayout, deleteLayout, type LayoutId } from '../../domain/flat-layout.ts';
import { layoutTried, layoutAsk, keepLayout, layoutWholeMap, peekTemplate } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { KindChooser } from './FlatKinds.tsx';
import { MakerFoot } from './MakerFoot.tsx';
import { HelpNote } from './Help.tsx';

// A small picture of each layout (48 by 32, in lines; the wide roads heavier).
const PICTURES: Record<LayoutId, string> = {
  grid: '<path d="M4 8h40M4 16h40M4 24h40M10 2v28M20 2v28M38 2v28"/><path class="w" d="M29 2v28"/><path d="M24 16L44 4"/>',
  rings: '<circle cx="24" cy="16" r="5"/><path class="w" d="M24 5a11 11 0 110 22a11 11 0 110-22z"/><path d="M24 16L24 1M24 16L39 5M24 16L45 18M24 16L36 30M24 16L16 31M24 16L3 22M24 16L7 4"/>',
  grown: '<path d="M24 16C20 10 22 6 18 1M24 16C30 13 33 8 44 6M24 16C31 19 35 18 45 25M24 16C22 22 25 26 22 31M24 16C16 17 12 14 3 17M19 8C24 9 28 9 32 11M34 19C31 23 28 25 23 26M21 24C16 23 13 20 11 16"/><path class="w" d="M2 27C14 22 30 28 46 21"/>',
  shore: '<path class="s" d="M2 27C12 22 20 29 30 25S42 22 46 24"/><path d="M2 21C12 16 20 23 30 19S42 16 46 18M2 9C12 4 20 11 30 7S42 4 46 6M9 24L8 5M20 26L20 7M31 24L32 4M41 22L42 3"/><path class="w" d="M2 15C12 10 20 17 30 13S42 10 46 12"/>',
  mesh: '<path d="M4 6h40M4 11h40M4 21h40M4 26h40M8 2v28M14 2v28M26 2v28M32 2v28M44 2v28"/><path class="w" d="M4 16h40M20 2v28M38 2v28"/>',
  sectors: '<path d="M2 10l44-6M2 21l44-6M2 32l44-6M9 2l4 29M22 1l4 29M35 0l4 29"/><path class="g" d="M14 12l5-.7.7 5-5 .7zM27 10.300l5-.7.7 5-5 .7zM15.500 23l5-.7.7 5-5 .7zM28.500 21.300l5-.7.7 5-5 .7z"/>',
};

export function LayoutOptions({ f }: { f: FlatSettings }) {
  const s = useStore();
  const t = s.flatTool.layout, kind = layoutKind(t.id), place = s.flatLayout && s.flatLayout.space === s.spaceId ? s.flatLayout : null, n = s.flatDraft.length / 2;
  const set = (patch: Partial<FlatToolState['layout']>) => s.set({ flatTool: { ...s.flatTool, layout: { ...s.flatTool.layout, ...patch } } });
  const setNumber = (key: string, v: number) => set({ numbers: { ...t.numbers, [t.id]: { ...t.numbers[t.id], [key]: v } } });
  const tried = place ? layoutTried() : null;
  const mine = s.world ? myLayouts(s.world) : [];
  const N = t.numbers[t.id];
  const lot = t.id === 'grown' || t.id === 'rings' || (t.id === 'shore' && N.cross > 0) || (N.bends ?? 0) > 0 || (t.id === 'grid' && N.across > 0);
  const save = async () => {
    const name = await s.askText('Save as my layout', 'Its name (this layout with its numbers and kinds, kept in this project)', kind.name, 'Save');
    if (!name?.trim()) return;
    s.execute((w) => saveLayout(w, name, layoutAsk()));
  };
  return (
    <div className="layout-options" data-testid="layout-options">
      {/* (flatcity-115) "Save as my layout…" at the top, as Fill's "Save as my template…". */}
      {place && <button className="small link layout-save-top" onClick={() => void save()} data-testid="layout-save" title="Keep this layout with its numbers and kinds under a name of yours, in this project">Save as my layout…</button>}
      {/* (flatcity-61) A layout is shown on the map while the pointer rests on it, once an outline is given. */}
      <div className="layout-list" role="listbox" aria-label="Layouts" onMouseLeave={() => peekTemplate('layout', null)}>
        {LAYOUTS.map((l) => (
          <button key={l.id} role="option" aria-selected={t.id === l.id} className={`layout-item ${t.id === l.id ? 'on' : ''}`} onMouseEnter={() => { if (place && l.id !== t.id) peekTemplate('layout', l.id); }} onClick={() => { peekTemplate('layout', null); set({ id: l.id }); }} title={`${l.hint}\nAs in ${l.cities}.`} data-testid={`layout-${l.id}`}>
            <svg aria-hidden="true" width={39} height={26} viewBox="0 0 48 32" dangerouslySetInnerHTML={{ __html: PICTURES[l.id] }} />
            <b>{l.name}</b>
          </button>
        ))}
        {mine.map((m) => (
          <span key={m.id} className="layout-mine" data-testid="layout-mine">
            {/* (flatcity-115) Own layouts with the picture of the layout they are made from, as the app's. */}
            <button className="layout-item" onClick={() => set({ id: m.ask.id, numbers: { ...t.numbers, [m.ask.id]: { ...t.numbers[m.ask.id], ...m.ask.numbers } }, main: m.ask.main, wide: m.ask.wide, cover: m.ask.cover, steep: m.ask.steep, seed: m.ask.seed })} title={`Yours: ${layoutKind(m.ask.id).name} with the numbers and kinds you saved`}><svg aria-hidden="true" width={39} height={26} viewBox="0 0 48 32" dangerouslySetInnerHTML={{ __html: PICTURES[m.ask.id] }} /><b>{m.name}</b></button>
            <button className="small link" aria-label={`Delete the layout ${m.name}`} title="Delete this layout of yours (what it laid stays)" onClick={() => s.execute((w) => deleteLayout(w, m.id))}>×</button>
          </span>
        ))}
      </div>
      <HelpNote id="tool-layout" times={0}><span data-testid="layout-cities">{kind.hint} As in {kind.cities}.</span></HelpNote>
      {!place ? <>
        <span className="muted" data-testid="layout-hint">{n ? `${n} point${n === 1 ? '' : 's'} · Enter or double-click finishes, Backspace takes one back, Esc gives up` : 'Click round the part of the map to lay out; double-click to finish.'}</span>
        <button className="small" onClick={layoutWholeMap} data-testid="layout-whole">The whole map</button>
      </> : <>
        <KindChooser block="road" value={t.main} onChoose={(k) => set({ main: k.id })} testId="layout-main" label="Its roads drawn as" tag="-main" />
        <KindChooser block="road" value={t.wide} onChoose={(k) => set({ wide: k.id })} testId="layout-wide" label="Its wide roads as" tag="-wide" />
        {t.id === 'sectors' && <KindChooser block="area" value={t.cover} onChoose={(k) => set({ cover: k.id })} testId="layout-cover" label="Greens" />}
        {kind.fields.map((fd) => fd.check
          ? <label key={fd.key} className="check inline" title={fd.hint}><input type="checkbox" checked={!!N[fd.key]} onChange={(e) => setNumber(fd.key, e.target.checked ? 1 : 0)} data-testid={`layout-n-${fd.key}`} /> {fd.label}</label>
          : <label key={fd.key} className="inline" title={fd.hint}>{fd.label} <input type="number" min={fd.min} max={fd.max} step={fd.step ?? (fd.unit === 'm' ? 10 : 1)} value={N[fd.key] ?? 0} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) setNumber(fd.key, Math.max(fd.min, Math.min(fd.max, v))); }} data-testid={`layout-n-${fd.key}`} />{fd.unit ? ` ${fd.unit}` : ''}</label>)}
        {f.ground && <label className="inline" title="Main roads keep off ground steeper than this (0: they go anywhere). Wide roads go anywhere.">Steepest <input type="number" min={0} max={100} value={t.steep} onChange={(e) => set({ steep: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} data-testid="layout-steep" /> %</label>}
        <label className="check inline" title="The roads inside the outline are taken away first (what of them lies outside stays): for giving a part of a city another layout"><input type="checkbox" checked={t.replace} onChange={(e) => set({ replace: e.target.checked })} data-testid="layout-replace" /> Replace roads there</label>
        <span className="muted" data-testid="layout-count">{tried && (tried.made.roads.length || tried.made.greens.length)
          ? `${tried.made.roads.length.toLocaleString('en')} road${tried.made.roads.length === 1 ? '' : 's'}, ${formatLength(tried.km * 1000, f.unit)}${tried.made.greens.length ? `, ${tried.made.greens.length} greens` : ''}`
          : tried?.made.note || 'Nothing fits in that outline: draw it larger, or make the distances smaller.'}</span>
        {kind.centre && <span className="muted">Click or drag on the map to move the centre.</span>}
        <MakerFoot id="layout" onKeep={keepLayout} keepTitle="Lay these roads on the map (Enter). One Undo takes the whole layout back." onAnother={() => set({ seed: t.seed + 1 })} anotherOff={!lot} anotherTitle={lot ? 'Another draw by lot: the same layout and numbers, bent and joined another way' : 'This layout, with these numbers, has nothing drawn by lot'} onBack={t.seed > 1 ? () => set({ seed: t.seed - 1 }) : null} onCancel={() => s.set({ flatLayout: null })} cancelTitle="Give this outline up (Esc); nothing is laid" />
      </>}
    </div>
  );
}
