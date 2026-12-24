// The panel of a condition placed with the Conditions tool (D13009): a radiation, a fire, smoke, a flood, damage, a
// drought, heat or a custom one that is no part of a disaster. Its look in the manner of a disaster's (the row of small
// pictures, what a change goes to, looks of one's own), then its few own settings.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { FIELD_TYPES, rampColour, type FieldSource, type FieldType } from '../../domain/fields.ts';
import { CONDITION_LOOKS, conditionLookOf, conditionOf, conditionsOn, outlineColourOf, type ConditionLook, type ConditionShown } from '../../domain/condition-looks.ts';
import { setConditionLooks, type ConditionChange } from '../../domain/condition-look-commands.ts';
import { CONDITION_LOOK } from '../../domain/own-looks.ts';
import { PropGroup } from '../shell/Group.tsx';
import { fmt, NumberField } from '../inputs.tsx';
import { settled } from '../keep-typed.ts';
import { deletedNote } from './ContextMenu.tsx';
import { OwnLooksRow } from './OwnLooksRow.tsx';

/** A small picture of a look: the condition from above on a plain ground, in its type's colours or as its outline. */
function drawConditionPicture(ctx: CanvasRenderingContext2D, w: number, h: number, type: FieldType, look: ConditionLook): void {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5d6b52'); g.addColorStop(1, '#526046');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const x = w / 2, y = h * (look.name ? 0.46 : 0.5), u = h / 54;
  const edge = (k: number) => { ctx.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * 2 * Math.PI, r = k * 0.36 * h * (1 + 0.1 * Math.sin(3 * a + 1) + 0.06 * Math.sin(7 * a + 2)); ctx.lineTo(x + 1.2 * r * Math.cos(a), y + r * Math.sin(a)); } ctx.closePath(); };
  if (look.shown === 'outline') {
    const colour = look.colour ?? outlineColourOf(type);
    edge(1); ctx.fillStyle = `${colour}2e`; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2.6 * u; ctx.stroke(); ctx.strokeStyle = colour; ctx.lineWidth = 1.3 * u; ctx.stroke();
  } else {
    // (Its colours as the map draws them: full in the middle, thinning to its edge.)
    const full = FIELD_TYPES[type].full;
    for (let k = 12; k >= 1; k--) { const c = rampColour(type, full * (1 - (k - 1) / 12) ** 1.5); edge(k / 10.5); ctx.fillStyle = `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.min(1, (c[3] <= 1 ? c[3] : c[3] / 255) * 0.9).toFixed(3)})`; ctx.fill(); }
  }
  if (look.name) {
    ctx.font = `${(9.5 * u).toFixed(1)}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = 2.4 * u; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText('Name', x, h * 0.86); ctx.fillStyle = '#f4f2ea'; ctx.fillText('Name', x, h * 0.86);
  }
}
function Picture({ type, look }: { type: FieldType; look: ConditionLook }) {
  const ref = useRef<HTMLCanvasElement>(null), key = `${type}|${JSON.stringify(look)}`;
  useEffect(() => {
    const c = ref.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const k = Math.min(2, window.devicePixelRatio || 1) * 2;
    c.width = Math.round(56 * k); c.height = Math.round(54 * k);
    drawConditionPicture(ctx, c.width, c.height, type, look);
  }, [key]);
  return <canvas ref={ref} className="dlook-picture" style={{ width: 56, height: 54 }} aria-hidden="true" />;
}

let scopeNow: 'one' | 'all' | 'chosen' = 'one';

/** A placed condition's look: the row of pictures, what a change goes to, looks of one's own, its outline's colour and its name on the map. */
export function ConditionLooks({ id }: { id: string }) {
  const s = useStore(), w = s.world!;
  const [, redraw] = useState(0);
  const c = conditionOf(w, id);
  const chosenIds = s.multi?.kind === 'feature' && s.multi.ids.includes(id) ? s.multi.ids : [];
  useEffect(() => { if (scopeNow === 'chosen' && chosenIds.length < 2) { scopeNow = 'one'; redraw((n) => n + 1); } }, [id, chosenIds.length]);
  if (!c) return null;
  const one = FIELD_TYPES[c.type].name.toLowerCase();
  // ("All": every condition of its type on this map; those chosen together may be of any type.)
  const everything = conditionsOn(w, c.spaceId), all = everything.filter((x) => x.type === c.type), chosen = everything.filter((x) => chosenIds.includes(x.id));
  const scope = scopeNow === 'chosen' && chosen.length < 2 ? 'one' : scopeNow === 'all' && all.length < 2 ? 'one' : scopeNow;
  const setScope = (v: typeof scopeNow) => { scopeNow = v; redraw((n) => n + 1); };
  const ids = (scope === 'one' ? [c] : scope === 'all' ? all : chosen).map((x) => x.id);
  const apply = (change: ConditionChange) => s.execute((wd) => setConditionLooks(wd, ids, change));
  const look = conditionLookOf(c.source, c.type);
  const what = scope === 'one' ? 'this condition' : scope === 'all' ? `all ${all.length.toLocaleString('en')} of ${one} on this map` : `the ${chosen.length} chosen`;
  const [colour, setColour] = useState<string | null>(null), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  return (
    <div className="disaster-looks" data-testid="condition-looks">
      <div className="dlook-line">
        <span className="dlook-label">Change</span>
        <span className="seg" role="group" aria-label="What a change goes to">
          <button className={`small ${scope === 'one' ? 'on' : ''}`} onClick={() => setScope('one')} title="Changes go to this condition alone" data-testid="condition-scope-one">This one</button>
          <button className={`small ${scope === 'all' ? 'on' : ''}`} disabled={all.length < 2} onClick={() => setScope('all')} title={`Changes go to every condition of ${one} placed by itself on this map`} data-testid="condition-scope-all">All {all.length.toLocaleString('en')}</button>
          <button className={`small ${scope === 'chosen' ? 'on' : ''}`} disabled={chosen.length < 2} onClick={() => setScope('chosen')} title="Changes go to the conditions chosen together: Ctrl+click conditions on the map to add them or take them out" data-testid="condition-scope-chosen">Chosen{chosen.length > 1 ? ` ${chosen.length}` : ''}</button>
        </span>
      </div>
      <div className="dlook-line">
        <span className="dlook-label">Look</span>
        <div className="dlook-row">
          {CONDITION_LOOKS.map((a) => (
            <button key={a.id} className={`dlook-tile ${look.shown === a.id ? 'on' : ''}`} onClick={() => apply({ shown: a.id })} title={`${a.about}. Press to give it to ${what}; one undo takes it back.`} aria-pressed={look.shown === a.id} data-testid={`condition-look-${a.id}`}>
              <Picture type={c.type} look={{ ...look, shown: a.id }} />
              <span>{a.name}</span>
            </button>
          ))}
        </div>
      </div>
      <OwnLooksRow kind={CONDITION_LOOK} value={look} usualName={`${FIELD_TYPES[c.type].name}: ${look.shown}`} what={what}
        onGive={(l) => apply({ shown: l.value.shown as ConditionShown, colour: l.value.colour ?? null, name: !!l.value.name })} picture={(l) => <Picture type={c.type} look={l.value} />} />
      {look.shown === 'outline' && (
        <label className="dlook-line" title="The colour of its line and its faint tint"><span className="dlook-label">Colour</span>
          <input type="color" value={colour ?? look.colour ?? outlineColourOf(c.type)} onChange={(e) => { const v = e.target.value; setColour(v); clearTimeout(timer.current); timer.current = setTimeout(() => { setColour(null); apply({ colour: v }); }, 450); }} data-testid="condition-colour" />
          {look.colour && <button className="small" onClick={() => apply({ colour: null })} title={`The usual colour of ${one} again`} data-testid="condition-colour-usual">Usual</button>}
        </label>
      )}
      <div className="dlook-line">
        <span className="dlook-label">Shown</span>
        <label className="check dlook-check" title="Its name written on the map where it lies, while it is there"><input type="checkbox" checked={!!look.name} onChange={(e) => apply({ name: e.target.checked })} data-testid="condition-name-shown" /> Name on the map</label>
      </div>
    </div>
  );
}

export function ConditionPanel({ id }: { id: string }) {
  const s = useStore(), w = s.world!, e = s.engine!;
  const f = w.get('feature', id), c = conditionOf(w, id);
  const [name, setName] = useState(f?.name ?? '');
  useEffect(() => { setName(f?.name ?? ''); }, [id, f?.name]);
  if (!f || !c) return null;
  const layer = w.get('layer', c.layerId)!, T = FIELD_TYPES[c.type], src = c.source;
  const now = e.featuresAt(c.layerId, s.time).some((x) => x.feature === id);
  const set = (patch: Partial<FieldSource>) => s.execute((wd) => cmd.updateFieldSource(wd, id, patch));
  const spreading = src.shape === 'spread';
  return (
    <div className="panel disaster-panel" data-testid="condition-panel">
      <h3><span className="swatch big" style={{ background: outlineColourOf(c.type) }} /> <span className="name-in-place">{f.name}</span></h3>
      <p className="muted" data-testid="condition-where">{T.name} on “{layer.name}” · {now ? `there on ${fmt(s.time)}` : `not there on ${fmt(s.time)}`}{s.spaceId !== c.spaceId ? ' · on another map' : ''}</p>
      <ConditionLooks id={id} />
      <PropGroup id="condition:it" title="Condition">
        <label>Name<input value={name} onChange={(ev) => setName(ev.target.value)} onBlur={() => settled(name) && name.trim() && name !== f.name && s.execute((wd) => cmd.updateFeature(wd, id, { name }))} onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); else if (ev.key === 'Escape') setName(f.name); }} data-testid="condition-name" /></label>
        {!src.scatter && <label className="inline" title={`At its peak, in the middle (the colours are full at ${T.full} ${T.unit})`}>Strength
          <NumberField min={0} max={1e9} step={T.full / 20} value={src.intensity} onCommit={(v) => set({ intensity: v })} testId="condition-strength" /> {T.unit}
        </label>}
        {!src.scatter && <label className="inline" title={spreading ? 'How far from where it starts it can spread' : 'How far it reaches from where it is placed'}>{spreading ? 'Reaches up to' : 'Size'}
          <NumberField min={0.01} max={20000} step={1} value={src.radiusKm} onCommit={(v) => set({ radiusKm: v })} testId="condition-size" /> km
        </label>}
        {!spreading && (
          <label className="inline" title="Land only: it stops at the coast.">Over
            <select value={src.ground ?? 'all'} onChange={(ev) => set({ ground: ev.target.value === 'all' ? undefined : ev.target.value as 'land' | 'sea' })} data-testid="condition-ground">
              <option value="all">land and sea</option><option value="land">land only</option><option value="sea">sea only</option>
            </select>
          </label>
        )}
      </PropGroup>
      <button className="danger" onClick={() => { if (s.did((wd) => cmd.deleteFeatures(wd, [id]))) { s.set({ selection: null, multi: null }); deletedNote(`“${f.name}”`); } }} data-testid="condition-delete">Delete</button>
    </div>
  );
}
