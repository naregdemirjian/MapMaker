// The look of countries beyond their colour (D181): a country's own, or the look of every country of a layer. Its
// elevation (who casts shadows on whom), the strength of its fill, the layer's blend mode, and a stack of effects
// (drop shadows, strokes…) added, turned on and off, reordered and set, as in a photo editor's layer styles.
import { useState } from 'react';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { mapLightOf, statisticsOf } from '../../world-model/world-settings.ts';
import { groupStyle } from '../../domain/group-looks.ts';
import { NumberField, DateField } from '../inputs.tsx';
import { Keyed, KeyPart } from './Keyed.tsx';
import type { PathStep } from '../../presentation/shot-looks.ts';
import {
  BLEND_MODES, BLEND_NAMES, EFFECTS, EFFECT_DEFAULTS, EFFECT_KINDS, EFFECT_NAMES, PRESET_FILE_KIND, countryLookOf, layerLookOf, lookPresetsOf, takesMapLight,
  type BlendMode, type CountryLook, type Effect, type EffectKind, type LayerLook, type Motion, type Pulse, type Ease,
} from '../../render-engine/country-look.ts';
import { Icon, Fold } from './Icon.tsx';

/** The settings of an effect that can change over time (numbers and strengths), as [key, label, percent?]. */
const movable = (kind: EffectKind) => EFFECTS[kind].fields.flatMap((f) => (f.type === 'number' || f.type === 'percent' ? [[f.key, f.label, f.type === 'percent'] as const] : []));
const EASES: Array<[Ease, string]> = [['smooth', 'Ease in and out'], ['linear', 'Even'], ['in', 'Slow, then fast'], ['out', 'Fast, then slow']];

/**
 * How an effect's settings change (D185): over history, from one value to another between two dates, eased; and as
 * time on screen passes, a pulse (even) or a flicker (uneven) about its value.
 */
function EffectMotion({ e, onChange, idPrefix }: { e: Effect; onChange: (patch: Partial<Effect>) => void; idPrefix: string }) {
  const s = useStore();
  const fields = movable(e.kind);
  if (!fields.length) return null;
  const motions = e.motions ?? [], pulses = e.pulses ?? [];
  const val = (k: string) => (e as unknown as Record<string, number>)[k];
  const pct = (k: string) => fields.find((f) => f[0] === k)?.[2] ?? false;
  const shown = (k: string, v: number) => (pct(k) ? Math.round(v * 100) : v);
  const stored = (k: string, n: number) => (pct(k) ? n / 100 : n);
  const setMotion = (i: number, patch: Partial<Motion>) => onChange({ motions: motions.map((m, k) => (k === i ? { ...m, ...patch } : m)) });
  const setPulse = (i: number, patch: Partial<Pulse>) => onChange({ pulses: pulses.map((q, k) => (k === i ? { ...q, ...patch } : q)) });
  const fieldSelect = (value: string, put: (k: string) => void) => (
    <select value={value} onChange={(ev) => put(ev.target.value)}>{fields.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select>
  );
  return (
    <details className="effect-motion" open={motions.length + pulses.length > 0}>
      <summary>Changes over time{motions.length + pulses.length ? ` (${motions.length + pulses.length})` : ''}</summary>
      {motions.map((m, i) => (
        <div key={`m${i}`} className="effect-fields motion" data-testid={`${idPrefix}-motion`}>
          <label>Setting{fieldSelect(m.field, (k) => setMotion(i, { field: k, from: val(k), to: val(k) }))}</label>
          <label>From<NumberField step={1} value={shown(m.field, m.from)} onCommit={(n) => setMotion(i, { from: stored(m.field, n) })} testId={`${idPrefix}-motion-from`} /></label>
          <label>To<NumberField step={1} value={shown(m.field, m.to)} onCommit={(n) => setMotion(i, { to: stored(m.field, n) })} testId={`${idPrefix}-motion-to`} /></label>
          <label>On<DateField value={{ day: m.start[0], ms: m.start[1] }} onChange={(t) => t && setMotion(i, { start: [t.day, t.ms] })} /></label>
          <label>until<DateField value={{ day: m.end[0], ms: m.end[1] }} onChange={(t) => t && setMotion(i, { end: [t.day, t.ms] })} /></label>
          <label>How it speeds up<select value={m.ease} onChange={(ev) => setMotion(i, { ease: ev.target.value as Ease })}>{EASES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <button className="small danger icon-only" onClick={() => onChange({ motions: motions.filter((_, k) => k !== i) })} title="Remove this change"><Icon name="close" size={12} /></button>
        </div>
      ))}
      {pulses.map((q, i) => (
        <div key={`p${i}`} className="effect-fields motion" data-testid={`${idPrefix}-pulse`}>
          <label>Setting{fieldSelect(q.field, (k) => setPulse(i, { field: k }))}</label>
          <label title="How far it moves either side of its value">How far<NumberField min={0} step={1} value={shown(q.field, q.amount)} onCommit={(n) => setPulse(i, { amount: stored(q.field, n) })} testId={`${idPrefix}-pulse-amount`} /></label>
          <label title="Seconds on screen for one beat">One beat every (seconds)<NumberField min={0.05} max={120} step={0.05} value={q.period} onCommit={(n) => setPulse(i, { period: n })} /></label>
          <label>Kind of beat<select value={q.kind} onChange={(ev) => setPulse(i, { kind: ev.target.value as Pulse['kind'] })}><option value="sine">A pulse (even)</option><option value="wiggle">A flicker (uneven)</option></select></label>
          <button className="small danger icon-only" onClick={() => onChange({ pulses: pulses.filter((_, k) => k !== i) })} title="Remove this pulse"><Icon name="close" size={12} /></button>
        </div>
      ))}
      <div className="buttons">
        <button className="small" onClick={() => { const [k] = fields[0]; onChange({ motions: [...motions, { field: k, from: val(k), to: val(k), start: [s.time.day, s.time.ms], end: [s.time.day + 3653, s.time.ms], ease: 'smooth' }] }); }} data-testid={`${idPrefix}-add-motion`} title="From one value to another between two dates of history">Change through history</button>
        <button className="small" onClick={() => { const [k, , p] = fields[0]; onChange({ pulses: [...pulses, { field: k, amount: p ? 0.25 : Math.max(1, Math.abs(val(k)) / 2), period: 1, kind: 'sine' }] }); }} data-testid={`${idPrefix}-add-pulse`} title="Moving as time on screen passes, as a heartbeat or a flicker">Beat while the film plays</button>
      </div>
    </details>
  );
}

const EMPTY: CountryLook = { elevation: 0, opacity: 1, effects: [] };

/**
 * An editor of a look: `blend` for a layer's. `keyPath`: where the look is in its row's style, when it has it (its
 * numbers and colours can then be keyed in a shot, D240).
 */
export function LookEditor({ value, onChange, blend, idPrefix, keyPath }: { value: CountryLook | LayerLook; onChange: (next: CountryLook | LayerLook) => void; blend?: boolean; idPrefix: string; keyPath?: PathStep[] }) {
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  const statNames = statisticsOf(space).map((x) => x.name);
  const set = (patch: Partial<LayerLook>) => onChange({ ...value, ...patch });
  const setEffect = (i: number, patch: Partial<Effect>) => set({ effects: value.effects.map((e, k) => (k === i ? ({ ...e, ...patch } as Effect) : e)) });
  const move = (i: number, by: number) => {
    const list = [...value.effects], j = i + by;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    set({ effects: list });
  };
  // (D534, looks-39: an effect is one line until opened; a short stack opens all, an effect just added opens.)
  const [opened, setOpened] = useState<Record<number, boolean>>({});
  const isOpen = (i: number) => opened[i] ?? value.effects.length <= 2;
  // (D534, looks-40: an effect dragged to another place in the list.)
  const [dragged, setDragged] = useState<number | null>(null);
  const moveTo = (from: number, to: number) => {
    if (from === to) return;
    const list = [...value.effects];
    const [x] = list.splice(from, 1);
    list.splice(to, 0, x);
    setOpened({});
    set({ effects: list });
  };
  // (The n-th effect of its kind: how a key finds it again, whatever is added or moved about it.)
  const nth = (i: number) => value.effects.slice(0, i).filter((x) => x.kind === value.effects[i].kind).length;
  const editor = (
    <div className="look-editor" data-testid={`${idPrefix}-look`}>
      {/* (D536, looks-66, -67, -68) Elevation and the fill's strength folded under More, what elevation does said beside it. */}
      <details className="look-more" open={value.elevation !== 0 || value.opacity !== 1}>
        <summary>More: elevation, strength of the fill</summary>
      <div className="two">
        <label title="Higher countries sit over lower ones and cast shadows on them.">Elevation
          <Keyed path={['elevation']} value={value.elevation} label="Elevation" testId={`${idPrefix}-elevation`}><NumberField min={-100} max={100} step={1} value={value.elevation} def={0} onCommit={(n) => set({ elevation: Math.round(n) })} testId={`${idPrefix}-elevation`} /></Keyed>
        </label>
        <label title="How strongly the fill shows; its effects keep their own strength">Strength of the fill (%)
          <Keyed path={['opacity']} value={value.opacity} label="Strength of the fill (%)" testId={`${idPrefix}-fill-opacity`}><NumberField min={0} max={100} step={5} value={Math.round(value.opacity * 100)} def={100} onCommit={(n) => set({ opacity: n / 100 })} testId={`${idPrefix}-fill-opacity`} /></Keyed>
        </label>
      </div>
        <p className="muted small-text">Higher countries are drawn over lower ones and cast their shadows on them.</p>
      </details>
      {blend && (
        <label title="How colours mix with the map: Multiply shows relief, Screen lightens, Colour keeps shading.">Blend
          <select value={(value as LayerLook).blend ?? 'normal'} onChange={(e) => set({ blend: e.target.value as BlendMode })} data-testid={`${idPrefix}-blend`}>
            {BLEND_MODES.map((b) => <option key={b} value={b}>{BLEND_NAMES[b]}</option>)}
          </select>
        </label>
      )}
      {/* (D534, looks-41) The effect drawn on top first, as Parts lists parts from the top down: ↑ brings one forward. */}
      <ul className="effects">
        {value.effects.map((e, i) => ({ e, i })).reverse().map(({ e, i }) => (
          <li key={i} className={`effect ${e.on ? '' : 'off'} ${dragged === i ? 'dragged' : ''}`} data-testid={`${idPrefix}-effect`}
            draggable onDragStart={(ev) => { setDragged(i); ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/x-effect', String(i)); }}
            onDragOver={(ev) => { if (dragged !== null) ev.preventDefault(); }} onDrop={(ev) => { ev.preventDefault(); if (dragged !== null) moveTo(dragged, i); setDragged(null); }} onDragEnd={() => setDragged(null)}>
            <div className="effect-head">
              <span className="effect-grip" title="Drag to put it over or under the others" aria-hidden="true"><Icon name="grip" size={12} /></span>
              <label className="check"><input type="checkbox" checked={e.on} onChange={(ev) => setEffect(i, { on: ev.target.checked })} title="Turn this effect on or off" /></label>
              <button className="effect-open" onClick={() => setOpened({ ...opened, [i]: !isOpen(i) })} aria-expanded={isOpen(i)} title={isOpen(i) ? 'Fold its settings' : 'Show its settings'} data-testid={`${idPrefix}-effect-open`}><Fold open={isOpen(i)} /> {EFFECT_NAMES[e.kind]}</button>
              {'opacity' in e && <span className="muted effect-strength" title="Its strength">{Math.round((e.opacity as number) * 100)}%</span>}
              <span className="buttons">
                <button className="small icon-only" disabled={i === value.effects.length - 1} onClick={() => move(i, 1)} title="Bring forward (drawn over the effect above it)"><Icon name="arrow-up" size={12} /></button>
                <button className="small icon-only" disabled={i === 0} onClick={() => move(i, -1)} title="Send back (drawn under the effect below it)"><Icon name="arrow-down" size={12} /></button>
                <button className="small" onClick={() => set({ effects: [...value.effects.slice(0, i + 1), { ...e }, ...value.effects.slice(i + 1)] })} title="Another like it">Copy</button>
                <button className="small danger" onClick={() => set({ effects: value.effects.filter((_, k) => k !== i) })} title="Remove this effect" data-testid={`${idPrefix}-effect-remove`}>Remove</button>
              </span>
            </div>
            {e.on && isOpen(i) && (
              <KeyPart path={['effects', { where: { kind: e.kind }, nth: nth(i) }]} label={EFFECT_NAMES[e.kind]}>
              <div className="effect-fields">
                {EFFECTS[e.kind].fields.filter((f) => !(f.key === 'angle' && 'light' in e && e.light === 'map')).map((f) => {
                  const v = (e as unknown as Record<string, unknown>)[f.key];
                  const put = (x: unknown) => setEffect(i, { [f.key]: x } as Partial<Effect>);
                  const tid = `${idPrefix}-${e.kind}-${f.key}`;
                  if (f.type === 'colour') return <label key={f.key}>{f.label}<Keyed path={[f.key]} value={v} label={f.label} testId={tid}><input type="color" value={v as string} onChange={(ev) => put(ev.target.value)} data-testid={tid} /></Keyed></label>;
                  if (f.type === 'choice') return (
                    <label key={f.key}>{f.label}
                      <select value={v as string} onChange={(ev) => put(ev.target.value)} data-testid={`${idPrefix}-${e.kind}-${f.key}`}>
                        {f.choices.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                      </select>
                    </label>
                  );
                  if (f.type === 'percent') return <label key={f.key}>{f.label}<Keyed path={[f.key]} value={v} label={f.label} testId={tid}><NumberField min={0} max={100} step={5} value={Math.round((v as number) * 100)} def={Math.round(((EFFECT_DEFAULTS[e.kind] as unknown as Record<string, number>)[f.key] ?? 0) * 100)} onCommit={(n) => put(n / 100)} testId={tid} /></Keyed></label>;
                  return <label key={f.key}>{f.label}<Keyed path={[f.key]} value={v} label={f.label} testId={tid}><NumberField min={f.min} max={f.max} step={f.step} value={v as number} def={(EFFECT_DEFAULTS[e.kind] as unknown as Record<string, number>)[f.key]} onCommit={put} testId={tid} /></Keyed></label>;
                })}
              </div>
              </KeyPart>
            )}
            {e.on && isOpen(i) && e.kind === 'extrude' && (
              <label className="slab-stat" title={'In proportion to the highest value. Write “Population of {country}” for each country\'s own.'}>Height from a statistic
                <input list={`${idPrefix}-stats`} value={e.stat ?? ''} placeholder="(none: the height above)" onChange={(ev) => setEffect(i, { stat: ev.target.value || undefined } as Partial<Effect>)} data-testid={`${idPrefix}-extrude-stat`} />
                <datalist id={`${idPrefix}-stats`}>{statNames.map((n) => <option key={n} value={n} />)}</datalist>
              </label>
            )}
            {e.on && isOpen(i) && <EffectMotion e={e} onChange={(patch) => setEffect(i, patch)} idPrefix={`${idPrefix}-${i}`} />}
          </li>
        ))}
      </ul>
      <label className="inline">Add an effect
        <select value="" onChange={(ev) => { const k = ev.target.value as EffectKind; if (k) { setOpened({ ...opened, [value.effects.length]: true }); set({ effects: [...value.effects, { ...EFFECT_DEFAULTS[k], ...(takesMapLight(k) ? { light: 'map' } : {}) } as Effect] }); } }} data-testid={`${idPrefix}-add-effect`}>
          <option value="">Choose…</option>
          {EFFECT_KINDS.map((k) => <option key={k} value={k}>{EFFECT_NAMES[k]}</option>)}
        </select>
      </label>
    </div>
  );
  return keyPath ? <KeyPart path={keyPath} label="Look">{editor}</KeyPart> : editor;
}

/**
 * Looks kept under names (D185): one used on what is being edited, the look being edited kept, kept looks forgotten,
 * and all of them saved to a file or added from one (another project's).
 */
function LookPresets({ current, onUse, useLabel, idPrefix }: { current: CountryLook | null; onUse: (look: CountryLook, name: string) => void; useLabel: string; idPrefix: string }) {
  const s = useStore();
  const presets = cmd.lookPresets(s.world!);
  const save = async () => {
    if (!current) return;
    const name = await s.askText('Save this look', 'Name (e.g. Raised, gold edge)', '', 'Save');
    if (name) s.execute((w) => cmd.saveLookPreset(w, name, current));
  };
  return (
    <div className="look-presets" data-testid={`${idPrefix}-presets`}>
      <div className="buttons">
        {presets.length > 0 && (
          <select value="" onChange={(ev) => { const p = presets.find((x) => x.id === ev.target.value); if (p) onUse(p.look, p.name); }} data-testid={`${idPrefix}-preset-use`} title={useLabel}>
            <option value="">{useLabel}…</option>
            {presets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        {/* (D534, looks-80) Shown once there is a look to save. */}
        {current && <button className="small" onClick={save} data-testid={`${idPrefix}-preset-save`} title="Save this look under a name, to give it to other countries (in the Effects panel, Saved looks)">Save this look…</button>}
      </div>
      {presets.length > 0 && (
        <details>
          <summary>Saved looks ({presets.length})</summary>
          <ul className="presets">
            {presets.map((p) => (
              <li key={p.id}><span>{p.name}</span> <button className="small danger icon-only" onClick={() => s.execute((w) => cmd.deleteLookPreset(w, p.id))} title="Forget this look (countries keep theirs)"><Icon name="close" size={12} /></button></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** (D533, looks-36) The saved looks written to a file, to add to another project (the Effects panel's Saved looks menu). */
export function downloadLooks(presets: Array<{ name: string; look: CountryLook }>) {
  const blob = new Blob([JSON.stringify({ kind: PRESET_FILE_KIND, presets: presets.map(({ name, look }) => ({ name, look })) }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'looks.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** (D533, looks-36) Saved looks added from a file (another project's), chosen in the computer's own file window. */
export function pickLooksFile() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.setAttribute('data-testid', 'saved-import-file');
  input.style.display = 'none';
  input.onchange = async () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    let json: unknown = null;
    try { json = JSON.parse(await file.text()); } catch { store.toast('That file is not a file of looks.', 'error'); return; }
    if (!lookPresetsOf(json).length) { store.toast('There are no looks in that file.', 'error'); return; }
    const n = store.execute((w) => cmd.importLookPresets(w, json));
    if (n) store.result(n === 1 ? 'One look added, under Saved looks.' : `${n} looks added, under Saved looks.`);
  };
  document.body.appendChild(input);
  input.click();
}

/** Where the map's one light comes from (D186): every shadow and bevel set to the map's light turns with it. */
function MapLightField({ idPrefix }: { idPrefix: string }) {
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  if (!space) return null;
  return (
    <label className="inline" title="Turns every shadow and bevel set to the map's light at once.">The map's light from (°)
      <NumberField min={-360} max={360} step={5} value={mapLightOf(space)} onCommit={(n) => s.execute((w) => cmd.setMapLight(w, space.id, n))} testId={`${idPrefix}-map-light`} />
    </label>
  );
}

/** A country's look of its own, in its panel. */
export function CountryLookSection({ id }: { id: string }) {
  const s = useStore();
  const e = s.lookWorld!.get('entity', id);
  if (!e) return null;
  const own = countryLookOf(cmd.entityStyle(e).look);
  // (A kept look goes to every country chosen, when several are.)
  const chosen = s.chosen('entity').filter((x) => { const t = s.lookWorld!.get('entity', x)?.type_id; return t === 'polity' || t === 'faction'; });
  const targets = chosen.includes(id) ? chosen : [id];
  return (
    // (D535, looks-38, -70) Open from the start: its effects and Add an effect seen at once; the summary says whose.
    <details className="country-look" open>
      <summary>{own ? 'Effects: its own' : 'Effects: same as its layer'}</summary>
      <LookEditor value={own ?? EMPTY} onChange={(next) => s.executeLooks((w) => cmd.setCountryLook(w, id, next))} idPrefix="country" keyPath={own ? ['style', 'look'] : undefined} />
      {own?.effects.some((x) => 'light' in x && x.light === 'map') && <MapLightField idPrefix="country" />}
      {own && <button className="small" onClick={() => s.executeLooks((w) => cmd.setCountryLook(w, id, null))} data-testid="country-look-reset">Look like its layer again</button>}
      <LookPresets current={own} idPrefix="country" useLabel={targets.length > 1 ? `Give the ${targets.length} chosen a saved look` : 'Give it a saved look'}
        onUse={(look, name) => s.executeLooks((w) => cmd.setCountriesLook(w, targets, look, `the look "${name}"`))} />
    </details>
  );
}

/** The look of every country of a layer without one of its own, and how the layer is laid on the map. */
export function LayerLookSection({ layerId }: { layerId: string }) {
  const s = useStore();
  const l = s.lookWorld!.get('layer', layerId);
  if (!l) return null;
  const look = layerLookOf(parseJSON<{ look?: unknown }>(l.style, {}).look);
  return (
    <details className="layer-option layer-look">
      <summary>{look ? 'Look of its countries (set)' : 'Look of its countries'}</summary>
      <LookEditor value={look ?? { ...EMPTY, blend: 'normal' }} blend onChange={(next) => s.executeLooks((w) => cmd.setLayerEffects(w, layerId, next as LayerLook))} idPrefix="layer" keyPath={look ? ['style', 'look'] : undefined} />
      <MapLightField idPrefix="layer" />
      {look && <button className="small" onClick={() => s.executeLooks((w) => cmd.setLayerEffects(w, layerId, null))}>No look</button>}
      <LookPresets current={look} idPrefix="layer" useLabel="Give it a saved look" onUse={(kept) => s.executeLooks((w) => cmd.setLayerEffects(w, layerId, { ...kept, blend: look?.blend ?? 'normal' }))} />
    </details>
  );
}

/**
 * A group's look (D237): elevation, fill strength and effects for every member, working with each member's own as an
 * adjustment layer works with the clips under it: its effects drawn after theirs, a member's own elevation or fill
 * strength winning.
 */
export function GroupLookSection({ groupId }: { groupId: string }) {
  const s = useStore();
  const g = s.lookWorld!.get('entity_group', groupId);
  if (!g) return null;
  const look = groupStyle(g).look ?? null;
  return (
    <div className="group-look" data-testid="group-look-section">
      <LookEditor value={look ?? EMPTY} onChange={(next) => s.executeLooks((w) => cmd.setGroupStyle(w, groupId, { look: next }))} idPrefix="group" keyPath={look ? ['style', 'look'] : undefined} />
      {look?.effects.some((x) => 'light' in x && x.light === 'map') && <MapLightField idPrefix="group" />}
      {look && <button className="small" onClick={() => s.executeLooks((w) => cmd.setGroupStyle(w, groupId, { look: null }))} data-testid="group-look-reset">No look for the group</button>}
      <LookPresets current={look} idPrefix="group" useLabel="Give the group a saved look" onUse={(kept) => s.executeLooks((w) => cmd.setGroupStyle(w, groupId, { look: kept }))} />
    </div>
  );
}
