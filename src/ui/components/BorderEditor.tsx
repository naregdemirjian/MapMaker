// How borders look (D183): the borders between countries and their edges against nobody, for a whole layer, and
// special borders between two named countries (from a country's panel): colour, width, dashes, a double line, a
// casing, ticks, a hand-drawn look, a soft edge, a glow and marching dashes.
import { useMemo, useState } from 'react';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { NumberField } from '../inputs.tsx';
import { Keyed, KeyPart, KeyThing } from './Keyed.tsx';
import { EFFECT_DEFAULTS, countryLookOf, type Effect } from '../../render-engine/country-look.ts';
import { DASHES, DASH_NAMES, DEFAULT_BORDER, layerBordersOf, pairKey, type BorderStyle, type DashKind, type LayerBorders } from '../../render-engine/border-look.ts';
import { Icon } from './Icon.tsx';

/** An editor of one border style. */
export function BorderStyleEditor({ value, onChange, idPrefix }: { value: BorderStyle; onChange: (next: BorderStyle) => void; idPrefix: string }) {
  const set = (patch: Partial<BorderStyle>) => onChange({ ...value, ...patch });
  const n = (key: keyof BorderStyle, label: string, min: number, max: number, step: number, title?: string) => (
    <label title={title}>{label}<Keyed path={[key]} value={value[key]} label={label} testId={`${idPrefix}-${key}`}><NumberField min={min} max={max} step={step} value={value[key] as number} def={typeof DEFAULT_BORDER[key] === 'number' ? DEFAULT_BORDER[key] as number : undefined} onCommit={(x) => set({ [key]: x } as Partial<BorderStyle>)} testId={`${idPrefix}-${key}`} /></Keyed></label>
  );
  return (
    <div className="border-style effect-fields" data-testid={`${idPrefix}-style`}>
      {/* (D534, looks-111) Said, not hidden in a tip: a colour of its own, or the map's border colour; a width of its own, or the layer's. */}
      <label>Colour
        <span className="inline">
          <label className="check"><input type="checkbox" checked={value.color !== null} onChange={(e) => set({ color: e.target.checked ? '#101820' : null })} data-testid={`${idPrefix}-own-color`} /> Own</label>
          {value.color === null && <span className="muted small-text">the map's border colour</span>}
          {value.color !== null && <Keyed path={['color']} value={value.color} label="Colour" testId={`${idPrefix}-color`}><input type="color" value={value.color} onChange={(e) => set({ color: e.target.value })} data-testid={`${idPrefix}-color`} /></Keyed>}
        </span>
      </label>
      <label title="Width (0: the layer's border width)">{value.width == null ? 'Width (as the layer)' : 'Width'}
        <Keyed path={['width']} value={value.width ?? undefined} label="Width" testId={`${idPrefix}-width`}><NumberField min={0} max={40} step={0.25} value={value.width ?? 0} def={DEFAULT_BORDER.width ?? 0} onCommit={(x) => set({ width: x > 0 ? x : null })} testId={`${idPrefix}-width`} /></Keyed>
      </label>
      <label>Strength (%)<Keyed path={['opacity']} value={value.opacity} label="Strength (%)" testId={`${idPrefix}-opacity`}><NumberField min={0} max={100} step={5} value={Math.round(value.opacity * 100)} def={Math.round(DEFAULT_BORDER.opacity * 100)} onCommit={(x) => set({ opacity: x / 100 })} /></Keyed></label>
      <label>Dashes
        <select value={value.dash} onChange={(e) => set({ dash: e.target.value as DashKind })} data-testid={`${idPrefix}-dash`}>
          {DASHES.map((d) => <option key={d} value={d}>{DASH_NAMES[d]}</option>)}
        </select>
      </label>
      {value.dash !== 'solid' && n('dashScale', 'Dash length (×)', 0.25, 8, 0.25)}
      {value.dash !== 'solid' && n('march', 'Marching (px/s)', -400, 400, 5, 'The dashes move along the border as time on screen passes (0: still)')}
      {n('double', 'Double line gap', 0, 30, 0.5, 'Two lines with this gap between them (0: one line)')}
      {n('casing', 'Casing', 0, 30, 0.5, 'A wider line under it in another colour (0: none)')}
      {value.casing > 0 && <label>Casing colour<Keyed path={['casingColor']} value={value.casingColor} label="Casing colour" testId={`${idPrefix}-casingColor`}><input type="color" value={value.casingColor} onChange={(e) => set({ casingColor: e.target.value })} /></Keyed></label>}
      {n('ticks', 'Ticks every (px)', 0, 200, 1, 'Short lines across it, as on old maps\' frontiers and railways (0: none)')}
      {value.ticks > 0 && n('tickLength', 'Tick length', 1, 40, 0.5)}
      {n('sketch', 'Hand-drawn', 0, 3, 1, 'Drawn as if by hand: up to three strokes a little apart')}
      {n('soft', 'Soft edge', 0, 40, 0.5, 'The line softened by so many pixels')}
      {n('glow', 'Glow', 0, 80, 1, 'A glow round the line (0: none)')}
      {value.glow > 0 && <label>Glow colour<Keyed path={['glowColor']} value={value.glowColor} label="Glow colour" testId={`${idPrefix}-glowColor`}><input type="color" value={value.glowColor} onChange={(e) => set({ glowColor: e.target.value })} /></Keyed></label>}
    </div>
  );
}

const bordersOfLayer = (style: string): LayerBorders => layerBordersOf(parseJSON<{ borders?: unknown }>(style, {}).borders) ?? { between: null, coast: null, pairs: [] };

/** A layer's borders: between countries, and against nobody (coasts and unclaimed land). */
export function LayerBordersSection({ layerId }: { layerId: string }) {
  const s = useStore();
  const l = s.lookWorld!.get('layer', layerId);
  if (!l) return null;
  const b = bordersOfLayer(l.style);
  const save = (next: LayerBorders) => s.executeLooks((w) => cmd.setLayerBorders(w, layerId, next));
  const part = (key: 'between' | 'coast', title: string) => (
    <details open={key === 'between'}>
      <summary>{title}{b[key] ? ' (own style)' : ''}</summary>
      {b[key] ? (
        <KeyPart path={['style', 'borders', key]} label={key === 'between' ? 'Borders between countries' : 'Borders against nobody'}>
          <BorderStyleEditor value={b[key]!} onChange={(v) => save({ ...b, [key]: v })} idPrefix={`border-${key}`} />
        </KeyPart>
      ) : <BorderStyleEditor value={DEFAULT_BORDER} onChange={(v) => save({ ...b, [key]: v })} idPrefix={`border-${key}`} />}
      {b[key] && <button className="small" onClick={() => save({ ...b, [key]: null })}>Plain border again</button>}
    </details>
  );
  return (
    // (D534, looks-109, -110) The borders between countries open at once, in their own group; plain words.
    <div className="layer-option layer-borders" data-testid="layer-borders">
      {part('between', 'Between countries')}
      {part('coast', 'Along coasts and unclaimed land')}
      {b.pairs.length > 0 && <p className="muted">{b.pairs.length} special border{b.pairs.length === 1 ? '' : 's'} between two countries (in their panels).</p>}
    </div>
  );
}

/** Special borders between this country and others, on the layer being drawn on. */
export function CountryBordersSection({ id }: { id: string }) {
  const s = useStore();
  const w = s.lookWorld!;
  const layer = w.get('layer', s.layerId);
  const [other, setOther] = useState('');
  // (Worked out once for each date, country and change of the map: a big map has many borders.)
  const nearIds = useMemo(() => (layer?.kind === 'partition' ? neighboursOf(s, layer.id, id) : []), [layer?.id, id, s.time.day, s.time.ms, w]);
  if (!layer || layer.kind !== 'partition') return null;
  const b = bordersOfLayer(layer.style);
  const mine = b.pairs.filter((p) => p.a === id || p.b === id);
  const others = w.all('entity').filter((e) => (e.type_id === 'polity' || e.type_id === 'faction') && e.id !== id && !mine.some((p) => p.a === e.id || p.b === e.id)).sort((x, y) => x.name.localeCompare(y.name));
  const save = (pairs: LayerBorders['pairs']) => s.executeLooks((wd) => cmd.setLayerBorders(wd, layer.id, { ...b, pairs }));
  // (D534, looks-33) Its neighbours at the date viewed first.
  const near = new Set(nearIds);
  const nearOnes = others.filter((e) => near.has(e.id)), rest = others.filter((e) => !near.has(e.id));
  return (
    <details className="country-borders" open={mine.length > 0}>
      <summary>Special borders{mine.length ? ` (${mine.length})` : ''}</summary>
      {mine.map((p) => {
        const o = w.get('entity', p.a === id ? p.b : p.a);
        return (
          <div key={pairKey(p.a, p.b)} className="effect" data-testid="pair-border">
            <div className="effect-head"><strong>With {o?.name ?? '?'}</strong>
              <button className="small danger icon-only" onClick={() => save(b.pairs.filter((q) => pairKey(q.a, q.b) !== pairKey(p.a, p.b)))} title="An ordinary border again"><Icon name="close" size={12} /></button>
            </div>
            <KeyThing table="layer" id={layer.id} base={['style', 'borders', 'pairs', { where: { a: p.a, b: p.b }, nth: 0 }, 'style']} label={`Border of ${w.get('entity', p.a)?.name ?? '?'} and ${w.get('entity', p.b)?.name ?? '?'}`}>
              <BorderStyleEditor value={p.style} onChange={(v) => save(b.pairs.map((q) => (pairKey(q.a, q.b) === pairKey(p.a, p.b) ? { ...q, style: v } : q)))} idPrefix="pair" />
            </KeyThing>
          </div>
        );
      })}
      {/* (D534, looks-14) A line all round the country: a stroke of its own look, set among its effects. */}
      <OwnOutline id={id} />
      <label className="inline" title="A special border with one country: a ceasefire line, a frontier">With
        <select value={other} onChange={(e) => setOther(e.target.value)} data-testid="pair-border-other">
          <option value="">Choose a country…</option>
          {nearOnes.length > 0 && <optgroup label="Its neighbours">{nearOnes.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>}
          {(nearOnes.length ? <optgroup label="The others">{rest.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup> : rest.map((e) => <option key={e.id} value={e.id}>{e.name}</option>))}
        </select>
        <button className="small" disabled={!other} onClick={() => { save([...b.pairs, { a: id, b: other, style: { ...DEFAULT_BORDER, color: '#d62828', dash: 'dashed', width: 2.5 } }]); setOther(''); }} data-testid="pair-border-add">Add</button>
      </label>
    </details>
  );
}

/** The countries that share a border with this one at the date viewed (D534, looks-33). */
function neighboursOf(s: ReturnType<typeof useStore>, layerId: string, id: string): string[] {
  const eng = s.engine, w = s.lookWorld;
  if (!eng || !w) return [];
  try {
    const arr = w.arrangement(s.spaceId);
    const states = eng.partitionState(s.spaceId, layerId, s.time);
    const owner = (f: number) => states.get(f)?.value ?? null;
    const out = new Set<string>();
    for (const seg of arr.segments.values()) {
      const a = owner(seg.left_face), b = owner(seg.right_face);
      if (a === id && b && b !== id) out.add(b);
      else if (b === id && a && a !== id) out.add(a);
    }
    return [...out];
  } catch { return []; }
}

/** A line all round a country (D534, looks-14): its own look given a stroke on the edge, or told where it is. */
function OwnOutline({ id }: { id: string }) {
  const s = useStore();
  const e = s.lookWorld!.get('entity', id);
  if (!e) return null;
  const own = countryLookOf(cmd.entityStyle(e).look);
  if (own?.effects.some((x) => x.kind === 'stroke')) return <p className="muted small-text" data-testid="own-outline-note">Its line all round is the Stroke among its effects (above).</p>;
  const add = () => {
    const base = own ?? { elevation: 0, opacity: 1, effects: [] };
    const stroke = { ...EFFECT_DEFAULTS.stroke, color: '#101820', width: 2, position: 'center' } as Effect;
    s.executeLooks((w) => cmd.setCountryLook(w, id, { ...base, effects: [...base.effects, stroke] }));
  };
  return <button className="small" onClick={add} data-testid="own-outline-add" title="A line of its own all round it: its colour and width set as a Stroke among its effects">A line all round it</button>;
}
