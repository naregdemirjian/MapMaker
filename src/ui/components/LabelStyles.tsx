// Editing the look of country labels: the general style (all labels) and each country's own.
import { ResetButton } from '../shell/Reset.tsx';
import { useEffect, useState } from 'react';
import { useStore } from '../store.ts';
import { NumberField } from '../inputs.tsx';
import * as cmd from '../../domain/commands.ts';
import { resolveLabelStyle, labelFont, labelText, LABEL_FONTS, DEFAULT_LABEL_STYLE, DEFAULT_CITY_STYLE, type LabelStyle, type CountryLabel, type CityStyle } from '../../render-engine/label-style.ts';
import { groupStyle, labelWithGroup } from '../../domain/group-looks.ts';
import { Keyed, KeyPart } from './Keyed.tsx';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { HelpNote } from './Help.tsx';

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

/** All label settings, showing `value` and reporting each change as one field. */
export function LabelStyleEditor({ value, onChange, idPrefix }: { value: LabelStyle; onChange: (patch: Partial<LabelStyle>) => void; idPrefix: string }) {
  const fonts = LABEL_FONTS.includes(value.font) ? LABEL_FONTS : [value.font, ...LABEL_FONTS];
  return (
    <div className="label-editor">
      <label>Font<select value={value.font} onChange={(e) => onChange({ font: e.target.value })} data-testid={`${idPrefix}-font`}>
        {fonts.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
      </select></label>
      <div className="two">
        <label>Weight<select value={value.weight} onChange={(e) => onChange({ weight: Number(e.target.value) })} data-testid={`${idPrefix}-weight`}>
          <option value={300}>Light</option><option value={400}>Regular</option><option value={600}>Semibold</option><option value={700}>Bold</option><option value={900}>Black</option>
        </select></label>
        <label>Opacity<Keyed path={['opacity']} value={value.opacity} label="Opacity" testId={`${idPrefix}-opacity`}><Slider value={value.opacity} def={DEFAULT_LABEL_STYLE.opacity} min={0} max={1} step={0.05} onCommit={(v) => onChange({ opacity: v })} format={(v) => `${Math.round(v * 100)}%`} /></Keyed></label>
      </div>
      <div className="checks">
        <label className="check"><input type="checkbox" checked={value.italic} onChange={(e) => onChange({ italic: e.target.checked })} /> Italic</label>
        <label className="check"><input type="checkbox" checked={value.uppercase} onChange={(e) => onChange({ uppercase: e.target.checked })} data-testid={`${idPrefix}-uppercase`} /> CAPITALS</label>
      </div>
      <label>Letter spacing<Keyed path={['letterSpacing']} value={value.letterSpacing} label="Letter spacing" testId={`${idPrefix}-spacing`}><Slider value={value.letterSpacing} def={DEFAULT_LABEL_STYLE.letterSpacing} min={-0.1} max={0.6} step={0.01} onCommit={(v) => onChange({ letterSpacing: v })} format={(v) => `${Math.round(v * 100)}% of the letter size`} /></Keyed></label>
      <div className="two">
        <label>Colour<Keyed path={['color']} value={value.color} label="Colour" testId={`${idPrefix}-color`}><input type="color" value={value.color} onChange={(e) => onChange({ color: e.target.value })} data-testid={`${idPrefix}-color`} /></Keyed></label>
        <label>Outline colour<Keyed path={['haloColor']} value={value.haloColor} label="Outline colour" testId={`${idPrefix}-halo-color`}><input type="color" value={value.haloColor} onChange={(e) => onChange({ haloColor: e.target.value })} /></Keyed></label>
      </div>
      <label>Outline width<Keyed path={['haloWidth']} value={value.haloWidth} label="Outline width" testId={`${idPrefix}-halo-width`}><Slider value={value.haloWidth} def={DEFAULT_LABEL_STYLE.haloWidth} min={0} max={0.5} step={0.01} onCommit={(v) => onChange({ haloWidth: v })} format={(v) => (v === 0 ? 'none' : `${Math.round(v * 100)}% of the letter size`)} /></Keyed></label>
      <label>Size<Keyed path={['sizeScale']} value={value.sizeScale} label="Size" testId={`${idPrefix}-size`}><Slider value={value.sizeScale} def={DEFAULT_LABEL_STYLE.sizeScale} min={0.2} max={4} step={0.05} onCommit={(v) => onChange({ sizeScale: v })} format={(v) => `${Math.round(v * 100)}%`} testId={`${idPrefix}-size`} /></Keyed></label>
      {/* (dialogs-95, D556) The pixel limits under More. */}
      <details className="more-fold" data-testid={`${idPrefix}-more`}><summary>More</summary>
      <div className="two">
        <label>Smallest (px)<Keyed path={['minSize']} value={value.minSize} label="Smallest (px)" testId={`${idPrefix}-min-size`}><input type="number" min={2} max={400} value={value.minSize} onChange={(e) => Number(e.target.value) > 0 && onChange({ minSize: Number(e.target.value) })} /></Keyed></label>
        <label>Largest (px)<Keyed path={['maxSize']} value={value.maxSize} label="Largest (px)" testId={`${idPrefix}-max-size`}><input type="number" min={2} max={400} value={value.maxSize} onChange={(e) => Number(e.target.value) > 0 && onChange({ maxSize: Number(e.target.value) })} /></Keyed></label>
      </div>
      </details>
      <p className="muted">Sizes are as on a full-HD picture; larger and smaller pictures scale them alike.</p>
    </div>
  );
}

/** A small sample of a label in a style. */
function Preview({ style, text }: { style: LabelStyle; text: string }) {
  const size = 26;
  return (
    <div className="label-preview">
      <span style={{
        font: labelFont(style, size), letterSpacing: `${style.letterSpacing * size}px`, color: style.color, opacity: style.opacity,
        WebkitTextStroke: style.haloWidth > 0 ? `${(style.haloWidth * size).toFixed(1)}px ${style.haloColor}` : undefined, paintOrder: 'stroke fill',
      }}>{text}</span>
    </div>
  );
}

/** The general label style: the look of every country label that has no look of its own. */
export function LabelStyleDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const w = s.world!;
  const stored = cmd.generalLabelStyle(w);
  const style = resolveLabelStyle(stored);
  useEscapeCloses(onClose);
  return (
    // (dialogs-8, D552) At the right, the map left clear: the labels are judged on it while they are set.
    <div className="modal-back see-through">
      <div className="modal" role="dialog" aria-label="Names and labels" data-testid="label-style-dialog">
        <div className="modal-head"><h2>Names and labels</h2><button className="close" onClick={onClose} aria-label="Close">×</button></div>
        <p className="muted">The look of every country label. A country can have its own look: select it and open “Label”.</p>
        <Preview style={style} text={labelText('Kingdom of Varn', style)} />
        <LabelStyleEditor value={style} onChange={(patch) => s.execute((wd) => cmd.setGeneralLabelStyle(wd, patch))} idPrefix="general-label" />
        <h4>Cities</h4>
        <HelpNote id="label-cities"><p className="muted">As maps online draw them, unless changed here: a small dot (a ring round a dot for a country's capital) and the name beside it, larger and bolder for bigger and more important cities; zoomed out, only the most important show, more appearing as you close in. A city's importance comes from its people, or as rated in its panel; a city of your own not rated keeps its dot at every scale.</p></HelpNote>
        {/* (dialogs-29, D553) The cities' three sizes together: the size of all of them, and of their dots and names within it. */}
        <CityStyleEditor all={<label title="Every city's dot and name together: the dot size and name size below are shares of this">Size of all cities<Slider min={25} max={400} step={5} value={Math.round(cmd.pointStyle(w).city * 100)} def={100} format={(v) => `${v} %`} onCommit={(n) => s.execute((wd) => cmd.setPointStyle(wd, { city: n / 100 }))} testId="city-size" /></label>} />
        <h4>Characters</h4>
        <p className="muted">Characters grow as you zoom in and shrink as you zoom out; names too small to read are left out.</p>
        <label>Size of all characters<Slider min={25} max={400} step={5} value={Math.round(cmd.pointStyle(w).character * 100)} def={100} format={(v) => `${v} %`} onCommit={(n) => s.execute((wd) => cmd.setPointStyle(wd, { character: n / 100 }))} testId="character-size" /></label>
        <div className="modal-actions">
          <button onClick={() => s.execute((wd) => cmd.setGeneralLabelStyle(wd, Object.fromEntries(Object.keys(stored).map((k) => [k, null]))))} disabled={!Object.keys(stored).length}>Reset to default</button>
          <button onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

/**
 * A country's label: shown or hidden, its text, and its own look (or the general one). In a group with label settings
 * (D237), the group's settings come between all labels' and its own: each of its own wins.
 */
export function CountryLabelSection({ id }: { id: string }) {
  const s = useStore();
  const w = s.lookWorld!;
  const e = w.get('entity', id);
  const own: CountryLabel = cmd.entityStyle(e).label ?? {};
  const group = e?.group_id ? w.get('entity_group', e.group_id) : undefined;
  const fromGroup = group ? groupStyle(group).label : undefined;
  if (!e) return null;
  return <LabelEditor own={own} fromGroup={fromGroup} groupName={group?.name} name={e.name} save={(next) => s.executeLooks((wd) => cmd.setEntityStyle(wd, id, { label: next }))} />;
}

/** A group's label settings (D237): for every member's label, each setting a member has of its own winning. */
export function GroupLabelSection({ groupId }: { groupId: string }) {
  const s = useStore();
  const g = s.lookWorld!.get('entity_group', groupId);
  if (!g) return null;
  return <LabelEditor group own={groupStyle(g).label ?? {}} name={g.name} save={(next) => s.executeLooks((wd) => cmd.setGroupStyle(wd, groupId, { label: next }))} />;
}

function LabelEditor({ own, fromGroup, groupName, name, save, group }: { own: CountryLabel; fromGroup?: CountryLabel; groupName?: string; name: string; save: (next: CountryLabel) => void; group?: boolean }) {
  const s = useStore();
  const w = s.world!;
  const [text, setText] = useState(own.text ?? '');
  useEffect(() => setText(own.text ?? ''), [name, own.text]);
  const general = cmd.generalLabelStyle(w);
  const merged = labelWithGroup(fromGroup, own) ?? {};
  const effective = resolveLabelStyle(general, fromGroup, own);
  const lookKeys = Object.keys(own).filter((k) => k !== 'hidden' && k !== 'text');
  const groupKeys = Object.keys(fromGroup ?? {}).filter((k) => k !== 'hidden' && k !== 'text');
  return (
    <div className="country-label" data-testid={group ? 'group-label' : 'country-label'}>
      <h4>{group ? 'Labels of its members' : 'Label'}</h4>
      <label className="check"><input type="checkbox" checked={!merged.hidden} onChange={(ev) => save({ ...own, hidden: ev.target.checked ? (fromGroup?.hidden ? false : undefined) : true })} data-testid="label-shown" /> {group ? 'Show their labels' : 'Show the label'}</label>
      {fromGroup?.hidden && !group && <p className="muted small-text">The group "{groupName}" hides its members' labels; this one {merged.hidden ? 'too' : 'is shown, by its own setting'}.</p>}
      {!merged.hidden && <>
        {!group && <label>Label text<input value={text} placeholder={name} onChange={(ev) => setText(ev.target.value)} onBlur={() => text !== (own.text ?? '') && save({ ...own, text: text || undefined })} data-testid="label-text" /></label>}
        <Preview style={effective} text={group ? labelText(name, effective) : labelText(name, effective, own)} />
        {groupKeys.length > 0 && <p className="muted small-text">{groupKeys.length} setting{groupKeys.length === 1 ? '' : 's'} from the group "{groupName}"; a setting of its own wins.</p>}
        <details className="own-look" open={lookKeys.length > 0}>
          <summary>{group ? (lookKeys.length ? `Their look (${lookKeys.length} setting${lookKeys.length === 1 ? '' : 's'} differ from all labels)` : 'Their look (same as all labels)') : lookKeys.length ? `Own look (${lookKeys.length} setting${lookKeys.length === 1 ? '' : 's'} differ from all labels)` : 'Own look (same as all labels)'}</summary>
          <KeyPart path={['style', 'label']} label="Label" make><LabelStyleEditor value={effective} onChange={(patch) => save({ ...own, ...patch })} idPrefix={group ? 'group-label' : 'country-label'} /></KeyPart>
          <div className="buttons">
            <button className="small" disabled={!lookKeys.length} onClick={() => save({ hidden: own.hidden, text: own.text })} data-testid="label-reset">{group ? 'The look of all labels' : 'Use the look of all labels'}</button>
            <button className="small" onClick={() => s.set({ dialog: 'label-style' })}>Edit the look of all labels…</button>
          </div>
        </details>
      </>}
    </div>
  );
}

/** How cities are drawn (D219): their dots, their names, how much their importance shows, fewer when zoomed out. */
function CityStyleEditor({ all }: { all?: React.ReactNode }) {
  const s = useStore();
  const cs = cmd.cityStyle(s.world!);
  const set = (patch: Partial<CityStyle>) => s.execute((wd) => cmd.setCityStyle(wd, patch));
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const fonts = LABEL_FONTS.includes(cs.font) ? LABEL_FONTS : [cs.font, ...LABEL_FONTS];
  return (
    <div className="label-editor city-style" data-testid="city-style">
      {all}
      {all && <p className="muted small-text">The dot size and the name size are shares of the size of all cities: at 200 % and a name size of 50 %, names are as at first.</p>}
      <label className="check"><input type="checkbox" checked={cs.dots} onChange={(e) => set({ dots: e.target.checked })} data-testid="city-dots" /> A dot at each city</label>
      {cs.dots && <>
        <label>Dot<select value={cs.dotStyle} onChange={(e) => set({ dotStyle: e.target.value as CityStyle['dotStyle'] })} data-testid="city-dot-style">
          <option value="map">As maps online (a ring round a dot for a capital)</option>
          <option value="filled">Filled, in the names' colour</option>
          <option value="ring">A ring</option>
          <option value="square">A square</option>
        </select></label>
        <label>Dot size<Slider value={cs.dotSize} min={0.2} max={4} step={0.05} def={1} format={pct} onCommit={(v) => set({ dotSize: v })} testId="city-dot-size" /></label>
      </>}
      <label>Name size<Slider value={cs.nameSize} min={0.3} max={4} step={0.05} def={1} format={pct} onCommit={(v) => set({ nameSize: v })} testId="city-name-size" /></label>
      <label>Font<select value={cs.font} onChange={(e) => set({ font: e.target.value })} data-testid="city-font">
        {fonts.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
      </select></label>
      <div className="two">
        <label>Colour<input type="color" value={cs.color} onChange={(e) => set({ color: e.target.value })} data-testid="city-color" /></label>
        <label>Outline colour<input type="color" value={cs.haloColor} onChange={(e) => set({ haloColor: e.target.value })} data-testid="city-halo-color" /></label>
      </div>
      <label>Outline width<Slider value={cs.haloWidth} min={0} max={10} step={0.5} def={3} format={(v) => (v ? `${v} px` : 'none')} onCommit={(v) => set({ haloWidth: v })} testId="city-halo-width" /></label>
      <label title="How much larger and bolder bigger and more important cities are drawn (0: all alike)">Bigger cities larger<Slider value={cs.byImportance} min={0} max={1.5} step={0.05} def={1} format={pct} onCommit={(v) => set({ byImportance: v })} testId="city-importance" /><span className="muted check-why">Capitals and large cities drawn larger (0: all alike)</span></label>
      <label className="check" title="Zoomed out, only the most important cities show (capitals and the largest first); more appear as you close in"><input type="checkbox" checked={cs.fade} onChange={(e) => set({ fade: e.target.checked })} data-testid="city-fade" /> Fewer cities when zoomed out<span className="muted check-why">The most important first; more as you close in</span></label>
      {cs.fade && <label title="How many cities show at a scale (×2: about as many again)">How many<Slider value={cs.density} min={0.2} max={5} step={0.1} def={1} format={(v) => `×${v.toFixed(1)}`} onCommit={(v) => set({ density: v })} testId="city-density" /><span className="muted check-why">×2: about as many again</span></label>}
      <label className="check" title="Dots and names growing as you close in (as before), instead of keeping their size on screen"><input type="checkbox" checked={cs.growWithZoom} onChange={(e) => set({ growWithZoom: e.target.checked })} data-testid="city-grow" /> Grow as the map is closed in on<span className="muted check-why">Otherwise they keep their size on screen</span></label>
      <button className="link" onClick={() => set(DEFAULT_CITY_STYLE)} data-testid="city-style-reset">Back to the look of maps online</button>
    </div>
  );
}
