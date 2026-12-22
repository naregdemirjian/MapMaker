// Editing the look of country labels: the general style (all labels) and each country's own.
import { ResetButton } from '../shell/Reset.tsx';
import { useEffect, useState } from 'react';
import { useStore, store } from '../store.ts';
import { NumberField } from '../inputs.tsx';
import * as cmd from '../../domain/commands.ts';
import { resolveLabelStyle, labelFont, labelText, LABEL_FONTS, DEFAULT_LABEL_STYLE, DEFAULT_CITY_STYLE, LABEL_PLACE_KEYS, labelPlaceOf, type LabelStyle, type CountryLabel, type CityStyle } from '../../render-engine/label-style.ts';
import { groupStyle, labelWithGroup } from '../../domain/group-looks.ts';
import { Keyed, KeyPart } from './Keyed.tsx';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { Help, HelpNote } from './Help.tsx';
import { Icon } from './Icon.tsx';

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
        <label>Strength<Keyed path={['opacity']} value={value.opacity} label="Strength" testId={`${idPrefix}-opacity`}><Slider value={value.opacity} def={DEFAULT_LABEL_STYLE.opacity} min={0} max={1} step={0.05} onCommit={(v) => onChange({ opacity: v })} format={(v) => `${Math.round(v * 100)}%`} /></Keyed></label>
      </div>
      <div className="checks">
        <label className="check"><input type="checkbox" checked={value.italic} onChange={(e) => onChange({ italic: e.target.checked })} /> Italic</label>
        <label className="check"><input type="checkbox" checked={value.uppercase} onChange={(e) => onChange({ uppercase: e.target.checked })} data-testid={`${idPrefix}-uppercase`} /> CAPITALS</label>
      </div>
      <label title="The room between letters, as a share of the letters' size">Letter spacing<Keyed path={['letterSpacing']} value={value.letterSpacing} label="Letter spacing" testId={`${idPrefix}-spacing`}><Slider value={value.letterSpacing} def={DEFAULT_LABEL_STYLE.letterSpacing} min={-0.1} max={0.6} step={0.01} onCommit={(v) => onChange({ letterSpacing: v })} format={(v) => `${Math.round(v * 100)}%`} /></Keyed></label>
      <div className="two">
        <label>Colour<Keyed path={['color']} value={value.color} label="Colour" testId={`${idPrefix}-color`}><input type="color" value={value.color} onChange={(e) => onChange({ color: e.target.value })} data-testid={`${idPrefix}-color`} /></Keyed></label>
        <label>Outline colour<Keyed path={['haloColor']} value={value.haloColor} label="Outline colour" testId={`${idPrefix}-halo-color`}><input type="color" value={value.haloColor} onChange={(e) => onChange({ haloColor: e.target.value })} /></Keyed></label>
      </div>
      <label title="The outline round the letters, as a share of the letters' size">Outline width<Keyed path={['haloWidth']} value={value.haloWidth} label="Outline width" testId={`${idPrefix}-halo-width`}><Slider value={value.haloWidth} def={DEFAULT_LABEL_STYLE.haloWidth} min={0} max={0.5} step={0.01} onCommit={(v) => onChange({ haloWidth: v })} format={(v) => (v === 0 ? 'none' : `${Math.round(v * 100)}%`)} /></Keyed></label>
      <label>Size<Keyed path={['sizeScale']} value={value.sizeScale} label="Size" testId={`${idPrefix}-size`}><Slider value={value.sizeScale} def={DEFAULT_LABEL_STYLE.sizeScale} min={0.2} max={4} step={0.05} onCommit={(v) => onChange({ sizeScale: v })} format={(v) => `${Math.round(v * 100)}%`} testId={`${idPrefix}-size`} /></Keyed></label>
      {/* (dialogs-95, D556) The pixel limits under More. */}
      <details className="more-fold" data-testid={`${idPrefix}-more`}><summary>More</summary>
      <div className="two">
 <label title="The smallest a name is drawn, in pixels of a 1920-wide frame">Smallest size<Keyed path={['minSize']} value={value.minSize} label="Smallest size" testId={`${idPrefix}-min-size`}><input type="number" min={2} max={400} value={value.minSize} onChange={(e) => Number(e.target.value) > 0 && onChange({ minSize: Number(e.target.value) })} /></Keyed></label>
        <label title="The largest a name is drawn, in pixels of a 1920-wide frame">Largest size<Keyed path={['maxSize']} value={value.maxSize} label="Largest size" testId={`${idPrefix}-max-size`}><input type="number" min={2} max={400} value={value.maxSize} onChange={(e) => Number(e.target.value) > 0 && onChange({ maxSize: Number(e.target.value) })} /></Keyed></label>
      </div>
      </details>
      <p className="muted">Sizes are as on a full-HD picture; larger and smaller pictures scale them alike.</p>
    </div>
  );
}

/** A small sample of a label in a style. */
function Preview({ style, text, background }: { style: LabelStyle; text: string; background?: string }) {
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
  const w = s.world!;
  const stored = cmd.generalLabelStyle(w);
  const style = resolveLabelStyle(stored);
  const sample = sampleCountry();
  return (
    <div className="all-labels" data-testid="all-labels">
      <Preview style={style} text={labelText(sample.name, style)} background={sample.color} />
      <LabelStyleEditor value={style} onChange={(patch) => s.execute((wd) => cmd.setGeneralLabelStyle(wd, patch))} idPrefix="general-label" />
      <div className="buttons"><button className="small" onClick={() => s.execute((wd) => cmd.setGeneralLabelStyle(wd, Object.fromEntries(Object.keys(stored).map((k) => [k, null]))))} disabled={!Object.keys(stored).length} title="Every country label's look as at first (countries with a look of their own keep it)" data-testid="labels-reset">Reset country labels</button></div>
    </div>
  );
}

/** The look of all cities, and the sizes of cities and characters (in the Looks panel and the window). */
export function AllCitiesSection() {
  const s = useStore();
  const w = s.world!;
  return (
    <div className="all-cities" data-testid="all-cities">
      <HelpNote id="label-cities"><p className="muted">As maps online draw them, unless changed here: a small dot (a ring round a dot for a country's capital) and the name beside it, larger and bolder for bigger and more important cities; zoomed out, only the most important show, more appearing as you close in. A city's importance comes from its people, or as rated in its panel.</p></HelpNote>
      {/* (dialogs-29) The cities' overall size beside their dot and name sizes, with how the three work together. */}
      <CityStyleEditor all={<label title="Every city's dot and name together">Size of all cities<Slider value={cmd.pointStyle(w).city} min={0.25} max={4} step={0.05} def={1} format={(v) => `${Math.round(v * 100)}%`} onCommit={(v) => s.execute((wd) => cmd.setPointStyle(wd, { city: v }))} testId="city-size" /></label>} />
      <h4>Characters</h4>
      <label>Size of all characters<Slider value={cmd.pointStyle(w).character} min={0.25} max={4} step={0.05} def={1} format={(v) => `${Math.round(v * 100)}%`} onCommit={(v) => s.execute((wd) => cmd.setPointStyle(wd, { character: v }))} testId="character-size" /></label>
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
  // (D534, looks-78, scale-11: the preview on the country's colour, with its name at the date viewed.)
  return <LabelEditor own={own} fromGroup={fromGroup} groupName={group?.name} name={s.engine?.nameAt(id, s.time) ?? e.name} background={e.color} save={(next) => s.executeLooks((wd) => cmd.setEntityStyle(wd, id, { label: next }))} />;
}

/** A group's label settings (D237): for every member's label, each setting a member has of its own winning. */
export function GroupLabelSection({ groupId }: { groupId: string }) {
  const s = useStore();
  const g = s.lookWorld!.get('entity_group', groupId);
  if (!g) return null;
  return <LabelEditor group own={groupStyle(g).label ?? {}} name={g.name} save={(next) => s.executeLooks((wd) => cmd.setGroupStyle(wd, groupId, { label: next }))} />;
}

function LabelEditor({ own, fromGroup, groupName, name, save, group, background }: { own: CountryLabel; fromGroup?: CountryLabel; groupName?: string; name: string; save: (next: CountryLabel) => void; group?: boolean; background?: string }) {
  const s = useStore();
  const w = s.world!;
  const [text, setText] = useState(own.text ?? '');
  useEffect(() => setText(own.text ?? ''), [name, own.text]);
  const general = cmd.generalLabelStyle(w);
  const merged = labelWithGroup(fromGroup, own) ?? {};
  const effective = resolveLabelStyle(general, fromGroup, own);
  const lookKeys = Object.keys(own).filter((k) => k !== 'hidden' && k !== 'text' && !LABEL_PLACE_KEYS.includes(k));
  const groupKeys = Object.keys(fromGroup ?? {}).filter((k) => k !== 'hidden' && k !== 'text' && !LABEL_PLACE_KEYS.includes(k));
  const place = labelPlaceOf(own);
  return (
    <div className="country-label" data-testid={group ? 'group-label' : 'country-label'}>
      {/* (D534, looks-104) The look of all labels at hand, beside the heading: on the Looks page as a thing to design. */}
      <h4 className="with-link">{group ? 'Labels of its members' : 'Label'}<button className="small link" onClick={() => (s.pageNow() === 'looks' ? s.set({ selection: null, multi: null, designAll: 'labels' }) : s.set({ dialog: 'label-style' }))} data-testid="label-all-link">Label style for all countries…</button></h4>
      <label className="check"><input type="checkbox" checked={!merged.hidden} onChange={(ev) => save({ ...own, hidden: ev.target.checked ? (fromGroup?.hidden ? false : undefined) : true })} data-testid="label-shown" /> {group ? 'Show their labels' : 'Show the label'}</label>
      {fromGroup?.hidden && !group && <p className="muted small-text">The group "{groupName}" hides its members' labels; this one {merged.hidden ? 'too' : 'is shown anyway'}.</p>}
      {!merged.hidden && <>
        {/* (D534, looks-25, -54) Enter takes the text; the preview follows the typing; what the text does said once. */}
        {!group && <label>Label text<input value={text} placeholder={name} onChange={(ev) => setText(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur(); }} onBlur={() => text !== (own.text ?? '') && save({ ...own, text: text || undefined })} data-testid="label-text" /></label>}
        {!group && <p className="muted small-text">Its own text replaces its name at every date, its names over time too. Empty: its name.</p>}
        {/* (D566, looks-55) Where it stands and how it is turned: dragged on the map (Looks page, Select), or here. */}
        {!group && <div className="inline label-place" data-testid="label-place">
          <label className="inline" title="How far the label is turned, in degrees (0: level). On the map, drag the small round handle beside the chosen country's label.">Turned (°)
            <NumberField min={-180} max={180} step={5} def={0} value={Math.round(place.angle)} onCommit={(v) => save({ ...own, angle: v || undefined })} testId="label-angle" />
          </label>
          {place.at
            ? <button className="small" onClick={() => save({ ...own, at: undefined })} title="Let the map place the label again, where its land has most room" data-testid="label-unpin">Placed by hand · let the map place it</button>
            : <span className="muted small-text">Drag the label on the map to put it where you want.</span>}
        </div>}
        <Preview style={effective} background={group ? undefined : background} text={group ? labelText(name, effective) : labelText(name, effective, { ...own, text: text || undefined })} />
        {groupKeys.length > 0 && <p className="muted small-text">{groupKeys.length} setting{groupKeys.length === 1 ? '' : 's'} from the group "{groupName}"; a setting of its own wins.</p>}
        {/* (looks-98) Its font, size and colour at hand; the rest folded under the look below. */}
        <div className="label-quick" data-testid="label-quick">
          <label>Font<select value={effective.font} onChange={(ev) => save({ ...own, font: ev.target.value })} data-testid="label-quick-font">
            {(LABEL_FONTS.includes(effective.font) ? LABEL_FONTS : [effective.font, ...LABEL_FONTS]).map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
          </select></label>
          <div className="two">
            <label>Size<Slider value={effective.sizeScale} def={DEFAULT_LABEL_STYLE.sizeScale} min={0.2} max={4} step={0.05} onCommit={(v) => save({ ...own, sizeScale: v })} format={(v) => `${Math.round(v * 100)}%`} testId="label-quick-size" /></label>
            <label>Colour<input type="color" value={effective.color} onChange={(ev) => save({ ...own, color: ev.target.value })} data-testid="label-quick-color" /></label>
          </div>
        </div>
        <details className="own-look" open={lookKeys.some((k) => !['font', 'sizeScale', 'color'].includes(k))}>
          <summary>{group ? (lookKeys.length ? `Their look (${lookKeys.length} setting${lookKeys.length === 1 ? '' : 's'} differ from all labels)` : 'Same look as all labels — change…') : lookKeys.length ? `More of its look (${lookKeys.length} setting${lookKeys.length === 1 ? '' : 's'} differ from all labels)` : 'More of its look (same as all labels)…'}</summary>
          <KeyPart path={['style', 'label']} label="Label" make><LabelStyleEditor value={effective} onChange={(patch) => save({ ...own, ...patch })} idPrefix={group ? 'group-label' : 'country-label'} /></KeyPart>
          <div className="buttons">
            <button className="small" disabled={!lookKeys.length} onClick={() => save({ hidden: own.hidden, text: own.text, at: own.at, angle: own.angle })} data-testid="label-reset">{group ? 'The look of all labels' : 'Reset look'}</button>
          </div>
        </details>
      </>}
    </div>
  );
}

/** How cities are drawn (D219): their dots, their names, how much their importance shows, fewer when zoomed out. */
export function CityStyleEditor({ all }: { all?: React.ReactNode } = {}) {
  const s = useStore();
  const cs = cmd.cityStyle(s.world!);
  const set = (patch: Partial<CityStyle>) => s.execute((wd) => cmd.setCityStyle(wd, patch));
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const fonts = LABEL_FONTS.includes(cs.font) ? LABEL_FONTS : [cs.font, ...LABEL_FONTS];
  return (
    <div className="label-editor city-style" data-testid="city-style">
      {all}
      {all && <p className="muted small-text">The dot size and the name size below are shares of this: at 200 % here and a name size of 50 %, the names are as at first and the dots twice as large.</p>}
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
      <label>Edge width<Slider value={cs.haloWidth} min={0} max={10} step={0.5} def={3} format={(v) => (v ? `${v} px` : 'none')} onCommit={(v) => set({ haloWidth: v })} testId="city-halo-width" /></label>
      <label title="How much larger and bolder bigger and more important cities are drawn (0: all alike)">Bigger cities larger<Slider value={cs.byImportance} min={0} max={1.5} step={0.05} def={1} format={pct} onCommit={(v) => set({ byImportance: v })} testId="city-importance" /></label>
      <label className="check" title="Zoomed out, only the most important cities show; more appear as you zoom in."><input type="checkbox" checked={cs.fade} onChange={(e) => set({ fade: e.target.checked })} data-testid="city-fade" /> Fewer cities when zoomed out</label>
      {cs.fade && <label title="How many cities show at a scale, as a share of the usual (200 %: about as many again)">How many<Slider value={cs.density} min={0.2} max={5} step={0.1} def={1} format={pct} onCommit={(v) => set({ density: v })} testId="city-density" /></label>}
      <label className="check" title="Dots and names grow as you zoom in, instead of keeping their screen size."><input type="checkbox" checked={cs.growWithZoom} onChange={(e) => set({ growWithZoom: e.target.checked })} data-testid="city-grow" /> Grow when zooming in</label>
      <button className="small" onClick={() => set(DEFAULT_CITY_STYLE)} title="The cities' dots and names as maps online draw them" data-testid="city-style-reset">Reset cities</button>
    </div>
  );
}
