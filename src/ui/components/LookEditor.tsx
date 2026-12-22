// The look of countries beyond their colour (D181): a country's own, or the look of every country of a layer. Its
// elevation (who casts shadows on whom), the strength of its fill, the layer's blend mode, and a stack of effects
// (drop shadows, strokes…) added, turned on and off, reordered and set, as in a photo editor's layer styles.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { looksOf } from '../../domain/looks-store.ts';
import { PART_LOOKS } from '../../domain/part-looks.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { mapLightOf, statisticsOf } from '../../world-model/world-settings.ts';
import { NumberField, DateField } from '../inputs.tsx';
import { Keyed, KeyPart } from './Keyed.tsx';
import { Row, Line, Num, Percent, More } from './LookFields.tsx';
import { EffectPicture } from './EffectPicture.tsx';
import type { PathStep } from '../../presentation/shot-looks.ts';
import {
  BLEND_MODES, BLEND_NAMES, EFFECTS, EFFECT_DEFAULTS, EFFECT_NAMES, PRESET_FILE_KIND, countryLookOf, layerLookOf, lookPresetsOf, takesMapLight,
  type BlendMode, type CountryLook, type Effect, type EffectKind, type LayerLook, type Motion, type Pulse, type Ease, type EffectWearer,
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
/** How far an effect's sliders reach; its number box takes more. */
const REACH: Record<string, number> = { distance: 40, blur: 60, spread: 30, depth: 20, size: 20, height: 60, scale: 4, angle: 360, period: 10, pause: 10, width: 60 };

/**
 * An editor of a look: `blend` for a layer's. `keyPath`: where the look is in its row's style, when it has it (its
 * numbers and colours can then be keyed in a shot, D240). `ready`: the effects to add, under those on it; `strength`: whether the fill's strength is here; `extra`: more under More; `wearer`: what it is worn by.
 */
export function LookEditor({ value, onChange, blend, idPrefix, keyPath, ready, color, strength = true, extra, wearer = 'country' }: { value: CountryLook | LayerLook; onChange: (next: CountryLook | LayerLook) => void; blend?: boolean; idPrefix: string; keyPath?: PathStep[]; ready?: ReactNode; color?: string; strength?: boolean; extra?: ReactNode; wearer?: EffectWearer }) {
  // (D7002) Only what covers land has a height over its neighbours; a line inside its edge only what has an inside.
  const land = wearer === 'country' || wearer === 'group' || wearer === 'layer', inside = land || wearer === 'area';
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
  // (D534, looks-39: an effect is one line until opened; D7001: one open at a time, the one just added opens.)
  const count = value.effects.length;
  const [open, setOpen] = useState<number | null>(count === 1 ? 0 : null);
  const was = useRef(count);
  useEffect(() => { if (count > was.current) setOpen(count - 1); else if (count < was.current) setOpen(count === 1 ? 0 : null); was.current = count; }, [count]);
  const isOpen = (i: number) => open === i;
  // (D534, looks-40: an effect dragged to another place in the list.)
  const [dragged, setDragged] = useState<number | null>(null);
  const moveTo = (from: number, to: number) => {
    if (from === to) return;
    const list = [...value.effects];
    const [x] = list.splice(from, 1);
    list.splice(to, 0, x);
    setOpen(null);
    set({ effects: list });
  };
  // (The n-th effect of its kind: how a key finds it again, whatever is added or moved about it.)
  const nth = (i: number) => value.effects.slice(0, i).filter((x) => x.kind === value.effects[i].kind).length;
  const editor = (
    <div className="look-editor" data-testid={`${idPrefix}-look`}>
      {/* (D534, looks-41) The effect drawn on top first: ↑ brings one forward. */}
      {count > 0 && <ul className="effects">
        {value.effects.map((e, i) => ({ e, i })).reverse().map(({ e, i }) => (
          <li key={i} className={`effect ${e.on ? '' : 'off'} ${dragged === i ? 'dragged' : ''}`} data-testid={`${idPrefix}-effect`}
            draggable={!isOpen(i)} onDragStart={(ev) => { setDragged(i); ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/x-effect', String(i)); }}
            onDragOver={(ev) => { if (dragged !== null) ev.preventDefault(); }} onDrop={(ev) => { ev.preventDefault(); if (dragged !== null) moveTo(dragged, i); setDragged(null); }} onDragEnd={() => setDragged(null)}>
            <div className="effect-head">
              <span className="effect-grip" title="Drag to put it over or under the others" aria-hidden="true"><Icon name="grip" size={12} /></span>
              <EffectPicture kind={e.kind} color={color} wearer={wearer} className="small" />
              <input type="checkbox" checked={e.on} onChange={(ev) => setEffect(i, { on: ev.target.checked })} title="Turn this effect on or off" aria-label={`${EFFECT_NAMES[e.kind]} on`} />
              <button className="effect-open" onClick={() => setOpen(isOpen(i) ? null : i)} aria-expanded={isOpen(i)} title={isOpen(i) ? 'Fold its settings' : 'Show its settings'} data-testid={`${idPrefix}-effect-open`}><span className="twisty"><Fold open={isOpen(i)} /></span>{EFFECT_NAMES[e.kind]}</button>
              {'opacity' in e && <span className="muted effect-strength" title="Its strength">{Math.round((e.opacity as number) * 100)}%</span>}
              <button className="icon-only remove-x" onClick={() => set({ effects: value.effects.filter((_, k) => k !== i) })} title="Remove this effect" aria-label="Remove this effect" data-testid={`${idPrefix}-effect-remove`}><Icon name="close" size={12} /></button>
            </div>
            {isOpen(i) && (
              <div className="effect-body lk-fields">
              <KeyPart path={['effects', { where: { kind: e.kind }, nth: nth(i) }]} label={EFFECT_NAMES[e.kind]}>
                {EFFECTS[e.kind].fields.filter((f) => !(f.key === 'angle' && 'light' in e && e.light === 'map') && (inside || f.key !== 'position')).map((f) => {
                  const v = (e as unknown as Record<string, unknown>)[f.key];
                  const put = (x: unknown) => setEffect(i, { [f.key]: x } as Partial<Effect>);
                  const tid = `${idPrefix}-${e.kind}-${f.key}`, def = (EFFECT_DEFAULTS[e.kind] as unknown as Record<string, number>)[f.key];
                  if (f.type === 'choice') return (
                    <Row key={f.key} label={f.label} set={[f.key]}><select value={v as string} onChange={(ev) => put(ev.target.value)} data-testid={tid}>{f.choices.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Row>
                  );
                  return (
                    <Row key={f.key} label={f.label} set={[f.key]}><Keyed path={[f.key]} value={v} label={f.label} testId={tid}>
                      {f.type === 'colour' ? <input type="color" value={v as string} onChange={(ev) => put(ev.target.value)} data-testid={tid} />
                        : f.type === 'percent' ? <Percent value={v as number} def={def ?? 0} onCommit={put} testId={tid} />
                        : <Num min={f.min} max={f.max} step={f.step} top={REACH[f.key] ?? undefined} value={v as number} def={def} onCommit={put} testId={tid} />}
                    </Keyed></Row>
                  );
                })}
              </KeyPart>
              {e.kind === 'extrude' && (
                <Row label="By a statistic" title={'Its height in proportion to the highest value. Write “Population of {country}” for each country\'s own.'}>
                  <input list={`${idPrefix}-stats`} value={e.stat ?? ''} placeholder="(none: the height above)" onChange={(ev) => setEffect(i, { stat: ev.target.value || undefined } as Partial<Effect>)} data-testid={`${idPrefix}-extrude-stat`} />
                  <datalist id={`${idPrefix}-stats`}>{statNames.map((n) => <option key={n} value={n} />)}</datalist>
                </Row>
              )}
              {count > 1 && <Line label="Its place">
                <button className="small" disabled={i === count - 1} onClick={() => { move(i, 1); setOpen(i + 1); }} title="Drawn over the effect above it"><Icon name="arrow-up" size={12} /> Forward</button>
                <button className="small" disabled={i === 0} onClick={() => { move(i, -1); setOpen(i - 1); }} title="Drawn under the effect below it"><Icon name="arrow-down" size={12} /> Back</button>
              </Line>}
              <EffectMotion e={e} onChange={(patch) => setEffect(i, patch)} idPrefix={`${idPrefix}-${i}`} />
              <button className="small link" onClick={() => set({ effects: [...value.effects.slice(0, i + 1), { ...e }, ...value.effects.slice(i + 1)] })}>Another like it</button>
              </div>
            )}
          </li>
        ))}
      </ul>}
      {ready}
      {/* (D536, looks-66, -67, -68) Elevation, and the fill's strength where the panel has no Fill beside it. */}
      {(land || extra) && <More id={`${idPrefix}-effects`} words={!land ? 'the light' : `${blend ? 'blend, ' : ''}height over its neighbours${strength ? ', strength of the fill' : ''}${extra ? ', the light' : ''}`}>
        {blend && (
          <Row label="Blend" title="How colours mix with the map: Multiply shows relief, Screen lightens, Colour keeps shading.">
            <select value={(value as LayerLook).blend ?? 'normal'} onChange={(e) => set({ blend: e.target.value as BlendMode })} data-testid={`${idPrefix}-blend`}>
              {BLEND_MODES.map((b) => <option key={b} value={b}>{BLEND_NAMES[b]}</option>)}
            </select>
          </Row>
        )}
        {land && <Row label="Elevation" title="Higher countries lie over lower ones and cast their shadows on them." set={['elevation']}>
          <Keyed path={['elevation']} value={value.elevation} label="Elevation" testId={`${idPrefix}-elevation`}><Num min={-100} max={100} step={1} top={20} value={value.elevation} def={0} onCommit={(n) => set({ elevation: Math.round(n) })} testId={`${idPrefix}-elevation`} /></Keyed>
        </Row>}
        {land && strength && <Row label="Fill (%)" title="How strongly the fill shows; its effects keep their own strength">
          <Keyed path={['opacity']} value={value.opacity} label="Strength of the fill (%)" testId={`${idPrefix}-fill-opacity`}><Percent value={value.opacity} def={1} onCommit={(n) => set({ opacity: n })} testId={`${idPrefix}-fill-opacity`} /></Keyed>
        </Row>}
        {extra}
      </More>}
    </div>
  );
  return keyPath ? <KeyPart path={keyPath} label="Look">{editor}</KeyPart> : editor;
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
    // (D7006: one of the name of a look that things may wear by now is another look, "… 2"; that one stays as it is.)
    const had = looksOf(store.world!, PART_LOOKS.country), old = new Set(cmd.lookPresets(store.world!).map((p) => p.id)), taken = (n: string) => had.some((l) => !old.has(l.id) && l.name.toLowerCase() === n.toLowerCase());
    const own = lookPresetsOf(json).map((p) => { let name = p.name; for (let i = 2; taken(name); i++) name = `${p.name} ${i}`; return { ...p, name }; });
    const n = store.execute((w) => cmd.importLookPresets(w, { kind: PRESET_FILE_KIND, presets: own }));
    if (n) store.result(n === 1 ? 'One look added, under Saved looks.' : `${n} looks added, under Saved looks.`);
  };
  document.body.appendChild(input);
  input.click();
}

/** Where the map's one light comes from (D186): every shadow and bevel set to the map's light turns with it. */
export function MapLightField({ idPrefix }: { idPrefix: string }) {
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  if (!space) return null;
  return (
    <Row label="Map's light (°)" title="Turns every shadow and bevel set to the map's light at once.">
      <Num min={-360} max={360} step={5} top={360} value={mapLightOf(space)} onCommit={(n) => s.execute((w) => cmd.setMapLight(w, space.id, n))} testId={`${idPrefix}-map-light`} />
    </Row>
  );
}
