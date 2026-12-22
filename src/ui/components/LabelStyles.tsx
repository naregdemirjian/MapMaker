// Editing the look of country labels: the general style (all labels) and each country's own.
import { Icon } from './Icon.tsx';
import { ResetButton } from '../shell/Reset.tsx';
import { useEffect, useState } from 'react';
import { useStore, store } from '../store.ts';
import { editWhole } from '../look-edit.ts';
import { seenWorld } from '../look-itself.ts';
import { Yours } from '../panels/look/Yours.tsx';
import { NumberField } from '../inputs.tsx';
import * as cmd from '../../domain/commands.ts';
import { resolveLabelStyle, labelFont, labelText, LABEL_FONTS, DEFAULT_LABEL_STYLE, DEFAULT_CITY_STYLE, LABEL_PLACE_KEYS, labelPlaceOf, type LabelStyle, type CountryLabel, type CityStyle } from '../../render-engine/label-style.ts';
import { groupStyle, labelWithGroup } from '../../domain/group-looks.ts';
import { Keyed, KeyPart } from './Keyed.tsx';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { Help, HelpNote } from './Help.tsx';
import { Row, Line, Check, Num, Percent, More } from './LookFields.tsx';

/** A slider that takes effect as it is dragged; the whole drag is saved as one step when it is let go (one undo, D483). */
export function Slider({ value, min, max, step, onCommit, format, testId, def }: { value: number; min: number; max: number; step: number; onCommit: (v: number) => void; format?: (v: number) => string; testId?: string; def?: number }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const change = (n: number) => { setV(n); if (n !== value) onCommit(n); };
  return (
    <span className="slider">
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => change(Number(e.target.value))} data-testid={testId} />
      <span className="slider-value">{format ? format(v) : v}</span>
      {def !== undefined && <ResetButton def={format ? format(def) : def} at={value === def} onReset={() => { setV(def); if (value !== def) onCommit(def); }} testId={testId ? `${testId}-reset` : undefined} />}
    </span>
  );
}

/** All label settings, showing `value` and reporting each change as one field; `more`: others under More. */
export function LabelStyleEditor({ value, onChange, idPrefix, more }: { value: LabelStyle; onChange: (patch: Partial<LabelStyle>) => void; idPrefix: string; more?: React.ReactNode }) {
  const fonts = LABEL_FONTS.includes(value.font) ? LABEL_FONTS : [value.font, ...LABEL_FONTS];
  const D = DEFAULT_LABEL_STYLE;
  return (
    <div className="lk-fields">
      <Row label="Font" set={['font']}><select value={value.font} onChange={(e) => onChange({ font: e.target.value })} data-testid={`${idPrefix}-font`}>
        {fonts.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
      </select></Row>
      <Row label="Size (%)" title="On a full-HD picture; larger and smaller pictures scale it alike." set={['sizeScale']}><Keyed path={['sizeScale']} value={value.sizeScale} label="Size" testId={`${idPrefix}-size`}><Percent value={value.sizeScale} def={D.sizeScale} min={0.2} max={4} onCommit={(v) => onChange({ sizeScale: v })} testId={`${idPrefix}-size`} /></Keyed></Row>
      <Row label="Colour" set={['color']}><Keyed path={['color']} value={value.color} label="Colour" testId={`${idPrefix}-color`}><input type="color" value={value.color} onChange={(e) => onChange({ color: e.target.value })} data-testid={`${idPrefix}-color`} /></Keyed></Row>
      <Line label="Letters" set={['uppercase']} also={['italic']}>
        <label className="check"><input type="checkbox" checked={value.uppercase} onChange={(e) => onChange({ uppercase: e.target.checked })} data-testid={`${idPrefix}-uppercase`} /> CAPITALS</label>
        <label className="check"><input type="checkbox" checked={value.italic} onChange={(e) => onChange({ italic: e.target.checked })} data-testid={`${idPrefix}-italic`} /> Italic</label>
      </Line>
      <Row label="Spacing (%)" title="The room between letters, as a share of the letters' size" set={['letterSpacing']}><Keyed path={['letterSpacing']} value={value.letterSpacing} label="Letter spacing" testId={`${idPrefix}-spacing`}><Percent value={value.letterSpacing} def={D.letterSpacing} min={-0.1} max={0.6} step={1} onCommit={(v) => onChange({ letterSpacing: v })} testId={`${idPrefix}-spacing`} /></Keyed></Row>
      <More id="label" words={`weight, outline, strength${more ? ', turned' : ''}, smallest and largest size`}>
        <Row label="Weight" set={['weight']}><select value={value.weight} onChange={(e) => onChange({ weight: Number(e.target.value) })} data-testid={`${idPrefix}-weight`}>
          {[[300, 'Light'], [400, 'Regular'], [600, 'Semibold'], [700, 'Bold'], [800, 'Heavy'], [900, 'Black']].map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select></Row>
        <Row label="Outline (%)" title="The outline round the letters, as a share of the letters' size (0: none)" set={['haloWidth']}><Keyed path={['haloWidth']} value={value.haloWidth} label="Outline width" testId={`${idPrefix}-halo-width`}><Percent value={value.haloWidth} def={D.haloWidth} max={0.5} step={1} onCommit={(v) => onChange({ haloWidth: v })} testId={`${idPrefix}-halo-width`} /></Keyed></Row>
        <Row label="Outline colour" set={['haloColor']}><Keyed path={['haloColor']} value={value.haloColor} label="Outline colour" testId={`${idPrefix}-halo-color`}><input type="color" value={value.haloColor} onChange={(e) => onChange({ haloColor: e.target.value })} data-testid={`${idPrefix}-halo-color`} /></Keyed></Row>
        <Row label="Strength (%)" set={['opacity']}><Keyed path={['opacity']} value={value.opacity} label="Strength" testId={`${idPrefix}-opacity`}><Percent value={value.opacity} def={D.opacity} onCommit={(v) => onChange({ opacity: v })} testId={`${idPrefix}-opacity`} /></Keyed></Row>
        {more}
        <Row label="Smallest" title="The smallest a name is drawn, in pixels of a 1920-wide frame" set={['minSize']}><Keyed path={['minSize']} value={value.minSize} label="Smallest size" testId={`${idPrefix}-min-size`}><Num min={2} max={400} step={1} top={60} value={value.minSize} def={D.minSize} onCommit={(v) => onChange({ minSize: v })} testId={`${idPrefix}-min-size`} /></Keyed></Row>
        <Row label="Largest" title="The largest a name is drawn, in pixels of a 1920-wide frame" set={['maxSize']}><Keyed path={['maxSize']} value={value.maxSize} label="Largest size" testId={`${idPrefix}-max-size`}><Num min={2} max={400} step={1} value={value.maxSize} def={D.maxSize} onCommit={(v) => onChange({ maxSize: v })} testId={`${idPrefix}-max-size`} /></Keyed></Row>
      </More>
    </div>
  );
}

/** A small sample of a label in a style. */
export function Preview({ style, text, background }: { style: LabelStyle; text: string; background?: string }) {
  const size = 26;
  return (
    <div className="label-preview" style={background ? { background } : undefined} data-testid="label-preview">
      <span style={{
        font: labelFont(style, size), letterSpacing: `${style.letterSpacing * size}px`, color: style.color, opacity: style.opacity,
        WebkitTextStroke: style.haloWidth > 0 ? `${(style.haloWidth * size).toFixed(1)}px ${style.haloColor}` : undefined, paintOrder: 'stroke fill',
      }}>{text}</span>
    </div>
  );
}

/** (D533, dialogs-94) A country of the project's own for a sample: the one chosen, else the one holding most land at the date. */
function sampleCountry(): { name: string; color: string } {
  const s = store, w = s.world;
  if (!w) return { name: 'Kingdom of Varn', color: '#14324a' };
  const named = (id: string) => { const e = w.get('entity', id); return e ? { name: s.engine?.nameAt(id, s.time) ?? e.name, color: e.color } : null; };
  const sel = s.selection;
  if (sel?.kind === 'entity') { const e = w.get('entity', sel.id); if (e && (e.type_id === 'polity' || e.type_id === 'faction')) return named(e.id)!; }
  try {
    if (s.engine && s.layerId && w.get('layer', s.layerId)?.kind === 'partition') {
      const count = new Map<string, number>();
      for (const f of s.engine.partitionState(s.spaceId, s.layerId, s.time).values()) if (f.value) count.set(f.value, (count.get(f.value) ?? 0) + 1);
      const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
      if (top) { const n = named(top[0]); if (n) return n; }
    }
  } catch { /* no land worked out yet */ }
  const any = w.all('entity').find((e) => e.type_id === 'polity' || e.type_id === 'faction');
  return any ? named(any.id)! : { name: 'Kingdom of Varn', color: '#14324a' };
}

/** The look of all country labels, with a sample of one of the project's countries (in the Looks panel and the window). */
export function AllLabelsSection() {
  const s = useStore();
  const w = seenWorld(s)!;
  const stored = cmd.generalLabelStyle(w);
  const style = resolveLabelStyle(stored);
  const sample = sampleCountry();
  return (
    <div className="all-labels" data-testid="all-labels">
      <Preview style={style} text={labelText(sample.name, style)} background={sample.color} />
      <Yours />
      <LabelStyleEditor value={style} onChange={(patch) => editWhole((wd) => cmd.setGeneralLabelStyle(wd, patch))} idPrefix="general-label" />
      <div className="buttons"><button className="small" onClick={() => editWhole((wd) => cmd.setGeneralLabelStyle(wd, Object.fromEntries(Object.keys(stored).map((k) => [k, null]))))} disabled={!Object.keys(stored).length} title="Every country label's look as at first (countries with a look of their own keep it)" data-testid="labels-reset">Reset country labels</button></div>
    </div>
  );
}

/** The look of all cities, and the sizes of cities and characters (in the Looks panel and the window). */
export function AllCitiesSection({ quiet }: { quiet?: boolean } = {}) {
  const s = useStore();
  const w = s.world!;
  return (
    <div className="all-cities" data-testid="all-cities">
      {!quiet && <HelpNote id="label-cities"><p className="muted">As maps online draw them, unless changed here: a small dot (a ring round a dot for a country's capital) and the name beside it, larger and bolder for bigger and more important cities; zoomed out, only the most important show, more appearing as you close in. A city's importance comes from its people, or as rated in its panel.</p></HelpNote>}
      <Yours />
      {/* (dialogs-29) The cities' overall size beside their dot and name sizes, with how the three work together. */}
      <CityStyleEditor all={<Row label="Size (%)" title="Every city's dot and name together"><Percent value={cmd.pointStyle(w).city} min={0.25} max={4} def={1} onCommit={(v) => s.execute((wd) => cmd.setPointStyle(wd, { city: v }))} testId="city-size" /></Row>} />
      <Row label="All persons (%)" title="The size of every character's marker"><Percent value={cmd.pointStyle(w).character} min={0.25} max={4} def={1} onCommit={(v) => s.execute((wd) => cmd.setPointStyle(wd, { character: v }))} testId="character-size" /></Row>
    </div>
  );
}

/** The general label style: the look of every country label that has no look of its own. */
export function LabelStyleDialog({ onClose }: { onClose: () => void }) {
  useEscapeCloses(onClose);
  return (
    // (dialogs-8, D552) At the right, the map left clear: the labels are judged on it while they are set.
    <div className="modal-back see-through">
      <div className="modal" role="dialog" aria-label="Names and labels" data-testid="label-style-dialog">
        <div className="modal-head"><h2>Names and labels</h2><button className="close icon-only" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        <Help text="One country's own look: select it, then open Label in Looks." />
        <AllLabelsSection />
        <h4>Cities</h4>
        <AllCitiesSection />
        <div className="modal-actions">
          <button onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

/** How cities are drawn (D219): their dots, their names, how much their importance shows, fewer when zoomed out. */
export function CityStyleEditor({ all }: { all?: React.ReactNode } = {}) {
  const s = useStore();
  const cs = cmd.cityStyle(seenWorld(s)!);
  const set = (patch: Partial<CityStyle>) => editWhole((wd) => cmd.setCityStyle(wd, patch));
  const fonts = LABEL_FONTS.includes(cs.font) ? LABEL_FONTS : [cs.font, ...LABEL_FONTS];
  return (
    <div className="lk-fields city-style" data-testid="city-style">
      {all}
      <Check label="Dots" words="A dot at each city" on={cs.dots} onChange={(on) => set({ dots: on })} testId="city-dots" />
      {cs.dots && <>
        <Row label="Dot" title="As maps online: a white dot, a ring round it for a capital"><select value={cs.dotStyle} onChange={(e) => set({ dotStyle: e.target.value as CityStyle['dotStyle'] })} data-testid="city-dot-style">
          <option value="map">As maps online</option>
          <option value="filled">Filled, in the names' colour</option>
          <option value="ring">A ring</option>
          <option value="square">A square</option>
        </select></Row>
        <Row label="Dot size (%)"><Percent value={cs.dotSize} min={0.2} max={4} def={1} onCommit={(v) => set({ dotSize: v })} testId="city-dot-size" /></Row>
      </>}
      <Row label="Name size (%)"><Percent value={cs.nameSize} min={0.3} max={4} def={1} onCommit={(v) => set({ nameSize: v })} testId="city-name-size" /></Row>
      <Row label="Font"><select value={cs.font} onChange={(e) => set({ font: e.target.value })} data-testid="city-font">
        {fonts.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
      </select></Row>
      <Row label="Colour"><input type="color" value={cs.color} onChange={(e) => set({ color: e.target.value })} data-testid="city-color" /></Row>
      <Check label="From afar" words="Fewer when zoomed out" on={cs.fade} onChange={(on) => set({ fade: on })} testId="city-fade" title="Zoomed out, only the most important cities show; more appear as you zoom in." />
      <More id="cities" words="how many, bigger ones larger, outline, growing">
        {cs.fade && <Row label="How many (%)" title="How many cities show at a scale, as a share of the usual (200: about as many again)"><Percent value={cs.density} min={0.2} max={5} step={10} def={1} onCommit={(v) => set({ density: v })} testId="city-density" /></Row>}
        <Row label="Bigger larger (%)" title="How much larger and bolder bigger and more important cities are drawn (0: all alike)"><Percent value={cs.byImportance} max={1.5} def={1} onCommit={(v) => set({ byImportance: v })} testId="city-importance" /></Row>
        <Row label="Outline" title="Round the names, in pixels (0: none)"><Num value={cs.haloWidth} min={0} max={10} step={0.5} def={3} onCommit={(v) => set({ haloWidth: v })} testId="city-halo-width" /></Row>
        <Row label="Outline colour"><input type="color" value={cs.haloColor} onChange={(e) => set({ haloColor: e.target.value })} data-testid="city-halo-color" /></Row>
        <Check label="Zoomed in" words="Grow with the map" on={cs.growWithZoom} onChange={(on) => set({ growWithZoom: on })} testId="city-grow" title="Dots and names grow as you zoom in, instead of keeping their screen size." />
      </More>
      <div className="lk-foot"><button className="small" onClick={() => set(DEFAULT_CITY_STYLE)} title="The cities' dots and names as maps online draw them" data-testid="city-style-reset">Reset cities</button></div>
    </div>
  );
}
