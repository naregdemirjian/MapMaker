// Areas, lines and points on feature layers (D71): the tool's options above the map, the question
// asked once something is drawn, the panel of a chosen feature, the list of features, and the dialog
// that makes a layer of any kind.
import { intoGroup } from '../list-drag.ts';
import { useMany } from './Many.tsx';
import { deletedNote, openMenu, featureMenu } from './ContextMenu.tsx';
import { ThingMaps } from './Links.tsx';
import { PropGroup } from '../shell/Group.tsx';
import { NamedIn, OwnText } from '../panels/NamedParts.tsx';
import { ItsDiary } from '../panels/Diary.tsx';
import { settled } from '../keep-typed.ts';
import { RangeReset } from '../shell/Reset.tsx';
import { SmartBrushControls } from './SmartBrush.tsx';
import { useEffect, useRef, useState } from 'react';
import { keptAnswer, lastAnswer, rememberAnswer, stopKeeping } from '../answers.ts';
import { nameMatches } from '../name-match.ts';
import { showOnMap } from '../go-there.ts';
import { DesignButton } from '../panels/Looks.tsx';
import { MissileLooks } from './MissileLooks.tsx';
import { ConditionPanel } from './Conditions.tsx';
import { USUAL_MISSILE } from '../../domain/missile-looks.ts';
import { StatusButton, StatusMark } from '../status.tsx';
import { statusOf } from '../../domain/status.ts';
import { useStore, store, type PendingEdit } from '../store.ts';
import { holds, seenWorld, staged } from '../look-itself.ts';
import { NotHeld, Yours } from '../panels/look/Yours.tsx';
import { toolIfHere } from '../tools.ts';
import { Row, Check, Num, Percent } from './LookFields.tsx';
import { editLook } from '../look-edit.ts';
import * as cmd from '../../domain/commands.ts';
import { type Instant, compare, fromStore, NEG_INF } from '../../core-time/index.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { eventsHere } from '../events-here.ts';
import { featureStyle, featureColor, isFeatureKind, DEFAULT_FEATURE_STYLE, type FeatureKind, type FeatureStyle } from '../../render-engine/feature-style.ts';
import { parseJSON, type FeatureAnimStyle } from '../../temporal-engine/engine.ts';
import { DateField, fmt } from '../inputs.tsx';
import { FieldTypeChoice } from './Fields.tsx';
import { FIELD_TYPES, type FieldType } from '../../domain/fields.ts';
import { PicturesSection } from './Pictures.tsx';
import { Keyed } from './Keyed.tsx';
import { useEscapeCloses, useAnswerKeys } from '../keys.ts';
import { Icon } from './Icon.tsx';
import { asRow } from '../rows.ts';

const KIND_NAME: Record<FeatureKind, { one: string; many: string; example: string }> = {
  area: { one: 'area', many: 'Areas', example: 'claims, influence zones, occupied zones' },
  line: { one: 'line', many: 'Lines', example: 'front lines, roads, rivers, routes, arrows' },
  point: { one: 'point', many: 'Points', example: 'battles, bases, sites, landmarks' },
};

/** The feature layers of the map being viewed, in their order. */
export function featureLayers(s: ReturnType<typeof useStore>) {
  return (s.world?.all('layer') ?? []).filter((l) => l.space_id === s.spaceId && isFeatureKind(l.kind)).sort((a, b) => a.sort_order - b.sort_order);
}

/** How a drawing goes into history when it is not asked about: into the event being recorded, or from the date viewed. */
function recordedMode(): cmd.EditMode | null {
  const s = store;
  const rec = s.recordEventId ? s.world?.get('event', s.recordEventId) : null;
  if (!rec) return null;
  const start = fromStore(rec.start_day, rec.start_ms);
  return { kind: 'new', eventId: rec.id, at: compare(s.time, start) > 0 ? s.time : null };
}

/** (D538, history-39) The kind of line the next drawing makes, chosen in the tool's row (kept for this session). */
export type LineKind = 'plain' | 'arrow' | 'front' | 'missile';
let lineKindNow: LineKind = 'plain';
export const lineKindStyle = (k: LineKind = lineKindNow): FeatureStyle | undefined =>
  k === 'arrow' ? { look: 'arrow' } as FeatureStyle : k === 'front' ? { teeth: 'left' } as FeatureStyle : k === 'missile' ? { look: 'missile', missile: USUAL_MISSILE } as FeatureStyle : undefined;
/** (D537, history-37) The kind of layer made last from this tool: the New layer box opens on it (else on Lines). */
let lastFeatureKind: FeatureKind = 'line';

/** The features tool's options: which layer, how to draw, and what the next drawing is for. */
export function FeatureToolOptions() {
  const s = useStore();
  const [lineKind, setLineKind] = useState<LineKind>(lineKindNow);
  const newLayer = () => s.set({ dialog: 'new-layer', newLayerKind: lastFeatureKind });
  const layers = featureLayers(s);
  const layer = layers.find((l) => l.id === s.featureLayerId) ?? null;
  useEffect(() => { if (!layer && layers.length) s.set({ featureLayerId: layers[0].id }); }, [layer, layers.length]);
  const kind = layer && isFeatureKind(layer.kind) ? layer.kind : null;
  const reshaping = s.reshapeId ? s.world?.get('feature', s.reshapeId) : null;
  return (
    <div className="toolbar sub" data-testid="feature-options">
      {/* (D537, history-36) With no layer yet, a plain button to make one, not a chooser of nothing. */}
      {!layers.length ? <button className="small primary" onClick={newLayer} data-testid="feature-new-layer">+ New layer</button> : <label className="inline">Layer
        <select value={layer?.id ?? ''} onChange={(e) => { if (e.target.value === '+') newLayer(); else s.set({ featureLayerId: e.target.value, reshapeId: null }); }} data-testid="feature-layer">
          {layers.map((l) => <option key={l.id} value={l.id}>{l.name} ({KIND_NAME[l.kind as FeatureKind].many.toLowerCase()})</option>)}
          <option value="+">New layer…</option>
        </select>
      </label>}
      {kind === 'line' && !reshaping && (
        <label className="inline" title="What the next line drawn is: changed afterwards in its Looks">Kind
          <select value={lineKind} onChange={(e) => { lineKindNow = e.target.value as LineKind; setLineKind(lineKindNow); }} data-testid="feature-line-kind">
            <option value="plain">A plain line</option>
            <option value="arrow">A campaign arrow</option>
            <option value="front">A front line</option>
            <option value="missile">A missile</option>
          </select>
        </label>
      )}
      {kind && kind !== 'point' && (
        <label className="inline">Draw
          <select value={s.featureDraw} onChange={(e) => s.set({ featureDraw: e.target.value as 'freehand' | 'clicks' })} data-testid="feature-draw">
            <option value="freehand">Freehand (drag)</option>
            <option value="clicks">Click by click</option>
          </select>
        </label>
      )}
      {/* (D539, history-72) Right after the other options, not alone at the far end. */}
      {kind && kind !== 'point' && s.featureDraw === 'freehand' && <SmartBrushControls />}
      {reshaping
        ? <span className="muted" data-testid="reshaping">Drawing a new shape for “{reshaping.name}”. <button className="small" onClick={() => s.set({ reshapeId: null })}>Cancel</button></span>
        : <span className="muted">{!kind ? 'Make a layer of areas, lines or points first.'
          : kind === 'point' ? 'Click to place a point.'
          : s.featureDraw === 'clicks' ? `Click the ${kind === 'area' ? 'corners' : 'points'}; double-click or Enter to finish; Esc to cancel.`
          : kind === 'area' ? 'Draw around an area.' : 'Draw the line.'}</span>}
    </div>
  );
}

/** A drawing is finished: what it is (new, or a new shape for the feature being reshaped), and when. */
export function finishFeatureDrawing(layerId: string, parts: Array<Array<[number, number]>>): void {
  const s = store;
  const layer = s.world?.get('layer', layerId);
  if (!layer || !isFeatureKind(layer.kind)) { s.toast('Choose a layer of areas, lines or points first.', 'refusal'); return; }
  const reshape = s.reshapeId && s.world?.get('feature', s.reshapeId)?.layer_id === layerId ? s.reshapeId : null;
  // While an event is being recorded, everything drawn goes into it without asking (as for territory).
  const rec = recordedMode();
  if (rec) {
    if (reshape) s.execute((w, e) => cmd.reshapeFeature(w, e, { feature: reshape, parts, mode: rec }));
    else {
      const id = s.execute((w) => cmd.createFeature(w, { layerId, name: nextName(layer.name, layer.kind as FeatureKind), parts, mode: rec, style: layer.kind === 'line' ? lineKindStyle() : undefined }));
      if (id) s.set({ selection: { kind: 'feature', id } });
    }
    s.set({ reshapeId: null });
    return;
  }
  s.set({ pending: { kind: 'feature', layerId, parts, reshape } });
}

/** "Front 3": the layer's name (singular-ish) and a number not used yet on that layer. */
function nextName(layerName: string, kind: FeatureKind): string {
  const w = store.world!;
  const base = KIND_NAME[kind].one[0].toUpperCase() + KIND_NAME[kind].one.slice(1);
  const n = w.all('feature').filter((f) => w.get('layer', f.layer_id)?.name === layerName).length + 1;
  return `${base} ${n}`;
}

/** The question after drawing a feature: its name and what it belongs to, and how it goes into history. */
export function FeaturePrompt({ p }: { p: Extract<PendingEdit, { kind: 'feature' }> }) {
  const s = useStore();
  const w = s.world!, e = s.engine!;
  const layer = w.get('layer', p.layerId);
  const kind = (layer && isFeatureKind(layer.kind) ? layer.kind : 'area') as FeatureKind;
  const feature = p.reshape ? w.get('feature', p.reshape) : null;
  const [name, setName] = useState(() => (layer ? nextName(layer.name, kind) : ''));
  const [owner, setOwner] = useState('');
  // New features exist from the date viewed by default; a new shape, likewise, from that date.
  // (D537, history-6) The answer given last is ticked again; one kept for this date answers without asking.
  const q = feature ? 'reshape' : 'feature', kept = keptAnswer(q), last = lastAnswer(q);
  const [choice, setChoice] = useState<'change' | 'always' | 'correct' | 'event'>(() => ((kept ?? last)?.choice as 'change' | 'always' | 'correct' | 'event' | undefined) ?? 'change');
  const [keep, setKeep] = useState(!!kept);
  const [target, setTarget] = useState<string>(() => (kept?.target && (kept.target === 'new-event' || w.get('event', kept.target)) ? kept.target : s.lastPaintEvent && w.get('event', s.lastPaintEvent) ? s.lastPaintEvent : 'new-event'));
  const [evName, setEvName] = useState(feature ? `${feature.name} changes` : '');
  const [end, setEnd] = useState<Instant | null>(null);
  // How it appears over its event's length (D79): a line draws itself, an area grows, a point fades in.
  const [anim, setAnim] = useState<FeatureAnimStyle | ''>(kind === 'line' ? 'draw' : kind === 'area' ? 'grow' : 'fade');
  const events = eventsHere();
  const owners = w.all('entity').filter((x) => x.type_id === 'polity' || x.type_id === 'faction').sort((a, b) => a.name.localeCompare(b.name));
  // The shape in force at the date viewed (for "correct"), and when it began.
  const steps = feature ? e.featureHistory(feature.id) : [];
  let inForce: (typeof steps)[number] | null = null;
  for (const st of steps) if (compare(st.t, s.time) <= 0) inForce = st;
  const close = () => { s.set({ pending: null }); };
  // (D496) × and Escape put the drawing aside (a note brings it back); a click beside does nothing; Cancel drops it.
  const aside = () => s.putAside();
  const confirm = () => {
    rememberAnswer(q, { choice, target: choice === 'event' ? target : undefined }, keep);
    let mode: cmd.EditMode;
    if (choice === 'always') mode = { kind: 'correct', t: NEG_INF };
    else if (choice === 'correct') mode = { kind: 'correct', t: s.time };
    else if (choice === 'change') mode = { kind: 'change', t: s.time };
    else if (target === 'new-event') {
      if (end && compare(end, s.time) < 0) { s.toast('The event cannot end before it starts.', 'refusal'); return; }
      const evId = s.execute((wd) => cmd.createEvent(wd, { name: evName.trim() || (feature ? `${feature.name} changes` : `${name} appears`), start: s.time, end }));
      if (!evId) return;
      mode = { kind: 'new', eventId: evId };
      s.set({ lastPaintEvent: evId });
      rememberAnswer(q, { choice, target: evId }, keep);
    } else {
      const ev = w.get('event', target);
      if (!ev) { s.toast('That event no longer exists: choose another.', 'refusal'); return; }
      const start = fromStore(ev.start_day, ev.start_ms);
      mode = { kind: 'new', eventId: target, at: compare(s.time, start) > 0 ? s.time : null };
      s.set({ lastPaintEvent: target });
    }
    // (D496) Refused: the question and the drawing stay, the reason in a message.
    if (feature) {
      if (!s.did((wd, en) => cmd.reshapeFeature(wd, en, { feature: feature.id, parts: p.parts, mode, anim: mode.kind === 'new' && anim ? anim : null }))) return;
      s.set({ selection: { kind: 'feature', id: feature.id }, reshapeId: null });
    } else {
      const id = s.execute((wd) => cmd.createFeature(wd, { layerId: p.layerId, name, entity: owner || undefined, parts: p.parts, mode, anim: mode.kind === 'new' && anim ? anim : null, style: kind === 'line' ? lineKindStyle() : undefined }));
      if (!id) return;
      s.set({ selection: { kind: 'feature', id } });
    }
    close();
  };
  // Enter or Space applies, Escape puts the drawing aside (the app's shared keys, D497).
  useAnswerKeys(confirm, aside);
  const what = KIND_NAME[kind].one;
  const auto = useRef(!!kept && (!!feature || !!name));
  useEffect(() => { if (auto.current) { auto.current = false; confirm(); } }, []);
  if (auto.current) return null;
  return (
    // (D537, history-4) At the side of the map, the map left bright, as Advance's question is.
    <div className="modal-back side">
      <div className="modal" role="dialog" aria-label="feature" data-testid="feature-prompt">
        <div className="modal-head"><h2>{feature ? `A new shape for “${feature.name}”` : `A new ${what} on “${layer?.name ?? ''}”`}</h2><button className="close icon-only" onClick={aside} aria-label="Close"><Icon name="close" /></button></div>
        {!feature && <>
          <label>Name<input autoFocus value={name} onChange={(ev) => setName(ev.target.value)} data-testid="feature-name" /></label>
          <label>Belongs to (optional; its colour follows)
            <select value={owner} onChange={(ev) => setOwner(ev.target.value)} data-testid="feature-owner">
              <option value="">Nobody in particular</option>
              {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
        </>}
        <div className={`choice ${choice === 'change' ? 'on' : ''}`} onClick={() => setChoice('change')} data-testid="feature-choice-change">
          {/* (D537, history-7) The words every question of when shares: From … on, As if always so, In an event. */}
          <b>From {fmt(s.time)} on</b>
          <div className="muted">Without an event; {feature ? 'earlier dates keep the shape they had.' : 'not shown before this date.'}</div>
        </div>
        {feature && inForce?.parts && (
          <div className={`choice ${choice === 'correct' ? 'on' : ''}`} onClick={() => setChoice('correct')} data-testid="feature-choice-correct">
            <b>As if always so (since {inForce.t.day === -Infinity ? 'the beginning' : fmt(inForce.t)})</b>
            <div className="muted">Redraws the shape it has had since then, as if it had always been so; other periods stay as they are.</div>
          </div>
        )}
        {!feature && (
          <div className={`choice ${choice === 'always' ? 'on' : ''}`} onClick={() => setChoice('always')} data-testid="feature-choice-always">
            <b>As if always so</b>
            <div className="muted">It has always been there: shown at every date, from the beginning (until you end it).</div>
          </div>
        )}
        <div className={`choice ${choice === 'event' ? 'on' : ''}`} onClick={() => setChoice('event')} data-testid="feature-choice-event">
          <b>In an event</b>
          {!feature && <div className="muted">{`The ${what} appears with the event.`}</div>}
          {choice === 'event' && (
            <div className="choice-body" onClick={(ev) => ev.stopPropagation()}>
              <label>Event
                <select value={target} onChange={(ev) => setTarget(ev.target.value)} data-testid="feature-event">
                  <option value="new-event">A new event from {fmt(s.time)}…</option>
                  {events.map((x) => <option key={x.id} value={x.id}>{fmt(fromStore(x.start_day, x.start_ms))} · {x.name}</option>)}
                </select>
              </label>
              {target === 'new-event' && <>
                <label>Event name<input value={evName} placeholder={feature ? `${feature.name} changes` : `${name} appears`} onChange={(ev) => setEvName(ev.target.value)} data-testid="feature-event-name" /></label>
                <label>Ends (optional)<DateField value={end} allowEmpty suggest={s.time} onChange={setEnd} testId="feature-event-end" /></label>
              </>}
              {(target === 'new-event' ? !!end : w.get('event', target)?.end_day !== null) && (
                <label>Appears
                  <AnimSelect kind={kind} value={anim} onChange={setAnim} testId="feature-anim" />
                </label>
              )}
            </div>
          )}
        </div>
        <label className="check keep-answer" title="The next drawings on this layer at this date go in the same way, without this question"><input type="checkbox" checked={keep} onChange={(ev) => { setKeep(ev.target.checked); if (!ev.target.checked) stopKeeping(q); }} data-testid="feature-keep-answer" /> Use this answer until I change the date</label>
        <div className="muted small-note">Recording into an event (in the Time bar) puts what you draw into it without this question.</div>
        <div className="modal-actions"><button onClick={close}>Cancel</button><button className="primary" onClick={confirm} data-testid="confirm-feature">Apply <span className="key">Enter</span></button></div>
      </div>
    </div>
  );
}

/** How a shape appears over its event (D79). */
function AnimSelect({ kind, value, onChange, testId }: { kind: FeatureKind; value: FeatureAnimStyle | ''; onChange: (v: FeatureAnimStyle | '') => void; testId?: string }) {
  return (
    <select value={value} onChange={(ev) => onChange(ev.target.value as FeatureAnimStyle | '')} data-testid={testId}>
      <option value="">At once</option>
      {kind !== 'point' && <option value="draw">{kind === 'line' ? 'Draws itself' : 'Its outline draws itself'}</option>}
      <option value="grow">{kind === 'point' ? 'Grows' : 'Grows from its middle'}</option>
      <option value="fade">Fades in</option>
    </select>
  );
}

/** The panel of a chosen area, line or point: name, what it belongs to, look, shapes over time, notes. */
/**
 * The look of an area, a line or a point (D236: in the Looks panel): its colour, fill and pattern, how a line is drawn,
 * its width and dashes, marks flowing along it, teeth and arrowheads, a point's symbol and size, its name on the map.
 */
export function FeatureLookSection({ id, part }: { id: string; part?: string }) {
  const s = useStore(), many = useMany();
  const w = seenWorld(s)!;
  const f = w.get('feature', id);
  if (!f) return null;
  const layer = w.get('layer', f.layer_id);
  if (!layer || !isFeatureKind(layer.kind)) return null;
  const kind = layer.kind, mixed = (many?.kinds.size ?? 1) > 1;
  const own = parseJSON<FeatureStyle>(f.style, {});
  const st = featureStyle(kind, layer.style, f.style);
  const ownerColor = f.entity_id ? w.get('entity', f.entity_id)?.color ?? null : null;
  const color = featureColor(kind, layer.style, f.style, ownerColor);
  const look = (patch: FeatureStyle) => editLook((wd) => cmd.updateFeature(wd, id, { style: patch }));
  const arrowLook = kind === 'line' && st.look === 'arrow';
  const owners = w.all('entity').filter((x) => x.type_id === 'polity' || x.type_id === 'faction').sort((a, b) => a.name.localeCompare(b.name));
  // (D7001) `part`: only the settings of that part of it (none given: all of them).
  const has = (p: string) => (!part || part === p) && (part === undefined || p === 'ends' || holds(s, p));
  const pick = (value: string, put: (v: string) => void, testId: string, options: Array<[string, string]>) => <select value={value} onChange={(ev) => put(ev.target.value)} data-testid={testId}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>;
  return (
    <div className="lk-fields">
      {!holds(s, 'colour') && part !== 'ends' ? !staged(s)?.page && <NotHeld words="Colour" /> : !has('ends') || !part ? <Row label="Colour" set={['style', 'color']}>
        <Keyed path={['style', 'color']} value={own.color ?? color} label="Colour" testId="feature-color"><input type="color" value={own.color ?? color} onChange={(ev) => look({ color: ev.target.value })} data-testid="feature-color" /></Keyed>
        {own.color && !staged(s) && <button type="button" className="small link" onClick={(ev) => { ev.preventDefault(); look({ color: undefined } as FeatureStyle); }} title={ownerColor ? "Back to its country's colour" : "Use the layer's colour"}>{ownerColor ? "Country's colour" : "Layer's colour"}</button>}
      </Row> : null}
      <Yours />
      {part && ['line', 'fill', 'symbol'].includes(part) && !holds(s, part) && <NotHeld words="The rest" />}
      {kind === 'line' && has('line') && !mixed && (
        <Row label="Drawn as" title="Campaign arrow: broad, grows as the line draws itself. Missile: seen only while its line draws itself." set={['style', 'look']}>
          {pick(st.look ?? 'line', (x) => { const v = x as FeatureStyle['look']; look(v === 'missile' ? { look: v, missile: USUAL_MISSILE } as FeatureStyle : v === 'arrow' && (st.width ?? 3) < 8 ? { look: v, width: 18 } : v === 'line' && (st.width ?? 3) > 20 ? { look: v, width: 3 } : { look: v }); }, 'feature-look', [['line', 'A line'], ['arrow', 'A campaign arrow'], ['missile', 'A missile (seen only in flight)']])}
        </Row>
      )}
      {/* (D13009) A missile's ready-made looks, as a disaster's. */}
      {kind === 'line' && has('line') && !mixed && st.look === 'missile' && <MissileLooks id={id} />}
      {kind !== 'point' && has('line') && <>
        <Row label={arrowLook ? 'Arrow width' : 'Width'} set={['style', 'width']}><Keyed path={['style', 'width']} value={st.width ?? 2} label={arrowLook ? 'Arrow width' : 'Line width'} testId="feature-width"><Num min={0} max={arrowLook ? 200 : 20} step={arrowLook ? 1 : 0.5} value={st.width ?? 2} def={arrowLook ? 18 : 2} onCommit={(n) => look({ width: n })} testId="feature-width" /></Keyed></Row>
        {!arrowLook && <Row label="Dashes" set={['style', 'dash']}>{pick(st.dash ?? 'solid', (v) => look({ dash: v as FeatureStyle['dash'] }), 'feature-dash', [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']])}</Row>}
      </>}
      {kind === 'area' && has('fill') && <>
        <Row label="Strength (%)" title="0: the outline only" set={['style', 'fillOpacity']}><Keyed path={['style', 'fillOpacity']} value={st.fillOpacity ?? 0.25} label="Fill" testId="feature-fill"><Percent value={st.fillOpacity ?? 0.25} def={0.25} onCommit={(n) => look({ fillOpacity: n })} testId="feature-fill" /></Keyed></Row>
        <Row label="Pattern" set={['style', 'hatch']}>{pick(st.hatch ?? 'none', (v) => look({ hatch: v as FeatureStyle['hatch'] }), 'feature-hatch', [['none', 'None'], ['diagonal', 'Diagonal lines'], ['cross', 'Cross-hatched'], ['dots', 'Dots']])}</Row>
        {!staged(s) && <Row label="Contested with" title="Claimed by another country or faction as well: drawn in stripes of both colours" set={['style', 'contested']}>{pick(st.contested ?? '', (v) => look({ contested: v }), 'feature-contested', [['', 'Nobody'], ...owners.filter((o) => o.id !== f.entity_id).map((o): [string, string] => [o.id, o.name])])}</Row>}
      </>}
      {kind === 'line' && has('ends') && <>
        {!arrowLook && <Row label="Arrowhead" set={['style', 'arrow']}>{pick(st.arrow ?? 'none', (v) => look({ arrow: v as FeatureStyle['arrow'] }), 'feature-arrow', [['none', 'None'], ['end', 'At the end'], ['both', 'At both ends']])}</Row>}
        {!arrowLook && <Row label="Teeth" title="Teeth along the line, as on a front line, pointing the way it faces" set={['style', 'teeth']}>{pick(st.teeth ?? 'none', (v) => look({ teeth: v as FeatureStyle['teeth'] }), 'feature-teeth', [['none', 'None'], ['left', 'On the left'], ['right', 'On the right']])}</Row>}
        <Row label="Moving marks" title="Marks moving the way the line was drawn, when a shot plays (still while editing)" set={['style', 'flow']}>{pick(st.flow ?? 'none', (v) => look({ flow: v as FeatureStyle['flow'] }), 'feature-flow', [['none', 'None (a still line)'], ['dashes', 'Dashes'], ['chevrons', 'Chevrons'], ['dots', 'Dots']])}</Row>
        {st.flow && st.flow !== 'none' && <Row label="Their speed" title="Pixels a second in a 1920-wide frame" set={['style', 'flowSpeed']}><Num min={5} max={400} step={5} value={st.flowSpeed ?? 40} def={40} onCommit={(n) => look({ flowSpeed: n })} testId="feature-flow-speed" /></Row>}
      </>}
      {kind === 'point' && has('symbol') && <>
        <Row label="Symbol" set={['style', 'symbol']}>{pick(st.symbol ?? 'circle', (v) => look({ symbol: v as FeatureStyle['symbol'] }), 'feature-symbol', [['circle', 'Circle'], ['square', 'Square'], ['triangle', 'Triangle'], ['diamond', 'Diamond'], ['star', 'Star'], ['cross', 'Cross'], ['battle', 'Crossed swords (battle)']])}</Row>
        <Row label="Size" set={['style', 'size']}><Num min={2} max={60} step={1} value={st.size ?? 9} def={9} onCommit={(n) => look({ size: n })} testId="feature-size" /></Row>
      </>}
    </div>
  );
}

export function FeaturePanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!, e = s.engine!;
  const f = w.get('feature', id);
  const [name, setName] = useState(f?.name ?? '');
  const [notes, setNotes] = useState(f?.notes ?? '');
  useEffect(() => { setName(f?.name ?? ''); setNotes(f?.notes ?? ''); }, [id, f?.name, f?.notes]);
  if (!f) return null;
  const layer = w.get('layer', f.layer_id);
  // (D13009) A condition placed with the Conditions tool has a panel of its own.
  if (layer?.kind === 'field') return <ConditionPanel id={id} />;
  if (!layer || !isFeatureKind(layer.kind)) return null;
  const kind = layer.kind;
  const ownerColor = f.entity_id ? w.get('entity', f.entity_id)?.color ?? null : null;
  const color = featureColor(kind, layer.style, f.style, ownerColor);
  const steps = e.featureHistory(id);
  const animOf = (effectId: string): FeatureAnimStyle | '' => { const tr = parseJSON<{ style?: FeatureAnimStyle } | null>(w.get('effect', effectId)?.transition ?? '', null); return tr?.style ?? ''; };
  const now = e.featuresAt(f.layer_id, s.time).some((x) => x.feature === id);
  const owners = w.all('entity').filter((x) => x.type_id === 'polity' || x.type_id === 'faction').sort((a, b) => a.name.localeCompare(b.name));
  const sameKind = w.all('layer').filter((l) => l.space_id === layer.space_id && l.kind === layer.kind);
  return (
    <div className="panel" data-testid="feature-panel">
      <h3><span className="swatch big" style={{ background: color }} /> <span className="name-in-place">{f.name}</span></h3>
      <div className="page-kind"><span className="muted">{KIND_NAME[kind].one[0].toUpperCase() + KIND_NAME[kind].one.slice(1)} on “{layer.name}” · {now ? `shown on ${fmt(s.time)}` : `not there on ${fmt(s.time)}`}</span><StatusButton kind="feature" id={id} /><DesignButton /></div>
      {/* (D13009) A missile's ready-made looks, as a disaster's. */}
      {kind === 'line' && <MissileLooks id={id} />}
      {/* (D550, properties-81) In groups that fold, as every other panel. */}
      <PropGroup id="feature:it" title={KIND_NAME[kind].one[0].toUpperCase() + KIND_NAME[kind].one.slice(1)}>
      <label>Name<input value={name} onChange={(ev) => setName(ev.target.value)} onBlur={() => settled(name) && name.trim() && name !== f.name && s.execute((wd) => cmd.updateFeature(wd, id, { name }))} onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); else if (ev.key === 'Escape') { setName(f.name); } }} data-testid="feature-panel-name" data-keep="" /></label>
      <label>Belongs to
        <select value={f.entity_id} onChange={(ev) => s.execute((wd) => cmd.updateFeature(wd, id, { entity_id: ev.target.value }))} data-testid="feature-panel-owner">
          <option value="">Nobody in particular</option>
          {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      {sameKind.length > 1 && (
        <label>Layer
          <select value={f.layer_id} onChange={(ev) => s.execute((wd) => cmd.updateFeature(wd, id, { layer_id: ev.target.value }))}>
            {sameKind.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
      )}
      </PropGroup>
      <PropGroup id="feature:shapes" title="Shapes over time">
      {steps.map((x) => {
        const ev = w.get('event', x.eventId);
        const inEvent = ev && !isBaseEvent(ev.id) ? ev.name : null;
        return (
          <div key={x.effectId} className="row" data-testid="feature-step">
            {/* (D550, properties-82) Said as what happens. */}
            <span className="date">{x.t.day === -Infinity ? '' : fmt(x.t)}</span> {x.t.day === -Infinity ? (x.parts ? 'Its shape from the start' : 'It ends') : x.parts ? (x === steps[0] ? 'Its shape from then' : 'A new shape') : 'It ends'}{inEvent ? ` · ${inEvent}` : ''}
            <span className="row-tools">
              {x.t.day !== -Infinity && <button className="small" onClick={() => s.setTime(x.t)}>Go to</button>}
              {!inEvent && x.t.day !== -Infinity && x.parts && x === steps[0] && <button className="small" title="Shown from the beginning of time instead of from this date" onClick={() => s.execute((wd) => cmd.shapeFromBeginning(wd, x.effectId))}>From the beginning</button>}
              {steps.length > 1 && <button className="remove-x icon-only" title="Remove this step" aria-label="Remove this step" onClick={() => s.execute((wd) => cmd.deleteEffect(wd, x.effectId))}><Icon name="close" size={12} /></button>}
            </span>
            {/* In an event with a length, the shape can appear over it (D79). */}
            {inEvent && x.parts && ev!.end_day !== null && kind && (
              <label className="inline small-note">Appears
                <AnimSelect kind={kind} value={animOf(x.effectId)} onChange={(v) => s.execute((wd) => cmd.setShapeAnimation(wd, x.effectId, v || null))} testId="feature-step-anim" />
              </label>
            )}
          </div>
        );
      })}
      {!steps.length && <div className="muted">No shape (its event was deleted). Draw it again.</div>}
      <div className="buttons">
        <button onClick={() => s.set({ tool: 'feature', featureLayerId: f.layer_id, reshapeId: id })} data-testid="feature-reshape">Draw a new shape…</button>
        {now && <button onClick={() => s.execute((wd, en) => cmd.endFeature(wd, en, { feature: id, mode: { kind: 'change', t: s.time } }))} data-testid="feature-end" title="It no longer exists from the date viewed (until given a new shape)">End it on {fmt(s.time)}</button>}
      </div>
      </PropGroup>
      <PropGroup id="feature:notes" title="Notes and pictures">
      <OwnText self={id} title={f.name} value={notes} onChange={setNotes} onBlur={() => notes !== f.notes && s.execute((wd) => cmd.updateFeature(wd, id, { notes }))} placeholder="Add a note…" />
      <PicturesSection holder={{ kind: 'feature', id }} />
      </PropGroup>
      <NamedIn key={id} id={id} />
      {/* (D550, properties-80) Delete last, as on every other thing (its map's line before it). */}
      {kind === 'area' && <ThingMaps thing={{ feature: id }} />}
      <ItsDiary kind="feature" id={id} />
      {/* (D538) Deleted at once, with a note and Undo. */}
      <button className="danger" onClick={() => { if (s.did((wd) => cmd.deleteFeatures(wd, [id]))) { s.set({ selection: null }); deletedNote(`“${f.name}”`); } }} data-testid="feature-delete">Delete</button>
    </div>
  );
}

/** The features of the map being viewed, layer by layer (those not there at the date viewed are dimmed). */
/** The areas, lines and points of the list, in its order (D7005: a run of them, all of them). */
export const featuresListed = (s: ReturnType<typeof useStore>, filter: string): string[] => featureLayers(s).flatMap((l) => s.world!.all('feature').filter((f) => f.layer_id === l.id && (!filter.trim() || nameMatches(f.name, filter))).sort((a, b) => a.created_seq - b.created_seq).map((f) => f.id));

export function FeatureRows({ filter = '', only }: { filter?: string; /** (D676) These alone: what is in view. */ only?: Set<string> } = {}) {
  const s = useStore();
  const w = s.world!, e = s.engine!;
  const layers = featureLayers(s);
  // (flatcity-95) On a flat or city map this is a second, separate way to draw: the map's own roads, land and buildings are not in it.
  // (D538, history-101) The advice names the button the list really has.
  if (!layers.length) return <div className="muted pad">None yet. Press <b>+ Area…</b> to make a layer of areas, lines or points, then draw with the <b>Areas, lines and points</b> tool{s.pageNow() === 'history' ? '' : ' on the History page'}.{w.get('map_space', s.spaceId)?.kind === 'plane' ? ' On this map they are drawn apart from its own roads, land and buildings (Map Studio\'s building tools), which are not listed here.' : ''}</div>;
  // (D535, looks-146) Said once above the list: dimmed rows are not there at the date viewed.
  const someGone = !only && layers.some((l) => { const here = new Set(e.featuresAt(l.id, s.time).map((x) => x.feature)); return w.all('feature').some((f) => f.layer_id === l.id && !here.has(f.id)); });
  let shown = 0;
  const chosen = new Set(s.chosen('feature')), order = featuresListed(s, filter).filter((id) => !only || only.has(id));
  const out = (
    <>
      {someGone && <div className="muted small-hint" data-testid="features-dim-note">Dimmed: not there on {fmt(s.time)}.</div>}
      {layers.map((l) => {
        const here = new Set(e.featuresAt(l.id, s.time).map((x) => x.feature));
        // (D538, history-102) The filter by name, as the other lists have.
        const list = w.all('feature').filter((f) => f.layer_id === l.id && (!filter.trim() || nameMatches(f.name, filter)) && (!only || only.has(f.id))).sort((a, b) => a.created_seq - b.created_seq);
        shown += list.length;
        if ((filter.trim() || only) && !list.length) return null;
        return (
          <div key={l.id} className="feature-group">
            <div className="group-head muted">{l.name}</div>
            {list.map((f) => {
              const color = featureColor(l.kind as FeatureKind, l.style, f.style, f.entity_id ? w.get('entity', f.entity_id)?.color : null);
              const sel = chosen.has(f.id);
              return (
                <div {...asRow} key={f.id} className={`row ${sel ? 'sel' : ''} ${here.has(f.id) ? '' : 'dim'}`} draggable onDragStart={(ev) => intoGroup(ev, { on: 'feature', id: f.id })} onClick={(ev) => s.pick('feature', f.id, ev, order)}
                  // (D537, history-47) A double-click goes there, and to a date when it is there.
                  onDoubleClick={() => showOnMap('feature', f.id)}
                  // (D538, history-103) Its own right-click menu, as countries and events have.
                  onContextMenu={(ev) => { const ids = chosen.has(f.id) ? [...chosen] : [f.id]; if (!chosen.has(f.id)) s.pick('feature', f.id, {}, order); openMenu(ev, featureMenu(w, ids), ids.length === 1 ? f.name : `${ids.length} chosen`); }}
                  data-testid="feature-row" data-drop={`feature:${f.id}`} title={here.has(f.id) ? `${f.name} (double-click: show it on the map)` : `Not there on ${fmt(s.time)} (double-click: go to a date when it is)`}>
                  <span className="swatch" style={{ background: color }} /><span className="row-name">{f.name}</span><StatusMark at={statusOf(w, 'feature', f.id)} />
                </div>
              );
            })}
            {!list.length && <div className="muted pad">Nothing drawn on it yet.</div>}
          </div>
        );
      })}
    </>
  );
  if (filter.trim() && !shown) return <div className="muted list-none" data-testid="list-nothing">Nothing called “{filter.trim()}”.</div>;
  return out;
}

/** A new layer of any kind: territory, areas, lines, points, or conditions (fields, D102). */
export function NewLayerDialog() {
  const s = useStore();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'partition' | FeatureKind | 'field'>(s.newLayerKind ?? 'partition');
  const [fieldType, setFieldType] = useState<FieldType>('radiation');
  const round = s.world?.get('map_space', s.spaceId)?.kind === 'sphere';
  const close = () => s.set({ dialog: null, newLayerKind: null });
  const create = () => {
    if (kind === 'field') {
      const id = s.execute((wd) => cmd.createFieldLayer(wd, s.spaceId, name, fieldType));
      if (!id) return;
      s.set({ fieldLayerId: id, fieldSource: {}, tool: toolIfHere('field', s.pageNow(), s.tool) });
      close();
      return;
    }
    const n = name.trim() || (kind === 'partition' ? 'Territory' : KIND_NAME[kind].many);
    const id = s.execute((wd) => cmd.createLayer(wd, s.spaceId, n, kind));
    if (!id) return;
    if (kind === 'partition') s.set({ layerId: id });
    else { lastFeatureKind = kind; s.set({ featureLayerId: id, tool: toolIfHere('feature', s.pageNow(), s.tool), reshapeId: null }); }
    close();
  };
  const kinds: Array<{ id: 'partition' | FeatureKind | 'field'; name: string; hint: string }> = [
    { id: 'partition', name: 'Territory', hint: 'One holder per place: religion, military control, language.' },
    { id: 'area', name: 'Areas', hint: `Shapes that may overlap: ${KIND_NAME.area.example}.` },
    { id: 'line', name: 'Lines', hint: `${KIND_NAME.line.example[0].toUpperCase()}${KIND_NAME.line.example.slice(1)}.` },
    { id: 'point', name: 'Points', hint: `${KIND_NAME.point.example[0].toUpperCase()}${KIND_NAME.point.example.slice(1)}.` },
    ...(round ? [{ id: 'field' as const, name: 'Conditions', hint: 'Radiation, fire, floods, heatmaps: rising and fading by themselves.' }] : []),
  ];
  useEscapeCloses(close);
  return (
    <div className="modal-back" onPointerDown={(ev) => ev.target === ev.currentTarget && close()}>
      <div className="modal" role="dialog" aria-label="New layer" data-testid="new-layer-dialog">
        <div className="modal-head"><h2>New layer</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        {kinds.map((k) => (
          <div key={k.id} className={`choice ${kind === k.id ? 'on' : ''}`} onClick={() => setKind(k.id)} data-testid={`layer-kind-${k.id}`}>
            <b>{k.name}</b>
            <div className="muted">{k.hint}</div>
          </div>
        ))}
        {kind === 'field' && <FieldTypeChoice value={fieldType} onChange={setFieldType} />}
        <label>Name<input autoFocus value={name} placeholder={`e.g. ${kind === 'partition' ? 'Territory' : kind === 'field' ? FIELD_TYPES[fieldType].name : KIND_NAME[kind].many}`} onChange={(ev) => setName(ev.target.value)} onKeyDown={(ev) => ev.key === 'Enter' && create()} data-testid="new-layer-name" /></label>
        <div className="modal-actions"><button onClick={close}>Cancel</button><button className="primary" onClick={create} data-testid="create-layer">Create layer</button></div>
      </div>
    </div>
  );
}

export { DEFAULT_FEATURE_STYLE };
