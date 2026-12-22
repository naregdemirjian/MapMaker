// The Looks panel (S3 of the studios plan, D236): how the thing chosen is drawn, its fundamentals by kind: a country's
// colour, fill, look, borders and label; a person's marker; a city's showing; a group's looks, laid over its members'
// as an adjustment layer (D237); a layer's fill, look, borders and front lines; an area's, a line's or a point's look;
// an event's changes as they animate. The one place looks are set: Properties says what a thing is. "Design" (a button
// in Properties, and Ctrl+D) brings it to the front.
import { keyWords } from '../keys.ts';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { isFeatureKind } from '../../render-engine/feature-style.ts';
import { eventTransitionLook, TRANSITION_LOOKS } from '../../presentation/sequence.ts';
import { PropGroup } from '../shell/Group.tsx';
import { NumberField } from '../inputs.tsx';
import { CountryLabelSection, GroupLabelSection } from '../components/LabelStyles.tsx';
import { CountryFillSection, GroupFillSection } from '../components/CountryFill.tsx';
import { CountryLookSection, LayerLookSection, GroupLookSection } from '../components/LookEditor.tsx';
import { groupStyle, groupLooksPlain, groupMembers, lookedEntity } from '../../domain/group-looks.ts';
import { restyleOf, restyled, withoutRestyle, tracksOf, keysRow, withoutRowKeys, type RestyleTable } from '../../presentation/shot-looks.ts';
import { Keyed, KeyThing } from '../components/Keyed.tsx';
import type { ShotSettings } from '../../presentation/sequence.ts';
import { CountryBordersSection, LayerBordersSection } from '../components/BorderEditor.tsx';
import { CharacterIconSection } from '../components/CharacterIcons.tsx';
import { CityAlwaysShown } from '../components/Characters.tsx';
import { FeatureLookSection } from '../components/Features.tsx';
import { DrawingLooks, drawingNow } from './DrawingLooks.tsx';
import { FlatThingLooks } from '../components/FlatBuild.tsx';
import { RiverLooks } from '../components/RiverPanel.tsx';
import { AllLabelsSection, AllCitiesSection, Slider } from '../components/LabelStyles.tsx';
import { UnitSection } from '../components/CharacterIcons.tsx';
import { SkyLookDialog } from '../components/SkyLook.tsx';
import { ShowDialog } from '../components/ShowDialog.tsx';
import { TransitionPreview } from '../components/TransitionLook.tsx';
import { Help } from '../components/Help.tsx';
import { visiblePanels } from '../shell/dock.ts';
import { isSpaceMap } from '../../world-model/world-settings.ts';
import { ownSystemOn, changeOwnBody } from '../../domain/own-system.ts';
import { flatOf } from '../../domain/flat.ts';
import { FlatThingKindLooks } from '../components/FlatKinds.tsx';
import { LookChooser } from '../components/FlatLooks.tsx';
import { shotTransitions, withTransitionLook } from '../../presentation/sequence.ts';
import { fieldLayerStyleOf } from '../../domain/fields.ts';
import { countryLookOf, EFFECT_KINDS, EFFECT_NAMES } from '../../render-engine/country-look.ts';
import { withEffect } from '../../render-engine/effects-catalogue.ts';
import { copyLook, pasteLook, lookCopied, LOOK_PARTS, type LookPart } from '../looks-stage.ts';
import { fromJSONValue, compare, fromStore } from '../../core-time/index.ts';
import { useState } from 'react';
import { Icon, signed } from '../components/Icon.tsx';

/** In a panel's heading: its looks, in the Looks panel (brought to the front; Ctrl+D). */
export function DesignButton() {
  const s = useStore();
  // (D538, history-82) Not while the Looks panel is in view beside it (it would seem to do nothing); in Map Studio,
  // where it goes to the Looks page, it says so.
  const page = s.pageNow();
  if (page !== 'map' && s.mode === 'world' && visiblePanels(s.dockNow()).includes('looks')) return null;
  return <button className="small design-button" onClick={() => store.design()} title={keyWords('How it is drawn: in the Looks panel (Ctrl+D)')} data-testid="open-looks">{signed(page === 'map' ? 'Looks ↗' : 'Looks…')}</button>;
}

/** (D533, looks-82, -74, -121) Nothing chosen: one short line, said here only. */
function Hint() {
  // (present-46, D527) On the Shots page, what can be chosen there: a country on the preview.
  const s = useStore();
  const shots = s.pageNow() === 'shots';
  // (D537, history-16) The long words behind a small ? once the map has a country.
  // (flatcity-76, D584) A city's words on a flat or city map.
  const plane = s.world?.get('map_space', s.spaceId)?.kind === 'plane';
  const words = plane ? 'Choose a district, a road, a house or a layer.' : 'Choose a country, city, character, group, layer, area, line, point or event.';
  const any = !!s.world?.all('entity').some((e) => e.type_id === 'polity' || e.type_id === 'faction');
  return <div className="panel"><p className="muted" data-testid="looks-hint">{shots ? 'Click a country on the preview to change how it looks in the shots.' : <>Choose something on the map or in the lists to design it.{any && <> <Help label="What the Looks panel is">{words}</Help></>}</>}</p></div>;
}

/** (D533, looks-18) Outside the Looks page: the way to the whole of it. */
function StudioLink() {
  const s = useStore();
  if (s.pageNow() === 'looks') return null;
  return <div className="looks-studio-link"><button className="small link" onClick={() => s.jumpTo('looks')} title="Every setting of its looks, its effects and drawings, in the Looks studio" data-testid="looks-open-studio">Open in the Looks studio <Icon name="open" size={12} /></button></div>;
}

/** Whether the Looks panel shows only the quick looks (History, Timeline: D533, looks-18). */
const quickPage = (s: ReturnType<typeof useStore>) => s.pageNow() === 'history' || s.pageNow() === 'timeline';

/**
 * A thing's colour, chosen for it alone (D237). In a group drawing its members in the group's colour: the group's,
 * until one is chosen for it here; then its own, with the way back to the group's.
 */
function EntityColour({ id }: { id: string }) {
  const s = useStore();
  const w = s.lookWorld!;
  const e = w.get('entity', id);
  if (!e) return null;
  const g = e.group_id ? w.get('entity_group', e.group_id) : undefined;
  // (D534, session-2) A city's colour chosen here is drawn on its dot; cities left alone keep all cities' look.
  const city = e.type_id === 'settlement';
  const set = (color: string) => s.executeLooks((wd) => (city ? cmd.run(wd, `Colour of ${e.name}`, (tx) => { const st = cmd.entityStyle(wd.get('entity', id)); tx.patch('entity', id, { color, style: JSON.stringify({ ...st, cityLook: { ...(st.cityLook ?? {}), colored: true } }) }); }) : cmd.setEntityColor(wd, id, color)));
  if (g && groupStyle(g).colorMembers) {
    const own = cmd.entityStyle(e).ownColor === true;
    return own ? (
      <label>Colour (its own)
        <span className="inline"><Keyed path={['color']} value={e.color} label="Colour" testId="entity-color"><input type="color" value={e.color} onChange={(ev) => set(ev.target.value)} data-testid="entity-color" /></Keyed>
          <button className="small" onClick={() => s.executeLooks((wd) => cmd.setEntityColor(wd, id, null, false))} title={`Drawn in the colour of the group "${g.name}" again (its own is kept for when it leaves)`} data-testid="entity-group-color">The group's colour</button></span>
      </label>
    ) : (
      <label title={`The group "${g.name}" draws its members in its colour; choosing one here gives it a colour of its own`}>Colour (the group's)
        <input type="color" value={g.color} onChange={(ev) => set(ev.target.value)} data-testid="entity-color" />
      </label>
    );
  }
  const colored = city && !!cmd.entityStyle(e).cityLook?.colored;
  return (
    <label className="colour-row">Colour<Keyed path={['color']} value={e.color} label="Colour" testId="entity-color"><input type="color" value={e.color} onChange={(ev) => set(ev.target.value)} data-testid="entity-color" /></Keyed>
      {colored && <button className="small link" onClick={() => s.executeLooks((wd) => cmd.setCityLook(wd, id, { colored: false }))} title="Its dot drawn as all cities' again (its colour kept for the lists)" data-testid="city-color-off">As all cities</button>}
    </label>
  );
}

/** (D534, looks-8) A city's own marker: its dot and the sizes of its dot and name (unset: as all cities). */
function CityMarker({ id }: { id: string }) {
  const s = useStore();
  const e = s.lookWorld!.get('entity', id);
  if (!e) return null;
  const cl = cmd.entityStyle(e).cityLook ?? {};
  const set = (patch: Partial<cmd.CityLook>) => s.executeLooks((wd) => cmd.setCityLook(wd, id, patch));
  return (
    <div className="city-marker" data-testid="city-marker">
      <label>Dot<select value={cl.dot ?? ''} onChange={(ev) => set({ dot: (ev.target.value || undefined) as cmd.CityLook['dot'] })} data-testid="city-own-dot">
        <option value="">As all cities</option>
        <option value="map">A white dot (a ring for a capital)</option>
        <option value="filled">Filled</option>
        <option value="ring">A ring</option>
        <option value="square">A square</option>
      </select></label>
      <label>Dot size<Slider value={cl.dotSize ?? 1} min={0.3} max={4} step={0.05} def={1} format={(v) => `${Math.round(v * 100)}%`} onCommit={(v) => set({ dotSize: v === 1 ? undefined : v })} testId="city-own-dot-size" /></label>
      <label>Name size<Slider value={cl.nameSize ?? 1} min={0.3} max={4} step={0.05} def={1} format={(v) => `${Math.round(v * 100)}%`} onCommit={(v) => set({ nameSize: v === 1 ? undefined : v })} testId="city-own-name-size" /></label>
    </div>
  );
}

/** (D533, looks-11) A country's look copied, or the one copied pasted onto every country chosen. */
function CopyPaste({ id }: { id: string }) {
  const s = useStore();
  const from = lookCopied();
  const chosen = s.chosen('entity');
  const targets = chosen.includes(id) ? chosen : [id];
  return (
    <div className="buttons copy-look">
      <button className="small" onClick={() => { copyLook(id); s.notify(); }} title={keyWords('Its colour, fill picture, effects and label look, to paste onto other countries (Ctrl+Alt+C)')} data-testid="look-copy">Copy look</button>
      {from && <button className="small" onClick={() => pasteLook(targets)} title={keyWords(`The look of ${from} onto ${targets.length > 1 ? `the ${targets.length} chosen` : 'this one'} (Ctrl+Alt+V)`)} data-testid="look-paste">Paste look of {from}</button>}
      {from && <PasteParts targets={targets} />}
    </div>
  );
}

/** (D534, looks-12) Paste only some parts of the look copied: ticks for the parts to take. */
function PasteParts({ targets }: { targets: string[] }) {
  const [open, setOpen] = useState(false);
  const [parts, setParts] = useState<LookPart[]>(LOOK_PARTS.map(([k]) => k));
  if (!open) return <button className="small link" onClick={() => setOpen(true)} title="Choose which parts of the look to paste" data-testid="look-paste-some">Some parts…</button>;
  return (
    <div className="paste-parts" data-testid="look-paste-parts">
      {LOOK_PARTS.map(([k, name]) => (
        <label key={k} className="check"><input type="checkbox" checked={parts.includes(k)} onChange={(ev) => setParts(ev.target.checked ? [...parts, k] : parts.filter((x) => x !== k))} data-testid={`look-paste-part-${k}`} /> {name}</label>
      ))}
      <button className="small" disabled={!parts.length} onClick={() => { if (pasteLook(targets, parts)) setOpen(false); }} data-testid="look-paste-these">Paste these</button>
    </div>
  );
}

/** A member of a group with looks (D237): those looks are laid over its own; the way to them. */
function GroupNote({ id }: { id: string }) {
  const s = useStore();
  const w = s.lookWorld!;
  const e = w.get('entity', id);
  const g = e?.group_id ? w.get('entity_group', e.group_id) : undefined;
  if (!g || groupLooksPlain(groupStyle(g))) return null;
  return (
    <div className="group-note" data-testid="looks-group-note">
      <span className="swatch" style={{ background: g.color }} /> In the group <b>{g.name}</b>, whose looks are laid over these<Help text="The group's effects are added to this one's own; a setting of its own wins." />
      <button className="small link" onClick={() => s.set({ selection: { kind: 'group', id: g.id }, multi: null })} data-testid="looks-open-group">The group's looks…</button>
    </div>
  );
}

function EntityLooks({ id }: { id: string }) {
  const s = useStore();
  const e = s.lookWorld!.get('entity', id);
  if (!e) return <Hint />;
  const political = e.type_id === 'polity' || e.type_id === 'faction';
  const quick = quickPage(s);
  const drawing = s.mode === 'world' && s.pageNow() === 'history';
  return (
    <KeyThing table="entity" id={id}>
    <div className="panel" data-testid="looks-entity">
      {/* (looks-136, -117) Its name once (on History and the Timeline, Properties above shows it), no square of its colour. */}
      {!quick && <h3>{e.name}</h3>}
      <GroupNote id={id} />
      {/* (looks-101) In the order of the Parts panel: colour and fill, effects and borders, label. (D537, history-54) In
          History, while drawing, the colour alone in sight; the fill folded. */}
      {political && (drawing ? <>
        <EntityColour id={id} />
        <PropGroup id="entity:fill-history" title="Fill, flag or picture" folded><CountryFillSection id={id} /></PropGroup>
      </> : <PropGroup id="entity:fill" title="Colour and fill">
        <EntityColour id={id} />
        <CountryFillSection id={id} />
      </PropGroup>)}
      {political && !quick && <PropGroup id="entity:look" title="Effects and borders"><CountryLookSection id={id} /><CountryBordersSection id={id} /></PropGroup>}
      {political && (quick ? <QuickLabel id={id} /> : <PropGroup id="entity:label" title="Label"><CountryLabelSection id={id} /></PropGroup>)}
      {political && !quick && <CopyPaste id={id} />}
      {/* (looks-73, -125) A person's colour in its Marker; (looks-108) whom it belongs to and its route beside them. */}
      {e.type_id === 'character' && <PropGroup id="entity:marker" title="Marker"><EntityColour id={id} /><CharacterIconSection id={id} />{!quick && <UnitSection id={id} />}</PropGroup>}
      {e.type_id === 'settlement' && <PropGroup id="entity:showing" title="Dot and name">
        <EntityColour id={id} />
        {!quick && <CityMarker id={id} />}
        {/* (looks-8) A symbol or a picture of its own, in place of the dot, as a person's. */}
        {!quick && <CharacterIconSection id={id} city />}
        <CityAlwaysShown id={id} />
        {/* (looks-10) How all cities are drawn. */}
        <button className="small link" onClick={() => { if (s.pageNow() === 'looks') s.set({ selection: null, multi: null, designAll: 'cities' }); else s.set({ dialog: 'label-style' }); }} data-testid="looks-all-cities">How all cities are drawn…</button>
      </PropGroup>}
      {!political && e.type_id !== 'character' && e.type_id !== 'settlement' && <PropGroup id="entity:fill" title="Colour"><EntityColour id={id} /></PropGroup>}
    </div>
    </KeyThing>
  );
}

/** (D533, looks-18) On History and the Timeline: whether its label shows, the rest in the Looks studio. */
function QuickLabel({ id }: { id: string }) {
  const s = useStore();
  const e = s.lookWorld!.get('entity', id);
  if (!e) return null;
  const st = cmd.entityStyle(e);
  return (
    <label className="check quick-label"><input type="checkbox" checked={!st.label?.hidden} onChange={(ev) => s.executeLooks((wd) => cmd.setEntityStyle(wd, id, { label: { ...(st.label ?? {}), hidden: ev.target.checked ? undefined : true } }))} data-testid="label-shown" /> Its name shown on the map</label>
  );
}

/**
 * (D533, looks-32) Several countries chosen: the looks they share changed for all of them at once: colour, fill shown,
 * label shown, an effect added; and the look copied pasted onto them.
 */
function MultiLooks({ ids }: { ids: string[] }) {
  const s = useStore();
  const w = s.lookWorld!;
  const ents = ids.map((id) => w.get('entity', id)).filter((e): e is NonNullable<typeof e> => !!e && (e.type_id === 'polity' || e.type_id === 'faction'));
  if (!ents.length) return <Hint />;
  const first = ents[0];
  const allHidden = ents.every((e) => cmd.entityStyle(e).label?.hidden);
  const from = lookCopied();
  return (
    <div className="panel" data-testid="looks-multi">
      <h3 data-testid="looks-multi-count">{ents.length} chosen</h3>
      <PropGroup id="multi:fill" title="Colour and fill">
        <label className="colour-row">Colour of all<input type="color" value={first.color} onChange={(ev) => { const c = ev.target.value; s.executeLooks((wd) => cmd.run(wd, `Colour of ${ents.length} countries`, (tx) => { for (const e of ents) tx.patch('entity', e.id, { color: c }); })); }} data-testid="multi-color" /></label>
        <label className="check"><input type="checkbox" checked={ents.every((e) => !cmd.entityStyle(e).fill?.off)} onChange={(ev) => s.executeLooks((wd) => cmd.setFillsShown(wd, ents.map((e) => e.id), ev.target.checked))} /> Their fill pictures shown</label>
      </PropGroup>
      <PropGroup id="multi:look" title="Effects">
        <label className="inline">Add an effect to all
          <select value="" onChange={(ev) => { const k = ev.target.value as (typeof EFFECT_KINDS)[number]; if (k) s.executeLooks((wd) => cmd.setCountriesOwnLooks(wd, ents.map((e) => [e.id, withEffect(countryLookOf(cmd.entityStyle(wd.get('entity', e.id)).look), k)]), `a ${EFFECT_NAMES[k].toLowerCase()}`)); }} data-testid="multi-add-effect">
            <option value="">Choose…</option>
            {EFFECT_KINDS.map((k) => <option key={k} value={k}>{EFFECT_NAMES[k]}</option>)}
          </select>
        </label>
        <button className="small" onClick={() => s.executeLooks((wd) => cmd.run(wd, `Effects of ${ents.length} countries as their layer's`, (tx) => { for (const e of ents) { const { look: _l, ...rest } = cmd.entityStyle(wd.get('entity', e.id)); tx.patch('entity', e.id, { style: JSON.stringify(rest) }); } }))} data-testid="multi-effects-reset">Effects as their layer's</button>
      </PropGroup>
      <PropGroup id="multi:label" title="Labels">
        <label className="check"><input type="checkbox" checked={!allHidden} onChange={(ev) => s.executeLooks((wd) => cmd.setLabelsWith(wd, ents.map((e) => e.id), { hidden: ev.target.checked ? false : true }, ev.target.checked ? 'Shown' : 'Hidden'))} data-testid="multi-label-shown" /> Their names shown on the map</label>
      </PropGroup>
      {from && <div className="buttons"><button className="small" onClick={() => pasteLook(ents.map((e) => e.id))} data-testid="look-paste">Paste the look of {from} onto all</button></div>}
    </div>
  );
}

/**
 * A group's looks (D237): laid over its members' as an adjustment layer over the clips under it. Its colour (and its
 * members drawn in it or not), a fill, a look with effects, label settings; each member's own settings winning.
 */
function GroupLooks({ id }: { id: string }) {
  const s = useStore();
  const w = s.lookWorld!;
  const g = w.get('entity_group', id);
  if (!g) return <Hint />;
  const gs = groupStyle(g);
  const members = groupMembers(w, id);
  const political = !members.length || members.some((e) => e.type_id === 'polity' || e.type_id === 'faction');
  return (
    <KeyThing table="entity_group" id={id}>
    <div className="panel" data-testid="looks-group">
      {!quickPage(s) && <h3>{g.name}</h3>}
      {/* (D535, looks-83) One plain line; the rest behind a ?. */}
      <p className="muted" data-testid="group-looks-line">Its look is laid over the {members.length === 1 ? 'one' : members.length} in it; a setting of a member's own wins.<Help text="Its effects are added to each member's own; where a member has a setting of its own, that wins. Choose one of them to change it alone." /></p>
      <PropGroup id="group:fill" title={political ? 'Colour and fill' : 'Colour'}>
        <label>Colour<Keyed path={['color']} value={g.color} label="Colour" testId="group-color"><input type="color" value={g.color} onChange={(ev) => s.executeLooks((wd) => cmd.setEntityGroupColor(wd, id, ev.target.value))} data-testid="group-color" /></Keyed></label>
        <label className="check" title="Members with a colour of their own keep it">
          <input type="checkbox" checked={!!gs.colorMembers} onChange={(ev) => s.executeLooks((wd) => cmd.setGroupStyle(wd, id, { colorMembers: ev.target.checked }))} data-testid="group-color-members" /> Its members drawn in this colour
        </label>
        {political && <GroupFillSection groupId={id} />}
      </PropGroup>
      {political && !quickPage(s) && <PropGroup id="group:look" title="Effects"><GroupLookSection groupId={id} /></PropGroup>}
      {political && !quickPage(s) && <PropGroup id="group:label" title="Labels"><GroupLabelSection groupId={id} /></PropGroup>}
    </div>
    </KeyThing>
  );
}

/**
 * (D534, looks-59) A layer of areas, lines or points: one look for all its things (each keeping its own changes): their
 * colour, line and fill, laid under each one's own.
 */
function FeatureLayerLook({ id }: { id: string }) {
  const s = useStore();
  const l = s.lookWorld!.get('layer', id);
  if (!l) return null;
  const st = parseJSON<Record<string, unknown>>(l.style, {});
  const set = (patch: Record<string, unknown>) => s.executeLooks((wd) => cmd.updateLayer(wd, id, { style: JSON.stringify(Object.fromEntries(Object.entries({ ...st, ...patch }).filter(([, v]) => v !== undefined && v !== null))) }));
  const kind = l.kind;
  return (
    <div className="looks-fields" data-testid="feature-layer-look">
      <label className="colour-row">Colour<input type="color" value={typeof st.color === 'string' ? st.color : '#d62828'} onChange={(ev) => set({ color: ev.target.value })} data-testid="feature-layer-color" />
        {typeof st.color === 'string' && <button className="small link" onClick={() => set({ color: undefined })}>Each its own</button>}</label>
      {kind !== 'point' && <label>Line width<Slider value={typeof st.width === 'number' ? st.width : 3} min={0.5} max={20} step={0.5} def={3} format={(v) => `${v} px`} onCommit={(v) => set({ width: v })} testId="feature-layer-width" /></label>}
      {kind !== 'point' && <label>Line<select value={typeof st.dash === 'string' ? st.dash : 'solid'} onChange={(ev) => set({ dash: ev.target.value })} data-testid="feature-layer-dash"><option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option></select></label>}
      {kind === 'area' && <label>Fill strength<Slider value={typeof st.fillOpacity === 'number' ? st.fillOpacity : 0.25} min={0} max={1} step={0.05} def={0.25} format={(v) => (v ? `${Math.round(v * 100)}%` : 'outline only')} onCommit={(v) => set({ fillOpacity: v })} testId="feature-layer-fill" /></label>}
      <p className="muted small-text">For all its {kind === 'area' ? 'areas' : kind === 'line' ? 'lines' : 'points'}; one given a look of its own keeps it.</p>
    </div>
  );
}

function LayerLooks({ id }: { id: string }) {
  const s = useStore();
  const w = s.lookWorld!;
  const layer = w.get('layer', id);
  if (!layer) return <Hint />;
  // (D578, history-70) A conditions layer's opacity: how the whole layer is drawn, so here with its looks.
  if (layer.kind === 'field') {
    const op = fieldLayerStyleOf(layer.style).opacity;
    return <div className="panel" data-testid="looks-layer"><h3>{layer.name}</h3>
      <div className="looks-fields"><label>Opacity<Slider value={op} min={0.1} max={1} step={0.05} def={op} format={(v) => `${Math.round(v * 100)}%`} onCommit={(v) => s.execute((wd) => cmd.setFieldLayerStyle(wd, id, { opacity: v }))} testId="field-opacity" /></label></div>
      <p className="muted">Each of its conditions has its own look: choose one.</p></div>;
  }
  if (isFeatureKind(layer.kind)) {
    return <div className="panel" data-testid="looks-layer"><h3>{layer.name}</h3><PropGroup id="layer:things" title={`All its ${layer.kind === 'area' ? 'areas' : layer.kind === 'line' ? 'lines' : 'points'}`}><FeatureLayerLook id={id} /></PropGroup></div>;
  }
  const l = layer;
  const st = parseJSON<{ fill?: string; fillOpacity?: number; borderWidth?: number; fronts?: 'second' | 'first' | 'plain'; frontColor?: string }>(l.style, {});
  const partition = l.kind === 'partition';
  return (
    <KeyThing table="layer" id={id}>
    <div className="panel looks-fields" data-testid="looks-layer">
      {!quickPage(s) && <h3>{l.name}</h3>}
      <PropGroup id="layer:fill" title="Fill and effects">
        <label className="layer-option" title="Stripes or dots let layers below show through: occupation, control, influence">Fill
          <select value={st.fill ?? 'solid'} onChange={(e) => s.executeLooks((wd) => cmd.setLayerFill(wd, l.id, e.target.value as 'solid' | 'hatch' | 'cross' | 'dots'))} data-testid="layer-fill">
            <option value="solid">Solid</option>
            <option value="hatch">Stripes</option>
            <option value="cross">Crossed stripes</option>
            <option value="dots">Dots</option>
          </select>
        </label>
        {/* (D536, looks-68, -69) How strongly: "Strength", a slider as everywhere. */}
        {partition && <label className="layer-option" title="How strongly country colours cover the map, also in shots and exports">Strength<Keyed path={['style', 'fillOpacity']} value={st.fillOpacity ?? 0.78} label="Strength" testId="layer-opacity"><Slider value={st.fillOpacity ?? 0.78} min={0} max={1} step={0.05} def={l.export_pass === 'political' ? 0.78 : 0.6} format={(v) => `${Math.round(v * 100)}%`} onCommit={(v) => s.executeLooks((wd) => cmd.setLayerLook(wd, l.id, { fillOpacity: v }))} testId="layer-opacity" /></Keyed></label>}
        {partition && <LayerLookSection layerId={l.id} />}
      </PropGroup>
      {/* (looks-95, -109) Its border width with its borders; their settings open at once. */}
      <PropGroup id="layer:borders" title="Borders and front lines">
        {partition && <label className="layer-option" title="The width of the borders between countries on this layer (pixels at 1920 wide)">Border width<Keyed path={['style', 'borderWidth']} value={st.borderWidth ?? 1.3} label="Border width" testId="layer-border-width"><NumberField min={0} max={20} step={0.25} value={st.borderWidth ?? 1.3} def={l.export_pass === 'political' ? 1.4 : 1} onCommit={(n) => s.executeLooks((wd) => cmd.setLayerLook(wd, l.id, { borderWidth: n }))} testId="layer-border-width" /></Keyed></label>}
        {partition && <LayerBordersSection layerId={l.id} />}
        <label className="layer-option" title="The border between two countries at war (see Relationships) becomes a front line">Front lines
          <select value={st.fronts ?? 'off'} onChange={(e) => s.executeLooks((wd) => cmd.setLayerFronts(wd, l.id, e.target.value === 'off' ? null : e.target.value as 'second' | 'first' | 'plain'))} data-testid="layer-fronts">
            <option value="off">None</option>
            <option value="second" title="Teeth point into the second country of the war, as entered">With teeth pointing into the second country at war</option>
            <option value="first" title="Teeth point into the first country of the war">With teeth pointing into the first country at war</option>
            <option value="plain">A line without teeth</option>
          </select>
          {st.fronts && <Keyed path={['style', 'frontColor']} value={st.frontColor ?? '#d62828'} label="Front lines" testId="layer-front-color"><input type="color" value={st.frontColor ?? '#d62828'} onChange={(e) => s.executeLooks((wd) => cmd.setLayerFronts(wd, l.id, st.fronts!, e.target.value))} title="The colour of the front lines" data-testid="layer-front-color" /></Keyed>}
        </label>
      </PropGroup>
    </div>
    </KeyThing>
  );
}

function FeatureLooks({ id }: { id: string }) {
  const s = useStore();
  const f = s.lookWorld!.get('feature', id);
  if (!f) return <Hint />;
  return (
    <KeyThing table="feature" id={id}>
    <div className="panel" data-testid="looks-feature">
      {!quickPage(s) && <h3>{f.name}</h3>}
      <PropGroup id="feature:look" title="Look"><div className="look-grid looks-fields"><FeatureLookSection id={id} /></div></PropGroup>
    </div>
    </KeyThing>
  );
}

/** (D533, looks-53) The event's changes played on the map, from its start to its end in a few seconds, then back to the date viewed. */
function playEvent(id: string) {
  const s = store, e = s.world?.get('event', id);
  if (!e) return;
  const start = fromStore(e.start_day, e.start_ms), end = e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : start;
  const back = s.time, ms = 3500, t0 = performance.now();
  const span = (end.day - start.day) + (end.ms - start.ms) / 86_400_000;
  const tick = () => {
    const f = Math.min(1, (performance.now() - t0) / ms);
    const days = span * f;
    s.setTime({ day: start.day + Math.floor(days), ms: Math.round((days - Math.floor(days)) * 86_400_000) + start.ms }, true);
    if (f < 1) requestAnimationFrame(tick);
    else setTimeout(() => s.setTime(back), 900);
  };
  s.setTime(start);
  requestAnimationFrame(tick);
}

function EventLooks({ id }: { id: string }) {
  const s = useStore();
  const e = s.world!.get('event', id);
  if (!e) return <Hint />;
  const own = eventTransitionLook(e.presentation);
  const base = shotTransitions({ transitions: undefined } as unknown as ShotSettings);
  const note = own ? TRANSITION_LOOKS.find((l) => l.id === own)?.note : 'As each shot animates changes (its Transitions).';
  return (
    <div className="panel" data-testid="looks-event">
      {!quickPage(s) && <h3>{e.name}</h3>}
      {s.mode === 'present' && s.looksScope === 'shot' && <p className="muted small-text">Same in all shots; for one shot, use its Transitions.</p>}
      {/* (D536, looks-126) Plain words; (D533, looks-7) a moving preview and a note of the look. */}
      <PropGroup id="event:look" title="How its changes appear">
        <label className="event-look-row" title="How its changes look when they animate, here and in every shot: like the rest of the shot, or a look of their own (a blitz in a film otherwise clean)">
          <select value={own ?? ''} onChange={(ev) => s.execute((wd) => cmd.setEventLook(wd, id, ev.target.value || null))} data-testid="event-look">
            <option value="">Like the rest of the shot</option>
            {TRANSITION_LOOKS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <TransitionPreview tr={own ? withTransitionLook(base, own) : base} />
        <p className="muted small-text" data-testid="event-look-note">{note}</p>
        <button className="small" onClick={() => playEvent(id)} title="Its changes played on the map, then back to the date viewed" data-testid="event-play"><Icon name="play" size={12} /> Play it on the map</button>
      </PropGroup>
    </div>
  );
}

/** What is chosen, as a row a shot can have looks of its own for (D239). */
function restyleTarget(sel: ReturnType<typeof useStore>['selection']): { table: RestyleTable; id: string } | null {
  if (sel?.kind === 'entity') return { table: 'entity', id: sel.id };
  if (sel?.kind === 'group') return { table: 'entity_group', id: sel.id };
  if (sel?.kind === 'layer') return { table: 'layer', id: sel.id };
  if (sel?.kind === 'feature') return { table: 'feature', id: sel.id };
  return null;
}

/**
 * In Presentation with a shot open (D239): where a change of looks goes, everywhere (the project) or to this shot
 * only; and, when the shot has looks of its own for the thing chosen, the way back to everywhere's.
 */
function ScopeSwitch() {
  const s = useStore();
  if (s.mode !== 'present' || !s.shotId || !s.world) return null;
  const row = s.world.get('sequence', s.shotId);
  const settings = row ? parseJSON<ShotSettings | null>(row.settings, null) : null;
  if (!row || !settings) return null;
  const restyle = restyleOf(settings.restyle), tracks = tracksOf(settings.keys);
  const target = restyleTarget(s.selection);
  const keyed = target ? tracks.filter((t) => t.table === target.table && t.id === target.id).length : 0;
  const own = !!target && (restyled(restyle, target.table, target.id) || keysRow(tracks, target.table, target.id));
  return (
    // (present-28, D527) Tinted while changes go everywhere, so a change meant for one shot is not made to all by mistake.
    <div className={`looks-scope ${s.looksScope === 'everywhere' ? 'everywhere' : ''}`} data-testid="looks-scope">
      <span className="muted">Changes go</span>
      <span className="seg">
        <button className={`small ${s.looksScope === 'everywhere' ? 'on' : ''}`} onClick={() => s.set({ looksScope: 'everywhere' })} title="To the project: every shot, and the map worked on" data-testid="looks-scope-everywhere">Everywhere</button>
        <button className={`small ${s.looksScope === 'shot' ? 'on' : ''}`} onClick={() => s.set({ looksScope: 'shot' })} title={`To the shot "${row.name}" alone, kept with it`} data-testid="looks-scope-shot">This shot only</button>
      </span>
      {own && target && (
        <p className="muted small-text" data-testid="looks-shot-own">
          This shot has looks of its own for it{keyed ? ` (${keyed === 1 ? 'one setting animated: its keys' : `${keyed} settings animated: their keys`} in the shot's timeline)` : ''}{s.looksScope === 'everywhere' ? ', drawn in it over these' : ''}.{' '}
          <button className="small link" onClick={() => s.execute((w) => ({ ...cmd.updateSequence(w, row.id, { settings: { ...settings, restyle: withoutRestyle(restyle, target.table, [target.id]), keys: withoutRowKeys(tracks, target.table, [target.id]) } }), label: 'Back to the looks of everywhere' }))} data-testid="looks-shot-clear">Back to everywhere's</button>
        </p>
      )}
    </div>
  );
}

/** (D533, scale-28) In a shot, an event chosen elsewhere that the shot does not reach: said, and left chosen for the other pages. */
function NotInShot() {
  const s = useStore();
  if (s.mode !== 'present' || !s.shotId || s.selection?.kind !== 'event' || !s.world) return null;
  const row = s.world.get('sequence', s.shotId), ev = s.world.get('event', s.selection.id);
  const settings = row ? parseJSON<ShotSettings | null>(row.settings, null) : null;
  if (!settings || !ev || !settings.time.length) return null;
  const ts = settings.time.map((k) => fromJSONValue(k.at)).filter((t) => Number.isFinite(t.day));
  if (!ts.length) return null;
  const lo = ts.reduce((a, b) => (compare(a, b) <= 0 ? a : b)), hi = ts.reduce((a, b) => (compare(a, b) >= 0 ? a : b));
  const start = fromStore(ev.start_day, ev.start_ms), end = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : start;
  if (compare(end, lo) >= 0 && compare(start, hi) <= 0) return null;
  return <p className="muted small-text" data-testid="looks-not-in-shot">“{ev.name}” is not in this shot (its dates lie outside it); it stays chosen for the other pages.</p>;
}

/** (space-104, D583) A star, planet or moon of a system of one's own: its colour and size on the map. */
function OwnBodyLooks({ id }: { id: number }) {
  const s = useStore();
  const sys = ownSystemOn(s.world?.get('map_space', s.spaceId)), body = sys?.bodies.find((b) => b.id === id);
  if (!sys || !body) return <Hint />;
  const change = (patch: { color?: string; radiusKm?: number }) => s.execute((w) => changeOwnBody(w, s.spaceId, id, patch));
  return (
    <div className="panel" data-testid="looks-own-body">
      <h3>{body.name}</h3>
      {body.kind === 'star'
        ? <p className="muted small-text" data-testid="looks-own-body-star"><span className="swatch" style={{ background: body.color }} /> A star's colour and size follow its kind (Change… in Map Studio).</p>
        : <>
          <label className="sky-row">Colour on this map<input type="color" value={body.color} onChange={(e) => change({ color: e.target.value })} data-testid="looks-own-body-colour" /></label>
          <label className="sky-row" title="Its radius: the map draws it larger or smaller by it">Radius (km)<NumberField value={Math.round(body.radiusKm)} min={1} max={200000} step={100} onCommit={(v) => change({ radiusKm: v })} testId="looks-own-body-radius" /></label>
        </>}
    </div>
  );
}

/** The Looks panel: the looks of the thing chosen. */
export function LooksPanel() {
  const s = useStore();
  const sel = s.selection;
  const page = s.pageNow();
  const space = s.world?.get('map_space', s.spaceId);
  const multi = s.multi?.kind === 'entity' && s.multi.ids.length > 1 ? s.multi.ids : null;
  const whole = page === 'looks' && !sel ? (s.designAll ?? (space && isSpaceMap(space) ? 'map' : null)) : null;
  return (
    <div className="looks-panel" data-testid="looks-panel" data-drop="looks">
      <StudioLink />
      <ScopeSwitch />
      {/* (D533, looks-50) In Shots with no shot open: where changes go. */}
      {page === 'shots' && !s.shotId && <p className="muted small-text looks-scope-note" data-testid="looks-scope-project">Changes here go to the whole project (open a shot to change it alone).</p>}
      <NotInShot />
      {!sel && !whole && <Hint />}
      {whole === 'labels' && <div className="panel" data-testid="looks-all-labels"><h3>All labels</h3><AllLabelsSection /></div>}
      {whole === 'cities' && <div className="panel" data-testid="looks-all-cities-panel"><h3>All cities</h3><AllCitiesSection /></div>}
      {/* (looks-16, -60) The map's own look: a map of space's stars, sky, lines and names; another map's terrain, relief, lakes and what is shown. */}
      {whole === 'map' && (space && isSpaceMap(space) ? <div className="panel" data-testid="looks-space"><SkyLookDialog inPanel /></div> : <div className="panel" data-testid="looks-map-itself"><h3>The map itself</h3>{space && flatOf(space) && <div className="looks-flat-look" data-testid="looks-flat-look"><LookChooser spaceId={space.id} /> <button className="small" onClick={() => s.set({ dialog: 'flat-look' })} data-testid="looks-flat-colours">Colours…</button></div>}<ShowDialog inPanel /></div>)}
      {sel?.kind === 'entity' && (multi ? <MultiLooks ids={multi} /> : drawingNow(s) ? <DrawingLooks owner={sel.id} drawing={drawingNow(s)!.drawing} /> : <EntityLooks id={sel.id} />)}
      {sel?.kind === 'layer' && (drawingNow(s) ? <DrawingLooks owner={sel.id} drawing={drawingNow(s)!.drawing} /> : <LayerLooks id={sel.id} />)}
      {sel?.kind === 'feature' && <FeatureLooks id={sel.id} />}
      {sel?.kind === 'event' && <EventLooks id={sel.id} />}
      {sel?.kind === 'group' && <GroupLooks id={sel.id} />}
      {/* (looks-52) A flat or city map's thing, or a river drawn on the map: its widths and colours; its kind's look (D584). */}
      {sel?.kind === 'flat' && <FlatThingKindLooks id={sel.id} />}
      {sel?.kind === 'flat' && <div className="panel"><FlatThingLooks id={sel.id} /></div>}
      {sel?.kind === 'river' && <div className="panel"><RiverLooks id={sel.id} spaceId={sel.spaceId} /></div>}
      {sel?.kind === 'star' && ownSystemOn(space) ? <OwnBodyLooks id={sel.id} /> : sel && sel.kind !== 'entity' && sel.kind !== 'layer' && sel.kind !== 'feature' && sel.kind !== 'event' && sel.kind !== 'group' && sel.kind !== 'flat' && sel.kind !== 'river' && <Hint />}
    </div>
  );
}
