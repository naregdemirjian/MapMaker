// The Conditions tool (Stage 9, D102): the field layer sources are placed on, and the settings of the
// next source: its strength, size, shape (a circle, or a plume carried by the wind) and life (rising,
// lasting, halving). A click on the map places one from the date viewed (in the event being recorded).
import { FoldOut } from './FoldOut.tsx';
import { useStore, store } from '../store.ts';
import { gregorian } from '../../core-time/index.ts';
import { disasterOfFeature, disasterThings } from '../../domain/disaster-things.ts';
import { useEffect } from 'react';
import * as cmd from '../../domain/commands.ts';
import { DEFAULT_SOURCES, FIELD_TYPES, fieldLayerStyleOf, fieldSourceOf, lifespan, type FieldSource, type FieldType } from '../../domain/fields.ts';
import { MOST_SCATTERED } from '../../domain/scatter.ts';
import { DISASTERS, DISASTER_PRESETS, planDisaster, defaultLook, groundBefore, disastersOn, asOffered, CHANGING_BEND, type DisasterPreset, isDisasterWind, isDisasterGround, type DisasterId, type DisasterLook } from '../../domain/disasters.ts';
import type { CommandResult } from '../../domain/commands.ts';
import { strikeLook } from '../../domain/disasters.ts';
import { appearanceChecked } from '../../domain/disaster-looks.ts';
import { looksUi, setPlaceLook } from '../disaster-looks-ui.ts';
import { PlaceLooks } from './DisasterLooks.tsx';
import { terrainSourceOf } from '../../world-model/world-settings.ts';
import { fieldsDrawable } from '../../render-engine/fields-gl.ts';
import { fmt } from '../inputs.tsx';

/** The field layers of the map viewed, in their order. */
export function fieldLayers(s: ReturnType<typeof useStore>) {
  return (s.world?.all('layer') ?? []).filter((l) => l.space_id === s.spaceId && l.kind === 'field').sort((a, b) => a.sort_order - b.sort_order);
}

/** How long, in words: days, months or years. */
export function lengthText(days: number): string {
  if (!Number.isFinite(days)) return 'for ever';
  if (days < 1) return `${Math.max(1, Math.round(days * 24))} hours`;
  if (days < 60) return `${Math.round(days)} days`;
  if (days < 730) return `${Math.round(days / 30.44)} months`;
  return `${Math.round(days / 365.25)} years`;
}

export function FieldToolOptions() {
  const s = useStore();
  const w = s.world!;
  const layers = fieldLayers(s);
  const layer = layers.find((l) => l.id === s.fieldLayerId) ?? null;
  const style = layer ? fieldLayerStyleOf(layer.style) : null;
  const type: FieldType = style?.type ?? 'custom';
  const src = fieldSourceOf({ ...DEFAULT_SOURCES[type], ...s.fieldSource }, type);
  const set = (patch: Partial<FieldSource>) => s.set({ fieldSource: { ...s.fieldSource, ...patch } });
  const spreading = src.shape === 'spread', flood = spreading && src.spread === 'flood';
  const rec = s.recordEventId ? w.get('event', s.recordEventId) : null;
  const num = (label: string, key: keyof FieldSource, unit: string, title: string, min = 0, step = 1) => (
    <label className="inline" title={title}>{label}
      <input type="number" min={min} step={step} value={src[key] as number} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= min) set({ [key]: v } as Partial<FieldSource>); }} data-testid={`field-${key}`} /> {unit}
    </label>
  );
  return (
    <div className="toolbar sub field-options" data-testid="field-options">
      {!fieldsDrawable() && <span className="muted">This computer can't draw conditions (no WebGL2).</span>}
      <label className="inline">Layer
        <select value={layer?.id ?? ''} onChange={(e) => { if (e.target.value === '+') s.set({ dialog: 'new-layer', newLayerKind: 'field' }); else s.set({ fieldLayerId: e.target.value, fieldSource: {} }); }} data-testid="field-layer">
          {!layer && <option value="">Choose…</option>}
          {layers.map((l) => <option key={l.id} value={l.id}>{l.name} ({FIELD_TYPES[fieldLayerStyleOf(l.style).type].name.toLowerCase()})</option>)}
          <option value="+">New conditions layer…</option>
        </select>
      </label>
      {layer && style && type === 'heat' && (() => {
        const points = w.all('layer').filter((l) => l.space_id === s.spaceId && l.kind === 'point').sort((a, b) => a.sort_order - b.sort_order);
        return <>
          <label className="inline" title="Heat from a points layer at the date viewed; sources you place add to it.">From
            <select value={style.from ?? ''} onChange={(e) => s.execute((wd) => cmd.setFieldLayerStyle(wd, layer.id, { from: e.target.value || null }))} data-testid="field-from">
              <option value="">sources placed by hand</option>
              {points.map((l) => <option key={l.id} value={l.id}>the points of "{l.name}"</option>)}
            </select>
          </label>
          {style.from && <>
            <label className="inline" title="How far each point spreads">Each over
              <input type="number" min={1} step={10} value={style.kernelKm} onChange={(e) => { const v = Number(e.target.value); if (v >= 1) s.execute((wd) => cmd.setFieldLayerStyle(wd, layer.id, { kernelKm: v })); }} data-testid="field-kernel" /> km
            </label>
            <label className="inline" title="Where this many points overlap the colours are full">Full colour at
              <input type="number" min={0.1} step={1} value={style.full ?? FIELD_TYPES.heat.full} onChange={(e) => { const v = Number(e.target.value); if (v > 0) s.execute((wd) => cmd.setFieldLayerStyle(wd, layer.id, { full: v })); }} data-testid="field-full" /> points
            </label>
          </>}
        </>;
      })()}
      {layer && style && <>
        {/* (D578, history-70) The layer's opacity is in its Looks now, beside its other looks. */}
        <label className="inline" title="Circle: round its place. Plume: downwind. Spreading: follows the ground (needs terrain).">Shape
          <select value={src.shape} onChange={(e) => set({ shape: e.target.value as FieldSource['shape'] })} data-testid="field-shape">
            <option value="circle">Circle</option>
            <option value="plume">Plume (carried by the wind)</option>
            <option value="spread">Spreading over the terrain</option>
          </select>
        </label>
        {spreading && (
          <label className="inline" title="Fire: faster uphill and downwind, never over water. Lava: flows downhill. Flood: fills low ground.">As
            <select value={src.spread} onChange={(e) => set({ spread: e.target.value as FieldSource['spread'] })} data-testid="field-spread">
              <option value="fire">a fire</option>
              <option value="lava">lava</option>
              <option value="flood">a flood</option>
            </select>
          </label>
        )}
        {flood
          ? num('Water rises by', 'intensity', 'm', 'How high the water rises above the ground where it starts', 0, 0.5)
          : num('Strength', 'intensity', FIELD_TYPES[type].unit, `At its peak, in the middle (the colours are full at ${FIELD_TYPES[type].full} ${FIELD_TYPES[type].unit})`, 0, FIELD_TYPES[type].full / 20)}
        {num(spreading ? 'Reaches up to' : 'Size', 'radiusKm', 'km', spreading ? 'How far from where it starts it can spread' : 'How far it reaches from where it is placed', 0.01, 1)}
        {spreading && !flood && num('at the pace of', 'grow', 'days', 'Days to spread that far on flat ground; slopes and wind speed it up.', 0, 0.5)}
        {!spreading && (
          <label className="inline" title="Land only: it stops at the coast.">Over
            <select value={src.ground ?? 'all'} onChange={(e) => set({ ground: e.target.value === 'all' ? undefined : e.target.value as 'land' | 'sea' })} data-testid="field-ground">
              <option value="all">land and sea</option><option value="land">land only</option><option value="sea">sea only</option>
            </select>
          </label>
        )}
        {/* (D13004) A new condition as a quiet outline of where it lies, in place of its colours. */}
        {/* (D13009) The usual for a new one: the outline, with its name ('' = its colours; see newConditionSource). */}
        <label className="inline" title="An outline: a thin line round where it lies, with a faint tint and its name (the usual). Its colours: strong where it is strong. Either can be changed afterwards: press the condition on the map.">Shown as
          <select value={s.fieldSource.outline === '' ? 'colours' : 'outline'} onChange={(e) => set({ outline: e.target.value === 'outline' ? undefined : '' })} data-testid="field-shown-as">
            <option value="outline">an outline and its name</option><option value="colours">its colours</option>
          </select>
        </label>
        {src.shape === 'plume' && (
          <label className="inline" title="Steady: one way. Changing: a natural drift that wavers and bends.">Wind
            <select value={(src.bend ?? 0) > 0 ? 'changing' : 'steady'} onChange={(e) => set({ bend: e.target.value === 'changing' ? CHANGING_BEND : 0 })} data-testid="field-wind-kind">
              <option value="steady">steady</option><option value="changing">changing</option>
            </select>
          </label>
        )}
        {(src.shape === 'plume' || (spreading && src.spread === 'fire')) && <>
          {num('Wind towards', 'windDeg', '°', 'Degrees: 0 north, 90 east, 180 south, 270 west', 0, 15)}
          {num('at', 'windKmPerDay', 'km a day', 'How strong the wind is: how far it carries things in a day', 0, 10)}
        </>}
        {/* (D537, history-38) The timing folded under one button: the strip stays one line. */}
        <FoldOut label={`Timing: ${lengthText(lifespan(src))}`} title="How fast it rises, how long it lasts, how fast it fades" testId="field-timing">
        {num(flood ? 'Rises over' : 'Rises over', 'rise', 'days', flood ? 'How long the water takes to rise' : 'How long it takes to reach its peak (each place, from when it arrives)', 0, 0.5)}
        {num('Lasts', 'hold', 'days', 'How long it stays at its peak', 0, 1)}
        {num(flood ? 'Recedes, halving every' : 'Halves every', 'decay', 'days', 'Then it fades, halving every so many days (0: gone at once)', 0, 1)}
        {!spreading && num('Grows over', 'grow', 'days', 'How long its edge takes to reach its full size (0: at once)', 0, 0.5)}
        </FoldOut>
        {!spreading && (
          <label className="inline" title="How uneven a circle's edge is">Uneven edge
            <input type="range" min={0} max={1} step={0.05} value={src.noise} onChange={(e) => set({ noise: Number(e.target.value), seed: (src.seed % 9973) + 1 })} data-testid="field-noise" />
          </label>
        )}
        <span className="muted tool-hint" data-testid="field-hint">Click the map: {FIELD_TYPES[type].name.toLowerCase()} from {rec ? `"${rec.name}"` : fmt(s.time)}, gone after about {lengthText(lifespan(src))}.</span>
        {/* (D578, history-71) "Remove all N sources" is in the layer's right-click menu (Layers list), away from the settings. */}
      </>}
    </div>
  );
}

/** What the tool starts a kind with: its own wind and ground; its danger zones left unsaid, so that a look with a name shows none unless they are chosen (D13007). */
const toolLook = (id: DisasterId) => ({ ...defaultLook(id), zones: undefined });
/** The Disasters tool's look (D362): its wind and ground, or the kind's own where none is chosen. */
export function disasterLook(d: { id: DisasterId; wind?: unknown; ground?: unknown; burst?: unknown; rings?: unknown; zones?: unknown; air?: unknown; tsunami?: unknown; many?: boolean }): DisasterLook {
  const def = defaultLook(d.id);
  // (A nuclear strike in stages, D364: one at a click; many at once with a brush stay three conditions each.)
  const strike = d.id === 'nuclear' && !d.many ? { burst: d.burst === 'ground' ? 'ground' as const : 'air' as const, rings: d.rings === true } : {};
  // (Danger zones and radiation in the air, D365: a strike's or an accident's, one at a click.)
  const radiation = (d.id === 'nuclear' || d.id === 'accident') && !d.many ? { zones: typeof d.zones === 'boolean' ? d.zones : !!def.zones, air: d.air === true } : {};
  // (In stages, D366: an earthquake's, an impact's or an eruption's, one at a click; a tsunami when chosen.)
  // (D13007: and brushed wildfires with a ready-made look, for the land they burn, outlined or black, as a single one's.)
  const round = store.world?.get('map_space', store.spaceId)?.kind !== 'plane', burns = d.id === 'wildfire' && round && looksUi.placeOther !== 'conditions';
  const staged = (d.id === 'earthquake' || d.id === 'meteor' || d.id === 'volcano' || d.id === 'wildfire' || d.id === 'flood') && (!d.many || burns) ? { stages: true, ...(d.id === 'earthquake' || d.id === 'meteor' ? { tsunami: d.tsunami === true } : {}) } : {};
  // (D13005) On a round map: each part where its nature puts it unless chosen, by the new ways; a flat map's as before.
  const ground = isDisasterGround(d.ground) ? d.ground : def.ground;
  const base: DisasterLook = { wind: isDisasterWind(d.wind) ? d.wind : def.wind, ground: !round && ground === 'nature' ? groundBefore(d.id) : ground, ...(round ? { ways: 4 as const } : {}), ...strike, ...radiation, ...staged };
  // (D13001) A nuclear strike on a round map gets a ready-made look (a Symbol unless another is chosen in the tool), its
  // smoke and fallout off unless chosen; many with a brush are one thing with the same look (D13002).
  if (d.id === 'nuclear' && store.world?.get('map_space', store.spaceId)?.kind !== 'plane') {
    const p = looksUi.place;
    if (d.many) return { ...base, ...appearanceChecked({ appearance: p.appearance, extras: p.extras, style: p.style, wears: p.wears }) };
    return strikeLook(base, p.appearance, { ...p.extras, ...(base.zones ? { zone: true as const } : {}) }, p.style, p.wears);
  }
  // (D13004) Every other kind on a round map: its Symbol (a sign, and an outline where it covers ground), or as seen
  // from above (D13007), unless its conditions are chosen in the tool; its danger zones only when chosen there.
  if (d.id !== 'nuclear' && looksUi.placeOther !== 'conditions' && store.world?.get('map_space', store.spaceId)?.kind !== 'plane') {
    return strikeLook(base, looksUi.placeOther, d.zones === true ? { zone: true } : {}, undefined, undefined, d.id);
  }
  return base;
}

/** (D647) The size a disaster is placed at: on a flat map its own (in metres), else the round maps'. */
export function disasterSize(d: { id: DisasterId; size: number; flatSize?: number }, flat: boolean): number {
  if (!flat) return d.size;
  const t = DISASTERS.find((x) => x.id === d.id)!;
  return d.flatSize ?? asOffered(t, true).size.value;
}
/** (D647) A strike's sizes on a flat map, a town's: a shell's worth, a small and Hiroshima's. */
export const FLAT_STRIKE_SIZES: Array<[number, string, string]> = [[0.01, '10 t', 'About ten tonnes of explosive: a very large bomb'], [1, '1 kt', 'A small nuclear weapon'], [15, '15 kt', 'Like Hiroshima']];

/** A nuclear accident's releases to choose from at once (D365): rough published figures. */
export const ACCIDENT_SIZES: Array<[number, string, string]> = [[100, 'Kyshtym', 'Kyshtym, 1957: about 100 PBq'], [520, 'Fukushima', 'Fukushima, 2011: about 520 PBq'], [5200, 'Chernobyl', 'Chernobyl, 1986: about 5,200 PBq']];

/** A nuclear strike's sizes to choose from at once (D364): Hiroshima's, a small and a large warhead, the largest ever tested. */
export const STRIKE_SIZES: Array<[number, string, string]> = [[15, '15 kt', 'Like Hiroshima'], [100, '100 kt', 'A small modern warhead'], [1000, '1 Mt', 'A large warhead'], [50000, '50 Mt', 'The largest ever tested']];

/** A command placing a disaster, passing on the sources of fields it made (D362: for "Another shape"). */
export function placedSources<T>(r: CommandResult<T>, made: (ids: string[]) => void): CommandResult<T> {
  made(r.diffs.filter((x) => x.table === 'feature' && !x.before && x.after).map((x) => (x.after as { id: string }).id));
  return r;
}

/** How far across the map is framed for a famous disaster placed (km): enough to see it whole. */
const PRESET_VIEW_KM: Record<DisasterId, number> = { bombardment: 20, nuclear: 250, accident: 900, earthquake: 900, volcano: 1600, flood: 900, wildfire: 900, meteor: 1200, drought: 2600 };

/** A famous disaster placed where and when it happened (D367): a new event then, the date and map taken there, chosen. */
export function placePreset(p: DisasterPreset): void {
  // (As chosen in the tool, when its settings were changed after choosing it; else as published.)
  const d = store.disaster.id === p.kind ? { ...store.disaster, many: false } : { ...store.disaster, id: p.kind, size: p.size, windDeg: p.windDeg, many: false, ...toolLook(p.kind), ...p.look };
  const t = gregorian.fromCivil({ year: p.when.year, month: p.when.month, day: p.when.day, hour: p.when.hour ?? 0, minute: p.when.minute ?? 0 });
  let made: string[] = [];
  const ev = store.execute((wd) => placedSources(cmd.addDisaster(wd, { spaceId: store.spaceId, disaster: p.kind, size: d.size, windDeg: d.windDeg, at: p.at, t, seed: 1 + Math.floor(Math.random() * 9973), look: disasterLook(d) }), (ids) => { made = ids; }));
  if (!ev) return;
  const thing = made.length ? disasterOfFeature(store.world!, made[0]) : null;
  const km = (p.kind === 'earthquake' || p.kind === 'meteor') && p.look.tsunami ? 7000 : p.kind === 'nuclear' && p.size > 1000 ? 600 : PRESET_VIEW_KM[p.kind];
  store.setTime(t);
  store.setCamera({ ...store.camera, lon: p.at[0], lat: p.at[1], zoom: Math.log2((40075 * Math.cos((p.at[1] * Math.PI) / 180)) / (0.96 * km)), rotation: 0 });
  store.set({ selection: thing ? { kind: 'disaster', id: thing.id } : { kind: 'event', id: ev }, lastDisaster: made });
}

/**
 * The Disasters tool (D104): a template, its size and the wind; a click places the whole disaster
 * (its conditions on layers of their kinds, made where missing; an impact's crater) in a new event.
 */
// (D578, history-68) The project the Disaster chooser was last started for: on a project's first use it starts on the
// kind placed last in it (not always a nuclear strike); once chosen, the choice holds.
let disasterStartedFor: string | null = null;

export function DisasterToolOptions() {
  const s = useStore();
  useEffect(() => {
    const key = s.projectId ?? '';
    if (disasterStartedFor === key || !s.world) return;
    disasterStartedFor = key;
    const things = [...disasterThings(s.world).values()];
    const lastKind = things.length ? things[things.length - 1].kind : null;
    const n = lastKind ? DISASTERS.find((x) => x.id === lastKind) : null;
    if (n && n.id !== s.disaster.id) s.set({ disaster: { ...s.disaster, id: n.id as DisasterId, size: n.size.value, least: n.size.value, most: n.size.value, preset: undefined, ...toolLook(n.id) } });
  }, [s.projectId]);
  // (D647) On a flat map: the disasters it offers, sized in metres (its own size, apart from round maps').
  const flat = s.world?.get('map_space', s.spaceId)?.kind === 'plane';
  const offered = disastersOn(flat);
  useEffect(() => {
    if (!offered.some((x) => x.id === s.disaster.id)) { const n = offered[0]; s.set({ disaster: { ...s.disaster, id: n.id, many: false, flatSize: asOffered(n, flat).size.value, preset: undefined, ...toolLook(n.id) } }); }
    else if (flat && s.disaster.many) s.set({ disaster: { ...s.disaster, many: false } });
  }, [flat, s.disaster.id, s.disaster.many]);
  const d0 = s.disaster, d = flat ? { ...d0, many: false } : d0, t = DISASTERS.find((x) => x.id === d.id)!, ts = asOffered(t, flat);
  const set = (patch: Partial<typeof d>) => s.set({ disaster: { ...d0, ...patch } });
  const size = disasterSize(d0, flat), setSize = (v: number) => set(flat ? { flatSize: v } : { size: v });
  const look = disasterLook(d);
  const plan = planDisaster(d.id, size, d.windDeg, flat ? { ...look, flat: true } : look);
  // The disaster last placed, while it is there (D362: another shape for it).
  const last = (s.lastDisaster ?? []).filter((id) => s.world?.get('feature', id));
  const rec = s.recordEventId ? s.world?.get('event', s.recordEventId) : null;
  const terrain = !!terrainSourceOf(s.world?.get('map_space', s.spaceId));
  return (
    <div className="toolbar sub disaster-options" data-testid="disaster-options">
      <label className="inline" title={t.hint}>Disaster
        <select value={d.id} onChange={(e) => { const n = DISASTERS.find((x) => x.id === e.target.value)!; set(flat ? { id: n.id as DisasterId, flatSize: asOffered(n, true).size.value, ...toolLook(n.id) } : { id: n.id as DisasterId, size: n.size.value, least: n.size.value, most: n.size.value, ...toolLook(n.id) }); }} data-testid="disaster-kind">
          {offered.map((x) => <option key={x.id} value={x.id}>{asOffered(x, flat).name}</option>)}
        </select>
      </label>
      {!flat && <label className="inline" title="Start from a famous disaster's kind, size and look; then click the map.">Like
        <select value={d.preset && DISASTER_PRESETS.some((p) => p.id === d.preset && p.kind === d.id) ? d.preset : ''} onChange={(e) => { const p = DISASTER_PRESETS.find((x) => x.id === e.target.value); if (p) set({ id: p.kind, size: p.size, least: p.size, most: p.size, windDeg: p.windDeg, many: false, ...toolLook(p.kind), ...p.look, preset: p.id }); else set({ preset: undefined }); }} data-testid="disaster-preset">
          <option value="">(none)</option>
          {DISASTER_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>}
      {!flat && (() => {
        const p = DISASTER_PRESETS.find((x) => x.id === d.preset && x.kind === d.id);
        if (!p || d.many) return null;
        return <button className="small" onClick={() => placePreset(p)} title={`Placed at ${Math.abs(p.at[1]).toFixed(1)}° ${p.at[1] >= 0 ? 'N' : 'S'}, ${Math.abs(p.at[0]).toFixed(1)}° ${p.at[0] >= 0 ? 'E' : 'W'} on the date it happened (a new event), and the map taken there`} data-testid="disaster-preset-place">Place as it happened</button>;
      })()}
      {!flat && <label className="inline" title="One where you click, or many scattered along a brush stroke, each different.">Place
        <select value={d.many ? 'many' : 'one'} onChange={(e) => set({ many: e.target.value === 'many' })} data-testid="disaster-place">
          <option value="one">One at a click</option><option value="many">Many with a brush</option>
        </select>
      </label>}
      {!d.many && <label className="inline" title={`From ${ts.size.min} to ${ts.size.max}`}>{ts.size.label}
        <input type="number" min={ts.size.min} max={ts.size.max} step={ts.size.step} value={size} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && (v > 0 || (v === 0 && ts.size.min === 0))) setSize(v); }} data-testid="disaster-size" /> {ts.size.unit}
      </label>}
      {!d.many && d.id === 'nuclear' && <>
        <span className="inline">{(flat ? FLAT_STRIKE_SIZES : STRIKE_SIZES).map(([v, label, hint]) => <button key={v} className={`small ${size === v ? 'on' : ''}`} onClick={() => setSize(v)} title={hint} data-testid={`disaster-yield-${v}`}>{label}</button>)}</span>
        <label className="inline" title="Air: widest blast, little fallout. Ground: a crater, heavy fallout downwind.">Burst
          <select value={look.burst ?? 'air'} onChange={(e) => set({ burst: e.target.value as 'air' | 'ground' })} data-testid="disaster-burst">
            <option value="air">in the air</option><option value="ground">on the ground</option>
          </select>
        </label>
        {flat ? <label className="inline" title="Realistic: flash, fireball, cloud, fallout in turn. Map rings: each effect's reach, with a legend.">Look
          <select value={look.rings ? 'rings' : 'real'} onChange={(e) => set({ rings: e.target.value === 'rings' })} data-testid="disaster-style">
            <option value="real">realistic</option><option value="rings">map rings</option>
          </select>
        </label> : <PlaceLooks />}
      </>}
      {!flat && d.id !== 'nuclear' && <PlaceLooks kind={d.id} />}
      {/* (D13010) An attack brushed takes the same look: its row is here too (it was offered for one strike alone). */}
      {!flat && d.many && d.id === 'nuclear' && <PlaceLooks />}
      {!flat && d.id === 'nuclear' && (
        <label className="check inline" title="A faint streak of fallout on the land downwind, fading over weeks. Off unless chosen.">
          <input type="checkbox" checked={!!looksUi.place.extras.fallout} onChange={(e) => setPlaceLook({ extras: e.target.checked ? { ...looksUi.place.extras, fallout: true } : (({ fallout: _f, ...rest }) => rest)(looksUi.place.extras) })} data-testid="disaster-place-fallout" /> Fallout
        </label>
      )}
      {!d.many && d.id === 'accident' && <span className="inline">{ACCIDENT_SIZES.map(([v, label, hint]) => <button key={v} className={`small ${d.size === v ? 'on' : ''}`} onClick={() => set({ size: v })} title={hint} data-testid={`disaster-release-${v}`}>{label}</button>)}</span>}
      {!d.many && d.id === 'earthquake' && (
        <label className="inline" title="Fault direction: 0 north-south, 90 east-west; shaking and ruins lie along it.">Fault runs
          <input type="number" min={0} max={179} step={15} value={d.windDeg % 180} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) set({ windDeg: ((v % 180) + 180) % 180 }); }} data-testid="disaster-fault" /> °
        </label>
      )}
      {!d.many && (d.id === 'earthquake' || d.id === 'meteor') && (
        <label className="check inline" title="Waves crossing the sea for hours; place it at sea or by the coast.">
          <input type="checkbox" checked={!!look.tsunami} onChange={(e) => set({ tsunami: e.target.checked })} data-testid="disaster-tsunami" /> Tsunami
        </label>
      )}
      {!d.many && (d.id === 'nuclear' || d.id === 'accident') && <>
        <label className="check inline" title="Closed and no-go zones with warning signs, for years (accidents: decades).">
          <input type="checkbox" checked={!!look.zones || !!look.extras?.zone} onChange={(e) => set({ zones: e.target.checked })} data-testid="disaster-zones" /> Danger zones
        </label>
        <label className="check inline" title="Radiation drifting with the winds for days, thinning out.">
          <input type="checkbox" checked={!!look.air} onChange={(e) => set({ air: e.target.checked })} data-testid="disaster-air" /> Radiation in the air
        </label>
      </>}
      {d.many && <>
        <label className="inline" title={`How many in one stroke (at most ${MOST_SCATTERED.toLocaleString('en')}), scattered evenly along it`}>How many
          <input type="number" min={1} max={MOST_SCATTERED} step={100} value={d.count} onChange={(e) => { const v = Math.round(Number(e.target.value)); if (v >= 1) set({ count: Math.min(MOST_SCATTERED, v) }); }} data-testid="disaster-count" style={{ width: '6.5em' }} />
        </label>
        <label className="inline" title="How far from your stroke they fall (a click: around the place)">within
          <input type="number" min={0} max={5000} step={10} value={d.brushKm} onChange={(e) => { const v = Number(e.target.value); if (v >= 0) set({ brushKm: Math.min(5000, v) }); }} data-testid="disaster-brush-km" /> km
        </label>
        <label className="inline" title={`Each a ${t.size.label.toLowerCase()} of its own, from the least to the most (as many small ones as large on a scale of ratios). The same twice: all alike.`}>{t.size.label} from
          <input type="number" min={t.size.min} max={t.size.max} step={t.size.step} value={d.least} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v > 0) set({ least: v }); }} data-testid="disaster-least" />
          to <input type="number" min={t.size.min} max={t.size.max} step={t.size.step} value={d.most} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v > 0) set({ most: v }); }} data-testid="disaster-most" /> {t.size.unit}
        </label>
        <label className="inline" title="They happen one by one over this time from the date; 0: all at once.">over
          <input type="number" min={0} max={100000} step={1} value={d.over} onChange={(e) => { const v = Number(e.target.value); if (v >= 0) set({ over: v }); }} data-testid="disaster-over" />
          <select value={d.overUnit} onChange={(e) => set({ overUnit: e.target.value as typeof d.overUnit })} data-testid="disaster-over-unit">
            <option value="hours">hours</option><option value="days">days</option><option value="months">months</option><option value="years">years</option>
          </select>
        </label>
      </>}
      {/* (D537, history-35) Ground and wind folded under one button. */}
      <FoldOut label="Settings" title="Where it lies and the wind" testId="disaster-settings">
      <label className="inline" title="Smoke, ash, dust and fallout in the air cross both anyway.">Over
        <select value={look.ground} onChange={(e) => set({ ground: e.target.value as DisasterLook['ground'] })} data-testid="disaster-ground">
          {look.ways === 4 && <option value="nature">each part where it belongs</option>}<option value="all">land and sea</option><option value="land">land only</option><option value="sea">sea only</option>
        </select>
      </label>
      {t.wind && (
        <label className="inline" title={d.many ? 'No wind: their smoke, ash or fallout spreads round each as a cloud. Steady: carried one way (many at once are drawn with a steady wind, to draw fast enough).' : 'None: a cloud all round. Steady: one way. Changing: a wavering drift.'}>Wind
          <select value={d.many && look.wind === 'changing' ? 'steady' : look.wind} onChange={(e) => set({ wind: e.target.value as DisasterLook['wind'] })} data-testid="disaster-wind-kind">
            <option value="none">none</option><option value="steady">steady</option>{!d.many && <option value="changing">changing</option>}
          </select>
        </label>
      )}
      {t.wind && look.wind !== 'none' && (
        <label className="inline" title="Degrees: 0 north, 90 east, 180 south, 270 west; a changing wind then drifts.">towards
          <input type="number" min={0} max={359} step={15} value={d.windDeg} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) set({ windDeg: ((v % 360) + 360) % 360 }); }} data-testid="disaster-wind" /> °
        </label>
      )}
      </FoldOut>
      {/* (D538, history-69) Only once one is placed. */}
      {last.length > 0 && <button className="link" disabled={!last.length} onClick={() => s.execute((wd) => cmd.reshapeSources(wd, last, 1 + Math.floor(Math.random() * 999_983)))} data-testid="disaster-reshape" title={last.length ? 'Give the disaster you placed last another shape of its own' : 'Place a disaster first: then this gives it another shape'}>Another shape</button>}
      {d.many
        ? <span className="muted tool-hint" data-testid="disaster-hint">Drag across the map (or click): {d.count.toLocaleString('en')} {t.name.toLowerCase()}{d.count === 1 ? '' : 's'} scattered within {d.brushKm} km of the stroke, {d.over > 0 ? `one by one over ${d.over} ${d.overUnit}` : 'all at once'}, {rec ? `in "${rec.name}"` : `as a new event from ${fmt(s.time)}`}; spreading conditions as circles, no craters; one undo takes it all back.</span>
        : <span className="muted tool-hint" data-testid="disaster-hint">{ts.hint}. Click the map: {plan.name.toLowerCase()} {rec ? `in "${rec.name}"` : `as a new event from ${fmt(s.time)}`}{plan.crater && !terrain ? ' (no crater: no terrain)' : ''}; one undo takes it all back.</span>}
    </div>
  );
}

/** The kinds of field to choose from when making a field layer. */
export function FieldTypeChoice({ value, onChange }: { value: FieldType; onChange: (t: FieldType) => void }) {
  return (
    <label>Kind
      <select value={value} onChange={(e) => onChange(e.target.value as FieldType)} data-testid="new-layer-field-type">
        {(Object.keys(FIELD_TYPES) as FieldType[]).map((t) => <option key={t} value={t}>{FIELD_TYPES[t].name}: {FIELD_TYPES[t].about.toLowerCase()}</option>)}
      </select>
    </label>
  );
}
