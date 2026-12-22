// The parts of everything that is not a country or a group (D7001): a city's dot, name and symbol; a person's marker
// and route; a layer's fill, borders, coasts and effects; the looks shared by a layer's areas, lines or points; an
// event's changes; and the drawings of a country or a layer.
import { Icon } from '../../components/Icon.tsx';
import { useStore, store } from '../../store.ts';
import * as cmd from '../../../domain/commands.ts';
import { parseJSON } from '../../../temporal-engine/engine.ts';
import { fromStore } from '../../../core-time/index.ts';
import { groupStyle } from '../../../domain/group-looks.ts';
import { fieldLayerStyleOf } from '../../../domain/fields.ts';
import { layerLookOf, EFFECTS, type LayerLook } from '../../../render-engine/country-look.ts';
import { withEffect } from '../../../render-engine/effects-catalogue.ts';
import { eventTransitionLook, shotTransitions, withTransitionLook, TRANSITION_LOOKS, type ShotSettings } from '../../../presentation/sequence.ts';
import { ownSystemOn, changeOwnBody } from '../../../domain/own-system.ts';
import { Keyed, KeyThing } from '../../components/Keyed.tsx';
import { LayerBorder } from '../../components/BorderEditor.tsx';
import { LookEditor, MapLightField } from '../../components/LookEditor.tsx';
import { CharacterIconSection } from '../../components/CharacterIcons.tsx';
import { CityAlwaysShown } from '../../components/Characters.tsx';
import { TransitionPreview } from '../../components/TransitionLook.tsx';
import { Row, Line, Num, Percent, ReadyRow } from '../../components/LookFields.tsx';
import { DrawingLooks, drawingNow } from '../DrawingLooks.tsx';
import { EffectCards } from './CountryParts.tsx';
import { editAll, editLook } from '../../look-edit.ts';

// ---- A city, a person, another thing

/**
 * A thing's colour, chosen for it alone (D237). In a group drawing its members in the group's colour: the group's,
 * until one is chosen for it here; then its own, with the way back to the group's.
 */
export function EntityColour({ id }: { id: string }) {
  const s = useStore();
  const w = s.lookWorld!, e = w.get('entity', id);
  if (!e) return null;
  const g = e.group_id ? w.get('entity_group', e.group_id) : undefined;
  // (D534, session-2) A city's colour chosen here is drawn on its dot; cities left alone keep all cities' look.
  const city = e.type_id === 'settlement', st = cmd.entityStyle(e);
  const set = (color: string) => editLook((wd) => (city ? cmd.run(wd, `Colour of ${e.name}`, (tx) => { const now = cmd.entityStyle(wd.get('entity', id)); tx.patch('entity', id, { color, style: JSON.stringify({ ...now, cityLook: { ...(now.cityLook ?? {}), colored: true } }) }); }) : cmd.setEntityColor(wd, id, color)));
  const groups = !!g && !!groupStyle(g).colorMembers, own = st.ownColor === true;
  return (
    <Row label="Colour">
      <Keyed path={['color']} value={groups && !own ? g!.color : e.color} label="Colour" testId="entity-color"><input type="color" value={groups && !own ? g!.color : e.color} onChange={(ev) => set(ev.target.value)} data-testid="entity-color" /></Keyed>
      {groups && (own ? <button type="button" className="small link" onClick={(ev) => { ev.preventDefault(); editLook((wd) => cmd.setEntityColor(wd, id, null, false)); }} title={`Drawn in the colour of the group "${g!.name}" again (its own is kept for when it leaves)`} data-testid="entity-group-color">The group's colour</button>
        : <span className="muted" title={`The group "${g!.name}" draws its members in its colour; choosing one here gives it a colour of its own`}>the group's</span>)}
      {city && !!st.cityLook?.colored && <button type="button" className="small link" onClick={(ev) => { ev.preventDefault(); editLook((wd) => cmd.setCityLook(wd, id, { colored: false })); }} title="Its dot drawn as all cities' again (its colour kept for the lists)" data-testid="city-color-off">As all cities</button>}
    </Row>
  );
}

const DOTS: Array<{ id: string; dot: cmd.CityLook['dot']; name: string; picture: React.ReactNode }> = [
  { id: 'all', dot: undefined, name: 'As all', picture: <svg viewBox="0 0 84 40"><circle cx="26" cy="20" r="4" fill="#c9cfd8" /><circle cx="42" cy="20" r="4" fill="#c9cfd8" /><circle cx="58" cy="20" r="4" fill="#c9cfd8" /></svg> },
  { id: 'map', dot: 'map', name: 'White', picture: <svg viewBox="0 0 84 40"><circle cx="42" cy="20" r="6" fill="#fff" stroke="#1a1d22" strokeWidth="2" /></svg> },
  { id: 'filled', dot: 'filled', name: 'Filled', picture: <svg viewBox="0 0 84 40"><circle cx="42" cy="20" r="7" fill="#e08a4a" /></svg> },
  { id: 'ring', dot: 'ring', name: 'Ring', picture: <svg viewBox="0 0 84 40"><circle cx="42" cy="20" r="6" fill="none" stroke="#e8e2d0" strokeWidth="3" /></svg> },
  { id: 'square', dot: 'square', name: 'Square', picture: <svg viewBox="0 0 84 40"><rect x="36" y="14" width="12" height="12" fill="#e8e2d0" /></svg> },
];
const AllCitiesLink = () => <div className="lk-foot"><button className="small link lk-end" onClick={() => { if (store.pageNow() === 'looks') store.set({ selection: null, multi: null, designAll: 'cities' }); else store.set({ dialog: 'label-style' }); }} data-testid="looks-all-cities">How all cities are drawn…</button></div>;

export function CityPart({ id, part }: { id: string; part: string }) {
  const s = useStore();
  const e = s.lookWorld!.get('entity', id);
  if (!e) return null;
  const cl = cmd.entityStyle(e).cityLook ?? {};
  const change = (patch: Partial<cmd.CityLook>) => (wd: Parameters<typeof cmd.setCityLook>[0]) => cmd.setCityLook(wd, id, patch);
  if (part === 'symbol') return <CharacterIconSection id={id} city />;
  return (
    <div className="lk-fields" data-testid="city-marker">
      {part === 'dot' ? <>
        <ReadyRow testId="city-own-dot" across={5} items={DOTS.map((d) => ({ id: d.id, name: d.name, picture: d.picture, on: cl.dot === d.dot, edit: change({ dot: d.dot }) }))} />
        <EntityColour id={id} />
        <Row label="Dot size (%)" title="Beside the size of all cities"><Percent value={cl.dotSize ?? 1} min={0.3} max={4} def={1} onCommit={(v) => editLook(change({ dotSize: v === 1 ? undefined : v }))} testId="city-own-dot-size" /></Row>
        <Line label="From afar"><CityAlwaysShown id={id} /></Line>
      </> : <Row label="Name size (%)" title="Beside the size of all cities"><Percent value={cl.nameSize ?? 1} min={0.3} max={4} def={1} onCommit={(v) => editLook(change({ nameSize: v === 1 ? undefined : v }))} testId="city-own-name-size" /></Row>}
      <AllCitiesLink />
    </div>
  );
}

/** A person as a unit (D90): the country it belongs to (it is drawn in its colour), and how its route shows. */
export function RoutePart({ id }: { id: string }) {
  const s = useStore(), w = s.world!, e = w.get('entity', id);
  if (!e) return null;
  const st = cmd.entityStyle(e);
  const sides = w.all('entity').filter((x) => x.type_id === 'polity' || x.type_id === 'faction').sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="lk-fields" data-testid="character-unit">
      <Row label="Its route" title="Trail: where it has been. Arrow: journey's start to now. Shots can show all trails.">
        <select value={st.route ?? ''} onChange={(ev) => editAll((wd) => cmd.setEntityStyle(wd, id, { route: (ev.target.value || null) as 'trail' | 'arrow' | null }))} data-testid="character-route">
          <option value="">Not shown (a shot can show every trail)</option><option value="trail">A trail of where it has been</option><option value="arrow">An arrow of advance while it travels</option>
        </select>
      </Row>
      <Row label="Belongs to" title="A unit belonging to a country or faction is drawn in its colour">
        <select value={st.side ?? ''} onChange={(ev) => editAll((wd) => cmd.setEntityStyle(wd, id, { side: ev.target.value || null }))} data-testid="character-side">
          <option value="">Nobody (its own colour)</option>{sides.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </Row>
    </div>
  );
}

// ---- A layer

const land = (inside: React.ReactNode) => <svg viewBox="0 0 84 40"><defs><clipPath id="lk-layer"><path d="M12 13L34 6L72 10L66 31L38 35L15 29Z" /></clipPath></defs><g clipPath="url(#lk-layer)">{inside}</g></svg>;
const lines = (x: number) => <path d={Array.from({ length: 14 }, (_, i) => (x > 0 ? `M${i * 9 - 30} 40L${i * 9 + 10} 0` : `M${i * 9 - 30} 0L${i * 9 + 10} 40`)).join('')} stroke="#c0564a" strokeWidth="3" />;
const FILLS: Array<{ id: 'solid' | 'hatch' | 'cross' | 'dots'; name: string; picture: React.ReactNode }> = [
  { id: 'solid', name: 'Solid', picture: land(<rect width="84" height="40" fill="#c0564a" />) }, { id: 'hatch', name: 'Stripes', picture: land(lines(1)) },
  { id: 'cross', name: 'Crossed', picture: land(<>{lines(1)}{lines(-1)}</>) }, { id: 'dots', name: 'Dots', picture: land(<path d={Array.from({ length: 5 }, (_, i) => `M8 ${i * 8 + 4}H80`).join('')} stroke="#c0564a" strokeWidth="4" strokeLinecap="round" strokeDasharray="0.1 8" />) },
];
const EMPTY: LayerLook = { elevation: 0, opacity: 1, effects: [], blend: 'normal' };

export function LayerPart({ id, part }: { id: string; part: string }) {
  const s = useStore();
  const l = s.lookWorld!.get('layer', id);
  if (!l) return null;
  const st = parseJSON<{ fill?: string; fillOpacity?: number; borderWidth?: number; fronts?: 'second' | 'first' | 'plain'; frontColor?: string; look?: unknown }>(l.style, {});
  const partition = l.kind === 'partition', look = layerLookOf(st.look);
  if (part === 'fill') return (
    <KeyThing table="layer" id={id}><div className="lk-fields">
      <ReadyRow testId="layer-fill" items={FILLS.map((f) => ({ id: f.id, name: f.name, picture: f.picture, title: f.id === 'solid' ? undefined : 'Lets the layers below show through: occupation, control, influence', on: (st.fill ?? 'solid') === f.id, edit: (wd) => cmd.setLayerFill(wd, id, f.id) }))} />
      {/* (D536, looks-68, -69) How strongly: "Strength", a slider as everywhere. */}
      {partition && <Row label="Strength (%)" title="How strongly country colours cover the map, also in shots and exports"><Keyed path={['style', 'fillOpacity']} value={st.fillOpacity ?? 0.78} label="Strength" testId="layer-opacity"><Percent value={st.fillOpacity ?? 0.78} def={l.export_pass === 'political' ? 0.78 : 0.6} onCommit={(v) => editLook((wd) => cmd.setLayerLook(wd, id, { fillOpacity: v }))} testId="layer-opacity" /></Keyed></Row>}
    </div></KeyThing>
  );
  if (part === 'coast') return <LayerBorder layerId={id} which="coast" />;
  if (part === 'effects') return (
    <KeyThing table="layer" id={id}>
      <Line label="On it"><span className="muted">for every country without its own</span>{look && <button className="small link lk-end" onClick={() => editLook((wd) => cmd.setLayerEffects(wd, id, null))} data-testid="layer-look-reset">None</button>}</Line>
      <LookEditor value={look ?? EMPTY} blend onChange={(next) => editLook((wd) => cmd.setLayerEffects(wd, id, next as LayerLook))} idPrefix="layer" keyPath={look ? ['style', 'look'] : undefined}
        ready={<EffectCards wearer="layer" give={(kind) => (wd) => { const now = layerLookOf(parseJSON<{ look?: unknown }>(wd.get('layer', id)?.style ?? '{}', {}).look) ?? EMPTY; return { ...cmd.setLayerEffects(wd, id, { ...now, ...withEffect(now, kind) }), label: EFFECTS[kind].name }; }} />} extra={<MapLightField idPrefix="layer" />} />
    </KeyThing>
  );
  return (
    <>
      <LayerBorder layerId={id} which="between" />
      <KeyThing table="layer" id={id}><div className="lk-fields lk-apart">
        <Row label="Width of every line" title="The width of every border and coast of this layer without a width of its own (pixels at 1920 wide)"><Keyed path={['style', 'borderWidth']} value={st.borderWidth ?? 1.3} label="Border width" testId="layer-border-width"><Num min={0} max={20} step={0.25} top={8} value={st.borderWidth ?? 1.3} def={l.export_pass === 'political' ? 1.4 : 1} onCommit={(n) => editLook((wd) => cmd.setLayerLook(wd, id, { borderWidth: n }))} testId="layer-border-width" /></Keyed></Row>
        <Row label="Front lines" title="The border between two countries at war (see Relationships) becomes a front line">
          <select value={st.fronts ?? 'off'} onChange={(e) => editLook((wd) => cmd.setLayerFronts(wd, id, e.target.value === 'off' ? null : e.target.value as 'second' | 'first' | 'plain'))} data-testid="layer-fronts">
            <option value="off">None</option>
            <option value="second" title="Teeth point into the second country of the war, as entered">With teeth pointing into the second country at war</option>
            <option value="first" title="Teeth point into the first country of the war">With teeth pointing into the first country at war</option>
            <option value="plain">A line without teeth</option>
          </select>
          {st.fronts && <Keyed path={['style', 'frontColor']} value={st.frontColor ?? '#d62828'} label="Front lines" testId="layer-front-color"><input type="color" value={st.frontColor ?? '#d62828'} onChange={(e) => editLook((wd) => cmd.setLayerFronts(wd, id, st.fronts!, e.target.value))} title="The colour of the front lines" data-testid="layer-front-color" /></Keyed>}
        </Row>
      </div></KeyThing>
    </>
  );
}

/** (D578, history-70) A conditions layer's strength: how the whole layer is drawn. */
export function FieldLayerPart({ id }: { id: string }) {
  const s = useStore();
  const l = s.lookWorld!.get('layer', id);
  if (!l) return null;
  return <div className="lk-fields">
    <Row label="Strength (%)"><Percent value={fieldLayerStyleOf(l.style).opacity} min={0.1} onCommit={(v) => editAll((wd) => cmd.setFieldLayerStyle(wd, id, { opacity: v }))} testId="field-opacity" /></Row>
    <p className="muted small-text">Each of its conditions has its own look: choose one.</p>
  </div>;
}

/**
 * (D534, looks-59) A layer of areas, lines or points: one look for all its things (each keeping its own changes): their
 * colour, line and fill, laid under each one's own.
 */
export function FeatureLayerPart({ id, part }: { id: string; part: string }) {
  const s = useStore();
  const l = s.lookWorld!.get('layer', id);
  if (!l) return null;
  const st = parseJSON<Record<string, unknown>>(l.style, {}), kind = l.kind;
  const set = (patch: Record<string, unknown>) => editLook((wd) => cmd.updateLayer(wd, id, { style: JSON.stringify(Object.fromEntries(Object.entries({ ...parseJSON<Record<string, unknown>>(wd.get('layer', id)?.style ?? '{}', {}), ...patch }).filter(([, v]) => v !== undefined && v !== null))) }));
  return (
    <div className="lk-fields" data-testid="feature-layer-look">
      <Row label="Colour"><input type="color" value={typeof st.color === 'string' ? st.color : '#d62828'} onChange={(ev) => set({ color: ev.target.value })} data-testid="feature-layer-color" />
        {typeof st.color === 'string' ? <button type="button" className="small link" onClick={(ev) => { ev.preventDefault(); set({ color: undefined }); }}>Each its own</button> : <span className="muted">each its own</span>}</Row>
      {part === 'line' && <Row label="Width"><Num value={typeof st.width === 'number' ? st.width : 3} min={0.5} max={20} step={0.5} def={3} onCommit={(v) => set({ width: v })} testId="feature-layer-width" /></Row>}
      {part === 'line' && <Row label="Line"><select value={typeof st.dash === 'string' ? st.dash : 'solid'} onChange={(ev) => set({ dash: ev.target.value })} data-testid="feature-layer-dash"><option value="solid">Solid</option><option value="dashed">Dashed</option><option value="dotted">Dotted</option></select></Row>}
      {part === 'fill' && kind === 'area' && <Row label="Strength (%)" title="0: the outline only"><Percent value={typeof st.fillOpacity === 'number' ? st.fillOpacity : 0.25} def={0.25} onCommit={(v) => set({ fillOpacity: v })} testId="feature-layer-fill" /></Row>}
      <p className="muted small-text">For all its {kind === 'area' ? 'areas' : kind === 'line' ? 'lines' : 'points'}; one given a look of its own keeps it.</p>
    </div>
  );
}

// ---- An event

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

export function EventPart({ id }: { id: string }) {
  const s = useStore();
  const e = s.world!.get('event', id);
  if (!e) return null;
  const own = eventTransitionLook(e.presentation);
  const base = shotTransitions({ transitions: undefined } as unknown as ShotSettings);
  const note = own ? TRANSITION_LOOKS.find((l) => l.id === own)?.note : 'As each shot animates changes (its Transitions).';
  return (
    <div className="lk-fields">
      {s.mode === 'present' && s.looksScope === 'shot' && <p className="muted small-text">Same in all shots; for one shot, use its Transitions.</p>}
      {/* (D536, looks-126) Plain words; (D533, looks-7) a moving preview and a note of the look. */}
      <Row label="Its changes" title="How its changes look when they animate, here and in every shot: like the rest of the shot, or a look of their own (a blitz in a film otherwise clean)">
        <select value={own ?? ''} onChange={(ev) => editAll((wd) => cmd.setEventLook(wd, id, ev.target.value || null))} data-testid="event-look">
          <option value="">Like the rest of the shot</option>
          {TRANSITION_LOOKS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </Row>
      <TransitionPreview tr={own ? withTransitionLook(base, own) : base} />
      <p className="muted small-text" data-testid="event-look-note">{note}</p>
      <div className="lk-foot"><button className="small" onClick={() => playEvent(id)} title="Its changes played on the map, then back to the date viewed" data-testid="event-play"><Icon name="play" size={12} /> Play it on the map</button></div>
    </div>
  );
}

// ---- A body of a system of one's own

/** (space-104, D583) A star, planet or moon of a system of one's own: its colour and size on the map. */
export function BodyPart({ id }: { id: number }) {
  const s = useStore();
  const sys = ownSystemOn(s.world?.get('map_space', s.spaceId)), body = sys?.bodies.find((b) => b.id === id);
  if (!sys || !body) return null;
  const change = (patch: { color?: string; radiusKm?: number }) => editAll((w) => changeOwnBody(w, s.spaceId, id, patch));
  if (body.kind === 'star') return <p className="muted small-text" data-testid="looks-own-body-star"><span className="swatch" style={{ background: body.color }} /> A star's colour and size follow its kind (Change… in Map Studio).</p>;
  return <div className="lk-fields">
    <Row label="Colour"><input type="color" value={body.color} onChange={(e) => change({ color: e.target.value })} data-testid="looks-own-body-colour" /></Row>
    <Row label="Radius (km)" title="The map draws it larger or smaller by it"><Num value={Math.round(body.radiusKm)} min={1} max={200000} step={100} onCommit={(v) => change({ radiusKm: v })} testId="looks-own-body-radius" /></Row>
  </div>;
}

// ---- Drawings

/** The drawings of a country or a layer, the uppermost first, each with an eye; one chosen: its settings, and the way back. */
export function DrawingsPart({ owner }: { owner: string }) {
  const s = useStore();
  const w = s.lookWorld!, now = drawingNow(s);
  if (now && now.owner === owner) return <DrawingLooks owner={owner} drawing={now.drawing} />;
  const list = cmd.drawingsOfOwner(w, owner).slice().reverse();
  // (looks-81) A new drawing begins with the design tool used last.
  const lastTool = s.tool === 'shape' || s.tool === 'draw-pen' || s.tool === 'draw-brush' || s.tool === 'draw-text' ? s.tool : (s.lastDesignTool ?? 'shape');
  const add = () => { const id = editLook((wd) => cmd.addDrawing(wd, owner, { stroke: s.drawNew.stroke, fill: s.drawNew.fill })); if (id !== undefined) s.set({ drawingId: id as string, tool: lastTool }); };
  return (
    <div className="lk-fields">
      {list.length ? <ul className="parts-list">
        {list.map((d) => (
          <li key={d.id} className="part-li">
            <button className={`icon-only part-eye ${d.on ? 'on' : ''}`} onClick={() => editLook((wd) => cmd.updateDrawing(wd, owner, d.id, { on: !d.on }))} title={d.on ? `Hide ${d.name}` : `Show ${d.name}`} aria-pressed={d.on} data-testid={`part-eye-drawing:${d.id}`}><Icon name={d.on ? 'eye' : 'eye-off'} size={14} /></button>
            <button className="part-row" onClick={() => s.set({ drawingId: d.id })} data-testid={`part-drawing:${d.id}`}><span className="part-name">{(d.fill ?? d.stroke?.color) && <span className="swatch part-chip" style={{ background: d.fill ?? d.stroke?.color }} />}{d.name}</span></button>
          </li>
        ))}
      </ul> : <p className="muted small-text">{w.get('layer', owner) ? 'Nothing drawn on this layer by hand yet: lines, shapes and words over the whole map.' : 'Nothing drawn on it by hand yet: lines, shapes and words, cut by its borders.'}</p>}
      <div className="lk-foot"><button className="small" onClick={add} title="A new drawing, drawn on the map with the design tool used last" data-testid="parts-add-drawing">+ Drawing</button></div>
    </div>
  );
}
