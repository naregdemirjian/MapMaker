// How borders look (D183): the borders between countries and their edges against nobody, for a whole layer, and
// special borders between two named countries (from a country's panel): colour, width, dashes, a double line, a
// casing, ticks, a hand-drawn look, a soft edge, a glow and marching dashes.
import { useStore } from '../store.ts';
import { seenWorld, staged } from '../look-itself.ts';
import type { ReactNode } from 'react';
import { setLayerBorder } from '../../domain/look-commands.ts';
import { editLook, type LookChange } from '../look-edit.ts';
import { Row, Line, Num, Percent, More, ReadyRow } from './LookFields.tsx';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { Keyed, KeyThing } from './Keyed.tsx';
import { DASHES, DASH_NAMES, DEFAULT_BORDER, layerBordersOf, type BorderStyle, type DashKind, type LayerBorders } from '../../render-engine/border-look.ts';

/** The line of a ready-made border, drawn small. */
export function LinePicture({ s, own }: { s: Partial<BorderStyle>; /** (D7006) A look of one's own: in its colour and its width. */ own?: boolean }) {
  // (D7002: a card shows what it gives: a line cased is dark in a pale case.)
  const d = 'M8 27C28 8 48 38 76 13', ink = (own && s.color) || (s.casing && !s.glow ? '#101820' : '#e8e2d0'), glow = own && s.glowColor ? s.glowColor : '#ffcf5c', wide = own ? Math.max(1, Math.min(9, s.width ?? 2)) : s.dash === 'dotted' ? 2.6 : 2;
  const dash = ({ dashed: '7 5', 'long-dash': '14 5', dotted: '0.1 5', 'dash-dot': '9 4 0.1 4', 'dash-dot-dot': '9 4 0.1 4 0.1 4' } as Record<string, string>)[s.dash ?? ''];
  return (
    <svg viewBox="0 0 84 40" fill="none" strokeLinecap={dash && s.dash !== 'dashed' && s.dash !== 'long-dash' ? 'round' : 'butt'}>
      {!!s.glow && <><path d={d} stroke={glow} strokeWidth="12" opacity="0.18" /><path d={d} stroke={glow} strokeWidth="7" opacity="0.35" /></>}
      {!!s.casing && !s.glow && <path d={d} stroke={s.casingColor ?? DEFAULT_BORDER.casingColor} strokeWidth={wide + 4.5} />}
      {!!s.ticks && <path d={d} stroke={ink} strokeWidth="8" strokeDasharray="1.2 6" />}
      {s.double ? <><path d={d} stroke={ink} strokeWidth="5.4" /><path d={d} stroke="#1a1a1a" strokeWidth="2.6" /></>
        : s.sketch ? <><path d="M8 27C27 9 49 36 76 13" stroke={ink} strokeWidth="1.2" /><path d="M9 25.5C30 8 47 39 75 14.5" stroke={ink} strokeWidth="1" opacity="0.8" /><path d="M7 28C26 11 50 37 77 12" stroke={ink} strokeWidth="1" opacity="0.6" /></>
        : <path d={d} stroke={ink} strokeWidth={wide} strokeDasharray={dash} />}
    </svg>
  );
}

/** The ready-made borders: each the line drawn one way, the colour, width and strength kept. */
const READY: Array<{ id: string; name: string; set: Partial<BorderStyle> }> = [
  { id: 'plain', name: 'Plain', set: {} }, { id: 'dashed', name: 'Dashed', set: { dash: 'dashed' } }, { id: 'dotted', name: 'Dotted', set: { dash: 'dotted' } }, { id: 'double', name: 'Double', set: { double: 3 } },
  { id: 'cased', name: 'Cased', set: { casing: 3 } }, { id: 'ticked', name: 'Ticked', set: { ticks: 14, tickLength: 6 } }, { id: 'glow', name: 'Glow', set: { glow: 16, glowColor: '#ffe9a6', casing: 2, casingColor: '#ffe9a6' } }, { id: 'sketch', name: 'By hand', set: { sketch: 2 } },
];
const keepsOf = (v: BorderStyle) => ({ color: v.color, width: v.width, opacity: v.opacity });
/** Which ready-made one a style is (its colour, width, strength and sizes aside), if one. */
function readyOf(v: BorderStyle): string | null {
  const has = (x: Partial<BorderStyle>) => `${x.dash ?? 'solid'}|${(x.double ?? 0) > 0}|${(x.casing ?? 0) > 0 && !x.glow}|${(x.ticks ?? 0) > 0}|${(x.glow ?? 0) > 0}|${(x.sketch ?? 0) > 0}|${(x.soft ?? 0) > 0}`;
  return READY.find((r) => has(r.set) === has(v))?.id ?? null;
}

/**
 * A border's settings. `change`: the change that keeps a style; `none`: nothing is set here yet, `value` being what
 * is drawn meanwhile; `layerWidth`: the width of a line without one of its own.
 */
export function BorderStyleEditor({ value, change, idPrefix, none, layerWidth = 1.4, yours }: { /** (D7006) The looks of one's own, under the ready-made ones. */ yours?: ReactNode; value: BorderStyle; change: (next: BorderStyle) => LookChange; idPrefix: string; none?: boolean; layerWidth?: number }) {
  const set = (patch: Partial<BorderStyle>) => editLook(change({ ...value, ...patch }));
  const n = (key: keyof BorderStyle, label: string, min: number, max: number, step: number, top?: number, title?: string) => (
    <Row label={label} title={title} set={[key]}><Keyed path={[key]} value={value[key]} label={label} testId={`${idPrefix}-${key}`}><Num min={min} max={max} step={step} top={top} value={value[key] as number} def={typeof DEFAULT_BORDER[key] === 'number' ? DEFAULT_BORDER[key] as number : undefined} onCommit={(x) => set({ [key]: x } as Partial<BorderStyle>)} testId={`${idPrefix}-${key}`} /></Keyed></Row>
  );
  const is = none ? null : readyOf(value);
  return (
    <div className="lk-fields" data-testid={`${idPrefix}-style`}>
      <ReadyRow testId={`${idPrefix}-ready`} items={READY.map((r) => ({ id: r.id, name: r.name, picture: <LinePicture s={r.set} />, on: is === r.id, edit: change({ ...DEFAULT_BORDER, ...keepsOf(value), ...r.set }) }))} />
      {yours}
      <Row label="Colour" set={['color']}>
        <Keyed path={['color']} value={value.color ?? undefined} label="Colour" testId={`${idPrefix}-color`}><input type="color" value={value.color ?? '#101820'} onChange={(e) => set({ color: e.target.value })} data-testid={`${idPrefix}-color`} /></Keyed>
        {value.color === null ? <span className="muted">the map's own</span> : <button type="button" className="small link" onClick={(e) => { e.preventDefault(); set({ color: null }); }} data-testid={`${idPrefix}-own-color`}>The map's colour</button>}
      </Row>
      <Row label="Width" title="In pixels of a picture 1920 wide" set={['width']}><Keyed path={['width']} value={value.width ?? undefined} label="Width" testId={`${idPrefix}-width`}><Num min={0} max={40} step={0.25} top={12} value={value.width ?? layerWidth} def={layerWidth} onCommit={(x) => set({ width: x > 0 && x !== layerWidth ? x : null })} testId={`${idPrefix}-width`} /></Keyed></Row>
      <Row label="Strength (%)" set={['opacity']}><Keyed path={['opacity']} value={value.opacity} label="Strength (%)" testId={`${idPrefix}-opacity`}><Percent value={value.opacity} def={DEFAULT_BORDER.opacity} onCommit={(x) => set({ opacity: x })} testId={`${idPrefix}-opacity`} /></Keyed></Row>
      <Row label="Dashes" set={['dash']}>
        <select value={value.dash} onChange={(e) => set({ dash: e.target.value as DashKind })} data-testid={`${idPrefix}-dash`}>
          {DASHES.map((d) => <option key={d} value={d}>{DASH_NAMES[d]}</option>)}
        </select>
      </Row>
      {value.dash !== 'solid' && n('dashScale', 'Dash length', 0.25, 8, 0.25, 4, 'Times the usual length')}
      {n('double', 'Double, its gap', 0, 30, 0.5, 12, 'Two lines with this gap between them (0: one line)')}
      {n('glow', 'Glow', 0, 80, 1, 40, 'A glow round the line (0: none)')}
      {value.glow > 0 && <Row label="Glow colour" set={['glowColor']}><Keyed path={['glowColor']} value={value.glowColor} label="Glow colour" testId={`${idPrefix}-glowColor`}><input type="color" value={value.glowColor} onChange={(e) => set({ glowColor: e.target.value })} /></Keyed></Row>}
      <More id="border" words="a line under it, ticks, drawn by hand, soft edge, moving dashes">
        {n('casing', 'Line under it', 0, 30, 0.5, 12, 'A wider line under it in another colour (0: none)')}
        {value.casing > 0 && <Row label="Its colour" set={['casingColor']}><Keyed path={['casingColor']} value={value.casingColor} label="Casing colour" testId={`${idPrefix}-casingColor`}><input type="color" value={value.casingColor} onChange={(e) => set({ casingColor: e.target.value })} /></Keyed></Row>}
        {n('ticks', 'Ticks every', 0, 200, 1, 60, 'Short lines across it, as on old maps\' frontiers and railways (0: none)')}
        {value.ticks > 0 && n('tickLength', 'Tick length', 1, 40, 0.5, 20)}
        {n('sketch', 'By hand', 0, 3, 1, undefined, 'Drawn as if by hand: up to three strokes a little apart')}
        {n('soft', 'Soft edge', 0, 40, 0.5, 12, 'The line softened by so many pixels')}
        {value.dash !== 'solid' ? n('march', 'Dashes move', -400, 400, 5, 120, 'So many pixels a second along the border as a film plays (0: still)') : <Line label="Dashes move"><span className="muted">for a dashed line</span></Line>}
      </More>
    </div>
  );
}

const bordersOfLayer = (style: string): LayerBorders => layerBordersOf(parseJSON<{ borders?: unknown }>(style, {}).borders) ?? { between: null, coast: null, pairs: [] };

/** A layer's border: between countries, or against nobody (coasts and unclaimed land). */
export function LayerBorder({ layerId, which, yours }: { layerId: string; which: 'between' | 'coast'; yours?: ReactNode }) {
  const s = useStore();
  const l = seenWorld(s)!.get('layer', layerId);
  if (!l) return null;
  const b = bordersOfLayer(l.style), own = b[which], width = parseJSON<{ borderWidth?: number }>(l.style, {}).borderWidth ?? 1.3;
  return (
    <KeyThing table="layer" id={layerId} base={['style', 'borders', which]} label={which === 'between' ? 'Borders between countries' : 'Borders against nobody'}>
      <BorderStyleEditor value={own ?? DEFAULT_BORDER} none={!own} layerWidth={width} change={(v) => (w) => setLayerBorder(w, layerId, which, v)} idPrefix={`border-${which}`} yours={yours} />
      {own && !staged(s) && <div className="lk-foot"><button className="small" onClick={() => editLook((w) => setLayerBorder(w, layerId, which, null))} data-testid={`border-${which}-plain`}>Plain again</button></div>}
    </KeyThing>
  );
}

/** A layer's borders, both kinds (History's short panel). */
export function LayerBordersSection({ layerId }: { layerId: string }) {
  return (
    <div className="layer-borders" data-testid="layer-borders">
      <details open><summary>Between countries</summary><LayerBorder layerId={layerId} which="between" /></details>
      <details><summary>Along coasts and unclaimed land</summary><LayerBorder layerId={layerId} which="coast" /></details>
    </div>
  );
}

/** The countries that share a border with this one at the date viewed (D534, looks-33). */
export function neighboursOf(s: ReturnType<typeof useStore>, layerId: string, id: string): string[] {
  const eng = s.engine, w = seenWorld(s);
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
